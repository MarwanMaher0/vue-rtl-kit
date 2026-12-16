/**
 * Typo-tolerant matching for Arabic (and mixed Arabic / Latin) search boxes,
 * name lookups and did-you-mean hints.
 *
 * `search.ts` folds text and answers exact folded substring questions. That is
 * enough while the user types the right letters, and it fails the moment a
 * name comes back with one character wrong: `محمود` instead of `محمد`,
 * `ابراهيم` with a swapped pair, `فاطمه` for `فاطمة`. Plain edit distance is
 * not the answer either, because it charges a full substitution for the
 * differences Arabic readers do not consider differences at all — alef forms
 * (`آ` `أ` `إ` `ا`), yeh against alef maqsura (`ي` / `ى`), ta marbuta against
 * heh (`ة` / `ه`), dropped harakat, tatweel, and Arabic-Indic digits.
 *
 * This module keeps a weighted Damerau-Levenshtein distance over code points
 * ({@link arabicDistance}), turns it into a `0..1` relevance score
 * ({@link fuzzyScore}), ranks a list against a query with highlight ranges in
 * the offsets of the original string ({@link fuzzyMatch}), and answers
 * did-you-mean ({@link suggestClosest}).
 *
 * Scope: character-level typo tolerance. It performs no stemming, root
 * extraction or morphological analysis, and it is not a phonetic matcher.
 * Everything here is pure, Vue-free and DOM-free, so it is safe during SSR and
 * tree-shakeable on its own.
 *
 * The search folding used by the scoring helpers is a private copy of the
 * `search.ts` folding rules, so this module imports nothing from the rest of
 * `src/`.
 */

/** Edit costs for {@link arabicDistance}. Every field is optional. */
export interface ArabicDistanceCosts {
  /** Cost of inserting a code point. @default 1 */
  insert?: number
  /** Cost of deleting a code point. @default 1 */
  delete?: number
  /** Cost of substituting one code point for an unrelated one. @default 1 */
  substitute?: number
  /** Cost of swapping two adjacent code points. @default 1 */
  swap?: number
  /** Cost of substituting inside a confusable group. @default 0.2 */
  confusable?: number
  /** Cost of inserting, deleting or substituting a diacritic or tatweel. @default 0 */
  ignorable?: number
}

/** Options for {@link arabicDistance}. */
export interface ArabicDistanceOptions {
  /**
   * Stop as soon as the distance is known to exceed this bound. The result is
   * then `Infinity` instead of the exact distance. Omit it for the exact
   * value.
   */
  maxDistance?: number
  /** Override the default edit costs. */
  costs?: ArabicDistanceCosts
}

/** Half-open `[start, end)` UTF-16 range inside the original string. */
export interface FuzzyRange {
  /** Inclusive start offset in UTF-16 code units of the original string. */
  start: number
  /** Exclusive end offset in UTF-16 code units of the original string. */
  end: number
}

/** One scored item returned by {@link fuzzyMatch}. */
export interface FuzzyMatchResult<T> {
  /** The original item, untouched. */
  item: T
  /** Relevance in `0..1`, higher is better. */
  score: number
  /** Index of the item in the array passed to {@link fuzzyMatch}. */
  index: number
  /** Highlight ranges in UTF-16 offsets of the item's original text. */
  ranges: FuzzyRange[]
}

/** Options for {@link fuzzyMatch}. */
export interface FuzzyMatchOptions<T> {
  /**
   * Read the searchable text of an item. Defaults to the item itself for
   * strings, then to a string `text`, `name` or `label` property.
   */
  getText?: (item: T, index: number) => string | null | undefined
  /** Minimum score an item needs to be returned. @default 0.6 */
  threshold?: number
  /** Maximum number of results. @default 10 */
  limit?: number
  /**
   * Minimum folded length of the query; shorter queries return `[]` so a
   * single stray letter cannot match everything. @default 2
   */
  minLength?: number
}

