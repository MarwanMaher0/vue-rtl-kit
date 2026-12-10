import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildMonthGrid, moveFocus } from '../src/calendargrid'
import type { CalendarCell, CalendarGridKey, MoveFocusOptions } from '../src/calendargrid'
import { fromHijri, hijriMonthLength, toHijri } from '../src/hijri'
import type { HijriCalendar } from '../src/hijri'
import { getFirstDayOfWeek, getWeekend } from '../src/workweek'
import type { Weekday } from '../src/workweek'

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)
const ymd = (date: Date): [number, number, number] => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
const cells = (weeks: CalendarCell[][]): CalendarCell[] => weeks.flat()
const inMonth = (weeks: CalendarCell[][]): CalendarCell[] => cells(weeks).filter(cell => cell.inMonth)

/** Run `test` with the process in another time zone. */
function inTimeZone(timeZone: string, test: () => void): void {
  const original = process.env.TZ
  process.env.TZ = timeZone
  try {
    test()
  }
  finally {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  }
}

/** Everything a grid promises about its shape, whatever the month. */
function expectWellFormed(weeks: CalendarCell[][], calendar?: HijriCalendar): void {
  expect(weeks.length).toBeGreaterThanOrEqual(4)
  expect(weeks.length).toBeLessThanOrEqual(6)
  const all = cells(weeks)
  for (const week of weeks) expect(week).toHaveLength(7)
  for (const [index, cell] of all.entries()) {
    // Local midnight of the day, or the first instant of a day that has no midnight.
    expect(cell.date.getTime()).toBe(day(...ymd(cell.date)).getTime())
    expect([cell.gregorian.y, cell.gregorian.m, cell.gregorian.d]).toEqual(ymd(cell.date))
    const hijri = toHijri(cell.date, { calendar })
    expect(cell.hijri).toEqual(hijri && { y: hijri.year, m: hijri.month, d: hijri.day })
    if (index) {
      const previous = all[index - 1]!.date
      expect(ymd(cell.date)).toEqual(ymd(new Date(previous.getFullYear(), previous.getMonth(), previous.getDate() + 1)))
    }
  }
  // The days of the month are one unbroken run, with the neighbours before and after it.
  const flags = all.map(cell => (cell.inMonth ? 'x' : '.')).join('')
  expect(flags).toMatch(/^\.{0,6}x{28,31}\.*$/)
}

afterEach(() => {
  vi.useRealTimers()
})

describe('buildMonthGrid: Hijri months in Umm al-Qura', () => {
  it.each([
    { name: 'Ramadan 1446', year: 1446, month: 9, first: [2025, 3, 1], weekday: 6, length: 29 },
    { name: 'Shawwal 1446', year: 1446, month: 10, first: [2025, 3, 30], weekday: 0, length: 30 },
    { name: 'Ramadan 1447', year: 1447, month: 9, first: [2026, 2, 18], weekday: 3, length: 30 },
  ])('lays out $name with the length and first weekday the hijri module reports', ({ year, month, first, weekday, length }) => {
    const weeks = buildMonthGrid({ year, month, calendar: 'hijri', country: 'SA' })
    expectWellFormed(weeks)

    const days = inMonth(weeks)
    // The module's own answers, then the calendar's published dates.
    expect(days).toHaveLength(hijriMonthLength(year, month))
    expect(days).toHaveLength(length)
    expect(days[0]!.date.getTime()).toBe(fromHijri(year, month, 1).getTime())
    expect(ymd(days[0]!.date)).toEqual(first)
    expect(days[0]!.date.getDay()).toBe(fromHijri(year, month, 1).getDay())
    expect(days[0]!.date.getDay()).toBe(weekday)

    for (const [index, cell] of days.entries()) {
      expect(cell.hijri).toEqual({ y: year, m: month, d: index + 1 })
      expect(toHijri(cell.date)).toMatchObject({ year, month, day: index + 1 })
      expect(cell.date.getTime()).toBe(fromHijri(year, month, index + 1).getTime())
    }

    // Saudi weeks start on Sunday, so the first day sits in the column of its weekday.
    expect(weeks[0]!.findIndex(cell => cell.inMonth)).toBe(weekday)
    expect(weeks).toHaveLength(Math.ceil((weekday + length) / 7))
  })

  it('fills the first and last week with the neighbouring Hijri months', () => {
    // Ramadan 1446 runs from Saturday 1 March to Saturday 29 March 2025: with Saudi weeks
    // it ends on the last column, so only the first week borrows days.
    const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA' })
    const all = cells(weeks)
    const shaban = hijriMonthLength(1446, 8)
    expect(weeks).toHaveLength(5)
    expect(all.filter(cell => !cell.inMonth).map(cell => cell.hijri)).toEqual(
      [5, 4, 3, 2, 1, 0].map(back => ({ y: 1446, m: 8, d: shaban - back })),
    )
    expect(ymd(all[0]!.date)).toEqual([2025, 2, 23])
    expect(ymd(all.at(-1)!.date)).toEqual([2025, 3, 29])
    expect(all.at(-1)!.inMonth).toBe(true)

    // A sixth week is the first week of Shawwal.
    const fixed = cells(buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA', fixedWeeks: true }))
    expect(fixed.slice(35).map(cell => [cell.inMonth, cell.hijri])).toEqual(
      [1, 2, 3, 4, 5, 6, 7].map(d => [false, { y: 1446, m: 10, d }]),
    )
    expect(ymd(fixed.at(-1)!.date)).toEqual([2025, 4, 5])

    // Emirati weeks start on Monday: five days of Sha'ban before and one of Shawwal after.
    const monday = cells(buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'AE' }))
    expect(monday.map(cell => (cell.inMonth ? 'x' : '.')).join('')).toBe(`.....${'x'.repeat(29)}.`)
    expect(monday.at(-1)!.hijri).toEqual({ y: 1446, m: 10, d: 1 })
  })

  it('crosses the Hijri new year in the trailing days', () => {
    const weeks = buildMonthGrid({ year: 1446, month: 12, calendar: 'hijri', country: 'SA', fixedWeeks: true })
    expectWellFormed(weeks)
    const after = cells(weeks).filter(cell => !cell.inMonth && cell.date > fromHijri(1446, 12, 1))
    expect(after[0]!.hijri).toEqual({ y: 1447, m: 1, d: 1 })
    expect(after[0]!.date.getTime()).toBe(fromHijri(1447, 1, 1).getTime())
  })

  it('follows the tabular calendars when asked', () => {
    for (const calendar of ['islamic-civil', 'islamic-tbla'] as const) {
      const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', hijriCalendar: calendar, country: 'EG' })
      expectWellFormed(weeks, calendar)
      const days = inMonth(weeks)
      expect(days).toHaveLength(hijriMonthLength(1446, 9, { calendar }))
      expect(days[0]!.date.getTime()).toBe(fromHijri(1446, 9, 1, { calendar }).getTime())
      expect(days.at(-1)!.hijri).toEqual({ y: 1446, m: 9, d: days.length })
    }
  })

  it('agrees with the hijri module for every month of two years', () => {
    for (const year of [1446, 1447]) {
      for (let month = 1; month <= 12; month += 1) {
        const days = inMonth(buildMonthGrid({ year, month, calendar: 'hijri' }))
        expect({ year, month, length: days.length }).toEqual({ year, month, length: hijriMonthLength(year, month) })
        expect(days[0]!.date.getTime()).toBe(fromHijri(year, month, 1).getTime())
        expect(toHijri(days.at(-1)!.date)).toMatchObject({ year, month, day: days.length })
      }
    }
  })

  it('refuses a Hijri month the calendar cannot represent', () => {
    expect(() => buildMonthGrid({ year: 1601, month: 1, calendar: 'hijri' })).toThrow(RangeError)
    expect(() => buildMonthGrid({ year: 1299, month: 12, calendar: 'hijri' })).toThrow(/1300 to 1600/)
    expect(() => buildMonthGrid({ year: 0, month: 1, calendar: 'hijri', hijriCalendar: 'islamic-civil' })).toThrow(RangeError)
    // The tabular calendars have no such limit.
    expect(inMonth(buildMonthGrid({ year: 1601, month: 1, calendar: 'hijri', hijriCalendar: 'islamic-civil' }))).toHaveLength(30)
    expect(() => buildMonthGrid({
      year: 1446,
      month: 9,
      calendar: 'hijri',
      hijriCalendar: 'persian' as HijriCalendar,
    })).toThrow(/Unknown Hijri calendar/)
  })
})

