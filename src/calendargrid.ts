/**
 * Month grids for Arabic date pickers.
 *
 * `buildMonthGrid` lays out one Gregorian or Hijri month as weeks of seven
 * cells that carry both dates, `moveFocus` answers "which day does this key
 * move to" for a grid in either direction, and `useCalendarGrid` keeps the
 * focused day, the selection and the ARIA attributes of a `role="grid"`
 * table in sync.
 *
 * Nothing about either calendar is written here. Hijri dates and month
 * lengths come from `toHijri`, `fromHijri` and `hijriMonthLength`; the first
 * day of the week and the weekend come from `getFirstDayOfWeek` and
 * `getWeekend`. `buildMonthGrid` asks `fromHijri` and `hijriMonthLength` for
 * the month it is given. The cells, `moveFocus` and the composable start from
 * a day instead and read its month from `toHijri` alone, which keeps the
 * search behind the other two out of a bundle that imports only the
 * composable. The two pure functions import nothing from Vue.
 */
import type { ComputedRef, MaybeRefOrGetter, Ref, WritableComputedRef } from 'vue'
import { computed, hasInjectionContext, inject, isReadonly, isRef, nextTick, shallowRef, toValue, watch } from 'vue'
import type { HijriCalendar } from './hijri'
import { DEFAULT_HIJRI_CALENDAR, fromHijri, hijriMonthLength, toHijri } from './hijri'
import { directionScopeKey, rtlInstanceKey } from './keys'
import type { Direction, NumberingSystem } from './types'
import type { Weekday, WorkweekCountry } from './workweek'
import { getFirstDayOfWeek, getWeekend } from './workweek'

/** The calendar whose month a grid follows. */
export type CalendarGridCalendar = 'gregory' | 'hijri'

/** A date accepted by the grid helpers. A `'YYYY-MM-DD'` string is read as that local day. */
export type CalendarDateInput = Date | number | string

/** A country code such as `'SA'`, or a locale tag with a region such as `'ar-SA'`. */
export type CalendarGridCountry = WorkweekCountry | (string & {})

/** Year, month (`1` to `12`) and day of one calendar date. */
export interface CalendarDateParts {
  /** Year. */
  y: number
  /** Month, `1` through `12`. */
  m: number
  /** Day of the month, starting at `1`. */
  d: number
}

/** One day of a month grid. */
export interface CalendarCell {
  /** The day at local midnight. */
  date: Date
  /** `false` for the leading and trailing days that belong to the neighbouring months. */
  inMonth: boolean
  /** `true` for the current local day, or for `options.today`. */
  isToday: boolean
  /** `true` on the country's weekend days. */
  isWeekend: boolean
  /** The Gregorian date. */
  gregorian: CalendarDateParts
  /** The Hijri date, or `null` when the chosen Hijri calendar cannot represent the day. */
  hijri: CalendarDateParts | null
}

/** Options for {@link buildMonthGrid}. */
export interface MonthGridOptions {
  /** Year in `calendar`: `2025` for Gregorian, `1446` for Hijri. */
  year: number
  /** Month in `calendar`, `1` through `12`. */
  month: number
  /** `'gregory'` lays out a Gregorian month, `'hijri'` a Hijri month. */
  calendar: CalendarGridCalendar
  /** Hijri calendar used for the month and for every cell's `hijri` date. Defaults to `'islamic-umalqura'`. */
  hijriCalendar?: HijriCalendar
  /** First column of the grid, `0` (Sunday) through `6` (Saturday). Overrides `country`. */
  firstDayOfWeek?: Weekday
  /** Country whose week start and weekend apply, e.g. `'SA'` or `'ar-EG'`. */
  country?: CalendarGridCountry | null
  /** Weekend days overriding the country's, `0` (Sunday) through `6` (Saturday). */
  weekend?: readonly Weekday[]
  /** Always return six weeks, so the grid keeps its height from month to month. */
  fixedWeeks?: boolean
  /** The day marked `isToday`. Defaults to the current local day. */
  today?: CalendarDateInput
}

/** Keys {@link moveFocus} understands. */
export type CalendarGridKey =
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'ArrowUp'
  | 'ArrowDown'
  | 'Home'
  | 'End'
  | 'PageUp'
  | 'PageDown'
  | 'Shift+PageUp'
  | 'Shift+PageDown'

/** The fields of a `KeyboardEvent` that {@link moveFocus} reads. */
export interface CalendarKeyEventLike {
  key: string
  shiftKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  metaKey?: boolean
}

