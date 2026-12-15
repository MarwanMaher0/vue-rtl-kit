/**
 * Search-result snippets: a short excerpt around each match with the hit
 * marked, for result lists in Arabic, Persian, Hebrew and mixed-script UIs.
 *
 * The bug this file exists for: `text.slice(index - 60, index + 60)` counts
 * UTF-16 code units. It cuts a letter away from its harakat (`مُحَمَّد`),
 * splits an emoji or a flag in two, and stops in the middle of a word. The
 * query the user typed (`محمد`) is not even found in the stored spelling
 * (`مُحَمَّدٌ`, `أحمد`, `فاطمة`), so nothing is highlighted, and the `…` added
 * to a cut end is a neutral character that the bidi algorithm is free to move
 * to the other side of the line.
 *
 * The fix: find matches with {@link findSearchMatches} (the same folding as
 * the search helpers), measure and cut in whole clusters (a letter with its
 * marks, tatweel and joiners; an emoji sequence; a flag), widen each window to
 * the word boundary, and put a direction mark on both sides of every ellipsis
 * so it stays on the side where the text was cut.
 *
 * Pure: no Vue, no DOM, no `Intl`. The clusters come from one regular
 * expression, so the server and the browser always cut at the same offsets.
 */
import { detectDirection, LRM, RLM, stripBidiControls } from './bidi'
import type { SearchOptions } from './search'
import { findSearchMatches } from './search'

/** Options for {@link buildSnippet}. */
export interface SnippetOptions {
  /**
   * Context kept on each side of a match, in characters. A letter with its
   * harakat, tatweel or joiner, an emoji sequence and a flag each count as
   * one. Matches whose windows meet are merged into one window. With no match
   * the leading excerpt is `2 × radius` long. `Infinity` keeps the whole
   * text; a negative number or `NaN` falls back to the default.
   * @default 60
   */
  radius?: number
  /**
   * Most matches to highlight, counted from the start of the text. The
   * excerpt stops before the next match, so it never shows a hit that is not
   * highlighted. A value below `1` or `NaN` falls back to the default.
   * @default 3
   */
  maxMatches?: number
  /**
   * Marker written at a cut start, a cut end and between two windows. `''`
   * writes none.
   * @default '\u2026'
   */
  ellipsis?: string
  /**
   * Widen a cut to the nearest whitespace so no word is shown in part. A word
   * that continues for more than 32 characters past the window is cut between
   * two characters instead. `false` always cuts between two characters.
   * @default true
   */
  wordBoundary?: boolean
  /** Folding switches passed to {@link findSearchMatches}. */
  search?: SearchOptions
}

/** One piece of the excerpt returned by {@link buildSnippet}. */
export interface SnippetSegment {
  /** Text of the piece. Joining every `text` gives the excerpt. */
  text: string
  /** `true` when the piece is a match to highlight. */
  match: boolean
}

/** Result of {@link buildSnippet}. */
export interface SnippetResult {
  /** The excerpt in reading order: context, matches and ellipses. */
  segments: SnippetSegment[]
  /** `true` when text before the excerpt was left out. */
  truncatedStart: boolean
  /** `true` when text after the excerpt was left out. */
  truncatedEnd: boolean
  /**
   * Matches found in the whole text, which can be more than the
   * `maxMatches` shown. Overlapping matches of several queries count once.
   */
  matchCount: number
  /**
   * Direction of the whole text by its first strong character
   * ({@link detectDirection}), so every excerpt of one text reads the same
   * way. Set it as the `dir` attribute of the element that shows the excerpt.
   */
  dir: 'ltr' | 'rtl'
}

/** Options for {@link segmentsToHtml}. */
export interface SegmentsToHtmlOptions {
  /**
   * Element wrapped around each match. A name that is not a plain tag name,
   * or that names an element whose text is not escaped text (`script`,
   * `style`, ...), falls back to the default.
   * @default 'mark'
   */
  tag?: string
  /** `class` attribute for that element. */
  className?: string
}

/** U+2026 HORIZONTAL ELLIPSIS, the default marker. */
const DEFAULT_ELLIPSIS = '\u2026'

/** Longest run a word-boundary search may add to one side of a window. */
const MAX_WORD = 32

