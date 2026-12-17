import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import { LRM, RLM, stripBidiControls } from '../src/bidi'
import * as entry from '../src/index'
import { findSearchMatches, matchesSearch } from '../src/search'
import { buildSnippet, segmentsToHtml } from '../src/snippet'
import type { SnippetOptions, SnippetResult, SnippetSegment } from '../src/snippet'
import { SNIPPET_FIXTURE } from './snippet-fixture'

const RTL_DOTS = `${RLM}…${RLM}`
const LTR_DOTS = `${LRM}…${LRM}`

const ARTICLE = 'في يوم من الأيام ذهب مُحَمَّدٌ إلى المدرسة صباحًا مع صديقه أحمد ثم عاد إلى البيت بعد الظهر وقرأ كتابًا عن تاريخ الأندلس وكتب رسالة إلى فاطمة'

function texts(result: SnippetResult): string[] {
  return result.segments.map(segment => segment.text)
}

function marked(result: SnippetResult): string[] {
  return result.segments.filter(segment => segment.match).map(segment => segment.text)
}

function excerpt(result: SnippetResult): string {
  return texts(result).join('')
}

/** `[[مطابقة]]` around matches, bidi marks removed: one readable line per result. */
function plain(result: SnippetResult): string {
  return stripBidiControls(result.segments.map(segment => (segment.match ? `[[${segment.text}]]` : segment.text)).join(''))
}

