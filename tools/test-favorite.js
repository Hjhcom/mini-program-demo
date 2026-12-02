// tools/test-favorite.js —— F-33 点位收藏：_id 幂等 / 分页边界 / 出参白名单
// 用法（仓库根目录）： node tools/test-favorite.js
//
// 为什么必须测：这三件事写错都**不抛异常**，只会在线上悄悄出错——
//   · _id 生成规则不稳定 → 同一人重复收藏，或两个人的收藏互相覆盖
//   · 分页 skip 算错     → 触底加载漏数据 / 反复拉同一页
//   · 出参带上 openid    → 前端就能拿它去探测别人的数据（团队约定云函数只给白名单字段）
const path = require('path')
const fav = require(path.join(
  __dirname, '..', 'code', 'code', 'cloudfunctions', 'favorite', 'lib', 'favorite.js'
))

let pass = 0
let fail = 0

function eq(actual, expected, title) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) {
    pass++
    console.log('  ✅ ' + title)
  } else {
    fail++
    console.log('  ❌ ' + title + '  期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual))
  }
}
function ok(cond, title) { eq(!!cond, true, title) }

console.log('\n[1] 收藏记录 _id')
const oid1 = 'oXyZ1234567890abcdef'
const oid2 = 'oAbC9876543210zyxwvu'
const id1 = fav.favDocId('p0001', oid1)
eq(fav.favDocId('p0001', oid1), id1, '同一人同一点位，_id 稳定可复现')
ok(fav.favDocId('p0001', oid2) !== id1, '不同用户 _id 不同（不会互相覆盖）')
ok(fav.favDocId('p0002', oid1) !== id1, '不同点位 _id 不同')
eq(fav.favDocId('', oid1), '', '缺点位 ID 不生成 _id')
eq(fav.favDocId('p0001', ''), '', '缺 openid 不生成 _id')
eq(fav.favDocId(null, oid1), '', 'pointId 为 null 不抛异常，返回空')
eq(fav.favDocId(undefined, undefined), '', '两个参数都缺返回空')
eq(fav.favDocId('  p0001  ', '  ' + oid1 + ' '), id1, '参数前后空格会被 trim 掉')
ok(fav.favDocId('p.0001', oid1).indexOf('.') < 0, '点位 ID 里的 "." 被替换（云开发 _id 不允许）')
ok(fav.favDocId('p$0001', oid1).indexOf('$') < 0, '点位 ID 里的 "$" 被替换')
ok(id1.length <= fav.MAX_DOC_ID, '常规 _id 长度在上限内')

// 超长：真实场景不会遇到，但一旦遇到不能写库失败
const longPoint = 'p'.repeat(200)
const longId = fav.favDocId(longPoint, oid1)
ok(longId.length <= 40, '超长参数退回 md5，_id 长度收敛到 34')
eq(fav.favDocId(longPoint, oid1), longId, 'md5 兜底同样稳定')
ok(fav.favDocId(longPoint, oid2) !== longId, '超长场景下不同用户仍然不同 _id')

console.log('\n[2] 点位 ID 去重')
eq(fav.uniqPointIds(['a', 'b', 'a', 'c', 'b']), ['a', 'b', 'c'], '重复 ID 去重且保持首次出现顺序')
eq(fav.uniqPointIds(['a', '', '  ', null, undefined, 'b']), ['a', 'b'], '空串/纯空格/null/undefined 全部过滤')
eq(fav.uniqPointIds([]), [], '空数组返回空数组')
eq(fav.uniqPointIds(null), [], '传 null 不抛异常')
eq(fav.uniqPointIds([' a ', 'a']), ['a'], '空格差异视为同一个点位')

console.log('\n[3] 列表项组装')
const pointMap = {
  p1: { name: '延安自然科学院旧址', spell: '德以明理', type: 'history', openid: 'oOwner' },
  p2: { name: '徐特立铜像', spell: '学以精工', type: 'statue', openid: 'oOwner' },
  p4: { name: '', type: '' }
}
const favs = [
  { pointId: 'p2', openid: oid1, createdAt: new Date('2026-12-01T10:00:00Z') },
  { pointId: 'p1', openid: oid1, createdAt: '2026-11-30T08:00:00Z' },
  { pointId: 'p3', openid: oid1, createdAt: new Date('2026-11-29T08:00:00Z') }, // 点位已删除
  { pointId: 'p4', openid: oid1, createdAt: '' },
  { openid: oid1, createdAt: new Date() },                                        // 脏数据：没有 pointId
  null
]
const items = fav.buildFavItems(favs, pointMap)

