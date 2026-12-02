// pages/splash/splash.js —— 启动封面：展示 3 秒后自动跳转首页
// F-24：在启动页主动同步微信隐私协议同意状态，避免首次录音 / 定位时被打断。
const app = getApp()
const i18n = require('../../utils/i18n')

// 封面停留秒数。改这里一处即可，data 初值与倒计时重置都引用它，避免两处不同步。
const SPLASH_SECONDS = 3

Page({
  data: {
    countdown: SPLASH_SECONDS, // 封面倒计时（秒）
    lang: i18n.zh,
    showPrivacy: false // 微信隐私授权浮层
  },

  // 页面显示时先检查隐私授权，再开始倒计时
  onShow: function () {
    const isEn = app.globalData.language === 'en'
    this.setData({ lang: isEn ? i18n.en : i18n.zh })
    this.checkPrivacy(() => this.startCountdown())
  },

  // ===== F-24 微信隐私授权 =====
  // 说明：后台《用户隐私保护指引》声明对应隐私类型是硬性前置（未声明时接口会被平台禁用）。
  //       微信本身会在首次调用隐私接口时自动弹官方弹窗；这里做的是「提前、中英双语、
  //       先解释用途再要授权」，把弹窗从打卡瞬间挪到启动页，评审演示更稳。
  //       低于 2.32.3 的基础库未集成隐私功能，直接放行。
  checkPrivacy: function (done) {
    if (!wx.getPrivacySetting) {
      done()
      return
    }
    wx.getPrivacySetting({
      success: res => {
        if (res && res.needAuthorization) {
          // 暂停倒计时，等用户处理完再进地图
          this.setData({ showPrivacy: true })
        } else {
          done()
        }
      },
      // 查询失败不阻断主流程，后续由微信官方弹窗兜底
      fail: () => done()
    })
  },

  // 同意按钮必须用 open-type="agreePrivacyAuthorization"，微信才会同步同意状态
  onPrivacyAgree: function () {
    this.setData({ showPrivacy: false })
    this.startCountdown()
  },

  onPrivacyDisagree: function () {
    const lang = this.data.lang
    this.setData({ showPrivacy: false })
    wx.showToast({ title: lang.privacy.rejected, icon: 'none', duration: 2500 })
    this.startCountdown()
  },

  onOpenPrivacyContract: function () {
    if (wx.openPrivacyContract) {
      wx.openPrivacyContract({ fail: () => {} })
    } else {
      wx.navigateTo({ url: '/pages/agreement/agreement?type=privacy' })
    }
  },

  // 遮罩层吞掉点击，避免穿透到下面的「跳过」按钮
  noop: function () {},

  // 倒计时，结束后跳转首页
  startCountdown: function () {
    if (this.data.showPrivacy) return
    if (this.timer) clearInterval(this.timer)
    this.setData({ countdown: SPLASH_SECONDS })
    this.timer = setInterval(() => {
      const left = this.data.countdown - 1
      if (left <= 0) {
        clearInterval(this.timer)
        this.timer = null
        this.goHome()
      } else {
        this.setData({ countdown: left })
      }
    }, 1000)
  },

  // 跳过按钮：立即进入首页
  onSkip: function () {
    if (this.data.showPrivacy) return
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    this.goHome()
  },

  // 跳转首页（tab 页必须用 switchTab）
  goHome: function () {
    if (this.data.showPrivacy) return
    wx.switchTab({ url: '/pages/index/index' })
  },

  // 页面卸载：清理定时器，防止泄漏
  onUnload: function () {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }
})
