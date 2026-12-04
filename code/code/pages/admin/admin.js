// pages/admin/admin.js —— F-54 内容治理（点位审核 / 举报复核）
//
// 这一页只给管理员看（「我的」里的入口按 user.isAdmin 显示），
// 但真正的权限判定在 admin 云函数里 —— 入口能不能看到只是体验层，
// 前端可改、可绕过，服务端才是关卡。
//
// 两个 tab：
//   待审核：用户自建点位（createPoint 写入 status='pending'，通过后才对所有人可见）
//   举报：按被举报对象聚合，可「恢复可见」（误报）或「确认隐藏」——
//         原来只有阈值自动隐藏，一旦被误举报没有任何恢复途径。
const app = getApp()
const i18n = require('../../utils/i18n')

// ⚠️ 语言包一律现取，不用 this.data.lang：
//    setData 是异步的，onLoad 里 setData 之后立刻 load() 读到的还是旧值，
//    结果就是首次进入页面时文案全是 undefined（不报错、页面也不白屏，最难查的那种）。
function currentLang() {
  return app.globalData.language === 'en' ? i18n.en : i18n.zh
}

Page({
  data: {
    lang: {},
    tab: 'points',      // points | reports
    kind: 'point',      // reports 下的对象类型：point | feed
    list: [],
    loading: true,
    errText: '',
    busyId: '',         // 正在处理的对象，防连点
    blocked: false      // 无权限 / 未配置管理员时整个页面不可用
  },

  onLoad() {
    this.syncLang()
    this.load()
  },

  onShow() {
    this.syncLang()
  },

  syncLang() {
    const lang = currentLang()
    this.setData({ lang })
    wx.setNavigationBarTitle({ title: lang.admin.navTitle })
  },

  onPullDownRefresh() {
    this.load(() => wx.stopPullDownRefresh())
  },

  onTab(e) {
    const tab = e.currentTarget.dataset.tab
    if (!tab || tab === this.data.tab) return
    this.setData({ tab, list: [], loading: true, errText: '' })
    this.load()
  },

  onKind(e) {
    const kind = e.currentTarget.dataset.kind
    if (!kind || kind === this.data.kind) return
    this.setData({ kind, list: [], loading: true, errText: '' })
    this.load()
  },

  // 统一取数：点位审核与举报走同一个云函数，只是 action 不同
  load(done) {
    const lang = currentLang()
    const isPoints = this.data.tab === 'points'
    const data = isPoints
      ? { action: 'listPending' }
      : { action: 'listReports', kind: this.data.kind }

    wx.cloud.callFunction({ name: 'admin', data }).then(res => {
      const r = res.result || {}
      if (r.code !== 0) {
        // -2 未配置管理员 / -3 没权限：这不是「加载失败」，一直重试也没用
        const blocked = r.code === -2 || r.code === -3
        const errText = r.code === -2
          ? lang.admin.notConfigured
          : (r.code === -3 ? lang.admin.forbidden : (r.msg || lang.admin.loadFail))
        this.setData({ loading: false, blocked, errText, list: [] })
        if (done) done()
        return
      }
      this.setData({
        loading: false,
        blocked: false,
        errText: '',
        list: isPoints ? (r.list || []).map(p => this.shapePoint(p)) : (r.list || []).map(g => this.shapeReport(g))
      })
      if (done) done()
    }).catch(err => {
      console.error('治理列表加载失败：', err)
      this.setData({ loading: false, errText: lang.admin.loadFail })
      if (done) done()
    })
  },

  // 把服务端字段压成同一种展示形状，wxml 就不用到处写 if
  shapePoint(p) {
    const L = currentLang().admin
    return {
      id: p._id,
      title: p.name,
      sub: L.createdBy.replace('{name}', p.creatorNickname || '—') + ' · ' + (p.spell || ''),
      tag: '',
      countText: ''
    }
  },

  shapeReport(g) {
    const L = currentLang().admin
    const tags = []
    if (g.hidden) tags.push(L.hiddenTag)
    if (g.handledAll) tags.push(L.handledTag)
    return {
      id: g.targetId,
      title: g.name,
      sub: L.reportCount.replace('{n}', g.count) + (g.topReason ? ' · ' + g.topReason : ''),
      tag: tags.join(' · '),
      hidden: !!g.hidden,
      handledAll: !!g.handledAll,
      exists: !!g.exists
    }
  },

  // 点位审核：通过 / 驳回
  onReview(e) {
    const id = e.currentTarget.dataset.id
    const decision = e.currentTarget.dataset.decision
    if (!id || this.data.busyId) return
    this.setData({ busyId: id })
    wx.cloud.callFunction({ name: 'admin', data: { action: 'reviewPoint', pointId: id, decision } }).then(res => {
      this.setData({ busyId: '' })
      this.afterAction(res, id)
    }).catch(() => {
      this.setData({ busyId: '' })
      wx.showToast({ title: currentLang().admin.loadFail, icon: 'none' })
    })
  },

  // 举报复核：恢复可见 / 确认隐藏
  onResolve(e) {
    const id = e.currentTarget.dataset.id
    const decision = e.currentTarget.dataset.decision
    if (!id || this.data.busyId) return
    this.setData({ busyId: id })
    wx.cloud.callFunction({
      name: 'admin',
      data: { action: 'resolveReport', kind: this.data.kind, targetId: id, decision }
    }).then(res => {
      this.setData({ busyId: '' })
      this.afterAction(res, id)
    }).catch(() => {
      this.setData({ busyId: '' })
      wx.showToast({ title: currentLang().admin.loadFail, icon: 'none' })
    })
  },

  // 处理成功：把这一条从列表里摘掉（已审核/已复核的不该继续堆在待办里）
  afterAction(res, id) {
    const L = currentLang().admin
    const r = (res && res.result) || {}
    if (r.code !== 0) {
      wx.showToast({ title: r.msg || L.loadFail, icon: 'none' })
      return
    }
    wx.showToast({ title: L.done, icon: 'success' })
    this.setData({ list: this.data.list.filter(x => x.id !== id) })
  }
})
