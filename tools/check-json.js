// 严格 UTF-8 解析全部页面 json，报告非法 JSON 与原始标题
const fs = require('fs')
const path = require('path')
const ROOT = path.join(__dirname, '..', 'code', 'code')
const pagesDir = path.join(ROOT, 'pages')

function walk(dir) {
  let out = []
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    const st = fs.statSync(full)
    if (st.isDirectory()) out = out.concat(walk(full))
    else if (full.endsWith('.json')) out.push(full)
  }
  return out
}

let bad = 0
const lines = []
for (const f of walk(pagesDir)) {
  const rel = path.relative(ROOT, f)
  const raw = fs.readFileSync(f, 'utf8')
  try {
    const obj = JSON.parse(raw)
    lines.push(`OK   ${rel}  title=${obj.navigationBarTitleText || '(无)'}`)
  } catch (e) {
    bad++
    lines.push(`FAIL ${rel}  -> ${e.message}`)
    // 输出原始字节片段辅助定位
    lines.push('   raw: ' + JSON.stringify(raw.slice(0, 200)))
  }
}
// 顶层 app.json / sitemap.json
for (const top of ['app.json', 'sitemap.json']) {
  const f = path.join(ROOT, top)
  try {
    JSON.parse(fs.readFileSync(f, 'utf8'))
    lines.push(`OK   ${top}`)
  } catch (e) {
    bad++
    lines.push(`FAIL ${top} -> ${e.message}`)
  }
}
// 云函数 config.json：语法 + 触发器结构。
// 这一块以前完全没检查 —— 语法错误要等部署时才报，触发器漏配则是**静默失败**：
// sendDailyReminder 就曾经只有 permissions 没有 triggers，逻辑写得再对也永远不会被定时调用。
const cfDir = path.join(ROOT, 'cloudfunctions')
const triggerOwners = []
for (const fn of fs.readdirSync(cfDir)) {
  const f = path.join(cfDir, fn, 'config.json')
  if (!fs.existsSync(f)) continue
  const rel = `cloudfunctions/${fn}/config.json`
  try {
    const obj = JSON.parse(fs.readFileSync(f, 'utf8'))
    if (obj.triggers !== undefined) {
      if (!Array.isArray(obj.triggers)) throw new Error('triggers 必须是数组')
      for (const t of obj.triggers) {
        if (!t || !t.name || !t.type || !t.config) throw new Error('触发器缺 name/type/config')
        // 云开发 timer 用的是 7 段 cron：秒 分 时 日 月 周 年
        if (t.type === 'timer' && String(t.config).trim().split(/\s+/).length !== 7) {
          throw new Error(`timer cron 必须 7 段（秒 分 时 日 月 周 年），当前 "${t.config}"`)
        }
      }
      triggerOwners.push(fn)
      lines.push(`OK   ${rel}  triggers=${obj.triggers.map(t => t.name).join(',')}`)
    } else {
      lines.push(`OK   ${rel}`)
    }
  } catch (e) {
    bad++
    lines.push(`FAIL ${rel} -> ${e.message}`)
  }
}
// 依赖定时执行的云函数必须真的配了触发器，漏了就等于功能不存在
for (const fn of ['cleanVoice', 'sendDailyReminder']) {
  if (triggerOwners.indexOf(fn) < 0) {
    bad++
    lines.push(`FAIL ${fn} 缺少 timer 触发器（功能会静默失效）`)
  }
}

lines.unshift(`非法 JSON 数量 = ${bad}`)
console.log(lines.join('\n'))
