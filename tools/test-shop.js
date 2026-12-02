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
const fnCalls = []   // 记录每次 callFunction 的参数，用来断言「发的是哪个 action」
let calls = 0
global.wx = {
  cloud: {
    callFunction(o) {
      calls++
      fnCalls.push(o)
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

console.log('\n[6.5] 称号：_id 幂等与装备校验')
// 这几条是「不报错只出错」的典型：_id 不唯一 → 同一称号写出两条；
// 装备不校验拥有 → 直接改 users.title 就能白嫖任何称号。
eq(shop.TITLES.length, 4, '称号共 4 档')
ok(shop.TITLES.every(t => t.type === 'title'), 'TITLES 里全是称号')
ok(shop.TITLES.every(t => t.cost > 0), '每档称号都有价格')
const costs = shop.TITLES.map(t => t.cost)
eq(costs.slice().sort((a, b) => a - b).join(','), costs.join(','), '价格按档位递增（列表顺序即可读）')

eq(shop.itemDocId('oABC', 'title_scout'), 'ui_oABC_title_scout', '称号 _id = ui_<openid>_<itemId>')
eq(shop.itemDocId('oABC', 'title_scout'), shop.itemDocId('oABC', 'title_scout'), '同一个输入永远得到同一个 _id（幂等的基础）')
ok(shop.itemDocId('oABC', 'title_scout') !== shop.itemDocId('oABC', 'title_spell'), '不同称号的 _id 不同')
eq(shop.itemDocId('', 'title_scout'), '', '缺 openid 返回空串，不生成非法 _id')
eq(shop.itemDocId('oABC', ''), '', '缺 itemId 返回空串')
ok(shop.itemDocId('o.A$B', 'title_scout').indexOf('.') < 0, '点号被替换（云开发 _id 不允许）')
ok(shop.itemDocId('o.A$B', 'title_scout').indexOf('$') < 0, '美元符被替换')
const longId = shop.itemDocId('o'.repeat(200), 'title_scout')
ok(longId.length <= 120, '超长 _id 退回 md5（实际 ' + longId.length + ' 字符）')
ok(longId.indexOf('ui_') === 0, 'md5 版仍带前缀')

const eqOwn = shop.equipable('title_scout', ['title_scout'])
eq(eqOwn.ok, true, '已拥有的称号可以装备')
eq(eqOwn.itemId, 'title_scout', '装备结果是请求的那个 id')
const eqNot = shop.equipable('title_spell', ['title_scout'])
eq(eqNot.ok, false, '没买过的称号不能装备')
eq(eqNot.reason, 'NOT_OWNED', '原因是可以区分的 NOT_OWNED（前端才能提示「先购买」）')
eq(shop.equipable('', ['title_scout']).ok, true, '传空串表示卸下，永远合法')
eq(shop.equipable('', ['title_scout']).itemId, '', '卸下后装备 id 为空')
eq(shop.equipable('makeup_1', ['makeup_1']).reason, 'NO_SUCH_TITLE', '补签卡不是称号，不能装备')
eq(shop.equipable('title_gone', ['title_gone']).reason, 'NO_SUCH_TITLE', '已下架的称号 id 不能装备')

eq(shop.ownedTitleIds([{ itemId: 'title_scout' }, { itemId: 'makeup_1' }, { itemId: 'title_scout' }]).join(','),
  'title_scout', '拥有列表去掉补签卡与重复项')
eq(shop.ownedTitleIds([]).length, 0, '空列表不报错')
eq(shop.ownedTitleIds(null).length, 0, 'null 不报错（集合为空时的出参）')
eq(shop.ownedTitleIds([{ itemId: 'title_gone' }, {}]).length, 0, '已下架和脏数据都被过滤')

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
    { id: 'makeup_5', type: 'makeup', cost: 350, cards: 5 },
    { id: 'title_scout', type: 'title', cost: 120 },
    { id: 'title_light', type: 'title', cost: 160 },
    { id: 'title_spell', type: 'title', cost: 200 },
    { id: 'title_seeker', type: 'title', cost: 260 }
  ],
  myTitles: ['title_scout'],
  equippedTitle: 'title_scout',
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
eq(page.data.makeupItems.length, 2, '补签卡与称号分流：补签卡区只放 makeup')
eq(page.data.titleItems.length, 4, '称号区放 4 个称号')
eq(page.data.makeupItems[0].name, '补签卡 ×1', '商品名走语言包而不是 id')
eq(page.data.makeupItems[1].name, '补签卡 ×5', '第二档商品名也映射到了')
eq(page.data.makeupItems[0].affordable, true, '80 分的商品买得起')
eq(page.data.makeupItems[1].affordable, false, '350 分的商品买不起 → 按钮置灰')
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

console.log('\n[7.1] 称号三态（已装备 / 已拥有 / 未购买）')
// 三态判断写错不会报错，只会让「已装备」的按钮显示成「兑换」，点一下白扣一次分
const titleOf = (p, id) => (p.data.titleItems || []).filter(i => i.id === id)[0]

const scout = titleOf(page, 'title_scout')
eq(scout.owned, true, '买过的称号标记为已拥有')
eq(scout.equipped, true, '当前装备的称号')
eq(scout.btnText, '已装备', '已装备的按钮文案')
eq(scout.btnKind, 'on', '已装备的按钮样式')
eq(scout.icon, '👂', '称号图标按 id 映射，不依赖语言包')
eq(scout.name, '寻声者', '称号名走语言包')

const light = titleOf(page, 'title_light')
eq(light.owned, false, '没买过的称号不是已拥有')
eq(light.equipped, false, '没买过当然也没装备')
eq(light.affordable, true, '220 分买得起 160 分的称号')
eq(light.btnText, '兑换', '没买过 → 显示兑换')
eq(light.btnKind, 'buy', '没买过 → 主色按钮')

const seeker = titleOf(page, 'title_seeker')
eq(seeker.affordable, false, '260 分的称号超出 220 分余额')
eq(seeker.btnText, '积分不足', '买不起时不显示兑换')
eq(seeker.btnKind, 'off', '买不起 → 置灰')

// 拥有但没装备：按钮要变成「装备」，不能还是「兑换」
page.applyData(Object.assign({}, apiReply, { equippedTitle: '' }))
const scout2 = titleOf(page, 'title_scout')
eq(scout2.owned, true, '卸下后仍然拥有')
eq(scout2.equipped, false, '卸下后不再是已装备')
eq(scout2.btnText, '装备', '拥有但未装备 → 显示装备')
eq(scout2.btnKind, 'own', '拥有未装备 → 描边按钮')

// 服务端回了一个已经下架的称号 id：不能渲染成空白标签
page.applyData(Object.assign({}, apiReply, { equippedTitle: 'title_removed' }))
eq(titleOf(page, 'title_scout').equipped, false, '装备了一个不存在的 id 时按未装备处理')
eq(titleOf(page, 'title_scout').btnText, '装备', '此时按钮回到「装备」')

console.log('\n[7.2] 装备交互')
page.applyData(apiReply)   // 装备状态回到 title_scout
page.data.busy = false
calls = 0; fnCalls.length = 0
page.onEquip({ currentTarget: { dataset: { id: 'title_scout' } } })
eq(calls, 1, '点已装备的称号会发请求')
eq(fnCalls[0].data.action, 'equip', '走 equip action')
eq(fnCalls[0].data.itemId, '', '再点一次已装备的称号 = 卸下（传空串）')

page.applyData(Object.assign({}, apiReply, { equippedTitle: '' }))
page.data.busy = false
calls = 0; fnCalls.length = 0
page.onEquip({ currentTarget: { dataset: { id: 'title_scout' } } })
eq(fnCalls[0].data.itemId, 'title_scout', '未装备的点一下 = 穿上')

page.data.busy = false
toasts.length = 0
calls = 0; fnCalls.length = 0
page.onRedeem({ currentTarget: { dataset: { id: 'title_seeker' } } })
eq(toasts[toasts.length - 1].title, t.notEnough, '买不起的称号直接提示积分不足')
eq(calls, 0, '买不起的称号不发请求')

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

// ============ 10. 兑换称号后自动装备 ============
// 买称号就是为了戴，让用户再点一次「装备」是多余步骤；这段链路是异步的，
// 只能放在 async 块里跑，所以汇总输出也挪到这里，避免同步退出把异步结果吞掉。
;(async () => {
  console.log('\n[10] 兑换称号后自动装备')

  // 前面用例的 then 链还排在微任务队列里（onEquip / onShow 都会补一次 list），
  // 先让它们跑完再清计数，否则上一段的请求会算到这一段头上。
  await new Promise(r => setTimeout(r, 0))
  fnCalls.length = 0
  calls = 0

  const p3 = makePage(SHOP_PAGE)
  p3.data.lang = i18n.zh
  p3.applyData(apiReply)
  p3.data.busy = false
  const buyItem = p3.data.titleItems.filter(i => i.id === 'title_light')[0]
  calls = 0; fnCalls.length = 0
  p3.doRedeem(buyItem)
  eq(calls, 1, '确认后发出兑换请求')
  eq(fnCalls[0].data.action, 'redeem', '第一步是 redeem')
  eq(fnCalls[0].data.itemId, 'title_light', '兑换的是点中的那个称号')
  ok(fnCalls[0].data.requestId && fnCalls[0].data.requestId.length >= 8, '兑换带幂等键')

  // 等 then 链跑完（redeem 成功 → 自动 equip → 刷新列表）
  await new Promise(r => setTimeout(r, 0))
  ok(fnCalls.length >= 2, '兑换成功后紧接着发装备请求（共 ' + fnCalls.length + ' 次调用）')
  eq(fnCalls[1].data.action, 'equip', '第二步是 equip，不需要用户再点一次')
  eq(fnCalls[1].data.itemId, 'title_light', '装备的就是刚买的那个称号')
})().catch(err => {
  fail++
  console.log('  ❌ 异步用例异常：' + (err && err.message))
}).then(() => {
  console.log('\n结果：' + (fail === 0 ? '全部通过 ✅' : '存在失败 ❌') + '  ' + pass + ' 通过 / ' + fail + ' 失败')
  process.exit(fail === 0 ? 0 : 1)
})
