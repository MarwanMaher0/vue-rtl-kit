/**
 * One-time code (OTP) and PIN extraction and normalization helpers.
 *
 * Pure, Vue-free, SSR-safe functions for pulling verification codes out of
 * Arabic or English SMS text in any Unicode decimal digit system and cleaning
 * typed or pasted code input.
 *
 * Visual order rule: split OTP and PIN boxes are ALWAYS ordered left to right
 * (`dir="ltr"` on the group container and on each box), even inside RTL pages
 * and forms. Numeric codes are read left to right in Arabic, Persian, and
 * Hebrew, so the first digit always sits on the left and typing, pasting, and
 * arrow keys move in visual left-to-right order.
 */

/**
 * Required visual direction for split OTP and PIN boxes: always `'ltr'`.
 *
 * One-time codes and PINs are read left to right even inside RTL languages
 * (Arabic, Persian, Hebrew). Always render the split-box group and each box
 * with `dir="ltr"` so the first digit sits on the left and focus, pasting, and
 * arrow-key navigation advance left to right regardless of page direction.
 */
export const OTP_BOX_DIRECTION = 'ltr' as const

/** Options for {@link extractCode}. */
export interface ExtractCodeOptions {
  /** Exact number of digits required for a matching code run. Defaults to `6`. */
  length?: number
}

/** Options for {@link normalizeCodeInput}. */
export interface NormalizeCodeInputOptions {
  /** Maximum number of allowed characters to keep. Omit for no length limit. */
  length?: number
  /** Keep ASCII Latin letters (`A–Z`, `a–z`) alongside digits. Defaults to `false`. */
  allowLetters?: boolean
}

function toAsciiDigit(char: string): string {
  const cp = char.codePointAt(0)!
  let base = cp
  while (/\p{Nd}/u.test(String.fromCodePoint(base - 1))) base--
  return '' + (cp - base) % 10
}

/**
 * Clean typed or pasted code input by keeping only allowed characters,
 * converting every Unicode decimal digit system (Western, Arabic-Indic `٠–٩`,
 * Persian `۰–۹`, fullwidth, Devanagari, Bengali, Thai, and any other `\p{Nd}`
 * script) to ASCII `0–9`, and truncating to `length` when provided.
 *
 * When `allowLetters` is `true`, ASCII Latin letters (`A–Z`, `a–z`) are kept
 * alongside digits with their original case preserved. Never throws.
 *
 * @example
 * normalizeCodeInput('٤٨٢-٩١٠', { length: 6 }) // '482910'
 * normalizeCodeInput('AB-١٢cd٣٤', { length: 6, allowLetters: true }) // 'AB12cd'
 */
export function normalizeCodeInput(
  value: string,
  options?: NormalizeCodeInputOptions,
): string {
  if (typeof value !== 'string') return ''
  const { allowLetters, length } = options || {}
  const clean = value
    .replace(/\p{Nd}/gu, toAsciiDigit)
    .replace(allowLetters ? /[^0-9A-Za-z]+/g : /\D+/g, '')
  return Number.isFinite(length)
    ? clean.slice(0, length! > 0 ? length! | 0 : 0)
    : clean
}

/**
 * Extract the first run of exactly `length` digits (default `6`) in any
 * Unicode decimal digit system from pasted SMS or message text, converting it
 * to ASCII digits (`0–9`).
 *
 * Horizontal spaces, dashes (`-`, en/em dash, Unicode minus), and Unicode bidi
 * marks or isolates may sit between digits of a code (for example `٤٨٢-٩١٠`,
 * `123 456`, or `\u200E٤٨٢\u200F \u200E٩١٠\u200F`).
 *
 * Leading full-length code rule: when the first digit group in a horizontal run
 * already has `length` digits (including dash-joined groups such as `٤٨٢-٩١٠`)
 * and is followed after a plain horizontal space by a differently sized number
 * (such as expiry minutes, a date, an amount, or a phone number in
 * `"code 482910 5 minutes"` or `"رمز التحقق ٤٨٢٩١٠ ١٢ دقيقة"`), that leading
 * `length`-digit code is returned. Runs whose groups all share the same length
 * (such as card numbers like `4111 1111 1111 1111`) or whose leading group does
 * not match `length` (such as phone numbers like `050 123 4567`, dashed
 * references like `123-456-789`, or single runs with fewer or more than
 * `length` digits) are skipped rather than sliced.
 *
 * Returns `null` when no matching code is found or when the input or length is
 * invalid. Never throws.
 *
 * @example
 * extractCode('رمز التحقق الخاص بك هو ٤٨٢-٩١٠ صالح لمدة 5 دقائق', { length: 6 })
 * // '482910'
 * extractCode('Your code 482910 5 minutes', { length: 6 })
 * // '482910'
 */
export function extractCode(
  text: string,
  options?: ExtractCodeOptions,
): string | null {
  const { length = 6 } = options || {}
  if (typeof text !== 'string' || length <= 0 || (length | 0) !== length) return null
  const clean = text
    .replace(/\p{Nd}/gu, toAsciiDigit)
    .replace(/\p{Bidi_Control}|[^\S\r\n]*[\p{Pd}\u2212][^\S\r\n]*/gu, '')
  for (const run of clean.match(/\d(?:[^\S\r\n]*\d)*/g) || []) {
    const groups = run.split(/[^\S\r\n]+/)
    const joined = groups.join('')
    if (joined.length === length) return joined
    if (groups[0]!.length === length && !groups.every(group => group.length === length)) {
      return groups[0]!
    }
  }
  return null
}
