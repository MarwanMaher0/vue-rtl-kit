/**
 * useLayoutFix: the "did you mean …?" hint of a search box.
 *
 * Covers following a ref, a getter and a plain string, reactive options,
 * null and non-string sources, the hint disappearing once the text is
 * corrected, and use inside and outside a component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, isReadonly, isRef, nextTick, reactive, ref, watch } from 'vue'
import { guessLayoutMistake, useLayoutFix } from '../src'
import type { GuessLayoutMistakeOptions, UseLayoutFixReturn } from '../src'

describe('useLayoutFix following the source', () => {
  it('follows a ref and clears the hint once the text is corrected', () => {
    const query = ref(';jhf')
    const { mistaken, suggestion, apply } = useLayoutFix(query)

    expect(mistaken.value).toBe(true)
    expect(suggestion.value).toBe('كتاب')
    expect(apply()).toBe('كتاب')

    query.value = apply()
    expect(query.value).toBe('كتاب')
    expect(mistaken.value).toBe(false)
    expect(suggestion.value).toBe('')
    expect(apply()).toBe('كتاب')
  })

  it('follows Arabic that was typed with the US layout and the reverse', () => {
    const latin = useLayoutFix(ref('lvpfh'))
    expect(latin.mistaken.value).toBe(true)
    expect(latin.suggestion.value).toBe('مرحبا')

    const arabic = useLayoutFix(ref('اثممخ'))
    expect(arabic.mistaken.value).toBe(true)
    expect(arabic.suggestion.value).toBe('hello')
    expect(arabic.apply()).toBe('hello')
  })

  it('follows a getter and a computed ref', () => {
    const state = reactive({ query: ';jhf' })
    const fromGetter = useLayoutFix(() => state.query)
    const fromComputed = useLayoutFix(computed(() => state.query))
    expect(fromGetter.suggestion.value).toBe('كتاب')
    expect(fromComputed.suggestion.value).toBe('كتاب')

    state.query = 'كتاب'
    expect(fromGetter.mistaken.value).toBe(false)
    expect(fromComputed.suggestion.value).toBe('')
  })

  it('accepts a plain string', () => {
    const { mistaken, suggestion, apply } = useLayoutFix('hello world')
    expect(mistaken.value).toBe(false)
    expect(suggestion.value).toBe('')
    expect(apply()).toBe('hello world')
  })

  it('stays quiet for null, undefined, empty and non-string sources', () => {
    const source = ref<string | null | undefined>(null)
    const { mistaken, suggestion, apply } = useLayoutFix(source)
    for (const value of [null, undefined, '', '  ', 'ab', '42', 42, {}, ['a']] as unknown as (string | null | undefined)[]) {
      source.value = value
      expect({ value, mistaken: mistaken.value }).toEqual({ value, mistaken: false })
      expect(suggestion.value).toBe('')
      expect(apply()).toBe(typeof value === 'string' ? value : '')
    }
  })

  it('reports the same result as the pure function behind it', () => {
    const query = ref('hgjv')
    const { mistaken, suggestion, apply } = useLayoutFix(query)
    const guess = guessLayoutMistake('hgjv')
    expect(mistaken.value).toBe(guess.mistaken)
    expect(suggestion.value).toBe(guess.converted)
    expect(apply()).toBe(guess.converted)
  })
})

describe('useLayoutFix options', () => {
  it('follows reactive options from a ref and from a getter', () => {
    const query = ref('hgjvs')
    const options = ref<GuessLayoutMistakeOptions | undefined>(undefined)
    const minLength = ref(3)
    const fromRef = useLayoutFix(query, options)
    const fromGetter = useLayoutFix(query, () => ({ minLength: minLength.value }))
    expect(fromRef.mistaken.value).toBe(true)
    expect(fromGetter.mistaken.value).toBe(true)

    options.value = { minLength: 6 }
    minLength.value = 6
    expect(fromRef.mistaken.value).toBe(false)
    expect(fromRef.suggestion.value).toBe('')
    expect(fromGetter.mistaken.value).toBe(false)

    options.value = { minLength: 3 }
    expect(fromRef.mistaken.value).toBe(true)
    expect(fromRef.suggestion.value).toBe('الترس')
  })

  it('passes an application vocabulary through', () => {
    const query = ref('oqhv')
    const options = ref<GuessLayoutMistakeOptions | undefined>(undefined)
    const { mistaken, suggestion } = useLayoutFix(query, options)
    expect(mistaken.value).toBe(false)
    expect(suggestion.value).toBe('')

    options.value = { words: ['خضار'] }
    expect(mistaken.value).toBe(true)
    expect(suggestion.value).toBe('خضار')

    query.value = 'خضار'
    expect(mistaken.value).toBe(false)
    expect(suggestion.value).toBe('')
  })

  it('returns read-only computed refs', () => {
    const { mistaken, suggestion } = useLayoutFix(ref(';jhf'))
    expect(isRef(mistaken)).toBe(true)
    expect(isRef(suggestion)).toBe(true)
    expect(isReadonly(mistaken)).toBe(true)
    expect(isReadonly(suggestion)).toBe(true)
  })

  it('triggers watchers when the hint appears and disappears', async () => {
    const query = ref('hello')
    const { mistaken } = useLayoutFix(query)
    const seen: boolean[] = []
    const stop = watch(mistaken, value => seen.push(value))

    query.value = 'lvpfh'
    await nextTick()
    expect(seen).toEqual([true])

    query.value = 'مرحبا'
    await nextTick()
    expect(seen).toEqual([true, false])
    stop()
  })
})

describe('useLayoutFix in and out of components', () => {
  it('works outside setup() without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const query = ref(';jhf')
    const { mistaken, suggestion, apply } = useLayoutFix(query)
    expect(mistaken.value).toBe(true)
    expect(suggestion.value).toBe('كتاب')
    expect(apply()).toBe('كتاب')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('works inside an effect scope and survives its disposal', () => {
    const scope = effectScope()
    const query = ref(';jhf')
    const api = scope.run(() => useLayoutFix(query)) as UseLayoutFixReturn
    expect(api.mistaken.value).toBe(true)
    scope.stop()
    expect(() => api.apply()).not.toThrow()
    expect(api.suggestion.value).toBe('كتاب')
  })

  it('drives a search box and its did-you-mean hint in a mounted component', async () => {
    const SearchBox = defineComponent({
      setup() {
        const query = ref('hgjv')
        const { mistaken, suggestion, apply } = useLayoutFix(query)
        return () => h('form', [
          h('input', {
            class: 'query',
            value: query.value,
            onInput: (event: Event) => { query.value = (event.target as HTMLInputElement).value },
          }),
          h('p', { class: 'hint', style: mistaken.value ? '' : 'display: none' }, [
            'هل تقصد: ',
            h('button', { type: 'button', class: 'apply', onClick: () => { query.value = apply() } }, suggestion.value),
            '؟',
          ]),
        ])
      },
    })
    const wrapper = mount(SearchBox)
    const hint = (): string => wrapper.get('.hint').text()

    expect(hint()).toBe('هل تقصد: التر؟')
    await wrapper.get('.query').setValue('مرحبا بالعالم')
    expect(wrapper.get('.hint').attributes('style')).toBe('display: none;')

    await wrapper.get('.query').setValue(';jhf')
    expect(hint()).toBe('هل تقصد: كتاب؟')
    await wrapper.get('.apply').trigger('click')
    expect((wrapper.get('.query').element as HTMLInputElement).value).toBe('كتاب')
    expect(wrapper.get('.hint').attributes('style')).toBe('display: none;')
  })
})