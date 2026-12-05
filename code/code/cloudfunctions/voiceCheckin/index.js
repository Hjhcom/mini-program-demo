// 云函数：voiceCheckin 声控打卡
// 流程：下载录音 → 讯飞语音识别 → 与打卡点咒语比对 → 写入 records 打卡记录
const cloud = require('wx-server-sdk')
const WebSocket = require('ws') // WebSocket 客户端（云端安装依赖时自动安装）
// F-36：讯飞凭证改读环境变量，签名逻辑抽到 lib/auth.js（纯函数，可本地单测）
const { readCreds, buildAuthUrl } = require('./lib/auth')
// 判定核心（归一化 + 相似度 + 匹配判定）在同目录 lib/match.js：纯函数、不依赖 wx-server-sdk，
// 所以能直接 require 出来跑本地单测（node tools/test-voice-match.js）。
// ⚠️ 云函数各自独立打包，只能 require 自己目录内的文件 —— code/code/utils/spell.js 是**前端**
//    那份拷贝（两者必须行为一致，由 tools/check-sync.js 兜底比对），云函数 require 不到。
const { matchSpell, REASON, starsOf } = require('./lib/match')
// F-23：防作弊判定抽成纯函数（geo 距离 + guard 门槛），index.js 只做编排调用，
// 这样边界值（299/300/301 米、UTC+8 跨零点）可以在本地跑 tools/test-guard.js 验证。
const { dayKeyBJ, judgeDistance, judgeDuplicate, MAX_PER_DAY } = require('./lib/guard')
// F-24：打卡写入幂等 + 讯飞音频预处理（都是纯函数，可在本地直接跑单测）
const { checkinDocId, isDuplicateIdError } = require('./lib/idempotency')
const { extractPcm, buildFrames, recognizeTimeoutMs, FRAME_INTERVAL_MS } = require('./lib/audio')
// F-54：识别失败归因 + 文字口令兜底（纯函数，可本地单测）
const { classifyAsrError, asrMessage, pickMode } = require('./lib/asr')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// ========== 讯飞凭证：一律读环境变量，禁止写死在代码里 ==========
// 配置位置：云开发控制台 → 云函数 → voiceCheckin → 配置 → 环境变量
// 三个键：XF_APPID / XF_API_KEY / XF_API_SECRET
// 代码里**不留任何默认值**：一旦明文提交进 git（哪怕是私有仓库），密钥就等于泄露，
// 只能去讯飞控制台吊销重办，改代码是擦不掉的。缺配置时由 main 早退并给出明确错误，
// 而不是拿空字符串去签名——那样只会得到一句含糊的 401。
const XF = readCreds(process.env)
const XF_APPID = XF.appid
const XF_MISSING = !XF.ok

// 文字口令兜底开关。默认关：兜底等于放宽「必须真念出来」这条底线，
// 只应在第三方服务不可用时临时打开（演示/答辩），不该是常态。
// 打开方式：云开发控制台 → voiceCheckin → 配置 → 环境变量 → ASR_FALLBACK=1
// 每条兜底记录都会写 asrMode='text'，事后能查、能统计。
const ASR_FALLBACK_ON = String(process.env.ASR_FALLBACK || '') === '1'

// F-55：同音容错 —— 汉字串转无声调拼音，交给 lib/match.js 在字面判定不过时再判一次。
// pinyin-pro 是**可选**依赖：没装 / 装失败就保持 null，打卡行为退回原来的纯字面判定。
// 不能让一个辅助库把核心功能带下水。
// 关掉它的方式：从 package.json 里移除 pinyin-pro，或环境变量 PINYIN_OFF=1（应急）。
let toPinyin = null
if (String(process.env.PINYIN_OFF || '') !== '1') {
  try {
    const { pinyin } = require('pinyin-pro')
    toPinyin = (s) => pinyin(String(s == null ? '' : s), { toneType: 'none', type: 'array' }).join('')
  } catch (e) {
    console.warn('pinyin-pro 未安装，同音容错已关闭（打卡仍可用）：', e && e.message)
  }
}

