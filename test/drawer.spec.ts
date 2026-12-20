import { describe, expect, it } from 'vitest'
import {
  drawerEdgeZone,
  drawerGesture,
  drawerPlacement,
  focusTrapStep,
  scrollLockInfo,
} from '../src/drawer'
import type { DrawerSide } from '../src/drawer'

describe('drawerPlacement', () => {
  it('resolves start to right in RTL and left in LTR with logical insets', () => {
    expect(drawerPlacement('start', 'ltr')).toEqual({
      physical: 'left',
      insets: { insetBlock: '0', insetInline: '0 auto' },
      enterSign: -1,
    })
    expect(drawerPlacement('start', 'rtl')).toEqual({
      physical: 'right',
      insets: { insetBlock: '0', insetInline: '0 auto' },
      enterSign: 1,
    })
  })

  it('resolves end to left in RTL and right in LTR with logical insets', () => {
    expect(drawerPlacement('end', 'ltr')).toEqual({
      physical: 'right',
      insets: { insetBlock: '0', insetInline: 'auto 0' },
      enterSign: 1,
    })
    expect(drawerPlacement('end', 'rtl')).toEqual({
      physical: 'left',
      insets: { insetBlock: '0', insetInline: 'auto 0' },
      enterSign: -1,
    })
  })

  it('resolves top and bottom identically in LTR and RTL', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(drawerPlacement('top', dir)).toEqual({
        physical: 'top',
        insets: { insetBlock: '0 auto', insetInline: '0' },
        enterSign: -1,
      })
      expect(drawerPlacement('bottom', dir)).toEqual({
        physical: 'bottom',
        insets: { insetBlock: 'auto 0', insetInline: '0' },
        enterSign: 1,
      })
    }
  })

  it('defaults to start and ltr, and falls back to start for unknown sides', () => {
    expect(drawerPlacement()).toEqual(drawerPlacement('start', 'ltr'))
    expect(drawerPlacement('unknown' as DrawerSide, 'rtl')).toEqual(drawerPlacement('start', 'rtl'))
  })

  it('never emits physical inset keys', () => {
    for (const side of ['start', 'end', 'top', 'bottom'] as const) {
      for (const dir of ['ltr', 'rtl'] as const) {
        const keys = Object.keys(drawerPlacement(side, dir).insets)
        expect(keys).toEqual(['insetBlock', 'insetInline'])
      }
    }
  })
})

