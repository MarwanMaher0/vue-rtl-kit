/**
 * Currency facts for Arab products: minor digits, Arabic unit and subunit names
 * in their number forms, cash rounding, exact splitting, formatting and parsing.
 *
 * Amounts are converted to integer minor units through their decimal string
 * (`String(1.005)` is `'1.005'`), so rounding is exact and half away from zero.
 * Nothing in this module throws: invalid input gives `null` or `''`.
 */

/** The four Arabic noun forms used after a count. */
export interface MoneyNameForms {
  /** Singular, used for 1 (`ريال واحد`), for 0 and for hundreds (`١٠٠ ريال`). */
  readonly one: string
  /** Dual, used for 2 without a digit (`ريالان`). */
  readonly two: string
  /** Plural, used when the last two digits are 3–10 (`٣ ريالات`). */
  readonly few: string
  /** Accusative singular, used when the last two digits are 11–99 (`١١ ريالًا`). */
  readonly many: string
}

export interface CurrencyInfo {
  /** ISO 4217 code. */
  readonly code: string
  /** Minor digits used for rounding and display (3 for KWD, 0 for IQD and LBP). */
  readonly digits: number
  /** Arabic symbol without the trailing dot, such as `ر.س`. */
  readonly symbolAr: string
  /** Arabic unit noun forms. */
  readonly name: MoneyNameForms
  /** Arabic subunit noun forms. */
  readonly subunit: MoneyNameForms
  /** Subunits in one unit (100 halala, 1000 fils, 5 khoums). */
  readonly subunitPerUnit: number
  /** Smallest amount paid in cash, in units (0.005 KWD, 250 IQD). */
  readonly cashStep: number
}

export type MoneyStyle = 'symbol' | 'code' | 'name' | 'words'
export type MoneyNumerals = 'auto' | 'latn' | 'arab'
export type MoneyAmount = number | string

export interface FormatMoneyOptions {
  /** BCP 47 locale. Default `'ar'`. */
  locale?: string
  /** Default `'symbol'`. */
  style?: MoneyStyle
  /** `'auto'` keeps the locale's own digits. Default `'auto'`. */
  numerals?: MoneyNumerals
  /** Round to the currency's cash step first. Default `false`. */
  cash?: boolean
}

export interface ParseMoneyOptions {
  /** Currency to assume when the text has none or only a shared name. */
  currency?: string
  /** Locale whose decimal separator decides `1.234` versus `1,234`. Default `'ar'`. */
  locale?: string
}

export interface SplitMoney {
  negative: boolean
  units: number
  subunits: number
}

export interface ParsedMoney {
  /** The amount rounded to the currency's digits. */
  amount: number
  /** ISO code, or `null` when neither the text nor `options.currency` names one. */
  currency: string | null
  /** Exact integer minor units. */
  minor: bigint
  /** `true` when a shared name or symbol (riyal, dinar, pound, …) hides the country. */
  ambiguous: boolean
}

const TANWEEN = '\u064B'

function forms(one: string, few: string, two?: string, many?: string): MoneyNameForms {
  const feminine = one.endsWith('ة')
  return Object.freeze({
    one,
    two: two || (feminine ? `${one.slice(0, -1)}تان` : `${one}ان`),
    few,
    many: many || (feminine ? one + TANWEEN : `${one}${TANWEEN}ا`),
  })
}

