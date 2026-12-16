/**
 * Direction-aware carousel maths.
 *
 * A carousel is the classic RTL bug: the "next" arrow, the keyboard, and the
 * transform all have to agree on which way the track moves, and they disagree
 * the moment `dir` flips. This module owns the three decisions that must stay
 * consistent - where a step lands ({@link carouselNext}), which key means
 * which step ({@link carouselKeyboard}), and what offset the track needs
 * ({@link slidePosition}) - plus the ARIA wiring ({@link carouselAria}).
 *
 * Everything here is pure and framework-free: no Vue import, no DOM access, no
 * timers. `index` is the 0-based index of the first visible slide; the track
 * always advances toward the **inline end** (right in LTR, left in RTL), so
 * the index increases in both directions and only the transform changes sign.
 *
 * All inputs are sanitised: non-finite numbers fall back to a safe default and
 * an index is always returned inside `0..maxIndex`, so a `NaN` from a
 * measurement or a `perView` larger than the slide count can never produce an
 * unreachable position or an `NaN` transform.
 */
import type { Direction } from './types'

/**
 * A move for {@link carouselNext}: a named step or a relative number of
 * slides (negative values move back toward the inline start).
 */
export type CarouselStep = 'next' | 'prev' | 'first' | 'last' | number

/** Input for {@link carouselBounds}. */
export interface CarouselBoundsOptions {
  /** Total number of slides. Non-finite or negative values count as `0`. */
  count: number
  /** Slides visible at once. Default `1`; values below `1` count as `1`. */
  perView?: number
}

/** The reachable range of a carousel. */
export interface CarouselBounds {
  /** Largest valid index: the first slide of the last page. `0` when there is nowhere to move. */
  maxIndex: number
  /** Number of pages (`ceil(count / perView)`), `0` when there are no slides. */
  pageCount: number
}

/** Input for {@link carouselNext}. */
export interface CarouselNextOptions {
  /** Current index of the first visible slide. */
  index: number
  /** Total number of slides. */
  count: number
  /** Slides visible at once. Default `1`. */
  perView?: number
  /** Wrap around instead of stopping at the ends. Default `false`. */
  loop?: boolean
  /** The move to apply. Default `'next'`. */
  step?: CarouselStep
}

/** Result of {@link carouselNext}. */
export interface CarouselNextResult {
  /** The new index, always inside `0..maxIndex`. */
  index: number
  /** Number of pages for this `count` / `perView` pair. */
  pageCount: number
}

/** Input for {@link carouselKeyboard}. */
export interface CarouselKeyboardOptions {
  /** Current index of the first visible slide. */
  index: number
  /** Total number of slides. */
  count: number
  /** Slides visible at once. Default `1`. */
  perView?: number
  /** Wrap around instead of stopping at the ends. Default `false`. */
  loop?: boolean
  /** Writing direction. Default `'ltr'`. */
  dir?: Direction
}

/** Input for {@link slidePosition}. */
export interface SlidePositionOptions {
  /** Writing direction. Default `'ltr'`. */
  dir?: Direction
  /** Width of one slide in pixels. Default `0`. */
  slideSize?: number
  /** Gap between slides in pixels. Default `0`. */
  gap?: number
}

/** Input for {@link carouselAria}. */
export interface CarouselAriaOptions {
  /** Current index of the first visible slide. */
  index: number
  /** Total number of slides. */
  count: number
  /** Slides visible at once. Default `1`. */
  perView?: number
  /** Accessible name for the carousel region. Omitted when not provided. */
  label?: string
}

/** Props for the carousel region element. */
export interface CarouselRegionProps {
  role: 'group'
  'aria-roledescription': 'carousel'
  'aria-label'?: string
}

/** Props for one slide element. */
export interface CarouselSlideProps {
  role: 'group'
  'aria-roledescription': 'slide'
  'aria-label'?: string
  /** `true` for slides outside the visible window. */
  'aria-hidden'?: true
}

/** Region props plus a per-slide helper. */
export interface CarouselAria {
  /** Bind to the element that wraps the whole carousel. */
  region: CarouselRegionProps
  /** Build the props for slide `slideIndex`; `label` is the caller's own wording. */
  slide: (slideIndex: number, label?: string) => CarouselSlideProps
}

function positive(value: number | undefined, fallback = 0): number {
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback
}

function toCount(count: number): number {
  return Math.floor(positive(count))
}

function toPerView(perView: number | undefined): number {
  return Math.max(1, Math.floor(positive(perView, 1)))
}

function toIndex(index: number, maxIndex: number): number {
  if (!Number.isFinite(index)) return 0
  return Math.min(Math.max(Math.trunc(index), 0), maxIndex)
}

/**
 * The reachable range for a `count` / `perView` pair.
 *
 * `maxIndex` is the largest index that still shows a full page of slides
 * (`count - perView`, never below `0`), and `pageCount` is `ceil(count /
 * perView)`. An empty carousel has `maxIndex === 0` and `pageCount === 0`; a
 * `perView` at or above `count` collapses to a single page.
 */
export function carouselBounds({ count, perView }: CarouselBoundsOptions): CarouselBounds {
  const total = toCount(count)
  const view = toPerView(perView)
  return {
    maxIndex: Math.max(0, total - view),
    pageCount: total === 0 ? 0 : Math.ceil(total / view),
  }
}

