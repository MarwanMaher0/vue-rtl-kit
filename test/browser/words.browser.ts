import { afterEach, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { amountToArabicWords, numberToArabicWords, useArabicWords } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('renders Arabic tafqit words and updates reactively inside an RTL invoice card in Chromium', async () => {
  const total = ref('1250.75')
  const host = attachHost(document.createElement('div'))
  const wrapper = mount({
    setup() {
      const spelled = useArabicWords(total, { currency: 'SAR' })
      return () => h('section', {
        dir: 'rtl',
        lang: 'ar-SA',
        style: 'inline-size: 420px; padding: 16px; border: 1px solid; font: 18px/1.6 sans-serif;',
      }, [
        h('p', { class: 'count' }, `عدد البنود: ${numberToArabicWords(12, { gender: 'masculine' })}`),
        h('p', { class: 'static-amount' }, amountToArabicWords('12.500', { currency: 'KWD' })),
        h('p', { class: 'live-amount' }, spelled.value),
      ])
    },
  }, { attachTo: host })

  try {
    expect(wrapper.get('.count').text()).toBe('عدد البنود: اثنا عشر')
    expect(wrapper.get('.static-amount').text()).toBe('فقط اثنا عشر دينارًا كويتيًا وخمسمئة فلس لا غير')
    expect(wrapper.get('.live-amount').text()).toBe('فقط ألف ومئتان وخمسون ريالًا سعوديًا وخمس وسبعون هللةً لا غير')

    const card = wrapper.element.getBoundingClientRect()
    const live = wrapper.get('.live-amount').element
    expect(getComputedStyle(live).direction).toBe('rtl')
    const range = document.createRange()
    range.selectNodeContents(live)
    const rect = range.getBoundingClientRect()
    expect(rect.width).toBeGreaterThan(0)
    expect(rect.left).toBeGreaterThan(card.left)
    expect(rect.right).toBeLessThan(card.right)

    total.value = '2000'
    await nextTick()
    expect(wrapper.get('.live-amount').text()).toBe('فقط ألفا ريال سعودي لا غير')
  }
  finally {
    wrapper.unmount()
  }
})