describe('drawerGesture', () => {
  it('closes a start drawer when dragged past threshold toward its physical edge', () => {
    // LTR start is left -> negative dx closes.
    expect(drawerGesture({ dx: -120, dy: 0, velocity: 0.1, size: 300, side: 'start', dir: 'ltr' })).toBe('close')
    expect(drawerGesture({ dx: -119, dy: 0, velocity: 0.1, size: 300, side: 'start', dir: 'ltr' })).toBe('stay')
    expect(drawerGesture({ dx: 200, dy: 0, velocity: 1.5, size: 300, side: 'start', dir: 'ltr' })).toBe('stay')

    // RTL start is right -> positive dx closes.
    expect(drawerGesture({ dx: 120, dy: 0, velocity: 0.1, size: 300, side: 'start', dir: 'rtl' })).toBe('close')
    expect(drawerGesture({ dx: 119, dy: 0, velocity: 0.1, size: 300, side: 'start', dir: 'rtl' })).toBe('stay')
    expect(drawerGesture({ dx: -200, dy: 0, velocity: 1.5, size: 300, side: 'start', dir: 'rtl' })).toBe('stay')
  })

  it('mirrors end drawers between LTR and RTL', () => {
    expect(drawerGesture({ dx: 150, dy: 0, velocity: 0, size: 300, side: 'end', dir: 'ltr' })).toBe('close')
    expect(drawerGesture({ dx: -150, dy: 0, velocity: 0, size: 300, side: 'end', dir: 'ltr' })).toBe('stay')
    expect(drawerGesture({ dx: -150, dy: 0, velocity: 0, size: 300, side: 'end', dir: 'rtl' })).toBe('close')
    expect(drawerGesture({ dx: 150, dy: 0, velocity: 0, size: 300, side: 'end', dir: 'rtl' })).toBe('stay')
  })

  it('handles top and bottom sheets along dy', () => {
    expect(drawerGesture({ dx: 0, dy: -120, velocity: 0, size: 300, side: 'top', dir: 'rtl' })).toBe('close')
    expect(drawerGesture({ dx: 0, dy: 120, velocity: 0, size: 300, side: 'top', dir: 'rtl' })).toBe('stay')
    expect(drawerGesture({ dx: 0, dy: 120, velocity: 0, size: 300, side: 'bottom', dir: 'rtl' })).toBe('close')
    expect(drawerGesture({ dx: 0, dy: -120, velocity: 0, size: 300, side: 'bottom', dir: 'rtl' })).toBe('stay')
  })

  it('closes on a fast flick toward the closing edge even below the distance threshold', () => {
    expect(drawerGesture({ dx: 20, dy: 0, velocity: 0.5, size: 300, side: 'start', dir: 'rtl' })).toBe('close')
    expect(drawerGesture({ dx: -20, dy: 0, velocity: -0.5, size: 300, side: 'start', dir: 'ltr' })).toBe('close')
    expect(drawerGesture({ dx: -20, dy: 0, velocity: -0.6, size: 300, side: 'start', dir: 'ltr' })).toBe('close')
    expect(drawerGesture({ dx: 20, dy: 0, velocity: 0.49, size: 300, side: 'start', dir: 'rtl' })).toBe('stay')
    // Zero displacement never closes even with high velocity.
    expect(drawerGesture({ dx: 0, dy: 0, velocity: 2, size: 300, side: 'start', dir: 'rtl' })).toBe('stay')
  })

  it('ignores predominantly perpendicular drags such as scrolling inside the panel', () => {
    expect(drawerGesture({ dx: 30, dy: 120, velocity: 1.2, size: 300, side: 'start', dir: 'rtl' })).toBe('stay')
    expect(drawerGesture({ dx: 120, dy: 30, velocity: 1.2, size: 300, side: 'bottom', dir: 'rtl' })).toBe('stay')
  })

  it('respects the sign of the release velocity: a flick back toward the open side stays open', () => {
    // LTR start drawer closes toward the left (negative dx, negative velocity).
    expect(drawerGesture({ dx: -20, dy: 0, velocity: 0.6, size: 300, side: 'start', dir: 'ltr' })).toBe('stay')
    expect(drawerGesture({ dx: -20, dy: 0, velocity: -0.6, size: 300, side: 'start', dir: 'ltr' })).toBe('close')
    // RTL start drawer closes toward the right.
    expect(drawerGesture({ dx: 20, dy: 0, velocity: -2, size: 300, side: 'start', dir: 'rtl' })).toBe('stay')
    expect(drawerGesture({ dx: 20, dy: 0, velocity: 2, size: 300, side: 'start', dir: 'rtl' })).toBe('close')
    // Vertical drawers: top closes upward, bottom closes downward.
    expect(drawerGesture({ dx: 0, dy: -20, velocity: 1, size: 300, side: 'top' })).toBe('stay')
    expect(drawerGesture({ dx: 0, dy: -20, velocity: -1, size: 300, side: 'top' })).toBe('close')
    expect(drawerGesture({ dx: 0, dy: 20, velocity: -1, size: 300, side: 'bottom' })).toBe('stay')
    expect(drawerGesture({ dx: 0, dy: 20, velocity: 1, size: 300, side: 'bottom' })).toBe('close')
  })

  it('honours a minVelocity of 0 and still falls back to 0.5 for negative or NaN values', () => {
    const input = { dx: 20, dy: 0, velocity: 0.1, size: 300, side: 'start', dir: 'rtl' } as const
    expect(drawerGesture(input, { minVelocity: 0 })).toBe('close')
    expect(drawerGesture(input)).toBe('stay')
    expect(drawerGesture(input, { minVelocity: -1 })).toBe('stay')
    expect(drawerGesture(input, { minVelocity: Number.NaN })).toBe('stay')
    expect(drawerGesture({ ...input, velocity: Number.NaN }, { minVelocity: 0 })).toBe('stay')
  })

  it('respects custom threshold and minVelocity options and handles invalid inputs safely', () => {
    expect(drawerGesture(
      { dx: 60, dy: 0, velocity: 0.2, size: 300, side: 'start', dir: 'rtl' },
      { threshold: 0.2, minVelocity: 0.8 },
    )).toBe('close')
    expect(drawerGesture(
      { dx: 60, dy: 0, velocity: 0.6, size: 300, side: 'start', dir: 'rtl' },
      { threshold: 0.5, minVelocity: 0.8 },
    )).toBe('stay')
    expect(drawerGesture(
      { dx: Number.NaN, dy: 0, velocity: 1, size: 300, side: 'start', dir: 'rtl' },
    )).toBe('stay')
    expect(drawerGesture(
      { dx: 150, dy: 0, velocity: 0.1, size: 0, side: 'start', dir: 'rtl' },
    )).toBe('stay')
    expect(drawerGesture(
      { dx: 150, dy: 0, velocity: 0.1, size: 300, side: 'start', dir: 'rtl' },
      { threshold: Number.NaN, minVelocity: Number.NaN },
    )).toBe('close')
  })

  it('is mirror-symmetric between LTR and RTL for horizontal drawers', () => {
    for (const side of ['start', 'end'] as const) {
      for (const dx of [-200, -120, -60, -15, 0, 15, 60, 120, 200]) {
        for (const velocity of [-1.0, -0.5, 0, 0.2, 0.5, 1.0]) {
          expect(drawerGesture({ dx, dy: 5, velocity, size: 300, side, dir: 'ltr' }))
            .toBe(drawerGesture({ dx: -dx, dy: 5, velocity: -velocity, size: 300, side, dir: 'rtl' }))
        }
      }
    }
  })
})

