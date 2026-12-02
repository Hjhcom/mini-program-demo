// tools/test-location.js —— 定位失败归因的本地单元测试
// 用法（仓库根目录）： node tools/test-location.js
//
// 为什么要测：定位失败时提示错原因，用户会去做完全无用的事。
// 线上真出现过一次——后台隐私指引明明已经通过了，界面还提示「后台未声明」，
// 原因是代码把「api scope is not declared」和「privacy permission is not authorized」
// 都归成了同一句提示，用户跑去公众平台反复改声明。
// locfail.js 是纯函数、不依赖 wx，所以这些分支能在这里全部钉死。
const path = require('path')
const fs = require('fs')
const L = require(path.join(__dirname, '..', 'code', 'code', 'utils', 'locfail.js'))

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

const C = L.classifyLocationError

// ---------------------------------------------------------------- 后台未声明
console.log('— declared：后台隐私指引没声明该接口 —')
// 这条是线上真实报错，末尾含 "privacy agreement" —— 所以 declared 必须先于 denied 判定
eq(C('getLocation:fail api scope is not declared in the privacy agreement'), 'declared',
  'getLocation 的未声明报错（含 privacy 字样，不能被分成「没同意」）')
eq(C('requirePrivacyAuthorize:fail api scope is not declared in the privacy agreement'), 'declared',
  'requirePrivacyAuthorize 的未声明报错同样归 declared')
eq(C('getLocation:fail:api scope is not declared'), 'declared', '简写形态也能认出来')

// ---------------------------------------------------------------- 用户没同意
console.log('\n— denied：用户没同意 / 点过拒绝 —')
eq(C('getLocation:fail privacy permission is not authorized'), 'denied',
  '用户没同意隐私协议（不含 cancel/deny 字样，正是旧代码误判的那条）')
eq(C('requirePrivacyAuthorize:fail privacy permission is not authorized'), 'denied',
  '主动唤起官方弹窗后被拒，也归 denied')

// ---------------------------------------------------------------- 系统定位关闭
console.log('\n— system：手机系统定位关着 —')
eq(C('getLocation:fail system permission denied'), 'system',
  'system permission denied 归 system（同时命中 permission/denied，顺序不能反）')
eq(C('getLocation:fail:ERROR_NOCELL&WIFI_LOCATIONSWITCHOFF'), 'system',
  '安卓常见形态 ERROR_NOCELL&WIFI_LOCATIONSWITCHOFF')
eq(C('getLocation:fail:System Permission Denied'), 'system', '大小写不敏感')

// ---------------------------------------------------------------- 小程序级授权被拒
console.log('\n— auth：小程序定位权限被拒（openSetting 能救）—')
eq(C('getLocation:fail auth deny'), 'auth', 'auth deny')
eq(C('getLocation:fail:auth denied'), 'auth', 'auth denied')
eq(C('getLocation:fail authorize no response'), 'auth', 'authorize 变体')

// ---------------------------------------------------------------- 超时与其它
console.log('\n— timeout / other —')
eq(C('getLocation:fail timeout'), 'timeout', 'timeout')
eq(C('getLocation:fail:ERROR_NETWORK'), 'other', '网络错误归 other')
eq(C('getLocation:fail:ERROR_INVALID_PARAMETER'), 'other',
  'INVALID_PARAMETER 归 other（parameter 不是 permission，别误判成 auth）')
eq(C('getLocation:fail:fail cancel'), 'other', '用户主动取消定位归 other')

// ---------------------------------------------------------------- 边界输入
console.log('\n— 边界输入 —')
eq(C(undefined), 'other', 'undefined → other（不抛异常）')
eq(C(null), 'other', 'null → other')
eq(C(''), 'other', '空串 → other')
eq(C(123), 'other', '非字符串 → other')
eq(C({}), 'other', '对象 → other')

