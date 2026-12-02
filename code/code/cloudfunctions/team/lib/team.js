// cloudfunctions/team/lib/team.js —— 组队打卡的纯函数（不碰数据库，可本地单测）
// 抽出来的原因：邀请码字符集、成员 _id 拼接、队长继任、今日打卡判定这四件事写错了都不会报错，
// 只会在真机上表现为「码明明对却加不进去」「队长退队后没人能改名」「昨天打卡显示成今天」。

const crypto = require('crypto')

const MAX_MEMBERS = 8          // 一支队伍最多 8 人（一屏能看完，赛后统计也不至于太重）
const MAX_NAME_LEN = 12        // 队名长度上限（小程序输入框 maxlength 同步）
const CODE_LEN = 6
const MAX_DOC_ID = 120

// 邀请码字符集：**刻意去掉 0 O 1 I L**
// 这五个字符在口头传达和手抄时最容易认错（0/O、1/I/L），去掉之后用户报码不会互相扯皮。
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
// 大小写都算：用户输小写 o / l 时也要给出「码里没有这个字符」的提示
const CONFUSABLE = /[01OIL]/i

// 归一化：大写 + 去掉空格/连字符/间隔点（用户从聊天里复制过来常带这些）
// ⚠️ 不做「截断到 6 位」：多输入了字符说明码本身拿错了，静默截断会把它修正成另一个合法码，
//    反而更难排查，交给 isValidCode 明确拒绝。
function normalizeCode(raw) {
  return String(raw == null ? '' : raw)
    .toUpperCase()
    .replace(/[\s\-_·.]/g, '')
}

// 是否含易混字符（用于给出比「格式不对」更有用的提示）
function hasConfusable(code) {
  return CONFUSABLE.test(String(code || ''))
}

function isValidCode(code) {
  const c = String(code == null ? '' : code)
  if (c.length !== CODE_LEN) return false
  for (let i = 0; i < c.length; i++) {
    if (CODE_CHARS.indexOf(c[i]) < 0) return false
  }
  return true
}

// 生成邀请码。rand 可注入（0~1），单测用它固定输出，避免随机导致断言不稳定。
function genCode(rand) {
  const r = typeof rand === 'function' ? rand : Math.random
  let out = ''
  for (let i = 0; i < CODE_LEN; i++) {
    let v = Math.floor(r() * CODE_CHARS.length)
    if (!(v >= 0)) v = 0
    if (v >= CODE_CHARS.length) v = CODE_CHARS.length - 1
    out += CODE_CHARS[v]
  }
  return out
}

// 队名：压缩连续空白（防止「  小队  」和「小队」被当成两个名字），不截断
function normalizeName(raw) {
  return String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim()
}

// 超长是「拒绝」而不是「静默截断」：用户写了 20 个字，截成 12 会以为自己写对了
function isValidName(raw) {
  const n = normalizeName(raw)
  return n.length >= 1 && n.length <= MAX_NAME_LEN
}

// 成员记录用确定性 _id：tmem_<teamId>_<openid>
// 与 favorites 同思路 —— 加入操作天然幂等，并发连点也只会写出一条。
function memberDocId(teamId, openid) {
  const t = String(teamId == null ? '' : teamId).trim()
  const o = String(openid == null ? '' : openid).trim()
  if (!t || !o) return ''
  const raw = ('tmem_' + t + '_' + o).replace(/[.$]/g, '_')
  if (raw.length <= MAX_DOC_ID) return raw
  return 'tmem_' + crypto.createHash('md5').update(t + '_' + o).digest('hex')
}

function canJoin(memberCount, max) {
  const n = Number(memberCount)
  const m = Number(max) > 0 ? Number(max) : MAX_MEMBERS
  if (!(n >= 0)) return { ok: true, reason: '' }
  if (n >= m) return { ok: false, reason: 'full' }
  return { ok: true, reason: '' }
}

function timeOf(v) {
  if (!v) return Infinity
  const t = v instanceof Date ? v.getTime() : new Date(v).getTime()
  return isNaN(t) ? Infinity : t
}

