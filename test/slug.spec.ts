/**
 * slugify: URL slugs that keep their Arabic.
 *
 * Covers tashkeel and tatweel, alef and alef maksura folding, NFKC, every
 * bidi control and zero-width character, mixed Arabic and English titles,
 * digits in three scripts, Arabic punctuation and whitespace, emoji, lone
 * surrogates, the maxLength boundaries, both modes with both ascii tables,
 * the separator and how it is sanitised, lowercase, fallback, non-string
 * input and idempotency.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import { slugify } from '../src'
import type { SlugDigits, SlugMode, SlugOptions } from '../src'

/** What `mode: 'unicode'` may return with the default separator. */
const UNICODE_SLUG = /^(?:(?=\p{L})[\p{Script=Arabic}\p{Script=Latin}]|[0-9\u0660-\u0669\u06F0-\u06F9]|-)*$/u
/** What `mode: 'ascii'` may return with the default separator. */
const ASCII_SLUG = /^[a-zA-Z0-9-]*$/
/** What `mode: 'unicode'` may return with any separator at all. */
const UNICODE_CHARACTERS = /^(?:(?=\p{L})[\p{Script=Arabic}\p{Script=Latin}]|[0-9\u0660-\u0669\u06F0-\u06F9]|[-._~])*$/u
/** What `mode: 'ascii'` may return with any separator at all: the unreserved characters of a URL. */
const ASCII_CHARACTERS = /^[a-zA-Z0-9\-._~]*$/
/** A high surrogate with no low surrogate after it, or a low one with no high before it. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

/** U+1DF00, a lowercase Latin letter outside the BMP: two UTF-16 code units. */
const ASTRAL_LETTER = '\u{1DF00}'

describe('slugify tashkeel, tatweel and marks', () => {
  it.each([
    ['مُحَمَّدٌ', 'محمد'],
    ['مَرْحَبًا بِالْعَالَم', 'مرحبا-بالعالم'],
    ['اللُّغَةُ الْعَرَبِيَّةُ', 'اللغة-العربية'],
    ['هٰذَا الكِتَابُ', 'هذا-الكتاب'],
    ['ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'الرحمن-الرحيم'],
    ['قُلْ ۖ هُوَ', 'قل-هو'],
    ['مـحـمـد', 'محمد'],
    ['عـــربي', 'عربي'],
    ['ـــمرحباـــ', 'مرحبا'],
    ['كِتَابٌ جَدِيدٌ عَنِ الْبَرْمَجَةِ', 'كتاب-جديد-عن-البرمجة'],
  ])('%s gives %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
  })

  it('gives one slug for the same title typed with and without tashkeel and tatweel', () => {
    const plain = slugify('محمد عبد الله')
    expect(slugify('مُحَمَّدٌ عَبْدُ اللَّهِ')).toBe(plain)
    expect(slugify('مـحـمـد عـبـد الله')).toBe(plain)
    expect(plain).toBe('محمد-عبد-الله')
  })

  it('removes combining marks that have no composed letter', () => {
    expect(slugify('x\u0301\u0302y')).toBe('xy')
    expect(slugify('ب\u0303ا')).toBe('با')
  })

  // NFKC turns each isolated form into a space and the mark, so the word used to split in two.
  it.each([
    ['U+FC5E shadda with dammatan', '\uFC5E'],
    ['U+FC5F shadda with kasratan', '\uFC5F'],
    ['U+FC60 shadda with fatha', '\uFC60'],
    ['U+FC61 shadda with damma', '\uFC61'],
    ['U+FC62 shadda with kasra', '\uFC62'],
    ['U+FC63 shadda with superscript alef', '\uFC63'],
    ['U+FE70 fathatan', '\uFE70'],
    ['U+FE71 fathatan on a tatweel', '\uFE71'],
    ['U+FE72 dammatan', '\uFE72'],
    ['U+FE74 kasratan', '\uFE74'],
    ['U+FE76 fatha', '\uFE76'],
    ['U+FE77 fatha on a tatweel', '\uFE77'],
    ['U+FE78 damma', '\uFE78'],
    ['U+FE79 damma on a tatweel', '\uFE79'],
    ['U+FE7A kasra', '\uFE7A'],
    ['U+FE7B kasra on a tatweel', '\uFE7B'],
    ['U+FE7C shadda', '\uFE7C'],
    ['U+FE7D shadda on a tatweel', '\uFE7D'],
    ['U+FE7E sukun', '\uFE7E'],
    ['U+FE7F sukun on a tatweel', '\uFE7F'],
    ['U+FCF2 shadda with fatha on a tatweel', '\uFCF2'],
    ['U+FCF3 shadda with damma on a tatweel', '\uFCF3'],
    ['U+FCF4 shadda with kasra on a tatweel', '\uFCF4'],
  ])('removes the presentation form %s without splitting the word', (_name, mark) => {
    expect(slugify(`مح${mark}مد`)).toBe('محمد')
    expect(slugify(`${mark}مح${mark}${mark}مد${mark}`)).toBe('محمد')
    expect(slugify(`مح${mark}مد`, { mode: 'ascii' })).toBe('mhmd')
    expect(slugify(`ab${mark}cd`)).toBe('abcd')
  })

  it('still splits words at a real space next to presentation-form tashkeel', () => {
    expect(slugify('كتاب\uFC5E جديد\uFE7E')).toBe('كتاب-جديد')
    expect(slugify('\uFC5E \uFE70', { fallback: 'untitled' })).toBe('untitled')
  })

  it('keeps the presentation forms of letters as the letters', () => {
    expect(slugify('\uFE8F\uFE8E\uFE8F\uFE7C')).toBe('باب')
    expect(slugify('\uFC5D')).toBe('ي')
  })
})

