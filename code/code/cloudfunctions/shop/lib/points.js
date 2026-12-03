// 云函数 shop 的积分规则（与 getRanking/lib/points.js **同源**）
//
// 为什么复制一份：微信云函数按目录独立打包部署，cloudfunctions/shop 无法 require
// cloudfunctions/getRanking 下的文件。两份必须保持逐字一致，否则会出现
// 「排行榜显示 320 分，商城只认 280 分」——用户只会觉得系统坏了。
// 一致性由 tools/test-shop.js 兜底：直接 require 两份文件，断言 POINTS 与
// streakBonus 对同一组输入输出完全相同。改动这里请同步改 getRanking 那份。
const POINTS = {
  checkin: 10,
  repeatCheckin: 2, // F-53：当天同一点位的重复打卡（首次仍是 10）
  hiddenBonus: 10,
  taskDone: 20,
  taskPublished: 5,
  routeBonus: 50,
  streakStep: 5,
  streakCap: 5
}

function dayToUTC(day) {
  return Date.UTC(
    Number(day.slice(0, 4)),
    Number(day.slice(5, 7)) - 1,
    Number(day.slice(8, 10))
  )
}

function isNextDay(prev, cur) {
  return dayToUTC(cur) - dayToUTC(prev) === 86400000
}

function streakBonus(dayList) {
  if (!dayList || dayList.length === 0) return 0
  const days = dayList.slice().sort()
  let bonus = 0
  let streak = 0
  for (let i = 0; i < days.length; i++) {
    if (i === 0 || !isNextDay(days[i - 1], days[i])) {
      streak = 1
    } else {
      streak += 1
    }
    if (streak >= 2) {
      bonus += POINTS.streakStep * Math.min(streak, POINTS.streakCap)
    }
  }
  return bonus
}

function calcPoints(stat) {
  const s = stat || {}
  return (s.successTimes || 0) * POINTS.checkin +
    (s.repeatTimes || 0) * POINTS.repeatCheckin +
    (s.hiddenTimes || 0) * POINTS.hiddenBonus +
    (s.taskDone || 0) * POINTS.taskDone +
    (s.taskPublished || 0) * POINTS.taskPublished +
    (s.routeDone || 0) * POINTS.routeBonus +
    (s.streakBonus || 0)
}

module.exports = { POINTS, isNextDay, streakBonus, calcPoints }
