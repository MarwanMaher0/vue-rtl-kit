/**
 * Hijri calendar helpers built entirely on `Intl.DateTimeFormat`.
 *
 * No Hijri month table, leap-year rule or arithmetic approximation is written
 * here: every conversion asks the runtime's own ICU data for the calendar it
 * was given. That keeps `islamic-umalqura`, `islamic-civil` and `islamic-tbla`
 * exactly as accurate as the JavaScript engine the application already ships.
 */
import { withNumberingSystem } from './format'
import type { NumberingSystem } from './types'

/** Hijri calendars supported by the helpers. */
export type HijriCalendar = 'islamic-umalqura' | 'islamic-civil' | 'islamic-tbla'

/** The calendar used when none is supplied: Saudi Arabia's Umm al-Qura. */
export const DEFAULT_HIJRI_CALENDAR: HijriCalendar = 'islamic-umalqura'

/** Every calendar {@link toHijri} and {@link fromHijri} understand. */
export const HIJRI_CALENDARS: readonly HijriCalendar[] = [
  'islamic-umalqura',
  'islamic-civil',
  'islamic-tbla',
]

/** A Gregorian value accepted by the Hijri helpers. */
export type HijriDateInput = Date | number | string

/** Options shared by the conversions and the month-length helper. */
export interface HijriOptions {
  /** `'islamic-umalqura'` (default), `'islamic-civil'` or `'islamic-tbla'`. */
  calendar?: HijriCalendar
}

/** A Gregorian date expressed in the requested Hijri calendar. */
export interface HijriParts {
  /** Hijri year, e.g. `1445`. */
  year: number
  /** Hijri month, `1` (Muharram) through `12` (Dhu al-Hijjah). */
  month: number
  /** Day of the Hijri month, `1` through `30`. */
  day: number
  /** English month name, e.g. `'Ramadan'`. */
  monthName: string
  /** English weekday name, matching the Gregorian local day. */
  weekday: string
}

/** Visual styles accepted by {@link formatHijri}. */
export type HijriStyle = 'short' | 'medium' | 'long' | 'full'

/** Options for {@link formatHijri}. */
export interface HijriFormatOptions {
  /** BCP-47 locale tag. Defaults to `'en'`. */
  locale?: string
  /** `'short'`, `'medium'`, `'long'` (default) or `'full'`. */
  style?: HijriStyle
  /** `'latn'` for `0123` or `'arab'` for `٠١٢٣`. Defaults to the locale's digits. */
  numberingSystem?: NumberingSystem
  /** Calendar used for the date. Defaults to {@link DEFAULT_HIJRI_CALENDAR}. */
  calendar?: HijriCalendar
}

const MS_PER_DAY = 86_400_000

/**
 * The ECMAScript `Date` range in whole UTC days. `Date` supports
 * ±8,640,000,000,000,000 ms, so these are the first and last representable
 * day numbers. `fromHijri` searches inside this range with a binary search,
 * which is why it is bounded (about 28 `Intl` calls) and never needs a table.
 */
const MIN_DAY = -100_000_000
const MAX_DAY = 100_000_000

/**
 * The years for which ICU ships curated Umm al-Qura data. Outside this range
 * `Intl` silently extrapolates with an arithmetic approximation, which is not
 * a Saudi calendar date, so the Umm al-Qura helpers refuse to present those
 * values. The tabular `islamic-civil` and `islamic-tbla` calendars have no such
 * data limit and work from year 1 AH to the `Date` limit.
 */
const UMM_AL_QURA_MIN_YEAR = 1300
const UMM_AL_QURA_MAX_YEAR = 1600

function hasUmalquraData(year: number, calendar: HijriCalendar): boolean {
  return calendar !== DEFAULT_HIJRI_CALENDAR
    || (year >= UMM_AL_QURA_MIN_YEAR && year <= UMM_AL_QURA_MAX_YEAR)
}

