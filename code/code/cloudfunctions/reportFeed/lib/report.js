// lib/report.js —— 动态举报的纯函数（不 require wx-server-sdk，可本地 node 直跑）
//
// 为什么把判定逻辑抽出来：
//   云函数里的 reportPoint 把「原因白名单 / 计数 / 阈值」全写在 index.js 里，
//   只能靠连上云环境跑一次才知道对不对。这里的每个判断都是纯函数，
//   tools/test-report-feed.js 能直接覆盖边界（超长 id、非法原因、阈值边界）。

// 举报原因白名单。前端传 key，非法值一律归到 other —— 不能让客户端把任意中文写进库
const REASONS = ['spam', 'abuse', 'porn', 'illegal', 'other']

// 原因的中文标签，只用于后台人工复核时看，不返回给前端
const REASON_LABELS = {
  spam: '广告或刷屏',
  abuse: '辱骂或人身攻击',
  porn: '色情低俗',
  illegal: '违法违规',
  other: '其他'
}

// 达到该数量的**不同举报人**后自动隐藏
// 与 reportPoint 的 HIDE_THRESHOLD 保持一致。按「不同人」而不是「次数」计票：
// 同一个人反复举报只算 1 票，这是防刷的关键。
const HIDE_THRESHOLD = 3

// 文档 _id 的长度上限。云开发没有公开的硬性数字，但项目里 shop 用过 120 兜底，
// 这里沿用同一口径：超长就退化成定长哈希，宁可失去可读性也不能写库失败。
const MAX_DOC_ID = 120

/**
 * 确定性 _id：同一个人举报同一条动态，永远得到同一个 _id。
 *
 * 为什么不用「唯一索引」：
 *   云开发的唯一索引要在控制台手工建，本地无法声明；漏建一次，防重复就完全失效，
 *   而且这种失效是静默的（重复举报照常写进去，只是计数虚高）。
 *   确定性 _id 靠数据库主键天然去重，建集合时什么都不用做。
 *
 * 这也是项目里 user_items（ui_<openid>_<itemId>）和 team_members（tmem_<teamId>_<openid>）的做法。
 */
function reportDocId(recordId, openid) {
  const raw = 'frep_' + String(recordId) + '_' + String(openid)
  if (raw.length <= MAX_DOC_ID) return raw
  return 'frep_h_' + hash36(raw)
}

/**
 * 原因归一化：非白名单值一律 other。
 * 前端传什么都不该让云端写进一个未知字符串。
 */
function normalizeReason(reason) {
  // 只接受字符串。用 String() 兜底会有个坑：['spam'] 会被转成 'spam' 直接命中白名单,
  // 于是一个数组形式的值也能通过校验。类型先卡死，再查白名单。
  if (typeof reason !== 'string') return 'other'
  return REASONS.indexOf(reason) > -1 ? reason : 'other'
}

/**
 * 是否达到隐藏阈值。
 * 用 >= 而不是 ===：并发下计数值可能一次跳过阈值（两个请求同时读到 2，各自 +1 后都看到 3 或 4），
 * 写成 === 会漏掉那一次，动态永远不隐藏。
 */
function shouldHide(reportCount, threshold) {
  const n = Number(reportCount) || 0
  const t = Number(threshold) || HIDE_THRESHOLD
  return n >= t
}

/** 详情文本归一化：去首尾空白、截断、去掉换行（避免把一条动态的正文整段搬进举报记录） */
function normalizeDetail(detail) {
  return String(detail == null ? '' : detail)
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 100)
}

// ---- 长输入的定长哈希 ----
// 不用 md5：这里只需要「定长 + 确定 + 分散」，不承担任何密码学职责。
// 第一版手写了 60 行 md5，算出来的值和标准 md5 不一致（& 0xffffffff 在 JS 里
// 得到的是有符号数，负值一路带下去），靠 tools/test-report.js 用 node crypto
// 对比才发现。为一个极难触发的降级分支调试密码学实现不值得，换成两路 FNV 变体：
// 同样确定、同样定长，20 行、看得懂、不会被抄错。
function hash36(str) {
  let h1 = 0x811c9dc5   // FNV-1a offset basis
  let h2 = 0x9e3779b9   // 第二路用不同的种子，避免两段哈希同源
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul((h2 + c) >>> 0, 0x85ebca6b) >>> 0
    h2 = (h2 ^ (h2 >>> 13)) >>> 0
  }
  return (h1.toString(16).padStart(8, '0')) + (h2.toString(16).padStart(8, '0'))
}

module.exports = {
  REASONS,
  REASON_LABELS,
  HIDE_THRESHOLD,
  MAX_DOC_ID,
  hash36,
  reportDocId,
  normalizeReason,
  normalizeDetail,
  shouldHide
}
