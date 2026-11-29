/**
 * formatFileSize: locale-aware file sizes.
 *
 * Covers the unit names and plural forms of every unit (1, 2, 3, 11 and 100
 * bytes included) in Arabic, Persian, Hebrew and English with both digit
 * shapes, the si and iec boundaries, all three unitDisplay values, rounding,
 * bigint above Number.MAX_SAFE_INTEGER, zero and negative values, the
 * development/production contract for invalid input, and the formatter cache.
 *
 * The expected strings are CLDR 48 data, as shipped with the current Node 20
 * and 22 releases and with the Chromium the browser tests run in.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatFileSize, transliterateDigits } from '../src'
import type { FileSizeStandard, FormatFileSizeOptions } from '../src'
import { FILESIZE_CACHE_LIMIT, filesizeCacheStats, resetFileSizeCache } from '../src/filesize'

const SI_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const
const IEC_NAMES = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'] as const
const COUNTS = [1, 2, 3, 11, 100] as const

/** The Arabic long names are the same counted noun for every count in CLDR 48. */
const ARABIC_NAMES = ['بايت', 'كيلوبايت', 'ميغابايت', 'غيغابايت', 'تيرابايت', 'بيتابايت'] as const
const PERSIAN_NAMES = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت', 'ترابایت', 'پتابایت'] as const
const HEBREW_NAMES = ['בייט', 'קילו-בייט', 'מגה-בייט', 'ג׳יגה-בייט', 'טרה-בייט', 'פטה-בייט'] as const
const ENGLISH_NAMES = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const

const ARABIC_INDIC_DIGIT = /[\u0660-\u0669]/
const WESTERN_DIGIT = /\d/

/** An IEC result: the locale's number, then the Latin name inside LRI ... PDI. */
function iec(count: string, name: string): string {
  return `${count} \u2066${name}\u2069`
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  resetFileSizeCache()
})

