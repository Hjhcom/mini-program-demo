// pages/point-detail/point-detail.js
const app = getApp()
const i18n = require('../../utils/i18n')

Page({
  data: {
    pointId: '',
    loading: true,
    point: null,
    totalCheckins: 0,
    photoWall: [],
    rankList: [],
    spellText: '',
    totalText: '',
    favorited: false,   // 我是否已收藏（需登录）
    favCount: 0,        // 全站收藏人数
    favBusy: false,     // 收藏请求进行中，防连点
    deleting: false,    // F-56：删除请求进行中，防连点
    dark: false,
    lang: i18n.zh
  },

  onLoad(options) {
    const isEn = app.globalData.language === 'en'
    this.setData({ pointId: options.pointId || '', lang: isEn ? i18n.en : i18n.zh, dark: app.globalData.darkMode })
    this.loadDetail()
  },

  onShow() {
    getApp().applyNavBar()
    // 设置页切了深色再返回时，onLoad 不会重跑，这里补一次
    this.setData({ dark: app.globalData.darkMode })
    // 收藏状态每次进页面都重新问一次：从「我的收藏」页取消后返回，星标要跟着变
    this.loadFav()
  },

  async loadDetail() {
    if (!this.data.pointId) return
    this.setData({ loading: true })
    try {
      const res = await wx.cloud.callFunction({
        name: 'getPointDetail',
        data: { pointId: this.data.pointId }
      })
      if (res.result && res.result.code === 0) {
        const d = res.result
        // 照片换临时 URL
        const fileIDs = d.photoWall.map(p => p.fileID).filter(f => f && f.startsWith('cloud://'))
        const avatarIDs = d.rankList.map(r => r.avatarUrl).filter(f => f && f.startsWith('cloud://'))
        const allIDs = [...fileIDs, ...avatarIDs]
        let urlMap = {}
        if (allIDs.length > 0) {
          try {
            const ures = await wx.cloud.getTempFileURL({ fileList: allIDs })
            ures.fileList.forEach(f => { urlMap[f.fileID] = f.tempFileURL })
          } catch (e) {}
        }
        const lang = this.data.lang.pointDetail
        this.setData({
          loading: false,
          point: d.point,
          totalCheckins: d.totalCheckins,
          spellText: d.point && d.point.spell ? i18n.format(lang.spellFormat, { spell: d.point.spell }) : '',
          photoWall: d.photoWall.map(p => ({ ...p, url: urlMap[p.fileID] || p.fileID })),
          rankList: d.rankList.map(r => ({
            ...r,
            avatarUrl: urlMap[r.avatarUrl] || r.avatarUrl,
            countText: i18n.format(lang.rankCount, { n: r.count })
          }))
        }, () => this.refreshStats())
        wx.setNavigationBarTitle({ title: d.point ? d.point.name : lang.navTitle })
      } else {
        throw new Error((res.result && res.result.msg) || this.data.lang.pointDetail.loadFail)
      }
    } catch (e) {
      console.error(e)
      this.setData({ loading: false })
      wx.showToast({ title: this.data.lang.pointDetail.loadFail, icon: 'none' })
    }
  },

  // 「共 N 次打卡 · M 人收藏」——收藏数是异步回来的，两个来源都要重算
  refreshStats() {
    // 详情还没回来时先不算：否则会先闪一下「共 0 次打卡」
    if (!this.data.point) return
    const lang = this.data.lang.pointDetail
    let text = i18n.format(lang.totalFormat, { n: this.data.totalCheckins })
    if (this.data.favCount > 0) {
      text += ' · ' + i18n.format(lang.favCountFormat, { n: this.data.favCount })
    }
    this.setData({ totalText: text })
  },

  // 查收藏状态：失败静默。云函数没部署/网络抖动都不该挡住详情页正常浏览
  loadFav() {
    const user = app.globalData.userInfo
    if (!this.data.pointId || !user || user.source === 'guest') return
    wx.cloud.callFunction({
      name: 'favorite',
      data: { action: 'status', pointId: this.data.pointId }
    }).then(res => {
      const r = (res && res.result) || {}
      if (r.code !== 0) return
      this.setData({ favorited: !!r.favorited, favCount: r.count || 0 }, () => this.refreshStats())
    }).catch(err => {
      console.warn('查询收藏状态失败（可忽略）：', err)
    })
  },

  onToggleFav() {
    const t = this.data.lang.pointDetail
    const user = app.globalData.userInfo
    if (!user || user.source === 'guest') {
      wx.showToast({ title: t.favGuest, icon: 'none' })
      return
    }
    if (this.data.favBusy || !this.data.pointId) return
    this.setData({ favBusy: true })

    wx.cloud.callFunction({
      name: 'favorite',
      data: { action: 'toggle', pointId: this.data.pointId }
    }).then(res => {
      const r = (res && res.result) || {}
      if (r.code !== 0) throw new Error(r.msg || 'toggle failed')
      this.setData({
        favorited: !!r.favorited,
        favCount: r.count || 0,
        favBusy: false
      }, () => this.refreshStats())
      // 让「我的收藏」页下次进来时重拉
      app.globalData.favDirty = true
      wx.showToast({ title: r.favorited ? t.favDone : t.favCancel, icon: 'none' })
    }).catch(err => {
      console.error('收藏操作失败：', err)
      this.setData({ favBusy: false })
      wx.showToast({ title: t.favFail, icon: 'none' })
    })
  },

  // F-56：删除自己创建的点位。
  // 二次确认不能省 —— 操作不可恢复，而按钮就在详情页第一屏，很容易误触。
  onDeleteTap() {
    const t = this.data.lang.pointDetail
    if (this.data.deleting || !this.data.point) return
    wx.showModal({
      title: t.deleteTitle,
      content: i18n.format(t.deleteConfirm, { name: this.data.point.name }),
      confirmText: t.deleteOk,
      confirmColor: '#c0392b',
      cancelText: this.data.lang.common.cancel,
      success: (r) => { if (r.confirm) this.doDelete() }
    })
  },

  doDelete() {
    const t = this.data.lang.pointDetail
    const pointId = this.data.pointId
    if (!pointId || this.data.deleting) return

    this.setData({ deleting: true })
    wx.showLoading({ title: t.deleteDeleting, mask: true })

    wx.cloud.callFunction({ name: 'deletePoint', data: { pointId } })
      .then(res => {
        wx.hideLoading()
        const r = (res && res.result) || {}
        if (r.code !== 0) {
          this.setData({ deleting: false })
          // 按服务端给的原因分别提示，别一律「删除失败」——
          // 「别人已经打过卡」和「网络坏了」对用户来说是完全不同的两件事
          const msgMap = {
            has_checkins: i18n.format(t.deleteHasCheckins, { n: r.count || 0 }),
            not_owner: t.deleteNotOwner,
            official: t.deleteOfficial,
            not_found: t.deleteNotFound
          }
          wx.showToast({ title: msgMap[r.errCode] || t.deleteFail, icon: 'none' })
          // 已经不该删的点位，就地收掉按钮，避免用户反复点
          if (r.errCode === 'has_checkins' || r.errCode === 'not_owner' || r.errCode === 'official') {
            this.setData({ 'point.canDelete': false })
          }
          return
        }

        wx.showToast({ title: t.deleteDone, icon: 'success' })
        // 首页下次 onShow 重拉点位（pointsDirty 是项目里既有的刷新约定）
        app.globalData.pointsDirty = true
        // 收藏里可能还挂着这个点位，让「我的收藏」也重拉
        app.globalData.favDirty = true
        setTimeout(() => {
          wx.navigateBack({
            // 直接从分享卡片/扫码进来的没有上一页，兜底回首页
            fail: () => wx.switchTab({ url: '/pages/index/index' })
          })
        }, 600)
      })
      .catch(err => {
        wx.hideLoading()
        this.setData({ deleting: false })
        console.error('删除点位失败：', err)
        wx.showToast({ title: t.deleteFail, icon: 'none' })
      })
  },

  onPhotoPreview(e) {
    const src = e.currentTarget.dataset.src
    if (!src) return
    const urls = this.data.photoWall.map(p => p.url).filter(Boolean)
    wx.previewImage({ urls, current: src })
  },

  // F-54：点排行榜里的人 → 进他人主页。
  // 原来这一列只是头像 + 昵称，看得到人却点不进去，
  // 和刚做的好友申请制之间断了一环（看到高手却没法加好友）。
  onRankTap(e) {
    const uid = (e.currentTarget.dataset.uid || '').toString()
    if (!uid) {
      wx.showToast({ title: this.data.lang.pointDetail.noProfile, icon: 'none' })
      return
    }
    wx.navigateTo({ url: '/pages/user-profile/user-profile?uid=' + uid })
  }
})
