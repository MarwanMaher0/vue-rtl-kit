import type {
  GridCell,
  GridFocusAttrs,
  GridFocusController,
  GridFocusDirectiveValue,
  GridFocusOptions,
  GridKeyEventLike,
  GridNavigationOptions,
  GridSpan,
  GridWrap,
  UseGridFocusOptions,
  UseGridFocusReturn,
} from 'vue-rtl-kit'
import {
  createGridFocus,
  gridFocusDirective,
  nextGridCell,
  useGridFocus,
  vGridFocus,
} from 'vue-rtl-kit'
import { ref } from 'vue'

export const cell: GridCell = { row: 1, col: 2 }
export const options: GridNavigationOptions = {
  rows: 3,
  cols: 4,
  dir: 'rtl',
  wrap: 'grid',
  skip: current => current.row === 1,
  rowLengths: [4, 3, 4],
  pageSize: 2,
  spans: (current): GridSpan | undefined => current.row === 0 ? { rowSpan: 2, colSpan: 2 } : undefined,
}
export const moved: GridCell = nextGridCell(cell, 'ArrowLeft', options)
export const ctrlHome: GridCell = nextGridCell(cell, 'Ctrl+Home', options)
export const event: GridKeyEventLike = { key: 'Home', ctrlKey: true }
export const fromEvent: GridCell = nextGridCell(cell, event, options)

// @ts-expect-error wrap is none, row or grid.
nextGridCell(cell, 'ArrowRight', { rows: 2, cols: 2, wrap: 'column' })
// @ts-expect-error rows and cols are required.
nextGridCell(cell, 'ArrowRight', { rows: 2 })
// @ts-expect-error dir is ltr or rtl.
nextGridCell(cell, 'ArrowRight', { rows: 2, cols: 2, dir: 'auto' })

export const focusOptions: GridFocusOptions = { ...options, initial: cell, onChange: next => next.row }
export const focus: GridFocusController = createGridFocus(focusOptions)
export const active: GridCell = focus.active
export const next: GridCell = focus.move('ArrowRight')
export const set: GridCell = focus.set({ row: 0, col: 0 })
export const handled: boolean = focus.onKeydown({ key: 'ArrowDown', preventDefault() {} })
export const tabindex: 0 | -1 = focus.tabIndexFor(cell)
export const attrs: GridFocusAttrs = focus.attrs(cell)
export const row: number = attrs['data-row']
export const col: number = attrs['data-col']
export const updated: GridCell = focus.update(focusOptions)

// @ts-expect-error attrs() needs a cell.
focus.attrs()
// @ts-expect-error update() replaces navigation options.
focus.update({ rows: 2 })

const rows = ref(3)
const dir = ref<'ltr' | 'rtl'>('rtl')
const container = ref<HTMLElement | null>(null)
export const composableOptions: UseGridFocusOptions = {
  rows,
  cols: 4,
  dir: () => dir.value,
  wrap: 'row',
  skip: current => current.col === 0,
  rowLengths: [4, 3, 2],
  pageSize: 2,
  spans: { '0,0': { colSpan: 2 } },
  initial: { row: 0, col: 0 },
}
export const useOptions: UseGridFocusOptions = { rows: 2, cols: 2 }
export const grid: UseGridFocusReturn = useGridFocus(container, composableOptions)
export const activeCell: GridCell = grid.active
export const attrsCell: GridFocusAttrs = grid.attrs(cell)
grid.move('ArrowDown')
grid.set({ row: 0, col: 0 })
grid.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
grid.tabIndexFor(cell)
grid.refresh()
grid.destroy()
// @ts-expect-error rows and cols are required.
useGridFocus(container, { rows: 2 })
// @ts-expect-error wrap is a GridWrap.
useGridFocus(container, { rows: 2, cols: 2, wrap: 'diagonal' })

export const directiveValue: GridFocusDirectiveValue = { dir: 'rtl', wrap: 'grid' }
export const directive = vGridFocus
export const alias = gridFocusDirective
export const wrap: GridWrap = 'row'
