/**
 * Islamic occasions on the Gregorian calendar: Ramadan, the two Eids and the
 * other days an Arabic product shows a banner, a greeting or a closing notice
 * for.
 *
 * The module holds one small table of Hijri dates and no calendar arithmetic
 * of its own. Every Gregorian date comes from `fromHijri`, every Hijri date
 * from `toHijri` and the length of Ramadan from `hijriMonthLength`, so the
 * results are exactly as accurate as the runtime's `Intl` calendar data.
 *
 * Calculated dates can differ by a day from a country's official moon
 * sighting. `offsetDays` moves the whole calendar to match an announcement.
 */
import { fromHijri, hijriMonthLength, toHijri } from './hijri'
import type { HijriCalendar, HijriDateInput, HijriParts } from './hijri'

/** Identifier of a row in {@link ISLAMIC_OCCASIONS}. */
export type OccasionId =
  | 'hijri-new-year'
  | 'ashura'
  | 'mawlid'
  | 'isra-miraj'
  | 'mid-shaaban'
  | 'ramadan'
  | 'laylat-al-qadr'
  | 'eid-al-fitr'
  | 'arafat'
  | 'eid-al-adha'

/**
 * How most Arab countries treat the day: a public `'holiday'`, a `'fasting'`
 * day, or a `'religious'` observance with neither. It is a general label, not
 * a list of legal holidays, which differ by country.
 */
export type OccasionKind = 'religious' | 'holiday' | 'fasting'

/** One occasion as a Hijri month, a first day and a length in days. */
export interface IslamicOccasion {
  readonly id: OccasionId
  /** Hijri month, `1` (Muharram) through `12` (Dhu al-Hijjah). */
  readonly hijriMonth: number
  /** First day of the occasion in that month. */
  readonly hijriDay: number
  /**
   * Length in days. A range never leaves its Hijri month, so the `30` of
   * Ramadan gives 29 days in a 29-day month.
   */
  readonly days: number
  readonly nameAr: string
  readonly nameEn: string
  readonly kind: OccasionKind
}

function occasion(
  id: OccasionId,
  hijriMonth: number,
  hijriDay: number,
  days: number,
  nameAr: string,
  nameEn: string,
  kind: OccasionKind,
): IslamicOccasion {
  return Object.freeze({ id, hijriMonth, hijriDay, days, nameAr, nameEn, kind })
}

/**
 * The occasions the helpers know, in Hijri date order. The table and its rows
 * are frozen.
 */
export const ISLAMIC_OCCASIONS: readonly IslamicOccasion[] = /*#__PURE__*/ Object.freeze([
  /*#__PURE__*/ occasion('hijri-new-year', 1, 1, 1, 'رأس السنة الهجرية', 'Islamic New Year', 'holiday'),
  /*#__PURE__*/ occasion('ashura', 1, 10, 1, 'عاشوراء', 'Ashura', 'fasting'),
  /*#__PURE__*/ occasion('mawlid', 3, 12, 1, 'المولد النبوي', 'Mawlid', 'holiday'),
  /*#__PURE__*/ occasion('isra-miraj', 7, 27, 1, 'الإسراء والمعراج', 'Isra and Miraj', 'religious'),
  /*#__PURE__*/ occasion('mid-shaaban', 8, 15, 1, 'ليلة النصف من شعبان', 'Mid-Shaaban', 'religious'),
  /*#__PURE__*/ occasion('ramadan', 9, 1, 30, 'رمضان', 'Ramadan', 'fasting'),
  /*#__PURE__*/ occasion('laylat-al-qadr', 9, 27, 1, 'ليلة القدر', 'Laylat al-Qadr', 'religious'),
  /*#__PURE__*/ occasion('eid-al-fitr', 10, 1, 3, 'عيد الفطر', 'Eid al-Fitr', 'holiday'),
  /*#__PURE__*/ occasion('arafat', 12, 9, 1, 'يوم عرفة', 'Day of Arafat', 'holiday'),
  /*#__PURE__*/ occasion('eid-al-adha', 12, 10, 4, 'عيد الأضحى', 'Eid al-Adha', 'holiday'),
])

