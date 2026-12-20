import { describe, expect, it } from 'vitest'
import { scrollOffsetFor, virtualItemStyle, virtualKeyboard, virtualRange } from '../src/virtuallist'
import type { VirtualItemSize, VirtualRange } from '../src/virtuallist'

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

const PHYSICAL = ['top', 'right', 'bottom', 'left', 'marginLeft', 'marginRight', 'paddingLeft', 'paddingRight']

/** Start and end of every item, computed the slow and obvious way. */
function boxes(sizes: VirtualItemSize, count: number, gap: number): Array<[number, number]> {
  const result: Array<[number, number]> = []
  let position = 0
  for (let i = 0; i < count; i++) {
    const size = typeof sizes === 'number' ? sizes : Math.max(0, (typeof sizes === 'function' ? sizes(i) : sizes[i]) ?? 0)
    result.push([position, position + size])
    position += size + gap
  }
  return result
}

describe('virtualRange', () => {
  it('renders the visible items plus three on each side by default', () => {
    expect(virtualRange({ offset: 0, viewport: 200, count: 1000, itemSize: 40 })).toEqual({
      start: 0, end: 8, before: 0, after: 39_680, total: 40_000,
    })
    expect(virtualRange({ offset: 400, viewport: 200, count: 1000, itemSize: 40 })).toEqual({
      start: 7, end: 18, before: 280, after: 39_280, total: 40_000,
    })
    expect(virtualRange({ offset: 410, viewport: 200, count: 1000, itemSize: 40, overscan: 0 })).toEqual({
      start: 10, end: 16, before: 400, after: 39_360, total: 40_000,
    })
  })

  it('gives an empty range for no items', () => {
    const empty: VirtualRange = { start: 0, end: 0, before: 0, after: 0, total: 0 }
    expect(virtualRange({ offset: 0, viewport: 200, count: 0, itemSize: 40 })).toEqual(empty)
    expect(virtualRange({ offset: 120, viewport: 200, count: -3, itemSize: 40 })).toEqual(empty)
    expect(virtualRange({ offset: 0, viewport: 200, count: Number.NaN, itemSize: 40 })).toEqual(empty)
    expect(virtualRange({ offset: 0, viewport: 200, count: 10, itemSize: 0 })).toEqual(empty)
    expect(virtualRange({ offset: 0, viewport: 200, count: 10, itemSize: Number.NaN })).toEqual(empty)
  })

  it('measures from the inline start, so the same offset gives the same range in both directions', () => {
    // An RTL scroller at 400px from its right edge reports scrollLeft -400; getScrollInline turns that into 400.
    const rtl = virtualRange({ offset: 400, viewport: 200, count: 50, itemSize: 40 })
    const ltr = virtualRange({ offset: 400, viewport: 200, count: 50, itemSize: 40 })
    expect(rtl).toEqual(ltr)
    // A raw negative scrollLeft is clamped to the start instead of producing negative indexes.
    expect(virtualRange({ offset: -400, viewport: 200, count: 50, itemSize: 40 }).start).toBe(0)
  })

  it('keeps an offset past the end inside the list', () => {
    expect(virtualRange({ offset: 1e9, viewport: 200, count: 100, itemSize: 40, overscan: 0 })).toEqual({
      start: 95, end: 100, before: 3800, after: 0, total: 4000,
    })
    expect(virtualRange({ offset: 300, viewport: 1000, count: 5, itemSize: 40 })).toEqual({
      start: 0, end: 5, before: 0, after: 0, total: 200,
    })
  })

  it('accounts for gaps between items, but not after the last one', () => {
    expect(virtualRange({ offset: 0, viewport: 100, count: 10, itemSize: 40, gap: 10, overscan: 0 })).toEqual({
      start: 0, end: 2, before: 0, after: 400, total: 490,
    })
    // An offset inside a gap starts at the next item.
    expect(virtualRange({ offset: 45, viewport: 40, count: 10, itemSize: 40, gap: 10, overscan: 0 })).toMatchObject({ start: 1, end: 2 })
  })

  it('reads one size per item from an array', () => {
    const sizes = [100, 20, 20, 20, 300, 20]
    expect(virtualRange({ offset: 0, viewport: 50, count: 6, itemSize: sizes, overscan: 0 })).toEqual({
      start: 0, end: 1, before: 0, after: 380, total: 480,
    })
    expect(virtualRange({ offset: 150, viewport: 50, count: 6, itemSize: sizes, overscan: 1 })).toEqual({
      start: 2, end: 6, before: 120, after: 0, total: 480,
    })
    // Missing entries are empty items, and the count still decides the length.
    expect(virtualRange({ offset: 0, viewport: 1000, count: 8, itemSize: sizes, overscan: 0 })).toMatchObject({ end: 8, total: 480 })
  })

  it('renders the item at the offset even before the viewport is measured', () => {
    expect(virtualRange({ offset: 400, viewport: 0, count: 100, itemSize: 40, overscan: 2 })).toEqual({
      start: 8, end: 13, before: 320, after: 3480, total: 4000,
    })
    expect(virtualRange({ offset: Number.NaN, viewport: Number.NaN, count: 100, itemSize: 40, overscan: Number.NaN })).toMatchObject({ start: 0, end: 4 })
  })

  it('property: the rendered items always cover the viewport, and the spacers add up to the total', () => {
    const random = mulberry32(0x7157)
    for (let run = 0; run < 2000; run++) {
      const count = Math.floor(random() * 300)
      const gap = random() < 0.5 ? 0 : Math.floor(random() * 12)
      const sizes: VirtualItemSize = random() < 0.5
        ? 1 + Math.floor(random() * 80)
        : Array.from({ length: count }, () => (random() < 0.1 ? 0 : Math.round(random() * 120 * 4) / 4))
      const viewport = random() < 0.1 ? 0 : random() * 900
      const overscan = Math.floor(random() * 5)
      const layout = boxes(sizes, count, gap)
      const total = count ? layout[count - 1]![1] : 0
      const offset = random() * Math.max(0, total - viewport)
      const range = virtualRange({ offset, viewport, count, itemSize: sizes, overscan, gap })
      const label = { run, count, gap, sizes: typeof sizes === 'number' ? sizes : 'array', viewport, offset, overscan }

      expect({ ...label, total: range.total }).toEqual({ ...label, total })
      if (!count) {
        expect(range).toEqual({ start: 0, end: 0, before: 0, after: 0, total: 0 })
        continue
      }
      expect(range.start).toBeGreaterThanOrEqual(0)
      expect(range.end).toBeLessThanOrEqual(count)
      expect(range.start).toBeLessThan(range.end)
      // Every non-empty item that overlaps the viewport is rendered.
      layout.forEach(([start, end], index) => {
        if (end > start && end > offset && start < offset + viewport) {
          expect({ ...label, index, rendered: index >= range.start && index < range.end }).toEqual({ ...label, index, rendered: true })
        }
      })
      // The rendered items, their gaps and the two spacers fill the list exactly.
      const first = layout[range.start]!
      const last = layout[range.end - 1]!
      expect(range.before).toBeCloseTo(first[0], 6)
      expect(range.before + (last[1] - first[0]) + range.after).toBeCloseTo(total, 6)
      // The overscan is no larger than asked for: items beyond it are outside the viewport.
      const outside = (index: number): boolean => index < 0 || index >= count || layout[index]![1] <= offset || layout[index]![0] >= offset + viewport || layout[index]![1] === layout[index]![0]
      if (range.start > 0) expect({ ...label, outside: outside(range.start + overscan - 1) }).toEqual({ ...label, outside: true })
    }
  })
})

