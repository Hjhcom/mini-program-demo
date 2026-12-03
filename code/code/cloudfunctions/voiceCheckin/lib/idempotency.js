// cloudfunctions/voiceCheckin/lib/idempotency.js —— 打卡写入幂等（纯函数，可本地单测）
//
// 背景：原流程用 count() 查重 → add() 写记录，两步之间没有锁。
//       用户连点录音、或小程序端网络重试，会让两个请求同时通过查重，
//       写出两条 matched:true 记录，积分 / 连击 / 点亮进度全部双算。
//
// 做法：给「成功打卡」记录一个**确定性 _id**，把唯一性交给数据库主键保证。
//   · 普通打卡：openid + pointId + dayKey（同一人同点同日只能成功一次）
//   · 任务打卡：再拼 taskId（任务豁免同日限次，但同一任务同样不能重复写）
//   · 失败记录（matched:false）不占用幂等键，仍用自动 _id
//     —— 否则「第一次念错、第二次念对」会被自己的失败记录挡住。
//   并发的第二个请求 add() 必然因主键冲突失败，捕获后返回 duplicate_today。
//
// 为什么不用 db.runTransaction()：云开发事务里的 where().get() 对索引有要求，
// 且不能在事务里做讯飞识别这种长耗时外部调用。确定性 _id 零控制台配置、
// 不依赖错误码文案，对「先识别后写库」这条链路更稳。
// 测试见 tools/test-idempotency.js。

const PREFIX = 'ck'

// 云数据库自定义 _id 允许字符串，但不能含 '/' 等路径字符；统一收敛成安全字符。
function safePart(v) {
  return String(v == null ? '' : v).replace(/[^a-zA-Z0-9_-]/g, '_')
}

// 返回确定性 _id；返回空串表示「这条记录不参与幂等，用数据库自动 _id」。
// seq：当天的第几次（0 = 首次，1/2 = 重复打卡，F-53）。
//   带 seq 是为了让「同一天同一点位的第 2、3 次」各自有独立主键——
//   既允许重复打卡，又不会因为网络重试把同一次重复写成两条。
function checkinDocId(opts) {
  const o = opts || {}
  if (!o.matched) return ''
  if (!o.openid || !o.pointId || !o.dayKey) return ''
  const parts = [PREFIX, safePart(o.openid), safePart(o.pointId), safePart(o.dayKey)]
  if (o.taskId) parts.push('t', safePart(o.taskId))
  const seq = Number(o.seq)
  if (isFinite(seq) && seq > 0) parts.push('r', safePart(Math.floor(seq)))
  return parts.join('_')
}

// add() 抛出的异常是否为主键冲突。不同 wx-server-sdk 版本的错误码 / 文案不完全一致，
// 这里只做「快速路径」判断；真正兜底的是调用方的二次查重，识别不到也不会误伤。
function isDuplicateIdError(err) {
  if (!err) return false
  const code = String(err.errCode == null ? (err.code == null ? '' : err.code) : err.errCode)
  const msg = String(err.errMsg || err.message || '')
  const raw = code + ' ' + msg
  return /duplicate|_id.*(exist|already)|already exist|E11000|-502001|\b11000\b/i.test(raw)
}

module.exports = { checkinDocId, isDuplicateIdError }
