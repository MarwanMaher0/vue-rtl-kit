import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import { ARAB_CURRENCIES, currencyInfo, formatMoney as format, parseMoney, roundCash, splitMoney } from '../src/money'
import * as money from '../src/money'
import type { MoneyNumerals, MoneyStyle } from '../src/money'

const ALL = ['SAR', 'AED', 'EGP', 'KWD', 'BHD', 'OMR', 'QAR', 'JOD', 'IQD', 'LBP', 'MAD', 'DZD', 'TND', 'LYD', 'SDG', 'YER', 'SYP', 'MRU', 'USD', 'EUR']
const arab = { numerals: 'arab' as const }
/** Intl separates the currency with a no-break space; compare with plain spaces. */
const formatMoney = (...args: Parameters<typeof format>) => format(...args).replace(/\u00A0/g, ' ')

describe('ARAB_CURRENCIES', () => {
  it('lists the 18 Arab currencies plus USD and EUR, frozen', () => {
    expect(Object.keys(ARAB_CURRENCIES)).toEqual(ALL)
    expect(Object.isFrozen(ARAB_CURRENCIES)).toBe(true)
    expect(Object.isFrozen(ARAB_CURRENCIES.SAR)).toBe(true)
    expect(Object.isFrozen(ARAB_CURRENCIES.SAR!.name)).toBe(true)
  })

  it.each(ALL)('%s has consistent facts', (code) => {
    const info = currencyInfo(code)!
    expect(info.code).toBe(code)
    expect([0, 2, 3]).toContain(info.digits)
    expect(info.symbolAr).toMatch(/\S/)
    expect(info.symbolAr.endsWith('.')).toBe(false)
    for (const forms of [info.name, info.subunit]) {
      for (const form of [forms.one, forms.two, forms.few, forms.many]) expect(form).toMatch(/^[\u0621-\u0652]+$/)
    }
    expect(Number.isInteger(info.subunitPerUnit) && info.subunitPerUnit > 1).toBe(true)
    // The cash step is a whole number of minor units.
    const stepMinor = info.cashStep * 10 ** info.digits
    expect(Math.abs(stepMinor - Math.round(stepMinor))).toBeLessThan(1e-9)
    expect(stepMinor).toBeGreaterThanOrEqual(1)
    // Symbol and code formatting use the table digits, not the runtime's.
    const one = formatMoney(1, code, { style: 'code', numerals: 'latn', locale: 'en' })
    expect(one).toContain(info.digits ? `1.${'0'.repeat(info.digits)}` : '1')
    expect(one).toContain(code)
    expect(roundCash(info.cashStep, code)).toBe(info.cashStep)
  })

  it('records the facts Intl lacks', () => {
    expect(['KWD', 'BHD', 'OMR', 'JOD', 'TND', 'LYD'].map(c => currencyInfo(c)!.digits)).toEqual([3, 3, 3, 3, 3, 3])
    expect(['IQD', 'LBP'].map(c => currencyInfo(c)!.digits)).toEqual([0, 0])
    expect(['SAR', 'KWD', 'EGP', 'OMR', 'MRU'].map(c => currencyInfo(c)!.subunit.one)).toEqual(['هللة', 'فلس', 'قرش', 'بيسة', 'خمس'])
    expect(currencyInfo('MRU')!.subunitPerUnit).toBe(5)
    expect(currencyInfo('SAR')!.name).toEqual({ one: 'ريال', two: 'ريالان', few: 'ريالات', many: 'ريالًا' })
    expect(currencyInfo('SYP')!.name).toEqual({ one: 'ليرة', two: 'ليرتان', few: 'ليرات', many: 'ليرةً' })
  })

  it('looks codes up case-insensitively and returns null for unknown ones', () => {
    expect(currencyInfo(' sar ')).toBe(ARAB_CURRENCIES.SAR)
    expect(currencyInfo('XAF')).toBeNull()
    expect(currencyInfo('toString')).toBeNull()
    expect(currencyInfo(undefined as unknown as string)).toBeNull()
  })
})