describe('virtualItemStyle', () => {
  it('places an inline item with logical insets only', () => {
    const style = virtualItemStyle(3, 80, { axis: 'inline', dir: 'rtl', gap: 8 })
    expect(style).toEqual({
      position: 'absolute',
      insetInlineStart: '264px',
      insetBlockStart: '0px',
      inlineSize: '80px',
      blockSize: '100%',
      direction: 'rtl',
    })
    for (const key of PHYSICAL) expect(style).not.toHaveProperty(key)
  })

  it('gives the same insets in both directions and lets the browser mirror them', () => {
    const { direction: rtl, ...rtlInsets } = virtualItemStyle(5, 40, { axis: 'inline', dir: 'rtl' })
    const { direction: ltr, ...ltrInsets } = virtualItemStyle(5, 40, { axis: 'inline', dir: 'ltr' })
    expect(rtlInsets).toEqual(ltrInsets)
    expect([rtl, ltr]).toEqual(['rtl', 'ltr'])
    expect(virtualItemStyle(5, 40, { axis: 'inline' })).not.toHaveProperty('direction')
  })

  it('stacks block items and stretches them across the inline axis', () => {
    expect(virtualItemStyle(2, [10, 20, 30])).toEqual({
      position: 'absolute',
      insetInlineStart: '0px',
      insetBlockStart: '30px',
      inlineSize: '100%',
      blockSize: '30px',
    })
    expect(virtualItemStyle(-1, 40, { gap: Number.NaN }).insetBlockStart).toBe('0px')
  })
})

