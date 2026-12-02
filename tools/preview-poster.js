// tools/preview-poster.js —— 把 poster.js 的 canvas 绘制调用录成 SVG，用于在电脑上检查版式
// 用法（仓库根目录）：
//   node tools/preview-poster.js        # 中文版 → tools/.preview/poster.svg
//   node tools/preview-poster.js en     # 英文版 → tools/.preview/poster-en.svg
//   再用浏览器打开该 SVG 即可看到「canvas 真正会画出来的样子」。
//
// 为什么需要它：canvas 只有真机才渲染，改一行坐标要重新编译上传才能看到效果。
// 这个脚本 mock 了 ctx（把 fillRect/path/fillText 翻译成 SVG），跑的是**真实的 poster.js**，
// 所以坐标、字号、文案与真机一致，只是没有字体渲染差异与阴影。
const fs = require('fs')
const path = require('path')

const W = 300
const H = 484
const SCALE = 2

let defs = []
let body = []
let gradId = 0

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function fontParts(font) {
  const f = String(font || '10px sans-serif')
  const bold = /bold|600|700/.test(f)
  const size = parseFloat((f.match(/([\d.]+)px/) || [0, 10])[1])
  return { bold, size }
}

function makeGradient(kind, a) {
  const id = 'g' + (++gradId)
  const stops = []
  return {
    id,
    addColorStop(off, color) { stops.push({ off, color }) },
    render() {
      const tag = kind === 'radial'
        ? `<radialGradient id="${id}" cx="${a[0]}" cy="${a[1]}" r="${a[2]}" gradientUnits="userSpaceOnUse">`
        : `<linearGradient id="${id}" x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}" gradientUnits="userSpaceOnUse">`
      return tag + stops.map(s => `<stop offset="${s.off}" stop-color="${s.color}"/>`).join('') +
        (kind === 'radial' ? '</radialGradient>' : '</linearGradient>')
    }
  }
}

