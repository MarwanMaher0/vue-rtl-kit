import { describe, expect, it } from 'vitest'
import { separatorAria, snapSize, splitKeyboard, splitSize } from '../src/splitter'
import type { SplitOrientation } from '../src/splitter'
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

describe('splitSize', () => {
  it('grows the start pane with the physical drag direction in LTR', () => {
    expect(splitSize({ size: 200, delta: 30 })).toBe(230)
    expect(splitSize({ size: 200, delta: -30 })).toBe(170)
    expect(splitSize({ size: 200, delta: 30, dir: 'ltr' })).toBe(230)
  })

  it('mirrors the drag in RTL: dragging left grows the start pane', () => {
    expect(splitSize({ size: 200, delta: -30, dir: 'rtl' })).toBe(230)
    expect(splitSize({ size: 200, delta: 30, dir: 'rtl' })).toBe(170)
  })

  it('ignores dir for vertical splits: down always grows the top pane', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(splitSize({ size: 200, delta: 25, dir, orientation: 'vertical' })).toBe(225)
      expect(splitSize({ size: 200, delta: -25, dir, orientation: 'vertical' })).toBe(175)
    }
  })

  it('clamps to min and max', () => {
    expect(splitSize({ size: 200, delta: -500, min: 100, max: 400 })).toBe(100)
    expect(splitSize({ size: 200, delta: 500, min: 100, max: 400 })).toBe(400)
    expect(splitSize({ size: 200, delta: -500 })).toBe(0)
    expect(splitSize({ size: 200, delta: 500, min: 100, max: 400, dir: 'rtl' })).toBe(100)
  })

  it('swaps min and max when min is above max', () => {
    expect(splitSize({ size: 250, delta: 500, min: 400, max: 100 })).toBe(400)
    expect(splitSize({ size: 250, delta: -500, min: 400, max: 100 })).toBe(100)
    expect(splitSize({ size: 250, delta: 10, min: 400, max: 100 })).toBe(260)
  })

  it('keeps the size for NaN size or delta', () => {
    expect(splitSize({ size: Number.NaN, delta: 30 })).toBeNaN()
    expect(splitSize({ size: 200, delta: Number.NaN })).toBe(200)
    expect(splitSize({ size: Number.NaN, delta: Number.NaN, dir: 'rtl' })).toBeNaN()
  })

  it('falls back to the default bounds when a bound is NaN', () => {
    expect(splitSize({ size: 200, delta: -500, min: Number.NaN })).toBe(0)
    expect(splitSize({ size: 200, delta: 500, max: Number.NaN })).toBe(700)
  })

  // Property: dragging by d and then by -d returns the original size, in
  // both directions and both orientations, whenever no clamp intervenes.
  it('round-trips a drag by d then -d in both directions (property)', () => {
    const random = mulberry32(0x5EED)
    for (const dir of ['ltr', 'rtl'] as const) {
      for (const orientation of ['horizontal', 'vertical'] as const) {
        for (let i = 0; i < 250; i++) {
          const size = 100 + random() * 800
          const delta = (random() - 0.5) * 200
          const options = { dir, orientation, min: 0, max: 1000 }
          const there = splitSize({ size, delta, ...options })
          const back = splitSize({ size: there, delta: -delta, ...options })
          expect({ dir, orientation, size, delta, back }).toEqual({ dir, orientation, size, delta, back: size })
        }
      }
    }
  })

  // Property: with unbounded room, the mirrored directions are exact opposites.
  it('mirrors LTR and RTL deltas as exact opposites (property)', () => {
    const random = mulberry32(0xB1D1)
    for (let i = 0; i < 250; i++) {
      const size = random() * 1000
      const delta = (random() - 0.5) * 400
      const ltr = splitSize({ size, delta, dir: 'ltr' })
      const rtl = splitSize({ size, delta: -delta, dir: 'rtl' })
      expect(rtl).toBe(ltr)
    }
  })
})

