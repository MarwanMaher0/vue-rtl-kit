/**
 * Country-aware postal address formatting, Saudi National Address short-address
 * parsing, and postal-code validation for Arab-region locales.
 *
 * No Vue imports, no DOM access, no network calls, SSR-safe and tree-shakeable.
 *
 * Covered countries (Universal Postal Union / national postal authority rules):
 * - SA (Saudi Post / SPL): 5-digit postal code (with optional `-dddd` secondary),
 *   National Address short address (4 letters + 4 digits, e.g. `RRRD2929`)
 * - AE (Emirates Post): no postal code
 * - EG (Egypt Post): 5-digit postal code on its own labeled line after city
 * - JO (Jordan Post): 5-digit postal code after city
 * - KW (Kuwait Post / PACI): block + street/building, 5-digit postal code before city
 * - QA (Qatar Post): zone/street/building, no postal code
 * - BH (Bahrain Post): unit/building/road + block, 3- or 4-digit postal code after city
 * - OM (Oman Post): P.O. Box + labeled 3-digit postal code before city
 * - MA (Poste Maroc): 5-digit postal code before city
 * - Fallback: generic international line order for any other country code
 */
import { LRI, PDI, RLI, stripBidiControls } from './bidi'
import { transliterateDigits } from './format'
import type { NumberingSystem } from './types'

/** ISO 3166-1 alpha-2 codes with built-in national address formatting and postal-code rules. */
export type AddressCountry = 'SA' | 'AE' | 'EG' | 'JO' | 'KW' | 'QA' | 'BH' | 'OM' | 'MA'

/** Input fields for {@link formatAddress} and {@link formatAddressText}. Every field is optional. */
export interface PostalAddress {
  /** Recipient full name. */
  recipient?: string
  /** Company or organization name. */
  organization?: string
  /** Saudi National Address short address (4 letters + 4 digits, e.g. `'RRRD2929'`). */
  shortAddress?: string
  /** Building, house, or villa number. */
  buildingNumber?: string
  /** Street, road, or avenue name. */
  street?: string
  /** Unit, apartment, floor, or suite. */
  unit?: string
  /** Block, piece, or zone number (`قطعة` in KW, `مجمع` in BH, `منطقة` in QA). */
  block?: string
  /** District, neighborhood, or area. */
  district?: string
  /** P.O. Box number. */
  poBox?: string
  /** City or locality. */
  city?: string
  /** Governorate, emirate, province, or region. */
  region?: string
  /** Postal code. */
  postalCode?: string
  /** Secondary / additional 4-digit number (Saudi National Address). */
  secondaryNumber?: string
  /** Country display name for the final line. */
  countryName?: string
}

/** Options for {@link formatAddress}. */
export interface FormatAddressOptions {
  /** ISO 3166-1 alpha-2 country code. Listed countries use their national line order; others use the generic fallback. */
  country: AddressCountry | (string & {})
  /** BCP-47 locale tag controlling labels, digit script, and base direction. Defaults to `'en'`. */
  locale?: string
  /** Maximum number of display lines; overflow lines are merged with the locale comma separator. */
  lines?: number
  /** Override the digit script (`'latn'`, `'arab'`, `'arabext'`, or any CLDR numbering system). */
  numberingSystem?: NumberingSystem
  /** Wrap each line for RTL-safe display of mixed Arabic and Latin parts. Defaults to `true`. */
  isolate?: boolean
}

/** Options for {@link formatAddressText}. */
export interface FormatAddressTextOptions extends FormatAddressOptions {
  /** Line separator. Defaults to `'\n'`. */
  separator?: string
}

/** Result returned by {@link parseSaudiShortAddress}. */
export interface SaudiShortAddressResult {
  /** `true` when the input is 4 Latin letters followed by 4 digits. */
  valid: boolean
  /** Upper-case 8-character short address (e.g. `'RRRD2929'`), or `''` when invalid. */
  normalized: string
  /** Four upper-case location/region letters (e.g. `'RRRD'`), or `''` when invalid. */
  region: string
  /** Four ASCII building digits (e.g. `'2929'`), or `''` when invalid. */
  digits: string
}

/** Reason reported by {@link validatePostalCode}. */
export type PostalCodeReason = 'empty' | 'format' | 'not-required' | 'unknown-country'

/** Result returned by {@link validatePostalCode}. */
export interface PostalCodeValidationResult {
  /** `true` when the code matches the country's format or the country does not use postal codes. */
  valid: boolean
  /** `false` for countries without a postal code system (`AE`, `QA`) or unknown countries. */
  required: boolean
  /** Normalized ASCII postal code when valid and required, otherwise `''`. */
  normalized: string
  /** Normalized upper-case country code. */
  country: string
  /** Present for `'not-required'` countries or when validation fails. */
  reason?: PostalCodeReason
}

