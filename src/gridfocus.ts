/**
 * Two-dimensional, direction-aware grid focus navigation.
 *
 * `nextGridCell` is a pure function that answers which cell a key moves to for
 * data tables, calendars and image grids. `createGridFocus` applies those moves
 * to a roving `tabindex`. No Vue imports and no DOM access at import time.
 */
import type { Direction } from './types'

/** A zero-based cell coordinate. Columns are in logical reading order. */
export interface GridCell {
  /** Zero-based row, top to bottom. */
  row: number
  /** Zero-based column in logical reading order. */
  col: number
}

/** How focus behaves when a move would leave the row or the grid. */
export type GridWrap = 'none' | 'row' | 'grid'

/** Merged-cell extent anchored at one cell. */
export interface GridSpan {
  /** Rows covered, including the anchor. Default `1`. */
  rowSpan?: number
  /** Columns covered, including the anchor. Default `1`. */
  colSpan?: number
  /** Alias for `rowSpan`. */
  rows?: number
  /** Alias for `colSpan`. */
  cols?: number
}

/** A span callback or a map keyed by `"row,col"`. */
export type GridSpans
  = | ((cell: GridCell) => GridSpan | null | undefined)
    | Record<string, GridSpan | null | undefined>

/** Options shared by {@link nextGridCell} and {@link createGridFocus}. */
export interface GridNavigationOptions {
  /** Number of rows. */
  rows: number
  /** Number of columns in a full row. */
  cols: number
  /** Reading direction. Default `'ltr'`. */
  dir?: Direction
  /** `'none'` stops at edges, `'row'` wraps within a row, `'grid'` wraps both axes. Default `'none'`. */
  wrap?: GridWrap
  /** Return `true` for disabled cells that focus must skip. */
  skip?: (cell: GridCell) => boolean
  /** Row lengths for ragged rows; a missing entry uses `cols`. */
  rowLengths?: readonly number[] | ((row: number) => number)
  /** Rows moved by PageUp and PageDown. Default `1`. */
  pageSize?: number
  /** Merged cells. Covered cells are skipped like disabled cells. */
  spans?: GridSpans
}

/** The fields of a `KeyboardEvent` that grid navigation reads. */
export interface GridKeyEventLike {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
  isComposing?: boolean
  keyCode?: number
  defaultPrevented?: boolean
  preventDefault?: () => void
  target?: EventTarget | null
}

/** A key name such as `'ArrowLeft'`, `'Ctrl+Home'`, or a keyboard event. */
export type GridKey = string | GridKeyEventLike

/** Options for {@link createGridFocus}. */
export interface GridFocusOptions extends GridNavigationOptions {
  /** Initial active cell. Defaults to the first valid cell. */
  initial?: GridCell
  /** Called whenever the active cell changes. */
  onChange?: (cell: GridCell) => void
}

/** Attributes for one cell element: the roving tabindex and coordinates. */
export interface GridFocusAttrs {
  tabindex: 0 | -1
  'data-row': number
  'data-col': number
}

/** Headless grid focus controller returned by {@link createGridFocus}. */
export interface GridFocusController {
  /** Current active cell. */
  readonly active: GridCell
  /** Move for a key; returns the new active cell. */
  move: (key: GridKey, event?: GridKeyEventLike) => GridCell
  /** Set the active cell, normalised to a valid cell. */
  set: (cell: GridCell) => GridCell
  /** Handle a keyboard event; returns `true` when the key was handled. */
  onKeydown: (event: GridKeyEventLike) => boolean
  /** `0` for the active cell, `-1` for every other cell. */
  tabIndexFor: (cell: GridCell) => 0 | -1
  /** Ready-to-bind attributes for a cell. */
  attrs: (cell: GridCell) => GridFocusAttrs
  /** Replace navigation options, preserving the active cell when still valid. */
  update: (options: GridFocusOptions) => GridCell
}

const KEY_NAMES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

