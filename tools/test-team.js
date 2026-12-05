// tools/test-team.js —— F-35 组队打卡：邀请码 / 成员 _id 幂等 / 队长继任 / 今日判定 / 出参白名单
// 用法（仓库根目录）： node tools/test-team.js
//
// 为什么必须测：组队这几件事写错都**不抛异常**，只会在真机上表现为
//   · 邀请码字符集带到 0/O/1/I/L → 用户口头报码永远对不上
//   · 成员 _id 不稳定          → 同一人重复入队，或队伍人数虚高
//   · 队长继任算错             → 队长退队后再没人能改名 / 踢人
//   · 今日打卡判定用字符串包含 → '2026-12-0' 之类前缀会把昨天算成今天
//   · 出参带 openid            → 前端能拿去探测别人的数据（团队约定只给白名单字段）
const path = require('path')

const T = require(path.join(
  __dirname, '..', 'code', 'code', 'cloudfunctions', 'team', 'lib', 'team.js'
))

let pass = 0
let fail = 0

function eq(actual, expected, title) {
  const okv = JSON.stringify(actual) === JSON.stringify(expected)
  if (okv) {
    pass++
    console.log('  ✅ ' + title)
  } else {
    fail++
    console.log('  ❌ ' + title + '  期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual))
  }
}
function ok(cond, title) { eq(!!cond, true, title) }

// ============ 1. 邀请码归一化 ============
console.log('\n[1] 邀请码归一化')
eq(T.normalizeCode(' abc234 '), 'ABC234', '小写 + 前后空格 → 大写无空格')
eq(T.normalizeCode('abc-234'), 'ABC234', '连字符被去掉（用户从聊天里复制常带）')
eq(T.normalizeCode('abc 234'), 'ABC234', '中间空格被去掉')
eq(T.normalizeCode('abc·234'), 'ABC234', '间隔点被去掉')
eq(T.normalizeCode('abc_234'), 'ABC234', '下划线被去掉')
eq(T.normalizeCode('ABCDEFG'), 'ABCDEFG', '不静默截断到 6 位（错的码要明确拒绝）')
eq(T.normalizeCode(''), '', '空串 → 空串')
eq(T.normalizeCode(null), '', 'null 不抛异常')
eq(T.normalizeCode(undefined), '', 'undefined 不抛异常')

// ============ 2. 易混字符与合法性 ============
console.log('\n[2] 邀请码字符集（刻意排除 0 O 1 I L）')
ok(T.hasConfusable('ABC0EF'), '含数字 0 判为易混')
ok(T.hasConfusable('ABCOEF'), '含大写 O 判为易混')
ok(T.hasConfusable('abcoef'), '含小写 o 也判为易混（用户可能输小写）')
ok(T.hasConfusable('ABC1EF'), '含数字 1 判为易混')
ok(T.hasConfusable('ABCIEF'), '含大写 I 判为易混')
ok(T.hasConfusable('ABCLEF'), '含大写 L 判为易混')
ok(!T.hasConfusable('ABC234'), '正常码不误判')
ok(!T.hasConfusable(''), '空串不误判')
eq(T.CODE_CHARS.indexOf('O'), -1, '字符集里没有 O')
eq(T.CODE_CHARS.indexOf('0'), -1, '字符集里没有 0')
eq(T.CODE_CHARS.indexOf('I'), -1, '字符集里没有 I')
eq(T.CODE_CHARS.indexOf('L'), -1, '字符集里没有 L')
eq(T.CODE_CHARS.indexOf('1'), -1, '字符集里没有 1')

ok(T.isValidCode('ABC234'), '6 位合法码通过')
ok(!T.isValidCode('ABC23'), '5 位不合法')
ok(!T.isValidCode('ABC2345'), '7 位不合法')
ok(!T.isValidCode('ABC23O'), '含 O 不合法')
ok(!T.isValidCode('abc234'), '未归一化的小写不合法（云函数先归一化再校验）')
ok(!T.isValidCode(''), '空串不合法')
ok(!T.isValidCode(null), 'null 不合法')

// ============ 3. 邀请码生成 ============
console.log('\n[3] 邀请码生成')
eq(T.genCode(() => 0), 'AAAAAA', 'rand=0 → 字符集第一个字符重复 6 次')
eq(T.genCode(() => 0.99999), '999999', 'rand 接近 1 → 末位字符')
eq(T.genCode(() => 1), '999999', 'rand=1 不越界（夹到末位）')
eq(T.genCode(() => 0.5).length, 6, '长度恒为 6')
for (let i = 0; i < 200; i++) {
  const c = T.genCode()
  if (!T.isValidCode(c)) {
    ok(false, '随机生成的码必须合法：' + c)
    break
  }
  if (i === 199) ok(true, '连生成 200 次均为合法码')
}
ok(!T.hasConfusable(T.genCode()), '生成的码不含易混字符')

// ============ 4. 队名校验 ============
console.log('\n[4] 队名')
eq(T.normalizeName(' 溯源  小队 '), '溯源 小队', '首尾空格去掉，连续空格压成一个')
eq(T.normalizeName('溯源小队'), '溯源小队', '普通队名不变')
eq(T.normalizeName('\t溯源\n小队'), '溯源 小队', '制表符/换行也压成单个空格')
eq(T.normalizeName(null), '', 'null → 空串')
ok(T.isValidName('溯源小队'), '正常队名通过')
ok(T.isValidName('一'), '1 个字通过')
ok(!T.isValidName(''), '空串不通过')
ok(!T.isValidName('     '), '纯空格不通过')
ok(T.isValidName('一二三四五六七八九十一二'), '12 个字通过')
ok(!T.isValidName('一二三四五六七八九十一二三'), '13 个字不通过（拒绝而非静默截断）')
eq(T.MAX_NAME_LEN, 12, '队名上限 12')

// ============ 5. 成员记录 _id ============
console.log('\n[5] 成员 _id 幂等')
const teamId = 'tm0001'
const oA = 'oXyZ1234567890abcdef'
const oB = 'oAbC9876543210zyxwvu'
const m1 = T.memberDocId(teamId, oA)
eq(T.memberDocId(teamId, oA), m1, '同一队伍同一人，_id 稳定可复现（加入幂等的基础）')
ok(T.memberDocId(teamId, oB) !== m1, '不同成员 _id 不同')
ok(T.memberDocId('tm0002', oA) !== m1, '不同队伍 _id 不同（同一人可在别的队有另一条）')
eq(T.memberDocId('', oA), '', '缺 teamId 不生成')
eq(T.memberDocId(teamId, ''), '', '缺 openid 不生成')
eq(T.memberDocId(null, undefined), '', '两个参数都缺返回空')
eq(T.memberDocId('  ' + teamId + '  ', ' ' + oA + ' '), m1, '参数前后空格被 trim')
ok(T.memberDocId('tm.0001', oA).indexOf('.') < 0, '点号被替换（云开发 _id 不允许）')
ok(T.memberDocId('tm$0001', oA).indexOf('$') < 0, '美元符被替换')
const longTeam = 't'.repeat(200)
const longId = T.memberDocId(longTeam, oA)
ok(longId.length <= 40, '超长参数退回 md5，长度收敛')
eq(T.memberDocId(longTeam, oA), longId, 'md5 兜底同样稳定')

// ============ 6. 满员判断 ============
console.log('\n[6] 满员判断')
eq(T.canJoin(0), { ok: true, reason: '' }, '0 人可以加入')
eq(T.canJoin(7), { ok: true, reason: '' }, '7 人可以加入')
eq(T.canJoin(8), { ok: false, reason: 'full' }, '8 人已满')
eq(T.canJoin(9), { ok: false, reason: 'full' }, '9 人（并发超员）也判满')
eq(T.canJoin('8'), { ok: false, reason: 'full' }, '字符串数字同样识别')
eq(T.canJoin(-1), { ok: true, reason: '' }, '负数当 0 处理')
eq(T.canJoin(3, 4), { ok: true, reason: '' }, '自定义上限 4：3 人可加入')
eq(T.canJoin(4, 4), { ok: false, reason: 'full' }, '自定义上限 4：4 人已满')
eq(T.MAX_MEMBERS, 8, '默认上限 8 人')

// ============ 7. 队长继任 ============
console.log('\n[7] 队长继任')
const mem = [
  { _id: 'm1', openid: oA, joinedAt: '2026-12-01T00:00:00Z' },
  { _id: 'm2', openid: oB, joinedAt: '2026-12-02T00:00:00Z' },
  { _id: 'm3', openid: 'oC', joinedAt: '2026-12-03T00:00:00Z' }
]
eq(T.nextLeader(mem, 'm1'), 'm2', '队长（最早）退出 → 转给第二早的')
eq(T.nextLeader(mem, 'm3'), 'm1', '最后加入的退出 → 队长不变')
eq(T.nextLeader([{ _id: 'm1', joinedAt: '2026-12-01T00:00:00Z' }], 'm1'), '', '只剩自己 → 没有继任者（队伍解散）')
const shuffled = [
  { _id: 'm3', joinedAt: '2026-12-03T00:00:00Z' },
  { _id: 'm1', joinedAt: '2026-12-01T00:00:00Z' },
  { _id: 'm2', joinedAt: '2026-12-02T00:00:00Z' }
]
eq(T.nextLeader(shuffled, 'm3'), 'm1', '乱序传入也按加入时间选最早的')
const noTime = [{ _id: 'm1' }, { _id: 'm2' }]
eq(T.nextLeader(noTime, 'm9'), 'm1', '时间全缺失时退回列表第一个（队长位不能悬空）')
eq(T.nextLeader([], 'm1'), '', '空成员返回空')
eq(T.nextLeader(null, 'm1'), '', 'null 不抛异常')

// ============ 8. 队伍视图 ============
console.log('\n[8] 队伍视图与出参白名单')
const team = { _id: 'tm1', name: '溯源小队', code: 'ABC234', leaderOpenid: oA }
const members = [
  { _id: 'm1', openid: oA, joinedAt: '2026-12-01T00:00:00Z' },
  { _id: 'm2', openid: oB, joinedAt: '2026-12-02T00:00:00Z' },
  { _id: 'm3', openid: 'oC', joinedAt: '2026-12-03T00:00:00Z' }
]
const stats = {
  [oA]: { nickname: '小林', avatarUrl: 'a.png', total: 5, days: ['2026-12-02'] },
  [oB]: { nickname: '小周', avatarUrl: '', total: 9, days: ['2026-12-01', '2026-12-02'] },
  oC: { nickname: '', total: 0, days: [null, '', '2026-11-30'] }
}
const view = T.buildTeamView(team, members, stats, {
  today: '2026-12-02',
  meOpenid: oA,
  maxMembers: 8
})

eq(view.teamId, 'tm1', 'teamId 透出')
eq(view.name, '溯源小队', '队名透出')
eq(view.code, 'ABC234', '邀请码透出（前端要展示/分享）')
eq(view.memberCount, 3, '成员数按实际记录算')
eq(view.todayCount, 2, '今日打卡人数 = 日期集合包含今天的人')
eq(view.totalSuccess, 14, '累计打卡 = 各成员成功次数之和')
eq(view.activeDays, 3, '活跃天数取并集（12-01、12-02、11-30 三天）')
eq(view.isLeader, true, '我是队长时 isLeader 为真')

// 排序：今日已打卡优先 → 总数降序 → 加入早
eq(view.members.map(m => m.memberId), ['m2', 'm1', 'm3'], '今日已打卡在前，同状态按总次数降序')
eq(view.members[0].nickname, '小周', '昵称取用户表')
eq(view.members[0].isMe, false, '非本人 isMe 为假')
eq(view.members[1].isMe, true, '本人 isMe 为真')
eq(view.members[1].isLeader, true, '队长标记落在本人身上')
eq(view.members[2].todayDone, false, '没打卡的人 todayDone 为假')
eq(view.members[2].nickname, '', '用户表缺昵称时返回空串（由前端兜底显示）')

// 日期集合里的 null / '' 必须被过滤，否则「活跃天数」会多算
const statsNull = {
  [oA]: { nickname: '小林', avatarUrl: 'a.png', total: 5, days: ['2026-12-02', null, ''] },
  [oB]: { nickname: '小周', avatarUrl: '', total: 9, days: ['2026-12-01'] },
  oC: { nickname: '', total: 0, days: [null, ''] }
}
const nullView = T.buildTeamView(team, members, statsNull, { today: '2026-12-02', meOpenid: oA })
eq(nullView.activeDays, 2, 'null 与空串不会虚增活跃天数')

// 出参白名单：绝不出现 openid 字样或真实 openid 值
const dumped = JSON.stringify(view)
ok(dumped.indexOf('openid') < 0, '出参不含 openid 字段')
ok(dumped.indexOf(oA) < 0 && dumped.indexOf(oB) < 0, '出参不含真实 openid 值')
ok(dumped.indexOf('oC') < 0, '第三个 openid 也没泄露')
ok(dumped.indexOf('memberId') >= 0, '前端只拿到 memberId 作为成员句柄')

// 换一个不是成员的人来看：isMe 全假，但 isLeader 仍正确
const other = T.buildTeamView(team, members, stats, { today: '2026-12-02', meOpenid: 'oOther' })
eq(other.members.filter(m => m.isMe).length, 0, '非成员视角 isMe 全为假')
eq(other.isLeader, false, '非队长视角 isLeader 为假')

// 昨天不该被算成今天（前缀包含 vs 精确相等）
const yest = T.buildTeamView(team, members, stats, { today: '2026-12-0', meOpenid: oA })
eq(yest.todayCount, 0, '非标准日期串不算任何人打卡（防止前缀误判）')

// 空队伍 / 缺字段兜底
const empty = T.buildTeamView({ _id: 'tm2', name: '', code: '' }, [], {}, { today: '2026-12-02' })
eq(empty.memberCount, 0, '空成员返回 0 人')
eq(empty.todayCount, 0, '空成员今日 0 人')
eq(empty.totalSuccess, 0, '空成员累计 0')
eq(empty.activeDays, 0, '空成员活跃 0 天')
eq(empty.members, [], '空成员返回空数组')

// ============ 9. 组队页（pages/team）============
const toasts = []
const navs = []
let calls = []
let modalHandler = null
let reply = () => ({ code: 0, team: null })

global.wx = {
  cloud: {
    callFunction(opt) {
      calls.push(opt)
      return Promise.resolve({ result: reply(opt) })
    }
  },
  showToast(o) { toasts.push(o) },
  showModal(o) {
    if (modalHandler) modalHandler(o)
  },
  setClipboardData(o) { if (o && o.success) o.success() },
  navigateTo(o) { navs.push(o.url) },
  stopPullDownRefresh() {},
  setNavigationBarTitle() {}
}
const APP = {
  globalData: { language: 'zh', darkMode: false, fontScale: 'md', userInfo: { source: 'wechat' } },
  applyNavBar() {}
}
global.getApp = () => APP

let captured = null
global.Page = cfg => { captured = cfg }

function setPath(obj, p, val) {
  const keys = p.replace(/\[(\d+)\]/g, '.$1').split('.')
  let cur = obj
  for (let i = 0; i < keys.length - 1; i++) {
    if (cur[keys[i]] == null) cur[keys[i]] = {}
    cur = cur[keys[i]]
  }
  cur[keys[keys.length - 1]] = val
}

const TEAM_PAGE = path.join(__dirname, '..', 'code', 'code', 'pages', 'team', 'team.js')

function makePage() {
  captured = null
  delete require.cache[require.resolve(TEAM_PAGE)]
  require(TEAM_PAGE)
  const page = Object.assign({}, captured)
  page.data = JSON.parse(JSON.stringify(captured.data || {}))
  page.setData = function (patch, cb) {
    Object.keys(patch).forEach(k => setPath(this.data, k, patch[k]))
    if (cb) cb()
  }
  return page
}

const flush = () => new Promise(r => setTimeout(r, 20))

const CLOUD_TEAM = {
  teamId: 'tm1',
  name: '溯源小队',
  code: 'ABC234',
  memberCount: 2,
  maxMembers: 8,
  todayCount: 1,
  todayTotal: 2,
  totalSuccess: 12,
  activeDays: 3,
  isLeader: true,
  members: [
    { memberId: 'm1', nickname: '小林', avatarUrl: '', isMe: true, isLeader: true, todayDone: true, total: 7, joinedAt: '' },
    { memberId: 'm2', nickname: '小周', avatarUrl: 'b.png', isMe: false, isLeader: false, todayDone: false, total: 5, joinedAt: '' }
  ]
}

async function pageTests() {
  const t = require(path.join(__dirname, '..', 'code', 'code', 'utils', 'i18n.js')).zh.team

  console.log('\n[9] 组队页：游客与常规加载')
  APP.globalData.userInfo = { source: 'guest' }
  calls = []
  let page = makePage()
  page.onLoad({})
  page.onShow()
  await flush()
  eq(page.data.needLogin, true, '游客进入 → 显示未登录态')
  eq(calls.length, 0, '游客不发云函数请求')
  page.goLogin()
  eq(navs[navs.length - 1], '/pages/login/login', '未登录点击去登录 → 跳登录页')

  console.log('\n[10] 组队页：有队伍时的展示加工')
  APP.globalData.userInfo = { source: 'wechat' }
  calls = []
  reply = () => ({ code: 0, team: CLOUD_TEAM })
  page = makePage()
  page.onLoad({})
  page.onShow()
  await flush()

  eq(calls.length, 1, '首屏只发一次 mine')
  eq(calls[0].data.action, 'mine', '请求动作为 mine')
  eq(page.data.team.name, '溯源小队', '队名渲染')
  eq(page.data.team.members[0].avatarText, '小', '无头像时取昵称首字')
  eq(page.data.team.progressPct, 50, '今日进度 1/2 → 50%')
  eq(page.data.team.countText, '2/8 人', '人数文案按模板拼装')
  eq(page.data.team.todayText, '1/2 人', '今日文案按模板拼装')
  eq(page.data.team.members[0].totalText, '7 次', '成员次数文案')

  console.log('\n[11] 组队页：分享')
  const share = page.onShareAppMessage()
  eq(share.path, '/pages/team/team?code=ABC234', '分享路径带邀请码')
  eq(share.title, '来「溯源小队」一起打卡', '分享标题带队名')

  console.log('\n[12] 组队页：无队伍 + 表单校验')
  reply = () => ({ code: 0, team: null })
  page = makePage()
  page.onLoad({})
  page.onShow()
  await flush()
  eq(page.data.team, null, '无队伍时 team 为 null（渲染建队/加入表单）')
  eq(page.onShareAppMessage().title, t.shareTitleBare, '无队伍时用中性分享标题')

  calls = []
  toasts.length = 0
  page.data.nameInput = '   '
  page.onCreateTeam()
  eq(calls.length, 0, '队名为空不发请求')
  eq(toasts[toasts.length - 1].title, t.nameEmpty, '空队名给出提示')

  page.data.nameInput = '一二三四五六七八九十一二三'
  page.onCreateTeam()
  eq(calls.length, 0, '队名 13 字不发请求')
  eq(toasts[toasts.length - 1].title, t.nameTooLong, '超长队名给出提示')

  calls = []
  page.data.joinCode = 'ABC23'
  page.onJoinByCode()
  eq(calls.length, 0, '邀请码 5 位不发请求')
  eq(toasts[toasts.length - 1].title, t.codeInvalid, '邀请码位数不对给出提示')

  console.log('\n[13] 组队页：建队与加入')
  calls = []
  reply = opt => {
    if (opt.data.action === 'create') return { code: 0, teamId: 'tm9' }
    return { code: 0, team: CLOUD_TEAM }
  }
  page.data.nameInput = '  溯源   小队  '
  page.onCreateTeam()
  await flush()
  eq(calls[0].data.action, 'create', '建队走 create')
  eq(calls[0].data.name, '溯源 小队', '队名先压缩空白再提交')
  eq(calls.length, 2, '建队成功后自动重拉 mine')
  eq(calls[1].data.action, 'mine', '第二次请求是 mine')
  eq(page.data.nameInput, '', '成功后清空输入框')
  eq(page.data.team.name, '溯源小队', '建队后进入队伍态')

  calls = []
  toasts.length = 0
  page.data.joinCode = 'abc234'
  page.onJoinByCode()
  await flush()
  eq(calls[0].data.action, 'join', '加入走 join')
  eq(calls[0].data.code, 'abc234', '邀请码原样提交（归一化交给云函数）')
  eq(page.data.joinCode, '', '加入成功后清空输入框')

  console.log('\n[14] 组队页：邀请落地（分享进来）')
  reply = opt => {
    if (opt.data.action === 'preview') {
      return { code: 0, name: '溯源小队', memberCount: 3, maxMembers: 8, full: false, joined: false, inOtherTeam: false }
    }
    return { code: 0, team: null }
  }
  calls = []
  page = makePage()
  page.onLoad({ code: ' abc-234 ' })
  eq(page._sharedCode, 'ABC234', '分享链接里的码被归一化')
  page.onShow()
  await flush()
  eq(calls.map(c => c.data.action).join(','), 'mine,preview', '没有队伍时才去查预览')
  eq(page.data.preview.name, '溯源小队', '预览拿到队名')

  // 已在队伍里就不再查预览（避免无谓请求 + 让用户误以为要换队）
  reply = () => ({ code: 0, team: CLOUD_TEAM })
  calls = []
  page = makePage()
  page.onLoad({ code: 'ABC234' })
  page.onShow()
  await flush()
  eq(calls.map(c => c.data.action).join(','), 'mine', '已有队伍时不查邀请预览')

  console.log('\n[15] 组队页：邀请确认的边界')
  reply = opt => {
    if (opt.data.action === 'preview') {
      return { code: 0, name: '满员队', memberCount: 8, maxMembers: 8, full: true, joined: false, inOtherTeam: false }
    }
    return { code: 0, team: null }
  }
  page = makePage()
  page.onLoad({ code: 'ABC234' })
  page.onShow()
  await flush()
  eq(page.data.preview.full, true, '满员队伍能识别')

  calls = []
  let modalShown = 0
  modalHandler = () => { modalShown++ }
  page.onJoinPreview()
  await flush()
  eq(calls.length, 0, '满员时点加入不发请求')
  eq(modalShown > 0, true, '满员时弹出说明')

  // 已在别的队伍
  page.data.preview = { name: '别的队', full: false, joined: false, inOtherTeam: true, code: 'ABC234' }
  calls = []
  modalShown = 0
  page.onJoinPreview()
  await flush()
  eq(calls.length, 0, '已在其他队伍时点加入不发请求')
  eq(modalShown > 0, true, '给出「先退出再加入」的说明')

  // 正常加入
  page.data.preview = { name: '溯源小队', full: false, joined: false, inOtherTeam: false, code: 'ABC234' }
  calls = []
  reply = opt => {
    if (opt.data.action === 'join') return { code: 0, teamId: 'tm1' }
    return { code: 0, team: CLOUD_TEAM }
  }
  page.onJoinPreview()
  await flush()
  eq(calls[0].data.action, 'join', '确认后发 join')
  eq(page.data.preview, null, '加入成功后收起邀请卡片')

  // 「先看看」→ 收起卡片回到表单
  page.data.preview = { name: 'X', full: false, joined: false, inOtherTeam: false, code: 'ABC234' }
  page.onSkipPreview()
  eq(page.data.preview, null, '点「先看看」收起邀请卡片')

  console.log('\n[16] 组队页：退出队伍')
  reply = () => ({ code: 0, team: CLOUD_TEAM })
  page = makePage()
  page.onLoad({})
  page.onShow()
  await flush()

  calls = []
  modalHandler = o => { if (o.success) o.success({ confirm: true }) }
  reply = opt => {
    if (opt.data.action === 'leave') return { code: 0, transferred: true }
    return { code: 0, team: null }
  }
  toasts.length = 0
  page.onLeave()
  await flush()
  eq(calls[0].data.action, 'leave', '确认后发 leave')
  eq(page.data.team, null, '退出后回到无队伍态')
  eq(toasts[toasts.length - 1].title, t.transferred, '队长转让时给出对应提示')

  // 点了取消 → 什么都不做
  calls = []
  modalHandler = o => { if (o.success) o.success({ confirm: false }) }
  page.onLeave()
  await flush()
  eq(calls.length, 0, '取消退出不发请求')

  console.log('\n[17] 组队页：复制邀请码')
  const clipboard = []
  global.wx.setClipboardData = o => { clipboard.push(o.data); if (o.success) o.success() }
  page.data.team = { code: 'ABC234' }
  toasts.length = 0
  page.onCopyCode()
  // F-55：复制统一走 utils/clipboard（Promise），toast 在 then 里，等一个宏任务再断言
  await new Promise(r => setTimeout(r, 0))
  eq(clipboard[clipboard.length - 1], 'ABC234', '复制的是队伍邀请码')
  eq(toasts[toasts.length - 1].title, t.copied, '复制后给出提示')
}

pageTests().then(() => {
  console.log('\n结果：' + (fail === 0 ? '全部通过 ✅' : '存在失败 ❌') + '  ' + pass + ' 通过 / ' + fail + ' 失败')
  process.exit(fail === 0 ? 0 : 1)
}).catch(err => {
  console.error('\n测试脚本异常：', err)
  process.exit(1)
})
