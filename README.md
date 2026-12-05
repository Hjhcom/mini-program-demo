# 依声游理 · 校园声控打卡小程序

> **把校园地图做成一张「会发声」的游戏地图** —— 走到打卡点、念出点位咒语，图钉点亮一格；集齐所有点位，整张地图被点亮。

微信小程序 + 微信云开发（CloudBase）实现的**声控（语音口令）校园打卡游戏**，面向北京理工大学良乡校区，以「延安根、军工魂」校史话术作为点位咒语（如 `明德精工`、`我爱文萃`、`延安根军工魂`）。

- 主色 `#4A90D9`（清新蓝）+ 北理工校徽 / 1940 水印
- TabBar：**首页 · 打卡广场 · 任务动态 · 我的**
- 28 个页面 · 38 个云函数 · 19 张云数据库集合 · 中英双语 962 条文案

---

## 一、功能一览

| 模块 | 能力 |
|---|---|
| **声控打卡** | 录音上传 → 讯飞语音听写 → 与点位咒语做归一化相似度比对（编辑距离 ≥ 0.8，或互为包含且较短一方 ≥ 2 字）→ 写打卡记录、加分、点亮图钉 |
| **星级评价** | 相似度 ≥0.9 三星 / ≥0.7 两星 / 其余一星，给玩家「念得好不好」的即时反馈 |
| **隐藏咒语** | 每个点位可藏一条隐藏咒语（明文只在服务端），念对额外 +10 分（双倍），线索以 `hiddenClue` 形式给出 |
| **防作弊（服务端）** | ① 定位必须到达点位 **300 米**内（haversine，先于讯飞调用拦截）② 同日同点位**限 3 次**（首次全额分，第 2、3 次算重复打卡各 +2；任务打卡豁免）③ `dayKey` 按 **UTC+8** 自然日切日 ④ 成功记录用确定性 `_id` 兜住并发/重试，不会双写双计分 |
| **地图点亮 / 探索迷雾** | 已打卡点位金色图钉；未点亮区域覆一层「中心透明、四周渐浓」的雾，点亮进度越高雾越薄，打卡瞬间波纹扩散 + 雾散开 |
| **剧本任务线** | 四幕校史剧情《精工之魂》按顺序推进，完成整条线路 +50 分（`route_progress` 记录进度） |
| **任务系统** | 玩家互相指派打卡任务：完成 +20，发布被完成 +5，首页底部常驻任务提示条 |
| **打卡广场** | 单列信息流（图文打卡动态）、点赞、评论与回复 / `@`（被回复者收订阅消息）、「去这里」跳地图定位 |
| **任务动态** | 点赞 / 评论 / 好友 / 回复 / 好友申请 / 任务六类通知；未读三重标记（左侧色条 + 纯白底 + 红点）、游标分页、点通知**自动翻页并滚动定位**到对应动态或点位、右上角「+」快捷菜单（组队 / 发动态 / 加好友 / 免打扰）、骨架屏 |
| **好友申请制** | 陌生人从广场点开头像即可**发申请**，对方在任务动态里一键同意，不必面对面交换邀请码；互相申请自动合并，每日上限 20 条；仍保留邀请码/分享卡片直加 |
| **内容治理** | 自建点位先「待审核」（`status: pending`，只有创建者自己能看到，地图面板标「审核中」），管理员在 `pages/admin` 一键通过/驳回；举报按对象聚合，可「恢复可见」纠正误报——原来只有阈值自动隐藏，误伤了没有任何恢复途径 |
| **声控容灾** | 识别失败按原因分四类（额度 / 格式 / 鉴权 / 超时）给不同建议；第三方服务不可用时可开 `ASR_FALLBACK=1` 走文字口令兜底，兜底记录写 `asrMode: text` 可审计，默认关闭 |
| **跨用户主页** | 排行榜与点位头像墙的头像可点进他人主页（服务端下发随机 `uid` 句柄，openid 全程不出前端），并可当场发好友申请 |
| **排行 & 徽章 & PK** | 积分榜 TOP10（连击奖励 min(n,5)×5 封顶）、成就徽章、好友 PK |
| **数据大屏** | 小程序内置 `pages/dashboard`：今日/累计打卡、活跃玩家、点亮进度、点位热度、实时打卡流、排行榜、剧本完成率环形；30s 自动刷新。另附网页版 `dashboard/index.html`（GitHub Pages，投影/答辩备用） |
| **体验层** | 中英双语（962 键，0 硬编码）、暗色模式、大字体、新手引导（三页玩法介绍 swiper，圆点可点、可跳过）、打卡点亮动画、校徽启动页 |

