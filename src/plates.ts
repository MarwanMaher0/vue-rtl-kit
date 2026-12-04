/**
 * Vehicle registration plate normalization, comparison, and bidi-safe
 * formatting for Saudi Arabia (`SA`) and Egypt (`EG`).
 *
 * Pure and Vue-free: no DOM access, no network calls, and no dependencies.
 */

/** Supported vehicle registration plate countries. */
export type PlateCountry = 'SA' | 'EG'

/** Display style accepted by {@link formatPlate}. */
export type PlateFormatStyle = 'arabic' | 'latin' | 'both'

/** Target script used for live letter folding in {@link usePlateInput}. */
export type PlateInputScript = 'preserve' | 'arabic' | 'latin'

/** Stable machine-readable error codes returned by {@link normalizePlate}. */
export type PlateErrorCode =
  | 'empty'
  | 'unsupported-country'
  | 'invalid-character'
  | 'invalid-letter'
  | 'invalid-format'
  | 'missing-digits'
  | 'missing-letters'
  | 'digits-length'
  | 'letters-length'

/** Options for {@link normalizePlate} and {@link isSamePlate}. */
export interface NormalizePlateOptions {
  /** Plate country rules to apply (defaults to `'SA'`). */
  country?: PlateCountry
}

/** Normalized vehicle plate returned when {@link normalizePlate} succeeds. */
export interface NormalizedPlate {
  ok: true
  /** Country code (`'SA'` or `'EG'`). */
  country: PlateCountry
  /** Canonical Arabic letters (`1` to `3` characters, unspaced, e.g. `'ابح'`). */
  letters: string
  /** Canonical uppercase Latin equivalents (`1` to `3` characters, e.g. `'ABJ'`). */
  latinLetters: string
  /** Canonical ASCII digits (`1` to `4` digits, e.g. `'1234'`). */
  digits: string
  /** Canonical plain-text representation without bidi controls (e.g. `'ا ب ح 1234'`). */
  text: string
}

/** Error result returned when {@link normalizePlate} rejects an input. */
export interface PlateError {
  ok: false
  /** Stable machine-readable error code. */
  error: PlateErrorCode
}

/** Discriminated result returned by {@link normalizePlate}. */
export type NormalizePlateResult = NormalizedPlate | PlateError

// Official 17-letter Saudi General Department of Traffic and Egyptian Traffic Law mappings.
const TABLES: Record<PlateCountry, readonly [string, string]> = {
  SA: ['ابحدرسصطعقكلمنهوى', 'ABJDRSXTEGKLZNHUV'],
  EG: ['ابجدرسصطعفقلمنهوى', 'ABGDRSCTEFKLMNHWY'],
}

const STRIP_RE = /[\u061C\u0640\u200C\u200E\u200F\u202A-\u202E\u2066-\u2069]/
const SEP_RE = /[\s\-\u2013\u2014\u2212]/
const LETTER_RE = /\p{L}/u

const foldDigit = (c: number): string =>
  c >= 48 && c <= 57
    ? String.fromCharCode(c)
    : c >= 0x0660 && c <= 0x0669
      ? String.fromCharCode(c - 0x0630)
      : c >= 0x06F0 && c <= 0x06F9
        ? String.fromCharCode(c - 0x06C0)
        : ''

const foldAr = (ch: string): string =>
  'أإآٱ'.includes(ch) ? 'ا' : 'يی'.includes(ch) ? 'ى' : ch

const upperAscii = (ch: string, c: number): string =>
  c >= 97 && c <= 122 ? String.fromCharCode(c - 32) : ch

const spaceChars = (s: string): string => [...s].join(' ')

const resolvePlate = (
  plate: NormalizedPlate | NormalizePlateResult | string,
  options?: NormalizePlateOptions,
): NormalizedPlate | null => {
  const res = typeof plate === 'string'
    ? normalizePlate(plate, options)
    : plate && typeof plate === 'object' && plate.ok === true
      ? plate
      : null
  return res && res.ok ? res : null
}

/**
 * Normalize and validate a Saudi (`'SA'`, default) or Egyptian (`'EG'`)
 * vehicle license plate. Never throws.
 */
