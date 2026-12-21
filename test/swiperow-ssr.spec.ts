// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  createRtl,
  RtlProvider,
  swipeKeyboard,
  swipeProgress,
  SwipeRow,
  swipeSettle,
  swipeStyle,
  useSwipeRow,
} from '../src'
import type { UseSwipeRowReturn } from '../src'

it('imports swipe-row helpers from the root export without window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(swipeProgress({ startX: 200, currentX: 120, dir: 'rtl', width: 300, maxReveal: 100 }))
    .toEqual({ reveal: 80, side: 'start' })
  expect(swipeSettle(80, 0, { maxReveal: 100 })).toBe('start')
  expect(swipeKeyboard('ArrowRight', { state: 'closed', dir: 'rtl' })).toBe('end')
  expect(swipeStyle(80, 'start', 'rtl')).toEqual({ transform: 'translateX(-80px)' })
})

it('runs useSwipeRow during SSR setup without touching DOM', async () => {
  let api!: UseSwipeRowReturn
  const Custom = defineComponent({
    setup() {
      api = useSwipeRow({ dir: 'rtl', maxReveal: 100 })
      return () => h('div', { style: api.rowStyle.value }, api.state.value)
    },
  })
  const html = await renderToString(createSSRApp({ render: () => h(Custom) }))
  expect(api.state.value).toBe('closed')
  expect(api.rowStyle.value.transform).toBe('translateX(0px)')
  expect(html).toContain('translateX(0px)')
  expect(html).toContain('touch-action:pan-y')
})

it('renders SwipeRow to server HTML from createRtl and RtlProvider', async () => {
  const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  const app = createSSRApp({
    render: () => h(SwipeRow, { modelValue: 'start', maxReveal: 96 }, {
      default: () => h('span', 'رسالة'),
      start: () => h('button', 'أرشفة'),
      end: () => h('button', 'حذف'),
    }),
  })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('data-state="start"')
    expect(html).toContain('inset-inline-start:0')
    expect(html).toContain('inset-inline-end:0')
    expect(html).toContain('translateX(-96px)')
    expect(html).toContain('رسالة')
    expect(html).not.toContain('onPointerdown')
    expect(html).not.toContain('onKeydown')
  }
  finally {
    rtl.dispose()
  }

  const scoped = await renderToString(createSSRApp({
    render: () => h(RtlProvider, { dir: 'rtl' }, () => h(SwipeRow, { modelValue: 'end', maxReveal: 80 }, {
      default: () => h('span', 'Row'),
      end: () => h('button', 'Delete'),
    })),
  }))
  expect(scoped).toContain('dir="rtl"')
  expect(scoped).toContain('data-state="end"')
  expect(scoped).toContain('translateX(80px)')
})
