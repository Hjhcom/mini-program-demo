// 云函数：getNotifications 我的消息通知
// 作用：返回收到的点赞/评论/好友通知，按时间倒序。
// N1：默认只拉取与统计未读数，不自动标已读；前端进入消息页浏览后，
//     带 markRead=true 再调一次才把未读置为已读，保证 tabBar 角标能反映真实未读。
// N3：动作文案由前端按语言拼装，这里只返回 type / text / recordId，不在服务端写死中文。
//
// F-45 三处修正：
//  1. 分页从「只发最近 30 条」改成游标（keyset）。原来超过 30 条的老消息永远拿不到，
//     也没有任何提示 —— 用户只会觉得「消息丢了」。游标只依赖上一页最后一条的 createTime，
//     翻页途中来新通知不会导致重复或漏条。
//  2. 补 recordSummary：评论/点赞通知只带 recordId，前端只能显示「评论：xxx」，
//     用户不知道被评论的是哪条动态，得点进去才知道。这里批量回查 records 补摘要。
//     （一页 30 条，id 批量查询不会碰 .get() 的 100 条上限）
//  3. 补 markRead / markUnread 单条操作：原来只有「全部已读」，
//     用户想留下一条稍后看，只能整页全清或删掉。
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// cloud:// → https 临时链接（服务端管理员身份，不受云存储读权限限制）
// 客户端 wx.cloud.getTempFileURL 只对「自己的文件」有效，云存储若是
// 「仅创建者可读写」，别人的头像一律取不到链接，界面上就是一片空白。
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

const PAGE_SIZE = 30
const SUMMARY_MAX = 40