describe('splitKeyboard', () => {
  const base = { size: 200, min: 0, max: 1000 }

  it('moves horizontal arrows along the inline direction', () => {
    expect(splitKeyboard('ArrowRight', { ...base, dir: 'ltr' })).toBe(216)
    expect(splitKeyboard('ArrowLeft', { ...base, dir: 'ltr' })).toBe(184)
    expect(splitKeyboard('ArrowRight', { ...base, dir: 'rtl' })).toBe(184)
    expect(splitKeyboard('ArrowLeft', { ...base, dir: 'rtl' })).toBe(216)
  })

  it('ignores vertical arrows for horizontal splits and horizontal arrows for vertical splits', () => {
    expect(splitKeyboard('ArrowUp', base)).toBeNull()
    expect(splitKeyboard('ArrowDown', base)).toBeNull()
    expect(splitKeyboard('ArrowLeft', { ...base, orientation: 'vertical' })).toBeNull()
    expect(splitKeyboard('ArrowRight', { ...base, orientation: 'vertical' })).toBeNull()
  })

  it('moves vertical arrows physically, ignoring dir', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(splitKeyboard('ArrowDown', { ...base, dir, orientation: 'vertical' })).toBe(216)
      expect(splitKeyboard('ArrowUp', { ...base, dir, orientation: 'vertical' })).toBe(184)
    }
  })

  it('honours custom step and bigStep', () => {
    expect(splitKeyboard('ArrowRight', { ...base, step: 10 })).toBe(210)
    expect(splitKeyboard('PageDown', { ...base, bigStep: 50 })).toBe(250)
    expect(splitKeyboard('PageUp', { ...base, bigStep: 50 })).toBe(150)
  })

  it('uses bigStep for PageUp/PageDown, unmirrored in both directions', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(splitKeyboard('PageDown', { ...base, dir })).toBe(264)
      expect(splitKeyboard('PageUp', { ...base, dir })).toBe(136)
      expect(splitKeyboard('PageDown', { ...base, dir, orientation: 'vertical' })).toBe(264)
      expect(splitKeyboard('PageUp', { ...base, dir, orientation: 'vertical' })).toBe(136)
    }
  })

  it('jumps to min and max with Home and End', () => {
    expect(splitKeyboard('Home', { ...base, min: 100 })).toBe(100)
    expect(splitKeyboard('End', { ...base, max: 400 })).toBe(400)
    expect(splitKeyboard('Home', { ...base, min: 400, max: 100 })).toBe(100)
    expect(splitKeyboard('End', { ...base, min: 400, max: 100 })).toBe(400)
  })

  it('returns null for End when max is not finite', () => {
    expect(splitKeyboard('End', { size: 200 })).toBeNull()
    expect(splitKeyboard('End', { size: 200, max: Number.NaN })).toBeNull()
  })

  it('clamps arrow and page moves to the bounds', () => {
    expect(splitKeyboard('ArrowLeft', { size: 110, min: 100, max: 400 })).toBe(100)
    expect(splitKeyboard('PageDown', { size: 380, min: 100, max: 400 })).toBe(400)
    expect(splitKeyboard('ArrowRight', { size: 110, min: 400, max: 100 })).toBe(126)
  })

  it('toggles collapse with Enter when collapsedSize is given', () => {
    const options = { size: 300, min: 100, max: 500, collapsedSize: 0 }
    expect(splitKeyboard('Enter', options)).toBe(0)
    expect(splitKeyboard('Enter', { ...options, size: 0 })).toBe(100)
    // Collapsing may go below min; expanding from a collapsed min uses max.
    expect(splitKeyboard('Enter', { ...options, min: 0, size: 300 })).toBe(0)
    expect(splitKeyboard('Enter', { ...options, min: 0, size: 0 })).toBe(500)
    expect(splitKeyboard('Enter', { ...options, min: 0, max: Infinity, size: 0 })).toBeNull()
  })

  it('does not handle Enter without collapsedSize, or unknown keys', () => {
    expect(splitKeyboard('Enter', base)).toBeNull()
    expect(splitKeyboard('Enter', { ...base, collapsedSize: Number.NaN })).toBeNull()
    expect(splitKeyboard('Escape', base)).toBeNull()
    expect(splitKeyboard('a', base)).toBeNull()
    expect(splitKeyboard('Tab', base)).toBeNull()
    expect(splitKeyboard(' ', base)).toBeNull()
  })

  it('keeps a NaN size for arrow moves', () => {
    expect(splitKeyboard('ArrowRight', { ...base, size: Number.NaN })).toBeNaN()
  })
})

