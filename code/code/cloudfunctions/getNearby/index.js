// 云函数：getNearby 动态列表
// 作用：
//  - feedType=nearby（默认）：所有人最近的成功打卡记录，按时间倒序
//  - feedType=friends：只看好友 + 自己的动态
// 出参白名单：不回传 openid，只给前端展示需要的字段；isMine 标识是否为本人动态
//
// F-40 两处分页/统计修正：
//  1. 分页从 skip 改成游标（keyset）。skip 的偏移量是「从最新往下数第 N 条」，
//     翻页途中只要有人发新动态，整体位置就后移，会翻出重复条目；有人删则漏条。
//     游标只依赖「上一页最后一条的 createTime」，插入删除都不影响已翻过的范围。
//  2. 评论数改用聚合分组统计。原来是把这页所有评论 .get() 回来在内存里数，
//     但云函数端 .get() 默认只回 100 条，一页 20 条动态的评论加起来超过 100 条就静默少算。
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const $ = db.command.aggregate

const PAGE_SIZE = 20

// cloud:// fileID → https 临时链接。
// 为什么必须放服务端：客户端 wx.cloud.getTempFileURL 用的是「当前登录用户」身份，
// 云存储权限若是「仅创建者可读写」，别人的文件根本取不到链接——表现就是
// 打卡广场里「只看得到自己的头像，别人的全是空白」，照片同理。
// 云函数用管理员身份调用，不受存储读权限限制（与 getPointUsers / getRanking 同一套做法）。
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
    // 换链接失败不影响主流程：前端会退回「昵称首字」占位头像
    console.error('getTempFileURL 失败：', e)
  }
  return map
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const feedType = event.feedType === 'friends' ? 'friends' : 'nearby'
  // 游标：上一页最后一条的 createTime（毫秒时间戳），0/缺省表示第一页
  const cursor = Number(event.cursor) || 0

  try {
    // 条件一次性拼好再 where：
    // 连续 .where() 是否合并条件依赖 SDK 实现，拼成一个对象没有歧义
    const cond = {
      matched: true,
      // F-42：被举报达到阈值的动态不再出现（reportFeed 写入 hidden:true）。
      // 用 neq(true) 而不是 eq(false)：存量记录根本没有 hidden 字段，
      // $ne 对「字段不存在」判为真，eq(false) 会把它们全部漏掉 —— 那样一上线信息流就空了。
      hidden: _.neq(true)
    }

    // 关注 tab：只看好友 + 自己
    if (feedType === 'friends') {
      if (!OPENID) return { code: 0, list: [], hasMore: false }
      const friendRes = await db.collection('friends')
        .where({ userOpenid: OPENID })
        .limit(200)
        .get()
      const openids = friendRes.data.map(f => f.friendOpenid)
      openids.push(OPENID) // 自己也看得到自己的动态
      cond.openid = _.in(openids)
    }

    // 游标条件：严格小于上一页最后一条的时间（倒序往前取）
    if (cursor > 0) cond.createTime = _.lt(new Date(cursor))

    // 1. 查记录（不再用 skip）
    const res = await db.collection('records')
      .where(cond)
      .orderBy('createTime', 'desc')
      .limit(PAGE_SIZE)
      .get()

    if (res.data.length === 0) {
      return { code: 0, list: [], hasMore: false }
    }
    const hasMore = res.data.length === PAGE_SIZE

    // 2. 批量查用户昵称头像
    const openids = [...new Set(res.data.map(r => r.openid))]
    const userRes = await db.collection('users')
      .where({ openid: _.in(openids) })
      .field({ openid: true, nickname: true, avatarUrl: true })
      .get()

    const userMap = {}
    userRes.data.forEach(u => {
      userMap[u.openid] = {
        nickname: u.nickname || '打卡玩家',
        avatarUrl: u.avatarUrl || ''
      }
    })

    // 2.1 头像与打卡照片统一换 https 临时链接（必须在服务端做，见文件头 toTempUrls 说明）
    const urlMap = await toTempUrls(
      userRes.data.map(u => u.avatarUrl).concat(res.data.map(r => r.photoFileID))
    )

    // 3. 批量查评论数：聚合分组，不受 .get() 的 100 条上限影响
    const recordIds = res.data.map(r => r._id)
    let commentMap = {}
    try {
      const aggRes = await db.collection('comments')
        .aggregate()
        .match({ recordId: _.in(recordIds) })
        .group({ _id: '$recordId', n: $.sum(1) })
        .end()
      ;(aggRes.list || []).forEach(g => {
        commentMap[g._id] = g.n
      })
    } catch (e) {
      // comments 集合不存在时评论数都是 0
      console.error('统计评论数失败：', e)
    }

    // 4. 组装出参
    const list = res.data.map(r => {
      const u = userMap[r.openid] || { nickname: '打卡玩家', avatarUrl: '' }
      const likes = r.likes || []
      const type = r.type || 'checkin'
      return {
        _id: r._id,
        type: type,
        content: r.content || '',
        pointId: r.pointId || '',   // F-18：动态里的打卡点可点击跳转（早期记录可能无此字段）
        pointName: r.pointName,
        spell: r.spell,
        createTime: r.createTime,
        nickname: u.nickname,
        avatarUrl: urlMap[u.avatarUrl] || '',   // 空串 → 前端显示昵称首字占位
        likesCount: likes.length,
        isLiked: OPENID ? likes.includes(OPENID) : false,
        isMine: OPENID ? r.openid === OPENID : false,
        photoFileID: urlMap[r.photoFileID] || '',   // 同上：照片也是 cloud://，别人读不到
        commentCount: commentMap[r._id] || 0
      }
    })

    return { code: 0, list, hasMore }
  } catch (e) {
    console.error('查询动态失败：', e)
    return { code: -1, msg: '查询失败：' + (e.errMsg || e.message) }
  }
}