---

## 二、技术栈

| 层 | 技术 |
|---|---|
| 前端 | 微信小程序原生框架（WXML / WXSS / JS），无第三方 UI 库；仅一个自研组件 `components/plus-menu`（任务动态右上角下拉） |
| 后端 | 微信云开发（CloudBase）：云函数（Node.js 16）+ 云数据库（文档型）+ 云存储 |
| 语音 | 讯飞开放平台「语音听写」WebSocket 流式接口（16k 裸 PCM/WAV） |
| 地图 | 微信 `<map>` 组件（gcj02）+ 腾讯地图底图 |
| 工具链 | Node.js 本地测试（纯 node 脚本，零依赖）、`tools/*.js` 自研校验器 |

后端 **38 个云函数**按功能内聚拆分，公共判定逻辑抽成 `lib/` 纯函数（不依赖 `wx-server-sdk`），因此可在本地直接单测。

**视觉层用一套设计变量管主题**：`app.wxss` 在 `page` 上定义 `--brand` / `--bg` / `--card` / `--text` / `--text-2` / `--text-3` / `--line` / `--danger` / `--warn` 等 11 个变量，`.page.dark` 只重定义同一组值，页面样式全部通过 `var(--x)` 取色（共 456 处），不写死色值。字号统一为 `calc(Nrpx * var(--fs))`，`.font-lg` / `.font-xl` 只调 `--fs` 系数（1.12 / 1.25），全站正文一起放大。导航栏与 tabBar 是原生组件、不吃 WXSS，由 `app.js` 的 `applyNavBar()` / `applyTabBar()` 在切换主题与各页 `onShow` 时同步，深色下不会出现「蓝导航—黑页面—白 tabBar」的断层。新增页面只要用变量取色，深色模式自动生效。**交互反馈也统一走一个类**：134 个可点元素（75 个 view + 59 个 button）挂 `hover-class="tap-active"`，样式用透明度而非背景色（渐变按钮改底色看不见），浅色 0.7、深色 0.55；`hover-start-time` 放到 80ms，避免滑动列表时整列闪高亮。

---

## 三、系统架构

