import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { amountToArabicWords, numberToArabicWords, useArabicWords } from '../src'
import type {
  AmountToArabicWordsOptions,
  ArabicCurrencyCode,
  NumberToArabicWordsOptions,
} from '../src'

describe('numberToArabicWords — hand-written golden table', () => {
  const numberCases: readonly [value: number | bigint, options: NumberToArabicWordsOptions | undefined, expected: string][] = [
    // Zero & masculine units 1..19
    [0, undefined, 'صفر'],
    [-0, undefined, 'صفر'],
    [1, undefined, 'واحد'],
    [2, undefined, 'اثنان'],
    [3, undefined, 'ثلاثة'],
    [4, undefined, 'أربعة'],
    [5, undefined, 'خمسة'],
    [6, undefined, 'ستة'],
    [7, undefined, 'سبعة'],
    [8, undefined, 'ثمانية'],
    [9, undefined, 'تسعة'],
    [10, undefined, 'عشرة'],
    [11, undefined, 'أحد عشر'],
    [12, undefined, 'اثنا عشر'],
    [13, undefined, 'ثلاثة عشر'],
    [14, undefined, 'أربعة عشر'],
    [15, undefined, 'خمسة عشر'],
    [16, undefined, 'ستة عشر'],
    [17, undefined, 'سبعة عشر'],
    [18, undefined, 'ثمانية عشر'],
    [19, undefined, 'تسعة عشر'],

    // Feminine units 0..29 & 99
    [0, { gender: 'feminine' }, 'صفر'],
    [1, { gender: 'feminine' }, 'واحدة'],
    [2, { gender: 'feminine' }, 'اثنتان'],
    [3, { gender: 'feminine' }, 'ثلاث'],
    [4, { gender: 'feminine' }, 'أربع'],
    [5, { gender: 'feminine' }, 'خمس'],
    [6, { gender: 'feminine' }, 'ست'],
    [7, { gender: 'feminine' }, 'سبع'],
    [8, { gender: 'feminine' }, 'ثمان'],
    [9, { gender: 'feminine' }, 'تسع'],
    [10, { gender: 'feminine' }, 'عشر'],
    [11, { gender: 'feminine' }, 'إحدى عشرة'],
    [12, { gender: 'feminine' }, 'اثنتا عشرة'],
    [13, { gender: 'feminine' }, 'ثلاث عشرة'],
    [14, { gender: 'feminine' }, 'أربع عشرة'],
    [15, { gender: 'feminine' }, 'خمس عشرة'],
    [16, { gender: 'feminine' }, 'ست عشرة'],
    [17, { gender: 'feminine' }, 'سبع عشرة'],
    [18, { gender: 'feminine' }, 'ثماني عشرة'],
    [19, { gender: 'feminine' }, 'تسع عشرة'],
    [20, { gender: 'feminine' }, 'عشرون'],
    [21, { gender: 'feminine' }, 'إحدى وعشرون'],
    [22, { gender: 'feminine' }, 'اثنتان وعشرون'],
    [23, { gender: 'feminine' }, 'ثلاث وعشرون'],
    [28, { gender: 'feminine' }, 'ثمان وعشرون'],
    [99, { gender: 'feminine' }, 'تسع وتسعون'],

    // Masculine tens & compounds 20..99
    [20, undefined, 'عشرون'],
    [21, undefined, 'واحد وعشرون'],
    [22, undefined, 'اثنان وعشرون'],
    [25, undefined, 'خمسة وعشرون'],
    [30, undefined, 'ثلاثون'],
    [40, undefined, 'أربعون'],
    [50, undefined, 'خمسون'],
    [60, undefined, 'ستون'],
    [70, undefined, 'سبعون'],
    [80, undefined, 'ثمانون'],
    [90, undefined, 'تسعون'],
    [99, undefined, 'تسعة وتسعون'],

    // Hundreds 100..999 (both genders and hundredAlef)
    [100, undefined, 'مئة'],
    [100, { hundredAlef: true }, 'مائة'],
    [101, undefined, 'مئة وواحد'],
    [101, { gender: 'feminine' }, 'مئة وواحدة'],
    [102, undefined, 'مئة واثنان'],
    [102, { gender: 'feminine' }, 'مئة واثنتان'],
    [108, { gender: 'feminine' }, 'مئة وثمان'],
    [111, undefined, 'مئة وأحد عشر'],
    [112, { gender: 'feminine' }, 'مئة واثنتا عشرة'],
    [121, { gender: 'feminine' }, 'مئة وإحدى وعشرون'],
    [200, undefined, 'مئتان'],
    [200, { hundredAlef: true }, 'مائتان'],
    [201, undefined, 'مئتان وواحد'],
    [300, undefined, 'ثلاثمئة'],
    [300, { hundredAlef: true }, 'ثلاثمائة'],
    [400, undefined, 'أربعمئة'],
    [500, undefined, 'خمسمئة'],
    [600, undefined, 'ستمئة'],
    [700, undefined, 'سبعمئة'],
    [800, undefined, 'ثمانمئة'],
    [800, { hundredAlef: true }, 'ثمانمائة'],
    [900, undefined, 'تسعمئة'],
    [999, undefined, 'تسعمئة وتسعة وتسعون'],
    [999, { gender: 'feminine' }, 'تسعمئة وتسع وتسعون'],

    // Thousands
    [1000, undefined, 'ألف'],
    [1001, undefined, 'ألف وواحد'],
    [1001, { gender: 'feminine' }, 'ألف وواحدة'],
    [1002, undefined, 'ألف واثنان'],
    [1100, undefined, 'ألف ومئة'],
    [1999, undefined, 'ألف وتسعمئة وتسعة وتسعون'],
    [2000, undefined, 'ألفان'],
    [2001, undefined, 'ألفان وواحد'],
    [3000, undefined, 'ثلاثة آلاف'],
    [10000, undefined, 'عشرة آلاف'],
    [11000, undefined, 'أحد عشر ألفًا'],
    [12000, undefined, 'اثنا عشر ألفًا'],
    [21000, undefined, 'واحد وعشرون ألفًا'],
    [99000, undefined, 'تسعة وتسعون ألفًا'],
    [100000, undefined, 'مئة ألف'],
    [101000, undefined, 'مئة ألف وألف'],
    [102000, undefined, 'مئة ألف وألفان'],
    [103000, undefined, 'مئة وثلاثة آلاف'],
    [200000, undefined, 'مئتا ألف'],
    [200000, { hundredAlef: true }, 'مائتا ألف'],
    [201000, undefined, 'مئتا ألف وألف'],
    [300000, undefined, 'ثلاثمئة ألف'],
    [999999, undefined, 'تسعمئة وتسعة وتسعون ألفًا وتسعمئة وتسعة وتسعون'],

    // Millions, billions, and trillions
    [1_000_000, undefined, 'مليون'],
    [1_000_001, undefined, 'مليون وواحد'],
    [2_000_000, undefined, 'مليونان'],
    [3_000_000, undefined, 'ثلاثة ملايين'],
    [10_000_000, undefined, 'عشرة ملايين'],
    [11_000_000, undefined, 'أحد عشر مليونًا'],
    [101_000_000, undefined, 'مئة مليون ومليون'],
    [200_000_000, undefined, 'مئتا مليون'],
    [1_000_000_000, undefined, 'مليار'],
    [2_000_000_000, undefined, 'ملياران'],
    [3_000_000_000, undefined, 'ثلاثة مليارات'],
    [11_000_000_000, undefined, 'أحد عشر مليارًا'],
    [999_999_999_999, undefined, 'تسعمئة وتسعة وتسعون مليارًا وتسعمئة وتسعة وتسعون مليونًا وتسعمئة وتسعة وتسعون ألفًا وتسعمئة وتسعة وتسعون'],
    [BigInt('1000000000000'), undefined, 'تريليون'],
    [BigInt('2000000000000'), undefined, 'تريليونان'],
    [BigInt('999999999999999'), undefined, 'تسعمئة وتسعة وتسعون تريليونًا وتسعمئة وتسعة وتسعون مليارًا وتسعمئة وتسعة وتسعون مليونًا وتسعمئة وتسعة وتسعون ألفًا وتسعمئة وتسعة وتسعون'],
  ]

  it.each(numberCases)('spells %s (%j) as "%s"', (value, options, expected) => {
    const result = numberToArabicWords(value, options)
    expect(result).toBe(expected)
    // Only tanwin fathah (U+064B) is ever used; no other harakat appear.
    expect(result).not.toMatch(/[\u064C-\u065F\u0670]/)
  })
})

