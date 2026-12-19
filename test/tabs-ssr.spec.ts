// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRtl, TabList, useTabs } from '../src'

describe('tabs SSR (no window or document)', () => {
  it('renders TabList on the server with RTL direction, linked ARIA IDs, and no indicator measurements', async () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')

    const rtl = createRtl({ locales: { ar: 'rtl', en: 'ltr' }, defaultLocale: 'ar' })
    const app = createSSRApp({
      render: () => h(TabList, {
        modelValue: 1,
        items: [
          { label: 'نظرة عامة', content: 'لوحة ١' },
          { label: 'الفواتير <script>', content: 'لوحة ٢' },
          { label: 'الفريق', disabled: true, content: 'لوحة ٣' },
        ],
        label: 'تبويبات الإعدادات',
      }),
    })
    app.use(rtl)

    const html = await renderToString(app)
    rtl.dispose()

    expect(html).toContain('role="tablist"')
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('aria-label="تبويبات الإعدادات"')
    expect(html).toContain('aria-orientation="horizontal"')
    expect(html.match(/role="tab"/g)).toHaveLength(3)
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
    expect(html.match(/tabindex="0"/g)).toHaveLength(1)
    expect(html).toContain('الفواتير &lt;script&gt;')
    expect(html).not.toContain('<script>')
    expect(html).toContain('aria-disabled="true"')
    expect(html.match(/role="tabpanel"/g)).toHaveLength(3)
    expect(html.match(/(?<!aria-)hidden\b/g)).toHaveLength(2)
  })

  it('keeps useTabs indicatorStyle empty on the server and generates deterministic per-app IDs', async () => {
    expect(typeof ResizeObserver).toBe('undefined')

    const makeApp = () => createSSRApp(defineComponent({
      setup() {
        const model = ref(0)
        const { indicatorStyle, tabProps, panelProps, scrollIntoView, onKeydown } = useTabs({
          count: 2,
          modelValue: model,
          dir: 'rtl',
        })
        expect(indicatorStyle.value).toEqual({})
        // Safe no-ops on the server
        scrollIntoView(1)
        onKeydown({ key: 'ArrowLeft', preventDefault: () => {} })
        return () => h('div', [
          h('button', tabProps(1), 'Tab 2'),
          h('div', panelProps(1), 'Panel 2'),
        ])
      },
    }))

    const firstRender = await renderToString(makeApp())
    const secondRender = await renderToString(makeApp())
    expect(firstRender).toBe(secondRender)
    expect(firstRender).toContain('id="rtl-tabs-1-tab-1"')
    expect(firstRender).toContain('aria-controls="rtl-tabs-1-panel-1"')
  })
})