```mermaid
flowchart TB
  subgraph CLIENT["微信小程序端（code/code）"]
    direction TB
    P1["pages/index · 首页地图 + 录音打卡 + 点亮进度 + 探索迷雾"]
    P2["pages/nearby · 打卡广场：信息流 + 评论回复/@ + 去这里"]
    P3["pages/notifications · 任务动态：六类通知 + 未读标记 + 定位跳转"]
    P4["pages/mine / ranking / badges / pk · 个人中心"]
    P5["pages/dashboard · 数据大屏"]
    P6["pages/route-detail / task / task-create · 剧本与任务"]
    U["utils/ · i18n（962 键中英）· geo（距离/附近）· spell（咒语归一化）· search（关键词）"]
  end

  subgraph CLOUD["微信云开发 · cloud1-d2gled32od1bdcb02"]
    direction TB
    F1["voiceCheckin · 声控打卡核心"]
    F2["getPoints / getPointDetail / getNearby / getPointUsers / createPoint / reportPoint · 点位域"]
    F3["getRanking / getBadges / userProfile · 成长域"]
    F4["getRoutes / acceptTask / createTask / listTasks · 剧本与任务域"]
    F5["publishFeed / likeFeed / addComment / getComments / likeComment / deleteComment / getNotifications / friends · 互域"]
    F6["getDashboardData / getHeatmap · 聚合与大屏"]
    F7["login / sendCode / moderation / cleanVoice / sendDailyReminder / updateRecordPhoto / deleteRecord · 支撑域"]
    LIB["lib/ · match（相似度）· geo+guard（防作弊）· points（积分）· badges（徽章）· validate（点位校验）· clean（清理）· idempotency（幂等键）· audio（讯飞音频）"]
  end

  subgraph EXT["外部服务"]
    XF["讯飞语音听写 WebSocket"]
    MAP["腾讯地图底图"]
  end

  DB[("云数据库 19 集合<br/>points / records / users / comments<br/>notifications / tasks / routes / route_progress<br/>friends / friend_requests / favorites / redemptions / makeup_days<br/>teams / team_members / user_items<br/>user_badges / reports / sms_codes")]
  CS[("云存储<br/>录音文件 · 打卡照片 · 头像")]

  P1 -->|"cloud.callFunction<br/>fileID + 经纬度"| F1
  P2 -->|"分页拉取/点赞/评论"| F5
  P3 --> F5
  P5 -->|"原生调用，零跨域"| F6
  P6 --> F4
  F1 -->|"16k 语音流"| XF
  XF -->|"识别文本"| F1
  F1 -->|"相似度/星级判定"| LIB
  F1 -->|"定位 300m + 同日限次"| LIB
  F1 -->|"写 records / 加分 / 点亮"| DB
  F1 -->|"读录音"| CS
  F2 --> DB
  F3 --> DB
  F4 --> DB
  F5 --> DB
  F6 --> DB
  P1 -->|"底图渲染"| MAP
```

### 打卡一次发生了什么

```mermaid
sequenceDiagram
    autonumber
    participant U as 用户
    participant MP as 小程序（首页）
    participant F as voiceCheckin 云函数
    participant XF as 讯飞听写
    participant DB as 云数据库

    U->>MP: 站在点位附近，点「念出咒语」
    MP->>MP: RecorderManager 录音 + 取当前定位（gcj02）
    MP->>MP: 上传录音到云存储，得 fileID
    MP->>F: callFunction(fileID, latitude, longitude, pointId, taskId?)
    F->>F: 防作弊① judgeDistance：无定位→no_location；>300m→too_far<br/>（在校验阶段就拦下，省一次讯飞调用）
    F->>F: 防作弊② judgeDuplicate：同日同点位已满 3 次→duplicate_today；第 2、3 次标 repeat 打折
    F->>XF: WebSocket 推送 16k 音频流
    XF-->>F: 识别文本
    F->>F: matchSpell：归一化→编辑距离相似度≥0.8，或互为包含（较短≥2 字）
    alt 主咒语未命中且点位有隐藏咒语
        F->>F: 再比一次 hiddenSpell（命中则 isHidden=true，双倍积分）
    end
    F->>DB: 写 records（matched / similarity / stars / dayKey）
    F->>DB: 加分、点亮统计、推进剧本线路
    F-->>MP: { code:0, matched, stars, points, routeAdvance }
    MP->>MP: 金色波纹扩散 + 探索迷雾散开 + 图钉变金色 + 进度条前进
```

---

## 四、目录结构

