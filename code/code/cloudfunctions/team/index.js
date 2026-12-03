// 云函数：team 组队打卡
// action：
//  - create  { name }  建队（自动成为队长），生成 6 位邀请码
//  - join    { code }  用邀请码加入
//  - preview { code }  入队前看队名/人数（分享卡片落地用）
//  - mine              我的队伍详情（成员 + 今日进度 + 打卡统计）；没队伍返回 team: null
//  - leave             退出（队长退出自动转移给最早加入的人；最后一人退出则解散）
//  - rename  { name }  队长改名
// 依赖集合：teams、team_members、users、records
//
// 数据模型的关键取舍：**成员不存进队伍文档的数组**，而是独立的 team_members 集合，
//   _id = tmem_<teamId>_<openid> 确定性拼接。
//   理由：数组要在「判断满员 → 写入」之间读改写，并发下会超员；退队、队长转移也都是读改写。
//   独立集合把「一人一队」交给 _id 主键 + 状态查询，并发连点写不出两条。
//   代价是没有「一条记录拿到全部成员」，需要一次额外查询 —— 8 人队伍完全承受得起。
//
// ⚠️ 出参一律不回 openid（团队约定），成员对外只给 memberId（team_members 的 _id）。

const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()

// cloud:// → https 临时链接（服务端管理员身份，不受云存储读权限限制）
// 客户端 wx.cloud.getTempFileURL 用的是当前用户身份，云存储若是「仅创建者可读写」，
// 别人的头像取不到链接 —— 界面上就是「只看得到自己，别人的全空白」。
async function toTempUrls(fileIDs) {
  const uniq = [...new Set((fileIDs || []).filter(id => id && String(id).indexOf('cloud://') === 0))]
  const map = {}
  if (uniq.length === 0) return map
  try {
    const res = await cloud.getTempFileURL({ fileList: uniq })
    ;(res.fileList || []).forEach(f => {
      if (f.status === 0 && f.tempFileURL) map[f.fileID] = f.tempFileURL
    })
  } catch (e) {
    console.error('getTempFileURL 失败：', e)
  }
  return map
}
const _ = db.command
const $ = db.command.aggregate

const T = require('./lib/team')

// 北京时间日期串，与 getBadges 的 dayKey 口径一致（UTC+8）
function dayKeyOf(date) {
  const d = date instanceof Date ? date : new Date()
  if (isNaN(d.getTime())) return ''
  const bj = new Date(d.getTime() + 8 * 3600 * 1000)
  const y = bj.getUTCFullYear()
  const m = bj.getUTCMonth() + 1
  const day = bj.getUTCDate()
  return y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day
}

function isDupIdError(e) {
  const msg = String((e && (e.errMsg || e.message)) || '')
  return /duplicate|E11000|already exists/i.test(msg)
}

function isMissingCollection(e) {
  const msg = String((e && (e.errMsg || e.message)) || '')
  return /502005|collection not exists|not exist/i.test(msg)
}

// 我当前的队伍成员记录（一人一队，最多一条）
async function getMyMembership(openid) {
  const res = await db.collection('team_members').where({ openid }).limit(1).get()
  return res.data[0] || null
}

// 按 _id 查队伍。不用 doc(id).get() —— 记录不存在时它会抛异常，走不到「队伍已解散」的兜底
async function getTeam(teamId) {
  if (!teamId) return null
  const res = await db.collection('teams').where({ _id: teamId }).limit(1).get()
  return res.data[0] || null
}

async function getMembers(teamId) {
  const res = await db.collection('team_members')
    .where({ teamId })
    .orderBy('joinedAt', 'asc')
    .limit(T.MAX_MEMBERS)
    .get()
  return res.data
}

