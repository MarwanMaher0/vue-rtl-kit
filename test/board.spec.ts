import { describe, expect, it } from 'vitest'
import type { BoardCell, BoardColumnRect } from '../src/board'
import { boardAnnounce, boardColumnName, boardDropTarget, boardLanguage, boardMove, boardMoveCard } from '../src/board'

const FSI = '\u2068'
const PDI = '\u2069'

/** A board of unique string cards, one letter per column. */
function board(): string[][] {
  return [['a', 'b', 'c'], ['d', 'e'], [], ['f']]
}

describe('boardMove', () => {
  const counts = [3, 2, 0, 1]

  it('moves to the next column in LTR and to the previous one in RTL', () => {
    expect(boardMove('ArrowRight', { col: 0, row: 0, counts, dir: 'ltr' })).toEqual({ col: 1, row: 0 })
    expect(boardMove('ArrowLeft', { col: 1, row: 0, counts, dir: 'ltr' })).toEqual({ col: 0, row: 0 })
    expect(boardMove('ArrowRight', { col: 1, row: 0, counts, dir: 'rtl' })).toEqual({ col: 0, row: 0 })
    expect(boardMove('ArrowLeft', { col: 1, row: 0, counts, dir: 'rtl' })).toEqual({ col: 2, row: 0 })
    // LTR is the default direction.
    expect(boardMove('ArrowRight', { col: 0, row: 0, counts })).toEqual({ col: 1, row: 0 })
  })

  it('clamps the row to the cards the destination column really has', () => {
    expect(boardMove('ArrowRight', { col: 0, row: 2, counts })).toEqual({ col: 1, row: 1 })
    expect(boardMove('ArrowRight', { col: 1, row: 1, counts })).toEqual({ col: 2, row: 0 })
    // In RTL the previous column is the one on the right.
    expect(boardMove('ArrowRight', { col: 3, row: 0, counts, dir: 'rtl' })).toEqual({ col: 2, row: 0 })
    expect(boardMove('ArrowRight', { col: 2, row: 0, counts })).toEqual({ col: 3, row: 0 })
  })

  it('moves up and down inside one column and stops at its edges', () => {
    expect(boardMove('ArrowDown', { col: 0, row: 0, counts })).toEqual({ col: 0, row: 1 })
    expect(boardMove('ArrowUp', { col: 0, row: 2, counts })).toEqual({ col: 0, row: 1 })
    expect(boardMove('ArrowUp', { col: 0, row: 0, counts })).toEqual({ col: 0, row: 0 })
    expect(boardMove('ArrowDown', { col: 0, row: 2, counts })).toEqual({ col: 0, row: 2 })
    // Vertical keys never leave the column, whatever the direction.
    expect(boardMove('ArrowDown', { col: 1, row: 0, counts, dir: 'rtl' })).toEqual({ col: 1, row: 1 })
    // An empty column keeps row 0.
    expect(boardMove('ArrowDown', { col: 2, row: 0, counts })).toEqual({ col: 2, row: 0 })
  })

  it('stays at the outer edges and normalises a malformed start', () => {
    expect(boardMove('ArrowLeft', { col: 0, row: 1, counts })).toEqual({ col: 0, row: 1 })
    expect(boardMove('ArrowRight', { col: 3, row: 0, counts })).toEqual({ col: 3, row: 0 })
    expect(boardMove('ArrowRight', { col: 0, row: 0, counts, dir: 'rtl' })).toEqual({ col: 0, row: 0 })
    expect(boardMove('ArrowLeft', { col: 3, row: 0, counts, dir: 'rtl' })).toEqual({ col: 3, row: 0 })
    expect(boardMove('ArrowRight', { col: 9, row: 9, counts })).toEqual({ col: 3, row: 0 })
    // A malformed start is normalised first, then the key is applied.
    expect(boardMove('ArrowDown', { col: -3, row: -3, counts })).toEqual({ col: 0, row: 1 })
    expect(boardMove('ArrowDown', { col: 0.9, row: 0.9, counts })).toEqual({ col: 0, row: 1 })
    expect(boardMove('ArrowUp', { col: Number.NaN, row: Number.NaN, counts })).toEqual({ col: 0, row: 0 })
  })

  it('returns null for other keys and for a board without columns', () => {
    expect(boardMove('Home', { col: 0, row: 0, counts })).toBeNull()
    expect(boardMove(' ', { col: 0, row: 0, counts })).toBeNull()
    expect(boardMove('ArrowRight', { col: 0, row: 0, counts: [] })).toBeNull()
    expect(boardMove('ArrowRight', { col: 0, row: 0, counts: [Number.NaN, -2] })).toEqual({ col: 1, row: 0 })
  })

  it('mirrors the horizontal arrows at every column of a random board', () => {
    let seed = 7
    const next = (): number => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    for (let run = 0; run < 200; run++) {
      const randomCounts = Array.from({ length: 1 + Math.floor(next() * 5) }, () => Math.floor(next() * 4))
      const col = Math.floor(next() * randomCounts.length)
      const row = Math.floor(next() * 3)
      const ltr = boardMove('ArrowRight', { col, row, counts: randomCounts, dir: 'ltr' })
      const rtl = boardMove('ArrowLeft', { col, row, counts: randomCounts, dir: 'rtl' })
      const mirror = boardMove('ArrowLeft', { col, row, counts: randomCounts, dir: 'ltr' })
      const back = boardMove('ArrowRight', { col, row, counts: randomCounts, dir: 'rtl' })
      expect(rtl).toEqual(ltr)
      expect(back).toEqual(mirror)
      expect(ltr!.col).toBeGreaterThanOrEqual(0)
      expect(ltr!.col).toBeLessThan(randomCounts.length)
      expect(ltr!.row).toBeLessThan(Math.max(1, randomCounts[ltr!.col]!))
    }
  })
})

