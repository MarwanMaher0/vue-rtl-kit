import { describe, expect, it } from 'vitest'
import {
  tabAria,
  tabIndicator,
  tabKeyboard,
  tabScrollTarget,
} from '../src'
import type { TabActivation, TabOrientation, TabRect } from '../src'
import { isTabDisabled } from '../src/tabs'

describe('tabKeyboard', () => {
  it('moves toward inline-end on ArrowRight in LTR and wraps at both ends', () => {
    expect(tabKeyboard('ArrowRight', { index: 0, count: 3, dir: 'ltr' })).toEqual({ index: 1, activate: true })
    expect(tabKeyboard('ArrowRight', { index: 2, count: 3, dir: 'ltr' })).toEqual({ index: 0, activate: true })
    expect(tabKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'ltr' })).toEqual({ index: 2, activate: true })
    expect(tabKeyboard('ArrowLeft', { index: 2, count: 3, dir: 'ltr' })).toEqual({ index: 1, activate: true })
  })

  it('mirrors horizontal arrows in RTL: ArrowLeft moves next and ArrowRight moves previous', () => {
    expect(tabKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'rtl' })).toEqual({ index: 1, activate: true })
    expect(tabKeyboard('ArrowLeft', { index: 2, count: 3, dir: 'rtl' })).toEqual({ index: 0, activate: true })
    expect(tabKeyboard('ArrowRight', { index: 0, count: 3, dir: 'rtl' })).toEqual({ index: 2, activate: true })
    expect(tabKeyboard('ArrowRight', { index: 2, count: 3, dir: 'rtl' })).toEqual({ index: 1, activate: true })
  })

  it('jumps to first and last enabled tabs on Home and End', () => {
    expect(tabKeyboard('Home', { index: 2, count: 4, dir: 'rtl' })).toEqual({ index: 0, activate: true })
    expect(tabKeyboard('End', { index: 0, count: 4, dir: 'rtl' })).toEqual({ index: 3, activate: true })
    expect(tabKeyboard('Home', { index: 2, count: 4, dir: 'rtl', disabled: [0] })).toEqual({ index: 1, activate: true })
    expect(tabKeyboard('End', { index: 0, count: 4, dir: 'rtl', disabled: [3] })).toEqual({ index: 2, activate: true })
  })

  it('uses ArrowUp and ArrowDown only when orientation is vertical', () => {
    expect(tabKeyboard('ArrowDown', { index: 0, count: 3, dir: 'rtl', orientation: 'vertical' }))
      .toEqual({ index: 1, activate: true })
    expect(tabKeyboard('ArrowUp', { index: 0, count: 3, dir: 'rtl', orientation: 'vertical' }))
      .toEqual({ index: 2, activate: true })
    expect(tabKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'rtl', orientation: 'vertical' }))
      .toEqual({ index: 0, activate: false })
    expect(tabKeyboard('ArrowRight', { index: 1, count: 3, dir: 'ltr', orientation: 'vertical' }))
      .toEqual({ index: 1, activate: false })
    expect(tabKeyboard('ArrowUp', { index: 1, count: 3, dir: 'rtl', orientation: 'horizontal' }))
      .toEqual({ index: 1, activate: false })
  })

  it('supports manual activation mode with Enter and Space', () => {
    expect(tabKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'rtl', activation: 'manual' }))
      .toEqual({ index: 1, activate: false })
    expect(tabKeyboard('Home', { index: 2, count: 3, dir: 'rtl', activation: 'manual' }))
      .toEqual({ index: 0, activate: false })
    expect(tabKeyboard('End', { index: 0, count: 3, dir: 'rtl', activation: 'manual' }))
      .toEqual({ index: 2, activate: false })
    expect(tabKeyboard('Enter', { index: 1, count: 3, dir: 'rtl', activation: 'manual' }))
      .toEqual({ index: 1, activate: true })
    expect(tabKeyboard(' ', { index: 2, count: 3, dir: 'rtl', activation: 'manual' }))
      .toEqual({ index: 2, activate: true })
    expect(tabKeyboard('Enter', { index: 1, count: 3, dir: 'rtl', activation: 'manual', disabled: [1] }))
      .toEqual({ index: -1, activate: false })
    expect(tabKeyboard(' ', { index: -1, count: 3, dir: 'rtl', activation: 'manual' }))
      .toEqual({ index: -1, activate: false })
  })

  it('skips disabled tabs with wrap-around across array, boolean mask, and Set formats', () => {
    expect(tabKeyboard('ArrowLeft', { index: 0, count: 4, dir: 'rtl', disabled: [1, 2] }))
      .toEqual({ index: 3, activate: true })
    expect(tabKeyboard('ArrowLeft', { index: 2, count: 4, dir: 'rtl', disabled: [false, false, false, true] }))
      .toEqual({ index: 0, activate: true })
    expect(tabKeyboard('ArrowRight', { index: 1, count: 4, dir: 'rtl', disabled: new Set([0, 3]) }))
      .toEqual({ index: 2, activate: true })
    expect(isTabDisabled(1)).toBe(false)
  })

  it('returns -1 for empty, non-positive, non-finite, or all-disabled tab lists', () => {
    expect(tabKeyboard('ArrowLeft', { index: 0, count: 0, dir: 'rtl' })).toEqual({ index: -1, activate: false })
    expect(tabKeyboard('ArrowRight', { index: 0, count: -3, dir: 'ltr' })).toEqual({ index: -1, activate: false })
    expect(tabKeyboard('Home', { index: 0, count: Number.NaN, dir: 'rtl' })).toEqual({ index: -1, activate: false })
    expect(tabKeyboard('ArrowLeft', { index: 0, count: 3, dir: 'rtl', disabled: [0, 1, 2] }))
      .toEqual({ index: -1, activate: false })
    expect(tabKeyboard('Home', { index: 0, count: 2, dir: 'rtl', disabled: [true, true] }))
      .toEqual({ index: -1, activate: false })
    expect(tabKeyboard('Tab', { index: 0, count: 2, dir: 'rtl', disabled: [0, 1] }))
      .toEqual({ index: -1, activate: false })
  })

  it('recovers cleanly when starting from an out-of-range index or unhandled key', () => {
    expect(tabKeyboard('ArrowLeft', { index: -1, count: 3, dir: 'rtl' })).toEqual({ index: 0, activate: true })
    expect(tabKeyboard('ArrowRight', { index: -1, count: 3, dir: 'rtl' })).toEqual({ index: 2, activate: true })
    expect(tabKeyboard('ArrowLeft', { index: Number.NaN, count: 3, dir: 'rtl' })).toEqual({ index: 0, activate: true })
    expect(tabKeyboard('Tab', { index: 1, count: 3, dir: 'rtl' })).toEqual({ index: 1, activate: false })
    expect(tabKeyboard('Escape', { index: 5, count: 3, dir: 'rtl' })).toEqual({ index: -1, activate: false })
  })

  it('property: tabKeyboard in rtl with ArrowRight equals ltr with ArrowLeft across randomized inputs', () => {
    // Deterministic PRNG (Mulberry32) so failures are 100% reproducible.
    let seed = 0x5EED_2026
    const rand = () => {
      seed |= 0
      seed = (seed + 0x6D2B79F5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }

    const orientations: TabOrientation[] = ['horizontal', 'vertical']
    const activations: TabActivation[] = ['auto', 'manual']

    for (let trial = 0; trial < 500; trial++) {
      const count = Math.floor(rand() * 12) // 0..11, including empty list
      const index = Math.floor(rand() * (count + 4)) - 2 // -2..count+1
      const orientation = orientations[rand() < 0.75 ? 0 : 1]!
      const activation = activations[rand() < 0.5 ? 0 : 1]!
      const disabled: number[] = []
      for (let i = 0; i < count; i++) {
        if (rand() < 0.35) disabled.push(i)
      }

      const rtlRight = tabKeyboard('ArrowRight', {
        index,
        count,
        dir: 'rtl',
        orientation,
        activation,
        disabled,
      })
      const ltrLeft = tabKeyboard('ArrowLeft', {
        index,
        count,
        dir: 'ltr',
        orientation,
        activation,
        disabled,
      })
      expect(rtlRight).toEqual(ltrLeft)

      const rtlLeft = tabKeyboard('ArrowLeft', {
        index,
        count,
        dir: 'rtl',
        orientation,
        activation,
        disabled,
      })
      const ltrRight = tabKeyboard('ArrowRight', {
        index,
        count,
        dir: 'ltr',
        orientation,
        activation,
        disabled,
      })
      expect(rtlLeft).toEqual(ltrRight)
    }
  })
})