describe('slugify alef, alef maksura and teh marbuta', () => {
  it.each([
    ['أحمد', 'احمد'],
    ['إبراهيم', 'ابراهيم'],
    ['آدم', 'ادم'],
    ['ٱلله', 'الله'],
    ['ا\u0653دم', 'ادم'],
    ['ا\u0654حمد', 'احمد'],
    ['ا\u0655براهيم', 'ابراهيم'],
    ['مستشفى', 'مستشفي'],
    ['على الطاولة', 'علي-الطاولة'],
  ])('folds %s to %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
  })

  it.each([
    ['مدرسة', 'مدرسة'],
    ['القاهرة الجديدة', 'القاهرة-الجديدة'],
    ['مؤمن', 'مؤمن'],
    ['بئر', 'بئر'],
    ['ماء', 'ماء'],
    ['مو\u0654من', 'مؤمن'],
  ])('keeps teh marbuta and the other hamza carriers in %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
  })
})

describe('slugify NFKC normalisation', () => {
  it.each([
    ['ﻻ إله', 'لا-اله'],
    ['ﷲ', 'الله'],
    ['\uFE8F\uFE8E\uFE8F', 'باب'],
    ['ﷺ', 'صلي-الله-عليه-وسلم'],
    ['ＶＵＥ ３', 'vue-3'],
    ['ﬁle ﬂow', 'file-flow'],
    ['①②③', '123'],
    ['ⅷ', 'viii'],
    ['e\u0301cole', 'école'],
  ])('%s gives %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
  })
})

describe('slugify bidi controls and zero-width characters', () => {
  it.each([
    ['LRM', '\u200E'],
    ['RLM', '\u200F'],
    ['ALM', '\u061C'],
    ['LRE', '\u202A'],
    ['RLE', '\u202B'],
    ['PDF', '\u202C'],
    ['LRO', '\u202D'],
    ['RLO', '\u202E'],
    ['LRI', '\u2066'],
    ['RLI', '\u2067'],
    ['FSI', '\u2068'],
    ['PDI', '\u2069'],
    ['zero-width space', '\u200B'],
    ['word joiner', '\u2060'],
    ['byte order mark', '\uFEFF'],
    ['soft hyphen', '\u00AD'],
  ])('removes %s without splitting the word', (_name, control) => {
    expect(slugify(`مر${control}حبا`)).toBe('مرحبا')
    expect(slugify(`${control}hel${control}lo${control}`)).toBe('hello')
  })

  it.each([
    ['ZWNJ', '\u200C'],
    ['ZWJ', '\u200D'],
  ])('treats %s as a separator', (_name, joiner) => {
    expect(slugify(`مر${joiner}حبا`)).toBe('مر-حبا')
    expect(slugify(`${joiner}می${joiner}خواهم${joiner}`)).toBe('می-خواهم')
    expect(slugify(`a${joiner}${joiner} ${joiner}b`)).toBe('a-b')
  })

  it('cleans a title wrapped by isolate() and Intl marks', () => {
    expect(slugify('\u2068الإصدار \u20661.2.3\u2069 متاح\u2069\u200F')).toBe('الاصدار-1-2-3-متاح')
  })
})

describe('slugify mixed Arabic and English', () => {
  it.each([
    ['إصدار Vue 3.5 الجديد', 'اصدار-vue-3-5-الجديد'],
    ['تعلّم JavaScript في ٣٠ يومًا', 'تعلم-javascript-في-30-يوما'],
    ['Nuxt 4: ما الجديد؟', 'nuxt-4-ما-الجديد'],
    ['iPhone 15 Pro — مراجعة كاملة', 'iphone-15-pro-مراجعة-كاملة'],
    ['دليل CSS Grid للمبتدئين', 'دليل-css-grid-للمبتدئين'],
    ['C++ و C#', 'c-و-c'],
    ['البريد: user@example.com', 'البريد-user-example-com'],
  ])('%s gives %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
  })

  it('treats letters of other scripts as separators', () => {
    expect(slugify('שלום world')).toBe('world')
    expect(slugify('مرحبا Привет 你好 hello')).toBe('مرحبا-hello')
    expect(slugify('Ελληνικά')).toBe('')
  })
})

describe('slugify digits in three scripts', () => {
  it.each([
    ['2024', '2024'],
    ['٢٠٢٤', '2024'],
    ['۱۴۰۳', '1403'],
    ['٠١٢٣٤٥٦٧٨٩', '0123456789'],
    ['۰۱۲۳۴۵۶۷۸۹', '0123456789'],
    ['２０２４', '2024'],
    ['أخبار ٢٠٢٤', 'اخبار-2024'],
    ['٢٠٢٤/۱۴۰۳/2024', '2024-1403-2024'],
    ['٣٫٥ و١٬٢٣٤', '3-5-و1-234'],
  ])('writes %s with Latin digits by default: %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
    expect(slugify(title, { digits: 'latin' })).toBe(slug)
  })

  it.each([
    ['2024', '2024'],
    ['٢٠٢٤', '٢٠٢٤'],
    ['۱۴۰۳', '۱۴۰۳'],
    ['２０２４', '2024'],
    ['أخبار ٢٠٢٤', 'اخبار-٢٠٢٤'],
    ['٢٠٢٤/۱۴۰۳/2024', '٢٠٢٤-۱۴۰۳-2024'],
  ])('keeps the digits of %s as typed with digits: native: %s', (title, slug) => {
    expect(slugify(title, { digits: 'native' })).toBe(slug)
  })

  it('always writes Latin digits in ascii mode', () => {
    expect(slugify('٢٠٢٤/۱۴۰۳/2024', { mode: 'ascii' })).toBe('2024-1403-2024')
    expect(slugify('٢٠٢٤/۱۴۰۳/2024', { mode: 'ascii', digits: 'native' })).toBe('2024-1403-2024')
  })

  it('treats digits of other scripts as separators', () => {
    expect(slugify('a१२३b')).toBe('a-b')
    expect(slugify('१२३', { digits: 'native' })).toBe('')
  })

  it('falls back to Latin digits for an unknown digits value', () => {
    expect(slugify('٢٠٢٤', { digits: 'arab' as SlugDigits })).toBe('2024')
  })
})

