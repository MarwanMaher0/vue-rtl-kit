import type { ObjectDirective } from 'vue'
import { createGridFocus, gridDirectionFrom } from '../gridfocus'
import type { GridCell, GridFocusController, GridFocusOptions, GridNavigationOptions, GridWrap } from '../gridfocus'
import type { Direction } from '../types'

/** Options accepted by `v-grid-focus`. */
export type GridFocusDirectiveValue = {
  /** Explicit direction. When omitted, the closest `dir` attribute is read. */
  dir?: Direction
  /** Edge behavior. Default `'none'`. */
  wrap?: GridWrap
} | undefined

const KEY = Symbol()

interface CellEntry {
  el: HTMLElement
  cell: GridCell
}

interface GridFocusState {
  v: GridFocusDirectiveValue
  refresh: () => void
  destroy: () => void
}

interface GridFocusElement extends HTMLElement {
  [KEY]?: GridFocusState
}

function readCell(el: Element): GridCell | undefined {
  const row = Number(el.getAttribute('data-row'))
  const col = Number(el.getAttribute('data-col'))
  if (!Number.isInteger(row) || !Number.isInteger(col)) return undefined
  return { row, col }
}

function collectCells(root: HTMLElement): CellEntry[] {
  const explicit = [...root.querySelectorAll<HTMLElement>('[data-row][data-col]')]
  if (explicit.length > 0) {
    const entries: CellEntry[] = []
    for (const el of explicit) {
      const cell = readCell(el)
      if (cell) entries.push({ el, cell })
    }
    return entries
  }

  let rows: HTMLElement[] = [...root.querySelectorAll<HTMLElement>('tr')]
  if (rows.length === 0) rows = [...root.querySelectorAll<HTMLElement>('[role="row"]')]
  const entries: CellEntry[] = []
  rows.forEach((rowEl, row) => {
    const children = [...rowEl.children].filter((child): child is HTMLElement =>
      child instanceof HTMLElement
      && (child.matches('td,th') || child.matches('[role="gridcell"],[role="cell"]')),
    )
    children.forEach((el, col) => {
      if (!el.hasAttribute('data-row')) el.setAttribute('data-row', String(row))
      if (!el.hasAttribute('data-col')) el.setAttribute('data-col', String(col))
      entries.push({ el, cell: { row, col } })
    })
  })
  return entries
}

function inferOptions(root: HTMLElement, value: GridFocusDirectiveValue): {
  options: GridFocusOptions
  entries: CellEntry[]
} {
  const entries = collectCells(root)
  const extra = (value ?? {}) as NonNullable<GridFocusDirectiveValue> & Partial<GridNavigationOptions>
  let rows = 0
  let cols = 0
  for (const { cell } of entries) {
    rows = Math.max(rows, cell.row + 1)
    cols = Math.max(cols, cell.col + 1)
  }
  const lengths: number[] = []
  for (const { cell } of entries) lengths[cell.row] = Math.max(lengths[cell.row] ?? 0, cell.col + 1)
  const ragged = lengths.some(length => (length ?? 0) !== cols)
  return {
    entries,
    options: {
      rows: extra.rows ?? rows,
      cols: extra.cols ?? cols,
      dir: value?.dir ?? gridDirectionFrom(root),
      wrap: value?.wrap,
      skip: extra.skip,
      rowLengths: extra.rowLengths ?? (ragged ? lengths : undefined),
      pageSize: extra.pageSize,
      spans: extra.spans,
    },
  }
}

function cellKey(cell: GridCell): string {
  return `${cell.row},${cell.col}`
}

