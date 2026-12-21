/**
 * Pure, Vue-free, DOM-free rules for an RTL-aware swipe row: drag progress,
 * velocity-aware settle state, mirrored keyboard navigation, and physical
 * `translateX` styling. Imports shared types only.
 */
import type { Direction } from './types'

/** Action side hidden behind a swipe row. */
export type SwipeRowSide = 'start' | 'end'

/** Settled position of a swipe row. */
export type SwipeRowState = 'closed' | SwipeRowSide

/** Default minimum release velocity (px/ms) treated as a directional flick. */
export const SWIPE_ROW_MIN_VELOCITY = 0.5

/** Options for {@link swipeProgress}. */
export interface SwipeProgressOptions {
  /** Horizontal pointer position where the drag started, in CSS pixels. */
  startX: number
  /** Current horizontal pointer position, in CSS pixels. */
  currentX: number
  /** Layout direction; defaults to `'ltr'`. */
  dir?: Direction
  /** Width of the row in CSS pixels; used as fallback cap when `maxReveal` is omitted. */
  width?: number
  /** Maximum reveal distance in CSS pixels. */
  maxReveal?: number
}

/** Resolved drag distance and revealed logical side. */
export interface SwipeProgressResult {
  /** Non-negative reveal distance in CSS pixels, clamped to `maxReveal`. */
  reveal: number
  /** Logical action side being uncovered, or `null` when centered/unmoved. */
  side: SwipeRowSide | null
}

/** Options for {@link swipeSettle}. */
export interface SwipeSettleOptions {
  /** Maximum reveal distance in CSS pixels. */
  maxReveal: number
  /** Fraction of `maxReveal` required to settle open. Default `0.5`. */
  threshold?: number
  /** Minimum release velocity (px/ms) to flick open or shut. Default `0.5`. */
  minVelocity?: number
}

/** Options for {@link swipeKeyboard}. */
export interface SwipeKeyboardOptions {
  /** Current settled state of the row. */
  state: SwipeRowState
  /** Layout direction; defaults to `'ltr'`. */
  dir?: Direction
}

/** Inline style object returned by {@link swipeStyle}. */
export interface SwipeRowStyle {
  transform: string
}

/**
 * Compute how far a horizontal pointer drag has uncovered the row's actions.
 *
 * Dragging toward the inline end (`+X` in LTR, `-X` in RTL) reveals the
 * `'start'` action; dragging toward the inline start reveals `'end'`. The
 * returned `reveal` is always non-negative and clamped to `maxReveal` (falling
 * back to `width` when `maxReveal` is omitted or non-finite). Non-finite or
 * zero displacement yields `{ reveal: 0, side: null }`.
 */
export function swipeProgress({
  startX,
  currentX,
  dir = 'ltr',
  width,
  maxReveal,
}: SwipeProgressOptions): SwipeProgressResult {
  const delta = currentX - startX
  if (!Number.isFinite(delta) || delta === 0) return { reveal: 0, side: null }
  const cap = Number.isFinite(maxReveal)
    ? Math.max(0, maxReveal!)
    : Number.isFinite(width)
      ? Math.max(0, width!)
      : 0
  if (cap === 0) return { reveal: 0, side: null }
  // Dragging toward the inline end (+X in LTR, -X in RTL) uncovers the start action.
  const towardEnd = dir === 'rtl' ? -delta : delta
  return {
    reveal: Math.min(cap, Math.abs(towardEnd)),
    side: towardEnd > 0 ? 'start' : 'end',
  }
}

/**
 * Resolve the resting state when a swipe drag is released.
 *
 * `reveal` and `velocity` are signed along the logical inline axis: positive
 * points toward `'start'` (inline-end drag), negative toward `'end'`
 * (inline-start drag). With the ordering `'end' < 'closed' < 'start'`, the
 * result is monotonically non-decreasing in `reveal` for every fixed velocity
 * and option set.
 */
export function swipeSettle(
  reveal: number,
  velocity: number,
  { maxReveal, threshold = 0.5, minVelocity = SWIPE_ROW_MIN_VELOCITY }: SwipeSettleOptions,
): SwipeRowState {
  const max = Number.isFinite(maxReveal) && maxReveal > 0 ? maxReveal : 0
  if (max === 0 || !Number.isFinite(reveal)) return 'closed'
  const t = Number.isFinite(threshold) ? Math.max(0, Math.min(1, threshold)) : 0.5
  const minV = Number.isFinite(minVelocity) && minVelocity >= 0 ? minVelocity : SWIPE_ROW_MIN_VELOCITY
  const v = Number.isFinite(velocity) ? velocity : 0
  const cutoff = max * t

  if (v > 0 && v >= minV) return reveal > 0 ? 'start' : 'closed'
  if (v < 0 && -v >= minV) return reveal < 0 ? 'end' : 'closed'
  if (reveal > 0 && reveal >= cutoff) return 'start'
  if (reveal < 0 && -reveal >= cutoff) return 'end'
  return 'closed'
}

/**
 * Resolve a key press on a swipe row to its next state, or `null` when the key
 * is unhandled or produces no state change.
 *
 * Moving toward the inline end (`ArrowRight` in LTR, `ArrowLeft` in RTL) steps
 * `'end' -> 'closed' -> 'start'`; moving toward the inline start steps
 * `'start' -> 'closed' -> 'end'`. `Escape` closes an open row and returns
 * `null` when already closed.
 */
export function swipeKeyboard(
  key: string,
  { state, dir = 'ltr' }: SwipeKeyboardOptions,
): SwipeRowState | null {
  if (key === 'Escape') {
    return state === 'closed' ? null : 'closed'
  }
  if (key !== 'ArrowRight' && key !== 'ArrowLeft') return null
  const towardEnd = (key === 'ArrowRight') !== (dir === 'rtl')
  if (towardEnd) {
    if (state === 'end') return 'closed'
    if (state === 'closed') return 'start'
    return null
  }
  if (state === 'start') return 'closed'
  if (state === 'closed') return 'end'
  return null
}

/**
 * Return the physical `translateX` style for a revealed swipe row.
 *
 * Revealing `'start'` moves the foreground row toward the inline end
 * (`+reveal` px in LTR, `-reveal` px in RTL). Revealing `'end'` moves it the
 * opposite way. A `null` side or non-positive/non-finite reveal yields
 * `translateX(0px)`.
 */
export function swipeStyle(
  reveal: number,
  side: SwipeRowSide | null,
  dir: Direction = 'ltr',
): SwipeRowStyle {
  const distance = Number.isFinite(reveal) && reveal > 0 ? reveal : 0
  if (distance === 0 || (side !== 'start' && side !== 'end')) {
    return { transform: 'translateX(0px)' }
  }
  const sign = (side === 'start') !== (dir === 'rtl') ? 1 : -1
  return { transform: `translateX(${sign * distance}px)` }
}