describe('slugify Arabic punctuation and whitespace', () => {
  it.each([
    ['ما الجديد؟', 'ما-الجديد'],
    ['أولًا، ثانيًا؛ ثالثًا', 'اولا-ثانيا-ثالثا'],
    ['«مرحبا» بالعالم', 'مرحبا-بالعالم'],
    ['خصم ٥٠٪ اليوم', 'خصم-50-اليوم'],
    ['سؤال؟! جواب...', 'سؤال-جواب'],
    ['یہ اردو ہے۔ ختم', 'یہ-اردو-ہے-ختم'],
    ['نجمة ٭ فاصلة ؍ نهاية', 'نجمة-فاصلة-نهاية'],
    ['Hello, World!', 'hello-world'],
    ['a/b\\c|d', 'a-b-c-d'],
    ['snake_case and kebab-case', 'snake-case-and-kebab-case'],
    ['(قوس) [معقوف] {حاصرة}', 'قوس-معقوف-حاصرة'],
  ])('%s gives %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
  })

  it.each([
    ['a space', ' '],
    ['a tab', '\t'],
    ['a line feed', '\n'],
    ['a carriage return and line feed', '\r\n'],
    ['a no-break space', '\u00A0'],
    ['a narrow no-break space', '\u202F'],
    ['an ideographic space', '\u3000'],
    ['a line separator', '\u2028'],
  ])('turns %s into one separator', (_name, space) => {
    expect(slugify(`مرحبا${space}بالعالم`)).toBe('مرحبا-بالعالم')
    expect(slugify(`${space}${space}مرحبا${space}${space}${space}بالعالم${space}`)).toBe('مرحبا-بالعالم')
  })

  it('collapses repeated separators and trims both ends', () => {
    expect(slugify('--مرحبا -- - بالعالم--')).toBe('مرحبا-بالعالم')
    expect(slugify('  ،،، مرحبا ؛؛؛ ')).toBe('مرحبا')
  })

  it('removes apostrophes instead of splitting the word', () => {
    expect(slugify('don\'t stop')).toBe('dont-stop')
    expect(slugify('What\u2019s new')).toBe('whats-new')
    expect(slugify('\u2018Ali')).toBe('ali')
  })
})

describe('slugify empty input and fallback', () => {
  it.each([
    ['an empty string', ''],
    ['spaces', '   '],
    ['punctuation', '!!! ؟؟؟ ،،،'],
    ['tashkeel alone', '\u064E\u064F\u0650'],
    ['tatweel alone', 'ــــ'],
    ['bidi controls alone', '\u200F\u2067\u2069'],
  ])('returns an empty string for %s', (_name, title) => {
    expect(slugify(title)).toBe('')
    expect(slugify(title, { mode: 'ascii' })).toBe('')
    expect(slugify(title, { fallback: 'untitled' })).toBe('untitled')
  })

  it('returns the fallback as given', () => {
    expect(slugify('', { fallback: 'بدون عنوان' })).toBe('بدون عنوان')
    expect(slugify('', { fallback: 'No Title!', maxLength: 3 })).toBe('No Title!')
    expect(slugify('مرحبا', { fallback: 'untitled' })).toBe('مرحبا')
  })

  it('ignores a fallback that is not a string', () => {
    expect(slugify('', { fallback: 5 as unknown as string })).toBe('')
    expect(slugify('', { fallback: null as unknown as string })).toBe('')
  })
})

describe('slugify emoji', () => {
  it.each([
    ['مرحبا 👋 بالعالم 🌍', 'مرحبا-بالعالم'],
    ['🎉🎉🎉', ''],
    ['عائلة \u{1F468}\u200D\u{1F469}\u200D\u{1F467} سعيدة', 'عائلة-سعيدة'],
    ['مصر 🇪🇬 أولًا', 'مصر-اولا'],
    ['top 1\uFE0F\u20E3 list', 'top-1-list'],
    ['I ❤️ Vue', 'i-vue'],
    ['a😀b', 'a-b'],
  ])('%s gives %s', (title, slug) => {
    expect(slugify(title)).toBe(slug)
    expect(slugify(title)).not.toMatch(LONE_SURROGATE)
  })
})

describe('slugify lone surrogates', () => {
  it.each([
    ['a\uD800b', 'a-b'],
    ['a\uDC00b', 'a-b'],
    ['\uD83D', ''],
    ['\uDE00\uD83D', ''],
    ['\uDC00مرحبا\uD800', 'مرحبا'],
    ['مرحبا\uD83D بالعالم', 'مرحبا-بالعالم'],
  ])('never returns the lone surrogate of %j', (title, slug) => {
    expect(slugify(title)).toBe(slug)
    expect(slugify(title, { mode: 'ascii' })).not.toMatch(LONE_SURROGATE)
  })
})