/** Options shared by every occasion helper. */
export interface OccasionOptions {
  /**
   * `'islamic-umalqura'` (default), `'islamic-civil'` or `'islamic-tbla'`.
   * Any other value falls back to the default.
   */
  calendar?: HijriCalendar
  /**
   * Whole days to move every date by, to follow a local moon sighting: `1`
   * when the month was announced a day later than calculated, `-1` when a day
   * earlier. Rounded and clamped to `-2` through `2`. Defaults to `0`.
   */
  offsetDays?: number
  /** Limit the result to these occasions. Unknown ids are ignored. */
  ids?: readonly OccasionId[]
}

/** Options for {@link nextOccasion}. */
export interface NextOccasionOptions extends OccasionOptions {
  /** Count an occasion that starts on the given day. Defaults to `true`. */
  includeToday?: boolean
}

/** Arabic and English names of an occasion. */
export interface OccasionNames {
  ar: string
  en: string
}

/** One occasion in one Hijri year as Gregorian dates. */
export interface OccasionRange {
  id: OccasionId
  /** First day, at local noon. */
  start: Date
  /** Last day, at local noon. Equal to `start` for a one-day occasion. */
  end: Date
  /** The Hijri year the occasion belongs to. */
  hijriYear: number
  names: OccasionNames
}

/** Result of {@link nextOccasion}. */
export interface NextOccasion {
  occasion: OccasionRange
  /** Whole days from the given day to `occasion.start`; `0` when it starts that day. */
  daysUntil: number
}

/** Result of {@link ramadanInfo}. */
export interface RamadanInfo {
  isRamadan: boolean
  /** Day of Ramadan, `1` through `30`; `null` outside Ramadan. */
  day: number | null
  /** Days of Ramadan after this one, `0` on the last day; `null` outside Ramadan. */
  daysLeft: number | null
  /** `true` from 21 Ramadan to the end of the month. */
  isLastTen: boolean
  /** `true` on the days of Eid al-Fitr, 1 to 3 Shawwal. */
  isEidWindow: boolean
}

const MS_PER_DAY = 86_400_000

/** The first entry is the default. */
const CALENDARS: readonly HijriCalendar[] = ['islamic-umalqura', 'islamic-civil', 'islamic-tbla']

/** Hijri years kept by {@link yearSpans}. A screen needs two or three. */
const MAX_CACHED_YEARS = 24

interface Settings {
  calendar: HijriCalendar
  offset: number
  ids: readonly unknown[] | null
}

/** An occasion in one Hijri year as inclusive day numbers. */
interface Entry {
  row: IslamicOccasion
  hijriYear: number
  start: number
  end: number
}

function settingsOf(options: OccasionOptions | null | undefined): Settings {
  const { calendar, offsetDays, ids } = options || {}
  const rounded = typeof offsetDays === 'number' ? Math.round(offsetDays) : 0
  return {
    calendar: CALENDARS.includes(calendar!) ? calendar! : CALENDARS[0]!,
    // `|| 0` turns NaN and -0 into 0.
    offset: Math.max(-2, Math.min(2, rounded)) || 0,
    ids: Array.isArray(ids) ? ids : null,
  }
}

/*
 * Days are counted as whole numbers since 1 January 1970, taken from the
 * local year, month and day. Whole numbers make "the next day" and "n days
 * later" exact in every time zone; a clock time never enters the arithmetic.
 * `setUTCFullYear` is used instead of `Date.UTC` because `Date.UTC` reads the
 * years 0 to 99 as 1900 to 1999.
 */
function dayNumber(year: number, month: number, day: number): number {
  const date = new Date(0)
  date.setUTCFullYear(year, month, day)
  return date.getTime() / MS_PER_DAY
}

function dayNumberOf(date: Date): number {
  return dayNumber(date.getFullYear(), date.getMonth(), date.getDate())
}

/** The local day of a user value, or `null` when it is not a valid date. */
function inputDay(value: HijriDateInput | null | undefined): number | null {
  if (!(value instanceof Date) && typeof value !== 'number' && typeof value !== 'string') return null
  const day = dayNumberOf(value instanceof Date ? value : new Date(value))
  return Number.isNaN(day) ? null : day
}

/**
 * The day as a `Date` at local noon. Noon exists on every day in every zone,
 * so a DST change, which can remove midnight, never moves the date.
 */
