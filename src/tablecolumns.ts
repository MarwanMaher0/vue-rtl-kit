/**
 * Table columns that survive RTL: pinned-column offsets, resizing and
 * fitting, in logical inline coordinates.
 *
 * Pure functions only — no Vue, no DOM, no imports beyond shared types.
 * Columns are indexed in DOM order, which is also logical order: the first
 * column sits at the inline start, on the left in LTR and on the right in
 * RTL. Every offset is a CSS logical property, so one value serves both
 * directions and `inset-inline-start: 0` keeps a start pin on the right in
 * RTL without any `[dir="rtl"]` override.
 */
import type { Direction } from './types'

/** Smallest column width. */
export const COLUMN_MIN = 48
/** Largest column width. */
export const COLUMN_MAX = 600
/** Arrow-key step in pixels. */
export const COLUMN_STEP = 8
/** PageUp/PageDown step in pixels. */
export const COLUMN_BIG_STEP = 32

/** Column indices pinned to an edge, in DOM order. */
export interface PinnedColumns {
  /** Columns kept at the inline start edge: left in LTR, right in RTL. */
  start?: readonly number[]
  /** Columns kept at the inline end edge: right in LTR, left in RTL. */
  end?: readonly number[]
}

/** Style fragment for the cells of one column, ready to spread into a `:style`. */
export interface ColumnPinStyle {
  /** `'sticky'` for a pinned column, `'static'` for the others. */
  position: 'static' | 'sticky'
  /** Offset from the inline start edge, as a pixel string. Start pins only. */
  insetInlineStart?: string
  /** Offset from the inline end edge, as a pixel string. End pins only. */
  insetInlineEnd?: string
}

/** Options for {@link resizeColumn}. */
export interface ResizeColumnOptions {
  /** Pointer position (`clientX`) where the drag started. */
  startX: number
  /** Pointer position (`clientX`) now. */
  currentX: number
  /** Writing direction of the table. Default `'ltr'`. */
  dir?: Direction
  /** Smallest width. Default `48`. Swapped with `max` when above it. */
  min?: number
  /** Largest width. Default `600`. Swapped with `min` when below it. */
  max?: number
}

/** Options for {@link resizeKeyboard}. */
export interface ResizeKeyboardOptions {
  /** Current width of the column. */
  width: number
  /** Writing direction of the table. Default `'ltr'`. */
  dir?: Direction
  /** Arrow-key step in pixels. Default `8`. */
  step?: number
  /** PageUp/PageDown step in pixels. Default `32`. */
  bigStep?: number
  /** Smallest width. Default `48`. Swapped with `max` when above it. */
  min?: number
  /** Largest width. Default `600`. Swapped with `min` when below it. */
  max?: number
}

/** Options for {@link fitColumns}. */
export interface FitColumnsOptions {
  /** Width no column shrinks below. Default `48`. */
  min?: number
}

/** Normalize the bounds: a `min` above `max` swaps them, `NaN` falls back to the defaults. */
function columnBounds(min: number, max: number): [number, number] {
  const lo = Number.isNaN(min) ? COLUMN_MIN : min
  const hi = Number.isNaN(max) ? COLUMN_MAX : max
  return lo > hi ? [hi, lo] : [lo, hi]
}

function clampWidth(width: number, min: number, max: number): number {
  const [lo, hi] = columnBounds(min, max)
  return Math.min(hi, Math.max(lo, width))
}

function px(value: number): string {
  return `${value}px`
}

/** A width as a non-negative finite number; anything else counts as `0`. */
function columnWidth(width: number): number {
  return Number.isFinite(width) && width > 0 ? width : 0
}

/**
 * Sticky offsets for pinned table columns.
 *
 * Each column gets a style fragment: `{ position: 'sticky', insetInlineStart }`
 * for a start pin, `{ position: 'sticky', insetInlineEnd }` for an end pin and
 * `{ position: 'static' }` otherwise. A start pin is pushed in from the inline
 * start edge by the widths of the start-pinned columns before it, and an end
 * pin from the inline end edge by the end-pinned columns after it, so the
 * pins stack without overlapping. In RTL the inline start edge is on the
 * right, so the same `insetInlineStart` values stack the start pins from the
 * right there; `dir` only names that side for the caller. Indices outside
 * `widths` are ignored, and a column listed twice is a start pin.
 *
 * @example
 * pinOffsets([120, 80, 60], { start: [0, 1], end: [2] }, 'rtl')
 * // [
 * //   { position: 'sticky', insetInlineStart: '0px' },   // hugs the right edge
 * //   { position: 'sticky', insetInlineStart: '120px' },
 * //   { position: 'sticky', insetInlineEnd: '0px' },
 * // ]
 */
export function pinOffsets(
  widths: readonly number[],
  { start = [], end = [] }: PinnedColumns = {},
  dir: Direction = 'ltr',
): ColumnPinStyle[] {
  const count = widths.length
  const starts = new Set<number>()
  for (const index of start) {
    if (Number.isInteger(index) && index! >= 0 && index! < count) starts.add(index!)
  }
  const ends = new Set<number>()
  for (const index of end) {
    if (Number.isInteger(index) && index! >= 0 && index! < count && !starts.has(index!)) ends.add(index!)
  }
  // Start pins are measured from the inline start edge and end pins from the
  // inline end edge, whichever physical side `dir` puts them on.
  void dir
  return widths.map((_, index) => {
    if (starts.has(index)) {
      let offset = 0
      for (let before = 0; before < index; before++) {
        if (starts.has(before)) offset += columnWidth(widths[before]!)
      }
      return { position: 'sticky', insetInlineStart: px(offset) }
    }
    if (ends.has(index)) {
      let offset = 0
      for (let after = index + 1; after < count; after++) {
        if (ends.has(after)) offset += columnWidth(widths[after]!)
      }
      return { position: 'sticky', insetInlineEnd: px(offset) }
    }
    return { position: 'static' }
  })
}

