// lib/sec.js —— 服务端文本内容安全（微信 msgSecCheck v2）
//
// 【为什么必须在服务端再做一遍】
//   前端 pages/* 里已经有 wx.cloud.callFunction({ name: 'moderation', ... })，但那只是
//   「提前拦截 + 快速反馈」。任何人拿到 AppID 都能用开发者工具直接 callFunction 调业务
//   云函数，把前端那一层整个跳过。所以真正的闸门必须落在「写库之前」的服务端。
//
// 【可用性优先的降级】
//   内容安全接口本身也会抖、也会超时。判定策略：
//     pass     → 放行
//     review   → 放行，但回 review=true，调用方可以决定要不要记一条待复核日志
//     risky    → 拒绝
//     调用异常 → **降级放行** + degraded=true。宁可放过一条，也不能让整站突然发不出动态。
//               降级事件由调用方 console.warn，便于在云函数日志里回溯。
//
// 【长度】
//   msgSecCheck v2 的 content 上限是 2500 字。这里**不做静默截断** —— 截断等于只查前半段，
//   后半段可以随便写。超长直接回 tooLong，由调用方按自己的业务上限给出提示。
//
// 【为什么复制成三份】
//   微信云函数各自独立打包，云函数之间不能互相 require。publishFeed / addComment /
//   createPoint 各放一份，内容必须字节级一致 —— tools/check-sync.js 会校验这一点。

const MAX_LEN = 2500

// scene 取值按微信文档：1 资料 / 2 评论 / 3 论坛 / 4 社交日志
const SCENE = {
  profile: 1,
  comment: 2,
  forum: 3,
  log: 4
}

// 老版接口的违规错误码，部分基础库/账号形态下 msgSecCheck 仍会以异常形式抛出
const VIOLATION_CODE = 87014

// 把 msgSecCheck 的返回翻译成统一裁决。
// 单独抽出来是为了能脱离 wx-server-sdk 本地单测（不需要云环境）。
function verdict(res) {
  const r = res && res.result
  // 结构不符合预期（字段缺失、接口改了返回）→ 当成服务异常降级，不误杀正常内容
  if (!r || typeof r.suggest !== 'string') {
    return { ok: true, degraded: true, review: false, err: 'bad_response' }
  }
  if (r.suggest === 'risky') {
    return { ok: false, degraded: false, review: false, label: r.label || 0 }
  }
  // 只认 pass / review 两个明确值。其它字符串（接口新增了未知取值、返回被截断成空串）
  // 一律按降级处理：内容放行但打标记，让日志能看出「这里出现过没见过的返回值」。
  if (r.suggest === 'pass' || r.suggest === 'review') {
    return { ok: true, degraded: false, review: r.suggest === 'review' }
  }
  return { ok: true, degraded: true, review: false, err: 'unknown_suggest:' + r.suggest }
}

// api：通常是 opts => cloud.openapi.security.msgSecCheck(opts)，做成参数是为了本地单测注入假实现
async function checkText(api, opts) {
  const o = opts || {}
  const content = String(o.content == null ? '' : o.content).trim()

  // 空内容不消耗配额（纯图片动态、空评论都在调用方先被挡掉了）
  if (!content) return { ok: true, degraded: false, review: false, empty: true }

  if (content.length > MAX_LEN) {
    return { ok: false, degraded: false, review: false, tooLong: true }
  }

  if (typeof api !== 'function') {
    return { ok: true, degraded: true, review: false, err: 'no_api' }
  }

  try {
    const res = await api({
      content,
      version: 2,
      scene: o.scene || SCENE.comment,
      openid: o.openid
    })
    return verdict(res)
  } catch (err) {
    const code = err && (err.errCode != null ? err.errCode : err.errcode)
    if (Number(code) === VIOLATION_CODE) {
      return { ok: false, degraded: false, review: false, label: 100 }
    }
    return {
      ok: true,
      degraded: true,
      review: false,
      err: (err && (err.errMsg || err.message)) || String(err)
    }
  }
}

module.exports = { MAX_LEN, SCENE, VIOLATION_CODE, verdict, checkText }
