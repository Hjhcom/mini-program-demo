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

// 「+」菜单要实测按钮位置，这里给一个固定矩形：右边缘 360、底边 52
const storage = {}
let queryRect = { left: 328, top: 20, right: 360, bottom: 52, width: 32, height: 32 }
global.wx.createSelectorQuery = () => ({
  select() { return this },
  boundingClientRect(cb) { this._cb = cb; return this },
  exec() { const cb = this._cb; setTimeout(() => cb && cb(queryRect), 0) }
})
global.wx.getWindowInfo = () => ({ windowWidth: 375 })
global.wx.setStorageSync = (k, v) => { storage[k] = v }
global.wx.getStorageSync = k => storage[k]
global.wx.setClipboardData = o => {
  storage.__clipboard = o.data
  if (o.success) o.success({})
}

const APP = {
  globalData: {
    language: 'zh', darkMode: false, fontScale: 'md',
    notificationUnread: 0, pendingHighlightRecordId: '',
    notificationMuted: false, userInfo: null
  },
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
  pg.data.plusOpen = false
  pg.data.plusItems = []
  pg.data.plusTop = 100
  pg.data.plusRight = 16
  pg._loadedAt = 0
  APP.globalData.notificationUnread = 0
  APP.globalData.notificationMuted = false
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

// ============ 11. 「+」下拉菜单 ============
async function testPlusMenu() {
  console.log('\n[11] 右上角「+」菜单')
  resetPage()

  // 11.1 打开：必须立刻可见
  queryRect = { left: 328, top: 20, right: 360, bottom: 52, width: 32, height: 32 }
  pg.onPlusTap()
  ok('点击后菜单立即打开（不等异步测量回来）', pg.data.plusOpen === true)
  ok('菜单项四项齐全且顺序固定',
    pg.data.plusItems.length === 4 &&
    pg.data.plusItems.map(i => i.key).join(',') === 'post,team,invite,mute')
  ok('文案取自语言包，不是写死的',
    pg.data.plusItems[0].label === i18n.zh.notifications.menuPost)
  ok('免打扰项标记为开关', pg.data.plusItems[3].toggle === true)

  await sleep(30)
  ok('实测位置校正 top（按钮底边下方 8px）', pg.data.plusTop === 60)
  ok('right 让菜单右边缘对齐按钮右边缘', pg.data.plusRight === 15)

  // 11.2 再点收起
  pg.onPlusTap()
  ok('再点一次收起（图标同步转成 ×）', pg.data.plusOpen === false)

  // 11.3 切语言后文案跟着变
  pg.data.lang = i18n.en
  pg.onPlusTap()
  ok('切英文后菜单项跟着变', pg.data.plusItems[0].label === i18n.en.notifications.menuPost)
  pg.data.lang = i18n.zh
  pg.onPlusClose()
  ok('点遮罩关闭', pg.data.plusOpen === false)

  // 11.4 导航项：先收起再跳，否则返回时菜单还悬着
  let nav = null
  global.wx.navigateTo = o => { nav = o.url }

  pg.data.plusOpen = true
  pg.onPlusSelect({ detail: { key: 'post' } })
  ok('发布动态 → 先收起菜单', pg.data.plusOpen === false)
  ok('发布动态 → 跳 feed-publish', nav === '/pages/feed-publish/feed-publish')

  nav = null
  pg.data.plusOpen = true
  pg.onPlusSelect({ detail: { key: 'team' } })
  ok('组队 → 跳 team 页', nav === '/pages/team/team')

  // 11.5 开关项不收起：用户可能连点两下确认状态
  pg.data.plusOpen = true
  pg.onPlusSelect({ detail: { key: 'mute' } })
  ok('免打扰是开关，点完菜单仍开着', pg.data.plusOpen === true)
  pg.onPlusClose()
}

// ============ 12. 消息免打扰 ============
// 回归重点：只改 app.js 不够。消息页 onShow 会自己调 syncBadge，
// 那里不判断免打扰的话，用户开完免打扰一进消息页红点就被加回来了。
async function testMute() {
  console.log('\n[12] 消息免打扰')
  resetPage()
  pg.data.plusItems = pg.buildPlusItems()

  pg.toggleMute()
  ok('全局标记置为免打扰', APP.globalData.notificationMuted === true)
  ok('写入本地缓存（重开小程序仍是免打扰）', storage.notificationMuted === true)
  ok('开启时立刻移除现有红点', badges.some(b => b.type === 'remove' && b.index === 2))
  ok('菜单里的开关状态同步为「开」', pg.data.plusItems[3].on === true)

  resetUi()
  pg.syncBadge(5)
  ok('免打扰期间 syncBadge 不加红点', !badges.some(b => b.type === 'set'))
  ok('但未读数照常记录（消息页靠它判断是否重拉）', APP.globalData.notificationUnread === 5)

  resetUi()
  pg.toggleMute()
  ok('关闭免打扰', APP.globalData.notificationMuted === false)
  ok('关闭后按当前未读数恢复红点', badges.some(b => b.type === 'set' && b.text === '5'))
  ok('缓存同步为 false', storage.notificationMuted === false)
}

// ============ 13. 复制邀请码 ============
async function testInvite() {
  console.log('\n[13] 复制邀请码')
  resetPage()
  storage.__clipboard = ''
  APP.globalData.userInfo = { inviteCode: 'B7K2QX' }

  pg.copyInvite()
  // F-55：复制统一走 utils/clipboard（Promise），toast 在 then 里，等一个宏任务再断言
  await new Promise(r => setTimeout(r, 0))
  ok('邀请码写进剪贴板', storage.__clipboard === 'B7K2QX')
  ok('提示「已复制」', toasts.indexOf(i18n.zh.notifications.inviteCopied) >= 0)

  resetUi()
  storage.__clipboard = ''
  APP.globalData.userInfo = { source: 'guest' }
  pg.copyInvite()
  ok('游客没有邀请码时不复制空串', storage.__clipboard === '')
  ok('明确提示还没生成，不是静默失败', toasts.indexOf(i18n.zh.notifications.noInviteYet) >= 0)
  APP.globalData.userInfo = null
}

// ============ 14. 页面隐藏时收起菜单 ============
function testMenuOnHide() {
  console.log('\n[14] 页面隐藏')
  resetPage()
  pg.data.plusOpen = true
  pg.onHide()
  ok('切走/退后台时收起菜单，回来不会看到悬空浮层', pg.data.plusOpen === false)
}

// ============ 15. 组件与页面的渲染契约 ============
function testMenuMarkup() {
  console.log('\n[15] 菜单渲染契约')
  const root = path.join(__dirname, '..', 'code', 'code')
  const wxml = fs.readFileSync(path.join(root, 'components', 'plus-menu', 'plus-menu.wxml'), 'utf8')
  const pageWxml = fs.readFileSync(path.join(root, 'pages', 'notifications', 'notifications.wxml'), 'utf8')
  const pageJson = JSON.parse(fs.readFileSync(path.join(root, 'pages', 'notifications', 'notifications.json'), 'utf8'))

  ok('遮罩带 catchtouchmove（否则滑动会穿透到底下列表）',
    /class="pm-mask"[^>]*catchtouchmove/.test(wxml))
  ok('菜单体用页面传入的 top/right 定位',
    /class="pm-menu" style="top:\{\{top\}\}px; right:\{\{right\}\}px"/.test(wxml))
  ok('「+」有 id，selectorQuery 才量得到', /id="plusBtn"/.test(pageWxml))
  ok('页面注册了 plus-menu 组件',
    !!(pageJson.usingComponents && pageJson.usingComponents['plus-menu'] === '/components/plus-menu/plus-menu'))
  ok('四个图标文件都在（缺一个就是一行空白）',
    ['post', 'team', 'invite', 'mute'].every(k => fs.existsSync(path.join(root, 'images', 'icon-menu-' + k + '.png'))))
}

// ============ 16. 工具条未读文案 ============
// 模板里写的是 {{unreadText}}，JS 忘了定义的话会渲染成一条空白 chip：
// 不报错、不白屏，只是工具条左边空一块，肉眼很容易忽略。
function testUnreadChip() {
  console.log('\n[16] 未读文案')
  resetPage()
  pg.data.lang = i18n.zh

  const two = pg.decorate([item('a', 1), item('b', 2), item('c', 3, { read: true })])
  const p1 = pg.unreadPatch(two)
  ok('两条未读 → 「2 条未读」', p1.unreadText === '2 条未读' && p1.hasUnread === true)

  const one = pg.decorate([item('a', 1), item('c', 3, { read: true })])
  ok('一条未读 → 「1 条未读」', pg.unreadPatch(one).unreadText === '1 条未读')

  const none = pg.decorate([item('c', 3, { read: true })])
  const p3 = pg.unreadPatch(none)
  ok('全已读 → 文案清空，不留「0 条未读」', p3.unreadText === '' && p3.hasUnread === false)

  pg.data.lang = i18n.en
  ok('切英文后文案跟着变', pg.unreadPatch(two).unreadText === '2 unread')
  pg.data.lang = i18n.zh

  const wxml = fs.readFileSync(path.join(__dirname, '..', 'code', 'code', 'pages', 'notifications', 'notifications.wxml'), 'utf8')
  ok('模板确实渲染 unreadText（否则 chip 是个空白块）', /\{\{unreadText\}\}/.test(wxml))
}

// ============ 17. 任务完成通知（F-47） ============
function testTaskNotification() {
  console.log('\n[17] 任务完成通知')
  resetPage()
  const n = item('t1', 1, { type: 'task', recordSummary: '文萃楼B', recordId: 'rec-t1', pointId: 'p1', taskId: 'task1' })
  const list = pg.decorate([n])
  ok('动作文案是「完成了你布置的任务」', list[0].action === i18n.zh.notifications.actionTask)
  ok('摘要显示打卡的点位名（records 没有 content，用 pointName 兜底）',
    list[0].recordSummary === '文萃楼B')

  pg.raw = [n]
  pg.data.list = pg.decorate([n])
  APP.globalData.pendingHighlightRecordId = ''
  let nav = null
  global.wx.navigateTo = o => { nav = o.url }
  pg.onItemTap({ currentTarget: { dataset: { id: 't1' } } })
  ok('点任务通知直接进任务页', nav === '/pages/task/task')
  ok('不设置动态流高亮句柄（那会去高亮一条动态流里没有的打卡记录）',
    APP.globalData.pendingHighlightRecordId === '')
  pg.stopTimers()
}

// ============ 18. 两个 tab 的名字必须在 6 个地方同步 ============
// tabBar 文案有静态配置（app.json）、运行时覆盖（app.js applyTabBarLang 中英各一份）、
// 页面导航栏静态兜底（各页 json）、语言包（i18n navTitle）。
// 改名字只改其中一处，会出现「底部写打卡广场、顶部写动态」这种半截状态，
// 而这种不一致不会报错、不白屏，只能靠对拍守住。
function testTabNaming() {
  console.log('\n[18] tab 改名一致性')

  const read = p => fs.readFileSync(path.join(__dirname, '..', 'code', 'code', p), 'utf8')
  const appJson = JSON.parse(read('app.json'))
  const tabs = appJson.tabBar.list
  const tabByPath = p => (tabs.find(t => t.pagePath === p) || {}).text

  const appSrc = read('app.js')
  const barBlock = appSrc.slice(appSrc.indexOf('applyTabBarLang'), appSrc.indexOf('refreshNotificationBadge'))
  const zhOf = i => {
    const m = barBlock.match(new RegExp(`setTabBarItem\\(\\{ index: ${i}, text: isEn \\? '[^']*' : '([^']*)'`))
    return m ? m[1] : ''
  }
  const enOf = i => {
    const m = barBlock.match(new RegExp(`setTabBarItem\\(\\{ index: ${i}, text: isEn \\? '([^']*)'`))
    return m ? m[1] : ''
  }

  // ① app.json 静态配置
  ok('app.json：第 2 个 tab 叫「打卡广场」', tabByPath('pages/nearby/nearby') === '打卡广场')
  ok('app.json：第 3 个 tab 叫「任务动态」', tabByPath('pages/notifications/notifications') === '任务动态')

  // ② app.js 运行时覆盖（英文再单独一份，漏改英文是常见疏漏）
  ok('app.js 运行时覆盖：中文与 app.json 一致', zhOf(1) === '打卡广场' && zhOf(2) === '任务动态')
  ok('app.js 运行时覆盖：英文两份都在', enOf(1) === 'Plaza' && enOf(2) === 'Task Feed')
  ok('app.js 运行时覆盖：不再残留旧名（动态 / 消息）',
    !/setTabBarItem\(\{ index: [12], text: isEn \? '[^']*' : '(动态|消息)'/.test(barBlock))

  // ③ 两个页面导航栏的静态兜底
  ok('nearby.json 标题 = 打卡广场',
    JSON.parse(read('pages/nearby/nearby.json')).navigationBarTitleText === '打卡广场')
  ok('notifications.json 标题 = 任务动态',
    JSON.parse(read('pages/notifications/notifications.json')).navigationBarTitleText === '任务动态')

  // ④ 语言包（切换语言后 setNavigationBarTitle 取的是这里）
  ok('i18n 中文：nearby / notifications 的 navTitle 与 tab 同名',
    i18n.zh.nearby.navTitle === '打卡广场' && i18n.zh.notifications.navTitle === '任务动态')
  ok('i18n 英文：两个 navTitle 都有对应改名', i18n.en.nearby.navTitle === 'Check-in Plaza' &&
    i18n.en.notifications.navTitle === 'Task Feed')

  // ⑤ 页内文案不应再自称「消息」（tab 已经不叫这个名字了）
  const ns = i18n.zh.notifications
  ok('页内不再有「这条消息 / 没有更多消息」这种和 tab 名脱节的说法',
    !/消息/.test([ns.deleteTitle, ns.noMore, ns.noTarget, ns.loadFail].join('|')))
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
  await testPlusMenu()
  await testMute()
  await testInvite()
  testMenuOnHide()
  testMenuMarkup()
  testUnreadChip()
  testTaskNotification()
  testTabNaming()

  console.log('\n========================================')
  console.log('消息页：通过 ' + pass + ' 条，失败 ' + fail + ' 条' + (fail === 0 ? ' ✅' : ' ❌'))
  if (fail > 0) process.exit(1)
}

main().catch(e => {
  console.error(e)
  process.exit(1)
})