/** Options for {@link moveFocus}. */
export interface MoveFocusOptions {
  /** Direction of the grid. In `'rtl'` ArrowLeft moves to the next day and ArrowRight to the previous one. */
  dir: Direction
  /** Calendar whose months and years PageUp and PageDown follow. */
  calendar: CalendarGridCalendar
  /** Hijri calendar for month and year moves. Defaults to `'islamic-umalqura'`. */
  hijriCalendar?: HijriCalendar
  /** First day of the week for Home and End, `0` (Sunday) through `6` (Saturday). Overrides `country`. */
  firstDayOfWeek?: Weekday
  /** Country whose week start applies to Home and End. */
  country?: CalendarGridCountry | null
  /** Earliest day focus may reach. */
  min?: CalendarDateInput | null
  /** Latest day focus may reach. */
  max?: CalendarDateInput | null
}

const MS_PER_DAY = 86_400_000

function fail(name: string, value: unknown): never {
  throw new RangeError(`[vue-rtl-kit] Invalid ${name}: ${String(value)}.`)
}

/*
 * Days are counted as whole UTC days of the *local* calendar date, so adding
 * one always lands on the next calendar day. Local midnight does not exist on
 * some days (Cairo and Beirut start daylight saving time at 00:00), which is
 * why no arithmetic is done on local timestamps.
 */

function dayFromParts(year: number, monthIndex: number, day: number): number {
  // setUTCFullYear, unlike Date.UTC, does not read years 0 to 99 as 1900 to 1999.
  return new Date(0).setUTCFullYear(year, monthIndex, day) / MS_PER_DAY
}

/** The Gregorian date of a day as `YYYY-MM-DD`. */
function isoKey(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().split('T')[0]!
}

/**
 * The local calendar day of a date input, or `NaN` when it is not a date. A
 * `'YYYY-MM-DD'` string is read as that calendar day: `new Date()` would make
 * it UTC midnight, which is the previous local day west of Greenwich.
 */
function dayNumber(value: unknown): number {
  const match = typeof value === 'string' && /^\s*(\d{4})-(\d\d)-(\d\d)\s*$/.exec(value)
  if (match) return dayFromParts(+match[1]!, +match[2]! - 1, +match[3]!)
  const date = new Date(value === null || value === undefined ? Number.NaN : value as Date)
  return dayFromParts(date.getFullYear(), date.getMonth(), date.getDate())
}

function dateOfDay(day: number): Date {
  const utc = new Date(day * MS_PER_DAY)
  const date = new Date(0)
  date.setFullYear(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate())
  date.setHours(0, 0, 0, 0)
  return date
}

function gregorianOfDay(day: number): CalendarDateParts {
  const utc = new Date(day * MS_PER_DAY)
  return { y: utc.getUTCFullYear(), m: utc.getUTCMonth() + 1, d: utc.getUTCDate() }
}

function weekdayOfDay(day: number): number {
  // 1 January 1970 was a Thursday.
  return ((day % 7) + 11) % 7
}

function weekStartOf(options: Pick<MonthGridOptions, 'firstDayOfWeek' | 'country'>): number {
  const first = options.firstDayOfWeek
  if (first === undefined) return getFirstDayOfWeek(options.country)
  return Number.isInteger(first) && first >= 0 && first <= 6 ? first : fail('firstDayOfWeek', first)
}

/** A Hijri date with the first day and the length of its month. */
interface HijriMonth extends CalendarDateParts {
  first: number
  length: number
}

/**
 * The Hijri date of `day` and the month it is in, or `null` when the calendar
 * cannot represent the day. Two `toHijri` calls: one for the date and one for
 * the 30th day of the month, which exists only in a month of 30 days.
 */
function hijriMonthOf(day: number, calendar: HijriCalendar | undefined): HijriMonth | null {
  const parts = toHijri(dateOfDay(day), { calendar })
  if (!parts) return null
  const first = day - parts.day + 1
  const last = toHijri(dateOfDay(first + 29), { calendar })
  return { y: parts.year, m: parts.month, d: parts.day, first, length: last && last.day > 29 ? 30 : 29 }
}

/**
 * Read consecutive days in a Hijri calendar, one call per day. A month is
 * read once and its days are counted from there, so a 42-day grid costs at
 * most six `toHijri` calls instead of 42.
 */
