/**
 * Direction-aware marquee and ticker maths.
 *
 * Marquees written for LTR scroll the wrong way in Arabic and keep running
 * when the user prefers reduced motion. This module owns the pure decisions:
 * physical travel direction ({@link marqueeDirection}), how many copies fill
 * the viewport seamlessly ({@link marqueeLoop}), pixel-speed duration
 * ({@link marqueeDuration}), `translate3d` keyframes ({@link marqueeKeyframes}),
 * the track style object ({@link marqueeStyle}), and the ARIA attributes
 * ({@link marqueeAria}).
 *
 * Everything here is pure, Vue-free, DOM-free, and SSR-safe, importing only
 * shared types so bundlers drop unused exports.
 */
import type { Direction } from './types'

/**
 * Logical travel direction of a marquee:
 * - `'end'` (default): content flows toward the inline end (right-to-left in RTL, left-to-right in LTR).
 * - `'start'`: content flows toward the inline start (left-to-right in RTL, right-to-left in LTR).
 */
export type MarqueeFlow = 'start' | 'end'

/** Physical horizontal travel direction of the track. */
export type MarqueeDirection = 'left' | 'right'

/** ARIA live-region politeness for a marquee container. */
export type MarqueeLive = 'off' | 'polite' | 'assertive'

/** Input for {@link marqueeLoop}. */
export interface MarqueeLoopOptions {
  /** Measured inline size of a single copy of the content, in pixels. */
  contentWidth: number
  /** Measured inline size of the marquee container, in pixels. */
  containerWidth: number
  /** Gap between repeated copies, in pixels. Default `24`. */
  gap?: number
  /** Minimum number of copies when looping. Default `2`. */
  minCopies?: number
}

/** Loop geometry returned by {@link marqueeLoop}. */
export interface MarqueeLoopResult {
  /** Number of copies needed to fill the container plus one extra for seamless wrapping. `1` for zero or non-finite widths. */
  copies: number
  /** Pixel distance of one full loop cycle (`contentWidth + gap`), or `0` when widths are invalid. */
  distance: number
  /** Percentage of the repeated track shifted per cycle (`100 / copies`), or `0` when not looping. */
  shift: number
}

/** Input for {@link marqueeDuration}. */
export interface MarqueeDurationOptions {
  /** Distance of one loop cycle, in pixels. */
  distance: number
  /** Travel speed in pixels per second. Default `60`. */
  speed?: number
}

/** Input for {@link marqueeKeyframes}. */
export interface MarqueeKeyframesOptions {
  /** Physical travel direction of the track. */
  direction: MarqueeDirection
  /** Distance of one loop cycle, in pixels. */
  distance: number
}

/** Input for {@link marqueeStyle}. */
export interface MarqueeStyleOptions {
  /** Physical travel direction of the track. */
  direction: MarqueeDirection
  /** Loop duration in seconds. */
  duration: number
  /** Pause the animation without resetting its position. Default `false`. */
  paused?: boolean
  /** Disable animation completely when the user prefers reduced motion. Default `false`. */
  reducedMotion?: boolean
  /** Optional `@keyframes` name. Defaults to `'rtl-marquee-left'` or `'rtl-marquee-right'`. */
  name?: string
}

/** Inline style object returned by {@link marqueeStyle} and `useMarquee`. */
export interface MarqueeStyleObject {
  animation?: 'none'
  animationName?: string
  animationDuration?: string
  animationTimingFunction?: 'linear'
  animationIterationCount?: 'infinite'
  animationPlayState?: 'running' | 'paused'
  willChange?: 'transform'
  marginInlineStart?: string
  '--rtl-marquee-shift'?: string
}

/** Input for {@link marqueeAria}. */
export interface MarqueeAriaOptions {
  /** Accessible name for the marquee region. Omitted when empty or not provided. */
  label?: string
  /** `aria-live` politeness. Default `'off'` so moving tickers stay quiet for screen readers. */
  live?: MarqueeLive
}