/** Options for {@link suggestClosest}. */
export interface SuggestClosestOptions {
  /** Largest distance a candidate may have. @default 2 */
  maxDistance?: number
}

interface ResolvedCosts {
  insert: number
  delete: number
  substitute: number
  swap: number
  confusable: number
  ignorable: number
}

interface FoldedText {
  folded: string
  starts: number[]
  ends: number[]
}

interface WordSpan {
  foldedStart: number
  foldedEnd: number
}

/** Longest query {@link fuzzyMatch} scores; longer queries are truncated. */
const MAX_QUERY_LENGTH = 64

/**
 * Costs are scaled to integers so the dynamic programme never accumulates
 * binary floating point error (`0.2 + 0.2 + 0.2` is not `0.6` in binary).
 */
const SCALE = 1000

/** Default costs, already scaled to integers (see {@link SCALE}). */
const DEFAULT_COSTS: ResolvedCosts = {
  insert: 1 * SCALE,
  delete: 1 * SCALE,
  substitute: 1 * SCALE,
  swap: 1 * SCALE,
  confusable: 0.2 * SCALE,
  ignorable: 0,
}

/**
 * Index of the confusable group a code point belongs to, or `-1`.
 *
 * Substitutions inside a group are cheap, not free:
 * - `0`: the alef forms `آ` (U+0622), `أ` (U+0623), `إ` (U+0625), `ا` (U+0627)
 * - `1`: yeh `ي` (U+064A) against alef maqsura `ى` (U+0649)
 * - `2`: ta marbuta `ة` (U+0629) against heh `ه` (U+0647)
 *
 * Written as a function rather than a table built at module scope so the
 * module stays free of side effects and tree-shakes out of bundles that do
 * not use it.
 */
function groupOf(cp: number): number {
  switch (cp) {
    case 0x0622:
    case 0x0623:
    case 0x0625:
    case 0x0627:
      return 0
    case 0x064A:
    case 0x0649:
      return 1
    case 0x0629:
    case 0x0647:
      return 2
    default:
      return -1
  }
}

const COMBINING_MARK = /\p{M}/u
const TATWEEL = 0x0640

/** True for code points Arabic readers do not count as a difference. */
function isIgnorableCodePoint(cp: number): boolean {
  if (cp === TATWEEL) return true
  try {
    return COMBINING_MARK.test(String.fromCodePoint(cp))
  }
  catch {
    return false
  }
}

function codePoints(text: string): number[] {
  const points: number[] = []
  for (const ch of text) points.push(ch.codePointAt(0)!)
  return points
}

function toCodePointCount(text: string): number {
  let count = 0
  for (let i = 0; i < text.length; i++) {
    const cp = text.codePointAt(i)!
    if (cp > 0xFFFF) i++
    count++
  }
  return count
}

function truncateCodePoints(text: string, max: number): string {
  let count = 0
  let end = 0
  while (end < text.length) {
    const cp = text.codePointAt(end)!
    if (count === max) break
    end += cp > 0xFFFF ? 2 : 1
    count++
  }
  return text.slice(0, end)
}

function sanitiseCost(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return fallback
  return Math.round(value * SCALE)
}

function resolveCosts(costs: ArabicDistanceCosts | null | undefined): ResolvedCosts {
  if (costs === null || typeof costs !== 'object') return DEFAULT_COSTS
  return {
    insert: sanitiseCost(costs.insert, DEFAULT_COSTS.insert),
    delete: sanitiseCost(costs.delete, DEFAULT_COSTS.delete),
    substitute: sanitiseCost(costs.substitute, DEFAULT_COSTS.substitute),
    swap: sanitiseCost(costs.swap, DEFAULT_COSTS.swap),
    confusable: sanitiseCost(costs.confusable, DEFAULT_COSTS.confusable),
    ignorable: sanitiseCost(costs.ignorable, DEFAULT_COSTS.ignorable),
  }
}

function resolveMaxDistance(maxDistance: unknown): number {
  if (typeof maxDistance !== 'number' || Number.isNaN(maxDistance) || maxDistance < 0) return Infinity
  return maxDistance * SCALE
}

