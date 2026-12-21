import { describe, expect, it } from 'vitest'
import {
  SWIPE_ROW_MIN_VELOCITY,
  swipeKeyboard,
  swipeProgress,
  swipeSettle,
  swipeStyle,
} from '../src/swiperow'
import type { SwipeRowState } from '../src/swiperow'

// Deterministic Mulberry32 PRNG for reproducible property tests.
function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const STATE_ORDER: Record<SwipeRowState, number> = {
  end: -1,
  closed: 0,
  start: 1,
}

describe('swipeProgress', () => {
  it('reveals start when dragging toward the inline end and clamps to maxReveal', () => {
    expect(swipeProgress({ startX: 100, currentX: 160, dir: 'ltr', width: 320, maxReveal: 120 }))
      .toEqual({ reveal: 60, side: 'start' })
    expect(swipeProgress({ startX: 100, currentX: 300, dir: 'ltr', width: 320, maxReveal: 120 }))
      .toEqual({ reveal: 120, side: 'start' })
    expect(swipeProgress({ startX: 200, currentX: 140, dir: 'rtl', width: 320, maxReveal: 120 }))
      .toEqual({ reveal: 60, side: 'start' })
    expect(swipeProgress({ startX: 200, currentX: 0, dir: 'rtl', width: 320, maxReveal: 120 }))
      .toEqual({ reveal: 120, side: 'start' })
  })

  it('reveals end when dragging toward the inline start and clamps to maxReveal', () => {
    expect(swipeProgress({ startX: 200, currentX: 140, dir: 'ltr', width: 320, maxReveal: 100 }))
      .toEqual({ reveal: 60, side: 'end' })
    expect(swipeProgress({ startX: 200, currentX: 20, dir: 'ltr', width: 320, maxReveal: 100 }))
      .toEqual({ reveal: 100, side: 'end' })
    expect(swipeProgress({ startX: 100, currentX: 160, dir: 'rtl', width: 320, maxReveal: 100 }))
      .toEqual({ reveal: 60, side: 'end' })
    expect(swipeProgress({ startX: 100, currentX: 300, dir: 'rtl', width: 320, maxReveal: 100 }))
      .toEqual({ reveal: 100, side: 'end' })
  })

  it('returns null side for zero displacement, non-finite inputs, or zero cap', () => {
    expect(swipeProgress({ startX: 100, currentX: 100, dir: 'rtl', width: 320, maxReveal: 120 }))
      .toEqual({ reveal: 0, side: null })
    expect(swipeProgress({ startX: Number.NaN, currentX: 120, dir: 'ltr', width: 320, maxReveal: 120 }))
      .toEqual({ reveal: 0, side: null })
    expect(swipeProgress({ startX: 100, currentX: Number.POSITIVE_INFINITY, dir: 'rtl', width: 320, maxReveal: 120 }))
      .toEqual({ reveal: 0, side: null })
    expect(swipeProgress({ startX: 100, currentX: 200, dir: 'ltr', width: 320, maxReveal: 0 }))
      .toEqual({ reveal: 0, side: null })
    expect(swipeProgress({ startX: 100, currentX: 200, dir: 'ltr', width: 320, maxReveal: -20 }))
      .toEqual({ reveal: 0, side: null })
  })

  it('falls back to width when maxReveal is omitted or non-finite, and defaults dir to ltr', () => {
    expect(swipeProgress({ startX: 0, currentX: 400, width: 250 }))
      .toEqual({ reveal: 250, side: 'start' })
    expect(swipeProgress({ startX: 0, currentX: 180, width: 250, maxReveal: Number.NaN }))
      .toEqual({ reveal: 180, side: 'start' })
  })
})

