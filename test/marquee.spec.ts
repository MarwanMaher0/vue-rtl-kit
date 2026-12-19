import { describe, expect, it } from 'vitest'
import {
  marqueeAria,
  marqueeDirection,
  marqueeDuration,
  marqueeKeyframes,
  marqueeLoop,
  marqueeStyle,
} from '../src/marquee'
import type { MarqueeFlow } from '../src/marquee'

describe('marqueeDirection', () => {
  it('flows toward the inline end by default (RTL moves right to left)', () => {
    expect(marqueeDirection()).toBe('right')
    expect(marqueeDirection('end', 'ltr')).toBe('right')
    expect(marqueeDirection('end', 'rtl')).toBe('left')
    expect(marqueeDirection(undefined, 'rtl')).toBe('left')
  })

  it('reverses when flow is start', () => {
    expect(marqueeDirection('start', 'ltr')).toBe('left')
    expect(marqueeDirection('start', 'rtl')).toBe('right')
  })

  it('property: marqueeDirection(flow, rtl) is always the opposite of marqueeDirection(flow, ltr) for every flow', () => {
    const flows: readonly MarqueeFlow[] = ['start', 'end']
    for (const flow of flows) {
      const rtl = marqueeDirection(flow, 'rtl')
      const ltr = marqueeDirection(flow, 'ltr')
      expect(rtl === 'left' || rtl === 'right').toBe(true)
      expect(ltr === 'left' || ltr === 'right').toBe(true)
      expect(rtl).not.toBe(ltr)
      expect(rtl === 'left' ? 'right' : 'left').toBe(ltr)
    }
  })
})

describe('marqueeLoop', () => {
  it('computes copies to fill the container plus one, distance = contentWidth + gap, and shift = 100 / copies', () => {
    expect(marqueeLoop({ contentWidth: 200, containerWidth: 400 })).toEqual({
      copies: 3, // ceil(400 / 224) + 1 = 2 + 1 = 3
      distance: 224,
      shift: 100 / 3,
    })

    // Content wider than container: fills in 1 + 1 = 2 copies (meets minCopies = 2)
    expect(marqueeLoop({ contentWidth: 600, containerWidth: 400, gap: 24 })).toEqual({
      copies: 2,
      distance: 624,
      shift: 50,
    })
  })

  it('handles content narrower than the container without leaving gaps', () => {
    const result = marqueeLoop({ contentWidth: 80, containerWidth: 500, gap: 20 })
    // distance = 100, ceil(500 / 100) + 1 = 6
    expect(result.distance).toBe(100)
    expect(result.copies).toBe(6)
    expect(result.shift).toBeCloseTo(100 / 6, 8)
    expect(result.copies * result.distance).toBeGreaterThanOrEqual(500 + result.distance)
  })

  it('respects custom gap and minCopies', () => {
    expect(marqueeLoop({ contentWidth: 500, containerWidth: 200, gap: 0, minCopies: 4 })).toEqual({
      copies: 4,
      distance: 500,
      shift: 25,
    })
  })

  it('returns copies 1 and zero distance/shift for zero, negative, or NaN widths', () => {
    const empty = { copies: 1, distance: 0, shift: 0 }
    expect(marqueeLoop({ contentWidth: 0, containerWidth: 400 })).toEqual(empty)
    expect(marqueeLoop({ contentWidth: 200, containerWidth: 0 })).toEqual(empty)
    expect(marqueeLoop({ contentWidth: -10, containerWidth: 400 })).toEqual(empty)
    expect(marqueeLoop({ contentWidth: 200, containerWidth: -10 })).toEqual(empty)
    expect(marqueeLoop({ contentWidth: Number.NaN, containerWidth: 400 })).toEqual(empty)
    expect(marqueeLoop({ contentWidth: 200, containerWidth: Number.NaN })).toEqual(empty)
    expect(marqueeLoop({ contentWidth: Number.POSITIVE_INFINITY, containerWidth: 400 })).toEqual(empty)
  })

  it('sanitizes negative or non-finite gap and minCopies', () => {
    expect(marqueeLoop({ contentWidth: 100, containerWidth: 200, gap: -10, minCopies: Number.NaN })).toEqual({
      copies: 3,
      distance: 100,
      shift: 100 / 3,
    })
  })
})

describe('marqueeDuration', () => {
  it('computes seconds from distance and speed (default 60 px/s)', () => {
    expect(marqueeDuration({ distance: 600 })).toBe(10)
    expect(marqueeDuration({ distance: 600, speed: 30 })).toBe(20)
    expect(marqueeDuration({ distance: 900, speed: 120 })).toBe(7.5)
  })

  it('clamps duration between 5 and 240 seconds', () => {
    expect(marqueeDuration({ distance: 60, speed: 60 })).toBe(5)
    expect(marqueeDuration({ distance: 0, speed: 60 })).toBe(5)
    expect(marqueeDuration({ distance: -100, speed: 60 })).toBe(5)
    expect(marqueeDuration({ distance: 50000, speed: 60 })).toBe(240)
  })

  it('handles NaN and non-positive speed safely', () => {
    expect(marqueeDuration({ distance: 600, speed: 0 })).toBe(10)
    expect(marqueeDuration({ distance: 600, speed: -20 })).toBe(10)
    expect(marqueeDuration({ distance: 600, speed: Number.NaN })).toBe(10)
    expect(marqueeDuration({ distance: Number.NaN, speed: 60 })).toBe(5)
  })
})

