import { describe, expect, it } from 'vitest'
import { formatPlate, isSamePlate, normalizePlate } from '../src/plates'
import type { NormalizePlateOptions, PlateCountry } from '../src/plates'

const SA_PAIRS: readonly [string, string][] = [
  ['ا', 'A'],
  ['ب', 'B'],
  ['ح', 'J'],
  ['د', 'D'],
  ['ر', 'R'],
  ['س', 'S'],
  ['ص', 'X'],
  ['ط', 'T'],
  ['ع', 'E'],
  ['ق', 'G'],
  ['ك', 'K'],
  ['ل', 'L'],
  ['م', 'Z'],
  ['ن', 'N'],
  ['ه', 'H'],
  ['و', 'U'],
  ['ى', 'V'],
]

const EG_PAIRS: readonly [string, string][] = [
  ['ا', 'A'],
  ['ب', 'B'],
  ['ج', 'G'],
  ['د', 'D'],
  ['ر', 'R'],
  ['س', 'S'],
  ['ص', 'C'],
  ['ط', 'T'],
  ['ع', 'E'],
  ['ف', 'F'],
  ['ق', 'K'],
  ['ل', 'L'],
  ['م', 'M'],
  ['ن', 'N'],
  ['ه', 'H'],
  ['و', 'W'],
  ['ى', 'Y'],
]

describe('normalizePlate — Saudi Arabia (SA)', () => {
  it('defaults country to SA when options are omitted', () => {
    expect(normalizePlate('ا ب ح 1234')).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '1234',
      text: 'ا ب ح 1234',
    })
  })

  it.each(SA_PAIRS)('maps SA letter %s <-> %s both ways', (ar, la) => {
    const fromAr = normalizePlate(`${ar} 1234`)
    expect(fromAr).toEqual({
      ok: true,
      country: 'SA',
      letters: ar,
      latinLetters: la,
      digits: '1234',
      text: `${ar} 1234`,
    })

    const fromLaUpper = normalizePlate(`${la} 1234`, { country: 'SA' })
    expect(fromLaUpper).toEqual(fromAr)

    const fromLaLower = normalizePlate(`${la.toLowerCase()} 1234`, { country: 'SA' })
    expect(fromLaLower).toEqual(fromAr)
  })

  it('folds alef variants, yeh variants, and tatweel in heh', () => {
    for (const alef of ['ا', 'أ', 'إ', 'آ', 'ٱ']) {
      expect(normalizePlate(`${alef} ب ح 1234`)).toEqual({
        ok: true,
        country: 'SA',
        letters: 'ابح',
        latinLetters: 'ABJ',
        digits: '1234',
        text: 'ا ب ح 1234',
      })
    }

    for (const yeh of ['ى', 'ي', 'ی']) {
      expect(normalizePlate(`هـ و ${yeh} 42`)).toEqual({
        ok: true,
        country: 'SA',
        letters: 'هوى',
        latinLetters: 'HUV',
        digits: '42',
        text: 'ه و ى 42',
      })
    }
  })

  it('folds ASCII, Arabic-Indic, and Persian digits', () => {
    expect(normalizePlate('ابح ٠١٢٣')).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '0123',
      text: 'ا ب ح 0123',
    })
    expect(normalizePlate('ابح ٤٥٦٧')).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '4567',
      text: 'ا ب ح 4567',
    })
    expect(normalizePlate('ابح ٨٩')).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '89',
      text: 'ا ب ح 89',
    })
    expect(normalizePlate('ABJ ۰۱۲۳')).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '0123',
      text: 'ا ب ح 0123',
    })
    expect(normalizePlate('ABJ ۴۵۶۷')).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '4567',
      text: 'ا ب ح 4567',
    })
    expect(normalizePlate('ABJ ۸۹')).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '89',
      text: 'ا ب ح 89',
    })
    expect(normalizePlate('ا ب ح ١2۳4')).toEqual({
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '1234',
      text: 'ا ب ح 1234',
    })
  })

  it('accepts either group order, spaces, dashes, ZWNJ, and bidi marks', () => {
    const expected = {
      ok: true,
      country: 'SA',
      letters: 'ابح',
      latinLetters: 'ABJ',
      digits: '1234',
      text: 'ا ب ح 1234',
    } as const

    const spellings = [
      'ابح1234',
      '1234ابح',
      'ا ب ح 1234',
      '1234 ا ب ح',
      'ا-ب-ح-1234',
      '1 2 3 4 — A B J',
      'A B J – 1 2 3 4',
      'a-b-j − ١٢٣٤',
      '\u2067ا\u200Cب\u200Cح \u2066١٢٣٤\u2069\u2069',
      '\u200F\u20661234 ABJ\u2069\u200E',
      '  \t \u00A0 1234   abj  ',
    ]

    for (const raw of spellings) {
      expect(normalizePlate(raw), raw).toEqual(expected)
    }
  })

  it('accepts 1 to 4 digits and 1 to 3 letters', () => {
    expect(normalizePlate('ا 1')).toMatchObject({ ok: true, letters: 'ا', latinLetters: 'A', digits: '1' })
    expect(normalizePlate('ا ب 12')).toMatchObject({ ok: true, letters: 'اب', latinLetters: 'AB', digits: '12' })
    expect(normalizePlate('ا ب ح 123')).toMatchObject({ ok: true, letters: 'ابح', latinLetters: 'ABJ', digits: '123' })
    expect(normalizePlate('ا ب ح 1234')).toMatchObject({ ok: true, letters: 'ابح', latinLetters: 'ABJ', digits: '1234' })
  })

  it('rejects Arabic and Latin letters outside the official 17-letter SA set', () => {
    const invalidArabic = ['ت', 'ث', 'ج', 'خ', 'ذ', 'ز', 'ش', 'ض', 'ظ', 'غ', 'ف', 'ة']
    for (const ch of invalidArabic) {
      expect(normalizePlate(`${ch} 1234`), ch).toEqual({ ok: false, error: 'invalid-letter' })
    }

    const invalidLatin = ['C', 'F', 'I', 'M', 'O', 'P', 'Q', 'W', 'Y']
    for (const ch of invalidLatin) {
      expect(normalizePlate(`${ch} 1234`), ch).toEqual({ ok: false, error: 'invalid-letter' })
      expect(normalizePlate(`${ch.toLowerCase()} 1234`), ch.toLowerCase()).toEqual({ ok: false, error: 'invalid-letter' })
    }
  })

  it('returns stable error codes for invalid lengths, missing groups, format, characters, and never throws', () => {
    expect(normalizePlate('')).toEqual({ ok: false, error: 'empty' })
    expect(normalizePlate('   --- \u2066\u2069  ')).toEqual({ ok: false, error: 'empty' })
    expect(normalizePlate(null as unknown as string)).toEqual({ ok: false, error: 'empty' })
    expect(normalizePlate(undefined as unknown as string)).toEqual({ ok: false, error: 'empty' })

    expect(normalizePlate('ا ب ح')).toEqual({ ok: false, error: 'missing-digits' })
    expect(normalizePlate('1234')).toEqual({ ok: false, error: 'missing-letters' })
    expect(normalizePlate('ا ب ح 12345')).toEqual({ ok: false, error: 'digits-length' })
    expect(normalizePlate('ا ب ح د 1234')).toEqual({ ok: false, error: 'letters-length' })
    expect(normalizePlate('12 AB 34')).toEqual({ ok: false, error: 'invalid-format' })
    expect(normalizePlate('A 12 B')).toEqual({ ok: false, error: 'invalid-format' })
    expect(normalizePlate('ABJ@1234')).toEqual({ ok: false, error: 'invalid-character' })
    expect(normalizePlate('ABJ 1234!')).toEqual({ ok: false, error: 'invalid-character' })
    expect(normalizePlate('ABJ 1234', { country: 'XX' as PlateCountry })).toEqual({
      ok: false,
      error: 'unsupported-country',
    })
  })
})

