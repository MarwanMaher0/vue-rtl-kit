/**
 * Hashtags and mentions in Arabic and mixed-script social text: where a tag
 * starts and ends, what blocks it, the length limit, ignored ranges, the
 * search key, counting, and the plain-text segments.
 */
import { describe, expect, it } from 'vitest'
import { FSI, PDI } from '../src/bidi'
import { countTags, findTags, normalizeTag, tagSegments } from '../src/tags'
import type { TagMatch } from '../src/tags'

const ZWNJ = '\u200C'

/** Map every tag to `kind:raw` so failures read like the text they came from. */
function tags(text: string, options?: Parameters<typeof findTags>[1]): string[] {
  return findTags(text, options).map(tag => `${tag.kind}:${tag.raw}`)
}

describe('findTags', () => {
  it('finds Arabic hashtags and keeps underscores and ZWNJ inside them', () => {
    expect(tags('#تقدير_جيد')).toEqual(['hashtag:#تقدير_جيد'])
    expect(tags(`#نیم${ZWNJ}شه`)).toEqual([`hashtag:#نیم${ZWNJ}شه`])
    expect(tags(`#می${ZWNJ}روم #book${ZWNJ}club`)).toEqual([`hashtag:#می${ZWNJ}روم`, `hashtag:#book${ZWNJ}club`])
    expect(tags('#تقدير_جيد #علي_محمد')).toEqual(['hashtag:#تقدير_جيد', 'hashtag:#علي_محمد'])
  })

  it('keeps tashkeel and other combining marks inside a tag', () => {
    expect(tags('#مُحَمَّد')).toEqual(['hashtag:#مُحَمَّد'])
    expect(tags('#تَقْدِيرٌ')).toEqual(['hashtag:#تَقْدِيرٌ'])
  })

  it('ends a tag before the Arabic comma, semicolon, question mark and full stop', () => {
    expect(tags('#تقدير، ب')).toEqual(['hashtag:#تقدير'])
    expect(tags('#تقدير؛ ب')).toEqual(['hashtag:#تقدير'])
    expect(tags('#تقدير؟ ب')).toEqual(['hashtag:#تقدير'])
    expect(tags('#تقدير۔ ب')).toEqual(['hashtag:#تقدير'])
    expect(tags('#تقدير،@علي؛')).toEqual(['hashtag:#تقدير', 'mention:@علي'])
    expect(tags('هذا #تقدير، وهذا #آخر.')).toEqual(['hashtag:#تقدير', 'hashtag:#آخر'])
  })

  it('ends a tag before whitespace, emoji and ASCII punctuation', () => {
    expect(tags('#vue #nuxt\n#vite\t#pinia')).toEqual(['hashtag:#vue', 'hashtag:#nuxt', 'hashtag:#vite', 'hashtag:#pinia'])
    expect(tags('#vue!')).toEqual(['hashtag:#vue'])
    expect(tags('#vue,')).toEqual(['hashtag:#vue'])
    expect(tags('#vue:ok')).toEqual(['hashtag:#vue'])
    expect(tags('#vue-half')).toEqual(['hashtag:#vue'])
    expect(tags('#vue/half')).toEqual(['hashtag:#vue'])
    expect(tags('#vue+extra')).toEqual(['hashtag:#vue'])
    expect(tags('#a=b')).toEqual(['hashtag:#a'])
  })

  it('ends a tag before an emoji and starts one again after it', () => {
    expect(tags('#vue😀')).toEqual(['hashtag:#vue'])
    expect(tags('#مرحبا🎉 بعد')).toEqual(['hashtag:#مرحبا'])
    expect(tags('😀#vue')).toEqual(['hashtag:#vue'])
    expect(tags('#vue 👍 #nuxt')).toEqual(['hashtag:#vue', 'hashtag:#nuxt'])
    // A skin-tone modifier or a variation selector never joins the tag.
    expect(tags('#vue\uD83C\uDFFB')).toEqual(['hashtag:#vue'])
    expect(tags('#vue\uFE0F')).toEqual(['hashtag:#vue'])
    // A ZWJ emoji sequence after a tag is left as text.
    expect(tags('#vue\uD83D\uDC69\u200D\uD83D\uDCBB')).toEqual(['hashtag:#vue'])
  })

  it('reads ASCII, Arabic-Indic and Persian digits inside a tag', () => {
    expect(tags('#vue2024')).toEqual(['hashtag:#vue2024'])
    expect(tags('#سنة٢٠٢٤')).toEqual(['hashtag:#سنة٢٠٢٤'])
    expect(tags('#سال۱۴۰۳')).toEqual(['hashtag:#سال۱۴۰۳'])
    expect(tags('#١٢٣vue')).toEqual(['hashtag:#١٢٣vue'])
    // Digits of other scripts are not part of a tag.
    expect(tags('#vue३')).toEqual(['hashtag:#vue'])
  })

  it('does not take a tag that is all digits', () => {
    expect(tags('#123')).toEqual([])
    expect(tags('#١٢٣')).toEqual([])
    expect(tags('#۱۲۳')).toEqual([])
    expect(tags('#1٢۳')).toEqual([])
    expect(tags('@123')).toEqual([])
    expect(tags('#123 #123abc #a123')).toEqual(['hashtag:#123abc', 'hashtag:#a123'])
    // The digits stay as text and do not block what follows them.
    expect(tags('#123 vue')).toEqual([])
    expect(tags('#123abc')).toEqual(['hashtag:#123abc'])
  })

  it('starts a tag with a letter, a digit or an underscore, never a mark or ZWNJ', () => {
    expect(tags('#_')).toEqual(['hashtag:#_'])
    expect(tags('#__init__')).toEqual(['hashtag:#__init__'])
    expect(tags('#a_')).toEqual(['hashtag:#a_'])
    expect(tags('#َب')).toEqual([])
    expect(tags(`#${ZWNJ}vue`)).toEqual([])
    expect(tags('#-vue')).toEqual([])
    expect(tags('#.vue')).toEqual([])
    expect(tags('# vue')).toEqual([])
  })

  it('does not take a tag that follows a letter, digit, underscore, slash, # or @', () => {
    expect(tags('a#b')).toEqual([])
    expect(tags('ا#تقدير')).toEqual([])
    expect(tags('1#b')).toEqual([])
    expect(tags('١#تقدير')).toEqual([])
    expect(tags('۱#تقدير')).toEqual([])
    expect(tags('_#b')).toEqual([])
    expect(tags('/#b')).toEqual([])
    expect(tags('a@b')).toEqual([])
    expect(tags('1@b')).toEqual([])
    expect(tags('_@b')).toEqual([])
    expect(tags('/@b')).toEqual([])
  })

  it('does not let the combining marks of the preceding letter hide it', () => {
    // e + combining acute is the same letter as precomposed é, which blocks.
    expect(tags('\u00E9#x')).toEqual([])
    expect(tags('e\u0301#x')).toEqual([])
    expect(tags('e\u0301\u0316#x')).toEqual([])
    // A letter with tashkeel, or a cluster of marks, still blocks.
    expect(tags('\u0628\u064E#x')).toEqual([])
    expect(tags('\u0628\u064E\u0651#x')).toEqual([])
    // Only marks are walked over: ZWNJ is a format character, not part of the letter.
    expect(tags(`\u0628\u064E${ZWNJ}#x`)).toEqual(['hashtag:#x'])
    expect(tags('\u0628\u064E@x')).toEqual([])
    expect(tags('1\u064E#x')).toEqual([])
    // Astral letters are read whole, not as a lone low surrogate.
    expect(tags('\uD835\uDC9C#x')).toEqual([])
    expect(tags('\uD835\uDC9C@x')).toEqual([])
    // A mark after something that is not a letter blocks nothing.
    expect(tags(' \u0301#x')).toEqual(['hashtag:#x'])
    expect(tags('(\u064E#x')).toEqual(['hashtag:#x'])
    expect(tags('-\u0301#x \u0301@y')).toEqual(['hashtag:#x', 'mention:@y'])
    expect(tags(`.${ZWNJ}#x`)).toEqual(['hashtag:#x'])
    // A mark-only text in front of a sign is not a letter.
    expect(tags('\u0301#x')).toEqual(['hashtag:#x'])
  })

  it('keeps only the first tag of #a#b and of @a@b', () => {
    expect(tags('#a#b')).toEqual(['hashtag:#a'])
    expect(tags('@a@b')).toEqual(['mention:@a'])
    expect(tags('#a@b')).toEqual(['hashtag:#a'])
    expect(tags('@a#b')).toEqual(['mention:@a'])
    expect(tags('#a#@b')).toEqual(['hashtag:#a'])
    expect(tags('#a#b #c')).toEqual(['hashtag:#a', 'hashtag:#c'])
  })

  it('leaves email addresses and URL fragments alone', () => {
    expect(tags('me@example.com')).toEqual([])
    expect(tags('mailto:me@example.com')).toEqual([])
    expect(tags('https://example.com/#/about')).toEqual([])
    expect(tags('https://example.com/page#section')).toEqual([])
    expect(tags('example.com/#vue')).toEqual([])
    expect(tags('كتبت me@example.com ثم #vue')).toEqual(['hashtag:#vue'])
  })

  it('finds mentions, with dots and hyphens only inside', () => {
    expect(tags('@vue.core')).toEqual(['mention:@vue.core'])
    expect(tags('@marwan-maher')).toEqual(['mention:@marwan-maher'])
    expect(tags('@علي_محمد')).toEqual(['mention:@علي_محمد'])
    expect(tags('@مُحَمَّد')).toEqual(['mention:@مُحَمَّد'])
    expect(tags(`@نیم${ZWNJ}شه`)).toEqual([`mention:@نیم${ZWNJ}شه`])
  })

  it('ends a mention before a trailing dot or hyphen and never takes a leading one', () => {
    expect(tags('@vue.')).toEqual(['mention:@vue'])
    expect(tags('@vue-')).toEqual(['mention:@vue'])
    expect(tags('(@vue).')).toEqual(['mention:@vue'])
    expect(tags('(@vue)-')).toEqual(['mention:@vue'])
    expect(tags('@.vue')).toEqual([])
    expect(tags('@-vue')).toEqual([])
    expect(tags('@vue..core')).toEqual(['mention:@vue'])
    expect(tags('@vue.-core')).toEqual(['mention:@vue'])
    expect(tags('@vue-.core')).toEqual(['mention:@vue'])
    expect(tags('@a.1-b_2.ج')).toEqual(['mention:@a.1-b_2.ج'])
  })

  it('keeps a hashtag whole but drops a hashtag hyphen', () => {
    expect(tags('#vue.core')).toEqual(['hashtag:#vue'])
    expect(tags('#vue-core')).toEqual(['hashtag:#vue'])
    expect(tags('#vue_core')).toEqual(['hashtag:#vue_core'])
  })

  it('finds tags in parentheses and quotes', () => {
    expect(tags('(#vue)')).toEqual(['hashtag:#vue'])
    expect(tags('(#vue, @nuxt)')).toEqual(['hashtag:#vue', 'mention:@nuxt'])
    expect(tags('"#تقدير"')).toEqual(['hashtag:#تقدير'])
    expect(tags('«@علي»')).toEqual(['mention:@علي'])
    expect(tags('[#vue]')).toEqual(['hashtag:#vue'])
    expect(tags('\'#vue\'')).toEqual(['hashtag:#vue'])
    expect(tags('«#تقدير»،')).toEqual(['hashtag:#تقدير'])
  })

  it('returns nothing for a lone sign, an empty text and a non-string', () => {
    expect(tags('#')).toEqual([])
    expect(tags('@')).toEqual([])
    expect(tags('# @')).toEqual([])
    expect(tags('##')).toEqual([])
    expect(tags('#@')).toEqual([])
    expect(tags('')).toEqual([])
    expect(tags('#.')).toEqual([])
    expect(findTags(null)).toEqual([])
    expect(findTags(undefined)).toEqual([])
    expect(findTags(42 as unknown as string)).toEqual([])
    expect(findTags({} as unknown as string)).toEqual([])
    expect(findTags(['#vue'] as unknown as string)).toEqual([])
  })

  it('finds letters outside the basic multilingual plane as whole code points', () => {
    expect(tags('#\uD801\uDC00\uD801\uDC01')).toEqual(['hashtag:#\uD801\uDC00\uD801\uDC01'])
    expect(tags('#\uD801\uDC00.a')).toEqual(['hashtag:#\uD801\uDC00'])
  })

  it('reports UTF-16 offsets, the value without the sign and the raw tag with it', () => {
    const text = 'مرحبا #vue\uD83D\uDE00 @علي'
    const found: TagMatch[] = findTags(text)
    expect(found).toHaveLength(2)
    expect(found[0]).toEqual({ start: 6, end: 10, kind: 'hashtag', value: 'vue', raw: '#vue' })
    expect(found[1]).toEqual({ start: 13, end: 17, kind: 'mention', value: 'علي', raw: '@علي' })
    expect(text.slice(found[0]!.start, found[0]!.end)).toBe('#vue')
    expect(text.slice(found[1]!.start, found[1]!.end)).toBe('@علي')
    expect(found[0]!.raw).toBe(`#${found[0]!.value}`)
    expect(found[1]!.raw).toBe(`@${found[1]!.value}`)
  })

  it('finds tags back to back with nothing but the sign between them', () => {
    expect(tags('#vue\n#nuxt')).toEqual(['hashtag:#vue', 'hashtag:#nuxt'])
    expect(tags('#vue|#nuxt')).toEqual(['hashtag:#vue', 'hashtag:#nuxt'])
  })

  describe('kinds', () => {
    it('finds both kinds by default and only the ones asked for', () => {
      expect(tags('#vue @nuxt')).toEqual(['hashtag:#vue', 'mention:@nuxt'])
      expect(tags('#vue @nuxt', { kinds: ['hashtag'] })).toEqual(['hashtag:#vue'])
      expect(tags('#vue @nuxt', { kinds: ['mention'] })).toEqual(['mention:@nuxt'])
      expect(tags('#vue @nuxt', { kinds: [] })).toEqual([])
      expect(tags('#vue @nuxt', { kinds: ['link'] as unknown as ['hashtag'] })).toEqual([])
    })

    it('treats a missing or invalid kinds list as both', () => {
      expect(tags('#vue @nuxt', {})).toEqual(['hashtag:#vue', 'mention:@nuxt'])
      expect(tags('#vue @nuxt', { kinds: null })).toEqual(['hashtag:#vue', 'mention:@nuxt'])
      expect(tags('#vue @nuxt', { kinds: 'hashtag' as unknown as ['hashtag'] })).toEqual(['hashtag:#vue', 'mention:@nuxt'])
      expect(tags('#vue @nuxt', null)).toEqual(['hashtag:#vue', 'mention:@nuxt'])
      expect(tags('#vue @nuxt', 'x' as unknown as undefined)).toEqual(['hashtag:#vue', 'mention:@nuxt'])
    })
  })

  describe('maxLength', () => {
    it('keeps a tag of exactly maxLength code points and skips a longer one whole', () => {
      expect(tags(`#${'a'.repeat(100)}`)).toEqual([`hashtag:#${'a'.repeat(100)}`])
      expect(tags(`#${'a'.repeat(101)}`)).toEqual([])
      expect(tags(`#${'a'.repeat(101)} #vue`)).toEqual(['hashtag:#vue'])
      // Skipped, never cut: nothing is returned for the first 100 letters.
      expect(tags(`#${'a'.repeat(5)}`, { maxLength: 4 })).toEqual([])
      expect(tags(`#${'a'.repeat(4)}`, { maxLength: 4 })).toEqual([`hashtag:#${'a'.repeat(4)}`])
    })

    it('counts code points, not UTF-16 units, and does not count the sign', () => {
      // Four Arabic letters with a mark each are eight code points.
      const withMarks = `${'بَ'.repeat(4)}`
      expect(tags(`#${withMarks}`, { maxLength: 7 })).toEqual([])
      expect(tags(`#${withMarks}`, { maxLength: 8 })).toEqual([`hashtag:#${withMarks}`])
      // Two astral letters are two code points and four UTF-16 units.
      expect(tags('#\uD801\uDC00\uD801\uDC01', { maxLength: 1 })).toEqual([])
      expect(tags('#\uD801\uDC00\uD801\uDC01', { maxLength: 2 })).toEqual(['hashtag:#\uD801\uDC00\uD801\uDC01'])
      expect(tags(`#a${ZWNJ}b`, { maxLength: 2 })).toEqual([])
      expect(tags(`#a${ZWNJ}b`, { maxLength: 3 })).toEqual([`hashtag:#a${ZWNJ}b`])
    })

    it('applies the limit to mentions and ignores the dot it drops', () => {
      expect(tags(`@${'a'.repeat(100)}.`, { maxLength: 100 })).toEqual([`mention:@${'a'.repeat(100)}`])
      expect(tags(`@${'a'.repeat(100)}.a`, { maxLength: 100 })).toEqual([])
      expect(tags(`@${'a'.repeat(100)}.a`, { maxLength: 101 })).toEqual([])
      expect(tags(`@${'a'.repeat(100)}.a`, { maxLength: 102 })).toEqual([`mention:@${'a'.repeat(100)}.a`])
    })

    it('treats a missing or invalid limit as 100 and Infinity as no limit', () => {
      expect(tags(`#${'a'.repeat(101)}`, {})).toEqual([])
      expect(tags(`#${'a'.repeat(101)}`, { maxLength: 0 })).toEqual([])
      expect(tags(`#${'a'.repeat(101)}`, { maxLength: -5 })).toEqual([])
      expect(tags(`#${'a'.repeat(101)}`, { maxLength: Number.NaN })).toEqual([])
      expect(tags(`#${'a'.repeat(101)}`, { maxLength: '100' as unknown as number })).toEqual([])
      expect(tags(`#${'a'.repeat(101)}`, { maxLength: Infinity })).toEqual([`hashtag:#${'a'.repeat(101)}`])
      expect(tags(`#${'a'.repeat(101)}`, { maxLength: 1.5 })).toEqual([])
      expect(tags(`#${'a'.repeat(2)}`, { maxLength: 1.5 })).toEqual([])
    })

    it('does not let the rest of a skipped tag start a new one', () => {
      expect(tags(`#aaab@${'c'.repeat(5)}`, { maxLength: 3 })).toEqual([])
      expect(tags(`#aaa@${'b'.repeat(5)}`, { maxLength: 3 })).toEqual(['hashtag:#aaa'])
      expect(tags(`#${'a'.repeat(5)} #ok`, { maxLength: 3 })).toEqual(['hashtag:#ok'])
      expect(tags(`@${'a'.repeat(5)}.b #ok`, { maxLength: 3 })).toEqual(['hashtag:#ok'])
    })
  })

  describe('ignore', () => {
    // 'a #vue b #nuxt c @ali d'
    const text = 'a #vue b #nuxt c @ali d'
    const vue = { start: 2, end: 6 }
    const nuxt = { start: 9, end: 14 }
    const ali = { start: 18, end: 22 }

    it('skips every tag that overlaps an ignored range', () => {
      expect(tags(text, { ignore: [vue] })).toEqual(['hashtag:#nuxt', 'mention:@ali'])
      expect(tags(text, { ignore: [ali] })).toEqual(['hashtag:#vue', 'hashtag:#nuxt'])
      expect(tags(text, { ignore: [nuxt, vue] })).toEqual(['mention:@ali'])
      expect(tags(text, { ignore: [{ start: 0, end: text.length }] })).toEqual([])
      expect(tags(text, { ignore: [] })).toEqual(['hashtag:#vue', 'hashtag:#nuxt', 'mention:@ali'])
      // The URL span a linkifier found covers its fragment.
      const post = 'راجع https://example.com/#/about ثم #vue'
      expect(tags(post)).toEqual(['hashtag:#vue'])
      expect(tags(post, { ignore: [{ start: 6, end: 34 }] })).toEqual(['hashtag:#vue'])
      expect(tags(post, { ignore: [{ start: 6, end: 40 }] })).toEqual([])
    })

    it('skips a tag a range cuts into, but not one a range only touches', () => {
      expect(tags('#vue', { ignore: [{ start: 2, end: 3 }] })).toEqual([])
      expect(tags('#vue', { ignore: [{ start: 0, end: 2 }] })).toEqual([])
      expect(tags('#vue #nuxt', { ignore: [{ start: 5, end: 10 }] })).toEqual(['hashtag:#vue'])
      expect(tags('#vue #nuxt', { ignore: [{ start: 0, end: 5 }] })).toEqual(['hashtag:#nuxt'])
      expect(tags('#vue #nuxt', { ignore: [{ start: 0, end: 4 }] })).toEqual(['hashtag:#nuxt'])
      // The dot that ends a mention is not part of it.
      expect(tags('@vue. #nuxt', { ignore: [{ start: 4, end: 11 }] })).toEqual(['mention:@vue'])
    })

    it('accepts ranges in any order and drops malformed ones', () => {
      expect(tags('#a #b #c', { ignore: [{ start: 6, end: 7 }, { start: 0, end: 2 }] })).toEqual(['hashtag:#b'])
      expect(tags('#a', { ignore: [{ start: 1, end: 0 }, { start: -1, end: 9 }, { start: Number.NaN, end: 9 }] })).toEqual(['hashtag:#a'])
      expect(tags('#a', { ignore: [null as unknown as { start: number, end: number }, 'x' as unknown as { start: number, end: number }] })).toEqual(['hashtag:#a'])
      expect(tags('#a', { ignore: null })).toEqual(['hashtag:#a'])
      expect(tags('#a', { ignore: { start: 0, end: 1 } as unknown as { start: number, end: number }[] })).toEqual(['hashtag:#a'])
    })
  })

  it('never throws on hostile options', () => {
    expect(findTags('#vue', 'x' as unknown as undefined)).toHaveLength(1)
    expect(findTags('#vue', 7 as unknown as undefined)).toHaveLength(1)
    expect(findTags('#vue', { kinds: [null], maxLength: {}, ignore: [[]] } as unknown as undefined)).toEqual([])
    expect(findTags('#vue', { maxLength: {}, ignore: [[]] } as unknown as undefined)).toHaveLength(1)
    expect(findTags('#vue', { get kinds() { throw new Error('boom') } } as unknown as undefined)).toEqual([])
  })

  it('stays fast when 200000 blocked signs each look back at their letter', () => {
    const blocked = 'x#'.repeat(200_000)
    expect(findTags(blocked)).toEqual([])
    expect(findTags('#y '.repeat(200_000))).toHaveLength(200_000)
    expect(findTags(`\u0628\u064E#`.repeat(100_000))).toEqual([])
    expect(findTags(`\u0628\u064E#y`.repeat(100_000))).toEqual([])

    const started = performance.now()
    findTags(blocked)
    const single = performance.now() - started
    const startedDouble = performance.now()
    findTags(`${blocked} #z`)
    const withTag = performance.now() - startedDouble
    expect(findTags(`${blocked} #z`).map(tag => tag.raw)).toEqual(['#z'])
    // Looking back past a letter or its marks costs the same for every sign.
    expect(single).toBeLessThan(2000)
    expect(withTag).toBeLessThan(single * 6 + 200)
  })

  it('finds 20000 tags in linear time', () => {
    const build = (count: number): string => Array.from({ length: count }, (_, index) => `منشور #وسم${index} @كاتب_${index}.تم`).join(' ')
    const text = build(20_000)
    expect(findTags(text)).toHaveLength(40_000)

    const started = performance.now()
    findTags(text)
    const single = performance.now() - started

    const startedDouble = performance.now()
    const double = findTags(build(40_000))
    const doubled = performance.now() - startedDouble
    expect(double).toHaveLength(80_000)

    // Twice the text costs about twice the time, and always far less than the
    // quadratic scan of a matcher that restarts after every sign.
    expect(doubled).toBeLessThan(single * 6 + 200)
  })
})

