// tools/test-invite.js —— 分享卡片邀请码绑定（app.bindPendingInvite）的本地回归测试
// 用法（仓库根目录）： node tools/test-invite.js
//
// 为什么必须测：邀请码是「一次性令牌」，错一步就永久丢失，而且**不抛异常**。
//   · 冷启动点分享卡片时，onLoad 只存码、login() 还在异步跑，onShow 必然拿不到 userInfo；
//     若先 removeStorageSync 再判断登录态，码就被吃掉 —— 新人点邀请链接加好友静默失败。
//   · 这条路径只有真实分享才走得到，本地肉眼永远看不见，只能把顺序钉在测试里。
const path = require('path')

const KEY = 'pendingInvite'
let storage = {}
let calls = []
let toasts = []

global.wx = {
  getStorageSync: k => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : ''),
  setStorageSync: (k, v) => { storage[k] = v },
  removeStorageSync: k => { delete storage[k] },
  showToast: o => toasts.push(o),
  setNavigationBarColor: () => {},
  setTabBarStyle: () => {},
  setTabBarItem: () => {},
  setTabBarBadge: () => {},
  removeTabBarBadge: () => {},
  cloud: {
    init: () => {},
    callFunction: opt => {
      calls.push(opt)
      return Promise.resolve({ result: { code: 0, already: false, friend: { recordId: 'r1', nickname: '小明' } } })
    }
  }
}

let appConfig = null
global.App = cfg => { appConfig = cfg }
require(path.join(__dirname, '..', 'code', 'code', 'app.js'))

let pass = 0
let fail = 0

function eq (actual, expected, title) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) {
    pass++
    console.log('  ✅ ' + title)
  } else {
    fail++
    console.log('  ❌ ' + title + '  期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual))
  }
}

function reset () {
  storage = {}
  calls = []
  toasts = []
}

const tick = () => new Promise(r => setTimeout(r, 0))
const bind = () => appConfig.bindPendingInvite.call(appConfig)

async function main () {
  console.log('邀请码绑定（bindPendingInvite）')

  // ---- 1. 冷启动未登录：码必须原地保留 ----
  reset()
  storage[KEY] = 'ABC123'
  appConfig.globalData.userInfo = null
  await bind()
  eq(storage[KEY], 'ABC123', '未登录时不吞码（码仍在 storage）')
  eq(calls.length, 0, '未登录时不发云函数请求')

  // ---- 2. 游客：同样不吞码 ----
  reset()
  storage[KEY] = 'ABC123'
  appConfig.globalData.userInfo = { nickname: '游客1234', source: 'guest' }
  await bind()
  eq(storage[KEY], 'ABC123', '游客不吞码')
  eq(calls.length, 0, '游客不发请求')

  // ---- 3. 冷启动 → 登录成功后补调：这一步才真正绑定 ----
  appConfig.globalData.userInfo = { nickname: '我', source: 'wechat', inviteCode: 'ZZZ999' }
  await bind()
  eq(storage[KEY], undefined, '登录后补调：码被消费')
  eq(calls.length, 1, '登录后补调：发一次请求')
  eq(calls[0] && calls[0].name, 'friends', '调用的是 friends 云函数')
  eq(calls[0] && calls[0].data, { action: 'add', inviteCode: 'ABC123' }, '参数为 action=add + 邀请码')

  // ---- 4. 码已被消费后再调：不能重复请求 ----
  await bind()
  eq(calls.length, 1, '码已消费，重复调用不再发请求')

  // ---- 5. 自己的邀请码：清掉但不发请求 ----
  reset()
  storage[KEY] = 'ZZZ999'
  await bind()
  eq(storage[KEY], undefined, '自己的邀请码被清理')
  eq(calls.length, 0, '自己的邀请码不发请求')

  // ---- 6. 没有任何码：静默返回 ----
  reset()
  await bind()
  eq(calls.length, 0, '无码时不发请求')
  eq(toasts.length, 0, '无码时不给提示')

  console.log('------------------------------------------')
  if (fail === 0) {
    console.log('  全部通过 ✅  共 ' + pass + ' 条（通过 ' + pass + ' / 失败 0）')
    process.exit(0)
  } else {
    console.log('  失败 ❌  通过 ' + pass + ' 条 / 失败 ' + fail + ' 条')
    process.exit(1)
  }
}

main()
