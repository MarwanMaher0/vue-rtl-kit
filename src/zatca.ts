/**
 * ZATCA (Fatoora) phase 1 QR payload for Saudi simplified tax invoices.
 *
 * The QR code on a simplified tax invoice holds Base64 text. Decoded, it is a
 * list of TLV records with nothing between them: one tag byte, one length
 * byte, then the value as UTF-8. The length counts UTF-8 BYTES, so an Arabic
 * letter counts as two; writing the JavaScript string length instead is the
 * usual reason a scanner rejects an Arabic seller name.
 *
 * | Tag | Field                              |
 * | --- | ---------------------------------- |
 * | 1   | Seller name                        |
 * | 2   | Seller VAT registration number     |
 * | 3   | Invoice timestamp, ISO 8601        |
 * | 4   | Invoice total with VAT             |
 * | 5   | VAT total                          |
 *
 * This module builds and reads that text. It does not draw the QR image and
 * has no QR dependency: pass the returned string, unchanged, as the text of
 * any QR component.
 *
 * Pure functions, zero Vue imports, zero DOM access, zero network calls. The
 * Base64 code is written here and UTF-8 goes through the standard
 * `TextEncoder` / `TextDecoder`, so browsers, workers, and Node 18+ produce
 * the same bytes.
 */

/** The five values a phase 1 QR code carries. */
export interface ZatcaInvoice {
  /** Tag 1. Surrounding whitespace is removed; at most 255 UTF-8 bytes. */
  sellerName: string
  /**
   * Tag 2. Fifteen digits, the first and the last being `3`. Arabic-Indic and
   * Persian digits and spaces are accepted and written as ASCII digits.
   */
  vatNumber: string
  /**
   * Tag 3. A `Date`, epoch milliseconds, or an ISO 8601 date-time string. It is
   * written in UTC as `YYYY-MM-DDTHH:mm:ssZ`. A string with no `Z` or `±HH:mm`
   * is read as Saudi time (UTC+03:00), never as the machine's zone.
   */
  timestamp: Date | number | string
  /** Tag 4, the invoice total including VAT. Written with two decimals and ASCII digits. */
  total: number | string
  /** Tag 5, the VAT total. Written with two decimals and ASCII digits. */
  vat: number | string
}

/** A {@link ZatcaInvoice} still being filled in: every field may be missing or `null`. */
export type ZatcaInvoiceInput = {
  [Field in keyof ZatcaInvoice]?: ZatcaInvoice[Field] | null
}

/** Field names of {@link ZatcaInvoice}, in tag order (tag 1 is `sellerName`). */
export type ZatcaQrField = keyof ZatcaInvoice

/**
 * Stable codes for apps to translate.
 *
 * Reported for an invoice by `useZatcaQr` (and named in the `RangeError` that
 * {@link encodeZatcaQr} throws):
 * - `'empty'`: the field is missing, `null`, or blank.
 * - `'invalid'`: the VAT number, timestamp, or amount cannot be read.
 * - `'too-long'`: the value is longer than 255 UTF-8 bytes, the most one length byte can state.
 *
 * Reported for a payload by {@link decodeZatcaQr}:
 * - `'base64'`: the text is not Base64; nothing was read.
 * - `'truncated'`: a record states more bytes than the payload has left.
 * - `'unknown-tag'`: a tag other than 1 to 5 (the record is skipped).
 * - `'duplicate-tag'`: a tag appears again (the first value is kept).
 * - `'missing-tag'`: one of the tags 1 to 5 is absent.
 * - `'invalid-utf8'`: the value is not UTF-8 (bad bytes are returned as `U+FFFD`).
 */
export type ZatcaQrProblemCode =
  | 'empty'
  | 'invalid'
  | 'too-long'
  | 'base64'
  | 'truncated'
  | 'unknown-tag'
  | 'duplicate-tag'
  | 'missing-tag'
  | 'invalid-utf8'

/** One thing that is wrong with an invoice or with a payload. */
export interface ZatcaQrProblem {
  code: ZatcaQrProblemCode
  /** The TLV tag the problem belongs to. Absent only for `'base64'`. */
  tag?: number
  /** The field for tags 1 to 5. */
  field?: ZatcaQrField
  /** Byte offset of the record inside the decoded payload ({@link decodeZatcaQr} only). */
  offset?: number
}

/** Result of {@link decodeZatcaQr}: each value exactly as written in the payload, `''` when absent. */
export interface DecodedZatcaQr {
  sellerName: string
  vatNumber: string
  timestamp: string
  total: string
  vat: string
  /** Empty when the payload holds tags 1 to 5 once each and nothing else. */
  problems: ZatcaQrProblem[]
}

