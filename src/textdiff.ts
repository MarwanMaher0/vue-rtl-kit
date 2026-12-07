/**
 * Readable word-level diffs for Arabic (and mixed-script) text.
 *
 * The bug this file exists for: a generic character diff splits Arabic words
 * between their joined letters, reports an added tashkeel as a full word
 * replacement, and leaves insertions and deletions in the wrong visual order
 * inside RTL paragraphs. `diffText` compares whole grapheme-safe tokens with a
 * linear-space Myers diff, can treat tashkeel, tatweel, alef variants and local
 * digits as equal, and always emits the original text - equal and inserted
 * segments keep the `after` spelling, deleted segments keep the `before`
 * spelling. Rendering order is the caller's job; `<TextDiff>` isolates each
 * segment so the browser cannot reorder it.
 *
 * Pure functions, zero Vue imports, no DOM access and no network: safe during
 * SSR and tree-shakeable on their own.
 */

/** Which units the diff compares: whole words (default) or grapheme clusters. */
export type TextDiffGranularity = 'word' | 'char'

/** What happened to a segment of text between `before` and `after`. */
export type DiffSegmentType = 'equal' | 'insert' | 'delete'

/** One ordered piece of the diff. Concatenating `equal` + `insert` text rebuilds `after`. */
export interface DiffSegment {
  type: DiffSegmentType
  /** Original text: the `after` spelling for `equal` and `insert`, the `before` spelling for `delete`. */
  text: string
}

/** Options for {@link diffText}. All ignore flags default to `false`. */
export interface TextDiffOptions {
  /**
   * `'word'` (default) compares words, whitespace runs and punctuation runs
   * as separate tokens, so joined Arabic letters are never split and a
   * trailing comma edit does not replace the whole word. `'char'` compares
   * extended grapheme clusters, so a base letter keeps its tashkeel and an
   * emoji ZWJ sequence stays one unit.
   */
  granularity?: TextDiffGranularity
  /** Treat added or removed tashkeel (U+064B–U+065F, U+0670, U+06D6–U+06ED) as equal. */
  ignoreTashkeel?: boolean
  /** Treat added or removed tatweel (U+0640) as equal. */
  ignoreTatweel?: boolean
  /** Treat Arabic-Indic (`٠`–`٩`) and Persian (`۰`–`۹`) digits as their ASCII equivalents. */
  normalizeDigits?: boolean
  /** Treat `آ`, `أ`, `إ` and `ٱ` as plain `ا`. */
  normalizeAlef?: boolean
}

/** Word counts per segment type, returned by {@link diffStats}. */
export interface DiffStats {
  /** Words in `insert` segments. */
  inserted: number
  /** Words in `delete` segments. */
  deleted: number
  /** Words in `equal` segments. */
  unchanged: number
}

const TASHKEEL = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g
const TATWEEL = /\u0640/g
const ALEF_VARIANTS = /[\u0622\u0623\u0625\u0671]/g
const LOCAL_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g
/**
 * Word tokens: whitespace runs, punctuation runs, and word runs. Punctuation
 * is its own token so editing a trailing comma or full stop does not replace
 * the whole word. A punctuation token absorbs trailing combining marks and
 * variation selectors (keycap sequences like `#️⃣`), the Arabic decimal and
 * thousands separators (U+066B, U+066C) stay inside word runs, and tatweel
 * (Lm), tashkeel (Mn), ZWJ (Cf) and emoji (So) are all word characters - so a
 * token boundary never falls inside an Arabic word, a grapheme cluster or an
 * emoji ZWJ sequence, without paying for a grapheme segmenter pass.
 */
const WORD_TOKENS = /\s+|(?:(?![\u066B\u066C])\p{P})+[\p{M}\uFE0E\uFE0F]*|(?:[^\s\p{P}]|[\u066B\u066C])+/gu
const WORD_RUN = /\S+/g
const HAS_WORD_CHAR = /[\p{L}\p{N}]/u

