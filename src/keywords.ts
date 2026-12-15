/**
 * Tokenisation, stopword lists, light stemming and keyword extraction for
 * Arabic (and mixed Arabic / Latin) content.
 *
 * Apps that tag, index or summarize Arabic text need more than the character
 * folding in `search.ts`: they need word tokens with offsets into the original
 * string, a stopword list, a cheap stem that groups `المعلم` / `المعلمون` /
 * `المعلمين`, and a ranked keyword list. These helpers are pure, Vue-free and
 * DOM-free, so they are safe during SSR and tree-shakeable on their own.
 *
 * Scope: this is a *light* stemmer and a frequency ranker, not a morphological
 * analyser. It strips a small, fixed set of clitics and never extracts roots,
 * so broken plurals (`كتاب` / `كتب`) are not unified.
 */
import { stripBidiControls } from './bidi'
import { foldSearchText } from './search'

/** One word token produced by {@link tokenizeArabic}. */
export interface ArabicToken {
  /** Surface text with bidi controls and tatweel removed, harakat kept. */
  text: string
  /** {@link foldSearchText} of `text` (the normalised matching key). */
  folded: string
  /** Inclusive start offset in UTF-16 code units of the original input. */
  start: number
  /** Exclusive end offset in UTF-16 code units of the original input. */
  end: number
}

/** Options for {@link tokenizeArabic}. */
export interface TokenizeArabicOptions {
  /**
   * Keep digit-only tokens (Arabic-Indic and Persian digits fold to ASCII).
   * @default false
   */
  keepNumbers?: boolean
  /**
   * Minimum folded length for a token to be kept.
   * @default 2
   */
  minLength?: number
  /**
   * Keep Latin-script words found inside the text.
   * @default true
   */
  includeLatin?: boolean
}

/** Stemming depth for {@link lightStem}. */
export type StemLevel = 'none' | 'light'

/** Options for {@link lightStem}. */
export interface LightStemOptions {
  /**
   * `'light'` strips clitics; `'none'` only folds the word.
   * @default 'light'
   */
  level?: StemLevel
}

/** One ranked keyword returned by {@link extractKeywords}. */
export interface Keyword {
  /** Most frequent surface form of the group. */
  term: string
  /** Light stem shared by the group (bigrams join two stems with a space). */
  stem: string
  /** Number of occurrences. */
  count: number
  /** Term frequency boosted when the term is first seen early. */
  score: number
  /** Start offsets of every occurrence, ascending. */
  positions: number[]
}

/** Options for {@link extractKeywords}. */
export interface ExtractKeywordsOptions {
  /**
   * Maximum number of keywords to return.
   * @default 10
   */
  limit?: number
  /**
   * Minimum occurrence count for a keyword to be kept.
   * @default 1
   */
  minCount?: number
  /**
   * Locale whose built-in stopword list is used (`'ar'` or `'en'`).
   * @default 'ar'
   */
  locale?: string
  /**
   * Custom stopwords replacing the built-in list; each entry is folded.
   */
  stopwords?: Iterable<string>
  /**
   * `1` extracts single words; `2` extracts bigrams of adjacent non-stopword
   * tokens in the same sentence.
   * @default 1
   */
  ngrams?: 1 | 2
}

const TATWEEL = /\u0640/g
const ARABIC_LETTER = /\p{Script=Arabic}/u
const LATIN_LETTER = /\p{Script=Latin}/u
const DIGIT_ONLY = /^\d+$/
const HAS_DIGIT = /\p{Nd}/u

/**
 * Script-homogeneous runs: Arabic letters (with marks, tatweel and bidi glue),
 * Latin letters (with marks), or decimal digits. Used to split a mixed-script
 * segment and as the regex fallback when `Intl.Segmenter` is unavailable.
 */
const SCRIPT_RUN = /(?:(?=[\p{Script=Arabic}])\p{L}|\p{M}|[\u0640\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069])+|(?:(?=[\p{Script=Latin}])\p{L}|\p{M})+|\p{Nd}+/gu

/** Sentence terminators for bigram adjacency: `.`, `!`, `?`, `؟`, `۔`, newlines. */
const SENTENCE_BREAK = /[.!?\u061F\u06D4\r\n]/g