describe('buildMonthGrid: Gregorian months', () => {
  it.each([
    { year: 2024, length: 29, why: 'a leap year' },
    { year: 2025, length: 28, why: 'a common year' },
    { year: 2000, length: 29, why: 'a century divisible by 400' },
    { year: 2100, length: 28, why: 'a century that is not' },
  ])('gives February $year $length days: $why', ({ year, length }) => {
    const weeks = buildMonthGrid({ year, month: 2, calendar: 'gregory', country: 'US' })
    expectWellFormed(weeks)
    const days = inMonth(weeks)
    expect(days).toHaveLength(length)
    expect(days.map(cell => cell.gregorian)).toEqual(
      Array.from({ length }, (_, index) => ({ y: year, m: 2, d: index + 1 })),
    )
    expect(days[0]!.date.getTime()).toBe(day(year, 2, 1).getTime())
    expect(ymd(days.at(-1)!.date)).toEqual([year, 2, length])
  })

  it('needs four weeks for a February that starts on the first column, and six with fixedWeeks', () => {
    // 1 February 2026 is a Sunday.
    const four = buildMonthGrid({ year: 2026, month: 2, calendar: 'gregory', firstDayOfWeek: 0 })
    expect(four).toHaveLength(4)
    expect(cells(four).every(cell => cell.inMonth)).toBe(true)

    const six = buildMonthGrid({ year: 2026, month: 2, calendar: 'gregory', firstDayOfWeek: 0, fixedWeeks: true })
    expect(six).toHaveLength(6)
    expectWellFormed(six)
    expect(cells(six).slice(0, 28)).toEqual(cells(four))
    expect(cells(six).slice(28).map(cell => [cell.inMonth, cell.gregorian.m, cell.gregorian.d])).toEqual(
      Array.from({ length: 14 }, (_, index) => [false, 3, index + 1]),
    )
  })

  it('always returns six weeks with fixedWeeks and only the weeks a month needs without it', () => {
    for (let month = 1; month <= 12; month += 1) {
      for (const calendar of ['gregory', 'hijri'] as const) {
        const year = calendar === 'hijri' ? 1446 : 2025
        const natural = buildMonthGrid({ year, month, calendar, country: 'SA' })
        const fixed = buildMonthGrid({ year, month, calendar, country: 'SA', fixedWeeks: true })
        expect(fixed).toHaveLength(6)
        expect(cells(fixed)).toHaveLength(42)
        expect(fixed.slice(0, natural.length)).toEqual(natural)
        // A natural grid never ends with a week that is entirely outside the month.
        expect(natural.at(-1)!.some(cell => cell.inMonth)).toBe(true)
        expect(natural[0]!.some(cell => cell.inMonth)).toBe(true)
        expect(inMonth(fixed)).toEqual(inMonth(natural))
      }
    }
    // August 2025 starts on a Friday: with Saudi weeks it needs all six.
    expect(buildMonthGrid({ year: 2025, month: 8, calendar: 'gregory', country: 'SA' })).toHaveLength(6)
  })

  it('carries the Hijri date of every Gregorian day across three Hijri months', () => {
    // March 2025 with six weeks runs from Sha'ban through Ramadan into Shawwal 1446.
    const weeks = buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'SA', fixedWeeks: true })
    expectWellFormed(weeks)
    expect(new Set(cells(weeks).map(cell => cell.hijri!.m))).toEqual(new Set([8, 9, 10]))
    expect(inMonth(weeks)[0]!.hijri).toEqual({ y: 1446, m: 9, d: 1 })
    expect(inMonth(weeks)[29]!.hijri).toEqual({ y: 1446, m: 10, d: 1 })
  })

  it('leaves hijri null where the Hijri calendar has no date', () => {
    const old = buildMonthGrid({ year: 1850, month: 1, calendar: 'gregory' })
    expect(cells(old).every(cell => cell.hijri === null)).toBe(true)
    expect(cells(old).every(cell => toHijri(cell.date) === null)).toBe(true)

    const civil = buildMonthGrid({ year: 1850, month: 1, calendar: 'gregory', hijriCalendar: 'islamic-civil' })
    expectWellFormed(civil, 'islamic-civil')
    expect(cells(civil).every(cell => cell.hijri !== null)).toBe(true)

    // Umm al-Qura data begins on 1 Muharram 1300, inside this month.
    const start = fromHijri(1300, 1, 1)
    const edge = buildMonthGrid({ year: start.getFullYear(), month: start.getMonth() + 1, calendar: 'gregory', fixedWeeks: true })
    expectWellFormed(edge)
    for (const cell of cells(edge)) expect(cell.hijri === null).toBe(cell.date < start)
    expect(cells(edge).find(cell => cell.hijri)!.hijri).toEqual({ y: 1300, m: 1, d: 1 })

    // And ends with the last day of 1600.
    const end = fromHijri(1600, 12, hijriMonthLength(1600, 12))
    const last = buildMonthGrid({ year: end.getFullYear(), month: end.getMonth() + 1, calendar: 'gregory', fixedWeeks: true })
    expectWellFormed(last)
    for (const cell of cells(last)) expect(cell.hijri === null).toBe(cell.date > end)
  })

  it('handles the first century without reading the year as 19xx', () => {
    const weeks = buildMonthGrid({ year: 50, month: 2, calendar: 'gregory', hijriCalendar: 'islamic-civil' })
    const days = inMonth(weeks)
    expect(days).toHaveLength(28)
    expect(days[0]!.gregorian).toEqual({ y: 50, m: 2, d: 1 })
    expect(days[0]!.date.getFullYear()).toBe(50)
    expect(cells(weeks).every(cell => cell.hijri === null)).toBe(true)
  })

  it('rejects impossible months, years and calendars', () => {
    for (const month of [0, 13, 1.5, Number.NaN]) {
      expect(() => buildMonthGrid({ year: 2025, month, calendar: 'gregory' })).toThrow(RangeError)
      expect(() => buildMonthGrid({ year: 1446, month, calendar: 'hijri' })).toThrow(RangeError)
    }
    expect(() => buildMonthGrid({ year: 2025.5, month: 1, calendar: 'gregory' })).toThrow('[vue-rtl-kit] Invalid year: 2025.5.')
    expect(() => buildMonthGrid({ year: 2025, month: 13, calendar: 'gregory' })).toThrow('[vue-rtl-kit] Invalid month: 13.')
    expect(() => buildMonthGrid({ year: 2025, month: 1, calendar: 'persian' as 'gregory' })).toThrow('[vue-rtl-kit] Invalid calendar: persian.')
  })
})

