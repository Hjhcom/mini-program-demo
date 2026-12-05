// pages/team/team.js —— 组队打卡：建队 / 邀请码加入 / 队伍详情
// 数据全部来自 team 云函数，前端不直连 teams / team_members 集合。
const app = getApp()
const i18n = require('../../utils/i18n')
const clipboard = require('../../utils/clipboard')

Page({
  data: {
    needLogin: false,
    loading: true,
    team: null,        // buildTeamView 的结果（已在云函数排序，前端只做展示加工）
    preview: null,     // 分享卡片落地时的队伍预览，确认后才真正加入
    nameInput: '',     // 建队输入
    joinCode: '',      // 加入输入
    busy: false,
    dark: false,
    fontScale: 'md',
    lang: i18n.zh
  },

  onLoad(options) {
    // 分享路径带过来的队伍码。归一化逻辑与云函数一致（大写 + 去空格/连字符）
    this._sharedCode = String((options && options.code) || '')
      .toUpperCase()
      .replace(/[\s\-_·.]/g, '')
    // 首屏文案要立刻可用，不能等 onShow，否则英文模式会闪中文
    const isEn = app.globalData.language === 'en'
    this.setData({ lang: isEn ? i18n.en : i18n.zh })
  },

  onShow() {
    getApp().applyNavBar()
    const isEn = app.globalData.language === 'en'
    this.setData({
      dark: app.globalData.darkMode,
      fontScale: app.globalData.fontScale || 'md',
      lang: isEn ? i18n.en : i18n.zh
    })
    wx.setNavigationBarTitle({ title: this.data.lang.team.navTitle })
    // 每次回到本页都重拉：从打卡页回来时今日进度应该是新的
    this.loadTeam()
  },

  onPullDownRefresh() {
    this.loadTeam(true).then(() => wx.stopPullDownRefresh()).catch(() => wx.stopPullDownRefresh())
  },

  // ---------- 数据 ----------

  loadTeam(silent) {
    const user = app.globalData.userInfo
    if (!user || user.source === 'guest') {
      this.setData({ loading: false, needLogin: true })
      return Promise.resolve()
    }
    this.setData({ needLogin: false, loading: silent ? this.data.loading : true })

    return wx.cloud.callFunction({ name: 'team', data: { action: 'mine' } })
      .then(res => {
        const r = (res && res.result) || {}
        if (r.code !== 0) throw new Error(r.msg || 'mine failed')
        const team = r.team ? this.decorate(r.team) : null
        this.setData({ team: team, loading: false })
        // 是被人邀请进来的、而我又还没有队伍 → 查一次预览，让用户在知情的前提下确认加入
        if (!team && this._sharedCode && !this._previewed) {
          this._previewed = true
          this.loadPreview(this._sharedCode)
        }
      })
      .catch(err => {
        console.error('组队信息加载失败：', err)
        this.setData({ loading: false })
        const msg = (err && err.message) || ''
        if (msg.indexOf('集合未创建') >= 0) {
          wx.showModal({ title: this.data.lang.team.loadFail, content: msg, showCancel: false })
        } else {
          wx.showToast({ title: this.data.lang.team.loadFail, icon: 'none' })
        }
      })
  },

  // 称号 id → 显示名（与排行榜同一套：服务端只存 id，名字在中英文案里）
  titleNameOf(id) {
    if (!id) return ''
    const items = (this.data.lang && this.data.lang.shop && this.data.lang.shop.items) || {}
    return (items[id] && items[id].name) || ''
  },

  // 云端只给结构化数据，文案拼装放这里：切语言时能就地重算，不用重新请求
  decorate(team) {
    const t = this.data.lang.team
    const members = (team.members || []).map(m => ({
      ...m,
      avatarText: (m.nickname || '').charAt(0) || '?',
      titleName: this.titleNameOf(m.title),
      totalText: i18n.format(t.memberTotal, { n: m.total })
    }))
    const pct = team.memberCount > 0
      ? Math.round((team.todayCount * 100) / team.memberCount)
      : 0
    return {
      ...team,
      members: members,
      progressPct: pct,
      countText: i18n.format(t.countText, { n: team.memberCount, max: team.maxMembers }),
      todayText: i18n.format(t.todayText, { n: team.todayCount, total: team.todayTotal })
    }
  },

  loadPreview(code) {
    wx.cloud.callFunction({ name: 'team', data: { action: 'preview', code: code } })
      .then(res => {
        const r = (res && res.result) || {}
        if (r.code !== 0) {
          wx.showToast({ title: r.msg || this.data.lang.team.notFound, icon: 'none' })
          return
        }
        this.setData({ preview: { ...r, code: code } })
      })
      .catch(err => console.error('队伍预览失败：', err))
  },

  // ---------- 写操作 ----------

  // 统一封装：拦连点、成功后清空输入并重拉、失败把服务端提示原样弹出来
  call(data, doneText) {
    if (this.data.busy) return Promise.resolve(null)
    this.setData({ busy: true })
    return wx.cloud.callFunction({ name: 'team', data: data })
      .then(res => {
        const r = (res && res.result) || {}
        if (r.code !== 0) throw new Error(r.msg || 'failed')
        this.setData({ busy: false, nameInput: '', joinCode: '', preview: null })
        if (doneText) wx.showToast({ title: doneText, icon: 'success' })
        return this.loadTeam(true).then(() => r)
      })
      .catch(err => {
        this.setData({ busy: false })
        const msg = (err && err.message) || this.data.lang.team.opFail
        // 服务端消息比「操作失败」有用得多（满员、已在队伍、码不对都在里面）
        wx.showModal({ title: this.data.lang.team.opFail, content: msg, showCancel: false })
        return null
      })
  },

  onCreateTeam() {
    const t = this.data.lang.team
    const name = String(this.data.nameInput || '').replace(/\s+/g, ' ').trim()
    if (!name) {
      wx.showToast({ title: t.nameEmpty, icon: 'none' })
      return
    }
    if (name.length > 12) {
      wx.showToast({ title: t.nameTooLong, icon: 'none' })
      return
    }
    this.call({ action: 'create', name: name }, t.createDone)
  },

  onJoinByCode() {
    const t = this.data.lang.team
    const code = String(this.data.joinCode || '').trim()
    if (code.length !== 6) {
      wx.showToast({ title: t.codeInvalid, icon: 'none' })
      return
    }
    this.call({ action: 'join', code: code }, t.joinDone)
  },

  onJoinPreview() {
    const t = this.data.lang.team
    const p = this.data.preview
    if (!p) return
    if (p.joined) {
      this.loadTeam()
      return
    }
    if (p.full) {
      wx.showModal({ title: t.joinTitle, content: t.fullMsg, showCancel: false })
      return
    }
    if (p.inOtherTeam) {
      wx.showModal({ title: t.joinTitle, content: t.inOtherMsg, showCancel: false })
      return
    }
    this.call({ action: 'join', code: p.code }, t.joinDone)
  },

  onLeave() {
    const t = this.data.lang.team
    if (this.data.busy || !this.data.team) return
    const isLeader = this.data.team.isLeader

    wx.showModal({
      title: t.leave,
      content: isLeader ? t.leaveLeaderHint : t.leaveHint,
      confirmText: t.leave,
      success: (res) => {
        if (!res.confirm) return
        this.setData({ busy: true })
        wx.cloud.callFunction({ name: 'team', data: { action: 'leave' } })
          .then(r2 => {
            const r = (r2 && r2.result) || {}
            if (r.code !== 0) throw new Error(r.msg || 'failed')
            this.setData({ busy: false, team: null, preview: null })
            wx.showToast({
              title: r.disbanded ? t.disbanded : (r.transferred ? t.transferred : t.leaveDone),
              icon: 'none'
            })
            this.loadTeam(true)
          })
          .catch(err => {
            this.setData({ busy: false })
            wx.showModal({
              title: t.opFail,
              content: (err && err.message) || t.opFail,
              showCancel: false
            })
          })
      }
    })
  },

  onRename() {
    const team = this.data.team
    const t = this.data.lang.team
    if (!team || !team.isLeader) return
    wx.showModal({
      title: t.renameTitle,
      editable: true,
      placeholderText: t.namePlaceholder,
      content: team.name,
      success: (res) => {
        if (!res.confirm) return
        const name = String(res.content || '').replace(/\s+/g, ' ').trim()
        if (!name) {
          wx.showToast({ title: t.nameEmpty, icon: 'none' })
          return
        }
        if (name === team.name) return
        this.call({ action: 'rename', name: name }, t.renameDone)
      }
    })
  },

  // 不想加入：收起邀请卡片，回到「建队 / 输码加入」
  onSkipPreview() {
    this.setData({ preview: null })
  },

  onCopyCode() {
    const code = this.data.team && this.data.team.code
    if (!code) return
    // F-55：统一走 clipboard 封装 —— 原来只有 success，复制失败时一个字都不提示
    clipboard.copyWithTip(code, {
      copied: this.data.lang.team.copied,
      copyFail: this.data.lang.team.copyFail
    })
  },

  // ---------- F-55：组队之后干什么 ----------

  // 去打卡：组队本身不产生打卡，必须到点位念咒语。这里直接送到地图。
  goCheckin() {
    wx.switchTab({ url: '/pages/index/index' })
  },

  // 给队友派任务：跳到发布任务页，建好后把任务码发给队友
  goAssignTask() {
    if (!app.globalData.userInfo) {
      wx.showToast({ title: this.data.lang.team.needLoginTitle, icon: 'none' })
      return
    }
    wx.navigateTo({ url: '/pages/task-create/task-create' })
  },

  // ---------- 输入 ----------

  onNameInput(e) {
    this.setData({ nameInput: e.detail.value })
  },

  onCodeInput(e) {
    // 输入即转大写：邀请码只有大写形式，让用户看到的就是他要找的样子
    this.setData({ joinCode: String(e.detail.value || '').toUpperCase() })
  },

  // ---------- 分享 ----------

  onShareAppMessage() {
    const team = this.data.team
    if (!team) {
      return { title: this.data.lang.team.shareTitleBare, path: '/pages/team/team' }
    }
    return {
      title: i18n.format(this.data.lang.team.shareTitle, { name: team.name }),
      path: '/pages/team/team?code=' + team.code
    }
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  }
})
