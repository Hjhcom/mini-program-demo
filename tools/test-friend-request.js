// tools/test-friend-request.js —— 好友申请制（F-49）回归测试
// 用法（仓库根目录）： node tools/test-friend-request.js
//
// 为什么必须测：
//   1. 这是全项目第一个「陌生人可以主动建立关系」的入口。写漏一句 where 里的
//      toOpenid，拿到别人的 requestId 就能替人同意申请 —— 不会报错，只会静默放行；
//   2. 「两个人互相申请」如果不做反向合并，会各自停在「已申请」等对方，死锁；
//   3. 关系状态有五个值（self/friend/requestSent/requestReceived/stranger），
//      少一个分支就退化成「陌生人也可以再申请」，用户看不出异常只会觉得按钮没用；
//   4. 每日上限是唯一的防刷手段，被改成 9999 就等于没有，必须钉住。
const fs = require('fs')
const path = require('path')

const CC = path.join(__dirname, '..', 'code', 'code')
const read = p => fs.readFileSync(path.join(CC, p), 'utf8')

let pass = 0
let fail = 0
function ok(desc, cond) {
  if (cond) { pass++; console.log('  ✓', desc) } else { fail++; console.log('  ✗', desc) }
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

// ============ 1. friends 云函数：申请动作 ============
function testRequestAction() {
  console.log('\n[1] friends.request')
  const src = read('cloudfunctions/friends/index.js')

  ok('有 request 与 handleRequest 两个动作',
    /action === 'request'/.test(src) && /action === 'handleRequest'/.test(src))

  // 申请必须用动态做句柄反查作者，不能接受前端传来的 openid
  const reqBlock = src.slice(src.indexOf("action === 'request'"), src.indexOf("action === 'handleRequest'"))
  ok('用 recordId 反查作者（前端拿不到 openid，只能传动态 id）',
    /event\.recordId/.test(reqBlock) && /collection\('records'\)\.doc\(recordId\)/.test(reqBlock))
  ok('不接受前端传来的 targetOpenid（否则任何人都能被直接指定）',
    !/event\.targetOpenid|event\.toOpenid|event\.openid/.test(src))

  ok('拒绝加自己', /targetOpenid === OPENID.*不能添加自己|不能添加自己为好友/.test(reqBlock))
  ok('已是好友不重复建关系', /already: true/.test(reqBlock))

  // 反向申请：对方已经申请过我 → 这次点击等于同意
  ok('对方已申请过我时自动互加（否则两个人都卡在「等待对方同意」）',
    /const reverse = await db\.collection\('friend_requests'\)/.test(reqBlock) &&
    /autoAccepted: true/.test(reqBlock))

  // 同一对只留一条记录，避免被反复申请刷表
  ok('被拒后重新申请复用同一条记录（表不会无限膨胀）',
    /mine\.data\[0\]\._id/.test(reqBlock) && /status: 'pending', createdAt: db\.serverDate\(\)/.test(reqBlock))

  // 每日上限
  ok('有每日申请上限常量', /DAILY_REQUEST_LIMIT\s*=\s*\d+/.test(src))
  const lim = Number((src.match(/DAILY_REQUEST_LIMIT\s*=\s*(\d+)/) || [])[1])
  ok('上限是个克制的小数字（不是形同虚设的 9999）', lim > 0 && lim <= 50)
  const cntIdx = reqBlock.indexOf('DAILY_REQUEST_LIMIT')
  const writeIdx = reqBlock.indexOf("collection('friend_requests').add")
  ok('上限检查在写入之前（超限不产生记录也不消耗次数）', cntIdx > -1 && cntIdx < writeIdx)

  ok('申请写通知，类型是 friendRequest', /type: 'friendRequest'/.test(reqBlock) && /requestId: requestId/.test(reqBlock))
}

// ============ 2. friends 云函数：处理申请 ============
function testHandleAction() {
  console.log('\n[2] friends.handleRequest')
  const src = read('cloudfunctions/friends/index.js')
  const block = src.slice(src.indexOf("action === 'handleRequest'"), src.indexOf("action === 'remove'"))

  // 最关键的一条：归属校验
  ok('归属校验：where 必须同时带 _id 和 toOpenid',
    /_id: requestId,\s*toOpenid: OPENID/.test(block))
  ok('非 pending 幂等返回（连点两次不会建出两套关系）',
    /req\.status !== 'pending'/.test(block) && /done: true/.test(block))
  ok('拒绝只改状态，不发「你被拒了」这种通知',
    /status: 'rejected'/.test(block) && !/type: 'friendRejected'/.test(block))
  ok('同意时建立双向关系', /makeFriends\(OPENID, req\.fromOpenid/.test(block))

  // makeFriends 只应有一份实现
  const defs = (src.match(/async function makeFriends/g) || []).length
  ok('makeFriends 只有一份实现（两处各写一遍必然有一处漏写双向）', defs === 1)
  const uses = (src.match(/makeFriends\(/g) || []).length
  ok('两个建立关系的入口都走它（邀请码直加 + 同意申请）', uses >= 3) // 1 次定义 + 2 次调用
  ok('双向各插一条', /userOpenid: meOpenid, friendOpenid: targetOpenid/.test(src) &&
    /userOpenid: targetOpenid, friendOpenid: meOpenid/.test(src))

  // 邀请码直加也要能跑通（不能为了新功能把老路径写坏）
  const addBlock = src.slice(src.indexOf("action === 'add'"), src.indexOf("action === 'request'"))
  ok('邀请码直加仍保留，且已改为复用 makeFriends',
    /action === 'add'/.test(src) && /const rel = await makeFriends\(OPENID, friend\.openid\)/.test(addBlock))
  ok('邀请码直加不再自己插两条（避免两份逻辑漂移）',
    (addBlock.match(/collection\('friends'\)\.add/g) || []).length === 0)
}

// ============ 3. userProfile：支持从申请通知进入 ============
function testUserProfile() {
  console.log('\n[3] userProfile')
  const src = read('cloudfunctions/userProfile/index.js')

  ok('接受 requestId 入参', /const requestId = String\(event\.requestId/.test(src))
  ok('申请查询带 toOpenid（拿到别人的申请 id 也查不出来）',
    /_id: requestId,\s*toOpenid: OPENID/.test(src))
  ok('出参带 requestId（页面才知道要处理哪条）', /requestId: pendingRequestId/.test(src))

  const rels = ['requestReceived', 'requestSent', 'stranger', 'friend', 'self']
  ok('五个关系状态齐全', rels.every(r => src.indexOf("'" + r + "'") > -1))

  // 关系必须以 friends 表为准
  const afterReq = src.slice(src.indexOf("} else if (requestId)"), src.indexOf('if (targetOpenid === OPENID) relation'))
  ok('申请已处理后按好友关系重新判定，不会卡在「待处理」',
    /collection\('friends'\)/.test(afterReq))
  ok('两个方向的在途申请都查（否则陌生人能重复申请）',
    /fromOpenid: targetOpenid, toOpenid: OPENID, status: 'pending'/.test(src) &&
    /fromOpenid: OPENID, toOpenid: targetOpenid, status: 'pending'/.test(src))
}

// ============ 4. 通知链路 ============
function testNotificationChain() {
  console.log('\n[4] 通知')
  const cf = read('cloudfunctions/getNotifications/index.js')
  const page = read('pages/notifications/notifications.js')

  ok('服务端透出 requestId 与 via', /requestId: n\.requestId \|\| ''/.test(cf) && /via: n\.via \|\| ''/.test(cf))
  ok('好友申请有独立动作文案', /type === 'friendRequest'/.test(page) && /actionFriendRequest/.test(page))
  ok('通过申请的好友通知换文案（被申请人从没给过码，说「通过邀请码」是错的）',
    /n\.via === 'request'/.test(page) && /actionFriendAccepted/.test(page))
  ok('点好友申请进对方主页带 requestId',
    /user-profile\?requestId=\$\{item\.requestId\}/.test(page))
  ok('缺 handle 时给提示而不是没反应', /if \(!item\.requestId\)[\s\S]{0,120}noTarget/.test(page))
}

// ============ 5. 他人主页：删掉输码弹窗 ============
function testProfilePage() {
  console.log('\n[5] 他人主页 UI')
  const js = read('pages/user-profile/user-profile.js')
  const wxml = read('pages/user-profile/user-profile.wxml')

  ok('onAdd 改为直接发申请，不再弹窗要码', /action: 'request'/.test(js))
  ok('不再有 editable 弹窗（那条路要求用户输入页面上不存在的码）',
    !/editable:\s*true/.test(js) && !/addPlaceholder/.test(js))
  ok('发起申请时带 recordId', /recordId: this\.data\.recordId/.test(js))
  ok('连点保护（否则一个人能瞬间发一串申请）', /if \(this\._adding\) return/.test(js))
  ok('发完立刻切到「已申请」态，不等下次拉取', /relation: 'requestSent'/.test(js))

  ok('handleRequest 传的是布尔 accept（服务端用 === true 判断，传字符串会永远走拒绝）',
    /accept: accept/.test(js) && /onAccept\(\) \{ this\.handleRequest\(true\) \}/.test(js) &&
    /onReject\(\) \{ this\.handleRequest\(false\) \}/.test(js))
  ok('处理中加锁', /if \(this\._handling\) return/.test(js))
  ok('同意后重新加载（马上能看到好友视角）', /accept[\s\S]{0,200}loadProfile\(\)/.test(js))

  ok('模板有「待处理申请」与「已申请」两个分支',
    /relation == 'requestReceived'/.test(wxml) && /relation == 'requestSent'/.test(wxml))
  ok('同意/拒绝按钮绑到对应方法', /bindtap="onAccept"/.test(wxml) && /bindtap="onReject"/.test(wxml))
  ok('onLoad 接 requestId', /options\.requestId/.test(js) && /requestId: options\.requestId/.test(js))
}

// ============ 6. 运行时：accept 必须是布尔 ============
async function testRuntimeAccept() {
  console.log('\n[6] handleRequest 运行时行为')

  const calls = []
  const toasts = []
  global.wx = {
    cloud: {
      callFunction(o) {
        calls.push(o)
        return Promise.resolve({ result: { code: 0, done: true, accepted: true } })
      }
    },
    showLoading() {}, hideLoading() {},
    showToast: o => toasts.push(o && o.title),
    navigateBack() {}, setNavigationBarTitle() {},
    getSystemInfoSync: () => ({ windowWidth: 375 })
  }
  global.getApp = () => ({
    globalData: { language: 'zh', darkMode: false, fontScale: 'md', userInfo: { source: 'wx' } },
    applyNavBar() {}
  })
  let captured = null
  global.Page = cfg => { captured = cfg }

  const file = path.join(CC, 'pages/user-profile/user-profile.js')
  delete require.cache[require.resolve(file)]
  require(file)

  const pg = Object.assign({}, captured)
  pg.data = JSON.parse(JSON.stringify(captured.data || {}))
  const i18n = require(path.join(CC, 'utils/i18n.js'))
  pg.data.lang = i18n.zh
  pg.data.requestId = 'req-1'
  pg.setData = function (patch) { Object.assign(this.data, patch) }
  pg.loadProfile = function () { this._loaded = true }

  // 同意
  pg.handleRequest(true)
  await sleep(30)
  ok('点了同意，请求里 accept 是布尔 true',
    calls.length === 1 && calls[0].data.accept === true && calls[0].data.action === 'handleRequest')
  ok('带上了 requestId', calls[0].data.requestId === 'req-1')
  ok('同意后重新加载主页', pg._loaded === true)
  ok('给用户一个明确反馈，不是静默成功', toasts.length === 1)

  // 连点：处理中锁必须挡住第二次
  calls.length = 0
  pg._handling = false
  let resolveFirst
  global.wx.cloud.callFunction = o => {
    calls.push(o)
    return new Promise(r => { resolveFirst = () => r({ result: { code: 0, done: true } }) })
  }
  pg.handleRequest(false)
  pg.handleRequest(false)
  ok('处理中再点一次不会发第二个请求', calls.length === 1)
  resolveFirst()
  await sleep(20)

  // 失败时不能把用户留在「处理中」
  calls.length = 0
  toasts.length = 0
  global.wx.cloud.callFunction = () => Promise.resolve({ result: { code: -1, msg: '申请不存在' } })
  pg.handleRequest(true)
  await sleep(30)
  ok('失败时用服务端原因提示', toasts[0] === '申请不存在')
  ok('失败后解锁，可以重试', pg._handling === false)
}

// ============ 7. 语言包 ============
function testI18n() {
  console.log('\n[7] 语言包')
  const i18n = require(path.join(CC, 'utils/i18n.js'))
  const up = ['requestSent', 'requestPending', 'btnAccept', 'btnReject', 'handleRequesting', 'acceptDone', 'rejectDone', 'handleFail']
  up.forEach(k => {
    ok(`userProfile.${k} 中英都有`,
      typeof i18n.zh.userProfile[k] === 'string' && i18n.zh.userProfile[k] &&
      typeof i18n.en.userProfile[k] === 'string' && i18n.en.userProfile[k])
  })
  const ns = ['actionFriendRequest', 'actionFriendAccepted']
  ns.forEach(k => {
    ok(`notifications.${k} 中英都有`,
      typeof i18n.zh.notifications[k] === 'string' && typeof i18n.en.notifications[k] === 'string')
  })
  ok('两种好友文案不能是同一句（否则等于没区分）',
    i18n.zh.notifications.actionFriend !== i18n.zh.notifications.actionFriendAccepted)
}

async function main() {
  testRequestAction()
  testHandleAction()
  testUserProfile()
  testNotificationChain()
  testProfilePage()
  await testRuntimeAccept()
  testI18n()

  console.log('\n========================================')
  console.log('好友申请：通过 ' + pass + ' 条，失败 ' + fail + ' 条' + (fail === 0 ? ' ✅' : ' ❌'))
  if (fail > 0) process.exit(1)
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})
