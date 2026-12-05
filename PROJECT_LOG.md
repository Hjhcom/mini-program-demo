# 项目日志（Project Log）

> 本文件是项目**唯一的日志**：原先散在 `PROJECT-LOG/2026-10-26.md` 与工作记录里的内容已全部并入，按时间重排。
> 记录范围 2026-09-27 ~ 2026-12-05，共 49 条；功能编号 F-01~F-56 对应 README「后续计划」。

## 目录

> 单一条目按时间正序；`F-xx` 为功能编号，与 README 的待办清单一一对应。

**2026-09**（2 条）

- 09-27 · 初始化仓库与小程序基础工程
- 09-28 · 登录界面与 login 云函数

**2026-10**（8 条）

- 10-12 · 底部 tabBar 与「我的」页
- 10-14 · 打卡任务系统（F-01）
- 10-15 · 连续打卡与成就徽章（F-04）
- 10-16 · 用户自建打卡点与举报（F-05）
- 10-17 · F-07~F-12 收尾（动效/地图/点位列表/分享/录音清理/关于页）
- 10-26 · tabBar 图标尺寸统一
- 10-26 · 四 tab 校园插画背景统一
- 10-26 · 补记：热力图 / 点位详情 / 图钉 / 排行榜时间筛选

**2026-11**（7 条）

- 11-01 · F-19 消息页升级
- 11-01 · F-20 防作弊 + i18n 硬编码清零
- 11-01 · F-21 评论回复 + 数据大屏
- 11-02 · F-22 新手实操引导
- 11-05 · F-23 单元测试补全 + 探索迷雾 + README 架构图
- 11-10 · 全项目代码审查（P0~P3 风险清单）
- 11-10 · F-24 打卡并发幂等 + 讯飞链路加固 + 启动页隐私授权

**2026-12**（28 条）

- 12-02 · F-25 UI 一致性修补 A 包
- 12-02 · F-26 设计系统 B 包：主题变量化与原生配色跟随
- 12-02 · F-27 首页面板重排 C 包：核心按钮移出滚动区
- 12-02 · F-28 全局按压反馈（hover-class）
- 12-02 · F-29 修复探索迷雾层压住底部面板
- 12-02 · F-30 好友邀请链路修复 + PK 页「输入邀请码」入口
- 12-02 · F-31 打卡海报（canvas 长图）+ 剧本线冗余关闭按钮
- 12-02 · F-32 全局搜索（点位列表 + 动态流）
- 12-02 · F-33 点位收藏（favorite 云函数 + 我的收藏页）
- 12-02 · F-34 积分商城 + 补签卡（shop 云函数）；顺手移除我的页热力图
- 12-02 · F-35 组队打卡（team 云函数 + 成员榜 / 邀请码入队）
- 12-02 · F-36 讯飞密钥改环境变量 + 全仓密钥扫描（旧密钥需在讯飞控制台吊销）
- 12-02 · F-37 商城称号（购买/装备/榜单展示）+ 四张背景图转 WebP
- 12-02 · F-38 内容安全下沉到服务端（msgSecCheck 闸门 + 降级放行策略）
- 12-02 · F-39 上线前兜底加固（404 兜底 / 列表图懒加载 / 每日提醒触发器）
- 12-02 · F-40 动态流三处静默错误（失败伪装空态 / 评论数 100 条截断 / 偏移分页重复）
- 12-02 · F-41 动态流三处体验退化（onShow 打回第一页 / 时间不走 / 点赞连点）
- 12-02 · F-42 动态举报（确定性 `_id` 防重复 / 阈值自动隐藏 / 不复用 reports 集合）
- 12-02 · F-43 首屏骨架屏（三条结构对齐的占位卡，替换「加载中」）
- 12-02 · F-44 界面语义修正（「附近」正名「全部」/ 6 个交互图标换本地 PNG）
- 12-02 · F-45 消息页四处静默错误 + 通知跳转定位（补记）
- 12-02 · F-46 消息页「+」下拉菜单 + 消息免打扰（补记）
- 12-02 · F-47 按原题补齐任务闭环：自定义咒语 / 完成通知 / 图钉人数（补记）
- 12-02 · F-48 tab 改名（动态→打卡广场，消息→任务动态）（补记）
- 12-02 · F-49 好友申请制（陌生人可加，不再要求输入对方邀请码）
- 12-02 · F-50 定位失败归因（「后台没声明」与「用户没同意」不再混成一句提示）
- 12-03 · F-51 删掉锚点引导，三页玩法介绍重做视觉
- 12-03 · F-52 头像空白：临时链接改到服务端换（7 个云函数）
- 12-03 · F-53 图钉点不动 + 同点当日重复打卡（限次 + 打折）
- 12-04 · F-54 声控容灾 / 内容治理（点位审核 + 举报复核）/ 跨用户 uid 句柄
- 12-05 · F-55 九条体验缺陷收口（图钉数字标签吃点击 / 发图静默失败 / 同音字判错 / 组队无出口 / 任务无「去完成」/ 动态混进打卡口径）
- 12-05 · F-56 删除自己创建的点位（身份只认服务端 / 官方不可删 / 有打卡不可删 / 顺手清收藏）

---

## 项目概览

- **项目名称**：mini-program-demo
- **项目简介**：微信小程序团队开发项目 —— 声控打卡游戏
- **技术栈**：微信小程序原生框架、微信云开发（云函数）
- **仓库地址**：https://github.com/Hjhcom/mini-program-demo
- **当前分支**：main

## 项目结构

```
mini-program-demo/
├── code/                          # 小程序代码
│   ├── code/
│   │   ├── app.js / app.json / app.wxss
│   │   ├── sitemap.json
│   │   ├── images/
│   │   │   ├── tabbar/            # tabBar 图标（首页/我的 × 灰色/选中蓝）
│   │   │   └── marker/            # 地图图钉（官方蓝 / 玩家自建橙，F-05）
│   │   ├── pages/
│   │   │   ├── splash/            # 启动页（app.json 里的首个页面）
│   │   │   ├── login/             # 登录方式选择页（微信/手机号/游客）
│   │   │   ├── index/             # 首页（地图打卡 + 定位/导航 + 反馈动效 + 点位玩家展示）
│   │   │   ├── mine/              # 我的页
│   │   │   ├── task/              # 打卡任务页（我发布的 / 我接的 + 分享任务 / 接受邀请）
│   │   │   ├── task-create/       # 发布打卡任务页
│   │   │   ├── ranking/           # 积分排行榜页（玩家榜 / 点位榜）
│   │   │   ├── badges/            # 成就徽章页（连续打卡 + 8 枚徽章）
│   │   │   ├── point-create/      # 创建打卡点页（自建点位：名称/咒语/位置/半径）
│   │   │   ├── point-list/        # 打卡点列表页（按距离分组：附近 500 米内 / 其他）
│   │   │   ├── about/             # 关于页（版本 / 团队分工 / AI 使用说明 / 隐私，F-12）
│   │   │   ├── pk/                # 好友打卡 PK 页
│   │   │   ├── records/           # 打卡记录页
│   │   │   ├── agreement/         # 用户协议 / 隐私政策页
│   │   │   └── settings/          # 设置页（深色模式/字体大小/清除缓存）
│   │   ├── utils/
│   │   │   ├── i18n.js            # 中英文语言包（各页面文案统一走这里，15 个分区）
│   │   │   ├── spell.js           # 咒语归一化与有效长度（F-05）
│   │   │   └── geo.js             # 距离计算/格式化/分组（F-09，首页与点位列表共用）
│   │   └── cloudfunctions/
│   │       ├── login/             # 登录云函数（微信/手机号/资料更新；user 出参走 pickUser() 白名单）
│   │       ├── sendCode/          # 短信验证码云函数
│   │       ├── getRecords/        # 打卡记录查询（分页 + successTotal/hasMore + 白名单出参）
│   │       ├── getPoints/         # 打卡点列表（白名单出参 + isMine/isOfficial + 过滤 hidden）
│   │       ├── getPointUsers/     # 点位打卡玩家展示（人数 + 最近打卡玩家）
│   │       ├── getRanking/        # 积分排行榜（玩家榜 + 点位热度榜，含 lib/points.js）
│   │       ├── getBadges/         # 连续打卡 + 成就徽章（含 lib/badges.js，判定 8 枚徽章）
│   │       ├── createPoint/       # 用户自建打卡点（含 lib/validate.js 校验规则）
│   │       ├── reportPoint/       # 自建点位举报 + 达阈值自动隐藏（内容安全）
│   │       ├── createTask/        # 创建打卡任务（生成 6 位任务码）
│   │       ├── acceptTask/        # 凭任务码接受任务
│   │       ├── listTasks/         # 查询我发布 / 我接受的任务
│   │       ├── friends/           # 好友 PK（出参不下发 openid，PK 用好友记录 _id 作句柄）
│   │       ├── cleanVoice/        # 录音清理（定时触发器每天 04:00 删 7 天前录音，含 lib/clean.js，F-11）
│   │       └── voiceCheckin/      # 声控打卡（判定在 lib/match.js；任务打卡 taskId、dayKey、fileID 供清理反查）
│   ├── project.config.json
│   └── project.private.config.json
├── docs/                          # 开发文档
│   └── 下一步功能规划与操作说明.md
├── tools/                         # 本地开发脚本（不进小程序包）
│   ├── test-points.js             # F-03 积分规则单元测试（node tools/test-points.js）
│   ├── test-badges.js             # F-04 连续打卡与徽章单元测试（node tools/test-badges.js）
│   ├── test-point-create.js       # F-05 自建点位校验单元测试（node tools/test-point-create.js）
│   ├── test-voice-match.js        # 声控判定单元测试：空结果/单字/阈值边界/互为包含（node tools/test-voice-match.js）
│   ├── test-geo.js                # 距离计算与分组单元测试：48 条（node tools/test-geo.js）
│   ├── test-clean-voice.js        # 录音清理判定单元测试：59 条（保留期边界/脏时间/空 fileID/分批，node tools/test-clean-voice.js）
│   ├── check-i18n.js              # i18n 自检：zh/en 键名、分区条数、空文案、wxml 引用的键是否存在（node tools/check-i18n.js）
│   └── check-sync.js              # 跨目录重复规则自检：normalizeSpell 三处 / 咒语长度上下限 / CHECKIN_POINTS / 判定只在 lib/match.js（node tools/check-sync.js）
├── .gitignore
├── README.md
└── PROJECT_LOG.md                 # 本文件
```

## 开发日志

### 2026-09-27

- 初始化 Git 仓库（`556b1d8` Initial commit）。
- 搭建小程序基础工程（`67a69ef` 初始提交：小程序基础代码）：
  - 创建 `app.js` / `app.json` / `app.wxss` 全局配置与样式；
  - 创建首页 `pages/index`；
  - 创建登录云函数 `cloudfunctions/login`；
  - 配置 `project.config.json`、`sitemap.json` 及 `.gitignore`。

### 2026-09-28

- 新增登录界面（`afd4325` 新增登录界面）：
  - 创建 `pages/login` 页面（wxml / wxss / js / json）；
  - 在 `app.json` 中注册登录页面为首页路由；
  - 配置位置权限说明（`scope.userLocation`），用于显示附近打卡点位置。

### 2026-10-12

- 新增底部导航栏（tabBar）：
  - 「首页」`pages/index` + 「我的」`pages/mine` 两个 tab；
  - 生成 tabBar 图标 `images/tabbar/`（首页/我的 × 灰色/选中蓝两态）；
  - 首页改为启动页，登录页降为普通页面。
- 新增「我的」页面 `pages/mine`：
  - 用户信息卡片（头像/昵称，未登录时显示登录引导）；
  - 功能列表（打卡记录 / 设置 / 关于）与退出登录；
  - 未登录时页面下方显示「点击登录」按钮，退出登录后保持未登录态。
- 搭建登录体系：
  - `app.js` 新增全局登录态管理（`setUser` / `clearUser` / `restoreUser`，本地缓存持久化）；
  - 登录方式选择页 `pages/login`：微信一键登录、手机号验证码登录、游客登录；
  - 协议勾选校验：未勾选《用户协议》《隐私政策》时拦截所有登录方式；
  - 微信登录：静默 openid 建档 + 头像昵称授权弹窗（`chooseAvatar` + `nickname` 输入，头像上传云存储、昵称写入 `users` 表，老用户资料完整时直接登录）；
  - 手机号验证码登录：新增云函数 `sendCode`（生成 6 位验证码存入 `sms_codes`，5 分钟有效、一次性使用），`login` 云函数增加验证码校验分支（演示模式未接真实短信，验证码直接返回前端展示）；
  - 游客登录：本地生成游客身份，不依赖微信账号。
- 首页打卡登录门槛：
  - 未登录时底部面板显示「请先登录，登录后才能打卡」，不展示打卡入口；
  - 点击「定位打卡」/「说咒语」时提示「请先登录」并自动跳转登录界面；
  - 登录态在首页 `onShow` 实时同步。
- 打通打卡记录（首页打卡 → 我的页 → 记录详情）：
  - 新增云函数 `getRecords`：按 openid 查询 `records` 集合，时间倒序、分页（每页 20 条）、返回总数；
  - 新增页面 `pages/records`：顶部统计栏（总记录 / 成功次数）、记录列表（打卡点、时间、成功/失败徽标）、详情弹窗（打卡时间、应念咒语、识别结果、相似度）、空状态引导；
  - 「我的」页「我的打卡记录」入口打通（未登录时提示先登录并跳转登录页）。
- 新增《用户协议》《隐私政策》内容：
  - 新增页面 `pages/agreement`（`?type=user|privacy` 切换）：用户协议 8 章、隐私政策 9 章全文；
  - 登录页协议勾选中的链接由占位提示改为跳转真实协议页面。
- 新增「设置」功能（我的页 → 设置 → 通用）：
  - 新增页面 `pages/settings`：深色模式开关、字体大小三档（标准/大/特大）、清除缓存（显示缓存大小，清理时保留登录态与设置）；
  - `app.js` 新增全局设置管理（`darkMode` / `fontScale`，本地缓存持久化、启动恢复）；
  - `app.wxss` 新增全局深色主题覆盖与字体大小覆盖；
  - 全部页面（index/mine/login/records/agreement/settings）接入设置状态并在 `onShow` 同步。
- 涉及模块：`app.js`、`app.wxss`、`app.json`、`pages/index`、`pages/login`、`pages/mine`、`pages/records`、`pages/agreement`、`pages/settings`、`cloudfunctions/login`、`cloudfunctions/sendCode`、`cloudfunctions/getRecords`、`images/tabbar`
- 注意事项：
  - `login`、`sendCode` 云函数均有改动/新增，需在开发者工具中「上传并部署：云端安装依赖」后生效；
  - 真实短信验证码通道（腾讯云 SMS）待接入，当前为演示模式。

### 2026-10-14

> 本批改动为 10-13 晚 ~ 10-14 凌晨连续开发，按提交日期记为 10-14。

- 新增**打卡任务系统**（对应课程选题要求「用户可以给他人设定打卡任务」，`7c42d53` 新增打卡任务系统）：
  - 新增云函数 `createTask`：随机生成 6 位任务码（生成时查重重试），写入 `tasks` 集合并返回 `{ taskId, inviteCode }`；任务咒语默认取点位咒语。
  - 新增云函数 `acceptTask`：凭任务码查找 `pending` 状态任务，拦截「接受自己发布的任务」；截止时间已过则顺手将任务置为 `expired`；通过后写入 `assigneeOpenid` 并将状态改为 `accepted`。
  - 新增云函数 `listTasks`：按 `type=created|assigned` 分别查询「我发布的」「我接的」任务，`createdAt` 倒序、上限 50 条。
  - 改造云函数 `voiceCheckin` 支持任务打卡（新增入参 `event.taskId`）：在调用讯飞识别前先做任务校验（任务存在 / 状态为 `accepted` / 属于当前用户 / **点位与任务指定点位一致** / 未超时）；比对咒语由点位默认咒语改为任务咒语（`targetSpell`）；打卡记录新增 `taskId` 字段；打卡成功后回写任务 `status=completed` + `completedAt` + `recordId`，实现「同一任务不可重复打卡」。
  - 新增页面 `pages/task`：顶部 Tab「我发布的 / 我接的」、任务卡片（标题 / 点位 / 咒语 / 截止时间 / 状态徽标）、点击待接受任务复制任务码、右上角输入任务码接受任务、右下角悬浮按钮跳转发布页、支持下拉刷新。
  - 新增页面 `pages/task-create`：从打卡点列表中选择点位，填写标题（必填，最多 30 字）与描述，有效期四选一（1 小时 / 6 小时 / 24 小时 / 3 天），提交后弹窗以大字展示任务码并支持一键复制。
  - 首页 `pages/index`：新增「待完成任务」提示条（显示任务点位与咒语，点击跳转任务页）；录音打卡携带 `taskId`（仅当任务点位与当前选中点位一致时）；补上云函数返回码非 0 的提示分支（原先只判断 `matched`，任务校验失败时会显示「听到：undefined」）。
  - 「我的」页新增「打卡任务」入口（未登录时先引导登录）；`app.json` 注册 `pages/task/task`、`pages/task-create/task-create`。
- 新增开发文档 `docs/下一步功能规划与操作说明.md`：对照课程实践指南的选题要求梳理现状差距，给出 P0/P1/P2 功能优先级、逐项操作步骤、云开发控制台操作清单（集合 / 索引 / 权限 / 部署）、验收用例与开发排期建议。
- 云开发控制台配置（代码之外，不随仓库同步，需在控制台手工完成）：
  - 新建 `tasks` 集合，权限统一设为「所有用户不可读写」（所有数据访问一律走云函数，客户端不直连数据库）；
  - 为 `tasks` 建立 3 条索引：`inviteCode`（**唯一**，任务码不重复的最后一道防线）、`creatorOpenid + createdAt`（降序）、`assigneeOpenid + createdAt`（降序）；
  - `createTask` / `acceptTask` / `listTasks` / `voiceCheckin` 四个云函数均以「上传并部署：云端安装依赖」方式部署。
- 修复与加固：
  - `app.json` 中页面路径原写作 `"pages/task"`（缺少文件名一层），导致开发者工具每次编译都自动生成空白页面文件 `pages/task.js` / `pages/task.wxml`，已改为 `"pages/task/task"` 并删除自动生成的文件；
  - 云函数读取单条记录原用 `db.collection().doc(id).get()`，记录不存在时会**抛异常**而非返回空值，导致友好提示永远执行不到，已统一改为 `where({ _id: id })` 再取 `data[0]`（涉及 `voiceCheckin` 读取打卡点与任务）；
  - `voiceCheckin` 原先不校验任务指定点位，用户在其他点位念对咒语也会判定完成，已补上点位校验。
- 涉及模块：`cloudfunctions/createTask`、`cloudfunctions/acceptTask`、`cloudfunctions/listTasks`、`cloudfunctions/voiceCheckin`、`pages/task`、`pages/task-create`、`pages/index`、`pages/mine`、`app.json`、`docs/`、`.gitignore`
- 注意事项：
  - `voiceCheckin` 属**改造**，必须重新部署，否则前端传入的 `taskId` 不生效；
  - 任务码的唯一性依赖 `tasks.inviteCode` 的唯一索引（云函数内查重无法覆盖并发场景），该索引只能在控制台手工创建；
  - `.workbuddy/` 为本地工作目录，已加入 `.gitignore`，不随仓库共享；
  - `login`、`friends` 云函数需在开发者工具中「上传并部署：云端安装依赖」后生效；数据库需新建 `friends` 集合（`users` 集合已有）；老用户重新登录一次即可获得邀请码；
  - 新增/改动页面后需重新编译预览；`splash` 为启动页，冷启动时最先展示。

- 新增右上角菜单分享功能：
  - `app.json` 开启全局分享开关（`enableShareAppMessage` / `enableShareTimeline`）；
  - 全部页面（index / mine / login / records / agreement / settings）新增 `onShareAppMessage` / `onShareTimeline`，自定义分享标题与落地路径（分享统一落到首页或我的页）。
- 新增启动封面页 `pages/splash`：
  - 设为启动页，展示 5 秒后自动跳转首页（`switchTab`），右上角带跳过按钮与倒计时；
  - 涉及模块：`app.json`、`pages/splash`（新建）。
- 新增好友打卡 PK 功能（分享邀请制，不依赖微信好友接口）：
  - `login` 云函数：所有云端用户建档时自动生成唯一 6 位邀请码 `inviteCode`，老用户查询时自动补齐；
  - 新增云函数 `friends`：`action=list`（好友列表+打卡统计）、`action=pk`（两人数据对比）、`action=add`（凭邀请码建立双向好友关系，写入 `friends` 集合）；
  - 「我的」页：展示我的邀请码（复制 / 邀请好友按钮），新增「好友打卡PK」入口；
  - 新增页面 `pages/pk`：好友列表（打卡/成功次数）+ PK 对比弹窗（总打卡 / 成功次数 / 最近打卡，胜负判定与文案）；
  - 首页与各页分享回调带上邀请码参数（`/pages/index/index?invite=XXX`），好友点开分享卡片进入后自动绑定好友（`app.js` 新增 `bindPendingInvite`，登录成功后触发）；
  - 游客身份不支持好友 PK（无云端账号体系），前端已拦截提示；
  - 涉及模块：`app.js`、`app.json`、`cloudfunctions/login`、`cloudfunctions/friends`（新建）、`pages/mine`、`pages/index`、`pages/login`、`pages/pk`（新建）。
- 新增中英文显示语言切换：
  - 新建语言包 `utils/i18n.js`（zh/en 各 131 条文案，动态文案用 `format()` 模板填充）；
  - `app.js` 新增 `language` 全局状态（zh/en）+ `setLanguage` 持久化；
  - 设置页新增「显示语言」选项（中文 / English），点击即全局生效；
  - 全部页面（index / mine / login / records / pk / settings / agreement）接入语言切换：按钮、提示、弹窗、toast、导航栏标题随语言变化；协议正文为正式法律文本保持中文；
  - 涉及模块：`utils/i18n.js`（新建）、`app.js`、`pages/*`（7 个页面 wxml/js）。
  - 补充：底部 tabBar 文字（首页/我的）为静态配置，通过 `wx.setTabBarItem` 在 `app.applyTabBarLang()` 中随语言动态切换，两个 tab 页 `onShow` 时同步。
- 新增「文博中心」打卡点（`getPoints` 种子数据）：
  - `cloudfunctions/getPoints/index.js` 的 `SEED_POINTS` 新增：北京理工大学良乡校区文博中心（经度 116.176778、纬度 39.733354、咒语「明德精工，创新包容」、半径 50 米），坐标取自高德 POI（gcj02）；
  - 注意：种子数据仅在 `points` 集合为空时写入；现有集合已有 3 条记录，需在云开发控制台 `points` 集合手动新增同结构记录（name / longitude / latitude / spell / radius / creatorOpenid / createdAt，`_id` 自动生成）后地图才会显示；
  - 坐标校准：若现场图钉位置有偏差，可到点后使用首页「定位打卡」的 Console GPS 调试打印校准。
- **合并记录**：本次将「打卡任务系统」与远程的「分享 / 启动页 / 好友 PK / 中英文切换」合并到 `main`。冲突集中在 4 个文件、7 处，按「双方功能都保留」原则解决：
  - `pages/mine`：功能列表同时保留「打卡任务」与「好友打卡PK」入口；`data-type` 统一为英文标识符（`records` / `task` / `pk` / `settings` / `about`），并删除了重复的旧「设置」项；
  - `pages/index`：保留任务待办提示条与 `taskId` 传参，提示语统一改走 `utils/i18n.js`（采纳 `refreshTip()` 结构，并在其中补上待办任务查询）；
  - `utils/i18n.js`：新增 `mine.task`、`index.tipHasTask` 词条（zh / en 两套）。
  - ✅ 后续已补：`pages/task`、`pages/task-create` 的文案已全部接入 i18n（见下一条）。
- 两个任务页接入中英文切换，并清理历史残留的冲突标记：
  - `utils/i18n.js` 新增 `task`（32 条）、`taskCreate`（26 条）两个词条分区，zh / en 各 58 条，合计 191 条；
    覆盖两个任务页的 Tab、按钮、空状态、状态徽标（待接受 / 进行中 / 已完成 / 已过期）、任务详情弹窗、接受任务弹窗、发布表单与任务码弹窗。
  - `pages/task`：`STATUS_MAP` 由「状态 → 中文文案」改为「状态 → 文案键」映射，展示时按当前语言解析；所有 toast / modal / 导航栏标题统一走 `i18n`；
    「任务码 123456 · 点击复制」因 wxml 无法调用函数，改为在 `decorate()` 中先用 `i18n.format()` 拼好 `codeText`。
  - `pages/task-create`：有效期选项由「固定中文标签」改为「文案键 + 小时数」结构，`onShow` 时按语言生成标签；表单标题 / 占位符 / 校验提示 / 任务码弹窗全部接入 i18n。
  - 修复 `project.private.config.json`（仓库根目录）：该文件自早期提交（`3f8056d`）起就带着 Git 冲突标记（`<<<<<<< HEAD` / `>>>>>>> 9b5bc6f...`），早已不是合法 JSON；已清理为合法 JSON（`libVersion` 取 `3.17.3`，保留 `useGlassEaselForWxml: false`）并补上文件末尾换行。
  - 涉及模块：`utils/i18n.js`、`pages/task`、`pages/task-create`、`project.private.config.json`。
  - 说明：各页 `json` 中的 `navigationBarTitleText` 保留中文作为默认值（与既有页面一致），运行时由 `wx.setNavigationBarTitle` 按当前语言覆盖。
- 打卡任务云函数加固（`createTask` / `acceptTask` / `listTasks`，三处均为既有代码的缺陷修复）：
  - `createTask`：① 读取打卡点由 `db.collection('points').doc(pointId).get()` 改为 `where({ _id: pointId })` 再取 `data[0]`——云函数端 `doc(id).get()` 在记录不存在时**抛异常**而非返回空值，导致原先写好的「打卡点不存在」友好提示永远执行不到，前端只会收到函数执行失败；② 新增截止时间校验：必须为合法日期、晚于当前时间、且不超过 30 天（前端有效期最大 3 天，30 天只是防客户端被改的宽松上限）。
  - `acceptTask`：返回值不再回传整个任务对象（原对象含 `creatorOpenid` / `assigneeOpenid`），改为白名单字段（`_id` / `title` / `desc` / `pointId` / `pointName` / `spell` / `radius` / `deadline` / `status` / `inviteCode` / `creatorNickname`），遵循「不下发 openid」约定。前端只判断 `code`、不消费该对象，无需配合改动。
  - `listTasks`：补上此前注释声称却并未实现的「顺手把过期的标一下」——把本次查出的 50 条中状态仍为 `pending` / `accepted` 且已过 `deadline` 的任务批量置为 `expired`，并同步修正返回值，前端本次刷新即可看到「已过期」徽标。彻底清理仍建议走定时触发器（见文档 3.9）。
  - 注意：三个函数改动后都必须重新部署（「上传并部署：云端安装依赖」）。
  - 涉及模块：`cloudfunctions/createTask`、`cloudfunctions/acceptTask`、`cloudfunctions/listTasks`。
- 新增**点位打卡用户信息展示**（F-02 / P0，文档 3.2）：
  - 新增云函数 `getPointUsers`：给定 `pointId`，返回该点位「打卡成功」的**人数**（按 openid 去重）与**最近打卡的 5 位玩家**（昵称 + 头像）。
    - 人数统计用 `aggregate().match({pointId, matched:true}).group({_id:'$openid'}).count('n')`——只回传一个数字，不会像 `addToSet('$openid')` 那样把全部 openid 堆进一个数组顶到聚合内存上限；
    - 头像墙先取最近 20 条成功记录再去重取 5 个不同用户（同一用户连续打卡也能凑满 5 人）；
    - `users.avatarUrl` 存的是云存储 fileID，在云函数里用 `cloud.getTempFileURL()` 批量换成 https 临时链接再返回（`<image>` 不能直接渲染 fileID），失败时退回昵称首字占位；
    - **隐私**：openid 只在服务端用于去重与排序，**返回值里不含 openid**（openid 属于敏感标识，报告里需说明这一点）。
  - 首页 `pages/index` 改造：
    - 选中图钉后自动拉取该点位玩家数据，底部面板新增「点位名 + 咒语」标题区与玩家区（`已有 N 位玩家在此打卡成功` + 头像墙；无人时显示「还没有人在这里打卡，你可以做第一个！」）；
    - 选中点位时面板加 `.panel-sheet` 类变为可滚动的半屏卡片（`max-height: 45vh`），未选中时保持原样，不改动打卡主流程的按钮与提示语；
    - 新增「给好友设个任务」按钮（跳 `pages/task-create`），把 F-01 与 F-02 串起来；
    - 打卡成功后自动刷新头像墙；连点不同图钉时用请求序号丢弃过期响应，避免数据错位。
  - i18n：`utils/i18n.js` 的 `index` 分区新增 8 条（`spellLabel` / `taskBarTitle` / `taskBarDesc` / `usersCount` / `usersEmpty` / `usersLoading` / `usersFallbackName` / `createTaskForFriend`，zh/en 各 8 条，语言包总量 191 → 199），并顺带把首页任务提示条里原先硬编码的两句中文接入 i18n。
  - 修复：`cloudfunctions/acceptTask/index.js`、`cloudfunctions/voiceCheckin/index.js` 的 require 曾被误改为相对路径 `'../getPointUsers/node_modules/wx-server-sdk'`（本地无该目录、云端更不存在，会导致这两个函数运行失败），已还原为 `require('wx-server-sdk')`。
  - 涉及模块：`cloudfunctions/getPointUsers`（新建）、`pages/index`、`utils/i18n.js`、`cloudfunctions/acceptTask`、`cloudfunctions/voiceCheckin`、`docs/下一步功能规划与操作说明.md`。
  - 注意：`getPointUsers` 为新函数，需在开发者工具中「创建并部署：云端安装依赖」；`acceptTask` / `voiceCheckin` 若之前用被改坏的版本部署过，需重新部署一次。
- 文档补充**验收与部署清单**（`docs/下一步功能规划与操作说明.md`）：
  - 第 6 节重构为 6.1 功能验收用例（T-01~T-09 / U-01~U-05 逐条可打勾）、6.2 双账号测试环境（多账号调试 / 体验版 / 体验成员三种方案对比）、6.3~6.5 功能完整性 / 代码质量 / 文档自检；3.1.6、3.2.4 处加了指向 6.1 的交叉引用；
  - 3.9.2 索引表新增 IDX-10（`records` 的 `pointId + matched + createTime`，F-02 聚合与"取最近 5 人"用）、IDX-11~IDX-13（`friends` 好友列表 / 好友关系唯一索引、`users.inviteCode` 唯一索引），并补了唯一索引建不上的处理说明；
  - 3.9.3 权限表补 `friends` 集合（同学提交的好友 PK 功能引入，之前遗漏）；
  - 3.9.4 云函数部署改为**完整部署清单**（10 个函数逐项标注「必传 / 可跳过」及原因），补充「右键显示『创建并部署』需先同步云函数列表」的排错说明；
  - 第 8 节「马上可以做的 5 件事」同步更新为 IDX-10 + IDX-07~09、5 个集合权限。
