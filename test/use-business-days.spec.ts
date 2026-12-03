import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { useBusinessDays } from '../src'
import type { HolidayInput, Weekday, WorkweekCountry } from '../src'

function ymd(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (t: string) => parts.find(p => p.type === t)!.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

describe('useBusinessDays', () => {
  it('tracks reactive country, holidays, weekend override, and timeZone refs', () => {
    const country = ref<WorkweekCountry>('SA')
    const holidays = ref<HolidayInput[]>([])
    const customWeekend = ref<readonly Weekday[] | undefined>(undefined)
    const timeZone = ref('Asia/Riyadh')

    const bd = useBusinessDays({
      country,
      holidays,
      weekend: customWeekend,
      timeZone,
    })

    // Thursday 2026-04-09 ordered with 2 business days lead time
    const delivery = computed(() => ymd(bd.addBusinessDays('2026-04-09', 2), timeZone.value))
    const fridayOff = computed(() => bd.isWeekend('2026-04-10'))
    const sundayWork = computed(() => bd.isBusinessDay('2026-04-12'))
    const span = computed(() => bd.businessDaysBetween('2026-04-09', '2026-04-14'))

    // SA: weekend [5, 6] (Fri-Sat), week starts Sun (0); Thu + 2 business days = Sun (1), Mon (2) -> 2026-04-13
    expect(bd.weekend.value).toEqual([5, 6])
    expect(bd.firstDayOfWeek.value).toBe(0)
    expect(fridayOff.value).toBe(true)
    expect(sundayWork.value).toBe(true)
    expect(delivery.value).toBe('2026-04-13')
    expect(span.value).toBe(3) // Thu 9, Sun 12, Mon 13

    // Switch to AE: weekend [6, 0] (Sat-Sun), week starts Mon (1); Thu + 2 business days = Fri (1), Mon (2) -> 2026-04-13
    country.value = 'AE'
    timeZone.value = 'Asia/Dubai'
    expect(bd.weekend.value).toEqual([6, 0])
    expect(bd.firstDayOfWeek.value).toBe(1)
    expect(fridayOff.value).toBe(false)
    expect(sundayWork.value).toBe(false)
    expect(ymd(bd.nextBusinessDay('2026-04-09'), 'Asia/Dubai')).toBe('2026-04-10')
    expect(ymd(bd.previousBusinessDay('2026-04-13'), 'Asia/Dubai')).toBe('2026-04-10')

    // Switch to EG: weekend [5, 6], week starts Saturday (6)
    country.value = 'EG'
    timeZone.value = 'Africa/Cairo'
    expect(bd.weekend.value).toEqual([5, 6])
    expect(bd.firstDayOfWeek.value).toBe(6)

    // Add observed holiday on Sunday 2026-04-12 and Monday 2026-04-13 -> delivery moves to Wednesday 2026-04-15
    holidays.value = [{ start: '2026-04-12', end: '2026-04-13' }]
    expect(sundayWork.value).toBe(false)
    expect(delivery.value).toBe('2026-04-15')
    expect(span.value).toBe(1) // Only Thu 9 in [Apr 9, Apr 14)

    // Override weekend to Sharjah [5, 6, 0]
    holidays.value = []
    customWeekend.value = [5, 6, 0]
    expect(bd.weekend.value).toEqual([5, 6, 0])
    expect(delivery.value).toBe('2026-04-14') // Mon 13 (1), Tue 14 (2)
  })

  it('supports getter options, no-argument defaults, per-call overrides, and Vue component rendering', async () => {
    const fallback = useBusinessDays()
    expect(fallback.weekend.value).toEqual([6, 0])
    expect(fallback.firstDayOfWeek.value).toBe(1)

    const country = ref<WorkweekCountry>('SA')
    const wrapper = mount(
      defineComponent({
        setup() {
          const bd = useBusinessDays(() => ({
            country: country.value,
            holidays: ['2026-04-12'],
            timeZone: 'Asia/Riyadh',
          }))
          return () =>
            h('div', {
              'data-weekend': bd.weekend.value.join(','),
              'data-first': String(bd.firstDayOfWeek.value),
              'data-eta': ymd(bd.addBusinessDays('2026-04-09', 1), 'Asia/Riyadh'),
              'data-override': ymd(bd.addBusinessDays('2026-04-09', 1, { holidays: [] }), 'Asia/Riyadh'),
            })
        },
      }),
    )

    expect(wrapper.attributes('data-weekend')).toBe('5,6')
    expect(wrapper.attributes('data-first')).toBe('0')
    expect(wrapper.attributes('data-eta')).toBe('2026-04-13') // Sun Apr 12 is a holiday
    expect(wrapper.attributes('data-override')).toBe('2026-04-12') // Per-call override clears holidays

    country.value = 'MA'
    await nextTick()
    expect(wrapper.attributes('data-weekend')).toBe('6,0')
    expect(wrapper.attributes('data-first')).toBe('1')
    expect(wrapper.attributes('data-eta')).toBe('2026-04-10') // Friday is a workday in MA
  })
})