describe('snapSize', () => {
  it('snaps to a point within the threshold', () => {
    expect(snapSize(296, [300])).toBe(300)
    expect(snapSize(304, [300])).toBe(300)
    expect(snapSize(308, [300])).toBe(300)
    expect(snapSize(300, [300])).toBe(300)
  })

  it('leaves the size alone outside the threshold', () => {
    expect(snapSize(309, [300])).toBe(309)
    expect(snapSize(291, [300])).toBe(291)
    expect(snapSize(250, [])).toBe(250)
  })

  it('picks the nearest point and keeps the earlier one on ties', () => {
    expect(snapSize(297, [290, 300])).toBe(300)
    expect(snapSize(293, [290, 300])).toBe(290)
    expect(snapSize(295, [290, 300])).toBe(290)
    expect(snapSize(295, [300, 290])).toBe(300)
  })

  it('honours a custom threshold, including zero', () => {
    expect(snapSize(290, [300], 10)).toBe(300)
    expect(snapSize(289, [300], 10)).toBe(289)
    expect(snapSize(300, [300], 0)).toBe(300)
    expect(snapSize(301, [300], 0)).toBe(301)
    expect(snapSize(301, [300], -5)).toBe(301)
    expect(snapSize(301, [300], Number.NaN)).toBe(301)
  })

  it('skips non-finite points and keeps a NaN size', () => {
    expect(snapSize(297, [Number.NaN, Infinity, 300])).toBe(300)
    expect(snapSize(Number.NaN, [300])).toBeNaN()
  })
})

describe('separatorAria', () => {
  it('returns the full separator attribute set', () => {
    expect(separatorAria(300, { min: 100, max: 500, orientation: 'horizontal', label: 'Sidebar' })).toEqual({
      'role': 'separator',
      'aria-valuenow': 300,
      'aria-valuemin': 100,
      'aria-valuemax': 500,
      'aria-orientation': 'horizontal',
      'aria-label': 'Sidebar',
    })
  })

  it('defaults to horizontal, min 0 and no label, and omits an infinite valuemax', () => {
    expect(separatorAria(200)).toEqual({
      'role': 'separator',
      'aria-valuenow': 200,
      'aria-valuemin': 0,
      'aria-orientation': 'horizontal',
    })
  })

  it('reports the vertical axis', () => {
    expect(separatorAria(120, { orientation: 'vertical' })['aria-orientation']).toBe('vertical')
  })

  it('clamps valuenow and swaps reversed bounds', () => {
    expect(separatorAria(900, { min: 100, max: 500 })['aria-valuenow']).toBe(500)
    expect(separatorAria(50, { min: 100, max: 500 })['aria-valuenow']).toBe(100)
    const reversed = separatorAria(250, { min: 500, max: 100 })
    expect(reversed['aria-valuemin']).toBe(100)
    expect(reversed['aria-valuemax']).toBe(500)
  })

  it('omits valuenow for a NaN size', () => {
    expect(separatorAria(Number.NaN, { min: 0, max: 100 })).toEqual({
      'role': 'separator',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
      'aria-orientation': 'horizontal',
    })
  })
})

// Keep the orientation/direction unions honest at runtime too.
describe('splitter types at runtime', () => {
  it('accepts every direction and orientation combination', () => {
    const dirs: Direction[] = ['ltr', 'rtl']
    const orientations: SplitOrientation[] = ['horizontal', 'vertical']
    for (const dir of dirs) {
      for (const orientation of orientations) {
        expect(Number.isFinite(splitSize({ size: 100, delta: 10, dir, orientation }))).toBe(true)
      }
    }
  })
})