describe('tabIndicator', () => {
  it('measures insetInlineStart from left edge in LTR and right edge in RTL', () => {
    const container: TabRect = { left: 100, width: 300 }
    const ltrRects: TabRect[] = [
      { left: 100, width: 80 },
      { left: 180, width: 100 },
      { left: 280, width: 120 },
    ]
    expect(tabIndicator(ltrRects, 0, { dir: 'ltr', container })).toEqual({ insetInlineStart: 0, inlineSize: 80 })
    expect(tabIndicator(ltrRects, 1, { dir: 'ltr', container })).toEqual({ insetInlineStart: 80, inlineSize: 100 })
    expect(tabIndicator(ltrRects, 2, { dir: 'ltr', container })).toEqual({ insetInlineStart: 180, inlineSize: 120 })

    // Exact RTL mirror inside [100..400]
    const rtlRects: TabRect[] = [
      { left: 320, width: 80 },
      { left: 220, width: 100 },
      { left: 100, width: 120 },
    ]
    expect(tabIndicator(rtlRects, 0, { dir: 'rtl', container })).toEqual({ insetInlineStart: 0, inlineSize: 80 })
    expect(tabIndicator(rtlRects, 1, { dir: 'rtl', container })).toEqual({ insetInlineStart: 80, inlineSize: 100 })
    expect(tabIndicator(rtlRects, 2, { dir: 'rtl', container })).toEqual({ insetInlineStart: 180, inlineSize: 120 })
  })

  it('returns zeroed geometry for out-of-range or non-finite rects', () => {
    const container: TabRect = { left: 0, width: 200 }
    expect(tabIndicator([], 0, { dir: 'rtl', container })).toEqual({ insetInlineStart: 0, inlineSize: 0 })
    expect(tabIndicator([{ left: 0, width: 50 }], -1, { dir: 'rtl', container }))
      .toEqual({ insetInlineStart: 0, inlineSize: 0 })
    expect(tabIndicator([{ left: 0, width: 50 }], 1.5, { dir: 'rtl', container }))
      .toEqual({ insetInlineStart: 0, inlineSize: 0 })
    expect(tabIndicator([{ left: Number.NaN, width: 50 }], 0, { dir: 'ltr', container }))
      .toEqual({ insetInlineStart: 0, inlineSize: 0 })
    expect(tabIndicator([{ left: 10, width: 50 }], 0, { dir: 'ltr', container: { left: 0, width: Number.POSITIVE_INFINITY } }))
      .toEqual({ insetInlineStart: 0, inlineSize: 0 })
    expect(tabIndicator([{ left: 10, width: -5 }], 0, { dir: 'ltr', container: { left: 10, width: 100 } }))
      .toEqual({ insetInlineStart: 0, inlineSize: 0 })
  })
})

