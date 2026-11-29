/**
 * Locale-aware file sizes: "١٫٥ ميغابايت", "1.5 MB", "1.5 MiB".
 *
 * The bug this file exists for: `(bytes / 1e6).toFixed(1) + ' MB'`. An Arabic
 * upload widget or download list gets a Latin unit glued to Western digits,
 * `toFixed` rounds 1.005 the wrong way, the unit never changes with the size,
 * and a `bigint` from the File System Access API turns into `NaN`. CLDR already
 * has the unit names, the plural forms and the digits for every locale.
 *
 * `formatFileSize` scales the byte count to the largest unit whose value is at
 * least 1, carrying a rounded value that reaches the next unit's size into it.
 * For `si` (powers of 1000, the default) the value goes through
 * `Intl.NumberFormat` in `style: 'unit'` with the sanctioned units `byte`,
 * `kilobyte`, `megabyte`, `gigabyte`, `terabyte` and `petabyte`, which picks
 * the plural form and the digits. For `iec` (powers of 1024) the number is
 * formatted with `Intl.NumberFormat` and the documented IEC name (`B`, `KiB`,
 * `MiB`, `GiB`, `TiB`, `PiB`) is appended in Latin script, wrapped in
 * LRI ... PDI so it stays left to right inside Arabic text.
 *
 * No Vue import, no DOM access: safe in SSR and tree-shakeable on its own.
 */
import { LRI, PDI } from './bidi'
import { FORMATTER_CACHE_LIMIT, withNumberingSystem } from './format'

/**
 * `'si'` (default) scales by powers of 1000 and writes the locale's own unit
 * names; `'iec'` scales by powers of 1024 and writes the Latin IEC names.
 */
export type FileSizeStandard = 'si' | 'iec'

/** Options for {@link formatFileSize}. */
export interface FormatFileSizeOptions {
  /** BCP-47 locale tag. Defaults to `'en'`; an invalid tag falls back to its language, then to `'en'`. */
  locale?: string
  /** `'si'` (default, powers of 1000) or `'iec'` (powers of 1024, Latin unit names). */
  standard?: FileSizeStandard
  /**
   * Digits after the decimal point, 0 to 20. Defaults to 1, and to 0 for
   * bytes. Rounding is the locale's own (`Intl.NumberFormat`, half away from
   * zero); a rounded value that reaches the next unit's size is carried into
   * it, except at petabyte (`PiB`), which keeps the value.
   */
  maximumFractionDigits?: number
  /**
   * `'long'` (default) writes `ميغابايت`, `'short'` `م.ب`, and `'narrow'` the
   * tightest form the locale has. Only used by `si`; the IEC names are fixed.
   */
  unitDisplay?: 'short' | 'long' | 'narrow'
  /** Digits to use: `'latn'` for `0123`, `'arab'` for `٠١٢٣`. Defaults to the locale's own. */
  numberingSystem?: string
}

/** The sanctioned `Intl.NumberFormat` units for `si`, smallest first. */
const SI_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const

/**
 * The documented IEC names, in the same order. They are written in Latin
 * script in every locale, so they are appended by hand inside an isolate
 * rather than looked up in CLDR.
 */
const IEC_UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'] as const

/**
 * Powers of 1000 and of 1024 up to the fifth. Every entry is exact as a
 * `number` (1000^5 = 10^15 and 1024^5 = 2^50 are both below 2^53) and as a
 * `bigint`, so a `bigint` byte count can be scaled without losing the units
 * below the rounding digit.
 */
const SI_POWERS = [1, 1e3, 1e6, 1e9, 1e12, 1e15] as const
const IEC_POWERS = [1, 1024, 1024 ** 2, 1024 ** 3, 1024 ** 4, 1024 ** 5] as const
const SI_BIG_POWERS = /*#__PURE__*/ SI_POWERS.map(BigInt)
const IEC_BIG_POWERS = /*#__PURE__*/ IEC_POWERS.map(BigInt)

/** Upper bound on the `Intl.NumberFormat` instances this module keeps. */
export const FILESIZE_CACHE_LIMIT = FORMATTER_CACHE_LIMIT

/**
 * The LRU of `Intl.NumberFormat` instances. `format.ts` does not export its
 * cache class, so this module keeps its own: a `Map` iterates in insertion
 * order, which makes the first key the least recently used one.
 */
const formatters = /*#__PURE__*/ new Map<string, Intl.NumberFormat>()