/** Currency facts keyed by ISO code: 18 Arab currencies plus USD and EUR. Frozen. */
export const ARAB_CURRENCIES: Readonly<Record<string, CurrencyInfo>> = /*#__PURE__*/ (() => {
  const RIYAL = forms('ريال', 'ريالات')
  const DIRHAM = forms('درهم', 'دراهم')
  const POUND = forms('جنيه', 'جنيهات')
  const DINAR = forms('دينار', 'دنانير')
  const LIRA = forms('ليرة', 'ليرات')
  const FILS = forms('فلس', 'فلوس')
  const QIRSH = forms('قرش', 'قروش')
  const SANTEEM = forms('سنتيم', 'سنتيمات')
  const CENT = forms('سنت', 'سنتات')
  // code, digits, symbol, unit, subunit, subunits per unit, cash step
  const rows: [string, number, string, MoneyNameForms, MoneyNameForms, number, number][] = [
    ['SAR', 2, 'ر.س', RIYAL, forms('هللة', 'هللات'), 100, 0.05],
    ['AED', 2, 'د.إ', DIRHAM, FILS, 100, 0.25],
    ['EGP', 2, 'ج.م', POUND, QIRSH, 100, 0.25],
    ['KWD', 3, 'د.ك', DINAR, FILS, 1000, 0.005],
    ['BHD', 3, 'د.ب', DINAR, FILS, 1000, 0.005],
    ['OMR', 3, 'ر.ع', RIYAL, forms('بيسة', 'بيسات'), 1000, 0.005],
    ['QAR', 2, 'ر.ق', RIYAL, DIRHAM, 100, 0.05],
    ['JOD', 3, 'د.أ', DINAR, FILS, 1000, 0.005],
    ['IQD', 0, 'د.ع', DINAR, FILS, 1000, 250],
    ['LBP', 0, 'ل.ل', LIRA, QIRSH, 100, 1000],
    ['MAD', 2, 'د.م', DIRHAM, SANTEEM, 100, 0.1],
    ['DZD', 2, 'د.ج', DINAR, SANTEEM, 100, 1],
    ['TND', 3, 'د.ت', DINAR, forms('مليم', 'ملاليم'), 1000, 0.01],
    ['LYD', 3, 'د.ل', DINAR, DIRHAM, 1000, 0.05],
    ['SDG', 2, 'ج.س', POUND, QIRSH, 100, 1],
    ['YER', 2, 'ر.ي', RIYAL, FILS, 100, 1],
    ['SYP', 2, 'ل.س', LIRA, QIRSH, 100, 1],
    ['MRU', 2, 'أ.م', forms('أوقية', 'أوقيات'), forms('خمس', 'أخماس'), 5, 0.2],
    ['USD', 2, '$', forms('دولار', 'دولارات'), CENT, 100, 0.01],
    ['EUR', 2, '€', forms('يورو', 'يوروهات', 'يوروان', 'يورو'), CENT, 100, 0.01],
  ]
  const table: Record<string, CurrencyInfo> = {}
  for (const [code, digits, symbolAr, name, subunit, subunitPerUnit, cashStep] of rows) {
    table[code] = Object.freeze({ code, digits, symbolAr, name, subunit, subunitPerUnit, cashStep })
  }
  return Object.freeze(table)
})()

function normalizeCode(code: unknown): string {
  return typeof code === 'string' ? code.trim().toUpperCase() : ''
}

/** The table entry for an ISO code (case-insensitive), or `null`. */
export function currencyInfo(code: string): CurrencyInfo | null {
  const key = normalizeCode(code)
  return Object.prototype.hasOwnProperty.call(ARAB_CURRENCIES, key) ? ARAB_CURRENCIES[key]! : null
}

function digitsOf(code: string): number {
  const info = currencyInfo(code)
  return info ? info.digits : 2
}

const DECIMAL_RE = /^([+-])?(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i

/** Exact integer minor units, rounded half away from zero, or `null`. */
function toMinor(value: unknown, digits: number): bigint | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    value = String(value)
  }
  if (typeof value !== 'string') return null
  const match = DECIMAL_RE.exec(value.trim())
  if (!match || !(match[2] || match[3])) return null
  const all = (match[2] || '') + (match[3] || '')
  const exponent = match[4] ? Number(match[4]) : 0
  if (exponent > 400) return null
  const cut = (match[2] || '').length + Math.max(exponent, -400) + digits
  let minor: bigint
  let rest: string
  if (cut <= 0) {
    minor = BigInt(0)
    rest = '0'.repeat(-cut) + all
  }
  else {
    minor = BigInt(all.slice(0, cut).padEnd(cut, '0'))
    rest = all.slice(cut)
  }
  if (rest.charCodeAt(0) >= 53) minor += BigInt(1)
  return match[1] === '-' ? -minor : minor
}

function abs(n: bigint): bigint {
  return n < 0 ? -n : n
}

/** Unsigned decimal string for minor units, e.g. 1250n, 2 → '12.50'. */
function toDecimal(minor: bigint, digits: number): string {
  const text = abs(minor).toString().padStart(digits + 1, '0')
  return digits ? `${text.slice(0, -digits)}.${text.slice(-digits)}` : text
}

function signed(minor: bigint, digits: number): number {
  return Number((minor < 0 ? '-' : '') + toDecimal(minor, digits))
}

/**
 * Split an amount into whole units and subunits (minor units) using the
 * currency's digits. Returns `null` for NaN, Infinity, a malformed string or
 * units beyond `Number.MAX_SAFE_INTEGER`.
 *
 * @example splitMoney('12.345', 'KWD') // { negative: false, units: 12, subunits: 345 }
 */
export function splitMoney(amount: MoneyAmount, code: string): SplitMoney | null {
  const digits = digitsOf(code)
  const minor = toMinor(amount, digits)
  if (minor === null) return null
  const scale = BigInt(10 ** digits)
  const units = abs(minor) / scale
  if (units > BigInt(Number.MAX_SAFE_INTEGER)) return null
  return { negative: minor < 0, units: Number(units), subunits: Number(abs(minor) % scale) }
}