/** Props to bind onto the marquee root element. */
export interface MarqueeRegionProps {
  role: 'marquee'
  'aria-live': MarqueeLive
  'aria-label'?: string
}

/** Props to bind onto each rendered copy of the marquee content. */
export interface MarqueeCopyProps {
  /** `true` for repeated decorative copies (`index > 0`), omitted for the primary copy (`0`). */
  'aria-hidden'?: true
  /** Set with `aria-hidden` so the decorative copy cannot take keyboard focus. */
  inert?: ''
}

/** Region props plus a per-copy ARIA helper returned by {@link marqueeAria}. */
export interface MarqueeAria {
  /** Bind to the element that wraps the marquee. */
  region: MarqueeRegionProps
  /** Build props for copy `copyIndex`: copy `0` stays accessible; copies `1+` are marked `aria-hidden`. */
  copy: (copyIndex: number) => MarqueeCopyProps
}

const MIN_DURATION = 5
const MAX_DURATION = 240
const DEFAULT_SPEED = 60
const DEFAULT_GAP = 24
const DEFAULT_MIN_COPIES = 2

function nonNegative(value: number | undefined, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

function sanitizeKeyframeName(name: string): string {
  const cleaned = typeof name === 'string' ? name.replace(/[^A-Za-z0-9_-]/g, '') : ''
  if (!cleaned) return 'rtl-marquee'
  // A valid CSS identifier starts with a letter or `_`, optionally after one `-`;
  // CSS-wide keywords and `none` are not allowed as animation names either.
  if (!/^-?[A-Za-z_]/.test(cleaned) || /^(?:none|initial|inherit|unset|revert|revert-layer|default)$/i.test(cleaned)) {
    return `rtl-marquee-${cleaned.replace(/^-+/, '')}`.replace(/-+$/, '') || 'rtl-marquee'
  }
  return cleaned
}

/**
 * Resolve the physical horizontal scroll direction (`'left'` or `'right'`)
 * from the logical `flow` and writing direction `dir`.
 *
 * Content flows toward the inline end (`'end'`) by default:
 * - In `'rtl'`, the inline end is on the left, so content moves right to left (`'left'`).
 * - In `'ltr'`, the inline end is on the right, so content moves left to right (`'right'`).
 *
 * Passing `'start'` reverses the travel direction in both writing modes, so
 * `marqueeDirection(flow, 'rtl')` is always the opposite of `marqueeDirection(flow, 'ltr')`.
 */
export function marqueeDirection(
  flow: MarqueeFlow = 'end',
  dir: Direction = 'ltr',
): MarqueeDirection {
  return (flow === 'start') === (dir === 'rtl') ? 'right' : 'left'
}

/**
 * Compute how many copies are needed to loop seamlessly without empty gaps.
 *
 * `distance` is `contentWidth + gap`. `copies` is enough to fill the entire
 * container plus one extra copy so the incoming copy already covers the edge
 * while the track translates by `distance`, respecting `minCopies` (default `2`).
 * `shift` is the percentage of the repeated track equal to one cycle (`100 / copies`).
 *
 * Zero, negative, or non-finite `contentWidth` or `containerWidth` values
 * return `{ copies: 1, distance: 0, shift: 0 }`.
 */
export function marqueeLoop({
  contentWidth,
  containerWidth,
  gap = DEFAULT_GAP,
  minCopies = DEFAULT_MIN_COPIES,
}: MarqueeLoopOptions): MarqueeLoopResult {
  if (
    typeof contentWidth !== 'number' || !Number.isFinite(contentWidth) || contentWidth <= 0
    || typeof containerWidth !== 'number' || !Number.isFinite(containerWidth) || containerWidth <= 0
  ) {
    return { copies: 1, distance: 0, shift: 0 }
  }

  const safeGap = nonNegative(gap, 0)
  const distance = contentWidth + safeGap
  const floorMin = typeof minCopies === 'number' && Number.isFinite(minCopies)
    ? Math.max(1, Math.floor(minCopies))
    : DEFAULT_MIN_COPIES
  const needed = Math.ceil(containerWidth / distance) + 1
  const copies = Math.max(floorMin, needed)
  return {
    copies,
    distance,
    shift: 100 / copies,
  }
}

/**
 * Compute the animation duration in seconds for a pixel `distance` at `speed`
 * pixels per second (default `60`), clamped to `5..240` seconds.
 *
 * Non-finite or non-positive speeds fall back to `60`; non-finite or
 * non-positive distances clamp to `5`.
 */
export function marqueeDuration({
  distance,
  speed = DEFAULT_SPEED,
}: MarqueeDurationOptions): number {
  const safeSpeed = typeof speed === 'number' && Number.isFinite(speed) && speed > 0
    ? speed
    : DEFAULT_SPEED
  const safeDistance = typeof distance === 'number' && Number.isFinite(distance) && distance > 0
    ? distance
    : 0
  const seconds = safeDistance / safeSpeed
  return Math.min(MAX_DURATION, Math.max(MIN_DURATION, seconds))
}

/**
 * Build a CSS `@keyframes` rule using `translate3d` for GPU-composited motion.
 *
 * `'left'` translates from `0px` to `-distance`, moving content toward the
 * left edge; `'right'` translates from `-distance` to `0px`, moving content
 * toward the right edge without exposing an empty leading gap.
 */
export function marqueeKeyframes(
  name: string,
  { direction, distance }: MarqueeKeyframesOptions,
): string {
  const safeName = sanitizeKeyframeName(name)
  const safeDistance = nonNegative(distance, 0)
  const offset = safeDistance === 0 ? '0px' : `-${safeDistance}px`
  const from = direction === 'right' ? offset : '0px'
  const to = direction === 'right' ? '0px' : offset
  return `@keyframes ${safeName} { from { transform: translate3d(${from}, 0, 0); } to { transform: translate3d(${to}, 0, 0); } }`
}

/**
 * Build the inline style object for a marquee track.
 *
 * When `reducedMotion` is `true`, returns `{ animation: 'none' }` so motion
 * stops completely. Otherwise configures an infinite linear animation using
 * `name` (defaulting to `'rtl-marquee-left'` or `'rtl-marquee-right'`) and
 * sets `animationPlayState` to `'paused'` or `'running'`.
 */
export function marqueeStyle({
  direction,
  duration,
  paused = false,
  reducedMotion = false,
  name,
}: MarqueeStyleOptions): MarqueeStyleObject {
  if (reducedMotion) {
    return { animation: 'none' }
  }
  const safeDuration = typeof duration === 'number' && Number.isFinite(duration) && duration > 0
    ? duration
    : MIN_DURATION
  const animationName = name ? sanitizeKeyframeName(name) : `rtl-marquee-${direction}`
  return {
    animationName,
    animationDuration: `${safeDuration}s`,
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
    animationPlayState: paused ? 'paused' : 'running',
    willChange: 'transform',
  }
}

/**
 * ARIA props for the marquee container (`role="marquee"`, `aria-live="off"` by
 * default, optional `aria-label`) and a per-copy helper that marks repeated
 * copies (`copyIndex > 0`) with `aria-hidden="true"` and `inert`.
 */
export function marqueeAria({ label, live = 'off' }: MarqueeAriaOptions = {}): MarqueeAria {
  const region: MarqueeRegionProps = {
    role: 'marquee',
    'aria-live': live,
  }
  if (label) region['aria-label'] = label

  return {
    region,
    copy(copyIndex: number): MarqueeCopyProps {
      return Number.isFinite(copyIndex) && copyIndex > 0 ? { 'aria-hidden': true, inert: '' } : {}
    },
  }
}