/**
 * One cluster that must never be cut: CRLF, a regional-indicator flag, or a
 * code point with everything attached to it - combining marks (harakat,
 * niqqud, variation selectors, keycaps), tatweel, ZWNJ and ZWJ, emoji skin
 * tones and tags, and each further pictograph joined by ZWJ. A leading run of
 * marks with no base is one cluster too. The alternatives cover every code
 * point, so the matches tile the string with no gaps.
 */
const CLUSTERS = /\r\n|\p{Regional_Indicator}{2}|\P{M}(?:\u200D\p{Extended_Pictographic}|\u200D|[\p{M}\p{Emoji_Modifier}\u0640\u200C\u{E0020}-\u{E007F}])*|\p{M}+/gsu

const NOT_SPACE = /\S/u

/** Tags that are safe to put escaped text in. */
const TAG_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/i
const RAW_TEXT_TAG = /^(?:script|style|iframe|textarea|title|xmp|plaintext|noembed|noframes|noscript|template|object|embed|svg|math|base|link|meta)$/i

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\'': '&#39;',
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => HTML_ESCAPES[char]!)
}

/** Index of the last cluster that starts at or before `offset`. */
function clusterAt(bounds: number[], offset: number): number {
  let low = 0
  let high = bounds.length - 1
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (bounds[middle]! <= offset) low = middle
    else high = middle - 1
  }
  return low
}

/**
 * Build a short excerpt of `text` around the matches of `query`, split into
 * plain and matched segments ready to render.
 *
 * - Matches are found with {@link findSearchMatches}: harakat, tatweel, alef
 *   and hamza forms, `ى`/`ي`, `ة`/`ه`, digit shapes and letter case are
 *   ignored, and the segment keeps the spelling of `text`.
 * - `query` is a string or an array of strings; overlapping matches join.
 * - Each of the first `maxMatches` matches gets `radius` characters of
 *   context on both sides. Windows that meet are merged, the others are
 *   joined by an ellipsis.
 * - A window never splits a letter from its marks, an emoji sequence or a
 *   flag, and with `wordBoundary` it grows to the end of the word.
 * - An ellipsis is added only where text was left out. Each one sits between
 *   two direction marks (RLM in right-to-left text, LRM otherwise), so it
 *   stays on the side of the cut and never joins the runs around it.
 * - Bidi control characters in `text` (`U+202E` and the rest) are removed
 *   first.
 * - With no match, an empty query, or a query longer than the text, the
 *   result is the start of the text with `matchCount: 0`.
 *
 * Returns no segments for an empty or non-string `text`, and never throws.
 *
 * @example
 * buildSnippet('ذهب مُحَمَّدٌ إلى المدرسة صباحًا', 'محمد', { radius: 6 })
 * // segments: 'ذهب ', 'مُحَمَّدٌ' (match), ' إلى المدرسة', '\u200F…\u200F'
 * // truncatedStart: false, truncatedEnd: true, matchCount: 1, dir: 'rtl'
 */
