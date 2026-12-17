/**
 * Time-of-day input helpers.
 *
 * People type times the way they say them: `٣:٣٠ م` on an Arabic keyboard,
 * `330` or `3.30` on a phone keypad, `3:30 p.m.` in English, `٣ عصرًا` with a
 * period word. `parseTimeInput` reads all of them into a 24-hour time and
 * never throws; `formatTimeOfDay` writes a time back the way the locale
 * displays it, and `stepTime` moves a time along a step grid for arrow keys.
 *
 * Pure and Vue-free: only the bidi helpers and the `Intl` wrappers are used.
 */
import { isolate as isolateText, stripBidiControls } from './bidi'
import type { FormatOptionsBase } from './format'
import { withNumberingSystem } from './format'

/** Why {@link parseTimeInput} rejected a text. */
export type TimeInputError = 'empty' | 'syntax' | 'range' | 'ambiguous'

/** Half of a 12-hour day. */
export type Meridiem = 'am' | 'pm'

/** Options for {@link parseTimeInput}. */
export interface ParseTimeInputOptions {
  /**
   * Read hours 1–12 written without AM/PM or a period word as 12-hour
   * times: they take `defaultMeridiem` or are `'ambiguous'`. Hours 0 and
   * 13–23 are unambiguous and ignore this option. Default `false`.
   */
  hour12?: boolean
  /** Half of the day for an hour 1–12 without a marker when `hour12` is on. */
  defaultMeridiem?: Meridiem
  /** Accept seconds (`15:30:45`, compact `153045`). Default `false`. */
  allowSeconds?: boolean
  /** Accept `24:00` (and `24:00:00`) as the end of the day. Default `false`. */
  allowEndOfDay?: boolean
}

/** A time of day. `hour` is 0–23, or 24 for the end of the day at `24:00`. */
export interface TimeOfDay {
  hour: number
  minute: number
  second?: number
}

/** A successfully parsed time. */
export interface ParsedTime {
  hour: number
  minute: number
  second: number
  /** The time as `HH:mm`, or `HH:mm:ss` when seconds were typed. */
  text24: string
}

/** Result of {@link parseTimeInput}. */
export type ParseTimeInputResult =
  | ({ ok: true } & ParsedTime)
  | { ok: false, reason: TimeInputError }

/** Options for {@link formatTimeOfDay}. */
export interface FormatTimeOfDayOptions {
  /** BCP-47 locale tag. Default `'en'`. */
  locale?: string
  /**
   * Force a 12-hour (`true`) or 24-hour (`false`) clock. By default the
   * locale's own hour cycle decides, including a `-u-hc-` extension.
   */
  hour12?: boolean
  /**
   * Digits to write. By default Arabic locales use Arabic-Indic digits and
   * every other locale Western digits; a `-u-nu-` extension in the locale
   * tag always wins.
   */
  numberingSystem?: FormatOptionsBase['numberingSystem']
  /** Wrap the result in a Unicode isolate (FSI ... PDI for `true`). Default `true`. */
  isolate?: FormatOptionsBase['isolate']
}

/** Unit moved by {@link stepTime}. */
export type TimeStepUnit = 'hour' | 'minute'

/** Options for {@link stepTime}. */
export interface StepTimeOptions {
  unit: TimeStepUnit
  /** Number of steps to move; negative moves back. */
  delta: number
  /** Size of one step in `unit`s, on a grid that starts at midnight. Default `1`. */
  step?: number
  /** Wrap around midnight (`true`, default) or stop at the first and last grid points. */
  wrap?: boolean
}

type Period = Meridiem | 'morning' | 'noon' | 'afternoon' | 'evening' | 'night'

/** Tashkeel, superscript alef and tatweel: `مساءً` and `صباحاً` read as `مساء` and `صباحا`. */
const ARABIC_MARKS = /[\u064B-\u065F\u0670\u0640]/g
const SPACES = /[\s\u00A0\u202F]+/g

/**
 * A trailing AM/PM marker (dots optional) or period word, after tashkeel is
 * removed, with one capture group per entry of `PERIODS`. `ص` and `م` are the
 * Arabic AM and PM that `Intl` writes.
 */
const MARKER = /^(.*?)\s*(?:(a\.?\s?m\.?|ص)|(p\.?\s?m\.?|م)|((?:in the )?morning|صباحا|الصباح|صباح|الصبح|صبحا|فجرا|الفجر)|(noon|ظهرا|الظهر|ظهر)|((?:in the )?afternoon|بعد الظهر|عصرا|العصر|عصر)|((?:in the )?evening|مساءا|مساء|المساء|مسا)|((?:at |in the )?night|midnight|بالليل|الليل|ليلا|ليل))$/