export function normalizePlate(
  input: string,
  options?: NormalizePlateOptions,
): NormalizePlateResult {
  const country = options?.country ?? 'SA'
  const table = TABLES[country]
  if (!table) return { ok: false, error: 'unsupported-country' }
  if (typeof input !== 'string') return { ok: false, error: 'empty' }

  const [arTable, laTable] = table
  let letters = ''
  let latinLetters = ''
  let digits = ''
  let prev = 0
  let transitions = 0

  for (const ch of input) {
    if (STRIP_RE.test(ch) || SEP_RE.test(ch)) continue
    const code = ch.charCodeAt(0)
    const digit = ch.length === 1 ? foldDigit(code) : ''
    if (digit) {
      if (prev === 2) transitions++
      prev = 1
      digits += digit
    }
    else if (LETTER_RE.test(ch)) {
      if (prev === 1) transitions++
      prev = 2
      let idx = arTable.indexOf(foldAr(ch))
      if (idx === -1 && ch.length === 1) idx = laTable.indexOf(upperAscii(ch, code))
      if (idx === -1) return { ok: false, error: 'invalid-letter' }
      letters += arTable[idx]
      latinLetters += laTable[idx]
    }
    else {
      return { ok: false, error: 'invalid-character' }
    }
  }

  const error: PlateErrorCode | null = !digits && !letters
    ? 'empty'
    : transitions > 1
      ? 'invalid-format'
      : !digits
        ? 'missing-digits'
        : !letters
          ? 'missing-letters'
          : digits.length > 4
            ? 'digits-length'
            : letters.length > 3
              ? 'letters-length'
              : null

  return error
    ? { ok: false, error }
    : { ok: true, country, letters, latinLetters, digits, text: `${spaceChars(letters)} ${digits}` }
}

/**
 * Format a normalized plate (or raw plate string) wrapped in Unicode bidi
 * isolates (`RLI`/`LRI` … `PDI`) so letters and digits never reorder in RTL
 * text. Returns `''` for an invalid plate and never throws.
 */
export function formatPlate(
  plate: NormalizedPlate | NormalizePlateResult | string,
  style: PlateFormatStyle = 'arabic',
  options?: NormalizePlateOptions,
): string {
  const res = resolvePlate(plate, options)
  if (!res) return ''

  const arDigits = res.digits.replace(/\d/g, d => String.fromCharCode(d.charCodeAt(0) + 0x0630))
  const arabic = `\u2067${spaceChars(res.letters)} ${arDigits}\u2069`
  if (style === 'latin' || style === 'both') {
    const latin = `\u2066${res.digits} ${res.latinLetters}\u2069`
    return style === 'latin' ? latin : `${arabic} / ${latin}`
  }
  return arabic
}

/**
 * Return `true` when `a` and `b` represent the same valid vehicle plate across
 * Arabic/Latin scripts, digit systems, spacing, dashes, bidi marks, and group
 * orders. Returns `false` if either input is invalid. Never throws.
 */
export function isSamePlate(
  a: string | NormalizePlateResult,
  b: string | NormalizePlateResult,
  options?: NormalizePlateOptions,
): boolean {
  const na = resolvePlate(a, options)
  const nb = resolvePlate(b, options)
  if (!na || !nb) return false
  if (options?.country && (na.country !== options.country || nb.country !== options.country)) return false
  return na.country === nb.country && na.letters === nb.letters && na.digits === nb.digits
}

/**
 * Internal live-typing folder shared with {@link usePlateInput}.
 *
 * @internal
 */
export function foldPlateText(
  raw: string,
  start: number | null,
  end: number | null,
  country: PlateCountry = 'SA',
  script: PlateInputScript = 'preserve',
): { text: string, start: number | null, end: number | null } {
  const [arTable, laTable] = TABLES[country] ?? TABLES.SA
  let text = ''
  let s = start === null ? null : 0
  let e = end === null ? null : 0

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!
    const code = ch.charCodeAt(0)
    let out: string
    if (STRIP_RE.test(ch)) {
      out = ''
    }
    else {
      out = foldDigit(code)
      if (!out) {
        const ar = foldAr(ch)
        const up = upperAscii(ch, code)
        if (script === 'arabic') {
          const idx = laTable.indexOf(up)
          out = idx !== -1 ? arTable[idx]! : ar !== ch ? ar : up
        }
        else if (script === 'latin') {
          const idx = arTable.indexOf(ar)
          out = idx !== -1 ? laTable[idx]! : up
        }
        else {
          out = ar !== ch ? ar : up
        }
      }
    }
    text += out
    if (s !== null && i < start!) s += out.length
    if (e !== null && i < end!) e += out.length
  }

  return { text, start: s, end: e }
}
