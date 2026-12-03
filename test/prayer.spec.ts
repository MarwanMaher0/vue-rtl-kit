// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { computePrayerTimes, nextPrayer, qiblaBearing, qiblaDistanceKm } from '../src/prayer'
import type { PrayerOptions } from '../src/prayer'

const minute = 60_000
const day = 1440 * minute
const oslo = { latitude: 59.9139, longitude: 10.7522, timeZone: 'Europe/Oslo' }
const riyadh = { latitude: 24.7136, longitude: 46.6753, timeZone: 'Asia/Riyadh' }
const june = new Date('2025-06-15T12:00:00Z')

describe('high latitudes', () => {
  it('leaves missing twilights invalid with none, but still calculates the other events', () => {
    const t = computePrayerTimes(june, { ...oslo, highLatitude: 'none' })
    expect(+t.fajr).toBeNaN()
    expect(+t.isha).toBeNaN()
    expect(+t.sunrise).toBeLessThan(+t.dhuhr)
    expect(+t.dhuhr).toBeLessThan(+t.asr)
    expect(+t.asr).toBeLessThan(+t.maghrib)
    expect(nextPrayer(t.maghrib, t)?.name).toBe('dhuhr')
  })

  it.each([
    ['middleOfTheNight', 1 / 2, 1 / 2],
    ['oneSeventh', 1 / 7, 1 / 7],
    ['angleBased', 18 / 60, 17 / 60],
  ] as const)('uses %s fractions of the two adjacent nights in Oslo', (highLatitude, dawn, dusk) => {
    const options = { ...oslo, highLatitude }
    const t = computePrayerTimes(june, options)
    const prev = computePrayerTimes(new Date(+june - day), options)
    const next = computePrayerTimes(new Date(+june + day), options)
    expect(Math.abs(+t.fajr - (+t.sunrise - dawn * (+t.sunrise - +prev.maghrib)))).toBeLessThan(2)
    expect(Math.abs(+t.isha - (+t.maghrib + dusk * (+next.sunrise - +t.maghrib)))).toBeLessThan(2)
  })

  it('caps an observable but overlong twilight; leaves short twilight alone', () => {
    const raw = computePrayerTimes(june, riyadh)
    const adjusted = computePrayerTimes(june, { ...riyadh, highLatitude: 'middleOfTheNight' })
    expect(+raw.fajr).toBe(+adjusted.fajr)
    const london = { latitude: 51.5072, longitude: -0.1276, timeZone: 'Europe/London' }
    const may = new Date('2025-05-01T12:00Z')
    const rawDawn = computePrayerTimes(may, london).fajr
    expect(+computePrayerTimes(may, { ...london, highLatitude: 'oneSeventh' }).fajr).toBeGreaterThan(+rawDawn)
  })

  it('does not invent a night or a sunset during polar day', () => {
    const t = computePrayerTimes(june, { ...oslo, latitude: 78.2, highLatitude: 'angleBased' })
    for (const v of [t.sunrise, t.maghrib, t.isha, t.fajr]) {
      expect(v).toBeInstanceOf(Date)
      expect(+v).toBeNaN()
    }
    expect(Number.isFinite(+t.dhuhr)).toBe(true)
  })

  it('does not invent an afternoon shadow when the sun never rises in polar winter', () => {
    const t = computePrayerTimes(new Date('2025-12-21T12:00Z'), { ...oslo, latitude: 78.2 })
    expect(+t.asr).toBeNaN()
  })
})