function noonOf(day: number): Date {
  const utc = new Date(day * MS_PER_DAY)
  const date = new Date(2000, 0, 1, 12)
  date.setFullYear(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
  return date
}

/** Hijri date of a day in the calendar moved by `offsetDays`. */
function hijriOn(day: number, settings: Settings): HijriParts | null {
  try {
    return toHijri(noonOf(day - settings.offset), settings)
  }
  catch {
    return null
  }
}

const spanCache = /*#__PURE__*/ new Map<string, readonly number[] | null>()

/**
 * First and last day number of every table row in one Hijri year, before
 * `offsetDays`: `[start0, end0, start1, end1, ...]`. `null` when the calendar
 * cannot represent the year.
 *
 * `fromHijri` searches `Intl` output and costs close to a millisecond, so the
 * result is kept for the last {@link MAX_CACHED_YEARS} years. It holds day
 * numbers only, which do not depend on the time zone.
 */
function yearSpans(hijriYear: number, calendar: HijriCalendar): readonly number[] | null {
  const key = `${calendar}/${hijriYear}`
  let spans = spanCache.get(key)
  if (spans !== undefined) return spans
  try {
    const monthStarts: Record<number, number> = {}
    const built: number[] = []
    for (const { hijriMonth, hijriDay, days } of ISLAMIC_OCCASIONS) {
      const monthStart = monthStarts[hijriMonth]
        ??= dayNumberOf(fromHijri(hijriYear, hijriMonth, 1, { calendar }))
      let last = hijriDay + days - 1
      // Every Hijri month has at least 29 days; only a longer range needs the real length.
      if (last > 29) last = Math.min(last, hijriMonthLength(hijriYear, hijriMonth, { calendar }))
      built.push(monthStart + Math.min(hijriDay, last) - 1, monthStart + last - 1)
    }
    spans = built
  }
  catch {
    spans = null
  }
  if (spanCache.size >= MAX_CACHED_YEARS) spanCache.delete(spanCache.keys().next().value!)
  spanCache.set(key, spans)
  return spans
}

/** The requested occasions of one Hijri year in date order, moved by `offsetDays`. */
function entriesOf(hijriYear: number, settings: Settings): Entry[] {
  const spans = yearSpans(hijriYear, settings.calendar)
  const entries: Entry[] = []
  if (!spans) return entries
  ISLAMIC_OCCASIONS.forEach((row, index) => {
    if (settings.ids && !settings.ids.includes(row.id)) return
    entries.push({
      row,
      hijriYear,
      start: spans[index * 2]! + settings.offset,
      end: spans[index * 2 + 1]! + settings.offset,
    })
  })
  return entries
}

function rangeOf({ row, hijriYear, start, end }: Entry): OccasionRange {
  return {
    id: row.id,
    start: noonOf(start),
    end: noonOf(end),
    hijriYear,
    names: { ar: row.nameAr, en: row.nameEn },
  }
}

/**
 * Every occasion that has at least one day in a Gregorian year, sorted by
 * `start`. All Hijri years that overlap the year are searched, so a year can
 * hold the same occasion twice: 2030 has two Ramadans, one from 5 January and
 * one from 26 December. A range that crosses 1 January is returned whole in
 * both years.
 *
 * `start` and `end` are `Date`s at local noon and `end` is the last day
 * itself. Returns `[]` for a year that is not an integer or that the calendar
 * cannot represent (Umm al-Qura covers 1300 to 1600 AH). Never throws.
 *
 * @example
 * occasionsInYear(2025, { ids: ['ramadan', 'eid-al-fitr'] })
 * // Ramadan 1446: 1 March to 29 March 2025; Eid al-Fitr 1446: 30 March to 1 April 2025
 * occasionsInYear(2025, { ids: ['ramadan'], offsetDays: 1 })[0].start // 2 March 2025
 */
export function occasionsInYear(gregorianYear: number, options?: OccasionOptions | null): OccasionRange[] {
  if (!Number.isInteger(gregorianYear)) return []
  const settings = settingsOf(options)
  const first = dayNumber(gregorianYear, 0, 1)
  const last = dayNumber(gregorianYear, 11, 31)
  const from = hijriOn(first, settings)
  const to = hijriOn(last, settings)
  const known = from || to
  if (!known) return []
  // A Gregorian year overlaps at most three Hijri years. When one end is
  // outside the calendar, start two years away from the other end.
  const firstYear = from ? from.year : known.year - 2
  const lastYear = to ? to.year : known.year + 2
  const entries: Entry[] = []
  for (let hijriYear = firstYear; hijriYear <= lastYear; hijriYear++) {
    for (const entry of entriesOf(hijriYear, settings)) {
      if (entry.start <= last && entry.end >= first) entries.push(entry)
    }
  }
  return entries.sort((a, b) => a.start - b.start).map(rangeOf)
}

/**
 * The occasions that cover a day, in table order. On 27 Ramadan that is both
 * Ramadan and Laylat al-Qadr. The local calendar day of the value is used.
 *
 * Returns `[]` for an invalid date and for a date the calendar cannot
 * represent. Never throws.
 *
 * @example
 * occasionOn(new Date(2025, 2, 30)).map(item => item.id) // ['eid-al-fitr']
 * occasionOn(new Date(2025, 2, 31), { offsetDays: 1 })[0].start // 31 March 2025
 */
export function occasionOn(
  date: HijriDateInput | null | undefined,
  options?: OccasionOptions | null,
): OccasionRange[] {
  const settings = settingsOf(options)
  const day = inputDay(date)
  const hijri = day === null ? null : hijriOn(day, settings)
  if (!hijri) return []
  return entriesOf(hijri.year, settings)
    .filter(entry => entry.start <= day! && entry.end >= day!)
    .map(rangeOf)
}

/**
 * The next occasion to start on or after a day, with the whole days until
 * its `start`. An occasion that started earlier and is still running is not
 * "next"; read it from {@link occasionOn}. With `includeToday: false` an
 * occasion that starts on the day itself is skipped as well.
 *
 * Returns `null` for an invalid date, when `ids` leaves nothing to find, and
 * past the end of the calendar's range. Never throws.
 *
 * @example
 * nextOccasion(new Date(2025, 2, 20)) // { occasion: Laylat al-Qadr 1446, daysUntil: 7 }
 * nextOccasion(new Date(2025, 2, 30), { includeToday: false }) // Day of Arafat 1446, daysUntil: 67
 */
export function nextOccasion(
  date: HijriDateInput | null | undefined,
  options?: NextOccasionOptions | null,
): NextOccasion | null {
  const settings = settingsOf(options)
  const day = inputDay(date)
  const hijri = day === null ? null : hijriOn(day, settings)
  if (!hijri) return null
  const earliest = day! + (options && options.includeToday === false ? 1 : 0)
  // Every occasion of an earlier Hijri year is over, and the following year
  // holds the whole table again, so two years are enough.
  for (let hijriYear = hijri.year; hijriYear <= hijri.year + 1; hijriYear++) {
    const found = entriesOf(hijriYear, settings).find(entry => entry.start >= earliest)
    if (found) return { occasion: rangeOf(found), daysUntil: found.start - day! }
  }
  return null
}

/**
 * Where a day stands in Ramadan and Eid al-Fitr, for a fasting banner or an
 * Eid greeting. `ids` is not used.
 *
 * Returns `null` for an invalid date and for a date the calendar cannot
 * represent. Never throws.
 *
 * @example
 * ramadanInfo(new Date(2025, 2, 21))
 * // { isRamadan: true, day: 21, daysLeft: 8, isLastTen: true, isEidWindow: false }
 * ramadanInfo(new Date(2025, 2, 30))?.isEidWindow // true
 */
export function ramadanInfo(
  date: HijriDateInput | null | undefined,
  options?: OccasionOptions | null,
): RamadanInfo | null {
  const settings = settingsOf(options)
  const day = inputDay(date)
  const hijri = day === null ? null : hijriOn(day, settings)
  if (!hijri) return null
  const isRamadan = hijri.month === 9
  let daysLeft: number | null = null
  if (isRamadan) {
    try {
      daysLeft = hijriMonthLength(hijri.year, 9, settings) - hijri.day
    }
    catch {
      return null
    }
  }
  return {
    isRamadan,
    day: isRamadan ? hijri.day : null,
    daysLeft,
    isLastTen: isRamadan && hijri.day > 20,
    isEidWindow: hijri.month === 10 && hijri.day <= 3,
  }
}
