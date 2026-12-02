// pages/favorites/favorites.js —— 我的收藏：分页列表（下拉刷新 / 触底加载），可取消收藏
// 数据全部来自 favorite 云函数，前端不直连 favorites 集合。
const app = getApp()
const i18n = require('../../utils/i18n')

const PAGE_SIZE = 20

Page({
  data: {
    list: [],
    total: 0,          // 服务端总数，用于「共 N 个」
    totalText: '',
    page: 0,           // 已加载到第几页
    hasMore: true,
    loading: true,
    loadingMore: false,
    favBusy: '',       // 正在取消的 pointId，防连点
    needLogin: false,
    dark: false,
    fontScale: 'md',
    lang: i18n.zh
  },

  onLoad() {
    // 首屏文案要立刻可用，不能等 onShow，否则英文模式会闪中文
    const isEn = app.globalData.language === 'en'
    this.setData({ lang: isEn ? i18n.en : i18n.zh })
    this.loadList(true)
    // onLoad → onShow 会连着触发，首屏已经拉过一页，别让下面的 favDirty 再拉一遍
    this._justLoaded = true
  },

  onShow() {
    getApp().applyNavBar()
    const isEn = app.globalData.language === 'en'
    this.setData({
      dark: app.globalData.darkMode,
      fontScale: app.globalData.fontScale || 'md',
      lang: isEn ? i18n.en : i18n.zh
    })
    wx.setNavigationBarTitle({ title: this.data.lang.favorites.navTitle })
    if (this._justLoaded) {
      this._justLoaded = false
      return
    }
    // 在点位详情里取消/新增了收藏，返回本页时静默重拉，避免列表与真相不一致
    if (app.globalData.favDirty) {
      app.globalData.favDirty = false
      this.loadList(true, true)
    }
  },

  onPullDownRefresh() {
    this.loadList(true, true, () => wx.stopPullDownRefresh())
  },

  onReachBottom() {
    if (this.data.needLogin || !this.data.hasMore) return
    this.loadList(false)
  },

  // reset=true 重拉第一页；silent=true 不显示整页 loading（下拉刷新 / 静默回填）
  loadList(reset, silent, done) {
    const user = app.globalData.userInfo
    if (!user || user.source === 'guest') {
      this.setData({ loading: false, loadingMore: false, needLogin: true })
      if (done) done()
      return
    }
    if (!reset && (this.data.loadingMore || !this.data.hasMore)) {
      if (done) done()
      return
    }

    const page = reset ? 0 : this.data.page
    if (reset) {
      this.setData({ needLogin: false, loading: !silent })
    } else {
      this.setData({ loadingMore: true })
    }

    wx.cloud.callFunction({
      name: 'favorite',
      data: { action: 'list', page, size: PAGE_SIZE }
    }).then(res => {
      const r = (res && res.result) || {}
      if (r.code !== 0) throw new Error(r.msg || 'list failed')
      const items = (r.items || []).map(it => ({
        pointId: it.pointId,
        name: it.name,
        spell: it.spell,
        dateText: this.formatDate(it.createdAt)
      }))
      const list = reset ? items : this.data.list.concat(items)
      const total = r.total || 0
      this.setData({
        list,
        total,
        totalText: i18n.format(this.data.lang.favorites.total, { n: total }),
        page: page + 1,
        hasMore: !!r.hasMore,
        loading: false,
        loadingMore: false
      })
    }).catch(err => {
      console.error('收藏列表加载失败：', err)
      this.setData({ loading: false, loadingMore: false })
      // 集合没建时给可读的整块提示，比一句「加载失败」有用
      const msg = (err && err.message) || ''
      if (msg.indexOf('集合未创建') >= 0) {
        wx.showModal({ title: this.data.lang.favorites.loadFail, content: msg, showCancel: false })
      } else {
        wx.showToast({ title: this.data.lang.favorites.loadFail, icon: 'none' })
      }
    }).then(() => {
      if (done) done()
    })
  },

  formatDate(iso) {
    if (!iso) return ''
    const d = new Date(iso)
    if (isNaN(d.getTime())) return ''
    const p = n => String(n).padStart(2, '0')
    return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`
  },

  onCardTap(e) {
    const pointId = e.currentTarget.dataset.id
    if (!pointId) return
    wx.navigateTo({ url: `/pages/point-detail/point-detail?pointId=${pointId}` })
  },

  // 取消收藏：不做二次确认（误触成本低，再点一次就回来了），失败只回滚不改列表
  onRemove(e) {
    const pointId = e.currentTarget.dataset.id
    if (!pointId || this.data.favBusy) return
    this.setData({ favBusy: pointId })

    wx.cloud.callFunction({
      name: 'favorite',
      data: { action: 'toggle', pointId }
    }).then(res => {
      const r = (res && res.result) || {}
      if (r.code !== 0) throw new Error(r.msg || 'toggle failed')
      // 只有确认取消成功才从列表里删；用过滤而不是按下标 splice，避免异步回来时下标已变
      const list = this.data.list.filter(it => it.pointId !== pointId)
      const total = Math.max(0, this.data.total - 1)
      this.setData({
        list,
        total,
        totalText: i18n.format(this.data.lang.favorites.total, { n: total }),
        favBusy: ''
      })
      app.globalData.favDirty = true
      wx.showToast({ title: this.data.lang.favorites.cancelDone, icon: 'none' })
    }).catch(err => {
      console.error('取消收藏失败：', err)
      this.setData({ favBusy: '' })
      const msg = (err && err.message) || ''
      wx.showToast({
        title: msg.indexOf('集合未创建') >= 0 ? msg : this.data.lang.favorites.opFail,
        icon: 'none'
      })
    })
  },

  goPoints() {
    wx.navigateTo({ url: '/pages/point-list/point-list' })
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  }
})