describe('splitMoney', () => {
  it('splits with the currency digits, half away from zero and without float drift', () => {
    expect(splitMoney('12.345', 'KWD')).toEqual({ negative: false, units: 12, subunits: 345 })
    expect(splitMoney(1.005, 'SAR')).toEqual({ negative: false, units: 1, subunits: 1 })
    expect(splitMoney(-1.005, 'SAR')).toEqual({ negative: true, units: 1, subunits: 1 })
    expect(splitMoney(0.125, 'SAR')).toEqual({ negative: false, units: 0, subunits: 13 })
    expect(splitMoney(-0.125, 'SAR')).toEqual({ negative: true, units: 0, subunits: 13 })
    expect(splitMoney(2.675, 'USD')).toEqual({ negative: false, units: 2, subunits: 68 })
    expect(splitMoney(1.0005, 'KWD')).toEqual({ negative: false, units: 1, subunits: 1 })
    expect(splitMoney(0.1 + 0.2, 'SAR')).toEqual({ negative: false, units: 0, subunits: 30 })
    expect(splitMoney(1499.5, 'IQD')).toEqual({ negative: false, units: 1500, subunits: 0 })
    expect(splitMoney('-1499.5', 'LBP')).toEqual({ negative: true, units: 1500, subunits: 0 })
    expect(splitMoney('9.999', 'SAR')).toEqual({ negative: false, units: 10, subunits: 0 })
  })

  it('handles zero, signs, exponents and 1e15', () => {
    expect(splitMoney(0, 'SAR')).toEqual({ negative: false, units: 0, subunits: 0 })
    expect(splitMoney(-0, 'SAR')).toEqual({ negative: false, units: 0, subunits: 0 })
    expect(splitMoney('-0.004', 'SAR')).toEqual({ negative: false, units: 0, subunits: 0 })
    expect(splitMoney('+.5', 'SAR')).toEqual({ negative: false, units: 0, subunits: 50 })
    expect(splitMoney(1e15, 'KWD')).toEqual({ negative: false, units: 1e15, subunits: 0 })
    expect(splitMoney('1000000000000000.0005', 'KWD')).toEqual({ negative: false, units: 1e15, subunits: 1 })
    expect(splitMoney('1.5e3', 'SAR')).toEqual({ negative: false, units: 1500, subunits: 0 })
    expect(splitMoney(5e-7, 'SAR')).toEqual({ negative: false, units: 0, subunits: 0 })
    expect(splitMoney('1e-999', 'SAR')).toEqual({ negative: false, units: 0, subunits: 0 })
  })

  it('uses two digits for an unknown code', () => {
    expect(splitMoney(1.005, 'XAF')).toEqual({ negative: false, units: 1, subunits: 1 })
    expect(splitMoney(1.005, '')).toEqual({ negative: false, units: 1, subunits: 1 })
  })

  it('returns null instead of throwing', () => {
    for (const bad of [NaN, Infinity, -Infinity, '', ' ', 'abc', '1,000', '1e999', '.', '-', null, undefined, {}, 10n]) {
      expect(splitMoney(bad as never, 'SAR')).toBeNull()
    }
    expect(splitMoney('1e16', 'SAR')).toBeNull()
  })
})

describe('roundCash', () => {
  it('rounds to the smallest coin or note in use, half away from zero', () => {
    expect(roundCash(10.13, 'SAR')).toBe(10.15)
    expect(roundCash(10.12, 'SAR')).toBe(10.1)
    expect(roundCash(10.125, 'SAR')).toBe(10.15)
    expect(roundCash(-10.125, 'SAR')).toBe(-10.15)
    expect(roundCash(0.37, 'AED')).toBe(0.25)
    expect(roundCash(0.375, 'AED')).toBe(0.5)
    expect(roundCash(1.2345, 'KWD')).toBe(1.235)
    expect(roundCash(374, 'IQD')).toBe(250)
    expect(roundCash(375, 'IQD')).toBe(500)
    expect(roundCash('1499', 'LBP')).toBe(1000)
    expect(roundCash(1.1, 'MRU')).toBe(1.2)
    expect(roundCash(0.004, 'USD')).toBe(0)
    expect(roundCash(-0.01, 'SAR')).toBe(0)
    expect(Object.is(roundCash(-0.01, 'SAR'), 0)).toBe(true)
    expect(roundCash(1.005, 'XAF')).toBe(1.01)
    expect(roundCash(1e15, 'SAR')).toBe(1e15)
  })

  it('returns null for invalid amounts', () => {
    expect(roundCash(NaN, 'SAR')).toBeNull()
    expect(roundCash(Infinity, 'SAR')).toBeNull()
    expect(roundCash('x', 'SAR')).toBeNull()
  })
})

