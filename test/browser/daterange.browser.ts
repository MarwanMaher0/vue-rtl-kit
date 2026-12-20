import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import type { DateRange } from '../../src'
import { RangeCalendar } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('RangeCalendar in real Chromium', () => {
  afterEach(removeHosts)

  it('rounds the first day on the right and the last day on the left in dir="rtl"', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'rtl'

    const model = ref<DateRange>({
      start: new Date(2025, 2, 10),
      end: new Date(2025, 2, 15),
    })

    const wrapper = mount(RangeCalendar, {
      props: {
        modelValue: model.value,
        calendar: 'gregory',
        country: 'SA',
        dir: 'rtl',
        locale: 'ar-SA',
        month: '2025-03-01',
        today: '2025-03-10',
      },
      attachTo: host,
    })

    try {
      await nextTick()
      const startTd = wrapper.get('td[data-date="2025-03-10"]').element as HTMLElement
      const midTd = wrapper.get('td[data-date="2025-03-12"]').element as HTMLElement
      const endTd = wrapper.get('td[data-date="2025-03-15"]').element as HTMLElement

      expect(getComputedStyle(startTd).direction).toBe('rtl')
      expect(startTd.getAttribute('data-range-state')).toBe('start')
      expect(endTd.getAttribute('data-range-state')).toBe('end')

      // First day in RTL: inline-start is RIGHT
      const startStyle = getComputedStyle(startTd)
      expect(parseFloat(startStyle.borderTopRightRadius)).toBeGreaterThan(0)
      expect(parseFloat(startStyle.borderBottomRightRadius)).toBeGreaterThan(0)
      expect(parseFloat(startStyle.borderTopLeftRadius)).toBe(0)
      expect(parseFloat(startStyle.borderBottomLeftRadius)).toBe(0)

      // Last day in RTL: inline-end is LEFT
      const endStyle = getComputedStyle(endTd)
      expect(parseFloat(endStyle.borderTopLeftRadius)).toBeGreaterThan(0)
      expect(parseFloat(endStyle.borderBottomLeftRadius)).toBeGreaterThan(0)
      expect(parseFloat(endStyle.borderTopRightRadius)).toBe(0)
      expect(parseFloat(endStyle.borderBottomRightRadius)).toBe(0)

      // Middle day is flat on both sides
      const midStyle = getComputedStyle(midTd)
      expect(parseFloat(midStyle.borderTopLeftRadius)).toBe(0)
      expect(parseFloat(midStyle.borderTopRightRadius)).toBe(0)

      // Visually, the next day sits to the left in RTL
      expect(wrapper.get('td[data-date="2025-03-11"]').element.getBoundingClientRect().left)
        .toBeLessThan(startTd.getBoundingClientRect().left)

      // ArrowLeft moves focus to the next day (2025-03-11)
      startTd.focus()
      await userEvent.keyboard('{ArrowLeft}')
      await nextTick()
      expect(document.activeElement?.getAttribute('data-date')).toBe('2025-03-11')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('rounds the first day on the left and the last day on the right in dir="ltr"', async () => {
    const host = attachHost(document.createElement('section'))
    host.dir = 'ltr'

    const wrapper = mount({
      render: () => h(RangeCalendar, {
        modelValue: { start: new Date(2025, 2, 10), end: new Date(2025, 2, 15) },
        calendar: 'gregory',
        dir: 'ltr',
        locale: 'en',
        month: '2025-03-01',
        today: '2025-03-10',
      }),
    }, { attachTo: host })

    try {
      await nextTick()
      const startStyle = getComputedStyle(wrapper.get('td[data-date="2025-03-10"]').element)
      expect(parseFloat(startStyle.borderTopLeftRadius)).toBeGreaterThan(0)
      expect(parseFloat(startStyle.borderBottomLeftRadius)).toBeGreaterThan(0)
      expect(parseFloat(startStyle.borderTopRightRadius)).toBe(0)
      expect(parseFloat(startStyle.borderBottomRightRadius)).toBe(0)
    }
    finally {
      wrapper.unmount()
    }
  })
})
