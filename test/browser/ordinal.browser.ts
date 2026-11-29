import { afterEach, expect, it } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { formatOrdinal } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it('renders an Arabic ordinal list inside an RTL card in Chromium', () => {
  const locale = 'ar-EG'
  const ranks = [1, 2, 11, 21, 99]
  const host = attachHost(document.createElement('div'))
  const wrapper = mount({
    render: () => h('section', {
      dir: 'rtl',
      lang: locale,
      style: 'inline-size: 320px; padding: 16px; border: 1px solid; font: 20px/1.6 sans-serif;',
    }, [
      h('h2', 'خطوات التسجيل'),
      h('ul', ranks.map(rank => h('li', `الخطوة ${formatOrdinal(rank, { locale, gender: 'feminine' })}`))),
      h('bdi', { dir: 'rtl', class: 'numeric' }, formatOrdinal(102, { locale, numberingSystem: 'arab' })),
    ]),
  }, { attachTo: host })

  try {
    expect(wrapper.findAll('li').map(item => item.text())).toEqual([
      'الخطوة الأولى',
      'الخطوة الثانية',
      'الخطوة الحادية عشرة',
      'الخطوة الحادية والعشرون',
      'الخطوة التاسعة والتسعون',
    ])
    const card = wrapper.element.getBoundingClientRect()
    const range = document.createRange()
    for (const item of wrapper.findAll('li')) {
      expect(getComputedStyle(item.element).direction).toBe('rtl')
      range.selectNodeContents(item.element)
      const text = range.getBoundingClientRect()
      expect(text.width).toBeGreaterThan(0)
      expect(text.left).toBeGreaterThan(card.left)
      expect(text.right).toBeLessThan(card.right)
    }

    const numeric = wrapper.get('.numeric').element
    expect(numeric.textContent).toBe('الـ ١٠٢')
    const label = numeric.firstChild!
    range.setStart(label, 0)
    range.setEnd(label, 3)
    const marker = range.getBoundingClientRect()
    range.setStart(label, 4)
    range.setEnd(label, 7)
    const digits = range.getBoundingClientRect()
    expect(digits.width).toBeGreaterThan(0)
    expect(digits.right).toBeLessThan(marker.left)
  }
  finally {
    wrapper.unmount()
  }
})
