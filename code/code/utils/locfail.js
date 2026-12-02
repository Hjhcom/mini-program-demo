// utils/locfail.js —— 定位失败归因（纯函数，可本地单测）
//
// 为什么单独抽出来：
//   wx.getLocation 失败有多种原因，界面上如果都回同一句话，用户会去做完全无用的事。
//   最典型的就是「后台其实已经声明好了，界面却提示后台未声明」——用户跑去公众平台
//   反复改隐私指引，而真正的原因只是他在隐私弹窗里点过一次「拒绝」。
//
// 归因码：
//   system   手机系统定位服务关闭（系统级开关，wx.openSetting 打不开）
//   declared 后台《用户隐私保护指引》没声明该接口（改手机、改代码都没用）
//   denied   用户没同意隐私协议（含点了拒绝）——重新唤起官方弹窗即可自愈
//   auth     小程序级定位权限被拒（openSetting 有效）
//   timeout  定位超时
//   other    其它
//
// 判定顺序不能动：
//   system 必须先于 auth —— 「system permission denied」同时命中两组关键词，
//     但它属于系统开关，引导用户去小程序设置页会找不到东西；
//   declared 必须先于 denied —— 两者都含 privacy，
//     「api scope is not declared in the privacy agreement」是后台缺声明，
//     「privacy permission is not authorized」是用户没同意，处理方式完全相反。

const PATTERNS = [
  ['system', /system permission|NOCELL|LOCATIONSWITCHOFF/i],
  ['declared', /scope is not declared|api scope/i],
  ['denied', /privacy/i],
  ['auth', /auth deny|authorize|permission|denied/i],
  ['timeout', /timeout/i]
]

function classifyLocationError(errMsg) {
  const msg = typeof errMsg === 'string' ? errMsg : ''
  if (!msg) return 'other'
  for (let i = 0; i < PATTERNS.length; i++) {
    if (PATTERNS[i][1].test(msg)) return PATTERNS[i][0]
  }
  return 'other'
}

// 是否值得再唤起一次官方隐私弹窗：只有「用户没同意」这一类能自愈
function canRetryPrivacy(code) {
  return code === 'denied'
}

module.exports = { classifyLocationError, canRetryPrivacy, PATTERNS }