describe('buildSnippet (src/snippet.ts)', () => {
  describe('why it exists', () => {
    it('finds the folded match that includes() misses and never cuts a letter from its harakat', () => {
      const text = 'ذهب مُحَمَّدٌ إلى المدرسة صباحًا'
      expect(text.includes('محمد')).toBe(false)
      // The naive window ends in the middle of the word, after a bare shadda.
      expect(text.slice(0, 9)).toBe('ذهب مُحَم')

      const result = buildSnippet(text, 'محمد', { radius: 6 })
      expect(result).toEqual({
        segments: [
          { text: 'ذهب ', match: false },
          { text: 'مُحَمَّدٌ', match: true },
          { text: ' إلى المدرسة', match: false },
          { text: RTL_DOTS, match: false },
        ],
        truncatedStart: false,
        truncatedEnd: true,
        matchCount: 1,
        dir: 'rtl',
      })
    })

    it('is exported from the package entry', () => {
      expect(entry.buildSnippet).toBe(buildSnippet)
      expect(entry.segmentsToHtml).toBe(segmentsToHtml)
      expect(typeof entry.useSnippet).toBe('function')
      expect(entry.HighlightText.name).toBe('HighlightText')
    })
  })

  describe('folding rules shared with search.ts', () => {
    it.each([
      { label: 'harakat', text: 'كتب مُحَمَّدٌ الدرس', query: 'محمد', hit: 'مُحَمَّدٌ' },
      { label: 'harakat in the query', text: 'كتب محمد الدرس', query: 'مُحَمَّد', hit: 'محمد' },
      { label: 'hamza above alef', text: 'جاء أحمد اليوم', query: 'احمد', hit: 'أحمد' },
      { label: 'hamza below alef', text: 'جاء إبراهيم اليوم', query: 'ابراهيم', hit: 'إبراهيم' },
      { label: 'madda', text: 'جاء آدم اليوم', query: 'ادم', hit: 'آدم' },
      { label: 'alef wasla', text: 'قرأ ٱلرحمن اليوم', query: 'الرحمن', hit: 'ٱلرحمن' },
      { label: 'alef maqsura for ya', text: 'جاء مصطفى اليوم', query: 'مصطفي', hit: 'مصطفى' },
      { label: 'ya for alef maqsura', text: 'جاء مصطفي اليوم', query: 'مصطفى', hit: 'مصطفي' },
      { label: 'ta marbuta', text: 'جاءت فاطمة اليوم', query: 'فاطمه', hit: 'فاطمة' },
      { label: 'tatweel', text: 'جاء عـبـدالله اليوم', query: 'عبدالله', hit: 'عـبـدالله' },
      { label: 'Arabic-Indic digits', text: 'طلب رقم ١٢٣٤ اليوم', query: '1234', hit: '١٢٣٤' },
      { label: 'letter case', text: 'نستخدم Vue اليوم', query: 'VUE', hit: 'Vue' },
    ])('highlights the stored spelling for $label', ({ text, query, hit }) => {
      const result = buildSnippet(text, query)
      expect(marked(result)).toEqual([hit])
      expect(result.matchCount).toBe(1)
      expect(excerpt(result)).toBe(text)
      expect(matchesSearch(text, query)).toBe(true)
    })

    it('passes the search switches through', () => {
      expect(buildSnippet('جاءت فاطمة اليوم', 'فاطمه', { search: { taMarbuta: false } }).matchCount).toBe(0)
      expect(buildSnippet('جاء مصطفى اليوم', 'مصطفي', { search: { alefMaqsura: false } }).matchCount).toBe(0)
      expect(buildSnippet('طلب ١٢٣٤', '1234', { search: { digits: false } }).matchCount).toBe(0)
    })

    it('agrees with matchesSearch on whether there is a hit', () => {
      for (const { text, queries } of SNIPPET_FIXTURE) {
        for (const query of [...queries, 'لا يوجد هذا', 'zzz']) {
          expect({ text, query, hit: buildSnippet(text, query).matchCount > 0 })
            .toEqual({ text, query, hit: matchesSearch(text, query) })
        }
      }
    })
  })

  describe('windows', () => {
    it('keeps radius characters on each side, counting a letter with its marks as one', () => {
      const result = buildSnippet(ARTICLE, 'محمد', { radius: 3, wordBoundary: false })
      // Three clusters before (`هب` + space) and after (space + `إل`).
      expect(texts(result)).toEqual([RTL_DOTS, 'هب ', 'مُحَمَّدٌ', ' إل', RTL_DOTS])

      const vocalised = buildSnippet('قَرَأَ الطَّالِبُ كِتَابًا', 'الطالب', { radius: 2, wordBoundary: false })
      // Two letters on each side keep all their harakat: `أَ` and `كِ`.
      expect(plain(vocalised)).toBe('…أَ [[الطَّالِبُ]] كِ…')
    })

    it('widens each window to the word boundary by default', () => {
      const result = buildSnippet(ARTICLE, 'محمد', { radius: 3 })
      expect(plain(result)).toBe('…ذهب [[مُحَمَّدٌ]] إلى…')
      expect(plain(buildSnippet(ARTICLE, 'محمد', { radius: 10 }))).toBe('…الأيام ذهب [[مُحَمَّدٌ]] إلى المدرسة…')
    })

    it('merges matches closer than the radius into one window', () => {
      const text = 'بداية طويلة جدًا من النص ثم كتاب أول وبعده كتاب ثانٍ ثم نهاية طويلة جدًا للنص هنا'
      const merged = buildSnippet(text, 'كتاب', { radius: 12 })
      expect(plain(merged)).toBe('…من النص ثم [[كتاب]] أول وبعده [[كتاب]] ثانٍ ثم نهاية…')
      expect(merged.matchCount).toBe(2)
    })

    it('never repeats text when two windows meet, and joins them without an ellipsis', () => {
      const text = 'بداية طويلة جدًا من النص ثم كتاب أول وبعده كتاب ثانٍ ثم نهاية طويلة جدًا للنص هنا'
      // The matches are 11 characters apart: farther than the radius, but the
      // two windows of 6 touch, so they are one window.
      const touching = buildSnippet(text, 'كتاب', { radius: 6 })
      expect(plain(touching)).toBe('…النص ثم [[كتاب]] أول وبعده [[كتاب]] ثانٍ ثم…')
      expect(text).toContain(plain(touching).replace(/[…[\]]/g, ''))
    })

    it('puts one spaced ellipsis between windows that are apart', () => {
      const result = buildSnippet(ARTICLE, 'الى', { radius: 5 })
      expect(texts(result)).toEqual([
        RTL_DOTS,
        'مُحَمَّدٌ ',
        'إلى',
        ' المدرسة',
        ` ${RTL_DOTS} `,
        'عاد ',
        'إلى',
        ' البيت',
        ` ${RTL_DOTS} `,
        'رسالة ',
        'إلى',
        ' فاطمة',
      ])
      expect(result.truncatedStart).toBe(true)
      expect(result.truncatedEnd).toBe(false)
      expect(result.matchCount).toBe(3)
    })

    it('treats radius 0 as the matched word alone', () => {
      expect(plain(buildSnippet(ARTICLE, 'محمد', { radius: 0 }))).toBe('…[[مُحَمَّدٌ]]…')
      // The match is part of a longer word: the word is completed.
      expect(plain(buildSnippet(ARTICLE, 'مدرس', { radius: 0 }))).toBe('…ال[[مدرس]]ة…')
      expect(plain(buildSnippet(ARTICLE, 'مدرس', { radius: 0, wordBoundary: false }))).toBe('…[[مدرس]]…')
    })

    it('keeps the whole text with radius Infinity', () => {
      const result = buildSnippet(ARTICLE, 'محمد', { radius: Infinity })
      expect(excerpt(result)).toBe(ARTICLE)
      expect(result.truncatedStart).toBe(false)
      expect(result.truncatedEnd).toBe(false)
      expect(marked(result)).toEqual(['مُحَمَّدٌ'])
    })

    it('falls back to the defaults for invalid radius and maxMatches', () => {
      const expected = buildSnippet(ARTICLE.repeat(4), 'محمد')
      for (const radius of [-1, Number.NaN, '10' as unknown as number, null as unknown as number]) {
        expect(buildSnippet(ARTICLE.repeat(4), 'محمد', { radius })).toEqual(expected)
      }
      for (const maxMatches of [0, -3, Number.NaN, '2' as unknown as number]) {
        expect(buildSnippet(ARTICLE.repeat(4), 'محمد', { maxMatches })).toEqual(expected)
      }
      expect(marked(expected)).toHaveLength(3)
      expect(expected.matchCount).toBe(4)
      expect(buildSnippet(ARTICLE, 'محمد', null as unknown as SnippetOptions)).toEqual(buildSnippet(ARTICLE, 'محمد'))
      // Fractions are floored.
      expect(buildSnippet(ARTICLE, 'محمد', { radius: 3.9, maxMatches: 1.9 })).toEqual(buildSnippet(ARTICLE, 'محمد', { radius: 3, maxMatches: 1 }))
    })

    it('cuts a word that runs past 32 characters between two characters instead of following it', () => {
      const text = `${'ب'.repeat(100)}هدف${'ت'.repeat(100)}`
      const result = buildSnippet(text, 'هدف', { radius: 4 })
      expect(texts(result)).toEqual([RTL_DOTS, 'بببب', 'هدف', 'تتتت', RTL_DOTS])

      // Up to 32 more characters are followed to the end of the word.
      const near = `${'ب'.repeat(30)}هدف${'ت'.repeat(30)}`
      expect(excerpt(buildSnippet(near, 'هدف', { radius: 4 }))).toBe(near)
    })
  })

  describe('maxMatches', () => {
    const text = 'كتاب واحد ثم كتاب اثنان ثم كتاب ثلاثة ثم كتاب أربعة ثم كتاب خمسة'

    it('highlights the first maxMatches and counts every match', () => {
      const result = buildSnippet(text, 'كتاب', { radius: 4 })
      expect(marked(result)).toHaveLength(3)
      expect(result.matchCount).toBe(5)
      expect(buildSnippet(text, 'كتاب', { radius: 4, maxMatches: Infinity }).segments.filter(segment => segment.match)).toHaveLength(5)
      expect(marked(buildSnippet(text, 'كتاب', { radius: 4, maxMatches: 1 }))).toHaveLength(1)
    })

    it('stops before the next match so no hit is shown without a highlight', () => {
      const result = buildSnippet(text, 'كتاب', { radius: 60, maxMatches: 2 })
      expect(plain(result)).toBe('[[كتاب]] واحد ثم [[كتاب]] اثنان ثم…')
      expect(result.truncatedEnd).toBe(true)
      // Every visible occurrence is inside a match segment.
      for (const segment of result.segments) {
        if (!segment.match) expect(findSearchMatches(segment.text, 'كتاب')).toEqual([])
      }

      const dense = buildSnippet('فافافافا', 'فا', { maxMatches: 2 })
      expect(texts(dense)).toEqual(['فا', 'فا', RTL_DOTS])
      expect(dense.matchCount).toBe(4)
    })
  })

  describe('ellipsis', () => {
    it('adds none when nothing is cut', () => {
      const result = buildSnippet('مرحبا بالعالم', 'عالم')
      expect(texts(result)).toEqual(['مرحبا بال', 'عالم'])
      expect(result.truncatedStart).toBe(false)
      expect(result.truncatedEnd).toBe(false)
    })

    it('adds one only at the cut side for a match at offset 0 and at the end', () => {
      const first = buildSnippet(ARTICLE, 'في يوم', { radius: 8 })
      expect(plain(first)).toBe('[[في يوم]] من الأيام…')
      expect(first.truncatedStart).toBe(false)
      expect(first.truncatedEnd).toBe(true)
      expect(first.segments[0]).toEqual({ text: 'في يوم', match: true })

      const last = buildSnippet(ARTICLE, 'فاطمه', { radius: 8 })
      expect(plain(last)).toBe('…رسالة إلى [[فاطمة]]')
      expect(last.truncatedStart).toBe(true)
      expect(last.truncatedEnd).toBe(false)
      expect(last.segments[last.segments.length - 1]).toEqual({ text: 'فاطمة', match: true })
    })

    it('does not count surrounding whitespace as cut text', () => {
      const result = buildSnippet('   مرحبا بالعالم \n', 'مرحبا', { radius: 20 })
      expect(texts(result)).toEqual(['مرحبا', ' بالعالم'])
      expect(result.truncatedStart).toBe(false)
      expect(result.truncatedEnd).toBe(false)
    })

    it('wraps every ellipsis in RLM for right-to-left text and LRM otherwise', () => {
      const rtl = buildSnippet(ARTICLE, 'الى', { radius: 5 })
      expect(rtl.dir).toBe('rtl')
      const rtlDots = rtl.segments.filter(segment => segment.text.includes('…'))
      expect(rtlDots.map(segment => segment.text)).toEqual([RTL_DOTS, ` ${RTL_DOTS} `, ` ${RTL_DOTS} `])
      expect(excerpt(rtl)).not.toContain(LRM)

      const english = 'The quick brown fox jumps over the lazy dog and keeps running through the forest'
      const ltr = buildSnippet(english, 'fox', { radius: 6 })
      expect(ltr.dir).toBe('ltr')
      expect(texts(ltr)).toEqual([LTR_DOTS, 'brown ', 'fox', ' jumps', LTR_DOTS])
      expect(excerpt(ltr)).not.toContain(RLM)
    })

    it('uses a custom marker, stripped of bidi controls, and writes none for an empty one', () => {
      const custom = buildSnippet(ARTICLE, 'محمد', { radius: 3, ellipsis: '[...]' })
      expect(texts(custom)).toEqual([`${RLM}[...]${RLM}`, 'ذهب ', 'مُحَمَّدٌ', ' إلى', `${RLM}[...]${RLM}`])
      expect(buildSnippet(ARTICLE, 'محمد', { radius: 3, ellipsis: '\u202E...' })).toEqual(buildSnippet(ARTICLE, 'محمد', { radius: 3, ellipsis: '...' }))

      const none = buildSnippet(ARTICLE, 'الى', { radius: 5, ellipsis: '' })
      expect(texts(none)).toEqual(['مُحَمَّدٌ ', 'إلى', ' المدرسة', ' ', 'عاد ', 'إلى', ' البيت', ' ', 'رسالة ', 'إلى', ' فاطمة'])
      expect(none.truncatedStart).toBe(true)
      expect(buildSnippet(ARTICLE, 'محمد', { ellipsis: 5 as unknown as string })).toEqual(buildSnippet(ARTICLE, 'محمد'))
    })
  })

  describe('no match', () => {
    it('returns the leading excerpt', () => {
      const result = buildSnippet(ARTICLE, 'غير موجود', { radius: 10 })
      expect(result).toEqual({
        segments: [
          { text: 'في يوم من الأيام ذهب', match: false },
          { text: RTL_DOTS, match: false },
        ],
        truncatedStart: false,
        truncatedEnd: true,
        matchCount: 0,
        dir: 'rtl',
      })
    })

    it('returns the leading excerpt for an empty, blank-folding, missing or over-long query', () => {
      const leading = buildSnippet(ARTICLE, 'غير موجود')
      expect(texts(leading)[0]).toBe(ARTICLE.slice(0, texts(leading)[0]!.length))
      for (const query of ['', '\u064E\u0651', '\u200F', null, undefined, [], [''], 42 as unknown as string, `${ARTICLE} وزيادة`]) {
        expect(buildSnippet(ARTICLE, query)).toEqual(leading)
      }
    })

    it('returns a short text whole', () => {
      expect(buildSnippet('مرحبا بالعالم', 'كتاب')).toEqual({
        segments: [{ text: 'مرحبا بالعالم', match: false }],
        truncatedStart: false,
        truncatedEnd: false,
        matchCount: 0,
        dir: 'rtl',
      })
      expect(buildSnippet('قصير', 'استعلام أطول من النص كله').segments).toEqual([{ text: 'قصير', match: false }])
    })

    it('returns no segments for empty or non-string text', () => {
      const none = { segments: [], truncatedStart: false, truncatedEnd: false, matchCount: 0, dir: 'ltr' }
      for (const text of ['', null, undefined, 42 as unknown as string, {} as unknown as string, '\u202E\u200F']) {
        expect(buildSnippet(text, 'محمد')).toEqual(none)
      }
      expect(buildSnippet('  \n ', 'محمد').segments).toEqual([])
      expect(buildSnippet(ARTICLE, 'غير موجود', { radius: 0 }).segments).toEqual([{ text: RTL_DOTS, match: false }])
    })
  })

  describe('queries', () => {
    it('accepts several queries as an array', () => {
      const result = buildSnippet(ARTICLE, ['محمد', 'فاطمه', 'غير موجود'], { radius: 10 })
      expect(plain(result)).toBe('…الأيام ذهب [[مُحَمَّدٌ]] إلى المدرسة … رسالة إلى [[فاطمة]]')
      expect(result.matchCount).toBe(2)
    })

    it('orders matches by position, not by query', () => {
      const result = buildSnippet(ARTICLE, ['فاطمه', 'احمد', 'محمد'], { radius: 0, maxMatches: 2 })
      expect(marked(result)).toEqual(['مُحَمَّدٌ', 'أحمد'])
      expect(result.matchCount).toBe(3)
    })

    it('joins overlapping and repeated matches into one highlight', () => {
      const overlapping = buildSnippet('زار عبدالرحمن المدينة', ['عبدالرحمن', 'الرحمن', 'عبد', 'عبدالرحمن'])
      expect(texts(overlapping)).toEqual(['زار ', 'عبدالرحمن', ' المدينة'])
      expect(overlapping.matchCount).toBe(1)

      const crossing = buildSnippet('زار عبدالرحمن المدينة', ['عبدال', 'الرحمن'])
      expect(marked(crossing)).toEqual(['عبدالرحمن'])
    })

    it('keeps matches that only touch as separate highlights', () => {
      expect(marked(buildSnippet('نص عبدالله هنا', ['عبد', 'الله']))).toEqual(['عبد', 'الله'])
    })

    it('finds a Latin query inside Arabic text and keeps the text direction', () => {
      const text = 'نستخدم في هذا المشروع مكتبة Vue Router مع Pinia لإدارة الحالة في كل الصفحات'
      const result = buildSnippet(text, 'router', { radius: 12 })
      expect(plain(result)).toBe('…المشروع مكتبة Vue [[Router]] مع Pinia لإدارة…')
      expect(result.dir).toBe('rtl')
      expect(result.segments[0]!.text).toBe(RTL_DOTS)

      // The excerpt starts on the Latin word; the direction is still that of the text.
      const edge = buildSnippet(text, 'vue', { radius: 0 })
      expect(texts(edge)).toEqual([RTL_DOTS, 'Vue', RTL_DOTS])
      expect(edge.dir).toBe('rtl')
    })
  })

  describe('clusters that are never split', () => {
    it('keeps ZWNJ with its letter and Persian words whole', () => {
      const text = 'من می‌خواهم کتاب‌های تازه را بخوانم'
      const result = buildSnippet(text, 'تازه', { radius: 4 })
      expect(plain(result)).toBe('…کتاب‌های [[تازه]] را…')
      expect(excerpt(result)).toContain('کتاب\u200Cهای')

      // A match that ends before the joiner takes the joiner with it.
      const inside = buildSnippet(text, 'كتاب', { radius: 0, wordBoundary: false })
      expect(texts(inside)).toEqual([RTL_DOTS, 'کتاب\u200C', RTL_DOTS])
      const cut = buildSnippet(text, 'خواهم', { radius: 1, wordBoundary: false })
      expect(texts(cut)).toEqual([RTL_DOTS, 'ی\u200C', 'خواهم', RTL_DOTS])
    })

    it('keeps ZWJ with the letter it shapes', () => {
      const text = 'التاريخ ١٤٤٥ه\u200D الموافق ٢٠٢٤م تقريبًا'
      const result = buildSnippet(text, '1445', { radius: 1, wordBoundary: false })
      expect(texts(result)).toEqual([RTL_DOTS, '١٤٤٥', 'ه\u200D', RTL_DOTS])
    })

    it('keeps tatweel with the letter before it', () => {
      const text = 'قال عـبـدالله كلمته'
      expect(marked(buildSnippet(text, 'عبد'))).toEqual(['عـبـد'])
      expect(marked(buildSnippet(text, 'ع'))).toEqual(['عـ'])
      const cut = buildSnippet('كتــاب جميــل جدًا', 'جميل', { radius: 2, wordBoundary: false })
      expect(texts(cut)).toEqual([RTL_DOTS, 'ب ', 'جميــل', ' ج', RTL_DOTS])
    })

    it('never splits an emoji sequence, a flag or a skin tone', () => {
      const text = 'فرح 👨‍👩‍👧 فاز 🇸🇦 شكرا 👍🏽 تم'
      const family = buildSnippet(text, 'فرح', { radius: 2, wordBoundary: false })
      expect(texts(family)).toEqual(['فرح', ' 👨‍👩‍👧', RTL_DOTS])
      const flag = buildSnippet(text, 'فاز', { radius: 2, wordBoundary: false })
      expect(texts(flag)).toEqual([RTL_DOTS, '👨‍👩‍👧 ', 'فاز', ' 🇸🇦', RTL_DOTS])
      const tone = buildSnippet(text, 'شكرا', { radius: 2, wordBoundary: false })
      expect(texts(tone)).toEqual([RTL_DOTS, '🇸🇦 ', 'شكرا', ' 👍🏽', RTL_DOTS])

      // A query for one member of the family highlights the whole emoji.
      expect(marked(buildSnippet(text, '👩'))).toEqual(['👨‍👩‍👧'])
      expect(marked(buildSnippet('🇸🇦🇪🇬', '🇪'))).toEqual(['🇪🇬'])
    })

    it('never ends a segment inside a surrogate pair or before a combining mark', () => {
      const text = 'نص 𝒜𝒷𝒸 مع كَلِمَةٍ مُشَكَّلَةٍ وأخرى 😀😃😄 هنا'
      for (let radius = 0; radius <= 12; radius++) {
        for (const query of ['مع', 'كلمه', 'مشكله', '𝒷', 'هنا']) {
          for (const segment of buildSnippet(text, query, { radius, wordBoundary: false }).segments) {
            expect(segment.text).not.toMatch(/^[\uDC00-\uDFFF\p{M}]/u)
            expect(segment.text).not.toMatch(/[\uD800-\uDBFF]$/u)
          }
        }
      }
    })
  })

  describe('bidi controls in the input', () => {
    it('strips U+202E and the other controls before matching and cutting', () => {
      const text = 'الملف invoice_\u202Efdp.exe ليس مستند PDF'
      const result = buildSnippet(text, 'fdp.exe')
      expect(texts(result)).toEqual(['الملف invoice_', 'fdp.exe', ' ليس مستند PDF'])
      expect(excerpt(result)).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/)

      const marks = buildSnippet('\u200Fالعنوان\u200E: \u2067شارع\u2069 \u202Bالملك\u202C', 'شارع الملك')
      expect(texts(marks)).toEqual(['العنوان: ', 'شارع الملك'])
      expect(buildSnippet('\u202Eabc', 'abc').dir).toBe('ltr')
    })

    it('ignores controls in the query', () => {
      expect(marked(buildSnippet(ARTICLE, '\u202Eمحمد\u202C'))).toEqual(['مُحَمَّدٌ'])
    })
  })

  describe('direction', () => {
    it('comes from the first strong character of the whole text', () => {
      expect(buildSnippet('مرحبا world', 'world').dir).toBe('rtl')
      expect(buildSnippet('Hello عالم', 'عالم').dir).toBe('ltr')
      expect(buildSnippet('١٢٣ 456', '456').dir).toBe('ltr')
      expect(buildSnippet('2024 نتيجة', 'نتيجه').dir).toBe('rtl')
      expect(buildSnippet('שלום עולם', 'עולם').dir).toBe('rtl')
    })
  })

  describe('offsets round trip over the 40-string Arabic fixture', () => {
    const EXTENSION = /^[\p{M}\u0640\u200C\u200D]*$/u
    const segmenter = new Intl.Segmenter('ar', { granularity: 'grapheme' })

    function expectedMatches(source: string, queries: string[]): { start: number, end: number }[] {
      const all = queries.flatMap(query => findSearchMatches(source, query))
      all.sort((a, b) => a.start - b.start || a.end - b.end)
      const merged: { start: number, end: number }[] = []
      for (const match of all) {
        const previous = merged[merged.length - 1]
        if (previous && match.start < previous.end) previous.end = Math.max(previous.end, match.end)
        else merged.push({ ...match })
      }
      return merged
    }

    /** Assert every snippet property for one input and return how many matches were shown. */
    function roundTrip(text: string, queries: string[], options: SnippetOptions): number {
      const source = stripBidiControls(text)
      const result = buildSnippet(text, queries.length === 1 ? queries[0]! : queries, options)
      // One cheap assertion helper: thousands of cases run through it.
      const check = (condition: boolean, label: string): void => {
        if (!condition) throw new Error(`${label}: ${JSON.stringify({ text, queries, options, result })}`)
      }
      const expected = expectedMatches(source, queries)
      const maxMatches = options.maxMatches ?? 3
      const mark = result.dir === 'rtl' ? RLM : LRM
      const dots = `${mark}…${mark}`
      const graphemeStarts = new Set<number>([source.length])
      for (const part of segmenter.segment(source)) graphemeStarts.add(part.index)

      check(result.matchCount === expected.length, 'matchCount is every match in the source')
      const shown = result.segments.filter(segment => segment.match)
      check(shown.length === Math.min(expected.length, maxMatches), 'the first maxMatches are highlighted')

      // Split the segments into windows at the ellipsis segments.
      const windows: SnippetSegment[][] = []
      let current: SnippetSegment[] = []
      // A lone ellipsis is the trailing one: the no-match excerpt with radius 0.
      const trailing = result.segments[result.segments.length - 1]?.text === dots
      const leading = result.segments.length > 1 && result.segments[0]!.text === dots
      for (const segment of result.segments.slice(leading ? 1 : 0, trailing ? -1 : undefined)) {
        if (!segment.match && segment.text === ` ${dots} `) {
          windows.push(current)
          current = []
        }
        else {
          check(segment.text.length > 0, 'no empty segment')
          check(stripBidiControls(segment.text) === segment.text, 'bidi controls only around an ellipsis')
          current.push(segment)
        }
      }
      windows.push(current)
      check(leading === result.truncatedStart, 'leading ellipsis only at a cut start')
      check(trailing === result.truncatedEnd, 'trailing ellipsis only at a cut end')

      // Map every window back to its offsets in the source text.
      let matchIndex = 0
      let previousEnd = 0
      let firstStart = -1
      for (const window of windows) {
        const joined = window.map(segment => segment.text).join('')
        const firstMatch = window.findIndex(segment => segment.match)
        let start: number
        if (firstMatch === -1) {
          check(windows.length === 1 && expected.length === 0, 'only the no-match excerpt has no match')
          start = joined ? source.length - source.trimStart().length : 0
        }
        else {
          const before = window.slice(0, firstMatch).reduce((sum, segment) => sum + segment.text.length, 0)
          start = expected[matchIndex]!.start - before
        }
        const end = start + joined.length
        check(source.slice(start, end) === joined, 'a window is one unbroken slice of the source')
        check(start >= previousEnd, 'windows are in order and never overlap')
        if (firstStart === -1) firstStart = start
        else check(/\S/u.test(source.slice(previousEnd, start)), 'an ellipsis between windows stands for left-out text')

        let offset = start
        for (const segment of window) {
          const segmentEnd = offset + segment.text.length
          check(graphemeStarts.has(offset) && graphemeStarts.has(segmentEnd), 'segment edges are grapheme boundaries')
          if (segment.match) {
            const match = expected[matchIndex++]!
            check(offset === match.start, 'a highlight starts at the match offset')
            check(segmentEnd >= match.end, 'a highlight covers the match')
            check(EXTENSION.test(source.slice(match.end, segmentEnd)), 'a highlight grows only over marks, tatweel and joiners')
          }
          offset = segmentEnd
        }
        previousEnd = end
      }
      check(matchIndex === shown.length, 'every highlight was mapped')
      check(result.truncatedStart === /\S/u.test(source.slice(0, Math.max(firstStart, 0))), 'truncatedStart reports left-out text')
      check(result.truncatedEnd === /\S/u.test(source.slice(previousEnd)), 'truncatedEnd reports left-out text')

      // Searching the excerpt again finds the highlighted segments, and only them.
      const again = expectedMatches(result.segments.map(segment => segment.text).join(''), queries)
      const offsets: { start: number, end: number }[] = []
      let position = 0
      for (const segment of result.segments) {
        if (segment.match) offsets.push({ start: position, end: position + segment.text.length })
        position += segment.text.length
      }
      check(again.length === offsets.length, 'the excerpt holds no hit without a highlight')
      again.forEach((match, index) => {
        check(match.start === offsets[index]!.start && match.end <= offsets[index]!.end, 'a second search lands on the highlights')
      })
      return shown.length
    }

    it('has 40 strings that cover harakat, joiners, tatweel, emoji, Latin runs and bidi controls', () => {
      expect(SNIPPET_FIXTURE).toHaveLength(40)
      const all = SNIPPET_FIXTURE.map(item => item.text).join('\n')
      for (const needle of ['\u064E', '\u0651', '\u0640', '\u200C', '\u200D', '\u202E', '\u200F', '\u2066', '👨‍👩‍👧', '🇸🇦', '👍🏽', 'Vue', '١٢٣٤٥', 'ﻼ', '\r\n']) {
        expect({ needle, found: all.includes(needle) }).toEqual({ needle, found: true })
      }
      for (const { text, queries } of SNIPPET_FIXTURE) {
        for (const query of queries) {
          expect({ text, query, found: findSearchMatches(text, query).length > 0 }).toEqual({ text, query, found: true })
        }
      }
    })

    it('maps every segment back to its offsets in the source for every option set', () => {
      let cases = 0
      let highlights = 0
      for (const { text, queries } of SNIPPET_FIXTURE) {
        for (const radius of [0, 1, 2, 5, 12, 60, Infinity]) {
          for (const wordBoundary of [true, false]) {
            for (const maxMatches of [1, 3, Infinity]) {
              const options = { radius, wordBoundary, maxMatches }
              for (const query of queries) {
                highlights += roundTrip(text, [query], options)
                cases++
              }
              highlights += roundTrip(text, queries, options)
              roundTrip(text, ['لا يوجد هذا النص'], options)
              cases += 2
            }
          }
        }
      }
      expect(cases).toBeGreaterThan(6000)
      expect(highlights).toBeGreaterThan(cases / 2)
    })

    it('maps every prefix and suffix of the fixture strings back as well', () => {
      for (const { text, queries } of SNIPPET_FIXTURE) {
        const points = Array.from(text)
        for (let cut = 1; cut < points.length; cut += 3) {
          const head = points.slice(0, cut).join('')
          const tail = points.slice(cut).join('')
          for (const part of [head, tail]) {
            roundTrip(part, queries, { radius: 4, wordBoundary: true })
            roundTrip(part, queries, { radius: 2, wordBoundary: false, maxMatches: 2 })
          }
        }
      }
    })
  })

  it('adds little to the search on a long text', () => {
    const long = `${'كلمة عادية من نص طويل جدًا '.repeat(8_000)}مُحَمَّدٌ ${'ثم بقية النص '.repeat(2_000)}`
    expect(long.length).toBeGreaterThan(200_000)
    const best = (run: () => unknown): number => {
      let fastest = Infinity
      for (let round = 0; round < 5; round++) {
        const started = performance.now()
        run()
        fastest = Math.min(fastest, performance.now() - started)
      }
      return fastest
    }
    const search = best(() => findSearchMatches(long, 'محمد'))
    const snippet = best(() => buildSnippet(long, 'محمد'))
    // The search pass dominates; the snippet adds one cluster scan on top.
    expect(snippet).toBeLessThan(search * 4 + 250)

    const result = buildSnippet(long, 'محمد')
    expect(marked(result)).toEqual(['مُحَمَّدٌ'])
    expect(excerpt(result).length).toBeLessThan(200)
    expect(result.truncatedStart).toBe(true)
    expect(result.truncatedEnd).toBe(true)
  })
})

