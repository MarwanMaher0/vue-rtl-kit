/**
 * Script-aware word counting and reading-time estimation for Arabic, Persian,
 * Urdu, Hebrew, and Latin content.
 *
 * Pure functions, zero Vue imports, no DOM access and no network: safe during
 * SSR and tree-shakeable on their own.
 */
import type { PluralForms } from './format'
import { pickForm } from './plural'

/** Writing-system bucket used to pick default silent reading speeds. */
export type ReadingTimeScript = 'arab' | 'hebr' | 'latn'

/**
 * Default silent reading speeds (words per minute) by script.
 *
 * - `latn` (238 WPM): adult silent non-fiction English reading mean from
 *   Brysbaert (2019), "How many words do we read per minute? A review and
 *   meta-analysis of reading rate", Journal of Memory and Language, 109, 104047
 *   (190 studies, 18,573 participants; oral reading mean 183 WPM).
 * - `arab` (180 WPM): Arabic-script words carry attached proclitics and
 *   enclitics (`و`, `ف`, `ب`, `ل`, `ك`, `ال`, pronouns) so each orthographic
 *   word packs more morphemes than in English. Scaled from the IReST Arabic
 *   reading rate of 138 WPM (Trauzettel-Klosinski & Dietz, 2012, Investigative
 *   Ophthalmology & Visual Science, 53(9), 5452–5461) using Brysbaert's
 *   silent-to-oral ratio (138 × 238 / 183 ≈ 180 WPM).
 * - `hebr` (195 WPM): Hebrew shares Semitic proclitic morphology (`ו`, `ה`,
 *   `ב`, `ל`, `מ`, `ש`, `כ`). Scaled from the IReST Hebrew-to-English ratio
 *   (187 vs 228 WPM; Trauzettel-Klosinski & Dietz, 2012) against Brysbaert's
 *   238 WPM silent non-fiction baseline (238 × 187 / 228 ≈ 195 WPM).
 */
export const DEFAULT_WORDS_PER_MINUTE: Readonly<Record<ReadingTimeScript, number>> = {
  arab: 180,
  hebr: 195,
  latn: 238,
}

/** Options for {@link countWords}. */
export interface CountWordsOptions {
  /** Optional BCP-47 locale tag for symmetry with {@link readingTime}. */
  locale?: string
}

/** Options for {@link readingTime}. */
export interface ReadingTimeOptions {
  /** Override the script-based default reading speed (positive finite WPM). */
  wordsPerMinute?: number
  /** BCP-47 locale tag used to format `text` and as fallback script for digit-only input. */
  locale?: string
  /** When `true`, strip HTML tags, comments, `<script>`, `<style>`, `<code>`, and `<pre>` blocks without a DOM. */
  html?: boolean
}

/** Return value of {@link readingTime}. */
export interface ReadingTimeResult {
  /** Total number of counted words. */
  words: number
  /** Estimated reading time in whole minutes, rounded up (`0` when `words === 0`). */
  minutes: number
  /** Total estimated reading time in whole seconds (`0` when `words === 0`). */
  seconds: number
  /** Localized human-readable label (e.g. `'5 min read'`, `'٥ دقائق للقراءة'`). */
  text: string
}