describe('slugify maxLength', () => {
  it.each([
    [12, 'aaa-bbb-ccc'],
    [11, 'aaa-bbb-ccc'],
    [10, 'aaa-bbb'],
    [8, 'aaa-bbb'],
    [7, 'aaa-bbb'],
    [6, 'aaa'],
    [4, 'aaa'],
    [3, 'aaa'],
    [2, 'aa'],
    [1, 'a'],
  ])('cuts aaa bbb ccc at a separator for maxLength %i: %s', (maxLength, slug) => {
    expect(slugify('aaa bbb ccc', { maxLength })).toBe(slug)
  })

  it('cuts Arabic words at a separator too', () => {
    const title = 'مرحبا بالعالم يا أصدقاء'
    expect(slugify(title, { maxLength: 13 })).toBe('مرحبا-بالعالم')
    expect(slugify(title, { maxLength: 12 })).toBe('مرحبا')
    expect(slugify(title, { maxLength: 16 })).toBe('مرحبا-بالعالم-يا')
    expect(slugify(title, { maxLength: 4 })).toBe('مرحب')
  })

  it('defaults to 80 UTF-16 code units', () => {
    expect(slugify('a'.repeat(80))).toBe('a'.repeat(80))
    expect(slugify('a'.repeat(81))).toBe('a'.repeat(80))
    expect(slugify('a'.repeat(200))).toHaveLength(80)
    // Sixteen four-letter words and fifteen separators are 79 units; a seventeenth does not fit.
    expect(slugify(Array.from({ length: 30 }, () => 'كلمة').join(' '))).toBe(Array.from({ length: 16 }, () => 'كلمة').join('-'))
  })

  it('counts the separator in the length', () => {
    expect(slugify('aa bb', { separator: '---', maxLength: 7 })).toBe('aa---bb')
    expect(slugify('aa bb', { separator: '---', maxLength: 6 })).toBe('aa')
    expect(slugify('aa bb', { separator: '', maxLength: 4 })).toBe('aabb')
    expect(slugify('aa bb', { separator: '', maxLength: 3 })).toBe('aa')
  })

  it('removes the limit with Infinity', () => {
    expect(slugify('a'.repeat(500), { maxLength: Infinity })).toHaveLength(500)
    expect(slugify('كلمة '.repeat(100), { maxLength: Infinity })).toHaveLength(499)
  })

  it('floors a fraction', () => {
    expect(slugify('aaa bbb ccc', { maxLength: 7.9 })).toBe('aaa-bbb')
    expect(slugify('aaa bbb ccc', { maxLength: 1.5 })).toBe('a')
  })

  it.each([0, -1, -Infinity, Number.NaN, 0.5, '10', null, true])('uses the default for an invalid maxLength %j', (maxLength) => {
    expect(slugify('a'.repeat(200), { maxLength: maxLength as unknown as number })).toHaveLength(80)
  })

  it('never cuts inside a surrogate pair', () => {
    const word = ASTRAL_LETTER.repeat(3)
    expect(word).toHaveLength(6)
    expect(slugify(word, { maxLength: 6 })).toBe(word)
    expect(slugify(word, { maxLength: 5 })).toBe(ASTRAL_LETTER.repeat(2))
    expect(slugify(word, { maxLength: 4 })).toBe(ASTRAL_LETTER.repeat(2))
    expect(slugify(word, { maxLength: 3 })).toBe(ASTRAL_LETTER)
    expect(slugify(word, { maxLength: 2 })).toBe(ASTRAL_LETTER)
    expect(slugify(`ab${word}`, { maxLength: 3 })).toBe('ab')
    for (let maxLength = 1; maxLength <= 8; maxLength++) {
      const slug = slugify(`a${word} ${word}b`, { maxLength })
      expect(slug).not.toMatch(LONE_SURROGATE)
      expect(slug.length).toBeLessThanOrEqual(maxLength)
    }
  })

  it('returns the fallback when one code unit cannot hold the first character', () => {
    expect(slugify(ASTRAL_LETTER, { maxLength: 1 })).toBe('')
    expect(slugify(ASTRAL_LETTER, { maxLength: 1, fallback: 'x' })).toBe('x')
  })

  it('never cuts inside a separator made of surrogate pairs', () => {
    const joined = `a${ASTRAL_LETTER}b`
    expect(slugify('a b c', { separator: ASTRAL_LETTER, maxLength: 7 })).toBe(`${joined}${ASTRAL_LETTER}c`)
    expect(slugify('a b c', { separator: ASTRAL_LETTER, maxLength: 6 })).toBe(joined)
    expect(slugify('a b c', { separator: ASTRAL_LETTER, maxLength: 4 })).toBe(joined)
    expect(slugify('a b c', { separator: ASTRAL_LETTER, maxLength: 3 })).toBe('a')
    expect(slugify('a b c', { separator: ASTRAL_LETTER, maxLength: 2 })).toBe('a')
  })
})

