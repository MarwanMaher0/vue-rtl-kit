/**
 * Breadcrumb helpers.
 *
 * The bug this file exists for: a breadcrumb trail is a row of labels joined by
 * neutral separators, and in RTL three things go wrong at once. The chevron
 * (`›`) still points right, so the trail reads backwards. The separator sits
 * between an Arabic label and an English one - or an English label with
 * brackets, like `Account (2)` - so the Unicode Bidirectional Algorithm
 * resolves it against the paragraph instead of against its neighbours, and
 * neutral characters at the edges of the Latin run drift to the wrong side.
 * And a long trail is cut with `slice()`, which hides the current page and
 * splits a label in the middle of a grapheme cluster.
 *
 * Everything here is Vue-free and DOM-free: import it in a router guard, a
 * server route, or a plain script. `useBreadcrumbs` wraps it for Vue.
 */
import { isolate, stripBidiControls } from './bidi'
import type { Direction, DirectionOrAuto } from './types'

/** One crumb. The last item of a trail is the current page. */
export interface BreadcrumbItem {
  /** Visible text of the crumb. */
  label: string
  /** Link target. Omit it for the current page or for crumbs that are not links. */
  href?: string
}

/** Separator glyph kinds. */
export type BreadcrumbSeparatorKind = 'chevron' | 'slash' | 'dot' | 'arrow'

/** Result of {@link breadcrumbSeparator}. */
export interface BreadcrumbSeparator {
  /** The separator character. */
  char: string
  /** `true` when the character was mirrored for the direction (chevron and arrow in RTL). */
  mirrored: boolean
}

/** `[ltr, rtl]` pairs. Slash and dot are the same in both directions. */
const SEPARATORS: Record<BreadcrumbSeparatorKind, readonly [string, string]> = {
  chevron: ['\u203A', '\u2039'],
  slash: ['/', '/'],
  dot: ['\u2022', '\u2022'],
  arrow: ['\u2192', '\u2190'],
}

/**
 * Pick the separator character for a direction.
 *
 * `chevron` (default) and `arrow` point toward the inline end: right in LTR
 * (`›`, `→`) and left in RTL (`‹`, `←`). `slash` and `dot` do not change.
 * An unknown kind falls back to the chevron.
 *
 * Render `char` in its own element. `‹` and `›` are paired punctuation that
 * the Unicode Bidirectional Algorithm mirrors inside RTL text, so the element
 * that holds a mirrored character needs `dir="ltr"` plus `unicode-bidi:
 * isolate` (or an LRI ... PDI pair) to keep the glyph that is written here.
 * `<BreadcrumbNav>` does this for you.
 */
export function breadcrumbSeparator(
  kind: BreadcrumbSeparatorKind | undefined = 'chevron',
  dir: Direction = 'ltr',
): BreadcrumbSeparator {
  const [ltr, rtl] = SEPARATORS[kind as BreadcrumbSeparatorKind] ?? SEPARATORS.chevron
  const char = dir === 'rtl' ? rtl : ltr
  return { char, mirrored: char !== ltr }
}

/** Options for {@link collapseBreadcrumbs}. */
export interface CollapseBreadcrumbsOptions {
  /** Maximum number of rendered entries, the reveal button included. Default `4`. */
  maxVisible?: number
  /** Items kept before the gap. Default `1`. */
  keepFirst?: number
  /** Items kept after the gap. Always at least `1`, so the current page is never hidden. Default `2`. */
  keepLast?: number
}

/** Result of {@link collapseBreadcrumbs}. */
export interface CollapsedBreadcrumbs<T> {
  /** Items to render, in logical order: the kept leading items followed by the kept trailing items. */
  visible: T[]
  /** Items replaced by the gap, in logical order. Empty when nothing is collapsed. */
  hidden: T[]
  /** `true` when `hidden` is not empty. */
  collapsed: boolean
}

/** How a trail of `count` items is split. Shared with `useBreadcrumbs`. */
export interface BreadcrumbRange {
  /** Leading items that stay visible. */
  keepFirst: number
  /** Trailing items that stay visible. */
  keepLast: number
  /** Whether anything is hidden. */
  collapsed: boolean
}