describe('buildMonthGrid: week start and weekend', () => {
  const expected: Record<string, { first: Weekday, weekend: Weekday[] }> = {
    SA: { first: 0, weekend: [5, 6] },
    AE: { first: 1, weekend: [6, 0] },
    EG: { first: 6, weekend: [5, 6] },
    MA: { first: 1, weekend: [6, 0] },
    US: { first: 0, weekend: [6, 0] },
  }

  it.each(Object.keys(expected))('starts the week of %s where the workweek module says', (country) => {
    const { first, weekend } = expected[country]!
    expect(getFirstDayOfWeek(country)).toBe(first)
    expect(getWeekend(country)).toEqual(weekend)

    for (const calendar of ['gregory', 'hijri'] as const) {
      const weeks = buildMonthGrid({ year: calendar === 'hijri' ? 1446 : 2025, month: 9, calendar, country })
      expectWellFormed(weeks)
      for (const week of weeks) {
        expect(week.map(cell => cell.date.getDay())).toEqual([0, 1, 2, 3, 4, 5, 6].map(column => (first + column) % 7))
        for (const cell of week) {
          expect(cell.isWeekend).toBe(getWeekend(country).includes(cell.date.getDay() as Weekday))
          expect(cell.isWeekend).toBe(weekend.includes(cell.date.getDay() as Weekday))
        }
      }
    }
  })

  it('accepts a locale tag for the country and falls back to Monday without one', () => {
    const column = (options: Partial<Parameters<typeof buildMonthGrid>[0]>): number =>
      buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', ...options })[0]![0]!.date.getDay()
    expect(column({ country: 'ar-SA' })).toBe(0)
    expect(column({ country: 'ar-EG' })).toBe(6)
    expect(column({})).toBe(1)
    expect(column({ country: null })).toBe(1)
    expect(column({ country: 'ZZ' })).toBe(getFirstDayOfWeek('ZZ'))
  })

  it('lets firstDayOfWeek override the country while the weekend stays the country\'s', () => {
    for (const first of [0, 1, 2, 3, 4, 5, 6] as const) {
      const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA', firstDayOfWeek: first })
      expectWellFormed(weeks)
      expect(weeks[0]![0]!.date.getDay()).toBe(first)
      expect(cells(weeks).filter(cell => cell.isWeekend).every(cell => [5, 6].includes(cell.date.getDay()))).toBe(true)
      expect(inMonth(weeks)).toHaveLength(29)
    }
    expect(() => buildMonthGrid({ year: 2025, month: 1, calendar: 'gregory', firstDayOfWeek: 7 as Weekday }))
      .toThrow('[vue-rtl-kit] Invalid firstDayOfWeek: 7.')
    expect(() => buildMonthGrid({ year: 2025, month: 1, calendar: 'gregory', firstDayOfWeek: -1 as Weekday })).toThrow(RangeError)
  })

  it('takes custom weekend days', () => {
    const weeks = buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'SA', weekend: [5] })
    expect(cells(weeks).filter(cell => cell.isWeekend).map(cell => cell.date.getDay())).toEqual([5, 5, 5, 5, 5, 5])
    expect(cells(buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', weekend: [] })).some(cell => cell.isWeekend)).toBe(false)
  })
})

