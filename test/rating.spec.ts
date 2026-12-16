import { describe, expect, it } from 'vitest'
import { formatRatingText, ratingAria, ratingFromPointer, ratingKeyboard, starFill, starFillStyle } from '../src/rating'

const rect = { left: 20, width: 100 }

describe('ratingFromPointer', () => {
  it('selects the containing interval, including its end but not its start', () => {
    const xs = [10, 20, 21, 30, 31, 40, 41, 119, 120, 130]
    expect(xs.map(x => ratingFromPointer(x, rect))).toEqual([0, 0, 1, 1, 1, 1, 2, 5, 5, 5])
    expect(xs.map(x => ratingFromPointer(x, rect, { step: 0.5 }))).toEqual([0, 0, 0.5, 0.5, 1, 1, 1.5, 5, 5, 5])
    expect(xs.map(x => ratingFromPointer(x, rect, { dir: 'rtl', step: 0.5 }))).toEqual([5, 5, 5, 4.5, 4.5, 4, 4, 0.5, 0, 0])
  })

  it('handles a single star, oversized steps and invalid inputs', () => {
    expect(ratingFromPointer(21, rect, { max: 1, step: 2 })).toBe(1)
    expect(ratingFromPointer(70, rect, { max: 1, step: 0.5 })).toBe(0.5)
    expect(ratingFromPointer(NaN, rect)).toBe(0)
    expect(ratingFromPointer(40, { left: NaN, width: 20 })).toBe(0)
    expect(ratingFromPointer(40, rect, { max: NaN })).toBe(0)
    for (const n of [0, NaN, -1, Infinity]) {
      expect(ratingFromPointer(40, { ...rect, width: n })).toBe(0)
      expect(ratingFromPointer(40, rect, { step: n })).toBe(0)
    }
  })

  it('is mirror-symmetric over random fractional rects, including points outside the row', () => {
    let seed = 0x1234abcd
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2 ** 32
    }
    for (let i = 0; i < 1000; i++) {
      const left = random() * 2000 - 1000
      const width = random() * 500 + 0.1
      const right = left + width
      const box = { left, width, right }
      const x = left + (random() * 1.5 - 0.25) * width
      const options = { max: 1 + Math.floor(random() * 10), step: random() < 0.5 ? 1 : 0.5 }
      const value = ratingFromPointer(x, box, { ...options, dir: 'rtl' })
      expect(value).toBe(ratingFromPointer(left + right - x, box, options))
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(options.max)
      expect(value % options.step).toBe(0)
    }
  })
})

describe('ratingKeyboard', () => {
  it('mirrors only horizontal arrows, clips at both ends and respects min', () => {
    const keys = ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End']
    const options = { value: 2, step: 0.5, min: 1 }
    expect(keys.map(k => ratingKeyboard(k, options))).toEqual([2.5, 1.5, 2.5, 1.5, 1, 5])
    expect(keys.map(k => ratingKeyboard(k, { ...options, dir: 'rtl' }))).toEqual([1.5, 2.5, 2.5, 1.5, 1, 5])
    expect(ratingKeyboard('ArrowUp', { value: 0, max: 1, step: 10 })).toBe(1)
    expect(ratingKeyboard('ArrowDown', { value: 1, min: 1 })).toBe(1)
    expect(ratingKeyboard('ArrowDown', { value: 9 })).toBe(4)
    expect(ratingKeyboard('ArrowUp', { value: NaN, step: 0 })).toBe(1)
  })

  it('accepts just one in-range digit in each supported script', () => {
    const keys = ['0', '١', '۲', '5', '٦', '7', '10', ' ', 'Enter']
    expect(keys.map(k => ratingKeyboard(k, { value: 4 }))).toEqual([0, 1, 2, 5, null, null, null, null, null])
    expect(ratingKeyboard('٠', { value: 1, min: 1 })).toBeNull()
  })
})

it('clips the empty side of each zero-based foreground star', () => {
  expect([0, 1, 2, 3].map(i => starFill(i, 2.5))).toEqual([1, 1, 0.5, 0])
  expect(starFillStyle(1, 2.5)).toEqual({ clipPath: 'inset(0)' })
  expect(starFillStyle(2, 2.5)).toEqual({ clipPath: 'inset(0 50% 0 0)' })
  expect(starFillStyle(2, 2.5, 'rtl')).toEqual({ clipPath: 'inset(0 0 0 50%)' })
  expect(starFillStyle(3, 2.5, 'rtl')).toEqual({ clipPath: 'inset(0 0 0 100%)' })
})

it('formats digits and Arabic plurals for the scale', () => {
  expect(formatRatingText(3.5, 5)).toBe('3.5 of 5')
  expect(formatRatingText(3.5, 5, 'ar')).toBe('٣٫٥ من ٥ نجوم')
  expect(formatRatingText(2, 5, 'ar-EG-u-nu-latn')).toBe('2 من 5 نجوم')
  expect(formatRatingText(1, 1, 'ar_SA')).toBe('١ من نجمة واحدة')
  expect(formatRatingText(1, 2, 'ar')).toBe('١ من نجمتين')
  expect(formatRatingText(1, 12, 'ar')).toBe('١ من ١٢ نجمة')
  expect(formatRatingText(2, 3, 'bad locale')).toBe('2 of 3')
})

it('names a slider or image and keeps aria values in range', () => {
  expect(ratingAria({ value: 12, label: 'Taste' })).toEqual({
    role: 'slider', 'aria-label': 'Taste', 'aria-valuemin': 0, 'aria-valuemax': 5,
    'aria-valuenow': 5, 'aria-valuetext': '5 of 5', 'aria-readonly': 'false',
  })
  expect(ratingAria({ value: -1, readonly: true, max: 4 })).toMatchObject({
    role: 'img', 'aria-label': '0 of 4', 'aria-valuenow': 0, 'aria-readonly': 'true',
  })
})