/** `NFKC` plus Latin case folding, and nothing else: variants stay distinct. */
function normaliseForDistance(text: string): string {
  try {
    return text.normalize('NFKC').toLowerCase()
  }
  catch {
    return text.toLowerCase()
  }
}

function substitutionCost(
  x: number,
  y: number,
  groupX: number,
  groupY: number,
  ignorableX: boolean,
  ignorableY: boolean,
  costs: ResolvedCosts,
): number {
  if (x === y) return 0
  if (groupX !== -1 && groupX === groupY) return costs.confusable
  if (ignorableX && ignorableY) return costs.ignorable
  return costs.substitute
}

/**
 * Weighted optimal string alignment over code points. Returns the scaled
 * distance, or `Infinity` when the row minimum proves the result exceeds
 * `maxScaled`.
 */
function align(
  a: number[],
  b: number[],
  costs: ResolvedCosts,
  maxScaled: number,
): number {
  const m = a.length
  const n = b.length

  const aIgnorable = new Array<boolean>(m)
  const bIgnorable = new Array<boolean>(n)
  const aGroup = new Array<number>(m)
  const bGroup = new Array<number>(n)
  for (let i = 0; i < m; i++) {
    aIgnorable[i] = isIgnorableCodePoint(a[i]!)
    aGroup[i] = groupOf(a[i]!)
  }
  for (let j = 0; j < n; j++) {
    bIgnorable[j] = isIgnorableCodePoint(b[j]!)
    bGroup[j] = groupOf(b[j]!)
  }

  let prev2 = new Float64Array(n + 1) // row i - 2
  let prev = new Float64Array(n + 1) // row i - 1
  let cur = new Float64Array(n + 1) // row i

  let running = 0
  prev[0] = 0
  for (let j = 1; j <= n; j++) {
    running += bIgnorable[j - 1] ? costs.ignorable : costs.insert
    prev[j] = running
  }

  for (let i = 1; i <= m; i++) {
    const deleteCost = aIgnorable[i - 1] ? costs.ignorable : costs.delete
    let rowMin = prev[0]! + deleteCost
    cur[0] = rowMin
    for (let j = 1; j <= n; j++) {
      let best = prev[j]! + deleteCost
      const insertCost = cur[j - 1]! + (bIgnorable[j - 1] ? costs.ignorable : costs.insert)
      if (insertCost < best) best = insertCost
      const substitute = prev[j - 1]! + substitutionCost(
        a[i - 1]!,
        b[j - 1]!,
        aGroup[i - 1]!,
        bGroup[j - 1]!,
        aIgnorable[i - 1]!,
        bIgnorable[j - 1]!,
        costs,
      )
      if (substitute < best) best = substitute
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        const swapped = prev2[j - 2]! + costs.swap
        if (swapped < best) best = swapped
      }
      cur[j] = best
      if (best < rowMin) rowMin = best
    }
    if (rowMin > maxScaled) return Infinity
    const spare = prev2
    prev2 = prev
    prev = cur
    cur = spare
  }

  return prev[n]!
}

/**
 * Weighted Damerau-Levenshtein distance over code points.
 *
 * | Edit | Cost |
 * | --- | --- |
 * | Substitution inside a confusable group | `0.2` |
 * | Inserting, deleting or substituting a diacritic or tatweel | `0` |
 * | Swapping two adjacent code points | `1` |
 * | Any other insertion, deletion or substitution | `1` |
 *
 * The confusable groups are the alef forms `آ` `أ` `إ` `ا`, yeh against alef
 * maqsura (`ي` / `ى`), and ta marbuta against heh (`ة` / `ه`). The strings are
 * compared after `NFKC` and Latin case folding, so `A` and `a` are the same
 * code point; orthography variants that are not in a group (hamza seats such
 * as `ؤ`, Arabic-Indic digits, Persian letters) are **not** unified here —
 * {@link fuzzyScore} and {@link fuzzyMatch} fold first, so they treat those as
 * equal.
 *
 * With `maxDistance`, the computation stops as soon as a row proves the
 * distance is larger, and returns `Infinity` instead of the exact value. A
 * distance that is within the bound is always exact.
 *
 * Non-string input is read as an empty string, and the function never throws.
 *
 * @example
 * arabicDistance('محمد', 'محمود') // 1
 * arabicDistance('احمد', 'أحمد') // 0.2
 * arabicDistance('مُحَمَّد', 'محمد') // 0
 * arabicDistance('احمد', 'احدم') // 1 (adjacent swap)
 * arabicDistance('محمد', 'محمود', { maxDistance: 0.5 }) // Infinity
 */
