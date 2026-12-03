import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addBusinessDays,
  businessDaysBetween,
  getFirstDayOfWeek,
  getWeekend,
  isBusinessDay,
  isWeekend,
  nextBusinessDay,
  previousBusinessDay,
} from '../src'
import type { HolidayInput, Weekday, WorkweekCountry } from '../src'

function ymdInZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find(p => p.type === type)!.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

function wallInZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find(p => p.type === type)!.value
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('getWeekend', () => {
  it('returns the documented weekend days for every supported Arab country and fallback', () => {
    const expected: Record<WorkweekCountry, Weekday[]> = {
      SA: [5, 6],
      AE: [6, 0],
      EG: [5, 6],
      JO: [5, 6],
      KW: [5, 6],
      QA: [5, 6],
      BH: [5, 6],
      OM: [5, 6],
      MA: [6, 0],
    }
    for (const [country, days] of Object.entries(expected)) {
      expect(getWeekend(country)).toEqual(days)
      expect(getWeekend(country.toLowerCase())).toEqual(days)
      expect(getWeekend(` ${country} `)).toEqual(days)
      expect(getWeekend(`ar-${country}`)).toEqual(days)
      expect(getWeekend(`ar_${country}`)).toEqual(days)
    }

    expect(getWeekend('US')).toEqual([6, 0])
    expect(getWeekend('GB')).toEqual([6, 0])
    expect(getWeekend('ZZ')).toEqual([6, 0])
    expect(getWeekend('')).toEqual([6, 0])
    expect(getWeekend(undefined)).toEqual([6, 0])
    expect(getWeekend(null)).toEqual([6, 0])
  })

  it('returns a fresh copy on every call and supports options.weekend overrides', () => {
    const sa = getWeekend('SA')
    sa.push(0)
    expect(getWeekend('SA')).toEqual([5, 6])

    const sharjah: readonly Weekday[] = [5, 6, 0]
    const custom = getWeekend('AE', { weekend: sharjah })
    expect(custom).toEqual([5, 6, 0])
    expect(custom).not.toBe(sharjah)

    expect(getWeekend('SA', { weekend: [5, 5, 6] })).toEqual([5, 6])
    expect(getWeekend('SA', { weekend: [] })).toEqual([])
  })
})

