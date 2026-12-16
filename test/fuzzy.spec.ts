import { describe, expect, it } from 'vitest'
import type { FuzzyMatchResult } from '../src/fuzzy'
import { arabicDistance, fuzzyMatch, fuzzyScore, suggestClosest } from '../src/fuzzy'

/* ------------------------------------------------------------------ *
 * An independent reference implementation of the documented cost model,
 * written as a plain full matrix with no early exit and no cost scaling,
 * so the table below cannot simply restate `arabicDistance`.
 * ------------------------------------------------------------------ */

const CONFUSABLE_GROUPS: readonly (readonly number[])[] = [
  [0x0622, 0x0623, 0x0625, 0x0627],
  [0x064A, 0x0649],
  [0x0629, 0x0647],
]

function inSameGroup(x: number, y: number): boolean {
  return x !== y && CONFUSABLE_GROUPS.some(group => group.includes(x) && group.includes(y))
}

function isIgnorable(cp: number): boolean {
  return cp === 0x0640 || /\p{M}/u.test(String.fromCodePoint(cp))
}

function toPoints(text: string): number[] {
  return [...text.normalize('NFKC').toLowerCase()].map(ch => ch.codePointAt(0)!)
}

function referenceDistance(a: string, b: string): number {
  const left = toPoints(a)
  const right = toPoints(b)
  const m = left.length
  const n = right.length
  const d: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))
  for (let i = 1; i <= m; i++) d[i]![0] = d[i - 1]![0]! + (isIgnorable(left[i - 1]!) ? 0 : 1)
  for (let j = 1; j <= n; j++) d[0]![j] = d[0]![j - 1]! + (isIgnorable(right[j - 1]!) ? 0 : 1)
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      let substitution = 1
      if (left[i - 1] === right[j - 1]) substitution = 0
      else if (inSameGroup(left[i - 1]!, right[j - 1]!)) substitution = 0.2
      else if (isIgnorable(left[i - 1]!) && isIgnorable(right[j - 1]!)) substitution = 0
      let best = Math.min(
        d[i - 1]![j]! + (isIgnorable(left[i - 1]!) ? 0 : 1),
        d[i]![j - 1]! + (isIgnorable(right[j - 1]!) ? 0 : 1),
        d[i - 1]![j - 1]! + substitution,
      )
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        best = Math.min(best, d[i - 2]![j - 2]! + 1)
      }
      d[i]![j] = best
    }
  }
  return Math.round(d[m]![n]! * 1000) / 1000
}

