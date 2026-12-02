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
  page.setData = function (patch) {
    Object.keys(patch).forEach(k => setPath(this.data, k, patch[k]))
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
  ok('条件拼在一个对象里（避免连续 where 语义不确定）', /const cond = \{ matched: true \}/.test(src))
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

function finish() {
  console.log('\n结果： ' + pass + ' 通过 / ' + fail + ' 失败')
  if (fail > 0) process.exit(1)
}

testFirstPageFail()
  .then(testRetry)
  .then(testLoadMoreFail)
  .then(testCommentFail)
  .then(() => { testCloudSource(); testTemplate(); finish() })
  .catch(e => { console.error(e); process.exit(1) })
