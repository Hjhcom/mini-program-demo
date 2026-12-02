// tools/test-search.js —— 全局搜索（utils/search.js + 两个页面的过滤逻辑）的本地回归测试
// 用法（仓库根目录）： node tools/test-search.js
//
// 为什么必须测：
//   1. 搜索是「自己改自己视图」的逻辑，过滤错了不会抛异常，只会静默少几条/多几条；
//   2. 动态流把「已加载的全部动态（raw）」与「过滤后的视图（list）」分开了，
//      分页游标必须按 raw 的最后一条算 —— 写成 data.list 的最后一条会拿错时间点；
//   3. 「搜索无结果」与「一条动态都没有」是两个状态，混用一个 isEmpty 就会出现
//      「搜了个错词，页面提示你还没发过动态」这种明显不对的文案。
const path = require('path')

let pass = 0
let fail = 0
function ok(desc, cond) {
  if (cond) { pass++; console.log('  ✓', desc) } else { fail++; console.log('  ✗', desc) }
}

// ---------- mock 小程序环境 ----------
global.wx = {
  setNavigationBarTitle() {},
  showToast() {},
  showLoading() {},
  hideLoading() {},
  stopPullDownRefresh() {},
  getLocation() {},
  cloud: {
    callFunction() { return Promise.resolve({ result: { code: 0, list: [], hasMore: false } }) },
    getTempFileURL() { return Promise.resolve({ fileList: [] }) }
  }
}
// 单例：页面在 require 时就 const app = getApp() 抓住了引用，测试里要能改到同一份 globalData
const APP = {
  globalData: { language: 'zh', darkMode: false, fontScale: 'md', pendingHighlightRecordId: '' },
  applyNavBar() {},
  refreshNotificationBadge() {}
}
global.getApp = () => APP

let captured = null
global.Page = cfg => { captured = cfg }

function setPath(obj, p, val) {
  const keys = p.replace(/\[(\d+)\]/g, '.$1').split('.')
  let cur = obj
  for (let i = 0; i < keys.length - 1; i++) {
    if (cur[keys[i]] == null) cur[keys[i]] = {}
    cur = cur[keys[i]]
  }
  cur[keys[keys.length - 1]] = val
}

// 用 Page 配置造一个可调用的页面实例
function makePage(file) {
  captured = null
  delete require.cache[require.resolve(file)]
  require(file)
  const page = Object.assign({}, captured)
  page.data = JSON.parse(JSON.stringify(captured.data || {}))
  page.setData = function (patch) {
    Object.keys(patch).forEach(k => setPath(this.data, k, patch[k]))
  }
  return page
}

const search = require('../code/code/utils/search.js')
const i18n = require('../code/code/utils/i18n.js')

// ============ 1. 归一化 / 分词 ============
console.log('\n[1] normalize / tokenize')
ok('全角字母转半角并折大小写', search.normalize('ＡＢＣＤｅ') === 'abcde')
ok('全角空格转半角空格', search.normalize('文萃　楼') === '文萃 楼')
ok('归一化前后长度一致（切原串要用）', search.normalize('ＡＢ　Ｃ！').length === 'ＡＢ　Ｃ！'.length)
ok('中文原样保留', search.normalize('德以明理') === '德以明理')
ok('null / undefined 归一化为空串', search.normalize(null) === '' && search.normalize(undefined) === '')
ok('按空白分词', search.tokenize('  文萃   楼  ').length === 2)
ok('全角空格也能分词', search.tokenize('文萃　楼')[1] === '楼')
ok('空关键词 → 空词元表', search.tokenize('   ').length === 0)
ok('分词结果已归一化', search.tokenize('ＢＩＴ')[0] === 'bit')

// ============ 2. hit：AND 语义 ============
console.log('\n[2] hit')
ok('空词元表一律命中', search.hit('随便什么', []) === true)
ok('单字符命中', search.hit('文萃楼B', ['萃']) === true)
ok('大小写不敏感', search.hit('BIT 1940', ['bit']) === true)
ok('全角输入命中半角原文', search.hit('BIT 1940', search.tokenize('ｂｉｔ')) === true)
ok('多词全部出现才命中', search.hit('我爱文萃楼', ['我爱', '文萃']) === true)
ok('少一个词就不命中', search.hit('我爱文萃楼', ['我爱', '甘棠']) === false)
ok('null 文本不崩', search.hit(null, ['a']) === false)