export function arabicDistance(
  a: string | null | undefined,
  b: string | null | undefined,
  options?: ArabicDistanceOptions | null,
): number {
  try {
    const left = typeof a === 'string' ? a : ''
    const right = typeof b === 'string' ? b : ''
    const costs = resolveCosts(options?.costs)
    const maxScaled = resolveMaxDistance(options?.maxDistance)

    const aPoints = codePoints(normaliseForDistance(left))
    const bPoints = codePoints(normaliseForDistance(right))
    if (aPoints.length === 0 && bPoints.length === 0) return 0

    const scaled = align(aPoints, bPoints, costs, maxScaled)
    if (!Number.isFinite(scaled)) return Infinity
    return Math.round(scaled) / SCALE
  }
  catch {
    return Infinity
  }
}

/* ------------------------------------------------------------------ *
 * Folded keys with offsets into the original string.
 * Copied from `search.ts` so this module stays self-contained.
 * ------------------------------------------------------------------ */

/**
 * Starter code point plus all immediately following combining marks, or a
 * leading run of orphan combining marks.
 */
const CLUSTER_UNITS = /\P{M}\p{M}*|\p{M}+/gu

const WHITESPACE_CHAR = /^\s$/u

/**
 * True for code points removed during folding:
 * - Hebrew cantillation and points: U+0591–U+05C7
 * - Arabic tatweel: U+0640
 * - Arabic harakat and Quranic annotation marks: U+064B–U+065F, U+0670, U+06D6–U+06ED
 * - Unicode bidi controls: U+061C, U+200E, U+200F, U+202A–U+202E, U+2066–U+2069
 */
function isStripped(cp: number): boolean {
  return (
    (cp >= 0x0591 && cp <= 0x05C7)
    || cp === 0x061C
    || cp === 0x0640
    || (cp >= 0x064B && cp <= 0x065F)
    || cp === 0x0670
    || (cp >= 0x06D6 && cp <= 0x06ED)
    || cp === 0x200E
    || cp === 0x200F
    || (cp >= 0x202A && cp <= 0x202E)
    || (cp >= 0x2066 && cp <= 0x2069)
  )
}

function mapChar(ch: string, cp: number): string {
  if (cp === 0x0622 || cp === 0x0623 || cp === 0x0625 || cp === 0x0671) return '\u0627'
  if (cp === 0x0624) return '\u0648'
  if (cp === 0x0626 || cp === 0x06CC) return '\u064A'
  if (cp === 0x0649) return '\u064A'
  if (cp === 0x06A9) return '\u0643'
  if (cp === 0x0629) return '\u0647'
  if (cp >= 0x0660 && cp <= 0x0669) return String.fromCharCode(0x30 + (cp - 0x0660))
  if (cp >= 0x06F0 && cp <= 0x06F9) return String.fromCharCode(0x30 + (cp - 0x06F0))
  return ch.toLowerCase()
}

/**
 * Fold `text` into a search key, recording for every folded character the
 * UTF-16 span of the original cluster it came from.
 */
