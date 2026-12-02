// 云函数：reportFeed —— 动态（UGC）举报与自动隐藏
//
// 入参：{ recordId, reason, detail? }
// 出参：{ code:0, reported:true, already?:true, reportCount, hidden:boolean, threshold }
//       失败 { code:-1, msg, errCode? }
//
// 为什么必须有这个函数：
//   已经有 publishFeed / addComment 的服务端 msgSecCheck 闸门，但机审只挡得住明显的违规，
//   挡不住「辱骂某个具体同学」「软广」「造谣」这类需要语境判断的内容。UGC 小程序如果
//   没有用户侧的举报入口，微信审核会直接判定内容安全机制不完整。
//
// 与 reportPoint 的关系：
//   刻意不复用 reports 集合，也刻意不复用它的唯一索引（pointId + reporterOpenid）。
//   原因很实在：动态举报记录的 pointId 都是空的，MongoDB 的唯一复合索引会把缺失字段
//   当成同一个 null —— 一个人举报两条不同动态，第二条会被索引判成「重复举报」，静默丢掉。
//   这里改用确定性 _id（见 lib/report.js），靠主键去重，控制台什么都不用配。
const cloud = require('wx-server-sdk')
const R = require('./lib/report')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const COL_REPORTS = 'feed_reports'

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { code: -1, errCode: 'not_login', msg: '未登录' }

  const recordId = String((event && event.recordId) || '')
  if (!recordId) return { code: -1, errCode: 'bad_param', msg: '参数不完整' }

  const reason = R.normalizeReason(event.reason)
  const reasonLabel = R.REASON_LABELS[reason]
  const detail = R.normalizeDetail(event.detail)

  // 1. 动态必须存在
  //    ⚠️ 用 doc().get() 而不是 where({_id})：records 是主键查询，doc 走主键索引；
  //    而且 where 在集合为空时不会抛错，会让「记录不存在」和「集合不存在」混在一起。
  let record
  try {
    const r = await db.collection('records').doc(recordId).get()
    record = r.data
  } catch (e) {
    return { code: -1, errCode: 'not_found', msg: '这条动态已经不存在了' }
  }
  if (!record) return { code: -1, errCode: 'not_found', msg: '这条动态已经不存在了' }

  // 2. 不能举报自己
  if (record.openid === OPENID) {
    return { code: -1, errCode: 'self', msg: '不能举报自己的动态' }
  }

  // 3. 写举报记录（确定性 _id，撞主键即「已举报过」）
  try {
    await db.collection(COL_REPORTS).add({
      data: {
        _id: R.reportDocId(recordId, OPENID),
        recordId,
        recordOwnerOpenid: record.openid,
        reason,
        reasonLabel,
        detail,
        reporterOpenid: OPENID,
        handled: false,      // 留给将来的人工复核
        createdAt: db.serverDate()
      }
    })
  } catch (e) {
    const msg = String((e && (e.errMsg || e.message)) || '')
    // 集合不存在 → 给一句能直接照做的提示，而不是把原始报错丢给用户
    if (/collection not exists|not exist/i.test(msg)) {
      console.warn(`${COL_REPORTS} 集合不存在，需在控制台创建：`, msg)
      return { code: -1, errCode: 'no_collection', msg: '举报功能尚未就绪（需在控制台创建 feed_reports 集合）' }
    }
    // 主键冲突 = 这个人已经举报过这条动态。不是错误，也不重复计票
    console.warn('举报写入冲突（多为重复举报）：', msg)
    return { code: 0, reported: false, already: true, msg: '你已经举报过这条动态了' }
  }

  // 4. 统计「不同举报人」数量
  //    用 group + count 只回传一个数字，不要 addToSet('$reporterOpenid') —— 那会把所有
  //    openid 堆成数组返回，人多了直接把返回值撑爆（F-02/F-03 踩过同一个坑）。
  let reportCount = 1
  try {
    const agg = await db.collection(COL_REPORTS).aggregate()
      .match({ recordId })
      .group({ _id: '$reporterOpenid' })
      .count('n')
      .end()
    reportCount = (agg.list[0] && agg.list[0].n) || 1
  } catch (e) {
    // 统计失败不影响举报本身，只是这一票不足以触发隐藏
    console.error('统计举报人数失败：', e)
  }

  // 5. 达阈值 → 隐藏动态
  //    getNearby 会过滤 hidden:true，动态从所有人的信息流里消失（包括作者本人）。
  //    与点位隐藏保持一致：作者看不到反而比「自己还能看到但别人看不到」更少困惑。
  let hidden = !!record.hidden
  if (!hidden && R.shouldHide(reportCount)) {
    try {
      await db.collection('records').doc(recordId).update({
        data: {
          hidden: true,
          hiddenAt: db.serverDate(),
          hiddenReason: 'reports',
          hiddenReportCount: reportCount
        }
      })
      hidden = true
    } catch (e) {
      console.error('隐藏动态失败：', e)
    }
  }

  return { code: 0, reported: true, reportCount, hidden, threshold: R.HIDE_THRESHOLD }
}