function assertCalendarYear(year: number, calendar: HijriCalendar): void {
  if (hasUmalquraData(year, calendar)) return
  throw new RangeError(
    `[vue-rtl-kit] The islamic-umalqura calendar supports Hijri years `
    + `${UMM_AL_QURA_MIN_YEAR} to ${UMM_AL_QURA_MAX_YEAR} AH only, got ${year}. `
    + `Use 'islamic-civil' or 'islamic-tbla' for dates outside that range.`,
  )
}

function resolveCalendar(calendar: HijriCalendar | undefined): HijriCalendar {
  if (calendar === undefined) return DEFAULT_HIJRI_CALENDAR
  if (HIJRI_CALENDARS.includes(calendar)) return calendar
  throw new RangeError(
    `[vue-rtl-kit] Unknown Hijri calendar "${String(calendar)}". `
    + `Use ${HIJRI_CALENDARS.map(value => `'${value}'`).join(', ')}.`,
  )
}

function toDate(value: HijriDateInput): Date | null {
  if (value === null || value === undefined) return null
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function numericFormatter(calendar: HijriCalendar, timeZone?: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-US', {
    calendar,
    numberingSystem: 'latn',
    ...(timeZone === undefined ? {} : { timeZone }),
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  })
}

function nameFormatter(calendar: HijriCalendar): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-US', {
    calendar,
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })
}

interface NumericParts {
  year: number
  month: number
  day: number
}

function numericParts(formatter: Intl.DateTimeFormat, date: Date): NumericParts | null {
  const values: Record<string, string> = {}
  for (const part of formatter.formatToParts(date)) values[part.type] = part.value
  const year = Number(values.year)
  const month = Number(values.month)
  const day = Number(values.day)
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  return { year, month, day }
}

function hijriKey(year: number, month: number, day: number): number {
  return year * 10_000 + month * 100 + day
}

function keyForDay(dayNumber: number, formatter: Intl.DateTimeFormat): number {
  const parts = numericParts(formatter, new Date(dayNumber * MS_PER_DAY))
  return parts === null ? Number.NaN : hijriKey(parts.year, parts.month, parts.day)
}

/**
 * First UTC day whose Hijri key is greater than or equal to `targetKey`.
 * Hijri keys increase strictly with time, so a binary search over the whole
 * `Date` range finds a day in at most 28 formatting calls.
 */
function firstDayAtOrAfter(targetKey: number, formatter: Intl.DateTimeFormat): number {
  let low = MIN_DAY
  let high = MAX_DAY
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2)
    if (keyForDay(middle, formatter) < targetKey) low = middle + 1
    else high = middle
  }
  return low
}

function validateYear(year: number): void {
  if (!Number.isInteger(year) || year < 1) {
    throw new RangeError(`[vue-rtl-kit] Hijri year must be an integer of 1 or later, got ${String(year)}.`)
  }
}

function validateMonth(month: number): void {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`[vue-rtl-kit] Hijri month must be an integer from 1 to 12, got ${String(month)}.`)
  }
}

function validateDay(day: number): void {
  if (!Number.isInteger(day) || day < 1 || day > 30) {
    throw new RangeError(`[vue-rtl-kit] Hijri day must be an integer from 1 to 30, got ${String(day)}.`)
  }
}

function monthStartKey(year: number, month: number): number {
  return hijriKey(year, month, 1)
}

function nextMonthStartKey(year: number, month: number): number {
  return month === 12 ? hijriKey(year + 1, 1, 1) : hijriKey(year, month + 1, 1)
}

function dayNumberForYearMonth(
  year: number,
  month: number,
  formatter: Intl.DateTimeFormat,
): { start: number, next: number, length: number } {
  const startKey = monthStartKey(year, month)
  const nextKey = nextMonthStartKey(year, month)
  const start = firstDayAtOrAfter(startKey, formatter)
  const next = firstDayAtOrAfter(nextKey, formatter)
  if (keyForDay(start, formatter) !== startKey) {
    throw new RangeError(
      `[vue-rtl-kit] Hijri year ${year} is outside the range representable by JavaScript dates.`,
    )
  }
  return { start, next, length: next - start }
}

