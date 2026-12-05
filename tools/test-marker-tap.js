// tools/test-marker-tap.js —— F-53 地图图钉「点不动」
//
// 用户反馈的原话是「要连点两三次才响应」。把它拆开是四个独立成因，
// 每个都能单独修、也都能单独再犯，所以逐条钉住：
//   ① 点击热区太小（30px ≈ 2mm）        → marker 宽高
//   ② 浮层吃掉触摸（图例 / 进度条）      → pointer-events: none
//   ③ 全量重绘 markers 吞掉下一次点击    → 同点短路
//   ④ 点空了屏幕上毫无反馈               → 震动 + 越界兜底
// 这些全是「不报错、也不白屏」的静默缺陷，只能靠断言守。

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

const JS = read('code/code/pages/index/index.js')
const WXSS = read('code/code/pages/index/index.wxss')
const WXML = read('code/code/pages/index/index.wxml')

console.log('\n【1】点击热区')
const size = JS.match(/width:\s*(\d+),\s*\n\s*height:\s*(\d+),/)
ok(size, 'markers 里能读到图标宽高')
eq(size && Number(size[1]), 44, '图钉宽度 44px（30/40px 时手指落点稍偏就落空）')
eq(size && Number(size[2]), 44, '图钉高度与宽度一致（避免宽扁热区）')

console.log('\n【1.1】人数 label 不能压在图标上（F-55）')
// label 是原生绘制的纯文本，不响应任何点击。它一压到图标头上，
// 用户点「数字」就等于点空气 —— 而且只有挂了数字的图钉会这样。
const anchor = JS.match(/anchorY:\s*(-?\d+)/)
ok(anchor, '能读到 label 的 anchorY')
const iconH = size ? Number(size[2]) : 44
const LABEL_H = 20 // 10px 字号 + 3px padding×2 ≈ 20px
const gap = anchor ? -Number(anchor[1]) - iconH - LABEL_H : -1
ok(gap >= 4, 'label 底边与图标顶部之间至少留 4px 空隙（实际 ' + gap + 'px）')
ok(/anchorX:\s*-?\d+/.test(JS), 'label 横向有锚点偏移（不歪在图钉一侧）')
ok(/bindcallouttap="onMarkerTap"/.test(WXML), '点气泡也能选中（callout 是地图原生气泡，有独立事件）')

console.log('\n【2】地图上的纯展示浮层不能吃触摸')
const legend = WXSS.match(/\.legend\s*\{[^}]*\}/)
ok(legend, '找到 .legend 规则')
ok(legend && /pointer-events:\s*none/.test(legend[0]), '.legend 有 pointer-events: none')
const prog = WXSS.match(/\.lit-progress\s*\{[^}]*\}/)
ok(prog, '找到 .lit-progress 规则')
ok(prog && /pointer-events:\s*none/.test(prog[0]), '.lit-progress 有 pointer-events: none')
// 「回到我的位置」是真按钮，必须仍然可点 —— 别顺手把它也关掉
const tool = WXSS.match(/\.map-tool\s*\{[^}]*\}/)
ok(tool && !/pointer-events:\s*none/.test(tool[0]), '.map-tool（回到我的位置）仍可点击，没被误伤')

console.log('\n【3】点同一个点不重建 markers')
const sel = JS.match(/selectPointAt: function \(index\) \{([\s\S]*?)\n  \},/)
ok(sel, '找到 selectPointAt')
ok(sel && /selectedPoint\._id === p\._id\) return/.test(sel[1]), '已选中的点直接返回，不重绘')

console.log('\n【4】点空了要有反馈，不能静默')
const tap = JS.match(/onMarkerTap: function \(e\) \{([\s\S]*?)\n  \},/)
ok(tap, '找到 onMarkerTap')
ok(tap && /this\.vibrate\('light'\)/.test(tap[1]), '点击立刻轻震动（命中即反馈）')
ok(tap && /Number\(raw\)/.test(tap[1]), 'markerId 先 Number 再校验（有的基础库给字符串）')
ok(tap && /isFinite\(id\)/.test(tap[1]), '非数字 markerId 不会算出 NaN 下标')
ok(tap && /!this\.data\.points\[index\]/.test(tap[1]), '下标越界有分支处理')
ok(tap && /findIndex/.test(tap[1]), '越界时按坐标反查点位兜底')

console.log('\n【5】防回退守卫')
ok(!/selectPointAt\(e\.detail\.markerId - 1\)/.test(JS), '不能再退回「一行 markerId-1」的老写法')
ok(/bindmarkertap="onMarkerTap"/.test(WXML), '地图仍然绑着 markertap')
ok(/\.map-fog\s*\{[^}]*pointer-events:\s*none/.test(WXSS), '迷雾层依然事件穿透（别为了修点击把它改回来，雾会挡住整张图）')

console.log('\n--------------------------------')
if (fail === 0) console.log('全部通过 ✅  共 ' + pass + ' 条')
else console.log('存在失败 ❌  ' + pass + ' 通过 / ' + fail + ' 失败')
process.exit(fail === 0 ? 0 : 1)
