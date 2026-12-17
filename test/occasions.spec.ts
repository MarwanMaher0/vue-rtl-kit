import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fromHijri, hijriMonthLength, toHijri } from '../src/hijri'
import type { HijriCalendar } from '../src/hijri'
import * as entry from '../src'
import {
  ISLAMIC_OCCASIONS,
  nextOccasion,
  occasionOn,
  occasionsInYear,
  ramadanInfo,
} from '../src/occasions'
import type { OccasionId, OccasionOptions, OccasionRange } from '../src/occasions'

const CALENDARS: HijriCalendar[] = ['islamic-umalqura', 'islamic-civil', 'islamic-tbla']

/** Local noon of the day `fromHijri` returns, moved by whole calendar days. */
function noon(date: Date, addDays = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + addDays, 12)
}

/** The Gregorian day of a Hijri date, computed by the conversion helper, never typed in. */
function hijriNoon(year: number, month: number, day: number, calendar?: HijriCalendar, addDays = 0): Date {
  return noon(fromHijri(year, month, day, { calendar }), addDays)
}

function ymd(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Whole local calendar days from `a` to `b`. */
function daysBetween(a: Date, b: Date): number {
  return Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()))
    / 86_400_000,
  )
}

function find(list: OccasionRange[], id: OccasionId, hijriYear?: number): OccasionRange {
  const found = list.find(item => item.id === id && (hijriYear === undefined || item.hijriYear === hijriYear))
  if (!found) throw new Error(`Missing ${id} ${hijriYear ?? ''}`)
  return found
}

