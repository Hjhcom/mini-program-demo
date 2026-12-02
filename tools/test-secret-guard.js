// tools/test-secret-guard.js —— F-36 凭证安全：环境变量读取 + 签名 + 全仓明文密钥扫描
// 用法（仓库根目录）： node tools/test-secret-guard.js
//
// 为什么必须测：
//   · 凭证写成空串去签名不会抛错，只会得到一句含糊的 401 —— 必须能提前报出「缺哪个」；
//   · 签名错一个字符、日期格式差一点（RFC1123 vs ISO），讯飞同样只回 401，本地无从察觉；
//   · 明文密钥是**一次性伤害**：提交一次就进了 git 历史，删代码擦不掉，只能吊销重办。
//     所以这里除了测函数，还要扫全仓 —— 让「下次再贴密钥」在跑测试时就红。
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')

const ROOT = path.join(__dirname, '..')
const auth = require(path.join(ROOT, 'code', 'code', 'cloudfunctions', 'voiceCheckin', 'lib', 'auth.js'))

let pass = 0
let fail = 0

function eq(actual, expected, title) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) {
    pass++
    console.log('  ✅ ' + title)
  } else {
    fail++
    console.log('  ❌ ' + title + '  期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual))
  }
}

function ok(cond, title) {
  if (cond) {
    pass++
    console.log('  ✅ ' + title)
  } else {
    fail++
    console.log('  ❌ ' + title)
  }
}

// ============================================================
// 一、readCreds：缺失项必须点得出名字
// ============================================================
console.log('\n【readCreds】')

const FULL = { XF_APPID: 'appid123', XF_API_KEY: 'key456', XF_API_SECRET: 'secret789' }

eq(auth.readCreds(FULL).ok, true, '三个键齐全 → ok')
eq(auth.readCreds(FULL).missing, [], '齐全时缺失列表为空')
eq(auth.readCreds(FULL).key, 'key456', 'key 按名字取到')

const empty = auth.readCreds({})
eq(empty.ok, false, '空对象 → 不可用')
eq(empty.missing, ['XF_APPID', 'XF_API_KEY', 'XF_API_SECRET'], '空对象列出全部三个缺失项')
eq(auth.readCreds(undefined).ok, false, '传 undefined 不炸，按缺失处理')
eq(auth.readCreds(null).ok, false, '传 null 不炸，按缺失处理')

eq(auth.readCreds({ XF_APPID: 'a', XF_API_KEY: 'b' }).missing, ['XF_API_SECRET'], '只缺 secret 时精确报出 secret')
eq(auth.readCreds({ XF_API_KEY: 'b', XF_API_SECRET: 'c' }).missing, ['XF_APPID'], '只缺 appid 时精确报出 appid')

// 空白串是「配了但没填」，等价于没配 —— 不 trim 的话会拿 ' ' 去签名，401 且查不出原因
eq(auth.readCreds({ XF_APPID: '   ', XF_API_KEY: 'b', XF_API_SECRET: 'c' }).ok, false, '全空格不算已配置')
eq(auth.readCreds({ XF_APPID: ' a ', XF_API_KEY: ' b ', XF_API_SECRET: ' c ' }).appid, 'a', '值两侧空格被 trim')
eq(auth.readCreds({ XF_APPID: 123 }).ok, false, '非字符串（数字）不认，按缺失处理')

// ============================================================
// 二、sign / signatureOrigin：与讯飞要求逐字对齐
// ============================================================
console.log('\n【签名】')

const DATE = 'Mon, 21 Sep 2026 10:00:00 GMT'
const origin = auth.signatureOrigin(DATE, 'iat-api.xfyun.cn')
eq(
  origin,
  'host: iat-api.xfyun.cn\ndate: Mon, 21 Sep 2026 10:00:00 GMT\nGET /v2/iat HTTP/1.1',
  '签名原文三行、行尾 \\n 分隔、末行不带 \\n'
)
eq(auth.signatureOrigin(DATE).indexOf('iat-api.xfyun.cn'), 6, '不传 host 时回落到默认域名')

const sig = auth.sign('secret789', DATE, 'iat-api.xfyun.cn')
// 独立复算一遍：表达式在测试里重写，不调用被测函数，避免「自己验证自己」
const expectSig = crypto.createHmac('sha256', 'secret789')
  .update('host: iat-api.xfyun.cn\ndate: ' + DATE + '\nGET /v2/iat HTTP/1.1')
  .digest('base64')
eq(sig, expectSig, 'HMAC-SHA256 结果与独立复算一致')
eq(sig.slice(-1), '=', 'base64 填充位正常（长度 ' + sig.length + '）')
eq(sig.length, 44, 'sha256 的 base64 固定 44 字符')

