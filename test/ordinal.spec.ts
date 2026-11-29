import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatOrdinal } from '../src'
import { arabicOrdinals } from './fixtures/arabic-ordinals'

const rows = arabicOrdinals.trim().split('\n').map(line => line.split('|'))
const forms = [
  { gender: 'masculine', definite: true },
  { gender: 'feminine', definite: true },
  { gender: 'masculine', definite: false },
  { gender: 'feminine', definite: false },
] as const

const invalid = [0, -0, -2, 1.5, NaN, Infinity, -Infinity]

afterEach(() => vi.unstubAllEnvs())

describe('Arabic ordinal words', () => {
  it('has a reference row for every value 1 through 100', () => {
    expect(rows.map(([rank]) => Number(rank))).toEqual(Array.from({ length: 100 }, (_, i) => i + 1))
  })

  it.each(rows)('matches all four forms for %s', (rank, ...expected) => {
    const value = Number(rank)
    expect(forms.map(form => formatOrdinal(value, { locale: 'ar', style: 'words', ...form }))).toEqual(expected)
  })

  it('uses U+064D on indefinite masculine forms that drop yaa, but not in teens', () => {
    const options = { locale: 'ar', definite: false }
    expect(formatOrdinal(2, options)).toBe('ثان\u064D')
    expect(formatOrdinal(21, options)).toBe('حاد\u064D وعشرون')
    expect(formatOrdinal(22, options)).toBe('ثان\u064D وعشرون')
    expect(formatOrdinal(11, options)).toBe('حادي عشر')
    expect(formatOrdinal(12, options)).toBe('ثاني عشر')
  })

  it.each(['ar-EG', 'ar-SA', 'ar-MA', 'ar-DZ', 'ar-Latn-AE', 'AR_SA'])('uses the same standard Arabic words in %s', (locale) => {
    expect(formatOrdinal(2, { locale })).toBe('الثاني')
    expect(formatOrdinal(21, { locale, gender: 'feminine' })).toBe('الحادية والعشرون')
  })
})

describe('numeric ordinals', () => {
  it.each(['ar-EG', 'ar-SA'])('uses Intl digits and the Arabic marker in %s', (locale) => {
    expect(formatOrdinal(15, { locale, style: 'numeric', numberingSystem: 'arab' })).toBe('الـ ١٥')
    expect(formatOrdinal(15, { locale, style: 'numeric', numberingSystem: 'latn' })).toBe('الـ 15')
    expect(formatOrdinal(15, { locale, style: 'numeric', definite: false, gender: 'feminine' }))
      .toBe(`الـ ${new Intl.NumberFormat(locale).format(15)}`)
    expect(formatOrdinal(100, { locale, numberingSystem: 'arab' })).toBe('المئة')
    expect(formatOrdinal(101, { locale, numberingSystem: 'arab' })).toBe('الـ ١٠١')
    expect(formatOrdinal(101, { locale, numberingSystem: 'latn' })).toBe('الـ 101')
  })

  it('honours the locale digit extension unless an explicit numbering system overrides it', () => {
    const locale = 'ar-SA-u-nu-latn'
    expect(formatOrdinal(101, { locale })).toBe('الـ 101')
    expect(formatOrdinal(101, { locale, numberingSystem: 'arab' })).toBe('الـ ١٠١')
  })

  it.each([
    [1, '1st'], [2, '2nd'], [3, '3rd'], [4, '4th'], [11, '11th'],
    [12, '12th'], [13, '13th'], [21, '21st'], [102, '102nd'], [113, '113th'],
  ])('uses the English ordinal category for %d', (value, expected) => {
    expect(formatOrdinal(value)).toBe(expected)
    expect(formatOrdinal(value, { locale: 'en-GB', style: 'numeric' })).toBe(expected)
  })

  it('localizes digits independently from English suffixes', () => {
    expect(formatOrdinal(22, { locale: 'en-US', numberingSystem: 'arab' })).toBe('٢٢nd')
  })

  it.each([1, 2, 3, 15, 42])('uses invariant Persian and Hebrew markers for %d', (value) => {
    const persianDigits = new Intl.NumberFormat('fa-IR').format(value)
    expect(formatOrdinal(value, { locale: 'fa-IR' })).toBe(`${persianDigits}ام`)
    expect(formatOrdinal(value, { locale: 'fa', numberingSystem: 'latn', style: 'numeric' })).toBe(`${value}ام`)
    expect(formatOrdinal(value, { locale: 'he-IL' })).toBe(`ה־${value}`)
    expect(formatOrdinal(value, { locale: 'he', numberingSystem: 'arab', style: 'numeric' }))
      .toBe(`ה־${new Intl.NumberFormat('he', { numberingSystem: 'arab' }).format(value)}`)
    expect(formatOrdinal(value, { locale: 'iw' })).toBe(`ה־${value}`)
  })

  it.each(['fr-FR', 'hi-IN', 'ja', 'zh-Hant', 'ru'])('falls back to Intl.NumberFormat alone for %s', (locale) => {
    expect(formatOrdinal(12345, { locale })).toBe(new Intl.NumberFormat(locale).format(12345))
  })
})

describe('locale fallback', () => {
  it.each(['', 'not a locale'])('uses English digits without a suffix for %j', (locale) => {
    expect(formatOrdinal(1234, { locale })).toBe('1,234')
    expect(formatOrdinal(21, { locale, numberingSystem: 'arab' })).toBe('٢١')
  })

  it('uses the base language for digits and ordinal plural rules when a subtag is malformed', () => {
    expect(formatOrdinal(1234, { locale: 'de--DE' })).toBe('1.234')
    expect(formatOrdinal(21, { locale: 'en--GB' })).toBe('21st')
    expect(formatOrdinal(12, { locale: 'en--GB' })).toBe('12th')
    expect(formatOrdinal(15, { locale: 'fa--IR' })).toBe(formatOrdinal(15, { locale: 'fa' }))
    expect(formatOrdinal(101, { locale: 'ar--EG', numberingSystem: 'arab' })).toBe('الـ ١٠١')
  })
})

describe('invalid ordinals', () => {
  it.each(invalid)('throws TypeError for %s in development', (value) => {
    vi.stubEnv('NODE_ENV', 'development')
    expect(() => formatOrdinal(value, { locale: 'ar' })).toThrow(TypeError)
  })

  it.each(invalid)('returns an empty string for %s in production', (value) => {
    vi.stubEnv('NODE_ENV', 'production')
    expect(formatOrdinal(value, { locale: 'ar', style: 'numeric' })).toBe('')
  })
})
