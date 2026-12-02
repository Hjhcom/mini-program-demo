// cloudfunctions/voiceCheckin/lib/audio.js —— 讯飞 IAT 音频预处理（纯函数，可本地单测）
//
// 修正三个问题：
//  1) 小程序 RecorderManager 输出的是带 44 字节头的 wav，而讯飞 audio/L16 要裸 PCM。
//     原实现把整个 wav（含文件头）切成 8000B 的块发出去，首帧里混进了 RIFF 头，
//     且后续帧不再是合法 wav 分片。这里按 RIFF chunk 结构定位 'data' 段，返回裸 PCM。
//  2) 官方建议「每 40ms 发 1280 字节」（16k / 16bit / 单声道 = 32000B/s）。
//     原实现在 ws.on('open') 里 forEach 一次性全发，间隔过短会被引擎判为发包异常。
//  3) 自适应超时，避免讯飞断连 / 不回 status:2 时 Promise 永不 settle，
//     云函数挂到超时、录音又因为没走到 dropFile 变成孤儿文件。
// 测试见 tools/test-voice-audio.js。

const FRAME_SIZE = 1280        // 40ms 音频 = 1280 字节（讯飞官方建议值）
const FRAME_INTERVAL_MS = 40   // 官方建议的发包间隔

// 从 wav 中剥出裸 PCM；非 wav 输入原样返回（兼容已经是 PCM 的录音）。
function extractPcm(buf) {
  if (!Buffer.isBuffer(buf)) return Buffer.alloc(0)
  if (buf.length < 12) return buf
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return buf

  // 不能无脑 slice(44)：wav 可能在 fmt 与 data 之间插 LIST / fact 等 chunk。
  let off = 12
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4)
    const size = buf.readUInt32LE(off + 4)
    const dataOff = off + 8
    if (id === 'data') {
      const end = Math.min(buf.length, dataOff + size)
      return buf.slice(dataOff, end)
    }
    // RIFF chunk 按偶数字节对齐
    off = dataOff + size + (size % 2)
  }
  // 确实是 wav 但没找到 data 段（畸形文件）：退回标准 44 字节头
  return buf.length > 44 ? buf.slice(44) : Buffer.alloc(0)
}

// 按固定大小切片；空音频也返回一帧空数据，保证「首帧 + 末帧」流程能走完。
function buildFrames(pcm, frameSize) {
  const size = isFinite(frameSize) && frameSize > 0 ? Math.floor(frameSize) : FRAME_SIZE
  const src = Buffer.isBuffer(pcm) ? pcm : Buffer.alloc(0)
  const frames = []
  for (let i = 0; i < src.length; i += size) frames.push(src.slice(i, i + size))
  if (frames.length === 0) frames.push(Buffer.alloc(0))
  return frames
}

// 超时 = 发包耗时 + 6s 识别余量，夹在 [12s, 20s]。
// 上限 20s 是微信云函数默认执行超时；录满 10s 的音频约需 10s 发完，落在 16s 左右。
// 若要保留更长录音，请在云开发控制台把 voiceCheckin 的超时时间调到 30s 以上。
function recognizeTimeoutMs(frameCount) {
  const n = Math.max(0, Number(frameCount) || 0)
  return Math.min(20000, Math.max(12000, n * FRAME_INTERVAL_MS + 6000))
}

module.exports = { FRAME_SIZE, FRAME_INTERVAL_MS, extractPcm, buildFrames, recognizeTimeoutMs }
