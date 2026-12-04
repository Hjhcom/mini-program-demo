// 云函数：admin —— 内容治理（点位审核 / 举报复核）
//
// 为什么单独一个函数，而不是塞进 moderation：
//   moderation 是「内容安全检测」（给发布前的文本/图片过机审），
//   这里是「人工复核」（给已经上线的内容做通过/驳回）。两者的权限模型、
//   调用时机、失败后果都不一样，混在一起会让"检测失败就放行"这种降级策略
//   污染到审核流程里。
//
// 鉴权：环境变量 ADMIN_OPENIDS（逗号分隔）。
//   不新建「角色表」是刻意的 —— 课程项目的管理员是固定的几个人，
//   加一张表就要有加人/删人/防越权的接口，反而多出一个可以写错的入口。
//   没配 ADMIN_OPENIDS 时整个函数拒绝服务，而不是默认放行。
//
// 四个 action：
//   listPending    待审核的自建点位
//   reviewPoint    通过 / 驳回（驳回 = hidden:true，复用现有的隐藏机制）
//   listReports    举报列表（点位 / 动态两类），按对象聚合
//   resolveReport  恢复可见 / 确认隐藏（解决"被误举报后没法恢复"）

const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const LIST_LIMIT = 50
const REPORT_SCAN = 100 // 一次最多回看 100 条举报，够课程项目用

