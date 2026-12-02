// components/plus-menu/plus-menu.js —— 微信首页同款「+」下拉菜单
//
// 为什么做成组件而不是写死在消息页：
//   这个「+」的位置和交互（右上角弹出、小三角指向、点遮罩关闭）
//   后面动态页/我的页多半还会再用一次，抽出来省得复制三份 wxss。
//
// 定位为什么由页面传 top/right，而不是组件内部算：
//   组件拿不到「+」按钮在屏幕上的位置，页面的 createSelectorQuery 才行。
//   传 px 值进来用 fixed 定位，比在组件里猜导航栏高度可靠。
Component({
  properties: {
    visible: { type: Boolean, value: false },
    // { key, label, icon, toggle, on }
    items: { type: Array, value: [] },
    top: { type: Number, value: 100 },
    right: { type: Number, value: 16 },
    onText: { type: String, value: 'ON' },
    offText: { type: String, value: 'OFF' }
  },

  methods: {
    onClose() {
      this.triggerEvent('close')
    },

    onItemTap(e) {
      const key = e.currentTarget.dataset.key
      if (!key) return
      this.triggerEvent('select', { key })
    },

    // 遮罩上挡住 touchmove，防止手指滑动把底下列表也滚了
    noop() {}
  }
})