describe('normalizeTag', () => {
  it('drops the sign, whether the value carries one or not', () => {
    expect(normalizeTag('#vue')).toBe('vue')
    expect(normalizeTag('@vue')).toBe('vue')
    expect(normalizeTag('vue')).toBe('vue')
    expect(normalizeTag('#@vue')).toBe('@vue')
    expect(normalizeTag('#vue#nuxt')).toBe('vue#nuxt')
  })

  it('drops every ZWNJ', () => {
    expect(normalizeTag(`#نیم${ZWNJ}شه`)).toBe('نيمشه')
    expect(normalizeTag(`#می${ZWNJ}روم${ZWNJ}خیلی`)).toBe('ميرومخيلي')
    expect(normalizeTag(`#${ZWNJ}`)).toBe('')
  })

  it('folds letter case, tashkeel, tatweel, alef and yeh variants and digits', () => {
    expect(normalizeTag('#Vue')).toBe('vue')
    expect(normalizeTag('#VUE')).toBe('vue')
    expect(normalizeTag('#ÉCOLE')).toBe('école')
    expect(normalizeTag('#İstanbul')).toBe('i̇stanbul')
    expect(normalizeTag('#مُحَمَّد')).toBe('محمد')
    expect(normalizeTag('#عـبـدالله')).toBe('عبدالله')
    expect(normalizeTag('#أحمد')).toBe(normalizeTag('#احمد'))
    expect(normalizeTag('#إبراهيم')).toBe(normalizeTag('#ابراهيم'))
    expect(normalizeTag('#آدم')).toBe(normalizeTag('#ادم'))
    expect(normalizeTag('#فاطمة')).toBe(normalizeTag('#فاطمه'))
    expect(normalizeTag('#مصطفي')).toBe(normalizeTag('#مصطفى'))
    expect(normalizeTag('#١٢٣vue')).toBe(normalizeTag('#123vue'))
    expect(normalizeTag('#۱۲۳')).toBe('123')
    expect(normalizeTag('marwan-محمد.core')).toBe('marwan-محمد.core')
    expect(normalizeTag('__init__')).toBe('__init__')
  })

  it('returns an empty key for an empty, missing or marks-only value and never throws', () => {
    expect(normalizeTag('')).toBe('')
    expect(normalizeTag('#')).toBe('')
    expect(normalizeTag('@')).toBe('')
    expect(normalizeTag(null)).toBe('')
    expect(normalizeTag(undefined)).toBe('')
    expect(normalizeTag(5 as unknown as string)).toBe('')
    expect(normalizeTag('#َْ')).toBe('')
    expect(normalizeTag('#ـ')).toBe('')
    const hostile = { toString: () => { throw new Error('boom') } }
    expect(normalizeTag(hostile as unknown as string)).toBe('')
  })
})

