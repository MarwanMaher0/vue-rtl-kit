import type { MaybeRef, MaybeRefOrGetter, WatchStopHandle } from 'vue'
import { getCurrentScope, isRef, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import { isClient } from '../env'
import { createGridFocus, gridDirectionFrom } from '../gridfocus'
import type {
  GridCell,
  GridFocusAttrs,
  GridFocusController,
  GridFocusOptions,
  GridKey,
  GridKeyEventLike,
  GridSpans,
  GridWrap,
} from '../gridfocus'
import type { Direction } from '../types'

/** Options for {@link useGridFocus}. Every field may be a value, ref or getter. */
export interface UseGridFocusOptions {
  /** Number of rows. */
  rows: MaybeRefOrGetter<number>
  /** Number of columns in a full row. */
  cols: MaybeRefOrGetter<number>
  /** Reading direction. When omitted, the closest `dir` ancestor is read. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Edge behavior. Default `'none'`. */
  wrap?: MaybeRefOrGetter<GridWrap | undefined>
  /** Disabled-cell predicate. */
  skip?: MaybeRef<((cell: GridCell) => boolean) | undefined>
  /** Ragged row lengths. */
  rowLengths?: MaybeRefOrGetter<readonly number[] | ((row: number) => number) | undefined>
  /** Rows moved by PageUp and PageDown. Default `1`. */
  pageSize?: MaybeRefOrGetter<number | undefined>
  /** Merged-cell spans. */
  spans?: MaybeRef<GridSpans | undefined>
  /** Initial active cell. */
  initial?: MaybeRefOrGetter<GridCell | undefined>
}

/** Reactive grid focus returned by {@link useGridFocus}. */
export interface UseGridFocusReturn {
  /** Current active cell. Reactive when read inside Vue. */
  readonly active: GridCell
  /** Move for a key; returns the new active cell. */
  move: (key: GridKey, event?: GridKeyEventLike) => GridCell
  /** Set the active cell and focus its element. */
  set: (cell: GridCell) => GridCell
  /** Keydown handler for the grid or table element. */
  onKeydown: (event: KeyboardEvent) => boolean
  /** `0` for the active cell, `-1` for every other cell. */
  tabIndexFor: (cell: GridCell) => 0 | -1
  /** Ready-to-bind cell attributes. */
  attrs: (cell: GridCell) => GridFocusAttrs
  /** Re-query cells and re-synchronise `tabindex` and focus. */
  refresh: () => void
  /** Remove listeners. */
  destroy: () => void
}

const read = (value: unknown): unknown => isRef(value) ? value.value : value

function resolve(raw: MaybeRefOrGetter<UseGridFocusOptions | undefined>): GridFocusOptions {
  const o = (toValue(raw) ?? {}) as Partial<UseGridFocusOptions>
  return {
    rows: toValue(o.rows) ?? 0,
    cols: toValue(o.cols) ?? 0,
    dir: toValue(o.dir),
    wrap: toValue(o.wrap),
    skip: read(o.skip) as GridFocusOptions['skip'],
    rowLengths: toValue(o.rowLengths),
    pageSize: toValue(o.pageSize),
    spans: read(o.spans) as GridFocusOptions['spans'],
    initial: toValue(o.initial),
  }
}

const keyOf = (cell: GridCell): string => `${cell.row},${cell.col}`

function readCell(el: Element): GridCell | undefined {
  const row = Number(el.getAttribute('data-row'))
  const col = Number(el.getAttribute('data-col'))
  return Number.isInteger(row) && Number.isInteger(col) ? { row, col } : undefined
}

function queryCells(root: HTMLElement): Map<string, HTMLElement> {
  const cells = new Map<string, HTMLElement>()
  for (const el of root.querySelectorAll<HTMLElement>('[data-row][data-col]')) {
    const cell = readCell(el)
    if (cell) cells.set(keyOf(cell), el)
  }
  return cells
}

/**
 * Attach direction-aware two-dimensional roving tabindex focus to a Vue
 * container ref. Cells are found by `data-row` and `data-col`; the active
 * element is focused and rows changing or shrinking are re-synchronised.
 * Safe during SSR: on the server nothing touches the DOM.
 */
export function useGridFocus(
  containerRef: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: MaybeRefOrGetter<UseGridFocusOptions | undefined>,
): UseGridFocusReturn {
  const version = shallowRef(0)
  const bump = (): void => { version.value++ }
  const touch = (): number => version.value
  let opts = resolve(options)
  let explicitDir = opts.dir !== undefined
  const controller: GridFocusController = createGridFocus(opts)
  let stopWatch: WatchStopHandle | undefined
  let rootEl: HTMLElement | null = null
  let focusInside = false

  const applyDir = (): void => {
    if (explicitDir) return
    const dir = gridDirectionFrom(rootEl)
    if (dir && dir !== opts.dir) {
      opts.dir = dir
      controller.update(opts)
    }
  }

  const sync = (forceFocus = false): void => {
    if (!isClient || !rootEl) return
    const cells = queryCells(rootEl)
    for (const el of cells.values()) {
      const cell = readCell(el)
      if (cell) el.setAttribute('tabindex', String(controller.tabIndexFor(cell)))
    }
    if (forceFocus || focusInside) {
      const el = cells.get(keyOf(controller.active))
      if (el && document.activeElement !== el) el.focus()
    }
  }

  const onKeydown = (event: KeyboardEvent): boolean => {
    if (event.defaultPrevented) return false
    applyDir()
    if (!controller.onKeydown(event)) return false
    bump()
    sync(true)
    return true
  }

  const onFocusIn = (): void => {
    focusInside = true
  }

  const onFocusOut = (event: FocusEvent): void => {
    if (event.relatedTarget) focusInside = false
  }

  const detach = (): void => {
    if (!rootEl) return
    rootEl.removeEventListener('keydown', onKeydown)
    rootEl.removeEventListener('focusin', onFocusIn)
    rootEl.removeEventListener('focusout', onFocusOut)
    rootEl = null
    focusInside = false
  }

  const attach = (el: HTMLElement | null | undefined): void => {
    const next = el ?? null
    if (next === rootEl) return
    detach()
    rootEl = next
    if (rootEl) {
      rootEl.addEventListener('keydown', onKeydown)
      rootEl.addEventListener('focusin', onFocusIn)
      rootEl.addEventListener('focusout', onFocusOut)
    }
  }

  const destroy = (): void => {
    stopWatch?.()
    stopWatch = undefined
    detach()
  }

  if (isClient) {
    stopWatch = watch(
      () => [toValue(containerRef), resolve(options)] as const,
      ([el, next]) => {
        opts = next
        explicitDir = next.dir !== undefined
        controller.update(opts)
        bump()
        attach(el)
        sync()
      },
      { immediate: true, flush: 'post' },
    )
    if (getCurrentScope()) onScopeDispose(destroy)
  }

  return {
    get active() {
      touch()
      return controller.active
    },
    move(key, event) {
      applyDir()
      const next = controller.move(key, event)
      bump()
      sync(true)
      return next
    },
    set(cell) {
      const next = controller.set(cell)
      bump()
      sync(true)
      return next
    },
    onKeydown,
    tabIndexFor(cell) {
      touch()
      return controller.tabIndexFor(cell)
    },
    attrs(cell) {
      touch()
      return controller.attrs(cell)
    },
    refresh: sync,
    destroy,
  }
}
