/**
 * Hashtags and mentions in Arabic and mixed-script social text.
 *
 * The bug this file exists for: a tag matcher written for English, something
 * like `/#([\w]+)/`, stops `#تقدير_جيد` at the first Arabic letter or at the
 * underscore, cuts `#نیم‌شه` at the zero-width non-joiner, swallows the Arabic
 * comma or full stop that follows (`#تقدير،`), and treats the `#` of `a#b` or
 * the fragment of `https://example.com/#/about` as a tag. In a right-to-left
 * paragraph it gets worse: `#` is a weak character, so `#vue` after Arabic is
 * drawn as `vue#`, with the sign at the wrong end.
 *
 * Scope: finding tags in plain text, folding them to a search key, counting
 * them, and splitting text into plain-text segments. Nothing here builds HTML.
 */
import type { Direction } from './types'
import { detectDirection, isolate } from './bidi'
import { foldSearchText } from './search'

/** The two kinds of tag. A hashtag starts with `#`, a mention with `@`. */
export type TagKind = 'hashtag' | 'mention'

/** One tag found by {@link findTags}. */
export interface TagMatch {
  /** Inclusive offset of the sign in UTF-16 code units of the original text. */
  start: number
  /** Exclusive end offset in UTF-16 code units, after the last tag character. */
  end: number
  /** Whether the tag starts with `#` or `@`. */
  kind: TagKind
  /** The tag without its sign: `'vue'` for `#vue`. */
  value: string
  /** The tag with its sign, exactly as it appears in the text: `'#vue'`. */
  raw: string
}

/** A half-open `[start, end)` UTF-16 range in the original text. */
export interface TagRange {
  start: number
  end: number
}

/** Options for {@link findTags}, {@link tagSegments} and {@link useTags}. */
export interface TagOptions {
  /**
   * Which kinds of tag to find.
   * @default ['hashtag', 'mention']
   */
  kinds?: readonly TagKind[] | null
  /**
   * Longest tag in code points, without its sign. A longer tag is skipped
   * whole, never cut. `Infinity` removes the limit.
   * @default 100
   */
  maxLength?: number | null
  /** Ranges to skip, such as the spans of URLs, in UTF-16 code units. */
  ignore?: readonly TagRange[] | null
}

/** Options for {@link tagSegments} and {@link useTags}. */
export interface TagSegmentsOptions extends TagOptions {
  /**
   * Wrap every tag in a first-strong isolate (`FSI` ... `PDI`) so the sign
   * stays at the start of the tag in a left-to-right or right-to-left paragraph.
   * @default true
   */
  isolate?: boolean | null
}

/** One piece of {@link tagSegments}: plain text, or a tag ready to render. */
export interface TagSegment {
  /** `'text'` for the text between tags, `'tag'` for a tag. */
  type: 'text' | 'tag'
  /** Plain text. A tag carries its sign and, unless `isolate: false`, its isolate pair. Never HTML. */
  text: string
  /** Present on a tag: `'hashtag'` or `'mention'`. */
  kind?: TagKind
  /** Present on a tag: the {@link normalizeTag} key of its value. */
  key?: string
  /** Present on a tag: `'ltr'` or `'rtl'`, from the first strong letter of its value. */
  dir?: Direction
}

interface ResolvedTagOptions {
  hashtag: boolean
  mention: boolean
  maxLength: number
  ranges: TagRange[]
  isolate: boolean
}

interface Scan {
  end: number
  points: number
  nonDigit: boolean
}

const DEFAULT_MAX_LENGTH = 100

/** U+200C ZERO WIDTH NON-JOINER, written inside Persian and Kurdish words. */
const ZWNJ_ALL = /\u200C/g

const LETTER = /^\p{L}$/u
const MARK = /^\p{M}$/u

const HASH = 0x23
const AT = 0x40
const DOT = 0x2E
const HYPHEN = 0x2D
const UNDERSCORE = 0x5F

function isTagDigit(cp: number): boolean {
  return (cp >= 0x30 && cp <= 0x39) || (cp >= 0x660 && cp <= 0x669) || (cp >= 0x6F0 && cp <= 0x6F9)
}

