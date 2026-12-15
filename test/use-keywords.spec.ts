/**
 * useKeywords: reactive tokens and keywords for Arabic text as computed refs.
 *
 * Covers following a ref, a getter and a plain string, reactive options
 * (limit, ngrams, locale, stopwords), non-string sources, laziness, read-only
 * results, and use inside and outside a component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, isReadonly, isRef, nextTick, reactive, ref, watch } from 'vue'
import { extractKeywords, tokenizeArabic, useKeywords } from '../src'
import type { ExtractKeywordsOptions } from '../src'

describe('useKeywords following the source', () => {
  it('follows a ref for both tokens and keywords', () => {
    const text = ref('الكتاب كتاب')
    const { tokens, keywords } = useKeywords(text)
    expect(tokens.value.map(t => t.folded)).toEqual(['الكتاب', 'كتاب'])
    expect(keywords.value[0]!.stem).toBe('كتاب')
    expect(keywords.value[0]!.count).toBe(2)

    text.value = 'قلم قلم قلم'
    expect(tokens.value.map(t => t.folded)).toEqual(['قلم', 'قلم', 'قلم'])
    expect(keywords.value[0]!.stem).toBe('قلم')
    expect(keywords.value[0]!.count).toBe(3)

    text.value = ''
    expect(tokens.value).toEqual([])
    expect(keywords.value).toEqual([])
  })

  it('follows a getter and a computed ref', () => {
    const form = reactive({ title: 'الكتاب', body: 'كتاب' })
    const fromGetter = useKeywords(() => `${form.title} ${form.body}`)
    const fromComputed = useKeywords(computed(() => form.title))
    expect(fromGetter.keywords.value[0]!.count).toBe(2)
    expect(fromComputed.keywords.value[0]!.count).toBe(1)

    form.title = 'قلم'
    expect(fromGetter.keywords.value[0]!.stem).toBe('قلم')
    expect(fromComputed.keywords.value[0]!.stem).toBe('قلم')
  })

  it('accepts a plain string and matches the standalone helpers', () => {
    const text = 'المعلم المعلمون المعلمين كتاب'
    const { tokens, keywords } = useKeywords(text, { limit: 2 })
    expect(tokens.value).toEqual(tokenizeArabic(text))
    expect(keywords.value).toEqual(extractKeywords(text, { limit: 2 }))
  })

  it('returns empty tokens and keywords for null, undefined and non-string sources', () => {
    const text = ref<string | null | undefined>(null)
    const { tokens, keywords } = useKeywords(text)
    expect(tokens.value).toEqual([])
    expect(keywords.value).toEqual([])
    text.value = undefined
    expect(keywords.value).toEqual([])
    text.value = 'كتاب'
    expect(keywords.value[0]!.stem).toBe('كتاب')
    expect(useKeywords(42 as unknown as string).keywords.value).toEqual([])
  })
})

describe('useKeywords options', () => {
  it('follows options held in a ref', () => {
    const text = ref('كتاب كتاب قلم')
    const options = ref<ExtractKeywordsOptions>({ limit: 1 })
    const { keywords } = useKeywords(text, options)
    expect(keywords.value).toHaveLength(1)
    expect(keywords.value[0]!.stem).toBe('كتاب')

    options.value = { limit: 2 }
    expect(keywords.value).toHaveLength(2)

    options.value = { ngrams: 2 }
    expect(keywords.value[0]!.stem).toBe('كتاب كتاب')
  })

  it('follows options behind a getter and a reactive object', () => {
    const limit = ref(1)
    const fromGetter = useKeywords('كتاب كتاب قلم', () => ({ limit: limit.value }))
    const options = reactive<ExtractKeywordsOptions>({ limit: 1 })
    const fromReactive = useKeywords('كتاب كتاب قلم', () => options)
    expect(fromGetter.keywords.value).toHaveLength(1)
    expect(fromReactive.keywords.value).toHaveLength(1)

    limit.value = 2
    options.limit = 2
    expect(fromGetter.keywords.value).toHaveLength(2)
    expect(fromReactive.keywords.value).toHaveLength(2)
  })

  it('follows a custom stopword list and the locale', () => {
    const text = ref('الكتاب كتاب')
    const options = ref<ExtractKeywordsOptions>({ stopwords: ['الكتاب'] })
    const { keywords } = useKeywords(text, options)
    expect(keywords.value.map(k => k.term)).toEqual(['كتاب'])

    options.value = { locale: 'en' }
    text.value = 'the book a book'
    expect(keywords.value.map(k => k.term)).toEqual(['book'])
  })

  it('accepts undefined options in a ref', () => {
    const options = ref<ExtractKeywordsOptions | undefined>(undefined)
    const { keywords } = useKeywords('كتاب كتاب', options)
    expect(keywords.value[0]!.count).toBe(2)
    options.value = { limit: 1 }
    expect(keywords.value).toHaveLength(1)
  })
})

describe('useKeywords reactivity', () => {
  it('returns read-only computed refs', () => {
    const { tokens, keywords } = useKeywords('كتاب')
    expect(isRef(tokens)).toBe(true)
    expect(isRef(keywords)).toBe(true)
    expect(isReadonly(tokens)).toBe(true)
    expect(isReadonly(keywords)).toBe(true)
  })

  it('is lazy and recomputes only when a dependency changes', () => {
    const getter = vi.fn(() => 'كتاب كتاب')
    const { keywords } = useKeywords(getter)
    expect(getter).not.toHaveBeenCalled()
    expect(keywords.value[0]!.count).toBe(2)
    expect(keywords.value[0]!.count).toBe(2)
    expect(getter).toHaveBeenCalledTimes(1)
  })

  it('triggers watchers when the keywords change', async () => {
    const text = ref('كتاب كتاب')
    const seen: number[] = []
    const scope = effectScope()
    scope.run(() => {
      const { keywords } = useKeywords(text)
      watch(keywords, value => seen.push(value[0]?.count ?? 0))
    })
    text.value = 'قلم قلم قلم'
    await nextTick()
    expect(seen).toEqual([3])
    scope.stop()
  })

  it('works inside a component and updates the rendered keywords', async () => {
    const text = ref('كتاب كتاب')
    const wrapper = mount(defineComponent({
      setup() {
        const { keywords } = useKeywords(text)
        return () => h('output', keywords.value.map(k => `${k.term}:${k.count}`).join(' '))
      },
    }))
    expect(wrapper.text()).toBe('كتاب:2')

    text.value = 'قلم قلم قلم'
    await nextTick()
    expect(wrapper.text()).toBe('قلم:3')
    wrapper.unmount()
  })

  it('works outside setup() with no component instance', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { keywords } = useKeywords('كتاب كتاب')
    expect(keywords.value[0]!.count).toBe(2)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})