```
mini-program-demo/
├── code/code/                  # 小程序工程（用微信开发者工具导入这一层）
│   ├── app.js / app.json / app.wxss
│   ├── pages/                  # 27 个页面
│   │   ├── splash/             # 校徽启动页
│   │   ├── index/              # 首页：地图 / 录音打卡 / 点亮进度 / 探索迷雾 / 新手引导
│   │   ├── nearby/             # 打卡广场（tabBar）
│   │   ├── notifications/      # 任务动态（tabBar）
│   │   ├── mine/               # 我的（tabBar，含数据大屏入口）
│   │   ├── dashboard/          # 数据大屏
│   │   ├── ranking/ badges/ pk/
│   │   ├── route-detail/ task/ task-create/
│   │   ├── point-create/ point-list/ point-detail/
│   │   ├── records/ profile/ user-profile/ feed-publish/
│   │   └── login/ settings/ about/ agreement/
│   ├── utils/                  # i18n.js / geo.js / spell.js / locfail.js（定位失败归因）
│   ├── components/plus-menu/   # 任务动态右上角下拉菜单（唯一自研组件）
│   ├── images/                 # 校徽、背景、tabBar 图标
│   └── cloudfunctions/         # 38 个云函数（每个含 package.json + index.js）
│       └── */lib/              # 公共纯函数（可本地单测）
├── dashboard/index.html        # 网页版数据大屏（GitHub Pages 备用）
├── tools/                      # 本地质量保障脚本（零依赖）
│   ├── test-all.js             # 一键跑全部单测
│   ├── test-voice-match.js     # 咒语归一化/相似度/匹配/星级
│   ├── test-points.js          # 积分与连击封顶
│   ├── test-badges.js          # 徽章与连续天数
│   ├── test-point-create.js    # 点位参数校验
│   ├── test-clean-voice.js     # 录音过期清理与分片
│   ├── test-geo.js             # 前端距离/附近筛选
│   ├── test-guard.js           # 防作弊 300m 边界 / UTC+8 dayKey / 任务豁免
│   ├── test-idempotency.js     # 打卡幂等键 ck_openid_point_dayKey
│   ├── test-voice-audio.js     # 讯飞 WAV 剥头 / 1280B 分片 / 自适应超时
│   ├── test-invite.js          # 邀请码时序（未登录不吞码 / 登录后补绑）
│   ├── test-poster.js          # 海报 canvas 绘制点位 / 字号自适应 / 低版本兼容
│   ├── test-search.js          # 搜索归一化 / 分词 / 跨字段 AND / 高亮切片 / 分页偏移
│   ├── test-favorite.js        # 收藏 _id 幂等 / 失效点位过滤 / 出参白名单 / 分页边界
│   ├── test-shop.js            # 商城余额口径 / 补签日期边界 / 兑换幂等 / 两份积分规则同源
│   ├── test-team.js            # 组队邀请码字符集 / 成员 _id 幂等 / 队长继任 / 今日判定
│   ├── test-secret-guard.js    # 凭证读环境变量 / 讯飞签名格式 / 全仓明文密钥扫描
│   ├── test-sec.js             # 内容安全闸门降级策略 + 四份 sec.js 拷贝一致性
│   ├── test-feed.js            # 广场信息流失败态 / 游标分页去重 / onShow 不重拉 / 连点保护
│   ├── test-report.js          # 动态举报确定性 _id 与阈值边界
│   ├── test-notifications.js   # 任务动态分页去重 / 未读口径 / 定位跳转 / 免打扰
│   ├── test-task.js            # 任务链路：自定义咒语 / 完成通知 / 地图人数
│   ├── test-friend-request.js  # 好友申请：互申合并 / 每日上限 / 代收防护 / 关系五态
│   ├── test-voice-fallback.js  # 识别失败归因 + 文字口令兜底（默认关、有标记、入口受服务端控制）
│   ├── test-admin.js           # 点位审核 / 举报复核 / uid 句柄：链路必须首尾相接
│   ├── test-location.js        # 定位失败归因：四类原因不串味 / 入口重置 / 防回退守卫
│   ├── test-avatar.js          # 头像与照片：返回「别人的」头像必须服务端换链接，禁止直传 fileID
│   ├── test-repeat-checkin.js  # 同日重复打卡：限次/打折/幂等 seq/榜单分桶/徽章不灌水
│   ├── test-marker-tap.js      # 图钉点击：热区/浮层穿透/同点短路/震动与越界兜底
│   ├── preview-poster.js       # 把海报绘制录成 SVG，电脑上即可看真机效果
│   ├── check-i18n.js           # 中英键一致性 + 页面硬编码扫描
│   ├── check-json.js           # 全部 json 合法性
│   ├── check-require.js        # 云函数 require 路径可达性
│   ├── check-sync.js           # 前后端咒语归一化逐字同步
│   └── .preview/               # preview-poster.js 的输出目录（不提交）
├── preview/                    # 静态 HTML 预览页（任务动态 / 「+」菜单 / 任务链路 / 好友申请 / tab 改名 / 三页引导）
├── PROJECT_LOG.md              # 项目日志（唯一日志，F-01 ~ F-56，按时间正序 + 目录）
└── README.md
```

