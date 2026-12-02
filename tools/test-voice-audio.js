// tools/test-voice-audio.js —— F-24 讯飞 IAT 音频预处理的本地单元测试
// 用法（仓库根目录）： node tools/test-voice-audio.js
//
// 为什么必须测：wav 头是否被剥干净、分片是否守恒、超时是否够用，
// 都只会在真机打卡时表现为「识别成乱码 / 一直转圈」，本地不测很难定位。
const path = require('path')
const A = require(path.join(
  __dirname, '..', 'code', 'code', 'cloudfunctions', 'voiceCheckin', 'lib', 'audio.js'
))

let pass = 0
let fail = 0

function eq(actual, expected, title) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (ok) pass++
  else {
    fail++
    console.log('  ❌ ' + title + '  期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual))
  }
}

function ok(cond, title) {
  if (cond) pass++
  else {
    fail++
    console.log('  ❌ ' + title)
  }
}

// 构造标准 44 字节 wav 头（16k / 16bit / 单声道）
function makeWav(pcm) {
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii')
  h.writeUInt32LE(36 + pcm.length, 4)
  h.write('WAVE', 8, 'ascii')
  h.write('fmt ', 12, 'ascii')
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)       // PCM
  h.writeUInt16LE(1, 22)       // 单声道
  h.writeUInt32LE(16000, 24)   // 采样率
  h.writeUInt32LE(32000, 28)   // 字节率
  h.writeUInt16LE(2, 32)       // 块对齐
  h.writeUInt16LE(16, 34)      // 位深
  h.write('data', 36, 'ascii')
  h.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([h, pcm])
}

// 在 fmt 与 data 之间插一个 LIST chunk：验证不能无脑 slice(44)
function makeWavWithList(pcm) {
  const head = Buffer.alloc(12)
  head.write('RIFF', 0, 'ascii')
  head.write('WAVE', 8, 'ascii')
  const fmt = Buffer.alloc(24)
  fmt.write('fmt ', 0, 'ascii')
  fmt.writeUInt32LE(16, 4)
  fmt.writeUInt16LE(1, 8)
  fmt.writeUInt16LE(1, 10)
  fmt.writeUInt32LE(16000, 12)
  fmt.writeUInt32LE(32000, 16)
  fmt.writeUInt16LE(2, 20)
  fmt.writeUInt16LE(16, 22)
  const list = Buffer.alloc(12)
  list.write('LIST', 0, 'ascii')
  list.writeUInt32LE(4, 4)
  list.write('INFO', 8, 'ascii')
  const data = Buffer.alloc(8)
  data.write('data', 0, 'ascii')
  data.writeUInt32LE(pcm.length, 4)
  const body = Buffer.concat([fmt, list, data, pcm])
  head.writeUInt32LE(4 + body.length, 4)
  return Buffer.concat([head, body])
}

const pcm = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])

// ===== 1. extractPcm：剥 WAV 头 =====
eq(Array.from(A.extractPcm(makeWav(pcm))), Array.from(pcm), '标准 44 字节头被正确剥离')
eq(Array.from(A.extractPcm(makeWavWithList(pcm))), Array.from(pcm), '带 LIST chunk 的 wav 也能找到 data 段')
eq(Array.from(A.extractPcm(pcm)), Array.from(pcm), '非 wav（裸 PCM）原样返回')
eq(A.extractPcm(makeWav(Buffer.alloc(0))).length, 0, '静音 wav（仅文件头）返回空 PCM')
eq(A.extractPcm(Buffer.alloc(0)).length, 0, '空 Buffer 返回空')
eq(Array.from(A.extractPcm(Buffer.from([1, 2, 3]))), [1, 2, 3], '超短 Buffer 原样返回')
eq(A.extractPcm(null).length, 0, '非 Buffer 输入返回空')
eq(A.extractPcm('RIFF').length, 0, '字符串输入返回空')

// ===== 2. buildFrames：按 1280B 分片且字节守恒 =====
eq(A.FRAME_SIZE, 1280, '每帧 1280 字节（40ms 音频）')
eq(A.FRAME_INTERVAL_MS, 40, '发包间隔 40ms')
const big = Buffer.alloc(2560, 7)
const frames2 = A.buildFrames(big)
eq(frames2.length, 2, '2560 字节切成 2 帧')
eq(frames2.map(f => f.length), [1280, 1280], '每帧长度正确')
eq(Buffer.concat(frames2).length, big.length, '分片后字节数守恒')
eq(Buffer.concat(A.buildFrames(big)).equals(big), true, '分片内容与原 PCM 完全一致')
const one = A.buildFrames(Buffer.alloc(0))
eq(one.length, 1, '空音频仍返回 1 帧（保证首帧+末帧流程能走完）')
eq(one[0].length, 0, '空音频那一帧是空的')
eq(A.buildFrames(big, 100).length, 26, '自定义帧大小生效')
eq(A.buildFrames(big, 0).length, 2, '非法帧大小回退到默认 1280')
const odd = A.buildFrames(Buffer.alloc(1281, 3))
eq(odd.map(f => f.length), [1280, 1], '非整数倍长度时最后一帧正确')

// ===== 3. recognizeTimeoutMs：自适应且有上下限 =====
eq(A.recognizeTimeoutMs(0), 12000, '0 帧兜底 12s')
eq(A.recognizeTimeoutMs(250), 16000, '10 秒音频（250 帧）给 16s')
eq(A.recognizeTimeoutMs(1000), 20000, '超长音频封顶 20s（云函数默认超时）')
eq(A.recognizeTimeoutMs(-5), 12000, '负数帧数按 0 处理')
eq(A.recognizeTimeoutMs(NaN), 12000, 'NaN 帧数按 0 处理')
ok(A.recognizeTimeoutMs(250) >= 250 * 40, '超时一定覆盖完整发包耗时')

console.log('  讯飞音频：通过 ' + pass + ' 项，失败 ' + fail + ' 项')
if (fail > 0) process.exit(1)
