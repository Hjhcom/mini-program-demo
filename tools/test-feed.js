// tools/test-feed.js —— 动态流的「失败态」与「分页游标」回归测试
// 用法（仓库根目录）： node tools/test-feed.js
//
// 为什么必须测：
//   1. 这三条缺陷的共同点是**不会抛异常**：
//      网络失败被渲染成「还没有动态」、评论数超过 100 条被静默截断、
//      翻页时有人发新动态就翻出重复卡片。开发期数据少，肉眼全都看不出来；
//   2. 失败态最容易被写成「复用空态」—— 省了一个 wx:if，换来的是
//      「服务器挂了，用户以为全站没人发动态」，而且连重试入口都没有；
//   3. 游标分页的正确性依赖「取 raw 最后一条的时间」这个细节，
//      写成 data.list 的最后一条，搜索态下会拿错时间点，症状是翻页原地踏步。
const fs = require('fs')
const path = require('path')

let pass = 0
let fail = 0
function ok(desc, cond) {
  if (cond) { pass++; console.log('  ✓', desc) } else { fail++; console.log('  ✗', desc) }
}

// ---------- mock 小程序环境 ----------
const toasts = []
// 这些用例故意制造失败，云函数里的 console.error 是预期输出，压掉以免刷屏
const realError = console.error
function muteErrors() { console.error = () => {} }
function unmuteErrors() { console.error = realError }
global.wx = {
  setNavigationBarTitle() {},
  showToast(o) { toasts.push(o && o.title) },
  showLoading() {},
  hideLoading() {},
  stopPullDownRefresh() {},
  getLocation() {},
  previewImage() {},
  switchTab() {},
  navigateTo() {},
  cloud: {
    callFunction() { return Promise.resolve({ result: { code: 0, list: [], hasMore: false } }) },
    getTempFileURL() { return Promise.resolve({ fileList: [] }) }
  }
}
const APP = {
  globalData: { language: 'zh', darkMode: false, fontScale: 'md', pendingHighlightRecordId: '', pendingPointId: '' },
  applyNavBar() {},
  refreshNotificationBadge() {}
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
  // 回调必须支持：F-45 的通知跳转靠 setData 回调确认节点已上树，再滚过去
  page.setData = function (patch, cb) {
    Object.keys(patch).forEach(k => setPath(this.data, k, patch[k]))
    if (typeof cb === 'function') cb()
  }
  return page
}

const i18n = require('../code/code/utils/i18n.js')
const nb = makePage('../code/code/pages/nearby/nearby.js')
nb.data.lang = i18n.zh

const t0 = Date.UTC(2026, 11, 1, 10, 0, 0)
function item(id, offsetMin) {
  return {
    _id: id, type: 'text', content: 'c-' + id, nickname: 'n',
    createTime: t0 - (offsetMin || 0) * 60000,
    likesCount: 0, isLiked: false
  }
}

// ============ 1. 首屏加载失败不能伪装成「还没有动态」 ============
function testFirstPageFail() {
  console.log('\n[1] 首屏失败态')
  nb.raw = []
  nb.data.list = []
  nb.data.keyword = ''
  nb.data.loading = true
  toasts.length = 0

  global.wx.cloud.callFunction = () => Promise.reject(new Error('network down'))

  muteErrors()
  return nb.fetchList(true).then(() => {
    unmuteErrors()
    ok('失败后不再转圈', nb.data.loading === false)
    ok('置 loadFailed = true', nb.data.loadFailed === true)
    ok('不把 isEmpty 置 true（否则渲染「成为第一个打卡的人」）', nb.data.isEmpty === false)
    ok('首屏失败不叠 toast（已有整屏失败态）', toasts.length === 0)
  })
}