/** Stable error codes returned by {@link validateVatNumber} for apps to translate. */
export type VatNumberInvalidReason = 'empty' | 'characters' | 'length' | 'prefix' | 'suffix'

/** Validation result returned by {@link validateVatNumber}. */
export interface VatNumberValidationResult {
  valid: boolean
  /** Input with spaces and invisible direction marks removed and digits converted to ASCII. */
  normalized: string
  /** Present only when `valid` is `false`. */
  reason?: VatNumberInvalidReason
}

/** Options for {@link checkVatConsistency}. */
export interface VatConsistencyOptions {
  /** VAT rate as a fraction: `0.15` is 15 percent. Defaults to `0.15`. */
  rate?: number
  /** Largest accepted difference, in currency units. Defaults to `0.01` (one halala). */
  tolerance?: number
}

/** Result of {@link checkVatConsistency}. */
export interface VatConsistencyResult {
  consistent: boolean
  /** The VAT contained in `total` at `rate`, rounded to two decimals. `NaN` when an amount cannot be read. */
  expectedVat: number
  /** `vat` minus `expectedVat`. `NaN` when an amount cannot be read. */
  difference: number
}

const FIELDS = ['sellerName', 'vatNumber', 'timestamp', 'total', 'vat'] as const

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

// Whitespace (including NBSP), zero-width characters, and Unicode bidi controls.
const INVISIBLE = /[\s\u200B-\u200F\u061C\u202A-\u202E\u2060\u2066-\u2069]/g

// YYYY-MM-DD, then `T` or a space, HH:mm, optional :ss and fraction, optional zone.
const ISO_DATE_TIME = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:[.,]\d+)?)?\s?(Z|[+-](?:[01]\d|2[0-3])(?::?[0-5]\d)?)?$/i

// Arabia Standard Time, in minutes east of UTC. Saudi Arabia has no daylight saving time.
const SAUDI_OFFSET = 180

function asciiDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) & 15))
}

/** Two-decimal amount with ASCII digits, rounded half away from zero on the decimal digits; `''` when unreadable. */
function formatAmount(value: unknown): string {
  const text = typeof value === 'number'
    // Values this small print as `1e-7`; they all round to zero.
    ? (Math.abs(value) < 1e-6 ? '0' : String(value))
    : typeof value === 'string'
      // U+066C is the Arabic thousands separator, U+066B the Arabic decimal separator.
      ? asciiDigits(value).replace(/[\s\u066C]/g, '').replace('\u066B', '.')
      : ''
  const match = /^(-?)(\d*)\.?(\d*)$/.exec(text)
  if (!match || !(match[2]! + match[3]!)) return ''
  const fraction = match[3]!
  let digits = (match[2] || '0') + (fraction + '00').slice(0, 2)
  if (fraction.charCodeAt(2) >= 53) {
    // Add one to the last digit, carrying through any run of nines.
    digits = digits.replace(/([0-8]?)(9*)$/, (_, digit: string, nines: string) =>
      (digit ? +digit + 1 : 1) + '0'.repeat(nines.length))
  }
  digits = digits.replace(/^0+(?=\d{3})/, '')
  return (match[1] && /[1-9]/.test(digits) ? '-' : '') + digits.slice(0, -2) + '.' + digits.slice(-2)
}

function utcTimestamp(ms: number): string {
  // The comparison is false for NaN, and toISOString() throws outside this range.
  if (!(Math.abs(ms) <= 8.64e15)) return ''
  const iso = new Date(ms).toISOString()
  // Years outside 0000-9999 print with a sign and six digits.
  return iso.length === 24 ? iso.slice(0, 19) + 'Z' : ''
}

/** `YYYY-MM-DDTHH:mm:ssZ` in UTC; `''` when unreadable. */
function formatTimestamp(value: unknown): string {
  if (typeof value === 'number') return utcTimestamp(value)
  if (typeof value === 'string') {
    const match = ISO_DATE_TIME.exec(asciiDigits(value).trim())
    if (!match) return ''
    const seconds = match[6] || '00'
    const wallClock = Date.UTC(+match[1]!, +match[2]! - 1, +match[3]!, +match[4]!, +match[5]!, +seconds)
    // Date.UTC() rolls February 30 or 24:00 over; the text must read back unchanged.
    if (utcTimestamp(wallClock) !== `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${seconds}Z`) return ''
    const zone = match[7]
    const offset = !zone
      ? SAUDI_OFFSET
      : zone.length < 2
        ? 0
        : (zone[0] === '-' ? -1 : 1) * (+zone.slice(1, 3) * 60 + (zone.length > 3 ? +zone.slice(-2) : 0))
    return utcTimestamp(wallClock - offset * 60000)
  }
  // Duck-typed so a Date from another realm (an iframe, a test window) is accepted.
  return value && typeof (value as Date).getTime === 'function'
    ? utcTimestamp((value as Date).getTime())
    : ''
}

