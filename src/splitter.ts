/**
 * Resizable split panes: the math behind a draggable separator.
 *
 * Pure functions only — no Vue, no DOM, no imports beyond shared types. The
 * first pane always sits at the *inline start*: on the left in LTR, on the
 * right in RTL, on top for a vertical split. Sizes are pixels (or any unit
 * you keep consistent); deltas are physical pointer movements, so dragging
 * left grows the start pane in RTL and dragging right grows it in LTR.
 */
import type { Direction } from './types'

/**
 * Which way the panes are laid out. `'horizontal'` places them side by side
 * and the separator moves along the inline axis; `'vertical'` stacks them and
 * the separator moves along the block axis, ignoring the writing direction.
 */
export type SplitOrientation = 'horizontal' | 'vertical'

/** Options for {@link splitSize}. */
export interface SplitSizeOptions {
  /** Current size of the start pane. */
  size: number
  /** Physical pointer movement in pixels: positive is right (horizontal) or down (vertical). */
  delta: number
  /** Writing direction of the split. Default `'ltr'`. Ignored for vertical splits. */
  dir?: Direction
  /** Layout axis. Default `'horizontal'`. */
  orientation?: SplitOrientation
  /** Smallest allowed size. Default `0`. Swapped with `max` when above it. */
  min?: number
  /** Largest allowed size. Default `Infinity`. Swapped with `min` when below it. */
  max?: number
}

/** Options for {@link splitKeyboard}. */
export interface SplitKeyboardOptions {
  /** Current size of the start pane. */
  size: number
  /** Arrow-key step in pixels. Default `16`. */
  step?: number
  /** PageUp/PageDown step in pixels. Default `64`. */
  bigStep?: number
  /** Writing direction of the split. Default `'ltr'`. Ignored for vertical splits. */
  dir?: Direction
  /** Layout axis. Default `'horizontal'`. */
  orientation?: SplitOrientation
  /** Smallest allowed size. Default `0`. Swapped with `max` when above it. */
  min?: number
  /** Largest allowed size. Default `Infinity`. Swapped with `min` when below it. */
  max?: number
  /**
   * Size the Enter key collapses to. May sit outside `min..max` ( collapsing
   * below the minimum is the point). Without it, Enter is not handled.
   */
  collapsedSize?: number
}

/** Options for {@link separatorAria}. */
export interface SeparatorAriaOptions {
  /** Smallest allowed size. Default `0`. Swapped with `max` when above it. */
  min?: number
  /** Largest allowed size. Default `Infinity`; `aria-valuemax` is then omitted. */
  max?: number
  /** Layout axis, reported as `aria-orientation`. Default `'horizontal'`. */
  orientation?: SplitOrientation
  /** Accessible name for the separator, usually the start pane's label. */
  label?: string
}

/** Ready-to-bind attributes for a focusable `role="separator"` element. */
export interface SeparatorAria {
  role: 'separator'
  /** Clamped current size; omitted when the size is `NaN`. */
  'aria-valuenow'?: number
  'aria-valuemin': number
  /** Omitted when the maximum is not finite. */
  'aria-valuemax'?: number
  'aria-orientation': SplitOrientation
  /** Present only when a label was given. */
  'aria-label'?: string
}

/** Normalize the bounds: a `min` above `max` swaps them, `NaN` falls back to the defaults. */
function splitBounds(min: number, max: number): [number, number] {
  const lo = Number.isNaN(min) ? 0 : min
  const hi = Number.isNaN(max) ? Infinity : max
  return lo > hi ? [hi, lo] : [lo, hi]
}

function clampSize(size: number, min: number, max: number): number {
  const [lo, hi] = splitBounds(min, max)
  return Math.min(hi, Math.max(lo, size))
}

/**
 * Apply a physical pointer movement to the start pane's size.
 *
 * The start pane sits at the inline start, so in LTR a positive (rightward)
 * delta grows it and in RTL a negative (leftward) delta grows it. Vertical
 * splits ignore `dir`: a positive (downward) delta always grows the top pane.
 * The result is clamped to `min..max` (swapped when `min` is above `max`).
 * A `NaN` size or delta keeps the size unchanged.
 *
 * @example
 * splitSize({ size: 200, delta: 30 }) // 230 — LTR, drag right
 * splitSize({ size: 200, delta: -30, dir: 'rtl' }) // 230 — RTL, drag left
 */