describe('swipeSettle', () => {
  it('settles based on threshold when velocity is below minVelocity', () => {
    expect(swipeSettle(0, 0, { maxReveal: 100 })).toBe('closed')
    expect(swipeSettle(49, 0, { maxReveal: 100 })).toBe('closed')
    expect(swipeSettle(50, 0, { maxReveal: 100 })).toBe('start')
    expect(swipeSettle(100, 0, { maxReveal: 100 })).toBe('start')
    expect(swipeSettle(-49, 0, { maxReveal: 100 })).toBe('closed')
    expect(swipeSettle(-50, 0, { maxReveal: 100 })).toBe('end')
    expect(swipeSettle(-100, 0, { maxReveal: 100 })).toBe('end')
    expect(swipeSettle(30, 0, { maxReveal: 100, threshold: 0.3 })).toBe('start')
    expect(swipeSettle(29, 0, { maxReveal: 100, threshold: 0.3 })).toBe('closed')
  })

  it('honors directional flick velocity and cancels opposite open states', () => {
    expect(SWIPE_ROW_MIN_VELOCITY).toBe(0.5)
    expect(swipeSettle(10, 0.8, { maxReveal: 100 })).toBe('start')
    expect(swipeSettle(-10, -0.8, { maxReveal: 100 })).toBe('end')
    expect(swipeSettle(0, 0.8, { maxReveal: 100 })).toBe('closed')
    expect(swipeSettle(0, -0.8, { maxReveal: 100 })).toBe('closed')
    // Flicking back toward closed cancels an open drag.
    expect(swipeSettle(80, -0.8, { maxReveal: 100 })).toBe('closed')
    expect(swipeSettle(-80, 0.8, { maxReveal: 100 })).toBe('closed')
    // Low velocity falls back to threshold.
    expect(swipeSettle(80, -0.2, { maxReveal: 100 })).toBe('start')
    expect(swipeSettle(-80, 0.2, { maxReveal: 100 })).toBe('end')
    // Explicit minVelocity: 0 still requires non-zero velocity.
    expect(swipeSettle(10, 0, { maxReveal: 100, minVelocity: 0 })).toBe('closed')
    expect(swipeSettle(10, 0.01, { maxReveal: 100, minVelocity: 0 })).toBe('start')
  })

  it('handles invalid bounds and non-finite inputs safely', () => {
    expect(swipeSettle(Number.NaN, 0, { maxReveal: 100 })).toBe('closed')
    expect(swipeSettle(80, 0, { maxReveal: 0 })).toBe('closed')
    expect(swipeSettle(80, 0, { maxReveal: -50 })).toBe('closed')
    expect(swipeSettle(80, Number.NaN, { maxReveal: 100 })).toBe('start')
    expect(swipeSettle(0, 0, { maxReveal: 100, threshold: 0 })).toBe('closed')
  })

  it('is monotonic in reveal across seeded random velocities, caps, and thresholds', () => {
    const rng = createRng(0x5A17E202)
    for (let trial = 0; trial < 500; trial++) {
      const maxReveal = 10 + rng() * 300
      const threshold = rng()
      const velocity = (rng() - 0.5) * 4
      const minVelocity = rng() < 0.2 ? 0 : rng() * 1.5
      const r1 = (rng() * 3 - 1.5) * maxReveal
      const r2 = (rng() * 3 - 1.5) * maxReveal
      const lo = Math.min(r1, r2)
      const hi = Math.max(r1, r2)
      const sLo = swipeSettle(lo, velocity, { maxReveal, threshold, minVelocity })
      const sHi = swipeSettle(hi, velocity, { maxReveal, threshold, minVelocity })
      expect(
        STATE_ORDER[sLo],
        `trial=${trial} lo=${lo} (${sLo}) hi=${hi} (${sHi}) v=${velocity} max=${maxReveal} t=${threshold} minV=${minVelocity}`,
      ).toBeLessThanOrEqual(STATE_ORDER[sHi])
    }
  })
})