function hijriReader(calendar: HijriCalendar | undefined): (day: number) => CalendarDateParts | null {
  let month: HijriMonth | null = null
  let d = 0
  return (day) => {
    // The first day, the first of the next Hijri month, or a day after one the calendar cannot represent.
    if (!month || ++d > month.length) {
      month = hijriMonthOf(day, calendar)
      d = month ? month.d : 0
    }
    return month && { y: month.y, m: month.m, d }
  }
}

/**
 * Lay out one month as weeks of seven days for a date picker.
 *
 * `calendar: 'gregory'` follows the Gregorian month `year`-`month`;
 * `calendar: 'hijri'` follows the Hijri month, whose first day and length are
 * read with `fromHijri` and `hijriMonthLength` for `hijriCalendar` (Umm
 * al-Qura by default). `month` is `1` through `12` in both. Every cell carries
 * both dates, so a cell can show the Gregorian day beside the Hijri one.
 *
 * The first column is `firstDayOfWeek`, or the first day of the week of
 * `country` from `getFirstDayOfWeek`: Sunday for `SA`, Saturday for `EG`,
 * Monday for `AE` and `MA`. `isWeekend` follows `getWeekend` for the same
 * country, or `weekend` when given. Leading and trailing days of the
 * neighbouring months fill the first and last week with `inMonth: false`.
 * The result has as many weeks as the month needs, four to six, or always six
 * with `fixedWeeks`.
 *
 * Each `date` is local midnight of its day. `hijri` is `null` for a day the
 * Hijri calendar cannot represent, such as a day outside 1300 to 1600 AH in
 * Umm al-Qura. Throws `RangeError` for a month outside `1` to `12`, a
 * non-integer year, an unknown calendar, a `firstDayOfWeek` outside `0` to
 * `6`, or a Hijri month the calendar cannot represent.
 *
 * @example
 * const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA' })
 * weeks.length // 5
 * weeks[0][6].hijri // { y: 1446, m: 9, d: 1 }, Saturday 1 March 2025
 * weeks[0][6].gregorian // { y: 2025, m: 3, d: 1 }
 */
export function buildMonthGrid(options: MonthGridOptions): CalendarCell[][] {
  const { year, month, calendar, hijriCalendar } = options
  if (!Number.isInteger(year)) fail('year', year)
  if (!Number.isInteger(month) || month < 1 || month > 12) fail('month', month)

  let first: number
  let length: number
  if (calendar === 'hijri') {
    first = dayNumber(fromHijri(year, month, 1, { calendar: hijriCalendar }))
    length = hijriMonthLength(year, month, { calendar: hijriCalendar })
  }
  else if (calendar === 'gregory') {
    first = dayFromParts(year, month - 1, 1)
    length = dayFromParts(year, month, 1) - first
  }
  else {
    fail('calendar', calendar)
  }
  return layoutMonth(first, length, options)
}

/** The weeks of a month that starts on day `first` and has `length` days. */
function layoutMonth(
  first: number,
  length: number,
  options: Omit<MonthGridOptions, 'year' | 'month' | 'calendar'>,
): CalendarCell[][] {
  const weekend = getWeekend(options.country, options)
  const today = dayNumber(options.today === undefined ? new Date() : options.today)
  const lead = (weekdayOfDay(first) - weekStartOf(options) + 7) % 7
  const weekCount = options.fixedWeeks ? 6 : Math.ceil((lead + length) / 7)
  const hijriOf = hijriReader(options.hijriCalendar)

  const weeks: CalendarCell[][] = []
  for (let offset = -lead; weeks.length < weekCount;) {
    const cells: CalendarCell[] = []
    for (; cells.length < 7; offset += 1) {
      const day = first + offset
      cells.push({
        date: dateOfDay(day),
        inMonth: offset >= 0 && offset < length,
        isToday: day === today,
        isWeekend: weekend.includes(weekdayOfDay(day) as Weekday),
        gregorian: gregorianOfDay(day),
        hijri: hijriOf(day),
      })
    }
    weeks.push(cells)
  }
  return weeks
}

/** The same day `months` months away, or the last day of that month when it is shorter. */
function shiftMonths(day: number, months: number, calendar: CalendarGridCalendar, hijriCalendar: HijriCalendar | undefined): number {
  let month = calendar === 'hijri' ? hijriMonthOf(day, hijriCalendar) : null
  if (month) {
    // Walk month by month: the day after one month, or before it, is in the next one to read.
    const wanted = month.d
    for (let left = Math.abs(months); month && left > 0; left -= 1) {
      month = hijriMonthOf(months > 0 ? month.first + month.length : month.first - 1, hijriCalendar)
    }
    if (month) return month.first + Math.min(wanted, month.length) - 1
    // The target month is outside the Hijri calendar's range: move by the Gregorian month below.
  }
  const { y, m, d } = gregorianOfDay(day)
  const start = dayFromParts(y, m - 1 + months, 1)
  return start + Math.min(d, dayFromParts(y, m + months, 1) - start) - 1
}

