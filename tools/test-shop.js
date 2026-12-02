// tools/test-shop.js —— F-34 积分商城 + 补签：余额、日期边界、幂等键、积分规则同源
// 用法（仓库根目录）： node tools/test-shop.js
//
// 为什么必须测：这几处写错都不会抛异常——
//   · 余额算错 → 积分越兑越多，或者明明够分却提示不足
//   · 补签日期边界写错 → 今天能补（作弊）、前天补不了（用户骂）
//   · requestId 不校验 → 连点两次扣两次分
//   · 两份 points.js 漂移 → 排行榜 320 分、商城只认 280 分
const path = require('path')

const shop = require(path.join(__dirname, '..', 'code', 'code', 'cloudfunctions', 'shop', 'lib', 'shop.js'))
const shopPoints = require(path.join(__dirname, '..', 'code', 'code', 'cloudfunctions', 'shop', 'lib', 'points.js'))
const rankPoints = require(path.join(__dirname, '..', 'code', 'code', 'cloudfunctions', 'getRanking', 'lib', 'points.js'))

let pass = 0
let fail = 0

function eq(actual, expected, title) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) { pass++; console.log('  ✅ ' + title) }
  else { fail++; console.log('  ❌ ' + title + '  期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual)) }
}
function ok(cond, title) { eq(!!cond, true, title) }

console.log('\n[1] 积分规则必须与 getRanking 同源')
// shop 云函数无法 require getRanking 的文件（云函数独立打包），只能复制一份。
// 这里把「两份必须一致」钉死：谁改了其中一份忘了另一份，测试立刻红。
eq(shopPoints.POINTS, rankPoints.POINTS, '两份 POINTS 常量完全一致')
const daySets = [
  ['2026-12-01'],
  ['2026-11-30', '2026-12-01', '2026-12-02'],
  ['2026-11-01', '2026-11-02', '2026-11-04', '2026-11-05', '2026-11-06'],
  []
]
daySets.forEach((days, i) => {
  eq(shopPoints.streakBonus(days), rankPoints.streakBonus(days), '连续奖励第 ' + (i + 1) + ' 组输入结果一致')
})
const statCases = [
  { successTimes: 10, hiddenTimes: 2, taskDone: 1, taskPublished: 3, routeDone: 1, streakBonus: 25 },
  { successTimes: 0, hiddenTimes: 0, taskDone: 0, taskPublished: 0, routeDone: 0, streakBonus: 0 },
  {}
]
statCases.forEach((s, i) => {
  eq(shopPoints.calcPoints(s), rankPoints.calcPoints(s), 'calcPoints 第 ' + (i + 1) + ' 组一致')
})

console.log('\n[2] 商品与余额')
eq(shop.itemById('makeup_1'), { id: 'makeup_1', type: 'makeup', cards: 1, cost: 80 }, '单张补签卡：80 分 / 1 张')
eq(shop.itemById('makeup_5'), { id: 'makeup_5', type: 'makeup', cards: 5, cost: 350 }, '五张补签卡：350 分 / 5 张')
eq(shop.itemById('nope'), null, '不存在的商品返回 null')
ok(shop.ITEMS.length >= 2, '商品清单至少两档')
const single = shop.itemById('makeup_1')
const bundle = shop.itemById('makeup_5')
ok(bundle.cost < single.cost * 5, '多买必须更便宜（350 < 80×5），否则没人买五张装')

eq(shop.balanceOf(100, 30), 70, '余额 = 获得 - 消费')
eq(shop.balanceOf(30, 100), 0, '消费超过获得时余额归零，不显示负数')
eq(shop.balanceOf('100', '30'), 70, '字符串数字也能算')
eq(shop.balanceOf(null, 5), 0, '空值当 0')
eq(shop.balanceOf(undefined, undefined), 0, '全空返回 0')

ok(shop.canRedeem(100, 80), '积分够 → 可兑换')
ok(shop.canRedeem(80, 80), '刚好够 → 可兑换')
ok(!shop.canRedeem(79, 80), '差 1 分 → 不可兑换')
ok(!shop.canRedeem(100, 0), '价格为 0 的商品不允许兑换（防脏数据白拿）')
ok(!shop.canRedeem(100, -5), '负价格不允许兑换')
ok(shop.canRedeem('100', '80'), '字符串参数也能判断')

console.log('\n[3] 兑换幂等键')
ok(shop.normalizeRequestId('rd_abc12345'), '正常 id 通过')
ok(shop.normalizeRequestId('a'.repeat(64)), '64 字符（上限）通过')
eq(shop.normalizeRequestId('a'.repeat(65)), '', '超长 id 拒绝')
eq(shop.normalizeRequestId('short'), '', '太短的 id 拒绝')
eq(shop.normalizeRequestId('rd_abc 123'), '', '含空格拒绝')
eq(shop.normalizeRequestId('rd_abc$123'), '', '含非法字符拒绝')
eq(shop.normalizeRequestId(''), '', '空串拒绝')
eq(shop.normalizeRequestId(null), '', 'null 拒绝')
eq(shop.normalizeRequestId('  rd_abc12345  '), 'rd_abc12345', '前后空格先 trim')

console.log('\n[4] 日期工具（UTC+8）')
eq(shop.toDayKey(new Date('2026-12-02T15:00:00Z')), '2026-12-02', 'UTC 15:00 是北京 23:00，仍是当天')
eq(shop.toDayKey(new Date('2026-12-02T17:00:00Z')), '2026-12-03', 'UTC 17:00 已过北京零点，算次日')
eq(shop.toDayKey(new Date('2026-01-01T00:30:00Z')), '2026-01-01', '北京 08:30 仍是元旦')
eq(shop.toDayKey('not a date'), '', '非法日期返回空串')
eq(shop.addDays('2026-12-01', 1), '2026-12-02', '加一天')
eq(shop.addDays('2026-11-30', 1), '2026-12-01', '跨月进位')
eq(shop.addDays('2026-12-31', 1), '2027-01-01', '跨年进位')
eq(shop.addDays('2026-03-01', -1), '2026-02-28', '平年 2 月回退正确')
eq(shop.addDays('2026-01-01', -1), '2025-12-31', '跨年回退')
eq(shop.addDays('bad', 1), '', '非法输入返回空串')

ok(shop.isDayKey('2026-12-02'), '正常日期通过')
ok(shop.isDayKey('2024-02-29'), '闰年 2-29 通过')
ok(!shop.isDayKey('2026-02-29'), '平年 2-29 不存在')
ok(!shop.isDayKey('2026-02-31'), '2-31 不存在')
ok(!shop.isDayKey('2026-13-01'), '13 月不存在')
ok(!shop.isDayKey('2026-1-2'), '未补零的格式拒绝')
ok(!shop.isDayKey(''), '空串拒绝')
ok(!shop.isDayKey(null), 'null 拒绝')

console.log('\n[5] 补签日期边界')
const TODAY = '2026-12-02'
ok(shop.canMakeupDay('2026-12-01', TODAY, {}, {}), '昨天可以补')
ok(shop.canMakeupDay('2026-11-26', TODAY, {}, {}), '窗口最后一天（前 6 天）可以补')
ok(!shop.canMakeupDay('2026-11-25', TODAY, {}, {}), '超出窗口（前 7 天）不能补')
ok(!shop.canMakeupDay(TODAY, TODAY, {}, {}), '今天不能补（今天该去真打卡）')
ok(!shop.canMakeupDay('2026-12-03', TODAY, {}, {}), '未来日期不能补')
ok(!shop.canMakeupDay('2026-12-01', TODAY, { '2026-12-01': 1 }, {}), '已经打过卡的一天不能再补')
ok(!shop.canMakeupDay('2026-12-01', TODAY, {}, { '2026-12-01': 1 }), '已经补过的一天不能重复补')
ok(!shop.canMakeupDay('2026-02-31', TODAY, {}, {}), '不存在的日期不能补')
ok(shop.canMakeupDay('2026-11-25', TODAY, {}, {}, 7), '窗口可配置：放宽到 7 天时前 7 天可补')

console.log('\n[6] 最近 7 天状态')
const doneSet = { '2026-12-01': 1, '2026-11-30': 1 }
const madeupSet = { '2026-11-29': 1 }
const days = shop.recentDays(TODAY, doneSet, madeupSet)
eq(days.length, 7, '返回 7 天（含今天）')
eq(days[0].dayKey, TODAY, '第一条是今天（倒序，最上面最方便）')
eq(days[6].dayKey, '2026-11-26', '最后一条是前 6 天')
eq(days[0].canMakeup, false, '今天不可补')
eq(days[1].done, true, '昨天标记为已打卡')
eq(days[1].canMakeup, false, '已打卡的那天不可补')
eq(days[2].done, true, '前天标记为已打卡')
eq(days[3].madeup, true, '三天前标记为已补签')
eq(days[3].canMakeup, false, '已补签的那天不可补')
eq(days[4].canMakeup, true, '四天前漏签 → 可补')
eq(days[4].done, false, '四天前确实没打卡')

// ============ 7. 商城页（pages/shop）============
// 页面层自己做了一次「数据 -> 视图」的翻译：商品名走语言包、能不能兑换、日期怎么称呼。
// 翻错不会报错，只会显示成「makeup_1」或者按钮永远可点。
const toasts = []
let calls = 0
global.wx = {
  cloud: {
    callFunction() {
      calls++
      return Promise.resolve({ result: { code: 0, duplicate: false, balance: 0, cards: 0 } })
    }
  },
  showToast(o) { toasts.push(o) },
  showModal() {},
  setNavigationBarTitle() {}
}
const APP = {
  globalData: { language: 'zh', darkMode: false, fontScale: 'md', userInfo: { source: 'wechat' } },
  applyNavBar() {}
}
global.getApp = () => APP

let captured = null
global.Page = cfg => { captured = cfg }

const SHOP_PAGE = path.join(__dirname, '..', 'code', 'code', 'pages', 'shop', 'shop.js')

function makePage(file) {
  captured = null
  delete require.cache[require.resolve(file)]
  require(file)
  const page = Object.assign({}, captured)
  page.data = JSON.parse(JSON.stringify(captured.data || {}))
  page.setData = function (patch, cb) {
    Object.keys(patch).forEach(k => { this.data[k] = patch[k] })
    if (cb) cb()
  }
  return page
}

console.log('\n[7] 商城页数据组装')
const i18n = require(path.join(__dirname, '..', 'code', 'code', 'utils', 'i18n.js'))
const t = i18n.zh.shop
const page = makePage(SHOP_PAGE)
page.data.lang = i18n.zh

const apiReply = {
  todayKey: '2026-12-02',
  earned: 320,
  spent: 100,
  balance: 220,
  cards: 1,
  items: [
    { id: 'makeup_1', type: 'makeup', cost: 80, cards: 1 },
    { id: 'makeup_5', type: 'makeup', cost: 350, cards: 5 }
  ],
  days: [
    { dayKey: '2026-12-02', done: false, madeup: false, canMakeup: false },
    { dayKey: '2026-12-01', done: true, madeup: false, canMakeup: false },
    { dayKey: '2026-11-30', done: false, madeup: false, canMakeup: true }
  ]
}
page.applyData(apiReply)

eq(page.data.balance, 220, '余额照搬云函数结果，页面不自己算')
eq(page.data.earnedText, '累计获得 320', '累计获得按模板拼')
eq(page.data.spentText, '已消费 100', '已消费按模板拼')
eq(page.data.items[0].name, '补签卡 ×1', '商品名走语言包而不是 id')
eq(page.data.items[1].name, '补签卡 ×5', '第二档商品名也映射到了')
eq(page.data.items[0].affordable, true, '80 分的商品买得起')
eq(page.data.items[1].affordable, false, '350 分的商品买不起 → 按钮置灰')
eq(page.data.days[0].label, '今天', '今天的称呼')
eq(page.data.days[1].label, '昨天', '昨天的称呼')
eq(page.data.days[2].label, '11-30', '更早的日期显示 MM-DD')
eq(page.data.days[0].stateText, '今天还没打卡', '今天未打卡的文案')
eq(page.data.days[1].stateText, '已打卡', '已打卡文案')
eq(page.data.days[2].stateCls, 'miss', '漏签状态类名')
eq(page.data.days[2].canMakeup, true, '有卡 + 官方说可补 → 按钮出现')

// 没卡：云函数说可补，页面也不能给按钮
page.applyData(Object.assign({}, apiReply, { cards: 0 }))
eq(page.data.days[2].canMakeup, false, '补签卡为 0 时不出补签按钮')

console.log('\n[8] 页面拦截（不发多余请求）')
page.applyData(apiReply)
page.data.busy = false
toasts.length = 0
calls = 0
page.onRedeem({ currentTarget: { dataset: { id: 'makeup_5' } } })
eq(toasts[toasts.length - 1].title, t.notEnough, '买不起时直接提示积分不足')
eq(calls, 0, '买不起不该发兑换请求')

toasts.length = 0
page.data.cards = 0
page.onMakeup({ currentTarget: { dataset: { day: '2026-11-30' } } })
eq(toasts[toasts.length - 1].title, t.noCardTip, '没卡时提示先去兑换')
eq(calls, 0, '没卡不该发补签请求')

console.log('\n[9] 首屏不重复请求')
calls = 0
const p2 = makePage(SHOP_PAGE)
p2.data.lang = i18n.zh
p2.onLoad()
p2.onShow()
eq(calls, 1, 'onLoad + onShow 连着触发时只发一次 list 请求')

console.log('\n结果：' + (fail === 0 ? '全部通过 ✅' : '存在失败 ❌') + '  ' + pass + ' 通过 / ' + fail + ' 失败')
process.exit(fail === 0 ? 0 : 1)
