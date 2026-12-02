// pages/nearby/nearby.js —— 动态（全部 / 关注 双 tab）
// F1：上拉分页加载；F3：评论时间 / 本人删除 / 评论点赞；
// N2：通知跳转过来后高亮对应动态；L1：文案全部走语言包。
const app = getApp()
const i18n = require('../../utils/i18n')
const search = require('../../utils/search.js')

const FEED_PAGE_SIZE = 20

// F-42 举报原因。**顺序与 key 必须与 cloudfunctions/reportFeed/lib/report.js 的 REASONS 一致**：
// 前端按下标取 key，后端按 key 查白名单，两边顺序一旦错位，用户选「辱骂」会被记成「广告」。
// 这种错位不会报错，只会让后台的举报分类静默失真 —— check-sync.js 有断言盯着。
const REPORT_REASONS = ['spam', 'abuse', 'porn', 'illegal', 'other']

// 按语言取举报原因文案。
// 单独抽函数而不是内联写 lang.nearby['report_' + k]：本文件里还有
// `const lang = this.data.lang.nearby` 这种单分区别名（submitReport / onDeleteTap），
// 静态检查器无法区分作用域，会把整包上的动态取值误判成「键不在分区内」。
// 参数改叫 pack，语义也更准确：这里要的是整个语言包，不是某个分区。
function reasonTexts(pack) {
  return REPORT_REASONS.map(k => pack.nearby['report_' + k])
}