/**
 * Apply a horizontal pointer drag to a column width.
 *
 * Dragging toward the inline end grows the column and dragging toward the
 * inline start shrinks it: a rightward drag grows in LTR and a leftward drag
 * grows in RTL. The result is clamped to `min..max` (swapped when `min` is
 * above `max`). A `NaN` width or pointer position keeps the width.
 *
 * @example
 * resizeColumn(200, { startX: 300, currentX: 340 }) // 240 — LTR, drag right
 * resizeColumn(200, { startX: 300, currentX: 260, dir: 'rtl' }) // 240 — RTL, drag left
 */
export function resizeColumn(
  width: number,
  { startX, currentX, dir = 'ltr', min = COLUMN_MIN, max = COLUMN_MAX }: ResizeColumnOptions,
): number {
  if (Number.isNaN(width) || Number.isNaN(startX) || Number.isNaN(currentX)) return width
  const sign = dir === 'rtl' ? -1 : 1
  return clampWidth(width + sign * (currentX - startX), min, max)
}

/**
 * Resolve a key press on a column handle to the column's new width, or `null`
 * when the key is not handled.
 *
 * - `ArrowLeft` / `ArrowRight` move one `step` along the inline direction:
 *   Right grows the column in LTR and shrinks it in RTL.
 * - `PageUp` / `PageDown` move one `bigStep` toward `min` / `max`, unmirrored.
 * - `Home` / `End` jump to `min` / `max`. `End` returns `null` when `max` is
 *   not finite.
 *
 * Arrow and page moves clamp to `min..max`; a `NaN` width stays `NaN`.
 *
 * @example
 * resizeKeyboard('ArrowRight', { width: 200, dir: 'rtl' }) // 192
 */
export function resizeKeyboard(
  key: string,
  { width, dir = 'ltr', step = COLUMN_STEP, bigStep = COLUMN_BIG_STEP, min = COLUMN_MIN, max = COLUMN_MAX }: ResizeKeyboardOptions,
): number | null {
  // Arrows pass a physical movement and let resizeColumn mirror it in RTL.
  const move = (delta: number): number => resizeColumn(width, { startX: 0, currentX: delta, dir, min, max })
  const page = (delta: number): number => Number.isNaN(width) ? width : clampWidth(width + delta, min, max)
  switch (key) {
    case 'ArrowLeft':
      return move(-step)
    case 'ArrowRight':
      return move(step)
    case 'PageUp':
      return page(-bigStep)
    case 'PageDown':
      return page(bigStep)
    case 'Home':
      return columnBounds(min, max)[0]
    case 'End': {
      const hi = columnBounds(min, max)[1]
      return Number.isFinite(hi) ? hi : null
    }
    default:
      return null
  }
}

/**
 * Shrink column widths until they fit a container, widest first.
 *
 * The widest column gives up width first; when several share the lead they
 * shrink together, so the result stays as even as the input was. No column
 * goes below `min`, a width already below it is left alone, and a container
 * that cannot hold every column at `min` gets them all at `min`. The input is
 * never mutated, and widths that already fit are returned unchanged (as a
 * copy). Non-finite widths are kept and count as `0`; a non-finite container
 * fits anything.
 *
 * @example
 * fitColumns([300, 200], 450) // [250, 200] — the widest column gives up the 50 px
 * fitColumns([120, 80], 100) // [50, 50] — they shrink together once the widest reaches the others
 * fitColumns([120, 80], 40) // [48, 48] — min is kept even when the container is too narrow
 */
export function fitColumns(widths: readonly number[], container: number, { min = COLUMN_MIN }: FitColumnsOptions = {}): number[] {
  const result = widths.slice()
  const floor = Number.isNaN(min) ? COLUMN_MIN : min
  const total = result.reduce((sum, width) => sum + columnWidth(width), 0)
  let over = total - container
  if (!(over > 0)) return result
  // Columns that can still give up width, widest first.
  const movable = result
    .map((width, index) => ({ width, index }))
    .filter(entry => Number.isFinite(entry.width) && entry.width > floor)
    .sort((a, b) => b.width - a.width || a.index - b.index)
  // The leading group: every column that currently shares the widest width.
  // It shrinks together, either down to the next width or just enough to fit;
  // once at that width it joins the next group naturally.
  while (over > 0 && movable.length > 0) {
    const width = movable[0]!.width
    let size = 1
    while (size < movable.length && movable[size]!.width === width) size++
    const level = Math.max(floor, size < movable.length ? movable[size]!.width : floor)
    const room = (width - level) * size
    if (room <= over) {
      for (let i = 0; i < size; i++) {
        movable[i]!.width = level
        result[movable[i]!.index] = level
      }
      over -= room
    }
    else {
      const next = width - over / size
      for (let i = 0; i < size; i++) {
        movable[i]!.width = next
        result[movable[i]!.index] = next
      }
      over = 0
    }
    // Columns that reached the floor have nothing left to give.
    while (movable.length > 0 && movable[0]!.width <= floor) movable.shift()
  }
  // Absorb floating-point residue so the sum never exceeds the container.
  const residue = result.reduce((sum, entry) => sum + columnWidth(entry), 0) - container
  if (residue > 0) {
    const donor = movable.find(entry => entry.width - residue >= floor)
    if (donor) {
      donor.width -= residue
      result[donor.index] = donor.width
    }
  }
  return result
}
