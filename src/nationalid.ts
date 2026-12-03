/**
 * Normalization, validation, parsing, and bidi-safe formatting for Arab
 * national identity numbers: Saudi Arabia (SA), United Arab Emirates (AE),
 * Egypt (EG), and Kuwait (KW).
 *
 * Pure functions, zero Vue imports, zero DOM access, zero network calls.
 */
import { LRI, PDI } from './bidi'

/** Supported ISO 3166-1 alpha-2 country codes. */
export type NationalIdCountry = 'SA' | 'AE' | 'EG' | 'KW'

/** Stable error codes returned by {@link validateNationalId} for apps to translate. */
export type NationalIdInvalidReason =
  | 'length'
  | 'characters'
  | 'checksum'
  | 'date'
  | 'region'
  | 'prefix'

/** Holder classification encoded in Saudi national IDs (1 = citizen, 2 = resident Iqama). */
export type NationalIdHolderType = 'citizen' | 'resident'

/** Gender encoded in the 13th digit of Egyptian national IDs (odd = male, even = female). */
export type NationalIdGender = 'male' | 'female'

/** Validation result returned by {@link validateNationalId}. */
export interface NationalIdValidationResult {
  valid: boolean
  /** Normalized input (spaces, dashes, and bidi controls stripped; Arabic-Indic/Persian digits converted to ASCII). */
  normalized: string
  /** Present only when `valid` is `false`. */
  reason?: NationalIdInvalidReason
}

/** Parsed fields encoded in a valid Saudi National ID or Iqama. */
export interface SaudiNationalIdInfo {
  country: 'SA'
  holderType: NationalIdHolderType
}

/** Parsed fields encoded in a valid UAE Emirates ID. */
export interface EmiratesNationalIdInfo {
  country: 'AE'
  birthYear: number
}

/** Parsed fields encoded in a valid Egyptian National ID. */
export interface EgyptianNationalIdInfo {
  country: 'EG'
  /** ISO 8601 date string (`YYYY-MM-DD`). */
  birthDate: string
  birthYear: number
  /** Two-digit official governorate code (e.g. `'01'` for Cairo, `'88'` for outside Egypt). */
  governorateCode: string
  /** Official governorate name. */
  governorate: string
  gender: NationalIdGender
}

/** Parsed fields encoded in a valid Kuwaiti Civil ID. */
export interface KuwaitiNationalIdInfo {
  country: 'KW'
  /** ISO 8601 date string (`YYYY-MM-DD`). */
  birthDate: string
  birthYear: number
}

/** Mapping from country code to its parsed info shape. */
export interface NationalIdInfoMap {
  SA: SaudiNationalIdInfo
  AE: EmiratesNationalIdInfo
  EG: EgyptianNationalIdInfo
  KW: KuwaitiNationalIdInfo
}

/** Discriminated union of parsed info returned by {@link parseNationalId}. */
export type NationalIdInfo = NationalIdInfoMap[NationalIdCountry]

/** Options for {@link formatNationalId}. */
export interface FormatNationalIdOptions {
  /** Wrap non-empty output in `U+2066 LRI` … `U+2069 PDI` so groups stay LTR in RTL text. Defaults to `true`. */
  isolate?: boolean
}

// Per-country [expectedLength, separator, ...groupSizes].
const SPECS: Record<NationalIdCountry, readonly [number, string, ...number[]]> = {
  SA: [10, ' ', 4, 3, 3],
  AE: [15, '-', 3, 4, 7, 1],
  EG: [14, ' ', 1, 6, 2, 5],
  KW: [12, ' ', 1, 6, 5],
}

// Official Egyptian Civil Status Authority governorates (27 governorates + 88 outside Egypt)
// in official code order: 01–04 (0..3), 11–19 (4..12), 21–29 (13..21), 31–35 (22..26), 88 (27).
const EG_GOV_NAMES = 'Cairo,Alexandria,Port Said,Suez,Damietta,Dakahlia,Sharqia,Qalyubia,Kafr El Sheikh,Gharbia,Monufia,Beheira,Ismailia,Giza,Beni Suef,Fayoum,Minya,Asyut,Sohag,Qena,Aswan,Luxor,Red Sea,New Valley,Matrouh,North Sinai,South Sinai,Outside Egypt'
let egGovList: string[] | undefined

// Spaces (including NBSP), ASCII/Unicode dashes and minus signs, soft hyphen,
// zero-width spaces/joiners, and Unicode bidi control characters.
const STRIP = /[\s\p{Dash}\u2212\u00AD\u200B-\u200F\u061C\u202A-\u202E\u2060\u2066-\u2069]/gu

function getSpec(country: unknown): readonly [number, string, ...number[]] | undefined {
  const spec = typeof country === 'string' ? SPECS[country as NationalIdCountry] : undefined
  return Array.isArray(spec) ? spec : undefined
}

function egyptGovernorate(code: string): string | undefined {
  const n = +code
  const u = n % 10
  const idx = n === 88
    ? 27
    : u === 0
      ? -1
      : n <= 4
        ? u - 1
        : n < 11
          ? -1
          : n <= 29
            ? ((n / 10) | 0) * 9 + u - 6
            : n <= 35
              ? 21 + u
              : -1
  if (idx < 0) return undefined
  return (egGovList || (egGovList = EG_GOV_NAMES.split(',')))[idx]
}

function hasValidLuhn(digits: string): boolean {
  let sum = 0
  for (let i = digits.length - 1, dbl = false; i >= 0; i--, dbl = !dbl) {
    let n = digits.charCodeAt(i) - 48
    if (dbl) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
  }
  return sum % 10 === 0
}

