import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SWIPE_EDGE_SIZE,
  DEFAULT_SWIPE_MAX_ANGLE,
  DEFAULT_SWIPE_THRESHOLD,
  DEFAULT_SWIPE_VELOCITY,
  classifySwipe,
  edgeSwipe,
} from '../src/swipe'
import type { SwipePoint } from '../src/swipe'

/** Build a straight gesture of `steps` samples travelling (dx, dy) over `ms`. */
function drag(dx: number, dy: number, ms: number, steps = 4, origin = { x: 200, y: 200 }): SwipePoint[] {
  return Array.from({ length: steps + 1 }, (_, index) => ({
    x: origin.x + (dx * index) / steps,
    y: origin.y + (dy * index) / steps,
    t: (ms * index) / steps,
  }))
}

/** The width `edgeSwipe` falls back to: the viewport, read the way it reads it. */
function viewport(): number {
  const client = document.documentElement.clientWidth
  return client > 0 ? client : window.innerWidth
}

describe('classifySwipe', () => {
  it('documents its defaults', () => {
    expect(DEFAULT_SWIPE_THRESHOLD).toBe(24)
    expect(DEFAULT_SWIPE_VELOCITY).toBe(0.3)
    expect(DEFAULT_SWIPE_MAX_ANGLE).toBe(30)
    expect(DEFAULT_SWIPE_EDGE_SIZE).toBe(24)
  })

  it.each([
    // dir, dx, dy, physical, logical, axis
    ['ltr', -120, 4, 'left', 'next', 'x'],
    ['ltr', 120, 4, 'right', 'prev', 'x'],
    ['ltr', 4, -120, 'up', 'up', 'y'],
    ['ltr', 4, 120, 'down', 'down', 'y'],
    ['rtl', -120, 4, 'left', 'prev', 'x'],
    ['rtl', 120, 4, 'right', 'next', 'x'],
    ['rtl', 4, -120, 'up', 'up', 'y'],
    ['rtl', 4, 120, 'down', 'down', 'y'],
  ] as const)('maps a %s gesture of (%i, %i) to %s → %s', (dir, dx, dy, physical, logical, axis) => {
    const result = classifySwipe(drag(dx, dy, 100), { dir })

    expect(result).not.toBeNull()
    expect(result).toMatchObject({ axis, physical, logical })
    expect(result!.distance).toBeCloseTo(axis === 'x' ? Math.abs(dx) : Math.abs(dy), 10)
    expect(result!.velocity).toBeCloseTo((axis === 'x' ? Math.abs(dx) : Math.abs(dy)) / 100, 10)
  })

  it('reports distance along the dominant axis and speed in px/ms', () => {
    expect(classifySwipe(drag(-80, 6, 160), { dir: 'ltr' })).toEqual({
      axis: 'x',
      physical: 'left',
      logical: 'next',
      distance: 80,
      velocity: 0.5,
    })
  })

  it('reads only the first and last sample', () => {
    // A wobble in the middle does not change the classification.
    const points: SwipePoint[] = [
      { x: 0, y: 0, t: 0 },
      { x: -10, y: 90, t: 40 },
      { x: -60, y: -30, t: 80 },
      { x: -100, y: 2, t: 120 },
    ]
    expect(classifySwipe(points, { dir: 'ltr' })).toEqual({
      axis: 'x',
      physical: 'left',
      logical: 'next',
      distance: 100,
      velocity: 100 / 120,
    })
  })

  it('requires at least the threshold of travel', () => {
    // 40 ms keeps the speed above the minimum, so only the threshold decides.
    expect(classifySwipe(drag(-23, 0, 40), { dir: 'ltr' })).toBeNull()
    expect(classifySwipe(drag(-24, 0, 40), { dir: 'ltr' })).toMatchObject({ physical: 'left', distance: 24 })
    expect(classifySwipe(drag(-60, 0, 40), { dir: 'ltr', threshold: 80 })).toBeNull()
    expect(classifySwipe(drag(-80, 0, 40), { dir: 'ltr', threshold: 80 })).toMatchObject({ distance: 80 })
  })

  it('rejects a gesture that never moves', () => {
    expect(classifySwipe(drag(0, 0, 100), { dir: 'ltr' })).toBeNull()
  })

  it('rejects slow drags below the minimum velocity', () => {
    // 100 px in 1000 ms is 0.1 px/ms, below the 0.3 px/ms default.
    expect(classifySwipe(drag(-100, 0, 1000), { dir: 'ltr' })).toBeNull()
    expect(classifySwipe(drag(-100, 0, 300), { dir: 'ltr' })).toMatchObject({ velocity: 1 / 3 })
    expect(classifySwipe(drag(-100, 0, 1000), { dir: 'ltr', velocity: 0.05 })).toMatchObject({ physical: 'left' })
    expect(classifySwipe(drag(-100, 0, 100), { dir: 'ltr', velocity: 2 })).toBeNull()
  })

  it('treats a zero-length gesture as infinitely fast', () => {
    expect(classifySwipe([{ x: 0, y: 0, t: 50 }, { x: -100, y: 0, t: 50 }], { dir: 'ltr' }))
      .toMatchObject({ physical: 'left', velocity: Number.POSITIVE_INFINITY })
  })

  it('rejects diagonals beyond maxAngle and accepts those inside it', () => {
    const angle = (degrees: number) => drag(-100, 100 * Math.tan((degrees * Math.PI) / 180), 100)

    // 29 degrees from the horizontal axis: inside the 30 degree default.
    expect(classifySwipe(angle(29), { dir: 'ltr' })).toMatchObject({ axis: 'x', physical: 'left' })
    // 31 degrees: rejected as ambiguous.
    expect(classifySwipe(angle(31), { dir: 'ltr' })).toBeNull()
    // A wider tolerance accepts it again.
    expect(classifySwipe(angle(31), { dir: 'ltr', maxAngle: 40 })).toMatchObject({ axis: 'x', physical: 'left' })
    // A narrower one rejects a move the default accepts.
    expect(classifySwipe(angle(20), { dir: 'ltr', maxAngle: 10 })).toBeNull()
  })

  it('never classifies a 45 degree or wider move as a swipe unless maxAngle allows it', () => {
    expect(classifySwipe(drag(-100, 100, 100), { dir: 'ltr' })).toBeNull()
    expect(classifySwipe(drag(-100, 100, 100), { dir: 'ltr', maxAngle: 45 })).toMatchObject({ axis: 'x' })
  })

  it('returns null for single-point, empty, and unusable input', () => {
    expect(classifySwipe([], { dir: 'ltr' })).toBeNull()
    expect(classifySwipe([{ x: 10, y: 10, t: 0 }], { dir: 'ltr' })).toBeNull()
    expect(classifySwipe(null, { dir: 'ltr' })).toBeNull()
    expect(classifySwipe(undefined, { dir: 'rtl' })).toBeNull()
    expect(classifySwipe([{ x: Number.NaN, y: 0, t: 0 }, { x: 100, y: 0, t: 10 }], { dir: 'ltr' })).toBeNull()
    expect(classifySwipe([{ x: 0, y: 0, t: 0 }, { x: 100, y: 0, t: Number.NaN }], { dir: 'ltr' })).toBeNull()
  })

  it('drops unusable samples and classifies what is left', () => {
    const points = [
      { x: 0, y: 0, t: 0 },
      { x: Number.NaN, y: 5, t: 30 },
      { x: -90, y: 3, t: 90 },
    ]
    expect(classifySwipe(points, { dir: 'rtl' })).toMatchObject({ physical: 'left', logical: 'prev', distance: 90 })
  })

  it('ignores non-finite options and falls back to the documented defaults', () => {
    const points = drag(-60, 0, 100)
    expect(classifySwipe(points, { dir: 'ltr', threshold: Number.NaN, velocity: Number.NaN, maxAngle: Number.NaN }))
      .toMatchObject({ distance: 60 })
    expect(classifySwipe(points, { dir: 'ltr', threshold: -5, velocity: -1, maxAngle: -1 }))
      .toMatchObject({ distance: 60 })
  })

  it('is pure: it does not mutate the samples it is given', () => {
    const points = drag(-80, 2, 100)
    const snapshot = JSON.stringify(points)
    classifySwipe(points, { dir: 'rtl' })
    expect(JSON.stringify(points)).toBe(snapshot)
  })
})