/** Inspect the formatter cache. Test helper; not part of the public contract. */
export function filesizeCacheStats(): { size: number, limit: number } {
  return { size: formatters.size, limit: FILESIZE_CACHE_LIMIT }
}

/** Empty the formatter cache. Test helper; not part of the public contract. */
export function resetFileSizeCache(): void {
  formatters.clear()
}

/**
 * A cached formatter for the locale, with the same fallbacks as the other
 * helpers: the tag as given, then its language subtag, then `'en'`.
 */
function numberFormatter(
  locale: string,
  numberingSystem: string | undefined,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const base = locale.replace(/_/g, '-')
  const key = `${withNumberingSystem(base, numberingSystem)}|${JSON.stringify(options)}`
  let cached = formatters.get(key)
  if (cached) {
    formatters.delete(key)
  }
  else {
    for (const candidate of [base, base.split('-')[0]!]) {
      try {
        cached = new Intl.NumberFormat(withNumberingSystem(candidate, numberingSystem), options)
        break
      }
      catch {
        continue
      }
    }
    cached ??= new Intl.NumberFormat(withNumberingSystem('en', numberingSystem), options)
    if (formatters.size >= FILESIZE_CACHE_LIMIT) formatters.delete(formatters.keys().next().value!)
  }
  formatters.set(key, cached)
  return cached
}

/**
 * Development throws a `TypeError` for invalid input; production (and browser
 * builds with no `process` global) returns an empty string instead, so a bad
 * value leaves a gap in the page rather than crashing a render.
 */
function invalid(name: string, value: unknown): string {
  try {
    // Keep NODE_ENV available to Node and to the consuming bundler.
    if (process.env.NODE_ENV === 'production') return ''
  }
  catch {
    // The standalone browser build has no process global.
    return ''
  }
  throw new TypeError(`[vue-rtl-kit] formatFileSize: invalid ${name}: ${String(value)}`)
}

/**
 * Format a byte count in the locale's own unit names, plural forms and digits.
 *
 * `bytes` is a `number` or a `bigint`; a `bigint` keeps its exact value above
 * `Number.MAX_SAFE_INTEGER`. The largest unit whose value is at least 1 is
 * chosen: 999 bytes stay bytes, 1000 is `1 kilobyte`, 1024 with
 * `standard: 'iec'` is `1 KiB`. A rounded value that reaches the next unit's
 * size is carried into it (999,999 bytes is `1 megabyte`). Petabyte (`PiB`)
 * is the largest unit; bigger values stay in it (`1,000 PB`).
 *
 * **si** (default, powers of 1000) formats the scaled value with
 * `Intl.NumberFormat` in `style: 'unit'`, so the unit name, its plural form
 * and the digits come from CLDR: `1.5 ميغابايت`, `١٫٥ ميغابايت`, `1.5 MB`.
 * `unitDisplay` picks the `'long'` (default), `'short'` or `'narrow'` name.
 *
 * **iec** (powers of 1024) formats the number with `Intl.NumberFormat` and
 * appends the documented IEC name (`B`, `KiB`, `MiB`, `GiB`, `TiB`, `PiB`) in
 * Latin script, wrapped in LRI ... PDI (`U+2066` / `U+2069`) so the name stays
 * left to right inside Arabic text. `unitDisplay` is not used: the names are
 * fixed symbols, the same in every locale.
 *
 * **Rounding.** `maximumFractionDigits` (0 to 20) defaults to 1, and to 0 for
 * bytes. Rounding is `Intl.NumberFormat`'s own, half away from zero. A rounded
 * value that reaches the next unit's size is carried into it and recomputed:
 * 999,999 bytes is `1 megabyte`, never `1,000 kilobytes`, and 1,048,575 bytes
 * with `standard: 'iec'` is `1 MiB`. Petabyte (`PiB`) is the ceiling and keeps
 * the value.
 *
 * **Zero and negative values.** Zero is written in bytes (`0 bytes`,
 * `٠ بايت`, `0 B`) and never carries a sign, so `-0` is `0 bytes`. A negative
 * value keeps the locale's minus sign with its bidi mark, in front of the
 * number (`-1.5 MB`, `\u200E-1.5 ميغابايت`).
 *
 * **Invalid input** - anything that is not a finite `number` or a `bigint`
 * (`NaN`, `Infinity`, a numeric string), an unknown `standard` or
 * `unitDisplay`, a `maximumFractionDigits` that is not an integer between 0
 * and 20, or a `locale` that is not a string - throws `TypeError` in
 * development and returns an empty string in production.
 *
 * @example
 * formatFileSize(1_500_000, { locale: 'ar', numberingSystem: 'latn' }) // '1.5 ميغابايت'
 * formatFileSize(1_500_000, { locale: 'ar-EG', numberingSystem: 'arab' }) // '١٫٥ ميغابايت'
 * formatFileSize(1_572_864, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' }) // '١٫٥ \u2066MiB\u2069'
 * formatFileSize(1_500_000, { locale: 'en', unitDisplay: 'short' }) // '1.5 MB'
 * formatFileSize(BigInt(2) ** BigInt(60), { locale: 'en' }) // '1,152.9 PB'
 * formatFileSize(0, { locale: 'ar-EG', numberingSystem: 'arab' }) // '٠ بايت'
 */