ok(auth.sign('other', DATE, 'iat-api.xfyun.cn') !== sig, '换 secret 签名必变')
ok(auth.sign('secret789', 'Tue, 22 Sep 2026 10:00:00 GMT', 'iat-api.xfyun.cn') !== sig, '换日期签名必变')
ok(auth.sign('secret789', DATE, 'other.host') !== sig, '换 host 签名必变')
eq(auth.sign('secret789', DATE, 'iat-api.xfyun.cn'), sig, '同输入签名稳定（可复现）')

// ============================================================
// 三、buildAuthUrl：参数能还原
// ============================================================
console.log('\n【鉴权 URL】')

const url = auth.buildAuthUrl({ appid: 'a', key: 'mykey', secret: 'mysecret' }, DATE)
ok(url.indexOf('wss://iat-api.xfyun.cn/v2/iat?') === 0, '地址前缀是 wss 的 iat 接口')
ok(url.indexOf('&date=' + encodeURIComponent(DATE)) > 0, 'date 参数已 URL 编码')
ok(url.indexOf('&host=iat-api.xfyun.cn') > 0, 'host 参数存在')
ok(url.indexOf(' ') < 0, '整条 URL 不含裸空格（否则 wss 连接会断）')

const authParam = url.split('authorization=')[1].split('&')[0]
const decoded = Buffer.from(decodeURIComponent(authParam), 'base64').toString()
ok(decoded.indexOf('api_key="mykey"') === 0, '解出的 authorization 以 api_key 开头')
ok(decoded.indexOf('algorithm="hmac-sha256"') > 0, '算法声明为 hmac-sha256')
ok(decoded.indexOf('headers="host date request-line"') > 0, 'headers 声明与讯飞要求一致')
ok(decoded.indexOf('signature="' + auth.sign('mysecret', DATE) + '"') > 0, 'base64 里的 signature 与 sign() 一致')

// 默认 date 走 Date#toUTCString()：必须是 RFC1123，不是 ISO
const nowUrl = auth.buildAuthUrl({ appid: 'a', key: 'mykey', secret: 'mysecret' })
const nowDate = decodeURIComponent(nowUrl.split('&date=')[1].split('&')[0])
ok(/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(nowDate), '默认日期是 RFC1123 格式（' + nowDate + '）')
// ISO（2026-12-02T08:24:37Z）能被讯飞拒掉，用形状判断而不是找字母 T（GMT 自带 T）
ok(!/^\d{4}-\d{2}-\d{2}T/.test(nowDate), '默认日期不是 ISO 格式')

// ============================================================
// 四、全仓明文密钥扫描（真正的防线）
// ============================================================
console.log('\n【全仓扫描】')

// 扫描的是「会被提交的源码」，不是整个磁盘
const SCAN_DIRS = ['code/code/cloudfunctions', 'code/code/utils', 'code/code/pages', 'tools']
const SCAN_FILES = ['code/code/app.js', 'code/code/app.json']
const SKIP_DIRS = ['node_modules', 'miniprogram_npm', '.preview', '.git']

function walk(dir, out) {
  let entries = []
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch (e) {
    return out
  }
  entries.forEach(en => {
    const full = path.join(dir, en.name)
    if (en.isDirectory()) {
      if (SKIP_DIRS.indexOf(en.name) >= 0) return
      walk(full, out)
    } else if (/\.(js|json|wxml|wxss)$/.test(en.name)) {
      out.push(full)
    }
  })
  return out
}

const files = []
SCAN_DIRS.forEach(d => walk(path.join(ROOT, d), files))
SCAN_FILES.forEach(f => {
  const p = path.join(ROOT, f)
  if (fs.existsSync(p)) files.push(p)
})

ok(files.length > 100, '扫到 ' + files.length + ' 个源码文件（少于 100 说明扫错目录了）')