describe('tabScrollTarget', () => {
  it('keeps scrollStart unchanged when active tab is already in view with padding', () => {
    const viewport: TabRect = { left: 100, width: 300 }
    const ltrRects: TabRect[] = [
      { left: 70, width: 80 },
      { left: 150, width: 90 },
      { left: 240, width: 90 },
    ]
    expect(tabScrollTarget(ltrRects, 1, { dir: 'ltr', viewport, scrollStart: 30 })).toBe(30)

    const rtlRects: TabRect[] = [
      { left: 350, width: 80 },
      { left: 260, width: 90 },
      { left: 170, width: 90 },
    ]
    expect(tabScrollTarget(rtlRects, 1, { dir: 'rtl', viewport, scrollStart: 30 })).toBe(30)
  })

  it('scrolls forward toward inline-end and backward toward inline-start in both LTR and RTL', () => {
    const viewport: TabRect = { left: 100, width: 300 }

    // Overflowing inline-end at scrollStart = 0:
    // LTR: tab at 380..480 (relEnd = 380 > 300 - 16) -> target = 380 + 16 - 300 = 96
    expect(tabScrollTarget([{ left: 380, width: 100 }], 0, {
      dir: 'ltr',
      viewport,
      scrollStart: 0,
      padding: 16,
    })).toBe(96)

    // RTL mirror: viewport right is 400; tab at 20..120 -> relStart = 400 - 120 = 280, tabEnd = 380 -> target = 96
    expect(tabScrollTarget([{ left: 20, width: 100 }], 0, {
      dir: 'rtl',
      viewport,
      scrollStart: 0,
      padding: 16,
    })).toBe(96)

    // Overflowing inline-start at scrollStart = 200:
    // LTR: tab clipped on left at 60..140 (relStart = -40, tabStart = 160) -> target = 160 - 16 = 144
    expect(tabScrollTarget([{ left: 60, width: 80 }], 0, {
      dir: 'ltr',
      viewport,
      scrollStart: 200,
      padding: 16,
    })).toBe(144)

    // RTL mirror: tab clipped on right at 360..440 (rRight = 440, relStart = 400 - 440 = -40, tabStart = 160) -> target = 144
    expect(tabScrollTarget([{ left: 360, width: 80 }], 0, {
      dir: 'rtl',
      viewport,
      scrollStart: 200,
      padding: 16,
    })).toBe(144)
  })

  it('handles numeric viewport, oversized tabs, narrow viewports, and invalid inputs', () => {
    // Numeric viewport width (container at left: 0)
    expect(tabScrollTarget([{ left: 250, width: 100 }], 0, {
      dir: 'ltr',
      viewport: 300,
      scrollStart: 0,
      padding: 16,
    })).toBe(66)

    // Oversized tab wider than viewport - 2 * padding aligns inline-start
    expect(tabScrollTarget([{ left: 50, width: 290 }], 0, {
      dir: 'ltr',
      viewport: 300,
      scrollStart: 40,
      padding: 16,
    })).toBe(74)

    // Narrow viewport clamps padding to viewport / 2 (10px instead of 16px: 15 - 10 = 5)
    expect(tabScrollTarget([{ left: 15, width: 10 }], 0, {
      dir: 'ltr',
      viewport: 20,
      scrollStart: 0,
      padding: 16,
    })).toBe(5)

    // Invalid inputs return sanitized scrollStart
    expect(tabScrollTarget([], 0, { dir: 'rtl', viewport: 300, scrollStart: 25 })).toBe(25)
    expect(tabScrollTarget([{ left: 0, width: 50 }], 0, { dir: 'rtl', viewport: 0, scrollStart: 25 })).toBe(25)
    expect(tabScrollTarget([{ left: Number.NaN, width: 50 }], 0, { dir: 'rtl', viewport: 300, scrollStart: -10 })).toBe(0)
    expect(tabScrollTarget([{ left: 10, width: 50 }], 0, {
      dir: 'ltr',
      viewport: 300,
      scrollStart: Number.NaN,
      padding: Number.NaN,
    })).toBe(0)
  })
})