describe('slugify mode: ascii', () => {
  /** The documented table, one row per letter. */
  const TABLE: [string, string][] = [
    ['ا', 'a'],
    ['ب', 'b'],
    ['ت', 't'],
    ['ث', 'th'],
    ['ج', 'j'],
    ['ح', 'h'],
    ['خ', 'kh'],
    ['د', 'd'],
    ['ذ', 'dh'],
    ['ر', 'r'],
    ['ز', 'z'],
    ['س', 's'],
    ['ش', 'sh'],
    ['ص', 's'],
    ['ض', 'd'],
    ['ط', 't'],
    ['ظ', 'z'],
    ['ع', 'a'],
    ['غ', 'gh'],
    ['ف', 'f'],
    ['ق', 'q'],
    ['ك', 'k'],
    ['ل', 'l'],
    ['م', 'm'],
    ['ن', 'n'],
    ['ه', 'h'],
    ['و', 'w'],
    ['ي', 'y'],
    ['ة', 'a'],
    ['ء', ''],
    ['ؤ', 'w'],
    ['ئ', 'y'],
    ['آ', 'a'],
    ['أ', 'a'],
    ['إ', 'a'],
    ['ٱ', 'a'],
    ['ى', 'y'],
    ['پ', 'p'],
    ['چ', 'ch'],
    ['ژ', 'zh'],
    ['ڤ', 'v'],
    ['ک', 'k'],
    ['گ', 'g'],
    ['ی', 'y'],
    ['\u0679', 't'],
    ['\u0688', 'd'],
    ['\u0691', 'r'],
    ['\u06BA', 'n'],
    ['\u06BE', 'h'],
    ['\u06C0', 'h'],
    ['\u06C1', 'h'],
    ['\u06C2', 'h'],
    ['\u06C3', 'a'],
    ['\u06D2', 'y'],
    ['\u06D3', 'y'],
  ]

  it.each(TABLE)('writes %s as %j', (letter, latin) => {
    expect(slugify(letter, { mode: 'ascii' })).toBe(latin)
    expect(slugify(`x${letter}x`, { mode: 'ascii' })).toBe(`x${latin}x`)
  })

  it.each([
    ['مرحبا بالعالم', 'mrhba-balaalm'],
    ['القاهرة الجديدة', 'alqahra-aljdyda'],
    ['محمد علي', 'mhmd-aly'],
    ['فاطمة الزهراء', 'fatma-alzhra'],
    ['شركة الخليج', 'shrka-alkhlyj'],
    ['ثلاثة ذئاب', 'thlatha-dhyab'],
    ['غرفة ضيوف', 'ghrfa-dywf'],
    ['ظرف صغير', 'zrf-sghyr'],
    ['أحمد إبراهيم آدم', 'ahmd-abrahym-adm'],
    ['مستشفى مؤمن', 'mstshfy-mwmn'],
    ['مُحَمَّدٌ عَبْدُ اللَّهِ', 'mhmd-abd-allh'],
    ['پژوهش چگونه کتاب', 'pzhwhsh-chgwnh-ktab'],
    ['ڤيديو', 'vydyw'],
    ['تعلّم Vue في ٣٠ يومًا', 'talm-vue-fy-30-ywma'],
    ['ﻻ ﷲ', 'la-allh'],
  ])('writes %s as %s', (title, slug) => {
    expect(slugify(title, { mode: 'ascii' })).toBe(slug)
    expect(slugify(title, { mode: 'ascii' })).toMatch(ASCII_SLUG)
  })

  it('drops Latin diacritics', () => {
    expect(slugify('Crème Brûlée', { mode: 'ascii' })).toBe('creme-brulee')
    expect(slugify('Ångström señor', { mode: 'ascii' })).toBe('angstrom-senor')
    expect(slugify('İstanbul', { mode: 'ascii' })).toBe('istanbul')
    expect(slugify('Crème Brûlée', { mode: 'ascii', lowercase: false })).toBe('Creme-Brulee')
  })

  it('keeps Latin diacritics in unicode mode', () => {
    expect(slugify('Crème Brûlée')).toBe('crème-brûlée')
    expect(slugify('Ångström señor', { mode: 'unicode' })).toBe('ångström-señor')
  })

  it.each([
    ['اردو زبان', 'ardw-zban'],
    ['لڑکے ٹھیک ہیں', 'lrky-thyk-hyn'],
    ['ڈاکٹر', 'daktr'],
    ['ہے', 'hy'],
    ['بھارت', 'bhart'],
    ['سورۃ', 'swra'],
    ['خانۀ دوست', 'khanh-dwst'],
    ['جذبۂ دل', 'jdhbh-dl'],
    ['مۓ', 'my'],
  ])('writes the Persian and Urdu letters in %s as %s', (title, slug) => {
    expect(slugify(title, { mode: 'ascii' })).toBe(slug)
    expect(slugify(title, { mode: 'ascii' })).toMatch(ASCII_SLUG)
    expect(slugify(title)).toBe(title.replace(/ /g, '-'))
  })

  it('writes a letter with a hamza above the same way composed and decomposed', () => {
    expect(slugify('خان\u06D5\u0654', { mode: 'ascii' })).toBe('khanh')
    expect(slugify('جذب\u06C1\u0654', { mode: 'ascii' })).toBe('jdhbh')
    expect(slugify('م\u06D2\u0654', { mode: 'ascii' })).toBe('my')
    expect(slugify('مو\u0654من', { mode: 'ascii' })).toBe('mwmn')
  })

  /** The documented Latin table: letters that have no base letter under their diacritic. */
  const LATIN_TABLE: [string, string, string, string][] = [
    ['\u00DF', 'ss', '\u1E9E', 'SS'],
    ['\u00E6', 'ae', '\u00C6', 'AE'],
    ['\u0153', 'oe', '\u0152', 'OE'],
    ['\u00F8', 'o', '\u00D8', 'O'],
    ['\u00F0', 'd', '\u00D0', 'D'],
    ['\u00FE', 'th', '\u00DE', 'TH'],
    ['\u0142', 'l', '\u0141', 'L'],
    ['\u0111', 'd', '\u0110', 'D'],
    ['\u0127', 'h', '\u0126', 'H'],
    ['\u0131', 'i', 'I', 'I'],
  ]

  it.each(LATIN_TABLE)('writes the Latin letter %s as %s and its capital %s as %s', (small, latin, capital, capitals) => {
    expect(slugify(small, { mode: 'ascii' })).toBe(latin)
    expect(slugify(capital, { mode: 'ascii' })).toBe(latin)
    expect(slugify(`x${small}x`, { mode: 'ascii' })).toBe(`x${latin}x`)
    expect(slugify(small, { mode: 'ascii', lowercase: false })).toBe(latin)
    expect(slugify(capital, { mode: 'ascii', lowercase: false })).toBe(capitals)
    expect(slugify(`X${capital}X`, { mode: 'ascii', lowercase: false })).toBe(`X${capitals}X`)
  })

  it.each([
    ['Straße', 'strasse'],
    ['STRAẞE', 'strasse'],
    ['ÆØÐ', 'aeod'],
    ['Æther', 'aether'],
    ['Œuvre complète', 'oeuvre-complete'],
    ['smørrebrød', 'smorrebrod'],
    ['Þór Guðmundsson', 'thor-gudmundsson'],
    ['Łódź', 'lodz'],
    ['Đakovo', 'dakovo'],
    ['Ħal Għargħur', 'hal-gharghur'],
    ['Iğdır', 'igdir'],
    ['ǿ Ǽ', 'o-ae'],
  ])('writes %s as %s', (title, slug) => {
    expect(slugify(title, { mode: 'ascii' })).toBe(slug)
    expect(slugify(title, { mode: 'ascii' })).toMatch(ASCII_SLUG)
  })

  it('keeps the case of the Latin table with lowercase: false', () => {
    const options: SlugOptions = { mode: 'ascii', lowercase: false }
    expect(slugify('Straße', options)).toBe('Strasse')
    expect(slugify('STRAẞE', options)).toBe('STRASSE')
    expect(slugify('ÆØÐ', options)).toBe('AEOD')
    expect(slugify('Þór', options)).toBe('THor')
    expect(slugify('İstanbul Iğdır', options)).toBe('Istanbul-Igdir')
  })

  it('leaves the Latin table letters alone in unicode mode', () => {
    expect(slugify('Straße')).toBe('straße')
    expect(slugify('ÆØÐ')).toBe('æøð')
    expect(slugify('ÆØÐ', { lowercase: false })).toBe('ÆØÐ')
  })

  it('treats letters outside both tables as separators', () => {
    expect(slugify('Azərbaycan', { mode: 'ascii' })).toBe('az-rbaycan')
    expect(slugify('ښار', { mode: 'ascii' })).toBe('ar')
    expect(slugify('ب\u06D5ر', { mode: 'ascii' })).toBe('b-r')
    expect(slugify('ښ', { mode: 'ascii' })).toBe('')
    expect(slugify('ښ ə', { mode: 'ascii', fallback: 'post' })).toBe('post')
  })

  it('falls back to unicode for an unknown mode', () => {
    expect(slugify('مرحبا', { mode: 'latin' as SlugMode })).toBe('مرحبا')
  })
})