// ============ 2. 重试成功后失败态消失 ============
function testRetry() {
  console.log('\n[2] 失败后重试')
  let called = 0
  global.wx.cloud.callFunction = () => {
    called++
    return Promise.resolve({
      result: { code: 0, hasMore: false, list: [item('a', 0), item('b', 5)] }
    })
  }
  return nb.onRetryLoad().then(() => {
    ok('重试真的重新请求了一次', called === 1)
    ok('重试后 loadFailed 清除', nb.data.loadFailed === false)
    ok('列表拿到数据', nb.data.list.length === 2)
    ok('isEmpty 保持 false', nb.data.isEmpty === false)
  })
}

// ============ 3. 上拉失败：保留列表，轻提示，不整屏报错 ============
function testLoadMoreFail() {
  console.log('\n[3] 上拉加载失败')
  nb.raw = [item('a', 0), item('b', 5)]
  nb.data.list = nb.raw.slice()
  nb.data.loading = false
  nb.data.loadFailed = false
  toasts.length = 0

  global.wx.cloud.callFunction = () => Promise.reject(new Error('timeout'))
  muteErrors()
  return nb.fetchList(false).then(() => {
    unmuteErrors()
    ok('已有列表不被清空', nb.data.list.length === 2)
    ok('不进入整屏失败态', nb.data.loadFailed === false)
    ok('用「加载更多失败」的轻提示', toasts[0] === i18n.zh.nearby.loadMoreFail)
  })
}

// ============ 4. 评论加载失败不能显示成「还没有评论」 ============
function testCommentFail() {
  console.log('\n[4] 评论失败态')
  nb.data.currentRecordId = 'a'
  nb.data.commentList = []
  nb.data.commentFailed = false
  let commentCalls = 0

  global.wx.cloud.callFunction = opts => {
    if (opts.name === 'getComments') return Promise.reject(new Error('fail'))
    return Promise.resolve({ result: { code: 0, list: [], hasMore: false } })
  }

  muteErrors()
  return nb.loadComments(true).then(() => {
    unmuteErrors()
    ok('置 commentFailed = true', nb.data.commentFailed === true)
    ok('评论列表仍为空（由模板走失败分支）', nb.data.commentList.length === 0)

    global.wx.cloud.callFunction = opts => {
      if (opts.name === 'getComments') {
        commentCalls++
        return Promise.resolve({
          result: {
            code: 0, hasMore: false,
            list: [{ _id: 'c1', content: 'hi', nickname: 'n', createTime: t0, likes: [] }]
          }
        })
      }
      return Promise.resolve({ result: { code: 0, list: [], hasMore: false } })
    }
    return nb.onRetryComments().then(() => {
      ok('重试真的重新发了请求（不是只改状态）', commentCalls === 1)
      ok('重试后 commentFailed 清除', nb.data.commentFailed === false)
      ok('评论渲染出数据', nb.data.commentList.length === 1)
    })
  })
}

// ============ 5. getNearby 源码：游标分页 + 聚合统计 ============
function testCloudSource() {
  console.log('\n[5] getNearby 服务端实现')
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'code/code/cloudfunctions/getNearby/index.js'), 'utf8')
  const commentsSrc = src.slice(src.indexOf('批量查评论数'))

  ok('不再使用 skip(', src.indexOf('.skip(') === -1)
  ok('用 createTime 游标条件', /cond\.createTime\s*=\s*_\.lt\(new Date\(cursor\)\)/.test(src))
  ok('cursor 来自入参而非数组长度', /Number\(event\.cursor\)/.test(src))
  ok('评论数走聚合分组', src.indexOf('.aggregate()') >= 0 && src.indexOf('.group(') >= 0)
  ok('聚合按 $recordId 分组计数', /\$\.sum\(1\)/.test(commentsSrc))
  ok('不再把评论全量拉回内存（旧的 .field({ recordId: true }) 已删除）',
    commentsSrc.indexOf('.field({ recordId: true })') === -1)
  ok('聚合用 .end() 取结果', commentsSrc.indexOf('.end()') >= 0)
  // 原来断言的是单行字面量 `const cond = { matched: true }`，
  // F-42 往里加了 hidden 过滤后变成多行对象，断言跟着改成「抠出对象体再查字段」
  const condBlock = /const cond = \{([\s\S]*?)\n\s{2,6}\}/.exec(src)
  ok('条件拼在一个对象里（避免连续 where 语义不确定）',
    !!condBlock && /matched: true/.test(condBlock[1]))
  ok('F-42：hidden 过滤与 matched 在同一个条件对象里',
    !!condBlock && /hidden: _\.neq\(true\)/.test(condBlock[1]))
  ok('聚合失败时不影响主流程（有兜底）', /统计评论数失败/.test(src))
}

