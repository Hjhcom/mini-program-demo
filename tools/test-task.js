// tools/test-task.js —— F-47 三件事的回归测试
//   1. 任务级自定义咒语（createTask 收 spell，留空回退点位咒语）
//   2. 任务完成通知设定者（voiceCheckin 写 notifications type=task）
//   3. 地图图钉常显打卡人数（getPoints 聚合 + buildMarkers label）
//
// 为什么必须测：
//   · 咒语长度规则现在有**两份实现**（建点位一份、派任务一份）。云函数不能互相 require，
//     只能复制。改了一处忘记另一处，会出现「建点时能过、派任务时说超长」的自相矛盾。
//     所以这里用同一张边界表同时跑两份实现，比对比结果，而不是比字节。
//   · 「人数」有两个来源（图钉 label 与点开面板），口径必须都是「按 openid 去重」。
//     条件写歪了就会图钉写 12 人、点开写 10 人，看起来就是个 bug。
//   · 通知是「写失败也不能影响打卡」的旁路逻辑，最容易在重构时被顺手改成 throw。
const fs = require('fs')
const path = require('path')

let pass = 0
let fail = 0
function ok(desc, cond) {
  if (cond) { pass++; console.log('  ✓', desc) } else { fail++; console.log('  ✗', desc) }
}

const ROOT = path.join(__dirname, '..')
const CC = path.join(ROOT, 'code', 'code')
const read = rel => fs.readFileSync(path.join(CC, rel), 'utf8')

// ============ 1. 两份咒语校验必须行为一致 ============
function testSpellParity() {
  console.log('\n[1] 咒语规则：建点位 vs 派任务')
  const pointV = require(path.join(CC, 'cloudfunctions/createPoint/lib/validate.js'))
  const taskV = require(path.join(CC, 'cloudfunctions/createTask/lib/spell.js'))

  // 边界表：空 / 太短 / 刚好 / 上限 / 超限 / 标点不计 / 纯符号 / emoji / 空白
  const cases = [
    ['', '空串'],
    ['   ', '纯空白'],
    ['a', '1 个字（太短）'],
    ['ab', '刚好 2 个字'],
    ['我爱文萃', '4 个字'],
    ['一二三四五六七八', '刚好 8 个字'],
    ['一二三四五六七八九', '9 个字（超限）'],
    ['明德精工，创新包容', '含标点，有效长度 8'],
    ['  我 爱  ', '含空格，有效长度 2'],
    ['@#', '纯符号（有效字符为 0）'],
    ['😀😀', 'emoji（无有效字符）'],
    ['A B', '英文字母带空格'],
    ['咖啡abc', '中英混排']
  ]

  let same = 0
  cases.forEach(([input, desc]) => {
    const a = pointV.validateSpell(input)
    const b = taskV.validateSpell(input)
    const eq = a.ok === b.ok && (a.ok ? a.effectiveLength === b.effectiveLength : true)
    if (eq) same++
    else console.log(`    差异：${desc} → 点位 ${JSON.stringify(a)} / 任务 ${JSON.stringify(b)}`)
  })
  ok(`${cases.length} 组边界输入，两份实现结论完全一致`, same === cases.length)

  // 上限常量的来源也锁一下：两边都必须是 8，否则识别准确率的口径就变了
  ok('两侧 SPELL_MAX 都是 8（再长讯飞识别会明显掉准确率）',
    pointV.LIMITS.SPELL_MAX === 8 && taskV.LIMITS.SPELL_MAX === 8)
  ok('两侧 SPELL_MIN 都是 2', pointV.LIMITS.SPELL_MIN === 2 && taskV.LIMITS.SPELL_MIN === 2)

  // 前端的 utils/spell.js 也要同口径（输入框那一层先挡）
  const fe = require(path.join(CC, 'utils/spell.js'))
  ok('前端 utils/spell.js 的上下限与服务端一致',
    fe.SPELL_MIN === 2 && fe.SPELL_MAX === 8)
  ok('前端归一化结果与服务端一致（含标点的 8 字仍是 8）',
    fe.charLen(fe.normalizeSpell('明德精工，创新包容')) === 8)
}

