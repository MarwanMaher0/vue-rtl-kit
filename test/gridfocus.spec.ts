import { describe, expect, it } from 'vitest'
import { createGridFocus, nextGridCell } from '../src'
import type { GridCell, GridFocusOptions, GridNavigationOptions } from '../src'

const base: GridNavigationOptions = { rows: 3, cols: 4 }

function event(key: string, init: Record<string, unknown> = {}) {
  let prevented = 0
  return {
    key,
    preventDefault: () => { prevented += 1 },
    get prevented() { return prevented },
    ...init,
  }
}

describe('nextGridCell', () => {
  it('moves left and right in LTR and swaps them in RTL', () => {
    expect(nextGridCell({ row: 1, col: 1 }, 'ArrowRight', base)).toEqual({ row: 1, col: 2 })
    expect(nextGridCell({ row: 1, col: 1 }, 'ArrowLeft', base)).toEqual({ row: 1, col: 0 })
    expect(nextGridCell({ row: 1, col: 1 }, 'ArrowRight', { ...base, dir: 'rtl' })).toEqual({ row: 1, col: 0 })
    expect(nextGridCell({ row: 1, col: 1 }, 'ArrowLeft', { ...base, dir: 'rtl' })).toEqual({ row: 1, col: 2 })
  })

  it('moves rows, row edges, grid edges and pages', () => {
    expect(nextGridCell({ row: 1, col: 2 }, 'ArrowDown', base)).toEqual({ row: 2, col: 2 })
    expect(nextGridCell({ row: 1, col: 2 }, 'ArrowUp', base)).toEqual({ row: 0, col: 2 })
    expect(nextGridCell({ row: 1, col: 2 }, 'Home', base)).toEqual({ row: 1, col: 0 })
    expect(nextGridCell({ row: 1, col: 1 }, 'End', base)).toEqual({ row: 1, col: 3 })
    expect(nextGridCell({ row: 1, col: 2 }, 'Home', { ...base, dir: 'rtl' })).toEqual({ row: 1, col: 0 })
    expect(nextGridCell({ row: 1, col: 1 }, 'End', { ...base, dir: 'rtl' })).toEqual({ row: 1, col: 3 })
    expect(nextGridCell({ row: 1, col: 2 }, 'Ctrl+Home', base)).toEqual({ row: 0, col: 0 })
    expect(nextGridCell({ row: 1, col: 2 }, 'Ctrl+End', base)).toEqual({ row: 2, col: 3 })
    expect(nextGridCell({ row: 0, col: 1 }, 'PageDown', { ...base, pageSize: 2 })).toEqual({ row: 2, col: 1 })
    expect(nextGridCell({ row: 2, col: 1 }, 'PageUp', { ...base, pageSize: 2 })).toEqual({ row: 0, col: 1 })
    expect(nextGridCell({ row: 0, col: 0 }, 'PageDown', base)).toEqual({ row: 1, col: 0 })
  })

  it('returns the same cell at edges and for unhandled keys', () => {
    const cell = { row: 0, col: 0 }
    const left = nextGridCell(cell, 'ArrowLeft', base)
    expect(left).toBe(cell)
    expect(nextGridCell({ row: 0, col: 3 }, 'ArrowRight', base)).toEqual({ row: 0, col: 3 })
    expect(nextGridCell({ row: 0, col: 0 }, 'ArrowUp', base)).toEqual({ row: 0, col: 0 })
    expect(nextGridCell(cell, 'Enter', base)).toBe(cell)
  })

  it('handles wrap none, row and grid', () => {
    const row = { row: 1, col: 3 }
    expect(nextGridCell(row, 'ArrowRight', { ...base, wrap: 'row' })).toEqual({ row: 1, col: 0 })
    expect(nextGridCell({ row: 1, col: 0 }, 'ArrowLeft', { ...base, wrap: 'row' })).toEqual({ row: 1, col: 3 })
    expect(nextGridCell(row, 'ArrowRight', { ...base, wrap: 'grid' })).toEqual({ row: 1, col: 0 })
    expect(nextGridCell(row, 'ArrowRight', { ...base, wrap: 'row' })).toEqual({ row: 1, col: 0 })
    expect(nextGridCell({ row: 2, col: 1 }, 'ArrowDown', { ...base, wrap: 'grid' })).toEqual({ row: 0, col: 1 })
    expect(nextGridCell({ row: 0, col: 1 }, 'ArrowUp', { ...base, wrap: 'grid' })).toEqual({ row: 2, col: 1 })
    expect(nextGridCell({ row: 2, col: 1 }, 'ArrowDown', { ...base, wrap: 'row' })).toEqual({ row: 2, col: 1 })
  })

  it('skips disabled cells and disabled whole rows', () => {
    const options: GridNavigationOptions = {
      rows: 4,
      cols: 3,
      skip: cell => cell.row === 1 || (cell.row === 0 && cell.col === 1),
    }
    // Row 1 is fully disabled, so down goes to row 2.
    expect(nextGridCell({ row: 0, col: 0 }, 'ArrowDown', options)).toEqual({ row: 2, col: 0 })
    expect(nextGridCell({ row: 0, col: 0 }, 'ArrowRight', options)).toEqual({ row: 0, col: 2 })
    expect(nextGridCell({ row: 0, col: 2 }, 'ArrowLeft', options)).toEqual({ row: 0, col: 0 })
    // Disabled cells are skipped in a wrap and by Home/End.
    expect(nextGridCell({ row: 0, col: 2 }, 'ArrowRight', { ...options, wrap: 'row' })).toEqual({ row: 0, col: 0 })
    expect(nextGridCell({ row: 0, col: 2 }, 'Home', options)).toEqual({ row: 0, col: 0 })
    expect(nextGridCell({ row: 0, col: 0 }, 'End', options)).toEqual({ row: 0, col: 2 })
    // A fully disabled row cannot be moved within.
    const allOff = (c: GridCell): boolean => c.row === 2
    expect(nextGridCell({ row: 2, col: 1 }, 'ArrowRight', { ...base, skip: allOff })).toEqual({ row: 2, col: 1 })
  })

  it('supports ragged rows with rowLengths and clamping down', () => {
    const options: GridNavigationOptions = { rows: 3, cols: 4, rowLengths: [4, 2, 1] }
    expect(nextGridCell({ row: 1, col: 1 }, 'ArrowRight', options)).toEqual({ row: 1, col: 1 })
    expect(nextGridCell({ row: 1, col: 1 }, 'ArrowRight', { ...options, wrap: 'row' })).toEqual({ row: 1, col: 0 })
    expect(nextGridCell({ row: 0, col: 3 }, 'ArrowDown', options)).toEqual({ row: 1, col: 1 })
    expect(nextGridCell({ row: 1, col: 1 }, 'ArrowUp', options)).toEqual({ row: 0, col: 1 })
    expect(nextGridCell({ row: 1, col: 0 }, 'End', options)).toEqual({ row: 1, col: 1 })
    expect(nextGridCell({ row: 2, col: 0 }, 'Ctrl+End', options)).toEqual({ row: 2, col: 0 })
  })

  it('supports merged cells via spans', () => {
    const options: GridNavigationOptions = {
      rows: 3,
      cols: 3,
      spans: cell => cell.row === 0 && cell.col === 0 ? { rowSpan: 2, colSpan: 2 } : undefined,
    }
    expect(nextGridCell({ row: 0, col: 0 }, 'ArrowRight', options)).toEqual({ row: 0, col: 2 })
    expect(nextGridCell({ row: 0, col: 0 }, 'ArrowDown', options)).toEqual({ row: 2, col: 0 })
    expect(nextGridCell({ row: 0, col: 2 }, 'ArrowLeft', options)).toEqual({ row: 0, col: 0 })
    expect(nextGridCell({ row: 2, col: 1 }, 'ArrowUp', options)).toEqual({ row: 0, col: 0 })
    const mapOptions: GridNavigationOptions = { rows: 1, cols: 3, spans: { '0,0': { rows: 1, cols: 2 } } }
    expect(nextGridCell({ row: 0, col: 0 }, 'ArrowRight', mapOptions)).toEqual({ row: 0, col: 2 })
  })

  it('handles 0 rows, 1x1 and event modifier/IME filtering', () => {
    const cell = { row: 0, col: 0 }
    expect(nextGridCell(cell, 'ArrowRight', { rows: 0, cols: 0 })).toBe(cell)
    expect(nextGridCell(cell, 'ArrowDown', { rows: 0, cols: 3 })).toBe(cell)
    expect(nextGridCell(cell, 'ArrowRight', { rows: 1, cols: 1 })).toBe(cell)
    expect(nextGridCell(cell, 'Home', { rows: 1, cols: 1 })).toEqual(cell)
    expect(nextGridCell({ row: 1, col: 1 }, event('ArrowRight', { ctrlKey: true }), { rows: 3, cols: 3, dir: 'ltr' })).toEqual({ row: 1, col: 1 })
    expect(nextGridCell({ row: 1, col: 1 }, event('Home', { metaKey: true }), { rows: 3, cols: 3 })).toEqual({ row: 1, col: 1 })
    expect(nextGridCell({ row: 1, col: 1 }, event('Home', { ctrlKey: true }), { rows: 3, cols: 3 })).toEqual({ row: 0, col: 0 })
    expect(nextGridCell({ row: 1, col: 1 }, event('End', { ctrlKey: true }), { rows: 3, cols: 3 })).toEqual({ row: 2, col: 2 })
    expect(nextGridCell({ row: 1, col: 1 }, event('ArrowRight', { isComposing: true }), { rows: 3, cols: 3 })).toEqual({ row: 1, col: 1 })
    expect(nextGridCell({ row: 1, col: 1 }, 'Process', { rows: 3, cols: 3 })).toEqual({ row: 1, col: 1 })
    expect(nextGridCell({ row: 1, col: 1 }, 'Meta+End', { rows: 3, cols: 3 })).toEqual({ row: 1, col: 1 })
  })

  it('property: moving right then left returns to the start in both directions', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      for (const rows of [1, 2, 3, 5]) {
        for (const cols of [1, 2, 4, 6]) {
          for (const wrap of ['none', 'row', 'grid'] as const) {
            for (let row = 0; row < rows; row++) {
              for (let col = 0; col < cols; col++) {
                const start = { row, col }
                const options: GridNavigationOptions = { rows, cols, dir, wrap }
                const right = nextGridCell(start, 'ArrowRight', options)
                if (right.row === start.row && right.col === start.col) continue
                const back = nextGridCell(right, 'ArrowLeft', options)
                expect(back).toEqual(start)
              }
            }
          }
        }
      }
    }
    // Also check the interior explicitly for each wrap mode.
    for (const dir of ['ltr', 'rtl'] as const) {
      for (const wrap of ['none', 'row', 'grid'] as const) {
        const options: GridNavigationOptions = { rows: 3, cols: 4, dir, wrap }
        for (let row = 0; row < 3; row++) {
          for (let col = 1; col < 3; col++) {
            const start = { row, col }
            const right = nextGridCell(start, 'ArrowRight', options)
            expect(nextGridCell(right, 'ArrowLeft', options)).toEqual(start)
          }
        }
      }
    }
  })
})

