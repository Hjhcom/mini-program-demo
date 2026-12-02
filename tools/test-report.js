// tools/test-report.js —— 动态举报（F-42）回归测试
// 用法（仓库根目录）： node tools/test-report.js
//
// 为什么必须测：
//   1. 举报是「用户替你发现问题」的通道，这条链路断掉时**没有任何人会发现** ——
//      用户点了举报、toast 说「已提交」，记录其实没进库，你只能等审核被驳回才知道；
//   2. 原因 key 在前后端各存一份，顺序错位不会报错，只会让后台的举报分类永久失真；
//   3. 阈值判定写成 === 而不是 >=，并发下会整整漏掉一次隐藏，动态永远删不掉；
//   4. 集合选错（复用 reports）不会立刻报错，而是等第二个人举报时静默丢记录。
const fs = require('fs')
const path = require('path')

let pass = 0
let fail = 0
function ok(desc, cond) {
  if (cond) { pass++; console.log('  ✓', desc) } else { fail++; console.log('  ✗', desc) }
}

const R = require('../code/code/cloudfunctions/reportFeed/lib/report.js')
const ROOT = path.join(__dirname, '..')
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8')

// ============ 1. 确定性 _id ============
console.log('\n[1] reportDocId（防重复举报靠主键，不靠唯一索引）')
{
  const a1 = R.reportDocId('rec_abc', 'openid_1')
  const a2 = R.reportDocId('rec_abc', 'openid_1')
  ok('同一条动态 + 同一个人 → 同一个 _id（唯一索引可以什么都不建）', a1 === a2)
  ok('_id 带 frep_ 前缀，便于在控制台一眼认出是举报记录', a1.indexOf('frep_') === 0)

  ok('换一个人 → 不同 _id（两个人举报同一条要各记一票）',
    R.reportDocId('rec_abc', 'openid_2') !== a1)
  ok('换一条动态 → 不同 _id（同一个人举报两条不能互相顶掉）',
    R.reportDocId('rec_xyz', 'openid_1') !== a1)

  ok('_id 长度不超过 MAX_DOC_ID（' + R.MAX_DOC_ID + '）', a1.length <= R.MAX_DOC_ID)

  // 超长输入必须退化，否则写库直接失败 —— 而用户只会看到「举报失败」
  const longRecord = 'r'.repeat(200)
  const longOpenid = 'o'.repeat(200)
  const longId = R.reportDocId(longRecord, longOpenid)
  ok('超长入参退化成长度可控的哈希形态', longId.indexOf('frep_h_') === 0)
  ok('退化后长度 ≤ ' + R.MAX_DOC_ID + '（实际 ' + longId.length + '）',
    longId.length <= R.MAX_DOC_ID)
  ok('退化后仍然确定（同输入同输出）',
    longId === R.reportDocId(longRecord, longOpenid))
  ok('退化后不同输入不撞（构造 300 个只差一个字符的超长输入两两不同）',
    new Set(Array.from({ length: 300 },
      (_, i) => R.reportDocId('r'.repeat(200) + i, longOpenid))).size === 300)
  ok('退化后长度固定，不随输入长度变化',
    R.reportDocId('r'.repeat(500), 'a').length === R.reportDocId('r'.repeat(900), 'b').length)

  // 边界：刚好卡在 MAX_DOC_ID
  const edge = 'x'.repeat(R.MAX_DOC_ID - 'frep_'.length - 1 - 1)
  const edgeId = R.reportDocId(edge, 'a')
  ok('刚好等于上限时仍走可读 id（不退化）',
    edgeId === 'frep_' + edge + '_a' && edgeId.length === R.MAX_DOC_ID)
  const overId = R.reportDocId(edge + 'y', 'a')
  ok('超出一个字符就退化', overId.indexOf('frep_h_') === 0)
}

// ============ 2. 原因归一化 ============
console.log('\n[2] normalizeReason（客户端传什么都进不了白名单外）')
{
  R.REASONS.forEach(k => ok('白名单内的「' + k + '」原样保留', R.normalizeReason(k) === k))

  ok('非法值归到 other（不能把任意字符串写进库）', R.normalizeReason('随便写的') === 'other')
  ok('大小写不自动纠正：SPAM → other（宁可归到其他，也不猜用户意思）',
    R.normalizeReason('SPAM') === 'other')
  ok('带空格不算命中：' + JSON.stringify(' spam'), R.normalizeReason(' spam') === 'other')
  ok('null → other', R.normalizeReason(null) === 'other')
  ok('undefined → other', R.normalizeReason(undefined) === 'other')
  ok('数字 → other', R.normalizeReason(123) === 'other')
  ok('对象 → other', R.normalizeReason({ a: 1 }) === 'other')
  ok('数组 → other', R.normalizeReason(['spam']) === 'other')
  ok('原型链上的键不算命中：constructor → other',
    R.normalizeReason('constructor') === 'other')

  ok('每个原因都有中文标签（写进 reasonLabel 供人工复核）',
    R.REASONS.every(k => typeof R.REASON_LABELS[k] === 'string' && R.REASON_LABELS[k]))
}