describe('drawerEdgeZone', () => {
  it('detects the left edge for start in LTR and the right edge for start in RTL', () => {
    expect(drawerEdgeZone(0, 400, 'start', 'ltr')).toBe(true)
    expect(drawerEdgeZone(24, 400, 'start', 'ltr')).toBe(true)
    expect(drawerEdgeZone(25, 400, 'start', 'ltr')).toBe(false)
    expect(drawerEdgeZone(390, 400, 'start', 'ltr')).toBe(false)

    expect(drawerEdgeZone(400, 400, 'start', 'rtl')).toBe(true)
    expect(drawerEdgeZone(376, 400, 'start', 'rtl')).toBe(true)
    expect(drawerEdgeZone(375, 400, 'start', 'rtl')).toBe(false)
    expect(drawerEdgeZone(10, 400, 'start', 'rtl')).toBe(false)
  })

  it('mirrors end drawers between LTR and RTL', () => {
    expect(drawerEdgeZone(380, 400, 'end', 'ltr')).toBe(true)
    expect(drawerEdgeZone(20, 400, 'end', 'ltr')).toBe(false)
    expect(drawerEdgeZone(20, 400, 'end', 'rtl')).toBe(true)
    expect(drawerEdgeZone(380, 400, 'end', 'rtl')).toBe(false)
  })

  it('supports custom zone size and rejects top/bottom and invalid coordinates', () => {
    expect(drawerEdgeZone(40, 400, 'start', 'ltr', { size: 40 })).toBe(true)
    expect(drawerEdgeZone(41, 400, 'start', 'ltr', { size: 40 })).toBe(false)
    expect(drawerEdgeZone(10, 400, 'top', 'rtl')).toBe(false)
    expect(drawerEdgeZone(390, 400, 'bottom', 'rtl')).toBe(false)
    expect(drawerEdgeZone(-1, 400, 'start', 'ltr')).toBe(false)
    expect(drawerEdgeZone(401, 400, 'start', 'rtl')).toBe(false)
    expect(drawerEdgeZone(10, 0, 'start', 'ltr')).toBe(false)
    expect(drawerEdgeZone(10, 400, 'start', 'ltr', { size: 0 })).toBe(false)
    expect(drawerEdgeZone(Number.NaN, 400, 'start', 'ltr')).toBe(false)
    expect(drawerEdgeZone(10, 400, 'start', 'ltr', { size: Number.NaN })).toBe(false)
    expect(drawerEdgeZone(390, 400, 'end', 'ltr', { size: Number.NaN })).toBe(false)
  })

  it('is mirror-symmetric across viewportWidth between LTR and RTL', () => {
    const w = 390
    for (const side of ['start', 'end'] as const) {
      for (let x = 0; x <= w; x += 13) {
        expect(drawerEdgeZone(x, w, side, 'rtl')).toBe(drawerEdgeZone(w - x, w, side, 'ltr'))
      }
    }
  })
})