describe('getFirstDayOfWeek', () => {
  it('returns the documented first day of week for every country table entry and fallback', () => {
    const expected: Record<WorkweekCountry, Weekday> = {
      SA: 0, // Sunday
      AE: 1, // Monday
      EG: 6, // Saturday
      JO: 6,
      KW: 6,
      QA: 6,
      BH: 6,
      OM: 6,
      MA: 1, // Monday
    }
    for (const [country, day] of Object.entries(expected)) {
      expect(getFirstDayOfWeek(country)).toBe(day)
      expect(getFirstDayOfWeek(`ar-${country}`)).toBe(day)
    }

    expect(getFirstDayOfWeek('ZZ')).toBe(1)
    expect(getFirstDayOfWeek('')).toBe(1)
    expect(getFirstDayOfWeek(undefined)).toBe(1)
    expect(getFirstDayOfWeek(null)).toBe(1)
    expect(getFirstDayOfWeek('invalid')).toBe(1)
  })

  it('uses Intl.Locale getWeekInfo() method when available', () => {
    const OriginalLocale = Intl.Locale
    const calls: string[] = []
    class MockLocaleGetWeekInfo {
      tag: string
      constructor(tag: string) {
        calls.push(tag)
        this.tag = tag
      }

      getWeekInfo() {
        if (this.tag === 'und-SA' || this.tag === 'und-US') return { firstDay: 7 }
        if (this.tag === 'und-EG') return { firstDay: 6 }
        return { firstDay: 1 }
      }
    }
    Object.defineProperty(Intl, 'Locale', { value: MockLocaleGetWeekInfo, configurable: true, writable: true })
    try {
      expect(getFirstDayOfWeek('SA')).toBe(0)
      expect(getFirstDayOfWeek('US')).toBe(0)
      expect(getFirstDayOfWeek('EG')).toBe(6)
      expect(getFirstDayOfWeek('AE')).toBe(1)
      expect(calls).toEqual(['und-SA', 'und-US', 'und-EG', 'und-AE'])
    }
    finally {
      Object.defineProperty(Intl, 'Locale', { value: OriginalLocale, configurable: true, writable: true })
    }
  })

  it('uses Intl.Locale weekInfo getter when getWeekInfo() is absent', () => {
    const OriginalLocale = Intl.Locale
    class MockLocaleWeekInfoGetter {
      tag: string
      constructor(tag: string) {
        this.tag = tag
      }

      get weekInfo() {
        if (this.tag === 'und-SA') return { firstDay: 7 }
        if (this.tag === 'und-KW') return { firstDay: 6 }
        return { firstDay: 1 }
      }
    }
    Object.defineProperty(Intl, 'Locale', { value: MockLocaleWeekInfoGetter, configurable: true, writable: true })
    try {
      expect(getFirstDayOfWeek('SA')).toBe(0)
      expect(getFirstDayOfWeek('KW')).toBe(6)
      expect(getFirstDayOfWeek('MA')).toBe(1)
    }
    finally {
      Object.defineProperty(Intl, 'Locale', { value: OriginalLocale, configurable: true, writable: true })
    }
  })

  it('falls back to the built-in table when Intl.Locale lacks weekInfo or throws', () => {
    const OriginalLocale = Intl.Locale
    class MockLocaleNoWeekInfo {
      constructor(_tag: string) {}
    }
    Object.defineProperty(Intl, 'Locale', { value: MockLocaleNoWeekInfo, configurable: true, writable: true })
    try {
      expect(getFirstDayOfWeek('SA')).toBe(0)
      expect(getFirstDayOfWeek('AE')).toBe(1)
      expect(getFirstDayOfWeek('EG')).toBe(6)
      expect(getFirstDayOfWeek('JO')).toBe(6)
      expect(getFirstDayOfWeek('KW')).toBe(6)
      expect(getFirstDayOfWeek('QA')).toBe(6)
      expect(getFirstDayOfWeek('BH')).toBe(6)
      expect(getFirstDayOfWeek('OM')).toBe(6)
      expect(getFirstDayOfWeek('MA')).toBe(1)
      expect(getFirstDayOfWeek('US')).toBe(1)
      expect(getFirstDayOfWeek('')).toBe(1)
    }
    finally {
      Object.defineProperty(Intl, 'Locale', { value: OriginalLocale, configurable: true, writable: true })
    }

    class MockLocaleThrows {
      constructor(_tag: string) {
        throw new RangeError('Unsupported locale')
      }
    }
    Object.defineProperty(Intl, 'Locale', { value: MockLocaleThrows, configurable: true, writable: true })
    try {
      expect(getFirstDayOfWeek('SA')).toBe(0)
      expect(getFirstDayOfWeek('EG')).toBe(6)
      expect(getFirstDayOfWeek('AE')).toBe(1)
    }
    finally {
      Object.defineProperty(Intl, 'Locale', { value: OriginalLocale, configurable: true, writable: true })
    }
  })
})

