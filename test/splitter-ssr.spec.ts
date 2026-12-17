// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRtl, SplitPane, separatorAria, snapSize, splitKeyboard, splitSize, useSplitter } from '../src'

it('imports the splitter surface from the root export without a window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  expect(splitSize({ size: 200, delta: -30, dir: 'rtl' })).toBe(230)
  expect(splitKeyboard('ArrowLeft', { size: 200, dir: 'rtl' })).toBe(216)
  expect(snapSize(297, [300])).toBe(300)
  expect(separatorAria(200, { min: 100, max: 400 })['aria-valuenow']).toBe(200)
})

it('renders SplitPane to server HTML with logical grid placement and separator ARIA', async () => {
  const app = createSSRApp({
    render: () => h(SplitPane, { size: 240, min: 100, max: 500, dir: 'rtl', label: 'الشريط الجانبي' }, {
      start: () => h('nav', 'القائمة'),
      end: () => h('main', 'المحتوى'),
    }),
  })
  const html = await renderToString(app)
  expect(html).toContain('dir="rtl"')
  expect(html).toContain('grid-template-columns:240px 8px 1fr')
  expect(html).toContain('role="separator"')
  expect(html).toContain('tabindex="0"')
  expect(html).toContain('aria-valuenow="240"')
  expect(html).toContain('aria-valuemin="100"')
  expect(html).toContain('aria-valuemax="500"')
  expect(html).toContain('aria-orientation="horizontal"')
  expect(html).toContain('aria-label="الشريط الجانبي"')
  expect(html).toContain('<nav>القائمة</nav>')
  expect(html).toContain('<main>المحتوى</main>')
  // No physical placement leaks into the server markup.
  expect(html).not.toMatch(/\bleft:|\bright:|margin-left|margin-right/)
})

it('renders a vertical SplitPane inside an RTL scope without touching the DOM', async () => {
  const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
  const app = createSSRApp({
    render: () => h(SplitPane, { size: 120, orientation: 'vertical' }),
  })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('grid-template-rows:120px 8px 1fr')
    expect(html).toContain('aria-orientation="vertical"')
    expect(html).not.toContain('aria-valuemax')
  }
  finally {
    rtl.dispose()
  }
})

it('runs useSplitter during SSR setup and clamps an out-of-bounds model', async () => {
  const size = ref(900)
  const app = createSSRApp({
    setup() {
      const { separatorProps, dragging } = useSplitter({ size, min: 100, max: 400 })
      expect(dragging.value).toBe(false)
      return () => h('div', { ...separatorProps.value })
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('aria-valuenow="400"')
  expect(html).toContain('touch-action:none')
  expect(size.value).toBe(900)
})
