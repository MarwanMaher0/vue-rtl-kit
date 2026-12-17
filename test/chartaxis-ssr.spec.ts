// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders a chart under the nearest direction scope without the DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { createRtl, RtlProvider, stripBidiControls, useChartAxis } = await import('../src')
  const Chart = defineComponent({
    setup() {
      const { ticks, scale, labels } = useChartAxis({ domain: [0, 4000], width: 320 })
      return () => h('svg', ticks.value.map((n, i) => h('text', { x: scale(n) }, labels.value[i])))
    },
  })
  const app = createSSRApp({ render: () => h(RtlProvider, { locale: 'ar' }, () => h(Chart)) })
  const rtl = createRtl({ defaultLocale: 'en', locales: ['en', 'ar'] })
  app.use(rtl)
  try {
    const html = stripBidiControls(await renderToString(app))
    expect(html).toContain('<text x="320">٠</text>')
    expect(html).toContain('<text x="0">٤ آلاف</text>')
  }
  finally {
    rtl.dispose()
  }
})
