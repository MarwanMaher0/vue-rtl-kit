/**
 * URL slugs for Arabic and mixed Arabic and Latin titles.
 *
 * The bug this file exists for: the usual slugifier keeps `[a-z0-9]` and drops
 * the rest, so `'مرحبا بالعالم'` becomes `''` and every Arabic article ends up
 * at `/posts/` or `/posts/untitled`. Keeping the letters is not enough either:
 * a title pasted from a document carries tashkeel (`مُحَمَّد`), tatweel
 * (`مـحـمـد`), bidi controls and Arabic-Indic digits (`٢٠٢٤`), so the same
 * title produces a different URL for every way of typing it.
 *
 * The fix: normalise first, then keep only letters and digits. NFKC unfolds
 * presentation forms, marks and tatweel are removed, alef forms and alef
 * maksura are folded, digits are unified, and everything that is not a letter
 * or digit becomes one separator.
 *
 * `mode: 'ascii'` writes the Arabic letters with the table below. It is this
 * library's own table: it follows no published romanization standard, it is
 * lossy (several letters share one output) and it cannot be reversed. Arabic
 * text does not write short vowels, so neither does the output. Latin letters
 * lose their diacritics, and the few that have no base letter to fall back on
 * (`ß`, `æ`, `ø` and others) are written with a second small table.
 */
import { stripBidiControls } from './bidi'
import { transliterateDigits } from './format'

/** Which letters {@link slugify} keeps. */
export type SlugMode = 'unicode' | 'ascii'

/** How {@link slugify} writes digits in `mode: 'unicode'`. */
export type SlugDigits = 'latin' | 'native'

/** Options for {@link slugify}. */
export interface SlugOptions {
  /**
   * `'unicode'` (default) keeps Arabic-script and Latin-script letters and
   * digits. `'ascii'` writes Arabic-script letters with the documented table,
   * drops Latin diacritics (`é` becomes `e`), writes the Latin letters that
   * have no plain letter underneath with a second table (`ß` becomes `ss`)
   * and returns only `a-z`, `A-Z` and `0-9` between separators.
   */
  mode?: SlugMode
  /**
   * String placed between words. Defaults to `'-'`.
   *
   * It is sanitised, so it cannot put a character into the slug that a title
   * could not. Of its characters only `-`, `.`, `_` and `~` are kept (the
   * punctuation RFC 3986 section 2.3 lists as unreserved). A separator with
   * none of those keeps the letters and digits that `slugify` returns
   * unchanged with the same options: `é` is kept in `mode: 'unicode'` and
   * dropped in `mode: 'ascii'`, and `X` is dropped unless `lowercase` is
   * `false`. Characters are kept or dropped, never rewritten. A space, `%`,
   * `/`, a line break and an emoji are always dropped. When nothing is left
   * the separator is `'-'`. An empty string is the exception: it is kept and
   * joins the words directly.
   */
  separator?: string
  /**
   * Longest result, in UTF-16 code units (`String.length`). A longer slug is
   * cut at the last separator that fits; a first word that is longer than the
   * limit by itself is cut inside the word, never inside a surrogate pair.
   * `Infinity` removes the limit. Zero, a negative number, `NaN` and a
   * non-number fall back to the default. Defaults to `80`.
   */
  maxLength?: number
  /** Lowercase cased letters. Defaults to `true`. */
  lowercase?: boolean
  /**
   * `'latin'` (default) writes Arabic-Indic (`٠`–`٩`) and Persian (`۰`–`۹`)
   * digits as `0`–`9`. `'native'` keeps each digit in the script it was typed
   * in. `mode: 'ascii'` always writes `0`–`9`.
   */
  digits?: SlugDigits
  /**
   * Returned as given when the result is empty or `text` is not a string.
   * Defaults to `''`.
   */
  fallback?: string
}

/**
 * The `mode: 'ascii'` table for Arabic-script letters, applied after the alef
 * forms are folded to `ا` and alef maksura to `ي`. Hamza on the line has no
 * output. An Arabic-script letter that is not listed here is treated as a
 * separator.
 *
 * The Persian and Urdu letters follow the Arabic letter they are a form of,
 * not their sound: every heh gives `h`, every yeh gives `y`, and the Urdu
 * retroflex letters give the plain `t`, `d` and `r`. A hamza above (`ۀ`, `ۂ`,
 * `ۓ`) is dropped like any other mark.
 */
