import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import {
  fromHijri,
  hijriMonthLength,
  ISLAMIC_OCCASIONS,
  nextOccasion,
  occasionsInYear,
  toHijri,
  useOccasions,
} from '../../src'
import { attachHost, removeHosts } from './hosts'

const noon = (date: Date, addDays = 0): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + addDays, 12)

describe('Islamic occasions in real Chromium', () => {
  afterEach(removeHosts)

  it('places every occasion of 2024 to 2026 on its Hijri date with the browser\'s own calendar data', () => {
    for (const year of [2024, 2025, 2026]) {
      const list = occasionsInYear(year)
      expect(list.length).toBeGreaterThanOrEqual(10)
      for (const item of list) {
        const row = ISLAMIC_OCCASIONS.find(candidate => candidate.id === item.id)!
        const length = hijriMonthLength(item.hijriYear, row.hijriMonth)
        expect(item.start).toEqual(noon(fromHijri(item.hijriYear, row.hijriMonth, row.hijriDay)))
        expect(toHijri(item.start)).toMatchObject({ year: item.hijriYear, month: row.hijriMonth, day: row.hijriDay })
        expect(toHijri(item.end)).toMatchObject({
          year: item.hijriYear,
          month: row.hijriMonth,
          day: Math.min(row.hijriDay + row.days - 1, length),
        })
        expect([item.start.getHours(), item.end.getHours()]).toEqual([12, 12])
      }
    }
  })

  it('renders an Arabic banner that follows the date', async () => {
    const host = attachHost(document.createElement('div'))
    host.dir = 'rtl'
    host.lang = 'ar'
    const date = ref(fromHijri(1446, 9, 27))
    const wrapper = mount(defineComponent({
      setup() {
        const { today, next, ramadan } = useOccasions(date)
        return () => h('p', { 'data-day': String(ramadan.value?.day), 'data-next': next.value?.occasion.id },
          today.value.map(item => item.names.ar).join('، '))
      },
    }), { attachTo: host })

    const banner = host.querySelector('p')!
    expect(banner.textContent).toBe('رمضان، ليلة القدر')
    expect(banner.dataset.day).toBe('27')
    expect(getComputedStyle(banner).direction).toBe('rtl')

    date.value = fromHijri(1446, 10, 1)
    await nextTick()
    expect(banner.textContent).toBe('عيد الفطر')
    expect(banner.dataset.next).toBe('eid-al-fitr')
    expect(nextOccasion(date.value, { includeToday: false })?.occasion.id).toBe('arafat')

    wrapper.unmount()
    expect(host.querySelector('p')).toBeNull()
  })
})
