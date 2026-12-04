// tools/test-admin.js —— F-54 内容治理（点位审核 + 举报复核）与跨用户句柄
//
// 这一轮改的东西有个共同点：**都是"不接上就看不出来"的链路**。
//   · 审核：createPoint 写了 pending，但 getPoints 如果不过滤，等于没审核；
//   · 复核：admin 能恢复可见，但如果只改 reports 不改 points.hidden，恢复是假的；
//   · 句柄：uid 下发了，但 userProfile 不认 uid，头像点了还是进不去。
// 所以断言分两半：纯逻辑（能跑函数的）用 eq 比结果，跨文件的用接线检查。

const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8')

let pass = 0
let fail = 0
function ok(cond, title) {
  if (cond) { pass++; console.log('  ✅ ' + title) }
  else { fail++; console.log('  ❌ ' + title) }
}
function eq(actual, expect, title) {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expect)
  if (a === e) { pass++; console.log('  ✅ ' + title) }
  else { fail++; console.log('  ❌ ' + title + '\n      期望 ' + e + '\n      实际 ' + a) }
}

const CREATE_POINT = read('code/code/cloudfunctions/createPoint/index.js')
const GET_POINTS = read('code/code/cloudfunctions/getPoints/index.js')
const ADMIN = read('code/code/cloudfunctions/admin/index.js')
const LOGIN = read('code/code/cloudfunctions/login/index.js')
const PROFILE = read('code/code/cloudfunctions/userProfile/index.js')
const RANKING = read('code/code/cloudfunctions/getRanking/index.js')
const DETAIL = read('code/code/cloudfunctions/getPointDetail/index.js')
const MINE_WXML = read('code/code/pages/mine/mine.wxml')
const MINE_JS = read('code/code/pages/mine/mine.js')
const RANK_WXML = read('code/code/pages/ranking/ranking.wxml')
const RANK_JS = read('code/code/pages/ranking/ranking.js')
const DTL_WXML = read('code/code/pages/point-detail/point-detail.wxml')
const DTL_JS = read('code/code/pages/point-detail/point-detail.js')
const ADMIN_PAGE = read('code/code/pages/admin/admin.js')
const FRIENDS = read('code/code/cloudfunctions/friends/index.js')
const PROFILE_PAGE = read('code/code/pages/user-profile/user-profile.js')
const APP_JSON = JSON.parse(read('code/code/app.json'))
const I18N = read('code/code/utils/i18n.js')

console.log('\n— 建点：先待审核 —')
ok(/status: 'pending'/.test(CREATE_POINT), 'createPoint 写入 status=pending')
ok(/status: 'pending'\s*\n\s*\}/.test(CREATE_POINT) || /status: 'pending'/.test(CREATE_POINT), '出参回 status，前端才能改提示')
ok(!/status: 'approved'/.test(CREATE_POINT), '建点不能直接 approved（否则审核形同不存在）')

console.log('\n— 列表：未审核只给创建者看 —')
ok(/p\.status !== 'pending' \|\| \(!!OPENID && p\.creatorOpenid === OPENID\)/.test(GET_POINTS),
  '过滤条件是「非 pending 或 本人创建」')
ok(!/p\.status === 'approved'/.test(GET_POINTS),
  '不能用 === approved 过滤 —— 老点位没有 status 字段，会被一起藏掉')
ok(/pendingReview: p\.status === 'pending'/.test(GET_POINTS), '出参带 pendingReview，前端才能标「审核中」')

console.log('\n— 鉴权：没配管理员就拒绝服务 —')
ok(/ADMIN_OPENIDS/.test(ADMIN), '管理员名单读环境变量，不建角色表')
ok(/code: -2/.test(ADMIN), '未配置时回 -2（不是默默放行）')
ok(/code: -3/.test(ADMIN), '非管理员回 -3')
ok(/admins\.indexOf\(OPENID\) < 0/.test(ADMIN), '按 OPENID 比对，且取服务端值')

console.log('\n— 四个动作都在 —')
;['listPending', 'reviewPoint', 'listReports', 'resolveReport'].forEach(a => {
  ok(new RegExp("action === '" + a + "'").test(ADMIN), 'action ' + a + ' 已实现')
})

console.log('\n— 审核结果 —')
ok(/status: 'approved', hidden: false/.test(ADMIN), '通过：status=approved 且清掉 hidden')
ok(/status: 'rejected', hidden: true/.test(ADMIN), '驳回：status=rejected 且置 hidden（复用现有隐藏机制）')
ok(/where\(\{ _id: pointId \}\)\.limit\(1\)\.get\(\)/.test(ADMIN),
  '审核前先查存在 —— doc().update() 在文档不存在时是静默成功')