/**
 * Convert a Gregorian date to Hijri parts using `Intl.DateTimeFormat` and the
 * requested calendar. The local calendar day is used, matching the way the
 * rest of the toolkit reads dates. `monthName` and `weekday` are English names
 * so the returned data stays stable; use {@link formatHijri} for localized
 * text.
 *
 * Returns `null` rather than throwing for an invalid date, a date before the
 * Hijri epoch (year 1 AH), or - for the default Umm al-Qura calendar - a date
 * whose Hijri year falls outside the curated 1300 to 1600 AH range. The
 * tabular calendars use the ECMAScript `Date` maximum instead.
 *
 * @example
 * toHijri(new Date(2024, 2, 11)) // { year: 1445, month: 9, day: 1, monthName: 'Ramadan', weekday: 'Monday' }
 * toHijri(new Date(2024, 6, 7), { calendar: 'islamic-civil' }) // 30 Dhu al-Hijjah 1445
 */
export function toHijri(value: HijriDateInput, options: HijriOptions = {}): HijriParts | null {
  const calendar = resolveCalendar(options.calendar)
  const date = toDate(value)
  if (!date) return null
  try {
    const numbers = numericParts(numericFormatter(calendar), date)
    if (!numbers || numbers.year < 1 || numbers.month < 1 || numbers.month > 12 || numbers.day < 1 || numbers.day > 30) {
      return null
    }
    if (!hasUmalquraData(numbers.year, calendar)) return null
    const values: Record<string, string> = {}
    for (const part of nameFormatter(calendar).formatToParts(date)) values[part.type] = part.value
    if (!values.month || !values.weekday) return null
    return {
      year: numbers.year,
      month: numbers.month,
      day: numbers.day,
      monthName: values.month,
      weekday: values.weekday,
    }
  }
  catch (error) {
    if (error instanceof RangeError) return null
    throw error
  }
}

/**
 * Convert a Hijri date to the Gregorian `Date` at local midnight.
 *
 * The Gregorian day is found with a documented bounded binary search over
 * `Intl` output (about 28 `formatToParts` calls), never from a hand-written
 * month table. The month's real length is read from the same calendar, so a
 * day such as 30 in a 29-day month throws a `RangeError` that names the month
 * length.
 *
 * The default `islamic-umalqura` calendar accepts years 1300 to 1600 AH only;
 * outside that range ICU has no Saudi data and silently extrapolates, so this
 * function throws a `RangeError` naming the supported range. The tabular
 * `islamic-civil` and `islamic-tbla` calendars work from year 1 AH to the
 * ECMAScript `Date` limit.
 *
 * @example
 * fromHijri(1445, 9, 1) // 11 March 2024, 00:00 local time
 * fromHijri(1446, 1, 1, { calendar: 'islamic-umalqura' }) // 7 July 2024
 * fromHijri(1445, 8, 30) // throws RangeError: Sha'ban 1445 has 29 days
 * fromHijri(1601, 1, 1) // throws RangeError: Umm al-Qura supports 1300 to 1600 AH
 */
export function fromHijri(year: number, month: number, day: number, options: HijriOptions = {}): Date {
  const calendar = resolveCalendar(options.calendar)
  validateYear(year)
  assertCalendarYear(year, calendar)
  validateMonth(month)
  validateDay(day)
  const formatter = numericFormatter(calendar, 'UTC')
  const target = hijriKey(year, month, day)
  const found = firstDayAtOrAfter(target, formatter)
  if (keyForDay(found, formatter) === target) {
    const gregorian = new Date(found * MS_PER_DAY)
    return new Date(gregorian.getUTCFullYear(), gregorian.getUTCMonth(), gregorian.getUTCDate())
  }

  // The key was skipped. If the month itself exists, report its real length;
  // otherwise the year is beyond the representable range.
  try {
    const { length } = dayNumberForYearMonth(year, month, formatter)
    throw new RangeError(
      `[vue-rtl-kit] Day ${day} does not exist in Hijri month ${month} of year ${year} `
      + `(${calendar}): that month has ${length} days.`,
    )
  }
  catch (error) {
    if (error instanceof RangeError && !error.message.includes('outside the range')) throw error
    throw new RangeError(
      `[vue-rtl-kit] Hijri date ${year}-${month}-${day} is outside the range representable by JavaScript dates.`,
    )
  }
}

