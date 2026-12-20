/**
 * Virtual list maths for both directions.
 *
 * A horizontal virtual list is where RTL breaks first: an RTL scroller reports
 * a negative `scrollLeft`, so a window computed from it starts before item 0,
 * and items placed with `left` land on the wrong side. Everything here is
 * measured from the **inline start** instead: `offset` is the distance from
 * the start edge (right in RTL), as returned by `getScrollInline`, and items
 * are placed with logical insets, which the browser resolves against the
 * direction. The same numbers then serve LTR and RTL.
 *
 * Pure and Vue-free: no DOM access, no timers. Non-finite inputs fall back to
 * safe defaults, so a `NaN` from a measurement never produces a `NaN` window.
 */
import type { Direction } from './types'

/** The axis a list scrolls along: `inline` is horizontal, `block` vertical. */
export type VirtualAxis = 'inline' | 'block'

/**
 * The size of every item in pixels, one size per item, or a function that
 * returns the size of item `index`. Array entries and function results that
 * are missing, negative or not finite count as `0`. A function is called with
 * an index in `0..count - 1` and should be cheap and pure: the window maths
 * calls it for every item before the window.
 */
export type VirtualItemSize = number | readonly number[] | ((index: number) => number)

/** Where {@link scrollOffsetFor} puts an item in the viewport. */
export type VirtualAlign = 'start' | 'center' | 'end' | 'nearest'

/** Input for {@link virtualRange}. */
export interface VirtualRangeOptions {
  /** Distance scrolled from the inline (or block) start, in pixels. Never negative, also in RTL. */
  offset: number
  /** Size of the visible area along the axis, in pixels. */
  viewport: number
  /** Number of items. */
  count: number
  /** Size of every item, or one size per item. */
  itemSize: VirtualItemSize
  /** Items rendered beyond each edge of the viewport. Default `3`. */
  overscan?: number
  /** Space between two items, in pixels. Default `0`. */
  gap?: number
}

/** The items to render: `start` (inclusive) to `end` (exclusive). */
export interface VirtualRange {
  /** First rendered index. */
  start: number
  /** One past the last rendered index; equal to `start` when nothing is rendered. */
  end: number
  /** Pixels from the start of the list to the first rendered item. */
  before: number
  /** Pixels from the end of the last rendered item to the end of the list. */
  after: number
  /** Size of the whole list, gaps included. */
  total: number
}

/** Options for {@link virtualItemStyle}. */
export interface VirtualItemStyleOptions {
  /** Default `'block'`. */
  axis?: VirtualAxis
  /**
   * The direction of the list. When set, the style pins `direction` on the
   * item, so a `dir` on the item itself cannot flip its inline inset.
   */
  dir?: Direction
  /** Space between two items, in pixels. Default `0`. */
  gap?: number
}

/**
 * Absolute placement inside the list's spacer, with logical properties only.
 * In RTL `insetInlineStart` is measured from the right edge.
 */
// A type alias rather than an interface, so it is assignable to Vue's `CSSProperties` and binds to `:style`.
export type VirtualItemStyle = {
  position: 'absolute'
  insetInlineStart: string
  insetBlockStart: string
  inlineSize: string
  blockSize: string
  direction?: Direction
}

/** Options for {@link scrollOffsetFor}. */
export interface VirtualScrollOffsetOptions {
  /** Default `'start'`. */
  align?: VirtualAlign
  /** Size of the visible area along the axis, in pixels. Default `0`. */
  viewport?: number
  /** Space between two items, in pixels. Default `0`. */
  gap?: number
  /**
   * Number of items. When known, the index and the result are kept inside the
   * list. Defaults to the length of a `sizes` array.
   */
  count?: number
  /** The current offset, which `'nearest'` keeps when the item is already in view. Default `0`. */
  offset?: number
}