// ============ 3. 详情文本归一化 ============
console.log('\n[3] normalizeDetail')
{
  ok('去首尾空白', R.normalizeDetail('  内容  ') === '内容')
  ok('换行压成空格（不然一条动态的正文会被整段搬进举报记录）',
    R.normalizeDetail('第一行\n第二行\r\n第三行') === '第一行 第二行 第三行')
  ok('截断到 100 字', R.normalizeDetail('字'.repeat(300)).length === 100)
  ok('null → 空串', R.normalizeDetail(null) === '')
  ok('undefined → 空串', R.normalizeDetail(undefined) === '')
  ok('纯空白 → 空串', R.normalizeDetail('   \n  ') === '')
}

// ============ 4. 阈值判定 ============
console.log('\n[4] shouldHide（写成 === 会漏掉并发跳过的那一次）')
{
  ok('0 票不隐藏', R.shouldHide(0) === false)
  ok('1 票不隐藏', R.shouldHide(1) === false)
  ok('2 票不隐藏（差一票）', R.shouldHide(2) === false)
  ok('3 票隐藏', R.shouldHide(3) === true)
  ok('4 票隐藏（并发下计数可能一次跳到 4）', R.shouldHide(4) === true)
  ok('10 票隐藏', R.shouldHide(10) === true)
  ok('undefined 当 0 处理', R.shouldHide(undefined) === false)
  ok('字符串数字也认（聚合返回的 n 有时是字符串）', R.shouldHide('3') === true)
  ok('自带默认阈值 = HIDE_THRESHOLD',
    R.HIDE_THRESHOLD === 3 && R.shouldHide(R.HIDE_THRESHOLD) === true)
  ok('可显式传阈值（测试/以后调策略不用改函数）', R.shouldHide(5, 5) === true)
}

