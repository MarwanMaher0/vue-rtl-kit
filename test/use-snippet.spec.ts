import { expect, it, vi } from 'vitest'
import { computed, effectScope, isReadonly, nextTick, reactive, ref, shallowRef, watchEffect } from 'vue'
import { LRM, RLM } from '../src/bidi'
import { useSnippet } from '../src/composables/useSnippet'
import * as snippetModule from '../src/snippet'
import { buildSnippet } from '../src/snippet'
import type { SnippetOptions } from '../src/snippet'

const DOTS = `${RLM}…${RLM}`
const ARTICLE = 'في يوم من الأيام ذهب مُحَمَّدٌ إلى المدرسة صباحًا مع صديقه أحمد ثم عاد إلى البيت بعد الظهر'

it('returns a computed snippet that follows the text and the query refs', () => {
  const text = ref(ARTICLE)
  const query = ref('محمد')
  const snippet = useSnippet(text, query, { radius: 3 })

  expect(snippet.value).toEqual(buildSnippet(ARTICLE, 'محمد', { radius: 3 }))
  expect(snippet.value.segments.map(segment => segment.text)).toEqual([DOTS, 'ذهب ', 'مُحَمَّدٌ', ' إلى', DOTS])
  expect(snippet.value.dir).toBe('rtl')

  query.value = 'احمد'
  expect(snippet.value.segments.filter(segment => segment.match)).toEqual([{ text: 'أحمد', match: true }])

  text.value = 'Hello Ahmed, welcome back'
  query.value = 'ahmed'
  expect(snippet.value).toEqual({
    segments: [
      { text: 'Hello ', match: false },
      { text: 'Ahmed', match: true },
      { text: ', welcome', match: false },
      { text: `${LRM}…${LRM}`, match: false },
    ],
    truncatedStart: false,
    truncatedEnd: true,
    matchCount: 1,
    dir: 'ltr',
  })
})

it('accepts getters, plain values and an array of queries', () => {
  const state = reactive({ body: ARTICLE, terms: ['محمد', 'احمد'] })
  const snippet = useSnippet(() => state.body, () => state.terms, () => ({ radius: 0 }))
  expect(snippet.value.segments.filter(segment => segment.match).map(segment => segment.text)).toEqual(['مُحَمَّدٌ', 'أحمد'])
  expect(snippet.value.matchCount).toBe(2)

  state.terms = ['البيت']
  expect(snippet.value.segments.map(segment => segment.text)).toEqual([DOTS, 'البيت', DOTS])

  const fixed = useSnippet(ARTICLE, 'محمد')
  expect(fixed.value).toEqual(buildSnippet(ARTICLE, 'محمد'))
})

it('follows reactive options, including a return to the defaults', () => {
  const options = shallowRef<SnippetOptions | undefined>({ radius: 0, ellipsis: '' })
  const snippet = useSnippet(ARTICLE, 'محمد', options)
  expect(snippet.value.segments).toEqual([{ text: 'مُحَمَّدٌ', match: true }])

  options.value = { radius: 0, wordBoundary: false, search: { taMarbuta: false } }
  expect(snippet.value.segments.map(segment => segment.text)).toEqual([DOTS, 'مُحَمَّدٌ', DOTS])

  options.value = undefined
  expect(snippet.value).toEqual(buildSnippet(ARTICLE, 'محمد'))
})

it('returns the leading excerpt while the query is empty and no segments without text', () => {
  const text = ref<string | null>(ARTICLE)
  const query = ref<string | null | undefined>('')
  const snippet = useSnippet(text, query, { radius: 5 })
  expect(snippet.value.matchCount).toBe(0)
  expect(snippet.value.segments).toEqual([
    { text: 'في يوم من', match: false },
    { text: DOTS, match: false },
  ])

  query.value = undefined
  expect(snippet.value.segments[0]).toEqual({ text: 'في يوم من', match: false })

  text.value = null
  expect(snippet.value).toEqual({ segments: [], truncatedStart: false, truncatedEnd: false, matchCount: 0, dir: 'ltr' })
})

it('is read-only, lazy and cached until an input changes', async () => {
  const build = vi.spyOn(snippetModule, 'buildSnippet')
  try {
    const text = ref(ARTICLE)
    const query = ref('محمد')
    const unrelated = ref(0)
    const snippet = useSnippet(text, query)
    expect(isReadonly(snippet)).toBe(true)
    expect(build).not.toHaveBeenCalled()

    const first = snippet.value
    expect(snippet.value).toBe(first)
    unrelated.value++
    expect(snippet.value).toBe(first)
    expect(build).toHaveBeenCalledTimes(1)

    query.value = 'احمد'
    expect(snippet.value).not.toBe(first)
    expect(build).toHaveBeenCalledTimes(2)

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    ;(snippet as unknown as { value: unknown }).value = null
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
    expect(snippet.value.matchCount).toBe(1)
    await nextTick()
  }
  finally {
    build.mockRestore()
  }
})

it('works outside a component and inside effects and other computed refs', async () => {
  const query = ref('محمد')
  const scope = effectScope()
  const seen: number[] = []
  const count = scope.run(() => {
    const snippet = useSnippet(ARTICLE, query)
    watchEffect(() => {
      seen.push(snippet.value.matchCount)
    })
    return computed(() => snippet.value.segments.filter(segment => segment.match).length)
  })!
  expect(count.value).toBe(1)
  expect(seen).toEqual([1])

  query.value = 'غير موجود'
  await nextTick()
  expect(count.value).toBe(0)
  expect(seen).toEqual([1, 0])

  scope.stop()
  query.value = 'محمد'
  await nextTick()
  expect(seen).toEqual([1, 0])
})