// ============ 6. 模板：失败态在空态之前，且有重试入口 ============
function testTemplate() {
  console.log('\n[6] nearby.wxml 结构')
  const wxml = fs.readFileSync(
    path.join(__dirname, '..', 'code/code/pages/nearby/nearby.wxml'), 'utf8')
  const iFailed = wxml.indexOf('{{loadFailed}}')
  const iEmpty = wxml.indexOf('{{isEmpty}}')
  ok('存在 loadFailed 分支', iFailed > 0)
  ok('loadFailed 排在 isEmpty 之前（优先级更高）', iFailed < iEmpty)
  ok('失败态有重试按钮', wxml.indexOf('bindtap="onRetryLoad"') > 0)
  ok('评论失败态排在「还没有评论」之前',
    wxml.indexOf('{{commentFailed}}') < wxml.indexOf('{{commentList.length === 0}}'))
  ok('评论失败态有重试按钮', wxml.indexOf('bindtap="onRetryComments"') > 0)
}

// ============ 7. onShow 不再无条件重拉（F-41） ============
function wait(ms) { return new Promise(r => setTimeout(r, ms)) }

function testOnShowNoRefetch() {
  console.log('\n[7] onShow 不再无条件重拉')
  let calls = 0
  global.wx.cloud.callFunction = opts => {
    if (opts.name === 'getNearby') calls++
    return Promise.resolve({ result: { code: 0, hasMore: false, list: [item('a', 0)] } })
  }
  nb.loadedOnce = undefined
  nb.raw = []
  nb.data.list = []
  APP.globalData.feedDirty = false
  APP.globalData.pendingHighlightRecordId = ''

  nb.onShow()
  return wait(0).then(() => {
    ok('首次进入拉一次列表', calls === 1)
    nb.onShow()                 // 从「我的」切回来 / 从任意页面返回
    return wait(0)
  }).then(() => {
    ok('再次 onShow 不重复请求（已翻的页保留）', calls === 1)
    APP.globalData.feedDirty = true
    nb.onShow()                 // 刚发布完动态
    return wait(0)
  }).then(() => {
    ok('发布后带 feedDirty 才重拉', calls === 2)
    ok('脏标记消费后清空', APP.globalData.feedDirty === false)

    // 通知点进来、但目标动态不在已加载列表里 → 必须重拉，否则高亮无处可落
    APP.globalData.pendingHighlightRecordId = 'zzz-not-loaded'
    nb.onShow()
    return wait(0)
  }).then(() => {
    ok('通知目标不在列表里会重拉', calls === 3)

    // 上次首屏失败后切出去再回来，必须自己重试，而不是永远停在失败态
    nb.data.loadFailed = true
    nb.onShow()
    return wait(0)
  }).then(() => {
    ok('上次失败过，回到页面会自动重试', calls === 4)
    nb.onHide()
  })
}

// ============ 8. 相对时间会随时间走（F-41） ============
function testTimeRefresh() {
  console.log('\n[8] 相对时间刷新')
  nb.raw = [{
    _id: 't1', type: 'text', content: 'c', nickname: 'n',
    createTime: Date.now() - 90 * 1000,   // 1 分半前
    timeText: '刚刚'                       // 停留在加载时算出的旧值
  }]
  nb.data.list = [{ _id: 't1', type: 'text', content: 'c', timeText: '刚刚', highlight: true }]

  nb.refreshTimeTexts()
  ok('1 分半前的动态不再显示「刚刚」', nb.data.list[0].timeText !== '刚刚')
  ok('文案换成分钟口径', nb.data.list[0].timeText.indexOf('1') === 0)
  ok('时间刷新不冲掉通知高亮', nb.data.list[0].highlight === true)

  // 时间没变化时不能白白 setData（每分钟全表重渲染等于白烧性能）
  let sets = 0
  const orig = nb.setData
  nb.setData = p => { sets++; orig(p) }
  nb.refreshTimeTexts()
  nb.setData = orig
  ok('时间没变就不 setData', sets === 0)
}

