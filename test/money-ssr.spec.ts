// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports the money helpers and composable and renders concurrent apps without a DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { formatMoney, parseMoney } = await import('../src/money')
  const { useMoney } = await import('../src/composables/useMoney')
  const { createRtl } = await import('../src/core')
  const entry = await import('../src')
  expect(entry.formatMoney).toBe(formatMoney)
  expect(entry.parseMoney).toBe(parseMoney)
  expect(entry.useMoney).toBe(useMoney)

  const render = (locale: string, currency: string) => {
    const app = createSSRApp({
      async setup() {
        const { format } = useMoney(currency, { style: 'words', numerals: 'arab' })
        await Promise.resolve()
        return () => h('span', format(12.5))
      },
    })
    app.use(createRtl({ locales: ['en', 'ar-SA', 'ar-KW'], defaultLocale: locale }))
    return renderToString(app)
  }
  expect(await Promise.all([render('ar-SA', 'SAR'), render('ar-KW', 'KWD')])).toEqual([
    '<span>١٢ ريالًا و٥٠ هللةً</span>',
    '<span>١٢ دينارًا و٥٠٠ فلس</span>',
  ])
})