describe('isWeekend and isBusinessDay', () => {
  it('checks every day of the week across Fri-Sat and Sat-Sun schedules', () => {
    // 2026-04-05 is Sunday (0) through 2026-04-11 Saturday (6)
    const week = [
      '2026-04-05', // Sun (0)
      '2026-04-06', // Mon (1)
      '2026-04-07', // Tue (2)
      '2026-04-08', // Wed (3)
      '2026-04-09', // Thu (4)
      '2026-04-10', // Fri (5)
      '2026-04-11', // Sat (6)
    ]

    expect(week.map(d => isWeekend(d, 'SA'))).toEqual([false, false, false, false, false, true, true])
    expect(week.map(d => isWeekend(d, 'EG'))).toEqual([false, false, false, false, false, true, true])
    expect(week.map(d => isWeekend(d, 'AE'))).toEqual([true, false, false, false, false, false, true])
    expect(week.map(d => isWeekend(d, 'MA'))).toEqual([true, false, false, false, false, false, true])
    expect(week.map(d => isWeekend(d, { weekend: [5, 6, 0] }))).toEqual([true, false, false, false, false, true, true])
  })

  it('resolves midnight boundaries in options.timeZone for Date, timestamp, and ISO strings', () => {
    // 2026-04-09T22:30:00Z is Thursday 22:30 in UTC, but Friday 01:30 in Asia/Riyadh (+03:00)
    const iso = '2026-04-09T22:30:00Z'
    const dt = new Date(iso)
    const ts = dt.getTime()

    expect(isWeekend(iso, { country: 'SA', timeZone: 'UTC' })).toBe(false)
    expect(isWeekend(dt, { country: 'SA', timeZone: 'UTC' })).toBe(false)
    expect(isWeekend(ts, { country: 'SA', timeZone: 'UTC' })).toBe(false)

    expect(isWeekend(iso, { country: 'SA', timeZone: 'Asia/Riyadh' })).toBe(true)
    expect(isWeekend(dt, 'SA', { timeZone: 'Asia/Riyadh' })).toBe(true)
    expect(isWeekend(ts, { country: 'SA', timeZone: 'Asia/Riyadh' })).toBe(true)

    // Date-only ISO strings keep their calendar day in Western Hemisphere zones too
    expect(isWeekend('2026-04-10', { country: 'SA', timeZone: 'America/New_York' })).toBe(true)
    expect(isWeekend('2026-04-09', { country: 'SA', timeZone: 'America/New_York' })).toBe(false)
  })

  it('treats single ISO dates and inclusive { start, end } holiday ranges as non-business days', () => {
    const holidays: HolidayInput[] = [
      '2026-02-22', // Saudi Founding Day (Sunday)
      '2026-09-23', // Saudi National Day (Wednesday)
      { start: '2026-03-19', end: '2026-03-24' }, // Observed Eid al-Fitr window (Thu..Tue)
    ]
    const opts = { country: 'SA' as const, holidays, timeZone: 'Asia/Riyadh' }

    expect(isBusinessDay('2026-02-22', opts)).toBe(false)
    expect(isBusinessDay('2026-02-23', opts)).toBe(true)
    expect(isBusinessDay('2026-09-23', opts)).toBe(false)
    expect(isBusinessDay('2026-09-24', opts)).toBe(true)

    expect(isBusinessDay('2026-03-18', opts)).toBe(true)
    expect(isBusinessDay('2026-03-19', opts)).toBe(false)
    expect(isBusinessDay('2026-03-22', opts)).toBe(false)
    expect(isBusinessDay('2026-03-24', opts)).toBe(false)
    expect(isBusinessDay('2026-03-25', opts)).toBe(true)
  })
})

