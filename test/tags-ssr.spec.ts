// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders tags and useTags without a DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { countTags, findTags, normalizeTag, tagSegments } = await import('../src/tags')
  const { useTags } = await import('../src/composables/useTags')

  expect(findTags('مرحبا #تقدير_جيد، @vue.core!').map(tag => tag.raw)).toEqual(['#تقدير_جيد', '@vue.core'])
  expect(normalizeTag('#نیم‌شه')).toBe('نيمشه')
  expect([...countTags('#Vue #vue')]).toEqual([['vue', 2]])
  expect(tagSegments('#vue')[0]).toEqual({ type: 'tag', text: '\u2068#vue\u2069', kind: 'hashtag', key: 'vue', dir: 'ltr' })

  const html = await renderToString(createSSRApp({
    setup() {
      const draft = shallowRef<string | null>('مرحبا #vue و #تقدير!')
      const { segments, keys } = useTags(draft)
      return () => h('p', { 'dir': 'rtl', 'data-keys': [...keys.value.keys()].join(' ') }, segments.value.map(segment => (
        segment.type === 'tag' ? h('a', { 'data-kind': segment.kind }, segment.text) : segment.text
      )))
    },
  }))
  expect(html).toBe('<p dir="rtl" data-keys="vue تقدير">مرحبا <a data-kind="hashtag">\u2068#vue\u2069</a> و <a data-kind="hashtag">\u2068#تقدير\u2069</a>!</p>')

  const empty = await renderToString(createSSRApp({
    setup() {
      const { tags, segments, keys } = useTags(null)
      return () => h('p', `${tags.value.length}|${segments.value.length}|${keys.value.size}`)
    },
  }))
  expect(empty).toBe('<p>0|0|0</p>')
})

it('is exported from the package entry during SSR', async () => {
  const entry = await import('../src')
  expect(typeof entry.findTags).toBe('function')
  expect(typeof entry.normalizeTag).toBe('function')
  expect(typeof entry.countTags).toBe('function')
  expect(typeof entry.tagSegments).toBe('function')
  expect(typeof entry.useTags).toBe('function')
})
