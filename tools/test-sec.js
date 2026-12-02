// tools/test-sec.js —— 服务端内容安全公共库 lib/sec.js 单元测试
//
// 这个库有三个必须守住的边界，任何一条破了都会造成线上事故：
//   1. 服务异常时**不能**把用户挡在门外（可用性优先，降级放行）
//   2. 超长文本**不能**静默截断（截断=只查前半段，后半段随便写）
//   3. 三份拷贝必须字节级一致（云函数独立打包，改一份漏改两份 → 审核口子）
//
// 纯函数设计使得整份测试不需要云环境、不需要 wx-server-sdk。

const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const P = rel => path.join(ROOT, rel)

const SEC_PATHS = [
  'code/code/cloudfunctions/publishFeed/lib/sec.js',
  'code/code/cloudfunctions/addComment/lib/sec.js',
  'code/code/cloudfunctions/createPoint/lib/sec.js',
  // F-47：任务标题/描述/自定义咒语也是公开 UGC，createTask 同样要过安全接口
  'code/code/cloudfunctions/createTask/lib/sec.js'
]

let pass = 0
let fail = 0

function ok(cond, msg) {
  if (cond) {
    pass++
  } else {
    fail++
    console.log('  ❌ ' + msg)
    return
  }
  console.log('  ✅ ' + msg)
}

const sec = require(P(SEC_PATHS[0]))

// 造一个「被调用过几次、传了什么」的假 api
function spyApi(result) {
  const calls = []
  const fn = async opts => {
    calls.push(opts)
    if (result instanceof Error) throw result
    return result
  }
  fn.calls = calls
  return fn
}

