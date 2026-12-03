/**
 * Arab-region workweek schedules and time-zone-safe business-day calculations.
 *
 * No Vue imports, no DOM access, no network calls, SSR-safe and tree-shakeable.
 *
 * Covered countries:
 * - `SA` (Saudi Arabia): Friday–Saturday (`[5, 6]`), week starts Sunday (`0`)
 * - `AE` (United Arab Emirates, since Jan 2022): Saturday–Sunday (`[6, 0]`), week starts Monday (`1`)
 * - `EG` (Egypt): Friday–Saturday (`[5, 6]`), week starts Saturday (`6`)
 * - `JO` (Jordan): Friday–Saturday (`[5, 6]`), week starts Saturday (`6`)
 * - `KW` (Kuwait): Friday–Saturday (`[5, 6]`), week starts Saturday (`6`)
 * - `QA` (Qatar): Friday–Saturday (`[5, 6]`), week starts Saturday (`6`)
 * - `BH` (Bahrain): Friday–Saturday (`[5, 6]`), week starts Saturday (`6`)
 * - `OM` (Oman): Friday–Saturday (`[5, 6]`), week starts Saturday (`6`)
 * - `MA` (Morocco): Saturday–Sunday (`[6, 0]`), week starts Monday (`1`)
 * - Fallback (any other or omitted country): Saturday–Sunday (`[6, 0]`), week starts Monday (`1`)
 *
 * Why no built-in Hijri / lunar holiday table is shipped:
 * Eid al-Fitr, Eid al-Adha, Islamic New Year, and Mawlid depend on local
 * crescent-sighting announcements, and actual non-working days (public vs.
 * private sector, bridge days, cabinet extensions) are set by decree each year.
 * Hard-coding tabular Hijri approximations causes silent off-by-one SLA and
 * delivery-date bugs; pass observed dates or ranges via `options.holidays`.
 */

/** ISO 3166-1 alpha-2 codes with built-in Arab-region workweek rules. */
export type WorkweekCountry = 'SA' | 'AE' | 'EG' | 'JO' | 'KW' | 'QA' | 'BH' | 'OM' | 'MA'

/** Day of the week matching `Date.prototype.getDay()`: `0` = Sunday through `6` = Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** Accepted date value: a `Date` instance, a Unix millisecond timestamp, or an ISO 8601 date / date-time string. */
export type DateInput = Date | number | string

/** Inclusive calendar-date range in `'YYYY-MM-DD'` format. */
export interface HolidayRange {
  /** Inclusive start date (`'YYYY-MM-DD'`). */
  start: string
  /** Inclusive end date (`'YYYY-MM-DD'`). */
  end: string
}

/**
 * Application-supplied holiday: an ISO calendar date (`'YYYY-MM-DD'`) or an
 * inclusive `{ start, end }` range of `'YYYY-MM-DD'` dates.
 */
export type HolidayInput = string | HolidayRange

/** Options for {@link getWeekend}. */
export interface WeekendOptions {
  /** Custom weekend days (`0` = Sunday … `6` = Saturday) overriding the country table. */
  weekend?: readonly Weekday[]
}

/** Options for {@link isWeekend}. */
export interface WeekendCheckOptions extends WeekendOptions {
  /** ISO 3166-1 alpha-2 country code (or BCP-47 locale tag with a region subtag, e.g. `'ar-SA'`). */
  country?: WorkweekCountry | (string & {})
  /** IANA time zone (e.g. `'Asia/Riyadh'`) used to resolve the calendar day. Defaults to the runtime zone. */
  timeZone?: string
}

/** Options for {@link isBusinessDay}, {@link addBusinessDays}, {@link nextBusinessDay}, and {@link previousBusinessDay}. */
export interface BusinessDayOptions extends WeekendCheckOptions {
  /** Observed public holidays as `'YYYY-MM-DD'` strings or `{ start, end }` inclusive ranges. */
  holidays?: readonly HolidayInput[]
}

/** Options for {@link businessDaysBetween}. */
export interface BusinessDaysBetweenOptions extends BusinessDayOptions {
  /**
   * When `false` (default), counts over the half-open interval `[start, end)`
   * (start-inclusive, end-exclusive) so `businessDaysBetween(d, addBusinessDays(d, n)) === n`
   * when `d` is a business day. Set `true` for the closed interval `[start, end]`.
   */
  inclusive?: boolean
}

interface LocaleWeekInfo {
  firstDay?: number
}

interface LocaleWithWeekInfo extends Intl.Locale {
  getWeekInfo?: () => LocaleWeekInfo
  weekInfo?: LocaleWeekInfo
}

