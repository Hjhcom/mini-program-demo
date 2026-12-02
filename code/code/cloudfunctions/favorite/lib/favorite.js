// cloudfunctions/favorite/lib/favorite.js —— 收藏功能的纯函数（不碰数据库，可本地单测）
// 单独抽出来的原因：_id 生成规则、分页边界、出参白名单这三件事一旦写错都「不报错」，
// 只会在真机上表现为重复收藏 / 翻页漏数据 / 泄露 openid，肉眼几乎发现不了。

const crypto = require('crypto')

const MAX_DOC_ID = 120
const DEFAULT_PAGE_SIZE = 20
const MAX_PAGE_SIZE = 50

// 收藏记录用确定性 _id：f_<pointId>_<openid>
// 好处：① toggle 天然幂等，连点/并发也不会写出两条；② status 能直接按 _id 查，不依赖二级索引。
// 云开发自定义 _id 不允许 "." 和 "$"，且长度有上限，所以先替换再判长，超长退回 md5。
function favDocId(pointId, openid) {
  const p = String(pointId == null ? '' : pointId).trim()
  const o = String(openid == null ? '' : openid).trim()
  if (!p || !o) return ''
  const raw = ('f_' + p + '_' + o).replace(/[.$]/g, '_')
  if (raw.length <= MAX_DOC_ID) return raw
  return 'f_' + crypto.createHash('md5').update(p + '_' + o).digest('hex')
}

// 去重保序：points 的 in 查询里重复 id 会让结果顺序错乱，且浪费查询长度
function uniqPointIds(ids) {
  const seen = Object.create(null)
  const out = []
  ;(ids || []).forEach(x => {
    const id = String(x == null ? '' : x).trim()
    if (!id || seen[id]) return
    seen[id] = 1
    out.push(id)
  })
  return out
}

function toISO(v) {
  if (!v) return ''
  if (v instanceof Date) {
    return isNaN(v.getTime()) ? '' : v.toISOString()
  }
  if (typeof v === 'string') return v
  if (typeof v === 'number') {
    const d = new Date(v)
    return isNaN(d.getTime()) ? '' : d.toISOString()
  }
  return ''
}

// 收藏记录 + 点位信息拼成前端用的列表项
// ⚠️ 出参走白名单：绝不带 openid（团队约定：云函数对外只给前端需要的字段）；
//    点位已被删除时整条跳过，否则前端会渲染出一张点不开的空卡片。
function buildFavItems(favs, pointMap) {
  const map = pointMap || {}
  const out = []
  ;(favs || []).forEach(f => {
    if (!f || !f.pointId) return
    const p = map[f.pointId]
    if (!p) return
    out.push({
      pointId: f.pointId,
      name: p.name || '',
      spell: p.spell || '',
      type: p.type || '',
      createdAt: toISO(f.createdAt)
    })
  })
  return out
}

// 分页参数兜底：size 夹到 [1, MAX]，page 夹到 >= 0，非数字一律当 0
function pageBounds(page, size) {
  const n = Number(size)
  let s = isNaN(n) || n < 1 ? DEFAULT_PAGE_SIZE : Math.floor(n)
  if (s > MAX_PAGE_SIZE) s = MAX_PAGE_SIZE
  const pn = Number(page)
  const p = isNaN(pn) || pn < 0 ? 0 : Math.floor(pn)
  return { page: p, size: s, skip: p * s }
}

// 是否还有下一页：按「已加载条数」而非页码算，中间有条目被删也不会卡住
function hasMore(loaded, total) {
  return Number(loaded) < Number(total)
}

module.exports = {
  favDocId,
  uniqPointIds,
  buildFavItems,
  pageBounds,
  hasMore,
  MAX_DOC_ID,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE
}