describe('countTags', () => {
  it('counts tags under their folded key, in order of first appearance', () => {
    const counts = countTags('#vue #Vue #nuxt #VUE @vue #١٢٣vue #123vue')
    expect([...counts]).toEqual([['vue', 4], ['nuxt', 1], ['123vue', 2]])
    expect(counts.get('vue')).toBe(4)
  })

  it('groups tashkeel, ZWNJ and ta marbuta variants', () => {
    expect([...countTags('#مُحَمَّد #محمد #نیم‌شه #نیمشه #فاطمة #فاطمه')]).toEqual([['محمد', 2], ['نيمشه', 2], ['فاطمه', 2]])
  })

  it('follows the kinds and maxLength options', () => {
    expect([...countTags('#vue @vue', { kinds: ['hashtag'] })]).toEqual([['vue', 1]])
    expect([...countTags('#vue @nuxt', { kinds: ['mention'] })]).toEqual([['nuxt', 1]])
    expect([...countTags('#aaa #bb', { maxLength: 2 })]).toEqual([['bb', 1]])
  })

  it('returns an empty Map for no tags, a lone sign, null and an empty text', () => {
    expect(countTags('')).toEqual(new Map())
    expect(countTags('# @ #123 a#b')).toEqual(new Map())
    expect(countTags(null)).toEqual(new Map())
    expect(countTags(undefined)).toEqual(new Map())
    expect(countTags(1 as unknown as string)).toEqual(new Map())
    expect(countTags('#ـ')).toEqual(new Map())
  })
})