export function splitSize({
  size,
  delta,
  dir = 'ltr',
  orientation = 'horizontal',
  min = 0,
  max = Infinity,
}: SplitSizeOptions): number {
  if (Number.isNaN(size) || Number.isNaN(delta)) return size
  const sign = orientation === 'horizontal' && dir === 'rtl' ? -1 : 1
  return clampSize(size + sign * delta, min, max)
}

/**
 * Resolve a separator key press to the start pane's new size, or `null` when
 * the key is not handled.
 *
 * - `ArrowLeft` / `ArrowRight` move one `step` along the inline direction:
 *   Right grows the start pane in LTR, Left grows it in RTL. They are ignored
 *   for vertical splits.
 * - `ArrowUp` / `ArrowDown` move one `step` for vertical splits only: Down
 *   grows the top pane, Up shrinks it.
 * - `PageUp` / `PageDown` move one `bigStep` toward the start / end of the
 *   range in either orientation, unmirrored.
 * - `Home` / `End` jump to `min` / `max`. `End` returns `null` when `max` is
 *   not finite.
 * - `Enter` toggles collapse when `collapsedSize` is given: it collapses to
 *   `collapsedSize`, and expands back to `min` (or to `max` when `min` already
 *   equals `collapsedSize`).
 *
 * Arrow and page moves clamp to `min..max`; collapsing does not.
 */
export function splitKeyboard(key: string, {
  size,
  step = 16,
  bigStep = 64,
  dir = 'ltr',
  orientation = 'horizontal',
  min = 0,
  max = Infinity,
  collapsedSize,
}: SplitKeyboardOptions): number | null {
  const horizontal = orientation === 'horizontal'
  // Arrows pass a physical movement and let splitSize mirror it in RTL.
  const move = (delta: number): number => splitSize({ size, delta, dir, orientation, min, max })
  // Page keys move along the size range itself, unmirrored.
  const page = (delta: number): number => Number.isNaN(size) ? size : clampSize(size + delta, min, max)
  switch (key) {
    case 'ArrowLeft':
      return horizontal ? move(-step) : null
    case 'ArrowRight':
      return horizontal ? move(step) : null
    case 'ArrowUp':
      return horizontal ? null : move(-step)
    case 'ArrowDown':
      return horizontal ? null : move(step)
    case 'PageUp':
      return page(-bigStep)
    case 'PageDown':
      return page(bigStep)
    case 'Home':
      return splitBounds(min, max)[0]
    case 'End': {
      const hi = splitBounds(min, max)[1]
      return Number.isFinite(hi) ? hi : null
    }
    case 'Enter': {
      if (collapsedSize === undefined || Number.isNaN(collapsedSize)) return null
      if (size !== collapsedSize) return collapsedSize
      const [lo, hi] = splitBounds(min, max)
      if (lo !== collapsedSize) return lo
      return Number.isFinite(hi) ? hi : null
    }
    default:
      return null
  }
}

/**
 * Snap a size to the nearest point within `threshold` pixels (default `8`).
 * Points farther away than the threshold are ignored, non-finite points are
 * skipped, and ties keep the earlier point in the list. A `NaN` size is
 * returned unchanged.
 */
export function snapSize(size: number, points: readonly number[], threshold = 8): number {
  if (Number.isNaN(size)) return size
  const reach = Number.isFinite(threshold) ? Math.max(0, threshold) : 0
  let snapped = size
  let best = Infinity
  for (const point of points) {
    if (!Number.isFinite(point)) continue
    const distance = Math.abs(point - size)
    if (distance <= reach && distance < best) {
      snapped = point
      best = distance
    }
  }
  return snapped
}

/**
 * Build the attributes of a focusable window-splitter separator:
 * `role="separator"`, `aria-valuenow` (clamped), `aria-valuemin`,
 * `aria-valuemax` (only when finite), `aria-orientation` and, when a label is
 * given, `aria-label`. `aria-orientation` reports the layout axis, matching
 * the `orientation` option used everywhere else in this module.
 */
export function separatorAria(size: number, {
  min = 0,
  max = Infinity,
  orientation = 'horizontal',
  label,
}: SeparatorAriaOptions = {}): SeparatorAria {
  const [lo, hi] = splitBounds(min, max)
  const attrs: SeparatorAria = {
    role: 'separator',
    'aria-valuemin': lo,
    'aria-orientation': orientation,
  }
  if (!Number.isNaN(size)) attrs['aria-valuenow'] = clampSize(size, min, max)
  if (Number.isFinite(hi)) attrs['aria-valuemax'] = hi
  if (label !== undefined) attrs['aria-label'] = label
  return attrs
}
