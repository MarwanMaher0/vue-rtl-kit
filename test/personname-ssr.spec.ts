// @vitest-environment node
/**
 * The name helpers must run during SSR: a server-rendered directory sorts
 * and formats names before any browser exists. These tests run with no
 * `window` and no `document`.
 */
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports the personname module on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const module = await import('../src/personname')
  expect(Object.keys(module).sort()).toEqual(['formatArabicName', 'nameSortKey', 'parseArabicName'])
  const parsed = module.parseArabicName('عبد الله بن ناصر العتيبي')
  expect(parsed.given).toBe('عبد الله')
  expect(module.formatArabicName(parsed, { short: true })).toBe('عبد الله العتيبي')
  expect(module.nameSortKey(parsed)).toBe('0عتيبي عبدالله ناصر')
})

it('computes useArabicName on the server and renders it into HTML', async () => {
  expect(typeof window).toBe('undefined')
  const { useArabicName, formatArabicName, parseArabicName } = await import('../src')

  const app = createSSRApp(defineComponent({
    setup() {
      const full = ref('محمد Ali الحربي')
      const { formatted, sortKey } = useArabicName(full, { order: 'family-given' })
      return () => h('li', { 'data-key': sortKey.value }, formatted.value)
    },
  }))
  const html = await renderToString(app)
  const expected = formatArabicName(parseArabicName('محمد Ali الحربي'), { order: 'family-given' })
  expect(expected).toBe('\u2068الحربي\u2069، \u2068محمد\u2069 \u2068Ali\u2069')
  expect(html).toBe(`<li data-key="0حربي محمد ali">${expected}</li>`)
})