export function buildSnippet(
  text: string | null | undefined,
  query: string | readonly string[] | null | undefined,
  options?: SnippetOptions,
): SnippetResult {
  const opts = options && typeof options === 'object' ? options : {}
  const source = typeof text === 'string' ? stripBidiControls(text) : ''
  const dir = detectDirection(source)
  const segments: SnippetSegment[] = []
  const result: SnippetResult = { segments, truncatedStart: false, truncatedEnd: false, matchCount: 0, dir }
  if (!source) return result

  const radius = typeof opts.radius === 'number' && opts.radius >= 0 ? Math.floor(opts.radius) : 60
  const maxMatches = typeof opts.maxMatches === 'number' && opts.maxMatches >= 1 ? Math.floor(opts.maxMatches) : 3
  const wordBoundary = opts.wordBoundary !== false
  const ellipsis = typeof opts.ellipsis === 'string' ? stripBidiControls(opts.ellipsis) : DEFAULT_ELLIPSIS

  // Start offset of every cluster, plus the end of the text.
  const bounds: number[] = []
  for (const cluster of source.matchAll(CLUSTERS)) bounds.push(cluster.index!)
  const count = bounds.length
  bounds.push(source.length)

  const isSpace = (index: number): boolean => !NOT_SPACE.test(source.charAt(bounds[index]!))

  // Matches as [first cluster, cluster after the last], widened to whole
  // clusters so a highlight never ends inside one, then sorted and joined.
  const found: [number, number][] = []
  for (const item of Array.isArray(query) ? query : [query]) {
    for (const match of findSearchMatches(source, item as string, opts.search)) {
      const last = clusterAt(bounds, match.end)
      found.push([clusterAt(bounds, match.start), bounds[last] === match.end ? last : last + 1])
    }
  }
  found.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const matches: [number, number][] = []
  for (const range of found) {
    const previous = matches[matches.length - 1]
    if (previous && range[0] < previous[1]) previous[1] = Math.max(previous[1], range[1])
    else matches.push(range)
  }
  result.matchCount = matches.length

  const shown = matches.slice(0, maxMatches)
  // The excerpt stops before the first match that is not shown.
  const limit = matches.length > shown.length ? matches[shown.length]![0] : count

  // With no match the excerpt starts at the first character that is not whitespace.
  let lead = 0
  while (lead < count && isSpace(lead)) lead++

  const windows: [number, number][] = []
  for (const [first, after] of shown.length ? shown : [[lead, lead] as [number, number]]) {
    let start = Math.max(0, first - radius)
    let end = Math.min(limit, after + (shown.length ? radius : radius * 2))
    if (wordBoundary) {
      if (start < count && !isSpace(start)) {
        let index = start
        while (index > 0 && !isSpace(index - 1) && start - index < MAX_WORD) index--
        if (index === 0 || isSpace(index - 1)) start = index
      }
      if (end > 0 && !isSpace(end - 1)) {
        let index = end
        while (index < limit && !isSpace(index) && index - end < MAX_WORD) index++
        if (index === limit || isSpace(index)) end = index
      }
    }
    while (start < first && isSpace(start)) start++
    while (end > after && isSpace(end - 1)) end--

    const previous = windows[windows.length - 1]
    // Nothing but whitespace between two windows: one window, no ellipsis.
    if (previous && !NOT_SPACE.test(source.slice(bounds[previous[1]], bounds[start]))) {
      previous[1] = Math.max(previous[1], end)
    }
    else {
      windows.push([start, end])
    }
  }

  const mark = dir === 'rtl' ? RLM : LRM
  const dots = ellipsis ? mark + ellipsis + mark : ''
  const add = (from: number, to: number, match: boolean): void => {
    if (to > from) segments.push({ text: source.slice(bounds[from], bounds[to]), match })
  }

  result.truncatedStart = NOT_SPACE.test(source.slice(0, bounds[windows[0]![0]]))
  result.truncatedEnd = NOT_SPACE.test(source.slice(bounds[windows[windows.length - 1]![1]]))

  if (result.truncatedStart && dots) segments.push({ text: dots, match: false })
  windows.forEach(([start, end], position) => {
    if (position) segments.push({ text: dots ? ` ${dots} ` : ' ', match: false })
    let cursor = start
    for (const [first, after] of shown) {
      if (first < start || after > end) continue
      add(cursor, first, false)
      add(first, after, true)
      cursor = after
    }
    add(cursor, end, false)
  })
  if (result.truncatedEnd && dots) segments.push({ text: dots, match: false })

  return result
}

/**
 * Turn snippet segments into an HTML string: plain segments as escaped text,
 * matches inside `<mark>` (or `tag`, with an optional `className`).
 *
 * `&`, `<`, `>`, `"` and `'` are escaped in every segment and in the class, so
 * the result is safe to use with `v-html` or `innerHTML` even when the text
 * and the query come from users. Returns `''` when `segments` is not an
 * array, and skips entries without a string `text`.
 *
 * @example
 * segmentsToHtml([{ text: 'a < ', match: false }, { text: 'b', match: true }])
 * // 'a &lt; <mark>b</mark>'
 */
export function segmentsToHtml(
  segments: readonly SnippetSegment[] | null | undefined,
  options?: SegmentsToHtmlOptions,
): string {
  if (!Array.isArray(segments)) return ''
  const opts = options && typeof options === 'object' ? options : {}
  const tag = typeof opts.tag === 'string' && TAG_NAME.test(opts.tag) && !RAW_TEXT_TAG.test(opts.tag) ? opts.tag : 'mark'
  const className = typeof opts.className === 'string' ? opts.className.trim() : ''
  const open = className ? `<${tag} class="${escapeHtml(className)}">` : `<${tag}>`
  let html = ''
  for (const segment of segments as readonly SnippetSegment[]) {
    if (!segment || typeof segment.text !== 'string' || !segment.text) continue
    const escaped = escapeHtml(segment.text)
    html += segment.match ? `${open}${escaped}</${tag}>` : escaped
  }
  return html
}