describe('addBusinessDays, nextBusinessDay, and previousBusinessDay', () => {
  it('adds and subtracts across weekends and holidays in both directions', () => {
    const holidays: HolidayInput[] = [
      { start: '2026-03-22', end: '2026-03-24' }, // Sun..Tue Eid holiday
      '2026-03-26', // Thursday bridge holiday
    ]
    const opts = { country: 'SA' as const, holidays, timeZone: 'Asia/Riyadh' }

    // Start Thursday 2026-03-19:
    // Fri 20 (wknd), Sat 21 (wknd), Sun 22..Tue 24 (Eid), Wed 25 (day 1), Thu 26 (holiday), Fri 27..Sat 28 (wknd), Sun 29 (day 2)
    const plusOne = addBusinessDays('2026-03-19T10:15:00+03:00', 1, opts)
    expect(wallInZone(plusOne, 'Asia/Riyadh')).toBe('2026-03-25T10:15:00')

    const plusTwo = addBusinessDays('2026-03-19T10:15:00+03:00', 2, opts)
    expect(wallInZone(plusTwo, 'Asia/Riyadh')).toBe('2026-03-29T10:15:00')

    // Reverse direction from Sunday 2026-03-29 back 2 business days -> Thursday 2026-03-19
    const minusTwo = addBusinessDays('2026-03-29T10:15:00+03:00', -2, opts)
    expect(wallInZone(minusTwo, 'Asia/Riyadh')).toBe('2026-03-19T10:15:00')

    const minusOne = addBusinessDays('2026-03-25T10:15:00+03:00', -1, opts)
    expect(wallInZone(minusOne, 'Asia/Riyadh')).toBe('2026-03-19T10:15:00')
  })

  it('handles n = 0 without mutating the input Date or shifting timestamps', () => {
    const original = new Date('2026-04-10T14:25:30.125Z') // Friday (weekend in SA)
    const snapshot = original.getTime()

    const result = addBusinessDays(original, 0, { country: 'SA', timeZone: 'Asia/Riyadh' })
    expect(result).not.toBe(original)
    expect(result.getTime()).toBe(snapshot)
    expect(original.getTime()).toBe(snapshot)

    // Also preserves exact instant during a fall-back DST overlap hour when n = 0
    const dstSecondHour = new Date('2026-11-01T06:30:00.000Z') // second 01:30 in America/New_York
    expect(addBusinessDays(dstSecondHour, 0, { timeZone: 'America/New_York' }).getTime()).toBe(dstSecondHour.getTime())

    // And supports n = 0 on date-only ISO strings
    expect(ymdInZone(addBusinessDays('2026-04-10', 0, { country: 'SA', timeZone: 'Asia/Riyadh' }), 'Asia/Riyadh')).toBe('2026-04-10')
  })

  it('handles starting on a weekend for positive, negative, nextBusinessDay, and previousBusinessDay', () => {
    const saOpts = { country: 'SA' as const, timeZone: 'Asia/Riyadh' }
    // Friday 2026-04-10 and Saturday 2026-04-11 in SA (weekend Fri-Sat)
    expect(ymdInZone(addBusinessDays('2026-04-10', 1, saOpts), 'Asia/Riyadh')).toBe('2026-04-12') // Sunday
    expect(ymdInZone(addBusinessDays('2026-04-11', 1, saOpts), 'Asia/Riyadh')).toBe('2026-04-12') // Sunday
    expect(ymdInZone(addBusinessDays('2026-04-10', 2, saOpts), 'Asia/Riyadh')).toBe('2026-04-13') // Monday
    expect(ymdInZone(addBusinessDays('2026-04-10', -1, saOpts), 'Asia/Riyadh')).toBe('2026-04-09') // Thursday
    expect(ymdInZone(addBusinessDays('2026-04-11', -1, saOpts), 'Asia/Riyadh')).toBe('2026-04-09') // Thursday

    expect(ymdInZone(nextBusinessDay('2026-04-09', saOpts), 'Asia/Riyadh')).toBe('2026-04-12')
    expect(ymdInZone(nextBusinessDay('2026-04-10', saOpts), 'Asia/Riyadh')).toBe('2026-04-12')
    expect(ymdInZone(previousBusinessDay('2026-04-12', saOpts), 'Asia/Riyadh')).toBe('2026-04-09')
    expect(ymdInZone(previousBusinessDay('2026-04-11', saOpts), 'Asia/Riyadh')).toBe('2026-04-09')

    // UAE (Saturday-Sunday weekend): Friday 2026-04-10 + 1 -> Monday 2026-04-13; Saturday 2026-04-11 + 1 -> Monday 2026-04-13
    const aeOpts = { country: 'AE' as const, timeZone: 'Asia/Dubai' }
    expect(ymdInZone(nextBusinessDay('2026-04-10', aeOpts), 'Asia/Dubai')).toBe('2026-04-13')
    expect(ymdInZone(nextBusinessDay('2026-04-11', aeOpts), 'Asia/Dubai')).toBe('2026-04-13')
    expect(ymdInZone(previousBusinessDay('2026-04-12', aeOpts), 'Asia/Dubai')).toBe('2026-04-10')
  })

  it('steps cleanly across month boundaries (leap and non-leap February) and year boundaries', () => {
    const saOpts = { country: 'SA' as const, timeZone: 'Asia/Riyadh' }

    // Non-leap 2026: Thu 2026-02-26 + 1 business day -> Sun 2026-03-01 (skips Fri Feb 27 & Sat Feb 28)
    expect(ymdInZone(addBusinessDays('2026-02-26', 1, saOpts), 'Asia/Riyadh')).toBe('2026-03-01')
    expect(ymdInZone(addBusinessDays('2026-03-01', -1, saOpts), 'Asia/Riyadh')).toBe('2026-02-26')

    // Leap 2024: Wed 2024-02-28 + 1 -> Thu 2024-02-29; + 2 -> Sun 2024-03-03
    expect(ymdInZone(addBusinessDays('2024-02-28', 1, saOpts), 'Asia/Riyadh')).toBe('2024-02-29')
    expect(ymdInZone(addBusinessDays('2024-02-28', 2, saOpts), 'Asia/Riyadh')).toBe('2024-03-03')

    // Year boundary in AE (Mon-Fri workweek, New Year's Day 2027-01-01 is Friday):
    // Thu 2026-12-31 + 1 with '2027-01-01' holiday -> Mon 2027-01-04
    const aeNewYear = { country: 'AE' as const, holidays: ['2027-01-01'], timeZone: 'Asia/Dubai' }
    expect(ymdInZone(addBusinessDays('2026-12-31', 1, aeNewYear), 'Asia/Dubai')).toBe('2027-01-04')
    expect(ymdInZone(addBusinessDays('2027-01-04', -1, aeNewYear), 'Asia/Dubai')).toBe('2026-12-31')
  })

  it('preserves calendar days and wall-clock time across DST changes in a non-Arab zone', () => {
    // America/New_York springs forward on Sunday 2026-03-08 (EST -05:00 -> EDT -04:00)
    // Friday 2026-03-06 00:30 EST -> +1 business day -> Monday 2026-03-09 00:30 EDT
    // (Naive +3 * 86_400_000 ms or UTC math would shift wall time or cross midnight!)
    const nyOpts = { country: 'US', timeZone: 'America/New_York' }
    const springForward = addBusinessDays('2026-03-06T00:30:00-05:00', 1, nyOpts)
    expect(wallInZone(springForward, 'America/New_York')).toBe('2026-03-09T00:30:00')
    expect(springForward.toISOString()).toBe('2026-03-09T04:30:00.000Z')

    // America/New_York falls back on Sunday 2026-11-01 (EDT -04:00 -> EST -05:00)
    // Friday 2026-10-30 00:30 EDT (04:30Z) -> +1 business day -> Monday 2026-11-02 00:30 EST (05:30Z)
    // (Naive +3 * 86_400_000 ms would produce 2026-11-01 23:30 EST — the WRONG day!)
    const fallBack = addBusinessDays('2026-10-30T00:30:00-04:00', 1, nyOpts)
    expect(wallInZone(fallBack, 'America/New_York')).toBe('2026-11-02T00:30:00')
    expect(fallBack.toISOString()).toBe('2026-11-02T05:30:00.000Z')

    // Stepping onto a day whose exact wall-clock hour is skipped by spring-forward
    // (Africa/Cairo skips 00:00 -> 01:00 on Friday 2026-04-24; with custom weekend [6, 0], Friday is a workday)
    const cairoMidnight = addBusinessDays('2026-04-23T00:00:00+02:00', 1, {
      weekend: [6, 0],
      timeZone: 'Africa/Cairo',
    })
    expect(wallInZone(cairoMidnight, 'Africa/Cairo')).toBe('2026-04-24T01:00:00')
  })

  it('never mutates input Date instances across any function', () => {
    const d1 = new Date('2026-04-09T09:00:00Z')
    const d2 = new Date('2026-04-15T09:00:00Z')
    const t1 = d1.getTime()
    const t2 = d2.getTime()

    isWeekend(d1, 'SA')
    isBusinessDay(d1, { country: 'SA', holidays: ['2026-04-09'] })
    const added = addBusinessDays(d1, 3, { country: 'SA' })
    const next = nextBusinessDay(d1, { country: 'SA' })
    const prev = previousBusinessDay(d1, { country: 'SA' })
    businessDaysBetween(d1, d2, { country: 'SA' })

    expect(d1.getTime()).toBe(t1)
    expect(d2.getTime()).toBe(t2)
    expect(added).not.toBe(d1)
    expect(next).not.toBe(d1)
    expect(prev).not.toBe(d1)
  })
})