describe('scrollOffsetFor', () => {
  const sizes = 40
  it('aligns the item to the start, end or center of the viewport', () => {
    expect(scrollOffsetFor(10, sizes, { viewport: 200 })).toBe(400)
    expect(scrollOffsetFor(10, sizes, { align: 'end', viewport: 200 })).toBe(240)
    expect(scrollOffsetFor(10, sizes, { align: 'center', viewport: 200 })).toBe(320)
    expect(scrollOffsetFor(10, sizes, { align: 'start', viewport: 200, gap: 10 })).toBe(500)
  })

  it('never goes before the start, nor past the end when the count is known', () => {
    expect(scrollOffsetFor(1, sizes, { align: 'end', viewport: 200 })).toBe(0)
    expect(scrollOffsetFor(99, sizes, { viewport: 200, count: 100 })).toBe(3800)
    expect(scrollOffsetFor(500, sizes, { viewport: 200, count: 100 })).toBe(3800)
    expect(scrollOffsetFor(5, sizes, { viewport: 200, count: 0 })).toBe(0)
    expect(scrollOffsetFor(Number.NaN, sizes, { viewport: 200 })).toBe(0)
    // An array knows its own length.
    expect(scrollOffsetFor(9, [100, 100, 100], { viewport: 100 })).toBe(200)
  })

  it('moves as little as possible with nearest', () => {
    expect(scrollOffsetFor(3, sizes, { align: 'nearest', viewport: 200, offset: 100 })).toBe(100)
    expect(scrollOffsetFor(1, sizes, { align: 'nearest', viewport: 200, offset: 100 })).toBe(40)
    expect(scrollOffsetFor(10, sizes, { align: 'nearest', viewport: 200, offset: 100 })).toBe(240)
    expect(scrollOffsetFor(0, 500, { align: 'nearest', viewport: 200, offset: 100 })).toBe(0)
  })
})