---

## 五、云函数清单（37 个）

| 域 | 云函数 | 职责 |
|---|---|---|
| **打卡核心** | `voiceCheckin` | 声控判定主流程：防作弊 → 讯飞识别 → 咒语匹配（含隐藏咒语）→ 写记录/加分/点亮/推进剧本；同日同点限 3 次（第 2、3 次标 `repeat` 打折计分）；任务打卡成功给任务发布者写一条通知 |
| | `cleanVoice` | 清理过期录音（分批 deleteFile） |
| **点位** | `getPoints` / `getPointDetail` / `getNearby` / `getPointUsers` | 点位列表（剥掉隐藏咒语明文，附带打卡人数 `userCount`）、详情、附近、玩家列表 |
| | `createPoint` | 玩家自建点位（名称/咒语/半径/坐标校验 + 数量上限） |
| | `deletePoint` | 删除自己创建的点位（归属校验 + 有打卡记录则拒删 + 清理收藏） |
| | `reportPoint` | 举报违规点位 |
| **成长** | `getRanking` | 积分榜聚合 + 连击奖励；首次 10 分与重复打卡 2 分分开统计，重复不计点位热度 |
| | `getBadges` | 徽章达成与连续打卡统计 |
| | `userProfile` / `updateRecordPhoto` / `deleteRecord` | 个人资料（返回与我的关系五态：自己/好友/已发申请/收到申请/陌生人）、打卡照片更新、删除记录 |
| **剧本/任务** | `getRoutes` | 剧本线路 + 我的进度 |
| | `acceptTask` / `createTask` / `listTasks` | 任务指派、发布（可用自定义咒语，走与自建点位同一套 2~8 字校验 + 内容安全）、列表 |
| **互动** | `publishFeed` / `likeFeed` | 打卡广场发布、点赞 |
| | `addComment` / `getComments` / `likeComment` / `deleteComment` | 评论、回复/@、评论点赞与删除 |
| | `getNotifications` | 任务动态：游标分页、六类通知、未读统计、单条已读/删除（共用 `action`） |
| | `friends` | 好友：邀请码直加、发申请 / 同意 / 拒绝（互申自动合并、每日 20 条上限）、好友列表；申请支持 `recordId` 或 `uid` 两种句柄 |
| **治理** | `admin` | 点位审核（`listPending` / `reviewPoint`）、举报复核（`listReports` / `resolveReport`，可恢复误报）；`ADMIN_OPENIDS` 鉴权，未配置时拒绝服务并在日志打出调用者 openid |
| **收藏/商城** | `favorite` | 点位收藏：状态查询 / 收藏切换 / 我的收藏列表（固定 `_id` 幂等） |
| | `shop` | 积分商城：余额实时算 / 兑换补签卡 / 补签扣卡 / 称号购买与装备（`requestId` 幂等） |
| **组队** | `team` | 组队打卡：建队 / 邀请码加入 / 队伍详情 / 退出与队长转移 |
| **聚合** | `getDashboardData` | 数据大屏一次性聚合（逐段容错，单段失败不影响其它指标） |
| | `getHeatmap` | 点位热度（当前前端无调用入口，保留备用） |
| **支撑** | `login` / `sendCode` | 登录与会话、短信验证码 |
| | `moderation` | 内容安全检测 |
| | `sendDailyReminder` | 每日打卡提醒（订阅消息） |