describe('createGridFocus', () => {
  it('keeps one roving tab stop and exposes attrs', () => {
    const focus = createGridFocus({ rows: 3, cols: 4, dir: 'ltr' })
    expect(focus.active).toEqual({ row: 0, col: 0 })
    expect(focus.attrs({ row: 0, col: 0 })).toEqual({ tabindex: 0, 'data-row': 0, 'data-col': 0 })
    expect(focus.attrs({ row: 0, col: 1 })).toEqual({ tabindex: -1, 'data-row': 0, 'data-col': 1 })
    expect(focus.tabIndexFor({ row: 0, col: 0 })).toBe(0)
    focus.move('ArrowRight')
    expect(focus.active).toEqual({ row: 0, col: 1 })
    expect(focus.tabIndexFor({ row: 0, col: 0 })).toBe(-1)
    expect(focus.tabIndexFor({ row: 0, col: 1 })).toBe(0)
  })

  it('moves with RTL, set(), update(), events and prevents handled keys', () => {
    const changes: GridCell[] = []
    const focus = createGridFocus({ rows: 3, cols: 3, dir: 'rtl', onChange: cell => changes.push({ ...cell }) })
    focus.move('ArrowLeft')
    expect(focus.active).toEqual({ row: 0, col: 1 })
    focus.move('ArrowRight')
    expect(focus.active).toEqual({ row: 0, col: 0 })
    const ev = event('ArrowDown')
    expect(focus.onKeydown(ev as never)).toBe(true)
    expect(ev.prevented).toBe(1)
    expect(focus.active).toEqual({ row: 1, col: 0 })
    expect(focus.onKeydown(event('Enter') as never)).toBe(false)
    focus.set({ row: 2, col: 2 })
    expect(focus.active).toEqual({ row: 2, col: 2 })
    focus.set({ row: 99, col: 99 })
    expect(focus.active).toEqual({ row: 2, col: 2 })
    expect(changes.length).toBeGreaterThan(0)
    focus.update({ rows: 1, cols: 2, dir: 'ltr' })
    expect(focus.active).toEqual({ row: 0, col: 1 })
    expect(focus.tabIndexFor(focus.active)).toBe(0)
  })

  it('handles skip, empty grids and disabled rows', () => {
    const focus = createGridFocus({
      rows: 3,
      cols: 3,
      skip: cell => cell.row === 1,
    })
    expect(focus.active).toEqual({ row: 0, col: 0 })
    focus.move('ArrowDown')
    expect(focus.active).toEqual({ row: 2, col: 0 })
    const empty = createGridFocus({ rows: 0, cols: 0 })
    expect(empty.active).toEqual({ row: 0, col: 0 })
    expect(empty.move('ArrowRight')).toEqual({ row: 0, col: 0 })
    expect(empty.tabIndexFor({ row: 0, col: 0 })).toBe(-1)
    expect(empty.onKeydown(event('ArrowRight') as never)).toBe(true)
    const single = createGridFocus({ rows: 1, cols: 1 })
    expect(single.attrs(single.active).tabindex).toBe(0)
    expect(single.move('ArrowRight')).toEqual({ row: 0, col: 0 })
  })

  it('supports options with spans and row lengths in createGridFocus', () => {
    const options: GridFocusOptions = {
      rows: 2,
      cols: 3,
      rowLengths: [3, 2],
      spans: { '0,0': { colSpan: 2 } },
    }
    const focus = createGridFocus(options)
    focus.move('ArrowRight')
    expect(focus.active).toEqual({ row: 0, col: 2 })
    focus.move('ArrowDown')
    expect(focus.active).toEqual({ row: 1, col: 1 })
  })
})