// ============ 9. 点赞连点保护（F-41） ============
function testLikeDebounce() {
  console.log('\n[9] 点赞连点保护')
  nb.raw = [{ _id: 'L1', type: 'text', content: 'c', nickname: 'n', createTime: Date.now(), likesCount: 0, isLiked: false }]
  nb.data.list = [{ _id: 'L1', type: 'text', content: 'c', timeText: '刚刚', likesCount: 0, isLiked: false }]
  nb.likePending = {}

  let likeCalls = 0
  let release = null
  global.wx.cloud.callFunction = opts => {
    if (opts.name === 'likeFeed') {
      likeCalls++
      return new Promise(resolve => { release = () => resolve({ result: { code: 0, liked: true } }) })
    }
    return Promise.resolve({ result: { code: 0, list: [], hasMore: false } })
  }

  const evt = { currentTarget: { dataset: { id: 'L1' } } }
  const first = nb.onLikeTap(evt)
  const second = nb.onLikeTap(evt)   // 连点，应被忽略
  // async 函数总是返回 Promise，所以不能用 === undefined 判断「被吞掉」；
  // 真正的证据是请求只发了一次、且锁在请求期间是 held 状态
  ok('第二次点击不进入请求流程（锁被持有）', nb.likePending.L1 === true)
  release()

  return Promise.all([first, second]).then(() => {
    ok('连点两次只发一次 likeFeed', likeCalls === 1)
    ok('乐观更新只加一次（不是 +2）', nb.data.list[0].likesCount === 1)
    ok('请求结束后解锁', nb.likePending.L1 === undefined)

    // 解锁后应当可以继续点（unlock 写在 finally 里，异常也要解锁）
    global.wx.cloud.callFunction = opts => {
      if (opts.name === 'likeFeed') { likeCalls++; return Promise.reject(new Error('boom')) }
      return Promise.resolve({ result: { code: 0, list: [], hasMore: false } })
    }
    muteErrors()
    return nb.onLikeTap(evt).then(() => {
      unmuteErrors()
      ok('失败后也解锁（不会一次异常就再也点不动）', nb.likePending.L1 === undefined)
      ok('失败回滚到点击前的状态（上一次成功后的 true）', nb.data.list[0].isLiked === true)
      ok('失败回滚了计数', nb.data.list[0].likesCount === 1)
      ok('失败后确实又发了一次请求', likeCalls === 2)
    })
  })
}

function finish() {
  console.log('\n结果： ' + pass + ' 通过 / ' + fail + ' 失败')
  process.exit(fail > 0 ? 1 : 0)
}

