import { describe, expect, it } from 'vitest'
import { carouselAria, carouselBounds, carouselKeyboard, carouselNext, slidePosition } from '../src'
import type { CarouselStep } from '../src'

describe('carouselBounds', () => {
  it('reports the last reachable index and the page count', () => {
    expect(carouselBounds({ count: 5, perView: 2 })).toEqual({ maxIndex: 3, pageCount: 3 })
    expect(carouselBounds({ count: 6, perView: 2 })).toEqual({ maxIndex: 4, pageCount: 3 })
    expect(carouselBounds({ count: 3 })).toEqual({ maxIndex: 2, pageCount: 3 })
  })

  it('collapses to a single page when perView covers the whole carousel', () => {
    expect(carouselBounds({ count: 2, perView: 5 })).toEqual({ maxIndex: 0, pageCount: 1 })
    expect(carouselBounds({ count: 3, perView: 3 })).toEqual({ maxIndex: 0, pageCount: 1 })
  })

  it('treats an empty or invalid count as no slides', () => {
    for (const count of [0, -3, NaN, Infinity, -Infinity]) {
      expect(carouselBounds({ count })).toEqual({ maxIndex: 0, pageCount: 0 })
    }
  })

  it('normalizes non-finite and fractional perView values', () => {
    for (const perView of [0, -2, NaN, Infinity, -Infinity, 0.4]) {
      expect(carouselBounds({ count: 5, perView })).toEqual({ maxIndex: 4, pageCount: 5 })
    }
    expect(carouselBounds({ count: 5, perView: 2.9 })).toEqual({ maxIndex: 3, pageCount: 3 })
  })
})