// ---------------------------------------------------------------- 自愈判定
console.log('\n— canRetryPrivacy：只有「没同意」值得再弹一次 —')
eq(L.canRetryPrivacy('denied'), true, 'denied 可以再唤起官方弹窗')
eq(L.canRetryPrivacy('declared'), false, 'declared 弹了也没用（后台配置问题）')
eq(L.canRetryPrivacy('system'), false, 'system 弹了也没用（手机系统开关）')
eq(L.canRetryPrivacy('auth'), false, 'auth 走 openSetting，不弹隐私窗')
eq(L.canRetryPrivacy('other'), false, 'other 不弹')

// ---------------------------------------------------------------- 回归守卫
// 这些断言防的是「以后有人把判断又改回页面里那串正则」。
console.log('\n— 回归守卫（页面必须复用归因函数）—')
const INDEX = fs.readFileSync(
  path.join(__dirname, '..', 'code', 'code', 'pages', 'index', 'index.js'), 'utf8')

eq(INDEX.indexOf("require('../../utils/locfail.js')") > -1, true,
  'index.js 引用了 utils/locfail.js')
eq(INDEX.indexOf('locfail.classifyLocationError(') > -1, true,
  'index.js 调用归因函数而不是自己写正则')
eq(/\/cancel\|deny\/i\.test\(m\)/.test(INDEX), false,
  '旧的 /cancel|deny/i 误判写法已移除（这就是把「没同意」误报成「后台未声明」的元凶）')

// 入口重置：不重置的话，用户点过一次拒绝就永久短路，再也弹不出隐私授权
const checkInBody = INDEX.slice(INDEX.indexOf('checkIn: function'), INDEX.indexOf('onCheckInResult'))
eq(checkInBody.indexOf('this._privacyRetried = false') > -1, true,
  'checkIn 入口重置 _privacyRetried')
const locateBody = INDEX.slice(INDEX.indexOf('onLocateTap: function'), INDEX.indexOf('handleLocationFail: function'))
eq(locateBody.indexOf('this._privacyRetried = false') > -1, true,
  'onLocateTap 入口重置 _privacyRetried')

// declared 分支必须直接提示、不去唤起隐私弹窗（省一次无意义的弹窗）
const declaredAt = INDEX.indexOf("if (code === 'declared')")
const deniedAt = INDEX.indexOf("if (code === 'denied')")
eq(declaredAt > -1 && deniedAt > declaredAt, true, 'declared 分支在 denied 之前')
eq(INDEX.slice(declaredAt, deniedAt).indexOf('requirePrivacyAuthorize'), -1,
  'declared 分支里没有 requirePrivacyAuthorize')

// declared 还分两种：后台没建协议 / 协议在但没勾位置信息。
// 靠 getPrivacySetting 回传的 privacyContractName 区分，提示里必须带上它。
eq(INDEX.slice(declaredAt, deniedAt).indexOf('showDeclareHint') > -1, true,
  'declared 分支走细分提示（不是一句死文案）')
const hintAt = INDEX.indexOf('showDeclareHint: function')
eq(hintAt > -1, true, '存在 showDeclareHint 方法')
eq(INDEX.slice(hintAt, hintAt + 700).indexOf('privacyContractName') > -1, true,
  '细分提示读取 privacyContractName 区分「没建协议」与「少勾位置信息」')

// app.json 的两个硬性声明，缺一个就是另一句报错
const APP = JSON.parse(fs.readFileSync(
  path.join(__dirname, '..', 'code', 'code', 'app.json'), 'utf8'))
eq(APP.requiredPrivateInfos.indexOf('getLocation') > -1, true, 'app.json 声明了 getLocation')
eq(APP.requiredPrivateInfos.indexOf('chooseLocation') > -1, true, 'app.json 声明了 chooseLocation')
eq(!!(APP.permission && APP.permission['scope.userLocation'] &&
  APP.permission['scope.userLocation'].desc), true, 'app.json 有 scope.userLocation.desc')

// ---------------------------------------------------------------- 汇总
console.log('\n' + (fail === 0 ? '全部通过 ✅' : '有 ' + fail + ' 条失败 ❌') +
  '  共 ' + (pass + fail) + ' 条（通过 ' + pass + ' / 失败 ' + fail + '）')
process.exit(fail === 0 ? 0 : 1)