// ============ 2. createTask：自定义咒语 ============
function testCreateTaskSource() {
  console.log('\n[2] createTask 收自定义咒语')
  const src = read('cloudfunctions/createTask/index.js')

  ok('解析了入参 spell', /event\.spell/.test(src))
  ok('留空回退点位咒语（finalSpell = customSpell || point.spell）',
    /const finalSpell = customSpell \|\| point\.spell/.test(src))
  ok('写库用的是 finalSpell，不是 point.spell',
    /\bspell:\s*finalSpell/.test(src))
  ok('写库不再直接复制点位咒语（防回潮）',
    !/\bspell:\s*point\.spell/.test(src))
  ok('保留了点位原咒语，任务卡可以说明「本来念什么」',
    /pointSpell:\s*point\.spell/.test(src))
  ok('格式校验在查库之前（纯校验不消耗一次数据库请求）',
    src.indexOf('validateSpell(customSpell)') < src.indexOf("db.collection('points')"))

  ok('标题/描述/咒语都过内容安全（都是接任务的人能看到的 UGC）',
    /for \(const item of ugc\)/.test(src) && /sec\.checkText/.test(src))
  ok('内容安全在写库之前（否则等于没闸门）',
    src.indexOf('sec.checkText') > -1 && src.indexOf('sec.checkText') < src.indexOf(".add({"))
  ok('空描述不送检（省一次安全接口配额）', /if \(!item\.content\) continue/.test(src))
  ok('降级放行有日志（便于云函数日志里回溯）', /gate\.degraded/.test(src))

  const cfg = JSON.parse(read('cloudfunctions/createTask/config.json'))
  ok('config.json 声明了 msgSecCheck 权限',
    (cfg.permissions.openapi || []).indexOf('security.msgSecCheck') > -1)
}

// ============ 3. voiceCheckin：任务完成通知 ============
function testTaskNotificationSource() {
  console.log('\n[3] 任务完成 → 通知设定者')
  const src = read('cloudfunctions/voiceCheckin/index.js')

  ok('写了一条 type=task 的通知', /type:\s*'task'/.test(src))
  ok('收件人是任务的创建者', /toOpenid:\s*task\.creatorOpenid/.test(src))
  ok('自己接自己的任务不发通知（否则会收到「自己完成了」）',
    /task\.creatorOpenid !== OPENID/.test(src))
  ok('通知带 recordId（点进去能定位到那次打卡）', /recordId:\s*addRes\._id/.test(src))
  ok('通知带 pointId / taskId', /pointId:\s*pointId/.test(src) && /taskId:\s*taskId/.test(src))

  // 关键：通知失败不能让打卡失败。整段必须包在 try/catch 里
  const idx = src.indexOf("type: 'task'")
  const before = src.slice(Math.max(0, idx - 700), idx)
  ok('写通知包在 try 里且与主流程解耦',
    before.indexOf('try {') > -1 && /catch \(e\)/.test(src.slice(idx, idx + 700)))
  ok('注释说明了「打卡已成功，不影响结果」', /不影响结果|打卡已成功/.test(src.slice(idx, idx + 700)))
  ok('任务状态更新在前，通知在后（先落状态再通知）',
    src.indexOf("status: 'completed'") < idx)
}

// ============ 4. getNotifications：透出 pointId / taskId ============
function testNotificationsSource() {
  console.log('\n[4] 消息接口透出任务字段')
  const src = read('cloudfunctions/getNotifications/index.js')
  ok('出参含 pointId', /pointId:\s*n\.pointId \|\| ''/.test(src))
  ok('出参含 taskId', /taskId:\s*n\.taskId \|\| ''/.test(src))
}