describe('formatFileSize si units and plural forms', () => {
  describe.each(['ar', 'ar-EG', 'ar-SA'])('%s', (locale) => {
    it.each(SI_UNITS)('writes %s with Western digits, the number kept for every count', (unit) => {
      const at = SI_UNITS.indexOf(unit)
      const options: FormatFileSizeOptions = { locale, numberingSystem: 'latn' }
      const actual = COUNTS.map(count => formatFileSize(count * 1000 ** at, options))
      expect(actual).toEqual(COUNTS.map(count => `${count} ${ARABIC_NAMES[at]}`))
      for (const text of actual) expect(text).not.toMatch(ARABIC_INDIC_DIGIT)
    })

    it.each(SI_UNITS)('writes %s with Arabic-Indic digits', (unit) => {
      const at = SI_UNITS.indexOf(unit)
      const options: FormatFileSizeOptions = { locale, numberingSystem: 'arab' }
      const actual = COUNTS.map(count => formatFileSize(count * 1000 ** at, options))
      expect(actual).toEqual(COUNTS.map(count => transliterateDigits(`${count} ${ARABIC_NAMES[at]}`, 'arab')))
      for (const text of actual) expect(text).not.toMatch(WESTERN_DIGIT)
    })
  })

  it('checks 1, 2, 3, 11 and 100 bytes in ar explicitly', () => {
    const bytes = (count: number) => formatFileSize(count, { locale: 'ar', numberingSystem: 'latn' })
    expect(bytes(1)).toBe('1 بايت')
    expect(bytes(2)).toBe('2 بايت')
    expect(bytes(3)).toBe('3 بايت')
    expect(bytes(11)).toBe('11 بايت')
    expect(bytes(100)).toBe('100 بايت')
    const indic = (count: number) => formatFileSize(count, { locale: 'ar-EG', numberingSystem: 'arab' })
    expect(indic(1)).toBe('١ بايت')
    expect(indic(2)).toBe('٢ بايت')
    expect(indic(3)).toBe('٣ بايت')
    expect(indic(11)).toBe('١١ بايت')
    expect(indic(100)).toBe('١٠٠ بايت')
  })

  it.each(SI_UNITS)('writes %s in Persian with Persian digits', (unit) => {
    const at = SI_UNITS.indexOf(unit)
    expect(COUNTS.map(count => formatFileSize(count * 1000 ** at, { locale: 'fa' })))
      .toEqual(COUNTS.map(count => transliterateDigits(`${count} ${PERSIAN_NAMES[at]}`, 'arabext')))
  })

  it.each(SI_UNITS)('writes %s in Persian with Western digits on request', (unit) => {
    const at = SI_UNITS.indexOf(unit)
    expect(COUNTS.map(count => formatFileSize(count * 1000 ** at, { locale: 'fa', numberingSystem: 'latn' })))
      .toEqual(COUNTS.map(count => `${count} ${PERSIAN_NAMES[at]}`))
  })

  it.each(SI_UNITS)('writes %s in Hebrew', (unit) => {
    const at = SI_UNITS.indexOf(unit)
    expect(COUNTS.map(count => formatFileSize(count * 1000 ** at, { locale: 'he' })))
      .toEqual(COUNTS.map(count => `${count} ${HEBREW_NAMES[at]}`))
  })

  it.each(SI_UNITS)('writes %s in English, singular for one', (unit) => {
    const at = SI_UNITS.indexOf(unit)
    expect(COUNTS.map(count => formatFileSize(count * 1000 ** at, { locale: 'en' })))
      .toEqual(COUNTS.map(count => `${count} ${ENGLISH_NAMES[at]}${count === 1 ? '' : 's'}`))
    expect(COUNTS.map(count => formatFileSize(count * 1000 ** at)))
      .toEqual(COUNTS.map(count => `${count} ${ENGLISH_NAMES[at]}${count === 1 ? '' : 's'}`))
  })

  it.each(['short', 'long', 'narrow'] as const)('formats every unit like Intl.NumberFormat in %s unitDisplay', (unitDisplay) => {
    for (const [locale, numberingSystem] of [['ar', 'latn'], ['ar-EG', 'arab'], ['ar-SA', 'arab'], ['fa', 'arabext'], ['he', 'latn'], ['en', 'latn']] as const) {
      for (const unit of SI_UNITS) {
        const at = SI_UNITS.indexOf(unit)
        const reference = new Intl.NumberFormat(`${locale}-u-nu-${numberingSystem}`, {
          style: 'unit',
          unit,
          unitDisplay,
          maximumFractionDigits: at === 0 ? 0 : 1,
        })
        for (const count of COUNTS) {
          expect(formatFileSize(count * 1000 ** at, { locale, numberingSystem, unitDisplay })).toBe(reference.format(count))
        }
        expect(formatFileSize(1.5 * 1000 ** at, { locale, numberingSystem, unitDisplay })).toBe(reference.format(1.5))
      }
    }
  })

  it('writes the short and narrow names Arabic and English have', () => {
    const ar: FormatFileSizeOptions = { locale: 'ar', numberingSystem: 'latn' }
    expect(formatFileSize(512, { ...ar, unitDisplay: 'short' })).toBe('512 بايت')
    expect(formatFileSize(512, { ...ar, unitDisplay: 'narrow' })).toBe('512 ب')
    expect(formatFileSize(240_000, { ...ar, unitDisplay: 'short' })).toBe('240 كيلوبايت')
    expect(formatFileSize(240_000, { ...ar, unitDisplay: 'narrow' })).toBe('240 ك.ب')
    expect(formatFileSize(1_500_000, { ...ar, unitDisplay: 'short' })).toBe('1.5 م.ب')
    expect(formatFileSize(1_500_000, { ...ar, unitDisplay: 'narrow' })).toBe('1.5 م.ب')
    expect(formatFileSize(3e9, { ...ar, unitDisplay: 'short' })).toBe('3 غ.ب')
    expect(formatFileSize(3e9, { ...ar, unitDisplay: 'narrow' })).toBe('3 غ.ب')
    expect(formatFileSize(1.5e12, { ...ar, unitDisplay: 'short' })).toBe('1.5 تيرابايت')
    expect(formatFileSize(1.5e12, { ...ar, unitDisplay: 'narrow' })).toBe('1.5 ت.ب')
    expect(formatFileSize(1.5e15, { ...ar, unitDisplay: 'short' })).toBe('1.5 بيتابايت')
    expect(formatFileSize(1.5e15, { ...ar, unitDisplay: 'narrow' })).toBe('1.5 بيتابايت')
    expect(formatFileSize(512, { unitDisplay: 'short' })).toBe('512 byte')
    expect(formatFileSize(512, { unitDisplay: 'narrow' })).toBe('512B')
    expect(formatFileSize(1_500_000, { unitDisplay: 'short' })).toBe('1.5 MB')
    expect(formatFileSize(1_500_000, { unitDisplay: 'narrow' })).toBe('1.5MB')
  })
})