const PERIODS: Period[] = ['am', 'pm', 'morning', 'noon', 'afternoon', 'evening', 'night']

/** Convert an hour 0–12 written with a marker to 0–23. */
function withPeriod(hour: number, period: Period): number {
  const h = hour % 12
  switch (period) {
    case 'am':
    case 'morning':
      return h
    case 'noon':
      // `١٢ ظهرًا` is noon, `١ ظهرًا` early afternoon, `١١ ظهرًا` late morning.
      return h >= 10 ? h : h + 12
    case 'night':
      // `١٢ ليلًا` is midnight and `٣ ليلًا` the small hours; `٩ ليلًا` is 21:00.
      return h <= 5 ? h : h + 12
    default:
      return h + 12
  }
}

const pad = (n: number): string => String(n).padStart(2, '0')

function fail(reason: TimeInputError): ParseTimeInputResult {
  return { ok: false, reason }
}

/**
 * Read a time of day from what a person typed.
 *
 * Bidi controls are removed; Arabic-Indic and Persian digits are read as
 * digits (mixed digit sets too); NBSP and narrow NBSP count as spaces.
 * Hours and minutes are separated by `:`, the Arabic decimal separator `٫`
 * or `.`; `330` and `1530` are compact `3:30` and `15:30`. A trailing
 * `AM`/`PM` (dots optional), `ص`/`م`, or a period word (`morning`, `noon`,
 * `afternoon`, `evening`, `night`, `صباحًا`, `ظهرًا`, `عصرًا`, `مساءً`,
 * `ليلًا`, …) sets the half of the day: `12 AM` is `00`, `12 PM` is `12`,
 * and `night` with 12 or 1–5 is early morning. A marker on an hour above 12
 * is `'range'`.
 *
 * Never throws: failures return `{ ok: false, reason }`.
 *
 * @example
 * parseTimeInput('٣:٣٠ م') // { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
 * parseTimeInput('330') // { ok: true, hour: 3, minute: 30, second: 0, text24: '03:30' }
 * parseTimeInput('13 PM') // { ok: false, reason: 'range' }
 * parseTimeInput('3', { hour12: true }) // { ok: false, reason: 'ambiguous' }
 */
export function parseTimeInput(text: string, options: ParseTimeInputOptions = {}): ParseTimeInputResult {
  try {
    const { hour12 = false, defaultMeridiem, allowSeconds = false, allowEndOfDay = false } = options ?? {}
    // Arabic-Indic (U+0660–U+0669) and Persian (U+06F0–U+06F9) digits keep their value in the low four bits.
    const source = stripBidiControls(text == null ? '' : String(text))
      .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) & 15))
      .replace(ARABIC_MARKS, '')
      .replace(SPACES, ' ')
      .trim()
      .toLowerCase()
    if (!source) return fail('empty')

    const marked = MARKER.exec(source)
    const period = marked ? PERIODS[marked.findIndex((group, index) => index > 1 && group !== undefined) - 2] : undefined
    const digits = (marked ? marked[1]! : source).replace(/\s*[:.\u066B]\s*/g, ':')
    const parts = /^(\d{1,2})(?::(\d{2})(?::(\d{2}))?)?$/.exec(digits)
      ?? (/^\d{3,6}$/.test(digits) ? /^(\d{1,2})(\d{2})(\d{2})?$/.exec(digits) : null)
    if (!parts || (parts[3] !== undefined && !allowSeconds)) return fail('syntax')

    let hour = Number(parts[1])
    const minute = Number(parts[2] ?? 0)
    const second = Number(parts[3] ?? 0)
    if (minute > 59 || second > 59) return fail('range')

    if (period) {
      if (hour > 12) return fail('range')
      hour = withPeriod(hour, period)
    }
    else if (hour === 24) {
      if (!allowEndOfDay || minute || second) return fail('range')
    }
    else if (hour > 23) {
      return fail('range')
    }
    else if (hour12 && hour >= 1 && hour <= 12) {
      if (defaultMeridiem !== 'am' && defaultMeridiem !== 'pm') return fail('ambiguous')
      hour = withPeriod(hour, defaultMeridiem)
    }

    const text24 = `${pad(hour)}:${pad(minute)}${parts[3] === undefined ? '' : `:${pad(second)}`}`
    return { ok: true, hour, minute, second, text24 }
  }
  catch {
    return fail('syntax')
  }
}

function isIntegerIn(n: unknown, max: number): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max
}

/** Formatters by locale tag and options; emptied when it reaches 32, like the `Intl` caches in `format.ts`. */
const timeFormatters = /*#__PURE__*/ new Map<string, Intl.DateTimeFormat>()