describe('formatMoney', () => {
  it('uses Intl with the table digits for symbol and code', () => {
    expect(formatMoney(1234.5, 'SAR', arab)).toBe('\u200F١٬٢٣٤٫٥٠ ر.س.\u200F')
    expect(formatMoney(1234.5, 'KWD', arab)).toBe('\u200F١٬٢٣٤٫٥٠٠ د.ك.\u200F')
    expect(formatMoney(1234.5, 'IQD', { locale: 'en', style: 'code' })).toBe('IQD 1,235')
    expect(formatMoney(12.5, 'TND', { locale: 'en', style: 'code' })).toBe('TND 12.500')
    expect(formatMoney(-1234.5, 'SAR', { locale: 'en', style: 'code' })).toBe('-SAR 1,234.50')
    expect(formatMoney(1234.5, 'SAR', { locale: 'ar-MA', numerals: 'latn' })).toContain('1.234,50')
    expect(formatMoney(1.005, 'SAR', { locale: 'en', style: 'code' })).toBe('SAR 1.01')
    expect(formatMoney(1e15, 'KWD', { locale: 'en', style: 'code' })).toBe('KWD 1,000,000,000,000,000.000')
    expect(formatMoney('1000000000000000.0005', 'KWD', { locale: 'en', style: 'code' })).toBe('KWD 1,000,000,000,000,000.001')
    expect(formatMoney(0, 'SAR', { locale: 'en', style: 'code' })).toBe('SAR 0.00')
    expect(formatMoney(-0.001, 'SAR', { locale: 'en', style: 'code' })).toBe('SAR 0.00')
  })

  it('switches numerals and keeps a numbering system already in the tag', () => {
    expect(formatMoney(5, 'SAR', { locale: 'ar-SA', numerals: 'latn' })).toContain('5.00')
    expect(formatMoney(5, 'SAR', { locale: 'ar-u-nu-latn', numerals: 'arab' })).toContain('٥٫٠٠')
    expect(formatMoney(5, 'SAR', { locale: 'ar-u-ca-islamic', numerals: 'arab' })).toContain('٥٫٠٠')
    expect(formatMoney(5, 'SAR', { locale: 'ar-SA' })).toBe(new Intl.NumberFormat('ar-SA', { style: 'currency', currency: 'SAR' }).format(5).replace(/\u00A0/g, ' '))
  })

  it('writes the unit noun in its Arabic number form', () => {
    const name = (amount: number | string, code = 'SAR') => formatMoney(amount, code, { ...arab, style: 'name' })
    expect([0, 1, 2, 3, 10, 11, 99, 100, 101, 102, 103, 111, 1000].map(n => name(n))).toEqual([
      '٠ ريال', 'ريال واحد', 'ريالان', '٣ ريالات', '١٠ ريالات', '١١ ريالًا', '٩٩ ريالًا', '١٠٠ ريال',
      '١٠١ ريال', '١٠٢ ريال', '١٠٣ ريالات', '١١١ ريالًا', '١٬٠٠٠ ريال',
    ])
    expect([1, 2, 3, 11].map(n => name(n, 'LBP'))).toEqual(['ليرة واحدة', 'ليرتان', '٣ ليرات', '١١ ليرةً'])
    expect([1, 2, 5, 20].map(n => name(n, 'KWD'))).toEqual(['دينار واحد', 'ديناران', '٥ دنانير', '٢٠ دينارًا'])
    expect([2, 11].map(n => name(n, 'EUR'))).toEqual(['يوروان', '١١ يورو'])
    expect(name(12.5)).toBe('١٢٫٥٠ ريال')
    expect(name(-3)).toBe('سالب ٣ ريالات')
    expect(name(1e15)).toBe('١٬٠٠٠٬٠٠٠٬٠٠٠٬٠٠٠٬٠٠٠ ريال')
    expect(formatMoney(11, 'SAR', { style: 'name', numerals: 'latn' })).toBe('11 ريالًا')
  })

  it('joins units and subunits with the conjunction in words', () => {
    const words = (amount: number, code: string) => formatMoney(amount, code, { ...arab, style: 'words' })
    expect(words(12.5, 'SAR')).toBe('١٢ ريالًا و٥٠ هللةً')
    expect(words(2.02, 'SAR')).toBe('ريالان وهللتان')
    expect(words(1.01, 'SAR')).toBe('ريال واحد وهللة واحدة')
    expect(words(3.05, 'EGP')).toBe('٣ جنيهات و٥ قروش')
    expect(words(0.5, 'KWD')).toBe('٥٠٠ فلس')
    expect(words(7.25, 'OMR')).toBe('٧ ريالات و٢٥٠ بيسةً')
    expect(words(-1.001, 'BHD')).toBe('سالب دينار واحد وفلس واحد')
    expect(words(20, 'AED')).toBe('٢٠ درهمًا')
    expect(words(0, 'SAR')).toBe('٠ ريال')
    expect(words(1.2, 'MRU')).toBe('أوقية واحدة وخمس واحد')
    // 30 khoums-hundredths are not a whole khoums: fall back to the decimal.
    expect(words(1.3, 'MRU')).toBe('١٫٣٠ أوقية')
    expect(words(1499.5, 'IQD')).toBe('١٬٥٠٠ دينار')
  })

  it('applies cash rounding first', () => {
    expect(formatMoney(10.13, 'SAR', { locale: 'en', style: 'code', cash: true })).toBe('SAR 10.15')
    expect(formatMoney(374, 'IQD', { ...arab, style: 'name', cash: true })).toBe('٢٥٠ دينارًا')
  })

  it('uses two digits and the code for unknown currencies', () => {
    expect(formatMoney(1.005, 'xaf', { locale: 'en', style: 'code' })).toBe('XAF 1.01')
    expect(formatMoney(5, 'XAF', { locale: 'en', style: 'name' })).toBe('XAF 5.00')
    expect(formatMoney(5, 'XX', { locale: 'en' })).toBe('5.00 XX')
    expect(formatMoney(-5, '', { locale: 'en' })).toBe('-5.00')
  })

  it('never throws', () => {
    for (const bad of [NaN, Infinity, -Infinity, 'abc', '', null, undefined]) expect(formatMoney(bad as never, 'SAR')).toBe('')
    expect(formatMoney(1, 'SAR', { locale: 'not a locale!!', numerals: 'latn' })).toBe(formatMoney(1, 'SAR', { numerals: 'latn' }))
    expect(formatMoney(1, 'SAR', null as never)).toBe(formatMoney(1, 'SAR'))
    expect(formatMoney(1, 'SAR', { style: 'bogus' as never, locale: 'en' })).toBe('SAR 1.00')
    expect(formatMoney(1, 'SAR', { numerals: 'bogus' as never, locale: 'en', style: 'code' })).toBe('SAR 1.00')
  })
})