describe('formatFileSize unit boundaries', () => {
  it('keeps 999 bytes in bytes and moves to kilobytes at 1000', () => {
    expect(formatFileSize(999)).toBe('999 bytes')
    expect(formatFileSize(1000)).toBe('1 kilobyte')
    expect(formatFileSize(1500)).toBe('1.5 kilobytes')
    expect(formatFileSize(999, { locale: 'ar', numberingSystem: 'latn' })).toBe('999 بايت')
    expect(formatFileSize(1000, { locale: 'ar', numberingSystem: 'latn' })).toBe('1 كيلوبايت')
    expect(formatFileSize(1500, { locale: 'ar', numberingSystem: 'latn' })).toBe('1.5 كيلوبايت')
    expect(formatFileSize(1000, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('١ كيلوبايت')
    expect(formatFileSize(1000, { locale: 'ar-SA', numberingSystem: 'arab' })).toBe('١ كيلوبايت')
  })

  it.each([1, 2, 3, 4, 5])('crosses the si boundary into unit %i at a power of 1000', (at) => {
    const power = 1000 ** at
    // transliterateDigits converts digits only; Intl writes ٫ and ٬.
    const arab = (text: string) => transliterateDigits(text, 'arab').replace('.', '\u066B').replace(',', '\u066C')
    expect(formatFileSize(power)).toBe(`1 ${ENGLISH_NAMES[at]}`)
    expect(formatFileSize(1.5 * power)).toBe(`1.5 ${ENGLISH_NAMES[at]}s`)
    expect(formatFileSize(power, { locale: 'ar', numberingSystem: 'latn' })).toBe(`1 ${ARABIC_NAMES[at]}`)
    expect(formatFileSize(1.5 * power, { locale: 'ar', numberingSystem: 'latn' })).toBe(`1.5 ${ARABIC_NAMES[at]}`)
    expect(formatFileSize(power, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe(arab(`1 ${ARABIC_NAMES[at]}`))
    expect(formatFileSize(1.5 * power, { locale: 'ar-SA', numberingSystem: 'arab' })).toBe(arab(`1.5 ${ARABIC_NAMES[at]}`))
    // Just below the boundary: 999 bytes stays bytes; the rest round up to
    // the next unit's size and are carried into it (999,999 is 1 megabyte).
    const below = at === 1 ? '999 bytes' : `1 ${ENGLISH_NAMES[at]}`
    const belowAr = at === 1 ? '999 بايت' : `1 ${ARABIC_NAMES[at]}`
    expect(formatFileSize(power - 1)).toBe(below)
    expect(formatFileSize(power - 1, { locale: 'ar', numberingSystem: 'latn' })).toBe(belowAr)
    expect(formatFileSize(power - 1, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe(arab(belowAr))
  })

  it('keeps values above a petabyte in petabytes', () => {
    expect(formatFileSize(1e18)).toBe('1,000 petabytes')
    expect(formatFileSize(1e18, { locale: 'ar', numberingSystem: 'latn' })).toBe('1,000 بيتابايت')
  })

  it('keeps 1023 bytes in bytes and moves to KiB at 1024 with iec', () => {
    expect(formatFileSize(1023, { standard: 'iec' })).toBe(iec('1,023', 'B'))
    expect(formatFileSize(1024, { standard: 'iec' })).toBe(iec('1', 'KiB'))
    expect(formatFileSize(1536, { standard: 'iec' })).toBe(iec('1.5', 'KiB'))
    expect(formatFileSize(1023, { locale: 'ar', numberingSystem: 'latn', standard: 'iec' })).toBe(iec('1,023', 'B'))
    expect(formatFileSize(1024, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' })).toBe(iec('١', 'KiB'))
  })

  it.each([1, 2, 3, 4, 5])('crosses the iec boundary into unit %i at a power of 1024', (at) => {
    const power = 1024 ** at
    const options: FormatFileSizeOptions = { standard: 'iec' }
    expect(formatFileSize(power, options)).toBe(iec('1', IEC_NAMES[at]!))
    expect(formatFileSize(1.5 * power, options)).toBe(iec('1.5', IEC_NAMES[at]!))
    expect(formatFileSize(power, { ...options, locale: 'ar', numberingSystem: 'latn' })).toBe(iec('1', IEC_NAMES[at]!))
    expect(formatFileSize(1.5 * power, { ...options, locale: 'ar-EG', numberingSystem: 'arab' })).toBe(iec('١٫٥', IEC_NAMES[at]!))
    expect(formatFileSize(power - 1, options)).toBe(at === 1 ? iec('1,023', 'B') : iec('1', IEC_NAMES[at]!))
  })

  it('keeps values above a pebibyte in PiB', () => {
    expect(formatFileSize(1024 ** 6, { standard: 'iec' })).toBe(iec('1,024', 'PiB'))
  })

  it('formats the number with the locale and keeps the IEC name Latin in every locale', () => {
    for (const [locale, numberingSystem] of [['ar', 'latn'], ['ar-EG', 'arab'], ['ar-SA', 'arab'], ['fa', 'arabext'], ['he', 'latn'], ['en', 'latn']] as const) {
      for (const at of [1, 2, 3, 4, 5]) {
        const reference = new Intl.NumberFormat(`${locale}-u-nu-${numberingSystem}`, { maximumFractionDigits: 1 })
        expect(formatFileSize(1.5 * 1024 ** at, { locale, numberingSystem, standard: 'iec' }))
          .toBe(iec(reference.format(1.5), IEC_NAMES[at]!))
      }
    }
    expect(formatFileSize(1_572_864, { locale: 'fa', standard: 'iec' })).toBe(iec('۱٫۵', 'MiB'))
    expect(formatFileSize(1_572_864, { locale: 'he', standard: 'iec' })).toBe(iec('1.5', 'MiB'))
  })

  it('ignores unitDisplay for iec: the names are fixed symbols', () => {
    for (const unitDisplay of ['short', 'long', 'narrow'] as const) {
      expect(formatFileSize(1536, { standard: 'iec', unitDisplay })).toBe(iec('1.5', 'KiB'))
      expect(formatFileSize(1_572_864, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec', unitDisplay }))
        .toBe(iec('١٫٥', 'MiB'))
    }
  })
})

describe('formatFileSize rounding', () => {
  it('rounds to one fraction digit by default, half away from zero', () => {
    expect(formatFileSize(1_234_567)).toBe('1.2 megabytes')
    expect(formatFileSize(1_250_000)).toBe('1.3 megabytes')
    expect(formatFileSize(-1_250_000)).toBe('-1.3 megabytes')
    expect(formatFileSize(1_234_567, { locale: 'ar', numberingSystem: 'latn' })).toBe('1.2 ميغابايت')
    expect(formatFileSize(1_234_567, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('١٫٢ ميغابايت')
  })

  it('rounds bytes to whole numbers by default', () => {
    expect(formatFileSize(512.6)).toBe('513 bytes')
    expect(formatFileSize(512.4)).toBe('512 bytes')
    expect(formatFileSize(0.5)).toBe('1 byte')
  })

  it('honours maximumFractionDigits for every unit, bytes included', () => {
    expect(formatFileSize(1_234_567, { maximumFractionDigits: 0 })).toBe('1 megabyte')
    expect(formatFileSize(1_500_000, { maximumFractionDigits: 0 })).toBe('2 megabytes')
    expect(formatFileSize(1_234_567, { maximumFractionDigits: 2 })).toBe('1.23 megabytes')
    expect(formatFileSize(1_234_567, { maximumFractionDigits: 3 })).toBe('1.235 megabytes')
    expect(formatFileSize(1.25, { maximumFractionDigits: 2 })).toBe('1.25 bytes')
    expect(formatFileSize(1536, { standard: 'iec', maximumFractionDigits: 0 })).toBe(iec('2', 'KiB'))
    expect(formatFileSize(1_234_567, { locale: 'ar', numberingSystem: 'latn', maximumFractionDigits: 0 })).toBe('1 ميغابايت')
  })

  it('carries a rounded value that reaches the next unit, never writing 1,000 kB', () => {
    expect(formatFileSize(999_999)).toBe('1 megabyte')
    expect(formatFileSize(999_999, { maximumFractionDigits: 0 })).toBe('1 megabyte')
    expect(formatFileSize(999_999, { locale: 'ar', numberingSystem: 'latn' })).toBe('1 ميغابايت')
    expect(formatFileSize(999_999, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('١ ميغابايت')
    expect(formatFileSize(1_048_575, { standard: 'iec' })).toBe(iec('1', 'MiB'))
    expect(formatFileSize(999_999_999)).toBe('1 gigabyte')
    expect(formatFileSize(999_999_999_999)).toBe('1 terabyte')
  })
})

describe('formatFileSize rounding carry at the unit boundaries', () => {
  const ar: FormatFileSizeOptions = { locale: 'ar', numberingSystem: 'latn' }
  const arIec: FormatFileSizeOptions = { ...ar, standard: 'iec' }

  it.each([
    [999, '999 bytes', '999 بايت', iec('999', 'B'), iec('999', 'B')],
    [999_949, '999.9 kilobytes', '999.9 كيلوبايت', iec('976.5', 'KiB'), iec('976.5', 'KiB')],
    [999_950, '1 megabyte', '1 ميغابايت', iec('976.5', 'KiB'), iec('976.5', 'KiB')],
    [999_999, '1 megabyte', '1 ميغابايت', iec('976.6', 'KiB'), iec('976.6', 'KiB')],
    [1023, '1 kilobyte', '1 كيلوبايت', iec('1,023', 'B'), iec('1,023', 'B')],
    [1_048_575, '1 megabyte', '1 ميغابايت', iec('1', 'MiB'), iec('1', 'MiB')],
    [1e15 - 1, '1 petabyte', '1 بيتابايت', iec('909.5', 'TiB'), iec('909.5', 'TiB')],
  ] as const)('carries %i bytes correctly in both standards, ar and en', (bytes, siEn, siAr, iecEn, iecAr) => {
    expect(formatFileSize(bytes)).toBe(siEn)
    expect(formatFileSize(bytes, ar)).toBe(siAr)
    expect(formatFileSize(bytes, { standard: 'iec' })).toBe(iecEn)
    expect(formatFileSize(bytes, arIec)).toBe(iecAr)
  })

  it('carries for every maximumFractionDigits, 0 included', () => {
    expect(formatFileSize(999_499, { maximumFractionDigits: 0 })).toBe('999 kilobytes')
    expect(formatFileSize(999_949, { maximumFractionDigits: 0 })).toBe('1 megabyte')
    expect(formatFileSize(999_950, { maximumFractionDigits: 0 })).toBe('1 megabyte')
    expect(formatFileSize(1_048_575, { standard: 'iec', maximumFractionDigits: 0 })).toBe(iec('1', 'MiB'))
    expect(formatFileSize(999_949, { maximumFractionDigits: 2 })).toBe('999.95 kilobytes')
    expect(formatFileSize(999_950, { maximumFractionDigits: 2 })).toBe('999.95 kilobytes')
    expect(formatFileSize(999_999, { maximumFractionDigits: 2 })).toBe('1 megabyte')
    // At three digits the rounded value is 999.999, below the step: no carry.
    expect(formatFileSize(999_999, { maximumFractionDigits: 3 })).toBe('999.999 kilobytes')
    expect(formatFileSize(999_949, { maximumFractionDigits: 3 })).toBe('999.949 kilobytes')
  })

  it('carries negative values with the locale sign kept in front', () => {
    expect(formatFileSize(-999_950)).toBe('-1 megabyte')
    expect(formatFileSize(-999_999)).toBe('-1 megabyte')
    expect(formatFileSize(-999_950, ar)).toBe('\u200E-1 ميغابايت')
    expect(formatFileSize(-999_999, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('\u061C-١ ميغابايت')
    expect(formatFileSize(-1_048_575, { standard: 'iec' })).toBe(iec('-1', 'MiB'))
    expect(formatFileSize(-1_048_575, arIec)).toBe(iec('\u200E-1', 'MiB'))
    expect(formatFileSize(-(1e15 - 1))).toBe('-1 petabyte')
  })

  it('carries bigint values exactly', () => {
    expect(formatFileSize(BigInt(999_950))).toBe('1 megabyte')
    expect(formatFileSize(BigInt(999_999))).toBe('1 megabyte')
    expect(formatFileSize(BigInt(1000) ** BigInt(5) - BigInt(1))).toBe('1 petabyte')
    expect(formatFileSize(BigInt(1024) ** BigInt(5) - BigInt(1), { standard: 'iec' })).toBe(iec('1', 'PiB'))
    expect(formatFileSize(BigInt(1024) ** BigInt(5) - BigInt(1))).toBe('1.1 petabytes')
    expect(formatFileSize(-BigInt(1_048_575), { standard: 'iec' })).toBe(iec('-1', 'MiB'))
    expect(formatFileSize(BigInt(999_950), ar)).toBe('1 ميغابايت')
  })

  it('keeps the value at the largest unit instead of carrying past it', () => {
    expect(formatFileSize(999_950_000_000_000_000)).toBe('1,000 petabytes')
    expect(formatFileSize(999_950_000_000_000_000, ar)).toBe('1,000 بيتابايت')
    expect(formatFileSize(1024 ** 6 - 1, { standard: 'iec' })).toBe(iec('1,024', 'PiB'))
    expect(formatFileSize(BigInt(1024) ** BigInt(6) - BigInt(1), { standard: 'iec' })).toBe(iec('1,024', 'PiB'))
  })

  it('carries a rounded byte count into kilobytes', () => {
    expect(formatFileSize(999.5)).toBe('1 kilobyte')
    expect(formatFileSize(999.4)).toBe('999 bytes')
    expect(formatFileSize(1023.5, { standard: 'iec' })).toBe(iec('1', 'KiB'))
  })
})

describe('formatFileSize bigint', () => {
  it('keeps the exact value above Number.MAX_SAFE_INTEGER', () => {
    expect(formatFileSize(BigInt(2) ** BigInt(60))).toBe('1,152.9 petabytes')
    expect(formatFileSize(BigInt(2) ** BigInt(60), { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('١٬١٥٢٫٩ بيتابايت')
    expect(formatFileSize(BigInt(2) ** BigInt(60), { standard: 'iec' })).toBe(iec('1,024', 'PiB'))
    expect(formatFileSize(BigInt(2) ** BigInt(60), { locale: 'ar', numberingSystem: 'latn', standard: 'iec' })).toBe(iec('1,024', 'PiB'))
    expect(formatFileSize(BigInt('1234567890123456789'))).toBe('1,234.6 petabytes')
    expect(formatFileSize(BigInt('9007199254740993'))).toBe('9 petabytes')
  })

  it('scales small bigints like numbers', () => {
    expect(formatFileSize(BigInt(0))).toBe('0 bytes')
    expect(formatFileSize(BigInt(0), { standard: 'iec' })).toBe(iec('0', 'B'))
    expect(formatFileSize(BigInt(999))).toBe('999 bytes')
    expect(formatFileSize(BigInt(1000))).toBe('1 kilobyte')
    expect(formatFileSize(BigInt(1024), { standard: 'iec' })).toBe(iec('1', 'KiB'))
    expect(formatFileSize(BigInt(1536), { standard: 'iec' })).toBe(iec('1.5', 'KiB'))
    expect(formatFileSize(BigInt(1500), { locale: 'ar', numberingSystem: 'latn' })).toBe('1.5 كيلوبايت')
  })

  it('keeps the sign of a negative bigint', () => {
    expect(formatFileSize(-BigInt(1_500_000))).toBe('-1.5 megabytes')
    expect(formatFileSize(-BigInt(1_572_864), { standard: 'iec' })).toBe(iec('-1.5', 'MiB'))
    expect(formatFileSize(-BigInt(1_572_864), { locale: 'ar', numberingSystem: 'latn', standard: 'iec' })).toBe(iec('\u200E-1.5', 'MiB'))
  })
})

describe('formatFileSize zero and negative values', () => {
  it('writes zero in bytes, in the digits of the locale', () => {
    expect(formatFileSize(0)).toBe('0 bytes')
    expect(formatFileSize(0, { locale: 'ar', numberingSystem: 'latn' })).toBe('0 بايت')
    expect(formatFileSize(0, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('٠ بايت')
    expect(formatFileSize(0, { locale: 'fa' })).toBe('۰ بایت')
    expect(formatFileSize(0, { locale: 'he' })).toBe('0 בייט')
    expect(formatFileSize(0, { standard: 'iec' })).toBe(iec('0', 'B'))
    expect(formatFileSize(0, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' })).toBe(iec('٠', 'B'))
  })

  it('never writes a sign on zero, -0 included', () => {
    expect(formatFileSize(-0)).toBe('0 bytes')
    expect(formatFileSize(-0, { locale: 'ar', numberingSystem: 'latn' })).toBe('0 بايت')
    expect(formatFileSize(-0, { standard: 'iec' })).toBe(iec('0', 'B'))
  })

  it('keeps the locale minus sign and its bidi mark in front of the number', () => {
    expect(formatFileSize(-1_500_000)).toBe('-1.5 megabytes')
    expect(formatFileSize(-1_500_000, { locale: 'ar', numberingSystem: 'latn' })).toBe('\u200E-1.5 ميغابايت')
    expect(formatFileSize(-1_500_000, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('\u061C-١٫٥ ميغابايت')
    expect(formatFileSize(-1_500_000, { locale: 'ar-SA', numberingSystem: 'arab' })).toBe('\u061C-١٫٥ ميغابايت')
    expect(formatFileSize(-1_500_000, { locale: 'fa' })).toBe('\u200E\u2212۱٫۵ مگابایت')
    expect(formatFileSize(-1_500_000, { locale: 'he' })).toBe('\u200E-1.5 מגה-בייט')
    expect(formatFileSize(-512, { locale: 'ar', numberingSystem: 'latn' })).toBe('\u200E-512 بايت')
  })

  it('keeps the sign in front of an isolated IEC name', () => {
    expect(formatFileSize(-1_572_864, { locale: 'ar', numberingSystem: 'latn', standard: 'iec' })).toBe(iec('\u200E-1.5', 'MiB'))
    expect(formatFileSize(-1_572_864, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' })).toBe(iec('\u061C-١٫٥', 'MiB'))
    expect(formatFileSize(-1_572_864, { locale: 'fa', standard: 'iec' })).toBe(iec('\u200E\u2212۱٫۵', 'MiB'))
  })
})

describe('formatFileSize locales and numbering systems', () => {
  it('accepts an underscore tag and falls back from a malformed tag to its language, then to English', () => {
    expect(formatFileSize(1500, { locale: 'ar_EG', numberingSystem: 'arab' })).toBe('١٫٥ كيلوبايت')
    expect(formatFileSize(1500, { locale: 'ar-!!', numberingSystem: 'latn' })).toBe('1.5 كيلوبايت')
    expect(formatFileSize(1500, { locale: '!!' })).toBe('1.5 kilobytes')
  })

  it('falls back to Western digits for an unknown numbering system', () => {
    expect(formatFileSize(1500, { locale: 'ar-EG', numberingSystem: 'bogus' })).toBe('1.5 كيلوبايت')
    expect(formatFileSize(1500, { locale: 'ar', numberingSystem: 'arabext' })).toBe('۱٫۵ كيلوبايت')
  })

  it('lets a -u-nu- extension in the tag win over the option', () => {
    expect(formatFileSize(1500, { locale: 'ar-EG-u-nu-arab', numberingSystem: 'latn' })).toBe('١٫٥ كيلوبايت')
  })

  it('follows the digits of the locale when no numbering system is given', () => {
    for (const locale of ['ar', 'ar-EG', 'ar-SA', 'fa', 'he', 'en']) {
      const reference = new Intl.NumberFormat(locale, { style: 'unit', unit: 'megabyte', unitDisplay: 'long', maximumFractionDigits: 1 })
      expect(formatFileSize(1_500_000, { locale })).toBe(reference.format(1.5))
    }
  })

  it('groups large numbers the way the locale does', () => {
    expect(formatFileSize(1e18, { locale: 'ar-EG', numberingSystem: 'arab' })).toBe('١٬٠٠٠ بيتابايت')
    expect(formatFileSize(1e18, { locale: 'de' })).toBe('1.000 Petabyte')
  })
})

describe('formatFileSize invalid input', () => {
  const invalidBytes: [string, unknown][] = [
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['-Infinity', Number.NEGATIVE_INFINITY],
    ['a numeric string', '1024'],
    ['null', null],
    ['undefined', undefined],
    ['a boolean', true],
    ['an array', [1024]],
    ['an object', { bytes: 1024 }],
  ]

  const invalidOptions: [string, object][] = [
    ['an unknown standard', { standard: 'binary' }],
    ['a null standard', { standard: null }],
    ['an unknown unitDisplay', { unitDisplay: 'wide' }],
    ['a null unitDisplay', { unitDisplay: null }],
    ['a negative maximumFractionDigits', { maximumFractionDigits: -1 }],
    ['a fractional maximumFractionDigits', { maximumFractionDigits: 1.5 }],
    ['maximumFractionDigits above 20', { maximumFractionDigits: 21 }],
    ['maximumFractionDigits NaN', { maximumFractionDigits: Number.NaN }],
    ['a string maximumFractionDigits', { maximumFractionDigits: '2' }],
    ['a locale that is not a string', { locale: 42 }],
  ]

  describe('in development', () => {
    beforeEach(() => {
      vi.stubEnv('NODE_ENV', 'development')
    })

    it.each(invalidBytes)('throws TypeError for %s', (_label, bytes) => {
      expect(() => formatFileSize(bytes as number)).toThrow(TypeError)
      expect(() => formatFileSize(bytes as number, { locale: 'ar', standard: 'iec' })).toThrow(TypeError)
    })

    it.each(invalidOptions)('throws TypeError for %s', (_label, options) => {
      expect(() => formatFileSize(1024, options as FormatFileSizeOptions)).toThrow(TypeError)
      expect(() => formatFileSize(BigInt(1024), options as FormatFileSizeOptions)).toThrow(TypeError)
    })

    it('names what is wrong', () => {
      expect(() => formatFileSize(Number.NaN)).toThrow('[vue-rtl-kit] formatFileSize: invalid bytes: NaN')
      expect(() => formatFileSize(Number.POSITIVE_INFINITY)).toThrow('invalid bytes: Infinity')
      expect(() => formatFileSize('1024' as unknown as number)).toThrow('invalid bytes: 1024')
      expect(() => formatFileSize(1, { standard: 'binary' as FileSizeStandard })).toThrow('invalid standard: binary')
      expect(() => formatFileSize(1, { unitDisplay: 'wide' as 'long' })).toThrow('invalid unitDisplay: wide')
      expect(() => formatFileSize(1, { maximumFractionDigits: 21 })).toThrow('invalid maximumFractionDigits: 21')
      expect(() => formatFileSize(1, { locale: 42 as unknown as string })).toThrow('invalid locale: 42')
    })
  })

  describe('in production', () => {
    beforeEach(() => {
      vi.stubEnv('NODE_ENV', 'production')
    })

    it.each(invalidBytes)('returns an empty string for %s', (_label, bytes) => {
      expect(formatFileSize(bytes as number)).toBe('')
      expect(formatFileSize(bytes as number, { locale: 'ar', standard: 'iec' })).toBe('')
    })

    it.each(invalidOptions)('returns an empty string for %s', (_label, options) => {
      expect(formatFileSize(1024, options as FormatFileSizeOptions)).toBe('')
      expect(formatFileSize(BigInt(1024), options as FormatFileSizeOptions)).toBe('')
    })

    it('still formats valid input', () => {
      expect(formatFileSize(1_500_000, { locale: 'ar', numberingSystem: 'latn' })).toBe('1.5 ميغابايت')
    })
  })

  it('returns an empty string where there is no process global, as in a browser build', () => {
    const run = (): string => {
      vi.stubGlobal('process', undefined)
      try {
        return formatFileSize(Number.NaN)
      }
      finally {
        vi.unstubAllGlobals()
      }
    }
    expect(run()).toBe('')
  })

  it('treats null options like no options', () => {
    expect(formatFileSize(1024, null as unknown as FormatFileSizeOptions)).toBe('1 kilobyte')
    expect(formatFileSize(1024, undefined)).toBe('1 kilobyte')
  })
})

describe('formatFileSize formatter cache', () => {
  /** Count constructions of Intl.NumberFormat while still building real ones. */
  function spyOnNumberFormat() {
    const Real = Intl.NumberFormat as new (locale?: string, options?: object) => object
    return vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (locale?: unknown, options?: unknown) {
      return new Real(locale as string, options as object)
    } as never)
  }

  it('builds each formatter once and reuses it', () => {
    const numbers = spyOnNumberFormat()
    const options: FormatFileSizeOptions = { locale: 'ar-EG', numberingSystem: 'arab' }
    formatFileSize(1_500_000, options)
    // One rounding formatter (en, latn) and one unit formatter for the locale.
    expect(numbers).toHaveBeenCalledTimes(2)
    formatFileSize(2_500_000, options)
    formatFileSize(9_900_000, options)
    expect(numbers).toHaveBeenCalledTimes(2)
    expect(filesizeCacheStats()).toEqual({ size: 2, limit: FILESIZE_CACHE_LIMIT })
  })

  it('keeps a formatter per locale, numbering system, unit and unitDisplay', () => {
    const numbers = spyOnNumberFormat()
    formatFileSize(1_500_000, { locale: 'ar' })
    formatFileSize(1_500_000, { locale: 'ar', numberingSystem: 'arab' })
    formatFileSize(1_500_000, { locale: 'ar', unitDisplay: 'short' })
    formatFileSize(1500, { locale: 'ar' })
    formatFileSize(1_500_000, { locale: 'fa' })
    // Five unit formatters plus the one shared rounding formatter.
    expect(numbers).toHaveBeenCalledTimes(6)
  })

  it('shares one number formatter across iec units', () => {
    const numbers = spyOnNumberFormat()
    const options: FormatFileSizeOptions = { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' }
    formatFileSize(1024, options)
    formatFileSize(1_048_576, options)
    formatFileSize(1_073_741_824, options)
    // The rounding formatter and the iec number formatter, both shared.
    expect(numbers).toHaveBeenCalledTimes(2)
  })

  it('never grows past its limit and evicts the least recently used formatter', () => {
    const numbers = spyOnNumberFormat()
    const locales = Array.from({ length: FILESIZE_CACHE_LIMIT }, (_, index) => `en-u-fw-${String(index).padStart(3, 'a')}`)
    formatFileSize(512, { locale: 'ar' })
    expect(filesizeCacheStats().size).toBe(2)
    for (const locale of locales) {
      formatFileSize(512, { locale })
      // Keep the Arabic formatter recently used so it survives.
      formatFileSize(512, { locale: 'ar' })
      expect(filesizeCacheStats().size).toBeLessThanOrEqual(FILESIZE_CACHE_LIMIT)
    }
    expect(filesizeCacheStats().size).toBe(FILESIZE_CACHE_LIMIT)
    const built = numbers.mock.calls.length
    formatFileSize(512, { locale: 'ar' })
    expect(numbers).toHaveBeenCalledTimes(built)
    // The first of the other locales was evicted and is built again.
    formatFileSize(512, { locale: locales[0] })
    expect(numbers).toHaveBeenCalledTimes(built + 1)
  })

  it('resets on request', () => {
    formatFileSize(512)
    expect(filesizeCacheStats().size).toBeGreaterThan(0)
    resetFileSizeCache()
    expect(filesizeCacheStats().size).toBe(0)
  })
})

/**
 * The documentation is executable: every `formatFileSize(...) // 'result'`
 * line in the guides, the API reference, the README and llms-full.txt is
 * run against the real function.
 */
describe('formatFileSize documented examples', () => {
  const DOCUMENTS = [
    'README.md',
    'site/guide/file-sizes.md',
    'site/ar/guide/file-sizes.md',
    'site/api.md',
    'site/ar/api.md',
    'site/public/llms-full.txt',
  ]
  const EXAMPLE = /^(formatFileSize\(.*\))\s*\/\/\s*('(?:[^'\\]|\\.)*')/
  const THROWS = /^(formatFileSize\(.*\))\s*\/\/\s*TypeError/

  // Vitest runs from the repository root.
  const readRepositoryFile = (path: string): Promise<string> => readFile(resolve(process.cwd(), path), 'utf8')

  interface Documented {
    results: [source: string, actual: string, expected: string][]
    throwing: [source: string, run: () => string][]
  }

  async function documented(path: string): Promise<Documented> {
    const markdown = await readRepositoryFile(path)
    const output: Documented = { results: [], throwing: [] }
    for (const [, block] of markdown.matchAll(/```ts\n([\s\S]*?)```/g)) {
      if (!block!.includes('formatFileSize(') || block!.includes('interface ')) continue
      const body = block!.split('\n').map((line) => {
        const example = EXAMPLE.exec(line)
        if (example) return `results.push([${JSON.stringify(example[1])}, ${example[1]}, ${example[2]}])`
        const throws = THROWS.exec(line)
        if (throws) return `throwing.push([${JSON.stringify(throws[1])}, () => ${throws[1]}])`
        return /^import /.test(line) ? '' : line
      }).join('\n')
      new Function('formatFileSize', 'results', 'throwing', body)(formatFileSize, output.results, output.throwing)
    }
    return output
  }

  it.each(DOCUMENTS)('%s matches the implementation', async (path) => {
    const { results } = await documented(path)
    expect(results.length).toBeGreaterThanOrEqual(path.includes('guide/') ? 30 : 6)
    for (const [source, actual, expected] of results) expect({ source, value: actual }).toEqual({ source, value: expected })
  })

  it.each(['site/guide/file-sizes.md', 'site/ar/guide/file-sizes.md'])('%s documents invalid input that throws in development and is empty in production', async (path) => {
    const { throwing } = await documented(path)
    expect(throwing).toHaveLength(5)
    for (const [source, run] of throwing) expect(run, source).toThrow(TypeError)
    vi.stubEnv('NODE_ENV', 'production')
    for (const [source, run] of throwing) expect(run(), source).toBe('')
  })

  it('keeps the Arabic guide in the same heading order with the same calls and results', async () => {
    const [english, arabic] = await Promise.all([
      readRepositoryFile('site/guide/file-sizes.md'),
      readRepositoryFile('site/ar/guide/file-sizes.md'),
    ])
    const headings = (markdown: string) => [...markdown.matchAll(/^(#{1,6})\s+/gm)].map(match => match[1]!.length)
    // Comments are translated; the code in front of them is not.
    const code = (markdown: string) => [...markdown.matchAll(/```[^\n]*\n([\s\S]*?)```/g)]
      .map(match => match[1]!.split('\n').map(line => line.replace(/(?:'(?:[^'\\]|\\.)*')?\s*(?:—|\/\/(?! ')).*$/, '').trimEnd()).join('\n'))
    expect(headings(arabic)).toEqual(headings(english))
    expect(code(arabic)).toEqual(code(english))
    // Real Arabic prose, not a placeholder or an untranslated copy.
    const prose = arabic.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '')
    expect(prose.match(/[\u0621-\u064A]/g)!.length).toBeGreaterThan(3000)
    expect(prose).not.toMatch(/TODO|lorem|placeholder/i)
  })
})