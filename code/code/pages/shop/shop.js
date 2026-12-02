// pages/shop/shop.js —— 积分商城：积分余额 / 兑换补签卡 / 用卡补签 / 称号
// 余额与商品全部来自 shop 云函数；页面只做展示与确认，不自己算积分。
const app = getApp()
const i18n = require('../../utils/i18n')

// 称号图标：纯装饰，不需要进 i18n（换语言不该换图标）
const TITLE_ICON = {
  title_scout: '👂',
  title_light: '💡',
  title_spell: '📜',
  title_seeker: '🧭'
}

// 兑换 / 补签的幂等键：同一次点击只认一个 id，连点两次不会扣两次
function newRequestId(prefix) {
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10)
}

Page({
  data: {
    loading: true,
    needLogin: false,
    balance: 0,
    earnedText: '',
    spentText: '',
    cards: 0,
    makeupItems: [],   // 补签卡（type=makeup）
    titleItems: [],    // 称号（type=title），带 owned / equipped 三态
    days: [],
    busy: false,
    dark: false,
    fontScale: 'md',
    lang: i18n.zh
  },

  onLoad() {
    const isEn = app.globalData.language === 'en'
    this.setData({ lang: isEn ? i18n.en : i18n.zh })
    this.loadShop()
    // onLoad → onShow 是连着触发的：首屏已经拉过一次，别让 onShow 再拉一遍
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
    wx.setNavigationBarTitle({ title: this.data.lang.shop.navTitle })
    // 打卡回来（比如刚补签完又去打了卡）积分会变，回到本页静默重拉
    if (this._justLoaded) {
      this._justLoaded = false
      return
    }
    this.loadShop(true)
  },

  loadShop(silent) {
    const user = app.globalData.userInfo
    if (!user || user.source === 'guest') {
      this.setData({ loading: false, needLogin: true })
      return
    }
    if (!silent) this.setData({ loading: true })

    wx.cloud.callFunction({ name: 'shop', data: { action: 'list' } })
      .then(res => {
        const r = (res && res.result) || {}
        if (r.code !== 0) throw new Error(r.msg || 'list failed')
        this.applyData(r)
      })
      .catch(err => {
        console.error('商城加载失败：', err)
        this.setData({ loading: false })
        const msg = (err && err.message) || ''
        if (msg.indexOf('集合未创建') >= 0) {
          wx.showModal({ title: this.data.lang.shop.loadFail, content: msg, showCancel: false })
        } else {
          wx.showToast({ title: this.data.lang.shop.loadFail, icon: 'none' })
        }
      })
  },

  // 云函数数据 -> 页面数据（商品/日期都要按语言包补文案）
  applyData(r) {
    const t = this.data.lang.shop
    const balance = r.balance || 0
    const cards = r.cards || 0

    // 称号是「拥有关系」：服务端回 id 列表，这里拼成三态（已装备 / 已拥有 / 未购买）
    const ownedSet = {}
    ;(r.myTitles || []).forEach(id => { ownedSet[id] = 1 })
    const equipped = String(r.equippedTitle || '')

    const makeupItems = []
    const titleItems = []
    ;(r.items || []).forEach(it => {
      const meta = (t.items && t.items[it.id]) || {}
      const base = {
        id: it.id,
        type: it.type,
        cost: it.cost,
        cards: it.cards || 0,
        name: meta.name || it.id,
        desc: meta.desc || '',
        affordable: balance >= it.cost
      }
      if (it.type === 'title') {
        const owned = !!ownedSet[it.id]
        const isOn = owned && equipped === it.id
        base.icon = TITLE_ICON[it.id] || '🏅'
        base.owned = owned
        base.equipped = isOn
        // 按钮三态直接在这里定好：wxml 里做多层三元容易漏掉「已拥有但积分不足」
        base.btnText = isOn ? t.equipped : (owned ? t.equipBtn : (base.affordable ? t.redeem : t.notEnough))
        base.btnKind = isOn ? 'on' : (owned ? 'own' : (base.affordable ? 'buy' : 'off'))
        titleItems.push(base)
      } else {
        makeupItems.push(base)
      }
    })

    const days = (r.days || []).map(d => {
      const state = this.dayState(d, r.todayKey, t)
      return {
        dayKey: d.dayKey,
        label: this.dayLabel(d.dayKey, r.todayKey, t),
        canMakeup: d.canMakeup && cards > 0,
        stateCls: state.cls,
        stateText: state.text
      }
    })

    this.setData({
      loading: false,
      needLogin: false,
      balance,
      earnedText: i18n.format(t.earnedText, { n: r.earned || 0 }),
      spentText: i18n.format(t.spentText, { n: r.spent || 0 }),
      cards,
      makeupItems,
      titleItems,
      days
    })
  },

  dayState(d, todayKey, t) {
    if (d.madeup) return { cls: 'madeup', text: t.stateMadeup }
    if (d.done) return { cls: 'done', text: t.stateDone }
    if (d.dayKey === todayKey) return { cls: 'today', text: t.stateToday }
    return { cls: 'miss', text: t.stateMiss }
  },

  dayLabel(dayKey, todayKey, t) {
    if (dayKey === todayKey) return t.dayToday
    // dayKey 的「后一天」正好是今天 → 它就是昨天
    const nextDay = new Date(Date.parse(dayKey + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10)
    if (nextDay === todayKey) return t.dayYesterday
    return dayKey.slice(5) // MM-DD
  },

  // ---------- 兑换 ----------
  onRedeem(e) {
    const id = e.currentTarget.dataset.id
    const all = (this.data.makeupItems || []).concat(this.data.titleItems || [])
    const item = all.filter(i => i.id === id)[0]
    if (!item || this.data.busy) return
    const t = this.data.lang.shop
    if (!item.affordable) {
      wx.showToast({ title: t.notEnough, icon: 'none' })
      return
    }

    wx.showModal({
      title: t.redeem,
      content: i18n.format(t.redeemConfirm, { name: item.name, cost: item.cost }),
      success: res => {
        if (res.confirm) this.doRedeem(item)
      }
    })
  },

  doRedeem(item) {
    const t = this.data.lang.shop
    this.setData({ busy: true })
    wx.cloud.callFunction({
      name: 'shop',
      data: { action: 'redeem', itemId: item.id, requestId: newRequestId('rd') }
    }).then(res => {
      const r = (res && res.result) || {}
      if (r.code !== 0) throw new Error(r.msg || 'redeem failed')
      // 称号买完直接穿上：买称号就是为了戴，再让用户点一次「装备」没意义。
      // 装备失败不影响兑换成功（已经拥有），所以单独 catch 掉，不弹错误。
      if (item.type === 'title') {
        return wx.cloud.callFunction({
          name: 'shop',
          data: { action: 'equip', itemId: item.id }
        }).catch(err => {
          console.error('自动装备失败，可手动装备：', err)
        })
      }
    }).then(() => {
      this.setData({ busy: false })
      wx.showToast({ title: t.redeemDone, icon: 'success' })
      this.loadShop(true)
    }).catch(err => {
      console.error('兑换失败：', err)
      this.setData({ busy: false })
      const msg = (err && err.message) || ''
      // 集合没建是配置问题，值得用弹窗把原因说清楚；其余用 toast 就好
      if (msg.indexOf('集合未创建') >= 0) {
        wx.showModal({ title: t.redeemFail, content: msg, showCancel: false })
      } else {
        wx.showToast({
          title: msg.indexOf('积分不足') >= 0 ? t.notEnough : t.redeemFail,
          icon: 'none'
        })
      }
    })
  },

  // 点已装备的称号 = 卸下；点已拥有的 = 装备
  onEquip(e) {
    const id = e.currentTarget.dataset.id
    const item = (this.data.titleItems || []).filter(i => i.id === id)[0]
    if (!item || this.data.busy) return
    const t = this.data.lang.shop
    const target = item.equipped ? '' : id
    this.setData({ busy: true })
    wx.cloud.callFunction({
      name: 'shop',
      data: { action: 'equip', itemId: target }
    }).then(res => {
      const r = (res && res.result) || {}
      if (r.code !== 0) throw new Error(r.msg || 'equip failed')
      this.setData({ busy: false })
      wx.showToast({ title: target ? t.equipDone : t.unequipDone, icon: 'success' })
      this.loadShop(true)
    }).catch(err => {
      console.error('装备称号失败：', err)
      this.setData({ busy: false })
      const msg = (err && err.message) || ''
      if (msg.indexOf('集合未创建') >= 0 || msg.indexOf('还没启用') >= 0) {
        wx.showModal({ title: t.equipFail, content: msg, showCancel: false })
      } else {
        wx.showToast({ title: t.equipFail, icon: 'none' })
      }
    })
  },

  // ---------- 补签 ----------
  onMakeup(e) {
    const dayKey = e.currentTarget.dataset.day
    if (!dayKey || this.data.busy) return
    const t = this.data.lang.shop
    if (this.data.cards < 1) {
      wx.showToast({ title: t.noCardTip, icon: 'none' })
      return
    }
    const day = (this.data.days || []).filter(d => d.dayKey === dayKey)[0]
    const label = day ? day.label : dayKey

    wx.showModal({
      title: t.makeupTitle,
      content: i18n.format(t.makeupConfirm, { day: label }),
      success: res => {
        if (res.confirm) this.doMakeup(dayKey)
      }
    })
  },

  doMakeup(dayKey) {
    const t = this.data.lang.shop
    this.setData({ busy: true })
    wx.cloud.callFunction({
      name: 'shop',
      data: { action: 'useMakeup', dayKey }
    }).then(res => {
      const r = (res && res.result) || {}
      if (r.code !== 0) throw new Error(r.msg || 'makeup failed')
      this.setData({ busy: false })
      wx.showToast({ title: t.makeupDone, icon: 'success' })
      // 补签会改变连续天数：徽章页 onShow 会自己重拉 getBadges，这里不用额外通知
      this.loadShop(true)
    }).catch(err => {
      console.error('补签失败：', err)
      this.setData({ busy: false })
      const msg = (err && err.message) || ''
      wx.showToast({
        title: msg.indexOf('补签卡不足') >= 0 ? t.noCardTip : t.makeupFail,
        icon: 'none'
      })
    })
  },

  goLogin() {
    wx.navigateTo({ url: '/pages/login/login' })
  }
})