// 队长继任：给最早加入的成员。传进来的 members 已按 joinedAt 升序，
// 全部缺时间时退回「列表第一个」，不会返回空 —— 队长位悬空比选错人更麻烦。
function nextLeader(members, leavingMemberId) {
  const list = (members || []).filter(m => m && m._id !== leavingMemberId && m.memberId !== leavingMemberId)
  if (!list.length) return ''
  let best = list[0]
  let bestT = timeOf(best.joinedAt)
  for (let i = 1; i < list.length; i++) {
    const t = timeOf(list[i].joinedAt)
    if (t < bestT) {
      bestT = t
      best = list[i]
    }
  }
  return best._id || best.memberId || ''
}

function toISO(v) {
  if (!v) return ''
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : v.toISOString()
  if (typeof v === 'string') return v
  if (typeof v === 'number') {
    const d = new Date(v)
    return isNaN(d.getTime()) ? '' : d.toISOString()
  }
  return ''
}

// 队伍视图：云函数唯一回给前端的结构
// ⚠️ 出参白名单：成员只给 memberId（team_members 的 _id），**绝不回 openid**
//    前端用 memberId 做 wx:key 和「是不是我」的判断结果，不需要也不该拿到 openid。
// stats: { <openid>: { nickname, avatarUrl, total, days: ['YYYY-MM-DD'] } }
function buildTeamView(team, members, stats, opts) {
  const o = opts || {}
  const today = String(o.today || '')
  const meOpenid = String(o.meOpenid || '')
  const maxMembers = Number(o.maxMembers) > 0 ? Number(o.maxMembers) : MAX_MEMBERS
  const smap = stats || {}
  const leader = team && team.leaderOpenid ? String(team.leaderOpenid) : ''
  const daySet = Object.create(null)

  const rows = (members || []).map(m => {
    if (!m) return null
    const s = smap[m.openid] || {}
    const days = Array.isArray(s.days) ? s.days.filter(d => typeof d === 'string' && d) : []
    days.forEach(d => { daySet[d] = 1 })
    return {
      memberId: m._id || m.memberId || '',
      nickname: s.nickname || m.nickname || '',
      avatarUrl: s.avatarUrl || m.avatarUrl || '',
      title: s.title || '',            // 已装备称号 id，前端查 i18n 拿名字
      isMe: !!meOpenid && m.openid === meOpenid,
      isLeader: !!leader && m.openid === leader,
      todayDone: !!today && days.indexOf(today) >= 0,
      total: Number(s.total) || 0,
      joinedAt: toISO(m.joinedAt)
    }
  }).filter(r => r && r.memberId)

  // 排序：今日已打卡在前 → 总次数多在前 → 加入早在前
  // 只在这里排一次，前端不再排序，避免两处口径不一致
  rows.sort((a, b) => {
    if (a.todayDone !== b.todayDone) return a.todayDone ? -1 : 1
    if (b.total !== a.total) return b.total - a.total
    return timeOf(a.joinedAt) - timeOf(b.joinedAt)
  })

  let todayCount = 0
  let totalSuccess = 0
  rows.forEach(r => {
    if (r.todayDone) todayCount++
    totalSuccess += r.total
  })

  return {
    teamId: (team && team._id) || '',
    name: (team && team.name) || '',
    code: (team && team.code) || '',
    memberCount: rows.length,
    maxMembers,
    todayCount,
    todayTotal: rows.length,
    totalSuccess,
    activeDays: Object.keys(daySet).length,
    isLeader: !!meOpenid && leader === meOpenid,
    members: rows
  }
}

module.exports = {
  normalizeCode,
  hasConfusable,
  isValidCode,
  genCode,
  normalizeName,
  isValidName,
  memberDocId,
  canJoin,
  nextLeader,
  buildTeamView,
  MAX_MEMBERS,
  MAX_NAME_LEN,
  CODE_LEN,
  CODE_CHARS,
  MAX_DOC_ID
}