/**
 * Apply one step and return the new index plus the page count.
 *
 * `'next'` and `'prev'` move one slide toward the inline end / inline start,
 * `'first'` and `'last'` jump to the ends, and a number moves that many slides
 * (negative values move back). With `loop` the move wraps around the
 * `0..maxIndex` range, so stepping forward then back always returns the
 * starting index; without it the result is clamped. `count === 0`, a `perView`
 * above `count`, and `NaN` in any field all resolve to a valid index.
 *
 * @example
 * carouselNext({ index: 4, count: 5, perView: 2, step: 'next' }) // { index: 3, pageCount: 3 }
 * carouselNext({ index: 3, count: 5, perView: 2, loop: true, step: 'next' }) // { index: 0, pageCount: 3 }
 */
export function carouselNext({
  index,
  count,
  perView = 1,
  loop = false,
  step = 'next',
}: CarouselNextOptions): CarouselNextResult {
  const { maxIndex, pageCount } = carouselBounds({ count, perView })
  const current = toIndex(index, maxIndex)
  const size = maxIndex + 1
  let delta = 0
  switch (step) {
    case 'first':
      return { index: 0, pageCount }
    case 'last':
      return { index: maxIndex, pageCount }
    case 'next':
      delta = 1
      break
    case 'prev':
      delta = -1
      break
    default:
      delta = Number.isFinite(step) ? Math.trunc(step) : 0
  }

  if (delta === 0) return { index: current, pageCount }
  if (!loop) return { index: Math.min(Math.max(current + delta, 0), maxIndex), pageCount }
  return { index: (((current + delta) % size) + size) % size, pageCount }
}

/**
 * Map a key to the index it should move to, or `null` when the key is not a
 * carousel key.
 *
 * The inline-end arrow always means "next" and the inline-start arrow
 * "previous", which is why `ArrowRight` and `ArrowLeft` swap in RTL. `Home`
 * and `End` jump to the first and last position. Nothing else is handled, so
 * callers can let the event through.
 *
 * @example
 * carouselKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'rtl' }) // 1
 * carouselKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'ltr' }) // 0
 * carouselKeyboard('a', { index: 0, count: 3 }) // null
 */
export function carouselKeyboard(
  key: string,
  { index, count, perView = 1, loop = false, dir = 'ltr' }: CarouselKeyboardOptions,
): number | null {
  let step: CarouselStep
  switch (key) {
    case 'ArrowRight':
      step = dir === 'rtl' ? 'prev' : 'next'
      break
    case 'ArrowLeft':
      step = dir === 'rtl' ? 'next' : 'prev'
      break
    case 'Home':
      step = 'first'
      break
    case 'End':
      step = 'last'
      break
    default:
      return null
  }
  return carouselNext({ index, count, perView, loop, step }).index
}

/**
 * Signed inline offset, in pixels, for the slide at `index`.
 *
 * The value uses the same sign convention as `scrollLeft` in this package:
 * positive in LTR, **negative in RTL**, and it grows as the track advances
 * toward the inline end. Because the sign already carries the direction, one
 * transform serves both: `translateX(-offset)`, which slides the content back
 * toward the inline start and brings slide `index` into view.
 *
 * Non-finite or negative sizes count as `0`, and a non-finite or negative
 * index counts as `0`.
 *
 * @example
 * slidePosition(2, { dir: 'ltr', slideSize: 200, gap: 16 }) // 432  -> translateX(-432px)
 * slidePosition(2, { dir: 'rtl', slideSize: 200, gap: 16 }) // -432 -> translateX(432px)
 */
export function slidePosition(
  index: number,
  { dir = 'ltr', slideSize = 0, gap = 0 }: SlidePositionOptions = {},
): number {
  const offset = Math.trunc(positive(index)) * (positive(slideSize) + positive(gap))
  if (!Number.isFinite(offset) || offset === 0) return 0
  return dir === 'rtl' ? -offset : offset
}

/**
 * ARIA props for the carousel region and for each slide.
 *
 * The region is a `group` with `aria-roledescription="carousel"`; each slide is
 * a `group` with `aria-roledescription="slide"` and whatever label the caller
 * words, because only the caller knows the language and the content. Slides
 * outside the visible window get `aria-hidden` so assistive technology is not
 * walked through the off-screen tail.
 *
 * @example
 * const { region, slide } = carouselAria({ index: 0, count: 3, perView: 1, label: 'Featured' })
 * // region -> { role: 'group', 'aria-roledescription': 'carousel', 'aria-label': 'Featured' }
 * // slide(1, '2 of 3') -> { role: 'group', 'aria-roledescription': 'slide', 'aria-label': '2 of 3' }
 */
export function carouselAria({ index, count, perView = 1, label }: CarouselAriaOptions): CarouselAria {
  const { maxIndex } = carouselBounds({ count, perView })
  const current = toIndex(index, maxIndex)
  const view = toPerView(perView)

  const region: CarouselRegionProps = { role: 'group', 'aria-roledescription': 'carousel' }
  if (label) region['aria-label'] = label

  return {
    region,
    slide(slideIndex: number, slideLabel?: string): CarouselSlideProps {
      const props: CarouselSlideProps = { role: 'group', 'aria-roledescription': 'slide' }
      if (slideLabel) props['aria-label'] = slideLabel
      const visible = Number.isFinite(slideIndex)
        && slideIndex >= current
        && slideIndex < current + view
      if (!visible) props['aria-hidden'] = true
      return props
    },
  }
}