describe('amountToArabicWords — hand-written golden table', () => {
  const amountCases: readonly [value: number | bigint | string, options: AmountToArabicWordsOptions, expected: string][] = [
    // SAR — Riyal (masculine) & Halala (feminine, 2 digits)
    [0, { currency: 'SAR' }, 'فقط صفر ريال سعودي لا غير'],
    [0, { currency: 'SAR', only: false }, 'صفر ريال سعودي'],
    [1, { currency: 'SAR' }, 'فقط ريال سعودي واحد لا غير'],
    [2, { currency: 'SAR' }, 'فقط ريالان سعوديان لا غير'],
    [3, { currency: 'SAR' }, 'فقط ثلاثة ريالات سعودية لا غير'],
    [10, { currency: 'SAR' }, 'فقط عشرة ريالات سعودية لا غير'],
    [11, { currency: 'SAR' }, 'فقط أحد عشر ريالًا سعوديًا لا غير'],
    [12, { currency: 'SAR' }, 'فقط اثنا عشر ريالًا سعوديًا لا غير'],
    [21, { currency: 'SAR' }, 'فقط واحد وعشرون ريالًا سعوديًا لا غير'],
    [100, { currency: 'SAR' }, 'فقط مئة ريال سعودي لا غير'],
    [101, { currency: 'SAR' }, 'فقط مئة ريال سعودي وريال واحد لا غير'],
    [102, { currency: 'SAR' }, 'فقط مئة ريال سعودي وريالان لا غير'],
    [200, { currency: 'SAR' }, 'فقط مئتا ريال سعودي لا غير'],
    [200, { currency: 'SAR', hundredAlef: true }, 'فقط مائتا ريال سعودي لا غير'],
    [203, { currency: 'SAR' }, 'فقط مئتان وثلاثة ريالات سعودية لا غير'],
    [1000, { currency: 'SAR' }, 'فقط ألف ريال سعودي لا غير'],
    [2000, { currency: 'SAR' }, 'فقط ألفا ريال سعودي لا غير'],
    [2001, { currency: 'SAR' }, 'فقط ألفا ريال سعودي وريال واحد لا غير'],
    [2002, { currency: 'SAR' }, 'فقط ألفا ريال سعودي وريالان لا غير'],
    [2003, { currency: 'SAR' }, 'فقط ألفان وثلاثة ريالات سعودية لا غير'],
    [3000, { currency: 'SAR' }, 'فقط ثلاثة آلاف ريال سعودي لا غير'],
    [11000, { currency: 'SAR' }, 'فقط أحد عشر ألف ريال سعودي لا غير'],
    [101000, { currency: 'SAR' }, 'فقط مئة ألف وألف ريال سعودي لا غير'],
    [102000, { currency: 'SAR' }, 'فقط مئة ألف وألفا ريال سعودي لا غير'],
    [1_000_000, { currency: 'SAR' }, 'فقط مليون ريال سعودي لا غير'],
    [2_000_000, { currency: 'SAR' }, 'فقط مليونا ريال سعودي لا غير'],
    [1_000_000_000, { currency: 'SAR' }, 'فقط مليار ريال سعودي لا غير'],
    ['0.01', { currency: 'SAR' }, 'فقط هللة واحدة لا غير'],
    ['0.02', { currency: 'SAR' }, 'فقط هللتان لا غير'],
    ['0.03', { currency: 'SAR' }, 'فقط ثلاث هللات لا غير'],
    ['0.08', { currency: 'SAR' }, 'فقط ثماني هللات لا غير'],
    ['0.10', { currency: 'SAR' }, 'فقط عشر هللات لا غير'],
    ['0.11', { currency: 'SAR' }, 'فقط إحدى عشرة هللةً لا غير'],
    ['0.12', { currency: 'SAR' }, 'فقط اثنتا عشرة هللةً لا غير'],
    ['0.18', { currency: 'SAR' }, 'فقط ثماني عشرة هللةً لا غير'],
    ['0.21', { currency: 'SAR' }, 'فقط إحدى وعشرون هللةً لا غير'],
    ['0.28', { currency: 'SAR' }, 'فقط ثمان وعشرون هللةً لا غير'],
    ['1250.75', { currency: 'SAR' }, 'فقط ألف ومئتان وخمسون ريالًا سعوديًا وخمس وسبعون هللةً لا غير'],

    // AED — Dirham & Fils (2 digits)
    [1, { currency: 'AED', only: false }, 'درهم إماراتي واحد'],
    [2, { currency: 'AED', only: false }, 'درهمان إماراتيان'],
    [5, { currency: 'AED', only: false }, 'خمسة دراهم إماراتية'],
    [101, { currency: 'AED', only: false }, 'مئة درهم إماراتي ودرهم واحد'],
    ['15.50', { currency: 'AED' }, 'فقط خمسة عشر درهمًا إماراتيًا وخمسون فلسًا لا غير'],

    // EGP — Pound & Qirsh (2 digits)
    [1, { currency: 'EGP', only: false }, 'جنيه مصري واحد'],
    [2, { currency: 'EGP', only: false }, 'جنيهان مصريان'],
    [7, { currency: 'EGP', only: false }, 'سبعة جنيهات مصرية'],
    [102, { currency: 'EGP', only: false }, 'مئة جنيه مصري وجنيهان'],
    ['250.03', { currency: 'EGP' }, 'فقط مئتان وخمسون جنيهًا مصريًا وثلاثة قروش لا غير'],

    // KWD — Dinar & Fils (3 digits)
    [1, { currency: 'KWD', only: false }, 'دينار كويتي واحد'],
    [2, { currency: 'KWD', only: false }, 'ديناران كويتيان'],
    [4, { currency: 'KWD', only: false }, 'أربعة دنانير كويتية'],
    ['0.001', { currency: 'KWD', only: false }, 'فلس واحد'],
    ['0.002', { currency: 'KWD', only: false }, 'فلسان'],
    ['0.003', { currency: 'KWD', only: false }, 'ثلاثة فلوس'],
    ['0.100', { currency: 'KWD', only: false }, 'مئة فلس'],
    ['0.200', { currency: 'KWD', only: false }, 'مئتا فلس'],
    ['0.201', { currency: 'KWD', only: false }, 'مئتا فلس وفلس واحد'],
    ['0.999', { currency: 'KWD', only: false }, 'تسعمئة وتسعة وتسعون فلسًا'],
    ['12.500', { currency: 'KWD' }, 'فقط اثنا عشر دينارًا كويتيًا وخمسمئة فلس لا غير'],

    // BHD — Dinar & Fils (3 digits)
    [1, { currency: 'BHD', only: false }, 'دينار بحريني واحد'],
    ['3.250', { currency: 'BHD' }, 'فقط ثلاثة دنانير بحرينية ومئتان وخمسون فلسًا لا غير'],

    // OMR — Riyal & Baisa (feminine, 3 digits)
    [1, { currency: 'OMR', only: false }, 'ريال عماني واحد'],
    ['0.001', { currency: 'OMR', only: false }, 'بيسة واحدة'],
    ['0.002', { currency: 'OMR', only: false }, 'بيستان'],
    ['0.008', { currency: 'OMR', only: false }, 'ثماني بيسات'],
    ['0.100', { currency: 'OMR', only: false }, 'مئة بيسة'],
    ['0.200', { currency: 'OMR', only: false }, 'مئتا بيسة'],
    ['0.202', { currency: 'OMR', only: false }, 'مئتا بيسة وبيستان'],
    ['0.208', { currency: 'OMR', only: false }, 'مئتان وثماني بيسات'],
    ['10.125', { currency: 'OMR' }, 'فقط عشرة ريالات عمانية ومئة وخمس وعشرون بيسةً لا غير'],

    // QAR — Riyal & Dirham (2 digits)
    [2, { currency: 'QAR', only: false }, 'ريالان قطريان'],
    ['45.05', { currency: 'QAR' }, 'فقط خمسة وأربعون ريالًا قطريًا وخمسة دراهم لا غير'],

    // JOD — Dinar & Fils (3 digits)
    [3, { currency: 'JOD', only: false }, 'ثلاثة دنانير أردنية'],
    ['100.015', { currency: 'JOD' }, 'فقط مئة دينار أردني وخمسة عشر فلسًا لا غير'],

    // USD — Dollar & Cent (2 digits)
    [1, { currency: 'USD', only: false }, 'دولار أمريكي واحد'],
    [2, { currency: 'USD', only: false }, 'دولاران أمريكيان'],
    [3, { currency: 'USD', only: false }, 'ثلاثة دولارات أمريكية'],
    ['99.99', { currency: 'USD' }, 'فقط تسعة وتسعون دولارًا أمريكيًا وتسعة وتسعون سنتًا لا غير'],

    // EUR — Euro (no country adjective) & Cent (2 digits)
    [0, { currency: 'EUR', only: false }, 'صفر يورو'],
    [1, { currency: 'EUR', only: false }, 'يورو واحد'],
    [2, { currency: 'EUR', only: false }, 'يوروان'],
    [3, { currency: 'EUR', only: false }, 'ثلاثة يوروهات'],
    [11, { currency: 'EUR', only: false }, 'أحد عشر يورو'],
    [101, { currency: 'EUR', only: false }, 'مئة يورو ويورو واحد'],
    ['100.01', { currency: 'EUR' }, 'فقط مئة يورو وسنت واحد لا غير'],
  ]

  it.each(amountCases)('spells %s (%j) as "%s"', (value, options, expected) => {
    const result = amountToArabicWords(value, options)
    expect(result).toBe(expected)
    // Only tanwin fathah (U+064B) is ever used; no other harakat appear.
    expect(result).not.toMatch(/[\u064C-\u065F\u0670]/)
  })
})

