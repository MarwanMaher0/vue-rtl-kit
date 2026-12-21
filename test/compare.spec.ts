import { describe, expect, it } from 'vitest'
import { compareAria, compareClip, compareKeyboard, comparePosition } from '../src/compare'

function parseInset(clip: string): [number, number, number, number] {
  const match = /^inset\(([\d.]+)(?:%)? ([\d.]+)(?:%)? ([\d.]+)(?:%)? ([\d.]+)(?:%)?\)$/.exec(clip)
  if (!match) throw new Error(`Unexpected clip-path: ${clip}`)
  return [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])]
}

function visibleWidth(clip: string): number {
  const [, right, , left] = parseInset(clip)
  return 100 - right - left
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('comparePosition', () => {
  const rect = { left: 100, width: 400 }

  it('measures percent from inline start in LTR', () => {
    expect(comparePosition({ clientX: 100, rect, dir: 'ltr' })).toBe(0)
    expect(comparePosition({ clientX: 200, rect, dir: 'ltr' })).toBe(25)
    expect(comparePosition({ clientX: 300, rect, dir: 'ltr' })).toBe(50)
    expect(comparePosition({ clientX: 500, rect, dir: 'ltr' })).toBe(100)
  })

  it('measures percent from inline start (right edge) in RTL', () => {
    expect(comparePosition({ clientX: 500, rect, dir: 'rtl' })).toBe(0)
    expect(comparePosition({ clientX: 400, rect, dir: 'rtl' })).toBe(25)
    expect(comparePosition({ clientX: 300, rect, dir: 'rtl' })).toBe(50)
    expect(comparePosition({ clientX: 100, rect, dir: 'rtl' })).toBe(100)
  })

  it('defaults to LTR when dir is omitted', () => {
    expect(comparePosition({ clientX: 200, rect })).toBe(25)
  })

  it('clamps out-of-bounds pointer coordinates to 0..100', () => {
    expect(comparePosition({ clientX: 0, rect, dir: 'ltr' })).toBe(0)
    expect(comparePosition({ clientX: 900, rect, dir: 'ltr' })).toBe(100)
    expect(comparePosition({ clientX: 900, rect, dir: 'rtl' })).toBe(0)
    expect(comparePosition({ clientX: 0, rect, dir: 'rtl' })).toBe(100)
  })

  it('returns 0 instead of throwing when the rect is missing', () => {
    expect(comparePosition({ clientX: 200, rect: undefined as never })).toBe(0)
    expect(comparePosition({ clientX: 200, rect: null as never, dir: 'rtl' })).toBe(0)
  })

  it('returns 0 for invalid rect widths or non-finite inputs', () => {
    expect(comparePosition({ clientX: 200, rect: { left: 100, width: 0 }, dir: 'ltr' })).toBe(0)
    expect(comparePosition({ clientX: 200, rect: { left: 100, width: -50 }, dir: 'rtl' })).toBe(0)
    expect(comparePosition({ clientX: Number.NaN, rect, dir: 'ltr' })).toBe(0)
    expect(comparePosition({ clientX: Infinity, rect, dir: 'ltr' })).toBe(0)
    expect(comparePosition({ clientX: 200, rect: { left: Number.NaN, width: 400 }, dir: 'ltr' })).toBe(0)
    expect(comparePosition({ clientX: 200, rect: { left: 100, width: Infinity }, dir: 'ltr' })).toBe(0)
  })
})

describe('compareClip', () => {
  it('keeps before anchored at left in LTR', () => {
    expect(compareClip(0, 'ltr')).toEqual({ before: 'inset(0 100% 0 0)', after: 'inset(0 0 0 0%)' })
    expect(compareClip(25, 'ltr')).toEqual({ before: 'inset(0 75% 0 0)', after: 'inset(0 0 0 25%)' })
    expect(compareClip(100, 'ltr')).toEqual({ before: 'inset(0 0% 0 0)', after: 'inset(0 0 0 100%)' })
  })

  it('keeps before anchored at right (inline start) in RTL', () => {
    expect(compareClip(0, 'rtl')).toEqual({ before: 'inset(0 0 0 100%)', after: 'inset(0 0% 0 0)' })
    expect(compareClip(25, 'rtl')).toEqual({ before: 'inset(0 0 0 75%)', after: 'inset(0 25% 0 0)' })
    expect(compareClip(100, 'rtl')).toEqual({ before: 'inset(0 0 0 0%)', after: 'inset(0 100% 0 0)' })
  })

  it('clamps non-finite and out-of-range positions', () => {
    expect(compareClip(-20, 'ltr')).toEqual(compareClip(0, 'ltr'))
    expect(compareClip(140, 'rtl')).toEqual(compareClip(100, 'rtl'))
    expect(compareClip(Number.NaN, 'ltr')).toEqual(compareClip(0, 'ltr'))
    expect(compareClip(Infinity, 'ltr')).toEqual(compareClip(100, 'ltr'))
    expect(compareClip(-Infinity, 'rtl')).toEqual(compareClip(0, 'rtl'))
  })

  it('defaults to LTR when dir is omitted', () => {
    expect(compareClip(30)).toEqual(compareClip(30, 'ltr'))
  })

  it('property: comparePosition followed by compareClip is monotonic', () => {
    const rand = mulberry32(20261220)
    for (let trial = 0; trial < 200; trial++) {
      const left = -500 + rand() * 1000
      const width = 10 + rand() * 1200
      const rect = { left, width }
      const x1 = left - 100 + rand() * (width + 200)
      const x2 = left - 100 + rand() * (width + 200)
      const lowX = Math.min(x1, x2)
      const highX = Math.max(x1, x2)

      // LTR: moving right (higher clientX) never decreases position or visible before width
      const pLtrLow = comparePosition({ clientX: lowX, rect, dir: 'ltr' })
      const pLtrHigh = comparePosition({ clientX: highX, rect, dir: 'ltr' })
      expect(pLtrHigh).toBeGreaterThanOrEqual(pLtrLow)
      const clipLtrLow = compareClip(pLtrLow, 'ltr')
      const clipLtrHigh = compareClip(pLtrHigh, 'ltr')
      expect(visibleWidth(clipLtrHigh.before)).toBeGreaterThanOrEqual(visibleWidth(clipLtrLow.before) - 1e-9)
      expect(visibleWidth(clipLtrHigh.after)).toBeLessThanOrEqual(visibleWidth(clipLtrLow.after) + 1e-9)
      // Complementary layers cover 100%
      expect(visibleWidth(clipLtrLow.before) + visibleWidth(clipLtrLow.after)).toBeCloseTo(100, 9)
      // before stays pinned to left (left inset 0), after stays pinned to right (right inset 0)
      expect(parseInset(clipLtrLow.before)[3]).toBe(0)
      expect(parseInset(clipLtrLow.after)[1]).toBe(0)

      // RTL: moving left (lower clientX) never decreases position or visible before width
      const pRtlRight = comparePosition({ clientX: highX, rect, dir: 'rtl' })
      const pRtlLeft = comparePosition({ clientX: lowX, rect, dir: 'rtl' })
      expect(pRtlLeft).toBeGreaterThanOrEqual(pRtlRight)
      const clipRtlRight = compareClip(pRtlRight, 'rtl')
      const clipRtlLeft = compareClip(pRtlLeft, 'rtl')
      expect(visibleWidth(clipRtlLeft.before)).toBeGreaterThanOrEqual(visibleWidth(clipRtlRight.before) - 1e-9)
      expect(visibleWidth(clipRtlLeft.after)).toBeLessThanOrEqual(visibleWidth(clipRtlRight.after) + 1e-9)
      expect(visibleWidth(clipRtlLeft.before) + visibleWidth(clipRtlLeft.after)).toBeCloseTo(100, 9)
      // before stays pinned to right (right inset 0), after stays pinned to left (left inset 0)
      expect(parseInset(clipRtlLeft.before)[1]).toBe(0)
      expect(parseInset(clipRtlLeft.after)[3]).toBe(0)
    }
  })
})

describe('compareKeyboard', () => {
  it('adds on ArrowRight in LTR and subtracts on ArrowRight in RTL', () => {
    expect(compareKeyboard('ArrowRight', { position: 50, dir: 'ltr' })).toBe(55)
    expect(compareKeyboard('ArrowLeft', { position: 50, dir: 'ltr' })).toBe(45)
    expect(compareKeyboard('ArrowRight', { position: 50, dir: 'rtl' })).toBe(45)
    expect(compareKeyboard('ArrowLeft', { position: 50, dir: 'rtl' })).toBe(55)
  })

  it('supports ArrowUp, ArrowDown, PageUp, PageDown, Home and End', () => {
    expect(compareKeyboard('ArrowUp', { position: 50, dir: 'ltr' })).toBe(55)
    expect(compareKeyboard('ArrowUp', { position: 50, dir: 'rtl' })).toBe(55)
    expect(compareKeyboard('ArrowDown', { position: 50, dir: 'ltr' })).toBe(45)
    expect(compareKeyboard('ArrowDown', { position: 50, dir: 'rtl' })).toBe(45)
    expect(compareKeyboard('PageUp', { position: 50, dir: 'ltr' })).toBe(70)
    expect(compareKeyboard('PageDown', { position: 50, dir: 'rtl' })).toBe(30)
    expect(compareKeyboard('Home', { position: 50, dir: 'rtl' })).toBe(0)
    expect(compareKeyboard('End', { position: 50, dir: 'ltr' })).toBe(100)
  })

  it('honors custom step and bigStep and clamps to 0..100', () => {
    expect(compareKeyboard('ArrowRight', { position: 98, dir: 'ltr', step: 10 })).toBe(100)
    expect(compareKeyboard('ArrowRight', { position: 2, dir: 'rtl', step: 10 })).toBe(0)
    expect(compareKeyboard('PageUp', { position: 80, dir: 'ltr', bigStep: 30 })).toBe(100)
    expect(compareKeyboard('PageDown', { position: 10, dir: 'ltr', bigStep: 30 })).toBe(0)
  })

  it('falls back to default steps for invalid step values', () => {
    expect(compareKeyboard('ArrowRight', { position: 50, dir: 'ltr', step: 0 })).toBe(55)
    expect(compareKeyboard('PageUp', { position: 50, dir: 'ltr', bigStep: Number.NaN })).toBe(70)
  })

  it('returns null for unrelated keys', () => {
    expect(compareKeyboard('Enter', { position: 50, dir: 'ltr' })).toBeNull()
    expect(compareKeyboard('Escape', { position: 50, dir: 'rtl' })).toBeNull()
    expect(compareKeyboard('a', { position: 50, dir: 'ltr' })).toBeNull()
  })
})

describe('rounding and bidi marks', () => {
  it('rounds clip-path percentages to 4 decimals instead of printing float noise', () => {
    expect(compareClip(33.33333, 'ltr')).toEqual({ before: 'inset(0 66.6667% 0 0)', after: 'inset(0 0 0 33.3333%)' })
    expect(compareClip(33.33333, 'rtl')).toEqual({ before: 'inset(0 0 0 66.6667%)', after: 'inset(0 33.3333% 0 0)' })
    expect(compareClip(99.9, 'ltr')).toEqual({ before: 'inset(0 0.1% 0 0)', after: 'inset(0 0 0 99.9%)' })
    expect(compareClip(99.9, 'rtl')).toEqual({ before: 'inset(0 0 0 0.1%)', after: 'inset(0 99.9% 0 0)' })
    // Whole numbers and the ends are untouched.
    expect(compareClip(0).before).toBe('inset(0 100% 0 0)')
    expect(compareClip(100).before).toBe('inset(0 0% 0 0)')
    expect(compareClip(25).after).toBe('inset(0 0 0 25%)')
    for (const p of [0.1, 0.7, 33.33333, 66.666666, 99.9, 12.3456789]) {
      expect(compareClip(p).before).not.toMatch(/\d\.\d{5,}/)
      expect(compareClip(p, 'rtl').after).not.toMatch(/\d\.\d{5,}/)
    }
  })

  it('rounds aria-valuenow to 4 decimals', () => {
    expect(compareAria(33.33333)['aria-valuenow']).toBe(33.3333)
    expect(compareAria(99.9)['aria-valuenow']).toBe(99.9)
    expect(compareAria(0.09999999999999432)['aria-valuenow']).toBe(0.1)
    expect(compareAria(50)['aria-valuenow']).toBe(50)
  })

  it('strips bidi marks from aria-valuetext and keeps the exact text', () => {
    expect(compareAria(33.3333, { locale: 'ar' })['aria-valuetext']).toBe('\u0663\u0663\u066B\u0663\u066A')
    expect(compareAria(50, { locale: 'ar-EG' })['aria-valuetext']).toBe('\u0665\u0660\u066A')
    expect(compareAria(33.3333, { locale: 'ar-EG-u-nu-latn' })['aria-valuetext']).toBe('33.3%')
    expect(compareAria(50, { locale: 'en' })['aria-valuetext']).toBe('50%')
    for (const locale of ['ar', 'ar-SA', 'ar-EG-u-nu-latn', 'en', 'fa', 'he']) {
      expect(compareAria(41, { locale })['aria-valuetext']).not.toMatch(/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/)
    }
  })
})

describe('compareAria', () => {
  it('returns slider role, bounds, value and English valuetext', () => {
    const aria = compareAria(40, { label: 'Before and after', locale: 'en' })
    expect(aria).toEqual({
      role: 'slider',
      'aria-label': 'Before and after',
      'aria-orientation': 'horizontal',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
      'aria-valuenow': 40,
      'aria-valuetext': '40%',
    })
  })

  it('formats valuetext with Arabic-Indic digits for ar locales', () => {
    const aria = compareAria(50, { locale: 'ar' })
    expect(aria.role).toBe('slider')
    expect(aria['aria-label']).toBe('مقارنة الصور')
    expect(aria['aria-valuenow']).toBe(50)
    expect(aria['aria-valuetext']).toContain('٥٠')
  })

  it('respects explicit numbering system overrides and malformed locales', () => {
    const latn = compareAria(50, { locale: 'ar-EG-u-nu-latn' })
    expect(latn['aria-valuetext']).toContain('50')
    expect(() => compareAria(50, { locale: 'not a locale!' })).not.toThrow()
    expect(compareAria(50, { locale: 'not a locale!' })['aria-valuetext']).toBe('50%')
  })

  it('clamps out-of-range and NaN values', () => {
    expect(compareAria(-10)['aria-valuenow']).toBe(0)
    expect(compareAria(140)['aria-valuenow']).toBe(100)
    expect(compareAria(Number.NaN)['aria-valuenow']).toBe(0)
  })
})