function keys(list: OccasionRange[]): string[] {
  return list.map(item => `${item.id}@${item.hijriYear}`)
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

/** Deterministic pseudo-random numbers, so a failing case can be replayed. */
function mulberry32(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

describe('ISLAMIC_OCCASIONS', () => {
  it('lists the ten occasions in Hijri date order', () => {
    expect(ISLAMIC_OCCASIONS.map(row => [row.id, row.hijriMonth, row.hijriDay, row.days, row.kind])).toEqual([
      ['hijri-new-year', 1, 1, 1, 'holiday'],
      ['ashura', 1, 10, 1, 'fasting'],
      ['mawlid', 3, 12, 1, 'holiday'],
      ['isra-miraj', 7, 27, 1, 'religious'],
      ['mid-shaaban', 8, 15, 1, 'religious'],
      ['ramadan', 9, 1, 30, 'fasting'],
      ['laylat-al-qadr', 9, 27, 1, 'religious'],
      ['eid-al-fitr', 10, 1, 3, 'holiday'],
      ['arafat', 12, 9, 1, 'holiday'],
      ['eid-al-adha', 12, 10, 4, 'holiday'],
    ])
    const order = ISLAMIC_OCCASIONS.map(row => row.hijriMonth * 100 + row.hijriDay)
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(new Set(ISLAMIC_OCCASIONS.map(row => row.id)).size).toBe(10)
  })

  it('names every occasion in Arabic and English and has exactly the documented fields', () => {
    for (const row of ISLAMIC_OCCASIONS) {
      expect(Object.keys(row).sort()).toEqual(['days', 'hijriDay', 'hijriMonth', 'id', 'kind', 'nameAr', 'nameEn'])
      expect(row.nameAr).toMatch(/^[\u0621-\u064A ]+$/)
      expect(row.nameEn).toMatch(/^[A-Za-z -]+$/)
    }
    expect(ISLAMIC_OCCASIONS.find(row => row.id === 'ramadan')).toMatchObject({ nameAr: 'رمضان', nameEn: 'Ramadan' })
    expect(ISLAMIC_OCCASIONS.find(row => row.id === 'eid-al-adha')).toMatchObject({ nameAr: 'عيد الأضحى', nameEn: 'Eid al-Adha' })
  })

  it('is frozen, so a caller cannot change the dates for everyone', () => {
    expect(Object.isFrozen(ISLAMIC_OCCASIONS)).toBe(true)
    expect(ISLAMIC_OCCASIONS.every(row => Object.isFrozen(row))).toBe(true)
    expect(() => {
      (ISLAMIC_OCCASIONS as unknown as unknown[]).push({})
    }).toThrow(TypeError)
  })

  it('is exported from the package entry with the helpers', () => {
    expect(entry.ISLAMIC_OCCASIONS).toBe(ISLAMIC_OCCASIONS)
    expect(entry.occasionsInYear).toBe(occasionsInYear)
    expect(entry.occasionOn).toBe(occasionOn)
    expect(entry.nextOccasion).toBe(nextOccasion)
    expect(entry.ramadanInfo).toBe(ramadanInfo)
  })
})

describe('occasionsInYear', () => {
  it('pins five occasions of 2025 to the dates fromHijri gives', () => {
    const list = occasionsInYear(2025)
    expect(find(list, 'ramadan').start).toEqual(hijriNoon(1446, 9, 1))
    expect(find(list, 'eid-al-fitr').start).toEqual(hijriNoon(1446, 10, 1))
    expect(find(list, 'arafat').start).toEqual(hijriNoon(1446, 12, 9))
    expect(find(list, 'ashura').start).toEqual(hijriNoon(1447, 1, 10))
    expect(find(list, 'mawlid').start).toEqual(hijriNoon(1447, 3, 12))
    expect(find(list, 'ramadan').hijriYear).toBe(1446)
    expect(find(list, 'ashura').hijriYear).toBe(1447)
  })

  it('places every other occasion on its Hijri date too', () => {
    const list = occasionsInYear(2025)
    expect(find(list, 'isra-miraj').start).toEqual(hijriNoon(1446, 7, 27))
    expect(find(list, 'mid-shaaban').start).toEqual(hijriNoon(1446, 8, 15))
    expect(find(list, 'laylat-al-qadr').start).toEqual(hijriNoon(1446, 9, 27))
    expect(find(list, 'eid-al-adha').start).toEqual(hijriNoon(1446, 12, 10))
    expect(find(list, 'hijri-new-year').start).toEqual(hijriNoon(1447, 1, 1))
    expect(keys(list)).toEqual([
      'isra-miraj@1446', 'mid-shaaban@1446', 'ramadan@1446', 'laylat-al-qadr@1446', 'eid-al-fitr@1446',
      'arafat@1446', 'eid-al-adha@1446', 'hijri-new-year@1447', 'ashura@1447', 'mawlid@1447',
    ])
  })

  it('returns exactly { id, start, end, hijriYear, names } with fresh dates at local noon', () => {
    const [first] = occasionsInYear(2025, { ids: ['eid-al-fitr'] })
    expect(first).toEqual({
      id: 'eid-al-fitr',
      start: hijriNoon(1446, 10, 1),
      end: hijriNoon(1446, 10, 3),
      hijriYear: 1446,
      names: { ar: 'عيد الفطر', en: 'Eid al-Fitr' },
    })
    expect(Object.keys(first!)).toEqual(['id', 'start', 'end', 'hijriYear', 'names'])
    expect([first!.start.getHours(), first!.start.getMinutes(), first!.start.getMilliseconds()]).toEqual([12, 0, 0])

    // Changing a returned date must not change the next result.
    first!.start.setFullYear(1999)
    first!.names.ar = 'x'
    expect(occasionsInYear(2025, { ids: ['eid-al-fitr'] })[0]).toMatchObject({
      start: hijriNoon(1446, 10, 1),
      names: { ar: 'عيد الفطر' },
    })
  })

  it('ends one-day occasions on their start and counts the days of each Eid', () => {
    const list = occasionsInYear(2025)
    for (const id of ['hijri-new-year', 'ashura', 'mawlid', 'isra-miraj', 'mid-shaaban', 'laylat-al-qadr', 'arafat'] as const) {
      const item = find(list, id)
      expect(item.end).toEqual(item.start)
    }
    expect(find(list, 'eid-al-fitr').end).toEqual(hijriNoon(1446, 10, 3))
    expect(find(list, 'eid-al-adha').end).toEqual(hijriNoon(1446, 12, 13))
    expect(daysBetween(find(list, 'arafat').start, find(list, 'eid-al-adha').start)).toBe(1)
  })

  it('covers the whole of Ramadan in a 30-day and in a 29-day month', () => {
    // The two lengths are read from the calendar, then each year is checked against its own.
    expect(hijriMonthLength(1445, 9)).toBe(30)
    expect(hijriMonthLength(1446, 9)).toBe(29)
    for (const [gregorianYear, hijriYear] of [[2024, 1445], [2025, 1446]] as const) {
      const list = occasionsInYear(gregorianYear)
      const ramadan = find(list, 'ramadan', hijriYear)
      const length = hijriMonthLength(hijriYear, 9)
      expect(ramadan.start).toEqual(hijriNoon(hijriYear, 9, 1))
      expect(ramadan.end).toEqual(hijriNoon(hijriYear, 9, length))
      expect(daysBetween(ramadan.start, ramadan.end)).toBe(length - 1)
      // Eid al-Fitr starts the day after the last day of Ramadan, with no gap and no overlap.
      expect(daysBetween(ramadan.end, find(list, 'eid-al-fitr', hijriYear).start)).toBe(1)
    }
  })

  it('handles the tabular calendars, whose months differ from Umm al-Qura', () => {
    for (const calendar of CALENDARS) {
      const list = occasionsInYear(2025, { calendar })
      const ramadan = find(list, 'ramadan', 1446)
      expect(ramadan.start).toEqual(hijriNoon(1446, 9, 1, calendar))
      expect(ramadan.end).toEqual(hijriNoon(1446, 9, hijriMonthLength(1446, 9, { calendar }), calendar))
      expect(find(list, 'eid-al-adha', 1446).start).toEqual(hijriNoon(1446, 12, 10, calendar))
    }
    // Ramadan 1446 has 29 days in Umm al-Qura and 30 in the civil calendar.
    expect(hijriMonthLength(1446, 9, { calendar: 'islamic-civil' })).toBe(30)
    expect(daysBetween(
      find(occasionsInYear(2025, { calendar: 'islamic-civil' }), 'ramadan').start,
      find(occasionsInYear(2025, { calendar: 'islamic-civil' }), 'ramadan').end,
    )).toBe(29)
  })

  it('returns both Hijri new years when Muharram falls near 1 January', () => {
    // 1429 AH and 1430 AH both begin inside 2008.
    const first = fromHijri(1429, 1, 1)
    const second = fromHijri(1430, 1, 1)
    expect([first.getFullYear(), second.getFullYear()]).toEqual([2008, 2008])
    expect(second.getMonth()).toBe(11)

    const newYears = occasionsInYear(2008, { ids: ['hijri-new-year'] })
    expect(keys(newYears)).toEqual(['hijri-new-year@1429', 'hijri-new-year@1430'])
    expect(newYears.map(item => item.start)).toEqual([noon(first), noon(second)])

    // Ashura of 1430 AH is ten days into that Hijri year, which is already January 2009.
    const ashura = occasionsInYear(2009, { ids: ['ashura'] })
    expect(ashura[0]).toMatchObject({ hijriYear: 1430, start: hijriNoon(1430, 1, 10) })
    expect(ashura[0]!.start.getMonth()).toBe(0)
    expect(keys(occasionsInYear(2008, { ids: ['ashura'] }))).toEqual(['ashura@1429'])
  })

  it('finds 1 Muharram exactly at the edge of the year when the offset moves it there', () => {
    // 1 Muharram 1329 is 2 January 1911; two days earlier it is the last day of 1910.
    const calculated = fromHijri(1329, 1, 1)
    expect(ymd(calculated)).toBe('1911-01-02')
    const moved = occasionsInYear(1910, { ids: ['hijri-new-year'], offsetDays: -2 })
    expect(keys(moved)).toEqual(['hijri-new-year@1328', 'hijri-new-year@1329'])
    expect(moved[1]!.start).toEqual(noon(calculated, -2))
    expect(ymd(moved[1]!.start)).toBe('1910-12-31')
    expect(keys(occasionsInYear(1911, { ids: ['hijri-new-year'], offsetDays: -2 }))).toEqual(['hijri-new-year@1330'])
    expect(keys(occasionsInYear(1911, { ids: ['hijri-new-year'] }))).toEqual(['hijri-new-year@1329', 'hijri-new-year@1330'])

    // 1 Muharram 1497 is 30 December 2073; two days later it is the first day of 2074.
    expect(ymd(fromHijri(1497, 1, 1))).toBe('2073-12-30')
    const later = occasionsInYear(2074, { ids: ['hijri-new-year'], offsetDays: 2 })
    expect(later[0]).toMatchObject({ hijriYear: 1497, start: hijriNoon(1497, 1, 1, undefined, 2) })
    expect(ymd(later[0]!.start)).toBe('2074-01-01')
  })

  it('returns two Ramadans for a Gregorian year that holds two', () => {
    const early = fromHijri(1451, 9, 1)
    const late = fromHijri(1452, 9, 1)
    expect([early.getFullYear(), late.getFullYear()]).toEqual([2030, 2030])

    const ramadans = occasionsInYear(2030, { ids: ['ramadan'] })
    expect(keys(ramadans)).toEqual(['ramadan@1451', 'ramadan@1452'])
    expect(ramadans.map(item => item.start)).toEqual([noon(early), noon(late)])

    // The second one runs into January 2031 and is returned whole in both years.
    expect(ramadans[1]!.end.getFullYear()).toBe(2031)
    expect(occasionsInYear(2031, { ids: ['ramadan'] })[0]).toEqual(ramadans[1])
    expect(keys(occasionsInYear(2031, { ids: ['ramadan'] }))).toEqual(['ramadan@1452', 'ramadan@1453'])
    // An ordinary year holds one.
    expect(keys(occasionsInYear(2025, { ids: ['ramadan'] }))).toEqual(['ramadan@1446'])
  })

  it('returns no Ramadan for a year the calendar covers only in part, and [] outside it', () => {
    // Umm al-Qura data starts at 1 Muharram 1300, in November 1882. Ramadan of
    // 1299 AH fell earlier that year and is outside the data.
    expect(fromHijri(1300, 1, 1).getFullYear()).toBe(1882)
    expect(toHijri(new Date(1882, 0, 1))).toBeNull()
    const first = occasionsInYear(1882)
    expect(first.filter(item => item.id === 'ramadan')).toEqual([])
    expect(keys(first)).toEqual(['hijri-new-year@1300', 'ashura@1300'])
    expect(first[0]!.start).toEqual(hijriNoon(1300, 1, 1))

    // The same year in a tabular calendar, which has no such limit, holds a Ramadan.
    expect(keys(occasionsInYear(1882, { calendar: 'islamic-civil', ids: ['ramadan'] }))).toEqual(['ramadan@1299'])

    // 1600 AH ends in 2174.
    expect(toHijri(new Date(2174, 11, 31))).toBeNull()
    const last = occasionsInYear(2174)
    expect(last.every(item => item.hijriYear === 1600)).toBe(true)
    expect(find(last, 'eid-al-adha').start).toEqual(hijriNoon(1600, 12, 10))
    expect(occasionsInYear(2175)).toEqual([])
    expect(occasionsInYear(1881)).toEqual([])
    expect(occasionsInYear(600, { calendar: 'islamic-civil' })).toEqual([])
    expect(keys(occasionsInYear(622, { calendar: 'islamic-civil', ids: ['hijri-new-year'] }))).toEqual(['hijri-new-year@1'])
  })

  it('returns [] for a year that is not an integer and never throws', () => {
    for (const year of [Number.NaN, Infinity, -Infinity, 2025.5, 1e20, -1e20, 0, 50, -400]) {
      expect(occasionsInYear(year)).toEqual([])
    }
    for (const year of ['2025', null, undefined, {}, [], true, new Date(), Symbol('year'), 2025n]) {
      expect(occasionsInYear(year as never)).toEqual([])
    }
  })

  it('falls back to Umm al-Qura for a calendar it does not support', () => {
    const expected = occasionsInYear(2025)
    for (const calendar of ['gregory', 'islamic', 'ISLAMIC-CIVIL', '', 7, null, {}, Symbol('calendar')]) {
      expect(occasionsInYear(2025, { calendar: calendar as never })).toEqual(expected)
    }
    expect(occasionsInYear(2025, { calendar: 'islamic-umalqura' })).toEqual(expected)
    expect(occasionsInYear(2025, null)).toEqual(expected)
    expect(occasionsInYear(2025, undefined)).toEqual(expected)
    expect(occasionsInYear(2025, 'islamic-civil' as never)).toEqual(expected)
  })

  it('rounds offsetDays and clamps it to -2 through 2', () => {
    const at = (offsetDays: unknown) => occasionsInYear(2025, { ids: ['ramadan'], offsetDays: offsetDays as number })[0]!.start
    const calculated = fromHijri(1446, 9, 1)
    for (const offset of [-2, -1, 0, 1, 2]) expect(at(offset)).toEqual(noon(calculated, offset))
    expect(at(3)).toEqual(noon(calculated, 2))
    expect(at(99)).toEqual(noon(calculated, 2))
    expect(at(Infinity)).toEqual(noon(calculated, 2))
    expect(at(-3)).toEqual(noon(calculated, -2))
    expect(at(-Infinity)).toEqual(noon(calculated, -2))
    expect(at(0.6)).toEqual(noon(calculated, 1))
    expect(at(-1.2)).toEqual(noon(calculated, -1))
    expect(at(-0.2)).toEqual(noon(calculated))
    for (const ignored of [Number.NaN, undefined, null, '1', {}, true, Symbol('offset')]) {
      expect(at(ignored)).toEqual(noon(calculated))
    }
  })

  it('filters by ids, ignores unknown ids and keeps date order', () => {
    expect(keys(occasionsInYear(2025, { ids: ['eid-al-adha', 'ramadan', 'eid-al-fitr'] }))).toEqual([
      'ramadan@1446', 'eid-al-fitr@1446', 'eid-al-adha@1446',
    ])
    expect(occasionsInYear(2025, { ids: [] })).toEqual([])
    expect(keys(occasionsInYear(2025, { ids: ['ramadan', 'christmas' as never, 'ramadan'] }))).toEqual(['ramadan@1446'])
    // Anything that is not an array means "no filter".
    expect(occasionsInYear(2025, { ids: 'ramadan' as never })).toHaveLength(10)
    const holidays = ISLAMIC_OCCASIONS.filter(row => row.kind === 'holiday').map(row => row.id)
    expect(keys(occasionsInYear(2025, { ids: holidays }))).toEqual([
      'eid-al-fitr@1446', 'arafat@1446', 'eid-al-adha@1446', 'hijri-new-year@1447', 'mawlid@1447',
    ])
  })

  it('keeps the calendar day at noon where a DST change removes midnight', () => {
    // In Beirut the clock jumps from 00:00 to 01:00 on 30 March 2025, the first
    // day of Eid al-Fitr 1446, so that day has no local midnight.
    withTimeZone('Asia/Beirut', () => {
      const midnight = new Date(2025, 2, 30)
      expect(midnight.getHours()).toBe(1)
      const list = occasionsInYear(2025)
      const eid = find(list, 'eid-al-fitr')
      expect(eid.start).toEqual(hijriNoon(1446, 10, 1))
      expect([ymd(eid.start), eid.start.getHours()]).toEqual(['2025-03-30', 12])
      expect([ymd(eid.end), eid.end.getHours()]).toEqual(['2025-04-01', 12])
      expect(ymd(find(list, 'ramadan').end)).toBe('2025-03-29')
      expect(keys(occasionOn(midnight))).toEqual(['eid-al-fitr@1446'])
      expect(keys(occasionOn(new Date(2025, 2, 29, 23, 59, 59)))).toEqual(['ramadan@1446'])
      expect(nextOccasion(new Date(2025, 2, 29, 23, 59, 59))).toMatchObject({ daysUntil: 1 })
      expect(nextOccasion(new Date(2025, 2, 1), { ids: ['eid-al-fitr'] })).toMatchObject({ daysUntil: 29 })
    })
  })

  it('gives the same calendar days at noon in every time zone', () => {
    const zones = [
      'UTC', 'Africa/Cairo', 'Asia/Riyadh', 'Asia/Beirut', 'America/Santiago', 'America/Havana',
      'America/St_Johns', 'Australia/Lord_Howe', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kathmandu',
    ]
    const describeYear = (year: number) => occasionsInYear(year)
      .map(item => `${item.id}@${item.hijriYear} ${ymd(item.start)} ${ymd(item.end)} ${item.start.getHours()} ${item.end.getHours()}`)
    const expected = withTimeZone('UTC', () => [2024, 2025, 2030].map(describeYear))
    expect(expected.flat().every(line => line.endsWith(' 12 12'))).toBe(true)
    for (const zone of zones) {
      expect({ zone, days: withTimeZone(zone, () => [2024, 2025, 2030].map(describeYear)) }).toEqual({ zone, days: expected })
    }
  })
})

describe('occasionOn', () => {
  const lastTenNight = fromHijri(1446, 9, 27)
  const eidDay = fromHijri(1446, 10, 1)

  it('lists every occasion that covers the day, in table order', () => {
    expect(keys(occasionOn(lastTenNight))).toEqual(['ramadan@1446', 'laylat-al-qadr@1446'])
    expect(occasionOn(lastTenNight)[0]).toEqual(find(occasionsInYear(2025), 'ramadan'))
    expect(occasionOn(eidDay)).toEqual([find(occasionsInYear(2025), 'eid-al-fitr')])
    expect(keys(occasionOn(fromHijri(1446, 12, 9)))).toEqual(['arafat@1446'])
    expect(keys(occasionOn(fromHijri(1447, 1, 1)))).toEqual(['hijri-new-year@1447'])
  })

  it('covers every day of a range and stops the day after', () => {
    for (let day = 1; day <= 3; day++) expect(keys(occasionOn(fromHijri(1446, 10, day)))).toEqual(['eid-al-fitr@1446'])
    expect(occasionOn(fromHijri(1446, 10, 4))).toEqual([])
    for (let day = 10; day <= 13; day++) expect(keys(occasionOn(fromHijri(1446, 12, day)))).toEqual(['eid-al-adha@1446'])
    expect(occasionOn(fromHijri(1446, 12, 14))).toEqual([])
    expect(occasionOn(fromHijri(1446, 12, 8))).toEqual([])
    // The last day of a 29-day Ramadan is Ramadan; the next day is Eid, never a "30 Ramadan".
    expect(keys(occasionOn(fromHijri(1446, 9, 29)))).toEqual(['ramadan@1446'])
    expect(keys(occasionOn(noon(fromHijri(1446, 9, 29), 1)))).toEqual(['eid-al-fitr@1446'])
    expect(keys(occasionOn(fromHijri(1445, 9, 30)))).toEqual(['ramadan@1445'])
  })

  it('reads the local calendar day, whatever the time, from a Date, a timestamp or a string', () => {
    const [y, m, d] = [eidDay.getFullYear(), eidDay.getMonth(), eidDay.getDate()]
    const expected = keys(occasionOn(eidDay))
    expect(keys(occasionOn(new Date(y, m, d, 0, 0, 0, 0)))).toEqual(expected)
    expect(keys(occasionOn(new Date(y, m, d, 23, 59, 59, 999)))).toEqual(expected)
    expect(keys(occasionOn(new Date(y, m, d, 15).getTime()))).toEqual(expected)
    expect(keys(occasionOn(`${ymd(eidDay)}T15:00:00`))).toEqual(expected)
    expect(keys(occasionOn(new Date(y, m, d - 1, 23, 59, 59, 999)))).toEqual(['ramadan@1446'])
  })

  it('does not change the date it is given', () => {
    const date = new Date(eidDay.getFullYear(), eidDay.getMonth(), eidDay.getDate(), 7, 30)
    const before = date.getTime()
    occasionOn(date)
    nextOccasion(date)
    ramadanInfo(date)
    expect(date.getTime()).toBe(before)
  })

  it('returns [] on an ordinary day, for an invalid date and outside the calendar', () => {
    expect(occasionOn(new Date(2025, 7, 15))).toEqual([])
    for (const value of ['not a date', Number.NaN, Infinity, new Date(Number.NaN), null, undefined, {}, [], true, Symbol('date'), 5n]) {
      expect(occasionOn(value as never)).toEqual([])
    }
    expect(occasionOn(new Date(1800, 0, 1))).toEqual([])
    expect(occasionOn(new Date(2300, 0, 1))).toEqual([])
    expect(occasionOn(8.64e15)).toEqual([])
  })

  it('applies offsetDays, ids and the calendar fallback', () => {
    const dayAfter = noon(eidDay, 1)
    expect(occasionOn(dayAfter, { offsetDays: 1 })[0]).toMatchObject({ id: 'eid-al-fitr', start: dayAfter, end: noon(eidDay, 3) })
    // With the month announced a day late, the calculated Eid day is still Ramadan.
    expect(keys(occasionOn(eidDay, { offsetDays: 1 }))).toEqual(['ramadan@1446'])
    expect(keys(occasionOn(noon(eidDay, -1), { offsetDays: -1 }))).toEqual(['eid-al-fitr@1446'])
    expect(keys(occasionOn(lastTenNight, { ids: ['laylat-al-qadr'] }))).toEqual(['laylat-al-qadr@1446'])
    expect(occasionOn(lastTenNight, { ids: ['eid-al-adha'] })).toEqual([])
    expect(occasionOn(eidDay, { calendar: 'nope' as never })).toEqual(occasionOn(eidDay))
    expect(occasionOn(eidDay, null)).toEqual(occasionOn(eidDay))
  })
})

describe('nextOccasion', () => {
  const eidDay = fromHijri(1446, 10, 1)

  it('returns the first occasion to start on or after the day', () => {
    const before = noon(fromHijri(1446, 9, 1), -5)
    expect(nextOccasion(before)).toEqual({ occasion: find(occasionsInYear(2025), 'ramadan'), daysUntil: 5 })
    expect(nextOccasion(noon(eidDay, 3))).toEqual({
      occasion: find(occasionsInYear(2025), 'arafat'),
      daysUntil: daysBetween(eidDay, fromHijri(1446, 12, 9)) - 3,
    })
  })

  it('counts an occasion that starts today unless includeToday is false', () => {
    expect(nextOccasion(eidDay)).toEqual({ occasion: find(occasionsInYear(2025), 'eid-al-fitr'), daysUntil: 0 })
    expect(nextOccasion(eidDay, { includeToday: true })).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 0 })
    expect(nextOccasion(eidDay, { includeToday: undefined })).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 0 })
    expect(nextOccasion(eidDay, { includeToday: false })).toEqual({
      occasion: find(occasionsInYear(2025), 'arafat'),
      daysUntil: daysBetween(eidDay, fromHijri(1446, 12, 9)),
    })
    // The day before, both settings agree.
    expect(nextOccasion(noon(eidDay, -1), { includeToday: false })).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 1 })
  })

  it('skips an occasion that is already running', () => {
    const midRamadan = fromHijri(1446, 9, 15)
    expect(nextOccasion(midRamadan)).toMatchObject({ occasion: { id: 'laylat-al-qadr', hijriYear: 1446 }, daysUntil: 12 })
    // The next Ramadan to start is the one of the following Hijri year.
    expect(nextOccasion(midRamadan, { ids: ['ramadan'] })).toEqual({
      occasion: find(occasionsInYear(2026), 'ramadan'),
      daysUntil: daysBetween(midRamadan, fromHijri(1447, 9, 1)),
    })
    // Day two of Eid: Eid is today's occasion, the next one is Arafat.
    expect(nextOccasion(noon(eidDay, 1))).toMatchObject({ occasion: { id: 'arafat' } })
  })

  it('moves on to the next Hijri year after the last occasion of the year', () => {
    const afterAdha = fromHijri(1446, 12, 20)
    expect(nextOccasion(afterAdha)).toEqual({
      occasion: find(occasionsInYear(2025), 'hijri-new-year'),
      daysUntil: daysBetween(afterAdha, fromHijri(1447, 1, 1)),
    })
    expect(nextOccasion(afterAdha, { ids: ['eid-al-adha', 'mawlid'] })).toMatchObject({ occasion: { id: 'mawlid', hijriYear: 1447 } })
    // The last day of the Hijri year, then the first.
    const lastDay = noon(fromHijri(1447, 1, 1), -1)
    expect(nextOccasion(lastDay)).toMatchObject({ occasion: { id: 'hijri-new-year', hijriYear: 1447 }, daysUntil: 1 })
    expect(nextOccasion(fromHijri(1447, 1, 1), { includeToday: false })).toMatchObject({ occasion: { id: 'ashura' }, daysUntil: 9 })
  })

  it('applies offsetDays to the occasion and to the count', () => {
    const before = noon(fromHijri(1446, 9, 1), -5)
    expect(nextOccasion(before, { offsetDays: 2 })).toMatchObject({ occasion: { id: 'ramadan', start: hijriNoon(1446, 9, 1, undefined, 2) }, daysUntil: 7 })
    expect(nextOccasion(before, { offsetDays: -1 })).toMatchObject({ occasion: { id: 'ramadan' }, daysUntil: 4 })
    expect(nextOccasion(eidDay, { offsetDays: 1 })).toMatchObject({ occasion: { id: 'eid-al-fitr' }, daysUntil: 1 })
    expect(nextOccasion(before, { calendar: 'islamic-civil' })).toMatchObject({
      occasion: { id: 'ramadan', start: hijriNoon(1446, 9, 1, 'islamic-civil') },
    })
  })

  it('returns null for an invalid date, an empty filter and the end of the calendar', () => {
    for (const value of ['x', Number.NaN, new Date(Number.NaN), null, undefined, {}, Symbol('date')]) {
      expect(nextOccasion(value as never)).toBeNull()
    }
    expect(nextOccasion(eidDay, { ids: [] })).toBeNull()
    expect(nextOccasion(eidDay, { ids: ['nothing' as never] })).toBeNull()
    expect(nextOccasion(new Date(1800, 0, 1))).toBeNull()
    // 1600 AH is the last year Umm al-Qura covers: after its last occasion there is no next one.
    expect(nextOccasion(fromHijri(1600, 12, 12))).toBeNull()
    expect(nextOccasion(fromHijri(1600, 12, 9))).toMatchObject({ occasion: { id: 'arafat', hijriYear: 1600 }, daysUntil: 0 })
    expect(nextOccasion(eidDay, null)).toEqual(nextOccasion(eidDay))
  })
})