// 重复打卡得分（F-53）：首次 POINTS.checkin=10，当天第 2、3 次各 +2。
// ⚠️ 这个数字必须与 getRanking/lib/points.js 的 POINTS.repeatCheckin 完全一致——
//    积分是排行榜那边实时算的，这里只负责回给前端做提示。
//    云函数各自独立打包、不能互相 require，所以两边各存一份，
//    由 tools/test-repeat-checkin.js 比对两处数值，防止改一处漏一处。
const REPEAT_SCORE = 2

// ========== 工具函数 ==========

// 1. 生成讯飞鉴权 URL（RFC1123 时间 + HMAC-SHA256 签名）
function getAuthUrl() {
  return buildAuthUrl(XF)
}

// 2. 调用讯飞语音听写：传入 wav Buffer，返回识别文本（没听清时返回空串）
//    F-24：剥 WAV 头 → 按 40ms/1280B 逐帧发送 → 超时 / 断连兜底，
//          保证任何异常下 Promise 都会结束，云函数不会挂死、录音不会留成孤儿文件。
function recognize(audioBuffer) {
  return new Promise((resolve, reject) => {
    const pcm = extractPcm(audioBuffer)
    const frames = buildFrames(pcm)
    const timeoutMs = recognizeTimeoutMs(frames.length)
    console.log('讯飞 PCM 字节数：', pcm.length, '帧数：', frames.length, '超时(ms)：', timeoutMs)

    let text = ''
    let settled = false
    let ws = null
    let timeoutTimer = null
    let frameTimer = null

    // 统一收口：清定时器、关连接、只 resolve/reject 一次
    const finish = (err, value) => {
      if (settled) return
      settled = true
      clearTimeout(timeoutTimer)
      clearTimeout(frameTimer)
      try { if (ws) ws.close() } catch (e) {}
      if (err) reject(err)
      else resolve(value)
    }

    try {
      ws = new WebSocket(getAuthUrl())
    } catch (e) {
      finish(e)
      return
    }

    timeoutTimer = setTimeout(() => {
      finish(new Error('讯飞识别超时（' + timeoutMs + 'ms）'))
    }, timeoutMs)

    ws.on('open', () => {
      // 0=首帧(带参数) / 1=中间帧 / 2=末帧。
      // 只有一帧时补一个空的 status=2 帧，否则服务端不知道音频已经发完。
      const steps = frames.map((chunk, i) => ({
        status: frames.length === 1 ? 0 : (i === frames.length - 1 ? 2 : (i === 0 ? 0 : 1)),
        audio: chunk.toString('base64'),
        first: i === 0
      }))
      if (frames.length === 1) steps.push({ status: 2, audio: '', first: false })

      const sendAt = (i) => {
        if (settled || i >= steps.length) return
        const s = steps[i]
        const frame = { data: { status: s.status, audio: s.audio } }
        if (s.first) {
          frame.common = { app_id: XF_APPID }
          frame.business = {
            language: 'zh_cn',
            domain: 'iat',
            accent: 'mandarin',
            vad_eos: 10000 // 静音 10 秒自动结束
          }
          frame.data.format = 'audio/L16;rate=16000'
          frame.data.encoding = 'raw' // 已剥掉 WAV 头，送的是裸 PCM
        }
        try {
          ws.send(JSON.stringify(frame))
        } catch (e) {
          finish(e)
          return
        }
        if (i + 1 < steps.length) {
          frameTimer = setTimeout(() => sendAt(i + 1), FRAME_INTERVAL_MS)
        }
      }
      sendAt(0)
    })

    ws.on('message', data => {
      let msg
      try {
        msg = JSON.parse(data.toString())
      } catch (e) {
        return // 单条脏消息忽略，等最终结果或超时兜底
      }
      if (msg.code !== 0) {
        finish(new Error('讯飞返回错误 ' + msg.code + ': ' + msg.message))
        return
      }
      // 拼接识别出的文字片段
      if (msg.data && msg.data.result && msg.data.result.ws) {
        msg.data.result.ws.forEach(wsItem => {
          wsItem.cw.forEach(cw => {
            text += cw.w
          })
        })
      }
      // 最后一帧（status=2）：识别完成
      if (msg.data && msg.data.status === 2) finish(null, text)
    })

    ws.on('error', err => finish(err))
    ws.on('close', () => {
      // 服务端主动断连但没给最终结果：不让 Promise 挂死
      if (!settled) finish(new Error('讯飞连接已关闭，未返回识别结果'))
    })
  })
}