// 规则 1：32 位以上纯十六进制字面量（APIKey / Secret 的典型形态）
// 规则 2：变量名带 key/secret/token/password 且赋了长度 ≥ 12 的字符串字面量
// 规则 3：讯飞三个环境变量被写成字面量（F-36 之前的老写法）
const RULES = [
  { name: 'hex-literal', re: /['"][0-9a-fA-F]{32,}['"]/g },
  { name: 'named-secret', re: /(?:api_?key|app_?key|access_?key|api_?secret|secret_?key|password|passwd|token)\s*[:=]\s*['"][^'"\n]{12,}['"]/gi },
  { name: 'xf-literal', re: /XF_(?:APPID|API_KEY|API_SECRET)\s*=\s*['"][^'"\n]+['"]/g }
]

function scan(text, rules) {
  const hits = []
  ;(rules || RULES).forEach(rule => {
    const re = new RegExp(rule.re.source, rule.re.flags)
    let m
    while ((m = re.exec(text)) !== null) {
      hits.push({ rule: rule.name, text: m[0].slice(0, 60) })
    }
  })
  return hits
}

// 先自测扫描器本身：规则写成永远不会命中，等于没写。
// 注意这些假值必须**拼**出来，不能在源码里写成「变量名 = 字面量」，
// 否则扫描器会把自己抓走（第一版就踩了）。
const FAKE_NAME = 'apiSecret'
const FAKE_VAL = 'abcdefghijklmn'
ok(scan('const k = ' + JSON.stringify('a'.repeat(32))).length === 1, '扫描器能抓到 32 位十六进制字面量')
ok(scan('const ' + FAKE_NAME + ' = "' + FAKE_VAL + '"').filter(h => h.rule === 'named-secret').length === 1, '扫描器能抓到 named-secret 赋值')
ok(scan('const safe = process.env.XF_API_KEY').length === 0, '读 process.env 不误报')
ok(scan('const empty = ' + "''").length === 0, '空串不误报')
ok(scan('// 注释里提一句 api_key 不影响').length === 0, '纯文字不误报')

const findings = []
files.forEach(f => {
  const rel = path.relative(ROOT, f).split(path.sep).join('/')
  const text = fs.readFileSync(f, 'utf8')
  scan(text).forEach(h => findings.push({ file: rel, ...h }))
})

findings.forEach(h => console.log('     ⚠️ ' + h.file + '  [' + h.rule + '] ' + h.text))
eq(findings.length, 0, '源码里没有明文密钥（命中 ' + findings.length + ' 处）')

// 文档单独扫：只查 32 位十六进制（散文里不会出现，误报率接近 0）。
// 为什么要扫文档 —— 把密钥贴进 README「记录一下」是真实存在的泄露方式，
// 而 named-secret 这类规则在中文散文里会大量误报，所以文档只上最硬的一条。
const HEX_ONLY = RULES.filter(r => r.name === 'hex-literal')
const docFindings = []
;['README.md', 'PROJECT_LOG.md'].forEach(name => {
  const p = path.join(ROOT, name)
  if (!fs.existsSync(p)) return
  scan(fs.readFileSync(p, 'utf8'), HEX_ONLY).forEach(h => docFindings.push({ file: name, ...h }))
})
docFindings.forEach(h => console.log('     ⚠️ ' + h.file + '  [' + h.rule + '] ' + h.text))
eq(docFindings.length, 0, 'README / 项目日志里没有 32 位十六进制串（命中 ' + docFindings.length + ' 处）')

// 再钉一次具体文件：voiceCheckin 必须只读环境变量、不留默认值
const vc = fs.readFileSync(
  path.join(ROOT, 'code', 'code', 'cloudfunctions', 'voiceCheckin', 'index.js'), 'utf8'
)
ok(vc.indexOf('readCreds(process.env)') > 0, 'voiceCheckin 从 process.env 读凭证')
ok(!/XF_API_KEY\s*=\s*'/.test(vc), 'voiceCheckin 里没有 XF_API_KEY 字面量')
ok(!/XF_API_SECRET\s*=\s*'/.test(vc), 'voiceCheckin 里没有 XF_API_SECRET 字面量')
ok(!/6b3af9a7|bdb886586f54fa8500e9e29933065a28|OTUxNzYyMmJmYTJmYmQxODA1YjAwOGM1/.test(vc), '旧的泄露凭证已从代码中彻底移除')
ok(vc.indexOf('xf_not_configured') > 0, '缺凭证时返回专用 errCode，前端可给本地化提示')
ok(vc.indexOf('XF_MISSING') > 0 && vc.indexOf('XF_MISSING') < vc.indexOf('downloadFile'), '凭证检查早于下载录音（不白发一次下载）')

// 前端要有对应文案，否则用户看到的是「加载失败」这种废话
const i18n = require(path.join(ROOT, 'code', 'code', 'utils', 'i18n.js'))
ok(!!i18n.zh.index.checkinNotConfigured, '中文有 checkinNotConfigured 文案')
ok(!!i18n.en.index.checkinNotConfigured, '英文有 checkinNotConfigured 文案')
ok(i18n.zh.index.checkinNotConfigured !== i18n.en.index.checkinNotConfigured, '中英文案不是同一份拷贝')

console.log('\n结果：' + (fail === 0 ? '全部通过 ✅' : '存在失败 ❌') + '  ' + pass + ' 通过 / ' + fail + ' 失败')
process.exit(fail === 0 ? 0 : 1)
