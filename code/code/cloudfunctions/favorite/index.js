// 云函数：favorite 点位收藏
//  - action=status（默认）：某点位我是否已收藏 + 全站收藏人数
//  - action=toggle        ：收藏 / 取消收藏（固定 _id，幂等）
//  - action=list          ：我的收藏列表（按收藏时间倒序，连查 points 补名称与咒语）
// 依赖集合：favorites（openid / pointId / createdAt）、points（只读）
//
// 设计要点：
//  · 前端不直连 favorites 集合，读写一律走本函数，身份只认 cloud.getWXContext() 的 OPENID，
//    前端传什么都不会被当成身份（与 friends / likeFeed 的约定一致）。
//  · 收藏数不落 points 字段：人数用 count 实时算，避免 inc 并发漂移和负值，收藏量级也撑得住。
//  · 出参白名单：只给 pointId / name / spell / type / createdAt，不回 openid。
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const fav = require('./lib/favorite')

const COLLECTION = 'favorites'

// 集合没建时错误码固定，单独翻译成人话，免得用户以为是代码坏了
function isMissingCollection(e) {
  const msg = (e && (e.errMsg || e.message)) || ''
  return (e && e.errCode === -502005) || /collection not exist|Db or Table not exist/i.test(msg)
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { code: -1, msg: '请先登录' }

  const action = event.action || 'status'
  const pointId = String(event.pointId || '').trim()

  try {
    // ===== 是否已收藏 + 收藏人数 =====
    if (action === 'status') {
      if (!pointId) return { code: -1, msg: '缺少点位ID' }
      const docId = fav.favDocId(pointId, OPENID)
      // 用 where 而不是 doc().get()：记录不存在时 doc 会抛异常，走不到正常分支
      const mine = await db.collection(COLLECTION).where({ _id: docId }).limit(1).get()
      const cnt = await db.collection(COLLECTION).where({ pointId }).count()
      return { code: 0, favorited: mine.data.length > 0, count: cnt.total }
    }

    // ===== 收藏 / 取消 =====
    if (action === 'toggle') {
      if (!pointId) return { code: -1, msg: '缺少点位ID' }
      const docId = fav.favDocId(pointId, OPENID)
      const exist = await db.collection(COLLECTION).where({ _id: docId }).limit(1).get()

      if (exist.data.length > 0) {
        await db.collection(COLLECTION).doc(docId).remove()
        const cnt = await db.collection(COLLECTION).where({ pointId }).count()
        return { code: 0, favorited: false, count: cnt.total }
      }

      // set 语义就是「有则覆盖、无则新建」，配合固定 _id 天然幂等
      await db.collection(COLLECTION).doc(docId).set({
        data: { openid: OPENID, pointId, createdAt: db.serverDate() }
      })
      const cnt = await db.collection(COLLECTION).where({ pointId }).count()
      return { code: 0, favorited: true, count: cnt.total }
    }

    // ===== 我的收藏 =====
    if (action === 'list') {
      const { page, size, skip } = fav.pageBounds(event.page, event.size)
      const res = await db.collection(COLLECTION)
        .where({ openid: OPENID })
        .orderBy('createdAt', 'desc')
        .skip(skip)
        .limit(size)
        .get()

      const countRes = await db.collection(COLLECTION).where({ openid: OPENID }).count()
      const ids = fav.uniqPointIds(res.data.map(f => f.pointId))

      let pointMap = {}
      if (ids.length > 0) {
        const pr = await db.collection('points').where({ _id: _.in(ids) }).limit(ids.length).get()
        pr.data.forEach(p => { pointMap[p._id] = p })
      }

      const items = fav.buildFavItems(res.data, pointMap)
      return {
        code: 0,
        items,
        total: countRes.total,
        hasMore: fav.hasMore(skip + res.data.length, countRes.total)
      }
    }

    return { code: -1, msg: '未知操作' }
  } catch (e) {
    console.error('favorite 云函数失败：', e)
    if (isMissingCollection(e)) {
      return { code: -2, msg: '收藏集合未创建，请在云开发控制台新建 favorites 集合' }
    }
    return { code: -1, msg: '操作失败：' + (e.errMsg || e.message) }
  }
}