describe('segmentsToHtml (src/snippet.ts)', () => {
  it('wraps matches in <mark> and leaves the rest as text', () => {
    const { segments } = buildSnippet('ذهب مُحَمَّدٌ إلى المدرسة صباحًا', 'محمد', { radius: 6 })
    expect(segmentsToHtml(segments)).toBe(`ذهب <mark>مُحَمَّدٌ</mark> إلى المدرسة${RTL_DOTS}`)
  })

  it('escapes &, <, >, double and single quotes in plain and matched segments', () => {
    const { segments } = buildSnippet('a <b> & "c" \'d\' <script>alert(1)</script>', ['<b>', 'script', '"c"'], { maxMatches: Infinity })
    expect(segmentsToHtml(segments)).toBe(
      'a <mark>&lt;b&gt;</mark> &amp; <mark>&quot;c&quot;</mark> &#39;d&#39; &lt;<mark>script</mark>&gt;alert(1)&lt;/<mark>script</mark>&gt;',
    )
    expect(segmentsToHtml([{ text: '<img src=x onerror=alert(1)>', match: true }])).toBe('<mark>&lt;img src=x onerror=alert(1)&gt;</mark>')
    expect(segmentsToHtml([{ text: '&amp;', match: false }])).toBe('&amp;amp;')
  })

  it('produces markup that parses back to the same text and marks', () => {
    for (const { text, queries } of SNIPPET_FIXTURE) {
      const result = buildSnippet(`<i>${text}</i> & "x"`, queries, { radius: 8 })
      const host = document.createElement('div')
      host.innerHTML = segmentsToHtml(result.segments)
      // The HTML parser reads CRLF as LF; nothing else changes.
      expect(host.textContent).toBe(result.segments.map(segment => segment.text).join('').replace(/\r\n?/g, '\n'))
      expect([...host.querySelectorAll('mark')].map(mark => mark.textContent)).toEqual(marked(result))
      expect(host.querySelectorAll('*').length).toBe(marked(result).length)
    }
  })

  it('uses a custom tag and an escaped class', () => {
    const segments = [{ text: 'قبل ', match: false }, { text: 'نص', match: true }]
    expect(segmentsToHtml(segments, { tag: 'strong' })).toBe('قبل <strong>نص</strong>')
    expect(segmentsToHtml(segments, { tag: 'search-hit', className: 'hit hit--ar' })).toBe('قبل <search-hit class="hit hit--ar">نص</search-hit>')
    expect(segmentsToHtml(segments, { className: '"><script>' })).toBe('قبل <mark class="&quot;&gt;&lt;script&gt;">نص</mark>')
    expect(segmentsToHtml(segments, { className: '   ' })).toBe('قبل <mark>نص</mark>')
  })

  it('falls back to <mark> for a tag that is not a safe element name', () => {
    const segments = [{ text: 'alert(1)', match: true }]
    for (const tag of ['script', 'STYLE', 'iframe', 'textarea', 'template', 'svg', 'mark onclick=x', 'b><img', '', '1a', 'a b', 7 as unknown as string]) {
      expect({ tag, html: segmentsToHtml(segments, { tag }) }).toEqual({ tag, html: '<mark>alert(1)</mark>' })
    }
  })

  it('returns an empty string for missing input and skips invalid entries', () => {
    expect(segmentsToHtml([])).toBe('')
    expect(segmentsToHtml(null)).toBe('')
    expect(segmentsToHtml(undefined)).toBe('')
    expect(segmentsToHtml('نص' as unknown as SnippetSegment[])).toBe('')
    const mixed = [null, { text: 5, match: true }, { text: '', match: true }, { text: 'نص', match: false }] as unknown as SnippetSegment[]
    expect(segmentsToHtml(mixed)).toBe('نص')
    expect(segmentsToHtml([{ text: 'نص', match: true }], null as unknown as undefined)).toBe('<mark>نص</mark>')
  })
})