describe('normalizePlate — Egypt (EG)', () => {
  const eg: NormalizePlateOptions = { country: 'EG' }

  it.each(EG_PAIRS)('maps EG letter %s <-> %s both ways', (ar, la) => {
    const fromAr = normalizePlate(`${ar} ١٢٣`, eg)
    expect(fromAr).toEqual({
      ok: true,
      country: 'EG',
      letters: ar,
      latinLetters: la,
      digits: '123',
      text: `${ar} 123`,
    })
    expect(normalizePlate(`${la} 123`, eg)).toEqual(fromAr)
  })

  it('accepts Cairo (3 letters + 3 digits), Giza (2 letters + 4 digits), and governorate (3 letters + 4 digits) plates', () => {
    expect(normalizePlate('أ ب ج ١٢٣', eg)).toEqual({
      ok: true,
      country: 'EG',
      letters: 'ابج',
      latinLetters: 'ABG',
      digits: '123',
      text: 'ا ب ج 123',
    })
    expect(normalizePlate('٤٥٦٧ س ن', eg)).toEqual({
      ok: true,
      country: 'EG',
      letters: 'سن',
      latinLetters: 'SN',
      digits: '4567',
      text: 'س ن 4567',
    })
    expect(normalizePlate('ق ف هـ - 9876', eg)).toEqual({
      ok: true,
      country: 'EG',
      letters: 'قفه',
      latinLetters: 'KFH',
      digits: '9876',
      text: 'ق ف ه 9876',
    })
    expect(normalizePlate('ط ي 1', eg)).toEqual({
      ok: true,
      country: 'EG',
      letters: 'طى',
      latinLetters: 'TY',
      digits: '1',
      text: 'ط ى 1',
    })
  })

  it('rejects SA-only letters (ح, ك, J, X, Z, U, V) and non-EG letters in EG mode', () => {
    for (const ch of ['ح', 'ك', 'ت', 'ث', 'خ', 'ذ', 'ز', 'ش', 'ض', 'ظ', 'غ', 'ة']) {
      expect(normalizePlate(`${ch} 123`, eg), ch).toEqual({ ok: false, error: 'invalid-letter' })
    }
    for (const ch of ['I', 'J', 'O', 'P', 'Q', 'U', 'V', 'X', 'Z']) {
      expect(normalizePlate(`${ch} 123`, eg), ch).toEqual({ ok: false, error: 'invalid-letter' })
    }
    expect(normalizePlate('أ ب ج د 123', eg)).toEqual({ ok: false, error: 'letters-length' })
    expect(normalizePlate('أ ب ج 12345', eg)).toEqual({ ok: false, error: 'digits-length' })
  })
})

