// tools/test-repeat-checkin.js —— F-53 同日重复打卡（限次 + 打折）
//
// 这条规则横跨四个地方，最容易「改一处漏一处」：
//   ① voiceCheckin/lib/guard.js     判定：首次/重复/超限
//   ② voiceCheckin/lib/idempotency  幂等键：重复次数进 _id，防网络重试写两条
//   ③ getRanking/lib/points.js      计分：首次 10、重复 2
//   ④ pages/index/index.js          展示：卡片写「+2 / 又来打卡了」
// 所以本测试既跑纯函数，也做跨文件的常量与写法比对。

const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const CF = path.join(ROOT, 'code', 'code', 'cloudfunctions')
const GUARD = require(path.join(CF, 'voiceCheckin', 'lib', 'guard.js'))
const IDEM = require(path.join(CF, 'voiceCheckin', 'lib', 'idempotency.js'))
const RANK = require(path.join(CF, 'getRanking', 'lib', 'points.js'))
const SHOP = require(path.join(CF, 'shop', 'lib', 'points.js'))

let pass = 0
let fail = 0
function eq(actual, expect, title) {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expect)
  if (a === e) { pass++; console.log('  ✅ ' + title) }
  else { fail++; console.log('  ❌ ' + title + '\n      期望 ' + e + '\n      实际 ' + a) }
}
function ok(cond, title) { eq(!!cond, true, title) }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8') }

const VC = read('code/code/cloudfunctions/voiceCheckin/index.js')
const IDX = read('code/code/pages/index/index.js')
const RANKIDX = read('code/code/cloudfunctions/getRanking/index.js')
const BADGES = read('code/code/cloudfunctions/getBadges/lib/badges.js')
const I18N = read('code/code/utils/i18n.js')

console.log('\n【1】判定：首次全额、2~3 次算重复、第 4 次拦下')
eq(GUARD.MAX_PER_DAY, 3, '每天每点上限 3 次（首次 + 2 次重复）')
eq([GUARD.judgeDuplicate(0, '').ok, GUARD.judgeDuplicate(0, '').isRepeat], [true, false], '第 1 次 → 允许，不是重复')
eq([GUARD.judgeDuplicate(1, '').ok, GUARD.judgeDuplicate(1, '').isRepeat, GUARD.judgeDuplicate(1, '').seq], [true, true, 1], '第 2 次 → 允许，算重复，seq=1')
eq([GUARD.judgeDuplicate(2, '').ok, GUARD.judgeDuplicate(2, '').seq], [true, 2], '第 3 次 → 允许，seq=2')
eq(GUARD.judgeDuplicate(3, '').ok, false, '第 4 次 → 拒绝')
eq(GUARD.judgeDuplicate(3, '').errCode, 'duplicate_today', '超限的错误码仍是 duplicate_today（前端已有映射）')

console.log('\n【2】任务打卡不受限次影响，也不标重复')
const t = GUARD.judgeDuplicate(9, 'task_x')
eq([t.ok, t.isRepeat, t.seq, t.exempt], [true, false, 0, true], '任务打卡 → 放行、不标重复、seq=0')

console.log('\n【3】幂等键：重复次数进 _id，网络重试不会写成两条')
const base = { openid: 'oX', pointId: 'pY', dayKey: '2026-12-03', matched: true }
eq(IDEM.checkinDocId(Object.assign({}, base, { seq: 0 })), 'ck_oX_pY_2026-12-03', '首次 _id 不带后缀')
eq(IDEM.checkinDocId(Object.assign({}, base, { seq: 1 })), 'ck_oX_pY_2026-12-03_r_1', '第 2 次 _id 带 r_1')
eq(IDEM.checkinDocId(Object.assign({}, base, { seq: 2 })), 'ck_oX_pY_2026-12-03_r_2', '第 3 次 _id 带 r_2')
eq(
  IDEM.checkinDocId(Object.assign({}, base, { seq: 1 })) ===
  IDEM.checkinDocId(Object.assign({}, base, { seq: 1 })), true,
  '同一次重复的 _id 是确定的 → 重试命中同一条，不会多写')
eq(IDEM.checkinDocId(Object.assign({}, base, { seq: 0, matched: false })), '', '失败记录不占幂等键')
eq(IDEM.checkinDocId(Object.assign({}, base, { seq: 1, taskId: 'tk' })), 'ck_oX_pY_2026-12-03_t_tk_r_1', '任务 + 重复：两个后缀都在，互不覆盖')

