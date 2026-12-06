import { describe, expect, it } from 'vitest'
import type { TextFixOptions, TextIssueCode } from '../src/textfix'
import { findTextIssues, fixArabicText } from '../src/textfix'

// code, rule, source, original range, replacement
const examples: [TextIssueCode, keyof TextFixOptions, string, number, number, string][] = [
  ['letter-variant', 'letters', '📚کتاب', 2, 3, 'ك'],
  ['letter-variant', 'letters', 'علی', 2, 3, 'ي'],
  ['letter-variant', 'letters', '🇵🇰لاہور', 6, 7, 'ه'],
  ['letter-variant', 'letters', '📖خانۀ من', 5, 6, 'ه'],
  ['lookalike', 'lookalikes', '📚كتابl', 6, 7, 'ا'],
  ['lookalike', 'lookalikes', 'оندسة', 0, 1, 'ه'],
  ['lookalike', 'lookalikes', 'سlرة', 1, 2, 'ا'],
  ['lookalike', 'lookalikes', 'مоندس', 1, 2, 'ه'],
  ['presentation-form', 'presentationForms', 'سﻼم', 1, 2, 'لا'],
  ['presentation-form', 'presentationForms', 'ﷲ', 0, 1, 'الله'],
  ['tatweel', 'tatweel', '📚كـــتاب', 3, 6, 'ـ'],
  ['tatweel', 'tatweel', 'ـكتاب', 0, 1, ''],
  ['extra-space', 'spaces', '📚كتاب\u00A0 \u00A0جديد', 6, 9, ' '],
  ['extra-space', 'spaces', 'كتاب   جديد', 4, 7, ' '],
  ['bidi-control', 'bidiControls', 'اس\u061Cم', 2, 3, ''],
  ['zero-width', 'zeroWidth', 'م\u200Bريم', 1, 2, ''],
]