describe('slugify separator', () => {
  it.each([
    ['-', 'مرحبا-بالعالم-2024'],
    ['_', 'مرحبا_بالعالم_2024'],
    ['.', 'مرحبا.بالعالم.2024'],
    ['~', 'مرحبا~بالعالم~2024'],
    ['--', 'مرحبا--بالعالم--2024'],
    ['_-_', 'مرحبا_-_بالعالم_-_2024'],
    ['', 'مرحبابالعالم2024'],
  ])('joins words with %j', (separator, slug) => {
    expect(slugify('مرحبا بالعالم ٢٠٢٤', { separator })).toBe(slug)
    expect(slugify(slug, { separator })).toBe(slug)
  })

  it.each([
    ['a space', ' '],
    ['a no-break space', '\u00A0'],
    ['a tab', '\t'],
    ['a line break', '\n'],
    ['a line separator', '\u2028'],
    ['a percent sign', '%'],
    ['a slash', '/'],
    ['a backslash', '\\'],
    ['a question mark', '?'],
    ['a number sign', '#'],
    ['an ampersand', '&'],
    ['a plus sign', '+'],
    ['an equals sign', '='],
    ['a colon', ':'],
    ['a semicolon', ';'],
    ['a comma', ','],
    ['an at sign', '@'],
    ['an apostrophe', '\''],
    ['a double quote', '"'],
    ['angle brackets', '<>'],
    ['an asterisk', '*'],
    ['an Arabic comma', '،'],
    ['an en dash', '–'],
    ['an em dash', '—'],
    ['an emoji', '😀'],
    ['a tatweel', 'ـ'],
    ['a fatha', '\u064E'],
    ['a ZWNJ', '\u200C'],
    ['an RLM', '\u200F'],
    ['a NUL', '\0'],
    ['a lone high surrogate', '\uD800'],
    ['a lone low surrogate', '\uDC00'],
    ['a Hebrew letter', 'ש'],
    ['a Chinese character', '你'],
    ['a Devanagari digit', '३'],
  ])('uses - for a separator that is only %s', (_name, separator) => {
    for (const mode of ['unicode', 'ascii'] as const) {
      const slug = slugify('one two', { mode, separator })
      expect(slug).toBe('one-two')
      expect(slugify(slug, { mode, separator })).toBe(slug)
    }
  })

  it.each([
    [' - ', '-'],
    [' _ ', '_'],
    ['%2D-', '-'],
    ['-/-', '--'],
    ['\n.\n', '.'],
    ['😀~😀', '~'],
    ['\u200F-\u200F', '-'],
    ['-x-', '--'],
    ['x-x', '-'],
    ['و_و', '_'],
    ['1.0', '.'],
  ])('keeps only the - . _ ~ of %j: %j', (separator, kept) => {
    for (const mode of ['unicode', 'ascii'] as const) {
      const slug = slugify('one two', { mode, separator })
      expect(slug).toBe(`one${kept}two`)
      expect(slugify(slug, { mode, separator })).toBe(slug)
    }
  })

  it.each<[string, SlugOptions, string]>([
    ['x', {}, 'onextwo'],
    ['x', { mode: 'ascii' }, 'onextwo'],
    ['7', {}, 'one7two'],
    ['7', { mode: 'ascii' }, 'one7two'],
    ['\u00E9', {}, 'one\u00E9two'],
    ['و', {}, 'oneوtwo'],
    ['ة', {}, 'oneةtwo'],
    ['ß', {}, 'oneßtwo'],
    ['٣', { digits: 'native' }, 'one٣two'],
    ['X', { lowercase: false }, 'oneXtwo'],
    ['X', { lowercase: false, mode: 'ascii' }, 'oneXtwo'],
    ['É', { lowercase: false }, 'oneÉtwo'],
    ['%20', {}, 'one20two'],
    [' x ', {}, 'onextwo'],
    ['x😀y', {}, 'onexytwo'],
    ['e\u0301', {}, 'oneetwo'],
  ])('keeps the letters and digits of %j that slugify returns unchanged with %j', (separator, options, slug) => {
    expect(slugify('one two', { ...options, separator })).toBe(slug)
    expect(slugify(slug, { ...options, separator })).toBe(slug)
  })

  it.each<[string, string, SlugOptions]>([
    ['U+00E9 in ascii mode', '\u00E9', { mode: 'ascii' }],
    ['an Arabic letter in ascii mode', 'و', { mode: 'ascii' }],
    ['a letter of the Latin table in ascii mode', 'ß', { mode: 'ascii' }],
    ['an uppercase letter while lowercase is on', 'X', {}],
    ['an uppercase letter in ascii mode while lowercase is on', 'X', { mode: 'ascii' }],
    ['an accented uppercase letter while lowercase is on', 'É', {}],
    ['an alef form that would be folded', 'أ', {}],
    ['an alef maksura that would be folded', 'ى', {}],
    ['an Arabic-Indic digit while digits are latin', '٣', {}],
    ['an Arabic-Indic digit in ascii mode', '٣', { mode: 'ascii', digits: 'native' }],
    ['a presentation form of a letter', '\uFE8F', {}],
    ['a fullwidth letter', 'ｘ', {}],
    ['a ligature', 'ﬁ', {}],
  ])('drops %s, so the separator is -', (_name, separator, options) => {
    const slug = slugify('one two', { ...options, separator })
    expect(slug).toBe('one-two')
    expect(slugify(slug, { ...options, separator })).toBe(slug)
  })

  it('never lets the separator add a character outside the allowed set', () => {
    const separators = [' ', '%', '\n', '😀', '\u00E9', 'É', '/', '?', '#', '<script>', '../', '%2F', 'a b', '\uD800', 'و', '٣', '-', '_.~', 'ـ', '\u200F', 'ß', 'ｘ']
    for (const separator of separators) {
      for (const options of [{}, { lowercase: false }, { digits: 'native' as const }]) {
        expect(slugify('مرحبا World ٢٠٢٤', { ...options, separator })).toMatch(UNICODE_CHARACTERS)
        expect(slugify('مرحبا World ٢٠٢٤', { ...options, separator, mode: 'ascii' })).toMatch(ASCII_CHARACTERS)
      }
      expect(slugify('مرحبا World ٢٠٢٤', { separator })).not.toMatch(/[A-Z\u0660-\u0669]/)
      expect(slugify('مرحبا World ٢٠٢٤', { separator, mode: 'ascii' })).not.toMatch(/[A-Z]/)
    }
  })

  it('needs no percent-encoding for any separator in ascii mode', () => {
    for (const separator of [' ', '%', '/', '?', '#', '&', '+', '\u00E9', '😀', '\n', '_', '.', '~', '--']) {
      const slug = slugify('القاهرة الجديدة ٢٠٢٤', { mode: 'ascii', separator })
      expect(encodeURIComponent(slug)).toBe(slug)
      expect(new URL(`/posts/${slug}`, 'https://example.com').pathname).toBe(`/posts/${slug}`)
    }
  })

  it('never throws for a separator made of surrogate halves', () => {
    expect(slugify('one two', { separator: '\uDC00\uD800' })).toBe('one-two')
    expect(slugify('one two', { separator: '\uD800-\uDC00' })).toBe('one-two')
    expect(slugify('one two', { separator: `\uD800${ASTRAL_LETTER}` })).toBe(`one${ASTRAL_LETTER}two`)
  })

  it('collapses the separator when the text already contains it', () => {
    expect(slugify('__a__b__', { separator: '_' })).toBe('a_b')
    expect(slugify('a-b_c', { separator: '_' })).toBe('a_b_c')
    expect(slugify('a--b', { separator: '--' })).toBe('a--b')
  })

  it.each([5, null, undefined, true, {}])('uses - for a separator that is not a string: %j', (separator) => {
    expect(slugify('مرحبا بالعالم', { separator: separator as unknown as string })).toBe('مرحبا-بالعالم')
  })
})