describe('exact decimal rounding without floating-point error', () => {
  it.each([
    [0.005, 'SAR', 'هللة واحدة'],
    ['0.005', 'SAR', 'هللة واحدة'],
    ['0.004', 'SAR', 'صفر ريال سعودي'],
    [1.005, 'SAR', 'ريال سعودي واحد وهللة واحدة'],
    ['1.005', 'SAR', 'ريال سعودي واحد وهللة واحدة'],
    [2.675, 'SAR', 'ريالان سعوديان وثمان وستون هللةً'],
    ['2.675', 'SAR', 'ريالان سعوديان وثمان وستون هللةً'],
    [35.855, 'USD', 'خمسة وثلاثون دولارًا أمريكيًا وستة وثمانون سنتًا'],
    ['35.855', 'USD', 'خمسة وثلاثون دولارًا أمريكيًا وستة وثمانون سنتًا'],
    ['1.995', 'SAR', 'ريالان سعوديان'],
    ['1.994', 'SAR', 'ريال سعودي واحد وتسع وتسعون هللةً'],
    ['0.0005', 'KWD', 'فلس واحد'],
    ['0.0004', 'KWD', 'صفر دينار كويتي'],
    ['1.9995', 'KWD', 'ديناران كويتيان'],
    ['1.9994', 'KWD', 'دينار كويتي واحد وتسعمئة وتسعة وتسعون فلسًا'],
    ['-0.005', 'SAR', 'سالب هللة واحدة'],
    ['-0.004', 'SAR', 'صفر ريال سعودي'],
    ['-2.675', 'SAR', 'سالب ريالان سعوديان وثمان وستون هللةً'],
    ['1e-2', 'USD', 'سنت واحد'],
    ['1.5e3', 'SAR', 'ألف وخمسمئة ريال سعودي'],
    ['1e-20', 'SAR', 'صفر ريال سعودي'],
    ['.5', 'SAR', 'خمسون هللةً'],
    ['5.', 'SAR', 'خمسة ريالات سعودية'],
    ['+12.50', 'SAR', 'اثنا عشر ريالًا سعوديًا وخمسون هللةً'],
  ] as const)('rounds %s in %s to "%s"', (value, currency, expected) => {
    expect(amountToArabicWords(value, { currency, only: false })).toBe(expected)
  })
})

