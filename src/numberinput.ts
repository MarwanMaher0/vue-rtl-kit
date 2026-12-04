/**
 * Locale- and Arabic-aware numeric input helpers.
 *
 * Pure, Vue-free, SSR-safe functions for normalizing mixed-script numeric input
 * (Western, Arabic-Indic `٠–٩`, Persian `۰–۹`, fullwidth, or locale digits,
 * plus both Arabic separators `٫` U+066B and `٬` U+066C) and formatting with
 * live grouping separators while preserving the caret position.
 */
import type { NumberingSystem } from './types'

/** Options for {@link normalizeNumericInput}. */
export interface NormalizeNumericInputOptions {
  /** BCP-47 locale tag used to interpret locale decimal and grouping separators. Defaults to `'en'`. */
  locale?: string
  /** Numbering system whose digits and separators are also recognized (e.g. `'latn'`, `'arab'`, `'arabext'`). */
  numberingSystem?: NumberingSystem
  /** Allow a leading minus sign (`-` or `U+2212`). Defaults to `true`. */
  allowNegative?: boolean
  /**
   * Maximum number of fraction digits kept after the decimal separator.
   * `0` disallows decimals altogether; `undefined` keeps all fraction digits.
   */
  maxFractionDigits?: number
}

/** Result returned by {@link normalizeNumericInput}. */
export interface NormalizedNumericInput {
  /** Parsed finite JavaScript number, or `null` when empty, incomplete, or non-finite. */
  value: number | null
  /** Canonical ASCII numeric string (e.g. `'-1234.5'`, `'-'`, `'12.'`, `''`). */
  text: string
  /** `true` when `value` is a finite number (`value !== null`). */
  valid: boolean
}

/** Options for {@link formatWhileTyping}. */
export interface FormatWhileTypingOptions extends NormalizeNumericInputOptions {
  /** Insert locale grouping separators in the integer part. Defaults to `true`. */
  useGrouping?: boolean
}

/** Result returned by {@link formatWhileTyping}. */
export interface FormattedTypingResult extends NormalizedNumericInput {
  /** New UTF-16 caret offset in `text` so the cursor does not jump as separators appear or disappear. */
  caret: number
}

const MARKS = /[\u061C\u200E\u200F\u2066-\u2069]/g
const DIGITS = /[0-9\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/
const isFin = Number.isFinite as (v: unknown) => v is number

/**
 * Normalize free-form numeric text from any digit system and Arabic or locale
 * separators into a canonical ASCII number string and parsed value.
 *
 * Never throws; invalid or empty input returns `{ value: null, text: '', valid: false }`.
 */
export function normalizeNumericInput(
  text: string,
  options?: NormalizeNumericInputOptions,
): NormalizedNumericInput {
  const o = options || {}
  const mf = o.maxFractionDigits
  const maxFrac = isFin(mf) ? (mf > 0 ? mf | 0 : 0) : 1e9
  let nf: Intl.NumberFormat
  try {
    nf = new Intl.NumberFormat(o.locale || 'en', o as Intl.NumberFormatOptions)
  }
  catch {
    nf = new Intl.NumberFormat('en')
  }
  const sample = nf.format(-9876543210.5).replace(MARKS, '')
  const minus = sample[0]!
  const dec = sample[sample.length - 2]!
  const grp = sample.length > 13 ? sample[sample.length - 6]! : ''
  const digits = sample.slice(1, -2).split(grp).join('')
  const clean = typeof text === 'string' ? text.replace(/(\p{L})([.,]|-(?=\p{L}))/gu, '$1 ') : ''

  let neg = 0
  let intPart = ''
  let hasDec = 0
  let frac = ''
  let idx: number
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!
    const dig = DIGITS.test(ch) ? ch.charCodeAt(0) & 15 : (idx = digits.indexOf(ch)) < 0 ? -1 : 9 - idx
    if (dig >= 0) {
      if (!hasDec) intPart += dig
      else if (frac.length < maxFrac) frac += dig
    }
    else if (o.allowNegative !== false && !neg && !hasDec && !intPart && (`-\u2212${minus}`).includes(ch)) {
      neg = 1
    }
    else if (!hasDec && (`\u066B${dec}${dec === ',' ? '' : '.'}`).includes(ch)) {
      hasDec = 1
    }
  }

  const showDec = hasDec && maxFrac
  const canonical = (neg ? '-' : '') + intPart + (showDec ? '.' : '') + frac
  const parsed = +(canonical || NaN)
  const valid = isFin(parsed)
  return { value: valid ? (parsed || 0) : null, text: canonical, valid }
}

