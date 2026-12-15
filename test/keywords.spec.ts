import { describe, expect, it, vi } from 'vitest'
import { foldSearchText } from '../src/search'
import { stripBidiControls } from '../src/bidi'
import { extractKeywords, lightStem, stopwordsFor, tokenizeArabic } from '../src/keywords'
import { arabicKeywordsFixture, arabicKeywordsTopFive } from './fixtures/arabic-keywords'

const TATWEEL = /\u0640/g

describe('tokenizeArabic', () => {
  it('returns word tokens whose offsets index the original input', () => {
    const text = 'الكتاب كتاب'
    const tokens = tokenizeArabic(text)
    expect(tokens.map(t => t.text)).toEqual(['الكتاب', 'كتاب'])
    expect(tokens.map(t => [t.start, t.end])).toEqual([[0, 6], [7, 11]])
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text)
      expect(token.folded).toBe(foldSearchText(token.text))
    }
  })

  it('keeps harakat in the surface text but folds them away in folded', () => {
    const [token] = tokenizeArabic('مُحَمَّدٌ')
    expect(token!.text).toBe('مُحَمَّدٌ')
    expect(token!.folded).toBe('محمد')
  })

  it('strips bidi controls and tatweel from the surface while offsets still span them', () => {
    const text = 'عـبـدالله\u200F في الْقَاهِرَةِ'
    const tokens = tokenizeArabic(text)
    expect(tokens.map(t => t.text)).toEqual(['عبدالله', 'في', 'الْقَاهِرَةِ'])
    for (const token of tokens) {
      expect(stripBidiControls(text.slice(token.start, token.end)).replace(TATWEEL, '')).toBe(token.text)
    }
  })

  it('splits at the Arabic comma, semicolon and question mark without spaces', () => {
    const tokens = tokenizeArabic('كتاب،كتاب؛كتاب؟كتاب')
    expect(tokens.map(t => t.text)).toEqual(['كتاب', 'كتاب', 'كتاب', 'كتاب'])
  })

  it('drops digit-only tokens by default and keeps them with keepNumbers', () => {
    expect(tokenizeArabic('كتاب ١٢٣ 5').map(t => t.folded)).toEqual(['كتاب'])
    expect(tokenizeArabic('كتاب ١٢٣ ٥', { keepNumbers: true }).map(t => t.folded)).toEqual(['كتاب', '123'])
  })

  it('honours minLength on the folded length', () => {
    expect(tokenizeArabic('في كتاب و').map(t => t.folded)).toEqual(['في', 'كتاب'])
    expect(tokenizeArabic('في كتاب و', { minLength: 3 }).map(t => t.folded)).toEqual(['كتاب'])
  })

  it('keeps Latin words by default and drops them with includeLatin false', () => {
    expect(tokenizeArabic('كتاب hello').map(t => t.folded)).toEqual(['كتاب', 'hello'])
    expect(tokenizeArabic('كتاب hello', { includeLatin: false }).map(t => t.folded)).toEqual(['كتاب'])
  })

  it('splits a mixed Arabic/Latin or Arabic/digit run into script-homogeneous tokens', () => {
    expect(tokenizeArabic('كلمةword').map(t => t.folded)).toEqual(['كلمه', 'word'])
    expect(tokenizeArabic('كتاب١٢٣', { keepNumbers: true }).map(t => t.folded)).toEqual(['كتاب', '123'])
  })

  it('returns [] for empty, null, undefined and non-string input', () => {
    expect(tokenizeArabic('')).toEqual([])
    expect(tokenizeArabic(null)).toEqual([])
    expect(tokenizeArabic(undefined)).toEqual([])
    expect(tokenizeArabic(42 as unknown as string)).toEqual([])
  })

  it('falls back to the script-run regex when Intl.Segmenter is unavailable', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(Intl, 'Segmenter')
    Object.defineProperty(Intl, 'Segmenter', { value: undefined, configurable: true })
    vi.resetModules()
    try {
      const fresh = await import('../src/keywords')
      const text = 'الْكِتَابُ، كِتَابٌ؛ كتاب؟ كتاب'
      const tokens = fresh.tokenizeArabic(text)
      expect(tokens.map(t => t.folded)).toEqual(['الكتاب', 'كتاب', 'كتاب', 'كتاب'])
      for (const token of tokens) {
        expect(stripBidiControls(text.slice(token.start, token.end)).replace(TATWEEL, '')).toBe(token.text)
      }
    }
    finally {
      if (descriptor) Object.defineProperty(Intl, 'Segmenter', descriptor)
      vi.resetModules()
    }
  })
})