function count(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

function sameCell(a: GridCell, b: GridCell): boolean {
  return a.row === b.row && a.col === b.col
}

function parseKey(key: GridKey, event?: GridKeyEventLike): string | null {
  const source = typeof key === 'string' ? event : key
  const rawName = typeof key === 'string' ? key : key.key
  if (!rawName) return null
  let name = rawName
  let ctrl = false
  let meta = false
  let alt = false
  let shift = false
  if (rawName.includes('+')) {
    const parts = rawName.split('+')
    name = parts.pop() || ''
    for (const part of parts) {
      const lower = part.toLowerCase()
      if (lower === 'ctrl' || lower === 'control') ctrl = true
      else if (lower === 'meta' || lower === 'cmd' || lower === 'command') meta = true
      else if (lower === 'alt') alt = true
      else if (lower === 'shift') shift = true
      else return null
    }
  }
  if (source && (source.isComposing || source.keyCode === 229 || rawName === 'Process' || name === 'Process')) return null
  if (source) {
    ctrl = ctrl || Boolean(source.ctrlKey)
    meta = meta || Boolean(source.metaKey)
    alt = alt || Boolean(source.altKey)
    shift = shift || Boolean(source.shiftKey)
  }
  if (meta || alt || shift) return null
  if (ctrl) {
    if (name === 'Home') return 'Ctrl+Home'
    if (name === 'End') return 'Ctrl+End'
    return null
  }
  return KEY_NAMES.has(name) ? name : null
}

/** Resolved grid geometry with skip and merged-cell handling. */
function geometry(options: GridNavigationOptions) {
  const rows = count(options.rows)
  const cols = count(options.cols)
  const spans = options.spans
  const rowLength = (row: number): number => {
    if (row < 0 || row >= rows) return 0
    const raw = options.rowLengths === undefined
      ? cols
      : typeof options.rowLengths === 'function'
        ? options.rowLengths(row)
        : options.rowLengths[row] ?? cols
    return Math.min(cols, count(raw))
  }
  const spanAt = (cell: GridCell): { rowSpan: number, colSpan: number } => {
    if (!spans) return { rowSpan: 1, colSpan: 1 }
    const span = typeof spans === 'function' ? spans(cell) : spans[`${cell.row},${cell.col}`]
    return {
      rowSpan: Math.max(1, count(span?.rowSpan ?? span?.rows ?? 1) || 1),
      colSpan: Math.max(1, count(span?.colSpan ?? span?.cols ?? 1) || 1),
    }
  }
  const coverAt = (cell: GridCell): GridCell | undefined => {
    if (!spans) return undefined
    for (let row = 0; row <= cell.row; row++) {
      const length = rowLength(row)
      for (let col = 0; col <= cell.col && col < length; col++) {
        if (row === cell.row && col === cell.col) continue
        const span = spanAt({ row, col })
        if (cell.row < row + span.rowSpan && cell.col < col + span.colSpan) return { row, col }
      }
    }
    return undefined
  }
  const valid = (cell: GridCell): boolean => {
    if (cell.row < 0 || cell.row >= rows || cell.col < 0 || cell.col >= rowLength(cell.row)) return false
    if (options.skip?.(cell)) return false
    return coverAt(cell) === undefined
  }
  const resolveInRow = (row: number, desiredCol: number): GridCell | undefined => {
    const length = rowLength(row)
    if (length <= 0) return undefined
    const start = Math.min(Math.max(0, desiredCol), length - 1)
    if (valid({ row, col: start })) return { row, col: start }
    for (let offset = 1; offset < length; offset++) {
      const right = start + offset
      if (right < length && valid({ row, col: right })) return { row, col: right }
      const left = start - offset
      if (left >= 0 && valid({ row, col: left })) return { row, col: left }
    }
    return undefined
  }
  const first = (rowStep: 1 | -1, colStep: 1 | -1): GridCell | undefined => {
    for (let row = rowStep > 0 ? 0 : rows - 1; row >= 0 && row < rows; row += rowStep) {
      const length = rowLength(row)
      for (let i = 0; i < length; i++) {
        const col = colStep > 0 ? i : length - 1 - i
        if (valid({ row, col })) return { row, col }
      }
    }
    return undefined
  }
  return { rows, cols, rowLength, spanAt, coverAt, valid, resolveInRow, first }
}

type Geom = ReturnType<typeof geometry>

function scanRow(geom: Geom, from: GridCell, step: 1 | -1, wrap: boolean): GridCell | undefined {
  const length = geom.rowLength(from.row)
  if (length <= 0) return undefined
  let col = from.col + step
  if (wrap) {
    if (col < 0) col = length - 1
    if (col >= length) col = 0
    for (let i = 0; i < length; i++) {
      const candidate = { row: from.row, col }
      if (geom.valid(candidate)) return candidate
      col += step
      if (col < 0) col = length - 1
      else if (col >= length) col = 0
    }
    return undefined
  }
  if (col < 0 || col >= length) return undefined
  for (; col >= 0 && col < length; col += step) {
    if (geom.valid({ row: from.row, col })) return { row: from.row, col }
  }
  return undefined
}

function edgeInRow(geom: Geom, from: GridCell, step: 1 | -1): GridCell | undefined {
  const length = geom.rowLength(from.row)
  if (length <= 0) return undefined
  for (let col = step > 0 ? 0 : length - 1; col >= 0 && col < length; col += step) {
    if (geom.valid({ row: from.row, col })) return { row: from.row, col }
  }
  return undefined
}

function vertical(geom: Geom, from: GridCell, step: 1 | -1, distance: number, wrapRows: boolean): GridCell | undefined {
  const { rows } = geom
  if (rows <= 0) return undefined
  const target = from.row + step * distance
  const visit = (row: number): GridCell | true | undefined => {
    const length = geom.rowLength(row)
    if (length <= 0) return undefined
    const col = Math.min(Math.max(0, from.col), length - 1)
    const cover = geom.coverAt({ row, col })
    if (cover) {
      const span = geom.spanAt(cover)
      if (span.rowSpan > 1) {
        if (step < 0 && cover.row < row) return cover
        if (row !== from.row || cover.row !== from.row || cover.col !== from.col) return undefined
        return undefined
      }
    }
    return geom.resolveInRow(row, from.col)
  }
  if (wrapRows) {
    for (let i = 0; i < rows; i++) {
      const row = ((target + step * i) % rows + rows) % rows
      const found = visit(row)
      if (found === true || found === undefined) continue
      return found
    }
    return undefined
  }
  for (let row = target; row >= 0 && row < rows; row += step) {
    const found = visit(row)
    if (found === true || found === undefined) continue
    return found
  }
  return undefined
}

function navigate(
  cell: GridCell,
  key: GridKey,
  options: GridNavigationOptions,
  event?: GridKeyEventLike,
): { cell: GridCell, handled: boolean } {
  const parsed = parseKey(key, event)
  if (!parsed) return { cell, handled: false }
  const geom = geometry(options)
  if (geom.rows <= 0 || geom.cols <= 0) return { cell, handled: true }
  const dir = options.dir === 'rtl' ? 'rtl' : 'ltr'
  const wrap = options.wrap ?? 'none'
  const wrapRows = wrap === 'grid'
  const wrapCols = wrap === 'row' || wrap === 'grid'
  const rightStep: 1 | -1 = dir === 'rtl' ? -1 : 1

  let next: GridCell | undefined
  switch (parsed) {
    case 'ArrowRight':
      next = scanRow(geom, cell, rightStep, wrapCols)
      break
    case 'ArrowLeft':
      next = scanRow(geom, cell, (rightStep === 1 ? -1 : 1), wrapCols)
      break
    case 'ArrowDown':
      next = vertical(geom, cell, 1, 1, wrapRows)
      break
    case 'ArrowUp':
      next = vertical(geom, cell, -1, 1, wrapRows)
      break
    case 'Home':
      next = edgeInRow(geom, cell, 1)
      break
    case 'End':
      next = edgeInRow(geom, cell, -1)
      break
    case 'Ctrl+Home':
      next = geom.first(1, 1)
      break
    case 'Ctrl+End':
      next = geom.first(-1, -1)
      break
    case 'PageDown':
    case 'PageUp': {
      const size = Math.max(1, Math.floor(options.pageSize ?? 1) || 1)
      next = vertical(geom, cell, parsed === 'PageDown' ? 1 : -1, size, wrapRows)
      break
    }
  }
  return next ? { cell: next, handled: true } : { cell, handled: true }
}

/**
 * Return the cell a key moves focus to.
 *
 * ArrowLeft and ArrowRight follow `dir` (they swap in `'rtl'`), ArrowUp and
 * ArrowDown move rows, Home and End go to the row start and end in reading
 * order, Ctrl+Home and Ctrl+End go to the first and last cell, and PageUp and
 * PageDown move by `pageSize` rows. Disabled cells (`skip`), ragged rows
 * (`rowLengths`) and cells covered by `spans` are skipped. At an edge the same
 * cell is returned. Ctrl/Meta combinations other than Ctrl+Home/Ctrl+End and
 * IME composition are ignored.
 */
export function nextGridCell(cell: GridCell, key: GridKey, options: GridNavigationOptions): GridCell {
  return navigate(cell, key, options).cell
}

/**
 * Create a headless grid focus controller with one roving tab stop.
 *
 * Bind `attrs(cell)` to each cell element, `onKeydown` to the grid or table,
 * and call `move` / `set` for imperative control. Safe during SSR.
 */
export function createGridFocus(options: GridFocusOptions): GridFocusController {
  let opts = options
  let geom = geometry(opts)
  const normalise = (cell: GridCell): GridCell => {
    geom = geometry(opts)
    if (geom.rows <= 0 || geom.cols <= 0) return { row: 0, col: 0 }
    if (geom.valid(cell)) return { row: cell.row, col: cell.col }
    const row = Math.min(Math.max(0, Math.floor(cell.row) || 0), geom.rows - 1)
    const sameRow = geom.resolveInRow(row, Math.floor(cell.col) || 0)
    if (sameRow) return sameRow
    for (let distance = 1; distance < geom.rows; distance++) {
      const down = geom.resolveInRow(row + distance, cell.col)
      if (down) return down
      const up = geom.resolveInRow(row - distance, cell.col)
      if (up) return up
    }
    return geom.first(1, 1) ?? { row: 0, col: 0 }
  }
  let active = normalise(opts.initial ?? geom.first(1, 1) ?? { row: 0, col: 0 })
  const notify = (): void => { opts.onChange?.(active) }
  const apply = (next: GridCell): GridCell => {
    if (!sameCell(active, next)) {
      active = next
      notify()
    }
    return active
  }

  return {
    get active() {
      return active
    },
    move(key, event) {
      geom = geometry(opts)
      const { cell, handled } = navigate(active, key, opts, event)
      if (handled && event?.preventDefault) event.preventDefault()
      return handled ? apply(normalise(cell)) : active
    },
    set(cell) {
      return apply(normalise(cell))
    },
    onKeydown(event) {
      if (!event || event.defaultPrevented) return false
      const target = event.target as HTMLElement | null | undefined
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || ''))) return false
      const { cell, handled } = navigate(active, event, opts, event)
      if (!handled) return false
      event.preventDefault?.()
      apply(normalise(cell))
      return true
    },
    tabIndexFor(cell) {
      geom = geometry(opts)
      if (geom.rows <= 0 || geom.cols <= 0) return -1
      return sameCell(active, cell) && geom.valid(cell) ? 0 : -1
    },
    attrs(cell) {
      return {
        tabindex: this.tabIndexFor(cell),
        'data-row': cell.row,
        'data-col': cell.col,
      }
    },
    update(next) {
      opts = next
      geom = geometry(opts)
      return apply(normalise(active))
    },
  }
}

/**
 * Read the direction of the closest `dir` ancestor (the element included).
 * Falls back to computed style when available.
 */
export function gridDirectionFrom(root: HTMLElement | null | undefined): Direction | undefined {
  if (!root) return undefined
  const closest = typeof root.closest === 'function' ? root.closest('[dir]') : null
  const raw = closest?.getAttribute('dir')?.toLowerCase()
  if (raw === 'rtl' || raw === 'ltr') return raw
  if (typeof getComputedStyle === 'function') {
    const computed = getComputedStyle(root).direction
    if (computed === 'rtl' || computed === 'ltr') return computed
  }
  return undefined
}
