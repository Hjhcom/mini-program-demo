// 语音识别的「输入形态」与「失败归因」——纯函数，不依赖 wx-server-sdk，可本地直跑。
//
// 存在理由：原来云函数把所有识别异常都塞进一个 recognize_failed 里，
// 前端只能显示「服务暂时不可用，请稍后重试」。但真实的失败原因差别很大：
//   · 额度用完 / 未授权 → 重试一万次也没用，得找管理员
//   · 超时 / 断连       → 重试一次大概率就好了
//   · 音频格式异常      → 是录音端的问题，该让用户重录而不是等
// 归因分不清，用户就只会做同一件事：再点一次。
//
// 另一件事是「文字口令兜底」：真语音是底线，不能默认放开；
// 但只要第三方服务挂掉就整体不可用，演示/答辩现场风险太大。
// 所以做成环境变量开关（ASR_FALLBACK=1），只在需要容灾时打开，
// 且每条兜底记录都打上 asrMode='text'，事后可以查、可以统计有多少条是兜底进来的。

// 错误归因表。顺序即优先级：账号级问题排在瞬时问题前面，
// 否则「未授权」里带的 auth 会被后面的网络规则先吃掉。
const ASR_ERRORS = [
  // 额度 / 未开通 / 日配额：重试无意义
  { re: /11200|11201|10202|licc|quota|not authorized|未授权|额度/i, errCode: 'xf_quota', retryable: false },
  // 音频格式（10107 在项目里踩过：不是 16k 单声道 wav 就报这个）
  { re: /10107|audio format|音频格式/i, errCode: 'xf_audio', retryable: false },
  // 鉴权：签名/密钥问题
  { re: /\b401\b|\b403\b|auth|signature|签名/i, errCode: 'xf_auth', retryable: false },
  // 网络 / 超时：可以重试
  { re: /timeout|timed out|ETIMEDOUT|ECONNRESET|ECONNREFUSED|socket hang up|网络/i, errCode: 'xf_timeout', retryable: true }
]

// 服务端兜底文案（前端会用自己的 i18n 覆盖，这里只是给日志/旧版本客户端一个能读的句子）
const ASR_MSG = {
  xf_quota: '语音识别额度已用完，请联系管理员',
  xf_audio: '录音格式异常，请重新录制',
  xf_auth: '语音识别鉴权失败，请联系管理员',
  xf_timeout: '语音识别超时，请重试',
  recognize_failed: '语音识别服务暂时不可用，请稍后重试'
}

function classifyAsrError(e) {
  const msg = String((e && (e.message || e.errMsg || e.err)) || e || '')
  for (let i = 0; i < ASR_ERRORS.length; i++) {
    if (ASR_ERRORS[i].re.test(msg)) {
      return { errCode: ASR_ERRORS[i].errCode, retryable: ASR_ERRORS[i].retryable }
    }
  }
  return { errCode: 'recognize_failed', retryable: true }
}

function asrMessage(errCode) {
  return ASR_MSG[errCode] || ASR_MSG.recognize_failed
}

// 文字口令截断：按码点而不是 .length，避免把 emoji / 生僻字切成半个
function clipText(raw, max) {
  const s = String(raw == null ? '' : raw).trim()
  const n = max || 30
  const chars = Array.from(s)
  return chars.length > n ? chars.slice(0, n).join('') : s
}

// 决定这一次打卡走哪条路：
//   voice —— 有录音（正常路径，永远优先）
//   text  —— 没录音 + 开关打开 + 给了文字口令
//   voice —— 其他情况一律按语音处理，让后面的「缺少录音 / 凭证缺失」报出真实原因
function pickMode(opts) {
  const o = opts || {}
  const text = clipText(o.text, 30)
  if (o.fallbackOn && !o.hasFile && text) return { mode: 'text', text: text }
  return { mode: 'voice', text: '' }
}

module.exports = { ASR_ERRORS, classifyAsrError, asrMessage, clipText, pickMode }