> 部署提示：新建云函数必须带 `package.json`（`wx-server-sdk` 依赖），右键选「上传并部署：云端安装依赖」，否则云端报 `Cannot find module 'wx-server-sdk'`。批量部署时若报 `当前函数处于Updating状态`，等 1~5 分钟重试即可。
> 改过 `config.json`（内容安全 `msgSecCheck` 权限声明）的函数，必须**连 config.json 一起上传**——只传 index.js 会保留云端旧配置，调用 `security.msgSecCheck` 直接报无权限。目前声明该权限的有 5 个：`createPoint`、`createTask`、`publishFeed`、`addComment`、`moderation`。
>
> **F-54 新增两个可选环境变量**（都在云开发控制台 → 云函数 → 配置 → 环境变量）：
> - `admin` 函数的 `ADMIN_OPENIDS`（逗号分隔）：不配就整页显示「未配置管理员」。不知道自己的 openid？进一次 `pages/admin`，云函数日志里会打出「当前调用者 openid = …」，复制进环境变量即可。
> - `voiceCheckin` 的 `ASR_FALLBACK=1`：第三方语音服务不可用时的文字口令兜底。**默认关**，只在演示/答辩临时打开；打开后每条兜底记录都写 `asrMode: 'text'`，可随时查有多少条是降级进来的。
>
> **F-55 部署注意（`voiceCheckin`）**：`package.json` 新增了 `pinyin-pro`（同音字放行），
> 重传时**必须选「上传并部署：云端安装依赖」**。若选了「所有文件」而本地没有 `node_modules`，
> `require('pinyin-pro')` 会失败 —— 打卡不会崩（有 `try/catch` 兜底，退回纯字面判定），
> 但「宗/综」这类同音字容错不生效，云函数日志里会有 `pinyin-pro 未安装` 的 warn。
> 应急关闭这层能力：环境变量 `PINYIN_OFF=1`。

---

## 六、云数据库集合（19 张）

| 集合 | 内容 |
|---|---|
| `points` | 打卡点位（名称、咒语、隐藏咒语/线索、经纬度、半径、创建者） |
| `records` | 打卡记录（openid、pointId、matched、similarity、stars、dayKey、照片） |
| `users` | 用户（昵称、头像、邀请码、积分、性别/地区） |
| `comments` | 动态评论（含 `replyTo` 回复链） |
| `notifications` | 通知（like / comment / friend / friendRequest / reply / task / taskAccepted） |
| `tasks` | 打卡任务（指派/发布/完成状态、自定义咒语） |
| `routes` | 剧本线路（四幕步骤、奖励） |
| `route_progress` | 玩家线路进度（`currentIndex` / `completed`） |
| `friends` | 好友关系（关系唯一真源，`_id` = `fr_<小openid>_<大openid>` 保证双向一条） |
| `friend_requests` | 好友申请（from/to openid、状态 pending/accepted/rejected，`_id` 随机以便下发当前端当按钮句柄而不泄露 openid） |
| `favorites` | 点位收藏（openid + pointId + 收藏时间，`_id` 为确定性拼接） |
| `redemptions` | 兑换流水（`_id` = 前端 `requestId`，撞车即视为重复提交） |
| `makeup_days` | 补签日（openid + dayKey，一天一条，参与连续天数计算） |
| `user_items` | 称号拥有关系（`_id` = `ui_<openid>_<itemId>`，一人一称号一条）；<br/>装备状态存 `users.title`，排行榜与组队榜直接读 |
| `teams` | 队伍（队名 + 6 位邀请码 + 队长 openid） |
| `team_members` | 队员关系（`_id` = `tmem_<teamId>_<openid>`，一人一队） |
| `user_badges` | 已获得的徽章 |
| `reports` | 点位举报 |
| `sms_codes` | 短信验证码 |

> `routes`、`route_progress`、`favorites`、`redemptions`、`makeup_days`、`teams`、`team_members`、`user_items`、`friend_requests` 不会自动创建，需在云开发控制台手动新建集合，否则首次调用报 `-502005`（相关页面会提示「集合未创建」）。`friend_requests` 权限建议设为「所有用户不可读写」，只经云函数访问。

---

## 七、本地运行