describe('negatives, bigint, and options', () => {
  it('applies default and custom negative prefixes for numbers and amounts', () => {
    expect(numberToArabicWords(-1)).toBe('سالب واحد')
    expect(numberToArabicWords(-42)).toBe('سالب اثنان وأربعون')
    expect(numberToArabicWords(-42, { negativePrefix: 'ناقص' })).toBe('ناقص اثنان وأربعون')
    expect(numberToArabicWords(-42, { negativePrefix: '' })).toBe('اثنان وأربعون')
    expect(numberToArabicWords(-8, { gender: 'feminine' })).toBe('سالب ثمان')
    expect(amountToArabicWords(-50, { currency: 'SAR' })).toBe('فقط سالب خمسون ريالًا سعوديًا لا غير')
    expect(amountToArabicWords(-50, { currency: 'SAR', negativePrefix: 'ناقص', only: false })).toBe('ناقص خمسون ريالًا سعوديًا')
    expect(amountToArabicWords('-0.00', { currency: 'SAR' })).toBe('فقط صفر ريال سعودي لا غير')
  })

  it('supports bigint values for both functions', () => {
    expect(numberToArabicWords(BigInt(0))).toBe('صفر')
    expect(numberToArabicWords(BigInt(-1000))).toBe('سالب ألف')
    expect(numberToArabicWords(BigInt('123456789012'))).toBe(
      'مئة وثلاثة وعشرون مليارًا وأربعمئة وستة وخمسون مليونًا وسبعمئة وتسعة وثمانون ألفًا واثنا عشر',
    )
    expect(amountToArabicWords(BigInt(0), { currency: 'SAR', only: false })).toBe('صفر ريال سعودي')
    expect(amountToArabicWords(BigInt(2_000_000_000), { currency: 'USD', only: false })).toBe('مليارا دولار أمريكي')
    expect(amountToArabicWords(BigInt(-250), { currency: 'EGP', only: false })).toBe('سالب مئتان وخمسون جنيهًا مصريًا')
  })

  it('normalizes currency code casing and surrounding whitespace', () => {
    expect(amountToArabicWords(1, { currency: ' sar ' as ArabicCurrencyCode, only: false })).toBe('ريال سعودي واحد')
    expect(amountToArabicWords('0.005', { currency: 'kwd' as ArabicCurrencyCode, only: false })).toBe('خمسة فلوس')
  })
})

