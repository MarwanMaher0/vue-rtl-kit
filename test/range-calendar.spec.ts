import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import type { DateRange } from '../src'
import { RangeCalendar } from '../src'

describe('RangeCalendar', () => {
  it('renders with a malformed locale instead of throwing', () => {
    const wrapper = mount(RangeCalendar, { props: { locale: 'not a locale!', month: '2025-03-01', today: '2025-03-10' } })
    expect(wrapper.attributes('lang')).toBe('en')
    expect(wrapper.find('table[role="grid"]').exists()).toBe(true)
  })

  it('renders a logical-property grid without v-html and emits range updates', async () => {
    const wrapper = mount(RangeCalendar, {
      props: {
        modelValue: { start: new Date(2025, 2, 10), end: new Date(2025, 2, 15) },
        calendar: 'gregory',
        country: 'SA',
        dir: 'rtl',
        locale: 'ar-SA',
        min: '2025-03-01',
        max: '2025-03-25',
        month: '2025-03-01',
        today: '2025-03-10',
      },
    })

    expect(wrapper.attributes('dir')).toBe('rtl')
    expect(wrapper.find('table[role="grid"]').attributes('dir')).toBe('rtl')

    const startCell = wrapper.find('td[data-date="2025-03-10"]')
    const midCell = wrapper.find('td[data-date="2025-03-12"]')
    const endCell = wrapper.find('td[data-date="2025-03-15"]')
    const disabledCell = wrapper.find('td[data-date="2025-03-28"]')

    expect(startCell.attributes('data-range-state')).toBe('start')
    expect(midCell.attributes('data-range-state')).toBe('between')
    expect(endCell.attributes('data-range-state')).toBe('end')
    expect(disabledCell.attributes('aria-disabled')).toBe('true')

    const html = wrapper.html()
    expect(html).toContain('border-start-start-radius')
    expect(html).toContain('border-end-start-radius')
    expect(html).toContain('border-start-end-radius')
    expect(html).toContain('border-end-end-radius')
    expect(html).not.toMatch(/border-(?:top|bottom)-(?:left|right)-radius/)

    await wrapper.find('td[data-date="2025-03-18"]').trigger('click')
    const emitted = wrapper.emitted('update:modelValue')
    expect(emitted).toBeTruthy()
    const payload = emitted![0]![0] as DateRange
    expect(payload.start?.getDate()).toBe(18)
    expect(payload.end).toBeNull()
  })

  it('supports the cell slot and a 29-day Hijri month', async () => {
    const wrapper = mount(RangeCalendar, {
      props: {
        calendar: 'hijri',
        country: 'SA',
        dir: 'rtl',
        locale: 'ar-SA',
        month: '2025-03-10',
        today: '2025-03-10',
      },
      slots: {
        cell: ({ day, state }) => h('span', { class: 'custom-cell', 'data-state': state }, `*${day}`),
      },
    })

    await nextTick()
    const inMonthCells = wrapper.findAll('td[data-in-month="true"]')
    expect(inMonthCells).toHaveLength(29)
    expect(inMonthCells[0]!.text()).toBe('*1')
    expect(inMonthCells[28]!.text()).toBe('*29')
  })

  it('navigates months with header buttons and announces selection', async () => {
    const wrapper = mount(RangeCalendar, {
      props: {
        calendar: 'gregory',
        dir: 'ltr',
        locale: 'en',
        month: '2025-03-01',
        today: '2025-03-10',
      },
    })

    expect(wrapper.find('[role="status"]').text()).toBe('No date range selected')
    expect(wrapper.find('.rtl-range-calendar-title').text()).toContain('March')

    await wrapper.find('button[aria-label="Next month"]').trigger('click')
    expect(wrapper.find('.rtl-range-calendar-title').text()).toContain('April')

    await wrapper.find('button[aria-label="Previous month"]').trigger('click')
    expect(wrapper.find('.rtl-range-calendar-title').text()).toContain('March')
  })
})
