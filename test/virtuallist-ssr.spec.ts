// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'
import type { UseVirtualListReturn } from '../src'
import {
  createRtl,
  RtlProvider,
  scrollOffsetFor,
  useVirtualList,
  virtualItemStyle,
  virtualKeyboard,
  virtualRange,
  VirtualList,
} from '../src'

const PHYSICAL = /[";](?:top|right|bottom|left|margin-left|margin-right):/

it('imports the virtual list helpers from the root export without a window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(virtualRange({ offset: 400, viewport: 200, count: 1000, itemSize: 40 })).toEqual({ start: 7, end: 18, before: 280, after: 39_280, total: 40_000 })
  expect(virtualRange({ offset: 0, viewport: 200, count: 0, itemSize: 40 }).end).toBe(0)
  expect(virtualItemStyle(2, 40, { axis: 'inline', dir: 'rtl' }).insetInlineStart).toBe('80px')
  expect(scrollOffsetFor(3, 40, { align: 'start', viewport: 200 })).toBe(120)
  expect(virtualKeyboard('ArrowRight', { index: 3, count: 10, dir: 'rtl' })).toBe(2)
})

it('renders VirtualList on the server from the direction context with logical styles', async () => {
  const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  const app = createSSRApp({
    render: () => h(VirtualList, { count: 1000, itemSize: 40, axis: 'inline', label: 'الصور' }, {
      default: ({ index }: { index: number }) => `صورة ${index + 1}`,
    }),
  })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toMatch(/^<div class="rtl-virtual-list" dir="rtl" role="list" aria-label="الصور" data-axis="inline" style="position:relative;overflow:auto;">/)
    expect(html).toContain('<div class="rtl-virtual-list-spacer" role="none" style="position:relative;inline-size:40000px;block-size:100%;">')
    // No viewport on the server: the first item and the overscan.
    expect(html.match(/role="listitem"/g)).toHaveLength(4)
    expect(html).toContain('<div class="rtl-virtual-list-item" role="listitem" aria-setsize="1000" aria-posinset="1" data-index="0" data-active tabindex="0" style="position:absolute;inset-inline-start:0px;inset-block-start:0px;inline-size:40px;block-size:100%;direction:rtl;">صورة 1</div>')
    expect(html).not.toMatch(PHYSICAL)
  }
  finally {
    rtl.dispose()
  }
})

it('renders the window around an index scrolled to during setup', async () => {
  let list!: UseVirtualListReturn
  const Custom = defineComponent({
    setup() {
      const container = shallowRef<HTMLElement | null>(null)
      list = useVirtualList({ count: 100, itemSize: 50, overscan: 1, container })
      list.scrollToIndex(40)
      return () => h('div', { ref: container, dir: list.dir.value }, list.items.value.map(item =>
        h('p', { key: item.index, 'data-index': item.index, style: item.style }, String(item.index)),
      ))
    },
  })
  const html = await renderToString(createSSRApp({ render: () => h(RtlProvider, { dir: 'rtl' }, () => h(Custom)) }))
  expect(list.offset.value).toBe(2000)
  expect(list.items.value.map(item => item.index)).toEqual([0, 39, 40, 41])
  expect(html).toContain('<div dir="rtl">')
  expect(html).toContain('<p data-index="40" style="position:absolute;inset-inline-start:0px;inset-block-start:2000px;inline-size:100%;block-size:50px;direction:rtl;">40</p>')
})

it('uses the detached LTR default outside any app', () => {
  const list = useVirtualList({ count: 3, itemSize: 10 })
  expect(list.dir.value).toBe('ltr')
  expect(list.items.value.map(item => item.index)).toEqual([0, 1, 2])
  list.scrollToIndex(2)
  list.onScroll()
  // Without a container nothing is measured, and the offset is the one asked for.
  expect(list.offset.value).toBe(20)
})

it('renders the window of viewportSize on the server instead of the overscan only', async () => {
  const html = await renderToString(createSSRApp({
    render: () => h(VirtualList, { count: 1000, itemSize: 40, axis: 'inline', viewportSize: 400 }),
  }))
  // 400 / 40 = 10 visible items, plus 3 of overscan after them (none before item 0).
  expect(html.match(/role="listitem"/g)).toHaveLength(13)

  const list = useVirtualList({ count: 1000, itemSize: i => (i % 2 ? 60 : 40), viewportSize: () => 300 })
  expect(list.items.value.length).toBeGreaterThan(4)
})
