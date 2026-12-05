// tools/test-delete-point.js —— F-56 删除自己创建的点位
//
// 这个功能的全部风险都在「不该删的被删了」。所以断言的重心不是"能不能删"，
// 而是三条防线有没有各自钉住：
//   ① 身份只认服务端 OPENID —— 前端传什么都无效
//   ② 官方点位单独拦一道 —— 种子数据没有创建者，不能算成"你的"
//   ③ 有人打过卡就不给删 —— 否则记录/照片墙/热度榜/任务卡全变悬空引用
// 另外还要钉住「服务端说能删、前端才显示按钮」这条约定，
// 免得以后前端自己用 isMine 推一遍，两边规则漂移。
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8')
const exists = p => fs.existsSync(path.join(ROOT, p))

let pass = 0
let fail = 0

function eq(actual, expected, title) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) { pass++; console.log('  ✅ ' + title) }
  else { fail++; console.log('  ❌ ' + title + '  期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual)) }
}
function ok(cond, title) { eq(!!cond, true, title) }

const FN = 'code/code/cloudfunctions/deletePoint/index.js'
const DETAIL = 'code/code/cloudfunctions/getPointDetail/index.js'
const PAGE_JS = 'code/code/pages/point-detail/point-detail.js'
const PAGE_WXML = 'code/code/pages/point-detail/point-detail.wxml'
const PAGE_WXSS = 'code/code/pages/point-detail/point-detail.wxss'
const I18N = 'code/code/utils/i18n.js'

console.log('【1】云函数存在与依赖')
ok(exists(FN), 'deletePoint/index.js 存在')
ok(exists('code/code/cloudfunctions/deletePoint/package.json'), 'package.json 存在（新函数必须带，否则上传后装不上依赖）')
const pkg = JSON.parse(read('code/code/cloudfunctions/deletePoint/package.json'))
eq(pkg.name, 'deletePoint', 'package.json 名字与目录一致')
ok(!!(pkg.dependencies && pkg.dependencies['wx-server-sdk']), '依赖里有 wx-server-sdk')
eq(pkg.main, 'index.js', 'main 指向 index.js')

const src = read(FN)

console.log('\n【2】身份只认服务端 OPENID')
ok(/cloud\.getWXContext\(\)/.test(src), '从 getWXContext 取身份')
ok(!/event\.openid|event\.OPENID|event\.userId|event\.uid/.test(src),
  '不读前端传的 openid/uid（读了就等于任何人可删任何点）')
ok(/creator !== OPENID/.test(src), '创建者与服务端 OPENID 全等才放行（不是 includes / 前缀匹配）')
ok(/code: -1, errCode: 'no_auth'/.test(src), '未登录直接拒绝')

console.log('\n【3】官方点位单独拦一道')
ok(/OFFICIAL_CREATOR = 'admin'/.test(src), '官方创建者标记为 admin')
ok(/creator === OFFICIAL_CREATOR/.test(src), 'admin 点位先于归属判断被拦下')
ok(/errCode: 'official'/.test(src), '返回 official 而不是误报「不是你的」')
ok(/point\.creatorOpenid \|\| OFFICIAL_CREATOR/.test(src),
  '缺 creatorOpenid 的老数据按官方处理（漏了这个字段的老点位会被当成可删）')

console.log('\n【4】有人打过卡就不给删')
ok(/collection\('records'\)[\s\S]{0,120}matched: true[\s\S]{0,60}\.count\(\)/.test(src),
  '按 pointId + matched:true 统计打卡数')
ok(/checkins > 0/.test(src), '打卡数大于 0 即拒绝')
ok(/errCode: 'has_checkins'/.test(src), '返回 has_checkins')
ok(/count: checkins/.test(src), '把打卡数回给前端（提示里要写「已有 N 次」）')
ok(/if \(checkins > 0\)[\s\S]{0,200}return/.test(src), '拒绝发生在 remove 之前（顺序反了就会先删后拒）')
ok(!/repeat: db\.command\.neq\(true\)/.test(src),
  '统计时不排除 repeat —— 重复打卡也证明这个点被用过')

console.log('\n【5】统计失败不能放行')
const catchBlock = (src.match(/统计打卡数失败[\s\S]{0,200}/) || [''])[0]
ok(/return \{ code: -1/.test(catchBlock), 'count 抛异常时中止删除（当成 0 会误删有数据的点位）')
ok(/errCode: 'count_failed'/.test(catchBlock), '给出可识别的失败原因')

console.log('\n【6】删除动作与善后')
ok(/COLLECTION = 'points'/.test(src), '集合名是 points')
ok(/collection\(COLLECTION\)\.doc\(pointId\)\.remove\(\)/.test(src), '删的是 points 里这一条')
ok(/where\(\{ _id: pointId \}\)\.limit\(1\)\.get\(\)/.test(src),
  '查点位用 where 而不是 doc().get()（doc 在不存在时会抛异常，走不到「不存在」分支）')
ok(/collection\('favorites'\)\.where\(\{ pointId \}\)\.remove\(\)/.test(src), '顺手清掉这个点位的收藏')
ok(/catch[\s\S]{0,160}清理收藏失败/.test(src), '收藏清理失败只 warn，不影响删除结果')

console.log('\n【7】getPointDetail 配合')
const detail = read(DETAIL)
ok(/const \{ OPENID \} = cloud\.getWXContext\(\)/.test(detail), '详情也取 OPENID（isMine 要用）')
ok(/isMine: isMine/.test(detail), '出参带 isMine')
ok(/canDelete: canDelete/.test(detail), '出参带 canDelete')
ok(/const creator = point\.creatorOpenid \|\| OFFICIAL_CREATOR/.test(detail), '详情侧的归属判断口径与删除侧一致')
ok(/where\(\{ pointId, matched: true \}\)\.count\(\)/.test(detail),
  'canDelete 用的是「不带 repeat 过滤」的 matched 总数，与 deletePoint 同口径')
ok(/canDelete = raw\.total === 0/.test(detail), '零打卡才给删')
ok(/统计打卡总数失败（canDelete 按 false 处理）/.test(detail), '数不准时按钮不出现（宁缺勿错）')
ok(!/creatorOpenid: point\.creatorOpenid/.test(detail), '出参不回 creatorOpenid（隐私约定）')
ok(/pendingReview: point\.status === 'pending'/.test(detail), '待审核状态一并回给前端')

console.log('\n【8】前端：按钮只在服务端允许时出现')
const wxml = read(PAGE_WXML)
const js = read(PAGE_JS)
ok(/class="danger-zone"/.test(wxml), '有删除区')
ok(/wx:if="\{\{point && point\.canDelete\}\}"/.test(wxml), '用 canDelete 控制显隐')
// 只看删除区那一段：mine-tag 用 isMine 是对的，删除按钮用 isMine 才会和后端漂移
const dzIdx = wxml.indexOf('class="danger-zone"')
const dzBlock = dzIdx >= 0 ? wxml.slice(dzIdx, dzIdx + 400) : ''
ok(dzBlock.length > 0, '能定位到删除区这段模板')
ok(!/isMine/.test(dzBlock), '删除区不拿 isMine 自己推断（那会和后端规则漂移）')
ok(/bindtap="onDeleteTap"/.test(wxml), '绑定点击事件')
ok(/mine-tag/.test(wxml) && /point\.isMine/.test(wxml), '「我创建的」标签用 isMine')

console.log('\n【9】前端：二次确认与回调处理')
ok(/onDeleteTap\(\)[\s\S]{0,600}wx\.showModal/.test(js), '点击后弹二次确认（不可恢复的操作不能一步删掉）')
ok(/i18n\.format\(t\.deleteConfirm, \{ name: this\.data\.point\.name \}\)/.test(js), '确认文案里写清是哪个点位')
ok(/confirmColor/.test(js), '确认按钮用危险色，和普通确认区分')
ok(/name: 'deletePoint'/.test(js), '调 deletePoint 云函数')
ok(/this\.data\.deleting/.test(js), '有防连点标记')
ok(/has_checkins: i18n\.format\(t\.deleteHasCheckins, \{ n: r\.count \|\| 0 \}\)/.test(js), 'has_checkins 提示里带打卡数')
ok(/not_owner: t\.deleteNotOwner/.test(js), 'not_owner 单独提示')
ok(/errCode === 'has_checkins'[\s\S]{0,120}'point\.canDelete': false/.test(js),
  '被拒后就地收掉按钮，避免用户反复点')
ok(/app\.globalData\.pointsDirty = true/.test(js), '成功后让首页重拉点位（否则地图上还挂着已删的图钉）')
ok(/app\.globalData\.favDirty = true/.test(js), '成功后让收藏页重拉')
ok(/wx\.navigateBack\(\{[\s\S]{0,120}switchTab/.test(js), '返回上一页，没有上一页时兜底回首页')

console.log('\n【10】样式与文案')
const wxss = read(PAGE_WXSS)
ok(/\.danger-btn\s*\{[\s\S]{0,260}var\(--danger\)/.test(wxss), '删除按钮用 --danger 变量（深色模式会跟着变）')
ok(/#d33a31|#c0392b/.test(wxss) === false, '样式里没有写死浅色模式的红（写死会让深色模式看不见）')
ok(/\.danger-btn\.busy/.test(wxss), '请求中有置灰态')

const i18n = read(I18N)
// 只在 pointDetail 段内数：pendingTip 在 pointCreate 段也有同名键，按全文数会误报
const segs = [...i18n.matchAll(/pointDetail: \{([\s\S]*?)\n  \},/g)].map(m => m[1])
eq(segs.length, 2, 'pointDetail 段中英各一段')
const keys = ['mineTag', 'pendingTip', 'deletePoint', 'deleteHint', 'deleteTitle',
  'deleteConfirm', 'deleteOk', 'deleteDeleting', 'deleteDone', 'deleteFail',
  'deleteHasCheckins', 'deleteNotOwner', 'deleteOfficial', 'deleteNotFound']
keys.forEach(k => {
  const hits = segs.map(s => (s.match(new RegExp('\\b' + k + ':', 'g')) || []).length)
  eq(hits, [1, 1], '文案键 ' + k + ' 在 pointDetail 内中英各一处')
})

console.log('\n--------------------------------')
if (fail === 0) console.log('全部通过 ✅  共 ' + pass + ' 条')
else console.log('存在失败 ❌  ' + pass + ' 通过 / ' + fail + ' 失败')
process.exit(fail === 0 ? 0 : 1)