describe('tabAria', () => {
  it('returns linked tabProps and panelProps for selected and unselected tabs', () => {
    expect(tabAria({ id: 'account', index: 0, selected: true })).toEqual({
      tabProps: {
        role: 'tab',
        id: 'account-tab-0',
        'aria-selected': 'true',
        'aria-controls': 'account-panel-0',
        tabindex: 0,
      },
      panelProps: {
        role: 'tabpanel',
        id: 'account-panel-0',
        'aria-labelledby': 'account-tab-0',
        hidden: false,
      },
    })

    expect(tabAria({ id: 'account', index: 2, selected: false, panelId: 'custom-panel' })).toEqual({
      tabProps: {
        role: 'tab',
        id: 'account-tab-2',
        'aria-selected': 'false',
        'aria-controls': 'custom-panel',
        tabindex: -1,
      },
      panelProps: {
        role: 'tabpanel',
        id: 'custom-panel',
        'aria-labelledby': 'account-tab-2',
        hidden: true,
      },
    })
  })

  it('falls back to default prefix when id is omitted or empty', () => {
    const first = tabAria({ index: 1, selected: false })
    expect(first.tabProps.id).toBe('rtl-tabs-tab-1')
    expect(first.panelProps.id).toBe('rtl-tabs-panel-1')

    const empty = tabAria({ id: '', index: 0, selected: true })
    expect(empty.tabProps.id).toBe('rtl-tabs-tab-0')
  })
})