describe('buildMonthGrid: today', () => {
  it('marks the device\'s current local day', () => {
    vi.useFakeTimers({ now: new Date(2025, 2, 10, 23, 59, 59) })
    const marked = (): CalendarCell[] => cells(buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri' })).filter(cell => cell.isToday)
    expect(marked().map(cell => cell.gregorian)).toEqual([{ y: 2025, m: 3, d: 10 }])
    expect(marked()[0]!.hijri).toEqual({ y: 1446, m: 9, d: 10 })

    vi.setSystemTime(new Date(2025, 2, 11, 0, 0, 1))
    expect(marked().map(cell => cell.gregorian)).toEqual([{ y: 2025, m: 3, d: 11 }])

    vi.setSystemTime(new Date(2025, 5, 1))
    expect(marked()).toEqual([])
  })

  it('marks the day passed as today, whatever its form', () => {
    const today = (value: Date | number | string): number[] =>
      cells(buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', today: value }))
        .filter(cell => cell.isToday)
        .map(cell => cell.gregorian.d)
    expect(today(new Date(2025, 2, 15, 18, 30))).toEqual([15])
    expect(today(new Date(2025, 2, 15, 18, 30).getTime())).toEqual([15])
    expect(today('2025-03-15')).toEqual([15])
    expect(today(' 2025-03-15 ')).toEqual([15])
    expect(today('not a date')).toEqual([])
    expect(today(Number.NaN)).toEqual([])
  })
})

describe('buildMonthGrid: time zones', () => {
  it('keeps one cell per calendar day where midnight does not exist', () => {
    // Egypt moved its clocks forward at 00:00 on Friday 25 April 2025: that day starts at 01:00.
    inTimeZone('Africa/Cairo', () => {
      const weeks = buildMonthGrid({ year: 2025, month: 4, calendar: 'gregory', country: 'EG' })
      expectWellFormed(weeks)
      const days = inMonth(weeks)
      expect(days).toHaveLength(30)
      expect(days.map(cell => cell.date.getDate())).toEqual(Array.from({ length: 30 }, (_, index) => index + 1))
      expect(days[24]!.date.getHours()).toBe(1)
      expect(days[23]!.date.getHours()).toBe(0)

      const shawwal = buildMonthGrid({ year: 1446, month: 10, calendar: 'hijri', country: 'EG' })
      expectWellFormed(shawwal)
      expect(inMonth(shawwal)).toHaveLength(30)
    })
  })

  it.each(['UTC', 'Asia/Riyadh', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'])('lays out the same days in %s', (timeZone) => {
    inTimeZone(timeZone, () => {
      const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA', today: '2025-03-10' })
      expectWellFormed(weeks)
      const days = inMonth(weeks)
      expect(days).toHaveLength(29)
      expect(ymd(days[0]!.date)).toEqual([2025, 3, 1])
      expect(days[0]!.date.getHours()).toBe(0)
      // A date-only string is a local day everywhere, never the previous one.
      expect(cells(weeks).filter(cell => cell.isToday).map(cell => cell.gregorian.d)).toEqual([10])
    })
  })
})

describe('moveFocus: days and weeks', () => {
  const from = day(2025, 3, 12) // a Wednesday
  const base = { calendar: 'gregory' } as const

  it.each<[CalendarGridKey, [number, number, number], [number, number, number]]>([
    ['ArrowLeft', [2025, 3, 11], [2025, 3, 13]],
    ['ArrowRight', [2025, 3, 13], [2025, 3, 11]],
    ['ArrowUp', [2025, 3, 5], [2025, 3, 5]],
    ['ArrowDown', [2025, 3, 19], [2025, 3, 19]],
    ['PageUp', [2025, 2, 12], [2025, 2, 12]],
    ['PageDown', [2025, 4, 12], [2025, 4, 12]],
    ['Shift+PageUp', [2024, 3, 12], [2024, 3, 12]],
    ['Shift+PageDown', [2026, 3, 12], [2026, 3, 12]],
  ])('%s goes to %j in LTR and %j in RTL', (key, ltr, rtl) => {
    expect(ymd(moveFocus(from, key, { ...base, dir: 'ltr' }))).toEqual(ltr)
    expect(ymd(moveFocus(from, key, { ...base, dir: 'rtl' }))).toEqual(rtl)
    // The Hijri calendar changes months and years only: days and weeks are the same.
    if (!key.includes('Page')) {
      expect(ymd(moveFocus(from, key, { calendar: 'hijri', dir: 'ltr' }))).toEqual(ltr)
      expect(ymd(moveFocus(from, key, { calendar: 'hijri', dir: 'rtl' }))).toEqual(rtl)
    }
  })

  it('swaps only Left and Right in RTL', () => {
    for (const calendar of ['gregory', 'hijri'] as const) {
      const options = { calendar, country: 'SA' }
      expect(moveFocus(from, 'ArrowLeft', { ...options, dir: 'rtl' })).toEqual(moveFocus(from, 'ArrowRight', { ...options, dir: 'ltr' }))
      expect(moveFocus(from, 'ArrowRight', { ...options, dir: 'rtl' })).toEqual(moveFocus(from, 'ArrowLeft', { ...options, dir: 'ltr' }))
      for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'Shift+PageUp', 'Shift+PageDown'] as const) {
        expect(moveFocus(from, key, { ...options, dir: 'rtl' })).toEqual(moveFocus(from, key, { ...options, dir: 'ltr' }))
      }
    }
  })

  it('crosses month and year edges a day or a week at a time', () => {
    const rtl: MoveFocusOptions = { dir: 'rtl', calendar: 'hijri' }
    const ltr: MoveFocusOptions = { dir: 'ltr', calendar: 'gregory' }
    // Next day in RTL is Left: 31 December to 1 January, 29 Ramadan to 1 Shawwal.
    expect(ymd(moveFocus(day(2025, 12, 31), 'ArrowLeft', rtl))).toEqual([2026, 1, 1])
    expect(ymd(moveFocus(day(2026, 1, 1), 'ArrowRight', rtl))).toEqual([2025, 12, 31])
    expect(toHijri(moveFocus(fromHijri(1446, 9, 29), 'ArrowLeft', rtl))).toMatchObject({ year: 1446, month: 10, day: 1 })
    expect(toHijri(moveFocus(fromHijri(1447, 1, 1), 'ArrowRight', rtl))).toMatchObject({ year: 1446, month: 12 })
    expect(ymd(moveFocus(day(2025, 12, 31), 'ArrowRight', ltr))).toEqual([2026, 1, 1])
    expect(ymd(moveFocus(day(2024, 3, 1), 'ArrowLeft', ltr))).toEqual([2024, 2, 29])
    expect(ymd(moveFocus(day(2025, 3, 1), 'ArrowLeft', ltr))).toEqual([2025, 2, 28])
    expect(ymd(moveFocus(day(2025, 12, 28), 'ArrowDown', ltr))).toEqual([2026, 1, 4])
    expect(ymd(moveFocus(day(2026, 1, 3), 'ArrowUp', rtl))).toEqual([2025, 12, 27])
  })

  it('goes to the start and end of the week with Home and End', () => {
    // Wednesday 12 March 2025.
    const week = (country: string, dir: 'ltr' | 'rtl'): number[][] => [
      ymd(moveFocus(from, 'Home', { dir, calendar: 'hijri', country })),
      ymd(moveFocus(from, 'End', { dir, calendar: 'hijri', country })),
    ]
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(week('SA', dir)).toEqual([[2025, 3, 9], [2025, 3, 15]]) // Sunday to Saturday
      expect(week('EG', dir)).toEqual([[2025, 3, 8], [2025, 3, 14]]) // Saturday to Friday
      expect(week('AE', dir)).toEqual([[2025, 3, 10], [2025, 3, 16]]) // Monday to Sunday
      expect(week('MA', dir)).toEqual([[2025, 3, 10], [2025, 3, 16]])
      expect(week('US', dir)).toEqual([[2025, 3, 9], [2025, 3, 15]])
    }
    // The same day when focus is already there.
    expect(ymd(moveFocus(day(2025, 3, 9), 'Home', { dir: 'rtl', calendar: 'hijri', country: 'SA' }))).toEqual([2025, 3, 9])
    expect(ymd(moveFocus(day(2025, 3, 15), 'End', { dir: 'rtl', calendar: 'hijri', country: 'SA' }))).toEqual([2025, 3, 15])
    // Across a month edge: Saturday 1 March 2025 belongs to the Saudi week that began on 23 February.
    expect(ymd(moveFocus(day(2025, 3, 1), 'Home', { dir: 'rtl', calendar: 'gregory', country: 'SA' }))).toEqual([2025, 2, 23])
    expect(ymd(moveFocus(day(2025, 12, 29), 'End', { dir: 'ltr', calendar: 'gregory', country: 'AE' }))).toEqual([2026, 1, 4])
    // firstDayOfWeek wins over the country.
    expect(ymd(moveFocus(from, 'Home', { dir: 'rtl', calendar: 'hijri', country: 'SA', firstDayOfWeek: 3 }))).toEqual([2025, 3, 12])
    expect(ymd(moveFocus(from, 'End', { dir: 'rtl', calendar: 'hijri', country: 'SA', firstDayOfWeek: 4 }))).toEqual([2025, 3, 12])
    expect(() => moveFocus(from, 'Home', { dir: 'rtl', calendar: 'hijri', firstDayOfWeek: 9 as Weekday })).toThrow(RangeError)
  })

  it('agrees with the grid: Home and End are the first and last cell of the focused row', () => {
    for (const country of ['SA', 'AE', 'EG', 'MA', 'US']) {
      for (const week of buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country })) {
        for (const cell of week) {
          const options: MoveFocusOptions = { dir: 'rtl', calendar: 'hijri', country }
          expect(moveFocus(cell.date, 'Home', options)).toEqual(week[0]!.date)
          expect(moveFocus(cell.date, 'End', options)).toEqual(week[6]!.date)
        }
      }
    }
  })
})

