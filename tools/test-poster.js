// tools/test-poster.js —— 打卡海报（canvas 绘制逻辑）的本地回归测试
// 用法（仓库根目录）： node tools/test-poster.js
//
// 为什么必须测：canvas 绘制没有 DOM、没法在终端"看一眼"，改一行坐标就可能把数字画到卡片外面。
// 这里用一个假的 ctx 记录所有绘制调用，把「画了什么、画在哪个坐标、字号多大」钉住；
// 同时覆盖字宽自适应（fitFont）与截断（ellipsis）这两个容易越界的地方。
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
    save: () => ops.push(['save']),
    restore: () => ops.push(['restore']),
    scale: (x, y) => ops.push(['scale', x, y]),
    createLinearGradient: () => ({ addColorStop: () => {} }),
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
// 单例：poster.js 在模块顶层就 getApp() 了，换函数没用，必须改同一个对象
const APP = {
  globalData: { userInfo: USER, language: 'zh', darkMode: false },
  applyNavBar() {}, applyTabBarLang() {}, refreshNotificationBadge() {}
}
const BADGES = [
  { id: 'first', got: true }, { id: 'lark', got: true }, { id: 'marathon', got: true },
  { id: 'explorer', got: true }, { id: 'perfect', got: true }, { id: 'nightOwl', got: false },
  { id: 'taskMaster', got: false }, { id: 'taskPublisher', got: false }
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
  // draw() 只需要 select(...).fields(...).exec(cb)
  createSelectorQuery: () => ({
    in() { return this },
    select() { return this },
    fields() { return this },
    exec(cb) { setTimeout(() => cb([{ node: { getContext: () => makeCtx(), width: 600, height: 968 }, width: 300, height: 484 }]), 0) }
  })
}

let pageCfg = null
global.Page = cfg => { pageCfg = cfg }
require(path.join(__dirname, '..', 'code', 'code', 'pages', 'poster', 'poster.js'))

// 造一个可用的页面实例：data + setData 合并语义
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

const STATS = { times: 23, streak: 7, points: 9, sim: 96, badges: 5, total: 8 }

console.log('海报绘制')
{
  const p = makePage({ nickname: '黄景煌', dateText: '2026.12.02', stats: STATS, loading: false })
  const ctx = makeCtx()
  p.paint(ctx)

  const texts = ctx.ops.filter(o => o[0] === 'fillText')
  const has = s => texts.some(o => String(o[1]).indexOf(s) >= 0)

  ok('画出标题', has('我的打卡成绩单'))
  ok('画出昵称', has('黄景煌'))
  ok('画出日期', has('2026.12.02'))
  ok('画出累计打卡标签', has('累计打卡'))
  ok('画出连续天数标签', has('连续天数'))
  ok('画出点亮点位标签', has('点亮点位'))
  ok('连续天数取 current=7', texts.some(o => o[1] === '7' || o[1] === '7 d'))
  ok('最高相似度四舍五入为整数', has('96%'))
  ok('徽章显示 5/8', has('5/8'))

  // 数字必须落在卡片内（卡片 x:16~284, y:58~444）
  const nums = texts.filter(o => ['23', '7', '9'].indexOf(String(o[1])) >= 0)
  ok('三个主数字都画出来了', nums.length >= 3)
  ok('主数字 y 在卡片内', nums.every(o => o[3] > 58 && o[3] < 444))
  ok('主数字 x 在卡片内', nums.every(o => o[2] > 16 && o[2] < 284))
  ok('三个主数字横向不重叠', new Set(nums.map(o => Math.round(o[2]))).size >= 3)

  // 所有文本都要在画布内（300×484），否则导出就是被裁掉
  ok('所有文本 y 不越界', texts.every(o => o[3] > 0 && o[3] < 484))
  ok('所有文本 x 不越界', texts.every(o => o[2] >= 0 && o[2] <= 300))

  ok('圆角矩形画了卡片 + 胶囊 + 咒语框', ctx.ops.filter(o => o[0] === 'arcTo').length >= 3 * 4)
  ok('虚线框用 save/restore 包裹', ctx.ops.some(o => o[0] === 'save') && ctx.ops.some(o => o[0] === 'restore'))
}

console.log('字号自适应与截断')
{
  const p = makePage({ nickname: '一个非常非常非常长的微信昵称需要截断', dateText: '2026.12.02', stats: STATS })
  const ctx = makeCtx()
  p.paint(ctx)
  const nick = ctx.ops.filter(o => o[0] === 'fillText').find(o => String(o[1]).indexOf('一个非常') === 0)
  ok('超长昵称被截断', !!nick && String(nick[1]).endsWith('…'))
  ok('截断后宽度不超过框宽', !!nick && ctx.measureText(nick[1]).width <= 160 + 0.01)
}
{
  const p = makePage({})
  const ctx = makeCtx()
  const longEn = 'Integrity in mind, excellence in practice'
  const size = p.fitFont(ctx, longEn, 240, 13, 9, 'bold')
  ok('fitFont 会缩到更小字号', size < 13 && size >= 9)
  ok('fitFont 结果能塞进 maxWidth', ctx.measureText(longEn).width <= 240 + 0.01)

  // 极窄框：缩到下限仍放不下 —— 必须停在下限而不是死循环
  const tiny = p.fitFont(ctx, longEn, 20, 13, 9, 'bold')
  ok('放不下时停在下限 9px', tiny === 9)
  ok('停在下限后字号与返回一致', ctx.font.indexOf('9px') >= 0)

  const cut = p.ellipsis(ctx, longEn, 60)
  ok('ellipsis 以省略号结尾', cut.endsWith('…'))
  ok('ellipsis 结果不超宽', ctx.measureText(cut).width <= 60 + 0.01)
}

console.log('低版本兼容')
{
  const p = makePage({ nickname: '小明', dateText: '2026.12.02', stats: STATS })
  const ctx = makeCtx({ lineDash: false }) // 没有 setLineDash 的老基础库
  let threw = false
  try { p.paint(ctx) } catch (e) { threw = true }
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
  console.log('\n结果：' + (fail === 0 ? '全部通过 ✅' : fail + ' 条失败 ❌') + `  ${pass} 通过 / ${fail} 失败`)
  process.exit(fail === 0 ? 0 : 1)
}, 200)
