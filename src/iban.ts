/** Helpers for IBAN fields and for displaying grouped IBANs in RTL text. */
import { LRI, PDI, stripBidiControls } from './bidi'
import { transliterateDigits } from './format'

// Electronic-format lengths (including country and check digits), SWIFT IBAN Registry.
const COUNTRY_LENGTHS = {
  SA: 24, AE: 23, EG: 29, QA: 29, KW: 30, BH: 22, OM: 23, JO: 30,
  LB: 28, PS: 29, IQ: 23, TN: 24, MR: 27, LY: 25, SD: 18,
  DE: 22, FR: 27, GB: 22, NL: 18, TR: 26, PK: 24,
} as const

export type IbanCountry = keyof typeof COUNTRY_LENGTHS
export type IbanInvalidReason = 'empty' | 'chars' | 'country' | 'length' | 'checksum'

export interface ValidateIbanOptions {
  /** Accept only these countries. An empty list accepts none. */
  countries?: readonly IbanCountry[]
}

export interface IbanValidationResult {
  valid: boolean
  /** Canonical electronic IBAN if valid, otherwise an empty string. */
  iban: string
  /** Supported country code when identified. */
  country?: IbanCountry
  /** Present only on failure. */
  reason?: IbanInvalidReason
}

export interface FormatIbanOptions {
  /** Inserted between groups of four. Defaults to a normal space. */
  separator?: string
  /** Wrap nonempty output in LRI…PDI so groups stay LTR. Defaults to true. */
  isolate?: boolean
}

/** Get the supported ISO country codes without exposing mutable registry state. */
export function getIbanCountries(): IbanCountry[] {
  return Object.keys(COUNTRY_LENGTHS) as IbanCountry[]
}

// In addition to bidi controls, allow whitespace (including NBSP and BOM),
// dashes, dots, soft hyphens, zero-width spaces/joiners, and word joiners.
const SEPARATORS = /[\s.\p{Dash}\u00AD\u200B-\u200D\u2060]/gu

function compactIban(value: string): string {
  if (typeof value !== 'string') return ''
  return transliterateDigits(stripBidiControls(value), 'latn').replace(SEPARATORS, '')
}

/** Normalize even partial input. Use validateIban on the original input before submission. */
export function normalizeIban(value: string): string {
  // Filter before uppercasing: non-ASCII letters such as ß can expand to ASCII.
  return compactIban(value).replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
}

function hasValidChecksum(iban: string): boolean {
  // ISO 13616: calculate the two expected check digits with their field set
  // to 00. This also rejects 00, 01 and 99, unlike a remainder-only check.
  const rearranged = iban.slice(4) + iban.slice(0, 2) + '00'
  const digits = rearranged.replace(/[A-Z]/g, char => String(char.charCodeAt(0) - 55))
  let remainder = 0
  for (let i = 0; i < digits.length; i += 7) {
    // Two remainder digits plus at most seven new digits: always exact.
    remainder = Number(`${remainder}${digits.slice(i, i + 7)}`) % 97
  }
  return 98 - remainder === Number(iban.slice(2, 4))
}

function invalid(reason: IbanInvalidReason, country?: IbanCountry): IbanValidationResult {
  return { valid: false, iban: '', country, reason }
}

/** Validate the electronic format, country length and checksum, not account existence. */
export function validateIban(value: string, options?: ValidateIbanOptions): IbanValidationResult {
  const compact = compactIban(value)
  if (!compact) return invalid('empty')
  const prefix = compact.slice(0, 2).toUpperCase()
  const country = Object.prototype.hasOwnProperty.call(COUNTRY_LENGTHS, prefix) ? prefix as IbanCountry : undefined
  if (/[^a-zA-Z0-9]/.test(compact)) return invalid('chars', country)
  if (!country || (options?.countries && !options.countries.includes(country))) return invalid('country', country)

  const iban = compact.toUpperCase()
  if (/\D/.test(iban.slice(2, 4))) return invalid('chars', country)
  if (iban.length !== COUNTRY_LENGTHS[country]) return invalid('length', country)
  if (!hasValidChecksum(iban)) return invalid('checksum', country)
  return { valid: true, iban, country }
}

/** Group normalized input for display, including while a user is still typing. */
export function formatIban(value: string, { separator = ' ', isolate = true }: FormatIbanOptions = {}): string {
  const groups = normalizeIban(value).match(/.{1,4}/g)
  if (!groups) return ''
  const text = groups.join(separator)
  return isolate ? `${LRI}${text}${PDI}` : text
}
