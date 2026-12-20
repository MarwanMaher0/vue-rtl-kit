/**
 * Pure, Vue-free, DOM-free date range helpers for RTL and LTR pickers.
 *
 * Reuses types from `src/calendargrid.ts` and `getFirstDayOfWeek` from `src/workweek.ts`.
 */
import type { CalendarDateInput, CalendarGridCalendar, CalendarGridCountry } from './calendargrid'
import type { HijriCalendar } from './hijri'
import type { Direction, NumberingSystem } from './types'
import { getFirstDayOfWeek } from './workweek'

export interface DateRange {
  start: Date | null
  end: Date | null
}

export interface DateRangeInput {
  start?: CalendarDateInput | null
  end?: CalendarDateInput | null
}

export interface RangeCellStateInput extends DateRangeInput {
  hover?: CalendarDateInput | null
}

export type RangeCellState = 'start' | 'end' | 'single' | 'between' | 'preview' | 'none'

export type RangeRejectReason =
  | 'invalid'
  | 'disabled'
  | 'before-min'
  | 'after-max'
  | 'crosses-disabled'
  | 'max-days'

export type RangePhase = 'picking' | 'complete'

export type RangeDisabledPredicate =
  | ((date: Date) => boolean)
  | readonly CalendarDateInput[]

export interface RangeSelectOptions {
  min?: CalendarDateInput | null
  max?: CalendarDateInput | null
  disabled?: RangeDisabledPredicate | null
  maxDays?: number | null
}

export interface RangeSelectResult extends DateRange {
  phase: RangePhase
  rejected: RangeRejectReason | null
}

export interface RangeBorderRadiusStyle {
  borderStartStartRadius: string
  borderEndStartRadius: string
  borderStartEndRadius: string
  borderEndEndRadius: string
}

export interface RangeEdges {
  roundInlineStart: boolean
  roundInlineEnd: boolean
  dir: Direction
  style: RangeBorderRadiusStyle
}

export type RangePresetId =
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'thisWeek'
  | 'lastWeek'
  | 'thisMonth'
  | 'lastMonth'

export interface RangePresetValue {
  start: Date
  end: Date
}

export type RangePresetsMap = Record<RangePresetId, RangePresetValue>

export interface RangePresetsOptions {
  today?: CalendarDateInput
  country?: CalendarGridCountry | null
  calendar?: CalendarGridCalendar
  hijriCalendar?: HijriCalendar
}

export interface RangeAnnouncementOptions {
  locale?: string
  calendar?: CalendarGridCalendar
  hijriCalendar?: HijriCalendar
  numberingSystem?: NumberingSystem
}

const MS = 86_400_000
const HIJRI = 'islamic-umalqura'
const ymdDay = (y: number, m0: number, d: number): number => new Date(0).setUTCFullYear(y, m0, d) / MS
const ok = (n: number): boolean => n === n
const order = (a: number, b: number): [number, number] => (a <= b ? [a, b] : [b, a])
const isAr = (locale: string): boolean => /^ar(?:$|[-_])/i.test(locale.trim())

/** A locale tag `Intl` accepts (underscores allowed); a missing or malformed one falls back to `en`. */
export function normalizeRangeLocale(locale?: string | null): string {
  const tag = (locale || '').trim().replace(/_/g, '-')
  try {
    return tag ? Intl.getCanonicalLocales(tag)[0]! : 'en'
  }
  catch {
    return 'en'
  }
}

/** @internal */
export function _dayOf(v: unknown): number {
  const m = typeof v === 'string' && /^\s*(\d{4})-(\d\d)-(\d\d)\s*$/.exec(v)
  if (m) return ymdDay(+m[1]!, +m[2]! - 1, +m[3]!)
  const d = new Date(v == null ? Number.NaN : v as Date)
  return ymdDay(d.getFullYear(), d.getMonth(), d.getDate())
}

/** @internal */
export function _dateOf(day: number): Date {
  const u = new Date(day * MS)
  const d = new Date(0)
  d.setFullYear(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate())
  d.setHours(0, 0, 0, 0)
  return d
}

/** @internal */
export function _isDis(day: number, dis: RangeDisabledPredicate | null | undefined): boolean {
  if (!dis) return false
  if (typeof dis === 'function') return !!dis(_dateOf(day))
  for (const x of dis) {
    if (_dayOf(x) === day) return true
  }
  return false
}