- 新增**积分与排行榜**（F-03 / P1，文档 3.3）：
  - 新增云函数 `getRanking`：`type=user`（默认）返回玩家积分榜 + 「我的排名」，`type=point` 返回点位热度榜（总打卡次数 + 独立用户数）。
    - **积分按文档 3.3.1 四条规则实时计算、不落库**：`成功打卡 × 10 + 完成他人任务 × 20 + 发布被完成 × 5 + 连续打卡奖励`；同分依次比成功次数、打卡点位数。
    - **连续打卡奖励**：按「用户 + 自然日」去重（`$dateToString` + `timezone: 'Asia/Shanghai'`）拿到 dayKey，再在 JS 里按天扫描算 streak（`+5 × min(n, 5)`，n≥2 起算、断档重置）。该聚合包在 `try/catch` 中，失败时奖励按 0 计并打日志，不影响榜单其余部分。
    - **聚合不用 `addToSet`**：打卡按 (openid, pointId) 两阶段聚合，点位榜按 (pointId, openid) → pointId 两阶段聚合，只回传计数值，避免把大量 openid 装进数组顶到聚合内存上限。
    - **隐私**：openid 仅用于服务端去重 / 排序 / 映射昵称，**返回值里不含 openid**；头像 `cloud://` fileID 用 `getTempFileURL` 换 https 临时链接（每批 50 个），失败退回昵称首字占位。
    - 纯计算部分抽到 `cloudfunctions/getRanking/lib/points.js`（不依赖 `wx-server-sdk`），配套本地单测 `tools/test-points.js`（**25 条用例，全部通过**，覆盖连续打卡的天数边界：首日不计、断档重置、封顶、跨月跨年、闰年）。
  - 新增页面 `pages/ranking/ranking`（已注册 `app.json`）：玩家榜 / 点位榜两个 Tab，顶部「我的排名」卡，前三名金银铜徽标，点击弹出**积分明细**（四项各「几次 × 多少分」+ 合计），底部「积分规则」说明；支持下拉刷新、深色模式、字体大小、中英文切换（`i18n.ranking` 31 条 × zh/en）。
  - 入口：「我的」页功能列表新增「积分排行榜」；首页底部面板新增「🏆 排行榜」按钮；**未登录也能看**（无云端数据时只少「我的排名」卡）。
  - 涉及模块：`cloudfunctions/getRanking`（新建）、`pages/ranking`（新建）、`pages/index`、`pages/mine`、`utils/i18n.js`、`app.json`、`tools/test-points.js`（新建）、`docs/下一步功能规划与操作说明.md`。
  - 注意：`getRanking` 为新函数需「创建并部署：云端安装依赖」（带 `lib/points.js` 子目录，共 4 个文件）；本功能**不需要新建集合与索引也能跑**（数据量小），索引可在控制台按需补 IDX-14/IDX-15。

### 2026-10-15

- 新增**连续打卡与成就徽章**（F-04 / P1，文档 3.4）：
  - 新增云函数 `getBadges`：实时算出「当前连续 / 历史最长连续」打卡天数，判定 8 枚成就徽章（初次打卡 / 百灵鸟 / 马拉松选手 / 探险家 / 一鸣惊人 / 夜猫子 / 任务达人 / 任务发布者），把**新解锁**的补发到 `user_badges` 集合，并回传全部徽章状态与各项进度统计。
    - **徽章改为「按需懒判定」，没有放在 `voiceCheckin` 里做**（与文档 3.4 的建议不同）：徽章判定要读「该用户全部打卡记录 + 任务统计」，塞进打卡主链路会明显拖慢响应、且任一步失败都可能拖挂打卡。现在改成打卡成功后前端**异步**调一次（有新徽章就弹窗提示），打开徽章页时再调一次（补发「几天没打开 App」期间应得的徽章）。代价是徽章延迟几分钟显示，收益是打卡主链路零风险。
    - **徽章一律按「历史最长连续 `maxStreak`」判定，不用「当前连续 `curStreak`」**：懒判定下用户可能过几天才打开徽章页，那时当前连续已断成 0，按它判定的话「马拉松选手」永远发不出去。`curStreak` 只用于页面展示，且仅在「最后一天是今天或昨天」时才不为 0。
    - 统计方式**没有用聚合**，而是「拉该用户最近 1000 条成功记录 + 纯函数计算」：单用户数据量小，换来的是计算逻辑能整体抽到 `lib/badges.js`（不依赖 `wx-server-sdk`）从而**可本地单测**。
    - **时区**：云函数容器是 UTC，所有「哪一天」的判断统一走 `toDayKey()`（固定按 UTC+8）；`hourOf()` 同样按 +8 取小时用于「夜猫子」判定。
    - **新旧数据兼容**：`dayKeyOf()` 优先用记录里的 `dayKey`，老数据没有该字段就从 `createTime` 现算。
    - **`user_badges` 集合未创建时降级**（读写都包了容错）：页面照常显示实时判定结果，只是拿不到获得时间、也不弹「新解锁」，并在页面上提示去建集合；返回值 `persist: false` 表达该状态。
    - 纯计算部分抽到 `cloudfunctions/getBadges/lib/badges.js`，配套本地单测 `tools/test-badges.js`（**81 条用例，全部通过**：UTC+8 跨日边界、当前连续 vs 历史最长、跨月跨年闰年、8 枚徽章的阈值边界、以及「最长连续已断仍应发徽章」的回归用例）。
  - 改造 `cloudfunctions/voiceCheckin/index.js`：写入 `records` 时新增 `dayKey` 字段（UTC+8 的 `YYYY-MM-DD`），供连续打卡统计使用，也是将来启用 IDX-03 唯一索引的前提。⚠️ 各云函数目录独立打包、不能互相 require，故换算逻辑就地实现。
  - 新增页面 `pages/badges/badges`（已注册 `app.json`）：顶部连续打卡卡（当前连续 / 最长连续 / 今日是否已打卡），下方 8 枚徽章网格（已解锁高亮 + 获得日期，未解锁灰显并**显示进度**如「2/3 天」），点徽章弹详情（名称 / 条件 / 状态 / 进度）；支持下拉刷新、深色模式、字体大小、中英文切换（`i18n.badges` 43 条 × zh/en，语言包总量 232 → **276**）。
  - 入口与联动：「我的」页新增「成就徽章」入口；首页打卡成功后异步查询新解锁徽章，有则弹窗告知（失败静默，不影响打卡结果）。
  - 涉及模块：`cloudfunctions/getBadges`（新建）、`pages/badges`（新建）、`tools/test-badges.js`（新建）、`cloudfunctions/voiceCheckin`、`pages/index`、`pages/mine`、`utils/i18n.js`、`app.json`、`docs/下一步功能规划与操作说明.md`。
  - 注意：`getBadges` 为新函数需「创建并部署：云端安装依赖」（带 `lib/badges.js` 子目录）；`voiceCheckin` 改动过需**重新部署**；需在控制台**新建 `user_badges` 集合**（权限「仅管理端可读写」）并建 **IDX-16**（`openid + badgeId` 唯一索引）。
- 文档同步（`docs/下一步功能规划与操作说明.md`）：3.0 云函数总览表补 `getBadges` 与 `voiceCheckin` 二次改造并更新状态列；**3.4.1 新增「已落地与设计差异」**（写明上述 4 处调整及理由）+ **3.4.2 新增验收用例 B-01~B-06**；3.9.1 把 `user_badges` 从「可选」改为必需、3.9.2 新增 **IDX-16**（并补唯一索引建不上的处理）、3.9.3 权限表补 `user_badges`、3.9.4 部署清单补 `getBadges` 与 `voiceCheckin`（含「带 `lib/` 的函数上传回执文件数会 +1，属正常」的说明）；6.1 新增 F-04 打勾清单并把本地自测提示扩到两份脚本；3.10 的 `dayKey` 项标记为已完成；第 8 节「马上可以做的 5 件事」按当前进度重写；文末文件索引补 `pages/badges`、`getBadges`、`tools/test-badges.js`；项目结构树补 `pages/splash`（此前遗漏）、`pages/badges`、`getBadges`。

### 2026-10-16

- 提交并推送 F-04（`c6c7f8e`，17 个文件 / +1394 −20），远程 `main` 与本地一致。
- 新增**用户自建打卡点**（F-05 / P1，文档 3.5）：
  - 新增云函数 `createPoint`：校验名称（1~20 字）、咒语（有效长度 2~8）、半径（20~200 米）、经纬度范围，并限「每人最多 10 个点位」与同用户同名查重，通过后写入 `points`（`creatorOpenid` + `creatorNickname` + `hidden:false`）。
    - **咒语长度按「归一化后的有效长度」算，不按原始字符数**：规则与 `voiceCheckin` 的 `normalize()` 一致（全角转半角 + 去掉空白与常见标点），否则种子数据里的 `明德精工，创新包容`（9 个字符、有效 8）会被自己的规则判成超限。另补一条：归一化后必须至少含一个汉字/字母/数字，挡住 `@#`、`！！` 这类纯符号咒语。
    - 校验规则整体抽到 `cloudfunctions/createPoint/lib/validate.js`（纯函数，不依赖 `wx-server-sdk`），配套本地单测 `tools/test-point-create.js`（**84 条用例，全部通过**：长度/半径/坐标边界、全角标点归一化、`(0,0)` 无效坐标、人均上限）。
  - 新增云函数 `reportPoint`（**内容安全**）：举报写入独立集合 `reports`，按「**不同举报人**去重」计数，达到阈值 3 就把 `points.hidden` 置 `true`（同一个人反复举报只算 1 票，这是防刷的关键）。用独立集合而非文档内嵌数组，是为了能对 `pointId + reporterOpenid` 建唯一索引（并发下不重复计票）。
  - **改造 `getPoints`**：出参改**白名单**，剥掉 `creatorOpenid`（团队隐私约定），改为回传两个布尔值 `isMine` / `isOfficial` 让前端区分图钉颜色与举报入口；同时过滤 `hidden` 点位，并显式 `limit(200)`。
  - 新增页面 `pages/point-create`：名称 / 咒语（带实时字数与「有效字数」提示）/ 半径四档 / 位置选取。位置做了**双路径**——主路径 `wx.chooseLocation()`（地图拖图钉、能看到地点名），失败自动回退「用当前位置」（只依赖 `wx.getLocation`），因此**即使 `chooseLocation` 接口权限没批下来功能依然可用**。
  - 地图与首页联动：新增两张 64×64 图钉图标（官方深蓝 / 玩家自建橙色，脚本生成的纯色水滴形）；marker 配 `iconPath` 与 `callout`（点图钉弹点位名）；面板显示点位来源标签、「我的点位」与创建者昵称；**举报入口只对「别人建的玩家点位」显示**；点位变化后按 `_id` 重新对齐当前选中项，避免面板继续显示图上已消失的点位。
  - 形成闭环：创建成功弹窗可直接「给好友设个任务」，跳 `task-create` 并**预选刚建好的点位**（`?pointId=`）；新建点位回首页时按 `app.globalData.pointsDirty` 标记自动刷新地图。
  - 顺带清理：首页原先三处各抄一遍的「未登录 → toast + 延时跳登录」抽成 `requireLogin()`（F-05 是第 4 个调用点）。
  - i18n：新增 `pointCreate` 分区 36 条 × zh/en、`index` 14 条、`mine.pointCreate` 1 条，语言包总量 276 → **327**（脚本核对全部分区 zh/en 键名一致）。
  - 涉及模块：`cloudfunctions/createPoint`（新建）、`cloudfunctions/reportPoint`（新建）、`cloudfunctions/getPoints`（改造）、`pages/point-create`（新建）、`utils/spell.js`（新建）、`images/marker/*`（新建）、`tools/test-point-create.js`（新建）、`pages/index`、`pages/task-create`、`pages/mine`、`utils/i18n.js`、`app.js`、`app.json`。
  - 注意：`createPoint` / `reportPoint` 为新函数需「创建并部署」，`getPoints` 改动过需**重新部署**（三者是一套，少传一个自建点位就会显示成官方样式）；需在控制台**新建 `reports` 集合**（权限「所有用户不可读写」）并建 **IDX-17**（`pointId + reporterOpenid` 唯一）、**IDX-18**（`points.creatorOpenid`）；`app.json` 的 `requiredPrivateInfos` 需补 `"chooseLocation"`（已补）。
- 文档同步（`docs/下一步功能规划与操作说明.md`）：3.0 云函数表补 `createPoint` / `reportPoint` / `getPoints` 改造并更新 F-04 状态；**3.5.1 新增「已落地与设计差异」**（写明上述 5 处取舍及理由）+ **3.5.2 新增验收用例 C-01~C-07**；3.9.1 新增 `reports` 集合并说明 `points` 不用改结构、3.9.2 新增 **IDX-17/IDX-18**（含字段顺序与前缀命中的说明）、3.9.3 权限表补 `reports`、3.9.4 部署清单补三项（共 13 个函数）；3.11 常见报错速查补 5 条（`requiredPrivateInfos` 报错、`chooseLocation` 权限、自建点位显示成官方、举报未就绪、点位被隐藏）；5 排期与展示脚本按 F-05 更新；6.1 新增 F-05 打勾清单；第 8 节重写；文末文件索引补齐。

- **隐私整改：好友模块不再下发 `openid`**（对应文档 **3.12**）
  - 起因：同学的 `friends` 云函数有三处把 `openid` 明文回传前端（`action=list` 的每个好友对象、`action=pk` 的 `me`/`friend`、`action=add` 的 `friend.openid`），与团队「云函数对外只给白名单字段」的约定不一致；且 `pages/pk` 为 PK 又把 `f.openid` 传回云函数，形成「前端传 openid」的调用形态。当前没有可直接利用的漏洞（所有云函数的身份都取自 `cloud.getWXContext()`，从不信前端传的身份），但这种形态本身必须掐掉 —— 一旦某处图省事写成 `event.openid || OPENID`，就是任意账号越权的入口。
  - 改法：不新增字段、不改集合结构，把对外标识换成 **`friends` 集合里关系文档的主键 `_id`（下称 `recordId`）**。客户端无权读 `friends` 集合，拿到 `recordId` 关联不到任何用户信息；`action=pk` 用 `where({ _id: friendRecordId, userOpenid: OPENID })` **一次查询同时完成「取好友」+「校验归属」**，只能 PK 自己的好友。`action=list` 出参每项加 `recordId`，`action=add` 出参加 `recordId`（`add()` 返回值就带 `_id`）。
  - ⚠️ `action=pk` 取单条用 `where({_id})` 取 `data[0]`，**没有**用 `doc(id).get()` —— 后者记录不存在时会抛异常，走不到「你们还不是好友」的兜底分支。
  - **顺带整改 `login`**：原先把 `users` 的整份文档（含 `openid`、`phone`）当 `user` 回传，前端还会整份写进 `wx.setStorageSync`。现新增 `pickUser()` 白名单，只回 `nickname` / `avatarUrl` / `inviteCode`（7 处 return 全部包一层）。已逐处核对前端真正读取的字段（`pages/{index,login,mine,pk}`、`app.js`）确实只有这三个 + 前端自己标注的 `source`。
  - 涉及模块：`cloudfunctions/friends/index.js`、`cloudfunctions/login/index.js`、`pages/pk/pk.js`、`pages/pk/pk.wxml`（`wx:key` 改用 `recordId`）、`docs/下一步功能规划与操作说明.md`。
  - ⚠️ **接口契约变更**：`action=pk` 的入参名由 `friendOpenid` 改为 `friendRecordId`，`friends` 云函数与前端必须**同时更新**，否则 PK 会提示「缺少好友信息」。需重传 `friends` + `login`（文档 3.9.4 已标为必传）。
  - 新增验收用例 **P-01~P-03**（文档 3.12.5），其中 P-03 是整改的核心收益验证：把 `recordId` 换成随机串后 PK 只回「你们还不是好友」，**换个 id 探测不到任何人**。
  - 注：改的是同学的模块（`friends` 云函数与 `pages/pk` 来自 `ca2adc0`），改动处均已就地写注释说明原因，后续与同学合并时注意这两处。

- **F-06 打卡记录分页加载**（P2，对应文档 **3.6**，顺手修了缺陷 P6）
  - 背景：`getRecords` 云函数本来就支持分页（`event.page`、每页 20、返回 `total`），但 `pages/records` 从不传 `page` → **永远只显示第一页**，记录一多用户就看不到历史。
  - **改造 `getRecords`**：新增 `successTotal`（成功次数，服务端 `count()` 全量统计）与 `hasMore`（`page * PAGE_SIZE < total`，由服务端算，前端不再用已累加的数组长度自己推）；出参改 `pickRecord()` 白名单，**剥掉 `openid`**（原先直接回传 records 原始文档，含 `openid`，与团队白名单约定不符），顺带把 `matched` 归一成布尔；补 `OPENID` 空值兜底、`page` 做 `Math.max(1, …)`。
  - **改造 `pages/records`**：`loadRecords(reset, silent)` 并**返回 promise**（便于 `stopPullDownRefresh` 收尾）；新增 `onReachBottom` 触底加载下一页；**额外加了 `onPullDownRefresh` 下拉刷新**（分页列表光有"加载更多"没有"回到顶部重载"，用户看到一半只能退出重进）；`onLoad` 里就取 `lang`（首屏 loading 与错误提示要用，只在 `onShow` 取会闪中文）。
  - **顺带修缺陷 P6 的核心 bug**：`successCount` 原先是用**当前页**数据统计的（`records.filter(r => r.matched).length`），分页后会变成"已加载页的成功数"、随翻页一路变大。现在统计栏的「总记录 / 打卡成功」两个数字都来自服务端（`total` + `successTotal`），**翻页恒定**。这条值得单独写进报告的"缺陷修复记录"。
  - UI：`records.wxml` 列表底部加 `.list-footer` 三态（加载中转圈 / 上拉加载更多 / 没有更多了）；`records.wxss` 加 `.spinner`（CSS 圆环 `@keyframes` 旋转）与 `.page.dark` 深色规则（页面私有类，全局 `app.wxss` 里没有）；`records.json` 开 `enablePullDownRefresh` 并设 `onReachBottomDistance: 100`。
  - i18n：`records` 分区新增 `loading`（原先是硬编码中文 `'加载中…'`，英文模式会露中文）/ `loadingMore` / `pullUpMore` / `noMore` / `loadMoreFail` 五条 × zh/en，语言包 **327 → 332 条**。
  - 新增 `tools/check-i18n.js`：语言包自检脚本（zh/en 键集合是否一致、每个分区条数、有无空文案），`node tools/check-i18n.js` 一把跑完。**332 条/语言，13 个分区全部 zh/en 对齐**。
  - 不需要新建索引：分页查询 `where({openid}).orderBy('createTime','desc')` 走的正是既有的 **IDX-02**（`records: openid + createTime 降序`）。
  - 涉及模块：`cloudfunctions/getRecords/index.js`、`pages/records/{records.js,records.wxml,records.wxss,records.json}`、`utils/i18n.js`、`tools/check-i18n.js`（新建）、`docs/下一步功能规划与操作说明.md`。
  - ⚠️ `getRecords` 改动过需**重新部署**（文档 3.9.4 已从"不用传"改为必传）；不重传的话前端拿不到 `successTotal`/`hasMore`，记录页「打卡成功」恒为 0、底部一直显示「上拉加载更多」。
  - 文档同步：**1.3 表 P6 标为已修**；3.0 表加 `getRecords` 改造行；**3.6 重写**（保留原始设计 + 新增 3.6.2 已落地与 5 处设计差异、文件清单、索引说明、分页 `skip` 的局限 + 3.6.3 验收用例 **L-01~L-04**）；3.9.4 部署清单 `getRecords` 改必传；6.1 加 L-01~L-04；第 8 节重写（云函数重传清单 + 单账号可跑的验收范围）；5 排期进度与第 2 节 P2 表的 F-06 状态更新；文末文件索引补 `tools/check-i18n.js` 并把语言包条数改为 332。

### 2026-10-17

- **打卡结果反馈动效**（F-07 / P2，文档 3.7）：
  - **成功**：整屏撒花（14 片、每片 `left`/延迟/时长/颜色/尺寸随机，`@keyframes confetti-fall`）+ 居中结果卡（绿色 ✓ 徽章 `result-pop` 放大弹入 + 标题 + 大字 `+10 分` + 「你说的是「…」，相似度 xx%」），2.2s 后自动收起。
  - **失败**：录音按钮 `.shake` 抖动 0.5s + 屏幕上沿滑入的红色提示条 + 震动。
  - 三个关键取舍（都写进了代码注释与文档 3.7.2）：① **用纯 CSS keyframes 而不是 `wx.createAnimation`** —— 一次庆祝要驱动「14 片各自不同的 left/延迟/时长/颜色」+ 卡片弹入，用 `createAnimation` 得维护 15 套实例逐帧 export；② **失败提示条放上方**（文档原本写"底部"，但底部正是「说咒语」按钮，失败后用户马上要重录，压住按钮等于挡住最要紧的操作）；③ **两个浮层都 `pointer-events:none`** —— 只负责显示、不接管交互，所以敢铺满整屏且不加关闭按钮。
  - ⚠️ **浮层是普通 `view` 盖在 `map` 上**：`map` 历史上是原生组件、层级最高（须用 `cover-view`），但基础库 2.7.0(iOS)/2.8.0(Android) 起已支持**同层渲染**，当前客户端都能盖住；若遇极老客户端被遮挡，改 `cover-view` 或把动画限制在面板区域（已记进文档，便于答辩时回答原生组件层级问题）。
  - **「失败」的定义放宽到三种**：念错 / 任务校验失败（`code !== 0`）/ 请求异常（`catch`）—— 原先只有念错改了 tip，从用户视角三种都是"这次没成"，给同一种强反馈。
  - 震动 `wx.vibrateShort({type})` 包 `try/catch` + 空 `fail`（低版本与部分 iOS 机型不支持，震动只是锦上添花，不能因为它报错打断打卡）。
  - 顺带修掉一处**硬编码中文**：`if (r.code !== 0)` 分支里的 `'打卡失败，请重试'` 改为语言包 `failTitleGeneric`（与 F-06 修的 `'加载中…'` 同类问题）。
  - i18n：`index` 分区新增 7 条 × zh/en（`celebrateTitle` / `celebratePoints` / `celebrateSub` / `failTitle` / `failSub` / `failNoHear` / `failTitleGeneric`），语言包 **332 → 339 条**；「+10」的**数字**放代码常量 `CHECKIN_POINTS`、**单位**放语言包（`+{n} 分` / `+{n} pts`）。
  - **音效未做**：`wx.createInnerAudioContext` 需要音频文件，仓库没有合适素材。文档原写「动效与音效」，本轮只做动效，代码位置留在 `showCelebrate()`。
  - **本轮不动任何云函数**（全在前端），所以**没有部署动作**，重新编译小程序即可。
  - 新增 `tools/check-sync.js`：**跨目录重复规则一致性自检**。项目里有几处「同一套规则必须写两遍」的地方（云函数独立打包、前端 require 不到云函数目录），脚本一次全对：① `normalizeSpell` **三处**（`utils/spell.js` / `createPoint/lib/validate.js` / `voiceCheckin`）结果一致；② `SPELL_MIN`/`SPELL_MAX`/`hasMeaningfulChar` 两端一致；③ `CHECKIN_POINTS`（首页庆祝卡片）== `POINTS.checkin`（`getRanking/lib/points.js`）。
    - 检查中曾发现一处差异：`voiceCheckin` 的 `normalize` 写的是 `String(s)`，缺 `s == null ? '' : s` 兜底。当时判为「入参恒为字符串、真实路径触发不到，不改」——**当晚抽 `lib/match.js` 时一并补上了**（见下面的 P9 修复），脚本随之删掉"已知差异"断言，改为三处全样本（含 `null`/`undefined`/数字/布尔）完全一致，并新增第 4 节「判定规则只有一处实现」的防回退断言。
  - 涉及模块：`pages/index/index.js`、`pages/index/index.wxml`、`pages/index/index.wxss`、`utils/i18n.js`、`tools/check-sync.js`（新建）、`docs/下一步功能规划与操作说明.md`。
  - 文档同步：**3.7 重写**（3.7.1 原始设计 / 3.7.2 已落地与 7 处设计差异 + 文件清单 + `check-sync.js` 说明 / 3.7.3 验收用例 **M-01~M-04**）；第 2 节 P2 表 F-07 标已落地；5 排期进度与展示脚本（新增"现场撒花 + 故意念错演示失败动效"两步）；6.1 加 M-01~M-04；6.4 加"提交前跑 check-i18n + check-sync"；第 8 节重写（标题改 10-17、注明 F-07 不需部署）；文件索引补 `tools/check-sync.js`、语言包条数改 339。
  - 本地校验：`pages/index/index.js`、`utils/i18n.js` `node --check` 通过；`check-i18n` 339/339、13 个分区全对齐；`check-sync` 全绿；三份单测回归 **25 + 81 + 84 = 190 条全绿**。
  - **本轮未提交**（含 10-16 晚的 F-06 与隐私整改改动，一并等你在自己机器上 commit & push）。

- **修复 P9：啥也没说也被判「打卡成功」（真机实测发现，P0 级判定缺陷）**
  - 现象：在打卡点范围内按「说咒语」、**什么都不说**（或只有环境噪音），几秒后停止 → 界面直接显示「打卡成功」。
  - 根因：`voiceCheckin` 的通过判定是 `sim >= 0.8 || got.includes(target) || target.includes(got)`。**识别结果为空串时 `target.includes('')` 恒为 `true`**（JS 里任何字符串都「包含」空串），于是「互为包含」这条路把空结果放过去了。顺带暴露第二个洞：**只说咒语里的一个字也算过**（`'明德精工'.includes('明')`）——「互为包含」本意是照顾「说了句话里含咒语」和「长咒语只念一段」，但没给较短一方设下限。
  - 连带影响（比"显示错了"更严重）：这条 `matched: true` 的假记录**真的写进了 `records`**，而 F-03 积分与 F-04 连续打卡/徽章都是**实时从这个集合算**的 → 白送 10 分、白算一天连续打卡、可能白发一枚徽章。
  - 改法：
    1. **判定核心抽到同目录 `cloudfunctions/voiceCheckin/lib/match.js`**（`normalize` / `similarity` / `matchSpell` / `REASON`，不 require 任何依赖）。原来这三样都内联在 `index.js` 里，而它 require 了 `wx-server-sdk` → **本地跑不起来、根本没法单测**，这类"规则写错"只能靠真机撞。同 F-03/F-04/F-05 的 `lib/*.js` 范式。
    2. 识别结果归一化后为空 → `reason = noSpeech`：**不判成功、也不写记录**，返回 `{ code: 0, matched: false, noSpeech: true }`，前端据此显示「没听清」（与「咒语没对上」分开 —— 该做的动作不一样：靠近麦克风 vs 看清咒语）。
    3. 咒语归一化后为空（老数据可能绕过 F-05 校验存进「纯标点咒语」）→ `reason = invalidSpell` 直接报错。**这条不是多余的**：两侧都为空时 `similarity` 的 `a === b` 分支会返回 **1**，不拦会误判成功。
    4. 「互为包含」加下限：**较短一方 ≥ 2 个有效字**（`MIN_CONTAIN_LEN`），一条同时堵掉空串与单字。
    5. 录音只有 44 字节（裸 wav 头、无采样点）时**跳过讯飞**，直接按「没听清」处理 —— 省一次 WebSocket 往返。
  - `normalize` 同时补上 `s == null ? '' : s` 兜底 → 现在与 `utils/spell.js`、`createPoint/lib/validate.js` **三处逐字一致**（旧版 `String(null)` 会得到字符串 `"null"`）。
  - ⚠️ 抽 `lib/match.js` 时把标点过滤表里的 **ASCII 直引号**（U+0022/U+0027）凭视觉抄成了中文弯引号（两者行为不同），被 `check-sync` 扩充后的样本逮住并修正；已在 `lib/match.js` 注释里写明"别凭视觉抄、以码点为准"。
  - 新增 `tools/test-voice-match.js`（**45 条，全部通过**：空/空白/纯标点/null 的回归、只说一个字、相似度 0.8 边界、互为包含两个方向、脏数据咒语、`normalize` 与前端一致）；`check-sync` 样本从 16 扩到 24 条并新增第 4 节防回退断言（谁把判定内联回 index.js 就会红）。
  - 涉及模块：`cloudfunctions/voiceCheckin/lib/match.js`（新建）、`cloudfunctions/voiceCheckin/index.js`、`pages/index/index.js`、`utils/i18n.js`（339 → **341**）、`tools/test-voice-match.js`（新建）、`tools/check-sync.js`、`docs/下一步功能规划与操作说明.md`。
  - 注意：`voiceCheckin` 改的是**云函数**，必须重新部署（带 `lib/` 子目录，上传回执文件数比上次多属正常）；**修复前真机留下的假记录要清掉** —— 控制台 `records` 里筛 `matched = true` 且 `similarity = 0` 删除（正常成功相似度不可能是 0），排行榜/连续打卡会自动恢复（都是实时算的）；若徽章页多解锁了，删 `user_badges` 对应记录即可。
  - 文档同步：1.3 表新增 **P9**；3.0 表加 `voiceCheckin` 第三次改造行；**新增 3.13 节**（3.13.1 现象与根因表 / 3.13.2 五处改法 / 3.13.3 改动清单 / 3.13.4 必须重新部署 / 3.13.5 脏数据清理 / 3.13.6 验收 **V-01~V-04**）；3.9.4 部署清单把 `voiceCheckin` 改成「✅ 必传（第三次）」；6.1 新增 V-01~V-04 与 `test-voice-match` 提示；第 8 节把 `voiceCheckin` 提到重传首位并加脏数据清理提醒；文件索引补 `lib/match.js`、`tools/test-voice-match.js`、语言包条数改 341。
  - 本地校验：`voiceCheckin/index.js`、`voiceCheckin/lib/match.js`、`pages/index/index.js`、`utils/i18n.js`、`tools/*.js` 全部 `node --check` 通过；`test-voice-match` **45 条全绿**；`check-i18n` **341/341**、13 个分区全对齐；`check-sync` 四节全绿（含三处 `normalize` 24 样本一致）；四份单测回归 **25 + 81 + 84 + 45 = 235 条全绿**。

#### 11:10 F-08 / F-09 / F-10 地图交互、点位列表、分享（P2 收尾）

一次做完 3.8 节的三项。**纯前端，不需要部署任何云函数**，重新编译即可。

- **F-08 地图交互**
  - `<map>` 加 `id="map"` 与 `show-location`（蓝点）；右上角浮层加「定位」按钮 → `wx.getLocation` + `setData(center, scale:16)` + `createMapContext('map').moveToLocation()`（后者只为刷蓝点，失败不影响定位，包了 try/catch）。
  - 选中点位后面板出现「导航」胶囊 → `wx.openLocation` 交给微信内置地图。⚠️ 用户点内置地图左上角返回也会走 `fail`（`errMsg` 含 `cancel`），已过滤不当错误。
  - `onMarkerTap` 的选中逻辑抽成 `selectPointAt(index)`，图钉点击与"列表回跳选中"共用。
- **F-09 点位列表页（`pages/point-list` 四件套）**
  - **`getDistance` 从 `pages/index/index.js` 抽到 `utils/geo.js`**（文档 3.8 明确要求）：`getDistance` / `NEAR_LIMIT`(500) / `formatDistance` / `hasCoords` / `attachDistance` / `groupByDistance`，并配 **`tools/test-geo.js` 48 条单测**。
  - 定位 → 算距离 → 分「附近 500 米内 / 其他点位」→ 点条目 `navigateBack` 回首页并选中（首页是 tabBar 页不能带 query，靠 `globalData.pendingPointId` 传一棒，`applyPendingPoint()` 消费后立即清空）。
  - **定位失败不阻塞列表**：照样列出全部点位，只是不显示距离、不做分组（`distance: null` 一律归「其他」，否则会全被当成"附近"）。
  - 卡片内也可直接导航（`catchtap` 与"回首页选中"区分开）；支持下拉刷新、深色、字号、中英文。
