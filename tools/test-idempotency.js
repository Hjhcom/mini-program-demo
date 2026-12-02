// tools/test-idempotency.js —— F-24 打卡写入幂等键的本地单元测试
// 用法（仓库根目录）： node tools/test-idempotency.js
//
// 为什么必须测：并发重复打卡不会抛异常，只会悄悄多写一条 matched:true，
// 积分 / 连击 / 点亮进度全部双算。这里把「哪些记录该占唯一键」钉死，
// 尤其要防止「第一次念错、第二次念对」被自己的失败记录挡住。
const path = require('path')
const { checkinDocId, isDuplicateIdError } = require(path.join(
  __dirname, '..', 'code', 'code', 'cloudfunctions', 'voiceCheckin', 'lib', 'idempotency.js'
))

let pass = 0
let fail = 0

function eq(actual, expected, title) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) {
    pass++
  } else {
    fail++
    console.log('  ❌ ' + title + '  期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual))
  }
}

function ok(cond, title) {
  if (cond) pass++
  else {
    fail++
    console.log('  ❌ ' + title)
  }
}

const base = { openid: 'oXyZ1234567890', pointId: 'p0001', dayKey: '2026-11-10', matched: true }

// ===== 1. 只有「成功打卡」才占用确定性 _id =====
eq(checkinDocId(Object.assign({}, base, { matched: false })), '', '念错的记录不占用幂等键')
eq(checkinDocId(Object.assign({}, base, { matched: 0 })), '', 'matched=0 视为失败，不占键')
eq(checkinDocId(Object.assign({}, base, { openid: '' })), '', '缺 openid 不生成幂等键')
eq(checkinDocId(Object.assign({}, base, { pointId: '' })), '', '缺点位 ID 不生成幂等键')
eq(checkinDocId(Object.assign({}, base, { dayKey: '' })), '', '缺 dayKey 不生成幂等键')
eq(checkinDocId(), '', '空参数不生成幂等键')
eq(checkinDocId(null), '', 'null 参数不生成幂等键')

// ===== 2. 键的稳定性与区分度 =====
const id1 = checkinDocId(base)
const id2 = checkinDocId(Object.assign({}, base))
eq(id1, id2, '同一入参生成的键完全一致')
ok(id1.length > 0, '成功打卡会生成幂等键')
ok(id1 !== checkinDocId(Object.assign({}, base, { dayKey: '2026-11-11' })), '跨天后键不同')
ok(id1 !== checkinDocId(Object.assign({}, base, { pointId: 'p0002' })), '换点位后键不同')
ok(id1 !== checkinDocId(Object.assign({}, base, { openid: 'oOTHER999' })), '换用户后键不同')

// ===== 3. 任务打卡：豁免同日限次，但同一任务也不能重复写 =====
const idTask = checkinDocId(Object.assign({}, base, { taskId: 't8888' }))
ok(idTask !== id1, '任务打卡与普通打卡的键不同（不会被普通查重误伤）')
eq(idTask, checkinDocId(Object.assign({}, base, { taskId: 't8888' })), '同一任务的键稳定')
ok(idTask !== checkinDocId(Object.assign({}, base, { taskId: 't9999' })), '不同任务的键不同')
ok(idTask.indexOf('t8888') >= 0, '任务 ID 进入幂等键')

// ===== 4. 云数据库自定义 _id 的合法性 =====
ok(/^[a-zA-Z0-9_-]+$/.test(id1), '键只含安全字符（不含 / 等路径字符）')
ok(id1.length < 128, '键长度在云数据库 _id 合理范围内（' + id1.length + ' 字符）')
const dirty = checkinDocId(Object.assign({}, base, { openid: 'a/b c.中国' }))
ok(/^[a-zA-Z0-9_-]+$/.test(dirty), '脏 openid 会被收敛为安全字符')
eq(checkinDocId(Object.assign({}, base, { taskId: 't/1' })).indexOf('/'), -1, '脏 taskId 不含斜杠')

// ===== 5. 主键冲突错误识别（快速路径；调用方另有二次查重兜底） =====
ok(isDuplicateIdError({ errMsg: 'duplicate key error collection: records' }), '识别 duplicate key')
ok(isDuplicateIdError({ errCode: -502001 }), '识别 -502001')
ok(isDuplicateIdError({ message: 'E11000 duplicate key' }), '识别 E11000')
ok(isDuplicateIdError({ errMsg: '_id already exists' }), '识别 _id already exists')
ok(!isDuplicateIdError({ errMsg: 'network timeout' }), '不误判普通网络错误')
ok(!isDuplicateIdError({ code: 0 }), '不误判成功返回')
ok(!isDuplicateIdError(null), 'null 异常返回 false')

console.log('  幂等键：通过 ' + pass + ' 项，失败 ' + fail + ' 项')
if (fail > 0) process.exit(1)
