// pages/notifications/notifications.js —— 消息通知
// N1：进入消息页才把未读置为已读，未读数驱动 tabBar 角标；
// N2：点赞/评论通知点击后跳到动态流并高亮对应那条；
// L1：动作文案、时间格式、空状态全部走语言包。
//
// F-45 消息页四处修正：
//  1. 加载失败不再伪装成「还没有消息」。原来 catch 里只有 console.error，
//     列表是空的 → 模板走空态分支，用户看到「点赞、评论都会出现在这里」，
//     以为真没人找他，实际是请求挂了，而且连重试按钮都没有。
//  2. 分页从「只发最近 30 条」改成触底游标加载，老消息不再永远拿不到。
//  3. 进页面立刻 markRead 导致两个问题：红点在数据回来那一刻就已经被清除
//     （用户根本来不及看清哪几条是新的），且服务端返回的 unread 是标记前的值，
//     前端拿它 setTabBarBadge，把刚清掉的角标又加回去了 —— 表现为
//     「进了消息页，角标还在」。现在改成：列表先带红点渲染 → 1.2 秒后淡出 + 清角标。
//  4. 下拉刷新 / 删除后重拉会整屏 loading 白屏。现在已有数据时走静默刷新。
const app = getApp()
const i18n = require('../../utils/i18n')
const clipboard = require('../../utils/clipboard')

// 红点停留时间：短于 0.8s 来不及扫一眼，长于 2s 会让人觉得「怎么还没消」
const MARK_READ_DELAY = 1200
// 相对时间（N 分钟前）每分钟重算一次
const TIME_TICK = 60 * 1000
// 从别的 tab 回来超过这么久就静默重拉一次，避免停留在陈旧数据上
const STALE_MS = 60 * 1000
const TAB_INDEX = 2

