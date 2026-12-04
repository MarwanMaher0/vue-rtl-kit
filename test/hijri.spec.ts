import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HIJRI_CALENDAR,
  formatHijri,
  fromHijri,
  HIJRI_CALENDARS,
  hijriMonthLength,
  toHijri,
} from '../src/hijri'
import type { HijriCalendar } from '../src/hijri'

function ymd(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function partsOf(date: Date, calendar: HijriCalendar, timeZone = 'UTC') {
  const formatter = new Intl.DateTimeFormat('en-US', {
    calendar,
    numberingSystem: 'latn',
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  })
  const values: Record<string, string> = {}
  for (const part of formatter.formatToParts(date)) values[part.type] = part.value
  return { year: Number(values.year), month: Number(values.month), day: Number(values.day) }
}

/** Month lengths measured independently from the implementation, one scan per calendar. */
function intlMonthLengths(calendar: HijriCalendar): Map<string, number> {
  const lengths = new Map<string, number>()
  const cursor = new Date(Date.UTC(2023, 0, 1))
  let previous = ''
  let count = 0
  for (let index = 0; index < 1_200; index++) {
    const { year, month } = partsOf(cursor, calendar)
    if (year === 1445 || year === 1446) {
      const key = `${year}-${month}`
      if (key === previous) count++
      else {
        if (previous) lengths.set(previous, count)
        previous = key
        count = 1
      }
    }
    else if (previous) {
      lengths.set(previous, count)
      previous = ''
      count = 0
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  if (previous) lengths.set(previous, count)
  return lengths
}

describe('Hijri calendars', () => {
  it('exposes the supported calendars and defaults to Umm al-Qura', () => {
    expect(DEFAULT_HIJRI_CALENDAR).toBe('islamic-umalqura')
    expect(HIJRI_CALENDARS).toEqual(['islamic-umalqura', 'islamic-civil', 'islamic-tbla'])
    expect(() => toHijri(new Date(2024, 2, 11), { calendar: 'gregory' as HijriCalendar }))
      .toThrowError(/Unknown Hijri calendar/)
  })

  it('matches the known Umm al-Qura anchors', () => {
    expect(ymd(fromHijri(1445, 9, 1))).toBe('2024-03-11')
    expect(ymd(fromHijri(1446, 1, 1))).toBe('2024-07-07')
    expect(ymd(fromHijri(1446, 10, 1))).toBe('2025-03-30')

    expect(toHijri(new Date(2024, 2, 11))).toEqual({
      year: 1445,
      month: 9,
      day: 1,
      monthName: 'Ramadan',
      weekday: 'Monday',
    })
    expect(toHijri(new Date(2024, 6, 7))).toMatchObject({ year: 1446, month: 1, day: 1 })
    expect(toHijri(new Date(2025, 2, 30))).toMatchObject({ year: 1446, month: 10, day: 1 })
  })

  it('differs from the civil calendar where Intl differs', () => {
    expect(toHijri(new Date(2024, 2, 11), { calendar: 'islamic-civil' }))
      .toMatchObject({ year: 1445, month: 9, day: 1 })
    expect(toHijri(new Date(2024, 6, 7), { calendar: 'islamic-civil' }))
      .toMatchObject({ year: 1445, month: 12, day: 30 })
    expect(toHijri(new Date(2025, 2, 30), { calendar: 'islamic-civil' }))
      .toMatchObject({ year: 1446, month: 9, day: 30 })

    expect(toHijri(new Date(2024, 2, 11), { calendar: 'islamic-tbla' }))
      .toMatchObject({ year: 1445, month: 9, day: 2 })

    // 1 Muharram 1446 is a day later in the tabular civil calendar here.
    const umalqura = fromHijri(1446, 1, 1)
    const civil = fromHijri(1446, 1, 1, { calendar: 'islamic-civil' })
    expect(civil.getTime() - umalqura.getTime()).toBe(86_400_000)
  })

  it('round-trips every day of 1445 and 1446 AH through Intl', () => {
    const original = process.env.TZ
    process.env.TZ = 'UTC'
    try {
      for (const year of [1445, 1446]) {
        for (let month = 1; month <= 12; month++) {
          const length = hijriMonthLength(year, month)
          for (let day = 1; day <= length; day++) {
            const date = fromHijri(year, month, day)
            expect(date.getHours()).toBe(0)
            expect(date.getMinutes()).toBe(0)
            expect(date.getSeconds()).toBe(0)
            expect(date.getMilliseconds()).toBe(0)
            expect(toHijri(date)).toMatchObject({ year, month, day })
          }
        }
      }
    }
    finally {
      if (original === undefined) delete process.env.TZ
      else process.env.TZ = original
    }
  })

  it('reads month lengths for 1445 and 1446 from Intl', () => {
    for (const calendar of HIJRI_CALENDARS) {
      const expected = intlMonthLengths(calendar)
      for (const year of [1445, 1446]) {
        for (let month = 1; month <= 12; month++) {
          const length = hijriMonthLength(year, month, { calendar })
          expect({ calendar, year, month, length })
            .toEqual({ calendar, year, month, length: expected.get(`${year}-${month}`) })
          expect(length === 29 || length === 30).toBe(true)
        }
      }
    }
  })

  it('returns local midnight in Riyadh and New York', () => {
    const original = process.env.TZ
    try {
      for (const zone of ['Asia/Riyadh', 'America/New_York']) {
        process.env.TZ = zone
        const date = fromHijri(1445, 9, 1)
        expect({ zone, date: ymd(date), hours: date.getHours(), minutes: date.getMinutes() })
          .toEqual({ zone, date: '2024-03-11', hours: 0, minutes: 0 })
        expect(toHijri(date)).toMatchObject({ year: 1445, month: 9, day: 1 })
      }
    }
    finally {
      if (original === undefined) delete process.env.TZ
      else process.env.TZ = original
    }
  })

  it('limits the default Umm al-Qura calendar to 1300 to 1600 AH', () => {
    const first1300 = fromHijri(1300, 1, 1)
    const last1600 = fromHijri(1600, 12, hijriMonthLength(1600, 12))
    const before1300 = new Date(first1300)
    before1300.setDate(before1300.getDate() - 1)
    const after1600 = new Date(last1600)
    after1600.setDate(after1600.getDate() + 1)

    expect(toHijri(before1300)).toBeNull()
    expect(toHijri(new Date(1800, 0, 1))).toBeNull()
    expect(toHijri(first1300)).toMatchObject({ year: 1300, month: 1, day: 1 })
    expect(toHijri(last1600)).toMatchObject({ year: 1600, month: 12 })
    expect(toHijri(after1600)).toBeNull()
    expect(toHijri(new Date(2300, 0, 1))).toBeNull()

    expect(formatHijri(before1300)).toBe('')
    expect(formatHijri(new Date(2300, 0, 1))).toBe('')
    expect(formatHijri(first1300)).not.toBe('')
    expect(formatHijri(last1600)).not.toBe('')
    expect(formatHijri(after1600)).toBe('')

    expect(() => fromHijri(1299, 12, 30)).toThrowError(/1300 to 1600 AH/)
    expect(fromHijri(1300, 1, 1)).toBeInstanceOf(Date)
    expect(fromHijri(1600, 12, hijriMonthLength(1600, 12))).toBeInstanceOf(Date)
    expect(() => fromHijri(1601, 1, 1)).toThrowError(/1300 to 1600 AH/)
    expect(() => fromHijri(5000, 1, 1)).toThrowError(/1300 to 1600 AH/)

    expect(() => hijriMonthLength(1299, 12)).toThrowError(/1300 to 1600 AH/)
    expect([29, 30]).toContain(hijriMonthLength(1300, 1))
    expect([29, 30]).toContain(hijriMonthLength(1600, 12))
    expect(() => hijriMonthLength(1601, 1)).toThrowError(/1300 to 1600 AH/)

    // The tabular calendars have no curated-data limit.
    expect(toHijri(new Date(1800, 0, 1), { calendar: 'islamic-civil' })).not.toBeNull()
    expect(toHijri(new Date(2300, 0, 1), { calendar: 'islamic-tbla' })).not.toBeNull()
    expect(fromHijri(5000, 1, 1, { calendar: 'islamic-civil' })).toBeInstanceOf(Date)
    expect(hijriMonthLength(5000, 1, { calendar: 'islamic-civil' })).toBeGreaterThanOrEqual(29)
    expect(formatHijri(new Date(1800, 0, 1), { calendar: 'islamic-civil', locale: 'en' })).not.toBe('')
  })

  it('throws a clear RangeError for impossible days and unsupported years', () => {
    expect(hijriMonthLength(1445, 8)).toBe(29)
    expect(() => fromHijri(1445, 8, 30)).toThrowError(RangeError)
    expect(() => fromHijri(1445, 8, 30)).toThrowError(/that month has 29 days/)
    expect(() => fromHijri(1445, 8, 30, { calendar: 'islamic-umalqura' }))
      .toThrowError(/islamic-umalqura/)

    expect(() => fromHijri(1445, 13, 1)).toThrowError(/month must be an integer from 1 to 12/)
    expect(() => fromHijri(1445, 1, 31)).toThrowError(/day must be an integer from 1 to 30/)
    expect(() => fromHijri(0, 1, 1)).toThrowError(/year must be an integer/)
    expect(() => fromHijri(1445.5, 1, 1)).toThrowError(/year must be an integer/)
    expect(() => hijriMonthLength(1445, 0)).toThrowError(/month must be an integer/)
    expect(() => hijriMonthLength(999_999, 1)).toThrowError(/1300 to 1600 AH/)
    expect(() => fromHijri(999_999, 1, 1)).toThrowError(RangeError)
  })

  it('returns null for invalid or pre-Hijri dates instead of throwing', () => {
    expect(toHijri('not a date')).toBeNull()
    expect(toHijri(new Date(Number.NaN))).toBeNull()
    expect(toHijri(new Date(600, 0, 1))).toBeNull()
    expect(formatHijri('not a date')).toBe('')
    expect(formatHijri(new Date(Number.NaN))).toBe('')
  })

  it('formats every style in Arabic and English with both digit systems and an era suffix', () => {
    const date = new Date(2024, 2, 11)
    const styles = ['short', 'medium', 'long', 'full'] as const
    for (const style of styles) {
      for (const locale of ['ar', 'en']) {
        for (const numberingSystem of ['arab', 'latn'] as const) {
          const result = formatHijri(date, { locale, style, numberingSystem })
          expect(result, `${locale} ${style} ${numberingSystem}`).not.toBe('')
          expect(/هـ|AH/.test(result), `${locale} ${style} ${numberingSystem}`).toBe(true)
          expect(/[٠-٩]/.test(result), `${locale} ${style} ${numberingSystem} digits`).toBe(numberingSystem === 'arab')
          expect(/[0-9]/.test(result), `${locale} ${style} ${numberingSystem} digits`).toBe(numberingSystem === 'latn')
        }
      }
    }
    expect(formatHijri(date, { locale: 'en', style: 'long' })).toContain('Ramadan')
    expect(formatHijri(date, { locale: 'en', style: 'full' })).toContain('Monday')
    expect(formatHijri(date, { locale: 'ar', style: 'long' })).toContain('رمضان')
    expect(formatHijri(date, { locale: 'en', style: 'medium' })).not.toBe(formatHijri(date, { locale: 'en', style: 'long' }))
  })

  it('accepts Date, timestamp and ISO string inputs', () => {
    const date = new Date(2024, 2, 11)
    expect(toHijri(date.getTime())).toEqual(toHijri(date))
    expect(toHijri(date.toISOString())).toEqual(toHijri(date))
    expect(ymd(fromHijri(1445, 9, 1))).toBe(ymd(date))
  })
})