function mountGridFocus(el: HTMLElement, state: GridFocusState): { controller: GridFocusController, destroy: () => void, refresh: () => void } {
  let entries: CellEntry[] = []
  let byKey = new Map<string, HTMLElement>()
  let focusInside = false
  let observer: MutationObserver | undefined
  const built = inferOptions(el, state.v)
  entries = built.entries
  byKey = new Map(entries.map(({ el: cellEl, cell }) => [cellKey(cell), cellEl]))
  const controller = createGridFocus(built.options)

  const query = (): void => {
    const next = inferOptions(el, state.v)
    entries = next.entries
    byKey = new Map(entries.map(({ el: cellEl, cell }) => [cellKey(cell), cellEl]))
    controller.update(next.options)
  }

  const sync = (): void => {
    for (const { el: cellEl, cell } of entries) {
      const tabindex = String(controller.tabIndexFor(cell))
      if (cellEl.getAttribute('tabindex') !== tabindex) cellEl.setAttribute('tabindex', tabindex)
    }
  }

  const focusActive = (): void => {
    const cellEl = byKey.get(cellKey(controller.active))
    if (cellEl && typeof cellEl.focus === 'function' && document.activeElement !== cellEl) cellEl.focus()
  }

  const refresh = (): void => {
    query()
    sync()
    if (focusInside) focusActive()
  }

  const onKeydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing || event.key === 'Process' || event.keyCode === 229) return
    const target = event.target as HTMLElement | null
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
    if (!state.v?.dir) {
      const dir = gridDirectionFrom(el)
      const inferred = inferOptions(el, state.v).options
      controller.update({ ...inferred, dir })
      entries = collectCells(el)
      byKey = new Map(entries.map(({ el: cellEl, cell }) => [cellKey(cell), cellEl]))
    }
    const before = controller.active
    if (!controller.onKeydown(event)) return
    if (before.row !== controller.active.row || before.col !== controller.active.col) {
      sync()
      focusActive()
    }
  }

  const onFocusIn = (event: FocusEvent): void => {
    const target = event.target as HTMLElement | null
    if (!target || !el.contains(target)) return
    focusInside = true
    const cellEl = typeof target.closest === 'function' ? target.closest('[data-row][data-col]') : null
    if (!cellEl || !el.contains(cellEl)) return
    const cell = readCell(cellEl)
    if (!cell) return
    const before = controller.active
    controller.set(cell)
    if (before.row !== controller.active.row || before.col !== controller.active.col) {
      byKey.set(cellKey(cell), cellEl as HTMLElement)
      sync()
    }
  }

  const onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null
    if (next && !el.contains(next)) focusInside = false
  }

  el.addEventListener('keydown', onKeydown)
  el.addEventListener('focusin', onFocusIn)
  el.addEventListener('focusout', onFocusOut)
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(() => { refresh() })
    observer.observe(el, { childList: true, subtree: true })
  }
  sync()

  return {
    controller,
    refresh,
    destroy() {
      el.removeEventListener('keydown', onKeydown)
      el.removeEventListener('focusin', onFocusIn)
      el.removeEventListener('focusout', onFocusOut)
      observer?.disconnect()
      observer = undefined
      entries = []
      byKey = new Map()
    },
  }
}

/**
 * Attach direction-aware two-dimensional roving tabindex focus to a table or
 * grid element. Cells carry `data-row` and `data-col` (a plain `<table>` gets
 * them from its rows and cells). Options: `{ dir?, wrap? }`. Listeners and the
 * observer are removed on unmount.
 */
export const vGridFocus: ObjectDirective<HTMLElement, GridFocusDirectiveValue> = {
  mounted(el, binding) {
    const state: GridFocusState = {
      v: binding.value,
      refresh: () => {},
      destroy: () => {},
    }
    const mounted = mountGridFocus(el, state)
    state.refresh = mounted.refresh
    state.destroy = mounted.destroy
    ;(el as GridFocusElement)[KEY] = state
  },
  updated(el, binding) {
    const state = (el as GridFocusElement)[KEY]
    if (!state) return
    state.v = binding.value
    state.refresh()
  },
  unmounted(el) {
    const host = el as GridFocusElement
    host[KEY]?.destroy()
    delete host[KEY]
  },
}

/** Alias for `app.directive('grid-focus', vGridFocus)`. */
export const gridFocusDirective: ObjectDirective<HTMLElement, GridFocusDirectiveValue> = vGridFocus