describe('businessDaysBetween', () => {
  it('counts half-open [start, end) by default and supports inclusive [start, end]', () => {
    const opts = {
      country: 'SA' as const,
      holidays: ['2026-04-08'], // Wednesday holiday
      timeZone: 'Asia/Riyadh',
    }

    // Sun Apr 5 .. Sun Apr 12: workdays are Sun 5, Mon 6, Tue 7, Thu 9 (Wed 8 is holiday, Fri 10 & Sat 11 weekend) = 4
    expect(businessDaysBetween('2026-04-05', '2026-04-12', opts)).toBe(4)
    expect(businessDaysBetween('2026-04-12', '2026-04-05', opts)).toBe(-4)
    expect(businessDaysBetween('2026-04-05', '2026-04-05', opts)).toBe(0)
    expect(Object.is(businessDaysBetween('2026-04-11', '2026-04-10', opts), -0)).toBe(false)

    // Inverse identity with addBusinessDays on a business day
    const target = addBusinessDays('2026-04-05', 4, opts)
    expect(businessDaysBetween('2026-04-05', target, opts)).toBe(4)

    // Inclusive [start, end] leave counting: Sun Apr 5 through Thu Apr 9 = 4 workdays (5 days minus Wed holiday)
    expect(businessDaysBetween('2026-04-05', '2026-04-09', { ...opts, inclusive: true })).toBe(4)
    expect(businessDaysBetween('2026-04-09', '2026-04-05', { ...opts, inclusive: true })).toBe(-4)
    expect(businessDaysBetween('2026-04-05', '2026-04-05', { ...opts, inclusive: true })).toBe(1)
    expect(businessDaysBetween('2026-04-10', '2026-04-10', { ...opts, inclusive: true })).toBe(0)
  })
})