const ASCII_LETTERS: Record<string, string> = {
  ء: '',
  ؤ: 'w',
  ئ: 'y',
  ا: 'a',
  ب: 'b',
  ة: 'a',
  ت: 't',
  ث: 'th',
  ج: 'j',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'dh',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'd',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  و: 'w',
  ي: 'y',
  پ: 'p',
  چ: 'ch',
  ژ: 'zh',
  ڤ: 'v',
  ک: 'k',
  گ: 'g',
  ی: 'y',
  ٹ: 't', // U+0679 tteh
  ڈ: 'd', // U+0688 ddal
  ڑ: 'r', // U+0691 rreh
  ں: 'n', // U+06BA noon ghunna
  ھ: 'h', // U+06BE heh doachashmee
  ۀ: 'h', // U+06C0 heh with yeh above
  ہ: 'h', // U+06C1 heh goal
  ۂ: 'h', // U+06C2 heh goal with hamza above
  ۃ: 'a', // U+06C3 teh marbuta goal
  ے: 'y', // U+06D2 yeh barree
  ۓ: 'y', // U+06D3 yeh barree with hamza above
}

/**
 * The `mode: 'ascii'` table for Latin letters that have no decomposition, so
 * removing diacritics leaves them as they are. A capital gives the same
 * letters in capitals (`Æ` gives `AE`, `Þ` gives `TH`, `ẞ` gives `SS`). Any
 * other Latin letter outside `a-z` is treated as a separator.
 */
const LATIN_LETTERS: Record<string, string> = {
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ø: 'o',
  ð: 'd',
  þ: 'th',
  ł: 'l',
  đ: 'd',
  ħ: 'h',
  ı: 'i',
}

/** The keys of {@link LATIN_LETTERS} and their capitals. */
const LATIN_LETTER = /[ßæœøðþłđħıẞÆŒØÐÞŁĐĦ]/g

/**
 * Arabic presentation-form tashkeel (U+FC5E to U+FC63, U+FE70 to U+FE7F
 * without the tail fragment U+FE73). NFKC turns the isolated forms into a
 * space followed by the mark, which would split the word, so they are removed
 * before NFKC runs.
 */
const PRESENTATION_TASHKEEL = /[\uFC5E-\uFC63\uFE70-\uFE72\uFE74\uFE76-\uFE7F]/g

/**
 * Removed without leaving a separator: every combining mark (tashkeel and the
 * Quranic annotation marks included), tatweel, the small waw and small yeh
 * (U+06E5, U+06E6), soft hyphen, zero-width space, word joiner, the byte
 * order mark, and the apostrophes `'` `‘` `’`, so `don't` gives `dont`.
 * ZWNJ (U+200C) and ZWJ (U+200D) are not listed: they separate words.
 */