/**
 * Fallback grapheme clusters when `Intl.Segmenter` is unavailable: emoji ZWJ
 * chains (with modifiers and variation selectors), regional-indicator flags,
 * or one code point plus its combining marks. Like the truncation fallback,
 * it keeps surrogate pairs, marks and ZWJ sequences together for the scripts
 * this library targets, but is not a full UAX #29 implementation.
 */
const GRAPHEME_FALLBACK = /\p{Extended_Pictographic}(?:[\p{Emoji_Modifier}\uFE0E\uFE0F]|\u200D\p{Extended_Pictographic})*|[\u{1F1E6}-\u{1F1FF}]{2}|[\s\S]\p{M}*/gu

interface ResolvedOptions {
  granularity: TextDiffGranularity
  ignoreTashkeel: boolean
  ignoreTatweel: boolean
  normalizeDigits: boolean
  normalizeAlef: boolean
  folds: boolean
}

function resolveOptions(options: TextDiffOptions | undefined): ResolvedOptions {
  const o = options ?? {}
  const ignoreTashkeel = o.ignoreTashkeel === true
  const ignoreTatweel = o.ignoreTatweel === true
  const normalizeDigits = o.normalizeDigits === true
  const normalizeAlef = o.normalizeAlef === true
  return {
    granularity: o.granularity === 'char' ? 'char' : 'word',
    ignoreTashkeel,
    ignoreTatweel,
    normalizeDigits,
    normalizeAlef,
    folds: ignoreTashkeel || ignoreTatweel || normalizeDigits || normalizeAlef,
  }
}

/** Comparison key only; the emitted segment text is never folded. */
function foldKey(token: string, o: ResolvedOptions): string {
  let key = token
  if (o.ignoreTashkeel) key = key.replace(TASHKEEL, '')
  if (o.ignoreTatweel) key = key.replace(TATWEEL, '')
  if (o.normalizeAlef) key = key.replace(ALEF_VARIANTS, '\u0627')
  if (o.normalizeDigits) {
    key = key.replace(LOCAL_DIGITS, (digit) => {
      const code = digit.charCodeAt(0)
      return String.fromCharCode(code - (code >= 0x06F0 ? 0x06F0 : 0x0660) + 0x30)
    })
  }
  return key
}

function createGraphemeSegmenter(): Intl.Segmenter | null {
  if (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function') return null
  try {
    return new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  }
  catch {
    return null
  }
}

function splitGraphemes(text: string, segmenter: Intl.Segmenter | null): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), part => part.segment)
  return text.match(GRAPHEME_FALLBACK) ?? []
}

/**
 * Word tokens come from {@link WORD_TOKENS}; char tokens are extended
 * grapheme clusters. Neither can split a grapheme, a base letter with its
 * tashkeel, or an emoji ZWJ sequence.
 */
function tokenize(text: string, granularity: TextDiffGranularity, segmenter: Intl.Segmenter | null): string[] {
  if (granularity === 'word') return text.match(WORD_TOKENS) ?? []
  return splitGraphemes(text, segmenter)
}

/**
 * Comparison units: one per token with a non-empty folded key. A token whose
 * folded key is empty (a lone tatweel or tashkeel mark with the matching
 * ignore flag on) must not produce a change, so its original text is attached
 * to the next kept unit - or to the previous one at the end of the text - and
 * rides along with whatever segment that unit lands in. `rest` holds the text
 * of a side made entirely of empty-key tokens; the `after` side's rest is
 * emitted as equal text so `equal` + `insert` still rebuilds `after` exactly.
 */
interface ComparisonUnits {
  keys: string[]
  texts: string[]
  rest: string
}

function comparisonUnits(tokens: string[], o: ResolvedOptions): ComparisonUnits {
  if (!o.folds) return { keys: tokens, texts: tokens, rest: '' }
  const keys: string[] = []
  const texts: string[] = []
  let pending = ''
  for (const token of tokens) {
    const key = foldKey(token, o)
    if (key === '') {
      pending += token
      continue
    }
    keys.push(key)
    texts.push(pending + token)
    pending = ''
  }
  if (pending && texts.length) {
    texts[texts.length - 1] += pending
    pending = ''
  }
  return { keys, texts, rest: pending }
}

