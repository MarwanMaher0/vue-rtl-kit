import { describe, expect, it } from 'vitest'
import { switchAria, switchDragEnd, switchKeyboard, switchThumbOffset } from '../src'
import type { Direction, SwitchAria, SwitchAriaOptions, SwitchDragEndOptions, SwitchKeyboardOptions, SwitchOffsetOptions } from '../src'

/** Deterministic PRNG so property failures replay. */
function mulberry32(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('switchThumbOffset', () => {
  it('moves the checked thumb by +travel in LTR and -travel in RTL', () => {
    expect(switchThumbOffset(false, 'ltr', { travel: 24 })).toBe(0)
    expect(switchThumbOffset(false, 'rtl', { travel: 24 })).toBe(0)
    expect(switchThumbOffset(true, 'ltr', { travel: 24 })).toBe(24)
    expect(switchThumbOffset(true, 'rtl', { travel: 24 })).toBe(-24)
    expect(switchThumbOffset(true, 'ltr', { travel: 0 })).toBe(0)
  })

  it('defaults to LTR and 20 pixels and normalises invalid travel', () => {
    expect(switchThumbOffset(true)).toBe(20)
    expect(switchThumbOffset(true, 'ltr')).toBe(20)
    expect(switchThumbOffset(true, 'rtl')).toBe(-20)
    expect(switchThumbOffset(true, 'rtl', {})).toBe(-20)
    expect(switchThumbOffset(true, 'ltr', { travel: Number.NaN })).toBe(20)
    expect(switchThumbOffset(true, 'rtl', { travel: -10 })).toBe(0)
    expect(switchThumbOffset(true, 'ltr', { travel: Infinity })).toBe(20)
  })

  it('accepts the documented option and return types', () => {
    const options: SwitchOffsetOptions = { travel: 30 }
    const offset: number = switchThumbOffset(true, 'rtl', options)
    expect(offset).toBe(-30)
  })
})

describe('switchDragEnd', () => {
  const base: SwitchDragEndOptions = { startX: 100, currentX: 100, dir: 'ltr', travel: 20, checked: false }

  it('turns on toward the inline end and off toward the inline start', () => {
    // LTR: inline end is to the right.
    expect(switchDragEnd({ ...base, currentX: 110 })).toBe(true)
    expect(switchDragEnd({ ...base, currentX: 120, checked: true })).toBe(true)
    expect(switchDragEnd({ ...base, currentX: 90, checked: true })).toBe(false)
    expect(switchDragEnd({ ...base, currentX: 80, checked: false })).toBe(false)
    // RTL: inline end is to the left.
    expect(switchDragEnd({ ...base, dir: 'rtl', currentX: 90 })).toBe(true)
    expect(switchDragEnd({ ...base, dir: 'rtl', currentX: 110, checked: true })).toBe(false)
  })

  it('keeps the starting state for a short drag or non-finite coordinates', () => {
    expect(switchDragEnd({ ...base, currentX: 109, checked: false })).toBe(false)
    expect(switchDragEnd({ ...base, currentX: 109, checked: true })).toBe(true)
    expect(switchDragEnd({ ...base, currentX: 91, checked: true })).toBe(true)
    expect(switchDragEnd({ ...base, dir: 'rtl', currentX: 91, checked: false })).toBe(false)
    expect(switchDragEnd({ ...base, currentX: Number.NaN, checked: true })).toBe(true)
    expect(switchDragEnd({ ...base, startX: Number.NaN, currentX: 200, checked: false })).toBe(false)
    expect(switchDragEnd({ ...base, currentX: 150, checked: true, travel: Number.NaN })).toBe(true)
  })

  it('uses half the travel as the threshold and handles custom travel', () => {
    expect(switchDragEnd({ ...base, travel: 40, currentX: 119, checked: false })).toBe(false)
    expect(switchDragEnd({ ...base, travel: 40, currentX: 120, checked: false })).toBe(true)
    expect(switchDragEnd({ ...base, travel: 0, currentX: 101, checked: false })).toBe(true)
    expect(switchDragEnd({ ...base, travel: 0, currentX: 100, checked: true })).toBe(true)
  })

  it('property: mirroring direction and the physical delta gives the same result', () => {
    const random = mulberry32(0x5A17C)
    for (let run = 0; run < 3000; run++) {
      const travel = Math.round(random() * 80)
      const dir: Direction = random() < 0.5 ? 'rtl' : 'ltr'
      const checked = random() < 0.5
      const startX = Math.round((random() - 0.5) * 500)
      const delta = (random() - 0.5) * 200
      const currentX = startX + delta
      const here = switchDragEnd({ startX, currentX, dir, travel, checked })
      const mirroredDir: Direction = dir === 'rtl' ? 'ltr' : 'rtl'
      expect(switchDragEnd({ startX, currentX: startX - delta, dir: mirroredDir, travel, checked })).toBe(here)
      // Beyond half the travel, the target end decides the state in both directions.
      if (Math.abs(delta) >= travel / 2 && delta !== 0) {
        const towardEnd = (dir === 'ltr' ? delta : -delta) > 0
        expect({ dir, travel, delta, result: here }).toEqual({ dir, travel, delta, result: towardEnd })
      }
      else if (Math.abs(delta) < travel / 2) {
        expect(here).toBe(checked)
      }
    }
  })
})

describe('switchKeyboard', () => {
  const keys = (dir: Direction, checked = false): SwitchKeyboardOptions => ({ checked, dir })

  it('toggles on Space and Enter', () => {
    expect(switchKeyboard(' ', keys('ltr'))).toBe(true)
    expect(switchKeyboard(' ', keys('ltr', true))).toBe(false)
    expect(switchKeyboard('Space', keys('rtl'))).toBe(true)
    expect(switchKeyboard('Spacebar', keys('rtl', true))).toBe(false)
    expect(switchKeyboard('Enter', keys('ltr'))).toBe(true)
    expect(switchKeyboard('Enter', keys('rtl', true))).toBe(false)
  })

  it('turns on toward the inline end with arrows and off toward the start', () => {
    expect(switchKeyboard('ArrowRight', keys('ltr'))).toBe(true)
    expect(switchKeyboard('ArrowRight', keys('rtl'))).toBe(false)
    expect(switchKeyboard('ArrowLeft', keys('ltr'))).toBe(false)
    expect(switchKeyboard('ArrowLeft', keys('rtl'))).toBe(true)
    expect(switchKeyboard('ArrowRight', keys('rtl', true))).toBe(false)
    expect(switchKeyboard('ArrowLeft', keys('ltr', true))).toBe(false)
  })

  it('returns null for keys it does not handle', () => {
    for (const key of ['Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'a', 'Spacebar ']) {
      expect(switchKeyboard(key, keys('ltr'))).toBeNull()
    }
  })
})

describe('switchAria', () => {
  it('returns role switch and a string aria-checked', () => {
    expect(switchAria(false)).toEqual({ role: 'switch', 'aria-checked': 'false' })
    expect(switchAria(true)).toEqual({ role: 'switch', 'aria-checked': 'true' })
  })

  it('adds optional label, disabled and read-only attributes only when set', () => {
    const options: SwitchAriaOptions = { label: 'الإشعارات', disabled: true, readOnly: true }
    const aria: SwitchAria = switchAria(true, options)
    expect(aria).toEqual({
      'role': 'switch',
      'aria-checked': 'true',
      'aria-label': 'الإشعارات',
      'aria-disabled': 'true',
      'aria-readonly': 'true',
    })
    expect(switchAria(false, { label: '' })).toEqual({ role: 'switch', 'aria-checked': 'false', 'aria-label': '' })
    expect(switchAria(false, { disabled: false, readOnly: false })).toEqual({ role: 'switch', 'aria-checked': 'false' })
  })
})

describe('switch property checks', () => {
  it('thumb offsets are exact negatives across directions and zero when off', () => {
    const random = mulberry32(0x0FF5E7)
    for (let run = 0; run < 2000; run++) {
      const travel = 1 + random() * 120
      const checked = random() < 0.5
      const ltr = switchThumbOffset(checked, 'ltr', { travel })
      const rtl = switchThumbOffset(checked, 'rtl', { travel })
      if (!checked) {
        expect(ltr).toBe(0)
        expect(rtl).toBe(0)
      }
      else {
        expect(rtl).toBe(-ltr)
      }
      expect(switchThumbOffset(true, 'ltr', { travel })).toBe(travel)
    }
  })

  it('toggling with Space or Enter twice returns the starting state', () => {
    const random = mulberry32(0xC0FFEE)
    for (let run = 0; run < 1000; run++) {
      const dir: Direction = random() < 0.5 ? 'rtl' : 'ltr'
      const checked = random() < 0.5
      for (const key of [' ', 'Enter']) {
        const once = switchKeyboard(key, { checked, dir })
        expect(once).toBe(!checked)
        expect(switchKeyboard(key, { checked: once!, dir })).toBe(checked)
      }
    }
  })
})