// 删掉本次上传的录音（F-11）：只有「没听清」「咒语脏数据」这两条**不写记录**的分支才需要，
// 因为文件不会被任何 records 文档引用 → cleanVoice 反查不到 → 永远清不掉（孤儿文件）。
// 写了记录的分支一律留给 cleanVoice 按 7 天保留期统一清理。
// ⚠️ 删除失败绝不能影响打卡结果：包 try/catch，失败只打日志。
async function dropFile(fileID, why) {
  if (!fileID) return
  try {
    await cloud.deleteFile({ fileList: [fileID] })
    console.log('已删除无用录音（' + why + '）：', fileID)
  } catch (e) {
    console.warn('删除无用录音失败（' + why + '），留给 cleanVoice 兜底：', fileID, e)
  }
}

// F-23：haversineM 已抽到 lib/geo.js（纯函数，可本地单测），此处不再内联

// ========== F-17 剧本任务线：打卡成功后推进线路进度 ==========
// 规则：线路按顺序打卡（steps 数组）。玩家必须从第一幕依次打到最后一幕。
//  - 该点位是某条线路的「下一个待打卡点」→ 推进 currentIndex（或首次开始时创建进度）
//  - 打到最后一幕 → completed=true，返回完成信息（前端弹窗庆祝）
//  - 失败静默：线路推进出任何问题都不影响打卡结果本身（打卡已成功，只是进度没记上）
async function advanceRoute(openid, pointId) {
  // 1. 查我的未完成进度（按 routeId 索引）
  const progRes = await db.collection('route_progress')
    .where({ openid: openid, completed: false })
    .limit(10)
    .get()
  const progByRoute = {}
  progRes.data.forEach(p => { progByRoute[p.routeId] = p })

  // 2. 查所有启用的线路（点位数很少，整表读）
  const routesRes = await db.collection('routes').limit(20).get()
  for (const r of routesRes.data) {
    if (r.enabled === false) continue
    const steps = r.steps || []
    const prog = progByRoute[r.routeId]
    if (prog) {
      // 已有进度：判断是否轮到当前点位
      const idx = prog.currentIndex || 0
      const cur = steps[idx]
      if (!cur || cur.pointId !== pointId) continue
      const newIdx = idx + 1
      const completed = newIdx >= steps.length
      const data = { currentIndex: newIdx, completed: completed }
      if (completed) data.completedAt = db.serverDate()
      await db.collection('route_progress').doc(prog._id).update({ data: data })
      console.log('🎬 线路进度推进：', r.routeId, newIdx, '/', steps.length, completed ? '完成！' : '')
      return { routeId: r.routeId, name: r.name, nameEn: r.nameEn, completed: completed, currentIndex: newIdx, total: steps.length }
    } else {
      // 该线路还没开始：只有打到第一幕才创建进度
      const first = steps[0]
      if (first && first.pointId === pointId) {
        await db.collection('route_progress').add({
          data: {
            openid: openid,
            routeId: r.routeId,
            stepIds: steps.map(s => s.pointId), // 快照：防止线路配置变更后进度错乱
            currentIndex: 1,
            completed: false,
            startedAt: db.serverDate()
          }
        })
        console.log('🎬 线路开始：', r.routeId, '1 /', steps.length)
        return { routeId: r.routeId, name: r.name, nameEn: r.nameEn, completed: false, currentIndex: 1, total: steps.length }
      }
    }
  }
  return null
}