Page({
  data: {
    feedType: 'nearby', // nearby=全站所有人（F-44 前叫「附近」，但没有地理筛选）, friends=关注的人+自己
    list: [],
    loading: true,
    loadingMore: false,
    hasMore: false,
    isEmpty: false,
    loadFailed: false,  // F-40：首屏加载失败（与「一条都没有」必须分开）
    keyword: '',        // 搜索关键词
    searching: false,   // 是否处于搜索态
    noMatch: false,     // 搜索无结果（与「一条动态都没有」区分开）
    searchText: '',     // 「找到 N 条」/ 空
    searchEmptyText: '',// 「没有找到与「xx」相关的动态」/ 空
    dark: false,
    fontScale: 'md',
    lang: i18n.zh,
    reportReasons: [],  // F-42：举报原因文案，onShow 里按语言填充，顺序同 REPORT_REASONS
    // 评论面板
    showCommentPanel: false,
    currentRecordId: '',
    commentList: [],
    commentText: '',
    commentHasMore: false,
    commentLoadingMore: false,
    commentFailed: false // F-40：评论加载失败（同样不能伪装成「还没有评论」）
  },

  onShow() {
    getApp().applyNavBar()
    const isEn = app.globalData.language === 'en'
    const lang = isEn ? i18n.en : i18n.zh
    this.setData({
      dark: app.globalData.darkMode,
      fontScale: app.globalData.fontScale,
      lang: lang,
      // 举报原因按当前语言重排：切英文后不能还弹中文原因
      reportReasons: reasonTexts(lang)
    })
    wx.setNavigationBarTitle({ title: lang.nearby.navTitle })
    app.refreshNotificationBadge()

    // F-41：不再无条件重拉。
    // 原来每次 onShow 都 fetchList(true)：去「我的」切回来、从任何页面返回，列表都回到
    // 第 1 页——用户翻到第 5 页，回条消息再进来只剩 20 条，滚动位置还停在半空，
    // 看到的是错位的内容。现在只在三种情况重拉：
    //   ① 首次进入；② 发布/删除过动态（feedDirty）；③ 通知点进来但目标动态不在已加载列表里。
    if (!this.loadedOnce) {
      this.loadedOnce = true
      this.fetchList(true)
    } else if (app.globalData.feedDirty || this.data.loadFailed) {
      // loadFailed 也算「该重拉」：上次首屏失败后列表是空的，
      // 若这里不重试，用户切出去再回来还是那张失败态，只能自己下拉
      app.globalData.feedDirty = false
      this.fetchList(true)
    } else if (app.globalData.pendingHighlightRecordId &&
      !(this.raw || []).some(it => it._id === app.globalData.pendingHighlightRecordId)) {
      // 目标动态没在已加载的这几页里 → 高亮无处可落，只能重拉第一页
      this.fetchList(true)
    } else {
      // 不重拉，但相对时间会过期：页面开着十分钟，所有动态都还写着「刚刚」
      this.applyPendingHighlight()
      this.refreshTimeTexts()
    }

    this.startTimeTicker()
  },

  onHide() {
    this.stopTimeTicker()
  },

  onUnload() {
    this.stopTimeTicker()
  },

  // 每分钟校正一次「刚刚 / N 分钟前」；只在真的变了才 setData
  startTimeTicker() {
    this.stopTimeTicker()
    this.timeTicker = setInterval(() => this.refreshTimeTexts(), 60000)
  },

  stopTimeTicker() {
    if (this.timeTicker) {
      clearInterval(this.timeTicker)
      this.timeTicker = null
    }
  },

  onPullDownRefresh() {
    // 手动下拉是明确的「我要最新的」：清掉脏标记，重拉第一页
    app.globalData.feedDirty = false
    this.fetchList(true).then(() => wx.stopPullDownRefresh())
  },

  // F1：上拉加载更多
  onReachBottom() {
    if (this.data.hasMore && !this.data.loadingMore && !this.data.loading) {
      this.fetchList(false)
    }
  },

  // 切换 tab
  switchTab(e) {
    const type = e.currentTarget.dataset.type
    if (type === this.data.feedType) return
    // 换 tab 一并清掉搜索：两个 tab 的数据源不同，留着关键词容易让人以为「关注里的人搜不到」
    this.raw = []
    this.setData({
      feedType: type,
      list: [],
      isEmpty: false,
      hasMore: false,
      keyword: '',
      searching: false,
      noMatch: false,
      searchText: '',
      searchEmptyText: ''
    })
    this.fetchList(true)
  },

  // 跳转发布页
  goPublish() {
    wx.navigateTo({ url: '/pages/feed-publish/feed-publish' })
  },

  formatTime(t) {
    const common = this.data.lang.common
    if (!t) return ''
    const d = new Date(t)
    const now = new Date()
    const diff = (now - d) / 1000
    if (diff < 60) return common.timeJustNow
    if (diff < 3600) return i18n.format(common.timeMin, { n: Math.floor(diff / 60) })
    if (diff < 86400) return i18n.format(common.timeHour, { n: Math.floor(diff / 3600) })
    return i18n.format(common.timeDay, { m: d.getMonth() + 1, d: d.getDate() })
  },

  // F-41：就地校正相对时间。
  // 不走 applySearch 整表重投影：那会重建所有条目对象（整列重排），
  // 还会把「通知跳转高亮」冲掉。这里只按 _id 找到对应下标改 timeText。
  refreshTimeTexts() {
    const raw = this.raw || []
    if (!raw.length) return
    const next = {}
    let changed = false
    raw.forEach(it => {
      const t = this.formatTime(it.createTime)
      if (it.timeText !== t) changed = true
      it.timeText = t
      next[it._id] = t
    })
    if (!changed) return
    // 一条都没变就完全不 setData —— 分钟级定时器不该每分钟都触发一次渲染
    const patch = {}
    this.data.list.forEach((it, i) => {
      if (next[it._id] !== undefined && it.timeText !== next[it._id]) {
        patch[`list[${i}].timeText`] = next[it._id]
      }
    })
    if (Object.keys(patch).length) this.setData(patch)
  },

  async fetchList(reset) {
    // F-40：分页从 skip 改为游标。传「上一页最后一条的 createTime」，服务端取严格早于它的 20 条。
    // 原来的 skip 是「从最新往下数第 N 条」：翻页途中有人发动态，整体位置后移 → 翻出重复条目；
    // 有人删动态 → 漏条。游标只认时间，插入与删除都不影响已翻过的范围。
    const prev = this.raw || []
    const cursor = (reset || !prev.length)
      ? 0
      : (new Date(prev[prev.length - 1].createTime).getTime() || 0)
    this.setData(reset ? { loading: true, loadFailed: false } : { loadingMore: true })
    try {
      const res = await wx.cloud.callFunction({
        name: 'getNearby',
        data: { feedType: this.data.feedType, cursor }
      })
      if (res.result && res.result.code === 0) {
        const rawList = res.result.list || []
        const fileIDs = []
        rawList.forEach(item => {
          if (item.avatarUrl && item.avatarUrl.startsWith('cloud://')) fileIDs.push(item.avatarUrl)
          if (item.photoFileID && item.photoFileID.startsWith('cloud://')) fileIDs.push(item.photoFileID)
        })

        let tempUrlMap = {}
        if (fileIDs.length > 0) {
          try {
            const urlRes = await wx.cloud.getTempFileURL({ fileList: fileIDs })
            urlRes.fileList.forEach(f => { tempUrlMap[f.fileID] = f.tempFileURL })
          } catch (e) {
            console.error('获取临时URL失败：', e)
          }
        }

        const mapped = rawList.map(item => ({
          ...item,
          avatarUrl: tempUrlMap[item.avatarUrl] || item.avatarUrl,
          photoFileID: tempUrlMap[item.photoFileID] || item.photoFileID,
          timeText: this.formatTime(item.createTime),
          avatarText: (item.nickname || '').charAt(0) || '?',
          highlight: false
        }))
        // raw = 已加载的全部动态（分页真相源）；data.list 只是它在关键词下的投影。
        // 分开存的原因：搜索不能破坏分页（否则游标会错、清空搜索后数据也没了）。
        //
        // 游标分页的兜底去重：同一毫秒内的两条动态正好落在页边界时，可能被两页都取到，
        // 也防止云端抖动重复返回。按 _id 剔除，宁可少一条重排也不让用户看到重复卡片。
        const base = reset ? [] : prev
        const seen = {}
        base.forEach(it => { seen[it._id] = true })
        const fresh = mapped.filter(it => {
          if (seen[it._id]) return false
          seen[it._id] = true
          return true
        })
        this.raw = base.concat(fresh)
        this.setData({
          loading: false,
          loadingMore: false,
          loadFailed: false,
          hasMore: !!res.result.hasMore
        })
        this.applySearch()
        // N2：列表就绪后再消费待高亮动态
        this.applyPendingHighlight()
      } else {
        throw new Error((res.result && res.result.msg) || this.data.lang.nearby.loadFail)
      }
    } catch (e) {
      console.error('动态加载失败：', e)
      // 首屏失败必须走独立的失败态：原来这里只把 isEmpty 置 true，页面会显示
      // 「还没有打卡动态，成为第一个打卡的人吧」——把「网络挂了」伪装成「没人发」，
      // 而且没有任何重试入口，用户只能退出去再进来。
      const firstPageFailed = reset && (this.raw || []).length === 0
      this.setData({
        loading: false,
        loadingMore: false,
        loadFailed: firstPageFailed,
        isEmpty: firstPageFailed ? false : this.data.list.length === 0
      })
      // 首屏已有整屏失败态，不再叠一个 toast；上拉失败保留现有列表，用轻提示告知
      if (!firstPageFailed) {
        wx.showToast({ title: this.data.lang.nearby.loadMoreFail, icon: 'none' })
      }
    }
  },

  // F-40：失败态的重试按钮（返回 Promise，便于测试断言真的发出了请求）
  onRetryLoad() {
    return this.fetchList(true)
  },

  // 按关键词过滤已加载的动态，生成渲染用的 list
  //
  // ⚠️ 只搜「已加载的那几页」（每页 20 条），不是全库：
  //    动态是分页拉的，真正的全库搜索得让 getNearby 支持 keyword 参数（要重传云函数）。
  //    所以搜索态下 `hasMore` 时页面底部给一个「加载更早动态再搜」的按钮，
  //    让用户自己决定要不要继续翻，而不是假装搜完了。
  applySearch() {
    const kw = this.data.keyword
    const tokens = search.tokenize(kw)
    const matched = search.searchFeed(this.raw || [], kw)
    // 每条都新建对象：setData 走 diff 才能看到变化（同一引用改了属性不一定触发渲染）
    //
    // 两个高亮字段**始终赋值**（无关键词时 hit 为空串）：
    // 模板就能用同一句三元式渲染，不必区分「有没有高亮」两个分支。
    const list = matched.map(item => Object.assign({}, item, {
      contentBits: item.type === 'text' ? search.highlightParts(item.content, kw) : null,
      pointBits: item.pointName ? search.highlightParts(item.pointName, kw) : null
    }))
    const lang = this.data.lang.nearby
    this.setData({
      list: list,
      searching: tokens.length > 0,
      noMatch: tokens.length > 0 && list.length === 0,
      searchText: tokens.length ? i18n.format(lang.searchResult, { n: list.length }) : '',
      searchEmptyText: tokens.length ? i18n.format(lang.searchEmpty, { kw: kw.trim() }) : '',
      isEmpty: list.length === 0 && tokens.length === 0
    })
  },

  // 边输边搜。动态一页 20 条，最多几百条，过滤本身很便宜
  onSearchInput(e) {
    this.setData({ keyword: (e.detail && e.detail.value) || '' })
    this.applySearch()
  },

  onSearchClear() {
    this.setData({ keyword: '' })
    this.applySearch()
  },

  // 搜索态下继续翻页找更多（空结果时页面撑不满，onReachBottom 不会触发，只能靠这个按钮）
  onSearchLoadMore() {
    if (this.data.loadingMore || this.data.loading || !this.data.hasMore) return
    this.fetchList(false)
  },

  // 搜索视图是 raw 的投影：点赞/评论数改动后要同步回 raw，
  // 否则换个关键词重新过滤，刚点的赞会「退回去」。
  syncRaw(recordId, patch) {
    const i = (this.raw || []).findIndex(it => it._id === recordId)
    if (i >= 0) Object.assign(this.raw[i], patch)
  },

  // N2：消费通知带来的待高亮 recordId，滚动定位 + 高亮 2.5 秒后自动取消。
  //
  // F-45：原来这里只 setData 一个 highlight 类，**从不滚动**。
  // 动态流一屏放得下两三条，目标落在第 3 屏时，用户从通知点进来看到的是列表顶部，
  // 高亮在屏幕外闪了 2.5 秒又没了 —— 表现出来就是「点了消息没跳转」。
  // 现在改成：找到 → 滚到卡片 → 再高亮；找不到 → 往后翻一页再找 → 仍没有才提示。
  applyPendingHighlight() {
    const targetId = app.globalData.pendingHighlightRecordId
    if (!targetId) return

    // 从通知点进来的那条动态可能正被搜索过滤掉了：先清空关键词，
    // 否则用户「点了通知却看不到内容」，只会以为通知是坏的
    const visible = this.data.list.some(it => it._id === targetId)
    const loaded = (this.raw || []).some(it => it._id === targetId)
    if (!visible && loaded) {
      this.setData({ keyword: '' })
      this.applySearch()
    }

    const index = this.data.list.findIndex(item => item._id === targetId)
    if (index < 0) {
      // 目标不在这几页里：通知指向的可能是好几天前的动态，落在第 2、3 页。
      // 这里再往后翻一页（只多翻一次，避免一路翻到底），仍找不到才明确告诉用户。
      //
      // 用实例变量而不是参数控制「只翻一次」：fetchList 成功后自己也会回调本方法，
      // 用参数的话递归进来时参数就丢了，会一路翻到底（甚至反复触发）。
      if (!this._highlightRetried && this.data.hasMore && !this.data.loadingMore) {
        this._highlightRetried = true
        return this.fetchList(false)
      }
      this._highlightRetried = false
      app.globalData.pendingHighlightRecordId = ''
      wx.showToast({ title: this.data.lang.nearby.highlightMissing, icon: 'none' })
      return
    }

    this._highlightRetried = false
    app.globalData.pendingHighlightRecordId = ''
    this.setData({ [`list[${index}].highlight`]: true }, () => {
      // setData 回调在渲染完成后执行，这时节点已在树上，selector 才找得到。
      // 再让出一帧：tabBar 切换后的滚动位置复位也发生在这之后。
      setTimeout(() => this.scrollToFeed(targetId), 30)
    })
    setTimeout(() => {
      const i = this.data.list.findIndex(item => item._id === targetId)
      if (i >= 0) this.setData({ [`list[${i}].highlight`]: false })
    }, 2500)
  },

  // F-45：把目标卡片滚到可视区。
  // 只加高亮不滚动，在「目标在屏幕外」时和没跳转没有任何区别。
  scrollToFeed(id, retried) {
    if (!wx.pageScrollTo) return
    wx.pageScrollTo({
      selector: '#feed-' + id,
      duration: 300,
      fail: () => {
        // 冷启动从通知直达时节点可能还没渲染完，selector 找不到就先失败。
        // 隔一拍再试一次，比直接放弃（用户看到列表顶部）好得多。
        if (!retried) setTimeout(() => this.scrollToFeed(id, true), 200)
      }
    })
  },

  // 照片大图预览
  onPhotoPreview(e) {
    const src = e.currentTarget.dataset.src
    if (!src) return
    wx.previewImage({ urls: [src], current: src })
  },

  // F-18：动态里的打卡点 → 去这里（回首页地图选中该点位，复用 pendingPointId 机制）
  onPointGoTap(e) {
    const pointId = e.currentTarget.dataset.point
    if (!pointId) return
    app.globalData.pendingPointId = pointId
    wx.switchTab({ url: '/pages/index/index' })
  },

  // F2：点击头像/昵称进入他人主页（服务端按动态记录解析作者，前端不接触 openid）
  onAvatarTap(e) {
    const recordId = e.currentTarget.dataset.id
    if (!recordId) return
    wx.navigateTo({ url: '/pages/user-profile/user-profile?recordId=' + recordId })
  },

  // 点赞/取消点赞动态
  async onLikeTap(e) {
    const recordId = e.currentTarget.dataset.id
    const index = this.data.list.findIndex(item => item._id === recordId)
    if (index < 0) return

    // F-41：连点保护。likeFeed 是 toggle，快速双击会发两次请求、服务端翻两次（等于没点），
    // 而前端乐观更新只算了 +1 —— 刷新后数字和状态对不上。
    // 请求在途期间直接忽略同一动态的后续点击（不同动态互不影响）。
    this.likePending = this.likePending || {}
    if (this.likePending[recordId]) return
    this.likePending[recordId] = true

    const item = this.data.list[index]
    // 旧值先存常量：setData 会就地改掉 this.data.list[index]，
    // 失败回滚时再读 item.isLiked 拿到的是新值（回滚等于没做）
    const oldLiked = item.isLiked
    const oldCount = item.likesCount
    const newLiked = !oldLiked
    const newCount = oldCount + (newLiked ? 1 : -1)

    this.setData({
      [`list[${index}].isLiked`]: newLiked,
      [`list[${index}].likesCount`]: newCount
    })
    this.syncRaw(recordId, { isLiked: newLiked, likesCount: newCount })

    try {
      const res = await wx.cloud.callFunction({ name: 'likeFeed', data: { recordId } })
      if (res.result && res.result.code !== 0) {
        this.setData({
          [`list[${index}].isLiked`]: oldLiked,
          [`list[${index}].likesCount`]: oldCount
        })
        this.syncRaw(recordId, { isLiked: oldLiked, likesCount: oldCount })
        wx.showToast({ title: res.result.msg || this.data.lang.nearby.loadFail, icon: 'none' })
      }
    } catch (e) {
      this.setData({
        [`list[${index}].isLiked`]: oldLiked,
        [`list[${index}].likesCount`]: oldCount
      })
      this.syncRaw(recordId, { isLiked: oldLiked, likesCount: oldCount })
      console.error('点赞失败：', e)
    } finally {
      // 无论成功失败都解锁，否则一次网络异常会让这条动态再也点不动
      delete this.likePending[recordId]
    }
  },

  // F-42：别人的动态 → 「更多」→ 举报
  //
  // 为什么不在卡片上直接写「举报」两个字：每条动态都挂着一个举报按钮，整个信息流看起来
  // 像个举报频道，正常浏览的用户会被持续暗示「这里有问题内容」。用 ⋯ 收起，需要时才出现。
  // 自己的动态这个位置是「删除」，两者互斥（wx:if / wx:else）。
  //
  // 只弹一级 ActionSheet（直接列原因），不套「举报 → 原因」两层：
  // 云端的 wx.showActionSheet 没有标题参数，套两层时第一级只有孤立的一项「举报」很怪；
  // 而且 iOS 上连续弹两个 ActionSheet 要等前一个完全收起，得靠 setTimeout 猜时序。
  onMoreTap(e) {
    const recordId = e.currentTarget.dataset.id
    if (!recordId) return
    wx.showActionSheet({
      itemList: this.data.reportReasons,
      success: (res) => {
        const reason = REPORT_REASONS[res.tapIndex]
        if (reason) this.submitReport(recordId, reason)
      },
      fail: () => {} // 用户取消，不处理
    })
  },

  // 提交举报。返回 Promise 便于测试断言真的发了请求
  submitReport(recordId, reason) {
    const lang = this.data.lang.nearby
    // 服务端只回 errCode，中文 msg 不直接展示 —— 英文界面露出中文比报错本身更糟
    const errMap = {
      not_found: lang.reportNotFound,
      self: lang.reportFail,
      bad_param: lang.reportFail,
      not_login: lang.reportFail,
      no_collection: lang.reportUnavailable
    }
    wx.showLoading({ title: lang.reporting })
    return wx.cloud.callFunction({
      name: 'reportFeed',
      data: { recordId, reason }
    }).then(res => {
      wx.hideLoading()
      const r = (res && res.result) || {}
      if (r.code !== 0) {
        wx.showToast({ title: errMap[r.errCode] || lang.reportFail, icon: 'none' })
        return
      }
      // already = 同一个人重复举报（确定性 _id 撞主键挡下的），不算失败
      wx.showToast({
        title: r.already ? lang.reportAlready : lang.reportDone,
        icon: r.already ? 'none' : 'success'
      })
      // 这一票正好凑够阈值 → 后端已把动态隐藏，本地同步移除。
      // 从 raw 里删再重投影（不是直接改 data.list）：否则清空搜索后这条会「复活」
      if (r.hidden) {
        this.raw = (this.raw || []).filter(it => it._id !== recordId)
        this.applySearch()
      }
    }).catch(e => {
      wx.hideLoading()
      console.error('举报失败：', e)
      wx.showToast({ title: lang.reportFail, icon: 'none' })
    })
  },

  // 删除自己的动态
  onDeleteTap(e) {
    const recordId = e.currentTarget.dataset.id
    const index = this.data.list.findIndex(item => item._id === recordId)
    if (index < 0) return
    const lang = this.data.lang.nearby

    wx.showModal({
      title: lang.deleteTitle,
      content: lang.deleteContent,
      confirmColor: '#e64340',
      confirmText: lang.delete,
      cancelText: this.data.lang.common.cancel,
      success: async (r) => {
        if (!r.confirm) return
        wx.showLoading({ title: lang.deleting })
        try {
          const res = await wx.cloud.callFunction({
            name: 'deleteRecord',
            data: { recordId }
          })
          wx.hideLoading()
          if (res.result && res.result.code === 0) {
            // 从 raw 里删，再重新投影 —— 直接改 data.list 会让「清空搜索」后这条又冒出来
            this.raw = (this.raw || []).filter(it => it._id !== recordId)
            this.applySearch()
            wx.showToast({ title: lang.deleted, icon: 'success' })
          } else {
            wx.showToast({ title: (res.result && res.result.msg) || lang.deleteFail, icon: 'none' })
          }
        } catch (err) {
          wx.hideLoading()
          console.error('删除失败：', err)
          wx.showToast({ title: lang.deleteFail, icon: 'none' })
        }
      }
    })
  },

  // ===== 评论面板 =====
  async onCommentTap(e) {
    const recordId = e.currentTarget.dataset.id
    this.setData({
      showCommentPanel: true,
      currentRecordId: recordId,
      commentList: [],
      commentText: '',
      commentHasMore: false,
      commentLoadingMore: false,
      commentFailed: false,
      replyTarget: null
    })
    await this.loadComments(true)
  },

  async loadComments(reset) {
    const skip = reset ? 0 : this.data.commentList.length
    this.setData(reset ? {} : { commentLoadingMore: true })
    try {
      const res = await wx.cloud.callFunction({
        name: 'getComments',
        data: { recordId: this.data.currentRecordId, skip }
      })
      if (res.result && res.result.code === 0) {
        let list = res.result.list || []
        const fileIDs = list.filter(c => c.avatarUrl && c.avatarUrl.startsWith('cloud://')).map(c => c.avatarUrl)
        if (fileIDs.length > 0) {
          try {
            const urlRes = await wx.cloud.getTempFileURL({ fileList: fileIDs })
            const map = {}
            urlRes.fileList.forEach(f => { map[f.fileID] = f.tempFileURL })
            list = list.map(c => ({ ...c, avatarUrl: map[c.avatarUrl] || c.avatarUrl }))
          } catch (e) {}
        }
        const mapped = list.map(c => ({ ...c, timeText: this.formatTime(c.createTime), avatarText: (c.nickname || '').charAt(0) || '?' }))
        this.setData({
          commentList: reset ? mapped : this.data.commentList.concat(mapped),
          commentHasMore: !!res.result.hasMore,
          commentLoadingMore: false,
          commentFailed: false
        })
      } else {
        this.setData({ commentLoadingMore: false, commentFailed: reset })
      }
    } catch (e) {
      console.error('加载评论失败：', e)
      // 原来这里只打日志，面板照旧显示「还没有评论，来抢沙发」——
      // 用户以为这动态没人评论，实际是请求失败了
      this.setData({ commentLoadingMore: false, commentFailed: reset })
    }
  },

  // F-40：评论加载失败后的重试
  onRetryComments() {
    return this.loadComments(true)
  },

  // 评论面板内上拉加载更多
  loadMoreComments() {
    if (this.data.commentHasMore && !this.data.commentLoadingMore) {
      this.loadComments(false)
    }
  },

  closeCommentPanel() {
    this.setData({ showCommentPanel: false })
  },

  onCommentInput(e) {
    this.setData({ commentText: e.detail.value })
  },

  async onSendComment() {
    const lang = this.data.lang.nearby
    const content = this.data.commentText.trim()
    if (!content) {
      wx.showToast({ title: lang.commentRequired, icon: 'none' })
      return
    }

    wx.showLoading({ title: lang.sending })
    try {
      // 文字内容安全检测
      const mr = await wx.cloud.callFunction({
        name: 'moderation',
        data: { type: 'text', text: content }
      })
      if (mr.result && mr.result.code !== 0) {
        wx.hideLoading()
        wx.showToast({ title: mr.result.msg || this.data.lang.nearby.contentRejected, icon: 'none' })
        return
      }

      const res = await wx.cloud.callFunction({
        name: 'addComment',
        data: {
          recordId: this.data.currentRecordId,
          content,
          replyTo: (this.data.replyTarget && this.data.replyTarget.id) || ''
        }
      })
      wx.hideLoading()
      if (res.result && res.result.code === 0) {
        this.setData({ commentText: '', replyTarget: null })
        await this.loadComments(true)
        const index = this.data.list.findIndex(item => item._id === this.data.currentRecordId)
        if (index >= 0) {
          const n = this.data.list[index].commentCount + 1
          this.setData({ [`list[${index}].commentCount`]: n })
          this.syncRaw(this.data.currentRecordId, { commentCount: n })
        }
        wx.showToast({ title: lang.sent, icon: 'success' })
      } else {
        const rr = res.result || {}
        // 服务端内容安全拒绝：走本地化文案，不直接展示云函数返回的中文 msg
        const text = rr.errCode === 'content_risky' ? lang.contentRejected : (rr.msg || lang.sendFail)
        wx.showToast({ title: text, icon: 'none' })
      }
    } catch (e) {
      wx.hideLoading()
      console.error('发送评论失败：', e)
      wx.showToast({ title: lang.sendFail, icon: 'none' })
    }
  },

  // 点赞/取消点赞评论
  async onLikeComment(e) {
    const commentId = e.currentTarget.dataset.id
    const index = this.data.commentList.findIndex(c => c._id === commentId)
    if (index < 0) return
    // F-41：与动态点赞同一套连点保护（likeComment 也是 toggle）
    this.commentLikePending = this.commentLikePending || {}
    if (this.commentLikePending[commentId]) return
    this.commentLikePending[commentId] = true
    const c = this.data.commentList[index]
    const newLiked = !c.isLiked
    const newCount = c.likesCount + (newLiked ? 1 : -1)
    this.setData({
      [`commentList[${index}].isLiked`]: newLiked,
      [`commentList[${index}].likesCount`]: newCount
    })
    try {
      const res = await wx.cloud.callFunction({ name: 'likeComment', data: { commentId } })
      if (res.result && res.result.code !== 0) {
        this.setData({
          [`commentList[${index}].isLiked`]: c.isLiked,
          [`commentList[${index}].likesCount`]: c.likesCount
        })
      }
    } catch (e) {
      this.setData({
        [`commentList[${index}].isLiked`]: c.isLiked,
        [`commentList[${index}].likesCount`]: c.likesCount
      })
      console.error('评论点赞失败：', e)
    } finally {
      delete this.commentLikePending[commentId]
    }
  },

  // 删除本人评论
  onDeleteComment(e) {
    const commentId = e.currentTarget.dataset.id
    const index = this.data.commentList.findIndex(c => c._id === commentId)
    if (index < 0) return
    const lang = this.data.lang.nearby
    wx.showModal({
      title: lang.commentDelete,
      content: lang.deleteContent,
      confirmColor: '#e64340',
      confirmText: lang.delete,
      cancelText: this.data.lang.common.cancel,
      success: async (r) => {
        if (!r.confirm) return
        wx.showLoading({ title: lang.deleting })
        try {
          const res = await wx.cloud.callFunction({
            name: 'deleteComment',
            data: { commentId }
          })
          wx.hideLoading()
          if (res.result && res.result.code === 0) {
            const recordId = res.result.recordId || this.data.currentRecordId
            const newList = this.data.commentList.filter((_, i) => i !== index)
            this.setData({ commentList: newList })
            const feedIndex = this.data.list.findIndex(item => item._id === recordId)
            if (feedIndex >= 0) {
              const n = Math.max(0, this.data.list[feedIndex].commentCount - 1)
              this.setData({ [`list[${feedIndex}].commentCount`]: n })
              this.syncRaw(recordId, { commentCount: n })
            }
            wx.showToast({ title: lang.commentDeleted, icon: 'success' })
          } else {
            wx.showToast({ title: (res.result && res.result.msg) || lang.commentDeleteFail, icon: 'none' })
          }
        } catch (err) {
          wx.hideLoading()
          console.error('删除评论失败：', err)
          wx.showToast({ title: lang.commentDeleteFail, icon: 'none' })
        }
      }
    })
  },

  // F-21：回复某条评论（设置回复目标，输入框变为「回复 @昵称」）
  onReplyComment(e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name
    if (!id) return
    const lang = this.data.lang.nearby
    this.setData({
      replyTarget: {
        id: id,
        nickname: name,
        placeholder: i18n.format(lang.records.replyPlaceholder, { name: name })
      }
    })
  },

  // F-21：取消回复（恢复普通评论）
  clearReplyTarget() {
    this.setData({ replyTarget: null })
  }
})
