import { describe, expect, it } from 'vitest'
import { axisSide, formatTick, formatTicks, legendOrder, LRI, mirrorAnchor, mirrorBand, mirrorScale, niceTicks, PDI, stripBidiControls } from '../src'

describe('niceTicks', () => {
  it('expands outwards and uses every rung of the ladder', () => {
    expect(niceTicks(0, 10)).toEqual({ min: 0, max: 10, step: 2.5, ticks: [0, 2.5, 5, 7.5, 10] })
    for (const step of [0.01, 0.2, 2.5, 50, 1000]) {
      expect(niceTicks(0, step * 6, { count: 7 }).step).toBe(step)
    }
    expect(niceTicks(9, 2, { step: 3 }).ticks).toEqual([0, 3, 6, 9])
    expect(niceTicks(-5, -9, { step: 2 }).ticks).toEqual([-10, -8, -6, -4])
    expect(niceTicks(-5, -9, { includeZero: true }).max).toBe(0)
    expect(niceTicks(5, 9, { includeZero: true }).min).toBe(0)
  })

  it('does not add phantom ticks or accumulate decimal error', () => {
    expect(niceTicks(-0.3, 0.1 + 0.2, { step: 0.1 }).ticks).toEqual([-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3])
    expect(niceTicks(0, 1e-7, { step: 2.5e-8 }).ticks).toEqual([0, 2.5e-8, 5e-8, 7.5e-8, 1e-7])
    expect(niceTicks(0.6, 1.2, { step: 0.15 }).ticks).toEqual([0.6, 0.75, 0.9, 1.05, 1.2])
  })

  it('expands a constant domain and handles finite extremes', () => {
    for (const n of [0, -20, 2.5, 1e-200, 1e200]) {
      const { min, max, step } = niceTicks(n, n)
      expect(min).toBeLessThan(n)
      expect(max).toBeGreaterThan(n)
      expect(step).toBeGreaterThan(0)
    }
    const limit = Number.MAX_VALUE
    for (const [a, b] of [[-limit, limit], [0, Number.MIN_VALUE], [1e16, 1e16 + 2]] as const) {
      const { min, max, step, ticks } = niceTicks(a, b)
      expect(min).toBeLessThanOrEqual(a)
      expect(max).toBeGreaterThanOrEqual(b)
      expect(Number.isFinite(step)).toBe(true)
      expect(ticks.every((n, i) => Number.isFinite(n) && (!i || n > ticks[i - 1]!))).toBe(true)
    }
  })

  it('rejects non-finite inputs and unsafe allocations', () => {
    for (const n of [NaN, Infinity, -Infinity]) {
      expect(() => niceTicks(n, 0)).toThrow(TypeError)
      expect(() => niceTicks(0, n)).toThrow(TypeError)
      expect(() => niceTicks(0, 1, { count: n })).toThrow(TypeError)
      expect(() => niceTicks(0, 1, { step: n })).toThrow(TypeError)
      expect(() => formatTick(n)).toThrow(TypeError)
    }
    for (const step of [-1, 0, 1e-20]) expect(() => niceTicks(0, 10, { step })).toThrow(RangeError)
  })
})

describe('axis labels', () => {
  it('selects Arabic magnitude words by the absolute scaled count', () => {
    const plain = (n: number) => stripBidiControls(formatTick(n))
    expect(plain(1500)).toBe('١٫٥ ألف')
    expect(plain(1e6)).toBe('١ مليون')
    expect(plain(2e6)).toBe('٢ مليونان')
    expect(plain(-3000)).toBe('-٣ آلاف')
    expect(plain(4e6)).toBe('٤ ملايين')
    expect(plain(5e9)).toBe('٥ مليارات')
    expect(plain(6e12)).toBe('٦ تريليونات')
    expect(plain(11e6)).toBe('١١ مليونًا')
    expect(plain(103e6)).toBe('١٠٣ ملايين')
  })

  it('keeps minus and percent in one LTR run; supports units and currency codes', () => {
    expect(formatTick(-12.5, { unit: '%' })).toBe(`${LRI}-١٢٫٥٪${PDI}`)
    expect(formatTick(-5, { unit: 'percent', numberingSystem: 'latn' })).toBe(`${LRI}-5%${PDI}`)
    expect(stripBidiControls(formatTick(1500, { currency: 'SAR' }))).toBe('١٫٥ ألف SAR')
    expect(stripBidiControls(formatTick(1500, { compact: false, unit: 'كجم' }))).toBe('١٬٥٠٠ كجم')
    expect(stripBidiControls(formatTick(-0))).toBe('٠')
  })

  it('shares precision across integers, fractions and compact labels without mixing digits', () => {
    const values = [-2500, 0, 250, 1000, 1250, 1e6] as const
    expect(formatTicks(values, { locale: 'ar-MA' }).map(stripBidiControls)).toEqual([
      '-٢٫٥٠ ألف', '٠٫٠٠', '٢٥٠٫٠٠', '١٫٠٠ ألف', '١٫٢٥ ألف', '١٫٠٠ مليون',
    ])
    expect(formatTicks(values, { numberingSystem: 'latn' }).join()).not.toMatch(/[٠-٩]/)
    expect(formatTicks(values, { locale: 'ar-EG-u-nu-latn' }).join()).not.toMatch(/[٠-٩]/)
    expect(formatTicks(values, { locale: 'en-u-nu-arab' }).join()).not.toMatch(/[0-9]/)
    expect(formatTicks([0.1 + 0.2, 1.5e6], { locale: 'en' }).map(stripBidiControls)).toEqual(['0.3', '1.5M'])
    expect(formatTicks([1000001, 1000002], { locale: 'en' }).map(stripBidiControls)).toEqual(['1.000001M', '1.000002M'])
    expect(formatTicks([2000000, 2000001]).map(stripBidiControls)).toEqual(['٢٫٠٠٠٠٠٠ مليونان', '٢٫٠٠٠٠٠١ مليون'])
    expect(stripBidiControls(formatTick(1234567))).toBe('١٫٢٣٥ مليون')
    expect(formatTicks([])).toEqual([])
  })
})

it('mirrors pixels, boxes, text anchors, legend and logical sides without mutating input', () => {
  const pixels = Object.freeze([16, 416] as const)
  expect(mirrorScale(pixels, { dir: 'rtl' })).toEqual([416, 16])
  expect(mirrorScale(pixels, { dir: 'ltr' })).toEqual([16, 416])
  expect(mirrorBand(1, 5, 'rtl')).toBe(3)
  expect(mirrorBand(20, 60, 400, { dir: 'rtl' })).toBe(320)
  expect(mirrorBand(20, 60, 400, 'ltr')).toBe(20)
  expect(mirrorAnchor('start', 'rtl')).toBe('end')
  expect(mirrorAnchor('end', { dir: 'rtl' })).toBe('start')
  expect(mirrorAnchor('middle', 'rtl')).toBe('middle')
  expect(mirrorAnchor('start', 'ltr')).toBe('start')
  const items = Object.freeze([{ id: 'a' }, { id: 'b' }])
  expect(legendOrder(items, 'rtl')).toEqual([items[1], items[0]])
  expect(legendOrder(items, 'ltr')).toEqual(items)
  expect(axisSide('start', 'rtl')).toBe('right')
  expect(axisSide('end', 'rtl')).toBe('left')
  expect(axisSide('start', 'ltr')).toBe('left')
  expect(axisSide('end', 'ltr')).toBe('right')
})