Page({
  data: {
    list: [],
    loading: true,
    loadingMore: false,
    loadFailed: false,
    hasMore: false,
    hasUnread: false,
    // F-46：右上角「+」下拉菜单。top/right 是由页面实测「+」位置后传进组件的 px 值 ——
    // 组件内部拿不到兄弟节点的位置，只能页面算。
    plusOpen: false,
    plusItems: [],
    plusTop: 100,
    plusRight: 16,
    dark: false,
    fontScale: 'md',
    lang: i18n.zh
  },

  onShow() {
    getApp().applyNavBar()
    const isEn = app.globalData.language === 'en'
    const lang = isEn ? i18n.en : i18n.zh
    this.setData({
      dark: app.globalData.darkMode,
      fontScale: app.globalData.fontScale,
      lang: lang
    })
    wx.setNavigationBarTitle({ title: lang.notifications.navTitle })

    // F-45：脏标记 —— 每次切 tab 回来都全量重拉，会闪一下并浪费流量；
    // 完全不拉又会一直显示旧消息。折中：首次 / 上次失败 / 有新未读 / 数据超过 1 分钟，才拉。
    const hasData = (this.raw || []).length > 0
    const stale = !this._loadedAt || Date.now() - this._loadedAt > STALE_MS
    const hasNew = !!app.globalData.notificationUnread
    if (!hasData || stale || hasNew || this.data.loadFailed) {
      // 已有数据时静默刷新：不出骨架屏、不清空列表
      this.fetchList(true, hasData)
    }
    this.startTimeTicker()
  },

  onHide() {
    // 菜单是 fixed 浮层，页面被盖住时若还开着，回来会看到一个悬空的菜单
    if (this.data.plusOpen) this.setData({ plusOpen: false })
    this.stopTimers()
  },

  onUnload() {
    this.stopTimers()
  },

  onPullDownRefresh() {
    // 下拉时列表仍在，走静默刷新，不要在用户眼前白屏一次
    this.fetchList(true, (this.raw || []).length > 0).then(() => wx.stopPullDownRefresh())
  },

  onReachBottom() {
    this.onLoadMore()
  },

  // 除触底自动加载外，底部按钮也能点 —— 列表不足一屏时 onReachBottom 不会触发，
  // 只留自动加载的话，第 31 条以后的消息在小屏上依然够不着
  onLoadMore() {
    if (this.data.loading || this.data.loadingMore || !this.data.hasMore) return
    return this.fetchList(false, false)
  },

  // 未读的两个投影必须一起算：hasUnread 控制「全部已读」按钮显不显示，
  // unreadText 是工具条左侧的「N 条未读」。只改其中一个，
  // 就会出现「按钮没了但 chip 还写着 3 条未读」这种自相矛盾的画面。
  unreadPatch(list) {
    const n = (list || []).filter(x => !x.read).length
    return {
      hasUnread: n > 0,
      unreadText: n > 0 ? i18n.format(this.data.lang.notifications.unreadCount, { n }) : ''
    }
  },

  formatTime(t) {
    const common = this.data.lang.common
    if (!t) return ''
    const d = new Date(t)
    const now = new Date()
    const diff = (now - d) / 1000
    if (diff < 60) return common.timeJustNow
    if (diff < 3600) return i18n.format(common.timeMin, { n: Math.floor(diff / 60) })
    if (diff < 86400) return i18n.format(common.timeHour, { n: Math.floor(diff / 3600) })
    return i18n.format(common.timeDay, { m: d.getMonth() + 1, d: d.getDate() })
  },

  // 按当前语言拼通知动作（服务端只回 type / text，不写死中文）
  actionText(n) {
    const lang = this.data.lang.notifications
    if (n.type === 'like') return lang.actionLike
    if (n.type === 'comment') return i18n.format(lang.actionComment, { text: n.text || '' })
    if (n.type === 'reply') return i18n.format(lang.actionReply, { text: n.text || '' })
    if (n.type === 'friend') {
      // F-49：通过申请成为好友时，用另一句文案 —— 否则「通过邀请码加了你为好友」
      // 在「我根本没给过码」的被申请人眼里就是错的
      return n.via === 'request' ? lang.actionFriendAccepted : lang.actionFriend
    }
    if (n.type === 'friendRequest') return lang.actionFriendRequest
    if (n.type === 'task') return lang.actionTask
    // F-55：有人接了你派的任务 —— 和「完成任务」是两件事，文案不能共用
    if (n.type === 'taskAccepted') return lang.actionTaskAccepted
    return ''
  },

  // 把 raw（服务端原始数据）投影成可渲染的列表项。
  // 单独拆出来是因为：切语言、刷新时间都需要重算 action/timeText，
  // 而 raw 里存的必须是原始字段，否则重算会拿到已拼好的旧文案。
  decorate(list) {
    return list.map(n => ({
      ...n,
      avatarText: (n.nickname || '').charAt(0) || '?',
      action: this.actionText(n),
      timeText: this.formatTime(n.createTime)
    }))
  },

  async fetchList(reset, silent) {
    const prev = this.raw || []
    // 游标分页：传上一页最后一条的 createTime（毫秒），服务端取严格早于它的 30 条。
    // 不用 skip —— 翻页途中来一条新通知，skip 的偏移量会让同一张卡片出现两次。
    const cursor = (reset || !prev.length)
      ? 0
      : (new Date(prev[prev.length - 1].createTime).getTime() || 0)

    if (reset) {
      if (silent && prev.length) this.setData({ loadFailed: false })
      else this.setData({ loading: true, loadFailed: false })
    } else {
      this.setData({ loadingMore: true })
    }

    try {
      const res = await wx.cloud.callFunction({
        name: 'getNotifications',
        // 首屏/刷新时顺带标记已读；翻页不标记（翻到第 2 页不代表看过第 1 页的新消息）
        data: { markRead: !!reset, cursor }
      })
      if (!(res.result && res.result.code === 0)) {
        throw new Error((res.result && res.result.msg) || this.data.lang.notifications.loadFail)
      }

      const rawList = res.result.list || []
      const unread = res.result.unread || 0

      // 头像 fileID 换临时链接
      const fileIDs = rawList
        .filter(n => n.avatarUrl && n.avatarUrl.startsWith('cloud://'))
        .map(n => n.avatarUrl)
      let urlMap = {}
      if (fileIDs.length > 0) {
        try {
          const ures = await wx.cloud.getTempFileURL({ fileList: fileIDs })
          ures.fileList.forEach(f => { urlMap[f.fileID] = f.tempFileURL })
        } catch (e) {}
      }

      const mapped = rawList.map(n => ({
        ...n,
        avatarUrl: urlMap[n.avatarUrl] || n.avatarUrl
      }))

      // 游标分页兜底去重：同一毫秒的两条通知正好落在页边界时两页都会取到
      const base = reset ? [] : prev
      const seen = {}
      base.forEach(n => { seen[n._id] = true })
      const fresh = mapped.filter(n => {
        if (seen[n._id]) return false
        seen[n._id] = true
        return true
      })
      this.raw = base.concat(fresh)
      const list = this.decorate(this.raw)

      this.setData({
        list: list,
        loading: false,
        loadingMore: false,
        loadFailed: false,
        hasMore: !!res.result.hasMore,
        ...this.unreadPatch(list)
      })
      this._loadedAt = Date.now()

      if (reset) this.scheduleMarkRead()
      else this.syncBadge(unread)
    } catch (e) {
      console.error('消息加载失败：', e)
      const firstPageFailed = reset && prev.length === 0
      this.setData({
        loading: false,
        loadingMore: false,
        // 首屏失败走独立失败态；已有列表时保留列表，只做轻提示
        loadFailed: firstPageFailed,
        hasMore: false
      })
      if (!firstPageFailed) {
        wx.showToast({ title: this.data.lang.notifications.loadFail, icon: 'none' })
      }
    }
  },

  // F-45：延时淡出红点 + 清角标。
  // 服务端在这次请求里已经把未读置为已读（它返回的 list 仍是标记前的 read 状态），
  // 所以这里只负责「让用户先看一眼红点，再收走」。
  scheduleMarkRead() {
    this.clearMarkTimer()
    this._markTimer = setTimeout(() => {
      const list = this.data.list || []
      const patch = {}
      let changed = false
      list.forEach((n, i) => {
        if (!n.read) {
          patch[`list[${i}].read`] = true
          changed = true
        }
      })
      if (changed) {
        patch.hasUnread = false
        patch.unreadText = ''
        this.setData(patch)
        ;(this.raw || []).forEach(n => { n.read = true })
      }
      this.clearBadge()
    }, MARK_READ_DELAY)
  },

  clearMarkTimer() {
    if (this._markTimer) {
      clearTimeout(this._markTimer)
      this._markTimer = null
    }
  },

  // 角标文案：微信角标最多显示 4 个字符，超过 99 用 99+ 兜住
  badgeText(n) {
    return n > 99 ? '99+' : String(n)
  },

  syncBadge(unread) {
    app.globalData.notificationUnread = unread
    try {
      // F-46：免打扰期间不加红点。这里必须一起判断 —— 只改 app.js 的话，
      // 用户开了免打扰进消息页，本页自己又把红点加回来了。
      if (unread > 0 && !app.globalData.notificationMuted) {
        wx.setTabBarBadge({ index: TAB_INDEX, text: this.badgeText(unread) })
      } else {
        wx.removeTabBarBadge({ index: TAB_INDEX, fail: () => {} })
      }
    } catch (e) {}
  },

  clearBadge() {
    app.globalData.notificationUnread = 0
    try {
      wx.removeTabBarBadge({ index: TAB_INDEX, fail: () => {} })
    } catch (e) {}
  },

  // 相对时间每分钟重算：页面停留 5 分钟，「刚刚」不该还是「刚刚」
  startTimeTicker() {
    this.stopTimeTicker()
    this._timeTimer = setInterval(() => this.refreshTimeTexts(), TIME_TICK)
  },

  stopTimeTicker() {
    if (this._timeTimer) {
      clearInterval(this._timeTimer)
      this._timeTimer = null
    }
  },

  stopTimers() {
    this.clearMarkTimer()
    this.stopTimeTicker()
  },

  refreshTimeTexts() {
    const raw = this.raw || []
    if (!raw.length) return
    const patch = {}
    this.data.list.forEach((n, i) => {
      const t = this.formatTime(n.createTime)
      if (t !== n.timeText) patch[`list[${i}].timeText`] = t
    })
    // 一条都没变就不 setData —— 分钟级定时器不该每分钟都触发一次渲染
    if (Object.keys(patch).length) this.setData(patch)
  },

  // 单条已读：点击通知时立刻生效，不必等全局延时
  markItemRead(id) {
    const idx = this.data.list.findIndex(n => n._id === id)
    if (idx < 0 || this.data.list[idx].read) return
    const patch = { [`list[${idx}].read`]: true }
    const rest = this.data.list.filter((n, i) => i !== idx && !n.read)
    Object.assign(patch, this.unreadPatch(rest))
    this.setData(patch)
    const rawItem = (this.raw || []).find(n => n._id === id)
    if (rawItem) rawItem.read = true

    wx.cloud.callFunction({ name: 'getNotifications', data: { action: 'markRead', id } })
      .then(res => {
        if (res.result && res.result.code === 0) this.syncBadge(res.result.unread || 0)
      })
      .catch(err => console.error('单条标已读失败：', err))
  },

  // N2：点赞/评论通知 → 跳动态流并高亮该条；好友通知 → 进入对方主页；
  onItemTap(e) {
    const id = e.currentTarget.dataset.id
    const item = this.data.list.find(n => n._id === id)
    if (!item) return

    // 点开就算看过了，先清这一条的红点，别等 1.2 秒的全局延时
    if (!item.read) this.markItemRead(id)

    // F-49：好友申请 → 进对方主页，先看清是谁再决定同意/拒绝。
    // 不在这里直接给同意/拒绝按钮：陌生人场景下「先看人再决定」才是正确顺序。
    if (item.type === 'friendRequest') {
      if (!item.requestId) {
        wx.showToast({ title: this.data.lang.notifications.noTarget, icon: 'none' })
        return
      }
      wx.navigateTo({
        url: `/pages/user-profile/user-profile?requestId=${item.requestId}`
      })
      return
    }

    // F-19：好友通知 → 直接进 PK 页（带好友句柄自动开战）
    if (item.type === 'friend') {
      // F-45：早期通知没有句柄，静默 return 会让用户以为「点了没反应」
      if (!item.friendRecordId) {
        wx.showToast({ title: this.data.lang.notifications.noTarget, icon: 'none' })
        return
      }
      wx.navigateTo({
        url: `/pages/pk/pk?friendRecordId=${item.friendRecordId}`
      })
      return
    }

    // F-47：任务完成通知 → 直接进任务页（默认落在「我发布的」，正好能看到已完成）
    // 不能走下面的动态流高亮：打卡记录在动态流里不一定存在，跳过去多半是空的
    // F-55：任务被接受同理，也落在「我发布的」
    if (item.type === 'task' || item.type === 'taskAccepted') {
      wx.navigateTo({ url: '/pages/task/task' })
      return
    }

    // 点赞 / 评论通知：回到动态流并滚动定位到该条
    if (!item.recordId) {
      wx.showToast({ title: this.data.lang.notifications.noTarget, icon: 'none' })
      return
    }
    app.globalData.pendingHighlightRecordId = item.recordId
    wx.switchTab({ url: '/pages/nearby/nearby' })
  },

  // F-19：一键全部已读
  onMarkAllRead() {
    const lang = this.data.lang.notifications
    this.clearMarkTimer()
    wx.cloud.callFunction({ name: 'getNotifications', data: { action: 'markAllRead' } })
      .then(res => {
        if (!(res.result && res.result.code === 0)) throw new Error((res.result && res.result.msg) || lang.loadFail)
        const list = this.data.list.map(n => ({ ...n, read: true }))
        ;(this.raw || []).forEach(n => { n.read = true })
        this.setData(Object.assign({ list }, this.unreadPatch(list)))
        this.clearBadge()
        wx.showToast({ title: lang.markAllDone, icon: 'none' })
      })
      .catch(err => {
        console.error('标记全部已读失败：', err)
        wx.showToast({ title: lang.loadFail, icon: 'none' })
      })
  },

  // F-19：长按菜单 —— 切换已读状态 / 删除
  // F-45：原来只有「删除」，一条看过的消息想留个标记（标回未读）没办法
  onItemLongPress(e) {
    const id = e.currentTarget.dataset.id
    const item = this.data.list.find(n => n._id === id)
    if (!item) return
    const lang = this.data.lang.notifications
    const menus = item.read ? [lang.markUnread, lang.deleteItem] : [lang.markRead, lang.deleteItem]

    wx.showActionSheet({
      itemList: menus,
      success: (res) => {
        if (res.tapIndex === 0) this.toggleItemRead(id, !item.read)
        else if (res.tapIndex === 1) this.confirmDelete(id)
      }
    })
  },

  toggleItemRead(id, toUnread) {
    const idx = this.data.list.findIndex(n => n._id === id)
    if (idx < 0) return
    const lang = this.data.lang.notifications
    if (toUnread) {
      const next = this.data.list.map((n, i) => (i === idx ? Object.assign({}, n, { read: false }) : n))
      this.setData(Object.assign({ [`list[${idx}].read`]: false }, this.unreadPatch(next)))
    } else {
      this.markItemRead(id)
    }

    wx.cloud.callFunction({ name: 'getNotifications', data: { action: toUnread ? 'markUnread' : 'markRead', id } })
      .then(res => {
        if (!(res.result && res.result.code === 0)) throw new Error(lang.loadFail)
        this.syncBadge(res.result.unread || 0)
        wx.showToast({ title: toUnread ? lang.unreadDone : lang.readDone, icon: 'none' })
      })
      .catch(err => {
        console.error('切换已读状态失败：', err)
        // 失败回滚视觉状态，不能让界面和服务端各说各话
        this.setData({ [`list[${idx}].read`]: !toUnread })
        wx.showToast({ title: lang.loadFail, icon: 'none' })
      })
  },

  // 删除前二次确认：原来是点一下就没，误触无法恢复
  confirmDelete(id) {
    const lang = this.data.lang.notifications
    wx.showModal({
      title: lang.deleteTitle,
      content: lang.deleteConfirm,
      confirmText: lang.deleteItem,
      confirmColor: '#e64340',
      cancelText: this.data.lang.common.cancel,
      success: (res) => {
        if (!res.confirm) return
        this.deleteItem(id)
      }
    })
  },

  deleteItem(id) {
    const lang = this.data.lang.notifications
    return wx.cloud.callFunction({ name: 'getNotifications', data: { action: 'delete', id } })
      .then(r => {
        if (!(r.result && r.result.code === 0)) throw new Error((r.result && r.result.msg) || lang.loadFail)
        // 本地移除即可：重拉会闪一下，还会把「刚标已读」的视觉状态冲掉
        this.raw = (this.raw || []).filter(n => n._id !== id)
        const list = this.data.list.filter(n => n._id !== id)
        this.setData(Object.assign({ list }, this.unreadPatch(list)))
        // 删掉的若是未读消息，角标要跟着减
        if (r.result.unread !== undefined) this.syncBadge(r.result.unread)
        wx.showToast({ title: lang.deleteDone, icon: 'none' })
      })
      .catch(err => {
        console.error('删除消息失败：', err)
        wx.showToast({ title: lang.loadFail, icon: 'none' })
      })
  },

  onRetryLoad() {
    return this.fetchList(true, false)
  },

  // ============ F-46：右上角「+」下拉菜单 ============
  // 为什么不是原生导航栏右上角：小程序导航栏右侧是微信自己的胶囊（··· / ○），
  // 第三方放不了东西。所以把「+」放在列表上方工具条的右端，菜单本身做成
  // 微信首页同款的深色下拉 + 小三角 + 点遮罩关闭，视觉上几乎一致。

  buildPlusItems() {
    const lang = this.data.lang.notifications
    const muted = !!app.globalData.notificationMuted
    return [
      { key: 'post', label: lang.menuPost, icon: '/images/icon-menu-post.png' },
      { key: 'team', label: lang.menuTeam, icon: '/images/icon-menu-team.png' },
      { key: 'invite', label: lang.menuInvite, icon: '/images/icon-menu-invite.png' },
      { key: 'mute', label: lang.menuMute, icon: '/images/icon-menu-mute.png', toggle: true, on: muted }
    ]
  },

  onPlusTap() {
    // 再点一次收起（图标同时从 + 转成 ×），和微信一致
    if (this.data.plusOpen) return this.onPlusClose()

    const win = (wx.getWindowInfo ? wx.getWindowInfo() : (wx.getSystemInfoSync && wx.getSystemInfoSync())) || {}
    const winWidth = win.windowWidth || 375

    // 先按「+」的大概位置打开，再用实测值校正 —— 查询是异步的，
    // 等它回来才显示的话，手指抬起的瞬间会觉得「点了没反应」
    this.setData({
      plusOpen: true,
      plusItems: this.buildPlusItems(),
      plusTop: 100,
      plusRight: 16
    })

    wx.createSelectorQuery()
      .select('#plusBtn')
      .boundingClientRect(rect => {
        if (!rect || !rect.width) return
        this.setData({
          plusTop: Math.round(rect.bottom + 8),
          // 菜单右边缘对齐「+」右边缘；小三角固定右偏 26rpx，正好指向按钮中心
          plusRight: Math.max(8, Math.round(winWidth - rect.right))
        })
      })
      .exec()
  },

  onPlusClose() {
    this.setData({ plusOpen: false })
  },

  onPlusSelect(e) {
    const key = e.detail && e.detail.key
    // 开关项不收起菜单：用户可能想连点两下确认状态
    if (key === 'mute') return this.toggleMute()

    // 其余项先收起再执行。navigateTo 不会销毁本页，菜单若还开着，
    // 返回时就是一个悬空的黑色浮层盖在列表上
    this.setData({ plusOpen: false })

    if (key === 'post') {
      wx.navigateTo({ url: '/pages/feed-publish/feed-publish' })
      return
    }
    if (key === 'team') {
      wx.navigateTo({ url: '/pages/team/team' })
      return
    }
    if (key === 'invite') return this.copyInvite()
  },

  copyInvite() {
    const lang = this.data.lang.notifications
    const user = (app.globalData && app.globalData.userInfo) || {}
    // 游客 / 还没登录：邀请码要等登录后由云函数生成，直接说清楚，别复制个空串
    if (!user.inviteCode) {
      wx.showToast({ title: lang.noInviteYet, icon: 'none' })
      return
    }
    clipboard.copyWithTip(user.inviteCode, {
      copied: lang.inviteCopied,
      copyFail: lang.copyFail
    })
  },

  // 免打扰只关角标，不关服务端写入：关掉写入的话，用户一关免打扰就永久丢了
  // 这段时间的通知，而红点是他主动关的 —— 消息该在，只是别打扰。
  toggleMute() {
    const lang = this.data.lang.notifications
    const next = !app.globalData.notificationMuted
    app.globalData.notificationMuted = next
    try { wx.setStorageSync('notificationMuted', next) } catch (e) {}

    // 菜单还开着，开关文字要立刻变
    this.setData({ plusItems: this.buildPlusItems() })

    if (next) this.clearBadge()
    else this.syncBadge(app.globalData.notificationUnread || 0)

    wx.showToast({ title: next ? lang.muteOnDone : lang.muteOffDone, icon: 'none' })
  },

  // 空态引导：新用户没有任何通知时，只写「点赞评论会出现在这里」太干，
  // 给一条明确出口，否则这个页面是个死胡同
  goFeed() {
    wx.switchTab({ url: '/pages/nearby/nearby' })
  }
})