describe('carouselNext', () => {
  it('advances toward the inline end and stops at the ends', () => {
    expect(carouselNext({ index: 0, count: 5 })).toEqual({ index: 1, pageCount: 5 })
    expect(carouselNext({ index: 4, count: 5 })).toEqual({ index: 4, pageCount: 5 })
    expect(carouselNext({ index: 2, count: 5, step: 'prev' })).toEqual({ index: 1, pageCount: 5 })
    expect(carouselNext({ index: 0, count: 5, step: 'prev' })).toEqual({ index: 0, pageCount: 5 })
  })

  it('never scrolls past the last full page when several slides are visible', () => {
    expect(carouselNext({ index: 2, count: 5, perView: 2 })).toEqual({ index: 3, pageCount: 3 })
    expect(carouselNext({ index: 3, count: 5, perView: 2, step: 'next' })).toEqual({ index: 3, pageCount: 3 })
    expect(carouselNext({ index: 0, count: 5, perView: 2, step: 'prev' })).toEqual({ index: 0, pageCount: 3 })
  })

  it('wraps around when loop is true', () => {
    expect(carouselNext({ index: 3, count: 5, perView: 2, loop: true })).toEqual({ index: 0, pageCount: 3 })
    expect(carouselNext({ index: 0, count: 5, perView: 2, loop: true, step: 'prev' })).toEqual({ index: 3, pageCount: 3 })
    expect(carouselNext({ index: 2, count: 5, perView: 2, loop: true, step: 4 })).toEqual({ index: 2, pageCount: 3 })
    expect(carouselNext({ index: 1, count: 5, perView: 2, loop: true, step: -3 })).toEqual({ index: 2, pageCount: 3 })
  })

  it('jumps to the ends and accepts relative numeric steps', () => {
    expect(carouselNext({ index: 2, count: 5, step: 'first' })).toEqual({ index: 0, pageCount: 5 })
    expect(carouselNext({ index: 2, count: 5, perView: 2, step: 'last' })).toEqual({ index: 3, pageCount: 3 })
    expect(carouselNext({ index: 0, count: 5, step: 3 })).toEqual({ index: 3, pageCount: 5 })
    expect(carouselNext({ index: 3, count: 5, step: -2 })).toEqual({ index: 1, pageCount: 5 })
    expect(carouselNext({ index: 3, count: 5, step: 0 })).toEqual({ index: 3, pageCount: 5 })
    expect(carouselNext({ index: 3, count: 5, step: 2.9 })).toEqual({ index: 4, pageCount: 5 })
  })

  it('returns index 0 for an empty carousel', () => {
    for (const step of ['next', 'prev', 'first', 'last', 3] as CarouselStep[]) {
      expect(carouselNext({ index: 4, count: 0, step })).toEqual({ index: 0, pageCount: 0 })
    }
  })

  it('returns index 0 when perView covers every slide', () => {
    for (const step of ['next', 'prev', 'first', 'last', -4] as CarouselStep[]) {
      expect(carouselNext({ index: 1, count: 2, perView: 5, step, loop: true })).toEqual({ index: 0, pageCount: 1 })
    }
  })

  it('normalizes NaN and out-of-range inputs', () => {
    expect(carouselNext({ index: NaN, count: 5 })).toEqual({ index: 1, pageCount: 5 })
    expect(carouselNext({ index: NaN, count: 5, step: 'prev' })).toEqual({ index: 0, pageCount: 5 })
    expect(carouselNext({ index: 99, count: 5, perView: 2 })).toEqual({ index: 3, pageCount: 3 })
    expect(carouselNext({ index: -99, count: 5, perView: 2 })).toEqual({ index: 1, pageCount: 3 })
    expect(carouselNext({ index: 1, count: NaN })).toEqual({ index: 0, pageCount: 0 })
    expect(carouselNext({ index: 1, count: 5, perView: NaN })).toEqual({ index: 2, pageCount: 5 })
    expect(carouselNext({ index: 1, count: 5, step: NaN })).toEqual({ index: 1, pageCount: 5 })
    expect(carouselNext({ index: 1.9, count: 5.9 })).toEqual({ index: 2, pageCount: 5 })
  })

  it('returns the same index after next then prev when loop is true, and a clamped index otherwise', () => {
    // Deterministic PRNG so a failure is reproducible.
    let seed = 0xC0FFEE
    const random = (n: number): number => {
      seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
      return seed % n
    }
    for (let run = 0; run < 500; run++) {
      const count = random(12)
      const perView = 1 + random(4)
      const { maxIndex } = carouselBounds({ count, perView })
      const index = random(maxIndex + 1)

      const forward = carouselNext({ index, count, perView, loop: true, step: 'next' }).index
      expect(forward).toBeGreaterThanOrEqual(0)
      expect(forward).toBeLessThanOrEqual(maxIndex)
      expect(carouselNext({ index: forward, count, perView, loop: true, step: 'prev' }).index).toBe(index)

      const clamped = carouselNext({ index, count, perView, step: 'next' }).index
      const roundTrip = carouselNext({ index: clamped, count, perView, step: 'prev' }).index
      expect(roundTrip).toBeGreaterThanOrEqual(0)
      expect(roundTrip).toBeLessThanOrEqual(maxIndex)
      expect(roundTrip).toBe(index < maxIndex ? index : Math.max(0, maxIndex - 1))
    }
  })

  it('keeps every numeric step inside the reachable range for random inputs', () => {
    let seed = 0x5EED1234
    const random = (n: number): number => {
      seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
      return seed % n
    }
    for (let run = 0; run < 500; run++) {
      const count = random(20)
      const perView = 1 + random(5)
      const loop = random(2) === 1
      const { maxIndex } = carouselBounds({ count, perView })
      const index = random(maxIndex + 1) - random(2)
      const step = random(9) - 4
      const result = carouselNext({ index, count, perView, loop, step })
      expect(Number.isInteger(result.index)).toBe(true)
      expect(result.index).toBeGreaterThanOrEqual(0)
      expect(result.index).toBeLessThanOrEqual(maxIndex)
      expect(result.pageCount).toBe(count === 0 ? 0 : Math.ceil(count / perView))
    }
  })
})