function foldWithSpans(text: string): FoldedText {
  const starts: number[] = []
  const ends: number[] = []
  if (!text) return { folded: '', starts, ends }

  let folded = ''
  let inWhitespace = false

  for (const match of text.matchAll(CLUSTER_UNITS)) {
    const cluster = match[0]
    const origStart = match.index!
    const origEnd = origStart + cluster.length
    const normalised = cluster.normalize('NFKC')

    for (const ch of normalised) {
      const cp = ch.codePointAt(0)!
      if (isStripped(cp)) continue
      const mapped = mapChar(ch, cp)
      if (WHITESPACE_CHAR.test(mapped)) {
        if (inWhitespace) {
          if (ends.length) ends[ends.length - 1] = origEnd
        }
        else {
          folded += ' '
          starts.push(origStart)
          ends.push(origEnd)
          inWhitespace = true
        }
      }
      else {
        inWhitespace = false
        for (let k = 0; k < mapped.length; k++) {
          folded += mapped[k]!
          starts.push(origStart)
          ends.push(origEnd)
        }
      }
    }
  }

  return { folded, starts, ends }
}

/** Fold `text` into a search key. Returns `''` for non-string input. */
function fold(text: string | null | undefined): string {
  try {
    if (typeof text !== 'string' || !text) return ''
    return foldWithSpans(text).folded
  }
  catch {
    return ''
  }
}

function wordSpans(folded: string): WordSpan[] {
  const words: WordSpan[] = []
  let start = -1
  for (let i = 0; i <= folded.length; i++) {
    const atEnd = i === folded.length
    const isSpace = !atEnd && folded[i] === ' '
    if (atEnd || isSpace) {
      if (start !== -1) {
        words.push({ foldedStart: start, foldedEnd: i })
        start = -1
      }
    }
    else if (start === -1) {
      start = i
    }
  }
  return words
}

function clampRange(start: number, end: number, length: number): FuzzyRange | null {
  const from = Math.max(0, Math.min(start, length))
  const to = Math.max(from, Math.min(end, length))
  if (to <= from) return null
  return { start: from, end: to }
}

function rangeFor(foldedText: FoldedText, foldedStart: number, foldedEnd: number, length: number): FuzzyRange | null {
  if (foldedEnd <= foldedStart) return null
  const start = foldedText.starts[foldedStart]
  const end = foldedText.ends[foldedEnd - 1]
  if (start === undefined || end === undefined) return null
  return clampRange(start, end, length)
}

/** Every non-overlapping occurrence of `query` in the folded text. */
function occurrenceRanges(foldedText: FoldedText, query: string, length: number): FuzzyRange[] {
  const ranges: FuzzyRange[] = []
  const qLen = query.length
  if (!qLen) return ranges
  let pos = 0
  while (pos <= foldedText.folded.length - qLen) {
    const index = foldedText.folded.indexOf(query, pos)
    if (index === -1) break
    const range = rangeFor(foldedText, index, index + qLen, length)
    if (range) ranges.push(range)
    pos = index + qLen
  }
  return ranges
}

interface Scored {
  score: number
  ranges: FuzzyRange[]
}

const PREFIX_BONUS = 0.15
const WORD_START_BONUS = 0.1
const COVERAGE_WEIGHT = 0.25

/**
 * Score one folded query against one original text, keeping the highlight
 * ranges in the offsets of the original string.
 */
