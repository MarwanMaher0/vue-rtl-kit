import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isReadonly, isRef, reactive, ref } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import { usePrayerTimes } from '../src/composables/usePrayerTimes'
import type { UsePrayerTimesReturn } from '../src/composables/usePrayerTimes'
import * as prayer from '../src/prayer'
import type { PrayerOptions } from '../src/prayer'

const riyadh: PrayerOptions = { latitude: 24.7, longitude: 46.7, timeZone: 'Asia/Riyadh' }
const ny: PrayerOptions = { latitude: 40.7, longitude: -74, timeZone: 'America/New_York' }
const cleanup: (() => void)[] = []

function setup(options: MaybeRefOrGetter<PrayerOptions>) {
  let result!: UsePrayerTimesReturn
  const wrapper = mount({
    setup() {
      result = usePrayerTimes(options)
      return () => null
    },
  })
  cleanup.push(() => wrapper.unmount())
  return result
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2025-03-09T03:00:00Z') })
})
afterEach(() => {
  cleanup.splice(0).forEach(unmount => unmount())
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('usePrayerTimes', () => {
  it('rounds seconds and minutes up, and changes prayers on the event instant', () => {
    const schedule = prayer.prayerTimesForDay(Date.UTC(2025, 2, 9), riyadh)
    const event = prayer.findNextEvent(Date.now(), schedule)!
    vi.setSystemTime(event.time - 60_001)
    const live = setup(riyadh)
    for (const field of Object.values(live)) {
      expect(isRef(field)).toBe(true)
      expect(isReadonly(field)).toBe(true)
    }
    expect(live.next.value).toEqual({ name: event.name, remainingMinutes: 2 })
    expect(live.countdown.value).toBe(61)
    vi.advanceTimersByTime(1000)
    expect(live.next.value).toEqual({ name: event.name, remainingMinutes: 1 })
    expect(live.countdown.value).toBe(60)

    // Synchronize the next tick with the exact event boundary.
    vi.setSystemTime(event.time - 1000)
    vi.advanceTimersByTime(1000)
    expect(live.next.value?.name).not.toBe(event.name)
    expect(live.countdown.value).toBeGreaterThan(0)

    // Clock correction to before the previous search must restore that prayer.
    vi.setSystemTime(event.time - 2000)
    vi.advanceTimersByTime(1000)
    expect(live.next.value).toEqual({ name: event.name, remainingMinutes: 1 })
    expect(live.countdown.value).toBe(1)
  })

  it('updates on reactive object edits, ref replacement and getter changes', () => {
    const object = reactive({ ...riyadh })
    const source = ref({ ...riyadh })
    const east = ref(true)
    const fromObject = setup(object)
    const fromRef = setup(source)
    const fromGetter = setup(() => east.value ? riyadh : ny)
    const expected = prayer.prayerTimesForDay(Date.UTC(2025, 2, 8), ny)
    const initialEvent = fromObject.next.value
    for (const live of [fromObject, fromRef, fromGetter]) {
      expect(live.times.value).not.toEqual(expected)
      expect(live.next.value).toEqual(initialEvent)
    }

    object.latitude = ny.latitude
    object.longitude = ny.longitude
    object.timeZone = ny.timeZone
    source.value = ny
    east.value = false
    const event = prayer.findNextEvent(Date.now(), expected)!
    for (const live of [fromObject, fromRef, fromGetter]) {
      expect(live.times.value).toEqual(expected)
      expect(live.countdown.value).toBe(Math.ceil((event.time - Date.now()) / 1000))
    }
    const prior = fromObject.times.value
    object.longitude += 1
    expect(fromObject.times.value).not.toEqual(prior)
  })

  it.each([
    ['spring forward', '2025-03-09T06:59:59Z', '2025-03-10T03:59:59Z', 2, 9],
    ['fall back', '2025-11-02T05:59:59Z', '2025-11-03T04:59:59Z', 10, 2],
  ] as const)('uses local midnight, not a fixed 24-hour day (%s)', (_label, transition, midnight, month, day) => {
    vi.setSystemTime(new Date(transition))
    const live = setup(ny)
    const today = live.times.value
    expect(today).toEqual(prayer.prayerTimesForDay(Date.UTC(2025, month, day), ny))
    const seconds = live.countdown.value!
    vi.advanceTimersByTime(1000)
    expect(live.countdown.value).toBe(seconds - 1)
    expect(live.times.value).toBe(today)

    // Simulate a suspended tab whose next tick wakes up at local midnight.
    vi.setSystemTime(new Date(midnight))
    vi.advanceTimersByTime(1000)
    expect(live.times.value).not.toBe(today)
    expect(live.times.value).toEqual(prayer.prayerTimesForDay(Date.UTC(2025, month, day + 1), ny))
  })

  it.each([true, false])('caches the overnight lookup, including a missing event (available=%s)', (available) => {
    vi.setSystemTime(new Date('2025-03-09T20:30:00Z')) // 23:30 in Riyadh
    const search = vi.spyOn(prayer, 'findNextEvent')
    if (!available) search.mockReturnValue(null)
    const live = setup(riyadh)
    const today = live.times.value
    const initial = live.countdown.value
    if (available) expect(initial).toBeGreaterThan(30 * 60)
    else expect(live.next.value).toBeNull()
    for (let i = 1; i <= 65; i++) {
      vi.advanceTimersByTime(1000)
      expect(live.countdown.value).toBe(available ? initial! - i : null)
      expect(live.times.value).toBe(today)
    }
    expect(search).toHaveBeenCalledTimes(1)
  })

  it('stops ticking on unmount', () => {
    const live = setup(riyadh)
    const seconds = live.countdown.value
    expect(vi.getTimerCount()).toBe(1)
    cleanup.pop()!()
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(60_000)
    expect(live.countdown.value).toBe(seconds)
  })
})
