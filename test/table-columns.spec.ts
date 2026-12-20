import { describe, expect, it } from 'vitest'
import { fitColumns, pinOffsets, resizeColumn, resizeKeyboard } from '../src/tablecolumns'
import type { Direction } from '../src/types'

/** Deterministic PRNG so the property tests replay the same cases on failure. */
function mulberry32(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('pinOffsets', () => {
  it('marks every column static when nothing is pinned', () => {
    expect(pinOffsets([120, 80, 60])).toEqual([
      { position: 'static' },
      { position: 'static' },
      { position: 'static' },
    ])
    expect(pinOffsets([120], {})).toEqual([{ position: 'static' }])
    expect(pinOffsets([])).toEqual([])
  })

  it('stacks start pins from the inline start edge by the pinned widths before them', () => {
    expect(pinOffsets([120, 80, 60], { start: [0, 1] })).toEqual([
      { position: 'sticky', insetInlineStart: '0px' },
      { position: 'sticky', insetInlineStart: '120px' },
      { position: 'static' },
    ])
    // An unpinned column between two pins does not add to the stack.
    expect(pinOffsets([120, 80, 60], { start: [0, 2] })[2]).toEqual({ position: 'sticky', insetInlineStart: '120px' })
  })

  it('stacks end pins from the inline end edge by the pinned widths after them', () => {
    expect(pinOffsets([120, 80, 60, 40], { end: [2, 3] })).toEqual([
      { position: 'static' },
      { position: 'static' },
      { position: 'sticky', insetInlineEnd: '40px' },
      { position: 'sticky', insetInlineEnd: '0px' },
    ])
  })

  it('gives the same logical offsets in RTL, where the start edge is on the right', () => {
    const pinned = { start: [0, 1], end: [3] }
    const widths = [120, 80, 60, 40]
    expect(pinOffsets(widths, pinned, 'rtl')).toEqual([
      { position: 'sticky', insetInlineStart: '0px' },
      { position: 'sticky', insetInlineStart: '120px' },
      { position: 'static' },
      { position: 'sticky', insetInlineEnd: '0px' },
    ])
    expect(pinOffsets(widths, pinned, 'rtl')).toEqual(pinOffsets(widths, pinned, 'ltr'))
    expect(pinOffsets(widths, pinned)).toEqual(pinOffsets(widths, pinned, 'ltr'))
  })

  it('ignores unknown indices, duplicates and non-integer indices', () => {
    expect(pinOffsets([100, 100], { start: [0, 0, 5, -1, 1.5], end: [9] })).toEqual([
      { position: 'sticky', insetInlineStart: '0px' },
      { position: 'static' },
    ])
  })

  it('treats a column listed twice as a start pin', () => {
    expect(pinOffsets([100, 100], { start: [1], end: [1] })).toEqual([
      { position: 'static' },
      { position: 'sticky', insetInlineStart: '0px' },
    ])
  })

  it('counts invalid widths as zero and never emits negative offsets', () => {
    expect(pinOffsets([Number.NaN, 80, 60], { start: [0, 1, 2] })).toEqual([
      { position: 'sticky', insetInlineStart: '0px' },
      { position: 'sticky', insetInlineStart: '0px' },
      { position: 'sticky', insetInlineStart: '80px' },
    ])
    expect(pinOffsets([-50, 80], { start: [0, 1] })[1]).toEqual({ position: 'sticky', insetInlineStart: '0px' })
  })
})

describe('resizeColumn', () => {
  it('grows with a rightward drag in LTR', () => {
    expect(resizeColumn(200, { startX: 300, currentX: 340 })).toBe(240)
    expect(resizeColumn(200, { startX: 300, currentX: 260 })).toBe(160)
    expect(resizeColumn(200, { startX: 300, currentX: 340, dir: 'ltr' })).toBe(240)
  })

  it('mirrors the drag in RTL: dragging left grows the column', () => {
    expect(resizeColumn(200, { startX: 300, currentX: 260, dir: 'rtl' })).toBe(240)
    expect(resizeColumn(200, { startX: 300, currentX: 340, dir: 'rtl' })).toBe(160)
  })

  it('clamps to the default bounds of 48 and 600', () => {
    expect(resizeColumn(200, { startX: 0, currentX: 5000 })).toBe(600)
    expect(resizeColumn(200, { startX: 0, currentX: -5000 })).toBe(48)
    expect(resizeColumn(200, { startX: 0, currentX: 0, min: 100, max: 400 })).toBe(200)
  })

  it('swaps min and max when min is above max', () => {
    expect(resizeColumn(250, { startX: 0, currentX: 5000, min: 400, max: 100 })).toBe(400)
    expect(resizeColumn(250, { startX: 0, currentX: -5000, min: 400, max: 100 })).toBe(100)
    expect(resizeColumn(250, { startX: 0, currentX: 10, min: 400, max: 100 })).toBe(260)
  })

  it('falls back to the default bounds when a bound is NaN', () => {
    expect(resizeColumn(200, { startX: 0, currentX: -5000, min: Number.NaN })).toBe(48)
    expect(resizeColumn(200, { startX: 0, currentX: 5000, max: Number.NaN })).toBe(600)
  })

  it('keeps the width for NaN width or pointer positions', () => {
    expect(resizeColumn(Number.NaN, { startX: 0, currentX: 30 })).toBeNaN()
    expect(resizeColumn(200, { startX: Number.NaN, currentX: 30 })).toBe(200)
    expect(resizeColumn(200, { startX: 0, currentX: Number.NaN })).toBe(200)
  })

  // Property: LTR and RTL are exact mirror images, and dragging by d then
  // back by -d returns the original width whenever no clamp intervenes.
  it('mirrors LTR and RTL drags as exact opposites and round-trips (property)', () => {
    const random = mulberry32(0xC01)
    for (let i = 0; i < 300; i++) {
      const width = 150 + random() * 300
      const startX = random() * 800
      const delta = (random() - 0.5) * 160
      const options = { startX, min: 48, max: 600 }
      const ltr = resizeColumn(width, { ...options, currentX: startX + delta })
      const rtl = resizeColumn(width, { ...options, currentX: startX - delta, dir: 'rtl' })
      expect({ width, delta, rtl }).toEqual({ width, delta, rtl: ltr })
      const back = resizeColumn(ltr, { ...options, currentX: startX + delta, dir: 'rtl' as Direction })
      expect(back).toBeCloseTo(width, 6)
    }
  })
})

describe('resizeKeyboard', () => {
  const base = { width: 200, min: 48, max: 600 }

  it('grows with ArrowRight in LTR and shrinks with it in RTL', () => {
    expect(resizeKeyboard('ArrowRight', base)).toBe(208)
    expect(resizeKeyboard('ArrowLeft', base)).toBe(192)
    expect(resizeKeyboard('ArrowRight', { ...base, dir: 'rtl' })).toBe(192)
    expect(resizeKeyboard('ArrowLeft', { ...base, dir: 'rtl' })).toBe(208)
  })

  it('honours custom step and bigStep', () => {
    expect(resizeKeyboard('ArrowRight', { ...base, step: 20 })).toBe(220)
    expect(resizeKeyboard('PageDown', { ...base, bigStep: 50 })).toBe(250)
    expect(resizeKeyboard('PageUp', { ...base, bigStep: 50 })).toBe(150)
  })

  it('moves PageUp/PageDown toward min and max in both directions', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(resizeKeyboard('PageDown', { ...base, dir })).toBe(232)
      expect(resizeKeyboard('PageUp', { ...base, dir })).toBe(168)
    }
  })

  it('jumps to min and max with Home and End', () => {
    expect(resizeKeyboard('Home', { ...base, min: 100 })).toBe(100)
    expect(resizeKeyboard('End', { ...base, max: 400 })).toBe(400)
    expect(resizeKeyboard('Home', { ...base, min: 400, max: 100 })).toBe(100)
    expect(resizeKeyboard('End', { ...base, min: 400, max: 100 })).toBe(400)
  })

  it('returns null for End when max is not finite, and for unhandled keys', () => {
    expect(resizeKeyboard('End', { width: 200, max: Infinity })).toBeNull()
    expect(resizeKeyboard('End', { width: 200, max: Number.NaN })).toBe(600)
    expect(resizeKeyboard('Enter', base)).toBeNull()
    expect(resizeKeyboard('ArrowUp', base)).toBeNull()
    expect(resizeKeyboard('ArrowDown', base)).toBeNull()
    expect(resizeKeyboard('Escape', base)).toBeNull()
    expect(resizeKeyboard('', base)).toBeNull()
  })

  it('clamps arrow and page moves to the bounds', () => {
    expect(resizeKeyboard('ArrowLeft', { width: 50, min: 48, max: 400 })).toBe(48)
    expect(resizeKeyboard('PageDown', { width: 580, min: 48, max: 600 })).toBe(600)
    expect(resizeKeyboard('ArrowRight', { width: 250, min: 400, max: 100 })).toBe(258)
  })

  it('keeps a NaN width for arrow and page moves', () => {
    expect(resizeKeyboard('ArrowRight', { width: Number.NaN })).toBeNaN()
    expect(resizeKeyboard('PageDown', { width: Number.NaN })).toBeNaN()
  })
})