function scoreFolded(query: string, text: string): Scored {
  const foldedText = foldWithSpans(text)
  const folded = foldedText.folded
  if (!query || !folded) return { score: 0, ranges: [] }

  const qLen = toCodePointCount(query)
  const tLen = toCodePointCount(folded)
  const length = text.length

  const words = wordSpans(folded)

  let bestDistance = arabicDistance(query, folded)
  let bestLength = Math.max(qLen, tLen)
  let ranges: FuzzyRange[] = []
  let bestWord: WordSpan | null = null

  const occurrences = occurrenceRanges(foldedText, query, length)
  if (occurrences.length) {
    bestDistance = 0
    bestLength = qLen
    ranges = occurrences
  }

  for (const word of words) {
    const candidate = folded.slice(word.foldedStart, word.foldedEnd)
    const distance = arabicDistance(query, candidate, { maxDistance: bestDistance })
    if (distance < bestDistance) {
      bestDistance = distance
      bestLength = Math.max(qLen, toCodePointCount(candidate))
      bestWord = word
      ranges = []
    }
  }

  if (!ranges.length && bestWord) {
    const range = rangeFor(foldedText, bestWord.foldedStart, bestWord.foldedEnd, length)
    if (range) ranges = [range]
  }
  if (!ranges.length && bestDistance < Infinity) {
    const range = clampRange(0, length, length)
    if (range) ranges = [range]
  }

  const similarity = Number.isFinite(bestDistance) && bestLength > 0
    ? Math.max(0, 1 - bestDistance / bestLength)
    : 0
  const coverage = qLen / Math.max(qLen, tLen, 1)
  const base = similarity * (1 - COVERAGE_WEIGHT + COVERAGE_WEIGHT * coverage)

  let bonus = 0
  if (folded.startsWith(query)) bonus += PREFIX_BONUS
  if (words.some(word => folded.startsWith(query, word.foldedStart))) bonus += WORD_START_BONUS

  const score = Math.min(1, Math.max(0, base + bonus))
  return { score, ranges: score > 0 ? ranges : [] }
}

/**
 * Relevance of `text` for `query`, from `0` (no relation) to `1` (the same
 * text).
 *
 * Both sides are folded first, so harakat, tatweel, bidi controls, alef and
 * hamza variants, ta marbuta, alef maqsura and Arabic-Indic or Persian digits
 * never cost anything. The remaining distance is a weighted
 * Damerau-Levenshtein distance ({@link arabicDistance}) taken against the best
 * candidate — the whole text or any single word of it — normalised by the
 * longer side, then scaled by how much of the text the query covers. A match
 * at the very start of the text adds a prefix bonus, and a match at the start
 * of any word adds a word-start bonus; the total is clamped to `0..1`.
 *
 * An empty query, an empty text, or non-string input returns `0`. Never
 * throws.
 *
 * @example
 * fuzzyScore('محمد', 'مُحَمَّد') // 1
 * fuzzyScore('محمود', 'محمد') // < 1
 * fuzzyScore('احمد', 'أحمد') // 1
 */
export function fuzzyScore(
  query: string | null | undefined,
  text: string | null | undefined,
): number {
  try {
    const q = fold(query)
    if (!q) return 0
    if (typeof text !== 'string' || !text) return 0
    return scoreFolded(q, text).score
  }
  catch {
    return 0
  }
}

function defaultText(item: unknown): string {
  if (typeof item === 'string') return item
  if (item !== null && typeof item === 'object') {
    const record = item as Record<string, unknown>
    for (const key of ['text', 'name', 'label'] as const) {
      const value = record[key]
      if (typeof value === 'string') return value
    }
  }
  return ''
}

function resolveText<T>(
  item: T,
  index: number,
  getText: FuzzyMatchOptions<T>['getText'],
): string {
  if (typeof getText !== 'function') return defaultText(item)
  try {
    const value = getText(item, index)
    return typeof value === 'string' ? value : ''
  }
  catch {
    return ''
  }
}

function resolveThreshold(threshold: unknown): number {
  if (typeof threshold !== 'number' || !Number.isFinite(threshold)) return 0.6
  return Math.min(1, Math.max(0, threshold))
}

function resolveLimit(limit: unknown): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) return 10
  return Math.floor(limit)
}

function resolveMinLength(minLength: unknown): number {
  if (typeof minLength !== 'number' || !Number.isFinite(minLength)) return 2
  return Math.max(0, Math.floor(minLength))
}