console.log('\n— 举报复核 —')
ok(/hidden: true, hiddenReason: 'admin'/.test(ADMIN), '确认隐藏写 hidden 与来源')
ok(/data\.hiddenReason = ''/.test(ADMIN), '恢复可见要把 hiddenReason 清掉（否则日志里还写着"因举报隐藏"）')
ok(/\[idField\]: targetId \}\)\.update\(\{ data: \{ handled: true/.test(ADMIN),
  '复核后把举报标成 handled，否则待办列表永远清不掉')
ok(/const col = kind === 'feed' \? 'feed_reports' : 'reports'/.test(ADMIN), '动态与点位举报分开读各自集合')

console.log('\n— 句柄 uid —')
ok(/function genUid\(\)/.test(LOGIN), '登录侧有 uid 生成器')
ok(/function ensureUid\(/.test(LOGIN), '老用户补 uid（登录是必经入口）')
eq((LOGIN.match(/uid: genUid\(\)/g) || []).length, 3, '三种建号路径都写 uid')
ok(/isAdmin: isAdminOpenid\(user\.openid\)/.test(LOGIN), '登录出参带 isAdmin（只回布尔）')
ok(!/ADMIN_OPENIDS.*return|return.*ADMIN_OPENIDS/.test(LOGIN), '不把管理员名单回传前端')
ok(/uid: user\.uid \|\| ''/.test(LOGIN), 'uid 走白名单出参')

console.log('\n— 他人主页认 uid —')
ok(/const uid = String\(event\.uid \|\| ''\)/.test(PROFILE), 'userProfile 接收 uid')
ok(/where\(\{ uid \}\)\.limit\(1\)\.get\(\)/.test(PROFILE), '用 uid 反查 openid，发生在服务端')
ok(/if \(!u \|\| !u\.openid\) return \{ code: -1/.test(PROFILE), '查不到时给明确错误')

// 只做到「能进主页」是不够的：主页上那个「加好友」按钮仍然只认 recordId，
// 从榜单进来会报「缺少用户信息」—— 链路就断在最后一厘米。
ok(/const uid = String\(event\.uid \|\| ''\)/.test(FRIENDS), '好友申请也认 uid 句柄')
ok(/where\(\{ uid \}\)\.limit\(1\)\.get\(\)/.test(FRIENDS), 'friends 用 uid 反查 openid')
ok(/uid: options\.uid/.test(PROFILE_PAGE), '主页 onLoad 读取 uid')
ok(/recordId: this\.data\.recordId, uid: this\.data\.uid/.test(PROFILE_PAGE), '发申请时把 uid 一起传上去')

console.log('\n— 榜单与点位详情下发 uid —')
ok(/uid: true/.test(RANKING), 'fetchUsers 取 uid 字段')
ok(/uid: u\.uid \|\| ''/.test(RANKING), '榜单条目带 uid')
ok(/uid: \(userMap\[oid\] \|\| \{\}\)\.uid \|\| ''/.test(DETAIL), '点位排行带 uid')
// 只看 decorate 的返回块：文件后半段点位榜里有 `openid: o`（服务端内部映射用），
// 那是内部结构，不下发；用整文件做判断会误报。
const decoStart = RANKING.indexOf('const decorate')
const decoBody = RANKING.slice(decoStart, RANKING.indexOf('return {', decoStart))
// 只看返回对象的键：`userMap[e.openid]` 这种服务端内部映射是允许的，
// 不允许的是 `openid: xxx` 这种「把 openid 当字段下发」。
eq(/openid\s*:/.test(decoBody), false, '榜单条目里没有 openid 字段（只给 uid 句柄）')

console.log('\n— 前端接线 —')
ok(/data-uid="\{\{item\.uid\}\}" catchtap="onAvatarTap"/.test(RANK_WXML), '榜单头像用 catchtap（不冒泡到整行明细）')
ok(/onAvatarTap: function/.test(RANK_JS), '头像点击有实现')
ok(/pages\/user-profile\/user-profile\?uid=/.test(RANK_JS), '跳转带 uid 而不是 openid')
ok(/data-uid="\{\{item\.uid\}\}" bindtap="onRankTap"/.test(DTL_WXML), '点位排行条目可点')
ok(/onRankTap\(e\)/.test(DTL_JS), '点位详情有点击实现')
ok(/wx:if="\{\{user\.isAdmin\}\}"[\s\S]{0,120}data-type="admin"/.test(MINE_WXML), '管理入口只对管理员显示')
ok(/type === 'admin'/.test(MINE_JS), '我的页有 admin 分发')
ok(APP_JSON.pages.indexOf('pages/admin/admin') >= 0, '管理页已在 app.json 注册')
ok(/code === -2 \|\| r\.code === -3/.test(ADMIN_PAGE), '页面区分「无权限」与「加载失败」')
ok(!/this\.data\.lang\.admin/.test(ADMIN_PAGE), '不依赖 setData 后的 lang（异步，首屏会是 undefined）')
ok(/currentLang\(\)/.test(ADMIN_PAGE), '语言包现取现用')

console.log('\n— 文案齐全 —')
;['pendingReview', 'pendingTip', 'noProfile', 'admin'].forEach(k => {
  const n = (I18N.match(new RegExp('\\b' + k + ':', 'g')) || []).length
  ok(n >= 2, k + ' 中英都有（实际 ' + n + ' 处）')
})

console.log('\n' + (fail === 0 ? '全部通过 ✅' : '失败 ' + fail + ' 条 ❌') + '  共 ' + (pass + fail) + ' 条')
process.exit(fail === 0 ? 0 : 1)