describe('isSamePlate', () => {
  it('matches the same SA plate across scripts, digit systems, spacing, dashes, bidi marks, and group order', () => {
    expect(isSamePlate('ا ب ح ١٢٣٤', '1234 ABJ')).toBe(true)
    expect(isSamePlate('أ ب ح - ١٢٣٤', 'abj 1234')).toBe(true)
    expect(isSamePlate('۱۲۳۴ ا ب ی', 'ABV 1234')).toBe(true)
    expect(isSamePlate('\u2067هـ و ى ٠٠٧\u2069', '007 HUV')).toBe(true)
    expect(isSamePlate(normalizePlate('ا ب ح 1234'), '1234 ABJ')).toBe(true)
  })

  it('matches EG plates across Arabic variants, Latin equivalents, digits, and order', () => {
    expect(isSamePlate('أ ب ج ١٢٣', '123 ABG', { country: 'EG' })).toBe(true)
    expect(isSamePlate('ا ب ج 123', '١٢٣ أ ب ج', { country: 'EG' })).toBe(true)
    expect(isSamePlate('ف ق ي 4567', '4567 FKY', { country: 'EG' })).toBe(true)
  })

  it('returns false for different plates, different countries, or any invalid plate', () => {
    expect(isSamePlate('ا ب ح 1234', 'ا ب ح 1235')).toBe(false)
    expect(isSamePlate('ا ب ح 1234', 'ح ب ا 1234')).toBe(false)
    expect(isSamePlate('invalid', 'invalid')).toBe(false)
    expect(isSamePlate('', '')).toBe(false)
    expect(isSamePlate(normalizePlate('ا ب د 123', { country: 'SA' }), normalizePlate('ا ب د 123', { country: 'EG' }))).toBe(false)
    expect(isSamePlate(normalizePlate('ا ب د 123', { country: 'SA' }), 'ا ب د 123', { country: 'EG' })).toBe(false)
  })
})

describe('formatPlate', () => {
  it('formats SA plates in arabic, latin, and both styles wrapped in bidi isolates', () => {
    const plate = normalizePlate('1234 ABJ')
    expect(plate.ok).toBe(true)

    expect(formatPlate(plate)).toBe('\u2067ا ب ح ١٢٣٤\u2069')
    expect(formatPlate(plate, 'arabic')).toBe('\u2067ا ب ح ١٢٣٤\u2069')
    expect(formatPlate(plate, 'latin')).toBe('\u20661234 ABJ\u2069')
    expect(formatPlate(plate, 'both')).toBe('\u2067ا ب ح ١٢٣٤\u2069 / \u20661234 ABJ\u2069')
  })

  it('formats EG plates and accepts raw strings or NormalizedPlate values', () => {
    const eg = normalizePlate('أ ب ج ١٢٣', { country: 'EG' })
    expect(formatPlate(eg, 'arabic')).toBe('\u2067ا ب ج ١٢٣\u2069')
    expect(formatPlate(eg, 'latin')).toBe('\u2066123 ABG\u2069')
    expect(formatPlate(eg, 'both')).toBe('\u2067ا ب ج ١٢٣\u2069 / \u2066123 ABG\u2069')

    expect(formatPlate('abj 1234', 'arabic')).toBe('\u2067ا ب ح ١٢٣٤\u2069')
    expect(formatPlate('أ ب ج 123', 'latin', { country: 'EG' })).toBe('\u2066123 ABG\u2069')
  })

  it('returns an empty string for invalid inputs and never throws', () => {
    expect(formatPlate({ ok: false, error: 'empty' }, 'arabic')).toBe('')
    expect(formatPlate('not-a-plate', 'latin')).toBe('')
    expect(formatPlate('', 'both')).toBe('')
    expect(formatPlate(null as unknown as string, 'arabic')).toBe('')
  })
})
