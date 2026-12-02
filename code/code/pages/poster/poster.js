// pages/poster/poster.js —— 打卡海报：canvas 2d 绘制竖版成绩单，保存到相册
// 数据全部来自 getBadges（连续天数 / 成功次数 / 点位数 / 最高相似度 / 徽章数），不新建集合。
const app = getApp()
const i18n = require('../../utils/i18n')

// 海报逻辑坐标系（3:5 竖版）。实际画布按 CSS 尺寸等比缩放，这里只写死一套数值。
const W = 300
const H = 484

Page({
  data: {
    lang: i18n.zh,
    loading: true,
    fail: false,
    saving: false,
    needLogin: false,
    dark: false,
    stats: { times: 0, streak: 0, points: 0, sim: 0, badges: 0, total: 8 },
    nickname: '',
    dateText: ''
  },

  onLoad() {
    const isEn = app.globalData.language === 'en'
    this.setData({
      lang: isEn ? i18n.en : i18n.zh,
      dark: app.globalData.darkMode
    })
    wx.setNavigationBarTitle({ title: (isEn ? i18n.en : i18n.zh).poster.navTitle })
    this.loadData()
  },

  onShow() {
    getApp().applyNavBar()
  },

  // 拉统计数据 → 画海报
  loadData() {
    const user = app.globalData.userInfo
    if (!user || user.source === 'guest') {
      this.setData({ loading: false, needLogin: true })
      return
    }
    this.setData({
      loading: true,
      fail: false,
      nickname: user.nickname || this.data.lang.common.guestName,
      dateText: this.formatDate(new Date())
    })
    wx.cloud.callFunction({ name: 'getBadges' })
      .then(res => {
        const r = (res && res.result) || {}
        if (r.code !== 0) throw new Error(r.msg || 'badges failed')
        const s = r.stats || {}
        const list = r.badges || []
        this.setData({
          loading: false,
          stats: {
            times: s.successTimes || 0,
            streak: (r.streak && r.streak.current) || 0,
            points: s.pointCount || 0,
            sim: Math.round(s.maxSimilarity || 0),
            badges: list.filter(b => b.got).length,
            total: list.length || 8
          }
        }, () => this.draw())
      })
      .catch(err => {
        console.error('海报数据加载失败：', err)
        this.setData({ loading: false, fail: true })
      })
  },

  formatDate(d) {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}.${m}.${day}`
  },

  // 取 canvas 节点 → 按 dpr 放大 → 绘制
  draw() {
    const q = wx.createSelectorQuery().in(this)
    q.select('#posterCanvas').fields({ node: true, size: true }).exec(res => {
      const item = res && res[0]
      if (!item || !item.node) {
        console.error('拿不到 canvas 节点')
        return
      }
      const canvas = item.node
      const ratio = (item.width || 310) / W
      const dpr = (wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : wx.getSystemInfoSync().pixelRatio) || 2
      const scale = ratio * dpr
      canvas.width = Math.round(W * scale)
      canvas.height = Math.round(H * scale)
      const ctx = canvas.getContext('2d')
      ctx.scale(scale, scale)
      this._canvas = canvas
      this.paint(ctx)
    })
  },

  paint(ctx) {
    const t = this.data.lang.poster
    const s = this.data.stats
    const user = app.globalData.userInfo || {}
    const brand = '#4A90D9'

    // ---------- 背景 ----------
    const bg = ctx.createLinearGradient(0, 0, W * 0.6, H)
    bg.addColorStop(0, '#17395b')
    bg.addColorStop(0.55, '#25629b')
    bg.addColorStop(1, '#4a90d9')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    // 两个柔光圆，避免大面积纯色发闷
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.beginPath()
    ctx.arc(W - 24, 34, 78, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.beginPath()
    ctx.arc(18, H - 40, 86, 0, Math.PI * 2)
    ctx.fill()

    // ---------- 卡片 ----------
    this.roundRect(ctx, 16, 58, W - 32, 386, 16)
    ctx.fillStyle = 'rgba(255,255,255,0.96)'
    ctx.fill()

    // 顶部小标 + 标题
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = brand
    ctx.font = 'bold 8px sans-serif'
    ctx.fillText(t.kicker, 32, 88)
    ctx.fillStyle = '#1f2d3d'
    ctx.font = 'bold 15px sans-serif'
    ctx.fillText(t.title, 32, 110)

    // 头像圆（用昵称首字，避免异步加载云存储图片）
    ctx.fillStyle = brand
    ctx.beginPath()
    ctx.arc(44, 140, 13, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 12px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText((this.data.nickname || '?').charAt(0), 44, 141)

    // 昵称 + 日期
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = '#1f2d3d'
    ctx.font = 'bold 12px sans-serif'
    ctx.fillText(this.ellipsis(ctx, this.data.nickname || '', 160), 64, 138)
    ctx.fillStyle = '#96a3b4'
    ctx.font = '8px sans-serif'
    ctx.fillText(this.data.dateText, 64, 152)

    // 分隔线
    ctx.strokeStyle = 'rgba(74,144,217,0.18)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(32, 170)
    ctx.lineTo(W - 32, 170)
    ctx.stroke()

    // ---------- 三个主数字 ----------
    const cols = [
      { v: s.times, u: '', l: t.statTimes },
      { v: s.streak, u: t.unitDays, l: t.statStreak },
      { v: s.points, u: '', l: t.statPoints }
    ]
    const innerW = W - 64
    cols.forEach((c, i) => {
      const cx = 32 + innerW / 6 + (innerW / 3) * i
      ctx.textAlign = 'center'
      ctx.fillStyle = brand
      ctx.font = 'bold 24px sans-serif'
      const unit = c.u ? ` ${c.u}` : ''
      if (unit) {
        ctx.fillText(String(c.v), cx - 5, 206)
        ctx.font = '8px sans-serif'
        ctx.fillText(unit, cx + 12, 206)
      } else {
        ctx.fillText(String(c.v), cx, 206)
      }
      ctx.fillStyle = '#8a97a8'
      ctx.font = '9px sans-serif'
      ctx.fillText(c.l, cx, 222)
    })

    // ---------- 两个副指标（胶囊行） ----------
    this.roundRect(ctx, 32, 236, innerW, 26, 13)
    ctx.fillStyle = 'rgba(74,144,217,0.10)'
    ctx.fill()
    ctx.fillStyle = '#3b6f9c'
    ctx.font = 'bold 9px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`${t.statSim} ${s.sim}%`, 46, 253)
    ctx.textAlign = 'right'
    ctx.fillText(`${t.statBadges} ${s.badges}/${s.total}`, W - 46, 253)
    ctx.strokeStyle = 'rgba(74,144,217,0.22)'
    ctx.beginPath()
    ctx.moveTo(W / 2, 243)
    ctx.lineTo(W / 2, 255)
    ctx.stroke()

    // ---------- 咒语块（虚线框） ----------
    ctx.save()
    ctx.strokeStyle = 'rgba(74,144,217,0.45)'
    ctx.lineWidth = 1
    if (ctx.setLineDash) ctx.setLineDash([3, 3])
    this.roundRect(ctx, 32, 274, innerW, 76, 10)
    ctx.stroke()
    ctx.restore()

    ctx.textAlign = 'center'
    ctx.fillStyle = '#8a97a8'
    ctx.font = '8px sans-serif'
    ctx.fillText(t.spellLabel, W / 2, 292)

    ctx.fillStyle = '#1f2d3d'
    const sloganSize = this.fitFont(ctx, `「${t.slogan}」`, innerW - 24, 13, 9, 'bold')
    ctx.font = `bold ${sloganSize}px sans-serif`
    ctx.fillText(this.ellipsis(ctx, `「${t.slogan}」`, innerW - 24), W / 2, 316)

    ctx.fillStyle = '#96a3b4'
    const subSize = this.fitFont(ctx, t.sub, innerW - 24, 8, 7, '')
    ctx.font = `${subSize}px sans-serif`
    ctx.fillText(this.ellipsis(ctx, t.sub, innerW - 24), W / 2, 336)

    // ---------- 卡内底部 ----------
    ctx.fillStyle = '#a8b3c1'
    ctx.font = '8px sans-serif'
    ctx.fillText(t.scan, W / 2, 424)

    // ---------- 卡外底部 ----------
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.font = 'bold 9px sans-serif'
    ctx.fillText(t.kicker, W / 2, 466)
  },

  // 圆角矩形路径（不依赖 ctx.roundRect，兼容低版本基础库）
  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.arcTo(x + w, y, x + w, y + r, r)
    ctx.lineTo(x + w, y + h - r)
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
    ctx.lineTo(x + r, y + h)
    ctx.arcTo(x, y + h, x, y + h - r, r)
    ctx.lineTo(x, y + r)
    ctx.arcTo(x, y, x + r, y, r)
    ctx.closePath()
  },

  // 找一个能塞进 maxWidth 的字号；到下限仍放不下时由调用方截断
  fitFont(ctx, text, maxWidth, start, min, weight) {
    let size = start
    while (size > min) {
      ctx.font = `${weight ? weight + ' ' : ''}${size}px sans-serif`
      if (ctx.measureText(text).width <= maxWidth) break
      size -= 0.5
    }
    // 兜底：循环到下限时字体停在上一轮的值，这里统一对齐，避免截断测量用错字号
    ctx.font = `${weight ? weight + ' ' : ''}${size}px sans-serif`
    return size
  },

  // 超长文本截断
  ellipsis(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text
    let out = text
    while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
      out = out.slice(0, -1)
    }
    return out + '…'
  },

  // ---------- 保存到相册 ----------
  onSave() {
    if (this.data.saving || !this._canvas) return
    const t = this.data.lang.poster
    this.setData({ saving: true })
    wx.showLoading({ title: t.saving, mask: true })
    wx.canvasToTempFilePath({
      canvas: this._canvas,
      fileType: 'png',
      success: res => {
        wx.saveImageToPhotosAlbum({
          filePath: res.tempFilePath,
          success: () => {
            wx.hideLoading()
            this.setData({ saving: false })
            wx.showToast({ title: t.saved, icon: 'success' })
          },
          fail: err => {
            wx.hideLoading()
            this.setData({ saving: false })
            const msg = (err && err.errMsg) || ''
            // 用户拒绝过授权：引导去设置页打开，而不是无脑提示失败
            if (msg.indexOf('auth deny') >= 0 || msg.indexOf('authorize') >= 0 || msg.indexOf('cancel') >= 0) {
              wx.showModal({
                title: t.noAuth,
                confirmText: t.openSetting,
                success: r => {
                  if (r.confirm) wx.openSetting({})
                }
              })
            } else {
              wx.showToast({ title: t.saveFail, icon: 'none' })
            }
          }
        })
      },
      fail: err => {
        wx.hideLoading()
        this.setData({ saving: false })
        console.error('导出海报失败：', err)
        wx.showToast({ title: t.saveFail, icon: 'none' })
      }
    }, this)
  },

  onRetry() {
    this.loadData()
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  }
})
