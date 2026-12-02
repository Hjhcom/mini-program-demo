// 全局逻辑：小程序启动时执行
const i18n = require('./utils/i18n')

App({
  globalData: {
    userInfo: null,   // 当前登录用户（含 source 字段：wechat / phone / guest）
    darkMode: false,  // 深色模式
    fontScale: 'md',  // 字体大小：md 标准 / lg 大 / xl 特大
    language: 'zh',   // 显示语言：zh 中文 / en English
    // F-05：自建打卡点成功后置 true，首页 onShow 看到它就重拉一次点位。
    // 用这个标记而不是"每次 onShow 都重拉"，是为了避免每次切 Tab 都打一次 getPoints。
    pointsDirty: false,
    // F-09：点位列表页选中某个点位后把 _id 放这里再返回。
    // 首页是 tabBar 页、没法带 query 跳回来，只能靠 globalData 传这一棒；
    // 首页 applyPendingPoint() 消费后立刻清空，避免下次进首页又选中一次。
    pendingPointId: '',
    // N2：通知点击带来的待高亮动态 recordId，动态流 onShow 消费后清空。
    pendingHighlightRecordId: '',
    // F-41：发布/删除动态后置 true，动态流 onShow 看到它才重拉第一页。
    // 与 pointsDirty 同一套思路：动态流原来每次 onShow 都 fetchList(true)，
    // 从任意页面返回都会把用户翻到第 5 页的列表打回 20 条，滚动位置还停在半空。
    feedDirty: false,
    // F-45：最近一次刷到的未读消息数。消息页 onShow 靠它判断「有没有新消息要重拉」，
    // 只按时间戳判断的话，刚在别的页面收完通知回到消息页会看不到。
    notificationUnread: 0,
    // F-46：消息免打扰。只关掉 tabBar 红点，不关服务端写入 ——
    // 关掉写入的话，用户关掉免打扰会永久丢掉这段时间的通知，而红点是他自己主动关的，
    // 消息还在，只是不打扰。这是「少打扰」而不是「不看」。
    notificationMuted: false
  },

  onLaunch: function () {
    // 初始化云开发（必须在小程序启动时做一次）
    if (!wx.cloud) {
      console.error('当前微信版本过低，无法使用云能力')
    } else {
      wx.cloud.init({
        env: 'cloud1-d2gled32od1bdcb02',
        traceUser: true
      })
    }
    // 恢复上次的登录态与设置（本地缓存）
    this.restoreUser()
    this.restoreSettings()
  },

  onShow: function () {
    // 从后台回前台时补一次 tabBar 配色（系统可能已重置）
    this.applyTabBar()
  },
  // 从本地缓存恢复登录态
  restoreUser: function () {
    try {
      const user = wx.getStorageSync('userInfo')
      if (user) this.globalData.userInfo = user
    } catch (e) {
      console.error('恢复登录态失败：', e)
    }
  },

  // 保存登录态（内存 + 本地缓存）
  setUser: function (user) {
    this.globalData.userInfo = user
    try {
      wx.setStorageSync('userInfo', user)
    } catch (e) {
      console.error('保存登录态失败：', e)
    }
  },

  // 清除登录态（退出登录）
  clearUser: function () {
    this.globalData.userInfo = null
    try {
      wx.removeStorageSync('userInfo')
    } catch (e) {
      console.error('清除登录态失败：', e)
    }
  },

  // 恢复深色模式 / 字体大小 / 语言设置
  restoreSettings: function () {
    try {
      const dark = wx.getStorageSync('darkMode')
      if (typeof dark === 'boolean') this.globalData.darkMode = dark
      const fs = wx.getStorageSync('fontScale')
      if (['md', 'lg', 'xl'].indexOf(fs) > -1) this.globalData.fontScale = fs
      const lang = wx.getStorageSync('language')
      if (lang === 'zh' || lang === 'en') this.globalData.language = lang
      const muted = wx.getStorageSync('notificationMuted')
      if (typeof muted === 'boolean') this.globalData.notificationMuted = muted
    } catch (e) {
      console.error('恢复设置失败：', e)
    }
  },

  // 设置深色模式（全局生效）
  setDarkMode: function (v) {
    this.globalData.darkMode = v
    try {
      wx.setStorageSync('darkMode', v)
    } catch (e) {
      console.error('保存深色模式失败：', e)
    }
    // 导航栏与 tabBar 是原生组件，不吃 WXSS 变量，必须用 API 单独同步
    this.applyNavBar()
    this.applyTabBar()
  },

  // 同步当前页导航栏配色（页面切换会重置为该页 json 的配置，所以每个页面 onShow 都要调）
  // 亮色沿用品牌蓝；深色用与页面底色一致的黑，避免「蓝—黑—白」三截断层
  applyNavBar: function () {
    if (!wx.setNavigationBarColor) return
    const dark = !!this.globalData.darkMode
    wx.setNavigationBarColor({
      frontColor: '#ffffff',
      backgroundColor: dark ? '#1c1c1e' : '#4A90D9',
      animation: { duration: 160, timingFunc: 'easeIn' }
    })
  },

  // 同步底部 tabBar 配色（tabBar 是全局唯一的，设一次即可，切页面不会重置）
  applyTabBar: function () {
    if (!wx.setTabBarStyle) return
    const dark = !!this.globalData.darkMode
    wx.setTabBarStyle({
      color: dark ? '#8a8a8c' : '#999999',
      selectedColor: dark ? '#5b9ee0' : '#4A90D9',
      backgroundColor: dark ? '#1c1c1e' : '#ffffff',
      borderStyle: dark ? 'white' : 'black',
      fail: function () {} // 非 tabBar 页调用可能失败，静默忽略
    })
  },

  // 设置字体大小（全局生效）
  setFontScale: function (v) {
    this.globalData.fontScale = v
    try {
      wx.setStorageSync('fontScale', v)
    } catch (e) {
      console.error('保存字体大小失败：', e)
    }
  },

  // 设置显示语言（全局生效：zh 中文 / en 英文）
  setLanguage: function (v) {
    if (v !== 'zh' && v !== 'en') return
    this.globalData.language = v
    try {
      wx.setStorageSync('language', v)
    } catch (e) {
      console.error('保存语言设置失败：', e)
    }
    // 同步底部 tabBar 文字
    this.applyTabBarLang()
  },

  // 同步底部 tabBar 文字到当前语言（官方 tabBar 文字是静态配置，需用 setTabBarItem 动态设置）
  applyTabBarLang: function () {
    if (!wx.setTabBarItem) return
    const isEn = this.globalData.language === 'en'
    wx.setTabBarItem({ index: 0, text: isEn ? 'Home' : '首页' })
    wx.setTabBarItem({ index: 1, text: isEn ? 'Plaza' : '打卡广场' })
    wx.setTabBarItem({ index: 2, text: isEn ? 'Task Feed' : '任务动态' })
    wx.setTabBarItem({ index: 3, text: isEn ? 'Mine' : '我的' })
  },

  // N1：刷新「消息」tab 未读角标。不带 markRead，只统计未读数，不改变已读状态。
  refreshNotificationBadge: function () {
    if (!wx.cloud || !wx.setTabBarBadge) return
    wx.cloud.callFunction({ name: 'getNotifications', data: { markRead: false } })
      .then(res => {
        const r = res.result || {}
        if (r.code !== 0) return
        const unread = r.unread || 0
        // F-45：把未读数记到全局，消息页 onShow 据此判断「有没有新消息要重拉」。
        // 只靠时间戳判断的话，刚点完赞回到消息页会因为「1 分钟内」而看不到新通知。
        this.globalData.notificationUnread = unread
        // F-46：免打扰时仍然记未读数（消息页要据此判断是否重拉），只是不加红点。
        // 注意必须显式 removeTabBarBadge —— 用户可能是在有红点时打开的免打扰。
        if (unread > 0 && !this.globalData.notificationMuted) {
          wx.setTabBarBadge({ index: 2, text: unread > 99 ? '99+' : String(unread) })
        } else {
          wx.removeTabBarBadge({ index: 2, fail: () => {} })
        }
      })
      .catch(err => console.error('刷新通知角标失败：', err))
  },

  // 处理分享卡片带来的邀请码：登录后自动与邀请人互为好友
  // ⚠️ 顺序很重要：**先判断登录态，再决定是否清码**。
  //    冷启动点分享卡片时，index 的 onLoad 只把码存进 storage，login() 还在异步跑，
  //    紧接着的 onShow 调到这里必然拿不到 userInfo（restoreUser 只对老用户有值）。
  //    若此时先 removeStorageSync，码就被吃掉 —— 登录成功后再也没有可绑的东西，
  //    「新人点分享卡片」这条最主要路径会静默失败。所以未登录/游客一律原样留着。
  bindPendingInvite: function () {
    let invite = ''
    try {
      invite = wx.getStorageSync('pendingInvite') || ''
    } catch (e) {}
    if (!invite) return

    const user = this.globalData.userInfo
    // 未登录 / 游客：留着，登录成功后（login.js 的 onLoginSuccess 或首页静默登录）会再调一次
    if (!user || user.source === 'guest') return
    // 自己的邀请码：绑了也没意义，清掉避免每次 onShow 都白跑一趟
    if (user.inviteCode === invite) {
      try {
        wx.removeStorageSync('pendingInvite')
      } catch (e) {}
      return
    }
    // 真正要发请求了才清码：无论成功失败都不再重复弹提示（云函数 add 本身幂等）
    try {
      wx.removeStorageSync('pendingInvite')
    } catch (e) {}

    wx.cloud.callFunction({
      name: 'friends',
      data: { action: 'add', inviteCode: invite }
    }).then(res => {
      const r = res.result || {}
      if (r.code === 0) {
        const lang = this.globalData.language === 'en' ? i18n.en : i18n.zh
        const title = r.already
          ? lang.common.friendAlready
          : i18n.format(lang.common.friendAdded, { name: (r.friend && r.friend.nickname) || '' })
        wx.showToast({ title: title, icon: 'none' })
      } else if (r.msg) {
        wx.showToast({ title: r.msg, icon: 'none' })
      }
    }).catch(err => {
      console.error('绑定邀请失败：', err)
    })
  },

  // 页面不存在兜底。
  // 触发场景：① 旧版本分享出去的卡片，链接指向已重构/删除的路径；② 用户输入的无效路径。
  // 没有这个回调时的表现是**整屏白屏**，连返回按钮都没有——微信把它列为必须实现的回调。
  // 这里统一回首页；switchTab 万一也失败（首页路径本身变了）再用 reLaunch 兜一层。
  onPageNotFound: function (res) {
    console.warn('页面不存在：', res && res.path)

    // 不在 onPageNotFound 里弹 toast 会显得莫名其妙，弹一句又可能盖住首页首屏提示，
    // 所以只在日志里留痕，直接回首页——用户看到的是熟悉的首页，而不是白屏。
    wx.switchTab({
      url: '/pages/index/index',
      fail: function () {
        wx.reLaunch({ url: '/pages/index/index' })
      }
    })
  },

  // 全局兜底：未捕获的同步异常。小程序不会因为这里没写就崩溃，但线上出问题会完全没有日志，
  // 只剩用户一句「用不了」。留在 console 里，接云日志后可直接检索。
  onError: function (err) {
    console.error('[全局错误]', err)
  },

  // 全局兜底：未捕获的 Promise 异常。项目里云函数调用大量使用 .then 链，
  // 漏写 catch 时这里能兜住，至少不静默。
  onUnhandledRejection: function (res) {
    console.error('[未捕获 Promise]', res && res.reason)
  }
})
