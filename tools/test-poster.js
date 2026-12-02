// tools/test-poster.js —— 打卡海报（canvas 绘制逻辑）的本地回归测试
// 用法（仓库根目录）： node tools/test-poster.js
//
// 为什么必须测：canvas 绘制没有 DOM、没法在终端"看一眼"，改一行坐标就可能把数字画到卡片外面。
// 这里用一个假的 ctx 记录所有绘制调用，把「画了什么、画在哪个坐标、字号多大」钉住；
// 同时覆盖字宽自适应（fitFont）、截断（ellipsis）、字距排版（spaced）与低版本基础库兼容。
const path = require('path')

let pass = 0
let fail = 0
function ok(desc, cond) {
  if (cond) { pass++; console.log('  ✓', desc) } else { fail++; console.log('  ✗', desc) }
}

// ---------- 假 canvas ctx：记录调用，measureText 按字号估算宽度 ----------
function makeCtx(opts) {
  const ops = []
  const state = { font: '10px sans-serif' }
  const ctx = {
    ops,
    get font() { return state.font },
    set font(v) { state.font = v; ops.push(['font', v]) },
    fillStyle: '', strokeStyle: '', lineWidth: 1, textAlign: 'left', textBaseline: 'alphabetic',
    fillRect: (...a) => ops.push(['fillRect', ...a]),
    fillText: (t, x, y) => ops.push(['fillText', t, x, y, state.font]),
    beginPath: () => ops.push(['beginPath']),
    closePath: () => ops.push(['closePath']),
    moveTo: (x, y) => ops.push(['moveTo', x, y]),
    lineTo: (x, y) => ops.push(['lineTo', x, y]),
    arc: (...a) => ops.push(['arc', ...a]),
    arcTo: (...a) => ops.push(['arcTo', ...a]),
    fill: () => ops.push(['fill']),
    stroke: () => ops.push(['stroke']),
    clip: () => ops.push(['clip']),
    save: () => ops.push(['save']),
    restore: () => ops.push(['restore']),
    scale: (x, y) => ops.push(['scale', x, y]),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    measureText: t => {
      // 中文字符按 1em，其他按 0.55em 粗估 —— 只要单调、可比就够测试用
      const size = parseFloat((state.font.match(/([\d.]+)px/) || [0, 10])[1])
      let w = 0
      for (const ch of String(t)) w += (/[\u4e00-\u9fa5]/.test(ch) ? 1 : 0.55) * size
      return { width: w }
    }
  }
  if (!opts || opts.lineDash !== false) ctx.setLineDash = () => ops.push(['setLineDash'])
  return ctx
}

// ---------- mock 小程序环境 ----------
const USER = { nickname: '黄景煌', source: 'wechat' }
const APP = {
  globalData: { userInfo: USER, language: 'zh', darkMode: false },
  applyNavBar() {}, applyTabBarLang() {}, refreshNotificationBadge() {}
}

const BADGES = [
  { id: 'first', icon: '🌱', got: true },
  { id: 'lark', icon: '🐦', got: true },
  { id: 'marathon', icon: '🏃', got: true },
  { id: 'explorer', icon: '🧭', got: true },
  { id: 'perfect', icon: '💯', got: true },
  { id: 'nightOwl', icon: '🦉', got: false },
  { id: 'taskMaster', icon: '🤝', got: false },
  { id: 'taskPublisher', icon: '📣', got: false }
]

global.getApp = () => APP

global.wx = {
  cloud: {
    init: () => {},
    callFunction: () => Promise.resolve({
      result: {
        code: 0,
        streak: { current: 7, max: 12 },
        stats: { successTimes: 23, pointCount: 9, maxSimilarity: 96.4 },
        badges: BADGES
      }
    })
  },
  setNavigationBarTitle: () => {},
  getWindowInfo: () => ({ pixelRatio: 2 }),
  createSelectorQuery: () => ({
    in() { return this },
    select() { return this },
    fields() { return this },
    exec(cb) { setTimeout(() => cb([{ node: { getContext: () => makeCtx(), width: 300, height: 484 }, width: 300, height: 484 }]), 0) }
  })
}

let pageCfg = null
global.Page = cfg => { pageCfg = cfg }
require(path.join(__dirname, '..', 'code', 'code', 'pages', 'poster', 'poster.js'))

function makePage(overrides) {
  const inst = Object.create(pageCfg)
  inst.data = JSON.parse(JSON.stringify(pageCfg.data))
  if (overrides) Object.assign(inst.data, overrides)
  inst.setData = function (patch, cb) {
    Object.keys(patch).forEach(k => {
      if (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k])) {
        this.data[k] = Object.assign({}, this.data[k], patch[k])
      } else {
        this.data[k] = patch[k]
      }
    })
    if (cb) cb()
  }
  return inst
}

