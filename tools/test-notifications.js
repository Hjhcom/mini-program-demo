// tools/test-notifications.js —— 消息页的失败态 / 分页 / 已读时序回归测试
// 用法（仓库根目录）： node tools/test-notifications.js
//
// 为什么必须测：
//   1. 这四个缺陷的共同点是**不抛异常、不报错**：
//      网络失败被渲染成「还没有消息」、只拉最近 30 条、进页面角标反而弹回来、
//      红点在数据落屏的同一刻就被抹掉 —— 开发期数据少、网络好，肉眼全看不出来；
//   2. 「进页面标已读」是有时序的：服务端返回的 unread 是**标记前**的统计值。
//      前端若拿它 setTabBarBadge，就等于刚清掉的角标又被加回去，
//      表现为「进了消息页，角标还在，再进一次才消失」。这类 bug 只能在时序上测；
//   3. 分页游标取错（用 data.list 而不是 raw 的末条）会让翻页原地踏步，
//      而且是「看起来加载了但列表没变」这种最难查的症状。
const fs = require('fs')
const path = require('path')

let pass = 0
let fail = 0
function ok(desc, cond) {
  if (cond) { pass++; console.log('  ✓', desc) } else { fail++; console.log('  ✗', desc) }
}

// ---------- mock 小程序环境 ----------
const toasts = []
const badges = []      // { type: 'set' | 'remove', index, text }
const modals = []
const sheets = []
let actionSheetReply = 0
let modalConfirm = true

const realError = console.error
function muteErrors() { console.error = () => {} }
function unmuteErrors() { console.error = realError }

function resetUi() {
  toasts.length = 0
  badges.length = 0
  modals.length = 0
  sheets.length = 0
  actionSheetReply = 0
  modalConfirm = true
}

global.wx = {
  setNavigationBarTitle() {},
  showToast(o) { toasts.push(o && o.title) },
  stopPullDownRefresh() {},
  switchTab() {},
  navigateTo() {},
  setTabBarBadge(o) { badges.push({ type: 'set', index: o.index, text: o.text }) },
  removeTabBarBadge(o) { badges.push({ type: 'remove', index: o.index }) },
  showModal(o) {
    modals.push(o)
    setTimeout(() => o.success && o.success({ confirm: modalConfirm, cancel: !modalConfirm }), 0)
  },
  showActionSheet(o) {
    sheets.push(o)
    setTimeout(() => o.success && o.success({ tapIndex: actionSheetReply }), 0)
  },
  cloud: {
    callFunction() { return Promise.resolve({ result: { code: 0, list: [], unread: 0, hasMore: false } }) },
    getTempFileURL() { return Promise.resolve({ fileList: [] }) }
  }
}

