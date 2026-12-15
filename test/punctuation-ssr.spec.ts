// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders punctuation previews without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { localizePunctuation, useArabicPunctuation } = await import('../src')
  const text = ref('نعم,لماذا?')
  const app = createSSRApp({
    setup() {
      const { fixed } = useArabicPunctuation(text)
      return () => h('p', { dir: 'rtl' }, fixed.value)
    },
  })
  expect(await renderToString(app)).toBe(`<p dir="rtl">${localizePunctuation(text.value)}</p>`)
  expect(text.value).toBe('نعم,لماذا?')
})
