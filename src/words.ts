export type ArabicWordsGender = 'masculine' | 'feminine'

export type ArabicCurrencyCode =
  | 'SAR'
  | 'AED'
  | 'EGP'
  | 'KWD'
  | 'BHD'
  | 'OMR'
  | 'QAR'
  | 'JOD'
  | 'USD'
  | 'EUR'

export interface NumberToArabicWordsOptions {
  /** Grammatical gender of the counted noun. Defaults to `'masculine'`. */
  gender?: ArabicWordsGender
  /** Prefix placed before negative numbers. Defaults to `'سالب'`. */
  negativePrefix?: string
  /** Spell 100 and its multiples with alef (`مائة` / `مائتان` / `مائتا`) instead of `مئة`. Defaults to `false`. */
  hundredAlef?: boolean
}

export interface AmountToArabicWordsOptions {
  /** ISO 4217 currency code from the built-in currency table. */
  currency: ArabicCurrencyCode
  /** Wrap the spelled-out amount with `فقط ... لا غير`. Defaults to `true`. */
  only?: boolean
  /** Prefix placed before negative amounts. Defaults to `'سالب'`. */
  negativePrefix?: string
  /** Spell 100 and its multiples with alef (`مائة` / `مائتان` / `مائتا`) instead of `مئة`. Defaults to `false`. */
  hundredAlef?: boolean
}

const MAX_VALUE = 999_999_999_999_999
const MAX_DIGITS = 15

// Stems for 3..10 (index 0 = 3, index 7 = 10). Masculine 3..10 add ة (with ي
// restored on 8); tens 20..90 append ون (with 20 using index 7 = عشر).
const STEMS = ['ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثمان', 'تسع', 'عشر'] as const
const SCALES: readonly [singular: string, plural: string][] = [
  ['ألف', 'آلاف'],
  ['مليون', 'ملايين'],
  ['مليار', 'مليارات'],
  ['تريليون', 'تريليونات'],
]

function unitWord(n: number, feminine: boolean, construct: boolean, compound: boolean): string {
  if (n === 1) return feminine ? (compound ? 'إحدى' : 'واحدة') : 'واحد'
  if (n === 2) return feminine ? 'اثنتان' : 'اثنان'
  if (n === 8) return feminine ? (construct ? 'ثماني' : 'ثمان') : 'ثمانية'
  const stem = STEMS[n - 3]!
  return feminine ? stem : `${stem}ة`
}

function formatUnder1000(n: number, feminine: boolean, construct: boolean, hundredAlef: boolean): string {
  const h = Math.floor(n / 100)
  const rem = n % 100

  let hundreds = ''
  if (h > 0) {
    const base = hundredAlef ? 'مائ' : 'مئ'
    hundreds = h === 1
      ? `${base}ة`
      : h === 2
        ? `${base}تا${rem === 0 && construct ? '' : 'ن'}`
        : `${STEMS[h - 3]!}${base}ة`
  }

  let rest = ''
  if (rem > 0) {
    if (rem <= 10) {
      rest = unitWord(rem, feminine, construct, false)
    }
    else if (rem < 20) {
      const ten = feminine ? 'عشرة' : 'عشر'
      rest = rem === 11
        ? `${feminine ? 'إحدى' : 'أحد'} ${ten}`
        : rem === 12
          ? `${feminine ? 'اثنتا' : 'اثنا'} ${ten}`
          : `${unitWord(rem - 10, feminine, true, false)} ${ten}`
    }
    else {
      const t = Math.floor(rem / 10)
      const tensWord = `${STEMS[t === 2 ? 7 : t - 3]!}ون`
      const u = rem % 10
      rest = u === 0 ? tensWord : `${unitWord(u, feminine, false, true)} و${tensWord}`
    }
  }

  return hundreds && rest ? `${hundreds} و${rest}` : (hundreds || rest)
}

function formatCounted(
  n: number,
  feminine: boolean,
  one: string,
  singular: string,
  dual: string,
  plural: string,
  accusative: string,
  hundredAlef: boolean,
): string {
  if (n === 1) return one
  if (n === 2) return dual
  const rem = n % 100
  if (rem === 0) return `${formatPositiveInteger(n, feminine, true, hundredAlef)} ${singular}`
  if (rem === 1) return `${formatPositiveInteger(n - 1, feminine, true, hundredAlef)} ${singular} و${one}`
  if (rem === 2) return `${formatPositiveInteger(n - 2, feminine, true, hundredAlef)} ${singular} و${dual}`
  if (rem <= 10) return `${formatPositiveInteger(n, feminine, true, hundredAlef)} ${plural}`
  return `${formatPositiveInteger(n, feminine, false, hundredAlef)} ${accusative}`
}