describe('calculation options', () => {
  it.each([false, true])('uses a fixed Umm al-Qura Isha interval (ramadan: %s)', (ramadan) => {
    const t = computePrayerTimes(june, { ...oslo, method: 'ummAlQura', ramadan, highLatitude: 'oneSeventh' })
    expect(+t.isha - +t.maghrib).toBe((ramadan ? 120 : 90) * minute)
  })

  it('delays only Dhuhr for a safety margin, and only Asr for Hanafi', () => {
    const t = computePrayerTimes(june, riyadh)
    const adjusted = computePrayerTimes(june, { ...riyadh, dhuhrOffsetMinutes: 2, asr: 'hanafi' })
    expect(+adjusted.dhuhr - +t.dhuhr).toBe(2 * minute)
    expect(+adjusted.asr).toBeGreaterThan(+t.asr)
    expect({ ...adjusted, dhuhr: t.dhuhr, asr: t.asr }).toEqual(t)
    expect(computePrayerTimes(june, { ...riyadh, ramadan: true })).toEqual(t)
  })

  it('anchors the solar day to the correct side of the International Date Line', () => {
    const kiritimati = { latitude: 1.8721, longitude: -157.4278, timeZone: 'Pacific/Kiritimati' }
    const t = computePrayerTimes(new Date('2025-01-01T10:05Z'), kiritimati) // 00:05 on Jan 2
    expect(t.dhuhr.toISOString().slice(0, 13)).toBe('2025-01-01T22')
  })

  it('rejects unknown runtime calculation rules instead of silently using another convention', () => {
    for (const key of ['method', 'asr', 'highLatitude']) {
      expect(() => computePrayerTimes(june, { ...riyadh, [key]: 'typo' })).toThrow(RangeError)
    }
  })

  it('rejects invalid coordinates, safety offsets, dates, and time zones', () => {
    for (const options of [{ latitude: NaN }, { longitude: 181 }, { dhuhrOffsetMinutes: -1 }, { timeZone: 'Mars/Noon' }]) {
      expect(() => computePrayerTimes(june, { ...riyadh, ...options })).toThrow(RangeError)
    }
    expect(() => computePrayerTimes(new Date(NaN), riyadh)).toThrow(RangeError)
    expect(() => qiblaBearing({ ...riyadh, latitude: -91 })).toThrow(RangeError)
    expect(() => qiblaDistanceKm({ ...riyadh, longitude: Infinity })).toThrow(RangeError)
  })
})

describe('nextPrayer', () => {
  it('uses tomorrow’s actual Fajr across midnight and a DST change', () => {
    const ny: PrayerOptions = { latitude: 40.7128, longitude: -74.006, timeZone: 'America/New_York', method: 'isna' }
    const now = new Date('2025-03-08T23:59:00-05:00')
    const t = computePrayerTimes(now, ny)
    const dawn = computePrayerTimes(new Date('2025-03-09T12:00:00-04:00'), ny).fajr
    const expected = Math.ceil((+dawn - +now) / minute)
    expect(expected).not.toBe(Math.ceil((+t.fajr + day - +now) / minute))
    // The computed timetable is independent of subsequent option mutations.
    ny.method = 'egyptian'
    expect(nextPrayer(now, t)).toEqual({ name: 'fajr', remainingMinutes: expected })
    expect(nextPrayer(new Date(+now + minute), t)?.remainingMinutes).toBe(expected - 1)
  })

  it('includes last night’s Isha when it falls after local midnight', () => {
    const now = new Date('2025-06-16T00:00:00+02:00')
    const opts = { ...oslo, highLatitude: 'angleBased' } as const
    const prev = computePrayerTimes(june, opts)
    expect(+prev.isha).toBeGreaterThan(+now)
    expect(nextPrayer(now, computePrayerTimes(now, opts))).toEqual({
      name: 'isha', remainingMinutes: Math.ceil((+prev.isha - +now) / minute),
    })
  })

  it('skips sunrise and the current instant, rounding partial minutes up', () => {
    const t = computePrayerTimes(june, riyadh)
    expect(nextPrayer(t.fajr, t)?.name).toBe('dhuhr')
    expect(nextPrayer(new Date(+t.asr - 1), t)).toEqual({ name: 'asr', remainingMinutes: 1 })
    // A standalone schedule has no location with which to compute a next day.
    expect(nextPrayer(t.isha, { ...t })).toBeNull()
  })
})

it('has zero great-circle distance at the Kaaba and a finite distance at its antipode', () => {
  expect(qiblaDistanceKm({ latitude: 21.4225, longitude: 39.8262 })).toBe(0)
  expect(qiblaDistanceKm({ latitude: -21.4225, longitude: 39.8262 - 180 })).toBeCloseTo(Math.PI * 6371.0088, 3)
})
