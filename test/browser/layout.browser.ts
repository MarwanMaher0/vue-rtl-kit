/**
 * Real-Chromium proof for the layout helpers: the Unicode property escapes,
 * the lam-alef key and the two key layers resolve the same way as in Node,
 * and a search box whose "did you mean …?" hint appears, applies itself and
 * disappears against a live input element.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { convertLayout, guessLayoutMistake, useLayoutFix } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('convertLayout in real Chromium', () => {
  it('maps both layers, the lam-alef key and the digits the same way as in Node', () => {
    expect(convertLayout(';jhf', { from: 'us', to: 'ar' })).toBe('كتاب')
    expect(convertLayout(';jhf')).toBe('كتاب')
    expect(convertLayout('كتاب', { from: 'ar', to: 'us' })).toBe(';jhf')
    expect(convertLayout('b', { from: 'us', to: 'ar' })).toBe('لا')
    expect(convertLayout('B', { from: 'us', to: 'ar' })).toBe('لآ')
    expect(convertLayout('G', { from: 'us', to: 'ar' })).toBe('لأ')
    expect(convertLayout('Q', { from: 'us', to: 'ar' })).toBe('َ')
    expect(convertLayout('َ', { from: 'ar', to: 'us' })).toBe('Q')
    expect(convertLayout('؟', { from: 'ar', to: 'us' })).toBe('?')
    expect(convertLayout('hello 2024!', { from: 'us', to: 'ar' })).toBe('اثممخ 2024!')
    expect(convertLayout('42 👋', { from: 'us', to: 'ar' })).toBe('42 👋')
  })

  it('round-trips a run of Arabic keys, lam-alef included', () => {
    const arabic = 'ذضثقفغعهخحجدشسيبلاتنمكطئءؤرلاىةوزظ'
    const typed = convertLayout(arabic, { from: 'ar', to: 'us' })
    expect(typed).toBe('`qertyuiop[]asdfbjkl;\'zxcvbnm,./')
    expect(convertLayout(typed, { from: 'us', to: 'ar' })).toBe(arabic)
  })
})

describe('guessLayoutMistake in real Chromium', () => {
  it('scores the documented examples the same way as in Node', () => {
    expect(guessLayoutMistake(';jhf')).toEqual({
      mistaken: true, from: 'us', to: 'ar', converted: 'كتاب', score: 0.75,
    })
    expect(guessLayoutMistake('lvpfh')).toEqual({
      mistaken: true, from: 'us', to: 'ar', converted: 'مرحبا', score: 1,
    })
    expect(guessLayoutMistake('قثشؤف')).toEqual({
      mistaken: true, from: 'ar', to: 'us', converted: 'react', score: 0.75,
    })
    expect(guessLayoutMistake('hgjv')).toEqual({
      mistaken: true, from: 'us', to: 'ar', converted: 'التر', score: 0.65,
    })
    expect(guessLayoutMistake('oqhv', { words: ['خضار'] })).toEqual({
      mistaken: true, from: 'us', to: 'ar', converted: 'خضار', score: 0.75,
    })
  })

  it('leaves correct text, addresses and short strings alone', () => {
    for (const text of [
      'مرحبا بالعالم',
      'السلام عليكم ورحمة الله',
      'hello world',
      'React hooks documentation',
      'https://example.com/docs?q=1',
      'name@example.org',
      '2024-12-02 10:30',
      'كتاب book',
      'HTTP',
      'html',
      'scss',
      'crypt',
      'rhythm',
      'psst',
      'ab',
      '👋',
    ]) {
      const guess = guessLayoutMistake(text)
      expect({ text, mistaken: guess.mistaken, converted: guess.converted, score: guess.score })
        .toEqual({ text, mistaken: false, converted: text, score: expect.any(Number) })
      expect(['us', 'ar']).toContain(guess.from)
    }
  })
})

describe('the did-you-mean hint in real Chromium', () => {
  afterEach(() => {
    removeHosts()
  })

  it('types into a live search box, applies the suggestion and hides the hint', async () => {
    const SearchBox = defineComponent({
      setup() {
        const query = ref(';jhf')
        const { mistaken, suggestion, apply } = useLayoutFix(query)
        return () => h('form', { dir: 'rtl' }, [
          h('input', {
            class: 'query',
            dir: 'auto',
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
    const wrapper = mount(SearchBox, { attachTo: attachHost(document.createElement('div')) })
    const field = wrapper.get('.query').element as HTMLInputElement
    const hint = (): HTMLElement => wrapper.get('.hint').element as HTMLElement
    const hidden = (): boolean => getComputedStyle(hint()).display === 'none'
    const type = async (value: string): Promise<void> => {
      field.value = value
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await nextTick()
    }

    expect(hint().textContent).toBe('هل تقصد: كتاب؟')
    expect(hidden()).toBe(false)

    await type('مرحبا بالعالم')
    expect(hidden()).toBe(true)

    await type('lvpfh')
    expect(hint().textContent).toBe('هل تقصد: مرحبا؟')
    expect(hidden()).toBe(false)

    await type('قثشؤف')
    expect(hint().textContent).toBe('هل تقصد: react؟')

    await type(';jhf')
    expect(hint().textContent).toBe('هل تقصد: كتاب؟')
    const applyButton = wrapper.get('.apply').element as HTMLButtonElement
    expect(hint().contains(applyButton)).toBe(true)
    applyButton.click()
    await nextTick()
    expect(field.value).toBe('كتاب')
    expect(hidden()).toBe(true)

    // The fixture really is in the page, not in a detached tree.
    expect(document.body.contains(field)).toBe(true)
    wrapper.unmount()
  })

  it('picks up an application vocabulary supplied after the first render', async () => {
    const query = ref('oqhv')
    const options = ref<{ words: string[] } | undefined>(undefined)
    const { mistaken, suggestion } = useLayoutFix(query, options)

    expect(mistaken.value).toBe(false)
    expect(suggestion.value).toBe('')

    options.value = { words: ['خضار'] }
    await nextTick()
    expect(mistaken.value).toBe(true)
    expect(suggestion.value).toBe('خضار')

    query.value = 'خضار'
    await nextTick()
    expect(mistaken.value).toBe(false)
    expect(suggestion.value).toBe('')
  })
})