eq(items.length, 3, '点位已删除 / 缺 pointId / null 记录都被跳过')
eq(items.map(i => i.pointId), ['p2', 'p1', 'p4'], '顺序沿用收藏时间倒序，不因过滤而错位')
eq(items[0].name, '徐特立铜像', '点位名映射正确')
eq(items[0].spell, '学以精工', '咒语映射正确')
eq(items[1].type, 'history', '类型映射正确')
eq(items[2].name, '', '点位字段缺失时回落空串，不出现 undefined')
eq(items[0].createdAt, '2026-12-01T10:00:00.000Z', 'Date 统一转成 ISO 字符串')
eq(items[1].createdAt, '2026-11-30T08:00:00Z', '已是字符串的时间原样透传')
eq(items[2].createdAt, '', '没有 createdAt 时给空串')

// 白名单：字段名与字段值都不能泄露 openid
eq(Object.keys(items[0]).sort(), ['createdAt', 'name', 'pointId', 'spell', 'type'], '出参只有 5 个白名单字段')
ok(JSON.stringify(items).indexOf('openid') < 0, '出参里没有 openid 字段名')
ok(JSON.stringify(items).indexOf(oid1) < 0, '出参里没有我的 openid 值')
ok(JSON.stringify(items).indexOf('oOwner') < 0, '出参里没有点位创建者的 openid')
eq(fav.buildFavItems([], {}), [], '空收藏返回空数组')
eq(fav.buildFavItems(null, null), [], '空参数不抛异常')
eq(fav.buildFavItems([{ pointId: 'p9' }], {}).length, 0, '点位表为空时整条丢弃，不返回空壳卡片')

console.log('\n[4] 分页参数')
eq(fav.pageBounds(0, 20), { page: 0, size: 20, skip: 0 }, '第一页 skip=0')
eq(fav.pageBounds(2, 20), { page: 2, size: 20, skip: 40 }, '第三页 skip=40')
eq(fav.pageBounds(undefined, undefined), { page: 0, size: fav.DEFAULT_PAGE_SIZE, skip: 0 }, '不传参数用默认值')
eq(fav.pageBounds(0, 999).size, fav.MAX_PAGE_SIZE, 'size 超上限被夹到 50')
eq(fav.pageBounds(0, 0).size, fav.DEFAULT_PAGE_SIZE, 'size=0 回落到默认 20')
eq(fav.pageBounds(0, -5).size, fav.DEFAULT_PAGE_SIZE, 'size 为负数回落到默认 20')
eq(fav.pageBounds(0, 'abc').size, fav.DEFAULT_PAGE_SIZE, 'size 非数字回落到默认 20')
eq(fav.pageBounds(0, 10.9).size, 10, 'size 小数向下取整')
eq(fav.pageBounds(-3, 20).page, 0, 'page 为负数夹到 0')
eq(fav.pageBounds('abc', 20).page, 0, 'page 非数字当 0')
eq(fav.pageBounds(3, 20).skip, 60, 'skip 按 page*size 计算')

console.log('\n[5] 是否还有下一页')
ok(fav.hasMore(0, 5), '一条没加载且有总数 → 还有下一页')
ok(fav.hasMore(4, 5), '差一条 → 还有下一页')
ok(!fav.hasMore(5, 5), '刚好加载完 → 没有下一页')
ok(!fav.hasMore(6, 5), '超过总数 → 没有下一页')
ok(!fav.hasMore(0, 0), '空收藏 → 没有下一页')
ok(fav.hasMore('3', '5'), '字符串数字也能正确比较')

// ============ 6. 收藏页（pages/favorites）============
// 页面这一层最容易错的是「本地状态」：追加分页、取消后删本地、失败不回滚。
// 这些都不抛异常，只表现为列表多一条/少一条，肉眼很难发现。
const toasts = []
let calls = []
let favReply = () => ({ code: 0, items: [], total: 0, hasMore: false })