describe('boardMoveCard', () => {
  it('moves a card inside its column to the position it was sent to', () => {
    expect(boardMoveCard(board(), { col: 0, row: 0 }, { col: 0, row: 2 })).toEqual([['b', 'c', 'a'], ['d', 'e'], [], ['f']])
    expect(boardMoveCard(board(), { col: 0, row: 2 }, { col: 0, row: 0 })).toEqual([['c', 'a', 'b'], ['d', 'e'], [], ['f']])
    expect(boardMoveCard(board(), { col: 0, row: 1 }, { col: 0, row: 1 })).toEqual(board())
  })

  it('moves a card between columns and clamps both indices', () => {
    expect(boardMoveCard(board(), { col: 0, row: 0 }, { col: 1, row: 1 })).toEqual([['b', 'c'], ['d', 'a', 'e'], [], ['f']])
    // Past the end of the destination: its last position.
    expect(boardMoveCard(board(), { col: 0, row: 0 }, { col: 1, row: 9 })).toEqual([['b', 'c'], ['d', 'e', 'a'], [], ['f']])
    // Before its start, and into an empty column.
    expect(boardMoveCard(board(), { col: 0, row: 0 }, { col: 1, row: -4 })).toEqual([['b', 'c'], ['a', 'd', 'e'], [], ['f']])
    expect(boardMoveCard(board(), { col: 3, row: 0 }, { col: 2, row: 5 })).toEqual([['a', 'b', 'c'], ['d', 'e'], ['f'], []])
    // Columns outside the board fall back to its edges.
    expect(boardMoveCard(board(), { col: 0, row: 0 }, { col: 99, row: 0 })).toEqual([['b', 'c'], ['d', 'e'], [], ['a', 'f']])
    expect(boardMoveCard(board(), { col: -5, row: 0 }, { col: 0, row: 0 })).toEqual([['a', 'b', 'c'], ['d', 'e'], [], ['f']])
  })

  it('returns a new board and never mutates the input', () => {
    const input = board()
    const snapshot = JSON.stringify(input)
    const next = boardMoveCard(input, { col: 0, row: 2 }, { col: 1, row: 0 })
    expect(next).not.toBe(input)
    expect(next[0]).not.toBe(input[0])
    expect(next[1]).not.toBe(input[1])
    expect(JSON.stringify(input)).toBe(snapshot)
    // A move that changes nothing is still a fresh, equal board.
    const same = boardMoveCard(input, { col: 2, row: 0 }, { col: 2, row: 0 })
    expect(same).toEqual(input)
    expect(same).not.toBe(input)
  })

  it('leaves the board alone when there is nothing to move', () => {
    expect(boardMoveCard(board(), { col: 2, row: 0 }, { col: 0, row: 0 })).toEqual(board())
    expect(boardMoveCard([], { col: 0, row: 0 }, { col: 0, row: 0 })).toEqual([])
    expect(boardMoveCard([[], []], { col: 0, row: 3 }, { col: 1, row: 0 })).toEqual([[], []])
    const odd = boardMoveCard(board(), { col: Number.NaN, row: Number.NaN }, { col: 0, row: 0 })
    expect(odd).toEqual(board())
  })

  it('keeps every card exactly once, for any board and any pair of cells', () => {
    let seed = 20240611
    const next = (): number => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    const cell = (columns: number): BoardCell => ({
      col: Math.floor(next() * (columns + 3)) - 1,
      row: Math.floor(next() * 9) - 3,
    })

    for (let run = 0; run < 400; run++) {
      const columnCount = Math.floor(next() * 6)
      const input: { id: number }[][] = Array.from({ length: columnCount }, () =>
        Array.from({ length: Math.floor(next() * 6) }, () => ({ id: 0 })))
      let id = 0
      for (const column of input) for (const card of column) card.id = ++id
      const snapshot = input.map(column => column.map(card => card.id))
      const from = cell(columnCount)
      const to = cell(columnCount)

      const moved = boardMoveCard(input, from, to)

      expect(moved).toHaveLength(columnCount)
      expect(input.map(column => column.map(card => card.id))).toEqual(snapshot)
      const before = snapshot.flat().sort((a, b) => a - b)
      const after = moved.flat().map(card => card.id).sort((a, b) => a - b)
      expect(after).toEqual(before)
      expect(new Set(after).size).toBe(after.length)

      // Only the two columns involved may change, and by one card at most.
      const startCol = Math.min(Math.max(0, Math.trunc(from.col) || 0), Math.max(0, columnCount - 1))
      const endCol = Math.min(Math.max(0, Math.trunc(to.col) || 0), Math.max(0, columnCount - 1))
      moved.forEach((column, index) => {
        if (index !== startCol && index !== endCol) expect(column.map(card => card.id)).toEqual(snapshot[index])
        else expect(Math.abs(column.length - snapshot[index]!.length)).toBeLessThanOrEqual(1)
      })
    }
  })
})