/**
 * Length of a Hijri month in days, `29` or `30`, read from the runtime's
 * `Intl` data for the requested calendar. The search uses the same bounded
 * day lookup as {@link fromHijri}; no arithmetic month table is involved.
 *
 * For the default `islamic-umalqura` calendar the year must be within 1300 to
 * 1600 AH, the range that has curated Saudi data; outside it this function
 * throws `RangeError`. The tabular calendars work from year 1 AH to the
 * ECMAScript `Date` limit.
 *
 * @example
 * hijriMonthLength(1445, 9) // 30 (Ramadan 1445)
 * hijriMonthLength(1445, 9, { calendar: 'islamic-civil' }) // 30
 * hijriMonthLength(1601, 1) // throws RangeError: Umm al-Qura supports 1300 to 1600 AH
 */
export function hijriMonthLength(year: number, month: number, options: HijriOptions = {}): number {
  const calendar = resolveCalendar(options.calendar)
  validateYear(year)
  assertCalendarYear(year, calendar)
  validateMonth(month)
  return dayNumberForYearMonth(year, month, numericFormatter(calendar, 'UTC')).length
}

function hijriDateTimeFormatter(
  locale: string,
  numberingSystem: NumberingSystem | undefined,
  calendar: HijriCalendar,
  style: HijriStyle,
): Intl.DateTimeFormat | null {
  const base = locale.replace(/_/g, '-')
  for (const candidate of [base, base.split('-')[0]!, 'en']) {
    try {
      return new Intl.DateTimeFormat(withNumberingSystem(candidate, numberingSystem), {
        calendar,
        dateStyle: style,
      })
    }
    catch {
      continue
    }
  }
  return null
}

/**
 * Format a Gregorian date in a Hijri calendar with `Intl`'s `dateStyle`, so
 * the month name, order, comma and era suffix are the locale's own. The four
 * styles match `Intl`:
 *
 * - `short`: `9/1/1445 AH` / `١/٩/١٤٤٥ هـ`
 * - `medium`: `Ram. 1, 1445 AH` / `١ رمضان ١٤٤٥ هـ`
 * - `long`: `Ramadan 1, 1445 AH` / `١ رمضان ١٤٤٥ هـ`
 * - `full`: `Monday, Ramadan 1, 1445 AH` / `الاثنين، ١ رمضان ١٤٤٥ هـ`
 *
 * Reuses the existing `withNumberingSystem` locale extension and the same
 * locale fallback as the other formatters: the full tag, then its language
 * subtag, then English. An invalid date returns `''`. For the default
 * `islamic-umalqura` calendar, a date whose Hijri year is outside 1300 to
 * 1600 AH also returns `''` rather than formatting ICU's arithmetic estimate.
 *
 * @example
 * formatHijri(new Date(2024, 2, 11), { locale: 'ar', style: 'long' }) // '١ رمضان ١٤٤٥ هـ'
 * formatHijri(new Date(2024, 2, 11), { locale: 'en', numberingSystem: 'arab' })
 */
export function formatHijri(value: HijriDateInput, options: HijriFormatOptions = {}): string {
  const {
    locale = 'en',
    style = 'long',
    numberingSystem,
    calendar = DEFAULT_HIJRI_CALENDAR,
  } = options
  const date = toDate(value)
  if (!date) return ''
  try {
    const resolved = resolveCalendar(calendar)
    if (resolved === DEFAULT_HIJRI_CALENDAR) {
      const numbers = numericParts(numericFormatter(resolved), date)
      if (!numbers || !hasUmalquraData(numbers.year, resolved)) return ''
    }
    const formatter = hijriDateTimeFormatter(locale, numberingSystem, resolved, style)
    return formatter ? formatter.format(date) : ''
  }
  catch (error) {
    if (error instanceof RangeError) return ''
    throw error
  }
}