/**
 * One frozen affix table written with code points: the first `PREFIX_COUNT`
 * entries are prefixes (tried longest first, at most one stripped), the rest
 * are suffixes (tried longest first, up to two stripped). Ta marbuta (`ة`) and
 * alef maqsura (`ى`) are already folded to `ه` (U+0647) and `ي` (U+064A) by the
 * time stemming runs.
 */
const PREFIX_COUNT = 7
const AFFIXES: readonly string[] = Object.freeze([
  '\u0648\u0627\u0644', // وَال
  '\u0628\u0627\u0644', // بِال
  '\u0643\u0627\u0644', // كَال
  '\u0641\u0627\u0644', // فَال
  '\u0627\u0644',       // ال
  '\u0644\u0644',       // لِل
  '\u0648',             // وَ
  '\u064A\u0647',       // يَة (ya + ta marbuta)
  '\u0647\u0645',       // هُم
  '\u0647\u0646',       // هُنّ
  '\u0643\u0645',       // كُم
  '\u0646\u0627',       // نا
  '\u0627\u0646',       // انِ (dual)
  '\u064A\u0646',       // ينِ (dual / plural oblique)
  '\u0648\u0646',       // ونَ
  '\u0627\u062A',       // ات
  '\u0647',             // ه (ha / ta marbuta)
  '\u064A',             // ي
])

const MIN_STEM_LENGTH = 3

const ARABIC_STOPWORDS = 'أنا نحن أنت أنتِ أنتما أنتم أنتن هو هي هما هم هن هذا هذه هذان هاتان هؤلاء ذلك تلك أولئك الذي التي اللذان اللتان الذين اللاتي اللائي من ما أي إلى عن على في حتى منذ خلال بين دون سوى غير عند لدى نحو أمام وراء خلف فوق تحت مع ضد و أو أم ثم ف بل لكن إما كذلك أيضا أن إن كأن ليت لعل قد لقد سوف إذا إذ لو لولا كي لكي حيث بينما مهما كيفما أينما كلما لما إذن هل أ كيف متى أين لماذا ماذا كم أيان أنى لا لم لن ليس ليست ليسا ليسوا لسنا كان كانت يكون تكون هنا هناك الآن اليوم أمس غدا دائما أبدا قط قبل بعد فقط جدا كل بعض جميع معظم مثل'

const ENGLISH_STOPWORDS = 'a an the and or but if then when while of at by for with to from in out on off here there all any no nor not only so than too very can will i me my we our you your he him his she her it its they them their what which who whom this that these those am is are was were be been being have has had having do does did doing'

function frozenSet(values: Iterable<string>): ReadonlySet<string> {
  const set = new Set(values)
  const locked = (): never => {
    throw new TypeError('[vue-rtl-kit] stopword set is immutable')
  }
  set.add = locked
  set.delete = locked
  set.clear = locked
  return Object.freeze(set)
}

const STOPWORD_CACHE = new Map<string, ReadonlySet<string>>()

/**
 * Return the frozen stopword set for a locale. `'ar'` (and any `ar-*` tag)
 * yields at least 120 folded particles, pronouns, prepositions, conjunctions
 * and question words; `'en'` yields a folded English list. Any other locale
 * yields an empty frozen set. The returned set is immutable: `add`, `delete`
 * and `clear` throw.
 */
export function stopwordsFor(locale: string): ReadonlySet<string> {
  const tag = typeof locale === 'string' ? locale.trim().toLowerCase().replace(/_/g, '-').split('-')[0] || '' : ''
  const cached = STOPWORD_CACHE.get(tag)
  if (cached) return cached
  const source = tag === 'ar' ? ARABIC_STOPWORDS : tag === 'en' ? ENGLISH_STOPWORDS : ''
  const set = frozenSet(source.split(/\s+/).filter(Boolean).map(word => foldSearchText(word)))
  STOPWORD_CACHE.set(tag, set)
  return set
}

let segmenter: Intl.Segmenter | null | undefined

function wordSegmenter(): Intl.Segmenter | null {
  if (segmenter === undefined) {
    segmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('ar', { granularity: 'word' })
      : null
  }
  return segmenter
}