describe('moveFocus: months and years', () => {
  const gregory: MoveFocusOptions = { dir: 'ltr', calendar: 'gregory' }
  const hijri: MoveFocusOptions = { dir: 'rtl', calendar: 'hijri' }

  it('clamps the day to the length of the Gregorian month', () => {
    expect(ymd(moveFocus(day(2025, 1, 31), 'PageDown', gregory))).toEqual([2025, 2, 28])
    expect(ymd(moveFocus(day(2024, 1, 31), 'PageDown', gregory))).toEqual([2024, 2, 29])
    expect(ymd(moveFocus(day(2025, 3, 31), 'PageUp', gregory))).toEqual([2025, 2, 28])
    expect(ymd(moveFocus(day(2025, 3, 31), 'PageDown', gregory))).toEqual([2025, 4, 30])
    expect(ymd(moveFocus(day(2025, 5, 31), 'PageUp', gregory))).toEqual([2025, 4, 30])
    expect(ymd(moveFocus(day(2025, 7, 31), 'PageDown', gregory))).toEqual([2025, 8, 31])
  })

  it('crosses the Gregorian year edge by month', () => {
    expect(ymd(moveFocus(day(2025, 12, 31), 'PageDown', gregory))).toEqual([2026, 1, 31])
    expect(ymd(moveFocus(day(2025, 12, 15), 'PageDown', gregory))).toEqual([2026, 1, 15])
    expect(ymd(moveFocus(day(2026, 1, 15), 'PageUp', gregory))).toEqual([2025, 12, 15])
    expect(ymd(moveFocus(day(2026, 1, 31), 'PageUp', gregory))).toEqual([2025, 12, 31])
  })

  it('moves a Gregorian year with Shift and clamps 29 February', () => {
    expect(ymd(moveFocus(day(2024, 2, 29), 'Shift+PageDown', gregory))).toEqual([2025, 2, 28])
    expect(ymd(moveFocus(day(2024, 2, 29), 'Shift+PageUp', gregory))).toEqual([2023, 2, 28])
    expect(ymd(moveFocus(day(2020, 2, 29), { key: 'PageDown', shiftKey: true }, gregory)!)).toEqual([2021, 2, 28])
    expect(ymd(moveFocus(day(2023, 2, 28), 'Shift+PageDown', gregory))).toEqual([2024, 2, 28])
    expect(ymd(moveFocus(day(2025, 12, 31), 'Shift+PageDown', gregory))).toEqual([2026, 12, 31])
    expect(ymd(moveFocus(day(2025, 1, 1), 'Shift+PageUp', gregory))).toEqual([2024, 1, 1])
  })

  it('clamps the day to the length of the Hijri month', () => {
    // Shawwal 1446 has 30 days and Dhu al-Qadah 1446 has 29.
    expect(hijriMonthLength(1446, 10)).toBe(30)
    expect(hijriMonthLength(1446, 11)).toBe(29)
    const next = moveFocus(fromHijri(1446, 10, 30), 'PageDown', hijri)
    expect(toHijri(next)).toMatchObject({ year: 1446, month: 11, day: 29 })
    expect(next.getTime()).toBe(fromHijri(1446, 11, 29).getTime())

    // Ramadan 1446 has 29 days, so the 30th of Shawwal goes back to its 29th.
    const previous = moveFocus(fromHijri(1446, 10, 30), 'PageUp', hijri)
    expect(toHijri(previous)).toMatchObject({ year: 1446, month: 9, day: 29 })

    // A day both months have is kept.
    expect(toHijri(moveFocus(fromHijri(1446, 9, 17), 'PageDown', hijri))).toMatchObject({ year: 1446, month: 10, day: 17 })
    expect(toHijri(moveFocus(fromHijri(1446, 9, 17), 'PageUp', hijri))).toMatchObject({ year: 1446, month: 8, day: 17 })
  })

  it('agrees with the hijri module for every month move of two years', () => {
    for (const year of [1446, 1447]) {
      for (let month = 1; month <= 12; month += 1) {
        for (const date of [1, 29, hijriMonthLength(year, month)]) {
          const start = fromHijri(year, month, date)
          const after = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 }
          const before = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }
          expect(moveFocus(start, 'PageDown', hijri).getTime()).toBe(
            fromHijri(after.year, after.month, Math.min(date, hijriMonthLength(after.year, after.month))).getTime(),
          )
          expect(moveFocus(start, 'PageUp', hijri).getTime()).toBe(
            fromHijri(before.year, before.month, Math.min(date, hijriMonthLength(before.year, before.month))).getTime(),
          )
          expect(moveFocus(start, 'Shift+PageDown', hijri).getTime()).toBe(
            fromHijri(year + 1, month, Math.min(date, hijriMonthLength(year + 1, month))).getTime(),
          )
          expect(moveFocus(start, 'Shift+PageUp', hijri).getTime()).toBe(
            fromHijri(year - 1, month, Math.min(date, hijriMonthLength(year - 1, month))).getTime(),
          )
        }
      }
    }
  })

  it('crosses the Hijri year edge by month and by year', () => {
    expect(toHijri(moveFocus(fromHijri(1446, 12, 15), 'PageDown', hijri))).toMatchObject({ year: 1447, month: 1, day: 15 })
    expect(toHijri(moveFocus(fromHijri(1447, 1, 1), 'PageUp', hijri))).toMatchObject({ year: 1446, month: 12, day: 1 })
    expect(toHijri(moveFocus(fromHijri(1446, 9, 1), 'Shift+PageDown', hijri))).toMatchObject({ year: 1447, month: 9, day: 1 })
    expect(toHijri(moveFocus(fromHijri(1447, 9, 1), 'Shift+PageUp', hijri))).toMatchObject({ year: 1446, month: 9, day: 1 })
    // Ramadan 1447 has 30 days and Ramadan 1446 has 29.
    expect(toHijri(moveFocus(fromHijri(1447, 9, 30), 'Shift+PageUp', hijri))).toMatchObject({ year: 1446, month: 9, day: 29 })
    expect(toHijri(moveFocus(fromHijri(1447, 9, 30), { key: 'PageUp', shiftKey: true }, hijri)!)).toMatchObject({ year: 1446, month: 9, day: 29 })
  })

  it('follows the Hijri calendar it is given', () => {
    const civil: MoveFocusOptions = { dir: 'rtl', calendar: 'hijri', hijriCalendar: 'islamic-civil' }
    const start = fromHijri(1446, 9, 30, { calendar: 'islamic-civil' })
    const next = moveFocus(start, 'PageDown', civil)
    expect(toHijri(next, { calendar: 'islamic-civil' })).toMatchObject({ year: 1446, month: 10, day: 29 })
    expect(() => moveFocus(start, 'PageDown', { ...civil, hijriCalendar: 'persian' as HijriCalendar })).toThrow(/Unknown Hijri calendar/)
  })

  it('moves by the Gregorian month where the Hijri calendar ends', () => {
    // Before the first Umm al-Qura month there is nothing Hijri to go to.
    const first = fromHijri(1300, 1, 1)
    const before = moveFocus(first, 'PageUp', hijri)
    expect(ymd(before)).toEqual(ymd(new Date(first.getFullYear(), first.getMonth() - 1, first.getDate())))
    expect(toHijri(before)).toBeNull()
    expect(ymd(moveFocus(first, 'Shift+PageUp', hijri))).toEqual([first.getFullYear() - 1, first.getMonth() + 1, first.getDate()])

    // And a day with no Hijri date moves like a Gregorian one.
    expect(ymd(moveFocus(day(1850, 1, 31), 'PageDown', hijri))).toEqual([1850, 2, 28])
    expect(ymd(moveFocus(day(1850, 1, 31), 'Shift+PageDown', hijri))).toEqual([1851, 1, 31])

    const last = fromHijri(1600, 12, 1)
    expect(ymd(moveFocus(last, 'PageDown', hijri))).toEqual(ymd(new Date(last.getFullYear(), last.getMonth() + 1, last.getDate())))
    // The last month still has its own length, though no Hijri day follows it.
    const length = hijriMonthLength(1600, 12)
    const end = moveFocus(fromHijri(1600, 11, hijriMonthLength(1600, 11)), 'PageDown', hijri)
    expect(toHijri(end)).toMatchObject({ year: 1600, month: 12, day: Math.min(hijriMonthLength(1600, 11), length) })
    expect(toHijri(moveFocus(fromHijri(1599, 12, 30), 'Shift+PageDown', hijri))).toMatchObject({ year: 1600, month: 12, day: length })
    const grid = buildMonthGrid({ year: 1600, month: 12, calendar: 'hijri', fixedWeeks: true })
    expect(inMonth(grid).map(cell => cell.hijri!.d)).toEqual(Array.from({ length }, (_, index) => index + 1))
    expect(cells(grid).filter(cell => !cell.inMonth && cell.date > last).every(cell => cell.hijri === null)).toBe(true)
    // Inside the range the move stays Hijri.
    expect(toHijri(moveFocus(first, 'PageDown', hijri))).toMatchObject({ year: 1300, month: 2, day: 1 })
  })
})