function count(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : fallback
}

/**
 * Resolve how many items a trail keeps at each end.
 *
 * A trail that fits `maxVisible` is shown whole. Otherwise one entry goes to
 * the reveal button and the rest is shared between `keepFirst` and `keepLast`,
 * shrinking `keepFirst` first and never taking the last item away.
 */
export function breadcrumbRange(total: number, options: CollapseBreadcrumbsOptions = {}): BreadcrumbRange {
  const length = count(total, 0)
  const maxVisible = Math.max(1, count(options.maxVisible, 4))
  if (length <= maxVisible) return { keepFirst: length, keepLast: 0, collapsed: false }

  const budget = Math.max(1, maxVisible - 1)
  const keepLast = Math.max(1, Math.min(count(options.keepLast, 2), budget, length))
  const keepFirst = Math.min(count(options.keepFirst, 1), budget - keepLast)
  return { keepFirst, keepLast, collapsed: true }
}

/**
 * Collapse the middle of a breadcrumb trail, keeping the items at both ends.
 *
 * The last item is the current page and is always visible. With the defaults
 * a trail of six items renders as `A … E F`: `visible` is `[A, E, F]`,
 * `hidden` is `[B, C, D]` and `collapsed` is `true`. A trail that fits
 * `maxVisible` is returned whole with an empty `hidden`. Zero items give
 * three empty results.
 *
 * Options are normalised: finite values are truncated to integers, anything
 * else uses its default, `keepFirst` cannot be negative, `keepLast` is at
 * least `1`, and `maxVisible` is at least `1`. When the limits do not fit
 * together (`keepFirst + keepLast` larger than the space left by the reveal
 * button) `keepFirst` shrinks first, then `keepLast` down to `1`.
 *
 * @example
 * collapseBreadcrumbs(['Home', 'Products', 'Laptops', 'Gaming', 'X15'])
 * // => { visible: ['Home', 'Gaming', 'X15'], hidden: ['Products', 'Laptops'], collapsed: true }
 */
export function collapseBreadcrumbs<T>(
  items: readonly T[],
  options: CollapseBreadcrumbsOptions = {},
): CollapsedBreadcrumbs<T> {
  const { keepFirst, keepLast, collapsed } = breadcrumbRange(items.length, options)
  const visible = items.slice(0, keepFirst)
  if (keepLast) visible.push(...items.slice(items.length - keepLast))
  return { visible, hidden: collapsed ? items.slice(keepFirst, items.length - keepLast) : [], collapsed }
}

/** Options for {@link fitBreadcrumbs}. */
export interface FitBreadcrumbsOptions {
  /** Available inline width in pixels. Values at or below zero fit nothing. */
  available: number
  /** Width of one separator in pixels. Default `0`. */
  separatorWidth?: number
  /** Width of the gap (ellipsis or reveal button) that replaces hidden items. Default `0`. */
  ellipsisWidth?: number
}

function width(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0
}

/**
 * Count how many middle items fit in `available` width.
 *
 * `widths` holds one measured width per item in logical order. The first and
 * last items always render, so for `n` items there are `n - 2` middle items
 * and the result is between `0` and `n - 2`.
 *
 * When every item fits (`sum(widths) + (n - 1) * separatorWidth <= available`)
 * the result is `n - 2`. Otherwise the layout is `[first] sep [gap] sep
 * [k middle items] sep [last]`, which has `k + 2` separators, and `k` is the
 * largest count whose layout fits. Middle items are counted widest first, so
 * the answer holds whichever middle items {@link collapseBreadcrumbs} keeps.
 * The result is `0` when even the gap layout overflows, or when there are
 * fewer than three items.
 *
 * @example
 * fitBreadcrumbs([40, 300, 40, 60], { available: 450, separatorWidth: 8, ellipsisWidth: 20 })
 * // => 1
 */