/** Options for {@link virtualKeyboard}. */
export interface VirtualKeyboardOptions {
  /** The current index; anything outside the list starts from the nearest end. */
  index: number
  count: number
  /** Default `'ltr'`. */
  dir?: Direction
  /** Items moved by PageUp and PageDown. Default `10`. */
  pageSize?: number
  /**
   * Restrict the arrows to one axis: `'inline'` uses only Left and Right,
   * `'block'` only Up and Down. Default: both.
   */
  axis?: VirtualAxis
}

const EMPTY: VirtualRange = { start: 0, end: 0, before: 0, after: 0, total: 0 }

function finite(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function nonNegative(value: number | undefined, fallback = 0): number {
  return Math.max(0, finite(value, fallback))
}

function toCount(value: number | undefined): number {
  return Math.floor(nonNegative(value))
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

/** The size of item `index`. A fixed size that is not positive is `0`. */
function sizeAt(sizes: VirtualItemSize, index: number): number {
  if (typeof sizes === 'number') return nonNegative(sizes)
  if (typeof sizes === 'function') return nonNegative(sizes(index))
  return nonNegative(sizes[index])
}

/** Distance from the start of the list to the start of item `index`. */
function startAt(sizes: VirtualItemSize, index: number, gap: number): number {
  if (typeof sizes === 'number') return index * (sizeAt(sizes, 0) + gap)
  let position = 0
  for (let i = 0; i < index; i++) position += sizeAt(sizes, i) + gap
  return position
}

function totalOf(sizes: VirtualItemSize, count: number, gap: number): number {
  return count ? startAt(sizes, count - 1, gap) + sizeAt(sizes, count - 1) : 0
}

/**
 * The window of items to render for a scroll position. `offset` is measured
 * from the start edge, so pass `getScrollInline(el)` for a horizontal list,
 * never `scrollLeft`. The offset is kept inside `0..total - viewport`, the
 * window always holds the item at the offset, and `overscan` items are added
 * on each side. A `count` of `0`, an empty `itemSize` array, or a fixed
 * `itemSize` that is not a positive number, gives the empty range.
 */
export function virtualRange(options: VirtualRangeOptions): VirtualRange {
  const count = toCount(options.count)
  const sizes = options.itemSize
  const fixed = typeof sizes === 'number'
  if (!count || (fixed && !(sizes > 0 && Number.isFinite(sizes)))) return { ...EMPTY }
  // An empty array (or anything that is not a size list) has no items to place.
  if (!fixed && typeof sizes !== 'function' && !(Array.isArray(sizes) && sizes.length)) return { ...EMPTY }
  const gap = nonNegative(options.gap)
  const overscan = Math.floor(nonNegative(options.overscan, 3))
  const viewport = nonNegative(options.viewport)
  const total = totalOf(sizes, count, gap)
  const offset = clamp(finite(options.offset, 0), 0, Math.max(0, total - viewport))
  const last = count - 1

  let first: number
  let visibleEnd: number
  if (fixed) {
    const stride = sizes + gap
    first = Math.floor(offset / stride)
    // An offset inside the gap after an item shows the next one first.
    if (offset >= first * stride + sizes) first++
    first = clamp(first, 0, last)
    visibleEnd = viewport > 0 ? clamp(Math.ceil((offset + viewport) / stride) - 1, first, last) : first
  }
  else {
    first = -1
    visibleEnd = 0
    let position = 0
    for (let i = 0; i < count; i++) {
      const end = position + sizeAt(sizes, i)
      if (first < 0 && end > offset) first = i
      if (position < offset + viewport) visibleEnd = i
      else if (first >= 0) break
      position = end + gap
    }
    if (first < 0) first = last
    visibleEnd = viewport > 0 ? Math.max(first, visibleEnd) : first
  }

  const start = Math.max(0, first - overscan)
  const end = Math.min(count, visibleEnd + 1 + overscan)
  const before = startAt(sizes, start, gap)
  const after = total - (startAt(sizes, end - 1, gap) + sizeAt(sizes, end - 1))
  return { start, end, before, after: Math.max(0, after), total }
}

/**
 * The style that places item `index` inside a list's spacer. Only logical
 * properties are used, so the same style puts item 0 at the left edge in LTR
 * and at the right edge in RTL. The item fills the other axis.
 */
export function virtualItemStyle(index: number, sizes: VirtualItemSize, options: VirtualItemStyleOptions = {}): VirtualItemStyle {
  const i = Math.floor(nonNegative(index))
  const gap = nonNegative(options.gap)
  const offset = `${startAt(sizes, i, gap)}px`
  const size = `${sizeAt(sizes, i)}px`
  const inline = options.axis === 'inline'
  const style: VirtualItemStyle = {
    position: 'absolute',
    insetInlineStart: inline ? offset : '0px',
    insetBlockStart: inline ? '0px' : offset,
    inlineSize: inline ? size : '100%',
    blockSize: inline ? '100%' : size,
  }
  if (options.dir === 'rtl' || options.dir === 'ltr') style.direction = options.dir
  return style
}

/**
 * The offset from the start edge that brings item `index` into view, ready
 * for `scrollToInline(el, offset)`. `'start'` puts the item at the start edge
 * (the right one in RTL), `'end'` at the end edge, `'center'` in the middle,
 * and `'nearest'` moves as little as possible. Never negative; with a known
 * `count` it never passes the end of the list either.
 */
export function scrollOffsetFor(index: number, sizes: VirtualItemSize, options: VirtualScrollOffsetOptions = {}): number {
  const count = options.count === undefined && Array.isArray(sizes) ? sizes.length : options.count
  const known = count !== undefined
  const length = known ? toCount(count) : Infinity
  if (!length) return 0
  const i = clamp(Math.floor(nonNegative(index)), 0, length - 1)
  const gap = nonNegative(options.gap)
  const viewport = nonNegative(options.viewport)
  const current = nonNegative(options.offset)
  const start = startAt(sizes, i, gap)
  const size = sizeAt(sizes, i)
  let target: number
  switch (options.align) {
    case 'end':
      target = start + size - viewport
      break
    case 'center':
      target = start + (size - viewport) / 2
      break
    case 'nearest':
      target = start < current || size > viewport
        ? start
        : start + size > current + viewport ? start + size - viewport : current
      break
    default:
      target = start
  }
  const max = known ? Math.max(0, totalOf(sizes, length, gap) - viewport) : Infinity
  return clamp(target, 0, max)
}

/**
 * The index a key moves to, or `null` for a key the list does not handle.
 * ArrowRight is the next item in LTR and the previous one in RTL, because the
 * list grows toward the inline end; ArrowDown and ArrowUp do not depend on the
 * direction. Home and End jump to the ends, PageDown and PageUp move by
 * `pageSize`. Movement stops at the ends; there is no wrapping.
 */
export function virtualKeyboard(key: string, options: VirtualKeyboardOptions): number | null {
  const count = toCount(options.count)
  if (!count) return null
  const last = count - 1
  const index = clamp(Math.floor(finite(options.index, -1)), -1, last)
  const page = Math.max(1, Math.floor(finite(options.pageSize, 10)))
  const inline = options.axis !== 'block'
  const block = options.axis !== 'inline'
  const forward = options.dir === 'rtl' ? -1 : 1
  let delta: number
  switch (key) {
    case 'Home':
      return 0
    case 'End':
      return last
    case 'ArrowRight':
      if (!inline) return null
      delta = forward
      break
    case 'ArrowLeft':
      if (!inline) return null
      delta = -forward
      break
    case 'ArrowDown':
      if (!block) return null
      delta = 1
      break
    case 'ArrowUp':
      if (!block) return null
      delta = -1
      break
    case 'PageDown':
      delta = page
      break
    case 'PageUp':
      delta = -page
      break
    default:
      return null
  }
  // Nothing active yet: the first step in either direction lands on the first item.
  if (index < 0) return 0
  return clamp(index + delta, 0, last)
}