function makeCtx() {
  const st = { fill: '#000', stroke: '#000', font: '10px sans-serif', align: 'left', alpha: 1, lw: 1 }
  const stack = []
  let cur = null // { d: [], x, y }
  const ctx = {
    get fillStyle() { return st.fill },
    set fillStyle(v) { st.fill = v },
    get strokeStyle() { return st.stroke },
    set strokeStyle(v) { st.stroke = v },
    get font() { return st.font },
    set font(v) { st.font = v },
    get textAlign() { return st.align },
    set textAlign(v) { st.align = v },
    get lineWidth() { return st.lw },
    set lineWidth(v) { st.lw = v },
    get globalAlpha() { return st.alpha },
    set globalAlpha(v) { st.alpha = v },
    textBaseline: 'alphabetic',
    createLinearGradient: (x0, y0, x1, y1) => makeGradient('linear', [x0, y0, x1, y1]),
    createRadialGradient: (x, y, r0, x2, y2, r) => makeGradient('radial', [x2, y2, r]),
    save: () => { stack.push(Object.assign({}, st)); cur && cur.stackGuard++ },
    restore: () => { const s = stack.pop(); if (s) Object.assign(st, s) },
    fillRect: (x, y, w, h) => {
      const f = paint(st.fill, st.alpha)
      body.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`)
    },
    beginPath: () => { cur = { d: [], stackGuard: 0 } },
    moveTo: (x, y) => { if (!cur) cur = { d: [], stackGuard: 0 }; cur.d.push(`M${x} ${y}`); cur.x = x; cur.y = y },
    lineTo: (x, y) => { cur.d.push(`L${x} ${y}`); cur.x = x; cur.y = y },
    arc: (cx, cy, r, a0, a1) => {
      const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0
      cur.d.push(`M${cx - r} ${cy} A${r} ${r} 0 ${large} 1 ${cx + r} ${cy} A${r} ${r} 0 ${large} 1 ${cx - r} ${cy}`)
      cur.x = cx - r; cur.y = cy
    },
    arcTo: (x1, y1, x2, y2, r) => {
      const x0 = cur.x, y0 = cur.y
      const d1 = Math.hypot(x0 - x1, y0 - y1) || 1
      const d2 = Math.hypot(x2 - x1, y2 - y1) || 1
      const t = Math.min(r, d1 / 2, d2 / 2)
      const t1 = [x1 + (x0 - x1) / d1 * t, y1 + (y0 - y1) / d1 * t]
      const t2 = [x1 + (x2 - x1) / d2 * t, y1 + (y2 - y1) / d2 * t]
      cur.d.push(`L${t1[0]} ${t1[1]} Q${x1} ${y1} ${t2[0]} ${t2[1]}`)
      cur.x = t2[0]; cur.y = t2[1]
    },
    closePath: () => cur.d.push('Z'),
    fill: () => {
      if (cur && cur.d.length) body.push(`<path d="${cur.d.join(' ')}" fill="${paint(st.fill, st.alpha)}"/>`)
    },
    stroke: () => {
      if (cur && cur.d.length) body.push(`<path d="${cur.d.join(' ')}" fill="none" stroke="${paint(st.stroke, st.alpha)}" stroke-width="${st.lw}"/>`)
    },
    clip: () => { /* 预览里忽略裁切，靠坐标自查 */ },
    setLineDash: (arr) => { ctx._dash = arr },
    fillText: (t, x, y) => {
      const { bold, size } = fontParts(st.font)
      const anchor = st.align === 'center' ? 'middle' : st.align === 'right' ? 'end' : 'start'
      const c = typeof st.fill === 'string' && /^#|rgba?\(/.test(st.fill) ? st.fill : '#000'
      body.push(`<text x="${x}" y="${y}" fill="${paint(st.fill, st.alpha)}" font-family="Microsoft YaHei, sans-serif" font-size="${size}" font-weight="${bold ? 700 : 400}" text-anchor="${anchor}">${esc(t)}</text>`)
      void c
    },
    measureText: t => {
      const { size } = fontParts(st.font)
      let w = 0
      for (const ch of String(t)) w += (/[\u4e00-\u9fa5]/.test(ch) ? 1 : 0.55) * size
      return { width: w }
    }
  }
  return ctx
}

function paint(v, alpha) {
  if (v && typeof v === 'object' && v.render) {
    defs.push(v.render())
    return `url(#${v.id})`
  }
  if (alpha < 1 && typeof v === 'string' && v[0] === '#') {
    const n = parseInt(v.slice(1), 16)
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
  }
  return v
}

// ---- mock 小程序环境 ----
const BADGES = [
  { id: 'first', icon: '🌱', got: true },
  { id: 'lark', icon: '🐦', got: true },
  { id: 'marathon', icon: '🏃', got: true },
  { id: 'explorer', icon: '🧭', got: true },
  { id: 'perfect', icon: '💯', got: true },
  { id: 'nightOwl', icon: '🦉', got: false },
  { id: 'taskMaster', icon: '🤝', got: false },
  { id: 'taskPublisher', icon: '📣', got: false }
]
const APP = { globalData: { userInfo: { nickname: '黄景煌', source: 'wechat' }, language: 'zh', darkMode: false }, applyNavBar() {} }
global.getApp = () => APP
global.wx = {
  cloud: { init() {}, callFunction: () => Promise.resolve({ result: { code: 0, streak: { current: 7, max: 12 }, stats: { successTimes: 23, pointCount: 9, maxSimilarity: 96.4 }, badges: BADGES } }) },
  setNavigationBarTitle() {},
  getWindowInfo: () => ({ pixelRatio: 2 })
}
let cfg = null
global.Page = c => { cfg = c }
require(path.join(__dirname, '..', 'code', 'code', 'pages', 'poster', 'poster.js'))

const inst = Object.create(cfg)
inst.data = JSON.parse(JSON.stringify(cfg.data))
inst.setData = function (patch, cb) {
  Object.keys(patch).forEach(k => {
    this.data[k] = patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k])
      ? Object.assign({}, this.data[k], patch[k]) : patch[k]
  })
  if (cb) cb()
}

const lang = process.argv[2] === 'en' ? require(path.join(__dirname, '..', 'code', 'code', 'utils', 'i18n.js')).en : require(path.join(__dirname, '..', 'code', 'code', 'utils', 'i18n.js')).zh
inst.data.lang = lang
inst.data.nickname = process.argv[2] === 'en' ? 'Jing Huang' : '黄景煌'
inst.data.dateText = '2026.12.02'
inst.data.stats = { times: 23, streak: 7, streakMax: 12, points: 9, sim: 96, badges: 5, total: 8 }
inst.data.badgeList = BADGES.map(b => ({ icon: b.icon, got: b.got }))

const ctx = makeCtx()
inst.paint(ctx)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * SCALE}" height="${H * SCALE}" viewBox="0 0 ${W} ${H}">
<defs>${defs.join('')}</defs>${body.join('\n')}</svg>`

const outDir = path.join(__dirname, '.preview')
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir)
const out = path.join(outDir, process.argv[2] === 'en' ? 'poster-en.svg' : 'poster.svg')
fs.writeFileSync(out, svg)
console.log('written', out, (svg.length / 1024).toFixed(1) + 'KB', 'ops', body.length)
