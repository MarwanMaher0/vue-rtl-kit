import { afterEach, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { parseArabicNumberWords, useArabicNumberWords } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('parses Arabic number words typed into a dir=rtl input in Chromium', async () => {
  const text = ref('تلاتة آلاف وخمسمية')
  const host = attachHost(document.createElement('div'))
  const wrapper = mount({
    setup() {
      const { value, amount, error } = useArabicNumberWords(text)
      return () => h('div', { dir: 'rtl', lang: 'ar' }, [
        h('input', {
          'dir': 'rtl',
          'value': text.value,
          'data-testid': 'words',
          'onInput': (event: Event) => { text.value = (event.target as HTMLInputElement).value },
        }),
        h('output', { class: 'value' }, String(value.value)),
        h('output', { class: 'amount' }, String(amount.value?.value ?? '')),
        h('output', { class: 'error' }, String(error.value ?? '')),
      ])
    },
  }, { attachTo: host })

  try {
    const input = wrapper.get<HTMLInputElement>('input[data-testid="words"]')
    expect(input.element.dir).toBe('rtl')
    expect(getComputedStyle(input.element).direction).toBe('rtl')
    expect(wrapper.get('.value').text()).toBe('3500')

    await input.setValue('خمسة ريالات سعودية وخمسون هللة')
    await nextTick()
    expect(wrapper.get('.value').text()).toBe('5')
    expect(wrapper.get('.amount').text()).toBe('5.5')
    expect(parseArabicNumberWords(text.value)).toMatchObject({ ok: true, value: 5 })

    await input.setValue('ليس عددا')
    await nextTick()
    expect(wrapper.get('.value').text()).toBe('null')
    expect(wrapper.get('.error').text()).toBe('no-match')
  }
  finally {
    wrapper.unmount()
  }
})
