import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import {
  amountToArabicWords,
  numberToArabicWords,
  parseArabicAmount,
  parseArabicNumberWords,
  useArabicNumberWords,
} from '../src'
import type { ArabicNumberWordsDialect } from '../src'

describe('parseArabicNumberWords round trip', () => {
  it('parses back at least 5000 generated numbers across magnitudes and both genders', () => {
    const values = new Set<number>()
    for (let n = 0; n < 1200; n++) values.add(n)
    for (let base = 1_000; base <= 100_000_000_000; base *= 10) {
      for (const mult of [1, 2, 3, 5, 9, 10, 11, 12, 19, 20, 21, 42, 99, 100, 101, 102, 110, 111, 200, 201, 300, 999]) {
        const v = base * mult
        if (v <= 999_999_999_999) values.add(v)
      }
    }
    for (let n = 0; n < 3000; n++) values.add((n * 37_000_003) % 1_000_000_000_000)
    values.add(999_999_999_999)
    expect(values.size).toBeGreaterThanOrEqual(2500)
    let checked = 0
    for (const gender of ['masculine', 'feminine'] as const) {
      for (const hundredAlef of [false, true]) {
        for (const value of values) {
          if (checked % 2 === 0 || value < 2000) {
            const words = numberToArabicWords(value, { gender, hundredAlef })
            const parsed = parseArabicNumberWords(words)
            expect(parsed, words).toEqual({ ok: true, value, matched: words, rest: '' })
          }
          checked++
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(5000)
  })

  it('parses trillion-scale output of numberToArabicWords', () => {
    for (const value of [1_000_000_000_000, 2_000_000_000_000, 999_999_999_999_999]) {
      const words = numberToArabicWords(BigInt(value))
      expect(parseArabicNumberWords(words)).toEqual({ ok: true, value, matched: words, rest: '' })
    }
  })
})

describe('dual, construct and case endings', () => {
  it.each([
    ['ألفان', 2000], ['ألفين', 2000], ['ألفا', 2000], ['ميتان', 200],
    ['مئتان', 200], ['مئتين', 200], ['مئتا', 200], ['مائتان', 200], ['مائتين', 200], ['مائتا', 200],
    ['مليونان', 2_000_000], ['مليونين', 2_000_000], ['مليونا', 2_000_000],
    ['ثلاثمئة', 300], ['ثلاثمائة', 300], ['ثلاث مئة', 300], ['ثلاث مائة', 300],
    ['أحد عشر ألفًا', 11_000], ['أحد عشر ألفا', 11_000], ['اثنان وعشرون', 22], ['اثنين وعشرين', 22],
    ['مئة ألف وألفان', 102_000], ['مئتا ألف', 200_000], ['ثلاثة آلاف', 3000], ['ثلاثة ملايين', 3_000_000],
  ])('parses %s', (text, value) => {
    expect(parseArabicNumberWords(text)).toMatchObject({ ok: true, value })
  })
})

describe('dialect forms', () => {
  it.each([
    ['تلاتة', 3], ['تلات', 3], ['اتنين', 2], ['ميتين', 200], ['تلتمية', 300],
    ['مية', 100], ['تمانية', 8], ['حداشر', 11], ['اتناشر', 12], ['تلاتين', 30], ['خمسمية', 500],
    ['تلتاشر', 13], ['تلاتاشر', 13], ['اربعتاشر', 14], ['خمستاشر', 15], ['ستاشر', 16],
    ['سبعتاشر', 17], ['تمنتاشر', 18], ['تسعتاشر', 19],
    ['عشرين', 20], ['اربعين', 40], ['خمسين', 50], ['ستين', 60], ['سبعين', 70], ['تمانين', 80], ['تسعين', 90],
    ['مليون ونص', 1_500_000], ['ألف ونص', 1500], ['ثنتين', 2], ['تنتين', 2], ['ثلاثمية', 300], ['ثمنمية', 800],
  ])('parses spoken %s by default', (text, value) => {
    expect(parseArabicNumberWords(text)).toMatchObject({ ok: true, value })
  })

  it('gates dialect words behind options.dialects', () => {
    expect(parseArabicNumberWords('تلاتة', { dialects: [] })).toEqual({ ok: false, reason: 'no-match' })
    expect(parseArabicNumberWords('تلاتة', { dialects: ['gulf'] })).toEqual({ ok: false, reason: 'no-match' })
    expect(parseArabicNumberWords('تلاتة', { dialects: ['egyptian'] })).toMatchObject({ ok: true, value: 3 })
    expect(parseArabicNumberWords('ثلاثة', { dialects: [] })).toMatchObject({ ok: true, value: 3 })
    expect(parseArabicNumberWords('خمستاشر', { dialects: [] })).toEqual({ ok: false, reason: 'no-match' })
    expect(parseArabicNumberWords('خمستاشر', { dialects: ['gulf'] })).toEqual({ ok: false, reason: 'no-match' })
    expect(parseArabicNumberWords('خمستاشر', { dialects: ['egyptian'] })).toMatchObject({ ok: true, value: 15 })
    expect(parseArabicNumberWords('تمانين', { dialects: ['gulf'] })).toEqual({ ok: false, reason: 'no-match' })
    expect(parseArabicNumberWords('ثنتين', { dialects: ['egyptian'] })).toEqual({ ok: false, reason: 'no-match' })
    expect(parseArabicNumberWords('ثنتين', { dialects: ['gulf'] })).toMatchObject({ ok: true, value: 2 })
  })

  it('accepts only the exact dialect names egyptian and gulf', () => {
    for (const dialects of [['egypt'], ['EGYPTIAN'], ['egyptian '], ['egyptianx'], ['gulf coast'], ['masri'], ['khaleeji']] as const) {
      expect(parseArabicNumberWords('تلاتة', { dialects: [...dialects] as unknown as ArabicNumberWordsDialect[] }), dialects[0]).toEqual({ ok: false, reason: 'no-match' })
      expect(parseArabicNumberWords('ثنتين', { dialects: [...dialects] as unknown as ArabicNumberWordsDialect[] }), dialects[0]).toEqual({ ok: false, reason: 'no-match' })
    }
    expect(parseArabicNumberWords('تلاتة', { dialects: ['egyptian'] })).toMatchObject({ ok: true, value: 3 })
    expect(parseArabicNumberWords('ثنتين', { dialects: ['gulf'] })).toMatchObject({ ok: true, value: 2 })
  })
})

describe('fractions, decimals, negatives and mixed digits', () => {
  it.each([
    ['نصف', 0.5], ['ربع', 0.25], ['ثلث', 1 / 3], ['نصف مليون', 500_000],
    ['واحد ونصف', 1.5], ['خمسة وربع', 5.25], ['سالب خمسة', -5], ['ناقص ثلاثة', -3],
    ['ثلاثة فاصلة خمسة', 3.5], ['ثلاثة فاصلة خمسة وسبعون', 3.75], ['واحد فاصلة أربعة عشر', 1.14],
    ['٣ آلاف وخمسة', 3005], ['5 آلاف', 5000], ['١٢٣', 123], ['123', 123], ['٣٫٥', 3.5],
    ['خمسة و٥', 10], ['-٤٢', -42], ['خمسمئة و٢٥', 525],
  ])('parses %s', (text, value) => {
    const parsed = parseArabicNumberWords(text)
    expect(parsed.ok, text).toBe(true)
    if (parsed.ok) expect(parsed.value).toBeCloseTo(value, 10)
  })

  it('ignores tashkeel, tatweel and alef/ya variants', () => {
    expect(parseArabicNumberWords('ثَلَاثَةٌ')).toMatchObject({ ok: true, value: 3 })
    expect(parseArabicNumberWords('ثـلاثـة')).toMatchObject({ ok: true, value: 3 })
    expect(parseArabicNumberWords('إحدى عشرة')).toMatchObject({ ok: true, value: 11 })
    expect(parseArabicNumberWords('احدي عشره')).toMatchObject({ ok: true, value: 11 })
    expect(parseArabicNumberWords('خمْسة')).toMatchObject({ ok: true, value: 5 })
  })
})

describe('malformed decimals and signs', () => {
  it.each([
    'خمسة فاصلة فاصلة خمسة',
    'خمسة فاصلة سالب ثلاثة',
    'خمسة فاصلة ناقص ثلاثة',
    'خمسة فاصلة - ٣',
    'خمسة فاصلة',
  ])('rejects %j', (text) => {
    expect(parseArabicNumberWords(text)).toEqual({ ok: false, reason: 'invalid-sequence' })
  })

  it('still reads a plain decimal', () => {
    expect(parseArabicNumberWords('خمسة فاصلة ثلاثة')).toMatchObject({ ok: true, value: 5.3 })
  })

  // Sign rule: a lone minus sign (hyphen-minus, U+2212 and other dashes)
  // before a number is negative, with or without a space, like سالب/ناقص.
  it.each([
    ['- 5', -5], ['-5', -5], ['\u2212 5', -5], ['\u22125', -5], ['- ٥', -5],
    ['- خمسة', -5], ['\u2212 خمسة', -5], ['\u2013 خمسة وعشرون', -25],
  ])('reads %j as negative', (text, value) => {
    expect(parseArabicNumberWords(text)).toMatchObject({ ok: true, value })
  })

  it.each(['-', '\u2212', '- مرحبا', '- - 5', '- سالب 5'])('rejects a dangling or doubled sign %j', (text) => {
    expect(parseArabicNumberWords(text).ok).toBe(false)
  })
})

describe('junk and rest', () => {
  it.each(['', '   ', 'مرحبا بالعالم', 'hello', 'ثلاثة ثلاثة', 'مئة مئة', 'آلاف'])(
    'rejects %j without throwing',
    (text) => {
      const parsed = parseArabicNumberWords(text)
      expect(parsed.ok).toBe(false)
      if (!parsed.ok) expect(typeof parsed.reason).toBe('string')
    },
  )
  it.each(['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf خمسة'])(
    'does not treat the Object.prototype name %j as a number word',
    (text) => {
      expect(parseArabicNumberWords(text)).toEqual({ ok: false, reason: 'no-match' })
      expect(parseArabicAmount(`${text} ريال`)).toEqual({ ok: false, reason: 'no-match' })
    },
  )
  it('reports no-match when no number stands at the start', () => {
    expect(parseArabicNumberWords('مرحبا')).toEqual({ ok: false, reason: 'no-match' })
    expect(parseArabicNumberWords('تفاحات خمسة')).toEqual({ ok: false, reason: 'no-match' })
  })
  it('never throws on non-string input', () => {
    expect(parseArabicNumberWords(null as unknown as string)).toEqual({ ok: false, reason: 'empty' })
    expect(parseArabicNumberWords(42 as unknown as string).ok).toBe(false)
  })
  it('keeps unmatched text in rest', () => {
    expect(parseArabicNumberWords('خمسة تفاحات في السلة')).toEqual({
      ok: true, value: 5, matched: 'خمسة', rest: 'تفاحات في السلة',
    })
    expect(parseArabicNumberWords('ألفان وخمسة وعشرون ريال')).toMatchObject({ value: 2025, rest: 'ريال' })
  })
  it('reports out-of-range', () => {
    expect(parseArabicNumberWords('ألف تريليون')).toEqual({ ok: true, value: 1000, matched: 'ألف', rest: 'تريليون' })
    expect(parseArabicNumberWords('1000000000000000000')).toEqual({ ok: false, reason: 'out-of-range' })
  })
  it('rejects repeated or ascending scales instead of summing them', () => {
    for (const text of [
      'عشرة عشرة', 'خمسة آلاف وخمسة آلاف',
      'تسعمئة وتسعة وتسعون تريليون وتسعمئة وتسعة وتسعون تريليون',
    ]) {
      expect(parseArabicNumberWords(text).ok, text).toBe(false)
    }
    // Bare adjacent scale words are not summed either: the extra scale is
    // left in `rest` (ألف ألف, مليون ألف, مليار مليار وألف).
    expect(parseArabicNumberWords('ألف ألف')).toEqual({ ok: true, value: 1000, matched: 'ألف', rest: 'ألف' })
    expect(parseArabicNumberWords('مليون ألف')).toEqual({ ok: true, value: 1_000_000, matched: 'مليون', rest: 'ألف' })
    expect(parseArabicNumberWords('ألف مليون')).toEqual({ ok: true, value: 1000, matched: 'ألف', rest: 'مليون' })
    expect(parseArabicNumberWords('مليار مليار وألف')).toEqual({ ok: true, value: 1_000_000_000, matched: 'مليار', rest: 'مليار وألف' })
    // و-joined descending scales and the cheque remainder still parse.
    expect(parseArabicNumberWords('مليون وألف')).toMatchObject({ ok: true, value: 1_001_000 })
    expect(parseArabicNumberWords('مئة ألف وألف')).toMatchObject({ ok: true, value: 101_000 })
    expect(parseArabicNumberWords('مئة مليون ومليون')).toMatchObject({ ok: true, value: 101_000_000 })
  })
})

describe('parseArabicAmount', () => {
  it.each([
    ['خمسة ريالات سعودية وخمسون هللة', 'SAR', 5.5, 50],
    ['فقط ألف ومئتان وخمسون ريالًا سعوديًا وخمس وسبعون هللةً لا غير', 'SAR', 1250.75, 75],
    ['مئة ريال سعودي وريال واحد', 'SAR', 101, 0],
    ['مئة ريال سعودي وريالان', 'SAR', 102, 0],
    ['ألفا ريال سعودي', 'SAR', 2000, 0],
    ['ثلاثة جنيهات مصرية وخمسة قروش', 'EGP', 3.05, 5],
    ['جنيهان مصريان', 'EGP', 2, 0],
    ['خمسة دراهم إماراتية وخمسون فلسًا', 'AED', 5.5, 50],
    ['درهم إماراتي واحد', 'AED', 1, 0],
    ['اثنا عشر دينارًا كويتيًا وخمسمئة فلس', 'KWD', 12.5, 500],
    ['فلس واحد', 'KWD', 0.001, 1],
  ] as const)('parses %s', (text, currency, value, minor) => {
    const result = parseArabicAmount(text, text === 'فلس واحد' ? { currency: 'KWD' } : {})
    expect(result).toEqual({ ok: true, value, currency, minor, matched: text, rest: '' })
  })

  it('round-trips amountToArabicWords output', () => {
    for (const [raw, currency] of [['1250.75', 'SAR'], ['250.03', 'EGP'], ['15.50', 'AED'], ['12.500', 'KWD']] as const) {
      const words = amountToArabicWords(raw, { currency })
      const parsed = parseArabicAmount(words)
      expect(parsed, words).toEqual({
        ok: true,
        value: Number(raw),
        currency,
        minor: Number(raw.split('.')[1]!.padEnd(currency === 'KWD' ? 3 : 2, '0')),
        matched: words,
        rest: '',
      })
    }
  })

  it('round-trips every currency amountToArabicWords exports', () => {
    const codes = ['SAR', 'AED', 'EGP', 'KWD', 'BHD', 'OMR', 'QAR', 'JOD', 'USD', 'EUR'] as const
    const digits = { KWD: 3, BHD: 3, OMR: 3, JOD: 3 } as Record<string, number>
    for (const currency of codes) {
      const d = digits[currency] ?? 2
      for (const raw of ['0.01', '1', '2.5', '3.05', '10.10', '11.11', '100', '1250.75', '2000.5', '101001.01']) {
        const fixed = Number(raw).toFixed(d)
        const words = amountToArabicWords(fixed, { currency })
        // Minor-only phrases carry no adjective, so they need the hint.
        const parsed = parseArabicAmount(words, Number(raw) < 1 ? { currency } : {})
        expect(parsed, `${currency} ${fixed} ${words}`).toMatchObject({
          ok: true,
          value: Number(fixed),
          currency,
          minor: Number(fixed.split('.')[1]),
          rest: '',
        })
      }
    }
  })

  it.each([
    ['مئة دينار بحريني', 'BHD', 100, 0],
    ['مئة ريال عماني وخمسمئة بيسة', 'OMR', 100.5, 500],
    ['خمسة ريالات قطرية وخمسون درهمًا', 'QAR', 5.5, 50],
    ['ثلاثة دنانير أردنية وخمسون فلسًا', 'JOD', 3.05, 50],
    ['عشرة دولارات أمريكية وخمسة وعشرون سنتًا', 'USD', 10.25, 25],
    ['عشرة يوروهات وخمسة سنتات', 'EUR', 10.05, 5],
  ] as const)('parses %s', (text, currency, value, minor) => {
    expect(parseArabicAmount(text)).toEqual({ ok: true, value, currency, minor, matched: text, rest: '' })
  })

  it('does not mistake ordinary words after an amount for a country adjective', () => {
    expect(parseArabicAmount('خمسة ريالات امام الباب')).toMatchObject({ ok: true, currency: 'SAR', value: 5, rest: 'امام الباب' })
    expect(parseArabicAmount('عشرة جنيهات مصروف')).toMatchObject({ ok: true, currency: 'EGP', value: 10, rest: 'مصروف' })
    expect(parseArabicAmount('ثلاثة دنانير في عمان')).toMatchObject({ ok: true, currency: 'KWD', value: 3, rest: 'في عمان' })
  })

  it('keeps bare units on their documented default currency', () => {
    for (const [text, currency] of [
      ['خمسة ريالات', 'SAR'], ['خمسة جنيهات', 'EGP'], ['خمسة دراهم', 'AED'], ['خمسة دنانير', 'KWD'],
      ['خمسون هللة', 'SAR'], ['خمسون قرشًا', 'EGP'], ['خمسون فلسًا', 'AED'],
    ] as const) expect(parseArabicAmount(text), text).toMatchObject({ ok: true, currency })
    expect(parseArabicAmount('خمسة دنانير', { currency: 'JOD' })).toMatchObject({ currency: 'JOD' })
  })

  it('rejects amounts without a known currency unit', () => {
    expect(parseArabicAmount('خمسة تفاحات')).toEqual({ ok: false, reason: 'unknown-currency' })
    expect(parseArabicAmount('')).toEqual({ ok: false, reason: 'empty' })
    expect(parseArabicAmount('خمسة ريالات سعودية', { currency: 'XXX' as never })).toEqual({ ok: false, reason: 'unknown-currency' })
  })

  it.each([
    // Bare units resolve to the first built-in currency that uses them,
    // with no country adjective and no options.currency hint.
    ['عشرة جنيهات وخمسة وعشرون قرشًا', 'EGP', 10.25, 25],
    ['ريال', 'SAR', 1, 0],
    ['خمسة ريالات', 'SAR', 5, 0],
    ['مئة درهم', 'AED', 100, 0],
    ['خمسة دنانير', 'KWD', 5, 0],
    ['خمسون هللة', 'SAR', 0.5, 50],
    ['خمسة قروش', 'EGP', 0.05, 5],
    ['خمسة فلس', 'AED', 0.05, 5],
    ['خمسة ريالات ونص', 'SAR', 5.5, 50],
    ['خمسة ريال ونص', 'SAR', 5.5, 50],
    ['سالب خمسة ريالات سعودية وخمسون هللة', 'SAR', -5.5, 50],
  ] as const)('resolves bare unit %s by default', (text, currency, value, minor) => {
    expect(parseArabicAmount(text)).toEqual({ ok: true, value, currency, minor, matched: text, rest: '' })
  })

  it('keeps unmatched text after an amount in rest', () => {
    expect(parseArabicAmount('خمسة ريالات في المحفظة')).toEqual({
      ok: true, value: 5, currency: 'SAR', minor: 0, matched: 'خمسة ريالات', rest: 'في المحفظة',
    })
    expect(parseArabicAmount('مئة درهم إماراتي نقدًا')).toEqual({
      ok: true, value: 100, currency: 'AED', minor: 0, matched: 'مئة درهم إماراتي', rest: 'نقدًا',
    })
  })
})

describe('useArabicNumberWords', () => {
  it('reacts to text and options changes', () => {
    const text = ref<string | null>('ألفان وخمسة وعشرون')
    const { value, amount, error } = useArabicNumberWords(text)
    expect(value.value).toBe(2025)
    expect(error.value).toBeNull()
    expect(amount.value).toBeNull()

    text.value = 'خمسة ريالات سعودية وخمسون هللة'
    expect(value.value).toBe(5)
    expect(amount.value).toEqual({ ok: true, value: 5.5, currency: 'SAR', minor: 50, matched: 'خمسة ريالات سعودية وخمسون هللة', rest: '' })

    text.value = 'ثلاثة جنيهات مصرية وخمسة قروش'
    expect(value.value).toBe(3)
    expect(amount.value).toEqual({ ok: true, value: 3.05, currency: 'EGP', minor: 5, matched: 'ثلاثة جنيهات مصرية وخمسة قروش', rest: '' })
    expect(error.value).toBeNull()

    text.value = 'خمسة ريالات'
    expect(value.value).toBe(5)
    // A bare major unit resolves to its default currency (SAR for riyal).
    expect(amount.value).toEqual({ ok: true, value: 5, currency: 'SAR', minor: 0, matched: 'خمسة ريالات', rest: '' })

    text.value = 'كلام غير رقمي'
    expect(value.value).toBeNull()
    expect(error.value).toBe('no-match')

    text.value = null
    expect(value.value).toBeNull()
    expect(error.value).toBe('empty')
  })

  it('accepts getters and reactive options', () => {
    const text = ref('تلاتة')
    const dialects = ref<ArabicNumberWordsDialect[]>(['egyptian'])
    const { value, error } = useArabicNumberWords(() => text.value, () => ({ dialects: dialects.value }))
    expect(value.value).toBe(3)
    dialects.value = []
    expect(value.value).toBeNull()
    expect(error.value).toBe('no-match')
  })
})