describe('invalid input throws RangeError', () => {
  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    1.5,
    -0.1,
    1e15,
    -1e15,
    Number.MAX_SAFE_INTEGER,
    BigInt('1000000000000000'),
    BigInt('-1000000000000000'),
    '42' as unknown as number,
    null as unknown as number,
    undefined as unknown as number,
  ])('numberToArabicWords(%s) throws RangeError', (bad) => {
    expect(() => numberToArabicWords(bad)).toThrow(RangeError)
  })

  it.each([
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    1e15,
    -1e15,
    BigInt('1000000000000000'),
    BigInt('-1000000000000000'),
    '',
    '   ',
    '.',
    '+',
    '-',
    'abc',
    '12,34',
    '1.2.3',
    'NaN',
    'Infinity',
    '1e1000',
    '1e999999999999999999999',
    '1000000000000000',
    '999999999999999.999',
    null as unknown as number,
    undefined as unknown as number,
  ])('amountToArabicWords(%s) throws RangeError', (bad) => {
    expect(() => amountToArabicWords(bad, { currency: 'SAR' })).toThrow(RangeError)
  })

  it('throws RangeError for missing or unsupported currency codes', () => {
    expect(() => amountToArabicWords(10, { currency: 'XYZ' as ArabicCurrencyCode })).toThrow(RangeError)
    expect(() => amountToArabicWords(10, { currency: '' as ArabicCurrencyCode })).toThrow(RangeError)
    expect(() => amountToArabicWords(10, undefined as unknown as AmountToArabicWordsOptions)).toThrow(RangeError)
  })
})