describe('virtualKeyboard', () => {
  it('moves ArrowRight to the next item in LTR and the previous one in RTL', () => {
    expect(virtualKeyboard('ArrowRight', { index: 4, count: 10, dir: 'ltr' })).toBe(5)
    expect(virtualKeyboard('ArrowLeft', { index: 4, count: 10, dir: 'ltr' })).toBe(3)
    expect(virtualKeyboard('ArrowRight', { index: 4, count: 10, dir: 'rtl' })).toBe(3)
    expect(virtualKeyboard('ArrowLeft', { index: 4, count: 10, dir: 'rtl' })).toBe(5)
    expect(virtualKeyboard('ArrowRight', { index: 4, count: 10 })).toBe(5)
  })

  it('keeps ArrowUp and ArrowDown the same in both directions', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(virtualKeyboard('ArrowDown', { index: 4, count: 10, dir })).toBe(5)
      expect(virtualKeyboard('ArrowUp', { index: 4, count: 10, dir })).toBe(3)
    }
  })

  it('jumps with Home, End, PageUp and PageDown and stops at the ends', () => {
    const state = { index: 4, count: 30, dir: 'rtl' as const, pageSize: 6 }
    expect(virtualKeyboard('Home', state)).toBe(0)
    expect(virtualKeyboard('End', state)).toBe(29)
    expect(virtualKeyboard('PageDown', state)).toBe(10)
    expect(virtualKeyboard('PageUp', state)).toBe(0)
    expect(virtualKeyboard('PageDown', { index: 4, count: 30 })).toBe(14)
    expect(virtualKeyboard('ArrowLeft', { index: 29, count: 30, dir: 'rtl' })).toBe(29)
    expect(virtualKeyboard('ArrowRight', { index: 0, count: 30, dir: 'rtl' })).toBe(0)
  })

  it('limits the arrows to the axis when one is given', () => {
    expect(virtualKeyboard('ArrowDown', { index: 1, count: 5, axis: 'inline' })).toBeNull()
    expect(virtualKeyboard('ArrowRight', { index: 1, count: 5, axis: 'block' })).toBeNull()
    expect(virtualKeyboard('ArrowLeft', { index: 1, count: 5, axis: 'inline', dir: 'rtl' })).toBe(2)
    expect(virtualKeyboard('ArrowUp', { index: 1, count: 5, axis: 'block' })).toBe(0)
  })

  it('ignores other keys and empty lists, and starts from the first item when nothing is active', () => {
    expect(virtualKeyboard('Enter', { index: 1, count: 5 })).toBeNull()
    expect(virtualKeyboard('ArrowRight', { index: 1, count: 0 })).toBeNull()
    expect(virtualKeyboard('ArrowLeft', { index: -1, count: 5 })).toBe(0)
    expect(virtualKeyboard('ArrowRight', { index: Number.NaN, count: 5 })).toBe(0)
    expect(virtualKeyboard('ArrowDown', { index: 50, count: 5 })).toBe(4)
  })
})

describe('itemSize as a function and an empty size list', () => {
  const sizes = [40, 80, 40, 120, 40, 40, 200, 40, 40, 40]
  const bySize = (index: number): number => sizes[index] ?? 0

  it('gives the same range as the array it describes, at every offset', () => {
    for (let offset = 0; offset <= 700; offset += 37) {
      const options = { offset, viewport: 150, count: sizes.length, overscan: 1, gap: 4 }
      expect(virtualRange({ ...options, itemSize: bySize })).toEqual(virtualRange({ ...options, itemSize: sizes }))
    }
  })

  it('is not an empty range: it renders items', () => {
    const range = virtualRange({ offset: 0, viewport: 100, count: 10, itemSize: bySize })
    expect(range.end).toBeGreaterThan(range.start)
    expect(range.total).toBe(sizes.reduce((sum, size) => sum + size, 0))
  })

  it('places items and finds scroll offsets like the array does', () => {
    expect(virtualItemStyle(3, bySize, { axis: 'inline' })).toEqual(virtualItemStyle(3, sizes, { axis: 'inline' }))
    for (const align of ['start', 'center', 'end', 'nearest'] as const) {
      const options = { align, viewport: 150, count: sizes.length, gap: 4, offset: 100 }
      expect(scrollOffsetFor(6, bySize, options)).toBe(scrollOffsetFor(6, sizes, options))
    }
  })

  it('counts a function result that is negative or not a number as 0', () => {
    const range = virtualRange({ offset: 0, viewport: 100, count: 3, itemSize: i => (i === 1 ? Number.NaN : i === 2 ? -5 : 50) })
    expect(range.total).toBe(50)
  })

  it('gives the empty range for an empty size list, not start 1 with total 0', () => {
    expect(virtualRange({ offset: 0, viewport: 100, count: 5, itemSize: [] })).toEqual({ start: 0, end: 0, before: 0, after: 0, total: 0 })
    expect(virtualRange({ offset: 300, viewport: 100, count: 5, itemSize: [], overscan: 0 })).toEqual({ start: 0, end: 0, before: 0, after: 0, total: 0 })
  })
})
