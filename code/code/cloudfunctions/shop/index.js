// 云函数：shop —— 积分商城 + 补签 + 称号
//  - action=list（默认）：我的积分余额（已获得/已消费）、补签卡数量、商品清单、最近 7 天打卡状态、已拥有/已装备称号
//  - action=redeem      ：兑换商品，用 requestId 做幂等键，扣积分并发货
//  - action=equip       ：装备/卸下称号（itemId 传空串表示卸下）
//  - action=useMakeup   ：消耗 1 张补签卡补某一天
// 依赖集合：redemptions（兑换流水）、makeup_days（补签日）、user_items（称号拥有关系）、users（makeupCards / title）、records
//
// ⚠️ 积分不落库：项目里积分是 getRanking 实时算的（避免累加字段写错一次就永久失真），
//    所以商城的「余额」也必须是算出来的：余额 = 实时获得的积分 - 兑换流水总计。
//    这里用 count + 按天聚合精确复刻 getRanking 的四个口径，实测比拉全量记录轻得多。
//
// ⚠️ 补签不写 records：只写 makeup_days，由 getBadges 在算连续天数时并入日期集合。
//    若直接往 records 写一条假记录，会把「点亮点位」「成功次数」「积分」一起带偏。
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const $ = db.command.aggregate

const points = require('./lib/points')
const shop = require('./lib/shop')

// 打卡口径：排除 type='text' 的心情动态（与 getRanking / getBadges 完全一致）
const nonTextType = db.command.or([db.command.exists(false), db.command.neq('text')])

function isMissingCollection(e) {
  const msg = (e && (e.errMsg || e.message)) || ''
  return (e && e.errCode === -502005) || /collection not exist|Db or Table not exist/i.test(msg)
}

// 兑换流水的 _id 冲突 = 重复提交，不是错误
function isDuplicateId(e) {
  const msg = (e && (e.errMsg || e.message)) || ''
  return (e && e.errCode === -502001) || /duplicate|already exist/i.test(msg)
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { code: -1, msg: '请先登录' }

  const action = event.action || 'list'
  const todayKey = shop.toDayKey(new Date())

  try {
    if (action === 'list') return await listAll(OPENID, todayKey)
    if (action === 'redeem') return await redeem(OPENID, event)
    if (action === 'equip') return await equip(OPENID, event)
    if (action === 'useMakeup') return await useMakeup(OPENID, event, todayKey)
    return { code: -1, msg: '未知操作' }
  } catch (e) {
    console.error('shop 云函数失败：', e)
    if (isMissingCollection(e)) {
      return { code: -2, msg: '商城集合未创建，请在云开发控制台新建 redemptions、makeup_days 与 user_items 集合' }
    }
    return { code: -1, msg: '操作失败：' + (e.errMsg || e.message) }
  }
}

// ============ 列表 ============
async function listAll(openid, todayKey) {
  const sinceKey = shop.addDays(todayKey, -(shop.RECENT_DAYS - 1))
  const [earned, spent, cards, doneSet, madeupSet, titleState] = await Promise.all([
    earnedPoints(openid),
    spentPoints(openid),
    myCards(openid),
    doneDays(openid, sinceKey),
    madeupDays(openid, sinceKey),
    myTitleState(openid)
  ])

  return {
    code: 0,
    todayKey,
    earned,
    spent,
    balance: shop.balanceOf(earned, spent),
    cards,
    items: shop.ITEMS,
    titles: shop.TITLES,
    myTitles: titleState.owned,
    equippedTitle: titleState.title,
    days: shop.recentDays(todayKey, doneSet, madeupSet)
  }
}

// 我拥有的称号 + 当前装备的称号
// user_items 集合没建时不报错：称号只是增值功能，不该连累补签卡和补签列表。
async function myTitleState(openid) {
  let owned = []
  try {
    const res = await db.collection('user_items')
      .where({ openid: openid })
      .field({ itemId: true })
      .limit(50)
      .get()
    owned = shop.ownedTitleIds(res.data)
  } catch (e) {
    if (!isMissingCollection(e)) throw e
    console.warn('user_items 集合未创建，称号功能暂不可用')
  }
  return { owned: owned, title: await myEquippedTitle(openid) }
}

async function myEquippedTitle(openid) {
  try {
    const res = await db.collection('users')
      .where({ openid: openid })
      .field({ title: true })
      .limit(1)
      .get()
    const id = String((res.data && res.data[0] && res.data[0].title) || '')
    // 商品下架 / id 被改过时按「未装备」处理，避免前端渲染一个查不到名字的空标签
    return shop.itemById(id) ? id : ''
  } catch (e) {
    return ''
  }
}