function cashMinor(minor: bigint, code: string, digits: number): bigint {
  const info = currencyInfo(code)
  const step = BigInt(Math.max(1, Math.round((info ? info.cashStep : 0.01) * 10 ** digits)))
  const rest = abs(minor) % step
  const down = abs(minor) - rest
  const rounded = rest * BigInt(2) >= step ? down + step : down
  return minor < 0 ? -rounded : rounded
}

/**
 * Round to the smallest coin or note in practical use, half away from zero.
 *
 * @example roundCash(10.13, 'SAR') // 10.15
 */
export function roundCash(amount: MoneyAmount, code: string): number | null {
  const digits = digitsOf(code)
  const minor = toMinor(amount, digits)
  if (minor === null) return null
  return signed(cashMinor(minor, code, digits), digits) || 0
}

function withNumerals(locale: string, numerals: MoneyNumerals | undefined): string {
  if (numerals !== 'latn' && numerals !== 'arab') return locale
  if (/-u-(?:.*-)?nu-/i.test(locale)) return locale.replace(/(-nu-)[a-z0-9]+/i, `$1${numerals}`)
  return locale + (/-u-/i.test(locale) ? '-nu-' : '-u-nu-') + numerals
}

const cache = /*#__PURE__*/ new Map<string, Intl.NumberFormat | null>()