// 摘要截断：按「字符」而不是 code unit 截断，否则 emoji 会被切成半个代理对，
// 前端渲染成「�」。Array.from 按码点拆分。
function clip(str, max) {
  const s = String(str || '').replace(/\s+/g, ' ').trim()
  if (!s) return ''
  const chars = Array.from(s)
  if (chars.length <= max) return s
  return chars.slice(0, max).join('') + '…'
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { code: -1, msg: '请先登录' }
  const action = (event && event.action) || 'list'
  const markRead = !!(event && event.markRead)

  try {
    // F-19 消息页升级：一键全部已读
    if (action === 'markAllRead') {
      await db.collection('notifications')
        .where({ toOpenid: OPENID, read: false })
        .update({ data: { read: true } })
      return { code: 0, unread: 0 }
    }

    // F-45：单条标为已读 / 未读（点击通知时用，不必整页全清）
    if (action === 'markRead' || action === 'markUnread') {
      const id = (event && event.id) || ''
      if (!id) return { code: -1, msg: '缺少参数' }
      // where 里带 toOpenid：只允许改自己的通知，防止传别人的 _id 越权
      await db.collection('notifications')
        .where({ _id: id, toOpenid: OPENID })
        .update({ data: { read: action === 'markRead' } })
      const unreadRes = await db.collection('notifications')
        .where({ toOpenid: OPENID, read: false })
        .count()
      return { code: 0, unread: unreadRes.total }
    }

    // F-19 消息页升级：删除单条（where+remove 校验归属，防止删别人的消息）
    if (action === 'delete') {
      const id = (event && event.id) || ''
      if (!id) return { code: -1, msg: '缺少参数' }
      await db.collection('notifications')
        .where({ _id: id, toOpenid: OPENID })
        .remove()
      // F-45：删掉的可能是未读消息，带一份最新未读数回去，前端角标才能立刻减一
      const restUnread = await db.collection('notifications')
        .where({ toOpenid: OPENID, read: false })
        .count()
      return { code: 0, unread: restUnread.total }
    }

    // 1. 拉我的通知（游标分页）
    // cursor 是「上一页最后一条的 createTime」毫秒数，0/缺省表示第一页。
    // 不用 skip：skip 的偏移量是「从最新往下数第 N 条」，翻页途中来一条新通知，
    // 整体位置后移，就会翻出重复条目。游标只认时间点，插入不影响已翻过的范围。
    const cursor = Number(event && event.cursor) || 0
    const cond = { toOpenid: OPENID }
    if (cursor > 0) cond.createTime = _.lt(new Date(cursor))

    const res = await db.collection('notifications')
      .where(cond)
      .orderBy('createTime', 'desc')
      .limit(PAGE_SIZE)
      .get()

    const list = res.data
    // 刚好取满一页就认为可能还有下一页；少一条就到底了（省一次空查询）
    const hasMore = list.length === PAGE_SIZE

    // 2. 未读数独立统计（不受分页条数限制，tabBar 角标口径准确）
    //    注意：统计的是「全量未读」，不是本页未读 —— 用户翻到第 2 页时角标不该变小。
    const unreadRes = await db.collection('notifications')
      .where({ toOpenid: OPENID, read: false })
      .count()
    const unread = unreadRes.total

    // 3. 批量查通知来源用户
    let out = []
    if (list.length > 0) {
      const fromOpenids = [...new Set(list.map(n => n.fromOpenid).filter(Boolean))]
      let userMap = {}
      if (fromOpenids.length > 0) {
        const userRes = await db.collection('users')
          .where({ openid: _.in(fromOpenids) })
          .field({ openid: true, nickname: true, avatarUrl: true })
          .get()
        const urlMap = await toTempUrls(userRes.data.map(u => u.avatarUrl))
        userRes.data.forEach(u => {
          userMap[u.openid] = {
            nickname: u.nickname || '打卡玩家',
            avatarUrl: urlMap[u.avatarUrl] || ''
          }
        })
      }

      // F-45：批量回查被点赞/评论的动态内容，做成摘要
      // 查不到（动态已删）就给空串，前端只显示动作文案，不显示空的引号行
      const recordIds = [...new Set(list.map(n => n.recordId).filter(Boolean))]
      let recordMap = {}
      if (recordIds.length > 0) {
        try {
          const recRes = await db.collection('records')
            .where({ _id: _.in(recordIds) })
            .field({ content: true, pointName: true, type: true })
            .get()
          recRes.data.forEach(r => {
            // 打卡记录没有 content，用点位名兜底，否则点赞摘要是一行空白
            const text = r.content || r.pointName || ''
            recordMap[r._id] = clip(text, SUMMARY_MAX)
          })
        } catch (e) {
          // 摘要属于锦上添花，查失败不能连带整页消息加载失败
          console.error('查询动态摘要失败：', e)
        }
      }

      out = list.map(n => {
        const u = userMap[n.fromOpenid] || { nickname: '有人', avatarUrl: '' }
        return {
          _id: n._id,
          type: n.type,
          text: n.text || '',
          recordId: n.recordId || '',
          recordSummary: n.recordId ? (recordMap[n.recordId] || '') : '',
          friendRecordId: n.friendRecordId || '',
          // F-47：任务通知要知道是哪个点位/哪个任务（点进去能定位）
          pointId: n.pointId || '',
          taskId: n.taskId || '',
          // F-49：好友申请通知要带申请句柄才能进去同意/拒绝；via 用于区分
          // 「通过邀请码加了你」和「通过了你的好友申请」两种文案
          requestId: n.requestId || '',
          via: n.via || '',
          nickname: u.nickname,
          avatarUrl: u.avatarUrl,
          read: !!n.read,
          createTime: n.createTime
        }
      })
    }

    // 4. 仅在前端明确要求时才标记已读（进入消息页浏览后）
    if (markRead && unread > 0) {
      await db.collection('notifications')
        .where({ toOpenid: OPENID, read: false })
        .update({ data: { read: true } })
    }

    return { code: 0, list: out, unread: unread, hasMore: hasMore }
  } catch (e) {
    console.error('拉取通知失败：', e)
    // notifications 集合尚未在云开发控制台创建时属于「空通知」正常空态：
    // 首次部署 / 新环境下不应弹错误提示，静默按空列表返回；其余真实数据库错误才上抛。
    const errMsg = e.errMsg || e.message || ''
    const notExist = e.errCode === -502005 ||
      /not exists/i.test(errMsg) || /DATABASE_COLLECTION_NOT_EXIST/.test(errMsg)
    if (notExist) {
      return { code: 0, list: [], unread: 0, hasMore: false }
    }
    return { code: -1, msg: '加载失败：' + errMsg }
  }
}