- **F-10 分享**
  - `pages/task`：卡片上加 `open-type="share"` 的「分享给好友」按钮 → `onShareAppMessage` 拿到 `from === 'button'` + `data-code`，分享**具体那条任务**（`path: '/pages/task/task?inviteCode=' + code`）；按钮加 `catchtap="noop"` 挡冒泡，否则会连带触发卡片的「复制任务码」。
  - **分享进来的任务码等登录态确定再处理**：`onLoad` 只存 `_pendingCode`，`onShow` 的 `consumePendingCode()` 才弹确认框；未登录只 toast 一次（`_inviteHinted` 防重复）且**保留任务码**，登录回来再走一遍；处理完立即清空，避免每次 onShow 重复弹。
  - `pages/ranking`：分享标题改成「我在声控打卡拿了 X 分（第 N 名）」；顺带把原先硬编码的中英文标题迁进语言包。
- **抽 geo.js 时单测逮到真 bug**：`formatDistance(null)` 返回「0 米」——`Number(null) === 0` 且 `isFinite(0)` 为真；同一个坑在 `hasCoords` 里也存在（会让「没定位」被当成赤道 `(0,0)`，给所有点位算出荒唐距离）。两处都加了显式 null/空串前置判断，并各留回归用例。
- **顺带补强 `tools/check-i18n.js`**：新增第 4 节「扫 wxml 里 `lang.<分区>.<键>` 的引用是否存在」—— wxml 写错键名不报错、只渲染空白，只有翻到那页切到那种语言才看得见；当前 14 个 wxml 全部通过。
- 涉及模块：`utils/geo.js`（新建）、`pages/point-list/`（新建四件套）、`pages/index/{index.js,index.wxml,index.wxss}`、`pages/task/{task.js,task.wxml,task.wxss}`、`pages/ranking/ranking.js`、`app.js`、`app.json`（14 页）、`utils/i18n.js`（341 → **372**，新增 `pointList` 分区 18 条）、`tools/test-geo.js`（新建）、`tools/check-i18n.js`、`docs/下一步功能规划与操作说明.md`。
- 文档同步：**3.8 重写为 3.8.1 原始设计 / 3.8.2 已落地与 6 处设计决定 / 3.8.3 验收 N-01~N-09**；第 2 节 P2 表 F-08~F-10 标已落地；§5 进度与展示脚本（新增"点导航""分享任务给评委""点位列表"三步）；3.9.4 部署清单加"本轮无云函数改动"；3.11 报错速查补 6 条（定位没反应/无蓝点/导航失败/距离全空/分享落错页/分享按钮冒泡）；6.1 加 N-01~N-09 与本地自测说明（**283 条**）；6.4 把"公共函数已抽到 utils"标为已做；第 8 节重写；文件索引补 `point-list`、`geo.js`、`test-geo.js`。
- 本地校验：7 个 JS `node --check` 通过、2 个 JSON 解析通过、14 个页面文件齐全；`test-geo` **48 条全绿**；`check-i18n` **372/372**、14 分区对齐、14 个 wxml 引用全在；`check-sync` 四节全绿；五份单测合计 **48 + 25 + 81 + 84 + 45 = 283 条全绿**；另用临时 mock 脚本（不进仓库）验证了分享路径、任务码流转、列表装饰与 pick 共 **25 条**。

#### 11:30 云函数部署状态核对（`getPoints` 重传确认）

用户口头报「`getPoints` 重新传了」，做了一次**基于本地缓存的取证核对**（不靠记忆、不打扰控制台）：

- 上传回执：开发者工具 `WeappLocalData/localstorage_efc7b5286d3888a463756fabc08d04b2.json` → 顶层 `notice.list`（**注意是 `notice.list`，不是 `notice` → `list`**）：
  - 11:29:55「上传云函数 **getPoints**」`icon=success`，`上传包大小：2.6 KB，文件数量：3`
  - 11:29:40「更新云函数 getPoints 的云调用权限」成功（说明选的是「上传并部署：云端安装依赖」，会连带下发权限配置）
- 本地目录对照：`getPoints/` 正好 3 个文件（`index.js` 4156 B + `package.json` 167 B + `config.json` 45 B = 4368 B）→ 原始 4.3 KB 压到 2.6 KB、文件数 3 对得上，**不是漏传或传错目录**；`grep` 确认本地是改造后版本（`isMine`/`isOfficial`/过滤 `hidden`，注释写明"不回传 creatorOpenid"）。
- 顺带把**整个环境的部署状态一次性核对清楚**：`localstorage_b9faed4cb7c60b89a0fb76913a569870.json` → `tcb.scfMapInEnv`（每个函数带 `modTime` = 最后上传时间），环境 `cloud1-d2gled32od1bdcb02` 共 **14 个函数，全部 `Active`**：

| 最后部署 | 云函数 |
|---|---|
| 10-17 11:29 | `getPoints`（F-05 白名单改造） |
| 10-17 00:47 | `voiceCheckin`（P9 判定修复 3.13） |
| 10-17 00:07 | `getRecords`（F-06 分页） |
| 10-16 23:56 | `login` / `friends`（隐私整改 3.12） |
| 10-16 23:19 / 23:18 | `reportPoint` / `createPoint`（F-05） |
| 10-16 18:07 | `getBadges`（F-04） |
| 10-14 23:29 / 23:04 | `getRanking` / `getPointUsers` |
| 10-14 22:24 | `createTask` / `acceptTask` / `listTasks`（F-01 加固） |
| 10-14 19:32 | `sendCode`（从未改动） |

⇒ **云端代码与仓库一致，没有任何待部署项**，验收可以不受"云函数没传"干扰地跑。

- 文档同步：`docs/下一步功能规划与操作说明.md` 的 3.0 总览表与 3.9.4 部署清单，把 7 处「🟡 待重新部署 / 待部署」全部改为「✅ 已部署 + 日期」，并注明**判定依据是 `tcb.scfMapInEnv` 的 `modTime`**（可复核，不是凭记忆填的）；3.9.4 的函数计数 13 → **14**；另修掉 3.7.2 里一条已过时的「已知差异」说明（`voiceCheckin` 的 `normalize` 缺 `null` 兜底 —— 3.13 抽 `lib/match.js` 时已补上，三处现在逐字一致，`check-sync` 也升级为 4 组检查 / 24 样本）。
- 仍未确认（需控制台看）：`reports` 集合是否已建、IDX-17/IDX-18 是否已建 —— 跑 C-05/C-06 举报用例前要先建。

#### 11:55 F-11 录音清理 + F-12 关于页（P2 收尾，F-01~F-12 全部落地）

P2 最后两项。一件改云函数、一件纯前端。

**F-11 录音文件清理（修 P5，`cloudfunctions/cleanVoice` 新增）**

- 难点：**微信云开发的 `wx-server-sdk` 没有列文件的 API**（只有 `uploadFile`/`downloadFile`/`deleteFile`/`getTempFileURL`），"遍历 `voice/` 目录"写不出来。改成「记录 → 文件」反查：`voiceCheckin` 写 `records` 时存一份 `fileID`，`cleanVoice` 查 `createTime` 早于 7 天前、且带 `fileID` 的记录，分批 `deleteFile`，删完把 `fileID` 清成 `''` 当"已处理"标记。
- 纯逻辑抽到 `lib/clean.js`（`RETENTION_DAYS`/`toMs`/`cutoffOf`/`isExpired`/`pickExpired`/`chunk`，不 require `wx-server-sdk`），配 **`tools/test-clean-voice.js` 59 条**。
- `config.json` 带 `triggers`：`cleanVoiceDaily` = `0 0 4 * * * *`（**每天** 04:00，原文档写"每月"，改成每天：保留期只有 7 天，且函数幂等、有单次上限，跑得勤更省心）。
- 三条硬性约束：① `deleteFile` 的 `fileList` 上限 **50**，超了整批失败 → `chunk` 分批；② 单次最多扫 500 条记录，避免撞云函数超时，超出则回 `truncated: true` 留给下次；③ **幂等** —— 文件本就不存在（errMsg 含 not exist/not found）也算成功，重复跑不会报错。
- 带 `dryRun` 开关：第一次上线可以"只看不删"（控制台「测试」传 `{"dryRun": true}`）。
- `voiceCheckin` 两处改动：① 记录补 `fileID`；② 新增 `dropFile()`，在「没听清」「咒语无效」两条**不写记录**的分支当场删文件 —— 否则文件不被任何记录引用，`cleanVoice` 反查不到，成为永远清不掉的孤儿。删除失败只打日志，绝不影响打卡结果。
- **又一次踩 `Number(null) === 0`**（本项目第三次）：若把 `0` 当合法时间戳，`createTime` 缺失的记录会被算成 1970 年 → 立刻判过期 → **删掉用户录音**。`toMs()` 里 `0`/负数一律返回 `null`，单测专门钉了一组。
- 已知边界：F-11 之前写的记录没有 `fileID`，那些老录音无法自动定位（无列目录 API），只能控制台手工清或留着。文档里写明了。

**F-12 关于页（修 P7，`pages/about` 新增）**

- 结构：头部（图标 + 名称 + 版本徽章 + 简介）→ 这是什么 → 技术栈 → 主要功能 → 团队分工 → **AI 使用说明**（左侧蓝条强调）→ 隐私与数据 → 反馈与联系 → 页脚。
- AI 使用说明单独成块并强调：这是课程硬性要求（未标注按学术不端 0 分），做成"作品自带声明"，演示时可直接翻给评委看。
- 团队分工：`about.js` 顶部 `TEAM` 数组 + `jobKey` 映射职责（中英各一份），**姓名用 `（待填写）` 占位不编造**，改名字只改 `who`，人数不同就增删条目 —— 交作业前必须替换，文件头注释里写了。
- 隐私段落写"录音仅用于当次识别、7 天后自动删除"，与实际实现（F-11）对齐，声明和行为不打架。
- 版本号做成可点复制（`声控打卡游戏 v1.0.0`），答辩时直接贴文档；常量 `APP_VERSION` 在 `about.js` 顶部。
- 接入语言/深色/字号三件套；**职责文案要在 JS 里按语言映射**，所以 `onLoad` 就要取 `lang`（与 `pages/badges` 同一个坑）。
- `pages/mine` 的「关于」cell 从「建设中」toast 改成 `navigateTo`；顺带把退出登录弹窗里硬编码的 `'提示'` 换成语言包 `mine.tip`。
- i18n 新增 `about` 分区 **29 条**、`mine` +1 → **372 → 402 条 / 15 分区**。
- 涉及模块：`pages/about/`（新建四件套）、`app.json`（15 页）、`pages/mine/mine.js`、`utils/i18n.js`；云函数侧 `cloudfunctions/cleanVoice/`（新建 4 个文件）、`cloudfunctions/voiceCheckin/index.js`、`tools/test-clean-voice.js`（新建）。

- 文档同步：新增 **3.14（F-11）/ 3.15（F-12）** 三小节结构（原始设计 / 已落地与设计决定 / 验收用例）；3.0 云函数总览加 `cleanVoice`；3.9.4 部署清单加 `cleanVoice`（函数计数 14 → 待部署的第 15 个）+ 触发器确认步骤；3.9.5 重写为"为什么清理要绕 records 一圈"；6.1 加 **Q-01~Q-06 / G-01~G-05** 与本地自测（**342 条**）；§5 进度改成"F-01~F-12 全部落地"；§8 从"重传云函数"改写为"补部署 + 建集合 + 跑验收"；§9 补"作品内已有 AI 声明"；文件索引更新。
- 本地校验：`cleanVoice` 3 个 JS `node --check` + 2 个 JSON 解析通过；`test-clean-voice` **59 条**；六份单测 **48+25+81+84+45+59 = 342 条**全绿；`check-i18n` **402/402、15 分区、15 个 wxml 引用全在**；`check-sync` 四节全绿；另用临时 mock 脚本验了 about 页渲染/切语言/复制版本/入口跳转共 **13 条**（跑完即删）。


**F-13 UI 品牌化与视觉升级（清新蓝 + 北理工元素）**

- 全局主色从旧藏蓝 `#1f4e79` 换成清新蓝 `#4A90D9`，强调色橙红 `#e05a3a`，金色 `#d4a017`（点亮用），北理工绿 `#2E7D32`。
- 首页顶部加蓝绿渐变品牌横幅：左侧北理工圆形校徽，中间标题"依声游理" + 校训"德以明理，学以精工"，右侧 1940 水印。
- 启动封面（splash）换成校徽 + 依声游理标题，5 秒后自动进首页。
- 项目正式改名："声控打卡游戏" → "依声游理"（导航栏标题、分享标题、关于页同步改）。
- 底部功能键重排：主按钮（开始打卡）全宽渐变，次按钮三列宫格，悬浮卡片风格。
- 多语言适配：品牌条、动态 tab、tabBar 文字全部加中英文映射；修了 `applyTabBarLang` 只映射两个 tab 导致"动态"被覆盖成"我的"的 bug。
- 涉及模块：`pages/index/index.wxss/wxml`、`pages/splash/`、`app.json`、`app.js`（applyTabBarLang）、`utils/i18n.js`、`images/bit-logo.png`（新增校徽图）。

**F-14 点亮地图（已打卡点金色图钉 + 进度条）**

- 已打卡过的点位在地图上从普通蓝色图钉变成金色图钉，直观展示"哪些点已经打过卡"。
- 首页左上角加"已点亮 X / 6"进度条，实时显示打卡进度。
- 后端 `getPoints` 云函数加 `hasVisited` 字段，前端根据这个字段切换 marker 图标。
- 新增 `images/marker/point-lit.png` 金色图钉图标。
- 涉及模块：`cloudfunctions/getPoints/index.js`、`pages/index/index.js/wxml/wxss`。

**F-15 动态社交（底部动态 tab + 点赞 + 评论 + 打卡照片）**

- 底部 tabBar 从两个改成三个：首页 / **动态** / 我的，中间是新增的动态 tab。
- 动态页（`pages/nearby/`）：展示所有人的打卡时间线（头像、昵称、打卡点、咒语、时间），下拉刷新。
- **点赞**：每条动态右下角 ❤️ 按钮，乐观更新（前端先变，失败回滚）；新建 `likeFeed` 云函数，`records` 集合加 `likes` 数组字段存点赞 openid。
- **评论**：每条动态 💬 按钮，点了从底部弹出评论面板（评论列表 + 输入框 + 发送）；新建 `getComments`（查评论）和 `addComment`（发评论）两个云函数；新建 `comments` 集合（存 recordId / openid / nickname / content / createTime）。
- **打卡照片**：打卡成功后（庆祝动效结束 2.2 秒后）弹"拍一张打卡照片？"，选拍照调起相机，拍好自动上传云存储（`checkin-photos/` 目录），然后调 `updateRecordPhoto` 云函数把 `photoFileID` 写回 records 记录；动态里有照片的显示 300rpx 高圆角缩略图。
- `voiceCheckin` 云函数打卡成功后返回 `recordId`，供前端后续关联照片。
- `getNearby` 云函数升级：批量查点赞数（`likesCount`/`isLiked`）、评论数（`commentCount`）、照片（`photoFileID`），批量查用户昵称头像。
- 修了头像/照片云存储 fileID 不能直接给 image 组件当 src 的问题：前端拿到列表后批量调 `wx.cloud.getTempFileURL` 转临时 URL 再显示。
- 涉及模块：`pages/nearby/`（四件套全改）、`pages/index/index.js`（打卡成功后拍照流程）、`cloudfunctions/nearby.js` 改成 `cloudfunctions/getNearby/`（新建）、`cloudfunctions/likeFeed/`（新建）、`cloudfunctions/updateRecordPhoto/`（新建）、`cloudfunctions/getComments/`（新建）、`cloudfunctions/addComment/`（新建）、`cloudfunctions/voiceCheckin/index.js`（加 recordId 返回）、`app.json`（tabBar 三 tab）、`images/tabbar/feed.png` / `feed-active.png`（新增动态 tab 图标）。

### 2026-10-26

- **tabBar 图标尺寸统一**
  - 动态 tab 的 feed 图标原图被压扁、看起来比其他三个小。把 `images/tabbar/feed.png` 与 `feed-active.png` 重生成与首页/消息/我的同尺寸（81×81 选中态、64×64 灰色态）的方形气泡，四个 tab 视觉重量一致。
  - 涉及模块：`images/tabbar/`。

- **设置页新增「个人资料」完善页**（`pages/profile/` 新建四件套）
  - 从「我的 → 设置 → 个人资料」进入；展示并可编辑头像（`wx.chooseMedia` 选图上传云存储 `avatars/`）、昵称、**性别**（男/女/保密 picker 选择，不手输）、**地区**（省/市 picker 选择，不手输）。
  - 头像原圆形显示有空白椭圆裁切问题，改为 `mode="aspectFill"` + 固定宽高 200rpx + 圆形 `border-radius: 50%`，填满不出现空白边。
  - 保存调 `login` 云函数（已有资料更新分支）写回 `users` 集合；我的页头像/昵称同步刷新。
  - 涉及模块：`pages/profile/`（新建）、`pages/settings/settings.wxml/js`、`pages/mine/mine.js/wxml`、`app.json`（注册新页）。

- **动态页升级**（`pages/nearby/`）
  - 顶部加「附近 / 关注」双 Tab：附近 tab 调 `getNearby` 拉所有人打卡动态；关注 tab 调 `getNearby` 带 `feedType=following` 只看好友。
  - 动态支持图文发布：右下角悬浮「+」发心情（文字 + 可选图片），调新建云函数 `publishFeed` 写入 `feeds` 集合（与打卡 records 同源展示）。
  - 自己发的动态长按/右上角出现「删除」按钮，调新建云函数 `deleteRecord` 软删（`deleted: true`），并删云存储照片。
  - 点击动态里的照片全屏预览（`wx.previewImage`）。
  - 云函数 `getNearby` 升级：返回 `feedType`（checkin/mood）、`type`、`content`、`isMine` 字段；批量查点赞/评论/照片；关注 tab 走好友关系过滤。
  - 涉及模块：`pages/nearby/`（wxml/wxss/js 大改）、`cloudfunctions/getNearby/`、`cloudfunctions/publishFeed/`（新建）、`cloudfunctions/deleteRecord/`（新建）。

- **新增第四个 tab「消息」**（`pages/notifications/` 新建四件套）
  - 底部 tabBar 从三个改成四个：首页 / 动态 / **消息** / 我的。
  - 消息页分类展示：收到的点赞、收到的评论、好友请求通知；未读红点角标。
  - 新建云函数 `getNotifications`：按 openid 查 `notifications` 集合，时间倒序、未读优先；支持「全部已读」。
  - 点赞/评论/加好友时同步写通知：
    - `likeFeed` 云函数：点赞非自己的动态时给作者写一条 `{type:'like'}` 通知；
    - `addComment` 云函数：评论非自己的动态时给作者写一条 `{type:'comment'}` 通知；
    - `friends` 云函数 `action=add`：双向各写一条 `{type:'friend'}` 通知。
  - 新增 tab 图标 `images/tabbar/notifications.png` / `notifications-active.png`。
  - 涉及模块：`pages/notifications/`（新建）、`app.json`（tabBar 四 tab）、`cloudfunctions/getNotifications/`（新建）、`cloudfunctions/likeFeed/`、`cloudfunctions/addComment/`、`cloudfunctions/friends/`、`images/tabbar/notifications*.png`。

- **首页欢迎屏迭代（「开启打卡之旅」）**
  - 起因：首页一打开就是地图打卡界面，新玩家进来太突兀。
  - 先加首次进入 3 页 swiper 引导浮层（🗺️ 找打卡点 / 🎤 念咒语 / 👥 社交玩法），底部圆点指示器，新玩家只弹一次（`wx.setStorageSync('guideShown', true)`）。
  - 再加「开启打卡之旅」欢迎屏：冷启动进首页先停在品牌欢迎屏，**用户主动点按钮**才进入下一步——新玩家点完进引导浮层，老玩家点完直接进地图（不自动播放、不直接露地图）。
  - 欢迎屏视觉迭代三版：
    1. 纯品牌蓝 `#4A90D9` 平涂 + 白字 + 白按钮；
    2. 渐变深蓝 + BIT 校徽圆形 + 校训 + 白胶囊按钮（用户反馈"太难看"）；
    3. **最终版**：从网上搜北京理工大学良乡校区甘棠园湖景实拍（教学楼 + 湖面倒影），用 `image_edit` 转成扁平矢量插画风格（蓝绿色调、几何块面、水平色带倒影），存为 `images/welcome-bg.jpg`（1536×2730），全屏做背景，底部叠 `linear-gradient(180deg, transparent → rgba(10,30,65,0.85))` 遮罩保证白字可读，去掉校徽圆形。
  - 交互逻辑：`onLoad` 设 `showWelcome: true`；`onEnterTap()` 关 welcome，按 `guideShown` 判断是否再弹引导；`closeGuide()` 只关引导、不重复 welcome。
  - 涉及模块：`pages/index/index.wxml/wxss/js`、`images/welcome-bg.jpg`（新增）。

- **云函数部署清单（需在开发者工具「上传并部署：云端安装依赖」）**
  - 新建：`publishFeed`、`deleteRecord`、`getNotifications`
  - 改造：`getNearby`（feedType/type/content/isMine）、`likeFeed`（点赞通知）、`addComment`（评论通知）、`friends`（加好友通知）
  - 数据库需在控制台新建 `feeds`、`notifications` 两个集合（权限「所有用户不可读写」，一律走云函数）。

- 注意事项：
  - `guideShown` 是本地 storage，老用户首次看新版欢迎屏时引导不会自动弹（storage 里已有 true），想预览引导效果需在开发者工具 Storage 里删掉该键。
  - `images/welcome-bg.jpg` 约 100KB 左右，已在小程序包体积限制内；如需再压可用 Pillow quality=80。

### 2026-10-26（下午续）

- **四 tab 校园插画背景统一**
  - 从网上搜北京理工大学良乡校区实拍照片，用 `image_edit`（seedream_4.5）转成扁平矢量插画风格，四个 tab 各配一张不同照片、不同色调：
    - **首页欢迎屏**：甘棠园湖景（教学楼 + 湖面倒影），冷蓝色调 → `images/welcome-bg.jpg`
    - **动态页**：白色石拱桥 + 金色垂柳 + 中式凉亭，暖橙秋景 → `images/feed-bg.jpg`
    - **消息页**：银杏道透视（石板路 + 金黄银杏 + 蓝天），金黄蓝调 → `images/notifications-bg.jpg`
    - **我的页**：理科教学楼 + 银杏草坪（浅灰建筑 + 绿草），明快校园调 → `images/mine-bg.jpg`
  - 实现方式：每页 `.page` 下加 `<image class="page-bg">`（`position: fixed` 铺满）+ `.page-mask`（白色渐变半透遮罩）+ `.content`（z-index:2）；卡片改成 92% 半透明白 + `backdrop-filter: blur` 毛玻璃。
  - 我的页深色模式下背景图自动隐藏（`.page.dark .page-bg { display:none }`），保持原深色样式。
  - 涉及模块：`pages/index/index.wxml/wxss`（欢迎屏背景）、`pages/nearby/nearby.wxml/wxss`、`pages/notifications/notifications.wxml/wxss`、`pages/mine/mine.wxml/wxss`、`images/*-bg.jpg`（4 张新增）。

- **头像点击放大预览**
  - 我的页点头像调起 `wx.previewImage` 全屏放大（双指缩放、长按保存）；无头像（昵称首字占位）不触发。
  - 涉及模块：`pages/mine/mine.wxml`、`pages/mine/mine.js`（新增 `onAvatarTap`）。

- **头像高清选择（修放大模糊问题）**
  - 原头像走 `<button open-type="chooseAvatar">` 只能拿微信头像小图（132×132），放大后模糊。
  - 改成：编辑态点头像弹 actionSheet「从相册选高清图 / 拍照」，用 `wx.chooseMedia` + `sizeType: ['original']` 拿原图；头像下方保留「使用微信头像」小按钮（快速但低清）。
  - 涉及模块：`pages/profile/profile.wxml/wxss/js`。

- **内容安全检测（合规）**
  - 新建云函数 `moderation`：
    - 图片检测 `cloud.openapi.security.imgSecCheck`：违规自动删除已上传文件并返回错误；
    - 文字检测 `cloud.openapi.security.msgSecCheck` v2 版（scene=2 评论），违规拒绝；
    - `config.json` 声明 `security.imgSecCheck` + `security.msgSecCheck` 权限。
  - 前端 4 处接入：
    - 动态发布（feed-publish）：先过文字检测 → 上传图片 → 图片过检测 → 才写库；
    - 评论发送（nearby）：发送前过文字检测；
    - 个人资料头像（profile）：上传后过图片检测；
    - 打卡照片（index）：上传后过图片检测。
  - 涉及模块：`cloudfunctions/moderation/`（新建）、`pages/feed-publish/feed-publish.js`、`pages/nearby/nearby.js`、`pages/profile/profile.js`、`pages/index/index.js`。
  - 注意：`moderation` 为新函数需「创建并部署：云端安装依赖」；需小程序已备案并开通内容安全。

- **互动订阅消息（赞/评论提醒）**
  - 模板 ID：`rkifRfeYEoXnC6dV4ay-meqVpu2VbSTsNZfk8iUfqbk`（用户在公众平台申请）。
  - 我的页功能列表新增「消息通知（赞/评论提醒）」入口，点击调 `wx.requestSubscribeMessage` 请求订阅（一次订阅 = 服务端可发一条）。
  - `likeFeed` 云函数：点赞非自己动态时，给对方写 `notifications` 同时调 `cloud.openapi.subscribeMessage.send` 推订阅消息（落地页 `pages/notifications/notifications`）。
  - `addComment` 云函数：评论非自己动态时，给对方写通知同时推订阅消息（内容带评论者昵称 + 评论前 20 字）。
  - 原 `sendDailyReminder`（定时打卡提醒）云函数因模板不匹配，已去掉定时触发器（保留代码不跑）。
  - 涉及模块：`pages/mine/mine.wxml/js`、`cloudfunctions/likeFeed/index.js`、`cloudfunctions/addComment/index.js`、`cloudfunctions/sendDailyReminder/config.json`（去触发器）。
  - 注意：`likeFeed`/`addComment` 改造后需重新部署；模板字段名（thing1/thing2 等）需与公众平台实际模板核对，不匹配会发送报错。


**F-16 星级评价 + 隐藏咒语（核心打卡玩法丰富，F-13 编号已占用故顺延）**

- **星级评价**：打卡成功的相似度不再只是"过了没"，而是分三档 —— ≥ 0.9 三星（念得完美）/ ≥ 0.7 二星（念得很准）/ 其余过关一星。
  - 判定纯函数 `starsOf(sim)` 加在 `voiceCheckin/lib/match.js`（不依赖云环境，本地单测直接测，`tools/test-voice-match.js` +8 条 → **53 条**）。
  - `voiceCheckin` 写入 records 新字段 `stars`（仅成功打卡有值），返回值带回前端；庆祝卡片显示 ⭐⭐⭐/⭐⭐/⭐。
  - `getPoints` 点亮地图升级：查询 records 时多取 `stars`，给每个点位算 `bestStars`（我的历史最高星级）；首页选中点位面板显示"⭐ × N"收集进度。
- **隐藏咒语**：4 个官方点位各配一句隐藏咒语 + 线索，主咒语没念对时念出隐藏咒语同样算打卡成功，且**积分双倍**（+20）。
  - 隐藏咒语贴合北理工元素：文萃楼B「德以明理」（校训上半句）/ 甘棠园7D「学以精工」（校训下半句）/ 综教楼A「延安根军工魂」（红色血脉）/ 文博中心「北京理工大学」（校名）。
  - ⚠️ 关键设计：`hiddenSpell` 明文**只存服务端、getPoints 出参剥掉**，只回传 `hasHidden` + `hiddenClue` 线索 —— 玩家只能靠线索去猜，直接看网络包也拿不到答案。
  - `getPoints` 加了数据迁移：库里旧官方点位缺 `hiddenSpell` 时按名称从种子数据补齐并**写库**（幂等）—— 必须写库而不是临时拼，否则 `voiceCheckin`（直接读库判定）和 `getPoints` 看到的点位不一致。
  - `voiceCheckin` 判定改造：主咒语不匹配时再比一次 `hiddenSpell`，命中则 `isHidden=true`、`targetSpell` 换成实际念对的咒语写库（附近动态展示念的就是隐藏咒语）。
  - 积分双倍：`getRanking/lib/points.js` 加 `POINTS.hiddenBonus = 10`（与打卡基础分 10 叠加 = 20），`calcPoints` 新增 `hiddenTimes` 项；`getRanking/index.js` 聚合时单独统计 `records.matched && isHidden` 的条数（聚合失败按 0 计，不拖垮榜单）。前端副本 `HIDDEN_BONUS = 10` 同步（check-sync 第 3 节校验前后端一致）。
  - 前端庆祝卡：隐藏咒语命中时标题变「✨ 隐藏咒语！」，分数显示 +20，星级前带 ✨；选中点位时提示语追加"✨ 彩蛋线索：xxx"。
- 涉及模块：`cloudfunctions/voiceCheckin/lib/match.js`、`cloudfunctions/voiceCheckin/index.js`、`cloudfunctions/getPoints/index.js`、`cloudfunctions/getRanking/lib/points.js`、`cloudfunctions/getRanking/index.js`、`pages/index/index.js/wxml/wxss`、`utils/i18n.js`（index 分区 +4 条，**568 → 569 / 18 分区**）、`tools/test-voice-match.js`。
- 本地校验：7 个改动 JS 全部 `node --check` 通过；`test-voice-match` **53 条**全绿（含新增星级 8 条）；`test-points` 25 条全绿；`check-i18n` 569/569 两侧一致、wxml 引用键全在；`check-sync` 全绿（含 CHECKIN_POINTS/HIDDEN_BONUS 与云函数 POINTS 一致性）。
- 待部署云函数（右键上传并部署）：`voiceCheckin` / `getPoints` / `getRanking`。

**F-17 剧本任务线（核心玩法结构性升级：散点打卡 → 有剧情的线路远征）**

- 玩法：把 4 个官方点位串成一条「北理溯源线」（文萃楼B → 甘棠园7D → 综教楼A → 文博中心），**必须按顺序依次打卡**，每过一个点亮一幕，完整走完 **+50 分** + 全屏庆祝弹窗。
- 剧本《精工之魂》：以 1940 延安自然科学院为世界观起点——玩家在文博中心发现泛黄笔记，按四幕剧情（明理之火→精工之火→军工之火→精工之魂）收集「精工之火」，最后念出校徽上的名字（隐藏咒语「北京理工大学」）点亮展墙，终章「薪火相传，吾辈接续」。剧本剧情文本中英双语，作为内容数据存 `routes` 集合。
- 数据模型：
  - `routes` 集合存线路定义（routeId / name / desc / bonus / steps[{pointId, story, storyEn}]），一个权威来源，云函数各自独立打包也读同一份数据，避免配置漂移；
  - 线路初始化按**点位名称**从 `points` 集合匹配 `_id` 拼 steps（种子点位 `_id` 是动态生成的，写死配置里拿不到）；点位不全时放弃初始化等下次调用（幂等）。
  - `route_progress` 集合存进度：{ openid, routeId, stepIds(快照), currentIndex, completed, startedAt, completedAt }。
