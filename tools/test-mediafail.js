// tools/test-mediafail.js —— F-55 选图失败归因
//
// 这个文件只有三个函数，但它决定用户「点 + 号没反应」之后**看到什么**：
//   declared（后台没声明）→ 找管理员，用户自己做什么都没用
//   denied  （权限被拒）  → 去设置里打开就行
//   cancel  （主动取消）  → 必须静默，否则等于骂用户手欠
// 三类混在一起，用户就会跑去后台白改一遍（F-50 定位那次已经付过一次学费）。

const M = require('../code/code/utils/mediafail')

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

const cls = M.classifyMediaError

console.log('\n【1】主动取消必须静默')
eq(cls('chooseMedia:fail cancel'), 'cancel', '纯 cancel')
eq(cls('chooseMedia:fail user cancel'), 'cancel', '带 user 的 cancel')
ok(!M.shouldReport('cancel'), 'cancel 不弹任何提示')

console.log('\n【2】后台没声明 ≠ 用户没同意')
eq(cls('chooseMedia:fail api scope is not declared in the privacy agreement'), 'declared',
  '「api scope is not declared」归为 declared')
eq(cls('requirePrivacyAuthorize:fail privacy permission is not authorized'), 'denied',
  '「privacy permission is not authorized」是用户没同意，不是没声明')
ok(M.shouldReport('declared'), 'declared 要提示')
ok(M.shouldReport('denied'), 'denied 要提示')
ok(!M.needSetting('declared'), 'declared 给「去设置」没用（不是权限问题）')
ok(M.needSetting('denied'), 'denied 给「去设置」')

console.log('\n【3】系统权限被拒')
eq(cls('chooseMedia:fail auth deny'), 'denied', 'auth deny')
eq(cls('chooseMedia:fail authorize no response'), 'denied', 'authorize 无响应')
eq(cls('chooseMedia:fail permission denied'), 'denied', 'permission denied')

console.log('\n【4】其它')
eq(cls('chooseMedia:fail system error'), 'system', 'system error')
eq(cls(''), 'other', '空 errMsg 归 other，不抛异常')
eq(cls(null), 'other', 'null 归 other')
eq(cls(undefined), 'other', 'undefined 归 other')
ok(M.shouldReport('other'), 'other 也要提示（不能静默）')

console.log('\n【5】优先级：declared 不能被 denied 抢走')
// 真实 errMsg 里同时含 privacy 与 not authorized，declared 规则必须排在前面
const real = 'chooseMedia:fail api scope is not declared in the privacy agreement'
eq(cls(real), 'declared', '同含 privacy/not 时仍判 declared')

console.log('\n【6】接线（页面真的用上了）')
const fs = require('fs')
const path = require('path')
const PAGE = fs.readFileSync(path.join(__dirname, '../code/code/pages/feed-publish/feed-publish.js'), 'utf8')
ok(/require\('\.\.\/\.\.\/utils\/mediafail'\)/.test(PAGE), '发布页引入了归因模块')
ok(/fail:\s*\(err\)\s*=>\s*this\.onPhotoFail\(err\)/.test(PAGE), 'chooseMedia 挂了 fail 回调')
ok(/wx\.requirePrivacyAuthorize/.test(PAGE), '选图前先触发隐私授权（否则静默失败）')
ok(/photoDeclareHint/.test(PAGE), 'declared 有专门的「去后台补声明」文案')
ok(/wx\.openSetting/.test(PAGE), 'denied 能引导去设置')
ok(/typeof wx\.requirePrivacyAuthorize === 'function'/.test(PAGE), '低版本无该 API 时不报错')

const WXML = fs.readFileSync(path.join(__dirname, '../code/code/pages/feed-publish/feed-publish.wxml'), 'utf8')
ok(!/<textarea[^>]*auto-focus/.test(WXML), '不再 auto-focus（进页面弹键盘会把选图区挤出视野）')
ok(/bindtap="onChoosePhoto"/.test(WXML), '选图区绑了点击')

console.log('\n--------------------------------')
if (fail === 0) console.log('全部通过 ✅  共 ' + pass + ' 条')
else console.log('存在失败 ❌  ' + pass + ' 通过 / ' + fail + ' 失败')
process.exit(fail === 0 ? 0 : 1)