global.wx = {
  cloud: {
    callFunction(opt) {
      calls.push(opt)
      return Promise.resolve({ result: favReply(opt) })
    }
  },
  showToast(o) { toasts.push(o) },
  showModal() {},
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

const FAV_PAGE = path.join(__dirname, '..', 'code', 'code', 'pages', 'favorites', 'favorites.js')

function makePage(file) {
  captured = null
  delete require.cache[require.resolve(file)]
  require(file)
  const page = Object.assign({}, captured)
  page.data = JSON.parse(JSON.stringify(captured.data || {}))
  page.setData = function (patch, cb) {
    Object.keys(patch).forEach(k => setPath(this.data, k, patch[k]))
    if (cb) cb()
  }
  return page
}

const flush = () => new Promise(r => setTimeout(r, 20))

async function pageTests() {
  const t = require(path.join(__dirname, '..', 'code', 'code', 'utils', 'i18n.js')).zh.favorites

  console.log('\n[6] 收藏列表页')
  const d1 = new Date(2026, 11, 1, 10, 0, 0).toISOString()
  favReply = () => ({
    code: 0,
    items: [
      { pointId: 'p1', name: '延安自然科学院旧址', spell: '德以明理', createdAt: d1 },
      { pointId: 'p2', name: '徐特立铜像', spell: '学以精工', createdAt: d1 }
    ],
    total: 2,
    hasMore: false
  })

  const page = makePage(FAV_PAGE)
  page.onLoad()
  await flush()

  eq(page.data.list.length, 2, '首屏渲染两条收藏')
  eq(page.data.loading, false, '加载完成后关掉 loading')
  eq(page.data.totalText, '共 2 个', '总数文案按 format 生成')
  eq(page.data.list[0].dateText, '2026.12.01', '收藏时间格式化为 YYYY.MM.DD')
  eq(page.data.hasMore, false, '服务端说没有下一页就置 false')
  eq(calls[0].data.action, 'list', '首屏走 list action')
  eq(calls[0].data.page, 0, '首屏请求第 0 页')

  // onLoad → onShow 是连着触发的，首屏已经拉过一页，不该因为 favDirty 再拉一次
  calls = []
  const p2 = makePage(FAV_PAGE)
  p2.onLoad()
  p2.onShow()
  await flush()
  eq(calls.length, 1, '首屏 onLoad + onShow 只请求一次')

  APP.globalData.favDirty = true
  p2.onShow()
  await flush()
  eq(calls.length, 2, '带 favDirty 返回页面时会静默重拉')
  eq(APP.globalData.favDirty, false, '重拉后清掉 dirty 标记，避免每层返回都拉')

  console.log('\n[7] 触底加载 / 取消收藏')
  favReply = () => ({
    code: 0,
    items: [{ pointId: 'p3', name: '文萃楼', spell: '', createdAt: d1 }],
    total: 3,
    hasMore: false
  })
  page.setData({ hasMore: true })
  page.onReachBottom()
  await flush()
  eq(page.data.list.length, 3, '新一页追加到列表尾部')
  eq(page.data.list[2].pointId, 'p3', '追加顺序与原顺序一致')
  eq(calls[calls.length - 1].data.page, 1, '第二次请求 page=1')
  eq(page.data.hasMore, false, '加载完最后一页置 hasMore=false')

  // 取消成功
  favReply = () => ({ code: 0, favorited: false, count: 1 })
  page.onRemove({ currentTarget: { dataset: { id: 'p3' } } })
  await flush()
  eq(page.data.list.map(i => i.pointId), ['p1', 'p2'], '取消成功后从列表移除该点位')
  eq(page.data.total, 2, '总数同步减一')
  eq(page.data.totalText, '共 2 个', '总数文案跟着更新')
  eq(APP.globalData.favDirty, true, '标记 favDirty，详情页回来时会重查星标')
  eq(toasts[toasts.length - 1].title, t.cancelDone, '给出取消成功提示')

  // 取消失败：列表不能变
  favReply = () => ({ code: -1, msg: '操作失败' })
  page.onRemove({ currentTarget: { dataset: { id: 'p2' } } })
  await flush()
  eq(page.data.list.length, 2, '取消失败时列表保持原样')
  eq(page.data.favBusy, '', '失败后解除按钮忙碌态，否则再点没反应')
  eq(toasts[toasts.length - 1].title, t.opFail, '失败提示走 opFail 文案')

  console.log('\n[8] 游客拦截')
  APP.globalData.userInfo = { source: 'guest' }
  const guestPage = makePage(FAV_PAGE)
  guestPage.onLoad()
  await flush()
  eq(guestPage.data.needLogin, true, '游客不进列表，直接给登录引导')
  eq(guestPage.data.list.length, 0, '游客不发请求、不渲染空列表')

  APP.globalData.userInfo = { source: 'wechat' }
}

pageTests().then(() => {
  console.log('\n结果：' + (fail === 0 ? '全部通过 ✅' : '存在失败 ❌') + '  ' + pass + ' 通过 / ' + fail + ' 失败')
  process.exit(fail === 0 ? 0 : 1)
})