// 一次聚合拿全队每人的「成功次数 + 打卡日集合」
// 打卡日集合用来算今日状态与队伍活跃天数，避免再按人循环查询（8 人就是 8 次往返）
async function fetchMemberStats(openids) {
  const ids = (openids || []).filter(Boolean)
  const out = {}
  if (!ids.length) return out

  const uRes = await db.collection('users').where({ openid: _.in(ids) }).limit(100).get()
  // 队伍成员头像同样要服务端换链接，否则队员列表只有自己头像是亮的
  const urlMap = await toTempUrls(uRes.data.map(u => u.avatarUrl))
  uRes.data.forEach(u => {
    out[u.openid] = { nickname: u.nickname || '', avatarUrl: urlMap[u.avatarUrl] || '', title: u.title || '' }
  })

  const agg = await db.collection('records').aggregate()
    .match({ openid: _.in(ids), matched: true })
    .group({ _id: '$openid', total: $.sum(1), days: $.addToSet('$dayKey') })
    .limit(100)
    .end()

  ;(agg.list || []).forEach(g => {
    const s = out[g._id] || (out[g._id] = {})
    s.total = g.total
    // 早期记录没有 dayKey（数组里可能是 null），过滤掉，否则会把「活跃天数」算多一天
    s.days = (g.days || []).filter(d => typeof d === 'string' && d)
  })
  return out
}