- 云函数：
  - **`getRoutes`（新建）**：返回线路定义（含每幕剧情）+ 每幕点位 hasVisited + 我的进度（currentIndex/completed）；出参白名单，不下发敏感字段。
  - **`voiceCheckin`**：打卡成功后调 `advanceRoute`——该点位是某线路「下一个待打卡点」则推进（首次打第一幕自动创建进度），打到最后一幕 `completed=true`；返回值带 `routeProgress`（含线路名/进度/是否完成）；**失败静默**：线路推进出错不影响打卡结果本身。
  - **`getRanking`**：`lib/points.js` 加 `POINTS.routeBonus = 50` + `calcPoints` 新增 `routeDone` 项；`index.js` 聚合 `route_progress.completed=true` 条数（聚合失败按 0 计，不拖垮榜单）；出参带 `routeDone`。
- 前端：
  - 新建 `pages/route-detail/`（剧本封面 + 进度条 + 分幕剧情列表：幕序号/地点/剧情/咒语/状态 done·current·locked，「去打卡」用 `globalData.pendingPointId` + `switchTab` 回首页选中点位——首页是 tabBar 页无法带 query）。
  - 首页 ghost 按钮区新增「剧本任务线」入口（`goRoute`）；打卡成功且 `routeProgress.completed` 时弹窗庆祝「🎉 线路完成！+50 分」（`showRouteComplete`，前端副本 `ROUTE_BONUS=50` 与云函数 POINTS.routeBonus 一致）。
  - **交互调整（用户反馈后）**：剧本任务线从「独立页面」改为「首页浮层」——点欢迎屏「开启打卡之旅」（`onEnterTap`）或首页「剧本任务线」按钮（`goRoute`）都在首页弹出 `route-mask` 全屏浮层（半透明遮罩 + 居中卡片 + scroll-view 滚动），右上角 ✕ 与底部「手动关闭」按钮关闭；关闭后首次进入才补引导。浮层内「去打卡」直接 `selectPointAt` 选中点位（首页就在当前页，无需 switchTab），点位未加载完时回退 `pendingPointId` 机制。原独立页 `pages/route-detail/` 保留文件但不再有入口。
  - **Bug 修复：`暂无剧本线路` 的根因（用户真机复现）**——云环境里 `points` 集合**非空但缺官方点位**（如已有玩家自建点，getPoints 只在集合为空时插种子），getRoutes 按名称匹配官方点失败就整体放弃初始化，线路永远为空。修复：getRoutes 增加 `SEED_POINTS_FOR_ROUTE`（与 getPoints 的 SEED_POINTS 一致）与 `ensureOfficialPoints()`——初始化线路前**按名称补齐缺失的官方点位**（creatorOpenid='admin'，幂等），再拼 steps 建线路，环境自动自愈。前端空态同时区分「无线路」（📜 + 手动关闭）与「加载失败」（⚠️ + 错误文案 + 重新加载按钮，`routeError` 字段），云函数调用失败不再伪装成空态。i18n routes 分区 +2（errLoad/retry，→ 17 条/侧，全表 588/588）。
  - `app.json` 注册 `pages/route-detail/route-detail`；`utils/i18n.js` 新增 `routes` 分区（**第 19 分区**，zh/en 各 16 条 → **585 条/侧**），index 分区 +2（routeEntry/ok）。
- 涉及模块：`cloudfunctions/getRoutes/`（新建 3 件套）、`cloudfunctions/voiceCheckin/index.js`（advanceRoute + routeProgress 返回）、`cloudfunctions/getRanking/lib/points.js` + `index.js`、`pages/route-detail/`（新建四件套）、`pages/index/index.js/wxml`、`app.json`、`utils/i18n.js`。
- 本地校验：6 个改动 JS 全部 `node --check` 通过；`test-voice-match` 53 条全绿；`test-points` 25 项全绿；`check-i18n` 586/586 两侧一致、wxml 引用键全在（routes 分区 15 条/侧，含 close），index.wxml 浮层无新增硬编码（剩余 9 处硬编码均为 point-detail/index/mine 历史遗留，非本次引入）；`check-sync` 全绿；`check-json` 全绿（含 route-detail.json 注册）。
- ⚠️ **首次部署必做（真机复现 -502005 后补充）**：剧本任务线新增 **`routes`** 与 **`route_progress`** 两个数据库集合，云开发不会自动创建——必须在云开发控制台 → 数据库 → 新建集合（两个都要建），否则 getRoutes 报 `collection not exists`。getRoutes 已对 -502005 返回友好指引（"请在云开发控制台新建集合 routes 与 route_progress"）；前端空态改为显示云函数返回的具体错误（不再统一显示"请确认已部署"），i18n 文案相应调整。
- **UI 修复（真机截图反馈）**：① `bonusTip` 占位符 `{n}` 之前在 wxml 直接绑定显示成 `+[n]`——改为 JS 里 `i18n.format` 填充后存 `routeData.bonusTipText` 再展示（中英两侧都正确显示 +50）；② 浮层内容无法下滑——根因是 `route-panel` 只有 `max-height` 无固定高度、scroll-view 拿不到确定高度，改为 `height:82vh` + `.route-body` 加 `height:0; flex:1`（flex 容器里 scroll-view 可滚动的标准做法）。
- **UI 迭代（用户选定 剧本化+动画+空态插画）**：
  - **剧本化**：getRoutes 每幕数据加 `actName`（明理之火/精工之火/军工之火/精工之魂，中英双语）出参下发；首页浮层与 route-detail 页每幕头部显示 🔥/✨ 火焰图标 + 幕名（前三幕🔥，终章✨），状态色联动（done 绿 / current 蓝）；封面加「🕯️ 1940 · 延安自然科学院」红色印章徽章 + 底部装饰线「—— 精工之魂 · 四幕之旅 ——」（迁入 i18n `coverSeal`/`coverDivider`，中英双语，→ routes 分区 19 条/侧，全表 **590/590**）；通关态进度条变金色渐变并微微发光（`routeGoldGlow` pulse 动画）。
  - **浮层进出场动画**：遮罩淡入 + 面板 slide-up 入场（`routeMaskIn`/`routePanelIn`）；关闭/去打卡走统一淡出（新增 `routeClosing` 状态，250ms 后移除，防重复点击）。
  - **空态插画**：动态页空态、打卡记录空态加「emoji 圆形渐变底插画」样式（190rpx 圆 + 蓝绿渐变 + 投影，📍/📭），评论空态加 💬 图标 + 居中排版。
- 待部署云函数（右键上传并部署）：`getRoutes`（新建）/ `voiceCheckin` / `getRanking`。
- **F-18 动态「去这里」**：动态卡片里的打卡点标签现在可点击（有 pointId 的记录）——点击后经 `app.globalData.pendingPointId` + `switchTab` 回首页地图并选中该点位（复用剧本任务线「去打卡」的既有机制），方便看到别人的打卡地直接去打卡。实现：`getNearby` 出参加 `pointId`（records 里本就存有该字段，早期记录兼容空值）；前端 `onPointGoTap`；标签改为蓝渐变底 + 白字 + 「› 去这里」提示（无 pointId 时保持原浅蓝样式不可跳）；i18n nearby 分区 +1 `goHere`（→ 全表 **595/595**）。⚠️ **需重新部署 `getNearby` 云函数** 后新记录才带 pointId。**修复（真机反馈「只跳首页不定位」）**：`applyPendingPoint` 与 `onRouteGoCheckin` 选中点位后只设 `scale` 没把地图中心移到点位经纬度——补 `center: {latitude, longitude}` setData，动态「去这里」/点位列表/剧本「去打卡」跨页跳转后地图都会直接跳到目标点位。

- **F-18 UI 迭代（用户选定 点亮动画+首页网格+排行榜动效+动态瀑布流，纯前端无云函数改动）**：
  - **打卡点亮动画**：打卡成功瞬间地图上播放金色波纹扩散动画（`lit-ripple` 三环 ring 1.6s 依次延迟扩散，z-index 8 于地图之上工具之下，自动收起）；点亮进度条同步 `bump` 跳动（0.6s scale 脉冲）。新增 `refreshLitPoint(pointId)`——打卡成功后**本地即时**把该点位 `hasVisited` 置 true、重建 markers（金色图钉）、同步 `visitedCount/litProgressText`，不再等下次拉 getPoints 才变金色（此前打卡成功图钉要等刷新才点亮）；`playLitRipple` 防重复（litRipple 期间忽略）。
  - **首页功能键（经三轮方案迭代，最终定稿「减法宫格」）**：第一版 2×3 横排小卡、第二版「1+2 通栏主卡」均被用户否决；按用户选定方案最终定为——首页只留 **4 个主入口**（剧本任务线📖渐变高亮格 + 排行榜🏆 + 点位列表📍 + 打卡记录📝）排 2×2 方阵，选中点位时自动追加「点位详情/创建任务」变 2×3 完整方阵（无悬空）；**「创建点位」入口从首页移入点位列表页**（底部悬浮渐变按钮「＋ 创建打卡点」，pointList 分区新增 `createPoint` 键）。竖排图标卡样式沿用（图标 40rpx + 文字、白→淡蓝渐变底、圆角 24rpx），剧本格蓝青渐变白字。
  - **排行榜动效**：榜单项依次 fadeInUp 入场（`rankIn` 0.45s + wxml style 注入 `index*60ms` 延迟，玩家榜/点位榜共用）；**前三名显示 🥇🥈🥉 奖牌**（新增 `medalOf()` 辅助函数，`rankMedal` 字段替代数字）；**我的名次高亮**升级——金色边框 + 淡金渐变底 + 金色微光 box-shadow。
  - **动态页（经四轮方案迭代，最终定稿「单列精致信息流」）**：双列方案（widthFix 随图高 → 固定 240rpx → 大头卡 400rpx）连续三轮被用户否决，最终按用户选定回**单列朋友圈风**——头像 80rpx 在左、内容在右（`.feed-content`），卡片白底圆角 24rpx 柔和阴影，作者条（昵称截断+时间+删除）置顶，**照片 4:3 圆角 16rpx**（内容宽约 558rpx × 高 420rpx，不再受窄列挤压），操作条纯图标+数字无分隔线。移除双列分列逻辑（`leftCol`/`rightCol`、`splitCols`/`syncCols` 全部删除），直接 `wx:for="{{list}}"` 渲染，点赞/评论/高亮路径更新逻辑简化。深色模式 `.page.dark .feed-item` 适配保留。
  - 涉及模块：`pages/index/index.js/.wxml/.wxss`、`pages/ranking/ranking.js/.wxml/.wxss`、`pages/nearby/nearby.js/.wxml/.wxss`、`utils/i18n.js`（index 分区 +1 → 93 条/侧，全表 **591/591**）。
  - 本地校验：`node --check` 通过（index/ranking/nearby/point-list 改动 JS）；`check-i18n` 593/593 两侧一致、wxml 引用键全在（剩余 9 处硬编码中文仍为 point-detail/mine 历史遗留，非本次引入）；`check-json` 全绿。无需重新部署云函数（无后端改动）。

### 2026-10-26（补记：热力图 / 点位详情 / 图钉 / 排行榜时间筛选）

#### 本次新增功能

**1. 打卡热力图（我的页）**
- 新建云函数 `getHeatmap`：返回最近 12 周每天打卡次数
- 我的页邀请码卡片下方新增 GitHub 贡献图风格热力日历，绿色格子深浅表示当日打卡次数
- 空灰色、未来日期透明，下方有"少→多"图例
- 仅展示，进入我的页自动拉取

**2. 点位详情页**
- 新建云函数 `getPointDetail`：返回点位信息、最近打卡照片墙（12张）、打卡次数排行（前5名）
- 新建页面 `pages/point-detail/` 四件套（js/wxml/wxss/json）
- 首页地图点图钉后，底部面板新增"点位详情"按钮，点击进入
- 详情页含：点位名/咒语/总打卡数、九宫格照片墙（可点开放大预览）、打卡次数排行
- 已在 app.json 注册新页面

**3. 地图图钉样式更换**
- 原圆形徽章风格被否，改为经典水滴形定位图钉
- 三种状态：官方蓝、自建橙、已打卡金
- 白色背景已抠除变透明 PNG，尺寸 80×80 源图，地图显示 30×30

**4. 排行榜时间筛选**
- 云函数 `getRanking` 加 `period` 参数（week=7天 / month=30天 / all=全部）
- 玩家榜聚合（records 统计 + 连续打卡日统计）和点位榜聚合都加了 createTime 时间过滤
- 前端排行榜页"玩家榜/点位榜"tab 下方新增胶囊切换条：本周 / 本月 / 总榜
- 切换时重新拉数据，三个时间范围共用同一套积分规则

#### 涉及文件

- 新增云函数：`cloudfunctions/getHeatmap/`、`cloudfunctions/getPointDetail/`
- 修改云函数：`cloudfunctions/getRanking/index.js`（加 period 参数）
- 新增页面：`pages/point-detail/`
- 修改页面：`pages/mine/mine.wxml/wxss/js`（加热力图）、`pages/index/index.wxml/wxss/js`（加点位详情按钮 + 图钉尺寸 30）、`pages/ranking/ranking.wxml/wxss/js`（加时间筛选）
- 替换图钉：`images/marker/point-official.png`、`point-custom.png`、`point-lit.png`
- 修改 `app.json` 注册新页面

#### 待办（需用户在开发者工具操作）

- 上传部署新云函数：`getHeatmap`、`getPointDetail`
- 重新部署修改过的云函数：`getRanking`
- 重新编译预览效果

### 2026-11-01 · F-19 消息页升级