describe('focusTrapStep', () => {
  it('wraps forward on Tab and backward on Shift+Tab', () => {
    expect(focusTrapStep('Tab', false, { index: 0, count: 3 })).toBe(1)
    expect(focusTrapStep('Tab', false, { index: 1, count: 3 })).toBe(2)
    expect(focusTrapStep('Tab', false, { index: 2, count: 3 })).toBe(0)

    expect(focusTrapStep('Tab', true, { index: 2, count: 3 })).toBe(1)
    expect(focusTrapStep('Tab', true, { index: 1, count: 3 })).toBe(0)
    expect(focusTrapStep('Tab', true, { index: 0, count: 3 })).toBe(2)
  })

  it('returns -1 when count is 0 or negative', () => {
    expect(focusTrapStep('Tab', false, { index: 0, count: 0 })).toBe(-1)
    expect(focusTrapStep('Tab', true, { index: 0, count: 0 })).toBe(-1)
    expect(focusTrapStep('Tab', false, { index: -1, count: -3 })).toBe(-1)
    expect(focusTrapStep('Tab', false, { index: 0, count: Number.NaN })).toBe(-1)
  })

  it('handles single-item traps, out-of-range indices, and non-Tab keys', () => {
    expect(focusTrapStep('Tab', false, { index: 0, count: 1 })).toBe(0)
    expect(focusTrapStep('Tab', true, { index: 0, count: 1 })).toBe(0)
    expect(focusTrapStep('Tab', false, { index: -1, count: 4 })).toBe(0)
    expect(focusTrapStep('Tab', true, { index: -1, count: 4 })).toBe(3)
    expect(focusTrapStep('Tab', false, { index: 99, count: 4 })).toBe(0)
    expect(focusTrapStep('Escape', false, { index: 2, count: 4 })).toBe(2)
    expect(focusTrapStep('ArrowDown', false, { index: -1, count: 4 })).toBe(-1)
  })
})

describe('scrollLockInfo', () => {
  it('returns gutter width and pads left in RTL and right in LTR', () => {
    expect(scrollLockInfo({ innerWidth: 1280, clientWidth: 1265, dir: 'ltr' })).toEqual({
      gutter: 15,
      side: 'right',
    })
    expect(scrollLockInfo({ innerWidth: 1280, clientWidth: 1265, dir: 'rtl' })).toEqual({
      gutter: 15,
      side: 'left',
    })
  })

  it('clamps zero, negative, and non-finite differences to 0', () => {
    expect(scrollLockInfo({ innerWidth: 1280, clientWidth: 1280, dir: 'rtl' })).toEqual({
      gutter: 0,
      side: 'left',
    })
    expect(scrollLockInfo({ innerWidth: 1000, clientWidth: 1020, dir: 'ltr' })).toEqual({
      gutter: 0,
      side: 'right',
    })
    expect(scrollLockInfo({ innerWidth: Number.NaN, clientWidth: 1000 })).toEqual({
      gutter: 0,
      side: 'right',
    })
  })
})