describe('moveFocus: min and max', () => {
  const min = day(2025, 3, 5)
  const max = day(2025, 3, 20)
  const options = (dir: 'ltr' | 'rtl'): MoveFocusOptions => ({ dir, calendar: 'gregory', country: 'SA', min, max })

  it('stops every key at the edge of the range in both directions', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const next = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
      const previous = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
      expect(ymd(moveFocus(max, next, options(dir)))).toEqual([2025, 3, 20])
      expect(ymd(moveFocus(min, previous, options(dir)))).toEqual([2025, 3, 5])
      expect(ymd(moveFocus(max, previous, options(dir)))).toEqual([2025, 3, 19])
      expect(ymd(moveFocus(min, next, options(dir)))).toEqual([2025, 3, 6])
      expect(ymd(moveFocus(day(2025, 3, 16), 'ArrowDown', options(dir)))).toEqual([2025, 3, 20])
      expect(ymd(moveFocus(day(2025, 3, 8), 'ArrowUp', options(dir)))).toEqual([2025, 3, 5])
      // Wednesday 5 March: the Saudi week runs from Sunday 2 to Saturday 8.
      expect(ymd(moveFocus(day(2025, 3, 6), 'Home', options(dir)))).toEqual([2025, 3, 5])
      expect(ymd(moveFocus(day(2025, 3, 6), 'End', options(dir)))).toEqual([2025, 3, 8])
      expect(ymd(moveFocus(day(2025, 3, 18), 'End', options(dir)))).toEqual([2025, 3, 20])
      expect(ymd(moveFocus(day(2025, 3, 12), 'PageDown', options(dir)))).toEqual([2025, 3, 20])
      expect(ymd(moveFocus(day(2025, 3, 12), 'PageUp', options(dir)))).toEqual([2025, 3, 5])
      expect(ymd(moveFocus(day(2025, 3, 12), 'Shift+PageDown', options(dir)))).toEqual([2025, 3, 20])
      expect(ymd(moveFocus(day(2025, 3, 12), 'Shift+PageUp', options(dir)))).toEqual([2025, 3, 5])
    }
  })

  it('respects the range in Hijri months too', () => {
    const range: MoveFocusOptions = { dir: 'rtl', calendar: 'hijri', min: fromHijri(1446, 9, 1), max: fromHijri(1446, 10, 10) }
    expect(toHijri(moveFocus(fromHijri(1446, 9, 20), 'PageDown', range))).toMatchObject({ year: 1446, month: 10, day: 10 })
    expect(toHijri(moveFocus(fromHijri(1446, 9, 5), 'PageDown', range))).toMatchObject({ year: 1446, month: 10, day: 5 })
    expect(toHijri(moveFocus(fromHijri(1446, 9, 20), 'PageUp', range))).toMatchObject({ year: 1446, month: 9, day: 1 })
    expect(toHijri(moveFocus(fromHijri(1446, 9, 1), 'ArrowRight', range))).toMatchObject({ year: 1446, month: 9, day: 1 })
    expect(toHijri(moveFocus(fromHijri(1446, 10, 10), 'ArrowLeft', range))).toMatchObject({ year: 1446, month: 10, day: 10 })
  })

  it('reads the bounds as calendar days, in any accepted form', () => {
    const late = new Date(2025, 2, 20, 23, 59)
    expect(ymd(moveFocus(day(2025, 3, 20), 'ArrowRight', { dir: 'ltr', calendar: 'gregory', max: late }))).toEqual([2025, 3, 20])
    expect(ymd(moveFocus(day(2025, 3, 19), 'ArrowRight', { dir: 'ltr', calendar: 'gregory', max: late }))).toEqual([2025, 3, 20])
    expect(ymd(moveFocus(day(2025, 3, 20), 'ArrowRight', { dir: 'ltr', calendar: 'gregory', max: '2025-03-20' }))).toEqual([2025, 3, 20])
    expect(ymd(moveFocus(day(2025, 3, 5), 'ArrowLeft', { dir: 'ltr', calendar: 'gregory', min: min.getTime() }))).toEqual([2025, 3, 5])
    for (const timeZone of ['America/Los_Angeles', 'Pacific/Kiritimati']) {
      inTimeZone(timeZone, () => {
        const bounds: MoveFocusOptions = { dir: 'ltr', calendar: 'gregory', min: '2025-03-05', max: '2025-03-20' }
        expect(ymd(moveFocus('2025-03-05', 'ArrowLeft', bounds))).toEqual([2025, 3, 5])
        expect(ymd(moveFocus('2025-03-06', 'ArrowLeft', bounds))).toEqual([2025, 3, 5])
        expect(ymd(moveFocus('2025-03-20', 'ArrowRight', bounds))).toEqual([2025, 3, 20])
      })
    }
  })

  it('ignores missing and invalid bounds, and brings a day outside the range back into it', () => {
    const free: MoveFocusOptions = { dir: 'ltr', calendar: 'gregory', min: null, max: undefined }
    expect(ymd(moveFocus(day(2025, 3, 20), 'ArrowRight', free))).toEqual([2025, 3, 21])
    expect(ymd(moveFocus(day(2025, 3, 20), 'ArrowRight', { ...free, max: 'soon' }))).toEqual([2025, 3, 21])
    expect(ymd(moveFocus(day(2025, 3, 20), 'ArrowRight', { ...free, min: Number.NaN }))).toEqual([2025, 3, 21])
    expect(ymd(moveFocus(day(2025, 6, 1), 'ArrowRight', options('ltr')))).toEqual([2025, 3, 20])
    expect(ymd(moveFocus(day(2025, 1, 1), 'ArrowLeft', options('ltr')))).toEqual([2025, 3, 5])
  })
})