// ========== 云函数主入口 ==========
exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const fileID = event.fileID || ''
  const pointId = event.pointId
  const taskId = event.taskId || ''

  // 0. 先定「这一次是语音还是文字口令」。
  //    语音永远优先；只有「开关打开 + 没带录音 + 给了文字」才走兜底，
  //    其余情况仍然按语音处理，让下面报出真实原因（缺录音 / 缺凭证），而不是悄悄降级。
  const picked = pickMode({ hasFile: !!fileID, text: event.text, fallbackOn: ASR_FALLBACK_ON })
  const asrMode = picked.mode

  // 0.1 凭证没配就直接早退：放在下载录音之前，避免白下载一个音频文件再失败。
  //     返回专用 errCode，前端据 i18n 显示本地化文案（不露服务端中文）。
  //     若兜底开关开着，额外回 canText=true —— 前端据此给「改用文字口令」的入口，
  //     否则用户只会看到一句「服务未配置」然后反复重试。
  if (asrMode === 'voice' && XF_MISSING) {
    console.error(
      '❌ 讯飞凭证缺失：' + XF.missing.join('、') +
      '。请在云开发控制台 → 云函数 → voiceCheckin → 配置 → 环境变量中补齐'
    )
    return { code: -1, msg: '语音识别服务未配置，请联系管理员', errCode: 'xf_not_configured', canText: ASR_FALLBACK_ON }
  }

  // 0.2 走语音但没带录音：这不是「没听清」，是调用方漏传了，直接说清楚
  if (asrMode === 'voice' && !fileID) {
    return { code: -1, msg: '缺少录音文件', errCode: 'no_audio' }
  }

  // 1. 下载用户录音（文字兜底模式没有录音可下载）
  let audio = null
  if (asrMode === 'voice') {
    const dl = await cloud.downloadFile({ fileID })
    audio = dl.fileContent

    // 诊断：打印录音文件信息（排查 10107 用，可保留）
    console.log('录音文件大小(字节)：', audio.length)
    if (audio.length >= 44) {
      console.log('wav参数-采样率：', audio.readUInt32LE(24), '声道：', audio.readUInt16LE(22), '位深：', audio.readUInt16LE(34))
    }
  }

  // 2. 读取打卡点（拿咒语）
  //    ⚠️ 同样用 where：云函数端 doc(pointId).get() 在点位不存在时会「抛异常」，
  //    不是返回 null，友好提示写不出来。where 空结果返回空数组，data[0] 为 undefined。
  const pointRes = await db.collection('points').where({ _id: pointId }).get()
  const point = pointRes.data[0]
  if (!point) return { code: -1, msg: '打卡点不存在' }

  let targetSpell = point.spell
  let task = null
  if (taskId) {
    // ⚠️ 必须用 where 查，不能用 doc(taskId).get()
    //    云函数端 doc().get() 查不到记录时会「抛异常」，不是返回 null：
    //    errCode: -1, errMsg: document.get:fail document with _id xxx does not exist
    //    也就是说下面的 if (!task) 永远执行不到，前端只会收到一个函数执行失败的报错。
    //    where 查询空结果返回空数组，才能真正走到友好提示。
    const tRes = await db.collection('tasks').where({ _id: taskId }).get()
    task = tRes.data[0]
    if (!task) return { code: -1, msg: '任务不存在' }
    if (task.status !== 'accepted') return { code: -1, msg: '任务状态异常' }
    if (task.assigneeOpenid !== OPENID) return { code: -1, msg: '这不是指派给你的任务' }
    // 任务必须在指定点位完成：任务写在 A 点，站在 B 点念对咒语也不算过。
    // 前端虽然限制了「同点位才传 taskId」，但前端不可信，云函数才是真正的关卡。
    if (task.pointId !== pointId) return { code: -1, msg: '请在任务指定点位打卡' }
    if (new Date(task.deadline) < new Date()) return { code: -1, msg: '任务已超时' }
    targetSpell = task.spell
  }

  // ========== F-20 防作弊 ==========
  // 1) 定位距离校验：必须携带当前定位，且与打卡点直线距离 ≤ 300 米。
  //    前端 inRange 门禁可被绕过/模拟器改参，云函数端才是最终防线；
  //    先于讯飞识别拦截，既防刷分也省一次讯飞调用。gcj02 与地图坐标系一致，误差 ±30m 量级。
  // 阈值与判定规则都在 lib/guard.js（纯函数，tools/test-guard.js 覆盖边界）。
  // 传原始值而不是先 Number()：Number(null)/Number('') 都会变成 0，把「没定位」伪装成赤道坐标。
  const gate = judgeDistance(event.latitude, event.longitude, point.latitude, point.longitude)
  if (!gate.ok) {
    await dropFile(fileID, gate.errCode === 'no_location' ? '缺少定位' : '距离过远')
    return gate.errCode === 'no_location'
      ? { code: -1, msg: '请开启定位后再打卡', errCode: 'no_location' }
      : { code: -1, msg: '离打卡点太远，请靠近后再试', errCode: 'too_far' }
  }

  // 2) 同日同点限次（F-53）：首次全额积分，第 2、3 次算「重复打卡」打折计分，第 4 次拦下。
  //    原来是「一天一次，第二次直接拒绝」——带朋友再走一遍、或者想补拍张照片都会被挡，
  //    体验上说不通；但完全放开又等于允许原地刷分，所以改成「限次 + 打折」。
  //    任务打卡豁免——避免"上午普通打过、下午接任务还要再打一次"被误伤。
  //    dayKey 按 UTC+8 自然日（云函数容器时区是 UTC，直接取本地日期会差 8 小时）。
  const dayKey = dayKeyBJ(Date.now()) // UTC+8 自然日，规则在 lib/guard.js
  let dup = { ok: true, isRepeat: false, seq: 0, errCode: '' }
  if (!taskId) {
    // 只在普通打卡时统计：任务打卡走独立幂等键，不需要 seq，也豁免限次
    const dupRes = await db.collection('records')
      .where({ openid: OPENID, pointId: pointId, dayKey: dayKey, matched: true })
      .count()
    dup = judgeDuplicate(dupRes.total, taskId)
  }
  const isRepeat = dup.isRepeat
  const repeatSeq = dup.seq
  if (!dup.ok) {
    await dropFile(fileID, '同日重复打卡超限')
    return {
      code: -1,
      msg: '今天在这个点位已经打了 ' + MAX_PER_DAY + ' 次，明天再来吧',
      errCode: 'duplicate_today'
    }
  }

  // 3. 讯飞识别
  //    只有 44 字节 = 裸 wav 头、一个采样点都没有（麦克风压根没录到声音）。
  //    这种情况不必去打讯飞（白等一次 WebSocket 往返 + 可能报 10107），
  //    直接把识别结果当空串，交给下面统一按「没听清」处理。
  const isSilentWav = asrMode === 'voice' && audio.length <= 44
  if (isSilentWav) console.log('录音仅 44 字节文件头（无音频数据），跳过讯飞识别')

  // F-24：识别服务异常（超时 / 鉴权失败 / 断连）必须清掉本次录音。
  //       这条分支不写 records，cleanVoice 反查不到文件，会变成永远清不掉的孤儿文件。
  // F-54：失败不再一律报 recognize_failed —— 按 lib/asr.js 的归因表分成
  //       额度/格式/鉴权/超时四类，前端据此给不同建议（该重试 vs 该找管理员 vs 该重录）。
  let recognizedText = ''
  if (asrMode === 'text') {
    recognizedText = picked.text
    console.log('🅣 文字口令兜底（ASR_FALLBACK=1）：', recognizedText)
  } else if (!isSilentWav) {
    try {
      recognizedText = await recognize(audio)
    } catch (e) {
      const cls = classifyAsrError(e)
      console.error('讯飞识别失败（' + cls.errCode + '，已删除本次录音）：', e)
      await dropFile(fileID, '识别服务异常')
      return {
        code: -1,
        msg: asrMessage(cls.errCode),
        errCode: cls.errCode,
        retryable: cls.retryable,
        canText: ASR_FALLBACK_ON
      }
    }
  }

  // 4. 与目标咒语比对（规则见 lib/match.js：相似度 ≥ 0.8，或互为包含且较短一方 ≥ 2 字）
  //    F-13 隐藏咒语：主咒语没念对时，若该点位配了 hiddenSpell，再比一次。
  //    念对隐藏咒语同样算打卡成功，但标记 isHidden（积分双倍 + 庆祝特效不同）。
  //    ⚠️ hiddenSpell 明文只存在服务端（getPoints 出参已剥掉），玩家只能靠 hiddenClue 线索去猜。
  let judge = matchSpell(recognizedText, targetSpell, { toPinyin })
  let matched = judge.matched
  let sim = judge.similarity
  let isHidden = false
  const hiddenSpell = point.hiddenSpell
  if (!matched && hiddenSpell) {
    const hiddenJudge = matchSpell(recognizedText, hiddenSpell, { toPinyin })
    if (hiddenJudge.matched) {
      judge = hiddenJudge
      matched = true
      sim = hiddenJudge.similarity
      isHidden = true
      targetSpell = hiddenSpell   // records 里存实际念对的咒语（附近动态展示用）
      console.log('🎉 命中隐藏咒语！')
    }
  }

  // 5. 「没听清」和「咒语无效」都不是一次可以记录的打卡尝试 → 不写记录，直接返回
  //    ⚠️ 空识别结果必须在这里就被拦住：JS 里任何字符串都包含空串，
  //       target.includes(got) 在 got === '' 时恒为 true —— 不拦的话「啥也没说」
  //       会被判成打卡成功，而且会写进 records（连带影响积分 F-03 / 连续打卡 F-04）。
  //       常理上"没听清"也不该在记录里留一条 matched:false 的空记录污染列表。
  if (judge.reason === REASON.NO_SPEECH) {
    console.log('识别结果为空，按「没听清」处理（不写打卡记录）')
    await dropFile(fileID, '没听清')
    return { code: 0, matched: false, noSpeech: true, recognizedText: '', similarity: 0 }
  }
  if (judge.reason === REASON.INVALID_SPELL) {
    console.log('打卡点咒语的归一化结果为空，判为脏数据：', pointId)
    await dropFile(fileID, '咒语无效')
    return { code: -1, msg: '该打卡点的咒语无效，请联系创建者重新设置' }
  }

  // 6. 写入打卡记录
  //    dayKey（上方 F-20 已按 UTC+8 算好）：供 F-04 连续打卡统计使用，
  //    也是将来给 records 建「同一用户同一点位同一天唯一」索引的前提。
  const recordData = {
    openid: OPENID,
    type: 'checkin',                    // 区分打卡记录与 type='text' 的心情动态（早期记录无此字段，统计口径按缺失兼容）
    pointId: pointId,
    pointName: point.name,
    spell: targetSpell,                 // 原来是 point.spell，改成实际比对用的咒语
    recognizedText: recognizedText,
    similarity: sim,
    matched: matched,
    stars: matched ? starsOf(sim) : 0,  // F-13：星级评价（仅成功打卡有星级）
    isHidden: isHidden,                 // F-13：是否靠隐藏咒语打卡成功
    taskId: taskId || null,             // 新增
    dayKey: dayKey,                     // 新增：F-04 连续打卡统计用
    // F-54：这一次是「真语音」还是「文字口令兜底」。留着可查，
    // 也方便日后统计「有多少条是降级进来的」，判断第三方服务到底稳不稳。
    asrMode: asrMode,
    // F-53：当天在同一点位的重复打卡。排行榜靠这个标记把「首次」与「重复」分开计分，
    // 否则 10 分 × 全部次数 = 照常加分，等于放开刷分。
    repeat: !!isRepeat,
    repeatSeq: repeatSeq,               // 0 = 首次，1/2 = 当天的第几次重复
    // 新增（F-11）：把云存储句柄留在记录上，供 cleanVoice 定时删录音时反查。
    // 云开发没有「列目录」API，只能靠记录指回文件；删完 cleanVoice 会把这里清成 ''。
    // 注意 getRecords 的 pickRecord() 是白名单出参，这个字段不会下发给前端。
    fileID: fileID || '',
    createTime: db.serverDate()
  }

  // F-24 并发幂等：成功打卡用确定性 _id，把「同人同点同日唯一」交给数据库主键保证。
  // 前置的 count() 查重保留（能省掉一次讯飞调用），这里兜住两个请求同时通过查重的窗口。
  // F-53：_id 带上 repeatSeq —— 同一天的第 2、3 次各有独立主键，
  //       既允许重复打卡，又保证「同一次重复」被网络重试时不会写成两条。
  const docId = checkinDocId({
    openid: OPENID, pointId: pointId, dayKey: dayKey, taskId: taskId, matched: matched, seq: repeatSeq
  })
  if (docId) recordData._id = docId

  let addRes
  try {
    addRes = await db.collection('records').add({ data: recordData })
  } catch (e) {
    // 主键冲突 = 另一次请求已经写成功了。不同 SDK 版本错误码文案不一致，
    // 所以再查一次做兜底，识别不到错误码也不会把普通写入失败误判成重复打卡。
    let already = isDuplicateIdError(e)
    if (!already && docId) {
      // ⚠️ 兜底只认「这条 _id 已经存在」，不能再用「当天有成功记录」——
      //    F-53 允许同日重复打卡后，「当天有记录」不再等于「这一次写成功了」，
      //    那样会把首次写入失败误判成「已打卡」，用户明明没打上却被告知打过了。
      const again = await db.collection('records').where({ _id: docId }).count()
      already = again.total > 0
    }
    if (already) {
      console.warn('并发重复写入已拦截：', pointId, dayKey, 'seq=' + repeatSeq)
      await dropFile(fileID, '并发重复打卡')
      // 语义变了：这不是「今天不能打了」，而是「这一次已经记下了」（重试/连点所致）
      return { code: -1, msg: '这次打卡已经记录了，去「我的打卡」看看', errCode: 'duplicate_today' }
    }
    throw e
  }

  // F-17：打卡成功后推进剧本任务线进度（失败静默，不影响打卡结果）
  // F-53：重复打卡不推进 —— 否则在同一个点位反复念咒语就能把整条剧本刷完。
  let routeProgress = null
  if (matched && !isRepeat) {
    try {
      routeProgress = await advanceRoute(OPENID, pointId)
    } catch (e) {
      console.error('线路进度推进失败（打卡本身已成功）：', e)
    }
  }

  // 打卡成功且属于任务打卡 → 把任务置为已完成
  if (task && matched) {
    await db.collection('tasks').doc(taskId).update({
      data: {
        status: 'completed',
        completedAt: db.serverDate(),
        recordId: addRes._id              // 对应 tasks 字段表里的 recordId
      }
    })

    // F-47：通知「布置任务的人」。
    // 原来只把 status 改成 completed 就完事了 —— 设任务的人永远不会知道对方完成了，
    // 只能自己反复去任务页刷。「给他人设定打卡任务」这条线上最该有的反馈环是断的。
    // 通知失败不能让打卡失败（打卡本身已经成功，用户要立刻看到结果），所以整段吞异常。
    // 自己接自己的任务不发（creatorOpenid === OPENID），否则会收到一条自己完成的提醒。
    if (task.creatorOpenid && task.creatorOpenid !== OPENID) {
      try {
        await db.collection('notifications').add({
          data: {
            toOpenid: task.creatorOpenid,
            fromOpenid: OPENID,
            type: 'task',
            recordId: addRes._id,   // 点通知能跳到那条打卡
            pointId: pointId,
            taskId: taskId,
            text: '',
            read: false,
            createTime: db.serverDate()
          }
        })
      } catch (e) {
        console.error('写任务完成通知失败（打卡已成功，不影响结果）：', e)
      }
    }
  }

  return {
    code: 0,
    recognizedText: recognizedText,
    matched: matched,
    similarity: sim,
    stars: matched ? starsOf(sim) : 0,  // F-13
    isHidden: isHidden,                  // F-13
    // F-53：当天同点位的重复打卡 —— 前端据此换文案与得分提示
    isRepeat: isRepeat,
    repeatSeq: repeatSeq,
    repeatScore: isRepeat ? REPEAT_SCORE : 0,
    // F-54：'xf' 正常语音识别 / 'text' 文字口令兜底（前端要明确标出来，不能装作是语音过的）
    asrMode: asrMode,
    // F-55：读音一致但字面对不上（识别把同音字认错了）。
    // 前端据此换一句文案，把「听成了什么」明确说出来，别让用户以为是咒语念错了。
    homophone: !!judge.homophone,
    recordId: addRes._id,
    routeProgress: routeProgress         // F-17：线路推进结果（completed=true 表示整条线路完成）
  }
}
