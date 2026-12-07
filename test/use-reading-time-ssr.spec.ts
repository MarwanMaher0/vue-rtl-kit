// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders useReadingTime on the server without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const { countWords, createRtl, formatReadingTime, readingTime, useReadingTime } = await import('../src')

  expect(countWords('وَبِالْكِتَابِ، كــــتــــاب ١٬٢٣٤')).toBe(3)
  expect(formatReadingTime(2, 'ar')).toBe('دقيقتان للقراءة')
  expect(readingTime('<p>مرحبا بالعالم</p><code>skip()</code>', { html: true, locale: 'ar' }).words).toBe(2)

  const html = ref('<article><p>مرحبا بكم في المدونة</p><script>ignored()</script></article>')
  const app = createSSRApp({
    setup() {
      const { words, text } = useReadingTime(html, { html: true })
      return () => h('span', { 'data-words': String(words.value) }, text.value)
    },
  })
  app.use(createRtl({ defaultLocale: 'ar-EG' }))

  expect(await renderToString(app)).toBe('<span data-words="4">دقيقة واحدة للقراءة</span>')
})