// Postal-code rules per supported country; `null` means the country has no postal code system.
const FIVE = /^\d{5}$/
const POSTAL_RULES: Record<AddressCountry, RegExp | null> = {
  SA: /^\d{5}(?:-\d{4})?$/,
  AE: null,
  EG: FIVE,
  JO: FIVE,
  KW: FIVE,
  QA: null,
  BH: /^\d{3,4}$/,
  OM: /^\d{3}$/,
  MA: FIVE,
}

const RTL_LANG = /^(?:ar|fa|he|iw|ur|ps|sd|ug|yi|ckb|dv|syr)$/i
const RTL_SCRIPT = /^(?:arab|aran|hebr|syrc|thaa|adlm|nkoo|rohg|yezi)$/i
const LTR_SPAN = /[A-Za-z0-9\u00C0-\u024F](?:[\w\u00C0-\u024F\s.,/&'#:+-]*[A-Za-z0-9\u00C0-\u024F])?/g
const RTL_SPAN = /[\u0590-\u08FF](?:[\u0590-\u08FF\s\u060C\u061B./&'#:+-]*[\u0590-\u08FF])?/g

const clean = (v: unknown): string => (typeof v === 'string' ? stripBidiControls(v).trim() : '')
const compactAscii = (v: unknown): string =>
  (typeof v === 'string' ? transliterateDigits(stripBidiControls(v), 'latn').replace(/\s+/g, '') : '')

function normalizeShort(text: unknown): string {
  const c = compactAscii(text)
  return /^[A-Za-z]{4}[0-9]{4}$/.test(c) ? c.toUpperCase() : ''
}

/**
 * Parse and normalize a Saudi National Address short address (4 letters + 4 digits,
 * e.g. `'RRRD2929'`).
 *
 * Accepts lower-case Latin letters, whitespace, bidi controls, and Arabic-Indic
 * (`٠–٩`) or Persian (`۰–۹`) digits. Rejects wrong lengths, non-ASCII letters,
 * or unexpected punctuation.
 */
export function parseSaudiShortAddress(text: string): SaudiShortAddressResult {
  const normalized = normalizeShort(text)
  return normalized
    ? { valid: true, normalized, region: normalized.slice(0, 4), digits: normalized.slice(4) }
    : { valid: false, normalized: '', region: '', digits: '' }
}

/**
 * Validate a postal code against the documented format of each supported country.
 *
 * Strips all whitespace and bidi controls and converts Arabic-Indic and Persian
 * digits to ASCII. `SA` accepts both 5-digit (`12214`) and 5+4 (`12214-2345`)
 * codes. Countries without a national postal code system (`AE`, `QA`) return
 * `{ valid: true, required: false, normalized: '', country, reason: 'not-required' }`.
 */
export function validatePostalCode(
  code: string,
  country: AddressCountry | (string & {}),
): PostalCodeValidationResult {
  const cc = clean(country).toUpperCase()
  const fail = (required: boolean, reason: PostalCodeReason): PostalCodeValidationResult =>
    ({ valid: false, required, normalized: '', country: cc, reason })
  if (!Object.prototype.hasOwnProperty.call(POSTAL_RULES, cc)) return fail(false, 'unknown-country')
  const rule = POSTAL_RULES[cc as AddressCountry]
  if (!rule) return { valid: true, required: false, normalized: '', country: cc, reason: 'not-required' }
  const normalized = compactAscii(code)
  if (!normalized) return fail(true, 'empty')
  return rule.test(normalized)
    ? { valid: true, required: true, normalized, country: cc }
    : fail(true, 'format')
}

/**
 * Format a postal address into an array of display lines following the
 * documented national line order for `SA`, `AE`, `EG`, `JO`, `KW`, `QA`, `BH`,
 * `OM`, and `MA`, or a generic international fallback for any other country.
 *
 * Labels adapt to Arabic vs. Latin locales (the postal code label is printed on
 * standalone postal-code lines in `EG` and `OM`, while countries that place the
 * postal code inline beside the city leave it bare). Digits follow the locale
 * or `numberingSystem` through the library's digit helpers, missing optional
 * fields never leave empty lines or stray separators, and each line is wrapped
 * for RTL-safe display of mixed Arabic and Latin parts by default.
 */
export function formatAddress(
  address: PostalAddress | null | undefined,
  options: FormatAddressOptions,
): string[] {
  if (!address || typeof address !== 'object') return []
  const opts = options || ({} as FormatAddressOptions)
  const limit = opts.lines === undefined ? Infinity : Math.floor(opts.lines)
  if ((opts.lines !== undefined && !Number.isFinite(limit)) || limit <= 0) return []

  const cc = clean(opts.country).toUpperCase()
  const locale = (clean(opts.locale) || 'en').replace(/_/g, '-')
  const tags = locale.split('-')
  const lang = tags[0]!.toLowerCase()
  const script = tags[1] && tags[1].length === 4 ? tags[1].toLowerCase() : ''
  const rtl = script ? RTL_SCRIPT.test(script) : RTL_LANG.test(lang)
  const ar = lang === 'ar' && rtl

  let ns = opts.numberingSystem ? String(opts.numberingSystem).toLowerCase() : ''
  if (!ns) {
    try {
      ns = new Intl.NumberFormat(locale).resolvedOptions().numberingSystem
    }
    catch {
      ns = 'latn'
    }
  }
  const digits = ns === 'arab' || ns === 'arabext' ? ns : 'latn'

  const comma = ar ? '، ' : ', '
  const j = (...p: string[]): string => p.filter(Boolean).join(comma)
  const s = (...p: string[]): string => p.filter(Boolean).join(' ')
  const tag = (p: string, v: string): string => (v ? `${p} ${v}` : '')

  const bldg = clean(address.buildingNumber)
  const street = clean(address.street)
  const unit = clean(address.unit)
  const dist = clean(address.district)
  const city = clean(address.city)
  const rawReg = clean(address.region)
  const reg = rawReg !== city ? rawReg : ''
  const post = clean(address.postalCode)
  const sec = clean(address.secondaryNumber)

  const po = tag(ar ? 'ص.ب.' : 'P.O. Box', clean(address.poBox))
  const pc = tag(ar ? 'الرمز البريدي' : 'Postal Code', post)
  const bldgTag = tag(ar ? 'مبنى' : 'Building', bldg)
  const blkTag = tag(
    cc === 'BH' ? (ar ? 'مجمع' : 'Block') : cc === 'QA' ? (ar ? 'منطقة' : 'Zone') : (ar ? 'قطعة' : 'Block'),
    clean(address.block),
  )

  const stNum = s(bldg, street)
  const stLine = j(stNum, unit)
  const cityReg = j(city, reg)
  const distBlk = j(dist, blkTag)

  const out: string[] = []
  const add = (text: string, keep = false): void => {
    if (text) out.push(keep ? text : transliterateDigits(text, digits))
  }

  add(clean(address.recipient))
  add(clean(address.organization))

  let mid: string[]
  if (cc === 'SA') {
    const short = clean(address.shortAddress)
    if (short) {
      const norm = normalizeShort(short)
      add(norm || short, Boolean(norm))
    }
    mid = [stLine, dist, po, s(city, post && sec ? `${post}-${sec}` : post), reg]
  }
  else if (cc === 'AE') mid = [j(unit, stNum), dist, po, cityReg]
  else if (cc === 'EG') mid = [stNum, unit, dist, po, cityReg, pc]
  else if (cc === 'KW') mid = [distBlk, j(street, bldgTag, unit), po, s(post, city), reg]
  else if (cc === 'QA') mid = [j(blkTag, street, bldgTag, unit), dist, po, cityReg]
  else if (cc === 'BH') mid = [j(unit, bldgTag, street), distBlk, po, s(city, post), reg]
  else if (cc === 'OM') mid = [stLine, dist, po, pc, cityReg]
  else if (cc === 'JO' || cc === 'MA') mid = [stLine, dist, po, cc === 'JO' ? s(city, post) : s(post, city), reg]
  else mid = [stLine, distBlk, po, s(cityReg, post)]

  for (const line of mid) add(line)
  add(clean(address.countryName))

  const lines = out.length > limit
    ? [...out.slice(0, limit - 1), out.slice(limit - 1).join(comma)]
    : out

  if (opts.isolate === false) return lines
  const [outer, inner, span] = rtl ? [RLI, LRI, LTR_SPAN] : [LRI, RLI, RTL_SPAN]
  return lines.map(line => `${outer}${line.replace(span, m => `${inner}${m}${PDI}`)}${PDI}`)
}

/**
 * Format a postal address as a single multi-line string joined by `separator`
 * (default `'\n'`).
 */
export function formatAddressText(
  address: PostalAddress | null | undefined,
  options: FormatAddressTextOptions,
): string {
  const sep = options && options.separator !== undefined ? options.separator : '\n'
  return formatAddress(address, options).join(sep)
}