describe('carouselKeyboard', () => {
  it('maps the inline-end arrow to next and the inline-start arrow to previous', () => {
    expect(carouselKeyboard('ArrowRight', { index: 1, count: 5, dir: 'ltr' })).toBe(2)
    expect(carouselKeyboard('ArrowLeft', { index: 1, count: 5, dir: 'ltr' })).toBe(0)
  })

  it('swaps ArrowRight and ArrowLeft in RTL', () => {
    expect(carouselKeyboard('ArrowLeft', { index: 1, count: 5, dir: 'rtl' })).toBe(2)
    expect(carouselKeyboard('ArrowRight', { index: 1, count: 5, dir: 'rtl' })).toBe(0)
  })

  it('jumps with Home and End and ignores every other key', () => {
    expect(carouselKeyboard('Home', { index: 3, count: 5, perView: 2 })).toBe(0)
    expect(carouselKeyboard('End', { index: 0, count: 5, perView: 2 })).toBe(3)
    for (const key of ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Enter', ' ', 'a', '']) {
      expect(carouselKeyboard(key, { index: 1, count: 5 })).toBeNull()
    }
  })

  it('honors loop and clamps on an empty carousel', () => {
    expect(carouselKeyboard('ArrowRight', { index: 4, count: 5, loop: true })).toBe(0)
    expect(carouselKeyboard('ArrowRight', { index: 0, count: 5, loop: true, dir: 'rtl' })).toBe(4)
    expect(carouselKeyboard('ArrowRight', { index: 0, count: 0 })).toBe(0)
    expect(carouselKeyboard('End', { index: 0, count: 0 })).toBe(0)
  })
})

describe('slidePosition', () => {
  it('returns a positive offset in LTR and the mirrored offset in RTL', () => {
    expect(slidePosition(2, { dir: 'ltr', slideSize: 200, gap: 16 })).toBe(432)
    expect(slidePosition(2, { dir: 'rtl', slideSize: 200, gap: 16 })).toBe(-432)
    expect(slidePosition(0, { dir: 'rtl', slideSize: 200, gap: 16 })).toBe(0)
  })

  it('defaults to LTR with no size', () => {
    expect(slidePosition(3)).toBe(0)
    expect(slidePosition(3, { slideSize: 100 })).toBe(300)
    expect(slidePosition(3, { gap: 10 })).toBe(30)
  })

  it('sanitizes non-finite and negative inputs', () => {
    expect(slidePosition(NaN, { slideSize: 100 })).toBe(0)
    expect(slidePosition(-2, { slideSize: 100 })).toBe(0)
    expect(slidePosition(2, { slideSize: NaN, gap: NaN })).toBe(0)
    expect(slidePosition(2, { slideSize: -100, gap: -10 })).toBe(0)
    expect(slidePosition(2, { dir: 'rtl', slideSize: Infinity })).toBe(0)
    expect(slidePosition(1.9, { slideSize: 100 })).toBe(100)
  })
})

describe('carouselAria', () => {
  it('describes the region and each slide', () => {
    const { region, slide } = carouselAria({ index: 0, count: 3, perView: 1, label: 'Featured' })
    expect(region).toEqual({ role: 'group', 'aria-roledescription': 'carousel', 'aria-label': 'Featured' })
    expect(slide(0, '1 of 3')).toEqual({
      role: 'group',
      'aria-roledescription': 'slide',
      'aria-label': '1 of 3',
    })
    expect(slide(1)).toEqual({ role: 'group', 'aria-roledescription': 'slide', 'aria-hidden': true })
  })

  it('hides only the slides outside the visible window', () => {
    const { slide } = carouselAria({ index: 2, count: 5, perView: 2 })
    expect(slide(1)['aria-hidden']).toBe(true)
    expect(slide(2)['aria-hidden']).toBeUndefined()
    expect(slide(3)['aria-hidden']).toBeUndefined()
    expect(slide(4)['aria-hidden']).toBe(true)
  })

  it('omits an empty label and keeps every slide visible when perView covers the count', () => {
    const { region, slide } = carouselAria({ index: 0, count: 2, perView: 5, label: '' })
    expect(region).toEqual({ role: 'group', 'aria-roledescription': 'carousel' })
    expect(slide(0)['aria-hidden']).toBeUndefined()
    expect(slide(1)['aria-hidden']).toBeUndefined()
    expect(slide(NaN)['aria-hidden']).toBe(true)
  })

  it('clamps an out-of-range index before computing the window', () => {
    const { slide } = carouselAria({ index: 99, count: 4, perView: 2 })
    expect(slide(2)['aria-hidden']).toBeUndefined()
    expect(slide(3)['aria-hidden']).toBeUndefined()
    expect(slide(1)['aria-hidden']).toBe(true)
  })
})