export function fitBreadcrumbs(widths: readonly number[], options: FitBreadcrumbsOptions): number {
  const measured = widths.map(width)
  const total = measured.length
  if (total < 3) return 0

  const available = width(options.available)
  const separator = width(options.separatorWidth)
  const gap = width(options.ellipsisWidth)
  const middle = measured.slice(1, -1)
  const sum = measured.reduce((running, value) => running + value, 0)
  if (sum + (total - 1) * separator <= available) return middle.length

  const widest = middle.sort((a, b) => b - a)
  let used = measured[0]! + measured[total - 1]! + gap + 2 * separator
  let fitted = 0
  while (fitted < widest.length && used + widest[fitted]! + separator <= available) {
    used += widest[fitted]! + separator
    fitted++
  }
  return fitted
}

/** Options for {@link breadcrumbLabel}. */
export interface BreadcrumbLabelOptions {
  /** Direction of the isolate around the label. `'auto'` (default) lets the label's first strong character decide. */
  dir?: DirectionOrAuto
  /** Maximum length in grapheme clusters, ellipsis included. Default `32`. */
  maxChars?: number
}

/**
 * Split text into extended grapheme clusters (a base letter with its marks,
 * an emoji ZWJ sequence, a flag), or into code points where
 * `Intl.Segmenter` is unavailable (Firefox before 125).
 */
function graphemes(text: string): string[] {
  const Segmenter = typeof Intl === 'undefined' ? undefined : Intl.Segmenter
  return typeof Segmenter === 'function'
    ? Array.from(new Segmenter().segment(text), part => part.segment)
    : Array.from(text)
}

/**
 * Prepare a crumb label for display: strip embedded bidi control characters,
 * cut it to `maxChars` grapheme clusters without splitting a letter from its
 * marks, and wrap it in a Unicode isolate.
 *
 * The isolate makes each label resolve on its own, so `Account (2)` keeps its
 * brackets in place between Arabic crumbs, and an Arabic label keeps its
 * ellipsis at its logical end inside an English trail. `dir` selects the
 * isolate: `'ltr'` and `'rtl'` force a direction, `'auto'` (default) uses
 * `FSI` to follow the first strong character of the label.
 *
 * A label longer than `maxChars` is cut at a cluster boundary, trailing
 * whitespace is trimmed, and `\u2026` is appended inside the limit. An empty
 * or control-only label gives `''`. A `maxChars` that is not an integer of at
 * least `1` throws `TypeError`.
 *
 * @example
 * breadcrumbLabel('الإعدادات', { maxChars: 5 }) // => '\u2068الإعد…\u2069'
 */
export function breadcrumbLabel(text: string, options: BreadcrumbLabelOptions = {}): string {
  const clean = stripBidiControls(text)
  if (!clean) return ''
  const maxChars = options.maxChars ?? 32
  if (!Number.isInteger(maxChars) || maxChars < 1) {
    throw new TypeError(`[vue-rtl-kit] breadcrumbLabel: maxChars must be an integer >= 1, got ${JSON.stringify(maxChars)}`)
  }
  const clusters = graphemes(clean)
  const label = clusters.length > maxChars ? `${clusters.slice(0, maxChars - 1).join('').trimEnd()}\u2026` : clean
  return isolate(label, options.dir ?? 'auto')
}

/** One entry of a schema.org `BreadcrumbList`. */
export interface BreadcrumbSchemaItem {
  '@type': 'ListItem'
  /** 1-based position of the crumb. */
  position: number
  /** Crumb label. */
  name: string
  /** Absolute URL of the crumb. Omitted for items without an `href`. */
  item?: string
}

/** schema.org `BreadcrumbList` for a trail. */
export interface BreadcrumbSchema {
  '@context': 'https://schema.org'
  '@type': 'BreadcrumbList'
  itemListElement: BreadcrumbSchemaItem[]
}

/** Options for {@link breadcrumbSchema}. */
export interface BreadcrumbSchemaOptions {
  /**
   * Absolute URL used to resolve relative `href` values, for example
   * `'https://example.com/docs/'`. Absolute `href` values are kept as they
   * are. Defaults to `'/'`.
   */
  baseUrl?: string
}

const ABSOLUTE_URL = /^[a-z][a-z\d+.-]*:/i