// ============ 12. 通知跳转：必须滚到目标卡片 ============
// F-45：原来的 applyPendingHighlight 只给卡片加 highlight 类，从不滚动。
// 一屏只放得下两三条，目标落在第 3 屏时用户看到的是列表顶部，
// 高亮在屏幕外闪 2.5 秒就没了 —— 表现出来就是「点了消息没跳转」。
async function testHighlightScroll() {
  console.log('\n[12] 通知跳转定位')

  const scrolls = []
  global.wx.pageScrollTo = o => scrolls.push(o)

  // --- 12.1 目标在已加载列表里：滚过去 + 高亮 ---
  nb.raw = [item('r1', 0), item('r2', 5), item('r3', 10)]
  nb.data.list = nb.raw.map(it => Object.assign({}, it, { highlight: false }))
  nb.data.keyword = ''
  nb.data.hasMore = false
  nb.data.loadingMore = false
  scrolls.length = 0
  APP.globalData.pendingHighlightRecordId = 'r3'

  nb.applyPendingHighlight()
  await new Promise(r => setTimeout(r, 60))

  ok('滚动了（原来只有高亮，不滚动）', scrolls.length === 1)
  ok('滚到的是目标卡片的 id', scrolls[0] && scrolls[0].selector === '#feed-r3')
  ok('目标卡片被高亮', nb.data.list[2].highlight === true)
  ok('非目标卡片不高亮', nb.data.list[0].highlight === false)
  ok('消费后清空全局句柄（否则每次 onShow 都重放）', APP.globalData.pendingHighlightRecordId === '')

  // --- 12.2 目标不在已加载列表，但还有下一页：自动翻一页再找 ---
  let calls = 0
  global.wx.cloud.callFunction = opts => {
    calls++
    if (opts.data.cursor) {
      // 第二页正好包含目标
      return Promise.resolve({
        result: { code: 0, hasMore: false, list: [item('r9', 40), item('r10', 45)] }
      })
    }
    return Promise.resolve({ result: { code: 0, hasMore: true, list: [item('r1', 0)] } })
  }
  nb.raw = [item('r1', 0)]
  nb.data.list = nb.raw.map(it => Object.assign({}, it, { highlight: false }))
  nb.data.hasMore = true
  nb.data.loadingMore = false
  nb.data.keyword = ''
  scrolls.length = 0
  toasts.length = 0
  APP.globalData.pendingHighlightRecordId = 'r10'

  nb.applyPendingHighlight()
  await new Promise(r => setTimeout(r, 120))

  ok('目标没在前几页时自动翻了一页', calls === 1)
  ok('翻到的页里找到目标并滚过去', scrolls.some(s => s.selector === '#feed-r10'))
  ok('找到后不再提示「已被删除」', toasts.length === 0)

  // --- 12.3 翻到底还是没有：明确提示，且只翻一次 ---
  let calls2 = 0
  global.wx.cloud.callFunction = () => {
    calls2++
    return Promise.resolve({ result: { code: 0, hasMore: true, list: [item('x' + calls2, 50)] } })
  }
  nb.raw = [item('r1', 0)]
  nb.data.list = nb.raw.map(it => Object.assign({}, it, { highlight: false }))
  nb.data.hasMore = true
  nb.data.loadingMore = false
  nb.data.keyword = ''
  scrolls.length = 0
  toasts.length = 0
  APP.globalData.pendingHighlightRecordId = 'gone'

  nb.applyPendingHighlight()
  await new Promise(r => setTimeout(r, 150))

  ok('只多翻一页就放弃（不会一路翻到底）', calls2 === 1)
  ok('明确提示动态可能已删除，而不是静默什么都不做',
    toasts.indexOf(i18n.zh.nearby.highlightMissing) >= 0)
  ok('句柄已清空，不会卡在反复重试', APP.globalData.pendingHighlightRecordId === '')
}

// ============ 13. 模板必须给了可定位的 id ============
function testFeedItemId() {
  console.log('\n[13] 卡片可定位')
  const wxml = fs.readFileSync(path.join(__dirname, '..', 'code', 'code', 'pages', 'nearby', 'nearby.wxml'), 'utf8')
  ok('feed-item 带 id="feed-{{_id}}"（pageScrollTo 的 selector 靠它）',
    /id="feed-\{\{item\._id\}\}"/.test(wxml))
}

testFirstPageFail()
  .then(testRetry)
  .then(testLoadMoreFail)
  .then(testCommentFail)
  .then(() => { testCloudSource(); testTemplate() })
  .then(testOnShowNoRefetch)
  .then(testTimeRefresh)
  .then(testLikeDebounce)
  .then(testHighlightScroll)
  .then(() => { testFeedItemId(); finish() })
  .catch(e => { console.error(e); process.exit(1) })