describe('ramadanInfo', () => {
  it('counts the days of a 30-day Ramadan', () => {
    expect(hijriMonthLength(1445, 9)).toBe(30)
    expect(ramadanInfo(fromHijri(1445, 9, 1))).toEqual({ isRamadan: true, day: 1, daysLeft: 29, isLastTen: false, isEidWindow: false })
    expect(ramadanInfo(fromHijri(1445, 9, 20))).toEqual({ isRamadan: true, day: 20, daysLeft: 10, isLastTen: false, isEidWindow: false })
    expect(ramadanInfo(fromHijri(1445, 9, 21))).toEqual({ isRamadan: true, day: 21, daysLeft: 9, isLastTen: true, isEidWindow: false })
    expect(ramadanInfo(fromHijri(1445, 9, 30))).toEqual({ isRamadan: true, day: 30, daysLeft: 0, isLastTen: true, isEidWindow: false })
  })

  it('counts the days of a 29-day Ramadan', () => {
    expect(hijriMonthLength(1446, 9)).toBe(29)
    expect(ramadanInfo(fromHijri(1446, 9, 1))).toMatchObject({ day: 1, daysLeft: 28 })
    expect(ramadanInfo(fromHijri(1446, 9, 21))).toMatchObject({ day: 21, daysLeft: 8, isLastTen: true })
    expect(ramadanInfo(fromHijri(1446, 9, 29))).toEqual({ isRamadan: true, day: 29, daysLeft: 0, isLastTen: true, isEidWindow: false })
  })

  it('reports the three days of Eid al-Fitr and nothing around Ramadan', () => {
    const outside = { isRamadan: false, day: null, daysLeft: null, isLastTen: false }
    for (let day = 1; day <= 3; day++) {
      expect(ramadanInfo(fromHijri(1446, 10, day))).toEqual({ ...outside, isEidWindow: true })
    }
    expect(ramadanInfo(fromHijri(1446, 10, 4))).toEqual({ ...outside, isEidWindow: false })
    expect(ramadanInfo(noon(fromHijri(1446, 9, 1), -1))).toEqual({ ...outside, isEidWindow: false })
    // Eid al-Adha is not the Eid that ends Ramadan.
    expect(ramadanInfo(fromHijri(1446, 12, 10))).toEqual({ ...outside, isEidWindow: false })
  })

  it('applies offsetDays and the calendar, and ignores ids', () => {
    const lastDay = fromHijri(1446, 9, 29)
    expect(ramadanInfo(lastDay, { offsetDays: 1 })).toMatchObject({ isRamadan: true, day: 28, daysLeft: 1 })
    expect(ramadanInfo(noon(lastDay, 1), { offsetDays: 1 })).toMatchObject({ isRamadan: true, day: 29, daysLeft: 0 })
    expect(ramadanInfo(noon(lastDay, 2), { offsetDays: 1 })).toMatchObject({ isRamadan: false, isEidWindow: true })
    expect(ramadanInfo(lastDay, { offsetDays: -1 })).toMatchObject({ isRamadan: false, isEidWindow: true })
    expect(ramadanInfo(fromHijri(1446, 9, 30, { calendar: 'islamic-civil' }), { calendar: 'islamic-civil' }))
      .toMatchObject({ day: 30, daysLeft: 0 })
    expect(ramadanInfo(lastDay, { ids: [] })).toEqual(ramadanInfo(lastDay))
    expect(ramadanInfo(lastDay, { calendar: 'bad' as never })).toEqual(ramadanInfo(lastDay))
    expect(ramadanInfo(lastDay, null)).toEqual(ramadanInfo(lastDay))
  })

  it('returns null for an invalid date and outside the calendar', () => {
    for (const value of ['x', Number.NaN, new Date(Number.NaN), null, undefined, {}, [], Symbol('date')]) {
      expect(ramadanInfo(value as never)).toBeNull()
    }
    expect(ramadanInfo(new Date(1800, 0, 1))).toBeNull()
    expect(ramadanInfo(new Date(2300, 0, 1))).toBeNull()
  })

  it('agrees with occasionOn on every day of two Hijri years', () => {
    const first = fromHijri(1445, 1, 1)
    const total = daysBetween(first, fromHijri(1447, 1, 1))
    let ramadanDays = 0
    let eidDays = 0
    for (let index = 0; index < total; index++) {
      const date = noon(first, index)
      const info = ramadanInfo(date)!
      const ids = occasionOn(date).map(item => item.id)
      expect({ date: ymd(date), isRamadan: info.isRamadan }).toEqual({ date: ymd(date), isRamadan: ids.includes('ramadan') })
      expect({ date: ymd(date), isEid: info.isEidWindow }).toEqual({ date: ymd(date), isEid: ids.includes('eid-al-fitr') })
      if (info.isRamadan) {
        const ramadan = occasionOn(date, { ids: ['ramadan'] })[0]!
        expect(info.day).toBe(daysBetween(ramadan.start, date) + 1)
        expect(info.daysLeft).toBe(daysBetween(date, ramadan.end))
        expect(info.isLastTen).toBe(info.day! >= 21)
        ramadanDays++
      }
      if (info.isEidWindow) eidDays++
    }
    expect(ramadanDays).toBe(hijriMonthLength(1445, 9) + hijriMonthLength(1446, 9))
    expect(eidDays).toBe(6)
  })
})