function clampDay(day: number, min: number, max: number): number {
  // A missing bound is NaN, which compares false and leaves the day alone.
  if (day > max) day = max
  if (day < min) day = min
  return day
}

/**
 * The day a key press moves focus to in a month grid.
 *
 * - `ArrowLeft` and `ArrowRight` move one day. In `dir: 'ltr'` Left is the
 *   previous day; in `dir: 'rtl'` the columns run right to left, so Left is
 *   the **next** day and Right the previous one.
 * - `ArrowUp` and `ArrowDown` move one week and are the same in both
 *   directions.
 * - `Home` and `End` go to the first and last day of the focused week, using
 *   `firstDayOfWeek` or the week start of `country`.
 * - `PageUp` and `PageDown` go to the same day of the previous and next
 *   month of `calendar`; with Shift (`'Shift+PageUp'`, or an event whose
 *   `shiftKey` is set) they move a year. A day the target month does not have
 *   becomes its last day: 31 January to 28 February, 30 Shawwal to 29
 *   Dhu al-Qadah.
 *
 * `key` is a key name or a `KeyboardEvent`. The result is clamped to `min`
 * and `max`, so a move that would leave the range stops at its edge. Returns
 * `null`, leaving the event alone, for any other key, for Shift with a key
 * other than PageUp and PageDown, and when Ctrl, Alt or Meta is held.
 *
 * A Hijri month or year the calendar cannot represent (before 1300 or after
 * 1600 AH in Umm al-Qura) is replaced by the Gregorian month or year, so
 * focus is never stuck. Throws `RangeError` for an invalid `date`.
 *
 * @example
 * moveFocus(new Date(2025, 2, 1), 'ArrowLeft', { dir: 'rtl', calendar: 'hijri' }) // 2 March 2025
 * moveFocus(new Date(2025, 2, 1), 'ArrowLeft', { dir: 'ltr', calendar: 'hijri' }) // 28 February 2025
 * moveFocus(new Date(2025, 3, 28), 'PageDown', { dir: 'rtl', calendar: 'hijri' }) // 27 May 2025, 29 Dhu al-Qadah 1446
 */
export function moveFocus(date: CalendarDateInput, key: CalendarGridKey, options: MoveFocusOptions): Date
export function moveFocus(date: CalendarDateInput, key: string | CalendarKeyEventLike, options: MoveFocusOptions): Date | null
export function moveFocus(date: CalendarDateInput, key: string | CalendarKeyEventLike, options: MoveFocusOptions): Date | null {
  const start = dayNumber(date)
  if (start !== start) fail('date', date)
  let name: string
  let shift: boolean
  if (typeof key === 'string') {
    shift = key.startsWith('Shift+')
    name = shift ? key.slice(6) : key
  }
  else {
    if (key.ctrlKey || key.altKey || key.metaKey) return null
    shift = !!key.shiftKey
    name = key.key
  }
  const page = name === 'PageDown' ? 1 : name === 'PageUp' ? -1 : 0
  if (shift && !page) return null

  const forward = options.dir === 'rtl' ? -1 : 1
  let target: number
  if (page) {
    target = shiftMonths(start, shift ? page * 12 : page, options.calendar, options.hijriCalendar)
  }
  else if (name === 'ArrowLeft') {
    target = start - forward
  }
  else if (name === 'ArrowRight') {
    target = start + forward
  }
  else if (name === 'ArrowUp') {
    target = start - 7
  }
  else if (name === 'ArrowDown') {
    target = start + 7
  }
  else if (name === 'Home' || name === 'End') {
    target = start - (weekdayOfDay(start) - weekStartOf(options) + 7) % 7 + (name === 'End' ? 6 : 0)
  }
  else {
    return null
  }
  return dateOfDay(clampDay(target, dayNumber(options.min), dayNumber(options.max)))
}

interface LocaleWithTextInfo extends Intl.Locale {
  getTextInfo?: () => { direction?: Direction }
  textInfo?: { direction?: Direction }
}