describe('lightStem', () => {
  it('strips the alef-lam article and the conjunction prefixes', () => {
    expect(lightStem('الكتاب')).toBe('كتاب')
    expect(lightStem('والكتاب')).toBe('كتاب')
    expect(lightStem('بالكتاب')).toBe('كتاب')
    expect(lightStem('كالقمر')).toBe('قمر')
    expect(lightStem('فالبيت')).toBe('بيت')
    expect(lightStem('للمدرسة')).toBe('مدرس')
    expect(lightStem('وكتاب')).toBe('كتاب')
  })

  it('strips at most one prefix', () => {
    expect(lightStem('وللكتاب')).toBe('للكتاب')
  })

  it('strips up to two suffixes', () => {
    expect(lightStem('كتاباتهم')).toBe('كتاب')
    expect(lightStem('معلمون')).toBe('معلم')
    expect(lightStem('معلمين')).toBe('معلم')
    expect(lightStem('مدرسة')).toBe('مدرس')
    expect(lightStem('مصرية')).toBe('مصر')
    expect(lightStem('كتابي')).toBe('كتاب')
  })

  it('never leaves fewer than three letters', () => {
    expect(lightStem('ولد')).toBe('ولد')
    expect(lightStem('علي')).toBe('علي')
    expect(lightStem('قلم')).toBe('قلم')
    expect(lightStem('هي')).toBe('هي')
  })

  it('groups a singular with alef-lam and its regular plurals under one stem', () => {
    const stems = ['المعلم', 'المعلمون', 'المعلمين', 'معلم'].map(word => lightStem(word))
    expect(new Set(stems).size).toBe(1)
    expect(stems[0]).toBe('معلم')
  })

  it('works on folded text, so harakat and alef variants do not change the stem', () => {
    expect(lightStem('الْمُعَلِّمُونَ')).toBe('معلم')
    expect(lightStem('المعلمون')).toBe('معلم')
    expect(lightStem('أحمد')).toBe('احمد')
  })

  it('returns Latin words lowercased and unchanged', () => {
    expect(lightStem('Hello')).toBe('hello')
    expect(lightStem('VUE')).toBe('vue')
  })

  it('only folds when level is none', () => {
    expect(lightStem('الكتاب', { level: 'none' })).toBe('الكتاب')
    expect(lightStem('مُحَمَّد', { level: 'none' })).toBe('محمد')
  })

  it('returns empty for empty or non-string input', () => {
    expect(lightStem('')).toBe('')
    expect(lightStem(null)).toBe('')
    expect(lightStem(undefined)).toBe('')
  })
})

describe('stopwordsFor', () => {
  it('returns at least 120 folded Arabic entries covering the required classes', () => {
    const ar = stopwordsFor('ar')
    expect(ar.size).toBeGreaterThanOrEqual(120)
    for (const word of ['في', 'من', 'على', 'إلى', 'عن', 'هو', 'هي', 'هذا', 'الذي', 'هل', 'كيف', 'متى', 'أين', 'لماذا', 'و', 'أو', 'ثم', 'لكن', 'قد', 'لقد', 'سوف', 'أن', 'كان', 'ليس', 'لا', 'لم', 'لن']) {
      expect(ar.has(foldSearchText(word)), word).toBe(true)
    }
    for (const entry of ar) expect(entry).toBe(foldSearchText(entry))
  })

  it('returns a folded English set and resolves region tags to the primary language', () => {
    const en = stopwordsFor('en')
    expect(en.size).toBeGreaterThan(50)
    expect(en.has('the')).toBe(true)
    expect(en.has('and')).toBe(true)
    expect(stopwordsFor('ar-EG').size).toBe(stopwordsFor('ar').size)
    expect(stopwordsFor('en-US').has('the')).toBe(true)
  })

  it('returns an empty frozen set for an unknown locale', () => {
    expect(stopwordsFor('xx').size).toBe(0)
    expect(Object.isFrozen(stopwordsFor('xx'))).toBe(true)
  })

  it('returns frozen, immutable sets and caches them per language', () => {
    const ar = stopwordsFor('ar')
    expect(Object.isFrozen(ar)).toBe(true)
    expect(stopwordsFor('ar')).toBe(ar)
    expect(() => (ar as unknown as { add: (v: string) => void }).add('x')).toThrow()
    expect(() => (ar as unknown as { delete: (v: string) => void }).delete('في')).toThrow()
    expect(() => (ar as unknown as { clear: () => void }).clear()).toThrow()
  })
})