/**
 * The documentation is executable: every `expression // result` line of the
 * snippet example in the README, the API reference (both languages) and
 * llms-full.txt is run against the real functions.
 */
describe('snippet documented examples', () => {
  const DOCUMENTS = ['README.md', 'site/api.md', 'site/ar/api.md', 'site/public/llms-full.txt']
  const EXAMPLE = /^(\S.*?)\s+\/\/\s+(.+)$/

  // Vitest runs from the repository root.
  const readRepositoryFile = (path: string): Promise<string> => readFile(resolve(process.cwd(), path), 'utf8')

  async function documented(path: string): Promise<[source: string, actual: unknown, expected: unknown][]> {
    const results: [source: string, actual: unknown, expected: unknown][] = []
    for (const [, block] of (await readRepositoryFile(path)).matchAll(/```ts\n([\s\S]*?)```/g)) {
      if (!block!.startsWith('import { buildSnippet, segmentsToHtml } from \'vue-rtl-kit\'')) continue
      const body = block!.split('\n').map((line) => {
        const example = EXAMPLE.exec(line)
        if (example) return `results.push([${JSON.stringify(example[1])}, (${example[1]}), (${example[2]})])`
        return /^import /.test(line) ? '' : line
      }).join('\n')
      new Function('buildSnippet', 'segmentsToHtml', 'results', body)(buildSnippet, segmentsToHtml, results)
    }
    return results
  }

  it.each(DOCUMENTS)('%s matches the implementation', async (path) => {
    const results = await documented(path)
    expect(results).toHaveLength(7)
    for (const [source, actual, expected] of results) expect({ source, value: actual }).toEqual({ source, value: expected })
  })

  it('shows the same example on every surface', async () => {
    const sources = await Promise.all(DOCUMENTS.map(async path => (await documented(path)).map(([source]) => source)))
    for (const other of sources) expect(other).toEqual(sources[0])
  })
})