// 校验并归一化邀请码，错误时返回可直接回给前端的提示
function checkCode(raw) {
  const code = T.normalizeCode(raw)
  if (T.hasConfusable(code)) return { code: '', msg: '邀请码里不会出现 0、1、O、I、L，请核对一下' }
  if (!T.isValidCode(code)) return { code: '', msg: '邀请码是 6 位字母或数字' }
  return { code, msg: '' }
}

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action

  try {
    // ===== 建队 =====
    if (action === 'create') {
      if (!T.isValidName(event.name)) {
        return { code: -1, msg: '队伍名称需要 1~' + T.MAX_NAME_LEN + ' 个字' }
      }
      const name = T.normalizeName(event.name)
      if (await getMyMembership(OPENID)) {
        return { code: -1, msg: '你已经在一个队伍里了，先退出才能创建' }
      }

      // 邀请码查重：6 位 × 32 字符集，撞码概率极低，最多试 5 次足够
      let code = ''
      for (let i = 0; i < 5; i++) {
        const c = T.genCode()
        const dup = await db.collection('teams').where({ code: c }).count()
        if (dup.total === 0) { code = c; break }
      }
      if (!code) return { code: -1, msg: '邀请码生成失败，请重试一次' }

      const addRes = await db.collection('teams').add({
        data: { name: name, code: code, leaderOpenid: OPENID, createdAt: db.serverDate() }
      })
      await db.collection('team_members').add({
        data: {
          _id: T.memberDocId(addRes._id, OPENID),
          teamId: addRes._id,
          openid: OPENID,
          joinedAt: db.serverDate()
        }
      })
      // 邀请码不回在这里：前端建队后统一再调一次 mine 拿完整详情，
      // 少一处「同一个东西两个来源」的隐患
      return { code: 0, teamId: addRes._id }
    }

    // ===== 用邀请码加入 =====
    if (action === 'join') {
      const r = checkCode(event.code)
      if (!r.code) return { code: -1, msg: r.msg }

      const tRes = await db.collection('teams').where({ code: r.code }).limit(1).get()
      if (tRes.data.length === 0) return { code: -1, msg: '没有找到这个队伍，请核对邀请码' }
      const team = tRes.data[0]

      const mem = await getMyMembership(OPENID)
      if (mem) {
        if (mem.teamId === team._id) return { code: 0, already: true, teamId: team._id }
        return { code: -1, msg: '你已经在一个队伍里了，先退出再加入' }
      }

      const cnt = await db.collection('team_members').where({ teamId: team._id }).count()
      if (!T.canJoin(cnt.total, T.MAX_MEMBERS).ok) {
        return { code: -1, msg: '这个队伍已经满员了（' + T.MAX_MEMBERS + ' 人）' }
      }

      try {
        await db.collection('team_members').add({
          data: {
            _id: T.memberDocId(team._id, OPENID),
            teamId: team._id,
            openid: OPENID,
            joinedAt: db.serverDate()
          }
        })
      } catch (e) {
        // 并发连点：同一个确定性 _id 撞车，说明已经加进去了，按成功处理
        if (!isDupIdError(e)) throw e
      }
      return { code: 0, already: false, teamId: team._id }
    }

    // ===== 入队前预览（分享卡片落地）=====
    if (action === 'preview') {
      const r = checkCode(event.code)
      if (!r.code) return { code: -1, msg: r.msg }

      const tRes = await db.collection('teams').where({ code: r.code }).limit(1).get()
      if (tRes.data.length === 0) return { code: -1, msg: '没有找到这个队伍，请核对邀请码' }
      const team = tRes.data[0]
      const cnt = await db.collection('team_members').where({ teamId: team._id }).count()
      const mem = await getMyMembership(OPENID)

      return {
        code: 0,
        name: team.name,
        memberCount: cnt.total,
        maxMembers: T.MAX_MEMBERS,
        full: cnt.total >= T.MAX_MEMBERS,
        joined: !!(mem && mem.teamId === team._id),
        inOtherTeam: !!(mem && mem.teamId !== team._id)
      }
    }

    // ===== 我的队伍 =====
    if (action === 'mine') {
      const mem = await getMyMembership(OPENID)
      if (!mem) return { code: 0, team: null }

      const team = await getTeam(mem.teamId)
      if (!team) {
        // 队伍被解散但成员记录残留：顺手清掉，否则这个用户永远建不了队
        await db.collection('team_members').doc(mem._id).remove().catch(() => {})
        return { code: 0, team: null }
      }

      const members = await getMembers(team._id)
      const stats = await fetchMemberStats(members.map(m => m.openid))
      const view = T.buildTeamView(team, members, stats, {
        today: dayKeyOf(new Date()),
        meOpenid: OPENID,
        maxMembers: T.MAX_MEMBERS
      })
      return { code: 0, team: view }
    }

    // ===== 退出队伍 =====
    if (action === 'leave') {
      const mem = await getMyMembership(OPENID)
      if (!mem) return { code: -1, msg: '你还没有加入队伍' }

      const team = await getTeam(mem.teamId)
      if (!team) {
        await db.collection('team_members').doc(mem._id).remove().catch(() => {})
        return { code: 0, disbanded: true }
      }

      const members = await getMembers(team._id)
      await db.collection('team_members').doc(mem._id).remove()

      const others = members.filter(m => m._id !== mem._id)
      if (others.length === 0) {
        // 最后一个人退出：队伍没意义了，直接解散，避免留下空队占着邀请码
        await db.collection('teams').doc(team._id).remove()
        return { code: 0, disbanded: true }
      }

      if (team.leaderOpenid === OPENID) {
        const nextId = T.nextLeader(members, mem._id)
        const next = others.filter(m => m._id === nextId)[0] || others[0]
        await db.collection('teams').doc(team._id).update({ data: { leaderOpenid: next.openid } })
        return { code: 0, transferred: true }
      }

      return { code: 0 }
    }

    // ===== 改名（队长）=====
    if (action === 'rename') {
      if (!T.isValidName(event.name)) {
        return { code: -1, msg: '队伍名称需要 1~' + T.MAX_NAME_LEN + ' 个字' }
      }
      const mem = await getMyMembership(OPENID)
      if (!mem) return { code: -1, msg: '你还没有加入队伍' }
      const team = await getTeam(mem.teamId)
      if (!team) return { code: -1, msg: '队伍已解散' }
      if (team.leaderOpenid !== OPENID) return { code: -1, msg: '只有队长可以修改队名' }

      await db.collection('teams').doc(team._id).update({ data: { name: T.normalizeName(event.name) } })
      return { code: 0 }
    }

    return { code: -1, msg: '未知操作' }
  } catch (e) {
    console.error('team 云函数失败：', e)
    if (isMissingCollection(e)) return { code: -1, msg: '队伍集合未创建，请联系管理员' }
    return { code: -1, msg: '操作失败：' + (e.errMsg || e.message) }
  }
}
