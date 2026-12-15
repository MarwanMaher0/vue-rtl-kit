import { describe, expect, it } from 'vitest'
import type { PunctuationOptions } from '../src/punctuation'
import { findPunctuationIssues, localizePunctuation } from '../src/punctuation'

const typography = { quotes: 'guillemets', ellipsis: true } as const

function check(source: string, expected: string, options?: PunctuationOptions) {
  const issues = findPunctuationIssues(source, options)
  let previousEnd = 0
  for (const { index, length, found, suggestion } of issues) {
    expect(index).toBeGreaterThanOrEqual(previousEnd)
    expect(source.slice(index, index + length)).toBe(found)
    expect(suggestion).not.toBe(found)
    previousEnd = index + length
  }
  const applied = issues.reduceRight((result, { index, length, suggestion }) =>
    result.slice(0, index) + suggestion + result.slice(index + length), source)
  expect(applied).toBe(expected)
  expect(localizePunctuation(source, options)).toBe(expected)
  expect(localizePunctuation(expected, options)).toBe(expected)
  expect(findPunctuationIssues(expected, options)).toEqual([])
}

describe('punctuation in pasted text', () => {
  it('accepts empty, null and malformed input without throwing', () => {
    for (const source of ['', null, undefined, 123 as unknown as string]) {
      expect(localizePunctuation(source)).toBe('')
      expect(findPunctuationIssues(source)).toEqual([])
    }
    check(',;?!...٪', ',;?!...٪')
    check('...', '…', typography)
    check('\uD800مرحبا?', '\uD800مرحبا؟')
  })

  it('uses the preceding strong script, not the paragraph direction or the nearest digit', () => {
    check('نعم,Hello, world; why? طبعًا ;هل أنت هنا 123?', 'نعم، Hello, world; why? طبعًا؛ هل أنت هنا 123؟')
    check('123? سلام ١٢? OK ١٢? שלום, بله; خوب?', '123? سلام ١٢؟ OK ١٢? שלום, بله؛ خوب؟')
    check('أهلاً🙂,كيف حالك?', 'أهلاً🙂، كيف حالك؟')
    check('أهلاً، كيف حالك؟', 'أهلاً, كيف حالك?', { to: 'latin' })
  })

  it('adjusts the resulting Arabic marks only, without trimming lines or adding trailing spaces', () => {
    check('س  ،ص\u00A0;ع ؟ب?\nم ,🙂', 'س، ص؛ ع؟ ب؟\nم،🙂')
    check('هل ,هذا؛صحيح ?', 'هل ،هذا؛صحيح ؟', { spacing: false })
    check('نعم،𐐀', 'نعم، 𐐀')
    check('واحد،٢؟!', 'واحد،٢؟!')
  })

  it('distinguishes numeric separators from prose even without a preceding word', () => {
    check('١,٢٣٤.٥٠% و ۱۲,۳۴۵.۶% و 25% و %', '١٬٢٣٤٫٥٠٪ و ۱۲٬۳۴۵٫۶٪ و 25% و %')
    check('١٬٢٣٤٫٥٠٪', '١,٢٣٤.٥٠%', { to: 'latin' })
    check('الوقت 10:30 والسعر 1,234.50 أو 3.5%?', 'الوقت 10:30 والسعر 1,234.50 أو 3.5%؟')
    check('عدد ٣,ثم ٣. و 1,٢ و ٣.4', 'عدد ٣، ثم ٣. و 1,٢ و ٣.4')
  })

  it('skips URL queries, email, code spans and Latin phrases for all rules', () => {
    const protectedText = [
      'https://example.com/بحث?س=١,٢&ن=٣.٤%...#نهاية?', 'www.example.org/س?ع=١%',
      'example.com/بحث?ن=١,٢%', 'a+b@example.org', 'مستخدم...آخر@مثال.مصر',
      '`fn("نعم,هل?")...`', '`` `س?` ١% ``',
      'Hello, world... "How, exactly?"',
    ].join(' ')
    check(`قال, ${protectedText} ثم سأل?`, `قال، ${protectedText} ثم سأل؟`, typography)
    check('Hello،world؟ "OK"... A؛B', 'Hello،world؟ "OK"... A؛B', { ...typography, to: 'latin' })
  })

  it('keeps quote style and dots by default; only converts matched pairs in logical order', () => {
    check('قال "نعم..."', 'قال "نعم..."')
    check('قال "سأل “متى?” ثم ذهب..."', 'قال «سأل «متى؟» ثم ذهب…»', typography)
    check('"قال "أهلا" لي"', '«قال «أهلا» لي»', typography)
    check('“قال “أهلا” لي” و"سلام"', '«قال «أهلا» لي» و«سلام»', typography)
    check('«قال «أهلا» لي»', '“قال “أهلا” لي”', { quotes: 'curly' })
    check('“قال «أهلا» لي”', '"قال "أهلا" لي"', { quotes: 'straight' })
    check('”نص “خطأ»', '”نص “خطأ»', typography)
    check('"نعم" ثم "لا', '«نعم» ثم "لا', typography)
    check('«عبارة بلا نهاية', '«عبارة بلا نهاية', { quotes: 'straight' })
  })

  it('reports separate edits at original UTF-16 offsets, including insertions and deletions', () => {
    expect(findPunctuationIssues('🙂س  ,ص?')).toEqual([
      { code: 'spacing', index: 3, length: 2, found: '  ', suggestion: '' },
      { code: 'comma', index: 5, length: 1, found: ',', suggestion: '،' },
      { code: 'spacing', index: 6, length: 0, found: '', suggestion: ' ' },
      { code: 'question', index: 7, length: 1, found: '?', suggestion: '؟' },
    ])
    const sample = 'قال "ثمنه ١,٢٣٤.٥% ;حقا?..."'
    expect(findPunctuationIssues(sample, typography).map(issue => issue.code)).toEqual([
      'quote', 'decimal', 'decimal', 'percent', 'spacing', 'semicolon', 'spacing', 'question', 'ellipsis', 'quote',
    ])
    check(sample, 'قال «ثمنه ١٬٢٣٤٫٥٪؛ حقا؟…»', typography)
  })

  it.each(['نعم, شكرا; هل تكفي?', 'قال "الخصم ١,٢٠٠.٥%"... ممتاز?', 'واحد ،اثنان؛ثلاثة؟'])('round trips %s via Latin', (source) => {
    const arabic = localizePunctuation(source, typography)
    const latin = localizePunctuation(arabic, { to: 'latin', quotes: 'straight' })
    expect(latin).not.toMatch(/[،؛؟٪٫٬«»]/u)
    check(latin, arabic, typography)
  })
})