describe('boardDropTarget', () => {
  // Three columns laid out left to right in LTR, with a 20px gap between them.
  const columns: BoardColumnRect[] = [
    { left: 0, width: 100, cards: [{ top: 0, height: 40 }, { top: 40, height: 40 }] },
    { left: 120, width: 100, cards: [{ top: 0, height: 60 }] },
    { left: 240, width: 100, cards: [] },
  ]
  // The same board in RTL: the first column sits on the right.
  const rtlColumns: BoardColumnRect[] = [
    { left: 240, width: 100, cards: [{ top: 0, height: 40 }, { top: 40, height: 40 }] },
    { left: 120, width: 100, cards: [{ top: 0, height: 60 }] },
    { left: 0, width: 100, cards: [] },
  ]

  it('resolves a point to its column and to the position between cards', () => {
    expect(boardDropTarget({ x: 50, y: 10 }, columns)).toEqual({ col: 0, index: 0 })
    expect(boardDropTarget({ x: 50, y: 30 }, columns)).toEqual({ col: 0, index: 1 })
    expect(boardDropTarget({ x: 50, y: 70 }, columns)).toEqual({ col: 0, index: 2 })
    expect(boardDropTarget({ x: 50, y: 900 }, columns)).toEqual({ col: 0, index: 2 })
    expect(boardDropTarget({ x: 150, y: -40 }, columns)).toEqual({ col: 1, index: 0 })
    expect(boardDropTarget({ x: 150, y: 31 }, columns)).toEqual({ col: 1, index: 1 })
    expect(boardDropTarget({ x: 300, y: 10 }, columns)).toEqual({ col: 2, index: 0 })
  })

  it('returns logical column indexes, so the first RTL column is on the right', () => {
    expect(boardDropTarget({ x: 300, y: 10 }, rtlColumns, 'rtl')).toEqual({ col: 0, index: 0 })
    expect(boardDropTarget({ x: 150, y: 10 }, rtlColumns, 'rtl')).toEqual({ col: 1, index: 0 })
    expect(boardDropTarget({ x: 50, y: 10 }, rtlColumns, 'rtl')).toEqual({ col: 2, index: 0 })
  })

  it('gives a gap between two columns to the nearer one, breaking ties along the reading direction', () => {
    expect(boardDropTarget({ x: 105, y: 0 }, columns)).toEqual({ col: 0, index: 0 })
    expect(boardDropTarget({ x: 115, y: 0 }, columns)).toEqual({ col: 1, index: 0 })
    // Exactly in the middle of the first gap: LTR takes the column on the right.
    expect(boardDropTarget({ x: 110, y: 0 }, columns, 'ltr')).toEqual({ col: 1, index: 0 })
    expect(boardDropTarget({ x: 110, y: 0 }, rtlColumns, 'rtl')).toEqual({ col: 2, index: 0 })
    // In RTL the tie goes to the column on the left.
    expect(boardDropTarget({ x: 230, y: 0 }, rtlColumns, 'rtl')).toEqual({ col: 1, index: 0 })
    expect(boardDropTarget({ x: 230, y: 0 }, rtlColumns, 'ltr')).toEqual({ col: 0, index: 0 })
  })

  it('returns null outside the board and for malformed input', () => {
    expect(boardDropTarget({ x: -1, y: 10 }, columns)).toBeNull()
    expect(boardDropTarget({ x: 341, y: 10 }, columns)).toBeNull()
    expect(boardDropTarget({ x: Number.NaN, y: 10 }, columns)).toBeNull()
    expect(boardDropTarget({ x: 10, y: Number.POSITIVE_INFINITY }, columns)).toBeNull()
    expect(boardDropTarget({ x: 10, y: 10 }, [])).toBeNull()
    expect(boardDropTarget({ x: 10, y: 10 }, [{ left: 0, width: 0, cards: [] }])).toBeNull()
  })

  it('takes the first column in reading order when two rectangles overlap', () => {
    const overlapping = [{ left: 0, width: 100, cards: [] }, { left: 50, width: 100, cards: [] }]
    expect(boardDropTarget({ x: 75, y: 0 }, overlapping)).toEqual({ col: 0, index: 0 })
  })

  it('skips malformed column and card rectangles', () => {
    const messy = [
      { left: Number.NaN, width: 100, cards: [{ top: 0, height: 10 }] },
      { left: 100, width: 100, cards: [{ top: 0, height: 10 }, { top: Number.NaN, height: 10 }, { top: 10, height: 10 }] },
    ] as BoardColumnRect[]
    expect(boardDropTarget({ x: 150, y: 4 }, messy)).toEqual({ col: 1, index: 0 })
    expect(boardDropTarget({ x: 150, y: 15 }, messy)).toEqual({ col: 1, index: 2 })
  })
})