function formatPositiveInteger(n: number, feminine: boolean, construct: boolean, hundredAlef: boolean): string {
  const groups: number[] = []
  for (let rem = n; rem > 0; rem = Math.floor(rem / 1000)) {
    groups.push(rem % 1000)
  }

  let lowest = 0
  while (groups[lowest] === 0) lowest++

  const parts: string[] = []
  for (let i = groups.length - 1; i >= lowest; i--) {
    const g = groups[i]!
    if (g === 0) continue
    const last = construct && i === lowest
    if (i === 0) {
      parts.push(formatUnder1000(g, feminine, last, hundredAlef))
    }
    else {
      const [singular, plural] = SCALES[i - 1]!
      parts.push(formatCounted(
        g,
        false,
        singular,
        singular,
        `${singular}${last ? 'ا' : 'ان'}`,
        plural,
        `${singular}${last ? '' : 'ًا'}`,
        hundredAlef,
      ))
    }
  }
  return parts.join(' و')
}

function fail(detail: string): never {
  throw new RangeError(detail)
}

/**
 * Spell an integer in Modern Standard Arabic nominative words (tafqit).
 *
 * Accepts safe integers and `bigint` values within `±999_999_999_999_999`.
 * Throws `RangeError` for non-finite, fractional, or out-of-range input.
 */
export function numberToArabicWords(
  value: number | bigint,
  options: NumberToArabicWordsOptions = {},
): string {
  let integer: number
  if (typeof value === 'bigint') {
    const maxBig = BigInt(MAX_VALUE)
    if (value < -maxBig || value > maxBig) fail(`Value ${value} is out of range (±${MAX_VALUE})`)
    integer = Number(value)
  }
  else if (typeof value === 'number') {
    if (!Number.isFinite(value) || !Number.isInteger(value)) {
      fail(`Expected a finite integer, received ${value}`)
    }
    if (!Number.isSafeInteger(value) || Math.abs(value) > MAX_VALUE) {
      fail(`Value ${value} is out of range (±${MAX_VALUE})`)
    }
    integer = value
  }
  else {
    fail('Expected an integer or bigint')
  }

  if (integer === 0) return 'صفر'

  const { gender = 'masculine', negativePrefix = 'سالب', hundredAlef = false } = options
  const words = formatPositiveInteger(Math.abs(integer), gender === 'feminine', false, hundredAlef)
  return integer < 0 && negativePrefix ? `${negativePrefix} ${words}` : words
}

// [singular, irregularPlural ('' = regular -ات)]
type UnitSpec = readonly [singular: string, plural: string]
type CurrencySpec = readonly [digits: number, major: UnitSpec, adjective: string, minor: UnitSpec]

const RIYAL: UnitSpec = ['ريال', '']
const DINAR: UnitSpec = ['دينار', 'دنانير']
const DIRHAM: UnitSpec = ['درهم', 'دراهم']
const FILS: UnitSpec = ['فلس', 'فلوس']
const CENT: UnitSpec = ['سنت', '']

const CURRENCIES: Record<ArabicCurrencyCode, CurrencySpec> = {
  SAR: [2, RIYAL, 'سعودي', ['هللة', '']],
  AED: [2, DIRHAM, 'إماراتي', FILS],
  EGP: [2, ['جنيه', ''], 'مصري', ['قرش', 'قروش']],
  KWD: [3, DINAR, 'كويتي', FILS],
  BHD: [3, DINAR, 'بحريني', FILS],
  OMR: [3, RIYAL, 'عماني', ['بيسة', '']],
  QAR: [2, RIYAL, 'قطري', DIRHAM],
  JOD: [3, DINAR, 'أردني', FILS],
  USD: [2, ['دولار', ''], 'أمريكي', CENT],
  EUR: [2, ['يورو', 'يوروهات'], '', CENT],
}

const DECIMAL_RE = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/