describe('parseMoney', () => {
  it('reads symbols, codes, Arabic-Indic digits and Arabic separators', () => {
    expect(parseMoney('١٬٢٣٤٫٥٠ ر.س')).toEqual({ amount: 1234.5, currency: 'SAR', minor: 123450n, ambiguous: false })
    expect(parseMoney('\u200F١٬٢٣٤٫٥٠٠ د.ك.\u200F')).toEqual({ amount: 1234.5, currency: 'KWD', minor: 1234500n, ambiguous: false })
    expect(parseMoney('۱۲٫۵ AED')).toEqual({ amount: 12.5, currency: 'AED', minor: 1250n, ambiguous: false })
    expect(parseMoney('-SAR 1,234.50')).toEqual({ amount: -1234.5, currency: 'SAR', minor: -123450n, ambiguous: false })
    expect(parseMoney('\u061C-\u200F١٢ ج.م.\u200F')!.amount).toBe(-12)
    expect(parseMoney('US$ 5')).toMatchObject({ amount: 5, currency: 'USD' })
    expect(parseMoney('5 €')).toMatchObject({ amount: 5, currency: 'EUR' })
    expect(parseMoney('kwd 1.5')).toMatchObject({ amount: 1.5, currency: 'KWD', minor: 1500n })
    expect(parseMoney('XAF 12')).toMatchObject({ amount: 12, currency: 'XAF', minor: 1200n })
    expect(parseMoney('المجموع: ١٢ ر.س')).toMatchObject({ amount: 12, currency: 'SAR' })
    expect(parseMoney('VAT ١٥ ر.س')).toMatchObject({ amount: 15, currency: 'SAR', ambiguous: false })
    expect(parseMoney('Total 15', { currency: 'KWD' })).toMatchObject({ amount: 15, currency: 'KWD', minor: 15000n })
  })

  it('follows the locale for a single separator before three digits', () => {
    expect(parseMoney('1.234', { currency: 'KWD' })!.amount).toBe(1.234)
    expect(parseMoney('1,234', { currency: 'KWD' })!.amount).toBe(1234)
    expect(parseMoney('1,234', { currency: 'KWD', locale: 'ar-MA' })!.amount).toBe(1.234)
    expect(parseMoney('1.234.567,5', { currency: 'SAR', locale: 'ar-MA' })!.amount).toBe(1234567.5)
    expect(parseMoney('12,5', { currency: 'SAR' })!.amount).toBe(12.5)
    expect(parseMoney('1 234,50 SAR', { locale: 'fr' })!.amount).toBe(1234.5)
  })

  it('reads Arabic names and words', () => {
    expect(parseMoney('١١ ريالًا', { currency: 'SAR' })).toEqual({ amount: 11, currency: 'SAR', minor: 1100n, ambiguous: false })
    expect(parseMoney('ريالان وهللتان')).toEqual({ amount: 2.02, currency: 'SAR', minor: 202n, ambiguous: false })
    expect(parseMoney('١١ ريالًا و٥٠ بيسة')).toMatchObject({ amount: 11.05, currency: 'OMR', ambiguous: false })
    expect(parseMoney('سالب دينار واحد وفلس واحد', { currency: 'BHD' })).toMatchObject({ amount: -1.001, currency: 'BHD' })
    expect(parseMoney('٥٠ هللة')).toMatchObject({ amount: 0.5, currency: 'SAR' })
    expect(parseMoney('٥٠ درهمًا', { currency: 'QAR' })).toMatchObject({ amount: 0.5, currency: 'QAR' })
    expect(parseMoney('٥٠ درهمًا', { currency: 'AED' })).toMatchObject({ amount: 50, currency: 'AED' })
    expect(parseMoney('ريال 12', { currency: 'QAR' })).toMatchObject({ amount: 12, currency: 'QAR' })
    expect(parseMoney('أوقية واحدة وخمس واحد')).toMatchObject({ amount: 1.2, currency: 'MRU', minor: 120n })
  })

  it('flags a shared name that hides the country', () => {
    expect(parseMoney('١١ ريالًا')).toEqual({ amount: 11, currency: 'SAR', minor: 1100n, ambiguous: true })
    expect(parseMoney('12 دينار')).toMatchObject({ currency: 'KWD', minor: 12000n, ambiguous: true })
    expect(parseMoney('12 دينار', { locale: 'ar-JO' })).toMatchObject({ currency: 'JOD', ambiguous: true })
    expect(parseMoney('12 دينار', { locale: 'ar-IQ' })).toMatchObject({ currency: 'IQD', minor: 12n, ambiguous: true })
    expect(parseMoney('12 دينار', { currency: 'BHD' })).toMatchObject({ currency: 'BHD', ambiguous: false })
    expect(parseMoney('٣ جنيهات', { locale: 'ar-SD' })).toMatchObject({ currency: 'SDG', ambiguous: true })
    expect(parseMoney('٣ جنيهات')).toMatchObject({ currency: 'EGP', ambiguous: true })
    expect(parseMoney('١٠٠ \uFDFC')).toMatchObject({ currency: 'SAR', ambiguous: true })
    // A subunit name can settle it.
    expect(parseMoney('ريالان و٥ بيسات')).toMatchObject({ currency: 'OMR', ambiguous: false })
    // A code in the text beats the assumed currency.
    expect(parseMoney('KWD 5', { currency: 'SAR' })).toMatchObject({ currency: 'KWD', ambiguous: false })
  })

  it('uses the assumed currency for a bare number and null without one', () => {
    expect(parseMoney('١٢٫٣٤٥', { currency: 'kwd' })).toEqual({ amount: 12.345, currency: 'KWD', minor: 12345n, ambiguous: false })
    expect(parseMoney('12.345')).toEqual({ amount: 12.35, currency: null, minor: 1235n, ambiguous: false })
    expect(parseMoney('1499.5', { currency: 'IQD' })).toMatchObject({ amount: 1500, minor: 1500n })
  })

  it('returns null for text without one clear amount', () => {
    for (const bad of ['', 'abc', 'ر.س', '1 2', '12 ر.س 13', 'SAR 5 KWD', '١١ ريالًا و٥٠ هللة و٣ فلوس', null, 5]) {
      expect(parseMoney(bad as never)).toBeNull()
    }
  })
})

