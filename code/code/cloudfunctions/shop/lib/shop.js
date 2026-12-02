// cloudfunctions/shop/lib/shop.js —— 积分商城 / 补签的纯函数（不碰数据库，可本地单测）
//
// 把这些抽出来的原因：余额判断、补签日期边界、兑换幂等键三件事写错都**不报错**，
// 只会表现为「积分越兑越多」「昨天能补、前天不能补」「连点两次扣两次」。
//
// 时区口径：全项目统一 UTC+8（与 voiceCheckin 的 dayKey、getBadges 的连续天数一致），
// 不用服务器本地时区，否则海外机器上「今天」会错一天。

const crypto = require('crypto')

// 商品清单写死在代码里（本轮不引入 shop_items 集合）：
// 课程项目商品就这几档，放集合里反而要用户手动灌数据、还会出现「集合空 → 商城空白」。
// 以后要运营化，把 ITEMS 迁到集合即可，前端只认 id / cost / cards 三个字段。
const ITEMS = [
  { id: 'makeup_1', type: 'makeup', cards: 1, cost: 80 },
  { id: 'makeup_5', type: 'makeup', cards: 5, cost: 350 },
  // 称号：一次性购买、永久拥有，同时只能装备一个。
  // 名称与描述放 i18n（服务端只认 id），这样中英文切换不需要查库。
  { id: 'title_scout', type: 'title', cost: 120 },
  { id: 'title_light', type: 'title', cost: 160 },
  { id: 'title_spell', type: 'title', cost: 200 },
  { id: 'title_seeker', type: 'title', cost: 260 }
]

const TITLES = ITEMS.filter(it => it.type === 'title')

const MAX_DOC_ID = 120

const DAY_MS = 86400000
const MAX_BACK_DAYS = 6      // 补签窗口：今天往前数 6 天（含昨天共 6 天可补）
const RECENT_DAYS = 7        // 商城页展示最近 7 天（含今天）

// Date -> 'YYYY-MM-DD'（UTC+8）
function toDayKey(date) {
  const d = date instanceof Date ? date : new Date(date)
  if (isNaN(d.getTime())) return ''
  const shifted = new Date(d.getTime() + 8 * 3600 * 1000)
  return shifted.toISOString().slice(0, 10)
}

// 'YYYY-MM-DD' 加减天数
function addDays(dayKey, n) {
  const t = Date.parse(dayKey + 'T00:00:00Z')
  if (isNaN(t)) return ''
  return new Date(t + n * DAY_MS).toISOString().slice(0, 10)
}

function isDayKey(v) {
  if (typeof v !== 'string') return false
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const t = Date.parse(v + 'T00:00:00Z')
  if (isNaN(t)) return false
  // Date.parse 会把 2026-02-31 这类「不存在的日期」规范化到 3 月，
  // 回写比对原始字符串才能识别出来（直接比 addDays 会一起被规范化，永远相等）
  return new Date(t).toISOString().slice(0, 10) === v
}

function itemById(id) {
  for (let i = 0; i < ITEMS.length; i++) {
    if (ITEMS[i].id === id) return ITEMS[i]
  }
  return null
}

// 余额 = 已获得 - 已消费。理论上不会为负，真为负也只显示 0（不让 UI 出现 -20）
function balanceOf(earned, spent) {
  const e = Number(earned) || 0
  const s = Number(spent) || 0
  const v = e - s
  return v > 0 ? v : 0
}

function canRedeem(balance, cost) {
  const c = Number(cost) || 0
  if (c <= 0) return false
  return (Number(balance) || 0) >= c
}

// 兑换幂等键：前端每次点击生成一个，服务端拿它当 redemptions 的 _id。
// 连点两次时第二次会撞 _id（唯一约束），直接返回「已处理」，不会重复扣分。
function normalizeRequestId(v) {
  const s = String(v == null ? '' : v).trim()
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(s)) return ''
  return s
}

// user_items 的 _id：ui_<openid>_<itemId>
// 一个人一样东西只会有一条记录（称号是「拥有关系」而不是「数量」），
// 重复购买撞主键 → 天然幂等，不会写出两条也不会扣两次分。
function itemDocId(openid, itemId) {
  const o = String(openid == null ? '' : openid).trim()
  const i = String(itemId == null ? '' : itemId).trim()
  if (!o || !i) return ''
  const raw = ('ui_' + o + '_' + i).replace(/[.$]/g, '_')
  if (raw.length <= MAX_DOC_ID) return raw
  return 'ui_' + crypto.createHash('md5').update(o + '_' + i).digest('hex')
}

// 装备校验。'' 表示卸下（永远合法）；其余必须是「已拥有的称号」。
// 返回 { ok, itemId, reason }，reason 让云函数能回具体原因，
// 而不是笼统的「操作失败」——前端才知道该提示「先购买」还是「没这个称号」。
function equipable(itemId, ownedIds) {
  const id = String(itemId == null ? '' : itemId).trim()
  if (id === '') return { ok: true, itemId: '', reason: '' }
  const item = itemById(id)
  if (!item || item.type !== 'title') return { ok: false, itemId: '', reason: 'NO_SUCH_TITLE' }
  const owned = (ownedIds || []).some(x => String(x) === id)
  if (!owned) return { ok: false, itemId: '', reason: 'NOT_OWNED' }
  return { ok: true, itemId: id, reason: '' }
}

// 从 user_items 记录里取「我拥有的称号 id 列表」（脏数据/已下架商品自动过滤）
function ownedTitleIds(docs) {
  const out = []
  ;(docs || []).forEach(d => {
    const id = String((d && d.itemId) || '')
    const item = itemById(id)
    if (item && item.type === 'title' && out.indexOf(id) < 0) out.push(id)
  })
  return out
}

// 某一天能不能补签
// todayKey：今天；doneSet：已打卡日集合；madeupSet：已补签日集合
// 规则：必须是合法日期、在今天之前、在窗口内、没打过卡、没补过
function canMakeupDay(dayKey, todayKey, doneSet, madeupSet, maxBack) {
  if (!isDayKey(dayKey) || !isDayKey(todayKey)) return false
  if (dayKey >= todayKey) return false                    // 今天与未来不补，今天该去真打卡
  const back = Number(maxBack == null ? MAX_BACK_DAYS : maxBack)
  const earliest = addDays(todayKey, -back)               // 窗口最早一天（含）
  if (dayKey < earliest) return false
  if (doneSet && doneSet[dayKey]) return false
  if (madeupSet && madeupSet[dayKey]) return false
  return true
}

// 最近 N 天（含今天）的状态，倒序展示更顺手：今天在最上面
// 返回 [{ dayKey, done, madeup, canMakeup }]
function recentDays(todayKey, doneSet, madeupSet, count) {
  const n = Number(count) || RECENT_DAYS
  const out = []
  for (let i = 0; i < n; i++) {
    const dayKey = addDays(todayKey, -i)
    if (!dayKey) continue
    out.push({
      dayKey,
      done: !!(doneSet && doneSet[dayKey]),
      madeup: !!(madeupSet && madeupSet[dayKey]),
      canMakeup: canMakeupDay(dayKey, todayKey, doneSet, madeupSet)
    })
  }
  return out
}

module.exports = {
  ITEMS,
  TITLES,
  DAY_MS,
  MAX_BACK_DAYS,
  RECENT_DAYS,
  toDayKey,
  addDays,
  isDayKey,
  itemById,
  itemDocId,
  equipable,
  ownedTitleIds,
  balanceOf,
  canRedeem,
  normalizeRequestId,
  canMakeupDay,
  recentDays
}