console.log('\n【4】计分：首次 10、重复 2，两者不能混算')
eq(RANK.POINTS.repeatCheckin, 2, '重复打卡 2 分')
eq(RANK.calcPoints({ successTimes: 1 }), 10, '只打 1 次 → 10')
eq(RANK.calcPoints({ successTimes: 1, repeatTimes: 1 }), 12, '打 1 次 + 重复 1 次 → 12（不是 20）')
eq(RANK.calcPoints({ successTimes: 1, repeatTimes: 2 }), 14, '打 1 次 + 重复 2 次 → 14')
eq(RANK.calcPoints({ successTimes: 0, repeatTimes: 3 }), 6, '只有重复 → 按 2 分/次')
eq(SHOP.POINTS, RANK.POINTS, 'shop 的积分副本与 getRanking 完全一致（否则会出现「榜上 14 分、商城只认 10 分」）')
eq(SHOP.calcPoints({ successTimes: 1, repeatTimes: 2 }), 14, 'shop 算出来的分同样含重复打卡')

console.log('\n【5】云函数与排行榜的同一个数字必须相等')
const m = VC.match(/const REPEAT_SCORE\s*=\s*(\d+)/)
ok(m, 'voiceCheckin 里声明了 REPEAT_SCORE')
eq(Number(m && m[1]), RANK.POINTS.repeatCheckin, 'REPEAT_SCORE 与 POINTS.repeatCheckin 相等（回给前端的分不能与榜单口径不同）')

console.log('\n【6】云函数把「重复」真的接进了流程')
ok(/judgeDuplicate\(dupRes\.total, taskId\)/.test(VC), '查重结果进了 judgeDuplicate')
ok(/repeat:\s*!!isRepeat/.test(VC), '记录上写了 repeat 标记')
ok(/seq:\s*repeatSeq/.test(VC), '幂等键带上了 repeatSeq')
ok(/if \(matched && !isRepeat\)/.test(VC), '重复打卡不推进剧本（否则同一点位能刷完整条线路）')
ok(/isRepeat: isRepeat/.test(VC), '返回值回传 isRepeat 给前端')
ok(/REPEAT_SCORE/.test(VC.replace('const REPEAT_SCORE', '')), 'REPEAT_SCORE 被实际使用，不是只声明')

console.log('\n【7】排行榜：首次与重复必须分开统计')
ok(/\$\.cond\(\{\s*if:\s*\$\.eq\(\['\$repeat', true\]\)/.test(RANKIDX), '聚合里用 $cond 按 repeat 分桶')
ok(/first:\s*\$\.sum/.test(RANKIDX) && /reps:\s*\$\.sum/.test(RANKIDX), '一个组里同时算首次与重复')
ok(/s\.successTimes \+= \(r\.first \|\| 0\)/.test(RANKIDX), 'successTimes 只累加首次')
ok(/s\.repeatTimes \+= \(r\.reps \|\| 0\)/.test(RANKIDX), 'repeatTimes 单独累加重复')
ok(/repeat:\s*db\.command\.neq\(true\)/.test(RANKIDX), '隐藏咒语加成排除重复（不能用 eq:false —— 匹配不到缺失字段的老记录）')

console.log('\n【8】徽章与统计口径不被重复打卡灌水')
ok(/recs\.filter\(r => !\(r && r\.repeat === true\)\)\.length/.test(BADGES), '徽章的「成功次数」排除重复（否则一天能刷出「打卡 10 次」）')

console.log('\n【9】前端展示：说人话，不冒充首次')
ok(/repeat \? lang\.index\.tipSuccessRepeat : lang\.index\.tipSuccess/.test(IDX), '提示条按是否重复换文案')
ok(/celebrateTitleRepeat/.test(IDX), '庆祝卡标题区分「又来打卡了」')
ok(/r\.isHidden, repeat, r\.repeatScore/.test(IDX), '把 isRepeat / repeatScore 传给庆祝卡')
ok(/if \(!repeat\) \{/.test(IDX) && /playLitRipple\(\)/.test(IDX), '重复打卡不播放「点亮」动效')
ok(/celebrateTitleRepeat/.test(I18N), 'i18n 里有 celebrateTitleRepeat')
ok(/tipSuccessRepeat/.test(I18N), 'i18n 里有 tipSuccessRepeat')
ok(/checkinTodayDone: '[^']*\{n\}/.test(I18N), '超限文案用 {n} 占位，不写死数字')

console.log('\n【10】防回退守卫：不能再退回「一天一次就锁死」')
ok(!/今天已经在这个点位打卡过了/.test(VC), '云函数里不再出现旧的「今天已经打过了」文案')
ok(/MAX_PER_DAY/.test(VC), '云函数 import 了 MAX_PER_DAY，而不是写死 3')

console.log('\n--------------------------------')
if (fail === 0) console.log('全部通过 ✅  共 ' + pass + ' 条')
else console.log('存在失败 ❌  ' + pass + ' 通过 / ' + fail + ' 失败')
process.exit(fail === 0 ? 0 : 1)