// ============ 3. 点位匹配（跨字段 AND） ============
console.log('\n[3] searchPoints')
const POINTS = [
  { _id: 'p1', name: '文萃楼B', spell: '我爱文萃' },
  { _id: 'p2', name: '甘棠园7D', spell: '我爱甘棠' },
  { _id: 'p3', name: '综教楼A', spell: '我爱综教' },
  { _id: 'p4', name: 'BIT 1940 广场', spell: '德以明理' }
]
ok('名称命中', search.searchPoints(POINTS, '甘棠').length === 1)
ok('咒语命中', search.searchPoints(POINTS, '明理')[0]._id === 'p4')
ok('空关键词原样返回同一个数组（不漏数据）', search.searchPoints(POINTS, '') === POINTS)
ok('跨字段 AND：甘棠 + 我爱 都命中 p2', search.searchPoints(POINTS, '甘棠 我爱').length === 1)
ok('长关键词能同时命中多个点位', search.searchPoints(POINTS, '楼').length === 2)
ok('英文大小写不敏感', search.searchPoints(POINTS, 'bit').length === 1)
ok('无命中返回空数组', search.searchPoints(POINTS, '不存在的词').length === 0)
ok('不修改入参数组', POINTS.length === 4)

// ============ 4. 动态匹配 ============
console.log('\n[4] searchFeed')
const FEED = [
  { _id: 'f1', type: 'checkin', content: '', pointName: '文萃楼B', spell: '我爱文萃', nickname: '小黄' },
  { _id: 'f2', type: 'text', content: '今天在图书馆自习', pointName: '', spell: '', nickname: '阿伟' },
  { _id: 'f3', type: 'checkin', content: '', pointName: '甘棠园7D', spell: '我爱甘棠', nickname: '文萃爱好者' }
]
ok('正文命中', search.searchFeed(FEED, '自习')[0]._id === 'f2')
ok('昵称命中', search.searchFeed(FEED, '阿伟')[0]._id === 'f2')
ok('打卡点命中', search.searchFeed(FEED, '甘棠').length === 1)
ok('昵称 + 点位都含「文萃」共 2 条', search.searchFeed(FEED, '文萃').length === 2)
ok('空关键词原样返回', search.searchFeed(FEED, '') === FEED)

// ============ 5. 高亮切片 ============
console.log('\n[5] splitByKeyword')
{
  const parts = search.splitByKeyword('文萃楼B', '文萃')
  ok('命中段在开头', parts[0].hit === true && parts[0].text === '文萃')
  ok('剩余段未命中', parts[1].hit === false && parts[1].text === '楼B')
}
{
  const parts = search.splitByKeyword('文萃楼', '楼')
  ok('命中段在结尾', parts.length === 2 && parts[1].hit === true && parts[1].text === '楼')
}
{
  const parts = search.splitByKeyword('文萃楼', '萃')
  ok('命中段在中间切出三段', parts.length === 3 && parts[1].text === '萃' && parts[1].hit === true)
  ok('三段拼回去等于原文', parts.map(p => p.text).join('') === '文萃楼')
}
ok('未命中返回单段', search.splitByKeyword('abc', 'zzz').length === 1)
ok('未命中段 hit=false', search.splitByKeyword('abc', 'zzz')[0].hit === false)
ok('空文本不崩', search.splitByKeyword(null, 'a').length === 1)
ok('空关键词原样返回', search.splitByKeyword('文萃楼', '')[0].text === '文萃楼')
{
  // 全角原文 + 半角关键词：归一化 1:1，切出来必须是全角原文那一段
  const parts = search.splitByKeyword('ＡＢＣ楼', 'abc')
  ok('全角原文能按半角关键词正确切片', parts[0].text === 'ＡＢＣ' && parts[0].hit === true)
}

// ============ 5.1 三段式高亮 ============
console.log('\n[5.1] highlightParts')
{
  const b = search.highlightParts('文萃楼B', '文萃')
  ok('命中段单独取出来', b.hit === '文萃')
  ok('前段为空', b.before === '')
  ok('后段保留', b.after === '楼B')
}
{
  const b = search.highlightParts('文萃楼', '')
  ok('无关键词时整段进 before', b.before === '文萃楼' && b.hit === '' && b.after === '')
}
{
  const b = search.highlightParts('文萃楼', '楼')
  ok('命中在结尾时后段为空', b.hit === '楼' && b.after === '' && b.before === '文萃')
}
{
  const b = search.highlightParts(null, 'a')
  ok('null 文本不崩', b.before === '' && b.hit === '')
}