function crossesDis(lo: number, hi: number, dis: RangeDisabledPredicate | null | undefined): boolean {
  if (!dis) return false
  if (typeof dis === 'function') {
    for (let d = lo; d <= hi; d++) {
      if (dis(_dateOf(d))) return true
    }
    return false
  }
  for (const x of dis) {
    const d = _dayOf(x)
    if (d >= lo && d <= hi) return true
  }
  return false
}

/** @internal */
export function _calParts(day: number, cal: HijriCalendar): [y: number, m: number, d: number] {
  const ps = new Intl.DateTimeFormat('en-US', {
    calendar: cal,
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(_dateOf(day))
  const g = (t: string): number => Number(ps.find(p => p.type === t)?.value)
  return [g('year'), g('month'), g('day')]
}

/** Advance a range selection by one click. Never returns `end` before `start`. */
export function rangeSelect(
  state: DateRangeInput | null | undefined,
  clicked: CalendarDateInput,
  opts: RangeSelectOptions = {},
): RangeSelectResult {
  const rs = state ? _dayOf(state.start) : Number.NaN
  const re = state ? _dayOf(state.end) : Number.NaN
  const hs = ok(rs)
  const he = ok(re)
  const [s, e] = hs && he ? order(rs, re) : [rs, re]
  const keep = (rejected: RangeRejectReason): RangeSelectResult =>
    hs && he
      ? { start: _dateOf(s), end: _dateOf(e), phase: 'complete', rejected }
      : { start: hs ? _dateOf(s) : null, end: null, phase: 'picking', rejected }

  const c = _dayOf(clicked)
  if (!ok(c)) return keep('invalid')
  if (c < _dayOf(opts.min)) return keep('before-min')
  if (c > _dayOf(opts.max)) return keep('after-max')
  if (_isDis(c, opts.disabled)) return keep('disabled')
  if (!hs || he) return { start: _dateOf(c), end: null, phase: 'picking', rejected: null }

  const [lo, hi] = order(s, c)
  if (typeof opts.maxDays === 'number' && !Number.isNaN(opts.maxDays) && hi - lo + 1 > opts.maxDays) {
    return keep('max-days')
  }
  if (crossesDis(lo, hi, opts.disabled)) return keep('crosses-disabled')
  return { start: _dateOf(lo), end: _dateOf(hi), phase: 'complete', rejected: null }
}

/** Visual state of `date` within `{ start, end, hover }`. Reversed endpoints are normalized. */
export function rangeCellState(date: CalendarDateInput, range: RangeCellStateInput | null | undefined): RangeCellState {
  const d = _dayOf(date)
  if (!ok(d) || !range) return 'none'
  const s = _dayOf(range.start)
  const e = _dayOf(range.end)
  if (ok(s) && ok(e)) {
    const [lo, hi] = order(s, e)
    return lo === hi ? (d === lo ? 'single' : 'none') : d === lo ? 'start' : d === hi ? 'end' : d > lo && d < hi ? 'between' : 'none'
  }
  if (ok(s)) {
    const h = _dayOf(range.hover)
    if (ok(h) && h !== s) {
      const [lo, hi] = order(s, h)
      return d === lo ? 'start' : d === hi ? 'end' : d > lo && d < hi ? 'preview' : 'none'
    }
    return d === s ? 'single' : 'none'
  }
  return 'none'
}

/** Logical rounding flags and CSS logical border-radius style for `cellState`. */
export function rangeEdges(cellState: RangeCellState, dir: Direction = 'ltr', radius = '9999px'): RangeEdges {
  const roundInlineStart = cellState === 'start' || cellState === 'single'
  const roundInlineEnd = cellState === 'end' || cellState === 'single'
  const s = roundInlineStart ? radius : '0'
  const e = roundInlineEnd ? radius : '0'
  return {
    roundInlineStart,
    roundInlineEnd,
    dir,
    style: {
      borderStartStartRadius: s,
      borderEndStartRadius: s,
      borderStartEndRadius: e,
      borderEndEndRadius: e,
    },
  }
}

/** Built-in range presets relative to `today`, using country week start and Gregorian or Hijri months. */
export function rangePresets(opts: RangePresetsOptions = {}): RangePresetsMap {
  const t = _dayOf(opts.today === undefined ? new Date() : opts.today)
  if (!ok(t)) throw new RangeError(`Invalid today: ${String(opts.today)}`)
  const ws = t - (((t % 7) + 11) % 7 - getFirstDayOfWeek(opts.country) + 7) % 7
  const pair = (a: number, b: number): RangePresetValue => ({ start: _dateOf(a), end: _dateOf(b) })
  let ms: number
  let me: number
  let ls: number
  if (opts.calendar === 'hijri') {
    const cal = opts.hijriCalendar ?? HIJRI
    ms = t - _calParts(t, cal)[2] + 1
    me = ms + (_calParts(ms + 29, cal)[2] === 30 ? 29 : 28)
    ls = ms - _calParts(ms - 1, cal)[2]
  }
  else {
    const u = new Date(t * MS)
    ms = ymdDay(u.getUTCFullYear(), u.getUTCMonth(), 1)
    me = ymdDay(u.getUTCFullYear(), u.getUTCMonth() + 1, 1) - 1
    ls = ymdDay(u.getUTCFullYear(), u.getUTCMonth() - 1, 1)
  }
  return {
    today: pair(t, t),
    yesterday: pair(t - 1, t - 1),
    last7: pair(t - 6, t),
    thisWeek: pair(ws, ws + 6),
    lastWeek: pair(ws - 7, ws - 1),
    thisMonth: pair(ms, me),
    lastMonth: pair(ls, ms - 1),
  }
}

const LABELS: Record<RangePresetId, readonly [en: string, ar: string]> = {
  today: ['Today', 'اليوم'],
  yesterday: ['Yesterday', 'أمس'],
  last7: ['Last 7 days', ''],
  thisWeek: ['This week', 'هذا الأسبوع'],
  lastWeek: ['Last week', 'الأسبوع الماضي'],
  thisMonth: ['This month', 'هذا الشهر'],
  lastMonth: ['Last month', 'الشهر الماضي'],
}

/** Arabic or English label for a preset id. */
export function rangePresetLabel(id: RangePresetId, locale = 'en'): string {
  const label = Object.hasOwn(LABELS, id) ? LABELS[id] : undefined
  if (!label) return ''
  const tag = normalizeRangeLocale(locale)
  if (isAr(tag)) return id === 'last7' ? `آخر ${new Intl.NumberFormat(tag).format(7)} أيام` : label[1]
  return label[0]
}

const AR_DAYS: Partial<Record<Intl.LDMLPluralRule, string>> = {
  zero: 'لا أيام',
  one: 'يوم واحد',
  two: 'يومان',
}

/** Screen-reader phrase with inclusive day count via `Intl` and Arabic plural forms. */
export function rangeAnnouncement(range: DateRangeInput | null | undefined, opts: RangeAnnouncementOptions = {}): string {
  const tag = normalizeRangeLocale(opts.locale)
  const ar = isAr(tag)
  const rs = range ? _dayOf(range.start) : Number.NaN
  if (!ok(rs)) return ar ? 'لم يتم تحديد نطاق تاريخ' : 'No date range selected'
  const ns = opts.numberingSystem ? { numberingSystem: opts.numberingSystem } : undefined
  const cal = opts.calendar === 'hijri' ? (opts.hijriCalendar ?? HIJRI) : 'gregory'
  const df = new Intl.DateTimeFormat(tag, { dateStyle: 'long', calendar: cal, ...ns })
  const re = range ? _dayOf(range.end) : Number.NaN
  if (!ok(re)) {
    const s = df.format(_dateOf(rs))
    return ar ? `تم تحديد تاريخ البدء ${s}، اختر تاريخ الانتهاء` : `Start date ${s} selected, choose an end date`
  }
  const [lo, hi] = order(rs, re)
  const days = hi - lo + 1
  const num = new Intl.NumberFormat(tag, ns).format(days)
  const cat = new Intl.PluralRules(tag).select(days)
  const unit = ar
    ? (AR_DAYS[cat] ?? `${num} ${cat === 'few' ? 'أيام' : cat === 'many' ? 'يومًا' : 'يوم'}`)
    : `${num} ${cat === 'one' ? 'day' : 'days'}`
  const s = df.format(_dateOf(lo))
  return lo === hi
    ? `${s}${ar ? '، ' : ', '}${unit}`
    : (ar ? `من ${s} إلى ${df.format(_dateOf(hi))}، ${unit}` : `From ${s} to ${df.format(_dateOf(hi))}, ${unit}`)
}
