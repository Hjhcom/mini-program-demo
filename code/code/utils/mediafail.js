// utils/mediafail.js —— 选图/拍照失败的归因（纯函数）
//
// 为什么单独一个文件：`wx.chooseMedia` 失败时**不会自己弹任何东西**。
// 用户点「添加图片」如果被权限或隐私声明挡住，界面上完全没反应 ——
// 用户得出的结论是「这个版本没有发图功能」，而不是「我的相册权限没开」。
// 这和 F-50 定位那次是同一类缺陷：错误发生了，但没有任何人告诉用户。
//
// 归因优先级（顺序即优先级）：
//   cancel   —— 用户自己点了取消，**必须静默**，弹提示反而是打扰
//   declared —— 后台《用户隐私保护指引》没声明「选中的照片或视频信息」，
//               用户怎么点都不会成功，只能提示去找管理员 / 去后台补
//   denied   —— 用户拒绝过相册/相机权限，可以引导去设置里打开
//   system   —— 其他（基础库不支持、内存不足、真机异常）
//
// ⚠️ 三种 errMsg 都含 privacy/permission，含义却完全相反，必须靠关键词细分：
//    "api scope is not declared in the privacy agreement" → 后台没声明，用户做什么都没用
//    "privacy permission is not authorized"              → 用户没同意，可以再弹一次
//    "auth deny"                                         → 系统相册权限被拒，得去设置
//    把后两者误判成前者，用户就会跑去后台白改一遍（F-50 定位那次踩过同样的坑）。
//    cancel 必须排最前：errMsg 可能是 "chooseMedia:fail cancel"，别教育主动取消的人。
const MEDIA_ERRORS = [
  { re: /cancel/i, code: 'cancel' },
  { re: /scope is not declared|not declared in the privacy/i, code: 'declared' },
  { re: /auth deny|auth denied/i, code: 'denied' },
  { re: /privacy|permission|authorize|deny|denied/i, code: 'denied' },
  { re: /system|not support|unsupported/i, code: 'system' }
]

// 需要引导用户去「设置」里手动打开的那几类
const NEED_SETTING = { denied: true }

function classifyMediaError(errMsg) {
  const msg = String(errMsg == null ? '' : errMsg)
  for (let i = 0; i < MEDIA_ERRORS.length; i++) {
    if (MEDIA_ERRORS[i].re.test(msg)) return MEDIA_ERRORS[i].code
  }
  return 'other'
}

// 这次失败要不要弹窗（cancel 不弹）
function shouldReport(code) {
  return code !== 'cancel'
}

// 要不要给「去设置」按钮
function needSetting(code) {
  return !!NEED_SETTING[code]
}

module.exports = { MEDIA_ERRORS, classifyMediaError, shouldReport, needSetting }