describe('extractKeywords', () => {
  it('returns the most frequent surface form, stem, count, score and positions', () => {
    const keywords = extractKeywords('الكتاب كتاب الكتاب', { limit: 1 })
    expect(keywords).toHaveLength(1)
    expect(keywords[0]!.term).toBe('الكتاب')
    expect(keywords[0]!.stem).toBe('كتاب')
    expect(keywords[0]!.count).toBe(3)
    expect(keywords[0]!.score).toBe(6)
    expect(keywords[0]!.positions).toEqual([0, 7, 12])
  })

  it('groups forms with and without harakat under one stem', () => {
    const keywords = extractKeywords('مُحَمَّدٌ محمد مُحَمَّد', { limit: 1 })
    expect(keywords[0]!.count).toBe(3)
    expect(keywords[0]!.stem).toBe('محمد')
  })

  it('groups a singular with alef-lam and its regular plurals', () => {
    const keywords = extractKeywords('المعلم المعلمون المعلمين', { limit: 1 })
    expect(keywords[0]!.stem).toBe('معلم')
    expect(keywords[0]!.count).toBe(3)
  })

  it('scores term frequency boosted by an early first occurrence', () => {
    // count * (1 + 1 / (1 + firstTokenIndex)), rounded to four decimals.
    const keywords = extractKeywords('كتاب كتاب قلم', { limit: 2 })
    expect(keywords[0]!.term).toBe('كتاب')
    expect(keywords[0]!.score).toBe(4) // 2 * (1 + 1/1)
    expect(keywords[1]!.term).toBe('قلم')
    expect(keywords[1]!.score).toBe(1.3333) // 1 * (1 + 1/3)
  })

  it('removes stopwords for the locale and honours a custom stopword list', () => {
    expect(extractKeywords('في من على إلى')).toEqual([])
    expect(extractKeywords('الكتاب كتاب', { stopwords: ['الكتاب'] }).map(k => k.term)).toEqual(['كتاب'])
    expect(extractKeywords('the book a book', { locale: 'en' }).map(k => k.term)).toEqual(['book'])
  })

  it('extracts Latin words inside Arabic and folds their case', () => {
    const keywords = extractKeywords('تعلم Vue و React ثم vue', { limit: 5 })
    const vue = keywords.find(k => k.stem === 'vue')
    expect(vue!.count).toBe(2)
    expect(vue!.term).toBe('Vue')
  })

  it('drops numbers by default', () => {
    const keywords = extractKeywords('كتاب ١٢٣ كتاب 456')
    expect(keywords.map(k => k.stem)).toEqual(['كتاب'])
  })

  it('respects limit and minCount', () => {
    const text = 'كتاب كتاب كتاب قلم قلم دفتر'
    expect(extractKeywords(text, { limit: 2 })).toHaveLength(2)
    expect(extractKeywords(text, { minCount: 2 }).map(k => k.stem)).toEqual(['كتاب', 'قلم'])
    expect(extractKeywords(text, { limit: 0 })).toEqual([])
  })

  it('sorts by score, then first position, then a locale-aware term comparison', () => {
    const keywords = extractKeywords('قلم قلم كتاب كتاب', { limit: 2 })
    // Both count 2; قلم is seen first, so it ranks first.
    expect(keywords.map(k => k.term)).toEqual(['قلم', 'كتاب'])
  })

  it('extracts bigrams of adjacent non-stopword tokens in the same sentence', () => {
    const keywords = extractKeywords('الكتاب الجميل كتاب جميل', { ngrams: 2 })
    expect(keywords[0]!.stem).toBe('كتاب جميل')
    expect(keywords[0]!.count).toBe(2)
    // A stopword between two words breaks adjacency.
    expect(extractKeywords('الكتاب في المكتبة', { ngrams: 2 })).toEqual([])
  })

  it('does not join bigrams across a sentence boundary', () => {
    const keywords = extractKeywords('الكتاب جميل. كتاب جميل', { ngrams: 2 })
    // Both valid bigrams share the stem "كتاب جميل"; none crosses the full stop.
    expect(keywords).toHaveLength(1)
    expect(keywords[0]!.count).toBe(2)
    expect(extractKeywords('الكتاب! جميل', { ngrams: 2 })).toEqual([])
  })

  it('returns [] for empty, null and stopword-only input', () => {
    expect(extractKeywords('')).toEqual([])
    expect(extractKeywords(null)).toEqual([])
    expect(extractKeywords(undefined)).toEqual([])
    expect(extractKeywords('في من على إلى عن')).toEqual([])
  })
})

describe('300-word Arabic fixture', () => {
  it('contains exactly 300 words', () => {
    expect(arabicKeywordsFixture.split(/\s+/).filter(Boolean)).toHaveLength(300)
  })

  it('yields the expected top five keywords', () => {
    const top = extractKeywords(arabicKeywordsFixture, { limit: 5 })
      .map(({ term, stem, count, score }) => ({ term, stem, count, score }))
    expect(top).toEqual(arabicKeywordsTopFive)
  })

  it('round-trips every token offset against the original text', () => {
    const tokens = tokenizeArabic(arabicKeywordsFixture)
    expect(tokens.length).toBeGreaterThan(200)
    for (const token of tokens) {
      expect(stripBidiControls(arabicKeywordsFixture.slice(token.start, token.end)).replace(TATWEEL, '')).toBe(token.text)
      expect(token.folded).toBe(foldSearchText(token.text))
      expect(token.end).toBeGreaterThan(token.start)
    }
  })
})