// 云函数：friends 好友 PK
// 作用：
//  - action=list          ：返回我的好友列表（含每个好友的打卡统计）
//  - action=pk            ：传入 friendRecordId，返回我和对方的打卡数据对比
//  - action=add           ：传入 inviteCode，通过邀请码添加好友（写入双向好友关系）
//  - action=request       ：传入 recordId（对方任意一条动态），发好友申请（F-49）
//  - action=handleRequest ：传入 requestId + accept，同意/拒绝好友申请（F-49）
// 依赖集合：friends（好友关系）、users（用户）、records（打卡记录）、friend_requests（好友申请）
//
// ⚠️ 出参一律不返回 openid（团队约定：云函数对外只给白名单字段）
//   对外的好友标识统一用「好友关系记录的 _id」，下文称 recordId：
//    - 客户端无权读 friends 集合，拿到 recordId 也关联不到任何用户信息；
//    - pk 时用 recordId + userOpenid 一起查，天然带归属校验 —— 只能 PK 自己的好友，
//      拿别人的 id 也查不出东西，比传 openid 更难被越权探测；
//    - 若返回 openid，就会留下「前端传 openid → 服务端认身份」的误用空间。
//      本项目所有云函数的身份一律取自 cloud.getWXContext()，绝不信前端传来的身份。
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

// 打卡口径：排除 type='text' 的心情动态；早期打卡记录没有 type 字段，一并保留。
// 好友 PK 的总次数、成功次数、最近打卡时间都只统计真正的打卡记录。
const nonTextType = db.command.or([db.command.exists(false), db.command.neq('text')])

// 取某用户的打卡统计：总次数 / 成功次数 / 最近打卡时间
async function getUserStats(openid) {
  const userRes = await db.collection('users').where({ openid }).limit(1).get()
  const user = userRes.data[0]
  if (!user) return null

  const countRes = await db.collection('records').where({ openid, type: nonTextType }).count()
  const successRes = await db.collection('records').where({ openid, matched: true, type: nonTextType }).count()
  const lastRes = await db.collection('records')
    .where({ openid, type: nonTextType })
    .orderBy('createTime', 'desc')
    .limit(1)
    .get()

  // 头像换 https：好友列表与 PK 页都要显示对方头像，客户端换链接拿不到别人的文件
  const urlMap = await toTempUrls([user.avatarUrl])

  // ⚠️ 这里不能返回 openid：本函数的结果会直接进 list / pk 的出参
  return {
    nickname: user.nickname || '打卡玩家',
    avatarUrl: urlMap[user.avatarUrl] || '',
    inviteCode: user.inviteCode || '',
    total: countRes.total,
    success: successRes.total,
    lastTime: lastRes.data.length ? lastRes.data[0].createTime : null
  }
}

// 建立双向好友关系（各插一条），并给对方写「成为好友」通知。
// 两处调用（邀请码直加 / 同意申请）共用，避免两边写岔出「只有单向关系」——
// 单向的后果是：我列表里有你，你列表里没我，PK 时一方能点另一方不能。
// via='request' 用于把通知文案换成「通过了你的好友申请」，否则文案会对不上。
async function makeFriends(meOpenid, targetOpenid, via) {
  const mine = await db.collection('friends').add({
    data: { userOpenid: meOpenid, friendOpenid: targetOpenid, createdAt: db.serverDate() }
  })
  const theirs = await db.collection('friends').add({
    data: { userOpenid: targetOpenid, friendOpenid: meOpenid, createdAt: db.serverDate() }
  })

  // 通知发给对方；friendRecordId 存「对方名下那条关系」的句柄，
  // 对方点通知时原样传给 userProfile，由云函数按归属校验解析到我的主页，全程不回 openid。
  try {
    const data = {
      toOpenid: targetOpenid,
      fromOpenid: meOpenid,
      type: 'friend',
      friendRecordId: theirs._id,
      read: false,
      createTime: db.serverDate()
    }
    if (via) data.via = via
    await db.collection('notifications').add({ data })
  } catch (e) {
    // 通知失败不能连累好友关系已经建立的事实
    console.error('写好友通知失败：', e)
  }

  return { mineId: mine._id, theirsId: theirs._id }
}

// 今天 0 点（服务器时区）。用于每日申请上限。
function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

