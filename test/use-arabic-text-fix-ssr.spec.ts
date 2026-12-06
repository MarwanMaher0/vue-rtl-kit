// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref, withDirectives } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders a text-fix preview without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { useArabicTextFix, vArabicClean } = await import('../src')
  const text = ref('ـكــتابـ')
  const app = createSSRApp({
    setup() {
      const { fixed } = useArabicTextFix(text)
      return () => withDirectives(h('input', { value: text.value, title: fixed.value }), [[vArabicClean]])
    },
  })
  expect(await renderToString(app)).toBe('<input value="ـكــتابـ" title="كـتاب">')
  expect(text.value).toBe('ـكــتابـ')
})