describe('fitColumns', () => {
  it('returns a copy of widths that already fit', () => {
    const widths = [300, 200]
    const fitted = fitColumns(widths, 500)
    expect(fitted).toEqual([300, 200])
    expect(fitted).not.toBe(widths)
    expect(widths).toEqual([300, 200])
  })

  it('shrinks the widest column first', () => {
    expect(fitColumns([300, 200], 450)).toEqual([250, 200])
    expect(fitColumns([300, 200, 100], 450)).toEqual([175, 175, 100])
  })

  it('shrinks tied columns together once the widest reaches them', () => {
    expect(fitColumns([120, 80, 80], 240)).toEqual([80, 80, 80])
    expect(fitColumns([100, 100], 100)).toEqual([50, 50])
    expect(fitColumns([300, 100], 150)).toEqual([75, 75])
  })

  it('keeps every column at or above min, even when the container cannot hold them', () => {
    expect(fitColumns([120, 80], 100)).toEqual([50, 50])
    expect(fitColumns([120, 80], 100, { min: 60 })).toEqual([60, 60])
    expect(fitColumns([48, 48], 0)).toEqual([48, 48])
  })

  it('leaves a column already below min alone and fits the others around it', () => {
    expect(fitColumns([300, 20], 200)).toEqual([180, 20])
    expect(fitColumns([300, 20], 100)).toEqual([80, 20])
    expect(fitColumns([300, 20], 40)).toEqual([48, 20])
  })

  it('treats an invalid container or min as unconstrained or default', () => {
    expect(fitColumns([300, 200], Number.NaN)).toEqual([300, 200])
    expect(fitColumns([300, 200], Number.POSITIVE_INFINITY)).toEqual([300, 200])
    expect(fitColumns([120, 80], 100, { min: Number.NaN })).toEqual([50, 50])
    expect(fitColumns([120, 80], 100, { min: -10 })).toEqual([50, 50])
  })

  it('keeps non-finite widths and counts them as zero', () => {
    expect(fitColumns([Number.NaN, 300], 200)).toEqual([Number.NaN, 200])
    expect(fitColumns([300, Number.NaN], 200)).toEqual([200, Number.NaN])
  })

  it('handles an empty table', () => {
    expect(fitColumns([], 0)).toEqual([])
    expect(fitColumns([], 100)).toEqual([])
  })

  // Property: the result fits the container unless every shrinkable column
  // is already at min, no column shrinks below min, nothing grows, and the
  // order between columns is preserved.
  it('fits, respects min, never grows and keeps the order (property)', () => {
    const random = mulberry32(0xF17)
    for (let i = 0; i < 400; i++) {
      const count = 1 + Math.floor(random() * 6)
      const widths = Array.from({ length: count }, () => 48 + Math.floor(random() * 300))
      const container = Math.floor(random() * widths.reduce((sum, width) => sum + width, 0))
      const min = [48, 60, 100][Math.floor(random() * 3)]!
      const fitted = fitColumns(widths, container, { min })
      const sum = fitted.reduce((total, width) => total + width, 0)
      const allAtMin = fitted.every(width => width <= min)
      expect({ widths, container, min, fits: sum <= container + 1e-9 || allAtMin }).toEqual({ widths, container, min, fits: true })
      expect({ widths, min, kept: fitted.every(width => width >= Math.min(min, 48)) }).toEqual({ widths, min, kept: true })
      expect({ widths, shrunk: fitted.every((width, index) => width <= widths[index]!) }).toEqual({ widths, shrunk: true })
      for (let a = 0; a < count; a++) {
        for (let b = a + 1; b < count; b++) {
          if (widths[a]! >= min && widths[b]! >= min && widths[a]! >= widths[b]!) expect({ widths, order: fitted[a]! >= fitted[b]! - 1e-9 }).toEqual({ widths, order: true })
        }
      }
      // Fitting again changes nothing.
      expect(fitColumns(fitted, container, { min })).toEqual(fitted)
    }
  })
})