describe('useArabicWords composable', () => {
  it('updates reactively when value or options change', () => {
    const value = ref<number | bigint | string | null | undefined>(21)
    const gender = ref<'masculine' | 'feminine'>('masculine')
    const words = useArabicWords(value, () => ({ gender: gender.value }))

    expect(words.value).toBe('واحد وعشرون')

    gender.value = 'feminine'
    expect(words.value).toBe('إحدى وعشرون')

    value.value = '100'
    expect(words.value).toBe('مئة')

    value.value = BigInt(2000)
    expect(words.value).toBe('ألفان')
  })

  it('switches to currency mode when currency is present and updates on currency changes', () => {
    const amount = ref<string | number | null>('12.50')
    const currency = ref<ArabicCurrencyCode>('SAR')
    const only = ref(true)
    const spelled = useArabicWords(amount, () => ({ currency: currency.value, only: only.value }))

    expect(spelled.value).toBe('فقط اثنا عشر ريالًا سعوديًا وخمسون هللةً لا غير')

    currency.value = 'KWD'
    expect(spelled.value).toBe('فقط اثنا عشر دينارًا كويتيًا وخمسمئة فلس لا غير')

    only.value = false
    expect(spelled.value).toBe('اثنا عشر دينارًا كويتيًا وخمسمئة فلس')

    amount.value = 0.005
    expect(spelled.value).toBe('خمسة فلوس')
  })

  it('returns an empty string for null, undefined, empty, or invalid live form inputs without throwing', () => {
    const raw = ref<number | bigint | string | null | undefined>(null)
    const numWords = useArabicWords(raw)
    const amountWords = useArabicWords(raw, { currency: 'SAR' })

    for (const invalid of [null, undefined, '', '   ', 'abc', '12.5', Number.NaN, Number.POSITIVE_INFINITY, 1e16]) {
      raw.value = invalid
      expect(numWords.value).toBe('')
    }

    for (const invalid of [null, undefined, '', '   ', 'abc', Number.NaN, Number.POSITIVE_INFINITY, '1e20']) {
      raw.value = invalid
      expect(amountWords.value).toBe('')
    }

    raw.value = '12.5'
    expect(amountWords.value).toBe('فقط اثنا عشر ريالًا سعوديًا وخمسون هللةً لا غير')
  })

  it('renders inside a mounted Vue component and tracks input changes', async () => {
    const amount = ref('250.50')
    const Demo = defineComponent({
      setup() {
        const text = useArabicWords(amount, { currency: 'SAR' })
        return () => h('p', { dir: 'rtl', lang: 'ar', class: 'tafqit' }, text.value)
      },
    })

    const wrapper = mount(Demo)
    expect(wrapper.get('.tafqit').text()).toBe('فقط مئتان وخمسون ريالًا سعوديًا وخمسون هللةً لا غير')

    amount.value = '1000'
    await nextTick()
    expect(wrapper.get('.tafqit').text()).toBe('فقط ألف ريال سعودي لا غير')

    wrapper.unmount()
  })
})