describe('moveFocus: keys it leaves alone', () => {
  const options: MoveFocusOptions = { dir: 'rtl', calendar: 'hijri' }
  const from = day(2025, 3, 12)

  const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'] as const
  const SETTINGS: MoveFocusOptions[] = (['ltr', 'rtl'] as const).flatMap(dir =>
    (['gregory', 'hijri'] as const).map(calendar => ({ dir, calendar })))

  it('returns null for an unknown key, as a name and as an event', () => {
    const unknown = [
      'Enter', ' ', 'Tab', 'Escape', 'Backspace', 'Delete', 'F5', 'a', '1', '',
      // Modifier keys on their own.
      'Shift', 'Control', 'Alt', 'Meta',
      // Near misses: other spellings, other cases, the key names of old browsers.
      'ArrowLeftish', 'arrowleft', 'ARROWLEFT', 'pagedown', 'Pagedown', 'home', ' ArrowLeft', 'ArrowLeft ',
      'Left', 'Right', 'Up', 'Down',
      // Prefixes other than the one `Shift+` this function reads.
      'Shift+', 'shift+PageUp', 'Shift+Shift+PageUp', 'Shift+Enter', 'Ctrl+ArrowLeft', 'Alt+PageDown', 'Meta+Home',
      // Names an object lookup would find.
      'constructor', 'toString', '__proto__', 'hasOwnProperty',
    ]
    for (const settings of SETTINGS) {
      for (const key of unknown) {
        expect(moveFocus(from, key, settings), key).toBeNull()
        expect(moveFocus(from, { key }, settings), key).toBeNull()
        expect(moveFocus(from, { key, shiftKey: true }, settings), key).toBeNull()
        expect(moveFocus(from, new KeyboardEvent('keydown', { key }), settings), key).toBeNull()
      }
      // `Shift+PageUp` is a name for this function, not a key a keyboard reports.
      expect(moveFocus(from, { key: 'Shift+PageUp' }, settings)).toBeNull()
      expect(moveFocus(from, { key: 'Shift+PageDown', shiftKey: true }, settings)).toBeNull()
    }
  })

  it('returns null for Shift with an arrow key, Home or End', () => {
    for (const settings of SETTINGS) {
      for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']) {
        expect(moveFocus(from, `Shift+${key}`, settings), key).toBeNull()
        expect(moveFocus(from, { key, shiftKey: true }, settings), key).toBeNull()
        expect(moveFocus(from, new KeyboardEvent('keydown', { key, shiftKey: true }), settings), key).toBeNull()
        // Without Shift the same key moves.
        expect(moveFocus(from, { key, shiftKey: false }, settings), key).toBeInstanceOf(Date)
        expect(moveFocus(from, new KeyboardEvent('keydown', { key }), settings), key).toBeInstanceOf(Date)
      }
      // Shift is for the Page keys only.
      expect(moveFocus(from, { key: 'PageUp', shiftKey: true }, settings)).toBeInstanceOf(Date)
      expect(moveFocus(from, { key: 'PageDown', shiftKey: true }, settings)).toBeInstanceOf(Date)
    }
  })

  it('returns null while Ctrl, Alt or Meta is held, so browser shortcuts keep working', () => {
    const held: KeyboardEventInit[] = [
      { ctrlKey: true },
      { altKey: true },
      { metaKey: true },
      { ctrlKey: true, altKey: true },
      { ctrlKey: true, metaKey: true },
      { altKey: true, metaKey: true },
      { ctrlKey: true, altKey: true, metaKey: true },
    ]
    for (const settings of SETTINGS) {
      for (const key of KEYS) {
        for (const modifiers of held) {
          for (const shiftKey of [false, true]) {
            expect(moveFocus(from, { key, shiftKey, ...modifiers }, settings), key).toBeNull()
            expect(moveFocus(from, new KeyboardEvent('keydown', { key, shiftKey, ...modifiers }), settings), key).toBeNull()
          }
        }
        // The fields are read for what they are worth: `false` and a missing field are the same.
        expect(moveFocus(from, { key, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false }, settings)!.getTime())
          .toBe(moveFocus(from, { key }, settings)!.getTime())
      }
    }
  })

  it('gives the same answer for a key name and for the event of that key, for every key in both directions', () => {
    const starts = [
      day(2025, 3, 12), // 12 Ramadan 1446, mid-month
      day(2025, 3, 29), // 29 Ramadan, the last day
      day(2025, 1, 31), // a day February does not have
      day(2024, 2, 29), // a day 2025 does not have
      day(2025, 6, 26), // 1 Muharram 1447, the first day of the Hijri year
    ]
    const ranges: Pick<MoveFocusOptions, 'min' | 'max' | 'country'>[] = [
      { country: 'SA' },
      { country: 'EG', min: day(2025, 3, 10), max: day(2025, 3, 14) },
    ]
    const time = (date: Date | null): number | null => date && date.getTime()
    let moved = 0
    let ignored = 0
    let mirrored = 0
    for (const settings of SETTINGS) {
      for (const range of ranges) {
        for (const start of starts) {
          for (const key of KEYS) {
            for (const shiftKey of [false, true]) {
              const options = { ...settings, ...range }
              const named = moveFocus(start, shiftKey ? `Shift+${key}` : key, options)
              expect(time(moveFocus(start, { key, shiftKey }, options)), key).toBe(time(named))
              expect(time(moveFocus(start, new KeyboardEvent('keydown', { key, shiftKey }), options)), key).toBe(time(named))

              // Shift moves only with the Page keys; every other combination is left alone by both forms.
              const handled = !shiftKey || key.startsWith('Page')
              expect(named === null, key).toBe(!handled)
              if (handled) moved += 1
              else ignored += 1

              // Left in one direction is Right in the other, and no other key cares.
              const twin = key === 'ArrowLeft' ? 'ArrowRight' : key === 'ArrowRight' ? 'ArrowLeft' : key
              const other = { ...options, dir: settings.dir === 'rtl' ? 'ltr' : 'rtl' } as const
              expect(time(moveFocus(start, { key: twin, shiftKey }, other)), key).toBe(time(named))
              if (twin !== key && !shiftKey) mirrored += 1
            }
          }
        }
      }
    }
    // 4 settings, 2 ranges and 5 starts: 10 of the 16 key and Shift combinations move.
    expect([moved, ignored, mirrored]).toEqual([400, 240, 80])
  }, 20_000)

  it('accepts a KeyboardEvent', () => {
    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft' })
    expect(ymd(moveFocus(from, event, options)!)).toEqual([2025, 3, 13])
    expect(ymd(moveFocus(from, new KeyboardEvent('keydown', { key: 'PageDown', shiftKey: true }), { dir: 'ltr', calendar: 'gregory' })!)).toEqual([2026, 3, 12])
  })

  it('accepts a timestamp or a date string, returns a new Date at local midnight and never mutates its input', () => {
    const input = new Date(2025, 2, 12, 15, 45)
    const before = input.getTime()
    const moved = moveFocus(input, 'ArrowLeft', options)
    expect(input.getTime()).toBe(before)
    expect(moved).not.toBe(input)
    expect([moved.getHours(), moved.getMinutes(), moved.getMilliseconds()]).toEqual([0, 0, 0])
    expect(ymd(moveFocus(before, 'ArrowLeft', options))).toEqual([2025, 3, 13])
    expect(ymd(moveFocus('2025-03-12', 'ArrowLeft', options))).toEqual([2025, 3, 13])
  })

  it('throws for a date it cannot read', () => {
    for (const value of [new Date(Number.NaN), Number.NaN, 'yesterday', null, undefined, {}]) {
      expect(() => moveFocus(value as Date, 'ArrowLeft', options)).toThrow(RangeError)
    }
    expect(() => moveFocus('yesterday', 'ArrowLeft', options)).toThrow('[vue-rtl-kit] Invalid date: yesterday.')
  })

  it('steps over a day without a midnight', () => {
    inTimeZone('Africa/Cairo', () => {
      const ltr: MoveFocusOptions = { dir: 'ltr', calendar: 'gregory' }
      expect(ymd(moveFocus(day(2025, 4, 24), 'ArrowRight', ltr))).toEqual([2025, 4, 25])
      expect(ymd(moveFocus(day(2025, 4, 25), 'ArrowRight', ltr))).toEqual([2025, 4, 26])
      expect(ymd(moveFocus(day(2025, 4, 26), 'ArrowLeft', ltr))).toEqual([2025, 4, 25])
      expect(ymd(moveFocus(day(2025, 4, 18), 'ArrowDown', ltr))).toEqual([2025, 4, 25])
      expect(ymd(moveFocus(day(2025, 3, 25), 'PageDown', ltr))).toEqual([2025, 4, 25])
    })
  })
})

describe('documented results', () => {
  /** The guides are run block by block in `site-guides.spec.ts`; these documents share one shorter example. */
  const DOCUMENTS = ['../README.md', '../site/api.md', '../site/ar/api.md', '../site/public/llms-full.txt']

  it.each(DOCUMENTS)('matches every buildMonthGrid and moveFocus result documented in %s', async (path) => {
    const markdown = await readFile(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
    const documented = [...markdown.matchAll(/^((?:weeks|moveFocus\()\S.*?)\s+\/\/\s+(.+)$/gm)]
    expect(documented).toHaveLength(10)
    expect(markdown).toContain('const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: \'hijri\', country: \'SA\' })')
    expect(markdown).toContain('const from = new Date(2025, 2, 12)')

    const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA' })
    const from = new Date(2025, 2, 12)
    for (const [, expression, expected] of documented) {
      const run = (body: string): unknown => new Function('weeks', 'from', 'moveFocus', `return (${body})`)(weeks, from, moveFocus)
      expect({ expression, value: run(expression!) }).toEqual({ expression, value: run(expected!) })
    }
  })
})