describe('swipeKeyboard', () => {
  it('opens start on ArrowRight in ltr and end on ArrowRight in rtl', () => {
    expect(swipeKeyboard('ArrowRight', { state: 'closed', dir: 'ltr' })).toBe('start')
    expect(swipeKeyboard('ArrowRight', { state: 'closed', dir: 'rtl' })).toBe('end')
    expect(swipeKeyboard('ArrowLeft', { state: 'closed', dir: 'ltr' })).toBe('end')
    expect(swipeKeyboard('ArrowLeft', { state: 'closed', dir: 'rtl' })).toBe('start')
  })

  it('steps back through closed and returns null at bounds', () => {
    expect(swipeKeyboard('ArrowLeft', { state: 'start', dir: 'ltr' })).toBe('closed')
    expect(swipeKeyboard('ArrowRight', { state: 'end', dir: 'ltr' })).toBe('closed')
    expect(swipeKeyboard('ArrowRight', { state: 'start', dir: 'ltr' })).toBeNull()
    expect(swipeKeyboard('ArrowLeft', { state: 'end', dir: 'ltr' })).toBeNull()

    expect(swipeKeyboard('ArrowRight', { state: 'start', dir: 'rtl' })).toBe('closed')
    expect(swipeKeyboard('ArrowLeft', { state: 'end', dir: 'rtl' })).toBe('closed')
    expect(swipeKeyboard('ArrowLeft', { state: 'start', dir: 'rtl' })).toBeNull()
    expect(swipeKeyboard('ArrowRight', { state: 'end', dir: 'rtl' })).toBeNull()
  })

  it('closes on Escape only when open and ignores other keys', () => {
    expect(swipeKeyboard('Escape', { state: 'start', dir: 'ltr' })).toBe('closed')
    expect(swipeKeyboard('Escape', { state: 'end', dir: 'rtl' })).toBe('closed')
    expect(swipeKeyboard('Escape', { state: 'closed', dir: 'rtl' })).toBeNull()
    expect(swipeKeyboard('Enter', { state: 'closed', dir: 'ltr' })).toBeNull()
    expect(swipeKeyboard('ArrowUp', { state: 'start', dir: 'rtl' })).toBeNull()
  })

  it('mirrors horizontal arrows symmetrically between ltr and rtl', () => {
    for (const state of ['closed', 'start', 'end'] as SwipeRowState[]) {
      expect(swipeKeyboard('ArrowLeft', { state, dir: 'rtl' }))
        .toBe(swipeKeyboard('ArrowRight', { state, dir: 'ltr' }))
      expect(swipeKeyboard('ArrowRight', { state, dir: 'rtl' }))
        .toBe(swipeKeyboard('ArrowLeft', { state, dir: 'ltr' }))
    }
  })
})

describe('swipeStyle', () => {
  it('returns signed physical translateX px for both directions', () => {
    expect(swipeStyle(80, 'start', 'ltr')).toEqual({ transform: 'translateX(80px)' })
    expect(swipeStyle(80, 'end', 'ltr')).toEqual({ transform: 'translateX(-80px)' })
    expect(swipeStyle(80, 'start', 'rtl')).toEqual({ transform: 'translateX(-80px)' })
    expect(swipeStyle(80, 'end', 'rtl')).toEqual({ transform: 'translateX(80px)' })
  })

  it('normalizes zero, null side, negative, and non-finite reveals to translateX(0px)', () => {
    expect(swipeStyle(0, 'start', 'rtl')).toEqual({ transform: 'translateX(0px)' })
    expect(swipeStyle(80, null, 'rtl')).toEqual({ transform: 'translateX(0px)' })
    expect(swipeStyle(-20, 'start', 'ltr')).toEqual({ transform: 'translateX(0px)' })
    expect(swipeStyle(Number.NaN, 'end', 'ltr')).toEqual({ transform: 'translateX(0px)' })
  })

  it('matches the physical displacement produced by swipeProgress', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      for (const delta of [-150, -60, -1, 0, 1, 60, 150]) {
        const { reveal, side } = swipeProgress({ startX: 200, currentX: 200 + delta, dir, width: 320, maxReveal: 120 })
        const expected = Math.max(-120, Math.min(120, delta))
        expect(swipeStyle(reveal, side, dir)).toEqual({ transform: `translateX(${expected === 0 ? 0 : expected}px)` })
      }
    }
  })
})