/**
 * The writing direction of a locale. `Intl.Locale` text info (`getTextInfo()`,
 * or the older `textInfo`) answers where the engine has it, and the locale's
 * script is checked as well: engines without text info need it, and older ICU
 * data reports `ltr` for `dv` and `az-Arab`. `maximize()` supplies the script
 * of a tag that names none (`fa` is `fa-Arab-IR`); the language stands in
 * where it supplies nothing.
 */
function localeDirection(locale: Intl.Locale): Direction {
  const reader = locale as LocaleWithTextInfo
  const info = reader.getTextInfo ? reader.getTextInfo() : reader.textInfo
  return (info && info.direction === 'rtl')
    || /^(Adlm|Arab|Aran|Armi|Hebr|Nkoo|Rohg|Syrc|Thaa|Yezi|ar|ckb|dv|fa|he|iw|ps|sd|ug|ur|yi)$/.test(locale.maximize().script || locale.language)
    ? 'rtl'
    : 'ltr'
}

/** The name of one weekday column in three widths. */
export interface CalendarWeekdayName {
  /** `0` (Sunday) through `6` (Saturday). */
  day: Weekday
  /** `'Saturday'` / `'السبت'`, for a header's `abbr`. */
  long: string
  /** `'Sat'` / `'السبت'`. */
  short: string
  /** `'S'` / `'س'`. */
  narrow: string
}

/** Attributes for the grid element, a `<table>`. */
export interface CalendarGridAttrs {
  role: 'grid'
  /**
   * The `dir` option, else the nearest direction scope's direction, else the
   * direction of the `locale` option. `undefined` without any of them, which
   * leaves the page's direction in place.
   */
  dir: Direction | undefined
  lang: string
  /** The grid's `title`. */
  'aria-label': string
}

/** Attributes for one day cell, a `<td>`. */
export interface CalendarCellAttrs {
  /** `0` on the focused day and `-1` on every other day, so the grid is one tab stop. */
  tabindex: 0 | -1
  /** The Gregorian date as `YYYY-MM-DD`. The composable finds the cell to focus by it. */
  'data-date': string
  /** The full date in the grid's calendar and locale. */
  'aria-label': string
  /** `'true'` on the selected day, `'false'` on the other days that can be selected. */
  'aria-selected': 'true' | 'false' | undefined
  /** `'date'` on today. */
  'aria-current': 'date' | undefined
  /** `'true'` outside `min` and `max`. */
  'aria-disabled': 'true' | undefined
}

/** A {@link CalendarCell} with the state of the grid it is shown in. */
export interface CalendarGridCell extends CalendarCell {
  /** The Gregorian date as `YYYY-MM-DD`: a stable `:key`. */
  key: string
  /** The full date in the grid's calendar and locale, e.g. `'السبت، ١ رمضان ١٤٤٦ هـ'`. */
  label: string
  /** `true` on the one day that holds `tabindex="0"`. */
  isFocused: boolean
  /** `true` on the selected day. */
  isSelected: boolean
  /** `true` outside `min` and `max`. */
  isDisabled: boolean
  /** Bind to the cell: `<td v-bind="cell.attrs">`. */
  attrs: CalendarCellAttrs
}

/** Options for {@link useCalendarGrid}. Every field except `onSelect` may be a value, ref or getter. */
export interface UseCalendarGridOptions {
  /** `'gregory'` or `'hijri'`: the calendar whose months the grid shows. */
  calendar: MaybeRefOrGetter<CalendarGridCalendar>
  /**
   * The selected day. A writable ref (including `defineModel<Date | null>()`)
   * is updated by `select()`; a getter or read-only ref is only read, and
   * `onSelect` reports the choice.
   */
  modelValue: Ref<Date | null> | Ref<Date | null | undefined> | MaybeRefOrGetter<CalendarDateInput | null | undefined>
  /** Hijri calendar. Defaults to `'islamic-umalqura'`. */
  hijriCalendar?: MaybeRefOrGetter<HijriCalendar | undefined>
  /**
   * Locale for the title, weekday names and labels, and without `dir` or a
   * direction scope for the direction too. Defaults to the nearest direction
   * scope's locale, then `'en'`.
   */
  locale?: MaybeRefOrGetter<string | undefined>
  /** Country for the week start and weekend. Defaults to the region of the locale (`'ar-SA'` gives `SA`). */
  country?: MaybeRefOrGetter<CalendarGridCountry | null | undefined>
  /** First column, `0` (Sunday) through `6` (Saturday). Overrides the country's. */
  firstDayOfWeek?: MaybeRefOrGetter<Weekday | undefined>
  /** Weekend days overriding the country's. */
  weekend?: MaybeRefOrGetter<readonly Weekday[] | undefined>
  /**
   * Direction for ArrowLeft and ArrowRight, and the grid's `dir` attribute.
   * Defaults to the nearest direction scope, then to the direction of
   * `locale` (`'ar-SA'` is `'rtl'`), and without either to the direction the
   * grid is rendered in.
   */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** `'latn'` or `'arab'` digits in the title and labels. Defaults to the one configured in `createRtl()`. */
  numberingSystem?: MaybeRefOrGetter<NumberingSystem | undefined>
  /** Always show six weeks. */
  fixedWeeks?: MaybeRefOrGetter<boolean | undefined>
  /** Earliest day that can be focused or selected. */
  min?: MaybeRefOrGetter<CalendarDateInput | null | undefined>
  /** Latest day that can be focused or selected. */
  max?: MaybeRefOrGetter<CalendarDateInput | null | undefined>
  /** The day marked as today and focused first when nothing is selected. Defaults to the device clock. */
  today?: MaybeRefOrGetter<CalendarDateInput | undefined>
  /** Called with the day each time `select()` accepts one. */
  onSelect?: (date: Date) => void
}