describe('Arabic text cleanup', () => {
  it.each(examples)('reports %s on the original text (%s: %s) and respects its flag', (code, flag, text, start, end, suggested) => {
    expect(findTextIssues(text)).toEqual([{ code, start, end, found: text.slice(start, end), suggested }])
    expect(fixArabicText(text)).toBe(text.slice(0, start) + suggested + text.slice(end))
    const disabled = { [flag]: false }
    expect(findTextIssues(text, disabled)).toEqual([])
    expect(fixArabicText(text, disabled)).toBe(text)
  })

  it('never partially fixes a Latin or Cyrillic word, even when glued to Arabic', () => {
    const text = 'ID علي و Vue و фото، ali مlookن مPythonPythonن Pythonعربي عربيPython عربيhello lomaعلي мироكتاب كتابоо، oo libro'
    expect(findTextIssues(text)).toEqual([])
    expect(fixArabicText('عليo lكتاب، سIرة مoندس سІرة سӀرة')).toBe('عليه اكتاب، سارة مهندس سارة سارة')
    expect(fixArabicText('🙂lعليо! ٢oم، فl١')).toBe('🙂اعليه! ٢هم، فا١')
    expect(fixArabicText('مُоَنَة')).toBe('مُهَنَة') // vocalisation belongs to the word
  })

  it('keeps one kashida between Arabic letters but no stray or repeated stretch', () => {
    const text = 'ـكـتابــ ـ جَــمِيلـ\nــ۲ـسـ!'
    expect(fixArabicText(text)).toBe('كـتاب جَـمِيل\n۲س!')
    expect(fixArabicText('ـكـتابــ ـ جَــمِيلـ', { tatweel: false })).toBe('ـكـتابــ ـ جَــمِيلـ')
    expect(findTextIssues('كـتاب جَـمِيل')).toEqual([])
    expect(fixArabicText('كًـ\u200Bـِتاب')).toBe('كًـِتاب')
    expect(fixArabicText('مﹷب')).toBe('مـَب') // U+FE77 expands to tatweel + fatha
    expect(fixArabicText('ﹷب')).toBe('َب')
  })

  it('normalizes NBSP, even next to a removed stretch or control; preserves line boundaries', () => {
    const text = '\u00A0عنوان \u00A0ـ\u202E\u00A0 جديد\n\u00A0\u00A0نعم\t'
    expect(fixArabicText(text)).toBe(' عنوان جديد\n نعم\t')
    expect(fixArabicText('a \u00A0\u00A0 b', { spaces: false })).toBe('a \u00A0\u00A0 b')
  })

  it('honours locale exceptions, including after unfolding a shaped letter', () => {
    const persian = 'من یک کتاب می\u200Cخوانم'
    expect(fixArabicText(persian, { locale: 'FA-ir' })).toBe(persian)
    const urdu = 'یہ کتاب میری ہے'
    expect(findTextIssues(urdu, { locale: 'ur-PK' })).toEqual([])
    for (const locale of ['ur', 'fa']) {
      expect(fixArabicText('ﮎ ﯼ ﮦ ﮤ', { locale })).toBe('ک ی ہ ۀ')
      expect(findTextIssues('ک ی ہ ۀ', { locale })).toEqual([])
    }
    expect(fixArabicText('ﮎ ﯼ ﮦ ﮤ')).toBe('ك ي ه ه')
    expect(fixArabicText('می\u200Cروم', { locale: 'ar-EG' })).toBe('ميروم')
    expect(fixArabicText('لا\u200Cہور', { locale: 'ur' })).toBe('لاہور')
  })

  it('identifies every bidi control and stray zero-width character without breaking emoji', () => {
    const controls = '\u061C\u200E\u200F\u202A\u202B\u202C\u202D\u202E\u2066\u2067\u2068\u2069'
    const zero = '\u200B\u200C\u200D\u2060\uFEFF'
    const emoji = '🏳️‍🌈👩🏽‍💻👨‍👩‍👧‍👧'
    const text = `${emoji}${controls}علي${zero}`
    const issues = findTextIssues(text)
    expect(issues.map(i => [i.code, i.found])).toEqual([
      ...Array.from(controls, ch => ['bidi-control', ch]),
      ...Array.from(zero, ch => ['zero-width', ch]),
    ])
    expect(issues[0]!.start).toBe(emoji.length)
    expect(fixArabicText(text)).toBe(`${emoji}علي`)
  })

  it('preserves teshkeel, digit shapes, paragraph whitespace, and non-Arabic compatibility characters', () => {
    const text = ' إِلَى\tمَكّة\n١٢٣ ABC ① ﬀ ﷽ \uFE10 '
    expect(findTextIssues(text)).toEqual([])
    expect(fixArabicText('   قال  \n    نعم  ')).toBe(' قال \n نعم ')
  })

  it('maps interleaved expansions and deletions to ordered non-overlapping original UTF-16 ranges', () => {
    const text = '🪴ﻻ\u200Bo\u200Clم\u2069  ـ ﷼'
    const issues = findTextIssues(text)
    expect(issues.map(i => [i.start, i.end, i.suggested])).toEqual([
      [2, 3, 'لا'], [3, 4, ''], [4, 5, 'ه'], [5, 6, ''], [6, 7, 'ا'],
      [8, 9, ''], [9, 11, ' '], [11, 12, ''], [12, 13, ''], [13, 14, 'ريال'],
    ])
    for (const { start, end, found } of issues) expect(text.slice(start, end)).toBe(found)
    expect(fixArabicText(text)).toBe('🪴لاهام ريال')
  })

  it('is idempotent across rule combinations, even for generated variants, marks and spaces', () => {
    const text = '🏳️‍🌈 می\u200Cروم  \u202E  ﹶـ ﳳ\u200BﻻІأlﯼ  \u200Dم ﷼ورق\noـم، عليـl، كتّــ\u200Bـاب، ۀ  ـ\u00A0ـ Pythonعربي'
    const flags = ['letters', 'lookalikes', 'presentationForms', 'tatweel', 'spaces', 'bidiControls', 'zeroWidth'] as const
    for (let mask = 0; mask < 2 ** flags.length; mask++) {
      const options = Object.fromEntries(flags.map((flag, i) => [flag, Boolean(mask & (1 << i))]))
      const fixed = fixArabicText(text, options)
      const replay = findTextIssues(text, options).reduceRight(
        (s, { start, end, suggested }) => s.slice(0, start) + suggested + s.slice(end), text,
      )
      expect(replay).toBe(fixed)
      expect(findTextIssues(fixed, options)).toEqual([])
      expect(fixArabicText(fixed, options)).toBe(fixed)
    }
  })

  it('does not throw on malformed input, unpaired surrogates or unusable options', () => {
    for (const text of [null, undefined, '', {}, 42, Symbol()]) {
      expect(findTextIssues(text as string)).toEqual([])
      expect(fixArabicText(text as string)).toBe('')
    }
    const text = '\uD800📚\uDC00ﮎ'
    expect(fixArabicText(text)).toBe('\uD800📚\uDC00ك')
    const options = { get locale(): string { throw new Error('bad options') } }
    expect(findTextIssues(text, options)).toEqual([])
    expect(fixArabicText(text, options)).toBe(text)
  })
})