/**
 * Tokenise Arabic (and mixed Arabic / Latin) text into word tokens whose
 * `start` / `end` offsets index the **original** input.
 *
 * Uses `Intl.Segmenter` word granularity when available and a script-run regex
 * otherwise. Bidi controls and tatweel (`U+0640`) are stripped from the surface
 * `text` while harakat are kept; `folded` is {@link foldSearchText} of `text`.
 * The Arabic comma (`U+060C`), semicolon (`U+061B`) and question mark
 * (`U+061F`) separate words. Digit-only tokens are dropped unless
 * `keepNumbers`, Latin words unless `includeLatin`, and tokens shorter than
 * `minLength` folded characters are always dropped.
 *
 * Returns `[]` for `null`, `undefined`, empty or non-string input; never throws.
 *
 * @example
 * tokenizeArabic('الْكِتَابُ، كِتَابٌ') // two tokens, harakat kept in `text`
 */
export function tokenizeArabic(
  text: string | null | undefined,
  options?: TokenizeArabicOptions,
): ArabicToken[] {
  if (typeof text !== 'string' || !text) return []
  const opts = options && typeof options === 'object' ? options : {}
  const keepNumbers = opts.keepNumbers ?? false
  const includeLatin = opts.includeLatin ?? true
  const minLength = Number.isFinite(opts.minLength) ? Math.max(0, Math.floor(opts.minLength!)) : 2
  const tokens: ArabicToken[] = []

  const emit = (start: number, end: number): void => {
    const cleaned = stripBidiControls(text.slice(start, end)).replace(TATWEEL, '')
    const folded = foldSearchText(cleaned)
    if (!folded || folded.length < minLength) return
    if (DIGIT_ONLY.test(folded)) {
      if (!keepNumbers) return
    }
    else if (!ARABIC_LETTER.test(folded) && !(includeLatin && LATIN_LETTER.test(folded))) {
      return
    }
    tokens.push({ text: cleaned, folded, start, end })
  }

  const seg = wordSegmenter()
  if (seg) {
    for (const part of seg.segment(text)) {
      if (!part.isWordLike) continue
      const raw = part.segment
      // Split a segment that mixes Arabic with Latin or digits into script runs.
      if (ARABIC_LETTER.test(raw) && (LATIN_LETTER.test(raw) || HAS_DIGIT.test(raw))) {
        for (const match of raw.matchAll(SCRIPT_RUN)) emit(part.index + match.index!, part.index + match.index! + match[0].length)
      }
      else {
        emit(part.index, part.index + raw.length)
      }
    }
  }
  else {
    for (const match of text.matchAll(SCRIPT_RUN)) emit(match.index!, match.index! + match[0].length)
  }

  return tokens
}

/**
 * Lightly stem a word on its folded form. Arabic words lose at most one prefix
 * (`ال`, `وال`, `بال`, `كال`, `فال`, `لل`, `و`) and up to two suffixes (`ه`,
 * `هم`, `هن`, `كم`, `نا`, `ي`, `ان`, `ين`, `ون`, `ات`, ta marbuta and `ية`)
 * from one frozen table, never leaving fewer than three letters. Latin words
 * are returned lowercased and unchanged. `'none'` only folds.
 *
 * This is a heuristic, not a root extractor: it can over-strip words whose
 * initial `و` or final `ه` is part of the root.
 *
 * @example
 * lightStem('وَالْمُعَلِّمُونَ') // 'معلم'
 * lightStem('الْمُعَلِّمِينَ')   // 'معلم'
 * lightStem('Hello')            // 'hello'
 */
export function lightStem(word: string | null | undefined, options?: LightStemOptions): string {
  const folded = foldSearchText(typeof word === 'string' ? word : '')
  if (!folded || (options && options.level === 'none') || !ARABIC_LETTER.test(folded)) return folded

  let stem = folded
  for (let i = 0; i < PREFIX_COUNT; i++) {
    const prefix = AFFIXES[i]!
    if (stem.startsWith(prefix) && stem.length - prefix.length >= MIN_STEM_LENGTH) {
      stem = stem.slice(prefix.length)
      break
    }
  }
  for (let removed = 0; removed < 2; removed++) {
    let suffix: string | undefined
    for (let i = PREFIX_COUNT; i < AFFIXES.length; i++) {
      const candidate = AFFIXES[i]!
      if (stem.endsWith(candidate) && stem.length - candidate.length >= MIN_STEM_LENGTH) {
        suffix = candidate
        break
      }
    }
    if (!suffix) break
    stem = stem.slice(0, stem.length - suffix.length)
  }
  return stem
}