describe('occasion properties', () => {
  /** Random Gregorian years inside each calendar's range, with the edges of Umm al-Qura included. */
  function cases(seed: number, count: number): { year: number, calendar: HijriCalendar }[] {
    const random = mulberry32(seed)
    const list: { year: number, calendar: HijriCalendar }[] = [
      { year: 1882, calendar: 'islamic-umalqura' },
      { year: 1883, calendar: 'islamic-umalqura' },
      { year: 2173, calendar: 'islamic-umalqura' },
      { year: 2174, calendar: 'islamic-umalqura' },
      { year: 2008, calendar: 'islamic-umalqura' },
      { year: 2030, calendar: 'islamic-umalqura' },
    ]
    while (list.length < count) {
      const calendar = CALENDARS[Math.floor(random() * CALENDARS.length)]!
      const [low, high] = calendar === 'islamic-umalqura' ? [1884, 2172] : [700, 2600]
      list.push({ year: low + Math.floor(random() * (high - low + 1)), calendar })
    }
    return list
  }

  it('keeps every range inside its Hijri month and inside the requested year', () => {
    const random = mulberry32(20250301)
    for (const { year, calendar } of cases(11, 40)) {
      const offsetDays = Math.floor(random() * 5) - 2
      const label = `${year} ${calendar} ${offsetDays}`
      const list = occasionsInYear(year, { calendar, offsetDays })
      expect(list.length, label).toBeGreaterThan(0)
      for (const item of list) {
        const row = ISLAMIC_OCCASIONS.find(candidate => candidate.id === item.id)!
        // Undo the offset to read the range in the calendar itself.
        const start = toHijri(noon(item.start, -offsetDays), { calendar })!
        const end = toHijri(noon(item.end, -offsetDays), { calendar })!
        const length = hijriMonthLength(item.hijriYear, row.hijriMonth, { calendar })
        expect({ label, id: item.id, year: start.year, month: start.month, day: start.day })
          .toEqual({ label, id: item.id, year: item.hijriYear, month: row.hijriMonth, day: row.hijriDay })
        expect({ label, id: item.id, year: end.year, month: end.month, day: end.day })
          .toEqual({ label, id: item.id, year: item.hijriYear, month: row.hijriMonth, day: Math.min(row.hijriDay + row.days - 1, length) })
        expect(end.day, label).toBeLessThanOrEqual(length)
        expect(daysBetween(item.start, item.end), label).toBe(end.day - start.day)
        expect([item.start.getHours(), item.end.getHours()], label).toEqual([12, 12])
        // At least one day of the range is in the requested Gregorian year.
        expect(item.start.getFullYear(), label).toBeLessThanOrEqual(year)
        expect(item.end.getFullYear(), label).toBeGreaterThanOrEqual(year)
        expect(item.names, label).toEqual({ ar: row.nameAr, en: row.nameEn })
      }
    }
  })

  it('sorts every result by start, with no occasion repeated in a Hijri year', () => {
    const random = mulberry32(7)
    const allIds = ISLAMIC_OCCASIONS.map(row => row.id)
    for (const { year, calendar } of cases(23, 40)) {
      const offsetDays = Math.floor(random() * 5) - 2
      // Half of the cases ask for a random subset in a random order.
      const ids = random() < 0.5 ? undefined : allIds.filter(() => random() < 0.5).sort(() => random() - 0.5)
      const list = occasionsInYear(year, { calendar, offsetDays, ids })
      const label = `${year} ${calendar} ${offsetDays} ${ids?.join(',') ?? 'all'}`
      const starts = list.map(item => item.start.getTime())
      expect(starts, label).toEqual([...starts].sort((a, b) => a - b))
      expect(new Set(keys(list)).size, label).toBe(list.length)
      for (const item of list) {
        expect(item.end.getTime(), label).toBeGreaterThanOrEqual(item.start.getTime())
        if (ids) expect(ids, label).toContain(item.id)
      }
      // A Gregorian year is longer than a Hijri year: each occasion appears once or twice.
      for (const id of ids ?? allIds) {
        const count = list.filter(item => item.id === id).length
        expect(count, `${label} ${id}`).toBeLessThanOrEqual(2)
        if (year > 1883 && year < 2174) expect(count, `${label} ${id}`).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('moves every range by exactly offsetDays', () => {
    for (const { year, calendar } of cases(31, 30)) {
      const base = [year - 1, year, year + 1].flatMap(each => occasionsInYear(each, { calendar }))
      const baseByKey = new Map(base.map(item => [`${item.id}@${item.hijriYear}`, item]))
      const options: OccasionOptions = { calendar }
      for (const offsetDays of [-2, -1, 1, 2]) {
        options.offsetDays = offsetDays
        const moved = occasionsInYear(year, options)
        const label = `${year} ${calendar} ${offsetDays}`
        expect(moved.length, label).toBeGreaterThan(0)
        for (const item of moved) {
          // A move of two days at most brings a range in from the year next door, never from further.
          const original = baseByKey.get(`${item.id}@${item.hijriYear}`)!
          expect(original, `${label} ${item.id}`).toBeDefined()
          expect(item.start, `${label} ${item.id}`).toEqual(noon(original.start, offsetDays))
          expect(item.end, `${label} ${item.id}`).toEqual(noon(original.end, offsetDays))
          expect(daysBetween(original.start, item.start), `${label} ${item.id}`).toBe(offsetDays)
          expect(daysBetween(original.end, item.end), `${label} ${item.id}`).toBe(offsetDays)
        }
        // Nothing is lost: every unmoved range of the year is in the moved year or the one next to it.
        const movedAround = new Set(keys([year - 1, year, year + 1].flatMap(each => occasionsInYear(each, options))))
        for (const item of occasionsInYear(year, { calendar })) {
          expect(movedAround, label).toContain(`${item.id}@${item.hijriYear}`)
        }
      }
    }
  })

  it('makes occasionOn and nextOccasion agree with the year list on random days', () => {
    const random = mulberry32(99)
    for (let index = 0; index < 60; index++) {
      const calendar = CALENDARS[Math.floor(random() * CALENDARS.length)]!
      const offsetDays = Math.floor(random() * 5) - 2
      const year = 1900 + Math.floor(random() * 250)
      const date = new Date(year, Math.floor(random() * 12), 1 + Math.floor(random() * 28), Math.floor(random() * 24))
      const options = { calendar, offsetDays }
      const label = `${ymd(date)} ${calendar} ${offsetDays}`
      const around = [year, year + 1].flatMap(each => occasionsInYear(each, options))
        .filter((item, position, list) => list.findIndex(other => other.id === item.id && other.hijriYear === item.hijriYear) === position)

      const covering = around.filter(item => daysBetween(item.start, date) >= 0 && daysBetween(date, item.end) >= 0)
      expect(occasionOn(date, options), label).toEqual(covering)

      const upcoming = around.filter(item => daysBetween(date, item.start) >= 0)[0]!
      expect(nextOccasion(date, options), label).toEqual({ occasion: upcoming, daysUntil: daysBetween(date, upcoming.start) })
      const later = around.filter(item => daysBetween(date, item.start) >= 1)[0]!
      expect(nextOccasion(date, { ...options, includeToday: false }), label)
        .toEqual({ occasion: later, daysUntil: daysBetween(date, later.start) })
    }
  })
})

/**
 * The guides, the API reference, the README and llms-full.txt show results as
 * `expression // → value` or `expression // value`. Every such line in a
 * block that uses the occasion helpers is run against the real functions.
 */
describe('documented occasion examples', () => {
  // Vitest runs from the repository root.
  const read = (path: string) => readFile(resolve(process.cwd(), path), 'utf8')
  const blocks = (markdown: string, language = 'ts') => [...markdown.matchAll(/```([^\n]*)\n([\s\S]*?)```/g)]
    .filter(match => match[1]!.trim() === language)
    .map(match => match[2]!)
  const headings = (markdown: string) => [...markdown.matchAll(/^(#{1,6})\s+/gm)].map(match => match[1]!.length)
  const names = ['ISLAMIC_OCCASIONS', 'occasionsInYear', 'occasionOn', 'nextOccasion', 'ramadanInfo', 'fromHijri']
  const values = [ISLAMIC_OCCASIONS, occasionsInYear, occasionOn, nextOccasion, ramadanInfo, fromHijri]
  const RESULT = /^(.+?)\s+\/\/\s+(?:→\s+)?(.+)$/

  /** Run a block top to bottom and collect each `expression // value` line. Comment-only lines are prose. */
  function run(code: string): { expression: string, actual: unknown, expected: unknown }[] {
    const body = code
      .split('\n')
      .filter(line => !line.startsWith('import '))
      .map((line) => {
        const match = RESULT.exec(line.trim())
        if (!match || /^(?:\/\/|const |let )/.test(line.trim())) return line
        return `__results.push({ expression: ${JSON.stringify(match[1])}, actual: (${match[1]}), expected: (${match[2]}) })`
      })
      .join('\n')
    return new Function(...names, `const __results = []\n${body}\nreturn __results`)(...values)
  }

  const DOCUMENTS: [path: string, minimum: number][] = [
    ['site/guide/occasions.md', 20],
    ['site/ar/guide/occasions.md', 20],
    ['site/api.md', 6],
    ['site/ar/api.md', 6],
    ['README.md', 6],
    ['site/public/llms-full.txt', 6],
  ]

  it.each(DOCUMENTS)('matches every documented result in %s', async (path, minimum) => {
    const mine = blocks(await read(path)).filter(block => /\b(?:occasionsInYear|occasionOn|nextOccasion|ramadanInfo|ISLAMIC_OCCASIONS)\(|ISLAMIC_OCCASIONS\./.test(block))
    const results = mine.flatMap(run)
    expect(results.length).toBeGreaterThanOrEqual(minimum)
    for (const { expression, actual, expected } of results) {
      expect({ expression, value: actual }).toEqual({ expression, value: expected })
    }
  })

  it('keeps the Arabic guide in the same heading order with the same code blocks', async () => {
    const [english, arabic] = await Promise.all([read('site/guide/occasions.md'), read('site/ar/guide/occasions.md')])
    expect(headings(arabic)).toEqual(headings(english))
    expect(blocks(arabic)).toEqual(blocks(english))
    expect(blocks(arabic, 'vue')).toEqual(blocks(english, 'vue'))
    expect(blocks(english, 'vue')).toHaveLength(1)
  })

  it('shows the whole table in both guides and both API references', async () => {
    for (const path of ['site/guide/occasions.md', 'site/ar/guide/occasions.md', 'site/api.md', 'site/ar/api.md']) {
      const markdown = await read(path)
      for (const row of ISLAMIC_OCCASIONS) {
        const line = markdown.split('\n').find(candidate => candidate.startsWith(`| \`${row.id}\` |`))
        expect(line, `${path} ${row.id}`).toBeDefined()
        const cells = line!.split('|').slice(1, -1).map(cell => cell.trim())
        expect({ path, cells: cells.slice(1) }).toEqual({
          path,
          cells: [String(row.hijriMonth), String(row.hijriDay), String(row.days), row.nameAr, row.nameEn, `\`${row.kind}\``],
        })
      }
    }
  })

  it('says in every document that dates can differ by a day from the local moon sighting', async () => {
    for (const path of ['README.md', 'site/guide/occasions.md', 'site/api.md', 'site/public/llms-full.txt', 'site/public/llms.txt', 'CHANGELOG.md']) {
      expect(/differ by a day from (?:the |a country's )?(?:local |official )?moon sighting/.test(await read(path)), path).toBe(true)
    }
    for (const path of ['README.md', 'site/ar/guide/occasions.md', 'site/ar/api.md', 'site/public/llms-full.txt', 'site/public/llms.txt']) {
      expect(/بيوم[^.\n]*رؤية الهلال|رؤية الهلال[^.\n]*بيوم/.test(await read(path)), path).toBe(true)
    }
  })
})
