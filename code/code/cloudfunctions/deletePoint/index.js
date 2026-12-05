// 云函数：deletePoint —— 删除自己创建的打卡点（F-56）
//
// 入参：{ pointId }
// 出参：成功 { code:0, deleted:true, removedFavorites:n }
//       失败 { code:-1, errCode, msg }
//
// 三条硬规则，全在服务端判定：
//  1. 只认 cloud.getWXContext() 的 OPENID —— 前端传 userId / openid 一律无视，
//     否则改个请求就能删别人的点。
//  2. 官方点位（creatorOpenid === 'admin' 或缺失）不可删。种子数据没有创建者，
//     不拦的话等于把校史点位交给任何一个人处置。
//  3. 只要有人成功打过卡就不给删。点位一旦被人打过，就不再只是"我的"数据 ——
//     打卡记录、照片墙、点位热度榜、任务卡片都指向它，硬删会让那些记录变成悬空引用
//     （记录页会显示不出点位名、任务点进去 404）。宁可让创建者留着，也不制造脏数据。
//
// 为什么是硬删而不是软删（status='deleted'）：
//   本函数只在"零打卡"时才会走到删除，此时没有任何历史数据依赖它，
//   软删只会让 points 集合里堆一批永远不会被读到的文档，还要在每个查询里
//   多写一次 status 过滤（getPoints / getPointDetail / getNearby / 剧本 / 大屏），
//   漏一处就漏一个"已删除点位"。零依赖时硬删更干净。
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const OFFICIAL_CREATOR = 'admin'
const COLLECTION = 'points'

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) {
    return { code: -1, errCode: 'no_auth', msg: '请先登录' }
  }

  const pointId = String(event.pointId || '').trim()
  if (!pointId) {
    return { code: -1, errCode: 'bad_param', msg: '缺少点位ID' }
  }

  try {
    // 1. 读点位。
    //    ⚠️ 用 where 而不是 doc(pointId).get()：doc 在文档不存在时会抛异常，
    //       走不到下面「点位不存在」这条正常分支（与 createTask / favorite 的处理一致）。
    const res = await db.collection(COLLECTION).where({ _id: pointId }).limit(1).get()
    const point = res.data[0]
    if (!point) {
      return { code: -1, errCode: 'not_found', msg: '点位不存在或已被删除' }
    }

    // 2. 归属校验。老数据可能没有 creatorOpenid 字段，按官方处理（保守：不给删）
    const creator = point.creatorOpenid || OFFICIAL_CREATOR
    if (creator === OFFICIAL_CREATOR) {
      return { code: -1, errCode: 'official', msg: '官方点位不能删除' }
    }
    if (creator !== OPENID) {
      return { code: -1, errCode: 'not_owner', msg: '只能删除自己创建的点位' }
    }

    // 3. 有人打过卡就不给删。
    //    这里不加 repeat 过滤：重复打卡也是打卡，说明这个点已经被人用过。
    let checkins = 0
    try {
      const cnt = await db.collection('records').where({ pointId, matched: true }).count()
      checkins = cnt.total
    } catch (e) {
      // 统计失败不能当成"没有打卡"放行 —— 那样会在有数据时误删
      console.error('[deletePoint] 统计打卡数失败，已中止删除：', e)
      return { code: -1, errCode: 'count_failed', msg: '删除失败，请稍后重试' }
    }
    if (checkins > 0) {
      return {
        code: -1,
        errCode: 'has_checkins',
        msg: `已有 ${checkins} 次打卡，不能删除`,
        count: checkins
      }
    }

    // 4. 删点位
    await db.collection(COLLECTION).doc(pointId).remove()

    // 5. 顺手清理收藏。
    //    收藏是"我收藏了某个点位"的旁支数据，点位没了就该一起消失，
    //    否则「我的收藏」里会留下一条点不进去的空条目。
    //    集合不存在 / 没有收藏都不影响主流程，失败只记日志。
    let removedFavorites = 0
    try {
      const favRes = await db.collection('favorites').where({ pointId }).remove()
      removedFavorites = (favRes && favRes.stats && favRes.stats.removed) || 0
    } catch (e) {
      console.warn('[deletePoint] 清理收藏失败（不影响删除结果）：', e.errMsg || e.message)
    }

    console.log(`[deletePoint] ${OPENID.slice(-6)} 删除了点位 ${pointId}（${point.name}），并清理收藏 ${removedFavorites} 条`)
    return { code: 0, deleted: true, removedFavorites }
  } catch (e) {
    console.error('[deletePoint] 删除失败：', e)
    return { code: -1, errCode: 'db_error', msg: '删除失败：' + (e.errMsg || e.message) }
  }
}