/**
 * Format numeric input for live display with grouping separators in the chosen
 * locale and numbering system while keeping the caret anchored to the user's
 * edit position.
 *
 * Caret preservation algorithm:
 * 1. Normalize `text` in a single left-to-right pass while counting how many
 *    surviving significant tokens (optional leading minus sign, digits, and
 *    optional decimal separator) appear strictly before `caret`, collapsing
 *    redundant leading zeros before another integer digit (`05` -> `5`,
 *    `٠٥` -> `٥`) while keeping `0.` / `0.5`.
 * 2. Format the integer part via `Intl.NumberFormat` (respecting locale group
 *    sizes such as 3-digit or Indian lakh grouping and `useGrouping: false`),
 *    strip invisible bidi control marks, and transliterate any remaining ASCII
 *    digits into the locale numbering system.
 * 3. Walk the formatted string skipping grouping separators; once the saved
 *    left-of-caret count is reached, record that UTF-16 offset as `caret`.
 *
 * Never throws; invalid or non-string input returns an empty result with `caret: 0`.
 */
export function formatWhileTyping(
  text: string,
  caret: number,
  options?: FormatWhileTypingOptions,
): FormattedTypingResult {
  const o = options || {}
  const mf = o.maxFractionDigits
  const maxFrac = isFin(mf) ? (mf > 0 ? mf | 0 : 0) : 1e9
  let nf: Intl.NumberFormat
  try {
    nf = new Intl.NumberFormat(o.locale || 'en', o as Intl.NumberFormatOptions)
  }
  catch {
    nf = new Intl.NumberFormat('en')
  }
  const sample = nf.format(-9876543210.5).replace(MARKS, '')
  const minus = sample[0]!
  const dec = sample[sample.length - 2]!
  const grp = sample.length > 13 ? sample[sample.length - 6]! : ''
  const digits = sample.slice(1, -2).split(grp).join('')
  const lim = isFin(caret) ? caret | 0 : 1e9
  const clean = typeof text === 'string' ? text.replace(/(\p{L})([.,]|-(?=\p{L}))/gu, '$1 ') : ''

  let neg = 0
  let intPart = ''
  let hasDec = 0
  let frac = ''
  let left = 0
  let idx: number
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!
    const dig = DIGITS.test(ch) ? ch.charCodeAt(0) & 15 : (idx = digits.indexOf(ch)) < 0 ? -1 : 9 - idx
    if (dig >= 0) {
      if (!hasDec) {
        if (intPart === '0') {
          intPart = ''
          if (left > neg) left--
        }
        intPart += dig
      }
      else if (frac.length < maxFrac) frac += dig
      else continue
    }
    else if (o.allowNegative !== false && !neg && !hasDec && !intPart && (`-\u2212${minus}`).includes(ch)) {
      neg = 1
    }
    else if (!hasDec && (`\u066B${dec}${dec === ',' ? '' : '.'}`).includes(ch)) {
      hasDec = 1
      if (!maxFrac) continue
    }
    else {
      continue
    }
    if (i < lim) left++
  }

  const showDec = hasDec && maxFrac
  const parsed = +(((neg ? '-' : '') + intPart + (showDec ? '.' : '') + frac) || NaN)
  const valid = isFin(parsed)
  const out = ((neg ? minus : '')
    + (intPart ? nf.format(BigInt(intPart)) : '')
    + (showDec ? dec : '')
    + frac)
    .replace(MARKS, '')
    .replace(/\d/g, c => digits[9 - +c]!)

  let nc = 0
  while (left && nc < out.length) {
    if (out[nc++] !== grp) left--
  }
  return { text: out, caret: nc, value: valid ? (parsed || 0) : null, valid }
}
