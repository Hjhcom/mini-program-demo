// 云函数：userProfile 他人主页
// 入参三选一：
//   recordId        —— 动态记录 _id（从打卡广场点头像进入）
//   friendRecordId  —— 好友关系句柄（从好友列表进入）
//   requestId       —— 好友申请 _id（从「请求加你为好友」的通知进入）
//   uid             —— 对外随机句柄（从排行榜、点位头像墙进入）
// 服务端解析目标用户 openid；出参不回传 openid，只给白名单资料、打卡统计、最近动态与关系状态。
// relation 取值：self / friend / requestSent / requestReceived / stranger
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

// 打卡口径：排除 type='text' 的心情动态；早期记录无 type 字段一并保留。
const nonTextType = db.command.or([db.command.exists(false), db.command.neq('text')])

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { code: -1, msg: '请先登录' }

  const recordId = String(event.recordId || '')
  const friendRecordId = String(event.friendRecordId || '')
  const requestId = String(event.requestId || '')
  const uid = String(event.uid || '')
  if (!recordId && !friendRecordId && !requestId && !uid) return { code: -1, msg: '缺少用户信息' }

  try {
    let targetOpenid = ''
    let relation = 'stranger'
    let myFriendRecordId = ''
    let pendingRequestId = ''

    // 从好友关系句柄进入：归属校验后取对方 openid
    if (friendRecordId) {
      const rel = await db.collection('friends')
        .where({ _id: friendRecordId, userOpenid: OPENID })
        .limit(1)
        .get()
      if (rel.data.length === 0) return { code: -1, msg: '对方不存在' }
      targetOpenid = rel.data[0].friendOpenid
      myFriendRecordId = rel.data[0]._id
      relation = 'friend'
    } else if (requestId) {
      // 从申请通知进入：where 带 toOpenid，拿到别人的申请 id 也查不出来
      const req = await db.collection('friend_requests')
        .where({ _id: requestId, toOpenid: OPENID })
        .limit(1)
        .get()
      if (req.data.length === 0) return { code: -1, msg: '申请不存在' }
      targetOpenid = req.data[0].fromOpenid
      if (req.data[0].status === 'pending') {
        relation = 'requestReceived'
        pendingRequestId = req.data[0]._id
      }
      // status 已不是 pending：下面按是否已是好友重新判定，不会卡在「待处理」
    } else if (uid) {
      // 从排行榜 / 点位头像墙进入：uid 是随机句柄，反查出 openid 只发生在服务端
      const uRes = await db.collection('users').where({ uid }).limit(1).get()
      const u = uRes.data[0]
      if (!u || !u.openid) return { code: -1, msg: '对方不存在' }
      targetOpenid = u.openid
    } else {
      // 从动态记录进入：服务端解析作者，前端始终拿不到 openid
      const rec = await db.collection('records').doc(recordId).get()
      if (!rec.data) return { code: -1, msg: '动态不存在' }
      targetOpenid = rec.data.openid
    }

    if (targetOpenid !== OPENID) {
      // 关系以 friends 表为准（申请通过后 relation 必须是 friend，不能靠申请状态推断）
      if (relation !== 'friend') {
        const rel = await db.collection('friends')
          .where({ userOpenid: OPENID, friendOpenid: targetOpenid })
          .limit(1)
          .get()
        if (rel.data.length > 0) {
          relation = 'friend'
          myFriendRecordId = rel.data[0]._id
        }
      }

      // 还不是好友时，才去看有没有在途申请（两个方向都要看，否则会显示成陌生人可重复申请）
      if (relation !== 'friend') {
        if (!pendingRequestId) {
          const incoming = await db.collection('friend_requests')
            .where({ fromOpenid: targetOpenid, toOpenid: OPENID, status: 'pending' })
            .limit(1)
            .get()
          if (incoming.data.length > 0) {
            relation = 'requestReceived'
            pendingRequestId = incoming.data[0]._id
          }
        }
        if (relation !== 'requestReceived') {
          const outgoing = await db.collection('friend_requests')
            .where({ fromOpenid: OPENID, toOpenid: targetOpenid, status: 'pending' })
            .limit(1)
            .get()
          if (outgoing.data.length > 0) {
            relation = 'requestSent'
            pendingRequestId = outgoing.data[0]._id
          }
        }
      }
    }

    if (targetOpenid === OPENID) relation = 'self'

    // 用户资料
    const userRes = await db.collection('users').where({ openid: targetOpenid }).limit(1).get()
    const user = userRes.data[0]
    if (!user) return { code: -1, msg: '对方账号不存在' }

    // 打卡统计（排除纯文字动态）
    const countRes = await db.collection('records')
      .where({ openid: targetOpenid, type: nonTextType }).count()
    const successRes = await db.collection('records')
      .where({ openid: targetOpenid, matched: true, type: nonTextType }).count()
    const lastRes = await db.collection('records')
      .where({ openid: targetOpenid, type: nonTextType })
      .orderBy('createTime', 'desc')
      .limit(1)
      .get()

    // 最近 5 条打卡动态
    const recentRes = await db.collection('records')
      .where({ openid: targetOpenid, matched: true, type: nonTextType })
      .orderBy('createTime', 'desc')
      .limit(5)
      .get()
    // 头像和这 5 张打卡照片一起换 https（同一次调用，少一次往返）
    const fileMap = await toTempUrls(
      [user.avatarUrl].concat(recentRes.data.map(r => r.photoFileID))
    )
    const recent = recentRes.data.map(r => ({
      _id: r._id,
      pointName: r.pointName || '',
      spell: r.spell || '',
      createTime: r.createTime,
      photoFileID: fileMap[r.photoFileID] || ''
    }))

    return {
      code: 0,
      relation,
      friendRecordId: myFriendRecordId,
      requestId: pendingRequestId,
      profile: {
        nickname: user.nickname || '打卡玩家',
        avatarUrl: fileMap[user.avatarUrl] || '',
        total: countRes.total,
        success: successRes.total,
        lastTime: lastRes.data.length ? lastRes.data[0].createTime : null,
        recent
      }
    }
  } catch (e) {
    console.error('查询他人主页失败：', e)
    return { code: -1, msg: '查询失败：' + (e.errMsg || e.message) }
  }
}
