/**
 * useTags: the hashtags and mentions of a post, comment or search field.
 *
 * Covers strings, refs and getters, reactive options, the three computed refs,
 * read-only results, and use inside and outside a component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, effectScope, h, isReadonly, isRef, nextTick, reactive, ref, shallowRef } from 'vue'
import { FSI, PDI } from '../src/bidi'
import { countTags, findTags, tagSegments } from '../src/tags'
import { useTags } from '../src/composables/useTags'
import type { TagMatch, TagSegment, TagSegmentsOptions } from '../src/tags'

const POST = 'مرحبا #Vue و #nuxt، من @marwan-maher.dev #Vue'

describe('useTags', () => {
  it('follows a ref of text', () => {
    const draft = ref(POST)
    const { tags, segments, keys } = useTags(draft)
    expect(tags.value).toEqual(findTags(POST))
    expect(tags.value.map(tag => tag.raw)).toEqual(['#Vue', '#nuxt', '@marwan-maher.dev', '#Vue'])
    expect(segments.value).toEqual(tagSegments(POST))
    expect(segments.value.filter(segment => segment.type === 'tag')).toHaveLength(4)
    expect([...keys.value]).toEqual([['vue', 2], ['nuxt', 1], ['marwan-maher.dev', 1]])

    draft.value = 'لا وسم هنا'
    expect(tags.value).toEqual([])
    expect(segments.value).toEqual([{ type: 'text', text: 'لا وسم هنا' }])
    expect(keys.value.size).toBe(0)

    draft.value = '#تقدير_جيد، @علي'
    expect(tags.value.map(tag => tag.raw)).toEqual(['#تقدير_جيد', '@علي'])
    expect([...keys.value]).toEqual([['تقدير_جيد', 1], ['علي', 1]])
  })

  it('accepts a getter, a plain string, null, undefined and an empty text', () => {
    const state = reactive({ text: POST })
    expect(useTags(() => state.text).tags.value).toHaveLength(4)
    expect(useTags('#vue').tags.value).toHaveLength(1)

    for (const empty of [null, undefined, '']) {
      const { tags, segments, keys } = useTags(empty)
      expect(tags.value).toEqual([])
      expect(segments.value).toEqual([])
      expect(keys.value).toEqual(new Map())
    }

    const cleared = shallowRef<string | null>('#vue')
    const { tags } = useTags(cleared)
    expect(tags.value).toHaveLength(1)
    cleared.value = null
    expect(tags.value).toEqual([])
  })

  it('accepts options as a value, a ref or a getter and follows their changes', () => {
    expect(useTags('#vue @nuxt', { kinds: ['hashtag'] }).tags.value.map(tag => tag.raw)).toEqual(['#vue'])
    expect(useTags('#vue @nuxt', { kinds: ['mention'] }).tags.value.map(tag => tag.raw)).toEqual(['@nuxt'])
    expect(useTags('#vue', { isolate: false }).segments.value).toEqual([
      { type: 'tag', text: '#vue', kind: 'hashtag', key: 'vue', dir: 'ltr' },
    ])
    expect(useTags('#vue #ab', { maxLength: 2 }).tags.value.map(tag => tag.raw)).toEqual(['#ab'])
    expect(useTags('#vue #nuxt', { ignore: [{ start: 0, end: 5 }] }).tags.value.map(tag => tag.raw)).toEqual(['#nuxt'])

    const options = ref<TagSegmentsOptions>({ kinds: ['hashtag'] })
    const { tags, segments, keys } = useTags(POST, options)
    expect(tags.value.map(tag => tag.kind)).toEqual(['hashtag', 'hashtag', 'hashtag'])
    expect([...keys.value]).toEqual([['vue', 2], ['nuxt', 1]])

    options.value = { kinds: ['mention'], isolate: false }
    expect(tags.value.map(tag => tag.raw)).toEqual(['@marwan-maher.dev'])
    expect(segments.value.filter(segment => segment.type === 'tag')).toEqual([
      { type: 'tag', text: '@marwan-maher.dev', kind: 'mention', key: 'marwan-maher.dev', dir: 'ltr' },
    ])
    expect([...keys.value]).toEqual([['marwan-maher.dev', 1]])

    const settings = reactive<{ isolate: boolean }>({ isolate: true })
    const toggled = useTags('#vue', () => ({ isolate: settings.isolate }))
    expect(toggled.segments.value[0]!.text).toBe(`${FSI}#vue${PDI}`)
    settings.isolate = false
    expect(toggled.segments.value[0]!.text).toBe('#vue')
  })

  it('keeps segments, tags and keys equal to the standalone helpers', () => {
    const options: TagSegmentsOptions = { maxLength: 20 }
    const { tags, segments, keys } = useTags(POST, options)
    expect(tags.value).toEqual(findTags(POST, options))
    expect(segments.value).toEqual(tagSegments(POST, options))
    expect(keys.value).toEqual(countTags(POST, options))
  })

  it('returns read-only computed refs', () => {
    const result = useTags(POST)
    expect(Object.keys(result)).toEqual(['tags', 'segments', 'keys'])
    for (const key of ['tags', 'segments', 'keys'] as const) {
      expect(isRef(result[key])).toBe(true)
      expect(isReadonly(result[key])).toBe(true)
    }
    const tags: TagMatch[] = result.tags.value
    const segments: TagSegment[] = result.segments.value
    const counts: Map<string, number> = result.keys.value
    expect(tags).toHaveLength(4)
    expect(segments).toHaveLength(8)
    expect(counts.get('vue')).toBe(2)
  })

  it('renders a post with its tags as links in a component', async () => {
    const draft = shallowRef(POST)
    const Post = defineComponent({
      setup() {
        const { segments, keys } = useTags(draft)
        return () => h('p', { 'dir': 'rtl', 'data-keys': [...keys.value.keys()].join(',') }, segments.value.map((segment) => {
          if (segment.type !== 'tag') return segment.text
          return h('a', { 'href': `/?q=%23${segment.key}`, 'data-kind': segment.kind, 'dir': segment.dir }, segment.text)
        }))
      },
    })
    const wrapper = mount(Post)
    expect(wrapper.attributes('data-keys')).toBe('vue,nuxt,marwan-maher.dev')
    const links = wrapper.findAll('a')
    expect(links).toHaveLength(4)
    expect(links[0]!.text()).toBe(`${FSI}#Vue${PDI}`)
    expect(links[0]!.attributes('href')).toBe('/?q=%23vue')
    expect(links[0]!.attributes('dir')).toBe('ltr')
    expect(links[2]!.attributes('data-kind')).toBe('mention')
    expect(wrapper.text().replace(new RegExp(`[${FSI}${PDI}]`, 'gu'), '')).toBe(POST)

    draft.value = '#تقدير جيد @علي'
    await nextTick()
    expect(wrapper.findAll('a')).toHaveLength(2)
    expect(wrapper.findAll('a')[1]!.attributes('dir')).toBe('rtl')
    expect(wrapper.attributes('data-keys')).toBe('تقدير,علي')
    wrapper.unmount()
  })

  it('works in a standalone effect scope', () => {
    const scope = effectScope()
    const result = scope.run(() => useTags('#vue @nuxt'))!
    expect(result.tags.value.map(tag => tag.raw)).toEqual(['#vue', '@nuxt'])
    expect([...result.keys.value]).toEqual([['vue', 1], ['nuxt', 1]])
    scope.stop()
  })
})