function isLetter(cp: number): boolean {
  return LETTER.test(String.fromCodePoint(cp))
}

/** A letter, a digit of the three supported sets, or an underscore. */
function isTagStarter(cp: number): boolean {
  return cp === UNDERSCORE || isTagDigit(cp) || isLetter(cp)
}

/**
 * A combining mark. Variation selectors are excluded: they only occur in
 * emoji sequences, and a tag ends before an emoji.
 */
function isTagMark(cp: number): boolean {
  if ((cp >= 0xFE00 && cp <= 0xFE0F) || (cp >= 0xE0100 && cp <= 0xE01EF)) return false
  return MARK.test(String.fromCodePoint(cp))
}

/** A letter, a mark, a digit of the three supported sets, an underscore or ZWNJ. */
function isTagChar(cp: number): boolean {
  return cp === 0x200C || isTagStarter(cp) || isTagMark(cp)
}

/** A tag that follows one of these is part of a word, an email or a URL, not a tag. */
function isTagBlockedBefore(cp: number): boolean {
  return cp === HASH || cp === AT || cp === UNDERSCORE || cp === 0x2F || isTagDigit(cp) || isLetter(cp)
}

/**
 * The code point that ends right before `index`, as a whole even when it is
 * a surrogate pair, and where it starts.
 */
function codePointBefore(text: string, index: number): { cp: number, start: number } {
  const last = text.charCodeAt(index - 1)
  if (last >= 0xDC00 && last <= 0xDFFF && index > 1) {
    const start = index - 2
    const cp = text.codePointAt(start)
    if (cp !== undefined && cp > 0xFFFF) return { cp, start }
  }
  return { cp: last, start: index - 1 }
}

/**
 * Whether the sign at `index` follows a letter, digit, underscore, slash, `#`
 * or `@`. Combining marks are walked over first, so `e` + `U+0301` and a
 * letter with tashkeel block the tag exactly like the bare letter does.
 */
function isBlockedAfterCluster(text: string, index: number): boolean {
  let position = index
  while (position > 0) {
    const { cp, start } = codePointBefore(text, position)
    if (!isTagMark(cp)) return isTagBlockedBefore(cp)
    position = start
  }
  return false
}

function resolveKinds(options: TagOptions | null | undefined): Pick<ResolvedTagOptions, 'hashtag' | 'mention'> {
  if (options === null || typeof options !== 'object' || options.kinds === null || options.kinds === undefined) {
    return { hashtag: true, mention: true }
  }
  if (!Array.isArray(options.kinds)) return { hashtag: true, mention: true }
  return {
    hashtag: options.kinds.includes('hashtag'),
    mention: options.kinds.includes('mention'),
  }
}

function resolveMaxLength(options: TagOptions | null | undefined): number {
  const value = options === null || typeof options !== 'object' ? undefined : options.maxLength
  if (typeof value !== 'number' || Number.isNaN(value) || value <= 0) return DEFAULT_MAX_LENGTH
  return value
}

function resolveRanges(options: TagOptions | null | undefined): TagRange[] {
  if (options === null || typeof options !== 'object' || !Array.isArray(options.ignore)) return []
  const ranges: TagRange[] = []
  for (const range of options.ignore) {
    if (range === null || typeof range !== 'object') continue
    const { start, end } = range
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) continue
    ranges.push({ start, end })
  }
  return ranges.sort((a, b) => a.start - b.start)
}

function resolveIsolate(options: TagSegmentsOptions | null | undefined): boolean {
  if (options === null || typeof options !== 'object') return true
  return options.isolate === null || options.isolate === undefined || Boolean(options.isolate)
}

/**
 * Walk the characters after a sign. Returns where the tag ends, how many code
 * points it has, and whether any of them is not a digit.
 */