const APP = {
  globalData: { language: 'zh', darkMode: false, fontScale: 'md', notificationUnread: 0, pendingHighlightRecordId: '' },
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

function makePage(file) {
  captured = null
  delete require.cache[require.resolve(file)]
  require(file)
  const page = Object.assign({}, captured)
  page.data = JSON.parse(JSON.stringify(captured.data || {}))
  page.setData = function (patch) {
    Object.keys(patch).forEach(k => setPath(this.data, k, patch[k]))
  }
  return page
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

const i18n = require('../code/code/utils/i18n.js')
const pg = makePage('../code/code/pages/notifications/notifications.js')
pg.data.lang = i18n.zh

const t0 = Date.UTC(2026, 11, 1, 10, 0, 0)
function item(id, offsetMin, extra) {
  return Object.assign({
    _id: id,
    type: 'like',
    text: '',
    recordId: 'rec-' + id,
    recordSummary: '今天的天空很好看',
    friendRecordId: '',
    nickname: '小明',
    avatarUrl: '',
    read: false,
    createTime: t0 - (offsetMin || 0) * 60000
  }, extra || {})
}

// 每次用例前把页面恢复成「刚进页面」的状态
function resetPage() {
  resetUi()
  pg.raw = []
  pg.data.list = []
  pg.data.loading = true
  pg.data.loadingMore = false
  pg.data.loadFailed = false
  pg.data.hasMore = false
  pg.data.hasUnread = false
  pg._loadedAt = 0
  APP.globalData.notificationUnread = 0
  pg.stopTimers()
}

// ============ 1. 首屏失败不能伪装成「还没有消息」 ============
function testFirstPageFail() {
  console.log('\n[1] 首屏失败态')
  resetPage()
  global.wx.cloud.callFunction = () => Promise.reject(new Error('network down'))

  muteErrors()
  return pg.fetchList(true, false).then(() => {
    unmuteErrors()
    ok('失败后不再转圈', pg.data.loading === false)
    ok('置 loadFailed = true（模板据此走失败态，而不是空态）', pg.data.loadFailed === true)
    ok('列表为空但不是「空态」—— 两者由不同分支渲染', pg.data.list.length === 0 && pg.data.loadFailed)
    ok('首屏失败不叠 toast（已有整屏失败态）', toasts.length === 0)
    ok('失败时不清角标（不能谎报已读完）', badges.length === 0)
  })
}

// ============ 2. 重试后失败态消失 ============
function testRetry() {
  console.log('\n[2] 失败后重试')
  let called = 0
  global.wx.cloud.callFunction = () => {
    called++
    return Promise.resolve({ result: { code: 0, list: [item('a', 0), item('b', 5)], unread: 2, hasMore: false } })
  }
  return pg.onRetryLoad().then(() => {
    ok('重试真的重新请求', called === 1)
    ok('loadFailed 清除', pg.data.loadFailed === false)
    ok('列表拿到数据', pg.data.list.length === 2)
    ok('动作文案按语言包拼好（不是 undefined）', pg.data.list[0].action === i18n.zh.notifications.actionLike)
    ok('动态摘要透传到列表项', pg.data.list[0].recordSummary === '今天的天空很好看')
  })
}

// ============ 3. 分页游标取的是 raw 末条的时间 ============
function testCursor() {
  console.log('\n[3] 分页游标')
  resetPage()
  // 预先塞 30 条，末条是 29 分钟前
  const first = []
  for (let i = 0; i < 30; i++) first.push(item('p' + i, i))
  pg.raw = first
  pg.data.list = pg.decorate(first)
  pg.data.hasMore = true
  pg.data.loading = false

  let reqCursor = null
  let callCount = 0
  global.wx.cloud.callFunction = (o) => {
    callCount++
    reqCursor = o.data.cursor
    return Promise.resolve({ result: { code: 0, list: [item('p30', 30)], unread: 0, hasMore: true } })
  }
  return pg.onLoadMore().then(() => {
    ok('触底触发第二次请求', callCount === 1)
    ok('cursor = 末条 createTime 的毫秒数（不是条数、不是 Date 对象）',
      reqCursor === new Date(first[29].createTime).getTime())
    ok('第二页追加而不是替换', pg.data.list.length === 31)
    ok('hasMore 跟随服务端', pg.data.hasMore === true)
  })
}

// ============ 4. 页边界重复条目要剔掉 ============
function testDedupe() {
  console.log('\n[4] 翻页去重')
  resetPage()
  pg.raw = [item('a', 0), item('b', 1)]
  pg.data.list = pg.decorate(pg.raw)
  pg.data.loading = false
  pg.data.hasMore = true
  global.wx.cloud.callFunction = () => Promise.resolve({
    // 服务端把 b 又返回了一次（同一毫秒的两条正好压在页边界上）
    result: { code: 0, list: [item('b', 1), item('c', 2)], unread: 0, hasMore: false }
  })
  return pg.onLoadMore().then(() => {
    const ids = pg.data.list.map(n => n._id)
    ok('重复的 _id 只保留一份', ids.filter(x => x === 'b').length === 1)
    ok('新条目正常追加', ids.indexOf('c') >= 0 && ids.length === 3)
  })
}

// ============ 5. 进入页面：角标不能被「标记前的 unread」顶回来 ============
function testMarkReadTiming() {
  console.log('\n[5] 已读时序（角标不回弹 / 红点延时消失）')
  resetPage()
  global.wx.cloud.callFunction = () => Promise.resolve({
    // 服务端：list 里的 read 仍是标记前的状态，unread 是标记前的 3
    result: { code: 0, list: [item('a', 0), item('b', 1), item('c', 2)], unread: 3, hasMore: false }
  })

  return pg.fetchList(true, false).then(async () => {
    ok('落屏时仍带未读标记（用户能看到哪几条是新的）',
      pg.data.list.filter(n => !n.read).length === 3)
    ok('hasUnread = true（顶部出现「全部已读」）', pg.data.hasUnread === true)
    ok('此刻没有 setTabBarBadge —— 这不就是原来的 bug 吗',
      badges.filter(b => b.type === 'set').length === 0)

    await sleep(1400)
    ok('1.2s 后红点全部淡出', pg.data.list.every(n => n.read))
    ok('hasUnread 归零', pg.data.hasUnread === false)
    ok('角标被移除一次', badges.filter(b => b.type === 'remove').length === 1)
    ok('全局未读数同步为 0（消息页 onShow 不会因此反复重拉）', APP.globalData.notificationUnread === 0)
  })
}

// ============ 6. 点击未读项：单条已读 + 跳转高亮 ============
async function testTapItem() {
  console.log('\n[6] 点击通知')
  resetPage()
  pg.raw = [item('a', 0), item('b', 1)]
  pg.data.list = pg.decorate(pg.raw)
  pg.data.hasUnread = true
  pg.data.loading = false

  let action = null
  global.wx.cloud.callFunction = (o) => {
    action = o.data
    return Promise.resolve({ result: { code: 0, unread: 1 } })
  }

  pg.onItemTap({ currentTarget: { dataset: { id: 'a' } } })
  await sleep(20)
  ok('走的是单条 markRead，不是全部已读', action && action.action === 'markRead' && action.id === 'a')
  ok('该条立刻变已读，不等 1.2 秒', pg.data.list[0].read === true)
  ok('其余未读保持不变', pg.data.list[1].read === false)
  ok('hasUnread 仍为 true（还剩一条没看）', pg.data.hasUnread === true)
  ok('角标按服务端最新未读数刷新', badges.some(b => b.type === 'set' && b.text === '1'))
  ok('点了动态类通知要带高亮句柄跳转', APP.globalData.pendingHighlightRecordId === 'rec-a')
}

// ============ 7. 删除：本地移除，不整页重拉 ============
function testDelete() {
  console.log('\n[7] 删除单条')
  resetPage()
  pg.raw = [item('a', 0), item('b', 1)]
  pg.data.list = pg.decorate(pg.raw)
  pg.data.loading = false

  let calls = []
  global.wx.cloud.callFunction = (o) => {
    calls.push(o.data)
    return Promise.resolve({ result: { code: 0, unread: 1 } })
  }
  return pg.deleteItem('a').then(async () => {
    await sleep(10)
    ok('只发了一次 delete 请求（没有连带重拉整页）',
      calls.length === 1 && calls[0].action === 'delete')
    ok('本地列表同步移除', pg.data.list.length === 1 && pg.data.list[0]._id === 'b')
    ok('raw 也同步（否则下次翻页会把它又捞回来）', pg.raw.length === 1)
    ok('删掉未读消息后角标减一', badges.some(b => b.type === 'set' && b.text === '1'))
    ok('有删除成功提示', toasts.indexOf(i18n.zh.notifications.deleteDone) >= 0)
  })
}

// ============ 8. 长按菜单的两个入口 ============
async function testLongPress() {
  console.log('\n[8] 长按菜单')
  resetPage()
  pg.raw = [item('a', 0, { read: false }), item('b', 1, { read: true })]
  pg.data.list = pg.decorate(pg.raw)
  pg.data.loading = false

  const lang = i18n.zh.notifications
  pg.onItemLongPress({ currentTarget: { dataset: { id: 'a' } } })
  await sleep(10)
  ok('未读项的第一项是「标为已读」', sheets[0] && sheets[0].itemList[0] === lang.markRead)

  sheets.length = 0
  pg.onItemLongPress({ currentTarget: { dataset: { id: 'b' } } })
  await sleep(10)
  ok('已读项的第一项是「标为未读」', sheets[0] && sheets[0].itemList[0] === lang.markUnread)

  // 删除入口要二次确认，不能点一下就没了
  modalConfirm = false
  let delCalled = 0
  global.wx.cloud.callFunction = (o) => {
    if (o.data.action === 'delete') delCalled++
    return Promise.resolve({ result: { code: 0, unread: 0 } })
  }
  actionSheetReply = 1
  sheets.length = 0
  pg.onItemLongPress({ currentTarget: { dataset: { id: 'b' } } })
  await sleep(30)
  ok('删除前弹确认框', modals.length === 1)
  ok('点了「取消」就真的不删', delCalled === 0 && pg.data.list.length === 2)
}

// ============ 9. 静默刷新不能把列表清空转圈 ============
function testSilentRefresh() {
  console.log('\n[9] 静默刷新')
  resetPage()
  pg.raw = [item('a', 0)]
  pg.data.list = pg.decorate(pg.raw)
  pg.data.loading = false
  let sawLoading = null
  global.wx.cloud.callFunction = () => {
    sawLoading = pg.data.loading
    return Promise.resolve({ result: { code: 0, list: [item('a', 0)], unread: 0, hasMore: false } })
  }
  return pg.fetchList(true, true).then(() => {
    ok('已有数据时静默刷新不置 loading（不出骨架、不白屏）', sawLoading === false)
    ok('刷新后列表仍完整', pg.data.list.length === 1)
  })
}

// ============ 10. 相对时间会随时间走 ============
function testTimeRefresh() {
  console.log('\n[10] 相对时间刷新')
  resetPage()
  const fresh = item('a', 0)
  fresh.createTime = new Date(Date.now() - 10 * 1000) // 10 秒前 → 刚刚
  pg.raw = [fresh]
  pg.data.list = pg.decorate(pg.raw)
  ok('10 秒前显示「刚刚」', pg.data.list[0].timeText === i18n.zh.common.timeJustNow)

  // 模拟「页面停留了 5 分钟」：decorate 生成的 timeText 还是旧的，但时间戳一直在走。
  // 注意改的是 data.list（渲染真相源）的 createTime，跟 refreshTimeTexts 读的字段一致。
  pg.data.list[0].createTime = new Date(Date.now() - 5 * 60000)
  pg.refreshTimeTexts()
  ok('定时器到点后改成「5 分钟前」', pg.data.list[0].timeText === '5 分钟前')
  ok('时间没变时不 setData（不白刷一帧）', (() => {
    let touched = false
    const orig = pg.setData
    pg.setData = function (p) { touched = true; return orig.call(this, p) }
    pg.refreshTimeTexts()
    pg.setData = orig
    return touched === false
  })())
}

// ============ 11. 服务端契约（这几处改回旧写法会静默失效，静态兜住） ============
function testServerContract() {
  console.log('\n[11] 服务端契约')
  const src = fs.readFileSync(path.join(__dirname, '..', 'code', 'code', 'cloudfunctions', 'getNotifications', 'index.js'), 'utf8')
  const fe = fs.readFileSync(path.join(__dirname, '..', 'code', 'code', 'pages', 'notifications', 'notifications.js'), 'utf8')

  ok('拉取条件用游标 lt(createTime)，不是 skip', /_\.lt\(new Date\(cursor\)\)/.test(src) && !/\.skip\(/.test(src))
  ok('返回 hasMore（前端据此决定是否还有下一页）', /hasMore:\s*hasMore/.test(src))
  ok('未读统计是全量 count（不是本页未读）', /where\(\{\s*toOpenid:\s*OPENID,\s*read:\s*false\s*\}\)\s*\.count\(\)/.test(src))
  ok('单条已读带 toOpenid 校验（不能改别人的）', /_id:\s*id,\s*toOpenid:\s*OPENID/.test(src))
  ok('删除也回一份最新未读数（角标要立刻减一）', /action === 'delete'[\s\S]{0,600}?unread:\s*restUnread\.total/.test(src))
  ok('摘要截断按码点切（不然 emoji 会切成半个）', /Array\.from\(s\)/.test(src))
  ok('前端首屏/刷新才 markRead，翻页不标', /markRead:\s*!!reset/.test(fe))
  ok('前端请求带 cursor', /data:\s*\{\s*markRead:\s*!!reset,\s*cursor\s*\}/.test(fe))
}

async function main() {
  await testFirstPageFail()
  await testRetry()
  await testCursor()
  await testDedupe()
  await testMarkReadTiming()
  await testTapItem()
  await testDelete()
  await testLongPress()
  await testSilentRefresh()
  await testTimeRefresh()
  testServerContract()

  console.log('\n========================================')
  console.log('消息页：通过 ' + pass + ' 条，失败 ' + fail + ' 条' + (fail === 0 ? ' ✅' : ' ❌'))
  if (fail > 0) process.exit(1)
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})