/** One run of the edit script over the token arrays. */
interface Edit {
  type: DiffSegmentType
  aStart: number
  aEnd: number
  bStart: number
  bEnd: number
}

interface Snake {
  x: number
  y: number
  u: number
  v: number
}

/**
 * Linear-space Myers diff (Myers 1986, middle-snake divide and conquer).
 * Memory is O(N + M); each recursion halves the edit distance, so the stack
 * stays O(log D) even for wholly different documents.
 */
function diffKeys(a: readonly string[], b: readonly string[]): Edit[] {
  const edits: Edit[] = []
  const size = a.length + b.length
  if (!size) return edits
  const offset = size
  const forward = new Int32Array(2 * size + 1)
  const reverse = new Int32Array(2 * size + 1)

  const pushEqual = (a0: number, a1: number, b0: number, b1: number): void => {
    if (b1 > b0) edits.push({ type: 'equal', aStart: a0, aEnd: a1, bStart: b0, bEnd: b1 })
  }

  function middleSnake(a0: number, a1: number, b0: number, b1: number): Snake | null {
    const n = a1 - a0
    const m = b1 - b0
    const delta = n - m
    const odd = (delta & 1) !== 0
    const maxD = Math.ceil((n + m) / 2)
    forward[offset + 1] = 0
    reverse[offset + 1] = 0
    for (let d = 0; d <= maxD; d++) {
      // Forward path: furthest x on each diagonal k (y = x - k).
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && forward[offset + k - 1]! < forward[offset + k + 1]!)
          ? forward[offset + k + 1]!
          : forward[offset + k - 1]! + 1
        let y = x - k
        const sx = x
        const sy = y
        while (x < n && y < m && a[a0 + x] === b[b0 + y]) { x++; y++ }
        forward[offset + k] = x
        if (odd && k >= delta - (d - 1) && k <= delta + (d - 1) && x + reverse[offset + delta - k]! >= n) {
          return { x: a0 + sx, y: b0 + sy, u: a0 + x, v: b0 + y }
        }
      }
      // Reverse path in end-relative coordinates: x' = n - x, y' = m - y.
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && reverse[offset + k - 1]! < reverse[offset + k + 1]!)
          ? reverse[offset + k + 1]!
          : reverse[offset + k - 1]! + 1
        let y = x - k
        const sx = x
        const sy = y
        while (x < n && y < m && a[a1 - 1 - x] === b[b1 - 1 - y]) { x++; y++ }
        reverse[offset + k] = x
        const fk = delta - k
        if (!odd && fk >= -d && fk <= d && x + forward[offset + fk]! >= n) {
          return { x: a0 + n - x, y: b0 + m - y, u: a0 + n - sx, v: b0 + m - sy }
        }
      }
    }
    return null
  }

  function walk(a0: number, a1: number, b0: number, b1: number): void {
    let prefix = 0
    while (a0 + prefix < a1 && b0 + prefix < b1 && a[a0 + prefix] === b[b0 + prefix]) prefix++
    if (prefix) {
      pushEqual(a0, a0 + prefix, b0, b0 + prefix)
      a0 += prefix
      b0 += prefix
    }
    let suffix = 0
    while (a1 - suffix > a0 && b1 - suffix > b0 && a[a1 - suffix - 1] === b[b1 - suffix - 1]) suffix++
    const aEnd = a1 - suffix
    const bEnd = b1 - suffix
    const n = aEnd - a0
    const m = bEnd - b0
    if (n && m) {
      const snake = middleSnake(a0, aEnd, b0, bEnd)
      if (snake) {
        walk(a0, snake.x, b0, snake.y)
        pushEqual(snake.x, snake.u, snake.y, snake.v)
        walk(snake.u, aEnd, snake.v, bEnd)
      }
      else {
        edits.push({ type: 'delete', aStart: a0, aEnd, bStart: b0, bEnd: b0 })
        edits.push({ type: 'insert', aStart: a0, aEnd: a0, bStart: b0, bEnd })
      }
    }
    else if (m) edits.push({ type: 'insert', aStart: a0, aEnd: a0, bStart: b0, bEnd })
    else if (n) edits.push({ type: 'delete', aStart: a0, aEnd, bStart: b0, bEnd: b0 })
    if (suffix) pushEqual(aEnd, a1, bEnd, b1)
  }

  walk(0, a.length, 0, b.length)
  return edits
}