function timeFormatter(locale: string, numberingSystem: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${numberingSystem}|${JSON.stringify(options)}`
  let formatter = timeFormatters.get(key)
  if (!formatter) {
    // A malformed tag falls back to its language subtag, then to English.
    for (const candidate of [locale, locale.split(/[-_]/)[0]!, 'en']) {
      try {
        formatter = new Intl.DateTimeFormat(withNumberingSystem(candidate, numberingSystem), options)
        break
      }
      catch {
        continue
      }
    }
    if (timeFormatters.size >= 32) timeFormatters.clear()
    timeFormatters.set(key, formatter!)
  }
  return formatter!
}

/**
 * Write a time of day the way the locale displays it, through
 * `Intl.DateTimeFormat` in UTC so the device time zone never shifts it.
 *
 * The hour cycle comes from the locale (`3:30 PM` in `en`, `٣:٣٠ م` in `ar`,
 * `١٥:٣٠` in `ar-MA`) unless `hour12` forces one. Seconds are shown only when
 * `time.second` is given. `24:00` is written on a 24-hour clock. An invalid
 * time returns `''`.
 *
 * @example
 * formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: false }) // '٣:٣٠ م'
 * formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'en', isolate: false }) // '3:30 PM'
 */
export function formatTimeOfDay(time: TimeOfDay, options: FormatTimeOfDayOptions = {}): string {
  const { locale = 'en', hour12, numberingSystem, isolate = true } = options ?? {}
  const { hour, minute, second } = time ?? ({} as TimeOfDay)
  if (!isIntegerIn(hour, 24) || !isIntegerIn(minute, 59) || !(second === undefined || isIntegerIn(second, 59))
    || (hour === 24 && (minute || second))) return ''

  const tag = String(locale).trim() || 'en'
  const endOfDay = hour === 24
  const cycle = endOfDay ? 'h23' : hour12 === undefined ? undefined : hour12 ? 'h12' : 'h23'
  const formatter = timeFormatter(tag, numberingSystem ?? (/^ar(?:[-_]|$)/i.test(tag) ? 'arab' : 'latn'), {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    ...(second !== undefined && { second: '2-digit' }),
    ...(cycle && { hourCycle: cycle }),
  })
  let text = ''
  for (const { type, value } of formatter.formatToParts(Date.UTC(1970, 0, 1, endOfDay ? 0 : hour, minute, second ?? 0))) {
    // Intl has no 24:00: write midnight on a 24-hour clock with 24 in its hour digits.
    text += endOfDay && type === 'hour'
      ? new Intl.NumberFormat(`en-u-nu-${formatter.resolvedOptions().numberingSystem}`, { minimumIntegerDigits: value.length }).format(24)
      : value
  }
  return isolate ? isolateText(text, isolate === true ? 'auto' : isolate) : text
}

/**
 * Move a time by whole steps on a grid that starts at midnight.
 *
 * `unit: 'minute'` moves the time of day, with carries into the hour; a time
 * off the grid (or with seconds) first snaps to the next grid point in the
 * direction of travel, so `10:07` with `step: 15` goes up to `10:15` and down
 * to `10:00`. `unit: 'hour'` moves the hour on its grid and keeps the minutes
 * and seconds. With `wrap` (default) the time wraps around midnight;
 * otherwise it stops at the first or last grid point of the day.
 *
 * @example
 * stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15 }) // { hour: 0, minute: 0, second: 0 }
 * stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15, wrap: false }) // { hour: 23, minute: 45, second: 0 }
 */
export function stepTime(time: TimeOfDay, options: StepTimeOptions): Required<TimeOfDay> {
  const { unit, delta, step = 1, wrap = true } = options
  const byHour = unit === 'hour'
  const finite = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0)
  const hour = finite(time?.hour)
  const minute = finite(time?.minute)
  const second = finite(time?.second)

  const span = byHour ? 24 : 1440
  const grid = Math.min(span, Math.max(1, Math.trunc(finite(step)) || 1))
  const points = Math.ceil(span / grid)
  const moves = Math.trunc(finite(delta))
  const position = (byHour ? hour : hour * 60 + minute + second / 60) / grid

  let index = Number.isInteger(position)
    ? position + moves
    : moves > 0 ? Math.ceil(position) + moves - 1 : moves < 0 ? Math.floor(position) + moves + 1 : Math.round(position)
  index = wrap ? ((index % points) + points) % points : Math.min(points - 1, Math.max(0, index))

  const value = index * grid
  return byHour
    ? { hour: value, minute, second }
    : { hour: Math.floor(value / 60), minute: value % 60, second: 0 }
}