// ============ 兑换 ============
async function redeem(openid, event) {
  const item = shop.itemById(String(event.itemId || ''))
  if (!item) return { code: -1, msg: '商品不存在' }

  const requestId = shop.normalizeRequestId(event.requestId)
  if (!requestId) return { code: -1, msg: '请求标识无效，请重试' }

  // 称号是一次性商品：已拥有时直接返回，绝不进入扣分流程。
  // 前端重复点「购买」很常见，靠 requestId 只能挡同一秒的连点，挡不住「明天再点一次」。
  if (item.type === 'title') {
    const owned = await db.collection('user_items').doc(shop.itemDocId(openid, item.id))
      .get().catch(() => null)
    if (owned && owned.data) {
      const [e, s] = await Promise.all([earnedPoints(openid), spentPoints(openid)])
      return { code: 0, alreadyOwned: true, balance: shop.balanceOf(e, s), cards: await myCards(openid) }
    }
  }

  const earned = await earnedPoints(openid)
  const spent = await spentPoints(openid)
  const balance = shop.balanceOf(earned, spent)
  if (!shop.canRedeem(balance, item.cost)) {
    return { code: -1, msg: '积分不足', balance: balance, need: item.cost }
  }

  // 先占流水再发货：_id 冲突说明这个 requestId 已经处理过（连点 / 重试），直接返回当前余额。
  // 顺序不能反 —— 先发货再占位的话，连点两次会发两次货。
  try {
    await db.collection('redemptions').add({
      data: {
        _id: requestId,
        openid: openid,
        itemId: item.id,
        type: item.type,
        cost: item.cost,
        cards: item.cards || 0,
        createTime: db.serverDate()
      }
    })
  } catch (e) {
    if (isDuplicateId(e)) {
      return { code: 0, duplicate: true, balance: balance, cards: await myCards(openid) }
    }
    throw e
  }

  // 发货：补签卡加到 users.makeupCards（字段不存在时 inc 会当成 0 起算）
  if (item.type === 'makeup' && item.cards > 0) {
    try {
      await db.collection('users').where({ openid: openid }).update({
        data: { makeupCards: _.inc(item.cards) }
      })
    } catch (e) {
      console.error('发货失败，需人工补偿：', requestId, e)
      return { code: -1, msg: '兑换成功但发货失败，请联系管理员' }
    }
  }

  // 发货：称号写 user_items（_id 确定，天然一人一条）
  if (item.type === 'title') {
    try {
      await db.collection('user_items').add({
        data: {
          _id: shop.itemDocId(openid, item.id),
          openid: openid,
          itemId: item.id,
          type: 'title',
          createTime: db.serverDate()
        }
      })
    } catch (e) {
      if (isDuplicateId(e)) {
        // 并发下两个请求都过了前置检查：后到的撞主键 → 删掉刚占的流水，积分自动退回
        try {
          await db.collection('redemptions').doc(requestId).remove()
        } catch (e2) {
          console.error('回滚称号流水失败，需人工核查：', requestId, e2)
        }
        const [e1, s1] = await Promise.all([earnedPoints(openid), spentPoints(openid)])
        return { code: 0, alreadyOwned: true, balance: shop.balanceOf(e1, s1), cards: await myCards(openid) }
      }
      throw e
    }
  }

  return {
    code: 0,
    duplicate: false,
    balance: shop.balanceOf(balance, item.cost),
    cards: await myCards(openid)
  }
}

// ============ 装备称号 ============
// 装备状态存在 users.title（排行榜 / 组队榜本来就查 users，顺带就有，不用二次查询）；
// 拥有关系存在 user_items。两处不一致时以「拥有」为准，没拥有的一律不许装备。
async function equip(openid, event) {
  const itemId = String(event.itemId == null ? '' : event.itemId).trim()

  // 卸下不需要查拥有关系
  if (itemId === '') {
    await db.collection('users').where({ openid: openid }).update({ data: { title: '' } })
    return { code: 0, equippedTitle: '' }
  }

  let owned = []
  try {
    const res = await db.collection('user_items')
      .where({ openid: openid })
      .field({ itemId: true })
      .limit(50)
      .get()
    owned = shop.ownedTitleIds(res.data)
  } catch (e) {
    if (isMissingCollection(e)) {
      return { code: -2, msg: '称号功能还没启用，请在云开发控制台新建 user_items 集合' }
    }
    throw e
  }

  const chk = shop.equipable(itemId, owned)
  if (!chk.ok) {
    return {
      code: -1,
      reason: chk.reason,
      msg: chk.reason === 'NOT_OWNED' ? '还没有这个称号' : '称号不存在'
    }
  }

  const upd = await db.collection('users').where({ openid: openid }).update({
    data: { title: chk.itemId }
  })
  if (!upd.stats || upd.stats.updated === 0) {
    return { code: -1, msg: '账号信息异常，请重新登录后再试' }
  }
  return { code: 0, equippedTitle: chk.itemId }
}