const REMOVED = /[\p{M}\u0640\u06E5\u06E6\u00AD\u200B\u2060\uFEFF'\u2018\u2019]/gu

/** Alef with madda above, with hamza above, with hamza below, and alef wasla. */
const ALEF_FORMS = /[\u0622\u0623\u0625\u0671]/g

/** Alef maksura. */
const ALEF_MAKSURA = /\u0649/g

/** The Arabic letters the `ascii` table is asked about. */
const ARABIC_LETTER = /[\u0621-\u06D3]/g

/** A run of Arabic-script or Latin-script letters and digits in three scripts. */
const UNICODE_WORD = /(?:(?=\p{L})[\p{Script=Arabic}\p{Script=Latin}]|[0-9\u0660-\u0669\u06F0-\u06F9])+/gu

/** A run of ASCII letters and digits. */
const ASCII_WORD = /[a-z0-9]+/gi

/** The punctuation a separator may contain: the unreserved marks of RFC 3986 section 2.3. */
const SEPARATOR_MARK = /[-._~]/

/** Normalise a title and return its words: the runs of letters and digits the mode keeps. */
function wordsOf(text: string, ascii: boolean, lower: boolean, native: boolean): string[] {
  let value = stripBidiControls(text.replace(PRESENTATION_TASHKEEL, '').normalize('NFKC'))
  if (lower) value = value.toLowerCase()
  value = value.replace(ALEF_FORMS, '\u0627').replace(ALEF_MAKSURA, '\u064A')
  if (ascii || !native) value = transliterateDigits(value, 'latn')
  if (ascii) {
    // After the digits: the Arabic-Indic digits sit inside the letter range.
    // Before NFKD: it would split `ۀ` into another letter and a hamza. The
    // marks and unlisted letters in the range are left for the steps below.
    value = value.replace(ARABIC_LETTER, letter => ASCII_LETTERS[letter] ?? letter)
    // Decomposing splits a Latin letter from its diacritic, which REMOVED then drops.
    value = value.normalize('NFKD')
  }
  value = value.replace(REMOVED, '')
  if (ascii) value = value.replace(LATIN_LETTER, letter => LATIN_LETTERS[letter] ?? LATIN_LETTERS[letter.toLowerCase()]!.toUpperCase())
  return value.match(ascii ? ASCII_WORD : UNICODE_WORD) ?? []
}

/**
 * Turn a title into a URL slug that keeps its Arabic.
 *
 * Always, in both modes:
 *
 * - NFKC normalisation, so presentation forms (`ﻻ`), fullwidth letters and
 *   fullwidth digits become their plain characters.
 * - Tashkeel and every other combining mark (the Arabic presentation forms
 *   of tashkeel included), tatweel (`U+0640`), bidi controls, zero-width
 *   space, word joiner, the byte order mark and soft hyphen are removed. ZWNJ
 *   and ZWJ separate words.
 * - `آ`, `أ`, `إ` and `ٱ` become `ا`, and `ى` becomes `ي`. `ة`, `ؤ` and `ئ`
 *   are kept.
 * - Whitespace, Arabic and Latin punctuation, symbols, emoji and letters of
 *   other scripts each become a separator. Repeated separators collapse to
 *   one and none is left at either end.
 * - The result contains only the allowed letters and digits and the
 *   sanitised separator (see {@link SlugOptions.separator}), and running it
 *   through `slugify` again returns it unchanged.
 *
 * Never throws. A `text` that is not a string returns `fallback`.
 *
 * @example
 * slugify('مَرْحَبًا بِالْعَالَم') // 'مرحبا-بالعالم'
 * slugify('إصدار Vue 3.5 الجديد') // 'اصدار-vue-3-5-الجديد'
 * slugify('أخبار ٢٠٢٤') // 'اخبار-2024'
 * slugify('القاهرة الجديدة', { mode: 'ascii' }) // 'alqahra-aljdyda'
 */
export function slugify(text: string, options?: SlugOptions): string {
  let fallback = ''
  try {
    const { mode, separator, maxLength, lowercase, digits, fallback: wanted } = options ?? {}
    if (typeof wanted === 'string') fallback = wanted
    if (typeof text !== 'string') return fallback

    const words = (value: string): string[] => wordsOf(value, mode === 'ascii', lowercase !== false, digits === 'native')
    const limit = typeof maxLength === 'number' && maxLength >= 1 ? Math.floor(maxLength) : 80

    let joiner = '-'
    if (typeof separator === 'string') {
      const keep = (wanted: (char: string) => boolean): string => Array.from(separator).filter(wanted).join('')
      // Punctuation alone, or letters and digits alone: a separator that mixed
      // the two would be read back as part word, and the slug would not survive
      // a second pass.
      joiner = separator && (keep(char => SEPARATOR_MARK.test(char)) || keep(char => words(char)[0] === char) || '-')
    }

    let slug = ''
    for (const word of words(text)) {
      const next = slug ? slug + joiner + word : word
      if (next.length > limit) {
        if (!slug) {
          // One word longer than the limit: cut inside it, but not between the
          // two halves of a surrogate pair.
          const last = word.charCodeAt(limit - 1)
          slug = word.slice(0, last >= 0xD800 && last <= 0xDBFF ? limit - 1 : limit)
        }
        break
      }
      slug = next
    }
    return slug || fallback
  }
  catch {
    return fallback
  }
}