const DAY_MS = 86_400_000
const SIX_HOURS_MS = 21_600_000
const FRI_SAT = 'SA,EG,JO,KW,QA,BH,OM'
const REGION_RE = /^(?:[a-z]{2,3}(?:[-_][a-z]{4})?[-_])?([a-z]{2})(?:$|[-_])/i
const ISO_RE = /^(.{10})(?:T([01]\d|2[0-3])(?::[0-5]\d){1,2}(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?)?$/
const isInt = Number.isInteger
const fmtCache: Record<string, Intl.DateTimeFormat | undefined> = {}

function fail(): never {
  throw new RangeError('Invalid date')
}

function parseCountry(input?: string | null): string {
  const m = typeof input === 'string' ? REGION_RE.exec(input.trim()) : null
  return m && m[1] ? m[1].toUpperCase() : ''
}

function getFmt(tz?: string): Intl.DateTimeFormat {
  const k = typeof tz === 'string' ? `$${tz}` : '_'
  let f = fmtCache[k]
  if (!f) {
    const m = 'medium'
    f = new Intl.DateTimeFormat('en-US-u-hc-h23', {
      timeZone: tz,
      dateStyle: m,
      timeStyle: m,
    })
    fmtCache[k] = f
  }
  return f
}

function parseIsoDay(value: unknown): number {
  const s = typeof value === 'string' ? value.trim() : ''
  const t = s ? Date.parse(s) : NaN
  return t === t && new Date(t).toISOString().slice(0, 10) === s ? t / DAY_MS : fail()
}

function wallOf(epoch: number, tz?: string): number {
  return Date.parse(`${getFmt(tz).format(epoch)} UTC`) + (((epoch % 1000) + 1000) % 1000)
}

function wallToDate(u: number, tz?: string): Date {
  const fix = (x: number): number => u + x - wallOf(x, tz)
  const t = fix(u)
  const a = fix(t - SIX_HOURS_MS)
  const b = fix(t + SIX_HOURS_MS)
  return new Date(wallOf(a, tz) === u || wallOf(b, tz) !== u ? a : b)
}

function parseDateInput(input: DateInput, tz?: string): readonly [wall: number, epoch?: number] {
  getFmt(tz)
  if (typeof input !== 'string') {
    const t = input instanceof Date || typeof input === 'number' ? +new Date(input) : NaN
    return t === t ? [wallOf(t, tz), t] : fail()
  }
  const s = input.trim().toUpperCase().replace(' ', 'T')
  const m = ISO_RE.exec(s) || fail()
  const day = parseIsoDay(m[1])
  const t = m[3] ? Date.parse(s) : 0
  return !m[2]
    ? [day * DAY_MS]
    : !m[3]
        ? [Date.parse(`${s}Z`)]
        : t === t
          ? [wallOf(t, tz), t]
          : fail()
}

function prep(
  opts?: BusinessDayOptions,
): readonly [dayOf: (d: DateInput) => number, ok: (day: number) => boolean, tz: string | undefined, mask: number] {
  const tz = opts && opts.timeZone
  const ranges: Array<[number, number]> = []
  let mask = 0
  for (const d of getWeekend(opts && opts.country, opts)) mask |= 1 << d
  const h = opts && opts.holidays
  if (h !== undefined) {
    if (!Array.isArray(h)) fail()
    for (const item of h) {
      const s = parseIsoDay(typeof item === 'string' ? item : item && item.start)
      const e = typeof item === 'string' ? s : parseIsoDay(item.end)
      if (e < s) fail()
      ranges.push([s, e])
    }
  }
  return [
    d => Math.floor(parseDateInput(d, tz)[0] / DAY_MS),
    day => !(mask & (1 << (((day % 7) + 11) % 7))) && !ranges.some(r => day >= r[0] && day <= r[1]),
    tz,
    mask,
  ]
}

/**
 * Return the weekend days (`0` = Sunday … `6` = Saturday) for `country`, or a
 * fresh copy of `options.weekend` when provided.
 *
 * Returns `[5, 6]` (Friday–Saturday) for `SA`, `EG`, `JO`, `KW`, `QA`, `BH`,
 * and `OM`, and `[6, 0]` (Saturday–Sunday) for `AE`, `MA`, and any unlisted or
 * omitted country.
 */
export function getWeekend(
  country?: (WorkweekCountry | (string & {})) | null,
  options?: WeekendOptions,
): Weekday[] {
  if (options && options.weekend !== undefined) {
    if (!Array.isArray(options.weekend)) fail()
    const out: Weekday[] = []
    for (const d of options.weekend) {
      if (isInt(d) && d >= 0 && d <= 6) {
        if (!out.includes(d)) out.push(d)
      }
      else {
        fail()
      }
    }
    return out
  }
  const cc = parseCountry(country)
  return cc && FRI_SAT.includes(cc) ? [5, 6] : [6, 0]
}

/**
 * Return the first day of the week (`0` = Sunday, `1` = Monday, `6` = Saturday)
 * for `country`, preferring `Intl.Locale` `getWeekInfo()` / `weekInfo` when the
 * runtime provides it and falling back to the built-in CLDR table (`0` for
 * `SA`; `6` for `EG`, `JO`, `KW`, `QA`, `BH`, `OM`; `1` for `AE`, `MA`, and
 * unlisted or omitted countries).
 */
export function getFirstDayOfWeek(country?: (WorkweekCountry | (string & {})) | null): Weekday {
  const cc = parseCountry(country)
  if (cc) {
    try {
      const loc = new Intl.Locale(`und-${cc}`) as LocaleWithWeekInfo
      const info = loc.getWeekInfo ? loc.getWeekInfo() : loc.weekInfo
      const fd = info && info.firstDay
      if (isInt(fd) && (fd as number) >= 0 && (fd as number) <= 7) {
        return ((fd as number) % 7) as Weekday
      }
    }
    catch {
      // Fall back to static table.
    }
    const idx = FRI_SAT.indexOf(cc)
    if (idx >= 0) return idx ? 6 : 0
  }
  return 1
}

/**
 * Check whether `date` falls on a weekend day for `country` (or `options`).
 *
 * Resolves the calendar day in `options.timeZone` (defaulting to the runtime
 * time zone) so midnight and DST boundaries never shift days.
 */
export function isWeekend(
  date: DateInput,
  countryOrOptions?: (WorkweekCountry | (string & {})) | WeekendCheckOptions | null,
  options?: Omit<WeekendCheckOptions, 'country'>,
): boolean {
  const o: BusinessDayOptions = typeof countryOrOptions === 'object' && countryOrOptions
    ? Object.assign({}, countryOrOptions, { holidays: undefined })
    : Object.assign({ country: countryOrOptions || undefined }, options, { holidays: undefined })
  return !isBusinessDay(date, o)
}

/**
 * Check whether `date` is a business day (neither a weekend day nor an
 * observed holiday in `options.holidays`) in `options.timeZone`.
 */
export function isBusinessDay(date: DateInput, options?: BusinessDayOptions): boolean {
  const [dayOf, ok] = prep(options)
  return ok(dayOf(date))
}

/**
 * Add `n` business days (`> 0`, `< 0`, or `0`) to `date`, skipping weekends
 * and `options.holidays`.
 *
 * Steps calendar days in `options.timeZone` (defaulting to the runtime zone),
 * preserves wall-clock time across DST transitions, never mutates `date`, and
 * always returns a new `Date`.
 */
export function addBusinessDays(date: DateInput, n: number, options?: BusinessDayOptions): Date {
  if (!isInt(n)) fail()
  const [, ok, tz, mask] = prep(options)
  const w = parseDateInput(date, tz)
  if (!n) return w[1] !== undefined ? new Date(w[1]) : wallToDate(w[0], tz)
  if (mask === 127) fail()
  const s = Math.floor(w[0] / DAY_MS)
  let k = s
  let rem = n
  const step = n > 0 ? 1 : -1
  while (rem) {
    if (ok((k += step))) rem -= step
  }
  return wallToDate(w[0] + (k - s) * DAY_MS, tz)
}

/**
 * Count business days between `start` and `end` in `options.timeZone`.
 *
 * By default (`inclusive: false`), evaluates the half-open interval
 * `[start, end)` (start-inclusive, end-exclusive): returns `0` when `start`
 * and `end` fall on the same calendar day and a negative count when `end`
 * precedes `start`. Pass `{ inclusive: true }` to count both endpoints
 * (`[start, end]`, negated when `end` precedes `start`).
 */
export function businessDaysBetween(
  start: DateInput,
  end: DateInput,
  options?: BusinessDaysBetweenOptions,
): number {
  const [dayOf, ok] = prep(options)
  const s = dayOf(start)
  const e = dayOf(end)
  const inc = options && options.inclusive ? 0 : 1
  let count = 0
  for (let d = s < e ? s : e, hi = (s < e ? e : s) - inc; d <= hi; d += 1) {
    if (ok(d)) count += 1
  }
  return s > e && count ? -count : count
}

/**
 * Return a new `Date` on the first business day strictly after `date`,
 * preserving wall-clock time in `options.timeZone`.
 */
export function nextBusinessDay(date: DateInput, options?: BusinessDayOptions): Date {
  return addBusinessDays(date, 1, options)
}

/**
 * Return a new `Date` on the last business day strictly before `date`,
 * preserving wall-clock time in `options.timeZone`.
 */
export function previousBusinessDay(date: DateInput, options?: BusinessDayOptions): Date {
  return addBusinessDays(date, -1, options)
}