// 每日最多发起的申请数。陌生人场景下没有这道闸，一个人可以把你全网点一遍。
const DAILY_REQUEST_LIMIT = 20

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action

  try {
    // ===== 好友列表 =====
    if (action === 'list') {
      const res = await db.collection('friends')
        .where({ userOpenid: OPENID })
        .orderBy('createdAt', 'desc')
        .limit(100)
        .get()

      const friends = []
      for (const f of res.data) {
        const s = await getUserStats(f.friendOpenid)
        // recordId（好友关系记录的 _id）是前端唯一能拿到的好友句柄，pk 时原样传回来
        if (s) friends.push(Object.assign({ recordId: f._id }, s))
      }
      return { code: 0, friends: friends }
    }

    // ===== PK 对比 =====
    if (action === 'pk') {
      // 前端只传好友关系记录的 _id（list 出参里的 recordId），不传 openid
      const friendRecordId = String(event.friendRecordId || '')
      if (!friendRecordId) return { code: -1, msg: '缺少好友信息' }

      // 取关系记录 + 校验归属：where 里带 userOpenid，不是我的好友关系就查不出来
      // ⚠️ 别用 doc(friendRecordId).get()：记录不存在时会抛异常，走不到下面的兜底
      const rel = await db.collection('friends')
        .where({ _id: friendRecordId, userOpenid: OPENID })
        .limit(1)
        .get()
      if (rel.data.length === 0) return { code: -1, msg: '你们还不是好友' }
      const friendOpenid = rel.data[0].friendOpenid

      const me = await getUserStats(OPENID)
      const friend = await getUserStats(friendOpenid)
      if (!me) return { code: -1, msg: '请先登录' }
      if (!friend) return { code: -1, msg: '对方账号不存在' }

      return { code: 0, me: me, friend: friend }
    }

    // ===== 通过邀请码添加好友 =====
    if (action === 'add') {
      const inviteCode = String(event.inviteCode || '').toUpperCase().trim()
      if (!/^[A-Z0-9]{6}$/.test(inviteCode)) {
        return { code: -1, msg: '邀请码格式不正确' }
      }

      // 找邀请码对应的用户
      const target = await db.collection('users').where({ inviteCode }).limit(1).get()
      if (target.data.length === 0) return { code: -1, msg: '邀请码不存在，请核对' }
      const friend = target.data[0]
      if (friend.openid === OPENID) return { code: -1, msg: '不能添加自己为好友' }

      // 已是好友则直接返回
      const exist = await db.collection('friends')
        .where({ userOpenid: OPENID, friendOpenid: friend.openid })
        .limit(1)
        .get()
      if (exist.data.length > 0) {
        return { code: 0, already: true, friend: { recordId: exist.data[0]._id, nickname: friend.nickname } }
      }

      // 插入双向好友关系（各一条），并留下「我 → 对方」那条的 _id 作为对外句柄
      const rel = await makeFriends(OPENID, friend.openid)

      return { code: 0, already: false, friend: { recordId: rel.mineId, nickname: friend.nickname } }
    }

    // ===== 发起好友申请（F-49）=====
    // 入参 recordId：对方任意一条动态的 _id（从打卡广场点头像进来时页面已经持有）。
    // 用动态做句柄而不是 openid，与 userProfile 的入参保持一致，前端全程拿不到 openid。
    if (action === 'request') {
      // 两种句柄二选一：
      //   recordId —— 从打卡广场 / 任务动态点头像进来（页面手里有那条动态）
      //   uid      —— 从排行榜、点位头像墙进来（手里只有随机句柄，没有动态）
      // 少了 uid 这一支，新加的「榜单可点」就只做到一半：能进主页，但加不了好友。
      const recordId = String(event.recordId || '')
      const uid = String(event.uid || '')
      if (!recordId && !uid) return { code: -1, msg: '缺少用户信息' }

      let targetOpenid = ''
      if (uid) {
        const uRes = await db.collection('users').where({ uid }).limit(1).get()
        const u = uRes.data[0]
        if (!u || !u.openid) return { code: -1, msg: '对方不存在' }
        targetOpenid = u.openid
      } else {
        const rec = await db.collection('records').doc(recordId).get()
        if (!rec.data) return { code: -1, msg: '动态不存在' }
        targetOpenid = rec.data.openid
      }
      if (targetOpenid === OPENID) return { code: -1, msg: '不能添加自己为好友' }

      // 已是好友：不重复建关系，直接告诉前端结果
      const exist = await db.collection('friends')
        .where({ userOpenid: OPENID, friendOpenid: targetOpenid })
        .limit(1)
        .get()
      if (exist.data.length > 0) {
        return { code: 0, already: true, friendRecordId: exist.data[0]._id }
      }

      // 对方已经申请过我：这次点击等于同意，直接互加。
      // 不做这个的话会出现「两个人都点了申请，然后各自等对方同意」的死锁。
      const reverse = await db.collection('friend_requests')
        .where({ fromOpenid: targetOpenid, toOpenid: OPENID, status: 'pending' })
        .limit(1)
        .get()
      if (reverse.data.length > 0) {
        const rel = await makeFriends(OPENID, targetOpenid, 'request')
        await db.collection('friend_requests').doc(reverse.data[0]._id).update({
          data: { status: 'accepted', handledAt: db.serverDate() }
        })
        return { code: 0, autoAccepted: true, friendRecordId: rel.mineId }
      }

      // 同一对用户只留一条申请记录：被拒后重新申请复用同一条，避免表被刷爆。
      const mine = await db.collection('friend_requests')
        .where({ fromOpenid: OPENID, toOpenid: targetOpenid })
        .limit(1)
        .get()

      if (mine.data.length > 0 && mine.data[0].status === 'pending') {
        return { code: 0, pending: true, requestId: mine.data[0]._id }
      }

      // 每日上限：放在复用分支之后、写入之前，失败不消耗次数
      const cnt = await db.collection('friend_requests')
        .where({ fromOpenid: OPENID, createdAt: db.command.gte(startOfToday()) })
        .count()
      if (cnt.total >= DAILY_REQUEST_LIMIT) {
        return { code: -1, msg: '今日申请次数已达上限，明天再试' }
      }

      let requestId = ''
      if (mine.data.length > 0) {
        requestId = mine.data[0]._id
        await db.collection('friend_requests').doc(requestId).update({
          data: { status: 'pending', createdAt: db.serverDate(), handledAt: null }
        })
      } else {
        const add = await db.collection('friend_requests').add({
          data: {
            fromOpenid: OPENID,
            toOpenid: targetOpenid,
            status: 'pending',
            createdAt: db.serverDate(),
            handledAt: null
          }
        })
        requestId = add._id
      }

      // 给对方写申请通知。requestId 是随机 _id，不含 openid，可以安全给前端。
      try {
        await db.collection('notifications').add({
          data: {
            toOpenid: targetOpenid,
            fromOpenid: OPENID,
            type: 'friendRequest',
            requestId: requestId,
            read: false,
            createTime: db.serverDate()
          }
        })
      } catch (e) {
        console.error('写好友申请通知失败：', e)
      }

      return { code: 0, pending: true, requestId: requestId }
    }

    // ===== 处理好友申请：同意 / 拒绝（F-49）=====
    if (action === 'handleRequest') {
      const requestId = String(event.requestId || '')
      const accept = event.accept === true
      if (!requestId) return { code: -1, msg: '缺少申请信息' }

      // 归属校验：where 里必须带 toOpenid，否则拿到别人的 requestId 就能代收申请
      const reqRes = await db.collection('friend_requests')
        .where({ _id: requestId, toOpenid: OPENID })
        .limit(1)
        .get()
      if (reqRes.data.length === 0) return { code: -1, msg: '申请不存在' }
      const req = reqRes.data[0]

      // 已经处理过：幂等返回，避免连点两次建出两套关系
      if (req.status !== 'pending') {
        return { code: 0, done: true, accepted: req.status === 'accepted' }
      }

      if (!accept) {
        await db.collection('friend_requests').doc(requestId).update({
          data: { status: 'rejected', handledAt: db.serverDate() }
        })
        return { code: 0, done: true, accepted: false }
      }

      const rel = await makeFriends(OPENID, req.fromOpenid, 'request')
      await db.collection('friend_requests').doc(requestId).update({
        data: { status: 'accepted', handledAt: db.serverDate() }
      })

      return { code: 0, done: true, accepted: true, friendRecordId: rel.mineId }
    }

    // ===== 解除好友：删除双向两条关系 =====
    if (action === 'remove') {
      const friendRecordId = String(event.friendRecordId || '')
      if (!friendRecordId) return { code: -1, msg: '缺少好友信息' }

      // 归属校验：只能解除自己名下的关系记录
      const rel = await db.collection('friends')
        .where({ _id: friendRecordId, userOpenid: OPENID })
        .limit(1)
        .get()
      if (rel.data.length === 0) return { code: -1, msg: '你们还不是好友' }
      const friendOpenid = rel.data[0].friendOpenid

      await db.collection('friends')
        .where({ userOpenid: OPENID, friendOpenid: friendOpenid })
        .remove()
      await db.collection('friends')
        .where({ userOpenid: friendOpenid, friendOpenid: OPENID })
        .remove()

      return { code: 0 }
    }

    return { code: -1, msg: '未知操作' }
  } catch (e) {
    console.error('friends 云函数失败：', e)
    return { code: -1, msg: '操作失败：' + (e.errMsg || e.message) }
  }
}