// ============ 6. 点位列表页：过滤 + 分组 + 文案 ============
console.log('\n[6] point-list 页面')
const pl = makePage('../code/code/pages/point-list/point-list.js')
pl.data.lang = i18n.zh
pl._allPoints = [
  { _id: 'p1', name: '文萃楼B', spell: '我爱文萃', distance: 120, isOfficial: true },
  { _id: 'p2', name: '甘棠园7D', spell: '我爱甘棠', distance: 320, isMine: true },
  { _id: 'p3', name: '综教楼A', spell: '我爱综教', distance: 900 },
  { _id: 'p4', name: '文博中心', spell: '明德精工', distance: 1500 }
].map(p => pl.decorate(p))

pl.applyFilter('文萃')
ok('命中 1 个点位', pl.data.total === 1)
ok('命中的是文萃楼', pl.data.sections[0].items[0]._id === 'p1')
ok('命中项带高亮片段', pl.data.sections[0].items[0].nameBits.hit === '文萃')
ok('搜索态文案是「找到 N 个」', pl.data.totalText.indexOf('找到') === 0)
ok('searching 为 true', pl.data.searching === true)
ok('有结果时 noMatch 为 false', pl.data.noMatch === false)
ok('搜索不破坏原始列表', pl._allPoints.length === 4)

pl.applyFilter('楼')
ok('分组仍在（附近 120m 的 p1 与 900m 的 p3 不同段）', pl.data.sections.length === 2)
ok('附近段只有 p1', pl.data.sections[0].items.length === 1)

pl.applyFilter('')
ok('清空关键词恢复全部', pl.data.total === 4)
ok('非搜索态文案是「共 N 个」', pl.data.totalText.indexOf('共') === 0)
ok('清空后 searching 为 false', pl.data.searching === false)

pl.applyFilter('不存在的点位')
ok('无结果时 noMatch 为 true', pl.data.noMatch === true)
ok('无结果文案里带上关键词', pl.data.noMatchText.indexOf('不存在的点位') >= 0)
ok('无结果时 sections 为空', pl.data.sections.length === 0)

// ============ 7. 动态流：raw / list 分离 ============
console.log('\n[7] nearby 页面')
const nb = makePage('../code/code/pages/nearby/nearby.js')
nb.data.lang = i18n.zh
nb.raw = FEED.map(x => Object.assign({}, x, { likesCount: 0, isLiked: false, highlight: false }))

nb.applySearch()
ok('无关键词时全部展示', nb.data.list.length === 3)
ok('无关键词时 searching 为 false', nb.data.searching === false)
ok('无关键词时命中段为空串', nb.data.list[0].pointBits.hit === '')
ok('无关键词时原文完整位于 before', nb.data.list[0].pointBits.before === '文萃楼B')

nb.data.keyword = '文萃'
nb.applySearch()
ok('过滤后剩 2 条', nb.data.list.length === 2)
ok('原始 raw 不被过滤（还是 3 条）', nb.raw.length === 3)
ok('搜索态文案含条数', nb.data.searchText.indexOf('2') >= 0)
ok('点位名带高亮片段', nb.data.list[0].pointBits.hit.length > 0)
ok('视图是副本，不是 raw 里的同一个对象', nb.data.list[0] !== nb.raw[0])
ok('打卡类动态不挂 contentBits', nb.data.list[0].contentBits === null)

nb.data.keyword = '自习'
nb.applySearch()
ok('正文命中时命中段正确', nb.data.list[0].contentBits.hit === '自习')


nb.data.keyword = '一定搜不到的词'
nb.applySearch()
ok('无结果时 noMatch 为 true', nb.data.noMatch === true)
ok('无结果时不误报「还没有动态」', nb.data.isEmpty === false)
ok('无结果文案带关键词', nb.data.searchEmptyText.indexOf('一定搜不到的词') >= 0)