describe('tagSegments', () => {
  it('splits text into text and tag segments, each tag isolated with its key and direction', () => {
    expect(tagSegments('مرحبا #vue و @علي!')).toEqual([
      { type: 'text', text: 'مرحبا ' },
      { type: 'tag', text: `${FSI}#vue${PDI}`, kind: 'hashtag', key: 'vue', dir: 'ltr' },
      { type: 'text', text: ' و ' },
      { type: 'tag', text: `${FSI}@علي${PDI}`, kind: 'mention', key: 'علي', dir: 'rtl' },
      { type: 'text', text: '!' },
    ])
  })

  it('wraps every tag in a first-strong isolate so the sign stays at its start', () => {
    const segments = tagSegments('#vue #تقدير @nuxt #١٢٣abc')
    const isolated = segments.filter(segment => segment.type === 'tag').map(segment => segment.text)
    expect(isolated).toEqual([`${FSI}#vue${PDI}`, `${FSI}#تقدير${PDI}`, `${FSI}@nuxt${PDI}`, `${FSI}#١٢٣abc${PDI}`])
    expect(isolated.every(text => text.startsWith(FSI) && text.endsWith(PDI))).toBe(true)
    expect(segments.filter(segment => segment.type === 'tag').map(segment => segment.dir)).toEqual(['ltr', 'rtl', 'ltr', 'ltr'])
    expect(tagSegments('#تقديرabc')[0]).toMatchObject({ dir: 'rtl' })
  })

  it('returns the raw tag when isolate is false', () => {
    expect(tagSegments('مرحبا #vue', { isolate: false })).toEqual([
      { type: 'text', text: 'مرحبا ' },
      { type: 'tag', text: '#vue', kind: 'hashtag', key: 'vue', dir: 'ltr' },
    ])
    expect(tagSegments('#vue', { isolate: 0 as unknown as boolean })).toEqual([{ type: 'tag', text: '#vue', kind: 'hashtag', key: 'vue', dir: 'ltr' }])
    expect(tagSegments('#vue', { isolate: null })).toEqual([{ type: 'tag', text: `${FSI}#vue${PDI}`, kind: 'hashtag', key: 'vue', dir: 'ltr' }])
  })

  it('joins back to the original text when the isolates are removed', () => {
    for (const text of ['#vue', 'مرحبا #vue و #نیم‌شه! @a.b', 'no tags here', '#a#b #123 a@b', '<b>#vue</b>', '#vue\n\n@nuxt']) {
      const joined = tagSegments(text).map(segment => segment.text).join('')
      expect(joined.replace(new RegExp(`[${FSI}${PDI}]`, 'gu'), '')).toBe(text)
    }
  })

  it('never returns HTML and keeps markup as plain text', () => {
    const segments = tagSegments('<img src=x onerror=alert(1)> #<script> #vue')
    expect(segments).toEqual([
      { type: 'text', text: '<img src=x onerror=alert(1)> #<script> ' },
      { type: 'tag', text: `${FSI}#vue${PDI}`, kind: 'hashtag', key: 'vue', dir: 'ltr' },
    ])
    expect(tagSegments('<a>#vue</a>')[1]!.text).toBe(`${FSI}#vue${PDI}`)
  })

  it('returns one text segment for text without tags and nothing for empty input', () => {
    expect(tagSegments('hello world')).toEqual([{ type: 'text', text: 'hello world' }])
    expect(tagSegments('#')).toEqual([{ type: 'text', text: '#' }])
    expect(tagSegments('')).toEqual([])
    expect(tagSegments(null)).toEqual([])
    expect(tagSegments(undefined)).toEqual([])
    expect(tagSegments(3 as unknown as string)).toEqual([])
  })

  it('keeps the text between back-to-back tags and never emits an empty text segment', () => {
    expect(tagSegments('#a#b')).toEqual([
      { type: 'tag', text: `${FSI}#a${PDI}`, kind: 'hashtag', key: 'a', dir: 'ltr' },
      { type: 'text', text: '#b' },
    ])
    expect(tagSegments('#vue\n#nuxt').map(segment => segment.type)).toEqual(['tag', 'text', 'tag'])
  })

  it('follows the kinds, maxLength and ignore options', () => {
    expect(tagSegments('#a @b', { kinds: ['mention'] }).map(segment => segment.type)).toEqual(['text', 'tag'])
    expect(tagSegments('#aaaa @b', { maxLength: 3 }).map(segment => segment.type)).toEqual(['text', 'tag'])
    expect(tagSegments('#aaaa @bbbb', { maxLength: 3 })).toEqual([{ type: 'text', text: '#aaaa @bbbb' }])
    expect(tagSegments('#a #b', { ignore: [{ start: 0, end: 2 }] })).toEqual([
      { type: 'text', text: '#a ' },
      { type: 'tag', text: `${FSI}#b${PDI}`, kind: 'hashtag', key: 'b', dir: 'ltr' },
    ])
  })

  it('gives a tag whose key folds away an empty key', () => {
    expect(tagSegments('#ـ')[0]).toMatchObject({ type: 'tag', key: '' })
  })
})