function toBase64(bytes: number[]): string {
  let text = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const chunk = (bytes[i]! << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0)
    text += BASE64[chunk >> 18]! + BASE64[(chunk >> 12) & 63]!
      + (i + 1 < bytes.length ? BASE64[(chunk >> 6) & 63]! : '=')
      + (i + 2 < bytes.length ? BASE64[chunk & 63]! : '=')
  }
  return text
}

/** Standard or URL-safe alphabet, whitespace ignored, padding optional; `undefined` when not Base64. */
function fromBase64(text: string): number[] | undefined {
  const clean = text.replace(/\s+/g, '').replace(/=+$/, '')
  if (clean.length % 4 === 1) return undefined
  const bytes: number[] = []
  let buffer = 0
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i]!
    const value = BASE64.indexOf(char === '-' ? '+' : char === '_' ? '/' : char)
    if (value < 0) return undefined
    buffer = (buffer << 6) | value
    if (i % 4) bytes.push((buffer >> (6 - 2 * (i % 4))) & 255)
  }
  return bytes
}

/**
 * Validate a Saudi VAT registration number: fifteen digits, the first and the
 * last being `3`.
 *
 * Spaces (including NBSP), zero-width characters, and bidi controls are
 * removed, and Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits are converted to
 * ASCII, so `normalized` is the value to store and to print. Other characters
 * are kept and reported as `reason: 'characters'`.
 *
 * This checks the format only. It does not confirm that the number is
 * registered with ZATCA.
 */
export function validateVatNumber(value: string): VatNumberValidationResult {
  const normalized = value == null ? '' : asciiDigits(String(value)).replace(INVISIBLE, '')
  const reason: VatNumberInvalidReason | undefined = !normalized
    ? 'empty'
    : /\D/.test(normalized)
      ? 'characters'
      : normalized.length !== 15
        ? 'length'
        : normalized[0] !== '3'
          ? 'prefix'
          : normalized[14] !== '3'
            ? 'suffix'
            : undefined
  return reason ? { valid: false, normalized, reason } : { valid: true, normalized }
}

/** @internal Shared by encodeZatcaQr and useZatcaQr: the payload, or why there is none. */
export function inspectZatcaInvoice(
  invoice: ZatcaInvoiceInput | null | undefined,
): { payload: string, problems: ZatcaQrProblem[] } {
  const source: ZatcaInvoiceInput = invoice || {}
  const problems: ZatcaQrProblem[] = []
  const bytes: number[] = []
  const encoder = new TextEncoder()
  FIELDS.forEach((field, index) => {
    const raw: unknown = source[field]
    let value: string
    if (index === 0) {
      value = typeof raw === 'string' ? raw.trim() : ''
    }
    else if (index === 1) {
      const result = validateVatNumber(raw as string)
      value = result.valid ? result.normalized : ''
    }
    else {
      value = index === 2 ? formatTimestamp(raw) : formatAmount(raw)
    }
    const encoded = encoder.encode(value)
    const code: ZatcaQrProblemCode | undefined = value
      ? (encoded.length > 255 ? 'too-long' : undefined)
      : (raw == null || (typeof raw === 'string' && !raw.trim()) ? 'empty' : 'invalid')
    if (code) problems.push({ code, tag: index + 1, field })
    else bytes.push(index + 1, encoded.length, ...encoded)
  })
  return { payload: problems.length ? '' : toBase64(bytes), problems }
}

/**
 * Build the Base64 text for the QR code of a Saudi simplified tax invoice
 * (ZATCA phase 1): the TLV records for tags 1 to 5, in order.
 *
 * - Each length is the UTF-8 byte length of its value.
 * - `sellerName` is trimmed and otherwise written as given.
 * - `vatNumber` is written as fifteen ASCII digits.
 * - `timestamp` is written in UTC as `YYYY-MM-DDTHH:mm:ssZ`.
 * - `total` and `vat` are written with two decimals and ASCII digits, rounded
 *   half away from zero on their decimal digits (`1.005` gives `1.01`).
 *
 * Throws `RangeError` when a field is empty, cannot be read, or is longer than
 * 255 UTF-8 bytes; the message names each field. A returned payload is
 * therefore always complete. Use `useZatcaQr` for a form that is still being
 * filled in: it reports the same problems without throwing.
 *
 * Pass the result, unchanged, as the text of any QR component.
 */
