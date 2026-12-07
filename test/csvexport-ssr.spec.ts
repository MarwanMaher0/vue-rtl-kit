// @vitest-environment node
/**
 * CSV export and `useCsvExport` must work cleanly during SSR with no `window`
 * or `document`: `toCsv` builds text, and `downloadCsv` is a no-op.
 */
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('exports src/csvexport on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const mod = await import('../src/csvexport')
  const csv = mod.toCsv([{ name: 'قلم رصاص', price: 3.5 }], {
    columns: [{ key: 'name', header: 'الاسم' }, { key: 'price', header: 'السعر' }],
  })
  expect(csv).toBe('\uFEFFالاسم,السعر\r\nقلم رصاص,3.5\r\n')
  expect(mod.csvDelimiterFor('ar-EG')).toBe(';')
  // No DOM: the download is a safe no-op that reports false.
  expect(mod.downloadCsv('العملاء.csv', csv)).toBe(false)
})

it('renders a component using useCsvExport during SSR without DOM access', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const { useCsvExport } = await import('../src')

  const app = createSSRApp(
    defineComponent({
      setup() {
        const { csv, download } = useCsvExport(
          [{ name: 'قلم', qty: 12 }],
          { bom: false, columns: [{ key: 'name', header: 'الاسم' }, { key: 'qty', header: 'الكمية' }] },
        )
        // Calling download during setup must not touch the DOM or throw.
        const triggered = download('العملاء.csv')
        return () => h('section', { 'dir': 'rtl', 'data-triggered': String(triggered) }, [
          h('pre', csv.value),
        ])
      },
    }),
  )

  const html = await renderToString(app)
  expect(html).toContain('data-triggered="false"')
  expect(html).toContain('الاسم,الكمية')
  expect(html).toContain('قلم,12')
})