async function main() {
  console.log('=== 1. verdict：四种 suggest 的翻译 ===')
  {
    const v = sec.verdict({ result: { suggest: 'pass', label: 100 } })
    ok(v.ok === true && v.degraded === false && v.review === false, 'pass → 放行、非降级、非 review')

    const r = sec.verdict({ result: { suggest: 'review', label: 20001 } })
    ok(r.ok === true && r.review === true && r.degraded === false, 'review → 放行但标记 review')

    const x = sec.verdict({ result: { suggest: 'risky', label: 20002 } })
    ok(x.ok === false && x.label === 20002, 'risky → 拒绝并带 label')

    // label 缺失时不能是 undefined / NaN，回 0 便于日志
    const x0 = sec.verdict({ result: { suggest: 'risky' } })
    ok(x0.ok === false && x0.label === 0, 'risky 无 label → 回落 0')
  }

  console.log('\n=== 2. verdict：异常返回结构不能误杀 ===')
  {
    ok(sec.verdict(null).degraded === true, 'res=null → 降级放行')
    ok(sec.verdict({}).degraded === true, 'res.result 缺失 → 降级放行')
    ok(sec.verdict({ result: {} }).degraded === true, 'result 无 suggest → 降级放行')
    ok(sec.verdict({ result: { suggest: 123 } }).degraded === true, 'suggest 非字符串 → 降级放行')
    ok(sec.verdict({ result: { suggest: '' } }).degraded === true, 'suggest 为空串 → 降级放行')
    // 关键：降级放行时 ok 必须是 true，否则会把「服务异常」变成「用户被封」
    ok(sec.verdict({}).ok === true, '降级时仍然 ok=true（不误杀）')
  }

  console.log('\n=== 3. checkText：空内容与超长 ===')
  {
    let api = spyApi({ result: { suggest: 'pass' } })
    let r = await sec.checkText(api, { content: '', openid: 'o1' })
    ok(r.ok === true && r.empty === true, '空串 → 直接放行')
    ok(api.calls.length === 0, '空串不消耗安全接口配额（未发起调用）')

    api = spyApi({ result: { suggest: 'pass' } })
    r = await sec.checkText(api, { content: '   \n\t  ', openid: 'o1' })
    ok(r.ok === true && r.empty === true, '纯空白 → 视为空')
    ok(api.calls.length === 0, '纯空白不发起调用')

    api = spyApi({ result: { suggest: 'pass' } })
    r = await sec.checkText(api, { content: null, openid: 'o1' })
    ok(r.ok === true, 'null → 视为空，不崩')

    // 超长必须拒绝而不是截断：截断后后半段可以写任意内容
    api = spyApi({ result: { suggest: 'pass' } })
    r = await sec.checkText(api, { content: 'a'.repeat(sec.MAX_LEN + 1), openid: 'o1' })
    ok(r.ok === false && r.tooLong === true, '超长 → 拒绝（tooLong），不做静默截断')
    ok(api.calls.length === 0, '超长不发起调用（省配额）')

    // 恰好到上限要能过
    api = spyApi({ result: { suggest: 'pass' } })
    r = await sec.checkText(api, { content: 'a'.repeat(sec.MAX_LEN), openid: 'o1' })
    ok(r.ok === true && api.calls.length === 1, '恰好 MAX_LEN → 正常送检')
  }

  console.log('\n=== 4. checkText：入参透传 ===')
  {
    const api = spyApi({ result: { suggest: 'pass' } })
    await sec.checkText(api, { content: '  你好  ', openid: 'openid-x', scene: sec.SCENE.log })
    const c = api.calls[0]
    ok(c.content === '你好', 'content 已 trim 后送检')
    ok(c.version === 2, '固定使用 v2 接口')
    ok(c.scene === 4, 'scene 透传（社交日志=4）')
    ok(c.openid === 'openid-x', 'openid 透传（v2 必填，缺失会被接口拒）')

    const api2 = spyApi({ result: { suggest: 'pass' } })
    await sec.checkText(api2, { content: 'hi', openid: 'o' })
    ok(api2.calls[0].scene === sec.SCENE.comment, '未传 scene 时默认评论场景=2')

    // 常量表本身要符合微信文档，防止手滑改错
    ok(sec.SCENE.profile === 1 && sec.SCENE.comment === 2 && sec.SCENE.forum === 3 && sec.SCENE.log === 4,
      'SCENE 常量与微信文档一致（1资料/2评论/3论坛/4社交日志）')
  }

  console.log('\n=== 5. checkText：接口异常必须降级放行 ===')
  {
    const api = spyApi({ result: { suggest: 'risky', label: 20002 } })
    const r1 = await sec.checkText(api, { content: '违规内容', openid: 'o' })
    ok(r1.ok === false && r1.label === 20002, 'risky 正常拒绝')

    // 87014 是老接口的违规码，可能以异常形式抛出
    const e87014 = new Error('risky content')
    e87014.errCode = 87014
    const r2 = await sec.checkText(spyApi(e87014), { content: 'x', openid: 'o' })
    ok(r2.ok === false && r2.degraded === false, 'errCode=87014 → 拒绝（不能当降级放行）')

    const eNet = new Error('request timeout')
    eNet.errCode = -1
    const r3 = await sec.checkText(spyApi(eNet), { content: 'x', openid: 'o' })
    ok(r3.ok === true && r3.degraded === true, '网络/超时异常 → 降级放行')
    ok(typeof r3.err === 'string' && r3.err.length > 0, '降级时带回 err 供日志回溯')

    const eNoCode = new Error('boom')
    const r4 = await sec.checkText(spyApi(eNoCode), { content: 'x', openid: 'o' })
    ok(r4.ok === true && r4.degraded === true, '无 errCode 的异常 → 同样降级放行')

    const r5 = await sec.checkText(null, { content: 'x', openid: 'o' })
    ok(r5.ok === true && r5.degraded === true && r5.err === 'no_api', 'api 未注入 → 降级放行')

    // 非数字/字符串形态的 errCode 不能被误判成 87014
    const eStr = new Error('weird')
    eStr.errcode = '87014'
    const r6 = await sec.checkText(spyApi(eStr), { content: 'x', openid: 'o' })
    ok(r6.ok === false, 'errcode 字符串形态 87014 也能识别（Number 归一化）')
  }

  console.log('\n=== 6. 四份拷贝必须字节级一致 ===')
  {
    const bufs = SEC_PATHS.map(p => fs.readFileSync(P(p)))
    ok(bufs.every(b => b.equals(bufs[0])),
      `publishFeed / addComment / createPoint / createTask 的 lib/sec.js 完全一致（${bufs[0].length} 字节）`)

    // 双保险：光靠"内容相等"不够，还要确认没人在别处又写了一份不一样的安全逻辑
    const bytes = bufs[0].toString('utf8')
    ok(bytes.indexOf('suggest') > -1 && bytes.indexOf('2500') > -1,
      '拷贝内容确实是 msgSecCheck v2 实现（含 suggest 判定与 2500 上限）')
  }

  console.log('\n=== 7. 四个云函数都必须声明 openapi 权限 ===')
  {
    const fns = ['publishFeed', 'addComment', 'createPoint', 'createTask']
    for (const fn of fns) {
      const cfg = JSON.parse(fs.readFileSync(P(`code/code/cloudfunctions/${fn}/config.json`), 'utf8'))
      const list = (cfg.permissions && cfg.permissions.openapi) || []
      ok(list.indexOf('security.msgSecCheck') > -1, `${fn}/config.json 已声明 security.msgSecCheck`)
    }
  }

  console.log('\n=== 8. 三个云函数都在写库前调用了闸门 ===')
  {
    const expect = [
      ['publishFeed', "require('./lib/sec')", 'sec.checkText'],
      ['addComment', "require('./lib/sec')", 'sec.checkText'],
      ['createPoint', "require('./lib/sec')", 'sec.checkText']
    ]
    for (const [fn, req, call] of expect) {
      const src = fs.readFileSync(P(`code/code/cloudfunctions/${fn}/index.js`), 'utf8')
      ok(src.indexOf(req) > -1, `${fn} 引入了 lib/sec`)
      ok(src.indexOf(call) > -1, `${fn} 调用了 sec.checkText`)
      // 位置检查：必须在第一个 add( 之前（否则等于写完再查，形同虚设）
      const checkAt = src.indexOf(call)
      const addAt = src.indexOf('.add(')
      ok(addAt === -1 || checkAt < addAt, `${fn} 的校验位于写库之前`)
      ok(src.indexOf("errCode: 'content_risky'") > -1, `${fn} 违规时返回 content_risky 供前端本地化`)
    }
  }

  console.log('\n----------------------------------------')
  console.log(`  通过 ${pass} / 失败 ${fail}`)
  if (fail > 0) process.exitCode = 1
}

main().catch(e => {
  console.error(e)
  process.exitCode = 1
})
