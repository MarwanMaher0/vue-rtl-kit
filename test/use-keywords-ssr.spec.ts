// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders useKeywords on the server without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const { extractKeywords, lightStem, stopwordsFor, tokenizeArabic, useKeywords } = await import('../src')

  expect(tokenizeArabic('الْكِتَابُ، كِتَابٌ').map(t => t.folded)).toEqual(['الكتاب', 'كتاب'])
  expect(lightStem('وَالْمُعَلِّمُونَ')).toBe('معلم')
  expect(stopwordsFor('ar').size).toBeGreaterThanOrEqual(120)
  expect(extractKeywords('الكتاب كتاب الكتاب', { limit: 1 })[0]!.count).toBe(3)

  const article = ref('المعلم المعلمون المعلمين كتاب')
  const app = createSSRApp({
    setup() {
      const { tokens, keywords } = useKeywords(article, { limit: 1 })
      return () => h('span', { 'data-tokens': String(tokens.value.length) }, `${keywords.value[0]!.stem}:${keywords.value[0]!.count}`)
    },
  })

  expect(await renderToString(app)).toBe('<span data-tokens="4">معلم:3</span>')
})