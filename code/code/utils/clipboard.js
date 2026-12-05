// utils/clipboard.js —— 复制文本到剪贴板（统一的唯一入口）
//
// 为什么要包一层：项目里 5 处分散写着 `wx.setClipboardData({ data, success })`，
// 全都只写了 success —— 复制失败时**一个字都不提示**。
// 用户点「复制」按钮，屏幕没反应、粘贴出来是空的，只能说「复制不了」，
// 而且没法判断是没权限、文本为空、还是机型差异。
//
// 这里统一做三件事：
//   1. 空值直接拦下（把 undefined 塞进 setClipboardData 在部分基础库会抛错）
//   2. 失败一定有返回值，调用方据此给提示
//   3. 失败时降级提示「长按手动复制」—— text 组件开 user-select 就能长按选中
//
// 注意：微信在 setClipboardData 成功后会自己弹一个「内容已复制」的系统 toast，
// 我们再 showToast 会把它顶掉。所以这里不弹，交给调用方决定要不要提示。

function copyText(text) {
  return new Promise((resolve) => {
    const s = String(text == null ? '' : text).trim()
    if (!s) {
      resolve({ ok: false, reason: 'empty' })
      return
    }
    wx.setClipboardData({
      data: s,
      success: () => resolve({ ok: true, text: s }),
      fail: (e) => {
        console.warn('复制到剪贴板失败：', e)
        resolve({ ok: false, reason: 'fail', err: e })
      }
    })
  })
}

// 带提示的版本：成功给 confetti 式的成功 toast，失败给「长按手动复制」
// text 参数是语言包对象（{ copied, copyFail }），不在这里写死中文
function copyWithTip(text, tip) {
  const t = tip || {}
  return copyText(text).then(r => {
    if (r.ok) {
      if (t.copied) wx.showToast({ title: t.copied, icon: 'success' })
    } else if (t.copyFail) {
      wx.showToast({ title: t.copyFail, icon: 'none' })
    }
    return r
  })
}

module.exports = { copyText, copyWithTip }
