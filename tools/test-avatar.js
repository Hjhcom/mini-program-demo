// tools/test-avatar.js —— 头像/照片临时链接必须由服务端换
// 用法（仓库根目录）： node tools/test-avatar.js
//
// 为什么要测：users.avatarUrl 存的是云存储 fileID（cloud://…），<image> 不能直接渲染，
// 必须换成 https 临时链接。客户端 wx.cloud.getTempFileURL 用的是「当前登录用户」身份，
// 云存储权限若是「仅创建者可读写」，别人的文件取不到链接 —— 线上表现就是
// 「打卡广场只能看到自己的头像，别人的全空白；自己的头像在别人那儿也是空白」。
// 所以凡是把「别人的」头像/照片返回给前端的云函数，都必须在服务端换链接。
// 这条规则靠人记会漏（已经漏了 6 个函数），用断言钉住。
const path = require('path')
const fs = require('fs')

let pass = 0
let fail = 0

function ok(cond, title) {
  if (cond) {
    pass++
    console.log('  ✅ ' + title)
  } else {
    fail++
    console.log('  ❌ ' + title)
  }
}

const CF = path.join(__dirname, '..', 'code', 'code', 'cloudfunctions')
const read = name => fs.readFileSync(path.join(CF, name, 'index.js'), 'utf8')

// 这些函数会把「别人的」头像或打卡照片返回给前端 → 必须服务端换链接
const MUST_CONVERT = [
  'getNearby',       // 打卡广场：别人的头像 + 别人的打卡照片
  'getComments',     // 评论区头像
  'getNotifications',// 任务动态里「谁赞了你/评论了你」的头像
  'userProfile',     // 他人主页头像 + 最近打卡照片
  'friends',         // 好友列表、PK 头像
  'team',            // 队员头像
  'getPointDetail',  // 点位详情的打卡排行头像 + 照片墙
  'getPointUsers',   // 点位打卡人数墙（早先已修）
  'getRanking'       // 排行榜头像（早先已修）
]

console.log('— 服务端换链接 —')
MUST_CONVERT.forEach(name => {
  const src = read(name)
  ok(/function toTempUrls|cloud\.getTempFileURL/.test(src),
    name + ' 在服务端转换临时链接')
})

// 光有转换函数还不够：出参必须真的取转换结果，否则等于换了一堆链接又没用上。
// 判断依据是「赋值右侧引用了 xxxMap[...avatarUrl]」——比禁止某个写法更准，
// 因为中间 userMap 里存原始 fileID 是允许的（出参再经 map 替换即可）。
console.log('\n— 出参必须取自转换结果 —')
MUST_CONVERT.forEach(name => {
  const src = read(name)
  ok(/[A-Za-z]+Map\[[^\n]*avatarUrl\]/.test(src), name + ' 的头像取自转换结果')
})

// 打卡照片同理：广场卡片、他人主页、点位照片墙都是「别人的」文件
console.log('\n— 打卡照片同样要换 —')
;['getNearby', 'userProfile', 'getPointDetail'].forEach(name => {
  const src = read(name)
  ok(/(?:photoFileID|fileID)\s*:\s*[A-Za-z]+Map\[/.test(src), name + ' 的照片取自转换结果')
})

console.log('\n— 转换函数本身的约定 —')
const sample = read('getNearby')
ok(/function toTempUrls/.test(sample), 'getNearby 定义了 toTempUrls')
ok(/indexOf\('cloud:\/\/'\) === 0/.test(sample), '只处理 cloud:// 开头的 fileID（https 原样返回）')
ok(/f\.status === 0 && f\.tempFileURL/.test(sample), '只收 status=0 且非空的临时链接')
ok(/catch[\s\S]{0,120}console\.error/.test(sample), '换链接失败不抛出（前端退回昵称首字占位）')

// 前端要有占位兜底：换不到链接时显示昵称首字，而不是一块空白
console.log('\n— 前端占位兜底 —')
const nearWxml = fs.readFileSync(
  path.join(__dirname, '..', 'code', 'code', 'pages', 'nearby', 'nearby.wxml'), 'utf8')
ok(/avatar-ph/.test(nearWxml), '打卡广场头像有「昵称首字」占位')
ok(/avatarUrl\s*\?[^}]*:\s*\(?[^}]*charAt\(0\)/.test(read('getNearby')) ||
   /avatarText/.test(nearWxml), '占位文案来自昵称首字')

// 自己看自己的页面（我的/资料/记录）允许客户端换：文件是本人创建的，权限不受限
console.log('\n— 自己数据的页面保留客户端转换（预期行为）—')
const mineJs = fs.readFileSync(
  path.join(__dirname, '..', 'code', 'code', 'pages', 'mine', 'mine.js'), 'utf8')
ok(/getTempFileURL|avatarUrl/.test(mineJs), '我的页面仍按本地/客户端方式处理自己的头像')

console.log('\n' + (fail === 0 ? '全部通过 ✅' : '有 ' + fail + ' 条失败 ❌') +
  '  共 ' + (pass + fail) + ' 条（通过 ' + pass + ' / 失败 ' + fail + '）')
process.exit(fail === 0 ? 0 : 1)
