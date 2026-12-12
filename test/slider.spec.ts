import { describe, expect, it } from 'vitest'
import { formatSliderValue, pointerToRatio, ratioToValue, sliderKey, valueToRatio } from '../src'

const bounds = { min: -0.4, max: 0.6, step: 0.1 }

describe('slider value and ratio conversions', () => {
  it('clamps and snaps relative to the minimum without decimal noise', () => {
    expect(valueToRatio(-1, bounds)).toBe(0)
    expect(valueToRatio(2, bounds)).toBe(1)
    expect(valueToRatio(-0.14, bounds)).toBe(0.3)
    expect(valueToRatio(0.30000000000000004, bounds)).toBe(0.7)
    expect(ratioToValue(-1, bounds)).toBe(-0.4)
    expect(ratioToValue(2, bounds)).toBe(0.6)
    expect(ratioToValue(0.7, bounds)).toBe(0.3)
    expect(ratioToValue(0.15, bounds)).toBe(-0.2)
    expect(ratioToValue(0.65, { min: 0.0001, max: 0.0011, step: 1e-4 })).toBe(0.0008)
    expect(ratioToValue(0.25, { min: 1, max: 2 })).toBe(1.25)
  })

  it('preserves a maximum that is not on the step grid', () => {
    const short = { min: 0, max: 1.04, step: 0.1 }
    expect(ratioToValue(1, short)).toBe(1.04)
    expect(valueToRatio(1.04, short)).toBe(1)
    expect(ratioToValue(0.99, short)).toBe(1.04)
    expect(ratioToValue(0.97, short)).toBe(1)
  })

  it('maps a fixed slider to ratio zero and always returns its common value', () => {
    const fixed = { min: 5, max: 5, step: 0.1 }
    expect(valueToRatio(5, fixed)).toBe(0)
    expect(valueToRatio(-1, fixed)).toBe(0)
    for (const ratio of [-1, 0, 0.5, 1, 2]) expect(ratioToValue(ratio, fixed)).toBe(5)
  })

  it('throws for invalid numbers and bounds', () => {
    for (const convert of [valueToRatio, ratioToValue]) {
      expect(() => convert(NaN, bounds)).toThrow(RangeError)
      expect(() => convert(NaN, { min: 5, max: 5 })).toThrow(RangeError)
      expect(() => convert(0.5, { min: NaN, max: 5 })).toThrow(RangeError)
      expect(() => convert(0.5, { min: -1, max: NaN })).toThrow(RangeError)
      expect(() => convert(0.5, { min: 2, max: 1 })).toThrow(RangeError)
      expect(() => convert(0.5, { ...bounds, step: NaN })).toThrow(RangeError)
      expect(() => convert(0.5, { ...bounds, step: 0 })).toThrow(RangeError)
    }
  })
})

describe('pointerToRatio', () => {
  const rect = { left: 100, right: 300, top: 20, bottom: 120, width: 200, height: 100 }
  const point = { clientX: 150, clientY: 45 }
  const rtl = { dir: 'rtl', orientation: 'horizontal' } as const

  it('measures from the logical start or bottom, and clamps outside the track', () => {
    expect(pointerToRatio(point, rect, { ...rtl, dir: 'ltr' })).toBe(0.25)
    expect(pointerToRatio(point, rect, rtl)).toBe(0.75)
    for (const dir of ['ltr', 'rtl'] as const) {
      expect(pointerToRatio(point, rect, { dir, orientation: 'vertical' })).toBe(0.75)
    }
    expect(pointerToRatio({ ...point, clientX: 50 }, rect, rtl)).toBe(1)
    expect(pointerToRatio({ ...point, clientX: 350 }, rect, rtl)).toBe(0)
    expect(pointerToRatio(point, { ...rect, width: 0 }, rtl)).toBe(0)
  })
})

describe('sliderKey and formatSliderValue', () => {
  it('handles logical arrows, paging and endpoints', () => {
    const rtl = { min: -5, max: 5, step: 0.1, dir: 'rtl' } as const
    expect(sliderKey('ArrowLeft', 0.2, rtl)).toBe(0.3)
    expect(sliderKey('ArrowRight', 0.2, rtl)).toBe(0.1)
    expect(sliderKey('ArrowRight', 0.2, { ...rtl, dir: 'ltr' })).toBe(0.3)
    expect(sliderKey('ArrowUp', 0.2, rtl)).toBe(0.3)
    expect(sliderKey('ArrowDown', 0.2, rtl)).toBe(0.1)
    expect(sliderKey('PageUp', 0.2, rtl)).toBe(1.2)
    expect(sliderKey('PageDown', 0.2, { ...rtl, largeStep: 0.5 })).toBe(-0.3)
    expect(sliderKey('PageDown', -4.9, rtl)).toBe(-5)
    expect(sliderKey('Home', 0, rtl)).toBe(-5)
    expect(sliderKey('End', 0, rtl)).toBe(5)
    expect(sliderKey('Tab', 0, rtl)).toBeNull()
    expect(sliderKey('Tab', NaN, rtl)).toBeNull()
  })

  it('uses Arabic-Indic digits across Arabic locales and accepts Intl options', () => {
    expect(formatSliderValue(12.5, { locale: 'ar-MA' })).toBe('١٢٫٥')
    expect(formatSliderValue(12.5, { locale: 'ar_EG', minimumFractionDigits: 2 })).toBe('١٢٫٥٠')
    expect(formatSliderValue(12.5, { locale: 'ar', numberingSystem: 'latn' })).toBe('12.5')
  })
})
