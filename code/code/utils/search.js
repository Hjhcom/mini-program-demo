// utils/search.js —— 搜索相关的纯函数（不依赖 wx / getApp，可直接 node 跑单测）
//
// 为什么单独抽出来：
//   点位列表与动态流都要「按关键词过滤已加载的数据」，两处匹配口径必须一致
//   （大小写、全角半角、多关键词），否则同一个词在两个页面搜出不同结果，用户会以为坏了。
//
// 只过滤「已加载的数据」，不发新请求：
//   · 点位是一次性全量拉的（getPoints 上限 200 条），过滤就等于全库搜索；
//   · 动态是分页拉的，搜索范围只到已加载的那几页 —— 页面底部给了「加载更早动态」的出口，
//     不假装搜了全库（这是本模块最重要的一条取舍）。
//
// 不做拼音与模糊匹配：拼音要带几十 KB 的字典；编辑距离模糊匹配会把「文萃」搜出「文博」，
// 对「找我去过的那个点位」这类需求，错配比少配更让人恼火。

/**
 * 归一化：全角 → 半角、大小写折叠。
 *
 * 逐字符处理，保证「输入 1 个字符 = 输出 1 个字符」——
 * 只有这样 splitByKeyword() 拿到的下标才能直接用来切原串。
 * （所以不能用 s.toLowerCase()，某些字符折叠后会变长。）
 */
function normalize(s) {
  const str = s === null || s === undefined ? '' : String(s)
  let out = ''
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i)
    if (code === 0x3000) code = 32                                  // 全角空格
    else if (code >= 0xff01 && code <= 0xff5e) code -= 0xfee0       // ！～ → !~
    const ch = String.fromCharCode(code)
    const low = ch.toLowerCase()
    out += low.length === 1 ? low : ch
  }
  return out
}

/**
 * 关键词 → 词元数组（按空白切分，已归一化）。
 * 用户输入「文萃 楼」等价于「文萃」AND「楼」。
 */
function tokenize(keyword) {
  const kw = normalize(keyword).trim()
  if (!kw) return []
  return kw.split(/\s+/).filter(Boolean)
}

/**
 * 全部词元都出现才算命中（AND 语义）。
 * 空词元表视为「无关键词」，一律命中 —— 调用方据此返回原数组。
 */
function hit(text, tokens) {
  if (!tokens || tokens.length === 0) return true
  const t = normalize(text)
  for (let i = 0; i < tokens.length; i++) {
    if (t.indexOf(tokens[i]) < 0) return false
  }
  return true
}

// 点位：名称 + 咒语（点位没有地址字段；坐标搜不出来也没意义）
//
// 注意这里是「拼起来再匹配」而不是「任一字段整体命中」：
// 输入「甘棠 我爱」时，『甘棠』在 name、『我爱』在 spell，按字段各自匹配会全落空，
// 而用户的心智是「这两个词都出现过」。拼成一段做 AND 才符合预期
// （词元本身不含空格，所以拼接不会造出跨字段的假命中）。
function matchPoint(point, tokens) {
  if (!point) return false
  return hit([point.name, point.spell].join(' '), tokens)
}

// 动态：昵称 + 正文 + 打卡点 + 咒语
// 昵称也搜，是因为「我想看某个人的动态」是最常见的搜索动机之一。
function matchFeed(item, tokens) {
  if (!item) return false
  return hit([item.nickname, item.content, item.pointName, item.spell].join(' '), tokens)
}

/**
 * 过滤点位。关键词为空时**原样返回同一个数组**（不复制），
 * 让调用方可以安全地把它当作「无搜索」的短路。
 */
function searchPoints(points, keyword) {
  const list = points || []
  const tokens = tokenize(keyword)
  if (tokens.length === 0) return list
  return list.filter(p => matchPoint(p, tokens))
}

/** 过滤动态，语义同 searchPoints */
function searchFeed(list, keyword) {
  const arr = list || []
  const tokens = tokenize(keyword)
  if (tokens.length === 0) return arr
  return arr.filter(item => matchFeed(item, tokens))
}

/**
 * 把文本按「第一个命中的关键词」切成 [{ text, hit }]，供 wxml 用不同颜色渲染。
 * 只切第一处命中：一段昵称/正文里高亮所有出现位置，视觉上反而更吵。
 * 没命中时返回单段（原样、hit=false），调用方不必判空。
 */
function splitByKeyword(text, keyword) {
  const str = text === null || text === undefined ? '' : String(text)
  const tokens = tokenize(keyword)
  if (tokens.length === 0) return [{ text: str, hit: false }]

  const norm = normalize(str)
  let start = -1
  let len = 0
  for (let i = 0; i < tokens.length; i++) {
    const at = norm.indexOf(tokens[i])
    if (at >= 0 && (start < 0 || at < start)) {
      start = at
      len = tokens[i].length
    }
  }
  if (start < 0) return [{ text: str, hit: false }]

  const parts = []
  if (start > 0) parts.push({ text: str.slice(0, start), hit: false })
  parts.push({ text: str.slice(start, start + len), hit: true })
  if (start + len < str.length) parts.push({ text: str.slice(start + len), hit: false })
  return parts
}

/**
 * 三段式高亮：{ before, hit, after }，未命中时 hit 为空串。
 *
 * 页面主要用这个而不是 splitByKeyword 的数组：wxml 里嵌套 wx:for 渲染字符串数组，
 * wx:key 没法给出稳定唯一值（片段可能重复），只会在控制台刷警告。
 * 三段式用一句内联模板就够，渲染层也少一层循环。
 */
function highlightParts(text, keyword) {
  const parts = splitByKeyword(text, keyword)
  // 按 hit 标记归位，而不是按下标取：
  // splitByKeyword 在命中处位于开头时不会产出一个空的前段，parts[0] 就是命中段。
  let before = ''
  let hit = ''
  let after = ''
  parts.forEach(p => {
    if (p.hit) hit = p.text
    else if (!hit) before += p.text
    else after += p.text
  })
  return { before: before, hit: hit, after: after }
}

module.exports = {
  normalize,
  tokenize,
  hit,
  matchPoint,
  matchFeed,
  searchPoints,
  searchFeed,
  splitByKeyword,
  highlightParts
}