describe('slugify lowercase', () => {
  it('lowercases by default', () => {
    expect(slugify('Vue RTL Kit')).toBe('vue-rtl-kit')
    expect(slugify('Vue RTL Kit', { lowercase: true })).toBe('vue-rtl-kit')
    expect(slugify('ÉCOLE')).toBe('école')
  })

  it('keeps the case with lowercase: false', () => {
    expect(slugify('Vue RTL Kit', { lowercase: false })).toBe('Vue-RTL-Kit')
    expect(slugify('دليل Vue', { lowercase: false })).toBe('دليل-Vue')
    expect(slugify('Vue RTL Kit', { lowercase: false, mode: 'ascii' })).toBe('Vue-RTL-Kit')
  })

  it('leaves Arabic alone either way', () => {
    expect(slugify('مرحبا', { lowercase: true })).toBe(slugify('مرحبا', { lowercase: false }))
  })
})

describe('slugify input that is not a string', () => {
  it.each([
    ['undefined', undefined],
    ['null', null],
    ['a number', 42],
    ['zero', 0],
    ['NaN', Number.NaN],
    ['a boolean', true],
    ['a bigint', BigInt(10)],
    ['a symbol', Symbol('slug')],
    ['an object', { title: 'مرحبا' }],
    ['an array', ['مرحبا']],
    ['a function', () => 'مرحبا'],
    ['a String object', new String('مرحبا')],
    ['a Date', new Date(0)],
  ])('returns the fallback for %s and never throws', (_name, value) => {
    const text = value as unknown as string
    expect(slugify(text)).toBe('')
    expect(slugify(text, { fallback: 'untitled' })).toBe('untitled')
    expect(slugify(text, { mode: 'ascii', fallback: 'untitled' })).toBe('untitled')
  })

  it('returns an empty string with no arguments at all', () => {
    expect((slugify as () => string)()).toBe('')
  })

  it.each([null, undefined, 5, 'ascii', true, []])('uses the defaults for options that are not an object: %j', (options) => {
    expect(slugify('مرحبا بالعالم', options as unknown as SlugOptions)).toBe('مرحبا-بالعالم')
  })

  it('returns an empty string when reading the options throws', () => {
    const options = {
      get mode(): SlugMode {
        throw new Error('no mode')
      },
    }
    expect(slugify('مرحبا', options)).toBe('')
  })
})

