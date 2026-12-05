// 首页逻辑：地图 + 打卡点 + 定位判定 + 录音声控打卡
const app = getApp()
const i18n = require('../../utils/i18n')
// F-09：距离计算抽到 utils/geo.js —— 原先这个函数写在本页面里（页面私有），
// 点位列表页也要按距离排序，复制一份就会出现两份实现、改一处忘一处。
const geo = require('../../utils/geo.js')
// 定位失败归因抽到 utils/locfail.js：原先这里用一串正则现场判断，
// 把「后台未声明」和「用户没同意」混成了同一句提示，用户会去后台白改一遍。
const locfail = require('../../utils/locfail.js')

// 录音管理器（页面加载时初始化一次）
const recorder = wx.getRecorderManager()

// F-05：地图图钉图标 —— 官方点位深蓝、玩家自建橙色、已点亮金色（三张 PNG 与同名 wxss 色值保持一致）
const MARKER_OFFICIAL = '/images/marker/point-official.png'
const MARKER_CUSTOM = '/images/marker/point-custom.png'
const MARKER_LIT = '/images/marker/point-lit.png'
// 举报原因（key 顺序必须与 index.reportReasons 文案顺序一致，见 onReportTap）
const REPORT_REASONS = ['fake', 'improper', 'duplicate', 'other']

// ===== F-07 打卡结果反馈动效 =====
// 成功打卡的基础积分。⚠️ 这是 cloudfunctions/getRanking/lib/points.js 里 POINTS.checkin 的
// 前端副本（前端拿不到云函数文件，云函数各自独立打包也不能互相 require）——
// **改积分规则时两处都要改**，否则庆祝卡片上的「+10 分」会和排行榜算出来的分对不上。
// 这里只展示「打卡」这一项的基础分；连续打卡奖励（+5×min(n,5)）是另一条规则，另计。
const CHECKIN_POINTS = 10
// F-13：隐藏咒语打卡的额外加分（前端副本，与 getRanking/lib/points.js 的 POINTS.hiddenBonus 一致）
const HIDDEN_BONUS = 10
// F-17：完成一条剧本任务线的奖励积分（前端副本，与 getRanking/lib/points.js 的 POINTS.routeBonus 一致）
const ROUTE_BONUS = 50
// F-53：当天同一调位重复打卡的单次得分（前端副本，与 POINTS.repeatCheckin 一致）。
// 只用于失败/成功提示的兜底显示 —— 正常情况直接读云函数返回的 repeatScore，那边才是权威。
const REPEAT_POINTS = 2
// F-53：同一点位每天最多打几次（含首次），与 voiceCheckin/lib/guard.js 的 MAX_PER_DAY 一致。
// 仅用于把云函数的 duplicate_today 文案填上数字，真正拦截在云函数。
const MAX_CHECKIN_PER_DAY = 3
// 撒花碎片色板（与项目主色 + 图钉色一致）
const CONFETTI_COLORS = ['#e05a3a', '#f0b429', '#1f9d6b', '#4A90D9', '#c2509a', '#3aa8c1']
const CONFETTI_COUNT = 14

// 生成一批撒花碎片（纯随机、纯函数，不依赖 this 与 wx）
// left/delay/dur 都随机，是为了每次庆祝的落点都不一样，看起来像"撒"出来的而不是循环播放。
function buildConfetti() {
  const list = []
  for (let i = 0; i < CONFETTI_COUNT; i++) {
    list.push({
      id: i,
      left: Math.round(Math.random() * 92) + 2,                    // 2% ~ 94%
      delay: Math.round(Math.random() * 600) / 1000,               // 0 ~ 0.6s
      dur: Math.round(1200 + Math.random() * 700) / 1000,          // 1.2 ~ 1.9s
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      w: 12 + Math.round(Math.random() * 10),                      // 碎片宽（rpx）
      h: 20 + Math.round(Math.random() * 12),                      // 碎片高（rpx）
      round: Math.random() < 0.35                                  // 约 1/3 是圆点
    })
  }
  return list
}

