// pages/poster/poster.js —— 打卡海报：canvas 2d 绘制竖版成绩单，保存到相册
// 数据全部来自 getBadges（连续天数 / 成功次数 / 点位数 / 最高相似度 / 徽章），不新建集合、不改云函数。
// 版式在 300×484 逻辑坐标里画死，实际按「CSS 宽 / 300 × dpr」缩放，任何机型等比。
const app = getApp()
const i18n = require('../../utils/i18n')

const W = 300
const H = 484

// 卡片几何（与 tools/_tmp_poster_v4.html 预览稿一一对应）
const CARD = { x: 15, y: 35, w: 270, h: 416, r: 15 }
const BAND_H = 88
const FOOT_H = 30
const PAD = 20
const LEFT = CARD.x + PAD
const RIGHT = CARD.x + CARD.w - PAD

const GOLD = 'rgba(226,186,101,'
const INK = '#1b4a75'
const INK_2 = '#22303f'
const GRAY = '#9aa8b8'
const GRAY_2 = '#8b9aab'
const LINE = '#eff2f6'

Page({
  data: {
    lang: i18n.zh,
    loading: true,
    fail: false,
    saving: false,
    needLogin: false,
    dark: false,
    nickname: '',
    dateText: '',
    stats: { times: 0, streak: 0, streakMax: 0, points: 0, sim: 0, badges: 0, total: 8 },
    badgeList: []
  },

  onLoad() {
    const isEn = app.globalData.language === 'en'
    const lang = isEn ? i18n.en : i18n.zh
    this.setData({ lang, dark: app.globalData.darkMode })
    wx.setNavigationBarTitle({ title: lang.poster.navTitle })
    this.loadData()
  },

  onShow() {
    getApp().applyNavBar()
  },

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
            streakMax: (r.streak && r.streak.max) || 0,
            points: s.pointCount || 0,
            sim: Math.round(s.maxSimilarity || 0),
            badges: list.filter(b => b.got).length,
            total: list.length || 8
          },
          badgeList: list.map(b => ({ icon: b.icon || '🏅', got: !!b.got }))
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

  draw() {
    const q = wx.createSelectorQuery().in(this)
    q.select('#posterCanvas').fields({ node: true, size: true }).exec(res => {
      const item = res && res[0]
      if (!item || !item.node) {
        console.error('拿不到 canvas 节点')
        return
      }
      const canvas = item.node
      const ratio = (item.width || 300) / W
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

    // ---------- 底：深蓝渐变 + 两处柔光 ----------
    const bg = ctx.createLinearGradient(0, 0, W * 0.55, H)
    bg.addColorStop(0, '#0d2338')
    bg.addColorStop(0.42, '#1b4670')
    bg.addColorStop(1, '#3a82bd')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)

    this.glow(ctx, W - 35, 30, 130, '122,192,255', 0.32)
    this.glow(ctx, 10, H - 4, 140, '255,255,255', 0.13)

    // ---------- 卡片投影 + 白底 ----------
    ctx.save()
    if ('shadowBlur' in ctx) {
      ctx.shadowColor = 'rgba(3,14,26,0.38)'
      ctx.shadowBlur = 22
      ctx.shadowOffsetY = 10
    }
    this.roundRect(ctx, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.restore()

    // 卡片内容裁到圆角内
    ctx.save()
    this.roundRect(ctx, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r)
    ctx.clip()
    this.paintInner(ctx, t, s)
    ctx.restore()

    // ---------- 卡外金色小字 ----------
    ctx.fillStyle = GOLD + '0.75)'
    ctx.font = '7px sans-serif'
    this.spaced(ctx, t.outer, W / 2, 470, 3, 'center')
  },

  // 卡片内容（已裁切）
  paintInner(ctx, t, s) {
    const bandBottom = CARD.y + BAND_H

    // 顶部色带
    const band = ctx.createLinearGradient(CARD.x, CARD.y, CARD.x + CARD.w * 0.9, bandBottom)
    band.addColorStop(0, '#2c6aa4')
    band.addColorStop(0.58, '#4a90d9')
    band.addColorStop(1, '#6badde')
    ctx.fillStyle = band
    ctx.fillRect(CARD.x, CARD.y, CARD.w, BAND_H)

    ctx.textBaseline = 'alphabetic'

    // 眉标（逐字加字距）
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.font = 'bold 8px sans-serif'
    this.spaced(ctx, t.kicker, LEFT, 59, 3, 'left')

    // 主标题（给右侧印章让出 50px，英文标题较长时自动缩字号）
    ctx.fillStyle = '#ffffff'
    const titleMax = RIGHT - 42 - 8 - LEFT
    const titleSize = this.fitFont(ctx, t.title, titleMax, 20, 13, 'bold')
    ctx.font = `bold ${titleSize}px sans-serif`
    ctx.fillText(this.ellipsis(ctx, t.title, titleMax), LEFT, 84)

    // 昵称 · 日期
    ctx.fillStyle = 'rgba(255,255,255,0.84)'
    ctx.font = '8.5px sans-serif'
    const nameLine = `${this.ellipsis(ctx, this.data.nickname || '', 130)} · ${this.data.dateText}`
    ctx.fillText(nameLine, LEFT, 103)

    // 金色印章
    const sealX = RIGHT - 21
    const sealY = CARD.y + 35
    ctx.beginPath()
    ctx.arc(sealX, sealY, 21, 0, Math.PI * 2)
    ctx.fillStyle = GOLD + '0.10)'
    ctx.fill()
    ctx.strokeStyle = GOLD + '0.9)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.font = '7px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(t.seal, sealX, sealY + 2.5)

    // ---------- 累计打卡（主视觉） ----------
    ctx.textAlign = 'left'
    ctx.fillStyle = GRAY
    ctx.font = '7.5px sans-serif'
    this.spaced(ctx, t.statTimes, LEFT, 146, 1.6, 'left')

    ctx.fillStyle = INK
    ctx.font = 'bold 46px sans-serif'
    ctx.fillText(String(s.times), LEFT, 189)
    const numW = ctx.measureText(String(s.times)).width
    ctx.fillStyle = '#7d8fa3'
    ctx.font = '10px sans-serif'
    ctx.fillText(t.unitTimes, LEFT + numW + 7, 185)

    // 右侧：最长连续
    ctx.textAlign = 'right'
    ctx.fillStyle = GRAY
    ctx.font = '7.5px sans-serif'
    ctx.fillText(t.statStreakMax, RIGHT, 165)
    ctx.fillStyle = '#2c6aa4'
    ctx.font = 'bold 11px sans-serif'
    ctx.fillText(`${s.streakMax} ${t.unitDays}`, RIGHT, 181)

    // ---------- 分隔线 ----------
    ctx.strokeStyle = LINE
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(LEFT, 200)
    ctx.lineTo(RIGHT, 200)
    ctx.stroke()

    // ---------- 三列指标 ----------
    const colW = (RIGHT - LEFT) / 3
    const cols = [
      { v: s.streak, u: t.unitDays, k: t.statCur },
      { v: s.points, u: '', k: t.statPoints },
      { v: s.sim, u: '%', k: t.statSim }
    ]
    cols.forEach((c, i) => {
      const cx = LEFT + colW * i + colW / 2
      const num = String(c.v)
      ctx.font = 'bold 16px sans-serif'
      const nw = ctx.measureText(num).width
      ctx.font = '7px sans-serif'
      const uw = c.u ? ctx.measureText(c.u).width + 2 : 0
      const startX = cx - (nw + uw) / 2

      ctx.textAlign = 'left'
      ctx.fillStyle = INK_2
      ctx.font = 'bold 16px sans-serif'
      ctx.fillText(num, startX, 234)
      if (c.u) {
        ctx.fillStyle = GRAY
        ctx.font = '7px sans-serif'
        ctx.fillText(c.u, startX + nw + 2, 234)
      }
      ctx.textAlign = 'center'
      ctx.fillStyle = GRAY
      ctx.font = '7.5px sans-serif'
      ctx.fillText(c.k, cx, 249)

      if (i > 0) {
        ctx.strokeStyle = LINE
        ctx.beginPath()
        ctx.moveTo(LEFT + colW * i, 218)
        ctx.lineTo(LEFT + colW * i, 252)
        ctx.stroke()
      }
    })

    // ---------- 徽章收集进度 ----------
    ctx.textAlign = 'left'
    ctx.fillStyle = GRAY_2
    ctx.font = '7.5px sans-serif'
    ctx.fillText(t.badgeCollect, LEFT, 268)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#2c6aa4'
    ctx.font = 'bold 8px sans-serif'
    ctx.fillText(`${s.badges} / ${s.total}`, RIGHT, 268)

    const barY = 274
    const barW = RIGHT - LEFT
    this.roundRect(ctx, LEFT, barY, barW, 5, 2.5)
    ctx.fillStyle = '#eef3f8'
    ctx.fill()
    const ratio = s.total ? Math.min(1, s.badges / s.total) : 0
    if (ratio > 0) {
      const g = ctx.createLinearGradient(LEFT, barY, LEFT + barW, barY)
      g.addColorStop(0, '#4a90d9')
      g.addColorStop(1, '#6fb4e6')
      this.roundRect(ctx, LEFT, barY, Math.max(barW * ratio, 6), 5, 2.5)
      ctx.fillStyle = g
      ctx.fill()
    }

    // ---------- 徽章图标行（已解锁画图标，剩余数量做成同尺寸虚线占位，避免右侧留白） ----------
    const list = this.data.badgeList || []
    const got = list.filter(b => b.got)
    const size = 26
    const gap = 4.5
    const maxChips = 6
    const chips = got.slice(0, maxChips)
    ctx.textAlign = 'center'
    chips.forEach((b, i) => {
      const x = LEFT + i * (size + gap)
      this.roundRect(ctx, x, 292, size, size, 8)
      ctx.fillStyle = '#f4f8fc'
      ctx.fill()
      ctx.font = '13px sans-serif'
      ctx.fillText(b.icon, x + size / 2, 292 + size / 2 + 4.5)
    })
    const rest = (list.length - chips.length)
    if (rest > 0) {
      ctx.font = '7.5px sans-serif'
      const label = t.badgeLeft.replace('{n}', rest)
      const x = LEFT + chips.length * (size + gap)
      const chipW = Math.min(ctx.measureText(label).width + 14, RIGHT - x)
      this.roundRect(ctx, x, 292, chipW, size, 8)
      ctx.fillStyle = '#fbfdff'
      ctx.fill()
      if (ctx.setLineDash) ctx.setLineDash([3, 2])
      ctx.strokeStyle = '#d5e3f2'
      ctx.lineWidth = 1
      ctx.stroke()
      if (ctx.setLineDash) ctx.setLineDash([])
      ctx.textAlign = 'center'
      ctx.fillStyle = GRAY
      ctx.font = '7.5px sans-serif'
      ctx.fillText(this.ellipsis(ctx, label, chipW - 8), x + chipW / 2, 292 + size / 2 + 2.5)
    }

    // ---------- 咒语块 ----------
    const spell = { x: LEFT, y: 330, w: RIGHT - LEFT, h: 74 }
    ctx.save()
    this.roundRect(ctx, spell.x, spell.y, spell.w, spell.h, 10)
    ctx.fillStyle = '#f6f9fd'
    ctx.fill()
    if (ctx.setLineDash) ctx.setLineDash([3, 3])
    ctx.strokeStyle = '#c9ddf2'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()

    // 右上角装饰引号
    ctx.textAlign = 'right'
    ctx.fillStyle = '#cbdcf0'
    ctx.font = '26px Georgia, serif'
    ctx.fillText('“', spell.x + spell.w - 10, spell.y + 24)

    ctx.textAlign = 'left'
    ctx.fillStyle = GRAY
    ctx.font = '6.5px sans-serif'
    this.spaced(ctx, t.spellLabel, spell.x + 13, spell.y + 21, 0, 'left')

    ctx.fillStyle = INK
    const slogan = t.slogan
    const sloganSize = this.fitFont(ctx, slogan, spell.w - 26, 12.5, 8.5, 'bold')
    ctx.font = `bold ${sloganSize}px sans-serif`
    ctx.fillText(this.ellipsis(ctx, slogan, spell.w - 26), spell.x + 13, spell.y + 42)

    ctx.fillStyle = GRAY_2
    const subSize = this.fitFont(ctx, t.sub, spell.w - 26, 7.5, 6.5, '')
    ctx.font = `${subSize}px sans-serif`
    ctx.fillText(this.ellipsis(ctx, t.sub, spell.w - 26), spell.x + 13, spell.y + 60)

    // ---------- 卡内页脚 ----------
    const footY = CARD.y + CARD.h - FOOT_H
    ctx.fillStyle = '#fbfcfe'
    ctx.fillRect(CARD.x, footY, CARD.w, FOOT_H)
    ctx.strokeStyle = LINE
    ctx.beginPath()
    ctx.moveTo(CARD.x, footY)
    ctx.lineTo(CARD.x + CARD.w, footY)
    ctx.stroke()

    ctx.textAlign = 'left'
    ctx.fillStyle = '#2c6aa4'
    ctx.font = 'bold 9.5px sans-serif'
    this.spaced(ctx, t.brand, LEFT, footY + 19, 1.5, 'left')

    ctx.textAlign = 'right'
    ctx.fillStyle = GRAY
    ctx.font = '7.5px sans-serif'
    ctx.fillText(t.scan, RIGHT, footY + 18)
  },

  // 径向柔光
  glow(ctx, cx, cy, r, rgb, alpha) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(${rgb},${alpha})`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = g
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  },

  // 带字距的文本（canvas 没有 letter-spacing，逐字排）
  spaced(ctx, text, x, y, letterSpacing, align) {
    const chars = String(text).split('')
    if (!letterSpacing) {
      const prev0 = ctx.textAlign
      ctx.textAlign = align || 'left'
      ctx.fillText(text, x, y)
      ctx.textAlign = prev0
      return
    }
    let total = 0
    chars.forEach(ch => { total += ctx.measureText(ch).width })
    total += letterSpacing * (chars.length - 1)
    let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x
    const prev = ctx.textAlign
    ctx.textAlign = 'left'
    chars.forEach(ch => {
      ctx.fillText(ch, cursor, y)
      cursor += ctx.measureText(ch).width + letterSpacing
    })
    ctx.textAlign = prev
  },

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
    ctx.font = `${weight ? weight + ' ' : ''}${size}px sans-serif`
    return size
  },

  ellipsis(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text
    let out = String(text)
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
