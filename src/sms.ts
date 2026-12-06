export type SmsEncoding = 'gsm7' | 'ucs2'

export interface SmsForcingCharacter {
  /** The character that is not in either GSM-7 table. */
  char: string
  /** Zero-based UTF-16 offset (the same indexing as String.slice()). */
  offset: number
}

export interface SmsInfo {
  encoding: SmsEncoding
  /** Septets for GSM-7; UTF-16 code units for UCS-2. */
  units: number
  /** Number of SMS parts, or zero for an empty message. */
  segments: number
  /** Unit capacity of each part for this message. */
  perSegment: number
  /** Unused units in the last part (first part if the message is empty). */
  remaining: number
  /** Every occurrence of a character that forces UCS-2, in text order. */
  forcing: SmsForcingCharacter[]
}

// 3GPP TS 23.038 default and extension tables. ESC is reserved for signaling
// an extension character; a literal U+001B cannot be represented as text.
const GSM7_BASIC = '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ'
  + ' !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
const GSM7_EXTENSION = '\f^{}\\[~]|€'

/** Calculate SMS parts with the default GSM alphabet and standard concatenation headers. */
export function smsInfo(text: string): SmsInfo {
  if (typeof text !== 'string') text = ''
  const forcing: SmsForcingCharacter[] = []
  let gsmUnits = 0
  let offset = 0
  for (const char of text) {
    if (GSM7_BASIC.includes(char)) gsmUnits++
    else if (GSM7_EXTENSION.includes(char)) gsmUnits += 2
    else forcing.push({ char, offset })
    offset += char.length
  }

  const isGsm = forcing.length === 0
  const encoding = isGsm ? 'gsm7' : 'ucs2'
  const units = isGsm ? gsmUnits : text.length
  const singleLimit = isGsm ? 160 : 70
  if (units <= singleLimit) {
    return { encoding, units, segments: units ? 1 : 0, perSegment: singleLimit, remaining: singleLimit - units, forcing }
  }

  const perSegment = isGsm ? 153 : 67
  let segments = 1
  let remaining = perSegment
  // An escape pair or a surrogate pair has to fit in the same part. Packing
  // in order can leave a spare unit at a boundary and require an extra part.
  for (const char of text) {
    const width = isGsm ? (GSM7_EXTENSION.includes(char) ? 2 : 1) : char.length
    if (width > remaining) {
      segments++
      remaining = perSegment
    }
    remaining -= width
  }
  return { encoding, units, segments, perSegment, remaining, forcing }
}

/** Replace common typographic lookalikes without transliterating Arabic or removing other Unicode. */
export function suggestGsm7(text: string): string {
  if (typeof text !== 'string') return ''
  return text
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/…/g, '...')
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
}
