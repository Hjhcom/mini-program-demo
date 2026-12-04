// tools/test-voice-fallback.js —— F-54 语音识别失败归因 + 文字口令兜底
//
// 两个问题都出在「用户不知道下一步该干什么」：
//   ① 所有识别异常都报 recognize_failed「请稍后重试」，但额度用完重试一万次也没用；
//   ② 第三方服务一挂，整个打卡功能不可用，演示/答辩现场没有退路。
// 这里钉住：归因分得开、兜底默认关、兜底记录有标记、前端入口只在服务端允许时出现。

const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8')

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

const A = require('../code/code/cloudfunctions/voiceCheckin/lib/asr.js')
const IDX = read('code/code/cloudfunctions/voiceCheckin/index.js')
const UI = read('code/code/pages/index/index.js')
const I18N = read('code/code/utils/i18n.js')

console.log('\n— 失败归因 —')
eq(A.classifyAsrError(new Error('11200 quota exceeded')).errCode, 'xf_quota', '额度/未授权 → xf_quota')
eq(A.classifyAsrError(new Error('11200 quota exceeded')).retryable, false, '额度问题不可重试（重试也没用）')
eq(A.classifyAsrError(new Error('10107 audio format error')).errCode, 'xf_audio', '音频格式 → xf_audio')
eq(A.classifyAsrError(new Error('10107 audio format error')).retryable, false, '格式问题不可重试（要重录，不是重试）')
eq(A.classifyAsrError(new Error('signature mismatch')).errCode, 'xf_auth', '签名/鉴权 → xf_auth')
eq(A.classifyAsrError(new Error('connect ETIMEDOUT 10.0.0.1')).errCode, 'xf_timeout', '超时 → xf_timeout')
eq(A.classifyAsrError(new Error('socket hang up')).errCode, 'xf_timeout', '断连 → xf_timeout')
eq(A.classifyAsrError(new Error('socket hang up')).retryable, true, '超时可重试')
eq(A.classifyAsrError(new Error('something weird')).errCode, 'recognize_failed', '认不出的错误 → 通用码（不能抛）')
eq(A.classifyAsrError(null).errCode, 'recognize_failed', 'null 也要有兜底归因')
// 顺序：10107 里没有 auth，但 "not authorized" 含 auth —— 必须被额度规则先吃掉
eq(A.classifyAsrError(new Error('not authorized: licc')).errCode, 'xf_quota', '未授权优先判额度/授权，不被 auth 规则抢走')

console.log('\n— 服务端文案 —')
;['xf_quota', 'xf_audio', 'xf_auth', 'xf_timeout', 'recognize_failed'].forEach(k => {
  ok(typeof A.asrMessage(k) === 'string' && A.asrMessage(k).length > 0, k + ' 有可读文案')
})
eq(A.asrMessage('nonexistent'), A.asrMessage('recognize_failed'), '未知码回落到通用文案')

console.log('\n— 文字截断按码点 —')
eq(A.clipText('  我爱文萃  '), '我爱文萃', '去首尾空格')
eq(A.clipText('🎤🎤🎤', 2), '🎤🎤', 'emoji 按码点截，不会切出半个字符')
eq(A.clipText('一二三四五', 3), '一二三', '中文按字数截')
eq(A.clipText(null), '', 'null → 空串')

console.log('\n— 走语音还是走文字 —')
eq(A.pickMode({ hasFile: true, text: '我爱文萃', fallbackOn: true }), { mode: 'voice', text: '' }, '有录音就走语音（兜底不能抢占正常路径）')
eq(A.pickMode({ hasFile: false, text: '我爱文萃', fallbackOn: false }), { mode: 'voice', text: '' }, '开关关着时，只给文字也不放行')
eq(A.pickMode({ hasFile: false, text: '我爱文萃', fallbackOn: true }).mode, 'text', '开关开着 + 没录音 + 有文字 → 走文字')
eq(A.pickMode({ hasFile: false, text: '   ', fallbackOn: true }).mode, 'voice', '文字是空白 → 仍按语音处理（报缺录音，而不是静默降级）')
eq(A.pickMode({ fallbackOn: true }).mode, 'voice', '什么都不给 → 语音路径')

console.log('\n— 云端接线 —')
ok(/ASR_FALLBACK/.test(IDX), '读取 ASR_FALLBACK 开关')
ok(!/const ASR_FALLBACK_ON = true/.test(IDX), '兜底开关默认不能写死为开')
ok(/asrMode: asrMode/.test(IDX), '成功返回体带 asrMode')
ok(/asrMode: asrMode,\s*\n/.test(IDX), '打卡记录里也写 asrMode（事后可审计）')
ok(/canText: ASR_FALLBACK_ON/.test(IDX), '拒绝时回 canText，前端据此决定是否给入口')
ok(/classifyAsrError/.test(IDX), '识别异常走归因函数，而不是一律固定码')
ok(/errCode: cls\.errCode/.test(IDX), '返回的是归因后的具体错误码')
ok(/retryable: cls\.retryable/.test(IDX), '返回 retryable，前端可区分"重试"与"换路"')
ok(/asrMode === 'voice' && !fileID/.test(IDX), '语音路径缺录音时明确报错，不当成"没听清"')
ok(/asrMode === 'voice'\) \{\s*\n\s*const dl = await cloud\.downloadFile/.test(IDX), '文字兜底时不下载录音（没有 fileID 可下）')

console.log('\n— 前端接线 —')
ok(/applyCheckinResult: function/.test(UI), '语音与文字共用同一个结果出口')
ok(/this\.applyCheckinResult\(res\.result \|\| \{\}, point, taskId\)/.test(UI), '语音路径调用统一出口')
ok(/if \(r\.canText\) this\.askTextFallback\(point, taskId\)/.test(UI), '只有服务端允许才给"改用文字"入口')
ok(/askTextFallback: function/.test(UI), '兜底入口用可输入的 showModal')
ok(/submitTextCheckin: function/.test(UI), '文字提交单独一条路')
ok(/data: \{\s*\n\s*pointId: point\._id,\s*\n\s*taskId: taskId \|\| '',\s*\n\s*text: text,/.test(UI), '文字提交只传 text，不传 fileID')
ok(/latitude: \(this\._loc && this\._loc\.latitude\) \|\| null/.test(UI), '文字兜底同样上报坐标（防作弊不能因换输入方式而免检）')
ok(/r\.asrMode === 'text'/.test(UI), '兜底成功的文案要标明降级，不冒充语音')

console.log('\n— 文案齐全 —')
;['checkinXfQuota', 'checkinXfTimeout', 'checkinXfAudio', 'checkinXfAuth', 'checkinNoAudio',
  'fallbackTitle', 'fallbackPlaceholder', 'fallbackConfirm', 'fallbackEmpty', 'fallbackLoading',
  'fallbackFail', 'tipSuccessText'].forEach(k => {
  const n = (I18N.match(new RegExp(k + ':', 'g')) || []).length
  eq(n, 2, k + ' 中英各一条')
})

console.log('\n' + (fail === 0 ? '全部通过 ✅' : '失败 ' + fail + ' 条 ❌') + '  共 ' + (pass + fail) + ' 条')
process.exit(fail === 0 ? 0 : 1)
