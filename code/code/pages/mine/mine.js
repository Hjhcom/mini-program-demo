// pages/mine/mine.js —— 我的页面：登录引导 / 用户信息 + 功能入口
const app = getApp()
const i18n = require('../../utils/i18n')
const clipboard = require('../../utils/clipboard')

Page({
  data: {
    user: null,
    avatarDisplay: '', // 头像展示链接（云 fileID 转临时 https 链接）
    avatarText: '?',   // 无头像时展示的昵称首字（wxml 不支持字符串索引，在 JS 层算好）
    needProfile: false, // 微信/手机号用户资料不全 → 显示完善入口
    dark: false,        // 深色模式（全局设置）
    fontScale: 'md',    // 字体大小（全局设置）
    lang: i18n.zh        // 当前语言文案
  },

  // 每次显示都同步最新的登录态（登录/退出后回到本页会刷新）
  onShow() {
    getApp().applyNavBar()
    const user = app.globalData.userInfo
    const isEn = app.globalData.language === 'en'
    this.setData({
      user,
      dark: app.globalData.darkMode,
      fontScale: app.globalData.fontScale,
      lang: isEn ? i18n.en : i18n.zh,
      avatarText: (user && user.nickname) ? user.nickname.charAt(0) : '?'
    })
    wx.setNavigationBarTitle({ title: this.data.lang.mine.navTitle })
    // 同步底部 tabBar 文字（tabBar 已渲染，setTabBarItem 才能生效）
    app.applyTabBarLang()
    // N1：刷新消息未读角标
    app.refreshNotificationBadge()
    console.log('【我的页 onShow】nickname=', user ? user.nickname : null, 'avatarUrl=', user ? user.avatarUrl : null)

    // F-54：老登录态里没有 uid / isAdmin（这两个字段是后加的），
    // 首页会走「已有登录态直接 return」的短路，不会重新调 login，
    // 于是管理入口永远不出现。这里补一次静默刷新 —— 只补一次，字段齐了就不再调。
    this.refreshUserFlags(user)

    // 资料不全（无头像或默认昵称）→ 显示「完善头像昵称」按钮
    let needProfile = false
    if (user && user.source !== 'guest') {
      const nick = user.nickname || ''
      needProfile = !user.avatarUrl || nick === '打卡玩家' || nick.indexOf('手机用户') === 0
    }
    this.setData({ needProfile: needProfile })

    // 微信用户：头像存的是云存储 fileID，转成临时链接用于展示
    if (user && user.avatarUrl) {
      if (user.avatarUrl.indexOf('cloud://') === 0) {
        wx.cloud.getTempFileURL({
          fileList: [user.avatarUrl]
        }).then(res => {
          const f = res.fileList && res.fileList[0]
          console.log('【头像转链】tempFileURL=', f && f.tempFileURL ? f.tempFileURL : '无（检查云存储）')
          if (f && f.tempFileURL) {
            this.setData({ avatarDisplay: f.tempFileURL })
          }
        }).catch(err => {
          console.error('头像链接转换失败：', err)
        })
      } else {
        this.setData({ avatarDisplay: user.avatarUrl })
      }
    } else {
      this.setData({ avatarDisplay: '' })
    }

    // 老用户本地缓存可能缺 inviteCode：登录云函数已支持补齐，这里刷新一次
    if (user && user.source !== 'guest' && !user.inviteCode) {
      this.refreshUser()
    }
  },

  // 点击头像放大预览
  onAvatarTap() {
    if (!this.data.avatarDisplay) return
    wx.previewImage({
      urls: [this.data.avatarDisplay],
      current: this.data.avatarDisplay
    })
  },

  // 刷新用户信息（补齐邀请码等新字段）
  refreshUser: function () {
    wx.cloud.callFunction({ name: 'login' }).then(res => {
      const r = res.result || {}
      if (r.code === 0 && r.user) {
        app.setUser(r.user)
        this.setData({ user: r.user, avatarText: (r.user.nickname || '').charAt(0) || '?' })
        // 头像云 fileID → 临时链接
        if (r.user.avatarUrl) {
          if (r.user.avatarUrl.indexOf('cloud://') === 0) {
            wx.cloud.getTempFileURL({ fileList: [r.user.avatarUrl] }).then(rr => {
              const f = rr.fileList && rr.fileList[0]
              if (f && f.tempFileURL) this.setData({ avatarDisplay: f.tempFileURL })
            }).catch(() => {})
          } else {
            this.setData({ avatarDisplay: r.user.avatarUrl })
          }
        }
      }
    }).catch(err => {
      console.error('刷新用户信息失败：', err)
    })
  },

  // 未登录 → 跳转登录方式选择页
  goLogin: function () {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  // 微信用户资料不全（无头像/默认昵称）→ 直达头像昵称授权弹窗
  goProfile: function () {
    wx.navigateTo({ url: '/pages/login/login?mode=profile' })
  },

  // 功能列表项点击
  onItemTap: function (e) {
    const type = e.currentTarget.dataset.type
    const lang = this.data.lang
    // 数据大屏（答辩投屏，无需登录）
    if (type === 'dashboard') {
      wx.navigateTo({ url: '/pages/dashboard/dashboard' })
      return
    }
    // 我的打卡记录：未登录先登录，已登录跳转记录页
    if (type === 'records') {
      if (!this.data.user) {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      wx.navigateTo({ url: '/pages/records/records' })
      return
    }
    // 我的收藏：收藏记录在云端，游客身份没有，先去登录
    if (type === 'favorites') {
      if (!this.data.user || this.data.user.source === 'guest') {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      wx.navigateTo({ url: '/pages/favorites/favorites' })
      return
    }
    // 积分商城：积分挂在云端账号上，游客没有，先去登录
    if (type === 'shop') {
      if (!this.data.user || this.data.user.source === 'guest') {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      wx.navigateTo({ url: '/pages/shop/shop' })
      return
    }
    // 组队打卡：队伍关系存在云端，游客没有，先去登录
    if (type === 'team') {
      if (!this.data.user || this.data.user.source === 'guest') {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      wx.navigateTo({ url: '/pages/team/team' })
      return
    }
    // 打卡海报：数据来自 getBadges，需登录；游客没有云端记录，先去登录
    if (type === 'poster') {
      if (!this.data.user || this.data.user.source === 'guest') {
        wx.showToast({ title: lang.poster.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      wx.navigateTo({ url: '/pages/poster/poster' })
      return
    }
    // 打卡任务：未登录先登录，已登录跳转任务页
    if (type === 'task') {
      if (!this.data.user) {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      wx.navigateTo({ url: '/pages/task/task' })
      return
    }
    // F-05：创建打卡点（自建点位挂在个人 openid 下，需先登录）
    if (type === 'pointCreate') {
      if (!this.data.user) {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      wx.navigateTo({ url: '/pages/point-create/point-create' })
      return
    }
    // 好友 PK：未登录先登录；游客不支持
    if (type === 'pk') {
      if (!this.data.user) {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      if (this.data.user.source === 'guest') {
        wx.showToast({ title: lang.mine.guestNoPk, icon: 'none' })
        return
      }
      wx.navigateTo({ url: '/pages/pk/pk' })
      return
    }
    // 积分排行榜：不需要登录也能看（游客没有云端数据时只显示榜单本身）
    if (type === 'ranking') {
      wx.navigateTo({ url: '/pages/ranking/ranking' })
      return
    }
    // 成就徽章：徽章挂在个人打卡数据上，未登录先去登录
    if (type === 'badges') {
      if (!this.data.user) {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => {
          wx.navigateTo({ url: '/pages/login/login' })
        }, 800)
        return
      }
      wx.navigateTo({ url: '/pages/badges/badges' })
      return
    }
    // 内容治理：只有管理员有入口（服务端也会再校验一次，入口只是体验层）
    if (type === 'admin') {
      wx.navigateTo({ url: '/pages/admin/admin' })
      return
    }
    // 设置：跳转设置页（深色模式 / 字体大小 / 显示语言 / 清除缓存）
    if (type === 'settings') {
      wx.navigateTo({ url: '/pages/settings/settings' })
      return
    }
    // 消息通知：请求订阅互动提醒
    if (type === 'notify') {
      if (!this.data.user) {
        wx.showToast({ title: lang.mine.loginFirst, icon: 'none' })
        setTimeout(() => wx.navigateTo({ url: '/pages/login/login' }), 800)
        return
      }
      wx.requestSubscribeMessage({
        tmplIds: ['rkifRfeYEoXnC6dV4ay-meqVpu2VbSTsNZfk8iUfqbk'],
        success: (res) => {
          if (res['rkifRfeYEoXnC6dV4ay-meqVpu2VbSTsNZfk8iUfqbk'] === 'accept') {
            wx.showToast({ title: lang.mine.notifyOn, icon: 'none' })
          } else {
            wx.showToast({ title: lang.mine.notifyOff, icon: 'none' })
          }
        },
        fail: () => wx.showToast({ title: lang.mine.notifyFail, icon: 'none' })
      })
      return
    }
    // 关于（F-12）：版本 / 团队分工 / AI 使用说明，不需要登录
    if (type === 'about') {
      wx.navigateTo({ url: '/pages/about/about' })
      return
    }
    wx.showToast({
      title: i18n.format(lang.mine.building, { type: lang.mine.about }),
      icon: 'none'
    })
  },

  // F-54：补登 uid / isAdmin。失败静默：这只是刷新附加字段，不该打断用户看「我的」。
  refreshUserFlags: function (user) {
    if (!user || user.source === 'guest') return
    if (user.uid !== undefined && user.isAdmin !== undefined) return
    wx.cloud.callFunction({ name: 'login' }).then(res => {
      const u = res.result && res.result.user
      if (!u) return
      u.source = user.source
      app.setUser(u)
      this.setData({ user: u, avatarText: (u.nickname || '?').charAt(0) })
    }).catch(err => console.log('刷新用户附加字段失败（忽略）：', err))
  },

  // 复制我的邀请码
  // F-55：走 clipboard 封装。原来只写 success —— 复制失败时页面毫无反应，
  // 用户只能说「复制不了」，也没法判断是权限、空值还是机型问题。
  copyInvite: function () {
    const user = this.data.user || {}
    if (!user.inviteCode) {
      wx.showToast({ title: this.data.lang.mine.noInviteYet, icon: 'none' })
      return
    }
    clipboard.copyWithTip(user.inviteCode, {
      copied: this.data.lang.mine.copied,
      copyFail: this.data.lang.mine.copyFail
    })
  },

  // 退出登录：清除本地登录态，回到未登录引导状态
  onLogout: function () {
    const lang = this.data.lang
    wx.showModal({
      title: lang.mine.tip,
      content: lang.mine.logoutConfirm,
      success: (res) => {
        if (res.confirm) {
          app.clearUser()
          this.setData({ user: null, avatarDisplay: '' })
          wx.showToast({ title: lang.mine.logoutDone, icon: 'success' })
        }
      }
    })
  },

  // 右上角「...」菜单 → 转发给朋友：带我的邀请码，好友点开自动绑定
  onShareAppMessage: function () {
    const user = this.data.user || {}
    const invite = user.inviteCode || ''
    const title = (app.globalData.language === 'en' ? i18n.en : i18n.zh).common.shareMine
    return {
      title: title,
      path: '/pages/index/index' + (invite ? '?invite=' + invite : '')
    }
  },

  // 右上角「...」菜单 → 分享到朋友圈
  onShareTimeline: function () {
    const user = this.data.user || {}
    const invite = user.inviteCode || ''
    const title = (app.globalData.language === 'en' ? i18n.en : i18n.zh).common.shareMine
    return {
      title: title,
      query: invite ? 'invite=' + invite : 'from=timeline'
    }
  }
})