const EMOJI = /[0-9#*]\uFE0F?\u20E3|[\u{1F1E6}-\u{1F1FF}]{2}|\p{Extended_Pictographic}(?:[\uFE0E\uFE0F\p{Emoji_Modifier}\u{E0020}-\u{E007F}]|\u200D\p{Extended_Pictographic})*/gu
const URL_OR_EMAIL = /(?:(?:https?|ftp):\/\/|mailto:|www\.)[^\s<>"'\u060C\u061B\u061F\u00AB\u00BB()[\]{}]+|[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/gu
const NON_SPLITTING_MARKS = /[\p{M}\u061C\u0640\u00AD\u200C-\u200F\u202A-\u202E\u2066-\u2069\uFC5E-\uFC63\uFE70-\uFE7F]/gu
const WORD_TOKEN = /\p{Script=Hebrew}+(?:["'\u2019\u05F3\u05F4\u05BE-]\p{Script=Hebrew}+)*|[\p{L}\p{Nd}]+(?:(?:[.,\u066B\u066C](?=\p{Nd})|['\u2019\u05F3\u05F4\u05BE-](?=[\p{L}\p{Nd}]))[\p{L}\p{Nd}]+)*/gu

const HAS_ARABIC_LETTER = /(?=\p{Script=Arabic})\p{L}/u
const HAS_HEBREW_LETTER = /(?=\p{Script=Hebrew})\p{L}/u
const HAS_ANY_LETTER = /\p{L}/u
const HAS_ARABIC_DIGIT = /[\u0660-\u0669\u06F0-\u06F9]/

const ARABIC_LOCALE = /^(?:ar|fa|ur|ps|sd|ckb|ug|ks|bal|glk|lrc|mzn|pnb|sdh)(?:-|$)/
const HEBREW_LOCALE = /^(?:he|iw|yi)(?:-|$)/
const SCRIPT_SUBTAG = /-(arab|aran|hebr|[a-z]{4})(?:-|$)/

const TAG_START = /<(\/?)([a-z][a-z0-9:-]*)(?=[\s/>]|$)/iy
const RAW_CLOSE = /<\/(script|style)(?=[\s/>]|$)/gi
const INLINE_TAG = /^(?:a|abbr|b|bdi|bdo|cite|data|del|dfn|em|i|ins|kbd|mark|q|rp|rt|ruby|s|samp|small|span|strong|sub|sup|time|u|var|wbr)$/
const ENTITY_PATTERN = /&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi
const ZERO_WIDTH_ENTITY = /^(?:shy|zwnj|zwj|lrm|rlm)$/
const SEP_ENTITY = /^(?:amp|lt|gt|nbsp|mdash|ndash|hellip|laquo|raquo|lsquo|ldquo|rdquo|copy|reg|trade|bull|middot|ensp|emsp|thinsp)$/

const ARABIC_FORMS: PluralForms = {
  zero: 'أقل من دقيقة',
  one: 'دقيقة واحدة',
  two: 'دقيقتان',
  few: '{n} دقائق',
  other: '{n} دقيقة',
}

function decodeEntities(text: string): string {
  return text.includes('&')
    ? text.replace(ENTITY_PATTERN, (match, hex?: string, dec?: string, name?: string) => {
        if (hex || dec) {
          const code = Number.parseInt(hex || dec!, hex ? 16 : 10)
          if (!Number.isFinite(code) || code <= 0 || code > 0x10FFFF || (code >= 0xD800 && code <= 0xDFFF)) return ''
          return code === 0xA0 ? ' ' : String.fromCodePoint(code)
        }
        const key = name!.toLowerCase()
        if (key === 'apos' || key === 'rsquo') return "'"
        if (key === 'quot') return '"'
        if (ZERO_WIDTH_ENTITY.test(key)) return ''
        return SEP_ENTITY.test(key) ? ' ' : match
      })
    : text
}

/**
 * Strip HTML tags, comments, `<script>`, `<style>`, `<code>`, and `<pre>` blocks
 * in a single linear pass without a DOM, then decode HTML entities.
 */
function stripHtml(html: string): string {
  const parts: string[] = []
  const len = html.length
  let skipDepth = 0
  let i = 0

  while (i < len) {
    const lt = html.indexOf('<', i)
    if (lt === -1) {
      if (skipDepth === 0) parts.push(html.slice(i))
      break
    }
    if (skipDepth === 0 && lt > i) parts.push(html.slice(i, lt))

    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4)
      i = end === -1 ? len : end + 3
      continue
    }

    const ch1 = html[lt + 1]
    if (ch1 === '!' || ch1 === '?') {
      const end = html.indexOf('>', lt + 2)
      i = end === -1 ? len : end + 1
      continue
    }

    TAG_START.lastIndex = lt
    const m = TAG_START.exec(html)
    if (!m) {
      if (skipDepth === 0) parts.push('<')
      i = lt + 1
      continue
    }

    let cursor = lt + m[0].length
    let quote = ''
    let last = ''
    while (cursor < len) {
      const ch = html[cursor]!
      if (quote) {
        if (ch === quote) quote = ''
      }
      else if (ch === '"' || ch === "'") quote = ch
      else if (ch === '>') break
      else if (ch > ' ') last = ch
      cursor++
    }
    if (cursor >= len) break

    const closing = Boolean(m[1])
    const tag = m[2]!.toLowerCase()
    const selfClosing = !closing && last === '/'
    i = cursor + 1

    if (!closing && (tag === 'script' || tag === 'style')) {
      if (!selfClosing) {
        RAW_CLOSE.lastIndex = i
        let closeMatch: RegExpExecArray | null
        while ((closeMatch = RAW_CLOSE.exec(html)) && closeMatch[1]!.toLowerCase() !== tag) {
          // keep scanning until the matching raw close tag
        }
        const end = closeMatch ? html.indexOf('>', closeMatch.index + closeMatch[0].length) : -1
        i = end === -1 ? len : end + 1
      }
      if (skipDepth === 0) parts.push(' ')
    }
    else if (tag === 'code' || tag === 'pre') {
      if (closing) {
        if (skipDepth > 0) skipDepth--
        if (skipDepth === 0) parts.push(' ')
      }
      else if (!selfClosing) {
        if (skipDepth === 0) parts.push(' ')
        skipDepth++
      }
    }
    else if (skipDepth === 0 && !INLINE_TAG.test(tag)) {
      parts.push(' ')
    }
  }

  return decodeEntities(parts.join(''))
}

type WordCounts = [arab: number, hebr: number, latn: number, neutral: number, hasArabicDigits: boolean]

function analyzeWords(text: string): WordCounts {
  if (typeof text !== 'string' || !text) return [0, 0, 0, 0, false]

  let neutral = 0
  const cleaned = text
    .replace(EMOJI, ' ')
    .replace(URL_OR_EMAIL, () => {
      neutral++
      return ' '
    })
    .replace(NON_SPLITTING_MARKS, '')

  let arab = 0
  let hebr = 0
  let latn = 0
  let hasArabicDigits = false

  for (const match of cleaned.matchAll(WORD_TOKEN)) {
    const token = match[0]
    if (HAS_ARABIC_LETTER.test(token)) arab++
    else if (HAS_HEBREW_LETTER.test(token)) hebr++
    else if (HAS_ANY_LETTER.test(token)) latn++
    else {
      neutral++
      if (!hasArabicDigits && HAS_ARABIC_DIGIT.test(token)) hasArabicDigits = true
    }
  }

  return [arab, hebr, latn, neutral, hasArabicDigits]
}

function scriptFromLocale(locale: string | undefined): ReadingTimeScript | undefined {
  if (typeof locale !== 'string') return undefined
  const tag = locale.trim().toLowerCase().replace(/_/g, '-')
  if (!tag) return undefined
  const beforeExt = tag.split(/-[a-z0-9](?:-|$)/)[0]!
  const m = SCRIPT_SUBTAG.exec(beforeExt)
  if (m) return m[1] === 'arab' || m[1] === 'aran' ? 'arab' : m[1] === 'hebr' ? 'hebr' : 'latn'
  if (ARABIC_LOCALE.test(beforeExt)) return 'arab'
  if (HEBREW_LOCALE.test(beforeExt)) return 'hebr'
  return 'latn'
}

function dominantScript(counts: WordCounts, locale: string | undefined): ReadingTimeScript {
  const [arab, hebr, latn, , hasArabicDigits] = counts
  if (arab > 0 || hebr > 0 || latn > 0) {
    if (arab > hebr && arab > latn) return 'arab'
    if (hebr > arab && hebr > latn) return 'hebr'
    if (latn > arab && latn > hebr) return 'latn'
    return scriptFromLocale(locale) || (arab >= hebr && arab >= latn ? 'arab' : hebr >= latn ? 'hebr' : 'latn')
  }
  return scriptFromLocale(locale) || (hasArabicDigits ? 'arab' : 'latn')
}

function formatMinutesNumber(rounded: number, tag: string): string {
  try {
    return new Intl.NumberFormat(tag).format(rounded)
  }
  catch {
    try {
      return new Intl.NumberFormat(tag.split('-')[0] || 'en').format(rounded)
    }
    catch {
      return String(rounded)
    }
  }
}

/**
 * Count words across Arabic, Persian, Urdu, Hebrew, and Latin text.
 *
 * - Arabic tashkeel, Hebrew niqqud, combining marks, tatweel (`ـ`), and
 *   Persian/Urdu ZWNJ (`\u200C`) never split or add words.
 * - Arabic comma (`،`), semicolon (`؛`), question mark (`؟`), and Urdu full
 *   stop (`۔`) separate words even without surrounding spaces.
 * - Numbers with Western, Arabic-Indic (`٠–٩`), or Persian (`۰–۹`) digits
 *   (including decimal and thousands separators) count as one word.
 * - URLs and email addresses count as one word each.
 * - Emoji (including skin-tone, flag, keycap, and ZWJ sequences) are ignored.
 *
 * @example
 * countWords('وَبِالْكِتَابِ، كــــتــــاب ١٬٢٣٤') // 3
 * countWords('راسلنا على info@example.com أو https://example.com') // 5
 */
export function countWords(
  text: string | null | undefined,
  _options?: CountWordsOptions,
): number {
  const [arab, hebr, latn, neutral] = analyzeWords(text as string)
  return arab + hebr + latn + neutral
}

/**
 * Format a reading time in minutes using localized plural forms.
 *
 * Uses the library's {@link pickForm} helper so Arabic applies all six CLDR
 * categories (`zero`, `one`, `two`, `few` for 3–10, `many` for 11–99, `other`
 * for 100+) and renders digits in the locale's numbering system (`ar-EG` writes
 * Arabic-Indic digits; `ar` and `en` write Western digits unless a `-u-nu-`
 * extension is present).
 *
 * @example
 * formatReadingTime(0, 'ar') // 'أقل من دقيقة للقراءة'
 * formatReadingTime(1, 'ar') // 'دقيقة واحدة للقراءة'
 * formatReadingTime(2, 'ar') // 'دقيقتان للقراءة'
 * formatReadingTime(5, 'ar-EG') // '٥ دقائق للقراءة'
 * formatReadingTime(11, 'ar') // '11 دقيقة للقراءة'
 * formatReadingTime(5, 'en') // '5 min read'
 */
export function formatReadingTime(minutes: number, locale?: string): string {
  const tag = typeof locale === 'string' && locale.trim() ? locale.trim().replace(/_/g, '-') : 'en'
  const isArabic = /^ar(?:-|$)/i.test(tag)
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    return isArabic ? `${ARABIC_FORMS.zero!} للقراءة` : '< 1 min read'
  }
  const rounded = Math.round(minutes)
  if (!isArabic) return `${formatMinutesNumber(rounded, tag)} min read`
  const form = pickForm(rounded, ARABIC_FORMS, tag)
  const label = form.includes('{n}') ? form.replace('{n}', formatMinutesNumber(rounded, tag)) : form
  return `${label} للقراءة`
}

/**
 * Estimate reading time for plain text or HTML.
 *
 * When `wordsPerMinute` is omitted, each script is timed at its documented
 * default silent reading speed ({@link DEFAULT_WORDS_PER_MINUTE}: 180 WPM for
 * Arabic script, 195 WPM for Hebrew, 238 WPM for Latin) so mixed Arabic and
 * English paragraphs are weighted smoothly without sudden jumps.
 *
 * Pass `{ html: true }` to strip HTML tags and ignore `<script>`, `<style>`,
 * `<code>`, and `<pre>` blocks safely without a DOM.
 *
 * @example
 * readingTime('مرحبا بالعالم')
 * // { words: 2, minutes: 1, seconds: 1, text: 'دقيقة واحدة للقراءة' }
 * readingTime('<article><p>Hello world</p><code>ignored()</code></article>', { html: true })
 * // { words: 2, minutes: 1, seconds: 1, text: '1 min read' }
 */
export function readingTime(
  textOrHtml: string | null | undefined,
  options: ReadingTimeOptions = {},
): ReadingTimeResult {
  const opts = options || {}
  const raw = typeof textOrHtml === 'string' ? textOrHtml : ''
  const counts = analyzeWords(opts.html ? stripHtml(raw) : raw)
  const [arab, hebr, latn, neutral] = counts
  const words = arab + hebr + latn + neutral
  const script = dominantScript(counts, opts.locale)
  const resolvedLocale = typeof opts.locale === 'string' && opts.locale.trim()
    ? opts.locale.trim()
    : script === 'arab' ? 'ar' : 'en'

  if (words === 0) {
    return { words: 0, minutes: 0, seconds: 0, text: formatReadingTime(0, resolvedLocale) }
  }

  const wpm = opts.wordsPerMinute
  const rawSeconds = typeof wpm === 'number' && Number.isFinite(wpm) && wpm > 0
    ? (words / wpm) * 60
    : (
        arab / DEFAULT_WORDS_PER_MINUTE.arab
        + hebr / DEFAULT_WORDS_PER_MINUTE.hebr
        + latn / DEFAULT_WORDS_PER_MINUTE.latn
        + neutral / DEFAULT_WORDS_PER_MINUTE[script]
      ) * 60

  const seconds = Math.max(1, Math.round(rawSeconds))
  const minutes = Math.ceil(seconds / 60)

  return {
    words,
    minutes,
    seconds,
    text: formatReadingTime(minutes, resolvedLocale),
  }
}