// ============ 5. getPoints：每个点位人数 ============
function testPointCountSource() {
  console.log('\n[5] getPoints 聚合人数')
  const src = read('cloudfunctions/getPoints/index.js')

  ok('有一段按 openid 去重的聚合', /group\(\{ _id: \{ p: '\$pointId', u: '\$openid' \} \}\)/.test(src))
  ok('第二段按点位汇总', /group\(\{ _id: '\$_id\.p', n: \$\.sum\(1\) \}\)/.test(src))
  ok('人数回填到出参（图钉才有得显示）', /p\.userCount = countMap\[p\._id\] \|\| 0/.test(src))
  ok('聚合失败不影响地图主流程（含 catch）',
    /统计点位打卡人数失败/.test(src) && /catch \(e\)/.test(src.slice(src.indexOf('统计点位打卡人数失败') - 900)))

  // 口径必须和 getPointUsers 一致：否则图钉数字与点开面板的数字对不上
  const start = src.indexOf('const cntRes')
  const cntBlock = src.slice(start, src.indexOf('.end()', start))
  ok('人数口径与 getPointUsers 一致（只 match matched:true，不加 type 过滤）',
    /matched: true/.test(cntBlock) && !/nonTextType/.test(cntBlock.replace(/\/\/.*$/gm, '')))

  const usersSrc = read('cloudfunctions/getPointUsers/index.js')
  ok('getPointUsers 也是同一口径（对照）', /match\(\{ pointId, matched: true \}\)/.test(usersSrc))
}

// ============ 6. buildMarkers：人数 label ============
// 与 test-feed 同一套办法：把页面 require 出来，只取配置对象，不跑生命周期
function loadIndexPage() {
  global.wx = {
    getRecorderManager: () => ({ onStart() {}, onStop() {}, onError() {}, onFrameRecorded() {} }),
    showToast() {}, showLoading() {}, hideLoading() {}, stopPullDownRefresh() {},
    getSystemInfoSync: () => ({ windowWidth: 375 }),
    getStorageSync: () => null, setStorageSync() {},
    setNavigationBarTitle() {}, setTabBarItem() {},
    createSelectorQuery: () => ({ select() { return this }, boundingClientRect() { return this }, exec() {} }),
    cloud: { callFunction: () => Promise.resolve({ result: { code: 0 } }), getTempFileURL: () => Promise.resolve({ fileList: [] }) }
  }
  global.getApp = () => ({
    globalData: {
      language: 'zh', darkMode: false, fontScale: 'md', pointsDirty: false,
      pendingPointId: '', feedDirty: false, notificationUnread: 0, userInfo: null
    },
    applyNavBar() {}, applyTabBarLang() {}, refreshNotificationBadge() {}, bindPendingInvite() {}
  })
  let captured = null
  global.Page = cfg => { captured = cfg }
  const file = path.join(CC, 'pages/index/index.js')
  delete require.cache[require.resolve(file)]
  require(file)
  const page = Object.assign({}, captured)
  page.data = JSON.parse(JSON.stringify(captured.data || {}))
  page.setData = function (patch) { Object.assign(this.data, patch) }
  page.data.lang = require(path.join(CC, 'utils/i18n.js')).zh
  return page
}

function testMarkersBehavior() {
  console.log('\n[6] 图钉 label 常显人数')

  const page = loadIndexPage()

  const points = [
    { _id: 'p0', name: '没人来过的点', longitude: 1, latitude: 1, hasVisited: false, isOfficial: true, userCount: 0 },
    { _id: 'p1', name: '文萃楼B', longitude: 2, latitude: 2, hasVisited: true, isOfficial: true, userCount: 3 },
    { _id: 'p2', name: '很久以前的点', longitude: 3, latitude: 3, hasVisited: false, isOfficial: false }
  ]
  const markers = page.buildMarkers(points, null)

  ok('0 人的点**不挂** label（满屏「0人」既没信息量又像加载失败）', markers[0].label === undefined)
  ok('有人的点挂上 label', !!markers[1].label)
  ok('label 文案带人数', markers[1].label && markers[1].label.content === '3人')
  ok('缺 userCount 字段按 0 处理，不会出现 NaN人',
    markers[2].label === undefined && markers[2].callout.content === '很久以前的点')
  ok('label 颜色跟随图钉（已点亮用金色）', markers[1].label.bgColor === '#d4a017')
  ok('label 抬到图钉上方（原点在图钉尖，负 Y）', markers[1].label.anchorY < 0)
  ok('callout 仍然只显示名称，不用来显示人数',
    markers[1].callout.content === '文萃楼B')
  ok('callout 仍是点击才显示（不遮挡地图）', markers[1].callout.display === 'BYCLICK')

  // 切换语言后 label 文案跟着走
  page.data.lang = require(path.join(CC, 'utils/i18n.js')).en
  const enMarkers = page.buildMarkers(points, null)
  ok('切英文后 label 文案跟着变', enMarkers[1].label.content === '3')
}