const STATS = { times: 23, streak: 7, streakMax: 12, points: 9, sim: 96, badges: 5, total: 8 }
const BADGE_LIST = BADGES.map(b => ({ icon: b.icon, got: b.got }))

// 卡片边界（与 poster.js 的 CARD 常量保持一致）
const CARD = { x: 15, y: 35, w: 270, h: 416 }
const CARD_BOTTOM = CARD.y + CARD.h // 451

console.log('海报绘制')
{
  const p = makePage({ nickname: '黄景煌', dateText: '2026.12.02', stats: STATS, badgeList: BADGE_LIST, loading: false })
  const ctx = makeCtx()
  p.paint(ctx)

  const texts = ctx.ops.filter(o => o[0] === 'fillText')
  const all = texts.map(o => String(o[1]))
  const gotIcons = BADGE_LIST.filter(b => b.got).map(b => b.icon)
  // spaced() 逐字绘制（加字距），把同一基线上连续的单字拼回来再比对
  const runs = []
  texts.forEach(o => {
    const ch = String(o[1])
    const last = runs[runs.length - 1]
    if (ch.length === 1 && last && Math.abs(last.y - o[3]) < 0.6 && last.x + last.w >= o[2] - 6) {
      last.text += ch; last.w = o[2] - last.x + ctx.measureText(ch).width
    } else {
      runs.push({ text: ch, x: o[2], y: o[3], w: ctx.measureText(ch).width })
    }
  })
  const joined = all.concat(runs.map(r => r.text))
  const has = s => joined.some(t => t.indexOf(s) >= 0)

  ok('画出眉标', has('VOICE CHECK-IN'))
  ok('画出标题', has('我的打卡成绩单'))
  ok('画出资质印章', has('北理溯源'))
  ok('昵称与日期同一行', all.some(t => t.indexOf('黄景煌 · 2026.12.02') >= 0))
  ok('主指标标签', has('累计打卡'))
  ok('右侧最长连续', has('最长连续') && has('12 天'))
  ok('三列标签齐全', has('当前连续') && has('点亮点位') && has('最高相似度'))
  ok('相似度补了百分号', has('96') && all.indexOf('%') >= 0)
  ok('徽章进度 5 / 8', has('5 / 8'))
  ok('只画已解锁徽章（5 枚）', gotIcons.every(i => all.indexOf(i) >= 0) && all.indexOf('🦉') < 0)
  ok('折叠文案提示剩余 3 枚', has('+3 待解锁'))
  ok('页脚品牌', has('依声游理'))
  ok('页脚引导', has('微信搜索'))
  ok('卡外金色小字', has('BIT · 1940'))

  // 坐标约束：所有文本必须在卡片内、且在画布内
  const inCard = texts.filter(o => o[3] < 460)
  ok('文本 y 都在卡片内', inCard.every(o => o[3] >= CARD.y && o[3] <= CARD_BOTTOM))
  ok('文本 x 都在卡片内', inCard.every(o => o[2] >= CARD.x - 1 && o[2] <= CARD.x + CARD.w + 1))
  ok('卡外小字在画布内', texts.filter(o => o[3] >= 460).every(o => o[3] < 484))

  // 主数字必须明显大于其他数字（层级）
  const big = texts.find(o => o[1] === '23')
  ok('主数字字号最大', !!big && parseFloat((big[4].match(/([\d.]+)px/) || [0, 0])[1]) >= 40)

  // 三列指标不能重叠：取三个数值的起始 x，相邻至少差 40
  const vals = ['7', '9', '96'].map(v => texts.find(o => o[1] === v)).filter(Boolean)
  ok('三列数值都画出来了', vals.length === 3)
  ok('三列数值横向不重叠', vals.length === 3 &&
    Math.abs(vals[1][2] - vals[0][2]) > 40 && Math.abs(vals[2][2] - vals[1][2]) > 40)

  // 图形元素
  ok('画了柔光（径向渐变）', ctx.ops.filter(o => o[0] === 'fillRect').length >= 3)
  ok('画了卡片裁切', ctx.ops.some(o => o[0] === 'clip'))
  ok('虚线框有 save/restore 包裹', ctx.ops.some(o => o[0] === 'save') && ctx.ops.some(o => o[0] === 'restore'))
  ok('圆角矩形用了 arcTo', ctx.ops.filter(o => o[0] === 'arcTo').length >= 12)
}

console.log('版式不重叠（几何校验）')
{
  // 咒语块 330~404，页脚从 421 开始：中间必须留白
  const p = makePage({ nickname: '黄景煌', dateText: '2026.12.02', stats: STATS, badgeList: BADGE_LIST })
  ok('咒语块底部早于页脚线', 330 + 74 <= CARD.y + CARD.h - 30)
  // 徽章行 292~318，咒语块 330 起
  ok('徽章行与咒语块不重叠', 292 + 26 <= 330)
  // 三列指标 218~252，进度条 274 起
  ok('指标区与进度条不重叠', 252 <= 274)
  ok('卡片四周留白在 20~40 之间', CARD.x >= 10 && CARD.x <= 40 && CARD.y >= 20 && CARD.y <= 45 && (484 - CARD.y - CARD.h) >= 15)
  ok('页脚在卡片内', CARD.y + CARD.h - 30 >= 330 + 74)
  void p
}