describe('invalid input handling', () => {
  it('throws RangeError on invalid dates, offsets, time zones, weekends, and holidays', () => {
    expect(() => isWeekend(new Date('invalid'), 'SA')).toThrow(RangeError)
    expect(() => isWeekend(Number.NaN, 'SA')).toThrow(RangeError)
    expect(() => isWeekend(Number.POSITIVE_INFINITY, 'SA')).toThrow(RangeError)
    expect(() => isWeekend('', 'SA')).toThrow(RangeError)
    expect(() => isWeekend('not-a-date', 'SA')).toThrow(RangeError)
    expect(() => isWeekend('04/10/2026', 'SA')).toThrow(RangeError)
    expect(() => isWeekend('2026-02-29', 'SA')).toThrow(RangeError)
    expect(() => isWeekend('2026-02-30', 'SA')).toThrow(RangeError)
    expect(() => isWeekend('2026-02-30T10:00:00Z', 'SA')).toThrow(RangeError)
    expect(() => isWeekend('2026-13-01', 'SA')).toThrow(RangeError)
    expect(() => isWeekend('2026-04-10T24:00:00Z', 'SA')).toThrow(RangeError)
    expect(() => isWeekend('2026-04-10T10:00:00+25:00', 'SA')).toThrow(RangeError)

    expect(() => addBusinessDays('2026-04-09', 1.5, { country: 'SA' })).toThrow(RangeError)
    expect(() => addBusinessDays('2026-04-09', Number.NaN, { country: 'SA' })).toThrow(RangeError)
    expect(() => addBusinessDays('2026-04-09', Number.POSITIVE_INFINITY, { country: 'SA' })).toThrow(RangeError)

    expect(() => isWeekend('2026-04-10', { country: 'SA', timeZone: '' })).toThrow(RangeError)
    expect(() => isWeekend('2026-04-10', { country: 'SA', timeZone: 'Invalid/Zone' })).toThrow(RangeError)

    expect(() => getWeekend('SA', { weekend: [-1 as Weekday] })).toThrow(RangeError)
    expect(() => getWeekend('SA', { weekend: [7 as Weekday] })).toThrow(RangeError)
    expect(() => getWeekend('SA', { weekend: [1.5 as Weekday] })).toThrow(RangeError)
    expect(() => addBusinessDays('2026-04-09', 1, { weekend: [0, 1, 2, 3, 4, 5, 6] })).toThrow(RangeError)

    expect(() => isBusinessDay('2026-04-09', { holidays: ['2026-02-30'] })).toThrow(RangeError)
    expect(() => isBusinessDay('2026-04-09', { holidays: ['2026/09/23'] })).toThrow(RangeError)
    expect(() =>
      isBusinessDay('2026-04-09', { holidays: [{ start: '2026-03-25', end: '2026-03-20' }] }),
    ).toThrow(RangeError)
  })
})