1. **导入工程**：微信开发者工具 → 导入项目 → 目录选 `code/code`（不是仓库根）
2. **填 AppID**：`project.config.json` 换成自己的小程序 AppID
3. **选云环境**：`app.js` 中 `cloud.init({ env: 'cloud1-d2gled32od1bdcb02' })` 换成自己的环境 ID
4. **建集合**：控制台按上表创建 19 个集合（初始可用空集合）
5. **部署云函数**：`cloudfunctions/` 下每个目录右键「上传并部署：云端安装依赖」
6. **配置讯飞凭证（必做，只走环境变量）**：云开发控制台 → 云函数 → `voiceCheckin` → 配置 → 环境变量，新增三个键：

   | 变量名 | 值 |
   |---|---|
   | `XF_APPID` | 讯飞控制台「我的应用 → 接口认证信息」里的 AppID |
   | `XF_API_KEY` | 同上 APIKey |
   | `XF_API_SECRET` | 同上 APISecret |

   代码里**不留任何默认值**。没配对时打卡会直接返回 `xf_not_configured`，前端提示「语音识别服务还没配置好」，而不是让用户反复重试。
   > 为什么不留默认值：明文密钥只要提交过一次就进了 git 历史，删代码擦不掉，只能去讯飞控制台吊销重办。`tools/test-secret-guard.js` 会扫全仓，谁再贴一次密钥，测试立刻红。
7. **跑本地校验**（仓库根，纯 node，无需 `npm install`）：

```bash
node tools/test-all.js        # 31 个测试脚本、1809 条断言（末行为自动汇总）
node tools/check-i18n.js      # 中英 962 键一致性 + 硬编码扫描
node tools/check-json.js      # 全部 json 合法性
node tools/check-require.js   # 云函数 require 路径
node tools/check-sync.js      # 前后端归一化规则逐字一致
```

---

## 八、质量保障

- **纯函数单测 1809 条断言**：咒语判定、积分/连击、徽章、点位校验、录音清理、前端距离、防作弊边界、打卡幂等键、讯飞 WAV 剥头与分片、分享邀请码绑定时序、海报绘制点位与字号自适应、搜索归一化与跨字段匹配、收藏 `_id` 幂等与出参白名单、商城余额与补签日期边界、称号 `_id` 幂等与装备校验、组队邀请码字符集与队长继任、讯飞签名格式与全仓密钥扫描、内容安全闸门的降级策略与四份拷贝一致性、广场信息流失败态/游标分页去重/onShow 不重拉/连点保护、动态举报的确定性 `_id` 与阈值边界、任务动态的分页去重与未读口径、任务链路（自定义咒语校验、完成通知、地图人数去重）、好友申请（互申自动合并、每日上限、代收防护、关系五态）、定位失败归因（后台未声明/用户没同意/系统关闭/授权拒绝四类不串味）、头像与照片的临时链接归属（禁止把 cloud:// 直传前端）、同日重复打卡的限次与打折计分、地图图钉点击（热区/浮层穿透/越界兜底）、识别失败四类归因与文字口令兜底的开关默认值、点位审核与举报复核的鉴权与首尾相接（pending → 过滤 → 通过；uid → 主页 → 加好友）、同音字放行（宗/综 读音一致即通过、读音不同仍拦、拼音库装不上退回原判定）、选图失败归因（主动取消静默 / 后台没声明 / 权限被拒三类不串味）、删除自建点位的三道闸（身份只认服务端 OPENID / 官方点位不可删 / 有人打过卡不可删），全部 `node` 直跑，零框架依赖，答辩现场可当场演示
- **边界值钉死**：`299.9m 通过 / 300.1m 拒绝`、`UTC 16:30 → 北京次日` 跨日、`isFinite(null)` 缺陷（空定位不能伪装成赤道坐标）都已被测试覆盖
- **一致性校验器**：i18n 中英键、前后端咒语归一化规则、云函数依赖路径、json 合法性、明文密钥扫描，五条自动化闸门
- **云端双保险**：前端 inRange 只是"提示"，真正的判定在云函数（前端参数可被改）

---

## 九、迭代日志

完整迭代过程（F-01 ~ F-56，2026-09-27 ~ 2026-12-05 共 49 条记录，含上线前风险清单）见 [`PROJECT_LOG.md`](./PROJECT_LOG.md)。所有日志已合并为这一个文件，不再拆分子目录。

网页版数据大屏：`https://hjhcom.github.io/mini-program-demo/dashboard/index.html`（需腾讯云 HTTP 网关跨域放通才能读实时数据，否则展示演示数据；答辩建议用小程序内置大屏页）。
