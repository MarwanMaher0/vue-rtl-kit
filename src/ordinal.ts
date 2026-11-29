export type OrdinalGender = 'masculine' | 'feminine'
export type OrdinalStyle = 'words' | 'numeric'

export interface FormatOrdinalOptions {
  /** BCP 47 locale tag. Defaults to `'en'`. */
  locale?: string
  /** Grammatical gender of Arabic words. Defaults to `'masculine'`. */
  gender?: OrdinalGender
  /** Defaults to `'words'`. Only Arabic has a spelled-out form. */
  style?: OrdinalStyle
  /** Include the definite article in Arabic words. Defaults to `true`. */
  definite?: boolean
  /** Override the digit system used for numeric output, e.g. `'arab'` or `'latn'`. */
  numberingSystem?: string
}

const MASCULINE = ['أول', 'ثاني', 'ثالث', 'رابع', 'خامس', 'سادس', 'سابع', 'ثامن', 'تاسع', 'عاشر']
const TENS = ['عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون']

function arabicWords(value: number, feminine: boolean, definite: boolean): string {
  const article = definite ? 'ال' : ''
  if (value === 100) return `${article}مئة`

  const unit = value <= 10 ? value : value % 10
  const tens = value < 20 ? '' : TENS[Math.floor(value / 10) - 2]!
  if (unit === 0) return article + tens

  let word = value > 10 && unit === 1 ? 'حادي' : MASCULINE[unit - 1]!
  if (feminine) {
    word = value === 1 ? 'أولى' : `${word}ة`
  }
  else if (!definite && (value <= 10 || value >= 20) && word.endsWith('ي')) {
    // Replace final ي with kasratan in the indefinite nominative, outside teens.
    word = `${word.slice(0, -1)}\u064D`
  }
  if (value <= 10) return article + word
  if (value < 20) return `${article}${word} ${feminine ? 'عشرة' : 'عشر'}`
  return `${article}${word} و${article}${tens}`
}

interface OrdinalFormatters {
  number: Intl.NumberFormat
  rules?: Intl.PluralRules
}

const CACHE_LIMIT = 32
const formatters = /* @__PURE__ */ new Map<string, OrdinalFormatters>()

function withLocaleFallback<T>(locale: string, create: (tags: string[]) => T): T {
  const base = locale.split('-', 1)[0]
  for (const candidate of new Set([locale, base])) {
    if (!candidate) continue
    try {
      // Also prefer English to the runtime default when the tag is unsupported.
      return create([candidate, 'en'])
    }
    catch (error) {
      if (!(error instanceof RangeError)) throw error
    }
  }
  return create(['en'])
}

function getFormatters(locale: string, numberingSystem: string | undefined): OrdinalFormatters {
  const key = JSON.stringify([locale, numberingSystem])
  const cached = formatters.get(key)
  if (cached) {
    formatters.delete(key)
    formatters.set(key, cached)
    return cached
  }

  const entry = { number: withLocaleFallback(locale, tags => new Intl.NumberFormat(tags, { numberingSystem })) }
  if (formatters.size === CACHE_LIMIT) formatters.delete(formatters.keys().next().value!)
  formatters.set(key, entry)
  return entry
}

/** Format a positive integer as an ordinal label without a Vue context. */
export function formatOrdinal(value: number, options: FormatOrdinalOptions = {}): string {
  if (!Number.isInteger(value) || value < 1) {
    // Leave NODE_ENV to Node or the consuming bundler, as with the other helpers.
    if (process.env.NODE_ENV === 'production') return ''
    throw new TypeError('formatOrdinal: value must be a positive integer')
  }

  const { gender = 'masculine', definite = true, style = 'words', numberingSystem } = options
  const locale = (options.locale ?? 'en').replace(/_/g, '-').toLowerCase()
  const language = locale.split('-', 1)[0]

  if (language === 'ar' && style === 'words' && value <= 100) {
    return arabicWords(value, gender === 'feminine', definite)
  }

  const entry = getFormatters(locale, numberingSystem)
  const digits = entry.number.format(value)

  // CLDR's ordinal minimal pairs use these numeric markers, not Arabic or
  // Hebrew suffixes. The article is before the digits in logical string order.
  if (language === 'ar') return `الـ ${digits}`
  if (language !== 'en' && language !== 'fa' && language !== 'he' && language !== 'iw') return digits

  const rules = entry.rules ??= withLocaleFallback(locale, tags => new Intl.PluralRules(tags, { type: 'ordinal' }))
  const category = rules.select(value)
  if (language === 'en') {
    const suffix = category === 'one' ? 'st' : category === 'two' ? 'nd' : category === 'few' ? 'rd' : 'th'
    return digits + suffix
  }
  // Persian and Hebrew have one ordinal category (other). See the guide for sources.
  if (category !== 'other') return digits
  return language === 'fa' ? `${digits}ام` : `ה־${digits}`
}