Page({
  data: {
    // 地图中心点（北京理工大学良乡校区）
    center: {
      longitude: 116.172181,
      latitude: 39.731737
    },
    scale: 14, // 地图缩放级别
    markers: [], // 地图图钉（由数据库数据生成）
    points: [], // 数据库里的打卡点原始数据
    selectedPoint: null, // 当前选中的打卡点
    // F-47：面板上要显示的咒语。多数时候就是点位咒语；但如果这个点位有
    // 「指派给我的任务」且任务用了自定义咒语，就必须显示任务那句（见 spellPatch）。
    shownSpell: '',
    spellFromTask: false,
    inRange: false, // 是否已在打卡点范围内（决定是否显示录音按钮）
    recording: false, // 是否正在录音
    isLoggedIn: false, // 是否已登录（未登录不能打卡）
    pendingTask: null, // 指派给我、进行中且未过期的任务（用于底部提示条 + 打卡时带 taskId）
    taskBarDesc: '',   // 任务提示条第二行文案（带占位符，在 JS 里拼好）
    // F-02 点位打卡用户展示
    userCount: 0,        // 该点位打卡成功的人数（按 openid 去重）
    recentUsers: [],     // 最近打卡的玩家 [{ nickname, avatarUrl, initial }]
    usersTitle: '',      // 人数文案（带占位符，wxml 不能调函数所以在这里拼好）
    usersLoading: false, // 玩家数据加载中
    // F-05 自建点位
    canReport: false,    // 当前选中点位是否可举报（别人建的玩家点位才可举报）
    reportReasons: [],   // 举报原因文案（按语言填充，顺序与 REPORT_REASONS 对应）
    // F-07 打卡结果反馈动效
    celebrate: false,    // 是否显示成功庆祝层（整屏撒花 + 居中结果卡）
    confetti: [],        // 撒花碎片（每次庆祝重新随机生成）
    celebrateTitle: '',  // 结果卡标题
    celebratePoints: '', // 结果卡积分（"+10 分"，在 JS 里拼好）
    celebrateSub: '',    // 结果卡副标题（"你说的是…相似度…"，在 JS 里拼好）
    feedback: null,      // 失败提示条 { title, sub }；null = 不显示
    shake: false,        // 录音按钮是否抖动（失败时置 true，动画结束清掉）
    dark: false,       // 深色模式（全局设置）
    fontScale: 'md',   // 字体大小（全局设置）
    lang: i18n.zh,     // 当前语言文案
    mapLang: 'zh',     // 地图语言
    litProgressText: '', // 点亮进度条文案（带占位符，在 JS 里拼好）
    tip: i18n.zh.index.tipLoading,
    // 首次进入的欢迎引导浮层
    showGuide: false,
    guideIndex: 0,
    showWelcome: false,
    // F-17：剧本任务线浮层（点「开启打卡之旅」/「剧本任务线」按钮弹出，手动关闭）
    showRouteMask: false,
    routeLoading: false,
    routeData: null,
    routeProgress: null,
    routeActs: [],
    routeError: '',   // 空态区分：''=无线路；非空=加载失败（未部署/报错）
    routeClosing: false, // 浮层淡出中（防重复点击 + 触发 CSS 退出动画）
    litRipple: false, // F-18 UI：打卡成功时的点亮波纹动画（1.6s 后自动收起）
    fogOpacity: 0,    // F-23 探索迷雾：雾层不透明度（点亮进度越高雾越薄）
    fogHintText: ''   // F-23 探索迷雾：雾散百分比提示文案
  },

  // 页面加载：初始化登录态 + 拉取打卡点 + 初始化录音
  onLoad: function (options) {
    // 来自分享卡片：先把邀请码存起来，登录后自动绑定好友
    if (options && options.invite) {
      try {
        wx.setStorageSync('pendingInvite', options.invite)
      } catch (e) {}
    }

    // 先停在「开启打卡之旅」欢迎屏，等用户点按钮才进地图
    this.setData({ showWelcome: true })

    this.initUser()
    this.loadPoints()

    // 录音停止：上传 + 识别
    recorder.onStop(res => {
      this.onRecordStop(res)
    })
    recorder.onError(err => {
      console.error('录音失败：', err)
      this.setData({ recording: false, tip: i18n.format(this.data.lang.index.errRecord, { msg: err.errMsg || this.data.lang.index.micPermTip }) })
    })
  },

  // 页面显示时同步登录态与全局设置（登录/退出后回来会变化）
  onShow: function () {
    getApp().applyNavBar()
    // 同步地图语言
    const app = getApp()
    this.setData({ mapLang: app.globalData.language === 'en' ? 'en' : 'zh' })
    const user = app.globalData.userInfo
    const isEn = app.globalData.language === 'en'
    const lang = isEn ? i18n.en : i18n.zh
    this.setData({
      isLoggedIn: !!user,
      dark: app.globalData.darkMode,
      fontScale: app.globalData.fontScale,
      lang: lang,
      // F-05：举报原因文案按语言刷新（顺序固定，与 REPORT_REASONS 一一对应）
      reportReasons: REPORT_REASONS.map(k => lang.index['report_' + k])
    })
    // 登录后查一下有没有指派给我、还没完成的任务
    if (user) {
      this.loadPendingTask()
    } else {
      this.setData({ pendingTask: null, taskBarDesc: '' })
    }

    // F-05：自建点位成功、或点位被举报隐藏后回到首页 → 重拉一次点位。
    // 用 pointsDirty 标记而不是每次都重拉，避免每切一次 Tab 都打一次 getPoints。
    if (app.globalData.pointsDirty) {
      app.globalData.pointsDirty = false
      this.loadPoints()
    }

    // F-09：从点位列表选了点位返回 → 选中它。
    // 若点位还没拉回来（points 为空），applyPendingPoint 会等着，由 loadPoints 成功后再调。
    this.applyPendingPoint()

    wx.setNavigationBarTitle({ title: lang.common.appName })
    // 同步底部 tabBar 文字（tabBar 已渲染，setTabBarItem 才能生效）
    app.applyTabBarLang()
    // 语言切换后，拼好的文案要跟着一起换（不换会残留旧语言）
    if (this.data.selectedPoint && this.data.userCount > 0) {
      this.setData({ usersTitle: i18n.format(lang.index.usersCount, { n: this.data.userCount }) })
    }
    if (this.data.pendingTask) {
      const pt = this.data.pendingTask
      this.setData({ taskBarDesc: i18n.format(lang.index.taskBarDesc, { name: pt.pointName, spell: pt.spell }) })
    }
    if (this.data.totalCount > 0) {
      this.setData({
        litProgressText: i18n.format(lang.index.litProgress, { visited: this.data.visitedCount, total: this.data.totalCount }),
        ...this._fogPatch(this.data.visitedCount, this.data.totalCount, lang)
      })
    }
    this.refreshTip()
    // N1：刷新消息未读角标
    app.refreshNotificationBadge()
    // 处理分享卡片带来的邀请码（好友绑定）
    app.bindPendingInvite()
  },

  // 页面卸载：清掉 F-07 动效的三个定时器（页面都销毁了还去 setData 会报错刷屏）
  onUnload: function () {
    clearTimeout(this._celebrateTimer)
    clearTimeout(this._feedbackTimer)
    clearTimeout(this._shakeTimer)
  },

  // 按当前状态刷新提示语（语言切换后也会调用）
  refreshTip: function () {
    const lang = this.data.lang
    const d = this.data
    if (!d.isLoggedIn) {
      this.setData({ tip: lang.index.tipLoginFirst })
      return
    }
    if (d.recording && d.selectedPoint) {
      // F-47：用 shownSpell 而不是 selectedPoint.spell —— 任务自定义咒语时要说的是任务那句
      this.setData({ tip: i18n.format(lang.index.tipRecording, { spell: d.shownSpell || d.selectedPoint.spell }) })
      return
    }
    const user = app.globalData.userInfo
    this.setData({ tip: i18n.format(lang.index.tipWelcome, { name: user ? user.nickname : '' }) })
  },

  // 拉取「指派给我、进行中、未过期」的任务，用于底部提示条
  // 失败不阻塞打卡主流程，只清空提示条并在控制台记日志
  loadPendingTask: function () {
    wx.cloud.callFunction({
      name: 'listTasks',
      data: { type: 'assigned' }
    }).then(res => {
      const list = (res.result && res.result.tasks) || []
      const now = new Date()
      const valid = list.filter(t => t.status === 'accepted' && new Date(t.deadline) > now)

      // F-55：任务页点了「去完成」，会把这个任务 id 塞进来。
      // switchTab 不能带参数，所以用一次性 storage 传递意图：
      // 认到就优先选它并跳到对应点位，认不到（任务已被删/被接手）就退回原来的就近逻辑。
      let wantId = ''
      try {
        wantId = wx.getStorageSync('pendingTaskId') || ''
        if (wantId) wx.removeStorageSync('pendingTaskId')
      } catch (e) {}
      const byId = wantId ? valid.find(t => t._id === wantId) : null

      // 若当前已选中某个点位，优先展示该点位上的任务
      const cur = this.data.selectedPoint
      const hit = cur ? valid.find(t => t.pointId === cur._id) : null
      const pendingTask = byId || hit || valid[0] || null
      this.setData({
        pendingTask: pendingTask,
        taskBarDesc: pendingTask
          ? i18n.format(this.data.lang.index.taskBarDesc, { name: pendingTask.pointName, spell: pendingTask.spell })
          : ''
      })
      // 指定了任务的点位，且当前没选它 → 主动选中，用户落地就能看到咒语
      if (byId && (!cur || cur._id !== byId.pointId)) {
        const idx = this.data.points.findIndex(p => p._id === byId.pointId)
        if (idx >= 0) this.selectPointAt(idx)
      } else if (cur) {
        // F-47：任务变了，面板上显示的咒语可能也要跟着换（自定义任务咒语优先于点位咒语）
        this.setData(this.spellPatch(cur))
      }
      console.log('待完成任务：', pendingTask)
    }).catch(err => {
      console.error('加载待完成任务失败：', err)
      this.setData({ pendingTask: null, taskBarDesc: '' })
      if (this.data.selectedPoint) this.setData(this.spellPatch(this.data.selectedPoint))
    })
  },

  // 初始化登录态：已有登录态直接用；没有则微信静默登录（云函数识别 openid）
  initUser: function () {
    const user = app.globalData.userInfo
    if (user) {
      this.setData({
        isLoggedIn: true,
        tip: i18n.format(this.data.lang.index.tipWelcome, { name: user.nickname })
      })
      console.log('已有登录态', user)
      return
    }
    this.login()
  },

  // 微信静默登录：调用云函数，拿用户信息并保存全局登录态
  login: function () {
    wx.cloud.callFunction({
      name: 'login'
    }).then(res => {
      const user = res.result.user
      user.source = 'wechat'
      app.setUser(user)
      this.setData({
        isLoggedIn: true,
        tip: i18n.format(this.data.lang.index.tipWelcome, { name: user.nickname })
      })
      console.log('登录成功', user)
      // 冷启动点分享卡片进来时，onShow 那一刻还没有登录态（码被留在了 storage），
      // 静默登录成功后必须补一次绑定，否则邀请码会一直躺着没人消费。
      app.bindPendingInvite()
    }).catch(err => {
      console.error('登录失败：', err)
      this.setData({ tip: this.data.lang.index.errLogin })
    })
  },

  // 未登录 → 跳转登录方式选择页
  goLogin: function () {
    wx.navigateTo({ url: '/pages/login/login' })
  },

  // 从云数据库读取打卡点，生成地图图钉
  loadPoints: function () {
    wx.cloud.callFunction({
      name: 'getPoints'
    }).then(res => {
      const points = (res.result && res.result.points) || []
      const visitedCount = points.filter(p => p.hasVisited).length
      // 重拉时保留当前选中点的气泡状态
      const cur = this.data.selectedPoint
      const markers = this.buildMarkers(points, cur ? cur._id : null)
      this.setData({
        points,
        markers,
        visitedCount,
        totalCount: points.length,
        litProgressText: i18n.format(this.data.lang.index.litProgress, { visited: visitedCount, total: points.length }),
        ...this._fogPatch(visitedCount, points.length)
      })
      console.log('打卡点加载成功', points.length, '个')

      // 点位被重拉过（新建点位 / 举报隐藏）后，之前选中的点位可能已经不在列表里了：
      // 还在就换成最新数据，不在就清空选中，避免面板继续显示一个图上已经消失的点位。
      if (cur) {
        const fresh = points.filter(p => p._id === cur._id)[0]
        if (fresh) {
          this.setData({
            selectedPoint: fresh,
            ...this.spellPatch(fresh),
            canReport: !fresh.isMine && !fresh.isOfficial
          })
        } else {
          this.setData({
            selectedPoint: null,
            inRange: false,
            canReport: false,
            userCount: 0,
            usersTitle: '',
            recentUsers: [],
            markers: this.buildMarkers(points, null)
          })
          this.refreshTip()
        }
      }

      // F-09：点位列表页带过来的选中请求 —— 到这一步才知道那个点位还存不存在
      this.applyPendingPoint()
    }).catch(err => {
      console.error('打卡点加载失败：', err)
      this.setData({ tip: this.data.lang.index.errLoadPoints })
    })
  },

  // 把数据库记录转成地图 marker（id 用下标+1，补宽高）
  // 选中点的名称气泡常显（ALWAYS），其余点点击才显示（BYCLICK）；
  // 切换选中点时整体重建 markers，地图重绘后上一个点的气泡自动消失，
  // 避免连续点击多个图钉时旧气泡不清除、互相遮挡。
  buildMarkers: function (points, selectedId) {
    const lang = this.data.lang
    return points.map((p, i) => {
      const n = p.userCount || 0
      const marker = {
        id: i + 1,
        longitude: p.longitude,
        latitude: p.latitude,
        title: p.name,
        // F-53 / F-55：热区尺寸。
        // F-53 把 30 提到 40，但用户反馈「带数字的图标尤其点不动」——
        // 真正吃点击的不是图标本身，而是下面那个 label（见 label 注释）。
        // 这里再把图标抬到 44，并让 label 离开图标，两块叠加后命中率才够。
        width: 44,
        height: 44,
        // 点亮地图：已打卡过的点用金色图标，未打卡的按官方/自建区分
        iconPath: p.hasVisited ? MARKER_LIT : (p.isOfficial ? MARKER_OFFICIAL : MARKER_CUSTOM),
        callout: {
          content: p.name,
          color: '#ffffff',
          fontSize: 12,
          borderRadius: 6,
          borderWidth: 0,
          bgColor: p.hasVisited ? '#d4a017' : (p.isOfficial ? '#4A90D9' : '#e8842c'),
          padding: 6,
          display: p._id === selectedId ? 'ALWAYS' : 'BYCLICK',
          textAlign: 'center'
        }
      }
      // F-47：图钉上方常显打卡人数。
      // 为什么不写进 callout —— callout 默认 BYCLICK，不点根本看不见，
      // 而「地图上看得到每个地点有多少人」要的就是不点也能看见。
      // 0 人的点位不挂 label：满屏「0人」既没信息量，又像是加载失败了。
      //
      // ⚠️ F-55：label 是地图原生绘制的**纯文本**，它不响应任何点击事件。
      //    原来 anchorY 写 -46（44 高的图标正好顶到 label 底边），数字气泡压在图标头上，
      //    用户本能去点数字 → 事件被 label 吃掉 → 表现为「点了没反应」，
      //    而且只有挂了数字的图钉会这样，正好对上用户说的「尤其是上面有数字的图标」。
      //    现在把 label 抬到图标上方留出 6px 空隙（44 + 20 + 6 = 70），
      //    让「点数字」和「点图钉」在视觉与热区上都分开；
      //    label 区域仍不可点，但 wxml 上补了 bindcallouttap，误点弹出的气泡也能接住。
      if (n > 0) {
        marker.label = {
          content: i18n.format(lang.index.markerUsers, { n }),
          color: '#ffffff',
          fontSize: 10,
          bgColor: p.hasVisited ? '#d4a017' : (p.isOfficial ? '#4A90D9' : '#e8842c'),
          padding: 3,
          borderRadius: 8,
          // 原点在图钉尖（经纬度点），负 Y 抬到图标上方，负 X 让文字居中
          anchorX: -14,
          anchorY: -70,
          textAlign: 'center'
        }
      }
      return marker
    })
  },

  // 点击地图上的图钉：选中打卡点，显示信息和咒语
  // F-53：这里原来只有一行 `selectPointAt(markerId - 1)`，点空了屏幕上什么都不发生，
  // 用户以为程序卡住 → 连点三四下 → 后几下正好落进 markers 重绘的空档，更没反应。
  // 现在先给一次轻震动（命中即反馈），再对 markerId 做一次健壮解析与越界兜底。
  onMarkerTap: function (e) {
    const raw = e && e.detail ? e.detail.markerId : null
    const id = Number(raw)
    this.vibrate('light')
    if (!isFinite(id) || id <= 0) return
    const index = id - 1
    if (!this.data.points[index]) {
      // points 与 markers 理论上同步，但点位被举报下架 / 新建后重拉过时，
      // 地图端可能还挂着旧 marker，此时下标越界。按坐标反查一次，别静默放弃。
      const m = this.data.markers.filter(x => x.id === id)[0]
      if (!m) return
      const hit = this.data.points.findIndex(p =>
        Math.abs(p.longitude - m.longitude) < 1e-6 && Math.abs(p.latitude - m.latitude) < 1e-6)
      if (hit < 0) return
      this.selectPointAt(hit)
      return
    }
    this.selectPointAt(index)
  },

  // F-47：面板上该显示哪一句咒语。
  // 打卡时如果带了 taskId，服务端**只**比对 task.spell —— 所以当任务用了自定义咒语，
  // 面板必须显示任务那句。否则用户照着面板念点位原咒语，一定判定为「念错了」，
  // 而他完全不知道为什么：屏幕上两句咒语，一句在提示条、一句在面板。
  spellPatch: function (p) {
    const t = this.data.pendingTask
    const fromTask = !!(t && p && t.pointId === p._id && t.spell && t.spell !== p.spell)
    return {
      shownSpell: fromTask ? t.spell : (p ? (p.spell || '') : ''),
      spellFromTask: fromTask
    }
  },

  // 按数组下标选中点位
  // F-09：从点位列表跳回来时也要"选中"，抽成一个方法，图钉点击与列表回跳共用一套逻辑
  selectPointAt: function (index) {
    const p = this.data.points[index]
    if (!p) return
    // F-53：点的还是当前这个点 —— 面板内容一模一样，视觉上"没反应"。
    // 这里不重建 markers：每次点击都全量重绘图钉，重绘期间的下一次点击会被吞掉，
    // 用户体感就是"得连点两三次"。上一步的震动已经给过命中反馈了。
    if (this.data.selectedPoint && this.data.selectedPoint._id === p._id) return
    // 该点位若正好有指派给我的任务，提示语改说「这里有你的任务」
    const t = this.data.pendingTask
    const hasTask = !!(t && t.pointId === p._id)
    // F-13：隐藏咒语彩蛋 —— 主提示语拼上线索，让玩家知道这里有隐藏玩法
    const hiddenHint = p.hasHidden
      ? (i18n.format(this.data.lang.index.hiddenHint) + (p.hiddenClue || ''))
      : ''
    this.setData({
      selectedPoint: p,
      // F-47：面板咒语跟着任务走（有自定义任务咒语时显示那句）
      ...this.spellPatch(p),
      // 重建 markers：当前点气泡常显，上一个点回到点击才显示，旧气泡随重绘清除
      markers: this.buildMarkers(this.data.points, p._id),
      inRange: false,
      // F-05：只有"别人建的玩家点位"才给举报入口（自己建的可自己删/改，官方点位由管理员维护）
      canReport: !p.isMine && !p.isOfficial,
      // F-02：先清空上一个点位的玩家数据，避免看到别人的头像
      userCount: 0,
      usersTitle: '',
      recentUsers: [],
      usersLoading: true,
      tip: (hasTask
        ? i18n.format(this.data.lang.index.tipHasTask, { name: p.name, spell: t.spell })
        : i18n.format(this.data.lang.index.tipSelected, { name: p.name, spell: p.spell })) + hiddenHint
    })
    this.loadPointUsers(p._id)
  },

  // ===== F-08 地图交互：回到我的位置 / 唤起导航 =====

  // 回到我的位置：重新定位，把地图中心移过去
  // 说明：map 的 longitude/latitude 绑定在 data.center 上，setData 之后地图就会跟过去；
  //      再调一次 moveToLocation() 是为了让「蓝点」立刻刷新（部分机型上 show-location
  //      的蓝点在 setData 后不会马上更新）。它失败不影响定位效果，所以包了 try/catch。
  onLocateTap: function () {
    // 每次主动点击都重置，否则上一点过「拒绝」就永久短路，再也弹不出隐私授权
    this._privacyRetried = false
    wx.getLocation({
      type: 'gcj02',
      success: res => {
        this.setData({
          center: { latitude: res.latitude, longitude: res.longitude },
          scale: 16
        })
        try {
          wx.createMapContext('map').moveToLocation({
            latitude: res.latitude,
            longitude: res.longitude
          })
        } catch (e) {
          console.warn('moveToLocation 不可用（不影响定位效果）：', e)
        }
      },
      fail: err => {
        console.error('重新定位失败：', err)
        this.handleLocationFail(err, true, () => this.onLocateTap())
      }
    })
  },

  // G1：定位失败分类处理。
  // useToast=true（回到我的位置按钮）用轻提示；false（打卡判定）把提示写进面板 tip。
  //
  // 归因交给 utils/locfail.js（纯函数，有单测），这里只按归因码决定「提示什么、下一步做什么」。
  // 四种原因的正确顺序是从「用户改不了」到「用户能改」：
  //   ① system   设备定位关闭 —— 手机系统级开关，wx.openSetting 只能开小程序级权限，
  //               所以必须先拦下，否则用户会在小程序设置页里反复找不到「定位」
  //   ② declared 后台指引没声明该接口 —— 改代码、改手机、重装小程序全都没用
  //   ③ denied   用户没同意隐私协议（含点过「拒绝」）—— 能自愈，重新唤起官方弹窗即可
  //   ④ auth     小程序级授权被拒 —— openSetting 有效
  handleLocationFail: function (err, useToast, retry) {
    const lang = this.data.lang
    const code = locfail.classifyLocationError(err && err.errMsg)
    const show = text => (useToast
      ? wx.showToast({ title: text, icon: 'none' })
      : this.setData({ tip: text }))

    if (code === 'system') {
      wx.showModal({
        title: lang.index.locServiceOffTitle,
        content: lang.index.locServiceOffContent,
        showCancel: false,
        confirmText: lang.common.confirm
      })
      return
    }

    // 后台没声明：改手机没用，只能去公众平台补，所以直接给这句，不浪费一次弹窗。
    // 但「未声明」本身还分两种，修法不同，光看这句话分不出来：
    //   后台连协议都没生成 vs 协议在、但没勾「位置信息」。
    // 微信侧的 getPrivacySetting 会回传当前生效的协议名，正好用来区分。
    if (code === 'declared') {
      this.showDeclareHint(show)
      return
    }

    // 用户没同意隐私协议：重新唤起官方弹窗，同意后自动重试一次定位。
    // 每个页面实例只自动弹一次（_privacyRetried 在用户每次点击入口时重置），
    // 避免「同意 → 仍失败 → 再弹」的死循环；用户主动再点一次还能再弹。
    if (code === 'denied') {
      if (retry && !this._privacyRetried && wx.requirePrivacyAuthorize) {
        this._privacyRetried = true
        wx.requirePrivacyAuthorize({
          success: () => retry(),
          // 走到这里原因已经确定是「没同意」，不用再猜 errMsg 里有没有 cancel
          fail: () => show(lang.index.locPrivacyDenied)
        })
        return
      }
      show(lang.index.locPrivacyDenied)
      return
    }

    if (code === 'auth') {
      wx.showModal({
        title: lang.index.locDeniedTitle,
        content: lang.index.locDeniedContent,
        confirmText: lang.index.openSetting,
        cancelText: lang.common.cancel,
        success: r => {
          if (r.confirm) wx.openSetting({})
        }
      })
      return
    }
    show(code === 'timeout' ? lang.index.locTimeout : lang.index.locFailGeneric)
  },

  // declared 的细分提示：把微信侧实际生效的隐私协议名带出来。
  //   协议名为空 = 后台没有生效的协议（没建，或者还在审核中）
  //   有名字     = 协议生效了，但「位置信息」没勾进去
  // 这两种情况用户要做的操作完全不同，光说「后台未声明」分不出来。
  showDeclareHint: function (show) {
    const lang = this.data.lang
    const base = lang.index.locPrivacyDeclare
    if (!wx.getPrivacySetting) {
      show(base)
      return
    }
    wx.getPrivacySetting({
      success: res => {
        const name = (res && res.privacyContractName) || ''
        show(name
          ? i18n.format(lang.index.locPrivacyNoScope, { name })
          : lang.index.locPrivacyNoContract)
      },
      // 查询本身失败时退回通用提示，别把主提示吞掉
      fail: () => show(base)
    })
  },

  // 唤起导航：把选中的点位交给微信内置地图，用户可直接点「导航」
  // 这是成本最低的导航方案 —— 不用申请地图厂商 key，也不用自己算路线规划
  onNavigateTap: function () {
    const p = this.data.selectedPoint
    if (!p) return
    const lat = Number(p.latitude)
    const lng = Number(p.longitude)
    if (!isFinite(lat) || !isFinite(lng)) {
      wx.showToast({ title: this.data.lang.index.navigateFail, icon: 'none' })
      return
    }
    wx.openLocation({
      latitude: lat,
      longitude: lng,
      name: p.name,
      scale: 18,
      fail: err => {
        // 用户点了左上角返回也会走 fail（errMsg 含 cancel）—— 那不算错误，不弹提示
        const msg = (err && err.errMsg) || ''
        if (msg.indexOf('cancel') > -1) return
        console.error('打开内置地图失败：', err)
        wx.showToast({ title: this.data.lang.index.navigateFail, icon: 'none' })
      }
    })
  },

  // F-09：点位列表页入口
  goPointList: function () {
    wx.navigateTo({ url: '/pages/point-list/point-list' })
  },

  // F-09：点位列表里选了某个点位 → 列表页把 _id 存在 globalData.pendingPointId 再返回，
  // 回到首页后自动选中它。onShow 时点位可能还没拉回来（getPoints 是异步的），
  // 所以 points 为空就先等着，由 loadPoints 成功后再调一次本方法。
  applyPendingPoint: function () {
    const id = app.globalData.pendingPointId
    if (!id) return
    const points = this.data.points || []
    if (points.length === 0) return // 等 loadPoints 回来再处理
    app.globalData.pendingPointId = ''
    const index = points.findIndex(p => p._id === id)
    if (index < 0) return // 点位已被举报隐藏或删除 → 静默放弃，不打扰用户
    this.selectPointAt(index)
    // F-18：跨页跳转选中（动态「去这里」/ 点位列表 / 剧本「去打卡」）——
    // 必须把地图中心也移到点位经纬度，否则地图还停在上次位置，用户看不到目标点位
    this.setData({
      center: { latitude: points[index].latitude, longitude: points[index].longitude },
      scale: 16
    })
  },

  // F-02：拉取该点位「打卡成功」的人数与最近打卡的玩家
  // 失败不阻塞打卡主流程，只把加载态收掉（面板显示空态文案）
  loadPointUsers: function (pointId) {
    // 快速连点不同图钉时，先发的请求可能后回来把数据盖掉 —— 用序号丢弃过期响应
    this._usersSeq = (this._usersSeq || 0) + 1
    const seq = this._usersSeq
    wx.cloud.callFunction({
      name: 'getPointUsers',
      data: { pointId: pointId }
    }).then(res => {
      if (seq !== this._usersSeq) return // 已有更新的请求，丢弃这次结果
      const r = res.result || {}
      if (r.code !== 0) throw new Error(r.msg || '加载失败')
      const lang = this.data.lang
      // 无头像时显示昵称首字（wxml 里不便做字符串下标，这里先算好）
      const users = (r.recentUsers || []).map(u => {
        const name = u.nickname || lang.index.usersFallbackName
        return { nickname: name, avatarUrl: u.avatarUrl || '', initial: name.charAt(0) }
      })
      const count = r.userCount || 0
      this.setData({
        userCount: count,
        recentUsers: users,
        usersTitle: count > 0 ? i18n.format(this.data.lang.index.usersCount, { n: count }) : '',
        usersLoading: false
      })
    }).catch(err => {
      if (seq !== this._usersSeq) return
      console.error('获取打卡用户失败：', err)
      this.setData({ usersLoading: false })
    })
  },

  // 未登录统一处理：提示 + 稍后跳登录页。返回 true 表示「已被拦下，调用方应直接 return」。
  // （原先这段在 checkIn / onRecordTap / goCreateTask 里各抄了一遍，F-05 又要用第 4 次，抽出来）
  requireLogin: function () {
    if (this.data.isLoggedIn) return false
    wx.showToast({ title: this.data.lang.index.loginFirst, icon: 'none' })
    setTimeout(() => {
      wx.navigateTo({ url: '/pages/login/login' })
    }, 800)
    return true
  },

  // 选中点位 → 跳点位详情页
  goPointDetail: function () {
    const p = this.data.selectedPoint
    if (!p) return
    wx.navigateTo({ url: '/pages/point-detail/point-detail?pointId=' + p._id })
  },

  // 选中点位 → 跳发布任务页（F-01 × F-02 联动）
  goCreateTask: function () {
    if (this.requireLogin()) return
    wx.navigateTo({ url: '/pages/task-create/task-create' })
  },

  // F-05：跳「创建打卡点」页
  goCreatePoint: function () {
    if (this.requireLogin()) return
    wx.navigateTo({ url: '/pages/point-create/point-create' })
  },

  // F-05：举报当前选中的玩家自建点位（内容安全）。
  // 只对「别人建的玩家点位」开放 —— 自己建的没必要举报，官方点位由管理员维护。
  onReportTap: function () {
    if (this.requireLogin()) return
    const p = this.data.selectedPoint
    if (!p || !this.data.canReport) return
    const lang = this.data.lang
    wx.showActionSheet({
      // reportReasons 在 onShow 里按语言拼好，顺序与 REPORT_REASONS 一一对应
      itemList: this.data.reportReasons,
      success: (res) => {
        const reason = REPORT_REASONS[res.tapIndex]
        if (reason) this.submitReport(p, reason)
      },
      fail: () => {} // 用户取消，不处理
    })
  },

  // 提交举报
  submitReport: function (point, reason) {
    const lang = this.data.lang
    wx.showLoading({ title: lang.index.reporting })
    wx.cloud.callFunction({
      name: 'reportPoint',
      data: { pointId: point._id, reason: reason }
    }).then(res => {
      wx.hideLoading()
      const r = res.result || {}
      if (r.code !== 0) {
        wx.showToast({ title: r.msg || lang.index.reportFail, icon: 'none' })
        return
      }
      // already = 之前已经举报过（唯一索引挡下的重复举报）
      wx.showToast({
        title: r.already ? lang.index.reportAlready : lang.index.reportDone,
        icon: r.already ? 'none' : 'success'
      })
      // 举报数达到阈值 → 后端已把点位隐藏，图上少一个点，重拉一次点位
      if (r.hidden) {
        this.setData({
          selectedPoint: null,
          inRange: false,
          canReport: false,
          userCount: 0,
          usersTitle: '',
          recentUsers: [],
          markers: this.buildMarkers(this.data.points, null)
        })
        app.globalData.pointsDirty = true
        this.loadPoints()
        this.refreshTip()
      }
    }).catch(err => {
      wx.hideLoading()
      console.error('举报失败：', err)
      wx.showToast({ title: lang.index.reportFail, icon: 'none' })
    })
  },

  // 定位打卡：获取当前位置，判断是否在打卡点围栏内（需先登录）
  checkIn: function () {
    const lang = this.data.lang
    if (this.requireLogin()) return
    // 同上：每次点「定位打卡」都重新给一次同意机会
    this._privacyRetried = false
    const p = this.data.selectedPoint
    if (!p) {
      this.setData({ tip: lang.index.tipSelectPoint })
      return
    }

    wx.getLocation({
      type: 'gcj02', // 与腾讯地图坐标系一致
      success: res => {
        // F-20 防作弊：记住本次定位，录音完成后随 voiceCheckin 上报给云函数做距离校验
        this._loc = { latitude: res.latitude, longitude: res.longitude }
        // 调试用：打印当前真实 GPS 坐标（校准打卡点后可删）
        console.log('📍 我的当前位置：经度', res.longitude, '纬度', res.latitude,
                    '｜打卡点坐标：经度', p.longitude, '纬度', p.latitude)
        const dist = geo.getDistance(res.latitude, res.longitude, p.latitude, p.longitude)
        if (dist <= p.radius) {
          this.setData({
            inRange: true,
            tip: i18n.format(lang.index.tipInRange, { name: p.name, dist: Math.round(dist) })
          })
          console.log('在范围内，距离：', Math.round(dist), '米')
        } else {
          this.setData({
            inRange: false,
            tip: i18n.format(lang.index.tipTooFar, { name: p.name, dist: Math.round(dist - p.radius) })
          })
        }
      },
      fail: err => {
        console.error('定位失败：', err)
        this.handleLocationFail(err, false, () => this.checkIn())
      }
    })
  },

  // 跳转到打卡记录页
  goRecords: function () {
    wx.navigateTo({ url: '/pages/records/records' })
  },

  // 跳转到积分排行榜（F-03，不需要登录也能看榜单）
  goRanking: function () {
    wx.navigateTo({ url: '/pages/ranking/ranking' })
  },

  goNearby: function () {
    // nearby 是 tabBar 页，navigateTo 会直接失败（can not navigateTo a tabbar page）
    wx.switchTab({ url: '/pages/nearby/nearby' })
  },

  // F-17：剧本任务线入口 —— 直接在首页弹浮层（用户要求：点「开启打卡之旅」/按钮都弹浮层，手动关闭）
  goRoute: function () {
    this.openRouteMask()
  },

  // F-17：打开剧本浮层并加载线路数据
  openRouteMask: function () {
    this.setData({ showRouteMask: true })
    if (!this.data.routeData) this.loadRouteData()
  },

  // F-17：加载线路（getRoutes）+ 点位详情（getPoints），组装四幕
  async loadRouteData() {
    this.setData({ routeLoading: true, routeError: '' })
    try {
      const routeRes = await wx.cloud.callFunction({ name: 'getRoutes' })
      const r = routeRes.result || {}
      if (r.code !== 0) {
        // 云函数返回业务错误 → 明确显示错误，方便排查（多半是 getRoutes 没部署/部署失败）
        this.setData({ routeLoading: false, routeData: null, routeProgress: null, routeActs: [], routeError: r.msg || 'err' })
        return
      }
      const list = r.list || []
      if (list.length === 0) {
        this.setData({ routeLoading: false, routeData: null, routeProgress: null, routeActs: [], routeError: '' })
        return
      }
      const route = list[0]
      const isEn = app.globalData.language === 'en'

      // 点位名称/咒语由 getPoints 提供，按 pointId 关联
      let pointMap = {}
      try {
        const pRes = await wx.cloud.callFunction({ name: 'getPoints' })
        const points = (pRes.result && pRes.result.points) || []
        points.forEach(p => { pointMap[p._id] = p })
      } catch (e) {
        console.error('点位加载失败：', e)
      }

      const progress = route.progress
      const acts = (route.steps || []).map((s, i) => {
        const p = pointMap[s.pointId] || {}
        let status
        if (progress && progress.completed) {
          status = 'done'
        } else if (progress && i < progress.currentIndex) {
          status = 'done'
        } else if ((progress ? i === progress.currentIndex : i === 0)) {
          status = 'current'
        } else {
          status = 'locked'
        }
        // 剧本化（F-17 UI）：每幕幕名 + 火焰图标（前三幕🔥，终章✨）
        const isLast = i === (route.steps || []).length - 1
        return {
          pointId: s.pointId,
          pointName: p.name || s.pointName || '',
          spell: p.spell || '',
          story: isEn ? (s.storyEn || s.story) : s.story,
          actName: isEn ? (s.actNameEn || '') : (s.actName || ''),
          actIcon: isLast ? '✨' : '🔥',
          status: status
        }
      })

      // bonusTip 带 {n} 占位符，必须在 JS 里 format 填充（wxml 直接绑会显示原始 +[n]）
      const routesLang = this.data.lang.routes
      this.setData({
        routeData: {
          name: isEn ? route.nameEn : route.name,
          desc: isEn ? route.descEn : route.desc,
          bonus: route.bonus,
          total: route.total,
          bonusTipText: routesLang ? i18n.format(routesLang.bonusTip, { n: route.bonus }) : ''
        },
        routeProgress: progress || { currentIndex: 0, completed: false },
        routeActs: acts,
        routeLoading: false
      })
    } catch (e) {
      console.error('剧本线路加载失败：', e)
      // 调用失败（云函数未部署/环境不对）→ 显示错误文案 + 重试按钮，而不是静默空态
      this.setData({ routeLoading: false, routeData: null, routeProgress: null, routeActs: [], routeError: 'load' })
    }
  },

  // F-17：空态/错误态下的重新加载
  retryRoute: function () {
    this.loadRouteData()
  },

  // F-17：手动关闭剧本浮层（先播放淡出动画，250ms 后再真正移除）；首次进入时关闭后补引导
  closeRouteMask: function () {
    if (this.data.routeClosing) return
    this.setData({ routeClosing: true })
    setTimeout(() => {
      this.setData({ showRouteMask: false, routeClosing: false })
      try {
        if (!wx.getStorageSync('guideShown')) {
          this.setData({ showGuide: true })
        }
      } catch (e) {}
    }, 250)
  },

  // F-17：浮层里点「去打卡」→ 关浮层 + 选中对应点位（首页就在当前页，直接 selectPointAt）
  onRouteGoCheckin: function (e) {
    const pointId = e.currentTarget.dataset.point
    if (!pointId) return
    if (this.data.routeClosing) return
    this.setData({ routeClosing: true })
    const points = this.data.points || []
    const index = points.findIndex(p => p._id === pointId)
    // 点位选中提前做（不等到淡出结束），再统一淡出移除浮层
    if (index >= 0) {
      this.selectPointAt(index)
      this.setData({
        center: { latitude: points[index].latitude, longitude: points[index].longitude },
        scale: 16
      })
    } else if (points.length === 0) {
      // 点位还没加载回来：先记 pending，等 loadPoints 完成后由 applyPendingPoint 消化
      app.globalData.pendingPointId = pointId
    }
    setTimeout(() => {
      this.setData({ showRouteMask: false, routeClosing: false })
    }, 200)
  },

  // F-17：浮层滚动穿透拦截
  noop: function () {},

  // F-23 探索迷雾：按点亮进度算雾浓度
  //   0 点亮 → 0.72（很浓；雾是径向的，中心区仍能看清图钉）
  //   全点亮 → 0.14（只剩一点氛围雾，等于「散尽」）
  _fogOf: function (visited, total) {
    const v = Math.max(0, Number(visited) || 0)
    const t = Math.max(0, Number(total) || 0)
    const pct = t > 0 ? Math.round(Math.min(v, t) / t * 100) : 0
    const op = t > 0 ? 0.14 + 0.58 * (1 - Math.min(v, t) / t) : 0.42
    return { pct: pct, op: Math.round(op * 100) / 100 }
  },
  // F-23：雾浓度 + 雾散文案的 setData 补丁（调用方展开合并到自己的 setData 里）
  _fogPatch: function (visited, total, lang) {
    const fog = this._fogOf(visited, total)
    const L = lang || this.data.lang
    const done = total > 0 && visited >= total
    return {
      fogOpacity: fog.op,
      fogHintText: total > 0
        ? (done ? L.index.fogDone : i18n.format(L.index.fogHint, { percent: fog.pct }))
        : ''
    }
  },

  // F-18 UI：打卡点亮动画 —— 金色波纹从地图中心扩散（1.6s 后自动收起）
  // F-23：波纹扩散时雾同步散开，1.6s 后按最新进度重新聚拢（增强「探索揭开」的观感）
  playLitRipple: function () {
    if (this.data.litRipple) return
    this.setData({ litRipple: true, fogOpacity: 0.02 })
    setTimeout(() => {
      const fog = this._fogOf(this.data.visitedCount, this.data.totalCount)
      this.setData({ litRipple: false, fogOpacity: fog.op })
    }, 1600)
  },

  // F-18 UI：打卡成功后本地即时点亮图钉（不重拉 getPoints）
  // 该点位 hasVisited 置 true → 重建 markers（金色图标）+ 点亮进度条/文案同步
  refreshLitPoint: function (pointId) {
    if (!pointId) return
    const points = this.data.points.map(p => {
      if (p._id !== pointId) return p
      if (p.hasVisited) return p // 已是点亮态（重复打卡）无需处理
      // F-47：首次在这个点位打卡成功 → 人数 +1。
      // 服务端的人数口径是「按 openid 去重」，我此前没来过这里，所以确实多了一个人；
      // 重复打卡走上面那行早退，不会把数字刷虚。
      return Object.assign({}, p, { hasVisited: true, userCount: (p.userCount || 0) + 1 })
    })
    const visitedCount = points.filter(p => p.hasVisited).length
    this.setData({
      points: points,
      markers: this.buildMarkers(points, this.data.selectedPoint ? this.data.selectedPoint._id : null),
      visitedCount: visitedCount,
      totalCount: points.length,
      litProgressText: i18n.format(this.data.lang.index.litProgress, { visited: visitedCount, total: points.length }),
      ...this._fogPatch(visitedCount, points.length)
    })
  },

  // 跳转到打卡任务页（点击底部任务提示条）
  goTask: function () {
    wx.navigateTo({ url: '/pages/task/task' })
  },

  // ===== F-07 打卡结果反馈动效 =====

  // 震动反馈（失败重一点、成功轻一点）。
  // 包 try/catch + 空 fail：低版本客户端、部分 iOS 机型不支持 vibrateShort / type 参数，
  // 直接忽略即可 —— 震动只是锦上添花，绝不能因为它报错打断打卡主流程。
  vibrate: function (type) {
    if (!wx.vibrateShort) return
    try {
      wx.vibrateShort({ type: type || 'medium', fail: () => {} })
    } catch (e) {}
  },

  // 打卡成功：整屏撒花 + 居中结果卡（徽章放大弹入）
  // F-13：加星级（stars 1~3）与隐藏咒语标记（isHidden → 双倍分 + 专属标题）
  showCelebrate: function (recognizedText, similarity, stars, isHidden, isRepeat, repeatScore) {
    const lang = this.data.lang
    // F-53：重复打卡的分数由服务端给（首次 10、重复 2），不要套用 10 分的口径，
    // 否则卡片上写 +10、排行榜只加 2，用户会以为分丢了。
    const n = isRepeat
      ? (Number(repeatScore) > 0 ? Number(repeatScore) : REPEAT_POINTS)
      : (isHidden ? CHECKIN_POINTS + HIDDEN_BONUS : CHECKIN_POINTS)
    this.setData({
      celebrate: true,
      confetti: buildConfetti(),
      celebrateTitle: isRepeat
        ? lang.index.celebrateTitleRepeat
        : (isHidden ? lang.index.celebrateTitleHidden : lang.index.celebrateTitle),
      celebrateStars: isHidden
        ? '✨ ' + '⭐'.repeat(stars || 0)
        : '⭐'.repeat(stars || 0),
      celebratePoints: i18n.format(lang.index.celebratePoints, { n: n }),
      celebrateSub: i18n.format(lang.index.celebrateSub, {
        text: recognizedText || '',
        sim: Math.round((similarity || 0) * 100)
      })
    })
    this.vibrate('medium')
    // 自动收起。庆祝层是 pointer-events:none 的，不会挡住按钮操作，收起只是让它别一直挂在屏幕上。
    clearTimeout(this._celebrateTimer)
    this._celebrateTimer = setTimeout(() => {
      this.setData({ celebrate: false })
    }, 2200)
  },

  // 打卡失败：录音按钮抖动 + 顶部提示条 + 震动
  // title/sub 由调用方给（念错 / 任务校验失败 / 网络异常 三种文案不同）
  showFailFeedback: function (title, sub) {
    this.setData({
      feedback: { title: title, sub: sub || '' },
      shake: true
    })
    this.vibrate('heavy')
    // 抖动动画 0.5s 一次，600ms 后清类，这样下次失败还能重新触发（类不摘掉动画只播一次）
    clearTimeout(this._shakeTimer)
    this._shakeTimer = setTimeout(() => {
      this.setData({ shake: false })
    }, 600)
    clearTimeout(this._feedbackTimer)
    this._feedbackTimer = setTimeout(() => {
      this.setData({ feedback: null })
    }, 2600)
  },

  // 说咒语按钮：开始录音 / 停止录音（需先登录）
  onRecordTap: function () {
    if (this.requireLogin()) return
    if (this.data.recording) {
      // 正在录音 → 停止
      recorder.stop()
      return
    }
    // 开始录音：16kHz 单声道 wav（讯飞要求 8k/16k 采样率）
    recorder.start({
      duration: 10000, // 最长 10 秒
      sampleRate: 16000,
      numberOfChannels: 1,
      format: 'wav'
    })
    // 该点位若有待完成任务，提示语里的咒语用任务里的
    const t = this.data.pendingTask
    const spell = (t && t.pointId === this.data.selectedPoint._id) ? t.spell : this.data.selectedPoint.spell
    this.setData({
      recording: true,
      tip: i18n.format(this.data.lang.index.tipRecording, { spell: spell })
    })
  },

  // 录音停止：上传云存储 → 调 voiceCheckin 识别比对
  onRecordStop: function (res) {
    const lang = this.data.lang
    this.setData({ recording: false, tip: lang.index.tipRecognizing })
    const tempFilePath = res.tempFilePath
    const cloudPath = 'voice/' + Date.now() + '-' + Math.floor(Math.random() * 1000) + '.wav'

    const point = this.data.selectedPoint
    const pending = this.data.pendingTask
    // 只有"任务的点位 == 当前打卡点位"时才带 taskId（任务必须到指定点位完成）
    const taskId = (pending && pending.pointId === point._id) ? pending._id : ''

    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: tempFilePath
    }).then(up => {
      // 上传成功 → 调用语音打卡云函数（带 taskId 时按任务里的咒语判定）
      return wx.cloud.callFunction({
        name: 'voiceCheckin',
        data: {
          fileID: up.fileID,
          pointId: point._id,
          taskId: taskId,
          // F-20 防作弊：把 checkIn 时定位到的坐标上报，云函数做 300m 距离兜底校验
          latitude: (this._loc && this._loc.latitude) || null,
          longitude: (this._loc && this._loc.longitude) || null
        }
      })
    }).then(res => {
      this.applyCheckinResult(res.result || {}, point, taskId)
    }).catch(err => {
      this.onCheckinCallError(err)
    })
  },

  // F-54：打卡结果的统一出口。
  // 语音与文字口令兜底共用这一段——两条路只是「怎么拿到文本」不同，
  // 判定、文案、动效、后续刷新必须完全一致，否则兜底就成了另一套逻辑。
  applyCheckinResult: function (r, point, taskId) {
      const lang = this.data.lang
      // 任务校验失败（任务不存在 / 状态异常 / 不属于你 / 已超时）时先兜住 msg
      if (r.code !== 0) {
        // F-20 防作弊：专用错误码映射 i18n 文案（切英文不露中文），其余仍直显服务端 msg
        const errMap = {
          no_location: lang.index.checkinNoLocation,
          too_far: lang.index.checkinTooFar,
          duplicate_today: i18n.format(lang.index.checkinTodayDone, { n: MAX_CHECKIN_PER_DAY }),
          // F-24：讯飞超时 / 断连专用文案（切英文不露服务端中文 msg）
          recognize_failed: lang.index.checkinRecognizeFailed,
          // F-36：云端没配讯飞环境变量时给一句能落地的话，别让用户反复重试
          xf_not_configured: lang.index.checkinNotConfigured,
          // F-54：识别失败再分四类。原来全挤在 recognize_failed 里，
          // 用户分不清「等会儿再试」和「找管理员」和「重录一遍」。
          xf_quota: lang.index.checkinXfQuota,
          xf_timeout: lang.index.checkinXfTimeout,
          xf_audio: lang.index.checkinXfAudio,
          xf_auth: lang.index.checkinXfAuth,
          no_audio: lang.index.checkinNoAudio
        }
        const msg = errMap[r.errCode] || r.msg || lang.index.failTitleGeneric
        this.setData({ tip: '⚠️ ' + msg })
        // F-07：这类失败也走一次反馈动效（原则：只要"这次打卡没成"，用户就该被明确告知）
        this.showFailFeedback(lang.index.failTitleGeneric, msg)
        // F-54：只有服务端明确说 canText（兜底开关已打开）才给入口。
        // 默认关着 —— 文字口令等于放宽了"必须真念出来"，不该让用户随时能绕过。
        if (r.canText) this.askTextFallback(point, taskId)
        return
      }
      if (r.matched) {
        const repeat = !!r.isRepeat
        // F-54：兜底进来的那条要自己说清楚是「文字口令」，不能冒充语音成果
        // F-55：同音放行的那条也要说清楚 —— 用户听到「我念的是综教，你怎么说是宗教」，
        //       不解释的话他会以为是咒语记错了，下次照样念，照样一头雾水。
        let okKey
        if (r.asrMode === 'text') okKey = lang.index.tipSuccessText
        else if (r.homophone) okKey = repeat ? lang.index.tipSuccessHomoRepeat : lang.index.tipSuccessHomophone
        else okKey = repeat ? lang.index.tipSuccessRepeat : lang.index.tipSuccess
        this.setData({
          tip: i18n.format(okKey, { text: r.recognizedText, sim: Math.round(r.similarity * 100) })
        })
        // F-07：整屏撒花 + 居中结果卡（+10 分）；F-13：带星级与隐藏咒语标记
        // F-53：重复打卡的卡片显示 +2 与「又来打卡了」，不冒充首次
        this.showCelebrate(r.recognizedText, r.similarity, r.stars, r.isHidden, repeat, r.repeatScore)
        console.log('打卡成功', r)
        // F-18 UI：打卡成功 → 点亮地图动画（金色波纹 + 进度条跳动）+
        //          本地即时把该点位图钉刷成金色（不用等下次拉 getPoints）
        // F-53：重复打卡不再放「点亮」动效 —— 这个点位本来就已经亮了，
        //       再放一次波纹会让人以为又点亮了一个新点。
        if (!repeat) {
          this.playLitRipple()
          this.refreshLitPoint(point._id)
        }
        // F-17：剧本任务线推进/完成 → 完成时弹窗庆祝（+50 分）
        if (r.routeProgress && r.routeProgress.completed) {
          setTimeout(() => this.showRouteComplete(r.routeProgress), 2600)
        }
        // 打卡成功 → 问要不要拍一张打卡照片
        if (r.recordId) {
          setTimeout(() => this.askPhoto(r.recordId), 2200)
        }
        // 任务打卡成功 → 刷新待完成任务（该任务已变成已完成）
        if (taskId) this.loadPendingTask()
        // 顺便查一下有没有新解锁的成就徽章（F-04）；失败静默，不影响打卡结果
        this.checkNewBadges()
        // 我刚打卡成功 → 刷新头像墙，让「我」立刻出现在名单里
        if (point && this.data.selectedPoint && this.data.selectedPoint._id === point._id) {
          this.loadPointUsers(point._id)
        }
      } else {
        // F-07：按钮抖动 + 上方提示条。
        // 「没听清」（识别结果为空）与「念错了」给两套文案 —— 前者要用户靠近麦克风重念，
        // 后者要用户看清楚咒语，混成一句用户不知道该改什么。
        // 云函数在识别为空时返回 noSpeech:true（文档 3.13）；`!heard` 是兼容旧云函数的兜底。
        const heard = String(r.recognizedText == null ? '' : r.recognizedText).trim()
        if (r.noSpeech || !heard) {
          this.setData({ tip: lang.index.tipNoSpeech })
          this.showFailFeedback(lang.index.failTitleNoHear, lang.index.failNoHear)
        } else {
          this.setData({ tip: i18n.format(lang.index.tipMismatch, { text: heard }) })
          this.showFailFeedback(lang.index.failTitle, i18n.format(lang.index.failSub, { text: heard }))
        }
      }
  },

  // 云函数调用本身失败（网络 / 函数不存在 / 未部署）：
  // 与「云函数返回 code!==0」分开，前者根本拿不到业务错误码
  onCheckinCallError: function (err) {
    console.error('打卡失败：', err)
    const lang = this.data.lang
    const msg = i18n.format(lang.index.errCheckin, { msg: err.errMsg || '请检查 voiceCheckin 云函数' })
    this.setData({ tip: msg })
    this.showFailFeedback(lang.index.failTitleGeneric, msg)
  },

  // F-54：文字口令兜底。用 showModal 的 editable 输入，不额外做一套面板 ——
  // 兜底是应急路径，不该在首页常驻一个输入框
  askTextFallback: function (point, taskId) {
    const lang = this.data.lang
    wx.showModal({
      title: lang.index.fallbackTitle,
      editable: true,
      placeholderText: lang.index.fallbackPlaceholder,
      confirmText: lang.index.fallbackConfirm,
      cancelText: lang.common.cancel,
      success: res => {
        if (!res.confirm) return
        const text = String(res.content || '').trim()
        if (!text) {
          wx.showToast({ title: lang.index.fallbackEmpty, icon: 'none' })
          return
        }
        this.submitTextCheckin(point, taskId, text)
      }
    })
  },

  // 文字口令打卡：不带 fileID，只带 text；定位仍然要带，防作弊不能因为换了输入方式就免检
  submitTextCheckin: function (point, taskId, text) {
    const lang = this.data.lang
    wx.showLoading({ title: lang.index.fallbackLoading, mask: true })
    wx.cloud.callFunction({
      name: 'voiceCheckin',
      data: {
        pointId: point._id,
        taskId: taskId || '',
        text: text,
        latitude: (this._loc && this._loc.latitude) || null,
        longitude: (this._loc && this._loc.longitude) || null
      }
    }).then(res => {
      wx.hideLoading()
      this.applyCheckinResult(res.result || {}, point, taskId)
    }).catch(err => {
      wx.hideLoading()
      console.error('文字口令打卡失败：', err)
      wx.showToast({ title: lang.index.fallbackFail, icon: 'none' })
    })
  },

  // F-17：剧本线路完成庆祝弹窗（与徽章弹窗同一套视觉，复用 showModal）
  showRouteComplete: function (routeProgress) {
    const lang = this.data.lang.index
    const name = app.globalData.language === 'en' ? (routeProgress.nameEn || '') : (routeProgress.name || '')
    wx.showModal({
      title: i18n.format(lang.completeTitle),
      content: i18n.format(lang.completeSub, { name: name, n: ROUTE_BONUS }),
      showCancel: false,
      confirmText: lang.ok
    })
  },

  // F-04：打卡成功后查一次有没有新解锁的成就徽章，有就弹窗告知
  // ⚠️ 徽章判定放在独立云函数里（不在 voiceCheckin 里同步做），就是为了不拖慢打卡主流程 ——
  //    这里也是「异步、失败静默」：徽章查不到最多不提示，绝不能因此让一次成功的打卡显示成失败。
  checkNewBadges: function () {
    wx.cloud.callFunction({
      name: 'getBadges'
    }).then(res => {
      const r = res.result || {}
      const ids = r.newBadges || []
      if (r.code !== 0 || ids.length === 0) return
      const lang = this.data.lang.badges
      // 徽章名称要从语言包里取，多个之间用顿号（英文用逗号）
      const sep = app.globalData.language === 'en' ? ', ' : '、'
      const names = ids.map(id => lang[id] || id).join(sep)
      wx.showModal({
        title: lang.newTitle,
        content: i18n.format(lang.newContent, { names: names }),
        showCancel: false,
        confirmText: lang.gotIt
      })
    }).catch(err => {
      console.error('查询新徽章失败（不影响本次打卡）：', err)
    })
  },

  // 右上角「...」菜单 → 转发给朋友：分享首页（带我的邀请码）
  onShareAppMessage: function () {
    const user = app.globalData.userInfo
    const invite = (user && user.inviteCode) || ''
    const title = (app.globalData.language === 'en' ? i18n.en : i18n.zh).common.shareHome
    return {
      title: title,
      path: '/pages/index/index' + (invite ? '?invite=' + invite : '')
    }
  },

  // 右上角「...」菜单 → 分享到朋友圈
  onShareTimeline: function () {
    const user = app.globalData.userInfo
    const invite = (user && user.inviteCode) || ''
    const title = (app.globalData.language === 'en' ? i18n.en : i18n.zh).common.shareHome
    return {
      title: title,
      query: invite ? 'invite=' + invite : 'from=timeline'
    }
  },

  // ===== 欢迎引导浮层 =====
  onGuideChange(e) {
    this.setData({ guideIndex: e.detail.current })
  },
  // 点圆点直接跳到某页（比只能「下一步」快，三页看完的人也能回头再看一遍）
  onGuideDotTap(e) {
    const i = Number(e.currentTarget.dataset.i)
    if (!isNaN(i)) this.setData({ guideIndex: i })
  },
  onGuideNext() {
    if (this.data.guideIndex < 2) {
      this.setData({ guideIndex: this.data.guideIndex + 1 })
    } else {
      this.closeGuide()
    }
  },
  closeGuide() {
    try { wx.setStorageSync('guideShown', true) } catch (e) {}
    this.setData({ showGuide: false, guideIndex: 0 })
  },

  // 欢迎屏「开启打卡之旅」按钮：收起欢迎屏 → 弹出剧本任务浮层（F-17），
  // 玩家手动关闭后再进引导/地图（引导逻辑挪到 closeRouteMask 里触发）
  onEnterTap() {
    this.setData({ showWelcome: false })
    this.openRouteMask()
  },

  // 打卡照片：问要不要拍一张
  askPhoto(recordId) {
    const lang = this.data.lang
    wx.showActionSheet({
      itemList: [lang.index.askPhotoTake, lang.index.askPhotoSkip],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.takePhoto(recordId)
        }
      }
    })
  },

  // 拍照并上传
  async takePhoto(recordId) {
    const lang = this.data.lang
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['camera'],
        sizeType: ['compressed']
      })
      const tempFilePath = res.tempFiles[0].tempFilePath

      wx.showLoading({ title: lang.index.uploading })

      // 上传到云存储
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath: 'checkin-photos/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg',
        filePath: tempFilePath
      })

      // 图片内容安全检测
      const mr = await wx.cloud.callFunction({
        name: 'moderation',
        data: { type: 'image', fileID: uploadRes.fileID }
      })
      if (mr.result && mr.result.code !== 0) {
        wx.hideLoading()
        wx.showToast({ title: mr.result.msg || this.data.lang.index.photoRejected, icon: 'none' })
        return
      }

      // 更新到记录
      await wx.cloud.callFunction({
        name: 'updateRecordPhoto',
        data: { recordId, photoFileID: uploadRes.fileID }
      })

      wx.hideLoading()
      wx.showToast({ title: lang.index.photoSaved, icon: 'success' })
    } catch (e) {
      wx.hideLoading()
      console.error('拍照失败：', e)
      // 用户取消了不提示
    }
  }
})