/** Reactive state and handlers returned by {@link useCalendarGrid}. */
export interface UseCalendarGridReturn {
  /** The visible month as weeks of seven cells. */
  weeks: ComputedRef<CalendarGridCell[][]>
  /** Month and year of the visible month, e.g. `'رمضان ١٤٤٦ هـ'`. */
  title: ComputedRef<string>
  /** The seven column names, in the order of the columns. */
  weekdayNames: ComputedRef<CalendarWeekdayName[]>
  /** The day that holds the tab stop. Assign a date to show its month. */
  focused: WritableComputedRef<Date>
  /** The selected day at local midnight, or `null`. */
  selected: ComputedRef<Date | null>
  /** Attributes for the `<table>`: `role="grid"`, `dir`, `lang` and `aria-label`. */
  gridAttrs: ComputedRef<CalendarGridAttrs>
  /** Select a day and move the tab stop to it. Returns `false` for a day outside `min` and `max`. */
  select: (date: CalendarDateInput) => boolean
  /** Keydown handler for the grid: moves focus, and selects on Enter or Space. */
  onKeydown: (event: KeyboardEvent) => void
  /** Show the next month of the grid's calendar. DOM focus follows the focused day when its cell had it. */
  nextMonth: () => void
  /** Show the previous month of the grid's calendar. DOM focus follows the focused day when its cell had it. */
  prevMonth: () => void
}

/**
 * State for a date-picker month grid rendered as a `<table role="grid">`.
 *
 * The grid shows the month of `focused` in `calendar`. `weeks` holds
 * `buildMonthGrid` cells with `isFocused`, `isSelected`, `isDisabled`, a
 * localized `label` and ready-to-bind `attrs`; exactly one cell has
 * `tabindex="0"`, so the whole grid is a single tab stop (roving tabindex).
 * Bind `gridAttrs` and `onKeydown` to the table and `cell.attrs` to each
 * `<td>`: the handler runs `moveFocus`, changes month when the day leaves the
 * visible one, and focuses the new cell, which it finds by `data-date`. Enter
 * and Space select the focused day. `nextMonth()`, `prevMonth()` and
 * `select()` keep DOM focus on the focused day when it was there before.
 *
 * Left and Right follow `dir`, then the nearest direction scope, then the
 * direction of the `locale` option, so an Arabic grid is right-to-left with
 * no DOM to measure: on the server, `gridAttrs.dir` is already `'rtl'`. Only
 * a grid given none of the three reads the direction it is rendered in, when
 * a key is pressed.
 *
 * The locale comes from `options.locale`, then the nearest `<RtlProvider>` or
 * `createRtl()` store, then `'en'`. The week start and weekend follow
 * `country`, which defaults to the locale's region. `select()` writes a
 * `Date` at local midnight to a writable `modelValue` and calls `onSelect`;
 * when `modelValue` changes, the grid shows its month. `min` and `max` clamp
 * focus and mark the days outside them disabled.
 *
 * A day the Hijri calendar cannot represent is shown in its Gregorian month.
 * `isToday` follows the device clock, read at setup and again on each key
 * press and selection, so it moves on after midnight without a timer. Safe
 * during SSR: nothing touches the DOM until a key is pressed, a day is
 * selected or the month is changed, and there are no timers or listeners to
 * clean up. The server reads its own clock, so pass `today` when the server
 * and the visitor may be on different days.
 *
 * @example
 * const model = ref<Date | null>(null)
 * const { weeks, title, weekdayNames, gridAttrs, onKeydown, select } = useCalendarGrid({
 *   calendar: 'hijri',
 *   locale: 'ar-SA',
 *   modelValue: model,
 * })
 */