function scanTag(text: string, from: number, kind: TagKind): Scan {
  const length = text.length
  let index = from
  let points = 0
  let nonDigit = false
  while (index < length) {
    const cp = text.codePointAt(index)!
    if (isTagChar(cp)) {
      points++
      nonDigit ||= !isTagDigit(cp)
      index += cp > 0xFFFF ? 2 : 1
      continue
    }
    // A dot or a hyphen belongs to a mention only between two tag characters.
    if (kind === 'mention' && (cp === DOT || cp === HYPHEN) && index + 1 < length) {
      const next = text.codePointAt(index + 1)!
      if (isTagStarter(next)) {
        points++
        nonDigit = true
        index++
        continue
      }
    }
    break
  }
  return { end: index, points, nonDigit }
}

/**
 * Find every hashtag and mention in `text`.
 *
 * A hashtag is `#` followed by letters, combining marks, digits (`0`–`9`,
 * `٠`–`٩`, `۰`–`۹`), underscores and ZWNJ (`U+200C`). A mention is the same
 * after `@`, and may also contain dots and hyphens, but only between two tag
 * characters. Both:
 *
 * - start with a letter, digit or underscore, never a mark or a dot;
 * - contain at least one character that is not a digit, so `#123` is not a tag;
 * - do not follow a letter, digit, underscore, slash, `#` or `@`, so the `#` of
 *   `a#b`, an email address and the fragment of a URL are left alone; the
 *   combining marks of that letter (`e` + `U+0301`, or a letter with tashkeel)
 *   do not change what it is;
 * - end before whitespace, emoji, ASCII punctuation, the Arabic comma `،`,
 *   Arabic semicolon `؛`, Arabic question mark `؟` and Arabic full stop `۔`,
 *   and before any other character outside the set;
 * - are skipped whole, not cut, when longer than `maxLength` code points.
 *
 * A range in `ignore` (such as the span of a URL) skips every tag it overlaps.
 * Offsets are UTF-16 code units in the original text, `start` includes the
 * sign and `end` does not include what follows the tag.
 *
 * Returns `[]` for `null`, `undefined`, empty or non-string input, and never
 * throws. Runs in time linear in the length of the text.
 *
 * @example
 * findTags('#تقدير_جيد، @vue.core')
 * // => [{ start: 0, end: 10, kind: 'hashtag', value: 'تقدير_جيد', raw: '#تقدير_جيد' },
 * //     { start: 12, end: 21, kind: 'mention', value: 'vue.core', raw: '@vue.core' }]
 */
export function findTags(text: string | null | undefined, options?: TagOptions | null): TagMatch[] {
  try {
    if (typeof text !== 'string' || !text) return []
    const kinds = resolveKinds(options)
    const maxLength = resolveMaxLength(options)
    const ranges = resolveRanges(options)

    const tags: TagMatch[] = []
    let rangeIndex = 0
    let index = 0
    while (index < text.length) {
      const sign = text.charCodeAt(index)
      const kind: TagKind | null = sign === HASH && kinds.hashtag
        ? 'hashtag'
        : sign === AT && kinds.mention ? 'mention' : null
      if (kind === null) {
        index++
        continue
      }
      // Inside a word, an email or a URL: not a tag.
      if (isBlockedAfterCluster(text, index)) {
        index++
        continue
      }
      const first = index + 1 < text.length ? text.codePointAt(index + 1)! : -1
      if (!isTagStarter(first)) {
        index++
        continue
      }

      const { end, points, nonDigit } = scanTag(text, index + 1, kind)
      while (rangeIndex < ranges.length && ranges[rangeIndex]!.end <= index) rangeIndex++
      const ignored = rangeIndex < ranges.length && ranges[rangeIndex]!.start < end
      if (nonDigit && points <= maxLength && !ignored) {
        const value = text.slice(index + 1, end)
        tags.push({ start: index, end, kind, value, raw: text.slice(index, end) })
      }
      index = end
    }
    return tags
  }
  catch {
    return []
  }
}