function formatCurrencyUnit(n: number, [s, p]: UnitSpec, adj: string, hundredAlef: boolean): string {
  const feminine = s.endsWith('ة')
  const stem = feminine ? s.slice(0, -1) : s
  const singular = adj ? `${s} ${adj}` : s
  if (n === 0) return `صفر ${singular}`
  const baseDual = feminine ? `${stem}تان` : `${s}ان`
  const oneSuffix = feminine ? 'واحدة' : 'واحد'
  if (n === 1) return `${singular} ${oneSuffix}`
  if (n === 2) return adj ? `${baseDual} ${adj}ان` : baseDual
  const plural = (p || `${stem}ات`) + (adj ? ` ${adj}ة` : '')
  const accusative = (s.endsWith('و') ? s : feminine ? `${s}\u064B` : `${s}\u064Bا`) + (adj ? ` ${adj}\u064Bا` : '')
  return formatCounted(n, feminine, `${s} ${oneSuffix}`, singular, baseDual, plural, accusative, hundredAlef)
}

function parseRoundedAmount(
  value: number | bigint | string,
  minorDigits: number,
): readonly [negative: boolean, major: number, minor: number] {
  let raw: string
  if (typeof value === 'bigint') {
    raw = String(value)
  }
  else if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail(`Invalid amount: ${value}`)
    raw = String(value)
  }
  else if (typeof value === 'string') {
    raw = value.trim()
  }
  else {
    fail('Invalid amount')
  }

  const m = DECIMAL_RE.exec(raw)
  if (!m) fail(`Invalid amount: "${raw}"`)

  const intPart = m[2] ?? ''
  const combined = intPart + (m[3] ?? m[4] ?? '')
  const first = combined.search(/[1-9]/)
  if (first === -1) return [false, 0, 0]

  const sig = combined.slice(first)
  const exp = m[5] !== undefined ? Number(m[5]) : 0
  if (!Number.isSafeInteger(exp)) fail(`Amount out of range: "${raw}"`)

  const point = (intPart.length - first) + exp
  if (point > MAX_DIGITS) fail(`Amount out of range: "${raw}"`)
  if (point < -(minorDigits + 1)) return [false, 0, 0]

  const pad = point <= 0
    ? '0'.repeat(-point) + sig
    : sig + '0'.repeat(Math.max(0, point - sig.length))
  const cut = Math.max(0, point)
  let major = cut ? Number(pad.slice(0, cut)) : 0
  const frac = pad.slice(cut)
  let minor = Number(frac.slice(0, minorDigits).padEnd(minorDigits, '0'))
  if (frac.charCodeAt(minorDigits) >= 53 && ++minor >= (minorDigits === 3 ? 1000 : 100)) {
    minor = 0
    major++
  }

  if (major > MAX_VALUE) fail(`Amount out of range: "${raw}"`)
  return [m[1] === '-' && (major > 0 || minor > 0), major, minor]
}

/**
 * Spell a monetary amount in Modern Standard Arabic nominative words (tafqit)
 * with major and minor currency units rounded half away from zero without
 * floating-point error.
 *
 * Throws `RangeError` for non-finite, malformed, unsupported currency, or
 * out-of-range input.
 */
export function amountToArabicWords(
  value: number | bigint | string,
  options: AmountToArabicWordsOptions,
): string {
  const code = options && typeof options.currency === 'string'
    ? options.currency.trim().toUpperCase()
    : ''
  if (!Object.prototype.hasOwnProperty.call(CURRENCIES, code)) {
    fail(`Unsupported currency: "${options?.currency ?? ''}"`)
  }

  const [minorDigits, majorSpec, adj, minorSpec] = CURRENCIES[code as ArabicCurrencyCode]
  const [negative, major, minor] = parseRoundedAmount(value, minorDigits)
  const { only = true, negativePrefix = 'سالب', hundredAlef = false } = options

  let body: string
  if (major === 0 && minor === 0) {
    body = formatCurrencyUnit(0, majorSpec, adj, hundredAlef)
  }
  else {
    const parts: string[] = []
    if (major > 0) parts.push(formatCurrencyUnit(major, majorSpec, adj, hundredAlef))
    if (minor > 0) parts.push(formatCurrencyUnit(minor, minorSpec, '', hundredAlef))
    body = parts.join(' و')
    if (negative && negativePrefix) body = `${negativePrefix} ${body}`
  }

  return only ? `فقط ${body} لا غير` : body
}
