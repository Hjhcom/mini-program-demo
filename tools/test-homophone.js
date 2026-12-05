// tools/test-homophone.js —— F-55 同音容错（语音识别把同音字认错时放行）
//
// 要钉住的是三件事，缺一条就会走偏：
//   ① 不注入拼音函数时，行为与改造前**逐字一致**（云函数装不上 pinyin-pro 时不能变差）
//   ② 读音一致、字形不同 → 放行，且标记 homophone（前端据此换文案）
//   ③ 读音也不一样 → 仍然拦住（不能变成「随便念都能过」）
//
// ⚠️ 这里刻意不 require pinyin-pro：match.js 的拼音能力是**注入**进来的，
//    测试用一张小映射表模拟，跑测试不需要装任何依赖。

const { matchSpell, similarity, REASON, PY_THRESHOLD, SIM_THRESHOLD } = require('../code/code/cloudfunctions/voiceCheckin/lib/match')

let pass = 0
let fail = 0
function ok(cond, title) {
  if (cond) { pass++; console.log('  ✅ ' + title) }
  else { fail++; console.log('  ❌ ' + title) }
}
function eq(actual, expect, title) {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected(expect))
  if (a === e) { pass++; console.log('  ✅ ' + title) }
  else { fail++; console.log('  ❌ ' + title + '\n      期望 ' + e + '\n      实际 ' + a) }
}
function expected(x) { return x }

// 小拼音表：只覆盖用例里出现的字，够用即可
const PY = {
  我: 'wo', 爱: 'ai', 综: 'zong', 宗: 'zong', 教: 'jiao', 楼: 'lou',
  文: 'wen', 萃: 'cui', 明: 'ming', 德: 'de', 得: 'de', 精: 'jing',
  工: 'gong', 国: 'guo', 理: 'li', 学: 'xue', 以: 'yi'
}
function toPinyin(s) {
  return Array.from(String(s || '')).map(c => PY[c] || c).join('')
}

console.log('\n【1】不注入拼音时，行为与改造前一致（装不上库也不能变差）')
const noPy = matchSpell('我爱宗教', '我爱综教')
eq(noPy.matched, false, '「我爱宗教」vs「我爱综教」仍判失败（4 字错 1 字 = 0.75 < 0.8）')
eq(noPy.reason, REASON.MISMATCH, '归因为 mismatch，不是 homophone')
ok(noPy.homophone === undefined, '没有 homophone 标记（前端不会误显示同音文案）')
ok(matchSpell('我爱综教', '我爱综教').matched === true, '原样念对仍然通过')
ok(matchSpell('', '我爱综教').reason === REASON.NO_SPEECH, '空识别仍然是「没听清」，不被拼音层救活')

console.log('\n【2】读音一致 → 放行并打标记')
const homo = matchSpell('我爱宗教', '我爱综教', { toPinyin })
eq(homo.matched, true, '宗/综 同音 → 判通过')
eq(homo.reason, REASON.HOMOPHONE, '归因为 homophone')
eq(homo.homophone, true, '带 homophone 标记')
ok(homo.similarity < SIM_THRESHOLD, '对外仍报字面相似度（0.75），不虚报成 1')
eq(homo.gotLen, 4, 'gotLen 按汉字数算，不是拼音串长度')
eq(homo.targetLen, 4, 'targetLen 按汉字数算')

const homo2 = matchSpell('明得精工', '明德精工', { toPinyin })
eq(homo2.matched, true, '得/德 同音 → 通过')
eq(homo2.homophone, true, '同样打上标记')

console.log('\n【3】读音也不一样 → 仍然拦住（防「随便念都能过」）')
const far = matchSpell('我爱文萃', '我爱综教', { toPinyin })
eq(far.matched, false, '「我爱文萃」vs「我爱综教」读音差很远 → 失败')
eq(far.reason, REASON.MISMATCH, '归因为 mismatch')
ok(far.homophone === undefined, '没有同音标记')

const far2 = matchSpell('明德精国', '明德精工', { toPinyin })
eq(far2.matched, false, '国 guo / 工 gong 不同音 → 失败（0.78 < 0.85）')
eq(far2.reason, REASON.MISMATCH, '归因为 mismatch')

console.log('\n【4】字面已经通过时，不能被误标成同音')
const exact = matchSpell('我爱综教', '我爱综教', { toPinyin })
eq(exact.reason, REASON.SIMILAR, '完全一致 → similar')
ok(exact.homophone === undefined, '没有 homophone 标记')
const contained = matchSpell('我今天在综教楼下', '综教楼', { toPinyin })
eq(contained.reason, REASON.CONTAINED, '互为包含 → contained，不走拼音层')

console.log('\n【5】拼音层自身出问题时，退回字面判定')
const boom = matchSpell('我爱宗教', '我爱综教', { toPinyin: () => { throw new Error('库炸了') } })
eq(boom.matched, false, 'toPinyin 抛异常 → 按字面判失败，不抛给上层')
const blank = matchSpell('我爱宗教', '我爱综教', { toPinyin: () => '' })
eq(blank.matched, false, 'toPinyin 返回空串 → 按字面判失败')
const notFn = matchSpell('我爱宗教', '我爱综教', { toPinyin: 'not a function' })
eq(notFn.matched, false, 'toPinyin 不是函数 → 忽略，按字面判失败')

console.log('\n【6】阈值常量')
eq(PY_THRESHOLD, 0.85, '拼音阈值 0.85（比字面 0.8 高，拼音串更长容错更大）')
ok(PY_THRESHOLD > SIM_THRESHOLD, '拼音阈值必须高于字面阈值')
ok(similarity('woaizongjiao', 'woaizongjiao') === 1, '拼音串完全一致时相似度为 1')

console.log('\n【7】云函数侧接线（防「改了库但没接上」）')
const fs = require('fs')
const path = require('path')
const SRC = fs.readFileSync(path.join(__dirname, '../code/code/cloudfunctions/voiceCheckin/index.js'), 'utf8')
ok(/require\('pinyin-pro'\)/.test(SRC), 'index.js 引入了 pinyin-pro')
ok(/try \{[\s\S]{0,200}require\('pinyin-pro'\)[\s\S]{0,200}\} catch/.test(SRC), 'require 包在 try 里（装不上不影响打卡）')
ok(/toneType: 'none'/.test(SRC), '转拼音去声调（声调不同不该判错）')
ok(/PINYIN_OFF/.test(SRC), '留了环境变量应急开关')
eq((SRC.match(/matchSpell\(recognizedText, \w+, \{ toPinyin \}\)/g) || []).length, 2,
  '主咒语与隐藏咒语两处都注入了 toPinyin')
ok(/homophone: !!judge\.homophone/.test(SRC), '出参带 homophone 标记')

const PKG = JSON.parse(fs.readFileSync(path.join(__dirname, '../code/code/cloudfunctions/voiceCheckin/package.json'), 'utf8'))
ok(!!PKG.dependencies['pinyin-pro'], 'package.json 声明了 pinyin-pro 依赖')

console.log('\n--------------------------------')
if (fail === 0) console.log('全部通过 ✅  共 ' + pass + ' 条')
else console.log('存在失败 ❌  ' + pass + ' 通过 / ' + fail + ' 失败')
process.exit(fail === 0 ? 0 : 1)