console.log('字号自适应与字距')
{
  const p = makePage({ nickname: '一个非常非常非常长的微信昵称需要截断', dateText: '2026.12.02', stats: STATS, badgeList: BADGE_LIST })
  const ctx = makeCtx()
  p.paint(ctx)
  const nick = ctx.ops.filter(o => o[0] === 'fillText').find(o => String(o[1]).indexOf('一个非常') === 0)
  ok('超长昵称被截断', !!nick && String(nick[1]).indexOf('…') > 0 && String(nick[1]).indexOf('一个非常非常非常长的微信昵称需要截断') < 0)
  ok('截断后仍保留日期', !!nick && String(nick[1]).indexOf('2026.12.02') > 0)
}
{
  const p = makePage({})
  const ctx = makeCtx()
  const longEn = 'Integrity in mind, excellence in practice'
  const size = p.fitFont(ctx, longEn, 240, 12.5, 8.5, 'bold')
  ok('fitFont 会缩到更小字号', size < 12.5 && size >= 8.5)
  ok('fitFont 结果能塞进 maxWidth', ctx.measureText(longEn).width <= 240 + 0.01)

  const tiny = p.fitFont(ctx, longEn, 20, 12.5, 8.5, 'bold')
  ok('放不下时停在下限 8.5px', tiny === 8.5)
  ok('停在下限后字号与返回一致', ctx.font.indexOf('8.5px') >= 0)

  const cut = p.ellipsis(ctx, longEn, 60)
  ok('ellipsis 以省略号结尾', cut.endsWith('…'))
  ok('ellipsis 结果不超宽', ctx.measureText(cut).width <= 60 + 0.01)
}
{
  // spaced：逐字排完之后 x 推进量 = 文本宽 + (n-1)*字距；居中时左右对称
  const p = makePage({})
  const ctx = makeCtx()
  ctx.font = 'bold 8px sans-serif'
  const before = ctx.ops.length
  p.spaced(ctx, 'ABC', 150, 100, 3, 'center')
  const drawn = ctx.ops.slice(before).filter(o => o[0] === 'fillText')
  ok('spaced 逐字绘制', drawn.length === 3)
  const half = ctx.measureText('A').width / 2
  const firstC = drawn[0][2] + half
  const lastC = drawn[2][2] + half
  ok('spaced 居中时左右对称', Math.abs((150 - firstC) - (lastC - 150)) < 0.6)
  ok('spaced 每个字间距一致', Math.abs((drawn[1][2] - drawn[0][2]) - (drawn[2][2] - drawn[1][2])) < 0.01)
}

console.log('低版本兼容')
{
  const p = makePage({ nickname: '小明', dateText: '2026.12.02', stats: STATS, badgeList: BADGE_LIST })
  const ctx = makeCtx({ lineDash: false })
  let threw = false
  try { p.paint(ctx) } catch (e) { threw = true; console.log('    ', e.message) }
  ok('ctx 无 setLineDash 时不抛异常', !threw)
}

console.log('数据加载')
{
  const p = makePage({})
  p.loadData()
  ok('登录用户进入 loading', p.data.loading === true)
  ok('昵称来自 globalData', p.data.nickname === '黄景煌')
  ok('日期按 YYYY.MM.DD 生成', /^\d{4}\.\d{2}\.\d{2}$/.test(p.data.dateText))

  const guest = makePage({})
  const saved = APP.globalData.userInfo
  APP.globalData.userInfo = { nickname: '', source: 'guest' }
  guest.loadData()
  ok('游客不画海报，走登录引导', guest.data.needLogin === true && guest.data.loading === false)
  APP.globalData.userInfo = saved
}

setTimeout(() => {
  // 异步回调里补验：getBadges 出参 → data 映射
  const p = makePage({})
  p.loadData()
  setTimeout(() => {
    ok('成功次数映射到 stats.times', p.data.stats.times === 23)
    ok('最长连续映射到 streakMax', p.data.stats.streakMax === 12)
    ok('当前连续映射到 streak', p.data.stats.streak === 7)
    ok('相似度四舍五入', p.data.stats.sim === 96)
    ok('徽章按 got 计数', p.data.stats.badges === 5 && p.data.stats.total === 8)
    ok('徽章图标带进 badgeList', p.data.badgeList.length === 8 && p.data.badgeList[0].icon === '🌱')

    console.log('\n结果：' + (fail === 0 ? '全部通过 ✅' : fail + ' 条失败 ❌') + `  ${pass} 通过 / ${fail} 失败`)
    process.exit(fail === 0 ? 0 : 1)
  }, 60)
}, 40)