/** Mulberry32: a seeded generator keeps the property test reproducible. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('round trip', () => {
  const styles: MoneyStyle[] = ['symbol', 'code', 'name', 'words']
  const numeralSets: MoneyNumerals[] = ['auto', 'latn', 'arab']
  const locales = ['ar', 'ar-SA', 'ar-EG', 'ar-MA', 'ar-TN', 'en', 'de']

  it.each([...ALL, 'XAF'])('parseMoney(formatMoney(x)) returns x for %s', (code) => {
    const next = random(code.charCodeAt(0) * 31 + code.charCodeAt(2))
    const digits = currencyInfo(code)?.digits ?? 2
    const edges = [0, 1, 2, 3, 10, 11, 99, 100, 101, 1000, -1, -2, -11, 1e12]
    for (let i = 0; i < 400; i++) {
      const whole = i < edges.length ? edges[i]! : Math.round((next() - 0.3) * 10 ** Math.floor(next() * 13))
      const minor = i < edges.length ? whole * 10 ** digits + (i % 2 ? 0 : 1) : whole
      const x = minor / 10 ** digits + 0
      const options = { style: styles[i % 4]!, numerals: numeralSets[i % 3]!, locale: locales[i % 7]! }
      const text = format(x, code, options)
      const parsed = parseMoney(text, { currency: code, locale: options.locale })
      expect({ text, options, amount: parsed?.amount, currency: parsed?.currency }).toEqual({ text, options, amount: x, currency: code })
      expect(parsed!.minor).toBe(BigInt(minor))
    }
  })

  it('round-trips 1e15 in every currency', () => {
    for (const code of ALL) {
      expect(parseMoney(format(1e15, code), { currency: code })!.amount).toBe(1e15)
      expect(parseMoney(format(-1e15, code, { style: 'words', numerals: 'arab' }), { currency: code })!.amount).toBe(-1e15)
    }
  })
})

describe('guides', () => {
  const read = (path: string) => readFile(resolve(process.cwd(), 'site', path), 'utf8')
  const blocks = (markdown: string, language?: string) => [...markdown.matchAll(/```([^\n]*)\n([\s\S]*?)```/g)]
    .filter(match => language === undefined || match[1]!.trim() === language)
    .map(match => match[2]!)
  const headings = (markdown: string) => [...markdown.matchAll(/^(#{1,6})\s+/gm)].map(match => match[1]!.length)

  it('keeps the Arabic guide in the same heading order with the same code blocks', async () => {
    const [english, arabic] = await Promise.all([read('guide/money.md'), read('ar/guide/money.md')])
    expect(headings(arabic)).toEqual(headings(english))
    expect(blocks(arabic)).toEqual(blocks(english))
  })

  it.each(['guide/money.md', 'ar/guide/money.md'])('%s matches every documented result', async (path) => {
    const names = Object.keys(money)
    const values = Object.values(money)
    const results: { expression: string, actual: unknown, expected: unknown }[] = []
    for (const code of blocks(await read(path), 'ts')) {
      const body = code.split('\n').filter(line => !line.startsWith('import ')).map((line) => {
        const match = /^(.+?)\s+\/\/\s+→\s+(.+)$/.exec(line.trim())
        return match ? `results.push({ expression: ${JSON.stringify(match[1])}, actual: (${match[1]}), expected: (${match[2]}) })` : line
      }).join('\n')
      new Function(...names, 'results', body)(...values, results)
    }
    expect(results).toHaveLength(36)
    for (const { expression, actual, expected } of results) expect({ expression, value: actual }).toEqual({ expression, value: expected })
  })

  it.each(['README.md', 'site/public/llms-full.txt'])('%s money examples match the implementation', async (path) => {
    const text = await readFile(resolve(process.cwd(), path), 'utf8')
    const start = text.indexOf('## Money in Arab currencies')
    const section = text.slice(start, text.indexOf('\n## ', start + 5))
    const run = (code: string) => new Function(...Object.keys(money), `return (${code})`)(...Object.values(money))
    let checked = 0
    for (const line of section.split('\n')) {
      const match = /^((?:formatMoney|splitMoney|roundCash|parseMoney)\(.*?)\s+\/\/\s+(.+)$/.exec(line)
      if (!match) continue
      const expected = /^(true|false)\b/.exec(match[2]!)?.[1] ?? match[2]!
      const actual = run(match[1]!)
      expect({ line, value: typeof actual === 'string' ? actual.replace(/\u00A0/g, ' ') : actual }).toEqual({ line, value: run(expected) })
      checked++
    }
    expect(checked).toBe(path === 'README.md' ? 7 : 3)
  })
})