// 7.1 点赞后同步回 raw
nb.data.keyword = '文萃'
nb.applySearch()
nb.syncRaw('f1', { isLiked: true, likesCount: 5 })
ok('syncRaw 写回了原始列表', nb.raw.filter(x => x._id === 'f1')[0].likesCount === 5)
nb.data.keyword = ''
nb.applySearch()
ok('清空搜索后点赞状态不丢', nb.data.list.filter(x => x._id === 'f1')[0].likesCount === 5)

// 7.2 分页游标必须取自「已加载的原始列表最后一条」（F-40：skip → 游标）
console.log('\n[7.2] 分页游标')
{
  const t0 = Date.UTC(2026, 11, 1, 10, 0, 0)
  nb.raw = new Array(40).fill(0).map((_, i) => ({
    _id: 'x' + i, type: 'text', content: 'c' + i, nickname: 'n',
    createTime: t0 - i * 60000   // 倒序：x0 最新
  }))
  nb.data.list = []
  nb.data.keyword = '文萃'
  nb.data.feedType = 'nearby'
  nb.data.loading = false
  let payload = null
  global.wx.cloud.callFunction = opts => {
    if (opts.name === 'getNearby') payload = opts.data
    return Promise.resolve({ result: { code: 0, list: [], hasMore: false } })
  }
  nb.fetchList(false).then(() => {
    ok('翻页不再传 skip', payload && payload.skip === undefined)
    ok('翻页传游标 cursor', payload && typeof payload.cursor === 'number')
    ok('游标 = 已加载 40 条中最后一条的时间', payload.cursor === t0 - 39 * 60000)
    return nb.fetchList(true)
  }).then(() => {
    ok('第一页游标为 0（不带时间条件）', payload.cursor === 0)
    checkDedupe()
  })
}

// 7.3 同一毫秒落在页边界时会两页都取到，前端要按 _id 去重
function checkDedupe() {
  console.log('\n[7.3] 游标翻页去重')
  const t0 = Date.UTC(2026, 11, 1, 10, 0, 0)
  nb.raw = [
    { _id: 'a', type: 'text', content: 'A', nickname: 'n', createTime: t0 },
    { _id: 'b', type: 'text', content: 'B', nickname: 'n', createTime: t0 - 1000 }
  ]
  nb.data.list = []
  nb.data.keyword = ''
  global.wx.cloud.callFunction = opts => {
    if (opts.name === 'getNearby') {
      // 服务端把上一页最后一条 b 又返回了一次，再加一条新的 c
      return Promise.resolve({
        result: {
          code: 0, hasMore: false,
          list: [
            { _id: 'b', type: 'text', content: 'B', nickname: 'n', createTime: t0 - 1000 },
            { _id: 'c', type: 'text', content: 'C', nickname: 'n', createTime: t0 - 2000 }
          ]
        }
      })
    }
    return Promise.resolve({ result: { code: 0, list: [], hasMore: false } })
  }
  nb.fetchList(false).then(() => {
    ok('重复返回的条目被剔除（不出现两张一样的卡片）', nb.raw.length === 3)
    ok('raw 里没有重复 _id', new Set(nb.raw.map(x => x._id)).size === 3)
    ok('新条目照常追加', nb.raw[2]._id === 'c')
    checkPendingHighlight()
  })
}

// 7.3 通知跳转：目标动态被搜索过滤掉时要先清关键词，否则「点了通知看不到内容」
function checkPendingHighlight() {
  nb.raw = FEED.map(x => Object.assign({}, x, { likesCount: 0, isLiked: false, highlight: false }))
  nb.data.keyword = '自习'
  nb.applySearch()
  ok('前置：搜索把 f1 过滤掉了', nb.data.list.length === 1 && nb.data.list[0]._id === 'f2')

  APP.globalData.pendingHighlightRecordId = 'f1'
  const realST = global.setTimeout
  global.setTimeout = () => 0            // 高亮 2.5 秒后自动熄灭，测试里不需要真的等
  nb.applyPendingHighlight()
  global.setTimeout = realST

  ok('通知跳转清掉了把它过滤掉的关键词', nb.data.keyword === '' && nb.data.list.length === 3)
  ok('目标条目被标为高亮', nb.data.list.filter(x => x._id === 'f1')[0].highlight === true)
  ok('待高亮的 id 只消费一次', APP.globalData.pendingHighlightRecordId === '')
  finish()
}

function finish() {
  console.log('\n结果： ' + pass + ' 通过 / ' + fail + ' 失败')
  if (fail > 0) process.exit(1)
}
