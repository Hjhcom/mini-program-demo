// lib/spell.js —— 任务自定义咒语的校验（F-47）
//
// 【为什么单独一份，而不是 require 建点位的 lib/validate.js】
//   微信云函数各自独立打包，云函数之间不能互相 require。createTask 只能在自己目录里放一份。
//
// 【为什么规则必须和 createPoint/lib/validate.js 完全一致】
//   咒语最终是拿去和讯飞识别结果做比对，长度上限不是审美问题，是识别准确率问题：
//   超过 8 个字，识别错一个字的概率就高到「玩家明明念对了却打不上卡」。
//   两处规则若不一致，会出现「建点时能过、派任务时说超长」这种自相矛盾的提示。
//   tools/test-task.js 会用同一张边界表同时跑两份实现，比对比结果——改了一处漏改另一处会红。
//
// ⚠️ 这里唯一允许的差异：不提供默认咒语。任务留空时回退到点位自带的咒语（由 index.js 处理）。

const LIMITS = {
  SPELL_MIN: 2,
  SPELL_MAX: 8
}

// 与 voiceCheckin / createPoint 的 normalize 保持一致：全角转半角 + 去掉空白与常见标点。
// 「长度」按归一化后的有效字符算，否则「明德精工，创新包容」会因为多一个逗号被判超长，
// 而实际比对时逗号本来就被丢掉了。
function normalizeSpell(s) {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[\s，。、！？；：""''（）,.!?;:()\u3000]/g, '')
}

// 按码点数长度：emoji 在 UTF-16 里占 2 个单元，用 s.length 会让长度虚高
function charLen(s) {
  return Array.from(String(s == null ? '' : s)).length
}

// 至少含一个汉字 / 字母 / 数字。
// 挡「@#」「！！」这类纯符号：有效长度可能刚好够 2，但语音识别几乎不可能输出纯符号，
// 等于派了一个永远完不成的任务。
function hasMeaningfulChar(s) {
  return /[\u3400-\u4dbf\u4e00-\u9fffa-z0-9]/.test(String(s == null ? '' : s))
}

// 咒语：有效长度 2~8；原文照存（保留标点，展示更自然）
function validateSpell(spell) {
  const raw = typeof spell === 'string' ? spell.trim() : ''
  if (!raw) return { ok: false, msg: '请填写打卡咒语' }
  const eff = normalizeSpell(raw)
  if (!hasMeaningfulChar(eff)) {
    return { ok: false, msg: '咒语里至少要有一个汉字、字母或数字' }
  }
  const n = charLen(eff)
  if (n < LIMITS.SPELL_MIN) {
    return { ok: false, msg: '咒语至少 ' + LIMITS.SPELL_MIN + ' 个字（不含标点空格）' }
  }
  if (n > LIMITS.SPELL_MAX) {
    return { ok: false, msg: '咒语最多 ' + LIMITS.SPELL_MAX + ' 个字（不含标点空格），太长会影响识别' }
  }
  return { ok: true, value: raw, effectiveLength: n }
}

module.exports = { LIMITS, normalizeSpell, charLen, hasMeaningfulChar, validateSpell }