/** Plain, unweighted Levenshtein over code points, for the "never worse" check. */
function plainLevenshtein(a: string, b: string): number {
  const left = toPoints(a)
  const right = toPoints(b)
  let prev = Array.from({ length: right.length + 1 }, (_, j) => j)
  for (let i = 1; i <= left.length; i++) {
    const cur = [i]
    for (let j = 1; j <= right.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (left[i - 1] === right[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[right.length]!
}

interface TypoPair {
  a: string
  b: string
  expected: number
}

/** Sixty Arabic (and mixed) typo pairs with their hand-checked distances. */
const TYPO_PAIRS: readonly TypoPair[] = [
  { a: 'محمد', b: 'محمد', expected: 0 },
  { a: 'محمد', b: 'محمود', expected: 1 },
  { a: 'احمد', b: 'أحمد', expected: 0.2 },
  { a: 'أحمد', b: 'إحمد', expected: 0.2 },
  { a: 'آدم', b: 'ادم', expected: 0.2 },
  { a: 'إبراهيم', b: 'ابراهيم', expected: 0.2 },
  { a: 'ابراهيم', b: 'إبراهيم', expected: 0.2 },
  { a: 'فاطمة', b: 'فاطمه', expected: 0.2 },
  { a: 'مصطفى', b: 'مصطفي', expected: 0.2 },
  { a: 'ليلى', b: 'ليلي', expected: 0.2 },
  { a: 'سعيد', b: 'سعيد', expected: 0 },
  { a: 'خالد', b: 'خالد', expected: 0 },
  { a: 'عبدالله', b: 'عبد الله', expected: 1 },
  { a: 'عبد الله', b: 'عبدالله', expected: 1 },
  { a: 'مُحَمَّد', b: 'محمد', expected: 0 },
  { a: 'محمّد', b: 'محمد', expected: 0 },
  { a: 'عـبـدالله', b: 'عبدالله', expected: 0 },
  { a: 'عبدالرحمن', b: 'عبد الرحمن', expected: 1 },
  { a: 'سارة', b: 'ساره', expected: 0.2 },
  { a: 'نورة', b: 'نوره', expected: 0.2 },
  { a: 'هند', b: 'هند', expected: 0 },
  { a: 'يوسف', b: 'يوسف', expected: 0 },
  { a: 'يوسف', b: 'يوسيف', expected: 1 },
  { a: 'مريم', b: 'ماريا', expected: 2 },
  { a: 'كتاب', b: 'كتيب', expected: 1 },
  { a: 'كتاب', b: 'كتب', expected: 1 },
  { a: 'مدرسة', b: 'مدرسه', expected: 0.2 },
  { a: 'مدرسة', b: 'مدارس', expected: 2 },
  { a: 'سيارة', b: 'سياره', expected: 0.2 },
  { a: 'هاتف', b: 'هاتف', expected: 0 },
  { a: 'هاتف', b: 'هتف', expected: 1 },
  { a: 'عنوان', b: 'عنوان', expected: 0 },
  { a: 'عنوان', b: 'عناوين', expected: 2 },
  { a: 'رقم', b: 'رقم', expected: 0 },
  { a: 'رقم', b: 'ررقم', expected: 1 },
  { a: '١٢٣', b: '123', expected: 3 },
  { a: '٤٥٦', b: '456', expected: 3 },
  { a: '١٢٣', b: '١٢٤', expected: 1 },
  { a: 'الرياض', b: 'الرياض', expected: 0 },
  { a: 'الريـاض', b: 'الرياض', expected: 0 },
  { a: 'القاهرة', b: 'القاهره', expected: 0.2 },
  { a: 'دبي', b: 'دبى', expected: 0.2 },
  { a: 'دبي', b: 'دبي', expected: 0 },
  { a: 'الكويت', b: 'الكويت', expected: 0 },
  { a: 'اسامة', b: 'أسامة', expected: 0.2 },
  { a: 'اسماعيل', b: 'إسماعيل', expected: 0.2 },
  { a: 'اسماعيل', b: 'اسماعل', expected: 1 },
  { a: 'احمد', b: 'احدم', expected: 1 },
  { a: 'سلمى', b: 'سلما', expected: 1 },
  { a: 'جمال', b: 'جمال', expected: 0 },
  { a: 'جمال', b: 'جماد', expected: 1 },
  { a: 'وليد', b: 'وليد', expected: 0 },
  { a: 'وليد', b: 'ولبد', expected: 1 },
  { a: 'رامي', b: 'رامى', expected: 0.2 },
  { a: 'هشام', b: 'هشم', expected: 1 },
  { a: 'منصور', b: 'منصر', expected: 1 },
  { a: 'Hello', b: 'hello', expected: 0 },
  { a: 'Vue', b: 'vue', expected: 0 },
  { a: 'Ahmed محمد', b: 'ahmed محمد', expected: 0 },
  { a: 'iPhone ١٥', b: 'iphone 15', expected: 2 },
]

/** Deterministic PRNG so the property tests never flake. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ALPHABET = [
  'م', 'ح', 'م', 'د', 'ا', 'أ', 'إ', 'آ', 'ي', 'ى', 'ة', 'ه', 'و', 'ؤ', 'ئ', 'ء',
  'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'س', 'ش', 'ص', 'ط', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'ن',
  '\u064E', '\u0650', '\u0652', '\u0640', ' ', 'a', 'B', 'z', '1', '٢', '9', '😀',
]

function randomString(random: () => number, maxLength: number): string {
  const length = Math.floor(random() * (maxLength + 1))
  let out = ''
  for (let i = 0; i < length; i++) {
    out += ALPHABET[Math.floor(random() * ALPHABET.length)]!
  }
  return out
}

describe('arabicDistance', () => {
  it('returns 0 for identical strings and for two empty strings', () => {
    expect(arabicDistance('محمد', 'محمد')).toBe(0)
    expect(arabicDistance('', '')).toBe(0)
    expect(arabicDistance(null, undefined)).toBe(0)
    expect(arabicDistance('مُحَمَّدٌ', 'مُحَمَّدٌ')).toBe(0)
  })

  it('charges 1 for an insertion, a deletion, an unrelated substitution and a swap', () => {
    expect(arabicDistance('محمد', 'محمود')).toBe(1)
    expect(arabicDistance('هشام', 'هشم')).toBe(1)
    expect(arabicDistance('كتاب', 'كتيب')).toBe(1)
    expect(arabicDistance('احمد', 'احدم')).toBe(1)
    expect(arabicDistance('', 'محمد')).toBe(4)
    expect(arabicDistance('محمد', '')).toBe(4)
  })

  it('charges 0.2 inside each confusable group', () => {
    expect(arabicDistance('احمد', 'أحمد')).toBe(0.2)
    expect(arabicDistance('احمد', 'إحمد')).toBe(0.2)
    expect(arabicDistance('آدم', 'ادم')).toBe(0.2)
    expect(arabicDistance('فاطمة', 'فاطمه')).toBe(0.2)
    expect(arabicDistance('مصطفى', 'مصطفي')).toBe(0.2)
    // Outside the groups a variant is a full substitution.
    expect(arabicDistance('سلمى', 'سلما')).toBe(1)
    expect(arabicDistance('مؤمن', 'مومن')).toBe(1)
  })

  it('charges 0 for diacritics and tatweel', () => {
    expect(arabicDistance('مُحَمَّدٌ', 'محمد')).toBe(0)
    expect(arabicDistance('عـبـدالله', 'عبدالله')).toBe(0)
    expect(arabicDistance('الريـاض', 'الرياض')).toBe(0)
    // A diacritic is free in both directions.
    expect(arabicDistance('مُحَمَّدٌ', 'محمّد')).toBe(0)
  })

  it('compares Latin case-insensitively and counts code points, not UTF-16 units', () => {
    expect(arabicDistance('Hello', 'hello')).toBe(0)
    expect(arabicDistance('Vue', 'VUE')).toBe(0)
    expect(arabicDistance('😀', '😀😀')).toBe(1)
    expect(arabicDistance('😀', '🙂')).toBe(1)
  })

  it('applies NFKC before comparing', () => {
    expect(arabicDistance('\uFEFB', 'لا')).toBe(0)
    expect(arabicDistance('ﻻ', 'لأ')).toBe(0.2)
  })

  it('stops early above maxDistance and stays exact within the bound', () => {
    expect(arabicDistance('محمد', 'محمود', { maxDistance: 0.5 })).toBe(Infinity)
    expect(arabicDistance('محمد', 'محمود', { maxDistance: 1 })).toBe(1)
    expect(arabicDistance('خالد', 'محمد', { maxDistance: 2 })).toBe(Infinity)
    expect(arabicDistance('خالد', 'محمد', { maxDistance: 3 })).toBe(3)
    expect(arabicDistance('محمد', 'محمد', { maxDistance: 0 })).toBe(0)
    expect(arabicDistance('احمد', 'أحمد', { maxDistance: 0.2 })).toBe(0.2)
    // An invalid bound is ignored rather than throwing.
    expect(arabicDistance('محمد', 'محمود', { maxDistance: Number.NaN })).toBe(1)
    expect(arabicDistance('محمد', 'محمود', { maxDistance: -1 })).toBe(1)
  })

  it('honours custom costs', () => {
    expect(arabicDistance('احمد', 'أحمد', { costs: { confusable: 0.5 } })).toBe(0.5)
    expect(arabicDistance('احمد', 'أحمد', { costs: { confusable: 1 } })).toBe(1)
    expect(arabicDistance('كتاب', 'كتيب', { costs: { substitute: 0.5 } })).toBe(0.5)
    expect(arabicDistance('هشام', 'هشم', { costs: { delete: 0.25 } })).toBe(0.25)
    expect(arabicDistance('احمد', 'احدم', { costs: { swap: 0.5 } })).toBe(0.5)
    expect(arabicDistance('مُحَمَّد', 'محمد', { costs: { ignorable: 1 } })).toBe(4)
    // Nonsense costs fall back to the defaults instead of throwing.
    expect(arabicDistance('محمد', 'محمود', { costs: { substitute: Number.NaN } })).toBe(1)
    expect(arabicDistance('محمد', 'محمود', { costs: { substitute: -5 } })).toBe(1)
  })

  it('never throws on hostile input', () => {
    const hostile = [null, undefined, 42, {}, [], Symbol('x'), true] as unknown as string[]
    for (const value of hostile) {
      expect(() => arabicDistance(value, 'محمد')).not.toThrow()
      expect(() => arabicDistance('محمد', value)).not.toThrow()
      expect(arabicDistance(value, 'محمد')).toBe(4)
    }
    expect(() => arabicDistance('محمد', 'خالد', null)).not.toThrow()
    expect(() => arabicDistance('محمد', 'خالد', { costs: null } as never)).not.toThrow()
  })

  it('matches the reference implementation on every documented typo pair', () => {
    expect(TYPO_PAIRS).toHaveLength(60)
    for (const { a, b, expected } of TYPO_PAIRS) {
      expect({ a, b, distance: arabicDistance(a, b) }).toEqual({ a, b, distance: expected })
      expect({ a, b, distance: arabicDistance(b, a) }).toEqual({ a, b, distance: expected })
      expect({ a, b, reference: referenceDistance(a, b) }).toEqual({ a, b, reference: expected })
      expect(arabicDistance(a, b)).toBeLessThanOrEqual(plainLevenshtein(a, b))
    }
  })
})

describe('arabicDistance properties', () => {
  const random = mulberry32(20241216)
  const samples = Array.from({ length: 400 }, () => randomString(random, 9))

  it('is symmetric', () => {
    for (let i = 0; i < samples.length; i++) {
      const a = samples[i]!
      const b = samples[(i * 7 + 3) % samples.length]!
      expect(arabicDistance(a, b)).toBe(arabicDistance(b, a))
    }
  })

  it('is zero for identical strings', () => {
    for (const sample of samples) expect(arabicDistance(sample, sample)).toBe(0)
  })

  it('never returns a negative or non-finite distance without maxDistance', () => {
    for (let i = 0; i < samples.length; i++) {
      const value = arabicDistance(samples[i]!, samples[(i + 11) % samples.length]!)
      expect(Number.isFinite(value)).toBe(true)
      expect(value).toBeGreaterThanOrEqual(0)
    }
  })

  it('respects the triangle inequality on short strings', () => {
    for (let i = 0; i + 2 < samples.length; i += 3) {
      const a = samples[i]!
      const b = samples[i + 1]!
      const c = samples[i + 2]!
      expect(arabicDistance(a, c)).toBeLessThanOrEqual(arabicDistance(a, b) + arabicDistance(b, c) + 1e-9)
    }
  })
})

describe('fuzzyScore', () => {
  it('returns 1 for the same text, including across folding variants', () => {
    expect(fuzzyScore('محمد', 'محمد')).toBe(1)
    expect(fuzzyScore('محمد', 'مُحَمَّدٌ')).toBe(1)
    expect(fuzzyScore('احمد', 'أحمد')).toBe(1)
    expect(fuzzyScore('فاطمه', 'فاطمة')).toBe(1)
    expect(fuzzyScore('مصطفي', 'مصطفى')).toBe(1)
    expect(fuzzyScore('عبدالله', 'عـبـدالله')).toBe(1)
    expect(fuzzyScore('123', '١٢٣')).toBe(1)
    expect(fuzzyScore('hello', 'HELLO')).toBe(1)
  })

  it('returns 0 for an empty query, an empty text or non-string input', () => {
    expect(fuzzyScore('', 'محمد')).toBe(0)
    expect(fuzzyScore('   ', 'محمد')).toBe(0)
    expect(fuzzyScore('محمد', '')).toBe(0)
    expect(fuzzyScore(null, 'محمد')).toBe(0)
    expect(fuzzyScore('محمد', null)).toBe(0)
    expect(fuzzyScore(undefined, undefined)).toBe(0)
    expect(fuzzyScore('\u064E', 'محمد')).toBe(0)
    expect(fuzzyScore('\u0640', 'محمد')).toBe(0)
  })

  it('stays within 0..1 and ranks better matches higher', () => {
    const exact = fuzzyScore('محمد', 'محمد')
    const typo = fuzzyScore('محمود', 'محمد')
    const unrelated = fuzzyScore('خالد', 'محمد')
    expect(exact).toBe(1)
    expect(typo).toBeGreaterThan(unrelated)
    expect(typo).toBeLessThan(exact)
    for (const value of [exact, typo, unrelated, fuzzyScore('محمد', 'علي محمد')]) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })

  it('gives a prefix bonus and a word-start bonus', () => {
    const prefix = fuzzyScore('محمد', 'محمد علي')
    const middle = fuzzyScore('محمد', 'علي محمد')
    const inside = fuzzyScore('حمد', 'محمد')
    expect(prefix).toBeGreaterThan(middle)
    expect(middle).toBeGreaterThan(inside)
    expect(prefix).toBeLessThanOrEqual(1)
  })

  it('never throws on hostile input', () => {
    const hostile = [null, undefined, 42, {}, []] as unknown as string[]
    for (const value of hostile) {
      expect(() => fuzzyScore(value, 'محمد')).not.toThrow()
      expect(() => fuzzyScore('محمد', value)).not.toThrow()
      expect(fuzzyScore(value, 'محمد')).toBe(0)
    }
  })
})

describe('fuzzyMatch', () => {
  const people = [
    { name: 'محمد علي' },
    { name: 'محمود سالم' },
    { name: 'خالد العتيبي' },
  ]

  it('ranks items by score and then original order', () => {
    const results = fuzzyMatch('محمد', ['محمد', 'خالد', 'محمد'])
    expect(results.map(r => r.item)).toEqual(['محمد', 'محمد'])
    expect(results.map(r => r.index)).toEqual([0, 2])
    expect(results[0]!.score).toBeGreaterThanOrEqual(results[1]!.score)
    const scores = results.map(r => r.score)
    expect([...scores].sort((a, b) => b - a)).toEqual(scores)
  })

  it('reports highlight ranges in the offsets of the original string', () => {
    const text = 'مرحبا مُحَمَّدٌ!'
    const [match] = fuzzyMatch('محمد', [text])
    expect(match).toBeDefined()
    expect(match!.ranges).toEqual([{ start: 6, end: 15 }])
    expect(text.slice(match!.ranges[0]!.start, match!.ranges[0]!.end)).toBe('مُحَمَّدٌ')
  })

  it('reads item text with getText and skips unreadable items', () => {
    const results = fuzzyMatch('محمد', people, { getText: person => person.name })
    expect(results.map(r => r.item)).toEqual([people[0], people[1]])
    expect(results[0]!.index).toBe(0)
    expect(results[1]!.index).toBe(1)

    const skipped = fuzzyMatch('محمد', people, { getText: () => null })
    expect(skipped).toEqual([])
    expect(fuzzyMatch('محمد', people, { getText: () => { throw new Error('boom') } })).toEqual([])
  })

  it('falls back to the item itself and to text, name or label properties', () => {
    expect(fuzzyMatch('محمد', ['محمد'])[0]!.item).toBe('محمد')
    expect(fuzzyMatch('محمد', [{ text: 'محمد' }])[0]!.item).toEqual({ text: 'محمد' })
    expect(fuzzyMatch('محمد', [{ name: 'محمد' }])[0]!.item).toEqual({ name: 'محمد' })
    expect(fuzzyMatch('محمد', [{ label: 'محمد' }])[0]!.item).toEqual({ label: 'محمد' })
    expect(fuzzyMatch('محمد', [{ other: 'محمد' }])).toEqual([])
  })

  it('skips null and undefined items', () => {
    const items = [null, 'محمد', undefined] as Array<string | null | undefined>
    const results = fuzzyMatch('محمد', items)
    expect(results).toHaveLength(1)
    expect(results[0]!.index).toBe(1)
  })

  it('returns [] for an empty query, a short query, no items or a bad limit', () => {
    expect(fuzzyMatch('', ['محمد'])).toEqual([])
    expect(fuzzyMatch('   ', ['محمد'])).toEqual([])
    expect(fuzzyMatch(null, ['محمد'])).toEqual([])
    expect(fuzzyMatch('م', ['محمد'])).toEqual([])
    expect(fuzzyMatch('محمد', [])).toEqual([])
    expect(fuzzyMatch('محمد', null)).toEqual([])
    expect(fuzzyMatch('محمد', 'محمد' as unknown as string[])).toEqual([])
    expect(fuzzyMatch('محمد', ['محمد'], { limit: 0 })).toEqual([])
    expect(fuzzyMatch('محمد', ['محمد'], { limit: -3 })).toEqual([])
    expect(fuzzyMatch('محمد', ['محمد'], { minLength: 99 })).toEqual([])
  })

  it('honours threshold and limit', () => {
    const items = ['محمد', 'محمود', 'خالد', 'منصور']
    expect(fuzzyMatch('محمد', items, { threshold: 0.9 }).map(r => r.item)).toEqual(['محمد'])
    expect(fuzzyMatch('محمد', items, { threshold: 0 })).toHaveLength(4)
    expect(fuzzyMatch('محمد', items, { limit: 1 })).toHaveLength(1)
    expect(fuzzyMatch('محمد', items, { limit: 100 })).toHaveLength(2)
    expect(fuzzyMatch('محمد', items, { threshold: Number.NaN })).toHaveLength(2)
  })

  it('truncates queries longer than 64 characters', () => {
    const item = 'م'.repeat(64)
    const truncated = fuzzyMatch('م'.repeat(70), [item, 'خالد'])
    expect(truncated.map(r => r.item)).toEqual([item])
    expect(truncated[0]!.score).toBe(1)
    expect(fuzzyMatch('م'.repeat(64), [item])[0]!.score).toBe(1)
    // The 65th character is dropped, so a longer query scores exactly like the 64-character one.
    expect(fuzzyMatch('م'.repeat(64) + 'خالد', [item])[0]!.score).toBe(1)
  })

  it('keeps every range inside the bounds of the original string', () => {
    const random = mulberry32(7)
    const items = Array.from({ length: 120 }, () => randomString(random, 12))
    const queries = Array.from({ length: 12 }, () => randomString(random, 5))
    for (const query of queries) {
      for (const result of fuzzyMatch(query, items, { threshold: 0, limit: 1000 })) {
        const text = items[result.index]!
        for (const range of result.ranges) {
          expect(range.start).toBeGreaterThanOrEqual(0)
          expect(range.end).toBeLessThanOrEqual(text.length)
          expect(range.end).toBeGreaterThan(range.start)
        }
        expect(result.score).toBeGreaterThanOrEqual(0)
        expect(result.score).toBeLessThanOrEqual(1)
      }
    }
  })

  it('never throws', () => {
    const hostile = [null, undefined, 42, {}, 'x'] as unknown as string[]
    for (const value of hostile) {
      expect(() => fuzzyMatch('محمد', value as unknown as string[])).not.toThrow()
      expect(() => fuzzyMatch(value, ['محمد'])).not.toThrow()
    }
    // A `getText` that is not a function falls back to the default text reader.
    expect(() => fuzzyMatch('محمد', ['محمد'], { getText: 'nope' } as never)).not.toThrow()
    expect(fuzzyMatch('محمد', ['محمد'], { getText: 'nope' } as never)[0]!.item).toBe('محمد')
  })
})

describe('suggestClosest', () => {
  it('returns the closest dictionary entry', () => {
    expect(suggestClosest('محمود', ['خالد', 'محمد'])).toBe('محمد')
    expect(suggestClosest('ابراهيم', ['إبراهيم'])).toBe('إبراهيم')
    expect(suggestClosest('فاطمه', ['فاطمة', 'خالد'])).toBe('فاطمة')
    expect(suggestClosest('احدم', ['احمد'])).toBe('احمد')
  })

  it('returns null when nothing is close enough', () => {
    expect(suggestClosest('xyz', ['محمد'])).toBeNull()
    expect(suggestClosest('محمد', ['خالد'], { maxDistance: 1 })).toBeNull()
    expect(suggestClosest('محمد', ['خالد'], { maxDistance: 3 })).toBe('خالد')
    expect(suggestClosest('محمد', [])).toBeNull()
    expect(suggestClosest('', ['محمد'])).toBeNull()
    expect(suggestClosest('محمد', null)).toBeNull()
    expect(suggestClosest('محمد', undefined)).toBeNull()
  })

  it('accepts any iterable and keeps the first candidate on a tie', () => {
    expect(suggestClosest('محمود', new Set(['محمد', 'خالد']))).toBe('محمد')
    expect(suggestClosest('محمود', ['محمد', 'محمد'])).toBe('محمد')
  })

  it('never throws', () => {
    expect(() => suggestClosest('محمد', 42 as unknown as string[])).not.toThrow()
    expect(suggestClosest('محمد', 42 as unknown as string[])).toBeNull()
    expect(() => suggestClosest(null, ['محمد'])).not.toThrow()
    expect(suggestClosest('محمد', [null as unknown as string, 'محمد'])).toBe('محمد')
  })
})

describe('fuzzyMatch performance', () => {
  it('ranks 5000 items under a loose time bound', () => {
    const random = mulberry32(99)
    const letters = ['م', 'ح', 'د', 'ع', 'ل', 'ي', 'س', 'ر', 'ن', 'و', 'ة', 'ه', 'أ', 'إ', 'ى']
    const items = Array.from({ length: 5000 }, (_, index) => {
      const length = 3 + Math.floor(random() * 6)
      let name = ''
      for (let i = 0; i < length; i++) name += letters[Math.floor(random() * letters.length)]!
      return { id: index, name: `${name} ${index}` }
    })

    const started = performance.now()
    const results = fuzzyMatch('محمد', items, { getText: item => item.name, limit: 20 })
    const elapsed = performance.now() - started

    expect(results.length).toBeGreaterThan(0)
    expect(results.length).toBeLessThanOrEqual(20)
    for (const result of results as FuzzyMatchResult<{ id: number, name: string }>[]) {
      expect(result.score).toBeGreaterThanOrEqual(0.6)
      expect(result.index).toBeGreaterThanOrEqual(0)
      expect(result.index).toBeLessThan(items.length)
    }
    expect(elapsed).toBeLessThan(5000)
  })
})
