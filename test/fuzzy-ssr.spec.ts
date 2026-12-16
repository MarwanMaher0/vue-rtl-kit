// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders useFuzzyMatch on the server without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const { arabicDistance, fuzzyMatch, fuzzyScore, suggestClosest, useFuzzyMatch } = await import('../src')

  expect(arabicDistance('محمد', 'محمود')).toBe(1)
  expect(arabicDistance('احمد', 'أحمد')).toBe(0.2)
  expect(fuzzyScore('محمد', 'مُحَمَّدٌ')).toBe(1)
  expect(suggestClosest('محمود', ['خالد', 'محمد'])).toBe('محمد')
  expect(fuzzyMatch('محمد', ['محمد', 'خالد']).map(match => match.item)).toEqual(['محمد'])

  const query = ref('محمد')
  const items = ref([{ name: 'محمد علي' }, { name: 'خالد العتيبي' }])
  const app = createSSRApp({
    setup() {
      const matches = useFuzzyMatch(items, query, { getText: person => person.name })
      return () => h('span', { 'data-count': String(matches.value.length) }, matches.value[0]!.item.name)
    },
  })

  expect(await renderToString(app)).toBe('<span data-count="1">محمد علي</span>')
})
