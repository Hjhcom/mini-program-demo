// tools/test-all.js —— 一键跑全部本地单元测试（提交前自查 / 答辩现场演示）
// 用法（仓库根目录）： node tools/test-all.js
//
// 设计说明：
//   · 纯函数测试全部落在 tools/ 下，不依赖网络、云环境、小程序 IDE，node 直接跑
//   · 每个脚本自己 exit(0/1)，这里汇总结果；任一失败整体 exit(1)，方便接 CI
//   · 答辩现场演示「前端工具 + 云函数判定，一次跑 400+ 断言全绿」比口头说更可信
const { execFileSync } = require('child_process')
const path = require('path')

const TESTS = [
  'test-voice-match.js',   // 咒语归一化 / 相似度 / 匹配判定 / 星级
  'test-points.js',        // 积分规则 / 连续打卡奖励封顶
  'test-badges.js',        // 徽章达成条件 / 连续天数
  'test-point-create.js',  // 点位创建参数校验（名称/咒语/半径/坐标）
  'test-clean-voice.js',   // 录音过期清理 / 分片
  'test-geo.js',           // 前端 geo 工具（距离/附近筛选）
  'test-guard.js',         // F-23 防作弊：定位 300m 边界 / UTC+8 dayKey / 任务豁免
  'test-idempotency.js',   // F-24 打卡并发幂等：确定性 _id / 失败记录不占键 / 冲突识别
  'test-voice-audio.js',   // F-24 讯飞音频：WAV 头剥离 / 1280B 分片 / 自适应超时
  'test-invite.js',        // F-30 分享邀请码：未登录不吞码 / 登录后补绑 / 只绑一次
  'test-poster.js',        // F-31 打卡海报：canvas 绘制点位/字号自适应/截断/低版本兼容
  'test-search.js',        // F-32 全局搜索：归一化/分词/跨字段 AND/高亮切片/raw-list 分离/分页偏移
  'test-favorite.js',      // F-33 点位收藏：确定性 _id/失效点位过滤/出参白名单/分页边界
  'test-shop.js',          // F-34/F-37 积分商城：余额/补签边界/幂等键/积分同源/称号三态与装备
  'test-team.js',          // F-35 组队打卡：邀请码字符集/成员 _id 幂等/队长继任/今日判定/出参白名单
  'test-secret-guard.js',  // F-36 凭证安全：环境变量读取/签名格式/全仓（含文档）密钥扫描
  'test-sec.js',           // F-38 内容安全：服务端闸门降级策略/超长不截断/三份拷贝一致/写库顺序
  'test-feed.js',          // F-40/F-41 动态流：失败态不伪装空态/重试真发请求/游标分页去重/评论数走聚合/onShow 不重拉/连点锁
  'test-report.js',        // F-42 动态举报：确定性 _id 防重复/原因白名单/阈值 >= 边界/隐藏后本地移除/不露服务端中文
  'test-notifications.js', // F-45 消息页：失败态不伪装空态/游标分页去重/已读时序（角标不回弹）/删除本地移除
  'test-task.js',          // F-47 任务链路：两侧咒语规则一致/自定义咒语过安全/完成通知设定者/图钉人数口径
  'test-friend-request.js', // F-49 好友申请：归属校验/双向各一条/互相申请不死锁/每日上限/accept 布尔
  'test-location.js',       // F-50 定位归因：未声明/没同意/系统关闭/授权拒绝四类不串味 + 入口重置
  'test-avatar.js',         // F-52 头像/照片：凡是返回「别人的」头像都必须服务端换临时链接，禁止直传 fileID
  'test-repeat-checkin.js', // F-53 同日重复打卡：限次/打折/幂等 seq/榜单分桶/徽章不灌水
  'test-marker-tap.js',     // F-53 图钉点击：热区/浮层穿透/同点短路/震动与越界兜底
  'test-voice-fallback.js', // F-54 识别失败归因 + 文字口令兜底（默认关、有标记）
  'test-homophone.js',      // F-55 同音容错：宗/综 放行、读音不同仍拦、装不上库退回原判定
  'test-mediafail.js',      // F-55 选图失败归因：取消静默 / 后台没声明 / 权限被拒 三类不串味
  'test-admin.js',          // F-54 点位审核 / 举报复核 / uid 句柄：链路必须首尾相接
  'test-delete-point.js'    // F-56 删自建点位：身份只认服务端 / 官方不可删 / 有打卡不可删
]

let passed = 0
let asserts = 0   // 断言总数：按每个脚本输出里的 ✅ 计，跨脚本累加
const failed = []
const summary = []

console.log('==========================================')
console.log(' 依声游理 · 全量单元测试（node ' + process.version + '）')
console.log('==========================================')

TESTS.forEach((t, i) => {
  const full = path.join(__dirname, t)
  console.log('\n[' + (i + 1) + '/' + TESTS.length + '] ' + t)
  try {
    const out = execFileSync('node', [full], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    const lines = out.trim().split(/\r?\n/)
    const last = lines.pop()
    // 断言条数优先从末行读（"共 39 条" / "149 通过" / "25 项" / "87 通过"），
    // 读不到再退回数 ✅ —— 因为部分脚本（test-search / test-feed）不打印 ✅ 符号，
    // 只数符号会少算一大截。
    const m = last.match(/(\d+)\s*(?:条|项|通过)/)
    asserts += m ? Number(m[1]) : (out.match(/✅/g) || []).length - (last.match(/✅/g) || []).length
    console.log('   ' + last)
    summary.push({ name: t, ok: true, line: last })
    passed++
  } catch (e) {
    const out = String((e.stdout || '') + (e.stderr || ''))
    const bad = out.split(/\r?\n/).filter(l => l.indexOf('❌') >= 0)
    console.log('   ❌ 脚本失败')
    bad.slice(0, 8).forEach(l => console.log('   ' + l.trim()))
    summary.push({ name: t, ok: false, line: '失败' })
    failed.push(t)
  }
})

console.log('\n==========================================')
summary.forEach(s => console.log((s.ok ? '  ✅ ' : '  ❌ ') + s.name + '  —— ' + s.line))
console.log('------------------------------------------')
if (failed.length === 0) {
  console.log('  结果：' + passed + '/' + TESTS.length + ' 个脚本全部通过 ✅')
  console.log('  断言总数：' + asserts + ' 条（自动汇总各脚本末行，不手写数字）')
  console.log('==========================================')
  process.exit(0)
} else {
  console.log('  结果：' + passed + '/' + TESTS.length + ' 通过，失败脚本：' + failed.join(', '))
  console.log('==========================================')
  process.exit(1)
}