/**
 * Extract ranked keywords from Arabic (or mixed Arabic / Latin) text.
 *
 * Tokens are produced by {@link tokenizeArabic}, stopwords removed (the
 * built-in list for `locale`, or a custom folded `stopwords` iterable), and the
 * survivors grouped by their {@link lightStem}. Each group reports its most
 * frequent surface `term`, shared `stem`, `count`, `score` and occurrence
 * `positions`. `score` is `count * (1 + 1 / (1 + firstTokenIndex))` rounded to
 * four decimals, so frequent terms seen early rank highest. Results sort by
 * `score` descending, then first position ascending, then a locale-aware
 * {@link compareText}-style comparison of the terms.
 *
 * With `ngrams: 2`, only bigrams of adjacent non-stopword tokens in the same
 * sentence are extracted. Returns `[]` for empty or stopword-only input.
 *
 * @example
 * extractKeywords('الكتاب كتاب الكتاب', { limit: 1 })[0].term // 'الكتاب'
 */
export function extractKeywords(
  text: string | null | undefined,
  options?: ExtractKeywordsOptions,
): Keyword[] {
  const opts = options && typeof options === 'object' ? options : {}
  const locale = typeof opts.locale === 'string' && opts.locale.trim() ? opts.locale : 'ar'
  const limit = Number.isFinite(opts.limit) ? Math.max(0, Math.floor(opts.limit!)) : 10
  const minCount = Number.isFinite(opts.minCount) ? Math.max(1, Math.floor(opts.minCount!)) : 1
  const ngrams = opts.ngrams === 2 ? 2 : 1
  if (limit === 0) return []

  const tokens = tokenizeArabic(text)
  if (!tokens.length) return []

  const stop = opts.stopwords
    ? new Set(Array.from(opts.stopwords, word => foldSearchText(word)))
    : stopwordsFor(locale)

  // Sentence id per token: count sentence terminators before its start.
  const breaks: number[] = []
  if (typeof text === 'string') for (const match of text.matchAll(SENTENCE_BREAK)) breaks.push(match.index!)
  const sentenceOf = (start: number): number => {
    let id = 0
    while (id < breaks.length && breaks[id]! < start) id++
    return id
  }

  interface Candidate { key: string, surface: string, start: number, index: number }
  const candidates: Candidate[] = []
  const keep = (index: number): boolean => !stop.has(tokens[index]!.folded)
  if (ngrams === 2) {
    for (let i = 0; i + 1 < tokens.length; i++) {
      if (!keep(i) || !keep(i + 1)) continue
      const a = tokens[i]!
      const b = tokens[i + 1]!
      if (sentenceOf(a.start) !== sentenceOf(b.start)) continue
      candidates.push({ key: `${lightStem(a.folded)} ${lightStem(b.folded)}`, surface: `${a.text} ${b.text}`, start: a.start, index: i })
    }
  }
  else {
    for (let i = 0; i < tokens.length; i++) {
      if (keep(i)) candidates.push({ key: lightStem(tokens[i]!.folded), surface: tokens[i]!.text, start: tokens[i]!.start, index: i })
    }
  }

  interface Group { count: number, firstIndex: number, positions: number[], surfaces: Map<string, { count: number, first: number }> }
  const groups = new Map<string, Group>()
  for (const candidate of candidates) {
    let group = groups.get(candidate.key)
    if (!group) {
      group = { count: 0, firstIndex: candidate.index, positions: [], surfaces: new Map() }
      groups.set(candidate.key, group)
    }
    group.count++
    group.positions.push(candidate.start)
    const surface = group.surfaces.get(candidate.surface)
    if (surface) surface.count++
    else group.surfaces.set(candidate.surface, { count: 1, first: candidate.index })
  }

  const keywords: Keyword[] = []
  for (const [stem, group] of groups) {
    if (group.count < minCount) continue
    let term = ''
    let best = { count: -1, first: Infinity }
    for (const [surface, info] of group.surfaces) {
      if (info.count > best.count || (info.count === best.count && info.first < best.first)) {
        term = surface
        best = info
      }
    }
    keywords.push({
      term,
      stem,
      count: group.count,
      score: Math.round(group.count * (1 + 1 / (1 + group.firstIndex)) * 10000) / 10000,
      positions: group.positions,
    })
  }

  keywords.sort((a, b) => b.score - a.score || a.positions[0]! - b.positions[0]! || a.term.localeCompare(b.term, locale))
  return keywords.slice(0, limit)
}