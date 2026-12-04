// pages/user-profile/user-profile.js —— 他人主页（F2）
// 从动态流点头像（recordId）或好友列表（friendRecordId）进入；
// 好友可去 PK / 解除好友，陌生人可输入邀请码加好友；身份与关系由服务端判定，前端拿不到 openid。
const app = getApp()
const i18n = require('../../utils/i18n')

Page({
  data: {
    loading: true,
    recordId: '',
    friendRecordId: '',
    requestId: '',
    relation: 'stranger', // self / friend / requestSent / requestReceived / stranger
    nickname: '',
    avatarDisplay: '',
    total: 0,
    success: 0,
    lastText: '',
    recent: [],
    dark: false,
    fontScale: 'md',
    lang: i18n.zh
  },

  onLoad(options) {
    this.setData({
      recordId: options.recordId || '',
      friendRecordId: options.friendRecordId || '',
      requestId: options.requestId || '',
      uid: options.uid || ''        // F-54：从排行榜 / 点位头像墙进来时的句柄
    })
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
    wx.setNavigationBarTitle({ title: lang.userProfile.navTitle })
    this.loadProfile()
  },

  formatTime(t) {
    if (!t) return ''
    const d = new Date(t)
    if (isNaN(d.getTime())) return ''
    const pad = n => (n < 10 ? '0' + n : '' + n)
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
  },

  async loadProfile() {
    this.setData({ loading: true })
    try {
      const res = await wx.cloud.callFunction({
        name: 'userProfile',
        data: {
          recordId: this.data.recordId,
          friendRecordId: this.data.friendRecordId,
          requestId: this.data.requestId,
          uid: this.data.uid
        }
      })
      if (res.result && res.result.code === 0) {
        const p = res.result.profile || {}
        // 头像 / 最近照片换临时链接
        const fileIDs = []
        if (p.avatarUrl && p.avatarUrl.startsWith('cloud://')) fileIDs.push(p.avatarUrl)
        const recent = p.recent || []
        recent.forEach(r => {
          if (r.photoFileID && r.photoFileID.startsWith('cloud://')) fileIDs.push(r.photoFileID)
        })
        let urlMap = {}
        if (fileIDs.length > 0) {
          try {
            const ures = await wx.cloud.getTempFileURL({ fileList: fileIDs })
            ures.fileList.forEach(f => { urlMap[f.fileID] = f.tempFileURL })
          } catch (e) {}
        }
        this.setData({
          loading: false,
          relation: res.result.relation,
          friendRecordId: res.result.friendRecordId || '',
          requestId: res.result.requestId || '',
          nickname: p.nickname || '',
          avatarDisplay: urlMap[p.avatarUrl] || p.avatarUrl || '',
          total: p.total || 0,
          success: p.success || 0,
          lastText: p.lastTime ? this.formatTime(p.lastTime) : this.data.lang.userProfile.none,
          recent: recent.map(r => ({
            ...r,
            photoUrl: urlMap[r.photoFileID] || r.photoFileID || '',
            timeText: this.formatTime(r.createTime)
          }))
        })
      } else {
        throw new Error((res.result && res.result.msg) || this.data.lang.userProfile.loadFail)
      }
    } catch (e) {
      console.error('加载他人主页失败：', e)
      this.setData({ loading: false })
      wx.showToast({ title: this.data.lang.userProfile.loadFail, icon: 'none' })
    }
  },

  // 去 PK：带上好友关系句柄，PK 页自动定位该好友并弹出对比
  onGoPk() {
    const query = this.data.friendRecordId ? '?friendRecordId=' + this.data.friendRecordId : ''
    wx.navigateTo({ url: '/pages/pk/pk' + query })
  },

  // 解除好友
  onRemove() {
    const lang = this.data.lang.userProfile
    wx.showModal({
      title: lang.removeTitle,
      content: lang.removeContent,
      confirmColor: '#e64340',
      confirmText: lang.btnRemove,
      cancelText: this.data.lang.common.cancel,
      success: async (r) => {
        if (!r.confirm) return
        wx.showLoading({ title: lang.removing })
        try {
          const res = await wx.cloud.callFunction({
            name: 'friends',
            data: { action: 'remove', friendRecordId: this.data.friendRecordId }
          })
          wx.hideLoading()
          if (res.result && res.result.code === 0) {
            wx.showToast({ title: lang.removed, icon: 'success' })
            setTimeout(() => wx.navigateBack(), 600)
          } else {
            wx.showToast({ title: (res.result && res.result.msg) || lang.removeFail, icon: 'none' })
          }
        } catch (err) {
          wx.hideLoading()
          console.error('解除好友失败：', err)
          wx.showToast({ title: lang.removeFail, icon: 'none' })
        }
      }
    })
  },

  // 加好友：直接发申请。
  // 原来这里弹窗要求输入对方 6 位邀请码 —— 但页面上从来没有显示过对方的码，
  // 用户物理上不可能知道，那条路等于死路（F-49 改）。
  onAdd() {
    // 游客没有云端账号，加好友只会在 PK/列表里得到空数据
    const user = app.globalData.userInfo
    if (!user || user.source === 'guest') {
      wx.showToast({ title: this.data.lang.mine.guestNoPk, icon: 'none' })
      return
    }
    if (this._adding) return // 连点两次会发两条申请
    const lang = this.data.lang.userProfile
    this._adding = true
    wx.showLoading({ title: lang.btnAdd, mask: true })

    wx.cloud.callFunction({
      name: 'friends',
      // recordId 与 uid 只会有一个非空：走广场进来有动态，走榜单进来只有句柄
      data: { action: 'request', recordId: this.data.recordId, uid: this.data.uid }
    }).then(res => {
      const r = res.result || {}
      // already / autoAccepted 都是「已经是好友了」，只是来路不同
      if (r.already || r.autoAccepted) {
        wx.showToast({ title: lang.alreadyFriend, icon: 'none' })
        this.loadProfile()
        return
      }
      if (r.code === 0) {
        // 立刻切到「已申请」态：等下一次 loadProfile 才知道，中间这几百毫秒里
        // 按钮还是「加好友」，用户会以为没点上又点一次
        this.setData({ relation: 'requestSent', requestId: r.requestId || '' })
        wx.showToast({ title: lang.requestSent, icon: 'none' })
        return
      }
      wx.showToast({ title: r.msg || lang.addFail, icon: 'none' })
    }).catch(err => {
      console.error('发起好友申请失败：', err)
      wx.showToast({ title: lang.addFail, icon: 'none' })
    }).finally(() => {
      this._adding = false
      wx.hideLoading()
    })
  },

  // 同意 / 拒绝好友申请
  onAccept() { this.handleRequest(true) },
  onReject() { this.handleRequest(false) },

  handleRequest(accept) {
    if (this._handling) return
    const lang = this.data.lang.userProfile
    this._handling = true
    wx.showLoading({ title: lang.handleRequesting, mask: true })

    wx.cloud.callFunction({
      name: 'friends',
      data: { action: 'handleRequest', requestId: this.data.requestId, accept: accept }
    }).then(res => {
      const r = res.result || {}
      if (r.code !== 0) {
        wx.showToast({ title: r.msg || lang.handleFail, icon: 'none' })
        return
      }
      wx.showToast({ title: accept ? lang.acceptDone : lang.rejectDone, icon: 'none' })
      if (accept) {
        // 同意后直接刷新成好友视角：能立刻 PK，也能看出关系真的建立了
        this.loadProfile()
      } else {
        // 拒绝后返回上一页（通知列表），这个主页已经没有可做的事
        setTimeout(() => wx.navigateBack(), 600)
      }
    }).catch(err => {
      console.error('处理好友申请失败：', err)
      wx.showToast({ title: lang.handleFail, icon: 'none' })
    }).finally(() => {
      this._handling = false
      wx.hideLoading()
    })
  },

  // 最近打卡照片预览
  onPhotoPreview(e) {
    const src = e.currentTarget.dataset.src
    if (!src) return
    wx.previewImage({ urls: [src], current: src })
  }
})