/**
 * Rank `items` against `query`, best first.
 *
 * Returns `[{ item, score, index, ranges }]` where `index` is the position of
 * the item in `items` and `ranges` are highlight ranges in UTF-16 offsets of
 * the item's original text — wrap `text.slice(start, end)` in `<mark>` and the
 * harakat stay attached to their letters. Results are sorted by `score`
 * descending and then by original order, and cut to `limit`.
 *
 * An empty query, a query whose folded length is below `minLength` (default
 * `2`), a non-array `items`, or a `limit` below `1` returns `[]`. Queries
 * longer than 64 characters are truncated to their first 64 code points.
 * `null` and `undefined` items are skipped, an item whose text cannot be read
 * as a string is skipped, and the function never throws.
 *
 * @example
 * fuzzyMatch('محمود', ['محمد', 'خالد', 'محمود'])
 * // => [{ item: 'محمود', score: 1, index: 2, ranges: [{ start: 0, end: 5 }] }, …]
 */
export function fuzzyMatch<T>(
  query: string | null | undefined,
  items: readonly T[] | null | undefined,
  options?: FuzzyMatchOptions<T> | null,
): FuzzyMatchResult<T>[] {
  try {
    if (typeof query !== 'string' || !query) return []
    if (!Array.isArray(items) || !items.length) return []

    const getText = options?.getText
    const threshold = resolveThreshold(options?.threshold)
    const limit = resolveLimit(options?.limit)
    const minLength = resolveMinLength(options?.minLength)
    if (limit < 1) return []

    const foldedQuery = fold(truncateCodePoints(query, MAX_QUERY_LENGTH))
    if (!foldedQuery) return []
    if (toCodePointCount(foldedQuery) < minLength) return []

    const results: FuzzyMatchResult<T>[] = []
    for (let index = 0; index < items.length; index++) {
      const item = items[index]
      if (item === null || item === undefined) continue
      const text = resolveText(item, index, getText)
      if (!text) continue
      const scored = scoreFolded(foldedQuery, text)
      if (scored.score <= 0 || scored.score < threshold) continue
      results.push({ item, score: scored.score, index, ranges: scored.ranges })
    }

    results.sort((a, b) => (b.score - a.score) || (a.index - b.index))
    return results.slice(0, limit)
  }
  catch {
    return []
  }
}

/**
 * The closest entry of `dictionary` to `word`, for a did-you-mean hint.
 *
 * Both sides are folded first, so a word typed without harakat, with a bare
 * alef, or with Arabic-Indic digits still matches the stored spelling; the
 * remaining distance is {@link arabicDistance}. Candidates further than
 * `maxDistance` (default `2`) are ignored, and ties keep the first candidate
 * in dictionary order. Returns `null` for an empty word, an empty dictionary,
 * or when nothing is close enough. Never throws.
 *
 * @example
 * suggestClosest('محمود', ['محمد', 'خالد']) // 'محمد'
 * suggestClosest('ابراهيم', ['إبراهيم']) // 'إبراهيم'
 * suggestClosest('xyz', ['محمد']) // null
 */
export function suggestClosest(
  word: string | null | undefined,
  dictionary: Iterable<string> | null | undefined,
  options?: SuggestClosestOptions | null,
): string | null {
  try {
    if (typeof word !== 'string' || !word) return null
    if (dictionary === null || dictionary === undefined) return null
    if (typeof (dictionary as Iterable<string>)[Symbol.iterator] !== 'function') return null

    const foldedWord = fold(truncateCodePoints(word, MAX_QUERY_LENGTH))
    if (!foldedWord) return null

    const maxDistance = typeof options?.maxDistance === 'number' && Number.isFinite(options.maxDistance) && options.maxDistance >= 0
      ? options.maxDistance
      : 2

    let best: string | null = null
    let bestDistance = Infinity
    for (const candidate of dictionary) {
      if (typeof candidate !== 'string' || !candidate) continue
      const foldedCandidate = fold(candidate)
      if (!foldedCandidate) continue
      const distance = arabicDistance(foldedWord, foldedCandidate, { maxDistance })
      if (distance < bestDistance) {
        bestDistance = distance
        best = candidate
        if (bestDistance === 0) break
      }
    }

    return bestDistance <= maxDistance ? best : null
  }
  catch {
    return null
  }
}