describe('edgeSwipe', () => {
  const width = 400

  it.each([
    // dir, edge, startX, expected physical
    ['ltr', 'start', 8, 'right'],
    ['ltr', 'end', 392, 'left'],
    ['rtl', 'start', 392, 'left'],
    ['rtl', 'end', 8, 'right'],
  ] as const)('accepts a %s gesture starting at the logical %s edge', (dir, edge, startX, physical) => {
    const points: SwipePoint[] = [
      { x: startX, y: 120, t: 0 },
      { x: startX + (physical === 'right' ? 150 : -150), y: 124, t: 150 },
    ]

    expect(edgeSwipe(points, { dir, edge, width })).toEqual({
      axis: 'x',
      edge,
      physical,
      logical: edge,
      distance: 150,
      velocity: 1,
    })
  })

  it('rejects a gesture that starts away from the requested edge', () => {
    const inside = [{ x: 120, y: 50, t: 0 }, { x: 300, y: 54, t: 150 }]
    expect(edgeSwipe(inside, { dir: 'ltr', edge: 'start', width })).toBeNull()
    expect(edgeSwipe(inside, { dir: 'ltr', edge: 'end', width })).toBeNull()
  })

  it('honours a custom edge size', () => {
    const points = [{ x: 60, y: 50, t: 0 }, { x: 220, y: 52, t: 150 }]
    expect(edgeSwipe(points, { dir: 'ltr', edge: 'start', width })).toBeNull()
    expect(edgeSwipe(points, { dir: 'ltr', edge: 'start', width, size: 80 })).toMatchObject({ edge: 'start' })
  })

  it('rejects a gesture that pushes toward the edge instead of pulling away from it', () => {
    const fromStart = [{ x: 8, y: 50, t: 0 }, { x: -80, y: 52, t: 120 }]
    expect(edgeSwipe(fromStart, { dir: 'ltr', edge: 'start', width })).toBeNull()

    const fromEnd = [{ x: 392, y: 50, t: 0 }, { x: 480, y: 52, t: 120 }]
    expect(edgeSwipe(fromEnd, { dir: 'ltr', edge: 'end', width })).toBeNull()
  })

  it('rejects vertical gestures and short taps', () => {
    expect(edgeSwipe([{ x: 8, y: 50, t: 0 }, { x: 12, y: 200, t: 120 }], { dir: 'ltr', edge: 'start', width })).toBeNull()
    expect(edgeSwipe([{ x: 8, y: 50, t: 0 }, { x: 20, y: 52, t: 120 }], { dir: 'ltr', edge: 'start', width })).toBeNull()
  })

  it('rejects single-point and empty input', () => {
    expect(edgeSwipe([], { dir: 'ltr', edge: 'start', width })).toBeNull()
    expect(edgeSwipe([{ x: 4, y: 4, t: 0 }], { dir: 'ltr', edge: 'start', width })).toBeNull()
    expect(edgeSwipe(null, { dir: 'rtl', edge: 'end', width })).toBeNull()
  })

  it('locates the inline-end edge from the viewport when no width is given', () => {
    const right = viewport()
    const fromEnd = [{ x: right - 8, y: 40, t: 0 }, { x: right - 158, y: 44, t: 150 }]
    expect(edgeSwipe(fromEnd, { dir: 'ltr', edge: 'end' })).toMatchObject({ edge: 'end', physical: 'left' })
    expect(edgeSwipe(fromEnd, { dir: 'rtl', edge: 'start' })).toMatchObject({ edge: 'start', physical: 'left' })
  })

  it('rejects a pull that starts in the middle of the screen', () => {
    // The samples are never used to guess a width: the largest `x` of a
    // leftward pull is its own first sample, which would make a pull from the
    // middle of the screen look like a pull from the inline-end edge.
    const middle = viewport() / 2
    const pull = [{ x: middle, y: 40, t: 0 }, { x: middle - 150, y: 44, t: 150 }]

    expect(edgeSwipe(pull, { dir: 'ltr', edge: 'end' })).toBeNull()
    expect(edgeSwipe(pull, { dir: 'rtl', edge: 'start' })).toBeNull()

    // It is not a start-edge pull either, in either direction.
    expect(edgeSwipe(pull, { dir: 'ltr', edge: 'start' })).toBeNull()
    expect(edgeSwipe(pull, { dir: 'rtl', edge: 'end' })).toBeNull()

    // The same travel only counts once it really starts at the edge.
    const right = viewport()
    const fromEdge = [{ x: right - 8, y: 40, t: 0 }, { x: right - 158, y: 44, t: 150 }]
    expect(edgeSwipe(fromEdge, { dir: 'ltr', edge: 'end' })).toMatchObject({ edge: 'end', physical: 'left' })
  })

  it('prefers an explicit width over the viewport', () => {
    // A surface narrower than the viewport: its end edge is not the viewport's.
    const points = [{ x: 392, y: 40, t: 0 }, { x: 240, y: 44, t: 150 }]
    expect(edgeSwipe(points, { dir: 'ltr', edge: 'end', width })).toMatchObject({ edge: 'end', physical: 'left' })
    expect(edgeSwipe(points, { dir: 'ltr', edge: 'end' })).toBeNull()
  })

  it('ignores a non-positive or non-finite width and falls back to the viewport', () => {
    const right = viewport()
    const fromEnd = [{ x: right - 8, y: 40, t: 0 }, { x: right - 158, y: 44, t: 150 }]
    expect(edgeSwipe(fromEnd, { dir: 'ltr', edge: 'end', width: Number.NaN })).toMatchObject({ edge: 'end' })
    expect(edgeSwipe(fromEnd, { dir: 'ltr', edge: 'end', width: 0 })).toMatchObject({ edge: 'end' })
    expect(edgeSwipe(fromEnd, { dir: 'ltr', edge: 'end', width: -400 })).toMatchObject({ edge: 'end' })
  })

  it('rejects a sample outside the surface', () => {
    const points = [{ x: -20, y: 40, t: 0 }, { x: 120, y: 44, t: 150 }]
    expect(edgeSwipe(points, { dir: 'ltr', edge: 'start', width })).toBeNull()
  })
})