describe('slugify idempotency and allowed characters', () => {
  const TITLES = [
    'مَرْحَبًا بِالْعَالَم',
    'إصدار Vue 3.5 الجديد',
    'تعلّم JavaScript في ٣٠ يومًا',
    'أخبار ٢٠٢٤ و۱۴۰۳ و2024',
    'مـحـمـد عَبْدُ اللَّهِ',
    'ﻻ إله إلا ﷲ',
    'مستشفى القاهرة الجديدة',
    'Crème Brûlée — Straße İstanbul',
    'مرحبا 👋 بالعالم 🌍',
    `a\uD800b ${ASTRAL_LETTER}${ASTRAL_LETTER} c`,
    'می\u200Cخواهم',
    '\u2067الإصدار \u20661.2.3\u2069\u2069',
    'پژوهش چگونه کتاب',
    'x'.repeat(120),
    'كلمة '.repeat(40),
    '',
    '؟؟؟',
  ]

  const OPTIONS: SlugOptions[] = [
    {},
    { mode: 'ascii' },
    { digits: 'native' },
    { lowercase: false },
    { mode: 'ascii', lowercase: false },
    { separator: '_' },
    { separator: '' },
    { separator: '--', maxLength: 12 },
    { separator: ' ' },
    { separator: '%', mode: 'ascii' },
    { separator: '\n', maxLength: 9 },
    { separator: '😀' },
    { separator: '\u00E9' },
    { separator: '\u00E9', mode: 'ascii' },
    { separator: 'X' },
    { separator: 'X', lowercase: false, maxLength: 11 },
    { separator: 'x-x', mode: 'ascii' },
    { separator: 'و', maxLength: 10 },
    { separator: '٣', digits: 'native' },
    { separator: '_.~', mode: 'ascii', lowercase: false },
    { separator: '/' },
    { maxLength: 1 },
    { maxLength: 7, digits: 'native' },
    { mode: 'ascii', maxLength: 9 },
    { fallback: 'untitled' },
  ]

  it.each(OPTIONS)('returns its own result unchanged with %j', (options) => {
    for (const title of TITLES) {
      const once = slugify(title, options)
      expect({ title, slug: slugify(once, options) }).toEqual({ title, slug: once })
    }
  })

  /** Deterministic random titles built from the characters the helper treats specially. */
  function randomTitles(count: number): string[] {
    const alphabet = [
      ...'ابتةثجحخدذرزسشصضطظعغفقكلمنهويىءآأإؤئٱپچژگکی',
      ...'abcXYZéÑßİæÞłØ',
      ...'ٹڈڑںھہے', '\u06C0', '\u06C2', '\u06D3', '\u06D5', '\uFC5E', '\uFE70', '\uFE7D',
      ...'0159٠٣٩۰۴۹',
      ...' \t-_.،؛؟!«»\'',
      'ـ', '\u064E', '\u0651', '\u0670', '\u200C', '\u200D', '\u200E', '\u200F', '\u2067', '\u2069', '\u200B', '\uFEFF',
      'ﻻ', 'ﷲ', '😀', '\uD800', '\uDC00', ASTRAL_LETTER, 'ש', '你',
    ]
    let seed = 0x2F6E2B1
    const next = (): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) & 0x7FFFFFFF
      return seed
    }
    return Array.from({ length: count }, () => {
      const length = next() % 40
      let title = ''
      for (let i = 0; i < length; i++) title += alphabet[next() % alphabet.length]!
      return title
    })
  }

  it('is idempotent, bounded and inside the allowed set for 400 random titles in every option set', () => {
    const titles = randomTitles(400)
    for (const options of OPTIONS) {
      const limit = options.maxLength ?? 80
      for (const title of titles) {
        const once = slugify(title, options)
        expect({ title, options, slug: slugify(once, options) }).toEqual({ title, options, slug: once })
        expect(once).not.toMatch(LONE_SURROGATE)
        if (once !== options.fallback) {
          expect(once.length).toBeLessThanOrEqual(limit)
          expect(once).toMatch(options.mode === 'ascii' ? ASCII_CHARACTERS : UNICODE_CHARACTERS)
        }
        if (options.separator === undefined && once !== options.fallback) {
          expect(once).toMatch(options.mode === 'ascii' ? ASCII_SLUG : UNICODE_SLUG)
          expect(once).not.toMatch(/^-|-$|--/)
        }
      }
    }
  })

  it('never returns tashkeel, tatweel, bidi controls or zero-width characters', () => {
    const forbidden = /[\p{M}\u0640\u061C\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/u
    for (const title of [...TITLES, ...randomTitles(200)]) {
      expect(slugify(title)).not.toMatch(forbidden)
      expect(slugify(title, { digits: 'native', lowercase: false })).not.toMatch(forbidden)
    }
  })

  it('writes only Latin digits unless digits is native', () => {
    for (const title of [...TITLES, ...randomTitles(200)]) {
      expect(slugify(title)).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/)
    }
  })
})

describe('slugify source', () => {
  it('reuses stripBidiControls and transliterateDigits by import', async () => {
    const source = await readFile(resolve(process.cwd(), 'src/slug.ts'), 'utf8')
    expect(source).toContain('import { stripBidiControls } from \'./bidi\'')
    expect(source).toContain('import { transliterateDigits } from \'./format\'')
    expect(source).toContain('stripBidiControls(text.replace(PRESENTATION_TASHKEEL, \'\').normalize(\'NFKC\'))')
    expect(source).toContain('transliterateDigits(value, \'latn\')')
    expect(source).not.toMatch(/from 'vue'/)
    expect(source).not.toMatch(/\b(?:window|navigator)\b|\bdocument\./)
  })
})
