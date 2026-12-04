// 点位详情：点位信息 + 最近打卡照片墙 + 打卡人数排行
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// cloud:// → https 临时链接（服务端管理员身份，不受云存储读权限限制）
// 客户端 wx.cloud.getTempFileURL 只对「自己的文件」有效，别人的头像/照片取不到链接。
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

exports.main = async (event) => {
  const { pointId } = event
  if (!pointId) return { code: -1, msg: '缺少点位ID' }

  try {
    // 点位信息
    const pointRes = await db.collection('points').doc(pointId).get()
    if (!pointRes.data) return { code: -1, msg: '点位不存在' }
    const point = pointRes.data

    // 最近 20 条成功打卡（带照片的优先）
    const recordsRes = await db.collection('records')
      .where({ pointId, matched: true })
      .orderBy('createTime', 'desc')
      .limit(20)
      .get()

    // 按用户去重统计打卡次数
    // F-53：重复打卡不计入 —— 否则同一个人当天连打 3 次就能挤掉别人的排行位置
    const userCount = {}
    recordsRes.data.forEach(r => {
      if (r.repeat === true) return
      const k = r.openid
      userCount[k] = (userCount[k] || 0) + 1
    })

    // 查这些用户的昵称头像
    const openids = Object.keys(userCount).slice(0, 10)
    let users = []
    if (openids.length > 0) {
      const usersRes = await db.collection('users')
        .where({ openid: db.command.in(openids) })
        .limit(20)
        .get()
      users = usersRes.data
    }
    const userMap = {}
    users.forEach(u => { userMap[u.openid] = u })

    // 头像与照片一起换 https（本页都是「别人」的文件，客户端换不出来）
    const fileMap = await toTempUrls(
      users.map(u => u.avatarUrl).concat(recordsRes.data.map(r => r.photoFileID))
    )

    // 组装照片墙
    const photos = recordsRes.data
      .filter(r => r.photoFileID)
      .slice(0, 12)
      .map(r => ({
        fileID: fileMap[r.photoFileID] || '',
        nickname: (userMap[r.openid] && userMap[r.openid].nickname) || '打卡玩家',
        createTime: r.createTime
      }))

    // 排行
    const rankList = Object.entries(userCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([oid, count]) => ({
        nickname: (userMap[oid] && userMap[oid].nickname) || '打卡玩家',
        avatarUrl: fileMap[(userMap[oid] || {}).avatarUrl] || '',
        // F-54：随机句柄，前端拿它跳他人主页（不回传 openid）
        uid: (userMap[oid] || {}).uid || '',
        count
      }))

    // 总次数单独 count：recordsRes 只取最近 20 条，用 length 会永远封顶在 20。
    // F-53：排除重复打卡，口径与点位热度榜一致（_.neq(true) 才会匹配缺失字段的老记录）
    let totalCheckins = recordsRes.data.filter(r => r.repeat !== true).length
    try {
      const cntRes = await db.collection('records')
        .where({ pointId, matched: true, repeat: db.command.neq(true) })
        .count()
      totalCheckins = cntRes.total
    } catch (e) {
      console.error('总数统计失败（回落到最近 20 条的条数）：', e)
    }

    return {
      code: 0,
      point: {
        _id: point._id,
        name: point.name,
        spell: point.spell,
        radius: point.radius
      },
      totalCheckins: totalCheckins,
      photoWall: photos,
      rankList
    }
  } catch (e) {
    console.error('点位详情失败：', e)
    return { code: -1, msg: '查询失败：' + (e.errMsg || e.message) }
  }
}