/**
 * Fold a tag into the key it is counted and looked up under.
 *
 * The sign is dropped, whether `value` carries one or not, and so is every
 * ZWNJ, so `#نیم‌شه` and `#نیمشه` share a key. The rest follows
 * {@link foldSearchText}: Latin letters are lowercased, tashkeel and tatweel
 * are removed, alef and yeh variants are folded, ta marbuta and alef maqsura
 * are folded, and Arabic-Indic and Persian digits become ASCII. So `#Vue`,
 * `#vue` and `#VUE` share a key, as do `#فاطمة` and `#فاطمه`, and
 * `#١٢٣vue` with `#123vue`.
 *
 * Returns `''` for `null`, `undefined`, empty or non-string input, for a lone
 * sign, and for a value that leaves nothing after folding. Never throws.
 *
 * @example
 * normalizeTag('#Vue') // 'vue'
 * normalizeTag('#نیم‌شه') // 'نیمشه'
 */
export function normalizeTag(value: string | null | undefined): string {
  try {
    if (typeof value !== 'string' || !value) return ''
    const sign = value.charCodeAt(0)
    const body = sign === HASH || sign === AT ? value.slice(1) : value
    return foldSearchText(body.replace(ZWNJ_ALL, ''))
  }
  catch {
    return ''
  }
}

/** Count found tags by {@link normalizeTag} key, in order of first appearance. */
function countKeys(tags: readonly TagMatch[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const tag of tags) {
    const key = normalizeTag(tag.value)
    if (!key) continue
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/**
 * Count the hashtags and mentions in `text` under their {@link normalizeTag}
 * key, in order of first appearance.
 *
 * `options` are the {@link findTags} options, so `kinds` and `maxLength`
 * decide what is counted. The key drops the sign and the letter case, so
 * `countTags('#Vue #vue @vue')` returns a Map with one entry, `vue`, counting
 * three tags. A tag whose key folds away to nothing is not counted.
 *
 * Returns an empty Map for `null`, `undefined`, empty or non-string input.
 * Never throws.
 *
 * @example
 * countTags('#vue #Vue #nuxt @vue') // Map { 'vue' => 3, 'nuxt' => 1 }
 */
export function countTags(text: string | null | undefined, options?: TagOptions | null): Map<string, number> {
  return countKeys(findTags(text, options))
}

/**
 * Split `text` into plain-text and tag segments, for rendering a post with its
 * tags as links.
 *
 * Every tag is wrapped in a first-strong isolate (`FSI` ... `PDI`, the
 * `isolate` helper from the bidi utilities), so its sign stays at its start in
 * either paragraph direction: `#vue` keeps the `#` on the left of `vue` inside
 * Arabic text, and `#تقدير` keeps it on the right, where an Arabic tag starts.
 * A tag carries its `kind`, its `key` ({@link normalizeTag}) and its `dir`
 * (from the first strong letter of its value). `isolate: false` returns the
 * raw tag instead. The rest of the text is returned unchanged as `'text'`
 * segments, in order, so joining every `text` reproduces the input.
 *
 * The result is plain text and must be rendered as text (`{{ }}`,
 * `textContent`), never with `v-html`.
 *
 * Returns `[]` for `null`, `undefined`, empty or non-string input. Never throws.
 *
 * @example
 * tagSegments('مرحبا #vue')
 * // => [{ type: 'text', text: 'مرحبا ' },
 * //     { type: 'tag', text: '\u2068#vue\u2069', kind: 'hashtag', key: 'vue', dir: 'ltr' }]
 */
export function tagSegments(text: string | null | undefined, options?: TagSegmentsOptions | null): TagSegment[] {
  try {
    if (typeof text !== 'string' || !text) return []
    const useIsolate = resolveIsolate(options)
    const segments: TagSegment[] = []
    let cursor = 0
    for (const tag of findTags(text, options)) {
      if (tag.start > cursor) segments.push({ type: 'text', text: text.slice(cursor, tag.start) })
      segments.push({
        type: 'tag',
        text: useIsolate ? isolate(tag.raw, 'auto') : tag.raw,
        kind: tag.kind,
        key: normalizeTag(tag.value),
        dir: detectDirection(tag.value, 'ltr'),
      })
      cursor = tag.end
    }
    if (cursor < text.length) segments.push({ type: 'text', text: text.slice(cursor) })
    return segments
  }
  catch {
    return []
  }
}