- **范围**：用户从 8 个升级方向选定 ①类型图标彩色化 ④一键已读/长按删除 ⑥好友通知跳 PK 页。
- **类型徽标**：头像右下角 38rpx 圆形徽标三色区分——点赞红❤(like, #ff6b6b) / 评论蓝💬(comment, #4a90d9) / 好友绿👥(friend, #4caf50)，白描边不遮头像。
- **一键全部已读**：列表顶部右侧胶囊按钮（仅存在未读时显示），点击调云函数 `action:'markAllRead'`（where toOpenid+read:false 批量置读）→ 本地列表全置已读 + 移除 tabBar 角标 + toast；**长按单条删除**：ActionSheet「删除该消息」→ 云函数 `action:'delete'`（where `{_id, toOpenid}` 校验归属防删他人消息）→ 前端重拉刷新列表与角标（不带 markRead，避免误标其他未读）。
- **好友通知跳转**：friend 通知点击从 user-profile（对方主页）改为直接进 **PK 页**（`/pages/pk/pk?friendRecordId=`，pk 页 onLoad 收 autoFriendRecordId 自动开战）。
- **i18n**：notifications 分区 8→11（markAllRead / markAllDone / deleteItem，zh+en 双写，全表 **598/598**）。⚠️ **需重新部署 `getNotifications` 云函数**（新增 action 分支）。

### 2026-11-01 · F-20 防作弊 + i18n 硬编码清零

- **防作弊（云函数端最终防线 + 前端联动）**：
  - **定位距离校验**：`voiceCheckin` 必须收到 `event.latitude/longitude`（前端 checkIn 时 `wx.getLocation` 存 `_loc`，录音停止后随调用上传），云函数 haversine 算与打卡点直线距离，**>300 米拒绝**（`errCode:'too_far'`）并删除该录音；无定位直接拒绝（`errCode:'no_location'`）。校验放在**讯飞识别之前**——既防刷分又省一次讯飞调用。前端已有 inRange 围栏门禁（录音按钮 `wx:if="{{inRange}}"`），云函数兜底防"改前端/模拟器绕过"。haversine 实现已用三组已知坐标自测（赤道 1°≈111km、北纬 39.9° 0.01°≈853m，误差 <1%）。
  - **同日同点限一次**：非任务打卡时，查 records `{openid, pointId, dayKey, matched:true}` 已存在 → 拒绝（`errCode:'duplicate_today'`）；**任务打卡豁免**（避免"上午普通打过、下午接任务还要再打"被误伤）。dayKey 计算上移到校验处（原写记录处删除，复用同一变量）。
  - **前端 errCode→i18n 文案映射**：`no_location/too_far/duplicate_today` 走语言包（切英文不露中文），其余失败仍直显服务端 msg。
- **i18n 硬编码清零**（全表 **616/616**）：point-detail 页整体接入 i18n（新 `pointDetail` 分区 9 键，wxml 7 处 + js 3 处，含 `spellFormat/totalFormat/rankCount` 格式化预拼）；mine 热力图标题与图例（少/多）；ranking 周期切换（本周/本月/总榜）；splash 启动封面接入 i18n（复用 index 分区 welcomeTitle/Slogan/Sub）。login/profile 的单字视觉图标（微/机/客、人/客）属装饰元素，保留不译。
- ⚠️ **需重新部署 `voiceCheckin` 云函数**（防作弊新逻辑）。⚠️ 开发者工具调试：默认模拟定位离打卡点数千公里会全被拒——请在开发者工具「定位」菜单把模拟位置设为北理工（如文萃楼B 39.7xx,116.1xx），真机在校园内正常。

### 2026-11-01 · F-21 评论回复 + 数据大屏

- **评论回复 / @（社交闭环）**：评论面板每条评论新增「回复」按钮 → 输入框变为「回复 @昵称」（蓝底标签可点击 ✕ 取消）；评论内容前显示 `@被回复者`（replyToNickname 蓝字）；提交带 `replyTo`。云端：`addComment` 支持 `replyTo` 参数并写入评论；被回复者（非本人、非动态主人，避免重复通知）收到 **type='reply' 通知 + 订阅消息推送**（复用评论模板）；`getComments` 出参加 `replyTo/replyToNickname`（被回复评论作者 openid 并入用户联查）。消息中心 `actionText` 新增 reply 分支，点击同评论通知一样跳动态高亮。i18n：nearby +3（reply/replyTo/replyPlaceholder）、notifications +1（actionReply）→ 全表 **620/620**。
- **数据大屏（答辩投屏亮点）**：
  - `getDashboardData`（新建云函数）：聚合返回今日/累计打卡、活跃玩家、已点亮/总点位（records matched:true 聚合去重）、最近 10 条打卡（昵称/点位/咒语）、打卡次数榜 TOP10（聚合 group openid）、剧本完成率（route_progress 去重 openid）、点位热度 TOP10（聚合 group pointName）。口径与 voiceCheckin 一致（dayKey 按 UTC+8）。
  - `dashboard/index.html`（独立目录，项目根下）：深蓝科技风大屏，ECharts 点位热度横向条形图 + 剧本通关率仪表盘，北理工校徽/1940 水印/蓝金配色；指标卡数字滚动动画、最近打卡滑动入场、TOP3 金银铜高亮；**30 秒自动刷新**。
  - **接入方式**：云开发控制台 → HTTP 访问服务 → 添加 `getDashboardData` 路由 → 把 `<环境ID>` 填进 HTML 顶部 `API_URL`；未配置时自动展示演示数据并在右上角标注「演示数据」，保证答辩不翻车。
  - **实时接入排障链（2026-11-01 已打通 ✅）**：① 路由跨域 SDEFAULT → 改为「已开启」；② Web SDK CDN 2.7.0 实为 404 → 换 1.7.2，浏览器直连 tcb-api 仍被网关 CORS 拦（需 Web 安全域名白名单，未继续）→ 最终回归 **HTTP 网关 fetch 优先 + Web SDK 兜底** 双数据源；③ 接口报 FUNCTIONS_INVOCATION_FAILED → 控制台「测试」定位为 **Cannot find module 'wx-server-sdk'**：新函数目录缺 package.json，云端装不了依赖 → 补 package.json（wx-server-sdk ~2.6.3）+ 右键「上传并部署：云端安装依赖」（Updating 状态冲突需等待重试）→ 接口返回真实 JSON ✅。函数重写为逐段容错（任何一段聚合失败只影响该指标，不整抛）。
- ⚠️ **需部署云函数**：`addComment` / `getComments`（评论回复）、`getDashboardData`（大屏）。
- **小程序内置数据大屏（免费方案落地，替代付费跨域）**：浏览器直连云开发网关受 CORS 限制，跨域配置/Web 安全域名在用户控制台版本不可用或需付费 → 新增 `pages/dashboard` 小程序页面，**`wx.cloud.callFunction` 原生调用 `getDashboardData`**（零跨域、零付费、零配置）。深蓝科技风 + 校徽 + 1940 水印 + 蓝金配色：指标卡 2×2（今日/累计/活跃/点亮点位）、最近打卡、排行榜 TOP5（前三 🥇🥈🥉）、点位热度进度条、剧本完成率金色环形（conic-gradient）；30 秒自动刷新；接口失败兜底演示数据并标注「演示数据」。入口：「我的」页功能列表首项「📊 数据大屏」。i18n 新增 `dashboard` 分区 21 键 + `mine.dashboard` → 全表 **642/642**（check-i18n 全绿）。**顺手修复 F-21 遗留**：nearby 页回复按钮/回复标签的 i18n 引用原指向 `lang.nearby.reply`（键实际在 records 分区）→ 已改指向 `lang.records.reply/replyTo/replyPlaceholder`。网页版大屏（GitHub Pages）保留作投影/手机备用（演示数据兜底），答辩主角为小程序版。

### 2026-11-02 · F-22 新手实操引导

- **锚点式三步引导**：在原有 swiper 功能介绍（找到打卡点/念出咒语/邀请好友）基础上，新增一层「实操引导」——swiper 引导关闭后（或登录后直接进入时），以半透明遮罩 + 呼吸光晕高亮真实 UI：① 高亮地图区域（点击图钉选点位）→ ② 高亮底部录音按钮（进入范围后念出咒语）→ ③ 高亮点亮进度条（打卡成功点亮地图）。底部步骤圆点 + 「下一步/开始探索」按钮，右上角「跳过引导」可随时退出。
- **触发与记忆**：已登录 && 本地无 `guideStepShown` 标记才显示；完成或跳过后写 storage，不再打扰。与 swiper 欢迎引导（`guideShown`）互斥不叠加（closeGuide 后才触发锚点引导）。
- **实现**：`index.js` 新增 `guideStep` 状态 + `onStepNext/onStepSkip/finishStepGuide/_stepGuideShown`；`index.wxml` 新增 `sg-` 前缀引导浮层（避开既有 `guide-` 样式命名）；`index.wxss` 新增呼吸脉冲动画与气泡卡片。i18n 新增 7 键（guideSkip + guideStep1~3T/D）→ 全表 **649/649**（check-i18n 全绿）。
- 纯前端改动，不动数据库/云函数，答辩演示对评委友好。

### 2026-11-05 · F-23 单元测试补全 + 探索迷雾 + README 架构图

#### 1) 云函数纯函数单测补全（防作弊终于可测）
- **抽出防作弊纯函数**：`voiceCheckin/lib/geo.js`（haversineM + CHECKIN_MAX_DIST）、`voiceCheckin/lib/guard.js`（`dayKeyBJ` UTC+8 自然日 / `judgeDistance` / `judgeDuplicate` / `isCoordNum`）。`index.js` 只做编排调用，不再内联判定。
- **发现并修掉真实缺陷**：`isFinite(null) === true`、`isFinite('') === true` —— 前端传空定位时会被当成 `0,0`（赤道），玩家收到的是「离打卡点太远」而不是「请开启定位」。新增 `isCoordNum()` 显式排掉 null/undefined/空串，且 `index.js` 改为传原始 `event.latitude/longitude`（不再先 `Number()`，否则 null 已被抹成 0）。
- **新增 `tools/test-guard.js`（34 条）**：299.9m 放行 / 300.1m 拒绝、缺定位与脏点位 `no_location`、自定义阈值、`UTC 16:30 → 北京次日` 跨日、跨年边界、任务打卡豁免、字符串脏值不放行。
- **新增 `tools/test-all.js`**：一键跑 7 个测试脚本（咒语匹配 53 / 积分 25 / 徽章 81 / 点位校验 84 / 录音清理 59 / 前端 geo 48 / 防作弊 34 = **384 条断言**），任一失败整体 exit(1)。

#### 2) 地图探索迷雾
- 首页地图叠加**径向雾层** `map-fog`（中心透明、四周渐浓，图钉始终可辨），不透明度随点亮进度线性递减：0 点亮 0.72 → 全点亮 0.14；打卡成功时波纹扩散 + 雾短暂散到 0.02，1.6s 后按新进度重新聚拢（`transition: opacity 1.1s` 自动过渡）。
- 点亮进度条下方新增 `fog-hint` 胶囊提示：`🌫 迷雾已散去 {percent}%` / 全点亮 `✨ 迷雾散尽，地图已点亮`（i18n +2 键，全表 **654/654**）。
- 暗色模式单独配色；`_fogOf` / `_fogPatch` 统一在 3 处 setData（拉取点位 ×2、本地点亮 ×1）合并，避免多处重复计算。

#### 3) README + 架构图
- 仓库 `README.md` 从两行扩成完整文档：功能矩阵、技术栈、**Mermaid 系统架构图**（小程序/云函数/外部服务/数据库四层）、**打卡时序图**（防作弊 → 讯飞 → 匹配 → 写库 → 点亮）、目录结构、32 个云函数分域清单、12 张集合表、本地运行 7 步、质量保障说明。
- 测试与校验入口统一在 README 里可复制执行。

#### 部署提醒
- `voiceCheckin` 云函数**有改动**（index.js + 新增 lib/geo.js、lib/guard.js）：需右键「上传并部署：云端安装依赖」重新部署一次，否则线上仍是旧的防作弊逻辑。

### 2026-11-10 · 全项目代码审查（上线前风险清单 P0~P3）

> 本条为当时的审查记录（仅分析、未改代码），按 P0→P3 排列，至今仍可作为上线前的检查清单。

- 实测：`node tools/test-all.js` 7 组脚本全通过（400+ 断言）；`check-i18n / check-json / check-require / check-sync` 四条一致性校验全绿。代码层基础质量扎实，缺口集中在上线合规、安全、并发稳定性、性能与演示体验。
- P0 实测结论：
  - 讯飞 APPID/APIKey/APISecret 明文写死在 `cloudfunctions/voiceCheckin/index.js:19-21`，已进 Git 历史（commit `c3f7e80`），remote 为公开 GitHub 仓库，必须轮换 + 环境变量。
  - 基础库 `libVersion 3.0.0`，用了录音/定位/相册，但全仓库无 `onNeedPrivacyAuthorization` / `requirePrivacyAuthorize` / `getPrivacySetting`；后台《用户隐私保护指引》需声明发布，否则真机录音被拦、提审驳回。
  - `sendCode` 演示模式把 devCode 明文返回，`login` 按 phone 查用户不校验 openid → 可登录他人账号；`sms_codes` 明文、无限流、无错误次数限制。
  - `addComment` / `likeFeed` / `login` 用了 `cloud.openapi` 但 config.json 是 `openapi: []`；`sendDailyReminder` 有 openapi 权限但**没有 timer 触发器**（全项目只有 `cleanVoice/config.json` 有 timer），每日提醒实际不会自动运行。
- P1：`voiceCheckin` 的 count()→add() 非原子会重复计分；`recognize()` 8000B/帧一次性发完（官方 40ms/1280B）、`encoding:'wav'` 与 `audio/L16` 混用、无超时兜底；防作弊只校验前端传的经纬度；`moderation` 只在前端调用，`publishFeed`/`addComment` 服务端直接写库。
- P2：`sendDailyReminder` 的 `.get()` 无 limit（云函数端上限 100 条）会漏发；getRanking 6+ 次全表 aggregate 且积分不落库；微信登录与手机号登录会给同一 openid 建两条 users 档案；前端 `index.js:19` 存了积分规则副本与服务端两处维护，`check-sync.js` 未覆盖。
- P3：音效未做（F-07 遗留）；仅 4 个官方种子点位且集中在几百米内；主包约 1.2M（4 张背景 jpg 共 458K）、23 页全主包无分包无 `lazyCodeLoading`；文档自列的真实短信、超时任务定时触发器、AI_USAGE.md 仍未完成。
- 项目自有文档 `docs/下一步功能规划与操作说明.md` 第 8 节列了"一直没确认过"的数据库索引 IDX-07~10/16/17/18，建议上线前核对。

### 2026-11-10 · F-24 打卡并发幂等 + 讯飞链路加固 + 启动页隐私授权

#### 1) 打卡写入幂等（防并发重复计分）
- 新增 `voiceCheckin/lib/idempotency.js`：给「成功打卡」记录生成确定性 `_id`（openid + pointId + dayKey，任务打卡再拼 taskId），把「同人同点同日唯一」交给数据库主键保证；**失败记录不占键**，避免「念错一次再念对」被自己挡住。
- `voiceCheckin/index.js` 写记录时带 `_id`；`add()` 抛主键冲突 → 二次查重确认 → 返回 `duplicate_today` 并删掉本次录音。原前置 `count()` 查重保留（省一次讯飞调用）。
- 新增 `tools/test-idempotency.js`（27 条）：稳定性、区分度、任务豁免、脏字符收敛、冲突错误识别。

#### 2) 讯飞 IAT 发送规范与超时兜底
- 新增 `voiceCheckin/lib/audio.js`：按 RIFF chunk 定位 `data` 段剥出裸 PCM（不再无脑 slice(44)）、按官方 40ms/1280B 分片、自适应超时（12~20s）。
- `recognize()` 改为 `encoding:'raw'`、逐帧按 40ms 间隔发送、单帧时补空末帧（status=2）；统一 `finish()` 收口清理定时器与连接，补 `close` 事件兜底，保证任何异常下 Promise 都会结束。
- 识别失败（超时 / 鉴权 / 断连）在主流程捕获 → 删录音 → 返回 `recognize_failed`；前端 errMap 加双语文案（i18n index 分区 +1 键）。
- 新增 `tools/test-voice-audio.js`（25 条）：WAV 头剥离（含 LIST chunk）、分片字节守恒、超时上下限。

#### 3) 启动页微信隐私授权
- `app.json` 显式开启 `__usePrivacyCheck__`。`splash` 页用 `wx.getPrivacySetting` 查询 `needAuthorization`，需要时弹中英双语浮层（`<button open-type="agreePrivacyAuthorization">` + `wx.openPrivacyContract`），**暂停 5 秒倒计时**等用户处理；低版本基础库自动放行。
- i18n 新增 `privacy` 分区 6 键 + `index.checkinRecognizeFailed` → 全表 **661/661**。
- ⚠️ **代码改不了的前提**：仍需在小程序管理后台「设置 → 服务内容声明 → 用户隐私保护指引」声明麦克风 / 位置 / 相册（用途要与代码一致）并**发布**，声明约 5 分钟后生效；未声明时对应接口会被平台直接禁用（`errno 112` / `appid privacy api banned`）。不弹自定义浮层时微信会用官方弹窗兜底。

#### 4) 校验结果
- `node tools/test-all.js`：9/9 脚本、**436 条断言**全绿；`check-i18n / check-json / check-require / check-sync` 四条闸门全部通过；改动 JS 全部 `node --check` 通过。

#### ⚠️ 需用户在控制台操作
- **重新部署 `voiceCheckin`**（新增 lib/idempotency.js、lib/audio.js，且 index.js 有改动），否则线上仍是旧逻辑。
- 建议把 `voiceCheckin` 云函数**执行超时调到 30s**（录满 10s 音频约需 10s 发包）。
- 配置并发布《用户隐私保护指引》（见第 3 节）。
- 讯飞凭据仍硬编码在 `voiceCheckin/index.js` 且已进公开 Git 历史 —— 需轮换密钥并改用环境变量（本轮未改，避免打断现有联调）。

### 2026-12-02 · F-25 UI 一致性修补 A 包

#### 1) 设计取值收敛（纯样式，无逻辑改动）
- **字号**：39 档 → 27 档。22/23rpx 统一提到 24rpx（小字可读性），奇数档 25/27/29/31/33/35/37/41/47/66 归整到相邻偶数档，共 123 处。
- **圆角**：25 档 → 卡片类统一 16/24/32 三档（60 处）。**35 处胶囊按钮（半径≈高度一半）与圆形（50% / 999rpx）原样保留**；3 处复合圆角对齐到 32。
- **阴影**：32 种 → 通用卡片 / 按钮 / 浮层各 1 档（19 处）。金色光晕、点亮波纹、高亮环、暖色系卡片阴影属特效，不参与收敛。
- 收敛后自查：496 处 `font-size` 声明中「固定高度或行高小于字号」的溢出风险 **0 处**。

#### 2) 深色模式补齐
- 新增 `login` / `feed-publish` / `notifications` / `user-profile` / `nearby` 五页的页面级 `.page.dark` 规则。此前通用类由 `app.wxss` 兜底，这次补各页特有元素（输入框、弹层、卡片、评论面板等）。
- `nearby` / `notifications` 补 `page-bg` / `page-mask` 深色隐藏（对齐 `mine` 的既有做法），`content` 同步 `z-index: auto`。
- `agreement` 由 `app.wxss` 的 `.doc-title` / `.doc-update` / `.section-c` 覆盖已足够；`splash`（固定渐变封面）与 `dashboard`（恒为深蓝大屏）本身不随主题切换，未加规则。
- ⚠️ 导航栏与 tabBar 仍是固定色（`app.json` 全局 `#4A90D9` / `#ffffff`），深色下头尾两条亮色，属 B 包范围。

#### 3)「我的」页入口分组
- 10 个连排入口按用途拆成三组：我的（打卡记录 / 成就徽章 / 打卡任务 / 数据大屏）、发现（积分排行榜 / 好友打卡PK / 创建打卡点）、设置（消息通知 / 设置 / 关于依声游理），新增 `.group-title` 样式。
- 移除唯一一个孤立图标（原「数据大屏」前的 📊），消除「只有首项有图标」的视觉不一致。
- i18n 新增 `mine.groupMine` / `groupDiscover` / `groupSettings` 三键 → 全表 **661 → 664**（zh/en 一致）。

#### 验证
- `node tools/test-all.js`：9/9 脚本、436 条断言全绿。
- `check-i18n` / `check-json` / `check-require` / `check-sync` 四条闸门全绿。
- `mine.wxml` 标签平衡（view 38/38、button 5/5），10 个 `data-type` 与 `onItemTap` 分支一一对应。

#### 未做（后续 B / C 包）
- 主题变量化（CSS 变量 + `.page.dark` 只改变量）、导航栏与 tabBar 跟随主题、字号改用 `--scale` 变量。
- 首页底部面板重排：核心「念咒」按钮当前被埋在 `45vh` 滚动区内，小屏需滚动才能点到。
- 全局按压反馈（`hover-class` 全项目 0 处）、emoji 图标替换、背景图 WebP 化。

### 2026-12-02 · F-26 设计系统 B 包：主题变量化与原生配色跟随

#### 1) 建立设计变量层（`app.wxss`）
- 在 `page` 上定义 11 个变量：`--brand` / `--brand-weak` / `--on-brand` / `--bg` / `--card` / `--card-float` / `--text` / `--text-2` / `--text-3` / `--line` / `--danger` / `--warn`，加缩放系数 `--fs`。
- `.page.dark` 只重定义同一组变量值，页面里不再需要写 `.page.dark .xxx { color: #... }`。原有按类名枚举的深色规则保留作兜底，新增组件直接吃变量。
- 语义色单独成变量：深色下 `--danger` 由 `#d33a31` 提亮到 `#ff6b6b`、`--warn` 由 `#d4a017` 提亮到 `#e8c46a`，解决深色背景上红/金文字对比度不足。

#### 2) 存量样式接入变量（脚本按属性语义替换，非全文正则）
- 共 **456 处** 硬编码色值改为 `var(--x)`：`--brand` 110、`--text-3` 69、`--on-brand` 61、`--text` 53、`--card` 49、`--bg` 31、`--text-2` 23、`--brand-weak` 16 等。
- 替换规则按属性区分语义：`color` 里的白色映射到 `--on-brand`，`background` 里的白色映射到 `--card`；渐变、`box-shadow`、`.dark` 块内的规则一律跳过，避免误伤。
- `splash`（固定渐变封面）与 `dashboard`（恒为深色大屏）两页不参与，保持原值。
- 自检验证：全项目 `var(--x)` 引用的变量 **全部有定义**，无拼写错误导致的颜色失效；除上述两页外**无残留白色底**。

#### 3) 字号改用缩放系数
- 各页 `font-size: Nrpx` 中 ≤40rpx 的正文共 **455 处** 改为 `calc(Nrpx * var(--fs))`；>40rpx 的标题与装饰数字不参与，避免放大后溢出。
- `app.wxss` 里 24 条逐类名硬编码的 `.font-lg` / `.font-xl` 规则（只覆盖 12 个类名）删除，改为 `.page.font-lg { --fs: 1.12 }` / `.page.font-xl { --fs: 1.25 }`。**自此「特大字体」对全站正文生效**，不再是只有设置页、协议页几个类名会变。

#### 4) 导航栏与 tabBar 跟随主题（`app.js`）
- 新增 `applyNavBar()`：深色下导航栏 `#1c1c1e` + 白字，亮色维持品牌蓝 `#4A90D9`；带 160ms 过渡，避免生硬切换。
- 新增 `applyTabBar()`：深色下背景 `#1c1c1e`、未选中 `#8a8a8c`、选中 `#5b9ee0`。
- `setDarkMode()` 切换时两个 API 立即调用；tabBar 全局唯一，另在 `App.onShow` 补一次（系统回前台可能重置）。
- 导航栏是页面级原生组件、切页会按各页 json 重置，因此在 **21 个页面的 onShow 入口**统一补 `getApp().applyNavBar()`（`point-detail` 原无 onShow，新增一个；`splash` 自定义导航、`dashboard` 自带深色，两页跳过）。
- `point-detail` / `route-detail` 的 `dark` 状态原先只在 `onLoad` 读一次，从设置页返回不会刷新，已移到 `onShow` 同步。
- 至此深色模式下「蓝导航栏—黑页面—白 tabBar」的三截断层消除。

#### 验证
- `node tools/test-all.js`：9/9 脚本、436 条断言全绿。
- `check-i18n` / `check-json` / `check-require` / `check-sync` 四条闸门全绿；全部页面 JS 通过 `node --check`；23 个 WXSS 括号平衡。
- 变量自检：456 处引用全部有定义。

#### 未做（留待后续）
- 全局按压反馈 `hover-class`（仍为 0 处）、emoji 图标替换、背景图 WebP 化。
- 导航栏颜色仍是页面级 API，push 新页时有约 160ms 的过渡色；彻底消除需改 `navigationStyle: custom` 自绘导航栏（改动大，单独立项）。

### 2026-12-02 · F-27 首页面板重排 C 包：核心按钮移出滚动区

#### 问题
- `.panel-sheet` 限高 `45vh`（iPhone 14 约 380pt），但选中点位后面板内容约 1072rpx（≈536pt）：点位信息 200 + 头像墙 140 + 提示 60 + 2 个主按钮 + 2×3 宫格 512 + 间距。
- 「念咒」是全局最核心的操作，却排在宫格之前、被压在滚动区里，小屏（SE 上 45vh 仅 255pt）要滚三四下才点得到。

#### 改动
- **面板拆成两层**：新增 `.panel-scroll`（可滚动内容）+ `.btn-row`（固定在面板底部）。
  - 内容区：点位信息 / 打卡玩家 / 提示 / 功能宫格 / 举报。
  - 固定区：只有「打卡」与「念咒」两个主按钮，高度恒定约 216rpx。
  - `.panel-sheet` 保持 `max-height: 45vh`（不额外遮挡地图），`.panel-sheet .panel-scroll` 用 `flex: 1 1 auto; min-height: 0; overflow-y: auto` 内部滚动，按钮永远可见。
- **宫格瘦身**：`.grid-btn` 高度 150 → 104rpx、图标 44 → 36rpx，2×3 方阵整体矮 138rpx；同时移进滚动区，让位给主按钮。
- **修引导浮层叠加**：`onShow` 里触发锚点引导的条件原先只排除 `showGuide`，冷启动时欢迎屏（`showWelcome`）还没关就叠上了 `guideStep=1`，而锚点按屏幕绝对坐标写死，等于对着欢迎屏画框。补上 `!showWelcome && !showRouteMask`。
- **同步引导锚点**：`guideStep == 2` 的高亮框原为 `bottom: 320rpx; height: 220rpx`（对应旧面板中部），改为 `bottom: 40rpx; height: 380rpx`，覆盖新的按钮 + 宫格区。

#### 验证
- `wxml` 标签平衡（view 90/90、button 13/13），`index.wxss` 括号平衡（313/313）。
- `test-all.js` 9/9 脚本、436 条断言全绿；四条闸门全绿；`index.js` 通过 `node --check`。

#### 未做
- 全局按压反馈 `hover-class` 已由 F-28 完成；emoji 图标替换、背景图 WebP 化仍待做。
- 首屏仍无分包 / `lazyCodeLoading`，主包约 1.2M。

### 2026-12-02 · F-28 全局按压反馈（hover-class）

#### 问题
- 全项目 `hover-class` / `hover-stay-time` 均为 **0 处**，134 个可点元素点下去没有任何视觉变化。
- 在声控场景里这点尤其致命：按下「念咒」后要等录音+识别，本身就有 1~2 秒延迟，没有按压反馈时用户会以为没点上而重复点击（正好撞上 F-24 修过的重复计分问题，虽然服务端已幂等，但前端体验仍是错的）。

#### 改动
- **样式层**（`app.wxss`）：新增 `.tap-active.tap-active { opacity: 0.7 }`，深色下 `.page.dark .tap-active.tap-active { opacity: 0.55 }`。
  - 用**透明度**而不是背景色：`.cell` / `.grid-btn` / 胶囊按钮都自带背景，部分还是 `linear-gradient`（`background-image`），改 `background-color` 会被渐变盖住、完全看不到变化；透明度对所有底色都成立。
  - 双类 `.tap-active.tap-active` 是刻意的：特异性 0-2-0，压过页面 wxss 里的同名单类规则（页面样式后加载，同特异性会赢）。
- **模板层**：给 **75 个可点 view + 59 个 button** 统一挂 `hover-class="tap-active" hover-start-time="80" hover-stay-time="100"`。
  - `hover-start-time` 80ms：默认 50ms 太短，滑动列表（`records` / `nearby`）时会一路闪高亮。
  - `hover-stay-time` 100ms：默认 400ms 会让点完的列表行灰着不走。
  - button 也一起挂：button 默认点击态是 `button-hover`（改 `background-color`），在项目的渐变按钮上同样看不见。
- **两个组件差异**（查微信文档确认，非猜测）：
  - `text` 组件属性表里**没有** `hover-class`，加了会被静默忽略。12 处可点 text 全部改成 `view`（已逐一核对父容器均为 flex，`text`/`view` 都是 flex item，布局不变）：`point-navigate` / `report-link` / `route-head-close` / `link`×2 / `feed-name` / `feed-del` / `comment-panel-close` / `comment-del` / `friend-link` / `friend-remove` / `card-nav`。
  - `image` 同样不支持。2 处做了结构调整：`mine` 头像把 `bindtap` 上移到外层 `.avatar`（顺带扩大点击区到整个圆头像）；`nearby` 打卡照片包了一层 `.photo-tap`。另外 4 处 `wx:for` 里的缩略图（`photo-item` / `record-thumb` / `recent-photo` / `detail-photo`）包层会打断 grid 布局，**移除属性、保持无反馈**。

#### 验证
- 134 个可点元素全覆盖（75 view + 59 button），仅 2 个全屏遮罩（`comment-mask` / `privacy-mask`）刻意排除——按住时整屏变淡会很难看。
- 标签平衡：全部页面 view / text / button / scroll-view 开闭数量一致；无属性重复。
- `test-all.js` 9/9 脚本、436 条断言全绿；四条闸门全绿。

#### 未做
- emoji 图标替换、背景图 WebP 化。
- 4 个 `wx:for` 缩略图预览入口无按压反馈（组件限制）。

### 2026-12-02 · F-29 修复探索迷雾层压住底部面板

#### 现象
首页底部面板上部（提示文字那一截）呈灰蓝色，与下半截纯白之间有一条笔直的硬边，看起来像"两层叠在一起"。

#### 定位
截图像素采样：`y=30` 处 `rgb(230,237,245)`，向下单调变暗到 `y=100` 的 `rgb(200,215,232)`，`y=105` 突变为 `rgb(244,248,252)` 并一直保持到按钮。

根因在 F-23 的探索迷雾层：

```css
.map-fog {
  position: absolute;
  top: 96rpx;
  bottom: 300rpx;   /* 按"面板高 300rpx"写的 */
  z-index: 2;
}
```

它是相对 `.page`（`position: relative; height: 100vh`）绝对定位的。F-23 时期面板只有 300rpx 高，`bottom: 300rpx` 正好落在面板顶边；**F-27 把面板改成「滚动内容 + 固定按钮行」后，实际高度约 455rpx**，雾层底边因此落进面板内部 155rpx 处——正好是 155 × 0.484 ≈ 75px，与截图 `y=30 → y=105` 的 75px 完全吻合。雾层边缘浓度最高（alpha 0.55~0.75），所以那一段最暗，再一刀切断。

#### 改动
- **结构**：新增 `.map-wrap` 包住 `map` 与 `.map-fog`，让雾层的定位基准变成「地图区域」。`.map` 从 `flex: 1` 改为 `width/height: 100%`，`.map-wrap` 承接 `flex: 1`。
- **样式**：`.map-fog` 的 `top: 96rpx; bottom: 300rpx` 改为 `top: 0; bottom: 0`（相对地图容器），不再需要为面板猜一个高度。
- **兜底**：`.panel` 加 `position: relative; z-index: 3`（高于迷雾 2），以后任何地图浮层都不会再压到面板上。

#### 顺带修：宫格四个入口只有 1 个有底色
- `.grid-btn` 原为 `linear-gradient(160deg, #ffffff, #f0f6fd)`，起点与白色面板同色，只在底部差 15 个色阶，**三个格子等于隐形**，只剩强调格「剧本任务线」浮在白色上，层级读不出来。
- 改为 `background: var(--brand-weak)` + `border: 2rpx solid rgba(74,144,217,0.24)`，深色为 `rgba(127,192,255,0.16)`；强调格 `border-color: transparent` 保持实色渐变。
- 去掉原先 `0 4rpx 16rpx rgba(74,144,217,0.08)` 的卡片阴影——在白底上几乎不可见，有了描边后反而多余。

#### 验证
- 标签平衡：view 94/94、map 1/1、text 84/84、button 13/13、scroll-view 1/1；`index.wxss` 括号 314/314。
- `test-all.js` 9/9、436 条断言全绿；四条闸门全绿。

#### 未做
- `.lit-ripple`（z-index 8）仍高于面板，波纹扩散到面板区时会盖住面板内容——原设计如此，暂未调整。

### 2026-12-02 · F-30 好友邀请链路修复 + PK 页「输入邀请码」入口

#### 起因
用户问「现在添加好友的功能可以使用吗」。核查结论：`friends` 云函数本身能跑（`add` 幂等、双向关系、不传 openid），但**分享卡片邀请新用户**这条主路径必然失败，且 PK 页没有任何地方能填邀请码。

#### ① 邀请码被提前清除（主 bug，已修）
`app.js bindPendingInvite()` 原顺序：

```js
try { wx.removeStorageSync('pendingInvite') } catch (e) {}   // 先删
const user = this.globalData.userInfo
if (!user || user.source === 'guest' || user.inviteCode === invite) return
```

冷启动点分享卡片：`index.onLoad` 只把码塞进 storage，`login()` 是异步的；紧随其后的 `index.onShow` 调到这里时 `globalData.userInfo` 必然为 `null`（`onLaunch` 的 `restoreUser()` 只对老用户有值）→ **码被删掉 + 直接 return**，而 `login()` 成功回调里又没有补调 —— 邀请码永久丢失。老用户（缓存有 userInfo）能绑，新用户绑不上，而新用户正是被邀请的主体。

改法：
- 登录态判断提到清码之前：未登录 / 游客 → **原样保留**，直接 return；
- 自己的邀请码 → 清掉（绑了无意义，避免每次 onShow 白跑一趟）；
- 只有**真正要发请求**时才清码（`add` 本身幂等，失败也不重复弹提示）；
- `pages/index/index.js` 的 `login()` 成功回调补一次 `app.bindPendingInvite()`——冷启动的第二次机会，由它完成绑定。

#### ② 云端 `friends` 版本落后（仅核查，未改代码，待部署）
`tcb.scfMapInEnv` 显示 `friends` 最后上传 **2026-10-26 10:55**，而仓库在 10-26 12:12（加好友通知）与 19:46（`action=remove`）改过两次。线上因此缺：`action=remove`（解除好友返回「未知操作」）、`add` 写通知（对方收不到消息）、统计排除 `type='text'`（好友总打卡偏高）。
⇒ 需在开发者工具对 `friends` 右键「上传并部署：云端安装依赖」。本轮未动 `friends/index.js`。

#### ③ PK 页新增「输入邀请码」入口（已修）
原先唯一手动入口在陌生人主页，而陌生人主页只能从动态流点头像进入——拿到一串 6 位码的人无处可填。
- `pk.wxml`：邀请 banner 下方加一条 `.code-entry` 卡片行「已有邀请码？点这里加好友 ›」；
- `pk.wxss`：`.code-entry` 用 `var(--card)` / `var(--text-2)` / `var(--text-3)`，圆角 16rpx 与列表卡片一致；
- `pk.js onAddByCode()`：`wx.showModal({ editable: true })` 收码 → `friends` 的 `action=add` → 成功后 `loadFriends()`；游客先拦一道（游客在 `users` 里没有记录，加完 PK 也会判「请先登录」）。

#### 顺带修
- `user-profile.js onAdd`：`already` 分支写在 `code === 0` 之后，而云函数对「已是好友」返回的正是 `{ code: 0, already: true }` → **死分支**，永远提示「已发送好友请求」。改为先判 `already`。
- `addDone` 文案：`已发送好友请求` → `好友添加成功`（加好友是双向即时生效，没有审批流程，原文案会让人等一个不存在的通过）。
- `mine.guestNoPk`：`游客身份暂不支持好友PK` → `游客身份暂不支持好友功能`（同一句提示现在也用于「加好友」）。

#### 验证
- 新增 `tools/test-invite.js`（13 条）：未登录不吞码 / 游客不吞码 / 登录后补调才消费 / 参数 `action=add` / 只绑一次 / 自己的邀请码不发请求 / 无码静默，全绿。
- `test-all.js` 10/10 脚本、**449 条断言**全绿；`check-i18n`（672 键中英一致，含 wxml 与 JS 引用）、`check-json`、`check-require`、`check-sync` 全绿；改动 JS 全部 `node --check` 通过。

#### 未做
- `friends` 云函数未重新部署（由用户操作）。部署前「解除好友」「好友通知」「统计口径」三项仍与仓库不一致。

#### 补记（同日，文档）
- README 的 `tools/` 目录树只列了 12 项，补上漏记的 `test-idempotency.js`、`test-voice-audio.js`、`test-invite.js`，现为 15 项，与 `ls tools` 实际文件数一致。

### 2026-12-02 · F-31 打卡海报（canvas 长图）+ 剧本线冗余关闭按钮

#### 背景
用户在「有什么新功能可加」的讨论里选了四项（海报+收藏 / 积分商城+补签 / 全局搜索 / 组队），并附带指出首页剧本线面板有两个关闭按钮重复。本条目先落地海报与这处 UI 修复，其余三项排后续。

#### 打卡海报（新页面 `pages/poster`）
- **数据来源**：只调一次 `getBadges`（连续天数 / 成功次数 / 点位数 / 最高相似度 / 徽章数组），**不新建集合、不改云函数**。
- **画布**：`canvas type="2d"`，逻辑坐标固定 300×484，实际按 `CSS宽/300 × dpr` 缩放后 `ctx.scale()`，同一套坐标在任何机型与任意屏宽下等比。
- **版式（第二版，首版被用户评为「不太好看」后重做）**：深蓝→品牌蓝渐变底 + 两处径向柔光 → 白色圆角卡（`arcTo` 手写路径，不依赖 `ctx.roundRect`）→ 顶部品牌色带（眉标 / 20px 标题 / 昵称·日期 / 金色圆形印章「北理溯源」）→ 46px 主数字（累计打卡）+ 右侧「最长连续」→ 细分隔线 → 三列指标（当前连续 / 点亮点位 / 最高相似度，列间竖线）→ 徽章收集进度条 → 已解锁徽章图标行（超出折叠为「+N 待解锁」）→ 虚线咒语框（slogan + 副标）→ 卡内页脚（品牌 + 搜索引导）→ 卡外金色 `BIT · 1940`。
- **配色**：正文只有「深蓝 / 品牌蓝 / 灰阶」三系，金色只出现在印章圆环与卡外小字两处（校史 1940 的记忆点），避免整张图单色发闷。
- **越界防护**：`fitFont()` 从目标字号逐 0.5px 降到下限找最大可容纳字号（标题要给右侧印章让出 50px），`ellipsis()` 兜底截断；`spaced()` 手写逐字定位模拟 letter-spacing（canvas 没有该属性）。三者都被单测钉住。低版本基础库没有 `ctx.setLineDash` 时跳过虚线（不抛错）。
- **保存**：`wx.canvasToTempFilePath({ canvas })` → `wx.saveImageToPhotosAlbum`；授权被拒（`auth deny`/`cancel`）弹 `showModal` 引导去 `openSetting`，而不是只提示「保存失败」。
- **入口**：「我的」页「我的」分组新增「打卡海报」，游客与未登录先拦一道去登录页。
- **状态层**：canvas 常驻渲染（`wx:if` 会让导出空白），loading / 失败重试 / 需登录三种遮罩叠在上面。

#### 版式怎么在电脑上验的（新增 `tools/preview-poster.js`）
- canvas 只有真机渲染，改一行坐标就得重新编译上传才能看效果，没有反馈环路。
- 于是 mock 掉 ctx：把 `fillRect` / 路径 / `fillText` / 渐变翻译成 SVG，跑的是**真实的 poster.js**（不是另写一份稿），输出 `tools/.preview/poster.svg` 与 `poster-en.svg`，用浏览器打开即是「canvas 真正会画出来的样子」（仅缺字体差异与阴影）。
- 据此发现并修掉两处只有看图才会暴露的问题：英文标题压到印章上（改为 `fitFont` 让位 + 标题改短）、英文页脚品牌与引导文字重叠（缩短引导文案）。

#### 剧本线关闭按钮去重
- `index.wxml`：删掉 `.route-acts` 下方的「手动关闭」按钮，保留 `.route-head-close`（右上角 ✕，滚动时始终可见）；空态/加载失败的关闭按钮保留（那里是唯一出口）。
- `routes.close` 文案 `手动关闭` → `关闭`；`.route-close-btn` 的 `border: 1rpx solid #ddd` 改为 `var(--line)`（深色模式下不再发白）。

#### 验证
- 新增 `tools/test-poster.js`（**51 条**）：用假 ctx 记录绘制调用，断言眉标/标题/印章/昵称日期同一行/五个标签/三列数值互不重叠/徽章只画已解锁的/折叠文案/页脚与卡外小字；几何约束（咒语块与页脚不重叠、徽章行与咒语块不重叠、指标区与进度条不重叠）；`fitFont` 缩到下限不死循环、`ellipsis` 截断保留日期、`spaced` 逐字绘制且居中对称；无 `setLineDash` 不抛异常；游客走登录引导；`getBadges` 出参到 data 的映射。
- `test-all.js` 10 → **11 脚本 / 500 断言**全绿；`check-i18n`（**703 键**中英一致）、`check-json`、`check-require`、`check-sync` 全绿。
- README 同步：24 个页面 / 703 键 / 11 脚本 / 500 断言。

### 2026-12-02 · F-32 全局搜索（点位列表 + 动态流）

#### 为什么做
- 自建点位在长，点位列表只能按「附近 / 其他」两段翻；动态流只能一条条往下滚。想找回「上周去过的那个楼」没有任何入口。
- 只做前端过滤：点位是一次性全量拉的（`getPoints` 上限 200 条），过滤即全库；动态是分页拉的，先搜已加载部分并明示范围 —— **本轮不需要部署任何云函数**。

#### 新增 `utils/search.js`（纯函数，4 个页面级测试入口）
- `normalize()`：全角→半角、大小写折叠，**逐字符处理保证输入输出等长**（这样高亮切片的下标才能直接切原串；`s.toLowerCase()` 在个别字符上会变长，不能用）。
- `tokenize()`：按空白切词，空格分隔等价于 AND；全角空格同样能切。
- `matchPoint()` / `matchFeed()`：**把多个字段拼成一段再匹配**，而不是各字段分别整体命中 —— 输入「甘棠 我爱」时名字里只有「甘棠」、咒语里只有「我爱」，分别匹配会全落空。
- `splitByKeyword()`：只切**第一处**命中（一段昵称里满屏高亮反而更吵），未命中返回单段，调用方不必判空。
- 不做拼音与编辑距离模糊匹配：拼音要带几十 KB 字典，模糊匹配会把「文萃」搜出「文博」，对「找我去过的那个点位」这类需求，错配比少配更糟。

#### 点位列表页（`pages/point-list`）
- 搜索条并入顶部说明条（`.head` 加 `flex-wrap`，搜索条 `flex: 0 0 100%` 独占第二行），不额外增加一条分隔线。
- 点位全量留一份 `this._allPoints`，过滤后重新 `groupByDistance`，分组标题（附近 500 米内 / 其他）保持有效。
- 数量文案随状态切换：「共 N 个打卡点」/「找到 N 个打卡点」；无结果时是独立的空态（放大镜 + 关键词 + 「清除搜索」按钮），与「还没有打卡点位」区分开。
- 名称按关键词切片，命中段标品牌色（只改颜色与字重，不改字号，避免标题行高度跳动）。

#### 动态流（`pages/nearby`）
- **把数据拆成两份**：`this.raw` 是已加载的全部动态（分页真相源），`data.list` 只是它在关键词下的投影。
  - 关键收益：分页 `skip` 必须按 `raw.length` 算。若沿用 `data.list.length`，搜索时视图变短会导致重复拉同一页。
  - 视图里每条都是新建对象（`Object.assign`），`setData` 才能正常 diff；同时挂上 `contentParts` / `pointParts`（始终显式赋值，不用 `undefined` 表达「没高亮」）。
- 点赞 / 评论数改动同时写回 `raw`（`syncRaw()`），否则换个关键词重新过滤，刚点的赞会「退回去」。
- 删除改为从 `raw` 删再重新投影，避免「清空搜索后这条又冒出来」。
- 搜索范围只到已加载的几页（每页 20 条），**不假装搜完**：`hasMore` 时列表底部与空态里都给「加载更早的动态再搜」按钮（空结果时页面撑不满，`onReachBottom` 根本不会触发，只能靠按钮）。
- 切换 tab 一并清空关键词：两个 tab 数据源不同，留着关键词会让人以为「关注里的人搜不到」。

#### 顺手修掉的两个既有问题
- `onLikeTap` 的回滚分支读取 `item.isLiked` 时，`setData` 已经就地改掉了同一个对象，回滚等于没做 —— 旧值改为先存常量。
- 评论数增减同理，改为先算新值再写 `setData` + `syncRaw`。

#### 验证
- 新增 `tools/test-search.js`（**81 条**）：归一化等长、空格分词、AND 语义、跨字段匹配、高亮切片（含全角原文配半角关键词）、点位页过滤/分组/文案、动态页 `raw`/`list` 分离、无结果不误报空态、`syncRaw` 回写、**分页 skip 按 raw 计算**（造 40 条 raw + 过滤后 0 条，断言 skip 仍是 40）。
- `test-all.js` 11 → **12 脚本 / 581 断言**全绿；`check-i18n`（**714 键**）、`check-json`、`check-require`、`check-sync` 全绿。
- README 同步：714 键 / 12 脚本 / 581 断言。

### 2026-12-02 · F-33 点位收藏（favorite 云函数 + 我的收藏页）

#### 为什么做
- 收藏是「想去清单」：点位越建越多，看到心动的点位当下没时间打卡，需要一个地方先存着。
- 与「打卡记录」明确分工：记录是**已发生**，收藏是**打算发生**。

#### 数据模型
- 新建集合 `favorites`：`{ openid, pointId, createdAt }`。**不写进 `users.favorites` 数组**——数组会随收藏增长撑大用户文档，并发 `push` 还会互相覆盖。
- `_id` 确定性拼接 `f_<pointId>_<openid>`：toggle 天然幂等，连点 / 并发不会写出两条；`status` 能按 `_id` 直接查，不依赖复合索引。
- 点位收藏数**不落 `points` 字段**：用 `count()` 实时算，避开 `inc` 的并发漂移与负数；单点位几十条的量级完全撑得住。

#### 云函数 `favorite`（1 个函数、3 个 action）
- `status`（是否已收藏 + 人数）/ `toggle`（收藏·取消）/ `list`（我的收藏）；身份只取 `getWXContext().OPENID`，不认前端传的身份。
- `list` 连查 `points` 补名称与咒语，**点位已删除则整条丢弃**，否则前端会渲染出一张点不开的空卡片。
- 出参白名单 5 个字段（pointId / name / spell / type / createdAt），不回 openid —— 与 `friends`、`login` 的隐私整改口径保持一致。
- 集合未创建时把 `-502005` 翻译成「收藏集合未创建」，不让用户以为是代码坏了。

#### 页面
- 新增 `pages/favorites`：20 条/页 + 下拉刷新 + 触底加载；未登录态与空态分开；颜色全走 `var(--*)`，深色与字号缩放自动生效。
- 点位详情卡片右上角加收藏胶囊：未收藏 `☆ 收藏`、已收藏 `★ 已收藏`（金色描边），名称留出 170rpx 不被压住；「共 N 次打卡」后追加「· M 人收藏」。
- 两个页面用 `app.globalData.favDirty` 单向通气：详情页改状态 → 收藏页回来重拉；收藏页取消 → 详情页 `onShow` 重查星标。
- 游客拦截：「我的收藏」入口与详情页星标都先提示登录，不静默失败。

#### 验证
- 新增 `tools/test-favorite.js`（**76 条**）：`_id` 稳定/区分用户/超长退 md5、点位 ID 去重保序、失效点位过滤、出参不含 openid（字段名与字段值都断言）、分页边界（size 0/负数/超上限/小数、page 负数、非数字）、`hasMore`；以及收藏页的追加分页、取消后删本地、失败不回滚、游客拦截。
- `test-all.js` 12 → **13 脚本 / 657 断言**；`check-i18n`（**738 键**）、`check-json`、`check-require`、`check-sync` 全绿。

#### 部署注意
- 云开发控制台新建 `favorites` 集合（权限选「所有用户不可读写」，读写一律走云函数）；
- 上传部署 `favorite` 云函数（「上传并部署：云端安装依赖」）；
- 未部署时详情页仍可正常浏览，只是星标不出现、列表页提示加载失败 —— 不会阻塞其它功能。

### 2026-12-02 · F-34 积分商城 + 补签卡

#### 为什么做
- 积分只能看不能花：排行榜能看到自己 300 多分，但没有任何出口，连续打卡的激励到「拿分」就断了。
- 补签是「断签救援」：一次漏签就把连续天数清零，靠补签卡把断点接回来，才有理由继续来。

#### 余额怎么算（关键取舍）
- 项目里**积分不落库**，是 `getRanking` 每次实时扫记录算出来的（避免累加字段写错一次就永久失真）。
- 所以商城余额也必须是算出来的：**余额 = 实时获得 − 兑换流水合计**。
- `shop` 云函数用「5 个 count + 1 个按天聚合」精确复刻 `getRanking` 的四个口径（打卡 / 隐藏咒语 / 任务 / 剧本 + 连击奖励），单人查询比拉全量记录轻得多。
- 代价：`getRanking/lib/points.js` 与 `shop/lib/points.js` 是**两份必须逐字一致**的复制品（云函数目录独立打包，不能跨目录 require）。一致性由 `test-shop.js` 兜底：直接 require 两份文件，断言 `POINTS` 与 `streakBonus` 输出完全相同。

#### 兑换为什么不会重复扣分
- 前端每次点「兑换」生成一个 `requestId`，服务端拿它当 `redemptions` 的 `_id`。
- **先占流水、再发货**：`add` 撞 `_id` 说明这个请求处理过了，直接返回当前余额。顺序反过来的话，连点两次会发两次货。
- 商品清单写死在 `lib/shop.js`（两档补签卡：80 分 ×1 / 350 分 ×5），不建 `shop_items` 集合——课程项目商品就这几档，放集合里反而要手动灌数据，还会出现「集合空 → 商城空白」。以后要运营化再迁。

#### 补签为什么不写 records
- 直接往 `records` 塞一条假记录最省事，但会把「成功次数」「点亮点位」「积分」一起带偏（补签不该再给 10 分）。
- 改为只写 `makeup_days`（`_id = m_<openid>_<dayKey>`，一天一条），由 `getBadges` 在算连续天数时并入日期集合（`summarize(records, today, extraDays)`）——只影响连续天数，其它指标一律不动。
- 日期规则：今天不可补（今天该去真打卡）、只能补最近 6 天、已打卡/已补签的不可重复补、未来日期拒绝、UTC+8 口径（与 `dayKey` 一致）。
- 扣卡用**条件更新**（`where(makeupCards >= 1).update(inc(-1))`），并发下后到的请求更新不到文档 → 回滚刚写的补签记录，不会出现「补了但没扣卡」。

#### 顺手移除「我的」页打卡热力图
- 12 周格子只占屏不产生信息（点开小程序的人本来就知道自己哪天来过），且每次进「我的」都要多打一次 `getHeatmap`。
- 删掉卡片、`loadHeatmap`、`heatmapDays` 与对应样式 / 3 条中英文案。
- `getHeatmap` 云函数本轮没删：改完确认前端已无调用方（大屏走的是 `getDashboardData` 聚合），先留在云端，要清理时在控制台删除即可。

#### 页面
- 新增 `pages/shop`：余额卡（大数字 + 累计获得/已消费 + 补签卡胶囊）、两档商品、最近 7 天补签列表；未登录拦截；深色与字号缩放走 `var(--*)`。
- 「我的」分组加「积分商城」入口。

#### 验证
- 新增 `tools/test-shop.js`（**91 条**）：两份积分规则同源（POINTS 深比较 + 4 组连击 + 3 组总分）、余额不为负、兑换门槛、`requestId` 校验、UTC+8 跨日、`addDays` 跨年跨月、平年 2-29 判定、补签窗口边界（前 6 天可补 / 前 7 天不可 / 今天不可 / 未来不可 / 已打卡不可 / 已补签不可）、最近 7 天状态与文案、页面「买不起不发请求」「没卡不发请求」。
- `test-all.js` 13 → **14 脚本 / 748 断言**；`check-i18n`（**770 键**）、`check-json`、`check-require`、`check-sync` 全绿。

#### 部署注意
- 新建两个集合：`redemptions`、`makeup_days`（权限「所有用户不可读写」，读写走云函数）；
- 上传部署 `shop` 云函数；**`getBadges` 需要重传一次**（补签日并入连续天数）；
- 未部署时商城页会提示「商城集合未创建」，其它页面不受影响。

### 2026-12-02 · F-35 组队打卡

#### 为什么做
- 好友 PK 是「一对一」，只能看谁赢；队伍是「一群人」——今天谁来了、谁还没来，进度条一眼看完，比互相催更有用。
- 复用已有数据：队员的打卡记录本来就在 `records` 里，组队不产生任何新的打卡数据，只做归属与聚合。

#### 数据模型：成员不塞进队伍文档的数组
- 最初想的是 `teams.memberOpenids: []` + `addToSet`。否掉的原因是**写入前的判断**：判断满员 → 写入这一步在并发下会超员（两个人同时看到 7/8 都写进去就是 9 人）；退队、队长转移也都是读改写，两边同时操作会互相覆盖。
- 改成独立集合 `team_members`，`_id = tmem_<teamId>_<openid>` 确定性拼接（与 F-33 收藏同一思路）：加入天然幂等，连点两次只会撞主键，被识别为「已经在队里」。
- 代价是没有「一条记录拿到全部成员」，`mine` 需要多查一次；8 人上限下完全承受得起。
- `users` 不加 `teamId` 字段：一处真相源就够，用户文档被多个功能同时写容易丢字段。

#### 邀请码为什么去掉 0 O 1 I L
- 这五个字符在口头传达、手抄、截图辨认时最容易错（0/O、1/I/L）。字符集从 36 位收到 32 位，6 位仍有 10 亿组合，撞码概率可忽略（建队时还会查重，最多试 5 次）。
- 用户输错时给的不是「格式不正确」，而是「邀请码里不会出现 0、1、O、I、L」——这句话能直接告诉对方错在哪。
- `normalizeCode` **不静默截断**到 6 位：多输入的字符说明码本身拿错了，截断会把它「修正」成另一个合法码，更难排查。

#### 今日打卡怎么判定
- 聚合一次拿全队每人的 `total` 与 `days`（`$.addToSet('$dayKey')`），今日状态 = `days` 里**精确存在**今天的日期串。
- 不用「`dayKey >= today`」或字符串前缀比较：`'2026-12-0'` 这类残缺串会把昨天算成今天，而 `indexOf` 又会把 `'2026-12-02'` 的前缀 `'2026-12-0'` 判真。测试里两个方向都覆盖了。
- 活跃天数取全体成员日期集合的**并集**，`null` / 空串必须过滤（早期记录没有 `dayKey`），否则凭空多出一天。

#### 退出与队长
- 队长退出 → 转给**最早加入**的队友（按 `joinedAt` 升序）；全队只剩自己 → 直接解散队伍（空队伍占着邀请码没有意义）。
- `nextLeader` 在时间字段全缺失时退回「列表第一个」而不是返回空——队长位悬空会导致整支队伍再也改不了名。
- 一人一队：`mine` 用 `where({ openid })` 取第一条；加入时若已在别的队伍，明确提示「先退出再加入」，不做静默换队。

#### 页面
- 新增 `pages/team`：无队伍（建队 / 输码加入）、有队伍（队伍卡 + 邀请码点按复制 + 今日进度条 + 累计打卡与活跃天数 + 成员榜）、被邀请落地（先展示队名与人数，确认后才加入）。
- 成员榜排序在**云函数**里做完（今日已打卡 → 总次数 → 加入早），前端不再排，避免两处口径不一致。
- 分享路径带 `?code=`，对方点开先看到「XX 邀请你加入」，不会因为一次误点就被塞进队伍。
- 「我的 → 发现」分组加「组队打卡」入口，游客拦截。

#### 验证
- 新增 `tools/test-team.js`（**149 条**）：邀请码归一化（空格/连字符/间隔点）、字符集排除 0O1IL（大小写都测）、生成器边界（rand=0/1/不传）、队名压缩与 12 字上限、成员 `_id` 幂等与超长退 md5、满员判断（含并发超员与字符串数字）、队长继任（乱序/时间缺失/只剩一人）、今日判定（残缺日期串不算）、活跃天数并集与 null 过滤、**出参不含 openid（字段名与真实值都断言）**、页面游客拦截/建队校验/邀请确认三种边界/退出与取消/复制码。
- `test-all.js` 14 → **15 脚本 / 897 断言**；`check-i18n`（**823 键**）、`check-json`、`check-require`、`check-sync` 全绿。

#### 部署注意
- 新建两个集合：`teams`、`team_members`（权限「所有用户不可读写」，读写走云函数）；
- 上传部署 `team` 云函数；不需要改任何已有云函数（组队只读 `records`，打卡流程完全不动）。
- 未部署时组队页会提示「队伍集合未创建」，其它页面不受影响。

### 2026-12-02 · F-36 讯飞密钥改为环境变量 + 全仓密钥扫描

#### 为什么要动这个

- `voiceCheckin/index.js` 从 2026-09 起把讯飞 APPID / APIKey / APISecret 明文写在代码里，已随提交进入**公开** GitHub 仓库（`Hjhcom/mini-program-demo`）。
- 关键认知：**改代码擦不掉已泄露的密钥**。git 历史里那一版的 blob 永远都在，`git log -S` 一搜就出来。唯一的止血办法是去讯飞控制台**重置 APISecret**（旧密钥立即失效），再换新值。
- 所以这轮做了两件事：把凭证搬进环境变量（防止继续泄露），以及在测试里加一道扫描闸门（防止有人再贴回去）。

#### 凭证怎么读（关键取舍：不留默认值）

```js
const XF = readCreds(process.env)   // lib/auth.js
const XF_MISSING = !XF.ok
```

- 常见写法的兜底是 `process.env.XF_API_KEY || '写死的旧值'`——**这等于把密钥留在代码里**，只是藏得更深。这里宁可把默认值留空。
- `readCreds` 返回 `missing` 数组而不是布尔值：缺配置时日志能直接打出「缺 XF_API_SECRET」，而不是让人对着 401 猜。
- 空白串算未配置（`'   '` trim 后为空）。不 trim 的话会拿空格去签名，同样只回 401，且看不出原因。
- `main` 里凭证检查放在**下载录音之前**：否则每次失败都白下载一个音频文件，还会在云存储里留下孤儿文件。

#### 签名逻辑抽成纯函数

- `lib/auth.js`：`readCreds` / `signatureOrigin` / `sign` / `buildAuthUrl`，不 require `wx-server-sdk`，本地 node 可直接跑。
- 之前这段逻辑埋在 `index.js` 的 `getAuthUrl()` 里，**写错一个字符只会得到 401**，本地无从验证。抽出来后可以固定 `date` 跑签名，断言签名原文三行结构、HMAC 结果与独立复算一致、base64 长度 44。
- 日期格式是最容易踩的坑：讯飞要 RFC1123（`Mon, 21 Sep 2026 10:00:00 GMT`），写成 ISO（`2026-09-21T10:00:00Z`）会被拒。测试里用形状判断而不是 `indexOf('T') < 0`——`GMT` 自带一个 T，第一版断言就是这么假失败的。

#### 扫描闸门（`tools/test-secret-guard.js`）

三条规则扫 250 个源码文件（`cloudfunctions` / `utils` / `pages` / `tools` / `app.js`）：

| 规则 | 抓什么 |
|---|---|
| `hex-literal` | 32 位以上纯十六进制字面量（APIKey/Secret 的典型形态） |
| `named-secret` | 变量名含 key/secret/token/password 且赋了 ≥12 字符字面量 |
| `xf-literal` | `XF_APPID = '...'` 这类旧写法 |

- 扫描器**先自测再扫全仓**：规则写成永远不命中等于没写，所以先用假值验证三种规则各能抓到、`process.env` 不误报。
- 踩了个小坑：第一版把假值写成 `const apiSecret = 'abcdefghijklmn'`，扫描器把自己抓走了（命中的是测试文件本身）。改成用变量拼接构造假样本才对——**这也说明规则确实在工作**。
- 另外钉死了几条不依赖扫描器的断言：`voiceCheckin/index.js` 必须含 `readCreds(process.env)`、不含 `XF_API_KEY = '`、不含三个旧凭据的任何片段、`xf_not_configured` 早于 `downloadFile`。

#### 前端配套

- 新增 `xf_not_configured` errCode → `index.checkinNotConfigured`（中英各一条），走已有的 `errMap` 机制，切英文不露服务端中文 msg。
- 文案刻意写成「还没配置好，请先联系管理员」，而不是「稍后重试」——这个错重试一万次也不会好。

#### 吊销旧密钥（需要人工在讯飞控制台做）

1. 登录讯飞开放平台 → 控制台 → **我的应用** → 选中本项目对应的应用；
2. 在「接口认证信息」区域点 **APISecret 的重置**（旧密钥立即失效）；APIKey 一并重置更稳妥（AppID 是应用编号，不可改）；
3. 把新的三个值填进云开发控制台 → 云函数 → `voiceCheckin` → 配置 → 环境变量；
4. 重传 `voiceCheckin`（代码里已不再有硬编码，重传只是为了让新代码生效）。

- 旧密钥仍存在于历史提交 `28c346a` 的文件树里。吊销之后它是一串无效字符串，不构成风险；若确实要从历史中抹掉，需要 `git filter-repo` 改写全部提交哈希并强推（协作者必须重新克隆），收益与代价不成正比，本轮**没有做**。

#### 验证

- 新增 `tools/test-secret-guard.js`（**48 条**）：凭证读取（缺一个/缺全部/空白串/非字符串/null）、签名（原文结构/独立复算/换 secret·date·host 必变/可复现）、鉴权 URL（wss 前缀/参数编码/解开 base64 校验字段/不裸空格/RFC1123）、扫描器自测与全仓零命中、旧凭据残留断言、前端文案存在且中英不同。
- `test-all.js` 15 → **16 脚本 / 945 断言**；`check-i18n`（**824 键**）、`check-json`、`check-require`、`check-sync` 全绿。

### 2026-12-02 · F-37 商城称号 + 背景图转 WebP

#### 为什么要加称号

- 上一轮做完商城，积分只有一个出口（补签卡）。但补签卡是「断签才用得上」的东西：连续打卡不断的人，积分攒到几百也没处花，排行榜上的分数就变成了纯数字。
- 称号解决的是这个问题：一次性购买、永久拥有、可以随时换着戴，不需要任何前置条件。而且它天然自带展示位——排行榜和组队榜本来就要显示昵称，加一个标签是零成本的社交货币。

#### 存哪里（关键取舍）

- **拥有关系放 `user_items`，不放 `users.titles` 数组**。理由和收藏、组队成员一致：数组会随内容膨胀撑大用户文档，并发 `push` 互相覆盖。`_id = ui_<openid>_<itemId>` 确定性拼接，一个人一个称号只会有一条记录，重复购买天然撞主键。
- **装备状态放 `users.title`（单个 id），不放在 `user_items.equipped`**。原因是读取方在别处：排行榜要批量展示 50 个人的称号，如果装备状态在 `user_items` 里就得再发一次 `in` 查询；而排行榜本来就要查 `users` 拿昵称和头像，`field({ title: true })` 顺带就带出来了，**零额外查询**。
- 两处真相源会不一致吗？不会往坏的方向走：装备前必须先查 `user_items` 确认拥有，没拥有的一律拒绝（`equipable` 返回 `NOT_OWNED`）。所以最坏情况是「拥有但没装备」，不会出现「没买却戴着」。

#### 已拥有的不会重复扣分（两层保险）

1. **前置查**：`redeem` 在算余额之前先按 `_id` 直查 `user_items`，已有就直接返回 `alreadyOwned`，根本不进扣分流程。`requestId` 只能挡同一秒的连点，挡不住「明天再点一次」。
2. **撞主键兜底**：并发下两个请求都过了前置检查，后到的写 `user_items` 会撞主键 → 删掉刚占的 `redemptions` 流水。流水是积分消费的唯一依据，删掉就等于自动退款。

#### 买完直接穿上

- `doRedeem` 成功后，如果买的是称号，紧接着发一次 `equip`。买称号就是为了戴，再让用户点一次「装备」是多余步骤。
- 这一步失败被单独 `catch` 掉：兑换已经成功（东西已在名下），装备失败只影响展示，不该弹错误吓用户，用户回商城页手动点一下即可。

#### 展示口径

- 服务端只回称号 id，名字在中英文案里（`shop.items.<id>`）。切语言时前端就地重算标签文字，不用重拉榜单。
- id 查不到（商品下架 / 改名）时前端渲染空串，`wx:if` 直接不渲染——不会出现一个空白胶囊。
- 排行榜「我的卡片」是品牌色底，称号标签改白描边（金色描边在蓝底上看不清）。

#### 顺手把四张背景图转成 WebP

- `mine-bg` / `feed-bg` / `welcome-bg` / `notifications-bg` 共 446K，转 WebP（质量 70）后 243K，**省 204K**；删掉原 jpg 后 `images/` 从 564K 降到 308K，主包（不含云函数）从 1.4M 降到 1.2M。
- 质量选 70 而不是 80：这几张是扁平插画风（大色块 + 平涂），70 和 80 肉眼看不出差别，但体积差 70K。**这类图没有渐变细节，是最适合压的一类**；如果以后放实拍照片，要退回 80 以上。
- 转换用 `sharp`（npm 临时装，不写进项目依赖），引用改动全是 `<image src>`，**没有 WXSS 的 `background-image`**——小程序 WXSS 不支持本地图片路径，如果有就得先 base64 或走云存储。
- 兼容性：小程序 `image` 组件支持 webp。真机上万一个别老机型不显示，回滚方式是把 jpg 放回 `images/` 并改四个 wxml 路径，不涉及逻辑。

#### 验证

- `test-shop.js` 91 → **151 条**：新增 `_id` 幂等与非法字符、超长退 md5、`equipable` 五种分支（拥有 / 未拥有 / 卸下 / 非称号 / 已下架）、`ownedTitleIds` 去重与脏数据过滤、页面三态按钮（已装备 / 装备 / 兑换 / 积分不足）、点已装备=卸下、点未装备=穿上、买不起不发请求、兑换后自动装备（校验第二次请求真的是 `equip` 且 id 正确）。
- 踩到一个测试自身的坑：`[10]` 一开始把上一段用例排队中的 `list` 请求算进了本段（异步链跨段污染），改成先 `await` 一轮清空再计数。**这类串味只有靠断言调用序列才会暴露**，光看「是否有调用」是发现不了的。
- 全量 16 脚本 / **1005 断言**；`check-i18n` **839 键**、`check-json`、`check-require`、`check-sync` 全绿。

#### 部署注意

- 新建集合 `user_items`（权限「所有用户不可读写」）。
- 上传部署 `shop`（新增 `equip` action 与称号分支）、`getRanking`（出参加 `title`）、`team`（成员出参加 `title`）。
- 未部署时：商城页称号区点兑换会提示「商城集合未创建」，排行榜和组队榜照常显示（只是没有称号标签）。

### 2026-12-02 · F-38 内容安全下沉到服务端

#### 问题：闸门装在了门上，门却能拆

项目早就有 `moderation` 云函数（`imgSecCheck` + `msgSecCheck`），但**只有前端在调**：
`pages/feed-publish`、`pages/nearby`、`pages/index`、`pages/profile` 发请求前先问一次。这层只解决「提前拦截 + 快速反馈」，不解决「不可绕过」。

任何人拿到 AppID 就能在开发者工具里直接 `wx.cloud.callFunction({ name: 'publishFeed', data: {...} })`，整层前端校验被跳过，任意文本直入库，而且会被动态流、排行榜、组队榜展示出去。**内容安全的判定必须在写库之前、在服务端做**。

#### 改法：三个写入云函数各加一道闸门

| 云函数 | 校验字段 | scene | 说明 |
|---|---|---|---|
| `publishFeed` | 动态正文 | 4（社交日志） | 已有 200 字上限，超长在前置校验就被挡 |
| `addComment` | 评论内容 | 2（评论） | 已有 100 字上限 |
| `createPoint` | 点位名 + 咒语 | 3（论坛） | 两段**分别**送检，任一违规即拒，提示区分名称/咒语 |

- `scene` 不能一律填 2。之前 `moderation` 里写死 `scene: 2`，但发动态属于社交日志（4）、点位名属于公开内容（3）。填错会让风控模型的判定标准不匹配。
- 违规统一返回 `errCode: 'content_risky'` + 中文 msg，前端走 `errMap` 取本地化文案——**不直接展示服务端中文**，切英文不会露出「内容包含违规信息」。
- 三个云函数的 `config.json` 都要补 `security.msgSecCheck` 到 `permissions.openapi`，漏了就报「云调用未授权」。

#### 关键设计：可用性优先的降级

内容安全接口自己也会超时。如果 `msgSecCheck` 挂了就直接拒绝，等于全站突然发不出动态、评论、点位。所以判定分四档：

| 返回值 | 处理 | 理由 |
|---|---|---|
| `pass` | 放行 | — |
| `review` | 放行，标 `review=true` 并打日志 | 疑似内容交给人工复核，不误杀 |
| `risky` | 拒绝 | — |
| **调用异常** | **放行** + `degraded=true` + 打日志 | 宁可放过一条，不能让功能整体不可用 |
| 未知 `suggest` 值 | 放行 + `degraded=true` | 接口改了返回也不误杀，但日志能看出异常 |

「降级时 `ok` 必须是 `true`」是这份代码最容易被写反的一点——写反等于把「服务抖了」变成「用户被封了」。`tools/test-sec.js` 专门有一条断言钉这个。

#### 超长不截断

原 `moderation` 里是 `String(text).slice(0, 250)`。截断看着安全，实际是**只查前半段，后半段随便写**——250 字之后的内容完全绕过检测。改成：超过 `MAX_LEN`（2500，v2 接口上限）直接回 `tooLong` 拒绝，由调用方按自己的业务上限（200/100 字）先挡。**宁可多拒，不可漏查**。

#### 三份拷贝与一致性闸门

微信云函数各自独立打包，不能让 `publishFeed` require `addComment/lib/sec.js`，所以 `lib/sec.js` 必须复制三份。这正是 `tools/check-sync.js` 存在的理由（项目里咒语归一化、积分规则也是这种"必须写两遍"的结构）。

- 三份文件**字节级一致**，`test-sec.js` 每次跑都做 `Buffer.equals` 对比，改一份漏改两份立刻红。
- `sec.js` 不 require `wx-server-sdk`，`checkText(api, opts)` 把云调用作为参数注入，所以 48 条断言全部本地 `node` 直跑，不需要云环境。

#### 验证

- 新增 `tools/test-sec.js` **48 条**：`verdict` 四个分支 + 五种异常返回结构、空串/纯空白不消耗配额、超长拒绝且不发起调用、恰好 2500 边界、`content` 已 trim、`version/scene/openid` 透传、`87014` 异常码拒绝、网络异常降级、`errCode` 字符串形态归一化、三份拷贝字节一致、三个 `config.json` 都声明了权限、三个云函数的 `checkText` 调用位置都在 `.add(` 之前。
- 「校验位于写库之前」这条是用 `indexOf` 比位置断言的：写得再漂亮，只要在 `.add(` 之后调用就等于没写。
- 全量 **17 脚本 / 1053 断言**；`check-i18n` **844 键**、`check-json`、`check-require`、`check-sync` 全绿。

#### 没做的事（有意为之）

- **前端那层 `moderation` 调用保留**。它让用户在选完图片、点发布之前就知道结果，比等上传完再报错体验好得多。代价是文本会查两次（前端一次、服务端一次），配额翻倍——个人小程序每天有免费额度，当前量级够用；如果以后量上来，先砍前端那次文本检测，服务端那道不能动。
- **图片检测没有下沉**。`imgSecCheck` 需要把文件下载到云函数本地再送检，`publishFeed` 目前只存 `fileID`；要做得在云存储 + 云函数之间来回一趟。暂时保留前端检测（图片违规会被删文件），后续可考虑在 `updateRecordPhoto` 里补。

### 2026-12-02 · F-39 上线前兜底加固

体检时捞出的三处「静默失效」，共同点是**都不会报错，只是不生效**。

#### 1. `app.js` 缺 `onPageNotFound`

旧版本分享出去的卡片、重构后删掉的路径，用户点开是**整屏白屏**，连返回都没有。微信把这个回调列为必须实现项。

```js
onPageNotFound: function (res) {
  console.warn('页面不存在：', res && res.path)
  wx.switchTab({ url: '/pages/index/index',
    fail: function () { wx.reLaunch({ url: '/pages/index/index' }) } })
}
```

- 不在回调里弹 toast：跳到首页的同时弹一句「页面不存在」反而更慌，也容易盖住首页自己的首屏提示。留 `console.warn` 即可。
- `switchTab` 兜一层 `reLaunch`：万一首页路径本身也变了，至少别停在白屏。

顺手补了 `onError` / `onUnhandledRejection`。这两个回调不写小程序也照跑，但线上出问题时**完全没有日志**，只剩用户一句「用不了」。项目里云函数调用大量走 `.then` 链，漏 `catch` 的地方全靠它兜住。

#### 2. 列表图片零 `lazy-load`

全仓 24 个 `<image>`，一个懒加载都没有。动态流头像墙、评论头像、记录缩略图、排行榜头像都是网络图，滚动一次全下完，弱网下整屏白框。

给 **11 处**列表内图片加了 `lazy-load`：

| 页面 | 位置 |
|---|---|
| 首页 | 点位打卡头像墙 |
| 动态 | 动态头像 / 动态配图 / 评论头像 |
| 消息 | 通知头像 |
| 点位详情 | 照片墙（`wx:for`）/ 打卡排行头像 |
| 排行榜 | 榜单头像 |
| 记录 | 列表缩略图 |
| 组队 | 成员头像 |
| 他人主页 | 最近打卡照片 |

**另外 13 处故意没加**，因为它们首屏就要显示，加了反而晚加载：
- 4 张全屏背景（`page-bg` / `welcome-bg`）—— 首屏元素，懒加载等于让背景先空着
- 本地图（`bit-logo`、splash logo）—— 不走网络，没有懒加载的意义
- 单张头像（登录页 / 我的 / 资料页预览）—— 只有一张，省不了请求
- 用户刚选的图（发动态预览）—— 必须立刻可见
- 记录详情弹窗大图、他人主页头像 —— 点开就要看

#### 3. `sendDailyReminder` 没有触发器

`config.json` 里只有 `permissions`，没有 `triggers`。云函数逻辑完整、`pages/mine` 也在 `requestSubscribeMessage` 请求订阅，但**永远不会被定时调用**——整条「昨天打了、今天还没打就提醒」的链路是死的。

补上每晚 20:00：

```json
"triggers": [{ "name": "dailyReminder", "type": "timer", "config": "0 0 20 * * * *" }]
```

**云开发 timer 是 7 段 cron（秒 分 时 日 月 周 年），不是 5 段**，写成 `0 20 * * *` 会被拒。参照 `cleanVoice` 的 `0 0 4 * * * *` 保持一致风格。

#### 顺手补上漏检：`config.json` 从来没被校验过

`check-json.js` 原来只扫 `pages/**` + `app.json` + `sitemap.json`，**云函数的 config.json 一个都没查**。这就是触发器漏配能潜伏这么久的原因——语法错了要等部署报错，漏配则完全无声。

补了三层检查：
1. `cloudfunctions/*/config.json` 语法合法（30 个文件）
2. 触发器结构：`name`/`type`/`config` 齐全，`timer` 的 cron 必须是 7 段
3. **`cleanVoice` / `sendDailyReminder` 必须真的有 timer 触发器**——漏了直接红，而不是等上线发现没人收到提醒

#### 部署注意

- `sendDailyReminder` 除了「上传并部署」，还要**单独点「上传触发器」**。只传代码不会带触发器，config.json 改了也一样。
- 触发器生效后可以用「云开发控制台 → 云函数 → sendDailyReminder → 测试」手动跑一次验证，返回里看 `needRemind` 和 `sent` 两个数。

### 2026-12-02 · F-40 动态流的三处静默错误

动态功能本身是完整的（双 tab、搜索、点赞、评论、回复、举报缺失另算），但有三个地方**不报错、
不崩溃、只是数字和状态是错的**。这类问题开发期永远看不到：数据不够多，网络也一直好。

#### 1. 加载失败被渲染成「还没有动态」

`nearby.js` 的 catch 里原本是：

```js
this.setData({ loading: false, loadingMore: false, isEmpty: this.data.list.length === 0 })
```

首屏请求失败时 list 是空的，于是 `isEmpty = true`，页面渲染「还没有打卡动态，成为第一个打卡的人吧」。
**服务器挂了，用户以为全站没人发动态**，而且没有任何重试入口，只能退出去重进。评论区是同一个毛病：
`loadComments` 失败只 `console.error`，面板照旧显示「还没有评论，来抢沙发」。

改法是把「空」和「错」拆成两个状态：

- 新增 `loadFailed`，模板里**排在 `isEmpty` 之前**（顺序错了等于没改）
- 失败态给一个「重新加载」按钮，走 `onRetryLoad()` → `fetchList(true)`
- **首屏失败不叠 toast**：整屏已经有失败态了，再弹一条只是噪音；上拉失败才用 toast，
  因为那时列表还在，需要轻提示。原来不分场景一律弹 `loadFail`，上拉失败时说「动态加载失败」也不准确
- 评论面板同理，加 `commentFailed` + `onRetryComments()`

两个重试方法都 `return` 了 Promise，测试才能断言「真的又发了请求」，而不是只改了个布尔值。

#### 2. 评论数超过 100 条就静默封顶

`getNearby` 原来把这一页所有评论 `.get()` 回来，在内存里数：

```js
const commentRes = await db.collection('comments')
  .where({ recordId: _.in(recordIds) }).field({ recordId: true }).get()
```

**云函数端 `.get()` 默认只返回 100 条、最大 1000 条**，这里没有 `limit`。一页 20 条动态的评论加起来
超过 100 条，多出来的就不再计入；单条热门动态超过 100 条评论，数字永远停在 100。

改成聚合分组，聚合不受这个上限约束：

```js
const aggRes = await db.collection('comments')
  .aggregate()
  .match({ recordId: _.in(recordIds) })
  .group({ _id: '$recordId', n: $.sum(1) })
  .end()
```

**为什么不在 `records` 上维护 `commentCount` 字段？** 那样每次读只拿一个数字，确实更省。但存量记录
没有这个字段，得写一次性刷数据的脚本，而且 `addComment` / `deleteComment` / 删动态三处都要同步增减，
少一处就永久偏移。聚合是一次查询、无状态、对存量数据天然正确，先上这个。

#### 3. 偏移分页会翻出重复卡片

原来用 `skip + limit`。`skip` 的含义是「从最新往下数第 N 条」——翻页途中只要有人发新动态，
整个列表往后挪一位，第 2 页会重复返回第 1 页的最后一条；有人删动态则反过来漏条。
数据少、发布频率低时看不出来，热闹起来就会有人问「这条我怎么看了两遍」。

改成游标（keyset）：前端传**上一页最后一条的 `createTime` 毫秒数**，服务端查 `createTime < cursor`。

- 传**毫秒数字**而不是 Date 对象：Date 过 `callFunction` 序列化后各端拿到的形态不完全一致，
  数字没有歧义
- 条件**拼成一个对象再 `where`**：连续 `.where()` 是否合并条件依赖 SDK 实现，拼对象不依赖
- 前端仍按 `_id` 去重兜底：同一毫秒的两条正好落在页边界时可能两页都取到。宁可前端多几行，
  也不让用户看到两张一模一样的卡片

#### 验证

- 新增 `tools/test-feed.js` **30 条**：首屏失败态（`loadFailed` 真、`isEmpty` 假、不叠 toast）、
  重试真的重发请求、上拉失败保留列表且提示用的是 `loadMoreFail`、评论失败态与重试、
  `getNearby` 源码断言（不再有 `.skip(`、游标用 `_.lt(new Date(cursor))`、评论统计走 `aggregate + group`、
  旧的 `.field({ recordId: true })` 已删除）、模板断言（`loadFailed` 必须排在 `isEmpty` 之前）
- `test-search.js` 的 7.2 从「skip = 40」改写为「游标 = 第 40 条的时间」，另加 7.3 去重用例
- 全量 **18 脚本 / 1089 断言**；`check-i18n` **848 键**、`check-json`、`check-require`、`check-sync` 全绿

#### 部署

`getNearby` 必须重传——分页入参从 `skip` 变成 `cursor`，**前后端要同时生效**。只传前端会一直传 `cursor`、
老云函数只认 `skip`，症状是「上拉永远返回第一页」。

### 2026-12-02 · F-41 动态流的三个体验退化

F-40 修的是「数字和状态是错的」，这一轮修的是「用起来别扭但没人报错」。

#### 1. 每次 `onShow` 都把列表打回第一页

```js
onShow() { ... this.fetchList(true) }
```

去「我的」切回来、从他人主页返回、从发布页回来，全都重拉第一页。用户翻到第 5 页，回条消息再进，
只剩 20 条，但滚动位置还停在半空——**看到的是一段和他刚才上下文无关的内容**。更糟的是这期间
每次都要重新 `getTempFileURL` 一轮头像和配图。

改成**只在必要时刷新**，用 `app.globalData.feedDirty` 这个脏标记（和 `pointsDirty` 同一个套路，
项目里已有先例）：

| 时机 | 行为 |
|---|---|
| 首次进入 `onShow` | 拉第一页 |
| 发布过动态（`feedDirty`） | 拉第一页，消费后清标记 |
| 通知点进来，但目标动态不在已加载列表里 | 拉第一页（否则高亮无处可落） |
| 其余（切 tab 回来、任意页面返回） | **不拉**，保留已翻的页与滚动位置 |
| 手动下拉刷新 | 拉第一页，清掉脏标记 |

第三条是必须留的分支：不重拉是为了保住分页，但「点了通知却看不到那条动态」是更严重的坏体验。
判断条件是「目标 `_id` 是否在 `raw` 里」，不在就重拉。

#### 2. 「刚刚」永远是「刚刚」

`timeText` 在加载时算一次就存进 `data`，之后不再动。页面开着十分钟，所有动态还写着「刚刚」。

加了 60 秒的定时器（`onShow` 起、`onHide` / `onUnload` 清），但**没有用 `applySearch()` 整表重投影**：

- 重投影会重建所有条目对象，整列重排，视觉上会跳一下
- 会冲掉「通知跳转」的高亮（`highlight` 只存在于 `data.list` 的副本上，不在 `raw` 里）

所以只按 `_id` 找到对应下标改 `timeText`。并且**先比较再决定要不要 `setData`**——时间没变就一次都不发，
否则每分钟整列重渲染一次，白白烧性能。

#### 3. 点赞连点会让状态翻回来

`likeFeed` 是 toggle 语义。快速双击 = 发两次请求 = 服务端翻两次 = 等于没点，
但前端乐观更新只做了 `+1`。刷新一下，数字和红心都对不上。

加了个在途锁 `this.likePending[recordId]`，请求期间忽略同一条动态的后续点击（不同动态互不影响）。
评论点赞（`likeComment`）同样是 toggle，一并加上。

**关键在于 `finally` 里解锁**：写在 `try` 末尾的话，一次网络异常就会让这条动态再也点不动，
而用户完全不知道发生了什么，只会觉得「这个红心坏了」。

#### 验证

`tools/test-feed.js` 从 30 条扩到 **48 条**，新增：

- `onShow` 三次调用只发一次请求；`feedDirty` 时才重拉；脏标记被消费；通知目标不在列表里会重拉
- 时间刷新：1 分半前的动态不再显示「刚刚」、高亮不被冲掉、时间没变时 `setData` 次数为 0
- 连点保护：连点两次只发一次请求、计数只 `+1`、请求结束后解锁、**失败后也解锁**

全量 **18 脚本 / 1107 断言**；`check-i18n` 848 键、`check-json`、`check-require`、`check-sync` 全绿。

#### 一个取舍

「不重拉」意味着用户切回来时看到的可能不是最新动态。理论上可以「保留列表 + 静默拉一页新的插到顶部」，
但那样会引入新的重复/跳位问题（顶部插入会顶走滚动位置），而动态流的信息时效性本来就以小时计。
下拉刷新和 `feedDirty` 已经覆盖了真正需要即时的两个场景（自己发完、通知找过来）。

### 2026-12-02 · F-42 动态举报

#### 问题：UGC 有闸门，但没有出口

动态早就有服务端的 `msgSecCheck` 闸门（F-38），也允许作者删除自己的内容。但**用户看到别人的违规内容时，只能干看着**。机审挡得住明显的脏话和图片，挡不住「影射某个同学」「软广」「造谣」这类要语境才能判断的内容。

这不是体验问题，是合规问题：微信对 UGC 小程序的要求里，用户举报入口是硬性项。

#### 不能复用 reports 集合（一个不报错的坑）

点位举报 `reportPoint` 用的是 `reports` 集合，并在控制台建了 `pointId + reporterOpenid` 的**唯一索引**。看着可以复用，实际不行：

动态举报记录的 `pointId` 都是空的。MongoDB 的唯一复合索引会把**缺失字段当成同一个 null 参与比较**。结果就是：同一个人举报第二条动态时，索引判定与第一条「冲突」，`add` 直接失败。

如果照搬 `reportPoint` 的 catch 逻辑，这次失败会被当成「你已经举报过了」返回给用户 —— **用户的第二次举报被静默吞掉，而且提示还说举报成功过**。这种 bug 靠手工点几下完全发现不了。

改用独立集合 `feed_reports`，去重不依赖索引，而是**确定性 `_id`**：

```js
// 同一个人举报同一条动态，永远得到同一个主键
_id = 'frep_' + recordId + '_' + openid
```

- 主键天然去重，控制台**什么都不用配**。漏建唯一索引不会让防重复失效。
- 与项目里 `user_items`（`ui_<openid>_<itemId>`）、`team_members`（`tmem_<teamId>_<openid>`）是同一套路子。
- 超长输入退化成定长哈希（`frep_h_` + 16 位）。第一版手写了 60 行 md5，算出来的值和标准 md5 不一致 —— JS 里 `& 0xffffffff` 得到的是**有符号**数，负值一路带下去。改成两路 FNV 变体：同样确定、同样定长，20 行看得懂。这个降级分支在真实数据下基本不会触发（openid 28 + recordId 32），不值得为它调密码学实现。

#### 三个容易写错的判定

**1. 阈值用 `>=`，不是 `===`**

`reportCount === 3` 看着更精确，但并发下两个人同时举报，两个请求可能都读到 2、各自 +1，结果都是 3 —— 或者一个读到 3、一个读到 4。写成 `===` 会漏掉跳过 3 的那一次，**动态永远不隐藏**，而且你完全不知道原因。

**2. 计票按「不同举报人」，用 `group + count`**

```js
.group({ _id: '$reporterOpenid' }).count('n')
```

不能写成 `addToSet('$reporterOpenid')` —— 那会把所有 openid 堆成数组返回，人一多返回值直接撑爆。也不能按举报次数计票：同一个人连点五次不该等于五票。

**3. `getNearby` 过滤 `hidden` 必须用 `neq(true)`，不能写 `eq(false)`**

```js
const cond = { matched: true, hidden: _.neq(true) }
```

存量记录**根本没有 `hidden` 字段**。Mongo 的 `$eq: false` 不匹配「字段不存在」的文档，写成 `eq(false)` 的后果是：改完看着对，一上线整个信息流全空。用 `$ne: true` 才对缺失字段判真。

这条是「测试全绿、上线爆炸」的典型，`tools/test-feed.js` 里专门有一条断言禁止 `eq(false)` 的写法回潮。

#### 前端：用 ⋯ 收起，不常驻「举报」

每条动态都挂一个「举报」按钮，整个信息流会显得像个举报频道 —— 正常浏览的用户被持续暗示「这里到处是问题内容」。改成右上角三个点（CSS 画，不用 emoji），点开 ActionSheet 直接列原因。

只做一级 ActionSheet，不套「举报 → 原因」两层：`wx.showActionSheet` 没有标题参数，第一级只有孤立的一项「举报」很怪；而且 iOS 上连续弹两个要等前一个完全收起，得靠 `setTimeout` 猜时序。

服务端只回 `errCode`，前端走 `errMap` 取本地化文案。直接展示 `msg` 的话，英文界面会蹦出一句中文，比报错本身更糟。

#### 验证

新增 `tools/test-report.js` **72 条**：

- `_id` 确定性、换人换条不撞、超长退化、退化后 300 个样本两两不同、边界刚好等于上限不退化
- 原因白名单：非法值、大小写、带空格、`null`、数字、对象、**数组**（`String(['spam'])` 会变成 `'spam'` 直接命中白名单，所以必须先卡 `typeof`）、原型链上的 `constructor`
- `detail` 去空白 / 换行压空格 / 截断 100
- 阈值：0/1/2 不隐藏，3/4/10 隐藏，`undefined` 当 0，字符串数字也认
- 云函数源码：用独立集合、不复用 `reports`、主键查动态、禁自举报、`group + count`、不用 `.addToSet(`、阈值走 lib、存在性与自举报校验都在 `.add( 之前`
- `getNearby`：有 `hidden` 过滤、是 `neq(true)` 不是 `eq(false)`、和 `matched` 在同一个条件对象里
- 前端：原因文案跟语言走、下标→key 没写反、`already` 提示不是「失败」、`hidden` 时从 `raw` 移除且不误删、按 `errCode` 本地化（断言没有把「控制台」这类服务端中文吐给用户）、网络异常有提示

`check-sync.js` 新增第 6 节：前端 `REPORT_REASONS` 与云端 `REASONS` **连顺序一起比对**，另查每个 key 的中英文案和 `REASON_LABELS` 是否齐全。

全量 **19 脚本 / 1180 断言**；`check-i18n` **860 键**、`check-json`、`check-require`、`check-sync` 全绿。

#### 部署

- 新建集合 `feed_reports`（**不需要建任何索引**）
- 新传 `reportFeed`
- **必须重传 `getNearby`** —— `hidden` 过滤在它里面，不传的话被举报隐藏的动态照样出现在信息流里

### 2026-12-02 · F-43 首屏骨架屏

首屏 `loading` 原本只有一行「加载中」，下面一大片空白。页面进来先「塌」一下，数据到了再「撑开」，两段跳变。

做成三条占位卡，结构与真实卡片**逐项对齐**：80rpx 圆头像 + 右侧三行（名字 / 两行正文 / 底部两个操作块）。数据回来时内容落在同一个位置，视觉上没有位移。

两个取舍：

- **只做 opacity 呼吸，不做扫光**。`background-position` 动画在长列表里会持续触发重绘，低端安卓上能直接看出掉帧。呼吸动画只改合成层的透明度。
- **三条卡同步呼吸，不加 delay**。错开看着更像「它们在分别加载」，反而让人以为卡住了。

`--fs` 字号缩放不影响骨架（骨架里没有文字），但颜色必须跟 dark 模式走：`.page.dark .sk-avatar / .sk-line / .sk-chip` 全部换成 `#3a3a3c`，否则深色页面上会出现三块刺眼的白。

### 2026-12-02 · F-44 界面语义修正：「附近」正名 + 交互图标去 emoji

#### 1. 「附近」这个 tab 名在撒谎

`getNearby` 的查询条件是 `{ matched: true }` —— **没有任何地理条件**，`records` 里也没存坐标（打卡时只在 `voiceCheckin` 里算了一次距离就丢了）。所以这个 tab 展示的是全站所有人的动态，不是附近的人。

后果很具体：一个用户在北理良乡校区打开，看到零条动态，会以为「附近没人打卡」，实际上可能是中关村校区有人在发。

真按距离筛选要动三处：`voiceCheckin` 写入坐标、给存量记录补一次数据、`records` 加地理索引 — 那是独立功能。这一轮先**正名**：tab 改「全部」，首页宫格入口同步从「附近动态」改「全部动态」。不撒谎是最低成本的正确做法。

顺带说明：`point-list` 页的「附近 500 米内」是**真的**按 `utils/geo.js` 算距离分组的，保留不动。

#### 2. emoji 只换承载功能语义的那 6 个

全仓 60 多处 emoji，全换是另一件事，而且多数换了反而更差。边界定在「**图标本身就是唯一语义**」：

| 换掉 | 为什么 |
|---|---|
| ❤️ / 🤍 | 「已赞 / 未赞」唯一的视觉信号。各安卓机型的 ❤️ 有立体、平面、黑白好几种画法，🤍 有的渲染成细灰框，两种状态在小屏上分不出来 |
| 💬 | 旁边只有数字，没有文字标签 |
| 🔍 | 搜索框里唯一的视觉锚点 |
| ✏️ | 发布入口的图标 |
| 📍 | 动态里打卡点的锚点 |

**保留的**：🎉 📖 🏆 🗺️ 🎫 📋 这类，以及空态里的 😕 📭（`empty-illus-icon` 84rpx 的大图）。它们旁边都有文字，属于「插画」而不是「控件」；换成线性灰图只是把活泼的彩蛋变成一块冷淡的色块，收益为负。空态 emoji 还有一层作用：放在圆形渐变底上充当插画，跨机型画风差异不影响可用性。

6 个图标用 SVG 手写路径、`sharp` 渲染成 96×96 PNG，合计 **8.9KB**。尺寸写成 `calc(32rpx * var(--fs))` 而不是固定值 —— 否则用户开了大字号，图标不跟着放大，会和旁边的文字脱节。

上次 WebP 的教训在这里用上了：**先保兼容性，再谈体积**。PNG 是全都认的格式，8.9KB 也不值得为它冒险。

### 2026-12-02 · F-45~F-48 补记

这几轮改动当时只写进了工作记录，未归档到本文档，此处补齐索引（细节见对应提交）：

| 编号 | 提交 | 内容 |
|---|---|---|
| F-45 | `f377ba5` / `edd4e96` | 消息页四处静默错误：失败伪装空态、`.limit(30)` 硬截断、已读时序导致角标回弹、评论通知看不出是哪条动态。补 `recordSummary`、骨架屏、游标分页。**另修「点消息跳不到动态」**：`applyPendingHighlight` 只加高亮不滚动，目标在第 3 屏时等于没跳 |
| F-46 | `6c0e707` | 消息页右上角「+」下拉菜单（`components/plus-menu`）+ 消息免打扰。免打扰只关红点不关写入；`app.js` 与消息页 `syncBadge` 两处都要判断 |
| F-47 | `083c4e4` | 按原题补齐「给他人设定打卡任务」：`createTask` 接受自定义咒语（原来写死 `point.spell`）、任务完成通知设定者、地图图钉常显打卡人数 |
| F-48 | `b245821` | tab 改名「动态→打卡广场」「消息→任务动态」。tabBar 文字散在 4 处（`app.json` / `app.js applyTabBarLang` 中英 / 页面 json / i18n `navTitle`），漏一处就出现「底部新名、顶部旧名」 |

### 2026-12-02 · F-49 好友申请制：从「必须知道对方邀请码」到「看到人就能加」

#### 问题：一个多人打卡产品，加好友却要求先线下交换码

用户提出：加好友要输入 6 位邀请码，可我怎么知道对方的码？那岂不是必须面对面。

核对后分两层：

**不成立的部分**：分享卡片能带码。`mine` / `pk` / 首页的 `onShareAppMessage` 都把邀请码拼进 `?invite=`，被打开后由 `app.bindPendingInvite` 在登录完成时自动绑定。所以**微信上能聊天的人，转发一张卡片就行**，不用见面。

**成立且更尴尬的部分**：陌生人之间完全没有路径，而产品里到处都是陌生人 —— 打卡广场的动态流、排行榜、点位详情里的「最近打卡的人」。三处里只有第一处能点进主页，而进了主页之后：

```js
// user-profile.js（改前）
wx.showModal({ title: '加好友', editable: true, placeholderText: '输入对方 6 位邀请码' })
```

这个页面**服务端已经把对方资料查出来了，但出参里没有邀请码**。用户在对方的主页上，被要求输入一个页面上根本不存在、也无从得知的字符串。这个按钮在当前实现下永远不可能成功。排行榜和点位头像则连点击事件都没有，等于连门都没有。

#### 为什么不能直接「一键互加」

现有的 `friends.add` 是「凭码 + 立即双向」，没有申请环节。把入口改成「点一下就成为好友」意味着**任何人看到你的动态就能强制成为你的好友**，然后通过 `follow` tab 看到你所有打卡动态。校园场景里这就是骚扰通道。

所以要同时解决两件事：**陌生人加得到** + **被加的人有拒绝权**。这就是申请制。

#### 三个句柄，一个原则

项目有一条硬规矩：**云函数出参不返回 openid，服务端身份一律取自 `cloud.getWXContext()`**。新链路沿用这条，只是句柄换了：

| 场景 | 句柄 | 服务端如何解析 |
|---|---|---|
| 从动态点头像 | `recordId` | `records.doc(id).openid` |
| 从好友列表 | `friendRecordId` | `friends` 表 + 归属校验 |
| 从申请通知 | `requestId` | `friend_requests` 表 + 归属校验 |

`friend_requests` 的 `_id` 用**随机值不用确定性拼接**。这是唯一一处和 `ui_` / `tmem_` / `frep_` 不同的地方：那几处的 `_id` 只留在服务端，而这一个要下发给前端当按钮句柄，拼 openid 就等于把 openid 发出去了。去重改为「先查同对记录、有则复用」，代价是并发下极小概率产生两条 pending，可接受。

#### 两个容易写错的地方

**1. 互相申请会死锁。** A 申请 B、B 同时申请 A，如果两边都只做「写一条 pending」，两人都会停在「等待对方同意」。所以 `request` 里先查反向 pending，查到就直接建立关系：

```js
const reverse = await db.collection('friend_requests')
  .where({ fromOpenid: targetOpenid, toOpenid: OPENID, status: 'pending' })
```

**2. 归属校验少一个字段就是越权。** `handleRequest` 必须写成 `where({ _id: requestId, toOpenid: OPENID })`。只按 `_id` 查，拿到别人的 requestId 就能替人同意申请 —— 不会报错，只会静默放行。测试里专门钉了这条正则。

#### 状态机五态

`userProfile` 的 `relation` 从三值扩到五值，页面按它决定显示什么：

| relation | 按钮 |
|---|---|
| `self` | 「这是你自己的主页」 |
| `friend` | 去 PK / 解除好友 |
| `requestReceived` | 同意 / 拒绝 |
| `requestSent` | 「已发送申请，等待对方通过」（不可点，避免重复申请） |
| `stranger` | 加好友 |

**关系必须以 `friends` 表为准，不能靠申请状态推断**：申请通过后如果只把记录置 `accepted` 就返回 `friend`，一旦写入好友关系失败，用户会看到「已是好友」但 PK 打不开。所以每个分支最后都要再查一次 `friends`。

#### 防刷

- 每日上限 20 条，`friend_requests` 按 `createdAt >= 今天 0 点` count。
- 上限检查放在**复用分支之后、写入之前**：被拒后重新申请复用同一条记录时不该重复消耗次数，而超限时不该产生任何记录。
- 拒绝不发通知。发「你被拒了」既是二次伤害，也等于告诉对方「这个人拒绝了你」，没必要。
- 被拒后重新申请会复用同一条记录（`status` 回 `pending`、`createdAt` 刷新），表不会随反复申请膨胀。

#### 通知文案要分两种

接受申请时写的仍是 `type: 'friend'`，但加一个 `via: 'request'`。原因是现有文案是「通过邀请码加了你为好友」—— 在**从没给过码**的被申请人眼里这就是错的。前端按 `via` 选文案：`通过邀请码加了你为好友` / `通过了你的好友申请`。

点好友申请通知进的是 `user-profile?requestId=xxx` 而不是直接在列表上给同意/拒绝按钮。陌生人场景下**先看清是谁再决定**才是正确顺序，而且通知卡片保持单一交互，不会误触。

#### 部署注意

- **新建集合 `friend_requests`**，权限「所有用户不可读写」。
- 上传部署 `friends`（两个新 action，另把邀请码直加改为复用 `makeFriends`）、`userProfile`（`requestId` 入参 + 五态）、`getNotifications`（出参补 `requestId` / `via`）。
- 未部署时：他人主页点「加好友」会提示「未知操作」，不崩。
- 排行榜与点位详情的头像仍不可点，本轮未动（需要给这两处补 `uid` 句柄，属独立改动）。

### 2026-12-02 · F-50 定位失败归因：把「后台没声明」和「用户没同意」分开

#### 问题：后台明明配好了，界面还在喊「去后台补声明」

用户截图：手机已经弹出「声控打卡 申请 / 需要获取你的地理位置」，说明 `app.json` 的 `permission.scope.userLocation` 生效了；可点完「允许」页面仍显示「小程序后台未声明「位置信息」用途」。

翻代码，`handleLocationFail` 是这么分的：

```js
if (/privacy/i.test(msg)) {            // ← 两种完全不同的原因，共用一条分支
  if (retry && !this._privacyRetried && wx.requirePrivacyAuthorize) {
    this._privacyRetried = true
    wx.requirePrivacyAuthorize({
      success: () => retry(),
      fail: e => {
        const m = (e && e.errMsg) || ''
        show(/cancel|deny/i.test(m) ? lang.index.locPrivacyDenied : lang.index.locPrivacyDeclare)
      }
    })
    return
  }
  show(lang.index.locPrivacyDeclare)   // ← 兜底永远是「后台未声明」
}
```

两个坑叠在一起：

1. **`/cancel|deny/i` 匹配不到微信的真实文案**。用户点「拒绝」后 `requirePrivacyAuthorize` 返回的是 `privacy permission is not authorized` —— 既没有 `cancel` 也没有 `deny`，于是掉进 else，显示「后台未声明」。用户拿着这句话去公众平台改了三遍声明，而真实原因只是他在启动页点过一次拒绝。
2. **`_privacyRetried` 只置 true 不重置**。页面实例内第一次失败后永久短路，之后连弹窗都不再弹，一律「后台未声明」。

更根本的是：`api scope is not declared in the privacy agreement` 和 `privacy permission is not authorized` 都含 `privacy` 这个词，靠一个关键词区分不了——必须按 `scope is not declared` 这个更具体的片段先判。

#### 修法：归因抽成纯函数，页面只按码分支

新增 `utils/locfail.js`，把 errMsg 归一成 5 个码，判定顺序写死在表里（顺序本身是规则的一部分）：

| 码 | 匹配 | 含义 | 下一步 |
|---|---|---|---|
| `system` | `system permission` / `NOCELL` / `LOCATIONSWITCHOFF` | 手机系统定位关着 | 提示去系统设置（`openSetting` 打不开） |
| `declared` | `scope is not declared` / `api scope` | 后台指引没声明 | 只能去公众平台补，弹窗没用 |
| `denied` | `privacy` | 用户没同意（含拒绝） | 重新唤起官方弹窗，同意后重试 |
| `auth` | `auth deny` / `authorize` / `permission` / `denied` | 小程序级授权被拒 | `openSetting` 有效 |
| `timeout` / `other` | — | 超时 / 其它 | 通用提示 |

顺序不能动的原因写在文件头：`system permission denied` 同时命中两组，必须先判 system；`...is not declared in the privacy agreement` 同时含 privacy，必须先判 declared。

`index.js` 相应地改成 `switch (code)`：

- `declared` 分支**直接提示、不再唤起隐私弹窗**——后台没配，弹一百次也没用，白白多一次打扰；
- `denied` 分支才走 `requirePrivacyAuthorize`，失败回调不再猜 errMsg（原因已确定），直接给「需要同意」；
- `checkIn` / `onLocateTap` 入口各加一行 `this._privacyRetried = false`，用户每次主动点击都重新给一次同意机会，既不永久短路，也不会自循环（弹窗只由用户点击触发）。

#### 验收

`tools/test-location.js` 35 条，含两类断言：

- **归因表**：12 条真实 errMsg 样本（含线上那条 `api scope is not declared in the privacy agreement`）逐条钉死；边界值 `undefined` / `null` / 空串 / 非字符串 / 对象一律 `other` 不抛异常。
- **回归守卫**：断言 `index.js` 必须 `require` 归因函数、旧写法 `/cancel|deny/i.test(m)` 已消失、两个入口都有重置、`declared` 分支里不出现 `requirePrivacyAuthorize`、`app.json` 两个声明都在。以后再有人把判断写回页面里，测试立刻红。

`test-all.js` 由 22 个脚本增至 23 个，合计 1466 条断言全绿。

#### 给用户的口径

调整后的提示会自己说清楚卡在哪：
| 用户看到的 | 真实原因 | 该做什么 |
|---|---|---|
| 直接提示「后台未声明」（不再弹窗） | 平台侧没声明 | 去公众平台补声明并等审核 |
| 弹出《用户隐私保护指引》 | 之前拒绝过或没同步 | 点同意即可，无需去后台 |
| 提示「定位服务未开启」 | 手机系统开关 | 开系统定位，小程序设置里找不到 |

#### 补记：declared 还要再分两种

用户改完重新编译，反馈「直接显示后台未声明，不再弹窗」——说明 errMsg 确实命中了 `api scope is not declared`，平台侧的声明没生效，代码侧已无第二种可能。但「未声明」本身仍有两种情况，修法不同：

- 后台**连协议都没生成**（没建，或建了没提交/在审核中）
- 协议生效了，但**「位置信息」没勾进收集清单**

光看「后台未声明」分不出来，用户会在这两种之间反复试。微信的 `wx.getPrivacySetting` 会回传 `privacyContractName`（当前生效的协议名），正好当判据：

```js
wx.getPrivacySetting({
  success: res => {
    const name = (res && res.privacyContractName) || ''
    show(name
      ? i18n.format(lang.index.locPrivacyNoScope, { name })  // 协议在，少勾一项
      : lang.index.locPrivacyNoContract)                     // 连协议都没有
  },
  fail: () => show(base)   // 查询失败退回通用提示，别把主提示吞掉
})
```

提示里带上协议名还有一层用处：用户能立刻确认自己改的是不是**同一个小程序**——名字对不上就是账号串了。

新增 i18n 键 `locPrivacyNoScope` / `locPrivacyNoContract`（中英各一条），`test-location.js` 增至 38 条，其中三条守这个行为：`declared` 分支必须走细分提示、`showDeclareHint` 必须存在、必须读 `privacyContractName`。

### 2026-12-03 · F-51 删掉锚点引导，把「怎么玩」三页做扎实

#### 问题：两套引导讲同一件事，而且其中一套会画歪

首页原本有两层新手引导：`showGuide` 的三页玩法介绍（swiper），和 `guideStep` 的锚点实操引导（高亮框 + 蓝色气泡 + 「跳过引导」）。用户截图指出后者与前者功能重复。

更实质的问题在高亮框的实现：

```html
<view class="sg-focus" wx:if="{{guideStep == 1}}" style="top:150rpx;left:30rpx;right:30rpx;height:480rpx;"></view>
```

坐标是**按屏幕绝对位置写死的**。换机型、换字号、底部面板高度一变，框就和它想指的东西错位——指地图指到面板上，指按钮指到空白处。这类「靠像素猜布局」的引导在小程序里必然随设备漂移，维护成本还高。

#### 修法：留一套，把它做好

删掉 `guideStep` 整套（模板 30 行、逻辑 60 行、样式 130 行、文案 14 键，`guideStepShown` 存储位一并废弃），保留三页介绍并重做视觉：

| 项 | 改前 | 改后 |
|---|---|---|
| 插画 | 裸 emoji 100rpx | 196rpx 圆角底盘 + 半透明渐变（蓝/青/橙三页各一色）+ 右上角装饰圆点 |
| 序列感 | 无 | `01 / 03` 小字，替代「靠圆点猜还剩几页」 |
| 翻页 | 只能点「下一步」 | 圆点可点直接跳页（`onGuideDotTap`） |
| 退出 | 走到最后一页 | 右上角「跳过」常驻 |
| 标题 | 36rpx | 40rpx，加字距 |
| 按钮 | 纯色 | 渐变 + 投影 + 字距 |

深浅色都安全的关键：**渐变用 rgba 半透明而不是写死浅色**。原先若写 `#E8F1FC` 这类浅底，深色模式下会跳出一块刺眼的白；改成 `rgba(74,144,217,.14)` 叠在 `var(--card)` 上，两套主题自动协调。

底部加 `env(safe-area-inset-bottom)`，全面屏不会被 Home 条压住。

`preview/guide-preview.html` 里并排渲染了三页 + 深色对照，改版前后可以直接对着看。

### 2026-12-03 · F-52 打卡广场只能看到自己的头像

#### 现象

用户报：广场上别人的头像全空白，自己的头像在别人那儿也空白。

#### 根因：临时链接换在了错误的身份下

`users.avatarUrl` 存的是云存储 fileID（`cloud://…`），`<image>` 不能直接渲染，必须先换 https 临时链接。项目里这件事有两个地方在做，而**位置决定了成败**：

- `getPointUsers` / `getRanking` 在**云函数里**换 —— 正常
- `getNearby` 在**前端**换 —— 出问题

```js
// nearby.js（改前）
const urlRes = await wx.cloud.getTempFileURL({ fileList: fileIDs })
```

`wx.cloud.getTempFileURL` 用的是**当前登录用户**的身份。云存储权限若是「仅创建者可读写」，别人的文件取不到链接，`tempFileURL` 为空，`avatarUrl` 仍是 `cloud://…`，塞进 `<image>` 就是一块空白——而自己的文件因为是自己创建的，能换到，所以「只看得到自己」。这个对称现象正好指认了权限。

#### 修法：把「别人的」文件统一放服务端换

云函数以管理员身份调 `getTempFileURL`，不受存储读权限限制。补上 6 个漏掉的：`getNearby`（头像 + 打卡照片）、`getComments`、`getNotifications`、`userProfile`（他人主页头像 + 最近 5 张照片一次换完）、`friends`、`team`、`getPointDetail`（排行头像 + 照片墙）。

统一写法（云函数不能互相 require，所以每个文件一份）：

```js
async function toTempUrls(fileIDs) {
  const uniq = [...new Set(fileIDs.filter(id => id && String(id).indexOf('cloud://') === 0))]
  ...
  ;(res.fileList || []).forEach(f => {
    if (f.status === 0 && f.tempFileURL) map[f.fileID] = f.tempFileURL
  })
  // 失败不抛：前端退回昵称首字占位，比一块空白可读
}
```

三个细节：

- **只处理 `cloud://` 开头的**。已经是 https 的值原样跳过，重复调用幂等。
- **只收 `status === 0` 且非空**的链接。`getTempFileURL` 对单个文件失败时仍返回条目，只是 `tempFileURL` 为空，不判 status 会把空串当链接用。
- **失败不抛异常**。换链接是展示层的事，不能连带整页动态加载失败；前端本来就有「昵称首字」占位。

前端原有的 `getTempFileURL` 保留：值为 https 时 `startsWith('cloud://')` 为假，自动跳过，兼容旧缓存数据。

#### 验收

`tools/test-avatar.js` 28 条：9 个返回他人头像的函数必须都有转换、出参必须真的取自 `xxxMap[...]`、照片字段同理、转换函数四个约定（只认 cloud://、只收 status=0、失败不抛、过滤去重），外加前端占位兜底存在。**不再靠「禁止某个写法」判，改成「出参必须引用转换结果」**——中间 userMap 存原始 fileID 是允许的，只要出参经 map 替换。

`test-all.js` 增至 24 个脚本、1497 条断言。

#### 部署注意

本轮改了 7 个云函数：`getNearby`、`getComments`、`getNotifications`、`userProfile`、`friends`、`team`、`getPointDetail`。**不重新部署的话，前端代码再新也还是空白**——链接是在服务端换的。

顺带建议（非必须）：云开发控制台把云存储权限设为「所有用户可读，仅创建者可写」，客户端换链接也能成功，作为双保险。

### 2026-12-03 · F-53 图钉点不动 + 同一点位当天打第二次被拒

用户报了两件事：地图上的图钉「要连点两三次才响应」；今天打过卡的地点「无法重复打卡」。

#### 一、图钉点不动：四个静默成因叠在一起

这类问题最难查的地方在于**它不报错、也不白屏**——点空了屏幕上什么都不发生，没有任何日志。

| 成因 | 证据 | 修法 |
|---|---|---|
| 点击热区太小 | `marker.width/height = 30`（px），手机上约 2mm | 提到 40px（源图 80×80，放大不糊） |
| 浮层吃掉触摸 | `.legend`（左上图例）、`.lit-progress`（进度条）绝对定位在地图上，没有 `pointer-events: none` | 两个纯展示层都加上穿透；`.map-tool`（回到我的位置）是真按钮，**不能**加 |
| 全量重绘吞掉下一次点击 | 每次 `selectPointAt` 都 `setData` 重建全部 markers（每个含 callout + label），地图重绘窗口内的点击会丢 | 点的还是当前点 → 直接 return，不重绘 |
| 点空了没有任何反馈 | `onMarkerTap` 只有一行 `selectPointAt(markerId - 1)`，越界就静默 return | 点击即轻震动 + `Number()` 解析 + 越界按坐标反查 |

第三、四条是「连点两三次」的直接来源：第一下点偏了没反应 → 用户以为卡住 → 连点 → 正好落进重绘窗口 → 更没反应。

`onMarkerTap` 改后：

```js
const id = Number(raw)
this.vibrate('light')            // 先给命中反馈，用户不会重复点
if (!isFinite(id) || id <= 0) return
if (!this.data.points[id - 1]) {  // 旧 marker 残留导致越界
  const m = this.data.markers.filter(x => x.id === id)[0]
  const hit = this.data.points.findIndex(p =>
    Math.abs(p.longitude - m.longitude) < 1e-6 && Math.abs(p.latitude - m.latitude) < 1e-6)
  ...
}
```

#### 二、重复打卡：不是 bug，是「一天一次」被定死了

`judgeDuplicate` 原本是「同人 + 同点 + 同日 → 第二次直接 `duplicate_today`」。规则本身合理（防刷分），但玩家带朋友再走一遍、或者想补拍张照片时被一句「明天再来吧」挡住，说不通。

按「**限次 + 打折**」重构：

| 当天第几次 | 是否允许 | 积分 |
|---|---|---|
| 第 1 次 | ✅ | 10（隐藏咒语再 +10） |
| 第 2、3 次 | ✅ 标 `repeat: true` | 2 / 次 |
| 第 4 次起 | ❌ `duplicate_today` | — |

`MAX_PER_DAY = 3`（`lib/guard.js`）。任务打卡仍豁免。

**关键：幂等键要跟着变。** 原 `_id` 是 `ck_{openid}_{pointId}_{dayKey}`，允许重复后第二次会撞主键。加 `seq` 后缀（`_r_1` / `_r_2`），让「同一天的每一次」各有独立主键——既允许重复，又保证**同一次重复**被网络重试时不会写成两条。这一步不做，用户会在弱网下白白多拿分。

同时收紧一处旧的兜底：原来写库冲突后用「当天有成功记录」判已写入，允许重复后这个条件不再等价于「这一次成功了」，会把首次写入失败误报成「已打卡」。改成只认 `where({_id: docId})`。

#### 三、打折必须真的打到每一处统计口径

积分是排行榜实时算的（`successTimes × 10`），所以「允许重复」会立刻变成「照常加分」，必须在聚合层分桶：

- `getRanking`：`$.cond` 把首次与重复拆成 `first` / `reps` 两个计数，`successTimes` 只累加首次
- 隐藏咒语加成：排除 `repeat`（否则同一点位反复用隐藏咒语反复拿 +10）
- 点位热度榜、点位详情的 `totalCheckins` 与个人排行：都排除 `repeat`
- 徽章 `summarize`：`successTimes` 排除重复（否则一天能刷出「打卡 10 次」成就）
- 剧本推进：重复不推进（否则同一点位能刷完整条线路）
- `shop/lib/points.js` 的积分副本同步加 `repeatCheckin`——不同步就会出现「榜上 14 分、商城只认 10 分」，这条由 `test-shop.js` 的「两份 POINTS 完全一致」钉住

`NUMBER` 那个坑又踩了一次：`repeat: db.command.neq(true)` 才能匹配「没有该字段」的老记录，`eq: false` 匹配不到。

#### 验收

- `tools/test-repeat-checkin.js` 43 条：限次边界、任务豁免、幂等 `_id` 带 seq、首次与重复不混算、两份积分常量相等、聚合分桶写法、徽章排除、前端文案与动效、防回退守卫
- `tools/test-marker-tap.js` 19 条：热区 40px、两个展示层穿透且 `.map-tool` 没被误伤、同点短路、震动与越界兜底、不能退回一行式旧写法
- `test-all.js` 顺带改造：断言总数改为从各脚本末行自动汇总（原来手写，每加用例都要改），现为 **26 个脚本 / 1564 条**

#### 部署注意

改了 5 个云函数：`voiceCheckin`（判定 + 幂等 + 不打折的流程）、`getRanking`（分桶）、`getBadges`（统计口径）、`getPointDetail`（总数与排行）、`shop`（积分副本）。只改前端的话，重复打卡仍然会被拦——拦截在云函数。

### 2026-12-04 · F-54 三项收口：声控容灾 / 内容治理 / 跨用户句柄

起因是一句「目前还有哪些功能需要完善」。把 27 个页面、36 个云函数过了一遍，
挑出三类「已经做了但没接上」的地方。这一轮只做这三类，不加新玩法。

#### 一、声控容灾：失败原因不该都叫「请稍后重试」

原来 `voiceCheckin` 把所有识别异常都塞进一个 `recognize_failed`，
前端只能显示「服务暂时不可用」，用户唯一能做的事就是再点一次 ——
但「额度用完」和「网络抖了一下」的处理方式完全不同。

`lib/asr.js`（纯函数）把失败归成五类，顺序即优先级：

| 归因 | 典型消息 | 可否重试 | 用户该做什么 |
|---|---|---|---|
| `xf_quota` | 11200 / 11201 / not authorized | 否 | 找管理员（充值/开通） |
| `xf_audio` | 10107 | 否 | 重录（格式不对，重试没用） |
| `xf_auth` | 401/403/signature | 否 | 找管理员（密钥） |
| `xf_timeout` | ETIMEDOUT / socket hang up | 是 | 再念一次 |
| `recognize_failed` | 其它 | 是 | 再念一次 |

另外加了**文字口令兜底**（`ASR_FALLBACK=1`）：第三方挂了时不至于整场演示打不开。
默认关闭是刻意的 —— 兜底等于放宽「必须真念出来」这条底线。打开后每条记录写
`asrMode: 'text'`，前端也会明说「语音服务降级」，不冒充语音成果；
定位仍然要带、限次仍然生效，防作弊不因为换了输入方式就免检。

前端顺带做了一次抽方法：语音与兜底共用 `applyCheckinResult`。
两条路只是「怎么拿到文本」不同，判定/文案/动效/后续刷新必须完全一致，
各写一份迟早会走偏。

#### 二、内容治理：审核缺失 + 举报只能自动、不能翻案

两个洞：

1. **自建点位没有审核**。`createPoint` 建完立刻出现在全校地图上，
   只靠 `msgSecCheck` 挡文本 —— 坐标离谱或名字不雅的点位没有任何补救窗口
   （举报要到阈值才隐藏，而阈值是"5 个不同的人"）。
2. **举报只有自动隐藏，没有恢复**。`reportPoint` / `reportFeed` 达到阈值就 `hidden: true`，
   但被误举报的人没有任何申诉路径，代码注释里也写着"课程项目没有后台管理界面"。

补法：

- `createPoint` 写 `status: 'pending'`；`getPoints` 过滤 `status !== 'pending'`
  **或本人创建**。这里特意不用 `=== 'approved'`：老点位没有这个字段，
  用白名单式判断会把全部存量点位一起藏掉（Mongo 缺失字段的老坑）。
  创建者自己仍能看到，面板标「审核中」。
- 新增 `admin` 云函数：`listPending` / `reviewPoint` / `listReports` / `resolveReport`。
  鉴权走环境变量 `ADMIN_OPENIDS`，不建角色表 —— 加表就要有加人/删人/防越权，
  反而多一个可以写错的入口。未配置时**拒绝服务**而不是放行。
- 恢复可见时把 `hiddenReason` 清空，否则日志里还写着「因举报隐藏」，
  下次排查会以为它仍被举报。
- 被拒时把调用者 openid 打进日志：配置管理员时最缺的就是这个值，
  而它在前端拿不到。

#### 三、跨用户句柄：能看见人，也要能点进去

排行榜和点位头像墙只显示头像 + 昵称，点了没反应。不是漏写事件，
是**没有句柄**：出参里刻意剥掉了 openid（隐私约定），前端拿不到任何指向某人的标识。

给 `users` 加随机 `uid`（12 位 base36）：

- 只做句柄，反查 openid 发生在服务端，前端仍然拿不到账号标识；
- 登录是所有人的必经入口，新建时写入、老用户登录时补写；
- 首页有「已有登录态就直接 return」的短路，所以「我的」页补了一次静默刷新，
  否则后加的字段对老用户永远不生效（管理入口也不会出现）；
- 榜单/点位详情下发 uid，`userProfile` 与 `friends.request` 都支持 uid 入参 ——
  只做前一半会出现「能进主页、点加好友报缺少用户信息」，链路断在最后一厘米。

#### 验收

- `tools/test-voice-fallback.js` 56 条：归因边界（含"未授权不能被 auth 规则抢走"）、
  码点截断、走语音还是走文字的三种组合、兜底开关不能写死为开、前端入口受 `canText` 控制
- `tools/test-admin.js` 53 条：待审核过滤（含禁止用 `=== approved`）、鉴权 -2/-3、
  四个 action、恢复可见要清 `hiddenReason`、uid 全链路（生成 → 下发 → 主页 → 加好友）
- 全量 28 脚本 / 1673 条断言

#### 部署与配置

- 新增云函数 `admin`（带 package.json）
- 重传 `voiceCheckin`（归因 + 兜底）、`createPoint`（pending）、`getPoints`（过滤）、
  `login`（uid/isAdmin）、`userProfile`（uid 入参）、`friends`（uid 入参）、
  `getRanking` / `getPointDetail`（下发 uid）
- 环境变量：`admin` 的 `ADMIN_OPENIDS`、可选 `voiceCheckin` 的 `ASR_FALLBACK=1`
- `users.uid` 建议建索引（`userProfile` 会按它查），不建也能跑，只是全表扫

### 2026-12-05 · F-55 九条体验缺陷收口

用户一次性列了九条。多数不是「缺功能」，而是**做了但没接上，或者失败被静默吞掉**。
逐条按「用户实际看到什么 → 代码里谁导致的」拆，不猜。

#### 一、带数字的图钉点不动（F-53 的漏网之鱼）

F-53 把热区从 30 提到 40px，用户仍然说「尤其是有数字的图标」。这次找到了真因：
`marker.label`（图钉上方那串「N人」）是**地图原生绘制的纯文本，不响应任何点击**，
而 `anchorY: -46` 配 44px 高的图标，让它正好压在图标头顶 ——
用户本能去点数字，事件被 label 吃掉。只有挂了数字的图钉会这样，
正好对上「尤其是上面有数字的图标」这个限定词。

- 图标 40 → 44px，label 抬到 `anchorY: -70`（44 + 20 + 6px 空隙），视觉与热区分开；
- wxml 补 `bindcallouttap="onMarkerTap"` —— 误点弹出的气泡也能接住；
- 测试里加了「label 底边与图标顶部至少留 4px」的几何断言，防止以后又贴回去。

#### 二、发不了图片：`chooseMedia` 失败时一个字都不说

`onChoosePhoto` 只写了 `success`。相册权限被拒 / 隐私指引没声明「选中的照片或视频信息」时，
`wx.chooseMedia` 直接失败且不弹任何东西 —— 用户看到的就是「点 + 号没反应」，
于是得出「这个版本不能发图」。和 F-50 定位那次是同一类缺陷。

- 新增 `utils/mediafail.js`（纯函数）：`cancel` / `declared` / `denied` / `system` 四类归因。
  顺序即优先级，`cancel` 必须最前 —— errMsg 可能是 `chooseMedia:fail cancel`，
  别教育一个主动点了取消的人。
- `declared` 与 `denied` 必须分开：前者用户做什么都没用（要去后台补声明），
  后者去设置里打开就行。把两者混成一句，用户就会跑去后台白改一遍。
- 选图前先 `wx.requirePrivacyAuthorize`，让系统把授权弹窗弹出来而不是静默失败；
  低版本没有这个 API 就直接选图。
- 选图区从 240×240 的空方块改成一条横向操作条，并去掉 `auto-focus` ——
  进页面就弹键盘会把整块选图区挤出可视区，这才是「看不到发图入口」的另一半原因。

#### 三、同音字被判错：「我爱综教」被识别成「我爱宗教」

原来 `match.js` 只有字形编辑距离（阈值 0.8）：「宗教」vs「综教」错一个字 = 0.75，
差一点点判失败，而失败提示写着「听到的是：我爱宗教」，用户只会觉得「我念的就是综教」。

语音识别把同音字认错是常态，罚用户没有道理。加一层拼音：

- `matchSpell(recognizedText, targetSpell, { toPinyin })`，字面判定不过时再按读音判一次，
  拼音相似度 ≥ 0.85 放行，`reason: 'homophone'`，出参带 `homophone: true`；
- **拼音函数是注入的，不在 match.js 里 require**：该文件要能被单测直接跑（零依赖），
  而云函数里的 `pinyin-pro` 是可选依赖 —— `try/catch` 包住，装不上就退回纯字面判定，
  不能让一个辅助库把打卡核心功能带下水；另留 `PINYIN_OFF=1` 应急开关；
- 声调用 `toneType: 'none'`：声调不同不该判错；
- 前端见到 `homophone` 换文案：「读音对上了（识别为「我爱宗教」，同音字不影响判定）」——
  不解释的话，用户会以为咒语记错了；
- 对外仍报**字面**相似度（0.75），不虚报成 1：那是「念得像不像」，不是「读音对不对」。

反向也要守住：`我爱文萃` vs `我爱综教` 拼音差得远（0.33）、`明德精国` vs `明德精工`
（guo/gong，0.78 < 0.85）仍然判失败。否则等于「随便念都能过」。
用真实 `pinyin-pro` 跑过 7 组样例，结论与设计一致。

#### 四、组队和任务：有页面，没出口

- 组队页只有队伍卡、成员榜、邀请按钮。**组完队没有任何下一步**。
  补「去打卡」（`switchTab` 首页）+「给队友派任务」（`task-create`），
  并常驻一句「组队不会自动打卡：各自走到点位念出咒语才算」——
  这句话才是「组队打卡是干什么」的答案。
- 「我接的」任务卡只弹详情，没有行动入口。补「去完成」按钮：
  `switchTab` 不能带参数，所以用一次性 storage（`pendingTaskId`）传意图，
  首页 `loadPendingTask` 优先认这条、选中对应点位并挂到打卡上。

#### 五、发一条动态，被算成当天打过卡

热力图（`getHeatmap`）用 `matched: true` 统计，没排除 `type: 'text'` 的心情动态。
于是在打卡广场发条心情，日历就亮一天 —— 连续天数、日历格子全被它带偏。
`sendDailyReminder` 的「今天已打卡」同口径修正。
（这个口径在 getRecords / getRanking / getBadges / shop 里早就排除了，唯独漏了这两个。）

#### 六、复制邀请码复制不了

5 处 `wx.setClipboardData` 全都只写 `success`，失败时一个字都不提示，
用户只能说「复制不了」，也没法判断是权限、空值还是机型差异。

- 统一收进 `utils/clipboard.js`：空值先拦、失败有返回值、失败提示「长按手动复制」；
- 邀请码文本本身也能点、能长按选中（`user-select`）——
  用户的本能是点那串数字，不该只能点右边那个小按钮；
- 5 个调用点（我的 / 组队 / 任务 / 发布任务 / 消息菜单）全部改走同一入口。

#### 七、任务动态没有「有几条新消息」的提示

tabBar 角标机制本来就在（`app.refreshNotificationBadge` + `setTabBarBadge`），
但任务链路的通知是断的：完成任务有通知，**接任务没有**。
派任务的人只能自己反复去任务页刷。

- `acceptTask` 写 `type: 'taskAccepted'` 通知给创建者，点通知落在「我发布的」；
- 前端补对应动作文案（「接下了你布置的任务」），与「完成了」区分 —— 两件事的下一步不同。

#### 验收

- 新增 `tools/test-homophone.js` 34 条：不注入拼音时行为与改造前逐字一致、
  同音放行并打标记、读音不同仍拦、拼音层抛异常/返回空都不影响主流程、
  云函数两处调用都注入了 `toPinyin`
- 新增 `tools/test-mediafail.js` 26 条：取消静默、`declared` 与 `denied` 不串味、
  `declared` 不给「去设置」、页面确实挂了 fail 回调与 `requirePrivacyAuthorize`
- `test-marker-tap.js` 23 条（+6）：新增 label 与图标的几何间距断言、`callouttap` 断言
- `test-task.js` 78 条（+3）：新增「去完成」的一次性 storage 与首页认领断言
- 全量 30 脚本 / 1739 条断言

#### 部署与配置

- **重传 `voiceCheckin`，且必须选「上传并部署：云端安装依赖」** ——
  `package.json` 新增 `pinyin-pro`，不上传依赖的话 `require` 会失败，
  打卡退回纯字面判定（功能不崩，但同音容错不生效，日志里有 warn）
- 重传 `getHeatmap`、`sendDailyReminder`（口径修正）、`acceptTask`（接任务通知）
- 前端 6 个页面改动：index / task / team / mine / feed-publish / notifications
- 无需新建集合、无需新增环境变量

### 2026-12-05 · F-56 删除自己创建的点位

需求只有一句：「加一个删除自己设置的点位的功能，不能删除别人设置的点位」。
难点不在删，而在**什么情况下不该删**。

#### 三条闸，全在服务端

1. **身份只认 `getWXContext().OPENID`**。云函数不读 `event.openid` / `event.uid`，
   前端传什么都不会被当成身份 —— 读一个，就等于「任何人可删任何点」。
   判定用 `creator !== OPENID` 全等比较，不做包含或前缀匹配。
2. **官方点位单独拦一道**。种子数据的 `creatorOpenid` 是 `'admin'`，而老数据可能
   **根本没有这个字段** —— 一律按官方处理（`point.creatorOpenid || 'admin'`）。
   漏了这层，没有创建者的校史点位会被当成「无主的」，谁都能删。
3. **有人打过卡就不给删**。这条是数据完整性，不是权限：
   打卡记录、照片墙、点位热度榜、任务卡片都按 `pointId` 指过来，
   硬删会让它们变成悬空引用（记录页显示不出点位名、任务点进去 404）。
   统计走 `records.where({ pointId, matched: true }).count()`，**不排除 `repeat`** ——
   重复打卡也证明这个点被人用过。

#### 为什么硬删而不是软删

只在「零打卡」时才会走到删除，此时没有任何历史数据依赖它。
软删（`status: 'deleted'`）只会让 `points` 里堆一批永远不会被读到的文档，
还要在 `getPoints` / `getPointDetail` / `getNearby` / 剧本 / 大屏**每个查询里各加一次过滤**，
漏一处就漏一个「已删除点位」到界面上。零依赖时硬删更干净。

#### 统计失败不能当成 0

`count()` 抛异常时返回 `count_failed` 并中止删除，而不是继续往下走。
把异常当 0 等于「数据库一抖，有数据的点位就被删了」。

#### 前端：按钮由服务端给

`getPointDetail` 出参新增 `isMine` / `canDelete` / `pendingReview`。
`canDelete = isMine && 零打卡`，**口径与 `deletePoint` 完全一致** ——
详情侧用的是不带 `repeat` 过滤的 `matched` 总数，与删除侧同一条。
两边各算一次，迟早出现「按钮亮着、点下去被拒」。

- 入口在详情页第一屏下方，做成**描边文字按钮**而不是实心红块：
  它离收藏胶囊不远，实心红会抢注意力、也更容易误触；颜色走 `var(--danger)`，深色模式自动跟随。
- `wx.showModal` 二次确认，文案带点位名（「确定删除「××」吗」），确认按钮用危险红。
- 按 `errCode` 分别提示：`has_checkins`（带打卡数）/ `not_owner` / `official` / `not_found`，
  不一律「删除失败」。被拒后就地收掉按钮，免得用户反复点。
- 成功后置 `pointsDirty` + `favDirty`，首页与收藏页下次 `onShow` 重拉；
  `navigateBack` 带 `switchTab` 兜底（从分享卡片直接进来的没有上一页）。
- 顺手清 `favorites` 里指向该点位的记录，否则「我的收藏」会留一条点不进去的空条目；
  清理失败只 `warn`，不影响删除结果。

#### 测试

新增 `tools/test-delete-point.js` 70 条：身份来源、官方拦截、缺字段按官方处理、
打卡数判定与「拒绝发生在 remove 之前」的顺序、`count` 异常不放行、收藏清理与失败降级、
`canDelete` 与删除侧同口径、前端用 `canDelete` 而非 `isMine` 判断、四类 `errCode` 分别提示、
刷新标记与返回兜底、文案键中英各一处。全量 31 脚本 / 1809 条断言。

#### 部署

- 新建 `deletePoint` 云函数（含 `package.json`，直接上传，无需装依赖）
- 重传 `getPointDetail`（新增 `isMine` / `canDelete` / `pendingReview` 出参）
- 前端 `pages/point-detail` 重新编译
- 无需新建集合、无需环境变量

## 后续计划
> 待补充：以下为基于当前进度的建议项，请按团队实际安排更新。
- [x] 内容治理（F-54：自建点位先 `pending`、创建者可见；`admin` 云函数做通过/驳回与举报复核，误报可恢复可见；`ADMIN_OPENIDS` 鉴权）
- [x] 跨用户主页句柄（F-54：`users.uid` 随机句柄，榜单与点位头像可点进主页并发好友申请，openid 仍不出服务端）
- [x] 声控容灾（F-54：识别失败四类归因 + 默认关闭的文字口令兜底，兜底记录标 `asrMode`）
- [x] 新手引导整合（F-51：删掉按绝对坐标写死的锚点引导，与三页玩法介绍重复且会随机型错位；三页重做视觉，圆点可点、右上角可跳过）
- [x] 同日重复打卡（F-53：同点当日限 3 次，第 2、3 次标 `repeat` 各 +2 分，任务打卡仍豁免；幂等 `_id` 带 seq 防重试双写；榜单/徽章/热度/剧本全部排除重复，防止打折形同虚设）
- [x] 地图图钉点击（F-53：热区 30→40px、图例与进度条 `pointer-events: none`、同点短路不重绘、点击震动 + 越界按坐标兜底）
- [x] 头像与照片跨用户可见（F-52：`getNearby` 等 7 个函数把临时链接换在服务端；原来在客户端换，云存储「仅创建者可读写」时别人的文件取不到链接，广场上只看得见自己的头像）
- [x] 首页打卡功能开发（地图 / 定位 / 录音声控打卡）
- [x] 登录体系与前端联调（微信 / 手机号验证码 / 游客）
- [x] 用户数据存储与查询（`users` / `records` / `sms_codes` 集合）
- [x] 「我的打卡记录」页面（列表 + 详情弹窗）
- [x] 设置功能（深色模式 / 字体大小 / 清除缓存）
- [x] 打卡任务系统（发布任务 / 凭任务码接受 / 任务打卡，`tasks` 集合）
- [x] 点位打卡用户展示（在地图上查看每个点位打卡成功的用户信息，`getPointUsers`）
- [x] 积分排行榜与用户积分（玩家积分榜 / 点位热度榜，`getRanking`，积分实时计算不落库）
- [x] 连续打卡与成就徽章（`getBadges` + `pages/badges`，8 枚徽章懒判定 + `voiceCheckin` 补 `dayKey`）
- [x] 用户自建打卡点位（`createPoint` + `pages/point-create` + 官方/玩家图钉区分 + `reportPoint` 举报与自动隐藏）
- [x] 隐私整改：好友模块与登录出参不下发 `openid`（`friends` 的 PK 改用好友记录 `_id` 作句柄，`login` 加 `pickUser()` 白名单）
- [ ] 接入真实短信验证码通道（腾讯云 SMS，需企业实名 + 签名审核）
- [x] 打卡记录分页加载（`getRecords` 加 `successTotal`/`hasMore` + 触底加载 + 下拉刷新 + 统计口径改服务端全量）
- [x] 打卡结果反馈动效（F-07：成功整屏撒花 + 居中结果卡「+10 分」/ 失败按钮抖动 + 顶部红色提示条 + 震动；音效待补）
- [x] 声控判定缺陷修复（P9：空识别结果不再判成功 + 单字不再判成功，判定抽到 `voiceCheckin/lib/match.js` 并配 45 条单测）
- [x] 地图交互增强（F-08：`show-location` 蓝点 + 回到我的位置 + 「导航」唤起微信内置地图）
- [x] 打卡点列表页（F-09：按距离分「附近 500 米内 / 其他」，点条目回首页选中；`getDistance` 抽到 `utils/geo.js` 并配 48 条单测）
- [x] 分享给好友（F-10：任务卡片分享带任务码、点开可自动接受；排行榜分享带「我拿了 X 分（第 N 名）」）
- [x] 录音文件清理（F-11：`cleanVoice` + 每天 04:00 定时触发器删 7 天前录音；记录存 `fileID` 供反查，无用录音即时删除）
- [x] 「关于」页（F-12：版本 / 技术栈 / 团队分工 / **AI 使用说明** / 隐私 / 联系，接语言与深色）
- [ ] 定时触发器：自动将超时任务置为 `expired`（可与 `cleanVoice` 的触发器配置方式复用）
- [x] 云函数敏感配置外置（F-36：讯飞三凭证改读 `process.env`，`lib/auth.js` 纯函数化并配 48 条单测；代码内零默认值，缺配置返回 `xf_not_configured`）
- [ ] **吊销旧讯飞密钥**（控制台重置 APISecret，旧值已在公开历史中）
- [x] 界面样式统一与视觉优化（F-25 取值收敛 + 深色补齐 + 入口分组；F-26 主题变量化 + 导航栏/tabBar 跟随；F-27 首页面板重排，核心按钮移出滚动区；F-28 全局按压反馈）
- [x] 好友邀请链路修复（F-30：分享卡片冷启动不再丢邀请码 + PK 页「输入邀请码」入口；`friends` 云函数需重传一次才算全链闭环）
- [x] 好友申请制（F-49：从「必须知道对方 6 位邀请码」改成「看到人就能申请」，新增 `friend_requests` 集合与 `request`/`handleRequest` 两个 action；互相申请自动合并、每日上限 20、拒绝不发通知）
- [x] 定位失败归因（F-50：`handleLocationFail` 原先把「后台没声明」和「用户没同意」挤在一句提示里，`/cancel|deny/i` 又匹配不到微信真实的 `privacy permission is not authorized`，导致后台配好了仍喊去后台；抽 `utils/locfail.js` 五类归因 + 入口重置 `_privacyRetried`，补 35 条断言与回归守卫）
- [x] 打卡海报（F-31：canvas 2d 竖版成绩单，累计打卡 / 连续天数 / 点亮点位 / 最高相似度 / 徽章数，可存相册）
- [x] 点位收藏（F-33：`favorite` 云函数 3 个 action + `favorites` 集合 + `pages/favorites`；详情页星标切换，收藏数实时 `count` 不落字段，`_id` 确定性拼接保证幂等）
- [x] 全局搜索（F-32：点位列表按名称/咒语过滤并高亮，动态流按昵称/正文/打卡点/咒语过滤；纯前端过滤，不新增集合、不部署云函数）
- [x] 积分商城 + 补签卡（F-34：`shop` 云函数 `list`/`redeem`/`useMakeup`，余额 = 实时积分 − 兑换流水，`requestId` 幂等；补签只写 `makeup_days` 不污染 records）
- [x] 商城称号（F-37：`shop` 加 `equip` action 与 `title` 商品，`user_items` 存拥有关系、`users.title` 存装备态；排行榜/组队榜展示，买完自动装备）
- [x] 动态举报（F-42：独立集合 `feed_reports` + 确定性 `_id` 防重复（不复用 `reports`，其唯一索引会把缺失的 `pointId` 当成同一个 null）、3 个不同举报人自动隐藏、`hidden: _.neq(true)` 过滤）
- [x] 首屏骨架屏（F-43：三条与真实卡片结构对齐的占位卡，只做 opacity 呼吸）
- [x] 界面语义修正（F-44：「附近」正名「全部」（`getNearby` 无地理条件）、6 个交互图标换本地 PNG、装饰性 emoji 保留）
- [x] 动态流体验退化修正（F-41：`onShow` 改脏标记按需刷新（保留分页与滚动位置）、相对时间 60 秒自校正（无变化不 setData）、动态与评论点赞连点锁（`finally` 解锁））
- [x] 动态流静默错误修正（F-40：失败态与空态分离 + 重试入口、评论数改聚合分组（原 `.get()` 100 条截断）、分页改游标避免翻页重复）
- [x] 上线前兜底加固（F-39：`onPageNotFound`/`onError` 全局兜底、11 处列表图 `lazy-load`、`sendDailyReminder` 补 nightly 触发器；`check-json` 扩展为校验全部云函数 config.json 与触发器结构）
- [x] 内容安全下沉服务端（F-38：`publishFeed`/`addComment`/`createPoint` 写库前过 `msgSecCheck`，`lib/sec.js` 三份字节一致；异常降级放行、超长拒绝不截断）
- [x] 组队打卡（F-35：`team` 云函数 `create`/`join`/`preview`/`mine`/`leave`/`rename`，`teams` + `team_members` 两集合，成员 `_id` 确定性拼接保证一人一队；今日进度用聚合 `addToSet(dayKey)` 实时算，不落字段）

## 日志规范

- **只写这一个文件**：所有记录统一追加到 `PROJECT_LOG.md`，不再新建 `PROJECT-LOG/` 之类的分目录日志（历史上分散成多份，2026-12-02 已合并）。
- 每次提交代码时，在本文档对应日期下追加一条记录，注明提交说明、涉及模块与关键改动；同时在顶部「目录」补一行。
- 条目按时间正序排列；功能条目命名为 `日期 · F-xx 标题`，普通日期条目命名 `日期`，同一天多批改动用 `（续）` / `（补记：…）` 区分。
- 日期按实际开发日期填写；跨天开发请分条记录。
- 无法确定具体日期的改动，可先记录到"待归档"段落，补上日期后移入对应条目。