/**
 * Compare two texts and return ordered `equal` / `insert` / `delete` segments.
 *
 * - Word granularity (default) compares words, whitespace runs and
 *   punctuation runs as separate tokens; char granularity compares extended
 *   grapheme clusters. Neither ever splits a grapheme, a base letter from its
 *   tashkeel, or an emoji ZWJ sequence.
 * - The ignore options fold comparison keys only: `equal` and `insert`
 *   segments keep the original `after` text, `delete` segments the original
 *   `before` text. A token whose folded key is empty (a lone tatweel or
 *   tashkeel mark) never produces a change. Concatenating `equal` + `insert`
 *   text rebuilds `after` exactly; with no ignore options, `equal` + `delete`
 *   rebuilds `before`.
 * - Adjacent segments of the same type are merged. Identical inputs give one
 *   `equal` segment; two empty inputs give `[]`. Non-string input is treated
 *   as `''`. The function never throws and touches no DOM.
 *
 * @example
 * diffText('مرحبا بالعالم', 'مرحبا يا بالعالم')
 * // [{ type: 'equal', text: 'مرحبا ' }, { type: 'insert', text: 'يا ' }, { type: 'equal', text: 'بالعالم' }]
 * diffText('محمد', 'مُحَمَّد', { ignoreTashkeel: true })
 * // [{ type: 'equal', text: 'مُحَمَّد' }]
 */
export function diffText(
  before: string | null | undefined,
  after: string | null | undefined,
  options?: TextDiffOptions,
): DiffSegment[] {
  const a = typeof before === 'string' ? before : ''
  const b = typeof after === 'string' ? after : ''
  if (a === b) return a ? [{ type: 'equal', text: a }] : []
  const o = resolveOptions(options)
  const segmenter = o.granularity === 'char' ? createGraphemeSegmenter() : null
  const aUnits = comparisonUnits(tokenize(a, o.granularity, segmenter), o)
  const bUnits = comparisonUnits(tokenize(b, o.granularity, segmenter), o)
  const segments: DiffSegment[] = []
  for (const edit of diffKeys(aUnits.keys, bUnits.keys)) {
    const text = edit.type === 'delete'
      ? aUnits.texts.slice(edit.aStart, edit.aEnd).join('')
      : bUnits.texts.slice(edit.bStart, edit.bEnd).join('')
    if (!text) continue
    const last = segments[segments.length - 1]
    if (last && last.type === edit.type) last.text += text
    else segments.push({ type: edit.type, text })
  }
  // The after text made entirely of empty-key tokens is noise, not a change,
  // but it still belongs to the rebuilt `after` text.
  if (bUnits.rest) {
    const last = segments[segments.length - 1]
    if (last && last.type !== 'delete') last.text += bUnits.rest
    else segments.push({ type: 'equal', text: bUnits.rest })
  }
  return segments
}

/**
 * Count inserted, deleted and unchanged words in diff segments. A word is a
 * whitespace-delimited run containing at least one Unicode letter or number;
 * punctuation, symbols and emoji alone do not count. Counts are computed on
 * the emitted segment text, so they reflect what a reader sees.
 */
export function diffStats(segments: readonly DiffSegment[] | null | undefined): DiffStats {
  const stats: DiffStats = { inserted: 0, deleted: 0, unchanged: 0 }
  for (const segment of segments ?? []) {
    let words = 0
    for (const match of segment.text.matchAll(WORD_RUN)) {
      if (HAS_WORD_CHAR.test(match[0])) words++
    }
    if (segment.type === 'insert') stats.inserted += words
    else if (segment.type === 'delete') stats.deleted += words
    else stats.unchanged += words
  }
  return stats
}