/** A cached formatter for the locale, else for `ar`, else `null`. */
function numberFormat(locale: string, numerals: MoneyNumerals | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat | null {
  const key = `${locale}|${numerals}|${JSON.stringify(options)}`
  let format = cache.get(key)
  if (format === undefined) {
    format = null
    for (const tag of [locale, 'ar']) {
      try {
        format = new Intl.NumberFormat(withNumerals(tag, numerals), options)
        break
      }
      catch {
        // Malformed locale or currency: try the next one.
      }
    }
    if (cache.size > 64) cache.clear()
    cache.set(key, format)
  }
  return format
}

function digitOptions(digits: number): Intl.NumberFormatOptions {
  return { minimumFractionDigits: digits, maximumFractionDigits: digits }
}

/** Format an unsigned decimal string exactly (Intl.NumberFormat v3 keeps string precision). */
function plain(decimal: string, digits: number, locale: string, numerals: MoneyNumerals | undefined): string {
  const format = numberFormat(locale, numerals, digitOptions(digits))
  return format ? format.format(decimal as unknown as number) : decimal
}

/** A noun in the number form the count needs: `ريال واحد`, `ريالان`, `٣ ريالات`, `١١ ريالًا`, `١٠٠ ريال`. */
function counted(n: bigint, nouns: MoneyNameForms, digits: string): string {
  if (n === BigInt(1)) return `${nouns.one} ${nouns.one.endsWith('ة') ? 'واحدة' : 'واحد'}`
  if (n === BigInt(2)) return nouns.two
  const last = Number(n % BigInt(100))
  return `${digits} ${last >= 3 && last <= 10 ? nouns.few : last >= 11 ? nouns.many : nouns.one}`
}

/**
 * Format money with the currency's own digits. `symbol` and `code` use
 * `Intl.NumberFormat`; `name` writes the Arabic unit noun in its number form;
 * `words` writes units and subunits joined by `و`. An unknown code uses 2
 * digits, and `name` or `words` fall back to `code` for it. Invalid amounts
 * give `''`.
 *
 * @example formatMoney(11, 'SAR', { style: 'name', numerals: 'arab' }) // '١١ ريالًا'
 */
export function formatMoney(amount: MoneyAmount, code: string, options: FormatMoneyOptions = {}): string {
  const { style = 'symbol', numerals = 'auto', cash = false } = options || {}
  const locale = typeof options?.locale === 'string' && options.locale.trim() ? options.locale.trim() : 'ar'
  const currency = normalizeCode(code)
  const info = currencyInfo(currency)
  const digits = info ? info.digits : 2
  let minor = toMinor(amount, digits)
  if (minor === null) return ''
  if (cash) minor = cashMinor(minor, currency, digits)
  const negative = minor < 0
  const decimal = toDecimal(minor, digits)

  if (info && (style === 'name' || style === 'words')) {
    const scale = BigInt(10 ** digits)
    const units = abs(minor) / scale
    const sub = Number(abs(minor) % scale)
    const whole = (n: bigint) => plain(n.toString(), 0, locale, numerals)
    const prefix = negative ? 'سالب ' : ''
    // Whole units count; a fraction reads as a decimal before the singular.
    const unitsOnly = () => prefix + (sub ? `${plain(decimal, digits, locale, numerals)} ${info.name.one}` : counted(units, info.name, whole(units)))
    if (style === 'name' || !sub) return unitsOnly()
    const subunits = sub * info.subunitPerUnit / 10 ** digits
    if (subunits % 1) return unitsOnly()
    const parts: string[] = []
    if (units) parts.push(counted(units, info.name, whole(units)))
    parts.push(counted(BigInt(subunits), info.subunit, whole(BigInt(subunits))))
    return prefix + parts.join(' و')
  }

  const display = style === 'code' || style === 'name' || style === 'words' ? 'code' : 'symbol'
  const format = /^[A-Z]{3}$/.test(currency)
    ? numberFormat(locale, numerals, { style: 'currency', currency, currencyDisplay: display, ...digitOptions(digits) })
    : null
  const value = (negative ? '-' : '') + decimal
  if (format) return format.format(value as unknown as number)
  const text = plain(decimal, digits, locale, numerals)
  return `${negative ? '-' : ''}${text}${currency ? ` ${currency}` : ''}`
}

type Role = 'one' | 'two' | 'few' | 'many'
interface Noun { units: string[], subs: string[], role: Role }

let lexicon: Map<string, Noun> | undefined

function bare(word: string): string {
  return word.replace(/[\u064B-\u0652\u0640]/g, '')
}

/** Every Arabic symbol and noun form mapped to the currencies that use it. */
function nouns(): Map<string, Noun> {
  if (lexicon) return lexicon
  lexicon = new Map()
  const add = (word: string, code: string, role: Role, kind: 'units' | 'subs') => {
    const key = bare(word)
    let entry = lexicon!.get(key)
    if (!entry) lexicon!.set(key, entry = { units: [], subs: [], role })
    if (!entry[kind].includes(code)) entry[kind].push(code)
  }
  for (const code in ARAB_CURRENCIES) {
    const { symbolAr, name, subunit } = ARAB_CURRENCIES[code]!
    if (/[\u0600-\u06FF]/.test(symbolAr)) add(symbolAr.replace(/\./g, ''), code, 'one', 'units')
    for (const role of ['one', 'two', 'few', 'many'] as const) {
      add(name[role], code, role, 'units')
      add(subunit[role], code, role, 'subs')
    }
  }
  return lexicon
}

const SYMBOLS: Record<string, string[]> = { '$': ['USD'], '€': ['EUR'], '\uFDFC': ['SAR', 'OMR', 'QAR', 'YER'] }

function separators(locale: string): string {
  const format = numberFormat(locale, 'latn', {})
  const part = format && format.formatToParts(1.5).find(p => p.type === 'decimal')
  return part && part.value === ',' ? ',' : '.'
}

/** Read one locale-formatted number such as `1.234,5`, `1,234.5` or `1٬234٫5`. */
function readNumber(text: string, decimal: string): string {
  // Arabic separators are unambiguous: ٫ is the decimal point and ٬ groups.
  if (/[٫٬]/.test(text)) return text.replace(/[^\d٫]/g, '').replace('٫', '.')
  const marks = text.replace(/[\d\s]/g, '')
  const dot = marks.split('.').length - 1
  const comma = marks.split(',').length - 1
  let point = decimal
  if (dot && comma) point = text.lastIndexOf('.') > text.lastIndexOf(',') ? '.' : ','
  else if (dot + comma === 1) {
    const mark = dot ? '.' : ','
    point = /[.,]\d{3}$/.test(text) ? decimal : mark
  }
  else if (dot + comma > 1) point = dot ? ',' : '.'
  const [whole = '', fraction] = text.split(point)
  return whole.replace(/\D/g, '') + (fraction === undefined ? '' : `.${fraction.replace(/\D/g, '')}`)
}

let isoCodes: string[] | undefined

/** A table code in any case, or an upper-case ISO 4217 code the runtime knows (not `VAT`). */
function isCode(token: string): boolean {
  if (currencyInfo(token)) return true
  if (!/^[A-Z]{3}$/.test(token)) return false
  if (!isoCodes) {
    try {
      isoCodes = Intl.supportedValuesOf('currency')
    }
    catch {
      isoCodes = []
    }
  }
  return isoCodes.includes(token)
}

function intersect(current: string[] | null, next: string[]): string[] | null {
  return current ? current.filter(code => next.includes(code)) : next
}

/**
 * Read money from text: symbols, ISO codes, Arabic names (`١١ ريالًا`,
 * `ريالان وهللتان`), Arabic-Indic digits and the Arabic decimal and thousands
 * separators. Returns `null` when no single amount is found or the signals
 * contradict each other.
 *
 * @example parseMoney('١٬٢٣٤٫٥٠ ر.س') // { amount: 1234.5, currency: 'SAR', minor: 123450n, ambiguous: false }
 */
export function parseMoney(text: string, options: ParseMoneyOptions = {}): ParsedMoney | null {
  if (typeof text !== 'string') return null
  const fallback = normalizeCode(options?.currency) || null
  const locale = typeof options?.locale === 'string' && options.locale.trim() ? options.locale.trim() : 'ar'
  const source = text
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x660))
    .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x6F0))
    .replace(/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/[\u00A0\u202F\u2009]/g, ' ')
    .replace(/\u2212/g, '-')
    // Symbols such as ر.س. lose their dots so they read as one word.
    .replace(/([\u0621-\u064A])\./g, '$1')
  const tokens = source.match(/\d+(?:[.,'٫٬]\d+|\s\d{3}(?!\d))*|[\u0621-\u0652\u0640]+|[A-Za-z]+|\S/g) || []
  const decimal = separators(locale)
  const lex = nouns()
  let candidates: string[] | null = null
  let negative = false
  let pending: string | null = null
  const counts: { noun: Noun, count: string }[] = []
  let marker: Noun | null = null
  const markers: Noun[] = []

  for (let token of tokens) {
    if (/^\d/.test(token)) {
      if (pending !== null) return null
      pending = readNumber(token, decimal)
      continue
    }
    if (token === '-') {
      negative = true
      continue
    }
    if (/^[A-Za-z]+$/.test(token)) {
      if (isCode(token)) candidates = intersect(candidates, [token.toUpperCase()])
      continue
    }
    if (SYMBOLS[token]) {
      candidates = intersect(candidates, SYMBOLS[token]!)
      continue
    }
    token = bare(token)
    if (token === 'سالب') {
      negative = true
      continue
    }
    if ((token === 'واحد' || token === 'واحدة') && marker) {
      counts.push({ noun: marker, count: '1' })
      markers.pop()
      marker = null
      continue
    }
    let noun = lex.get(token)
    if (!noun && token.startsWith('و')) noun = lex.get(token.slice(1))
    if (!noun) continue
    marker = null
    if (pending !== null) {
      counts.push({ noun, count: pending })
      pending = null
    }
    else if (noun.role === 'two') counts.push({ noun, count: '2' })
    else {
      // A bare noun is a currency marker unless واحد follows it.
      marker = noun
      markers.push(noun)
    }
  }
  for (const noun of markers) candidates = intersect(candidates, [...noun.units, ...noun.subs])

  if (counts.length > 2 || (counts.length && pending !== null)) return null
  if (!counts.length && pending === null) return null
  // A lone counted noun is a subunit only when no currency uses it as a unit
  // or the assumed currency does.
  const isSub = counts.map(({ noun: { units, subs } }, index) =>
    counts.length === 2 ? index === 1 : !units.length || (!!fallback && subs.includes(fallback) && !units.includes(fallback)))
  counts.forEach(({ noun }, index) => {
    candidates = intersect(candidates, isSub[index] ? noun.subs : noun.units)
  })
  if (candidates && !candidates.length) return null

  let currency: string | null = fallback
  let ambiguous = false
  if (candidates && candidates.length === 1) currency = candidates[0]!
  else if (candidates && !(fallback && candidates.includes(fallback))) {
    const region = (/^[a-z]{2,3}[-_](?:[a-z]{4}[-_])?([a-z]{2})\b/i.exec(locale) || [])[1]
    currency = candidates.find(code => region && code.startsWith(region.toUpperCase())) || candidates[0]!
    ambiguous = true
  }

  const digits = currency ? digitsOf(currency) : 2
  let minor: bigint | null = BigInt(0)
  if (!counts.length) minor = toMinor(pending, digits)
  const info = currency ? currencyInfo(currency) : null
  for (let index = 0; index < counts.length && minor !== null; index++) {
    const { count } = counts[index]!
    if (isSub[index] && info) {
      const part = toMinor(count, 0)
      minor = part === null ? null : minor + (part * BigInt(10 ** digits) + BigInt(info.subunitPerUnit >> 1)) / BigInt(info.subunitPerUnit)
    }
    else {
      const part = toMinor(count, digits)
      minor = part === null ? null : minor + part
    }
  }
  if (minor === null) return null
  if (negative) minor = -minor
  return { amount: signed(minor, digits) || 0, currency, minor: minor || BigInt(0), ambiguous }
}
