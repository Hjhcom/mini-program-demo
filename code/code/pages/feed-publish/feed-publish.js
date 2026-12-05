// pages/feed-publish/feed-publish.js —— 发布图文心情
// F4：图片大小/格式校验、文字草稿本地暂存、发布成功清草稿；L1：文案走语言包。
const app = getApp()
const i18n = require('../../utils/i18n')
const mediafail = require('../../utils/mediafail')

const DRAFT_KEY = 'feed_draft'
const MAX_PHOTO_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_CONTENT = 200

Page({
  data: {
    content: '',
    photoPath: '',   // 本地临时路径
    publishing: false,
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
    wx.setNavigationBarTitle({ title: lang.feedPublish.navTitle })
    // 回填草稿（只存文字；本地临时图片路径会过期，不持久化）
    const draft = wx.getStorageSync(DRAFT_KEY)
    if (draft && draft.content && !this.data.content) {
      this.setData({ content: draft.content })
    }
  },

  // 文字草稿本地暂存
  saveDraft() {
    wx.setStorageSync(DRAFT_KEY, { content: this.data.content })
  },

  onInput(e) {
    this.setData({ content: e.detail.value })
    this.saveDraft()
  },

  // 选图：校验大小与格式
  // F-55：补 fail 分支。原来只写了 success —— 相册权限被拒 / 隐私指引没声明时
  // chooseMedia 会直接失败且不弹任何东西，用户看到的就是「点了 + 号没反应」，
  // 于是判定「这个版本不能发图」。失败必须说出来，还要说清是哪一类。
  onChoosePhoto() {
    const lang = this.data.lang.feedPublish
    const pick = () => {
      wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const f = res.tempFiles && res.tempFiles[0]
          if (!f) return
          if (f.size > MAX_PHOTO_SIZE) {
            wx.showToast({ title: lang.photoTooLarge, icon: 'none' })
            return
          }
          const ext = (f.tempFilePath.split('.').pop() || '').toLowerCase()
          if (!['jpg', 'jpeg', 'png'].includes(ext)) {
            wx.showToast({ title: lang.photoBadFormat, icon: 'none' })
            return
          }
          this.setData({ photoPath: f.tempFilePath })
        },
        fail: (err) => this.onPhotoFail(err)
      })
    }

    // 先过隐私授权这一关：用户从没同意过隐私协议时，chooseMedia 会直接失败，
    // 用户看到的就是「点了没反应」。主动调一次，让系统把授权弹窗弹出来。
    // 低版本没有这个 API，直接走选图（老基础库的隐私拦截本来也不存在）。
    if (typeof wx.requirePrivacyAuthorize === 'function') {
      wx.requirePrivacyAuthorize({
        success: pick,
        fail: (err) => this.onPhotoFail(err)
      })
    } else {
      pick()
    }
  },

  // 选图失败：按原因给不同出路
  onPhotoFail(err) {
    const lang = this.data.lang.feedPublish
    const errMsg = (err && err.errMsg) || ''
    const code = mediafail.classifyMediaError(errMsg)
    console.warn('选图失败：', code, errMsg)
    if (!mediafail.shouldReport(code)) return

    if (code === 'declared') {
      // 后台隐私指引缺「选中的照片或视频信息」——用户自己怎么点都不会成功
      wx.showModal({
        title: lang.photoDenyTitle,
        content: lang.photoDeclareHint,
        showCancel: false,
        confirmText: lang.gotIt
      })
      return
    }
    if (mediafail.needSetting(code)) {
      wx.showModal({
        title: lang.photoDenyTitle,
        content: lang.photoDenyHint,
        confirmText: lang.goSetting,
        cancelText: this.data.lang.common.cancel,
        success: (r) => { if (r.confirm) wx.openSetting({}) }
      })
      return
    }
    wx.showToast({ title: lang.photoPickFail, icon: 'none' })
  },

  onRemovePhoto() {
    this.setData({ photoPath: '' })
  },

  onPublish() {
    const lang = this.data.lang.feedPublish
    const content = (this.data.content || '').trim()
    if (!content) {
      wx.showToast({ title: lang.contentRequired, icon: 'none' })
      return
    }
    if (content.length > MAX_CONTENT) {
      wx.showToast({ title: lang.contentLimit, icon: 'none' })
      return
    }
    if (!app.globalData.userInfo) {
      wx.showToast({ title: lang.loginFirst, icon: 'none' })
      return
    }

    this.setData({ publishing: true })
    wx.showLoading({ title: lang.publishing })

    const finish = (photoFileID) => {
      wx.cloud.callFunction({
        name: 'publishFeed',
        data: { content, photoFileID }
      }).then(res => {
        wx.hideLoading()
        this.setData({ publishing: false })
        if (res.result && res.result.code === 0) {
          wx.removeStorageSync(DRAFT_KEY)
          // F-41：告诉动态流「有新东西了」，让它 onShow 时重拉一次第一页。
          // 不带这个标记的话，列表不会再无条件刷新，刚发的动态要等下次下拉才能看到。
          app.globalData.feedDirty = true
          wx.showToast({ title: lang.published, icon: 'success' })
          setTimeout(() => wx.navigateBack(), 800)
        } else {
          const rr = res.result || {}
          // 服务端内容安全拒绝：走本地化文案，不直接展示云函数返回的中文 msg
          const text = rr.errCode === 'content_risky' ? lang.contentRejected : (rr.msg || lang.publishFail)
          wx.showToast({ title: text, icon: 'none' })
        }
      }).catch(err => {
        wx.hideLoading()
        this.setData({ publishing: false })
        console.error('发布失败：', err)
        wx.showToast({ title: lang.publishFail, icon: 'none' })
      })
    }

    // 先过文字内容安全
    wx.cloud.callFunction({
      name: 'moderation',
      data: { type: 'text', text: content }
    }).then(r => {
      if (r.result && r.result.code !== 0) {
        wx.hideLoading()
        this.setData({ publishing: false })
        wx.showToast({ title: r.result.msg || this.data.lang.feedPublish.contentRejected, icon: 'none' })
        return
      }
      // 文字通过，继续处理图片
      if (this.data.photoPath) {
        const cloudPath = 'feeds/' + Date.now() + '-' + Math.floor(Math.random() * 1000) + '.jpg'
        wx.cloud.uploadFile({
          cloudPath: cloudPath,
          filePath: this.data.photoPath
        }).then(up => {
          // 图片内容安全检测
          return wx.cloud.callFunction({
            name: 'moderation',
            data: { type: 'image', fileID: up.fileID }
          }).then(mr => {
            if (mr.result && mr.result.code !== 0) {
              wx.hideLoading()
              this.setData({ publishing: false })
              wx.showToast({ title: mr.result.msg || '图片违规', icon: 'none' })
              return
            }
            finish(up.fileID)
          })
        }).catch(err => {
          wx.hideLoading()
          this.setData({ publishing: false })
          console.error('图片上传失败：', err)
          wx.showToast({ title: lang.photoUploadFail, icon: 'none' })
        })
      } else {
        finish('')
      }
    }).catch(() => {
      // 检测服务异常，放行
      if (this.data.photoPath) {
        const cloudPath = 'feeds/' + Date.now() + '-' + Math.floor(Math.random() * 1000) + '.jpg'
        wx.cloud.uploadFile({ cloudPath, filePath: this.data.photoPath }).then(up => finish(up.fileID))
      } else {
        finish('')
      }
    })
  }
})