// ============ 5. 云函数源码断言 ============
console.log('\n[5] reportFeed 云函数的关键实现')
{
  const src = read('code/code/cloudfunctions/reportFeed/index.js')

  ok('使用独立集合 feed_reports', /COL_REPORTS = 'feed_reports'/.test(src))
  ok('不复用 reports 集合（复用会撞 pointId 缺失的唯一索引，静默丢记录）',
    !/collection\('reports'\)/.test(src))
  ok('用 doc(recordId).get() 主键查动态', /collection\('records'\)\.doc\(recordId\)/.test(src))
  ok('不允许举报自己的动态', /record\.openid === OPENID/.test(src))
  ok('统计不同举报人用 group + count', /\.group\(\{\s*_id:\s*'\$reporterOpenid'\s*\}\)/.test(src))
  // 只看真实调用形态 `.addToSet(`：云函数注释里提到过这个词，纯 /addToSet/ 会误报
  ok('没有用 .addToSet( 把 openid 堆成数组返回（会撑爆返回值）',
    !/\.addToSet\(/.test(src))
  ok('阈值判定走 lib 的 shouldHide，不在云函数里手写比较',
    /R\.shouldHide\(reportCount\)/.test(src) && !/reportCount >= \d/.test(src))
  ok('隐藏写入 hidden: true（getNearby 靠这个字段过滤）', /hidden:\s*true/.test(src))
  ok('集合不存在时给可照做的提示，不把原始报错丢给用户',
    /no_collection/.test(src))

  // 顺序：必须在写库之前确认「动态存在 + 不是自己的」，否则会先污染举报表再报错
  const iExist = src.indexOf('这条动态已经不存在了')
  const iSelf = src.indexOf('不能举报自己的动态')
  const iAdd = src.indexOf('.add(')
  ok('存在性校验在写库之前', iExist > 0 && iExist < iAdd)
  ok('自举报校验在写库之前', iSelf > 0 && iSelf < iAdd)
}

// ============ 6. getNearby 必须过滤被隐藏的动态 ============
console.log('\n[6] getNearby 过滤 hidden')
{
  const src = read('code/code/cloudfunctions/getNearby/index.js')
  ok('查询条件带 hidden 过滤', /hidden:\s*_\.neq\(true\)/.test(src))
  // eq(false) 看着更直观，但存量记录根本没有 hidden 字段 —— $eq 不匹配缺失字段，
  // 一上线老动态会全部消失。这是「改完看起来对、上线全空」的典型。
  ok('用 neq(true) 而不是 eq(false)（存量记录没有 hidden 字段）',
    !/hidden:\s*false/.test(src) && !/hidden:\s*_\.eq\(false\)/.test(src))
  ok('hidden 过滤与 matched 写在同一个条件对象里（连续 .where 语义依赖 SDK）',
    /matched:\s*true,[\s\S]{0,300}hidden:\s*_\.neq\(true\)/.test(src))
}

// ============ 7. 前端交互 ============
console.log('\n[7] 前端举报入口与状态处理')
function testFrontend() {
  const i18n = require('../code/code/utils/i18n.js')

  // ---- mock 小程序环境 ----
  const toasts = []
  const sheets = []
  global.wx = {
    setNavigationBarTitle() {},
    showToast(o) { toasts.push(o && o.title) },
    showLoading() {},
    hideLoading() {},
    showActionSheet(o) { sheets.push(o.itemList); if (o.success) o.success({ tapIndex: 1 }) },
    cloud: { callFunction() { return Promise.resolve({ result: { code: 0 } }) } }
  }
  const APP = {
    globalData: { language: 'zh', darkMode: false, fontScale: 'md', pendingHighlightRecordId: '' },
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
  const file = require.resolve('../code/code/pages/nearby/nearby.js')
  delete require.cache[file]
  require(file)
  const nb = Object.assign({}, captured)
  nb.data = JSON.parse(JSON.stringify(captured.data || {}))
  nb.setData = function (patch) {
    Object.keys(patch).forEach(k => setPath(this.data, k, patch[k]))
  }
  nb.data.lang = i18n.zh
  nb.data.reportReasons = R.REASONS.map(k => i18n.zh.nearby['report_' + k])

  ok('onMoreTap 存在', typeof nb.onMoreTap === 'function')
  ok('submitReport 存在', typeof nb.submitReport === 'function')

  // ---- 点「更多」→ 选第二个原因 → 真的提交 ----
  let sent = null
  global.wx.cloud.callFunction = opts => {
    sent = opts
    return Promise.resolve({ result: { code: 0, reported: true, reportCount: 1, hidden: false } })
  }
  toasts.length = 0
  nb.onMoreTap({ currentTarget: { dataset: { id: 'rec_1' } } })
  ok('ActionSheet 列出全部举报原因', sheets.length === 1 && sheets[0].length === R.REASONS.length)
  ok('原因文案是本地化的（不是 key 本身）',
    sheets[0][0] === i18n.zh.nearby['report_' + R.REASONS[0]])
  ok('选中的原因被换算成对应 key（下标 → key 的映射没写反）',
    sent && sent.data && sent.data.reason === R.REASONS[1])
  ok('提交到 reportFeed 云函数', sent && sent.name === 'reportFeed')
  ok('带上 recordId', sent && sent.data.recordId === 'rec_1')

  // ---- 重复举报（already）不能当成失败 ----
  // onMoreTap 内部是 Promise 链，同步断言 toasts 一定还是空的，所以先等一拍
  return new Promise(r => setTimeout(r, 0)).then(() => {
  ok('成功后给出「已提交」提示', toasts.indexOf(i18n.zh.nearby.reportDone) > -1)

  toasts.length = 0
  global.wx.cloud.callFunction = () => Promise.resolve({
    result: { code: 0, reported: false, already: true }
  })
  return nb.submitReport('rec_1', 'spam').then(() => {
    ok('重复举报提示「已经举报过」，而不是「举报失败」',
      toasts.indexOf(i18n.zh.nearby.reportAlready) > -1)

    // ---- 这一票凑够阈值 → 本地也要移除，否则用户下拉才消失 ----
    nb.raw = [{ _id: 'rec_1', type: 'text', content: 'x', nickname: 'n' },
              { _id: 'rec_2', type: 'text', content: 'y', nickname: 'n' }]
    nb.data.list = nb.raw.slice()
    nb.data.keyword = ''
    global.wx.cloud.callFunction = () => Promise.resolve({
      result: { code: 0, reported: true, reportCount: 3, hidden: true }
    })
    return nb.submitReport('rec_1', 'spam').then(() => {
      ok('hidden=true 时从 raw 移除', !nb.raw.some(it => it._id === 'rec_1'))
      ok('没误删其它动态', nb.raw.some(it => it._id === 'rec_2'))
      ok('视图同步更新（不是只改 raw）', !nb.data.list.some(it => it._id === 'rec_1'))

      // ---- 服务端中文 msg 不能直接展示（英文界面会露中文） ----
      toasts.length = 0
      global.wx.cloud.callFunction = () => Promise.resolve({
        result: { code: -1, errCode: 'no_collection', msg: '举报功能尚未就绪（需在控制台创建 reports 集合）' }
      })
      return nb.submitReport('rec_1', 'spam').then(() => {
        ok('按 errCode 取本地化文案，不展示服务端中文',
          toasts.indexOf(i18n.zh.nearby.reportUnavailable) > -1)
        ok('确实没有把服务端中文吐给用户',
          !toasts.some(t => t && t.indexOf('控制台') > -1))

        // ---- 网络异常 ----
        toasts.length = 0
        global.wx.cloud.callFunction = () => Promise.reject(new Error('timeout'))
        const realError = console.error
        console.error = () => {}
        return nb.submitReport('rec_1', 'spam').then(() => {
          console.error = realError
          ok('请求异常时提示举报失败，不静默吞掉',
            toasts.indexOf(i18n.zh.nearby.reportFail) > -1)
        })
      })
    })
  })
  })   // <- 对应上面等一拍的那个 then
}

testFrontend().then(() => {
  console.log('\n结果： ' + pass + ' 通过 / ' + fail + ' 失败')
  process.exit(fail > 0 ? 1 : 0)
}).catch(e => { console.error(e); process.exit(1) })