export function encodeZatcaQr(invoice: ZatcaInvoice): string {
  const { payload, problems } = inspectZatcaInvoice(invoice)
  if (problems.length) {
    throw new RangeError(
      `[vue-rtl-kit] encodeZatcaQr: ${problems.map(problem => `${problem.field} is ${problem.code}`).join(', ')}`,
    )
  }
  return payload
}

/**
 * Read the Base64 text of a ZATCA QR code. Never throws.
 *
 * Returns the five phase 1 values exactly as they are written in the payload
 * (`''` when absent) and a list of problems: text that is not Base64, a record
 * that runs past the end, a tag other than 1 to 5, a repeated tag, a missing
 * tag, or a value that is not UTF-8. An empty list means the payload holds
 * tags 1 to 5 once each and nothing else.
 *
 * Phase 2 codes add tags 6 to 9 (hash, signature, public key). They are
 * skipped and reported as `'unknown-tag'`; tags 1 to 5 are still returned.
 *
 * The values are not checked: call {@link validateVatNumber} or
 * {@link checkVatConsistency} on them when you need to.
 */
export function decodeZatcaQr(base64: string): DecodedZatcaQr {
  const result: DecodedZatcaQr = { sellerName: '', vatNumber: '', timestamp: '', total: '', vat: '', problems: [] }
  const { problems } = result
  const bytes = fromBase64(typeof base64 === 'string' ? base64 : '')
  if (!bytes) {
    problems.push({ code: 'base64' })
    return result
  }
  const seen: boolean[] = []
  let offset = 0
  while (offset < bytes.length) {
    const tag = bytes[offset]!
    const field = FIELDS[tag - 1]
    const start = offset + 2
    // NaN when the length byte itself is missing.
    const end = start + bytes[offset + 1]!
    const truncated = !(end <= bytes.length)
    const report = (code: ZatcaQrProblemCode): void => {
      problems.push(field ? { code, tag, field, offset } : { code, tag, offset })
    }
    if (!field) report('unknown-tag')
    else if (seen[tag]) report('duplicate-tag')
    if (truncated) report('truncated')
    if (field && !seen[tag]) {
      seen[tag] = true
      const value = new Uint8Array(bytes.slice(start, truncated ? bytes.length : end))
      try {
        // A cut record may end inside a character; that is the truncation, not a second problem.
        result[field] = new TextDecoder('utf-8', { fatal: !truncated, ignoreBOM: true }).decode(value)
      }
      catch {
        report('invalid-utf8')
        result[field] = new TextDecoder('utf-8', { ignoreBOM: true }).decode(value)
      }
    }
    if (truncated) break
    offset = end
  }
  FIELDS.forEach((field, index) => {
    if (!seen[index + 1]) problems.push({ code: 'missing-tag', tag: index + 1, field })
  })
  return result
}

/**
 * Check that a VAT total matches an invoice total that includes VAT.
 *
 * The VAT contained in `total` is `total × rate ÷ (1 + rate)`. It is computed
 * in halalas and rounded to two decimals, and `vat` may differ from it by at
 * most `tolerance`, inclusive. The default tolerance is `0.01` (one halala):
 * VAT rounded once for the whole invoice always matches exactly, and one
 * halala allows for a total that was rounded on its own. An invoice that
 * rounds VAT on every line can drift by up to half a halala per line, so pass
 * a larger `tolerance` for it.
 *
 * `rate` is a fraction and defaults to `0.15`, the standard Saudi rate. Use it
 * only for invoices taxed at one rate: an invoice with zero-rated or exempt
 * lines is correct and still fails this check.
 *
 * Amounts are read like the ones given to {@link encodeZatcaQr}. An amount
 * that cannot be read, or a negative `rate`, gives `consistent: false`. Never
 * throws.
 */
export function checkVatConsistency(
  total: number | string,
  vat: number | string,
  options?: VatConsistencyOptions,
): VatConsistencyResult {
  const rate = options && options.rate != null ? options.rate : 0.15
  const tolerance = options && options.tolerance != null ? options.tolerance : 0.01
  const halalas = (amount: unknown): number => {
    const text = formatAmount(amount)
    return text ? +text.replace('.', '') : NaN
  }
  const vatHalalas = halalas(vat)
  const expected = Math.round(halalas(total) * rate / (1 + rate))
  return {
    consistent: rate >= 0 && Math.abs(vatHalalas - expected) <= tolerance * 100 + 1e-6,
    // Adding zero turns -0 into 0 and leaves NaN alone.
    expectedVat: expected / 100 + 0,
    difference: (vatHalalas - expected) / 100 + 0,
  }
}