// ============ 7. 打卡成功后本地人数 +1 ============
function testLocalCountBump() {
  console.log('\n[7] 打卡成功后本地人数 +1')
  const src = read('pages/index/index.js')
  ok('refreshLitPoint 里对首次打卡做 +1',
    /hasVisited: true, userCount: \(p\.userCount \|\| 0\) \+ 1/.test(src))
  ok('重复打卡早退，不会把数字刷虚',
    /if \(p\.hasVisited\) return p/.test(src))
}

// ============ 7.5 面板咒语必须跟着任务走 ============
// 这是自定义咒语带来的**新风险**：面板原本无条件显示点位咒语，而带 taskId 打卡时
// 服务端只比对 task.spell。两句咒语不一致时，用户照着面板念一定被判「念错了」，
// 而且屏幕上同时存在两句咒语（提示条一句、面板一句），他会以为自己念错了。
function testShownSpell() {
  console.log('\n[7.5] 面板咒语：任务自定义咒语优先')
  const page = loadIndexPage()
  const p = { _id: 'p1', name: '文萃楼B', spell: '我爱文萃' }

  page.data.pendingTask = null
  let patch = page.spellPatch(p)
  ok('没有任务时显示点位咒语', patch.shownSpell === '我爱文萃' && patch.spellFromTask === false)

  page.data.pendingTask = { _id: 't1', pointId: 'p2', spell: '今晚谁洗碗' }
  patch = page.spellPatch(p)
  ok('任务在别的点位时不干扰本点位', patch.shownSpell === '我爱文萃' && patch.spellFromTask === false)

  page.data.pendingTask = { _id: 't1', pointId: 'p1', spell: '今晚谁洗碗' }
  patch = page.spellPatch(p)
  ok('任务自定义咒语时面板显示任务那句', patch.shownSpell === '今晚谁洗碗' && patch.spellFromTask === true)

  page.data.pendingTask = { _id: 't1', pointId: 'p1', spell: '我爱文萃' }
  patch = page.spellPatch(p)
  ok('任务咒语与点位相同时不弹多余提示', patch.spellFromTask === false)

  const wxml = read('pages/index/index.wxml')
  ok('模板改用 shownSpell，不再直读 selectedPoint.spell',
    /\{\{shownSpell\}\}/.test(wxml) && !/spellLabel\}\}\{\{selectedPoint\.spell/.test(wxml))
  ok('模板给了「任务咒语」的替换标题', /spellFromTask \? lang\.index\.spellLabelTask/.test(wxml))

  const src = read('pages/index/index.js')
  ok('录音中的提示也用 shownSpell（说的就是这句）',
    /tipRecording, \{ spell: d\.shownSpell \|\| d\.selectedPoint\.spell \}/.test(src))
  ok('待完成任务变化后会重算面板咒语',
    /else if \(cur\) \{[\s\S]{0,240}?this\.setData\(this\.spellPatch\(cur\)\)/.test(src))
  ok('任务页「去完成」带一次性任务 id 到首页',
    /wx\.setStorageSync\('pendingTaskId'/.test(read('pages/task/task.js')))
  ok('首页认这条意图，优先选中任务点位',
    /wx\.getStorageSync\('pendingTaskId'\)/.test(src) && /byId \|\| hit \|\| valid\[0\]/.test(src))
}

// ============ 8. 任务创建页：输入框与提交 ============
function testTaskCreatePage() {
  console.log('\n[8] 任务创建页')
  const wxml = read('pages/task-create/task-create.wxml')
  const src = read('pages/task-create/task-create.js')

  ok('表单里有咒语输入框', /bindinput="onSpellInput"/.test(wxml))
  ok('占位文案是动态的（选了点位就提示「留空则念xx」）',
    /placeholder="\{\{spellPlaceholder\}\}"/.test(wxml))
  ok('输入框下方有说明', /spellTip/.test(wxml))
  ok('提交时把 spell 传给云函数', /spell: spell/.test(src))
  ok('前端先按同口径长度挡一道（省得提交后才被退回）',
    /spellUtil\.charLen\(spellUtil\.normalizeSpell\(spell\)\)/.test(src))
  ok('占位文案随选中点位重算', /this\.refreshSpellPlaceholder\(\)/.test(src))
  ok('切换语言后占位文案也重算', /refreshSpellPlaceholder\(lang\)/.test(src))

  // 本地跑一遍 onSubmit：超长咒语应该被拦下、且根本不发请求
  const i18n = require(path.join(CC, 'utils/i18n.js'))
  const toasts = []
  let calls = 0
  global.wx = {
    getRecorderManager: () => ({ onStart() {}, onStop() {}, onError() {}, onFrameRecorded() {} }),
    showToast: o => toasts.push(o && o.title),
    showLoading() {}, hideLoading() {}, navigateBack() {},
    setNavigationBarTitle() {}, getStorageSync: () => null,
    cloud: { callFunction: () => { calls++; return Promise.resolve({ result: { code: 0 } }) } }
  }
  const APP = { globalData: { language: 'zh', darkMode: false, fontScale: 'md' }, applyNavBar() {} }
  global.getApp = () => APP
  let cfg2 = null
  global.Page = c => { cfg2 = c }
  const file = path.join(CC, 'pages/task-create/task-create.js')
  delete require.cache[require.resolve(file)]
  require(file)
  const page = Object.assign({}, cfg2)
  page.data = JSON.parse(JSON.stringify(cfg2.data || {}))
  page.setData = function (patch) { Object.assign(this.data, patch) }
  page.data.lang = i18n.zh
  page.data.title = '去帮我打卡'
  page.data.points = [{ _id: 'p1', name: '文萃楼B', spell: '我爱文萃' }]
  page.data.pointIndex = 0
  page.data.selectedPoint = page.data.points[0]
  page.data.spell = '一二三四五六七八九' // 9 字，超限

  page.onSubmit()
  ok('超长咒语被前端拦下', toasts.indexOf(i18n.zh.taskCreate.spellTooLong) >= 0)
  ok('被拦下时不发请求（省一次云函数调用）', calls === 0)

  toasts.length = 0
  page.data.spell = 'a'
  page.onSubmit()
  ok('过短咒语被拦下', toasts.indexOf(i18n.zh.taskCreate.spellTooShort) >= 0)

  toasts.length = 0
  page.data.spell = '今晚谁洗碗'
  page.onSubmit()
  ok('合法咒语放行并请求云函数', calls === 1)
  ok('提交后进入 submitting 态（防连点）', page.data.submitting === true)
}

// ============ 9. 语言包 ============
function testI18n() {
  console.log('\n[9] 语言包')
  const i18n = require(path.join(CC, 'utils/i18n.js'))
  ;['menuPost', 'menuTeam', 'menuInvite', 'menuMute', 'actionTask'].forEach(k => {
    ok(`notifications.${k} 中英文都有`,
      typeof i18n.zh.notifications[k] === 'string' && typeof i18n.en.notifications[k] === 'string')
  })
  ok('index.markerUsers 中英文都有',
    typeof i18n.zh.index.markerUsers === 'string' && typeof i18n.en.index.markerUsers === 'string')
  ;['labelSpell', 'spellPlaceholderDefault', 'spellPlaceholderPoint', 'spellTip', 'spellTooShort', 'spellTooLong']
    .forEach(k => {
      ok(`taskCreate.${k} 中英文都有`,
        typeof i18n.zh.taskCreate[k] === 'string' && typeof i18n.en.taskCreate[k] === 'string')
    })
  ok('「留空则念『xxx』」占位文案带 {s} 占位符',
    i18n.zh.taskCreate.spellPlaceholderPoint.indexOf('{s}') > -1)
}

async function main() {
  testSpellParity()
  testCreateTaskSource()
  testTaskNotificationSource()
  testNotificationsSource()
  testPointCountSource()
  testMarkersBehavior()
  testLocalCountBump()
  testShownSpell()
  testTaskCreatePage()
  testI18n()

  // onSubmit 里 callFunction 的 .then 是异步的，会晚于本函数返回才打印
  // 「任务发布成功…」。等一拍，保证汇总行是最后一行（否则 test-all 会把日志当结果读）。
  await new Promise(r => setTimeout(r, 20))

  console.log('\n========================================')
  console.log('任务链路：通过 ' + pass + ' 条，失败 ' + fail + ' 条' + (fail === 0 ? ' ✅' : ' ❌'))
  if (fail > 0) process.exit(1)
}

main()