function adminList() {
  return String(process.env.ADMIN_OPENIDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
}

// 集合不存在时给一句能直接照做的话，而不是把 -502005 丢给前端
function isNoCollection(e) {
  const m = String((e && (e.errMsg || e.message)) || '')
  return m.indexOf('collection not exists') > -1 || m.indexOf('not exist') > -1 || m.indexOf('-502005') > -1
}

// ============ 待审核点位 ============
async function listPending() {
  // 只认 status === 'pending'：老点位没有这个字段，天然不会被拉进来
  const res = await db.collection('points').where({ status: 'pending' }).limit(LIST_LIMIT).get()
  const list = res.data
    .filter(p => p.hidden !== true) // 被举报隐藏的不必再审核
    .map(p => ({
      _id: p._id,
      name: p.name || '',
      spell: p.spell || '',
      radius: p.radius || 0,
      longitude: p.longitude,
      latitude: p.latitude,
      creatorNickname: p.creatorNickname || '',
      createdAt: p.createdAt || null
    }))
  return { code: 0, list }
}

// ============ 审核点位 ============
async function reviewPoint(event) {
  const pointId = String(event.pointId || '')
  const decision = String(event.decision || '')
  if (!pointId) return { code: -1, msg: '缺少点位 id' }
  if (decision !== 'approve' && decision !== 'reject') return { code: -1, msg: '未知的审核结果' }

  // 先确认存在：doc().update() 在文档不存在时是静默成功（updated:0），
  // 前端会以为审过了，其实什么都没发生。
  const cur = await db.collection('points').where({ _id: pointId }).limit(1).get()
  if (cur.data.length === 0) return { code: -1, msg: '点位不存在' }

  const data = decision === 'approve'
    ? { status: 'approved', hidden: false, reviewedAt: db.serverDate() }
    : { status: 'rejected', hidden: true, hiddenReason: 'review', reviewedAt: db.serverDate() }

  await db.collection('points').doc(pointId).update({ data })

  // 通过后如果有人举报过它，把举报标成已处理，避免复核列表里一直挂着已解决项
  if (decision === 'approve') {
    try {
      await db.collection('reports').where({ pointId, handled: false }).update({ data: { handled: true } })
    } catch (e) { /* 集合不存在不影响审核结果 */ }
  }
  return { code: 0, pointId, status: data.status }
}

// ============ 举报列表 ============
// kind: 'point'（默认，读 reports） | 'feed'（读 feed_reports）
async function listReports(event) {
  const kind = event.kind === 'feed' ? 'feed' : 'point'
  const col = kind === 'feed' ? 'feed_reports' : 'reports'
  const idField = kind === 'feed' ? 'recordId' : 'pointId'

  let res
  try {
    res = await db.collection(col).orderBy('createdAt', 'desc').limit(REPORT_SCAN).get()
  } catch (e) {
    if (isNoCollection(e)) {
      return { code: -1, errCode: 'no_collection', msg: '举报集合还没创建（' + col + '）' }
    }
    throw e
  }

  // 按对象聚合：同一条内容被几个人举报，才是管理员要判断的依据
  const map = {}
  res.data.forEach(r => {
    const id = r[idField]
    if (!id) return
    if (!map[id]) {
      map[id] = {
        targetId: id,
        name: r.pointName || '',
        count: 0,
        reasons: {},
        handledAll: true,
        latestAt: r.createdAt || null
      }
    }
    const g = map[id]
    g.count += 1
    const label = r.reasonLabel || r.reason || '其他'
    g.reasons[label] = (g.reasons[label] || 0) + 1
    if (r.handled !== true) g.handledAll = false
  })

  const groups = Object.keys(map).map(k => map[k])
  if (groups.length === 0) return { code: 0, kind, list: [] }

  // 回查对象当前状态：管理员真正要看的是「现在还挂着吗」
  const ids = groups.map(g => g.targetId)
  const targetCol = kind === 'feed' ? 'records' : 'points'
  let targets = []
  try {
    const tRes = await db.collection(targetCol).where({ _id: _.in(ids) }).limit(LIST_LIMIT).get()
    targets = tRes.data
  } catch (e) {
    console.error('回查举报对象失败：', e)
  }
  const tMap = {}
  targets.forEach(t => { tMap[t._id] = t })

  const list = groups.map(g => {
    const t = tMap[g.targetId]
    const reasons = Object.keys(g.reasons).sort((a, b) => g.reasons[b] - g.reasons[a])
    return {
      targetId: g.targetId,
      kind,
      name: (t && (t.pointName || t.name)) || g.name || '（已删除）',
      hidden: !!(t && t.hidden),
      exists: !!t,
      count: g.count,
      topReason: reasons[0] || '',
      handledAll: g.handledAll
    }
  })
  // 未处理的排前面，其次按举报人数
  list.sort((a, b) => (a.handledAll === b.handledAll ? b.count - a.count : (a.handledAll ? 1 : -1)))
  return { code: 0, kind, list }
}

// ============ 举报复核 ============
// decision: 'keep'（恢复可见，认定是误报） | 'hide'（确认隐藏）
async function resolveReport(event) {
  const kind = event.kind === 'feed' ? 'feed' : 'point'
  const targetId = String(event.targetId || '')
  const decision = String(event.decision || '')
  if (!targetId) return { code: -1, msg: '缺少对象 id' }
  if (decision !== 'keep' && decision !== 'hide') return { code: -1, msg: '未知的处理结果' }

  const targetCol = kind === 'feed' ? 'records' : 'points'
  const reportCol = kind === 'feed' ? 'feed_reports' : 'reports'
  const idField = kind === 'feed' ? 'recordId' : 'pointId'

  const cur = await db.collection(targetCol).where({ _id: targetId }).limit(1).get()
  if (cur.data.length === 0) return { code: -1, msg: '对象已不存在' }

  const data = decision === 'hide'
    ? { hidden: true, hiddenReason: 'admin', reviewedAt: db.serverDate() }
    : { hidden: false, reviewedAt: db.serverDate() }
  // hiddenReason 在恢复时一并清掉，否则详情页/日志里还写着「因举报隐藏」
  if (decision === 'keep') data.hiddenReason = ''

  await db.collection(targetCol).doc(targetId).update({ data })

  try {
    await db.collection(reportCol).where({ [idField]: targetId }).update({ data: { handled: true, resolvedAt: db.serverDate() } })
  } catch (e) {
    console.error('标记举报已处理失败（不影响恢复/隐藏结果）：', e)
  }
  return { code: 0, targetId, hidden: decision === 'hide' }
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const admins = adminList()
  if (admins.length === 0) {
    // 把当前调用者的 openid 打出来：配置管理员时最缺的就是这个东西，
    // 而它在前端是拿不到的（团队约定 openid 不出服务端）。
    console.warn('⚠️ admin 未配置管理员。当前调用者 openid =', OPENID, '请把它加进 ADMIN_OPENIDS')
    return { code: -2, errCode: 'no_admin_configured', msg: '未配置管理员（云函数环境变量 ADMIN_OPENIDS）' }
  }
  if (admins.indexOf(OPENID) < 0) {
    console.warn('⛔ admin 拒绝访问，openid =', OPENID)
    return { code: -3, errCode: 'forbidden', msg: '没有管理权限' }
  }

  const action = String(event.action || 'listPending')
  try {
    if (action === 'listPending') return await listPending()
    if (action === 'reviewPoint') return await reviewPoint(event)
    if (action === 'listReports') return await listReports(event)
    if (action === 'resolveReport') return await resolveReport(event)
    return { code: -1, msg: '未知操作' }
  } catch (e) {
    console.error('admin 执行失败：', action, e)
    return { code: -1, msg: '操作失败：' + ((e && (e.errMsg || e.message)) || '未知错误') }
  }
}