export function useCalendarGrid(options: UseCalendarGridOptions): UseCalendarGridReturn {
  const injecting = hasInjectionContext()
  const instance = injecting ? inject(rtlInstanceKey, null) : null
  const scope = (injecting && inject(directionScopeKey, null)) || instance

  // One parsed locale serves the region, the direction, `lang` and every formatter.
  const locale = computed(() => {
    try {
      return new Intl.Locale((toValue(options.locale) || (scope ? scope.locale.value : 'en')).replace(/_/g, '-'))
    }
    catch {
      return new Intl.Locale('en')
    }
  })
  const dir = computed(() => toValue(options.dir)
    || (scope ? scope.dir.value : toValue(options.locale) ? localeDirection(locale.value) : undefined))
  const hijriCalendar = (): HijriCalendar => toValue(options.hijriCalendar) || DEFAULT_HIJRI_CALENDAR
  /** The Hijri month of a day of a Hijri grid, or `null` when the day is shown in its Gregorian month. */
  const hijriOf = (day: number): HijriMonth | null =>
    toValue(options.calendar) === 'hijri' ? hijriMonthOf(day, hijriCalendar()) : null
  const min = (): number => dayNumber(toValue(options.min))
  const max = (): number => dayNumber(toValue(options.max))
  /** The options the grid layout and the key moves share. */
  const settings = () => {
    const country = toValue(options.country)
    return {
      calendar: toValue(options.calendar),
      hijriCalendar: hijriCalendar(),
      firstDayOfWeek: toValue(options.firstDayOfWeek),
      country: country === undefined ? locale.value.region : country,
      weekend: toValue(options.weekend),
      fixedWeeks: toValue(options.fixedWeeks),
    }
  }
  const formatter = (format: Intl.DateTimeFormatOptions, calendar = 'gregory'): Intl.DateTimeFormat => {
    const configured = instance ? instance.options.numberingSystem : undefined
    return new Intl.DateTimeFormat(locale.value, {
      ...format,
      calendar,
      numberingSystem: toValue(options.numberingSystem)
        || (typeof configured === 'object' ? configured[locale.value.baseName] || configured[locale.value.language] : configured),
    })
  }

  // The device clock. Each key press and selection reads it again, so `isToday` follows midnight.
  const clock = shallowRef(0)
  const tick = (): void => {
    clock.value = dayNumber(new Date())
  }
  tick()
  const today = (): number => {
    const day = dayNumber(toValue(options.today))
    return day === day ? day : clock.value
  }

  const model = options.modelValue
  const selectedDay = computed(() => dayNumber(toValue(model as MaybeRefOrGetter<unknown>)))
  const selected = computed(() => (selectedDay.value === selectedDay.value ? dateOfDay(selectedDay.value) : null))

  // The focused day before `min` and `max` apply: the selection, else today.
  const anchor = shallowRef(selectedDay.value === selectedDay.value ? selectedDay.value : today())
  watch(selectedDay, (day) => {
    if (day === day) anchor.value = day
  }, { flush: 'sync' })
  const focusedDay = computed(() => clampDay(anchor.value, min(), max()))
  const focused = computed<Date>({
    get: () => dateOfDay(focusedDay.value),
    set: (value) => {
      const day = dayNumber(value)
      if (day === day) anchor.value = day
    },
  })

  // The first day of the visible month: a number, so that moving within the month does not rebuild the grid.
  const first = computed(() => {
    const day = focusedDay.value
    return day - (hijriOf(day) || gregorianOfDay(day)).d + 1
  })

  const grid = computed(() => {
    const start = first.value
    const { y, m } = gregorianOfDay(start)
    // A day past the edge of the Hijri calendar has no Hijri date: its month and its name are Gregorian.
    const hijri = hijriOf(start)
    const plain = formatter({ dateStyle: 'full' })
    const named = hijri ? formatter({ dateStyle: 'full' }, hijriCalendar()) : plain
    return {
      title: formatter({ month: 'long', year: 'numeric' }, hijri ? hijriCalendar() : undefined).format(dateOfDay(start)),
      weeks: layoutMonth(start, hijri ? hijri.length : dayFromParts(y, m, 1) - start, { ...settings(), today: dateOfDay(today()) })
        .map(week => week.map(cell => ({
          ...cell,
          key: isoKey(dayNumber(cell.date)),
          label: (cell.hijri ? named : plain).format(cell.date),
        }))),
    }
  })

  const weeks = computed<CalendarGridCell[][]>(() => {
    const low = min()
    const high = max()
    return grid.value.weeks.map(week => week.map((cell) => {
      const day = dayNumber(cell.date)
      const isFocused = day === focusedDay.value
      const isSelected = day === selectedDay.value
      const isDisabled = day < low || day > high
      return {
        ...cell,
        isFocused,
        isSelected,
        isDisabled,
        attrs: {
          tabindex: isFocused ? 0 : -1,
          'data-date': cell.key,
          'aria-label': cell.label,
          'aria-selected': isSelected ? 'true' : isDisabled ? undefined : 'false',
          'aria-current': cell.isToday ? 'date' : undefined,
          'aria-disabled': isDisabled ? 'true' : undefined,
        },
      }
    }))
  })

  const title = computed(() => grid.value.title)

  const weekdayNames = computed<CalendarWeekdayName[]>(() => {
    const [long, short, narrow] = (['long', 'short', 'narrow'] as const).map(weekday => formatter({ weekday }))
    return grid.value.weeks[0]!.map(({ date }) => ({
      day: date.getDay() as Weekday,
      long: long!.format(date),
      short: short!.format(date),
      narrow: narrow!.format(date),
    }))
  })

  const gridAttrs = computed<CalendarGridAttrs>(() => ({
    role: 'grid',
    dir: dir.value,
    lang: String(locale.value),
    'aria-label': title.value,
  }))

  const gridOf = (element: Element | null): Element | null =>
    element && element.closest ? element.closest('[role="grid"],table') || element : null

  /** The grid around the element that has DOM focus, when that element is the cell of `day`. */
  const focusedGrid = (day: number): Element | null => {
    const active = typeof document === 'undefined' ? null : document.activeElement
    return gridOf(active && active.closest(`[data-date="${isoKey(day)}"]`))
  }

  /**
   * Make `day` the focused day. Vue replaces the cells when the month changes,
   * which would drop DOM focus on the page: when `root` is the grid that holds
   * it, focus the cell of the focused day once it is rendered. That is the
   * day focused by then, as more moves may be made before Vue renders.
   */
  function focusDay(day: number, root: Element | null): void {
    anchor.value = day
    if (root) {
      void nextTick(() => {
        const cell = root.querySelector<HTMLElement>(`[data-date="${isoKey(focusedDay.value)}"]`)
        if (cell) cell.focus()
      })
    }
  }

  /** Run a key through `moveFocus`; `false` when it is not a grid key. */
  function move(key: CalendarGridKey | KeyboardEvent, direction?: Direction, root = focusedGrid(focusedDay.value)): boolean {
    const next = moveFocus(focused.value, key, {
      ...settings(),
      dir: direction || 'ltr',
      min: toValue(options.min),
      max: toValue(options.max),
    })
    if (next) focusDay(dayNumber(next), root)
    return !!next
  }

  function select(date: CalendarDateInput): boolean {
    tick()
    const day = dayNumber(date)
    if (day !== day || day < min() || day > max()) return false
    const value = dateOfDay(day)
    // A click focuses the cell it lands on, which Vue replaces when the day is in a neighbouring month.
    const root = focusedGrid(day) || focusedGrid(focusedDay.value)
    if (isRef(model) && !isReadonly(model)) (model as Ref<Date | null>).value = value
    focusDay(day, root)
    if (options.onSelect) options.onSelect(value)
    return true
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented) return
    tick()
    if (event.key === 'Enter' || event.key === ' ') {
      const target = event.target as Element | null
      // Enter and Space on a button placed inside the grid element belong to that button.
      if (!(event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) && target && target.closest && target.closest('[data-date]')) {
        event.preventDefault()
        select(focused.value)
      }
      return
    }
    const root = gridOf(event.currentTarget as Element | null)
    // The rendered direction is the last resort: without `dir`, a direction scope or a `locale`.
    if (move(event, dir.value || (root ? getComputedStyle(root).direction as Direction : undefined), root)) event.preventDefault()
  }

  return {
    weeks,
    title,
    weekdayNames,
    focused,
    selected,
    gridAttrs,
    select,
    onKeydown,
    nextMonth: () => void move('PageDown'),
    prevMonth: () => void move('PageUp'),
  }
}