export function formatFileSize(bytes: number | bigint, options: FormatFileSizeOptions = {}): string {
  const { locale = 'en', standard = 'si', maximumFractionDigits, unitDisplay = 'long', numberingSystem } = options || {}

  if (!(typeof bytes === 'bigint' || (typeof bytes === 'number' && Number.isFinite(bytes)))) return invalid('bytes', bytes)
  if (typeof locale !== 'string') return invalid('locale', locale)
  if (standard !== 'si' && standard !== 'iec') return invalid('standard', standard)
  if (unitDisplay !== 'short' && unitDisplay !== 'long' && unitDisplay !== 'narrow') return invalid('unitDisplay', unitDisplay)
  if (
    maximumFractionDigits !== undefined
    && !(Number.isInteger(maximumFractionDigits) && maximumFractionDigits >= 0 && maximumFractionDigits <= 20)
  ) return invalid('maximumFractionDigits', maximumFractionDigits)

  const iec = standard === 'iec'
  const powers = iec ? IEC_POWERS : SI_POWERS
  const bigPowers = iec ? IEC_BIG_POWERS : SI_BIG_POWERS
  const step = iec ? 1024 : 1000
  let unit = powers.length - 1
  if (typeof bytes === 'bigint') {
    const size = bytes < BigInt(0) ? -bytes : bytes
    while (unit > 0 && size < bigPowers[unit]!) unit--
  }
  else {
    const size = Math.abs(bytes)
    while (unit > 0 && size < powers[unit]!) unit--
  }
  let value = scaled(bytes, unit, powers, bigPowers)
  // Choose the unit from the rounded value: a rounded number that reaches
  // the next unit's size is carried into it and recomputed, so 999,999 bytes
  // is 1 megabyte, never 1,000 kilobytes. The largest unit keeps the value.
  for (;;) {
    const digits = maximumFractionDigits ?? (unit === 0 ? 0 : 1)
    // Round exactly as the output formatter does (same engine, same digits),
    // in Western digits without grouping so the result parses back cleanly.
    const rounded = Number(numberFormatter('en', 'latn', { maximumFractionDigits: digits, useGrouping: false }).format(value))
    if (unit === powers.length - 1 || Math.abs(rounded) < step) break
    unit++
    value = scaled(bytes, unit, powers, bigPowers)
  }
  // A zero never carries a sign: Intl writes -0 as "-0" otherwise.
  if (value === 0) value = 0

  const digits = maximumFractionDigits ?? (unit === 0 ? 0 : 1)
  if (iec) {
    const count = numberFormatter(locale, numberingSystem, { maximumFractionDigits: digits }).format(value)
    return `${count} ${LRI}${IEC_UNITS[unit]}${PDI}`
  }
  return numberFormatter(locale, numberingSystem, {
    style: 'unit',
    unit: SI_UNITS[unit],
    unitDisplay,
    maximumFractionDigits: digits,
  }).format(value)
}

/**
 * The value of `bytes` in `powers[unit]`. A `bigint` is divided with bigint
 * arithmetic first: the whole part may be huge, but the fraction below it is
 * exact, because both the remainder and the power are below 2^53.
 */
function scaled(bytes: number | bigint, unit: number, powers: readonly number[], bigPowers: readonly bigint[]): number {
  if (typeof bytes === 'bigint') {
    const negative = bytes < BigInt(0)
    const size = negative ? -bytes : bytes
    const value = Number(size / bigPowers[unit]!) + Number(size % bigPowers[unit]!) / powers[unit]!
    return negative ? -value : value
  }
  return bytes / powers[unit]!
}