function parseCenturyDate(digits: string): { birthDate: string, birthYear: number } | null {
  const year = (digits[0] === '2' ? 1900 : 2000) + +digits.slice(1, 3)
  const month = +digits.slice(3, 5)
  const day = +digits.slice(5, 7)
  if (month < 1 || month > 12 || day < 1) return null
  const maxDay = month === 2
    ? ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28)
    : (month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31)
  return day > maxDay
    ? null
    : { birthDate: `${year}-${digits.slice(3, 5)}-${digits.slice(5, 7)}`, birthYear: year }
}

function hasValidKuwaitChecksum(digits: string): boolean {
  // Official PACI weights [2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2] are 2^(11 - i) mod 11.
  let sum = 0
  for (let i = 10, w = 2; i >= 0; i--, w = (w * 2) % 11) {
    sum += (digits.charCodeAt(i) - 48) * w
  }
  return 11 - (sum % 11) === digits.charCodeAt(11) - 48
}

/**
 * Strip spaces, dashes, and Unicode bidi controls, and convert Arabic-Indic
 * (`٠–٩`) and Persian (`۰–۹`) digits to ASCII `0–9`.
 *
 * Non-digit characters are preserved so {@link validateNationalId} can report
 * `reason: 'characters'`.
 */
export function normalizeNationalId(value: string, _country: NationalIdCountry): string {
  return typeof value === 'string'
    ? value.replace(STRIP, '').replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
    : ''
}

interface InspectedNationalId {
  valid: boolean
  normalized: string
  reason?: NationalIdInvalidReason
  info: NationalIdInfo | null
}

function fail(normalized: string, reason: NationalIdInvalidReason): InspectedNationalId {
  return { valid: false, normalized, reason, info: null }
}

/** @internal Shared single-pass validation and parsing used by validate/parse/useNationalId. */
export function inspectNationalId(value: string, country: NationalIdCountry): InspectedNationalId {
  const normalized = normalizeNationalId(value, country)
  const spec = getSpec(country)
  if (!spec) return fail(normalized, 'region')
  if (/\D/.test(normalized)) return fail(normalized, 'characters')
  if (normalized.length !== spec[0]) return fail(normalized, 'length')

  if (country === 'SA') {
    if (normalized[0] !== '1' && normalized[0] !== '2') return fail(normalized, 'prefix')
    if (!hasValidLuhn(normalized)) return fail(normalized, 'checksum')
    return { valid: true, normalized, info: { country: 'SA', holderType: normalized[0] === '1' ? 'citizen' : 'resident' } }
  }

  if (country === 'AE') {
    if (!normalized.startsWith('784')) return fail(normalized, 'prefix')
    const birthYear = +normalized.slice(3, 7)
    if (birthYear < 1900 || birthYear > 2099) return fail(normalized, 'date')
    if (!hasValidLuhn(normalized)) return fail(normalized, 'checksum')
    return { valid: true, normalized, info: { country: 'AE', birthYear } }
  }

  if (normalized[0] !== '2' && normalized[0] !== '3') return fail(normalized, 'prefix')
  const date = parseCenturyDate(normalized)
  if (!date) return fail(normalized, 'date')

  if (country === 'EG') {
    const governorateCode = normalized.slice(7, 9)
    const governorate = egyptGovernorate(governorateCode)
    if (!governorate) return fail(normalized, 'region')
    // The 14th check digit algorithm is not publicly documented by the Egyptian
    // Civil Status Authority and is intentionally not verified.
    return {
      valid: true,
      normalized,
      info: {
        country: 'EG',
        birthDate: date.birthDate,
        birthYear: date.birthYear,
        governorateCode,
        governorate,
        gender: (normalized.charCodeAt(12) - 48) % 2 ? 'male' : 'female',
      },
    }
  }

  if (!hasValidKuwaitChecksum(normalized)) return fail(normalized, 'checksum')
  return { valid: true, normalized, info: { country: 'KW', birthDate: date.birthDate, birthYear: date.birthYear } }
}

/**
 * Validate a national identity number for Saudi Arabia (`SA`), the UAE (`AE`),
 * Egypt (`EG`), or Kuwait (`KW`).
 */
export function validateNationalId(
  value: string,
  country: NationalIdCountry,
): NationalIdValidationResult {
  const { valid, normalized, reason } = inspectNationalId(value, country)
  return valid ? { valid, normalized } : { valid, normalized, reason }
}

/**
 * Extract structured information encoded inside a valid national ID, or `null`
 * if the number is invalid for `country`.
 */
export function parseNationalId<C extends NationalIdCountry>(
  value: string,
  country: C,
): NationalIdInfoMap[C] | null {
  return inspectNationalId(value, country).info as NationalIdInfoMap[C] | null
}

/**
 * Format a national ID (including partial input while typing) with the
 * country's usual grouping and wrap non-empty output in `U+2066 LRI` …
 * `U+2069 PDI` by default so digit groups stay left-to-right inside RTL text.
 */
export function formatNationalId(
  value: string,
  country: NationalIdCountry,
  options?: FormatNationalIdOptions,
): string {
  const spec = getSpec(country)
  if (!spec) return ''
  const digits = normalizeNationalId(value, country).replace(/\D/g, '')
  if (!digits) return ''
  const parts: string[] = []
  let offset = 0
  for (let i = 2; i < spec.length && offset < digits.length; i++) {
    const size = spec[i] as number
    parts.push(digits.slice(offset, offset + size))
    offset += size
  }
  if (offset < digits.length) parts.push(digits.slice(offset))
  const text = parts.join(spec[1])
  return options && options.isolate === false ? text : `${LRI}${text}${PDI}`
}
