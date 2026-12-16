import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import type { EffectScope } from 'vue'
import * as entry from '../src'
import { useOccasions } from '../src/composables/useOccasions'
import type { UseOccasionsOptions, UseOccasionsReturn } from '../src/composables/useOccasions'
import { fromHijri, hijriMonthLength } from '../src/hijri'
import { nextOccasion, occasionOn, ramadanInfo } from '../src/occasions'

/** A local time on the day of a Hijri date; the day comes from the conversion helper. */
function at(year: number, month: number, day: number, hours = 12, minutes = 0, seconds = 0): Date {
  const date = fromHijri(year, month, day)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes, seconds)
}

const DAY = 86_400_000
const scopes: EffectScope[] = []

function inScope<T>(run: () => T): T {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(run)!
}

function ids(result: UseOccasionsReturn): string[] {
  return result.today.value.map(item => item.id)
}

function withTimeZone<T>(zone: string, run: () => T): T {
  const original = process.env.TZ
  process.env.TZ = zone
  try {
    return run()
  }
  finally {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  }
}

afterEach(() => {
  scopes.splice(0).forEach(scope => scope.stop())
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('useOccasions', () => {
  it('is exported from the package entry', () => {
    expect(entry.useOccasions).toBe(useOccasions)
  })

  it('returns today, next and ramadan for a date ref and follows it', () => {
    const date = ref<Date | null>(at(1446, 9, 27))
    const result = inScope(() => useOccasions(date))
    expect(Object.keys(result)).toEqual(['today', 'next', 'ramadan'])
    expect(result.today.value).toEqual(occasionOn(date.value))
    expect(ids(result)).toEqual(['ramadan', 'laylat-al-qadr'])
    expect(result.next.value).toEqual(nextOccasion(date.value))
    expect(result.next.value).toMatchObject({ occasion: { id: 'laylat-al-qadr' }, daysUntil: 0 })
    expect(result.ramadan.value).toEqual({ isRamadan: true, day: 27, daysLeft: 2, isLastTen: true, isEidWindow: false })

    date.value = at(1446, 10, 2)
    expect(ids(result)).toEqual(['eid-al-fitr'])
    expect(result.next.value).toMatchObject({ occasion: { id: 'arafat' } })
    expect(result.ramadan.value).toEqual(ramadanInfo(date.value))
    expect(result.ramadan.value?.isEidWindow).toBe(true)
  })

  it('accepts a getter, a timestamp and an ISO string', () => {
    const day = at(1446, 12, 10)
    const pad = (value: number) => String(value).padStart(2, '0')
    const iso = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T12:00:00`
    for (const source of [() => day, ref(day.getTime()), ref(iso), () => iso]) {
      expect(ids(inScope(() => useOccasions(source)))).toEqual(['eid-al-adha'])
    }
  })

  it('gives empty results for an empty or invalid date instead of throwing', () => {
    const date = ref<Date | string | null | undefined>(null)
    const result = inScope(() => useOccasions(date))
    for (const value of [null, undefined, 'not a date', new Date(Number.NaN)]) {
      date.value = value
      expect(result.today.value).toEqual([])
      expect(result.next.value).toBeNull()
      expect(result.ramadan.value).toBeNull()
    }
    date.value = at(1446, 10, 1)
    expect(ids(result)).toEqual(['eid-al-fitr'])
  })

  it('follows options given as a value, a ref or a getter', () => {
    const eid = at(1446, 10, 1)
    expect(ids(inScope(() => useOccasions(ref(eid), { offsetDays: 1 })))).toEqual(['ramadan'])
    expect(ids(inScope(() => useOccasions(ref(eid), () => ({ ids: ['ramadan'] }))))).toEqual([])

    const options = ref<UseOccasionsOptions | undefined>(undefined)
    const result = inScope(() => useOccasions(ref(eid), options))
    expect(result.next.value).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 0 })
    options.value = { includeToday: false }
    expect(result.next.value).toMatchObject({ occasion: { id: 'arafat' } })
    options.value = { offsetDays: 1 }
    expect(ids(result)).toEqual(['ramadan'])
    expect(result.next.value).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 1 })
    expect(result.ramadan.value).toMatchObject({ isRamadan: true, daysLeft: 0 })
    options.value = { calendar: 'islamic-civil' }
    expect(result.today.value).toEqual(occasionOn(eid, { calendar: 'islamic-civil' }))
    options.value = { calendar: 'unknown' as never, offsetDays: 50 }
    expect(result.today.value).toEqual(occasionOn(eid, { offsetDays: 2 }))
  })

  it('reads a clock getter again at local midnight', () => {
    // 30 seconds before the end of the last day of Ramadan 1446.
    const lastDay = hijriMonthLength(1446, 9)
    vi.useFakeTimers({ now: at(1446, 9, lastDay, 23, 59, 30) })
    const result = inScope(() => useOccasions(() => new Date()))
    expect(vi.getTimerCount()).toBe(1)
    expect(ids(result)).toEqual(['ramadan'])
    expect(result.ramadan.value).toMatchObject({ isRamadan: true, day: lastDay, daysLeft: 0 })
    expect(result.next.value).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 1 })

    vi.advanceTimersByTime(29_999)
    expect(ids(result)).toEqual(['ramadan'])

    vi.advanceTimersByTime(1)
    expect(new Date().getHours()).toBe(0)
    expect(ids(result)).toEqual(['eid-al-fitr'])
    expect(result.ramadan.value).toEqual({ isRamadan: false, day: null, daysLeft: null, isLastTen: false, isEidWindow: true })
    expect(result.next.value).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 0 })

    // The timer is armed again for the following midnight, and for the one after.
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(DAY - 1)
    expect(result.next.value).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 0 })
    vi.advanceTimersByTime(1)
    expect(result.next.value).toMatchObject({ occasion: { id: 'arafat' } })
    expect(ids(result)).toEqual(['eid-al-fitr'])
    vi.advanceTimersByTime(2 * DAY)
    expect(ids(result)).toEqual([])
    expect(result.ramadan.value?.isEidWindow).toBe(false)
    expect(vi.getTimerCount()).toBe(1)
  })

  it('follows the device clock when the date is left out', () => {
    vi.useFakeTimers({ now: at(1446, 12, 9, 23, 0) })
    const result = inScope(() => useOccasions())
    const withOptions = inScope(() => useOccasions(undefined, { ids: ['eid-al-adha'] }))
    expect(ids(result)).toEqual(['arafat'])
    expect(ids(withOptions)).toEqual([])
    expect(withOptions.next.value).toMatchObject({ occasion: { id: 'eid-al-adha' }, daysUntil: 1 })
    vi.advanceTimersByTime(3_600_000)
    expect(ids(result)).toEqual(['eid-al-adha'])
    expect(ids(withOptions)).toEqual(['eid-al-adha'])
  })

  it('does not recompute before midnight, however often it is read', () => {
    vi.useFakeTimers({ now: at(1446, 9, 10, 8, 0) })
    const clock = vi.fn(() => new Date())
    const result = inScope(() => useOccasions(clock))
    expect(ids(result)).toEqual(['ramadan'])
    vi.advanceTimersByTime(3_600_000)
    expect(ids(result)).toEqual(['ramadan'])
    expect(result.ramadan.value?.day).toBe(10)
    expect(result.next.value?.daysUntil).toBe(17)
    expect(clock).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(16 * 3_600_000)
    expect(result.ramadan.value?.day).toBe(11)
    expect(clock).toHaveBeenCalledTimes(2)
  })

  it('clears the timer when the scope is disposed', () => {
    vi.useFakeTimers({ now: at(1446, 9, 10, 8, 0) })
    const scope = effectScope()
    const clock = vi.fn(() => new Date())
    const result = scope.run(() => useOccasions(clock))!
    expect(ids(result)).toEqual(['ramadan'])
    expect(vi.getTimerCount()).toBe(1)
    scope.stop()
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(3 * DAY)
    expect(vi.getTimerCount()).toBe(0)
    expect(clock).toHaveBeenCalledTimes(1)
  })

  it('keeps one timer per call and clears each with its own scope', () => {
    vi.useFakeTimers({ now: at(1446, 9, 10, 8, 0) })
    const first = effectScope()
    const second = effectScope()
    first.run(() => useOccasions(() => new Date()))
    second.run(() => useOccasions(() => new Date()))
    expect(vi.getTimerCount()).toBe(2)
    first.stop()
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(DAY)
    expect(vi.getTimerCount()).toBe(1)
    second.stop()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('starts the timer in a component and clears it on unmount', async () => {
    vi.useFakeTimers({ now: at(1446, 9, hijriMonthLength(1446, 9), 23, 59, 59) })
    const wrapper = mount({
      setup() {
        const { today, ramadan } = useOccasions(() => new Date())
        return { today, ramadan }
      },
      template: '<p :data-eid="String(ramadan?.isEidWindow)">{{ today.map(item => item.names.ar).join("، ") }}</p>',
    })
    expect(wrapper.text()).toBe('رمضان')
    expect(wrapper.attributes('data-eid')).toBe('false')
    expect(vi.getTimerCount()).toBe(1)

    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(wrapper.text()).toBe('عيد الفطر')
    expect(wrapper.attributes('data-eid')).toBe('true')

    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('starts no timer outside an effect scope, where nothing could clear it', () => {
    vi.useFakeTimers({ now: at(1446, 9, 10, 8, 0) })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const date = ref(at(1446, 9, 10))
    const result = useOccasions(date)
    expect(vi.getTimerCount()).toBe(0)
    expect(ids(result)).toEqual(['ramadan'])
    date.value = at(1446, 10, 1)
    expect(ids(result)).toEqual(['eid-al-fitr'])
    expect(warn).not.toHaveBeenCalled()
  })

  it('corrects itself when the timer fires before midnight', () => {
    vi.useFakeTimers({ now: at(1446, 9, hijriMonthLength(1446, 9), 23, 59, 30) })
    const result = inScope(() => useOccasions(() => new Date()))
    // The clock is set back 30 seconds: the pending timer now fires at 23:59:30.
    vi.setSystemTime(at(1446, 9, hijriMonthLength(1446, 9), 23, 59, 0))
    vi.advanceTimersByTime(30_000)
    expect(new Date().getHours()).toBe(23)
    expect(ids(result)).toEqual(['ramadan'])
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(30_000)
    expect(ids(result)).toEqual(['eid-al-fitr'])
    expect(vi.getTimerCount()).toBe(1)
  })

  it('refreshes at the start of a day that has no local midnight', () => {
    // In Beirut 30 March 2025, the first day of Eid al-Fitr 1446, begins at 01:00.
    withTimeZone('Asia/Beirut', () => {
      expect(new Date(2025, 2, 30).getHours()).toBe(1)
      vi.useFakeTimers({ now: new Date(2025, 2, 29, 23, 59, 30) })
      const result = inScope(() => useOccasions(() => new Date()))
      expect(ids(result)).toEqual(['ramadan'])
      vi.advanceTimersByTime(29_999)
      expect(ids(result)).toEqual(['ramadan'])
      vi.advanceTimersByTime(1)
      expect([new Date().getDate(), new Date().getHours()]).toEqual([30, 1])
      expect(ids(result)).toEqual(['eid-al-fitr'])
      // That day is 23 hours long; the next refresh is at the real midnight.
      vi.advanceTimersByTime(23 * 3_600_000 - 1)
      expect(result.next.value).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 0 })
      vi.advanceTimersByTime(1)
      expect([new Date().getDate(), new Date().getHours()]).toEqual([31, 0])
      expect(result.next.value).toMatchObject({ occasion: { id: 'arafat' } })
    })
  })
})