describe('marqueeKeyframes', () => {
  it('emits a translate3d @keyframes rule for left and right directions', () => {
    const left = marqueeKeyframes('ticker-left', { direction: 'left', distance: 300 })
    expect(left).toContain('@keyframes ticker-left')
    expect(left).toContain('translate3d(0px, 0, 0)')
    expect(left).toContain('translate3d(-300px, 0, 0)')
    expect(left.indexOf('translate3d(0px')).toBeLessThan(left.indexOf('translate3d(-300px'))

    const right = marqueeKeyframes('ticker-right', { direction: 'right', distance: 300 })
    expect(right).toContain('@keyframes ticker-right')
    expect(right).toContain('translate3d(-300px, 0, 0)')
    expect(right).toContain('translate3d(0px, 0, 0)')
    expect(right.indexOf('translate3d(-300px')).toBeLessThan(right.indexOf('translate3d(0px'))
  })

  it('sanitizes keyframe name and non-finite/zero distance', () => {
    const safe = marqueeKeyframes('bad; } body { color: red', { direction: 'left', distance: Number.NaN })
    expect(safe).toMatch(/^@keyframes [A-Za-z0-9_-]+ \{/)
    expect(safe).not.toContain('body {')
    expect(safe).toContain('translate3d(0px, 0, 0)')
    expect(safe).not.toContain('-0px')
  })
})

describe('keyframe name sanitiser', () => {
  const nameOf = (rule: string): string => /^@keyframes (\S+) \{/.exec(rule)![1]!
  const validIdent = /^(?:-?[A-Za-z_][A-Za-z0-9_-]*)$/

  it.each(['1abc', '123', '--x', '--', '-', '-1', '-9lives', '', '   ', ';;;', '1;', 'none', 'inherit', '9-à'])(
    'never returns an invalid CSS identifier for %j',
    (input) => {
      const keyframes = nameOf(marqueeKeyframes(input, { direction: 'left', distance: 100 }))
      expect(keyframes).toMatch(validIdent)
      const style = marqueeStyle({ direction: 'left', duration: 10, paused: false, name: input })
      expect(style.animationName).toMatch(validIdent)
      expect(style.animationName).not.toBe('')
    },
  )

  it('keeps valid names unchanged', () => {
    expect(nameOf(marqueeKeyframes('custom-ticker_2', { direction: 'left', distance: 10 }))).toBe('custom-ticker_2')
    expect(nameOf(marqueeKeyframes('-vendor-x', { direction: 'left', distance: 10 }))).toBe('-vendor-x')
  })
})

describe('marqueeStyle', () => {
  it('returns animation none when reducedMotion is true', () => {
    expect(marqueeStyle({ direction: 'left', duration: 12, paused: false, reducedMotion: true })).toEqual({
      animation: 'none',
    })
  })

  it('returns linear infinite animation styles and reflects paused state', () => {
    expect(marqueeStyle({ direction: 'left', duration: 12, paused: false, reducedMotion: false })).toEqual({
      animationName: 'rtl-marquee-left',
      animationDuration: '12s',
      animationTimingFunction: 'linear',
      animationIterationCount: 'infinite',
      animationPlayState: 'running',
      willChange: 'transform',
    })

    expect(marqueeStyle({ direction: 'right', duration: 8, paused: true, name: 'custom-ticker' })).toEqual({
      animationName: 'custom-ticker',
      animationDuration: '8s',
      animationTimingFunction: 'linear',
      animationIterationCount: 'infinite',
      animationPlayState: 'paused',
      willChange: 'transform',
    })
  })
})

describe('marqueeAria', () => {
  it('returns role marquee with aria-live off by default and marks repeated copies aria-hidden', () => {
    const aria = marqueeAria({ label: 'Breaking news' })
    expect(aria.region).toEqual({
      role: 'marquee',
      'aria-live': 'off',
      'aria-label': 'Breaking news',
    })
    expect(aria.copy(0)).toEqual({})
    expect(aria.copy(1)).toEqual({ 'aria-hidden': true, inert: '' })
    expect(aria.copy(4)).toEqual({ 'aria-hidden': true, inert: '' })
  })

  it('omits aria-label when not given and respects custom live setting', () => {
    const aria = marqueeAria({ live: 'polite' })
    expect(aria.region).toEqual({
      role: 'marquee',
      'aria-live': 'polite',
    })
    expect('aria-label' in aria.region).toBe(false)
    expect(marqueeAria().region).toEqual({ role: 'marquee', 'aria-live': 'off' })
  })
})