/**
 * Build a schema.org `BreadcrumbList` for a trail.
 *
 * Positions are 1-based and follow logical order, which is also the order
 * search engines expect in RTL: never reverse the list. `name` is the full
 * label (never truncated), and `item` is an absolute URL: an `href` that
 * already has a scheme is kept, a relative one is resolved against
 * `baseUrl` the way the browser resolves links. An item without an `href`
 * has no `item`, which is valid for the current page.
 *
 * @throws `TypeError` when an item has no string `label`, or when a relative
 * `href` is resolved without an absolute `baseUrl`.
 */
export function breadcrumbSchema(
  items: readonly BreadcrumbItem[],
  options: BreadcrumbSchemaOptions = {},
): BreadcrumbSchema {
  const baseUrl = options.baseUrl ?? '/'
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => {
      if (typeof item?.label !== 'string') {
        throw new TypeError(`[vue-rtl-kit] breadcrumbSchema: item ${index} needs a label`)
      }
      const entry: BreadcrumbSchemaItem = { '@type': 'ListItem', position: index + 1, name: item.label }
      if (item.href !== undefined) {
        entry.item = ABSOLUTE_URL.test(item.href) ? item.href : resolveUrl(item.href, baseUrl)
      }
      return entry
    }),
  }
}

function resolveUrl(href: string, baseUrl: string): string {
  try {
    return new URL(href, baseUrl).href
  }
  catch {
    throw new TypeError(`[vue-rtl-kit] breadcrumbSchema: href ${JSON.stringify(href)} needs an absolute baseUrl`)
  }
}

/**
 * Serialise a schema for a `<script type="application/ld+json">` element.
 *
 * The result is valid JSON in which `<`, `>`, `&`, U+2028 and U+2029 are
 * escaped, so a label can never close the script element or break out of a
 * JavaScript string. `undefined` gives an empty string.
 */
export function schemaToJsonLd(schema: unknown): string {
  const json = JSON.stringify(schema)
  if (json === undefined) return ''
  return json.replace(/[<>&\u2028\u2029]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
}

/** Options for {@link breadcrumbAria}. */
export interface BreadcrumbAriaOptions {
  /** Accessible name of the navigation landmark. Default `'Breadcrumb'`. */
  label?: string
}

/** Accessible name of a breadcrumb landmark. */
export interface BreadcrumbNavProps {
  'aria-label': string
}

/** Attributes for one crumb. */
export interface BreadcrumbItemProps {
  'aria-current'?: 'page'
}

/** Result of {@link breadcrumbAria}. */
export interface BreadcrumbAria {
  /** Spread on the `<nav>` element. */
  navProps: BreadcrumbNavProps
  /** Attributes for one crumb: `aria-current="page"` for the current page, nothing otherwise. */
  itemProps: (isCurrent: boolean) => BreadcrumbItemProps
}

/**
 * Accessible names and states for a breadcrumb trail.
 *
 * `navProps` labels the landmark so it is not announced as an unnamed
 * `navigation` region, and `itemProps(isCurrent)` marks the current page with
 * `aria-current="page"` and returns no attributes for the other crumbs.
 *
 * @example
 * const { navProps, itemProps } = breadcrumbAria()
 * // navProps => { 'aria-label': 'Breadcrumb' }
 * // itemProps(true) => { 'aria-current': 'page' }
 * // itemProps(false) => {}
 */
export function breadcrumbAria({ label = 'Breadcrumb' }: BreadcrumbAriaOptions = {}): BreadcrumbAria {
  return {
    navProps: { 'aria-label': label },
    itemProps: isCurrent => (isCurrent ? { 'aria-current': 'page' } : {}),
  }
}

/** Options for {@link breadcrumbToggleLabel}. */
export interface BreadcrumbToggleLabelOptions {
  /** `true` when the hidden items are currently shown, so the button collapses them. */
  expanded?: boolean
}

/**
 * Name the button that reveals or hides `count` collapsed crumbs:
 * `Show 3 hidden items`, or `Hide 3 items` with `expanded: true`.
 */
export function breadcrumbToggleLabel(count: number, options: BreadcrumbToggleLabelOptions = {}): string {
  const n = Math.max(0, Math.trunc(count) || 0)
  const noun = n === 1 ? 'item' : 'items'
  return options.expanded ? `Hide ${n} ${noun}` : `Show ${n} hidden ${noun}`
}