// ============ 补签 ============
async function useMakeup(openid, event, todayKey) {
  const dayKey = String(event.dayKey || '').trim()
  if (!shop.isDayKey(dayKey)) return { code: -1, msg: '日期格式不正确' }

  const cards = await myCards(openid)
  if (cards < 1) return { code: -1, msg: '补签卡不足' }

  const [doneSet, madeupSet] = await Promise.all([
    doneDays(openid, dayKey),
    madeupDays(openid, dayKey)
  ])
  if (!shop.canMakeupDay(dayKey, todayKey, doneSet, madeupSet)) {
    return { code: -1, msg: '这一天不能补签' }
  }

  // 幂等：同一天只允许一条补签记录
  const docId = 'm_' + openid + '_' + dayKey
  try {
    await db.collection('makeup_days').add({
      data: { _id: docId, openid: openid, dayKey: dayKey, createTime: db.serverDate() }
    })
  } catch (e) {
    if (isDuplicateId(e)) {
      return { code: -1, msg: '这一天已经补签过了', cards: cards }
    }
    throw e
  }

  // 扣卡用条件更新：并发下只有一张卡时，后到的请求更新不到任何文档 → 回滚刚写的补签记录
  const upd = await db.collection('users')
    .where({ openid: openid, makeupCards: _.gte(1) })
    .update({ data: { makeupCards: _.inc(-1) } })

  if (!upd.stats || upd.stats.updated === 0) {
    try {
      await db.collection('makeup_days').doc(docId).remove()
    } catch (e) {
      console.error('回滚补签记录失败：', docId, e)
    }
    return { code: -1, msg: '补签卡不足' }
  }

  return { code: 0, dayKey: dayKey, cards: cards - 1 }
}

// ============ 数据读取 ============

// 实时计算已获得积分（口径与 getRanking 完全一致）
async function earnedPoints(openid) {
  const [recRes, hiddenRes, doneRes, pubRes, routeRes, dayRes] = await Promise.all([
    db.collection('records').where({ openid: openid, matched: true, type: nonTextType }).count(),
    db.collection('records').where({ openid: openid, matched: true, isHidden: true, type: nonTextType }).count()
      .catch(() => ({ total: 0 })),
    db.collection('tasks').where({ assigneeOpenid: openid, status: 'completed' }).count()
      .catch(() => ({ total: 0 })),
    db.collection('tasks').where({ creatorOpenid: openid, status: 'completed' }).count()
      .catch(() => ({ total: 0 })),
    db.collection('route_progress').where({ openid: openid, completed: true }).count()
      .catch(() => ({ total: 0 })),
    db.collection('records').aggregate()
      .match({ openid: openid, matched: true, type: nonTextType })
      .group({
        _id: $.dateToString({
          date: '$createTime',
          timezone: 'Asia/Shanghai',
          format: '%Y-%m-%d'
        })
      })
      .end()
      .catch(() => ({ list: [] }))
  ])

  const dayList = (dayRes.list || []).map(r => r._id).filter(Boolean)
  return points.calcPoints({
    successTimes: recRes.total || 0,
    hiddenTimes: hiddenRes.total || 0,
    taskDone: doneRes.total || 0,
    taskPublished: pubRes.total || 0,
    routeDone: routeRes.total || 0,
    streakBonus: points.streakBonus(dayList)
  })
}

// 已消费积分 = 兑换流水求和
async function spentPoints(openid) {
  try {
    const res = await db.collection('redemptions').aggregate()
      .match({ openid: openid })
      .group({ _id: null, total: $.sum('$cost') })
      .end()
    const row = (res.list || [])[0]
    return (row && row.total) || 0
  } catch (e) {
    if (isMissingCollection(e)) return 0
    throw e
  }
}

// 我的补签卡数量
async function myCards(openid) {
  try {
    const res = await db.collection('users').where({ openid: openid }).limit(1).get()
    const u = res.data && res.data[0]
    return (u && Number(u.makeupCards)) || 0
  } catch (e) {
    return 0
  }
}

// 某天起已成功打卡的自然日集合
async function doneDays(openid, sinceKey) {
  const since = new Date(Date.parse(sinceKey + 'T00:00:00+08:00'))
  try {
    const res = await db.collection('records')
      .where({ openid: openid, matched: true, type: nonTextType, createTime: _.gte(since) })
      .field({ dayKey: true, createTime: true })
      .limit(200)
      .get()
    const set = {}
    ;(res.data || []).forEach(r => {
      const key = r.dayKey || shop.toDayKey(r.createTime)
      if (key) set[key] = 1
    })
    return set
  } catch (e) {
    return {}
  }
}

// 某天起已补签的自然日集合
async function madeupDays(openid, sinceKey) {
  try {
    const res = await db.collection('makeup_days')
      .where({ openid: openid, dayKey: _.gte(sinceKey) })
      .limit(100)
      .get()
    const set = {}
    ;(res.data || []).forEach(r => { if (r.dayKey) set[r.dayKey] = 1 })
    return set
  } catch (e) {
    if (isMissingCollection(e)) return {}
    throw e
  }
}