describe('boardAnnounce', () => {
  const names = ['Backlog', 'Doing']
  const arabic = { names: ['قائمة الانتظار', 'قيد التنفيذ'] }
  // The announcement always describes where the card is now, which is `to`.
  const grabbed = { card: 'Invoice', from: { col: 0, row: 0 }, to: { col: 0, row: 0 }, total: 3 }
  const moved = { card: 'Invoice', from: { col: 0, row: 0 }, to: { col: 1, row: 1 }, total: 3 }
  const cancelled = { card: 'Invoice', from: { col: 0, row: 0 }, to: { col: 0, row: 0 }, total: 3 }

  it('writes English sentences with isolated labels', () => {
    expect(boardAnnounce({ ...grabbed, type: 'grab' }, { names })).toBe(
      `Picked up ${FSI}Invoice${PDI} in ${FSI}Backlog${PDI}, position 1 of 3.`,
    )
    expect(boardAnnounce({ ...moved, type: 'move' }, { names })).toBe(
      `Moved ${FSI}Invoice${PDI} to ${FSI}Doing${PDI}, position 2 of 3.`,
    )
    expect(boardAnnounce({ ...moved, type: 'drop' }, { names })).toBe(
      `Placed ${FSI}Invoice${PDI} in ${FSI}Doing${PDI}, position 2 of 3.`,
    )
    expect(boardAnnounce({ ...cancelled, type: 'cancel' }, { names })).toBe(
      `Returned ${FSI}Invoice${PDI} to ${FSI}Backlog${PDI}, position 1 of 3.`,
    )
  })

  it('writes Arabic sentences with Arabic-Indic digits', () => {
    expect(boardAnnounce({ ...grabbed, type: 'grab' }, { ...arabic, locale: 'ar' })).toBe(
      `تم التقاط ${FSI}Invoice${PDI} في ${FSI}قائمة الانتظار${PDI}، الموضع ١ من ٣.`,
    )
    expect(boardAnnounce({ ...moved, type: 'move' }, { ...arabic, locale: 'ar-EG' })).toBe(
      `تم نقل ${FSI}Invoice${PDI} إلى ${FSI}قيد التنفيذ${PDI}، الموضع ٢ من ٣.`,
    )
    expect(boardAnnounce({ ...moved, type: 'drop' }, { ...arabic, locale: 'ar-SA' })).toBe(
      `تم تثبيت ${FSI}Invoice${PDI} في ${FSI}قيد التنفيذ${PDI}، الموضع ٢ من ٣.`,
    )
    expect(boardAnnounce({ ...cancelled, type: 'cancel' }, { ...arabic, locale: 'ar' })).toBe(
      `أُعيد ${FSI}Invoice${PDI} إلى ${FSI}قائمة الانتظار${PDI}، الموضع ١ من ٣.`,
    )
  })

  it('follows the numbering system the locale tag names', () => {
    expect(boardAnnounce({ ...moved, type: 'move' }, { names, locale: 'ar-EG-u-nu-latn' })).toContain('الموضع 2 من 3')
    expect(boardAnnounce({ ...moved, type: 'move' }, { names, locale: 'en-GB' })).toContain('position 2 of 3')
  })

  it('falls back to a numbered column name and never throws', () => {
    expect(boardAnnounce({ ...moved, type: 'drop' }, { names: [] })).toBe(
      `Placed ${FSI}Invoice${PDI} in ${FSI}Column 2${PDI}, position 2 of 3.`,
    )
    expect(boardAnnounce({ ...moved, type: 'drop' }, { names: [], locale: 'ar' })).toContain(`${FSI}العمود ٢${PDI}`)
    expect(boardAnnounce({ ...moved, type: 'drop' }, { names, locale: 'not a locale' })).toContain('position 2 of 3')
    expect(boardAnnounce({ ...moved, type: 'grab' }, { names: ['Backlog'] })).toContain(`${FSI}Column 2${PDI}`)
    expect(boardAnnounce({ card: 'x', type: 'move', from: { col: 0, row: 0 }, to: { col: 0, row: 99 }, total: Number.NaN }, { names }))
      .toContain('position 100 of 0')
  })

  it('returns an empty string for an unknown move type', () => {
    expect(boardAnnounce({ ...moved, type: 'teleport' } as never, { names })).toBe('')
  })
})

describe('boardColumnName and boardLanguage', () => {
  it('names a column from the list, or numbers it', () => {
    expect(boardColumnName(['Backlog', 'Doing'], 1)).toBe('Doing')
    expect(boardColumnName(['Backlog', 'Doing'], 5)).toBe('Column 6')
    expect(boardColumnName(undefined, 0, 'ar')).toBe('العمود ١')
    expect(boardColumnName([], 0)).toBe('Column 1')
    expect(boardColumnName([''], 0)).toBe('Column 1')
    expect(boardColumnName(['Backlog'], Number.NaN)).toBe('Column 1')
  })

  it('reads the language from the locale tag', () => {
    expect(boardLanguage('ar')).toBe('ar')
    expect(boardLanguage('ar-EG')).toBe('ar')
    expect(boardLanguage(' AR_EG ')).toBe('ar')
    expect(boardLanguage('en')).toBe('en')
    expect(boardLanguage('arabic')).toBe('en')
    expect(boardLanguage(undefined)).toBe('en')
  })
})
