import { describe, expect, it } from 'vitest'
import { progressInline, stepKeyboard, stepStates, stepperAria, stepProgressLabel } from '../src'
import type { StepState } from '../src'

describe('progressInline', () => {
  it('grows the fill from the inline start of the direction', () => {
    expect(progressInline(40)).toEqual({ ratio: 0.4, percent: 40, scaleX: 0.4, transformOrigin: 'left' })
    expect(progressInline(40, { dir: 'rtl' })).toEqual({ ratio: 0.4, percent: 40, scaleX: 0.4, transformOrigin: 'right' })
    expect(progressInline(0, { dir: 'rtl' }).transformOrigin).toBe('right')
    expect(progressInline(100, { min: 0, max: 1 }).ratio).toBe(1)
  })

  it('treats NaN and non-numbers as an empty fill', () => {
    for (const value of [Number.NaN, undefined as unknown as number, null as unknown as number, 'x' as unknown as number]) {
      expect(progressInline(value)).toEqual({ ratio: 0, percent: 0, scaleX: 0, transformOrigin: 'left' })
      expect(progressInline(value, { dir: 'rtl' }).ratio).toBe(0)
    }
  })

  it('clamps into the range, swaps a reversed range and survives non-finite bounds', () => {
    expect(progressInline(-20).ratio).toBe(0)
    expect(progressInline(140).ratio).toBe(1)
    expect(progressInline(250, { min: 100, max: 200 })).toMatchObject({ ratio: 1, percent: 100 })
    expect(progressInline(150, { min: 100, max: 200 }).ratio).toBe(0.5)
    expect(progressInline(150, { min: 200, max: 100 }).ratio).toBe(0.5)
    expect(progressInline(-50, { min: 200, max: 100 }).ratio).toBe(0)
    expect(progressInline(5, { min: Number.NaN, max: Number.POSITIVE_INFINITY }).ratio).toBe(0.05)
    expect(progressInline(5, { min: Number.NEGATIVE_INFINITY, max: Number.NaN }).ratio).toBe(0.05)
    expect(progressInline(7, { min: 7, max: 7 })).toEqual({ ratio: 0, percent: 0, scaleX: 0, transformOrigin: 'left' })
    expect(progressInline(9, { min: 9, max: 9, dir: 'rtl' }).ratio).toBe(0)
    expect(progressInline(Number.POSITIVE_INFINITY).ratio).toBe(1)
    expect(progressInline(Number.NEGATIVE_INFINITY).ratio).toBe(0)
  })

  it('never returns a ratio outside 0..1', () => {
    for (let i = 0; i < 200; i++) {
      const value = (i - 100) * 1.37
      const result = progressInline(value, { min: -10, max: 10, dir: i % 2 ? 'rtl' : 'ltr' })
      expect(result.ratio).toBeGreaterThanOrEqual(0)
      expect(result.ratio).toBeLessThanOrEqual(1)
      expect(result.scaleX).toBe(result.ratio)
      expect(result.percent).toBeCloseTo(result.ratio * 100, 10)
      expect(result.transformOrigin).toBe(i % 2 ? 'right' : 'left')
    }
  })
})

const ids = (states: readonly StepState[]): string[] => states.map(state => state.id)

describe('stepStates', () => {
  it('resolves done, current, upcoming, error and skipped in logical order', () => {
    const states = stepStates(['a', 'b', 'c', 'd', 'e'], {
      current: 'c',
      completed: ['a'],
      errors: ['b'],
      optional: ['d'],
    })
    expect(ids(states)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(states.map(state => state.index)).toEqual([0, 1, 2, 3, 4])
    expect(states.map(state => state.status)).toEqual(['done', 'error', 'current', 'upcoming', 'upcoming'])
    expect(states.every(state => typeof state.reachable === 'boolean')).toBe(true)
  })

  it('marks a passed optional step as skipped and an errored step even when completed', () => {
    const states = stepStates([{ id: 'a' }, { id: 'b', optional: true }, { id: 'c' }], {
      current: 'c',
      completed: ['a', 'b'],
      errors: ['a'],
    })
    expect(states.map(state => state.status)).toEqual(['error', 'done', 'current'])

    const skipped = stepStates(['a', { id: 'b', optional: true }, 'c'], { current: 'c', completed: ['a'] })
    expect(skipped.map(state => state.status)).toEqual(['done', 'skipped', 'current'])
  })

  it('keeps the current step current even when it is in errors', () => {
    const states = stepStates(['a', 'b'], { current: 'b', errors: ['b'], completed: ['a'] })
    expect(states.map(state => state.status)).toEqual(['done', 'current'])
  })

  it('unlocks linear steps only up to the first uncompleted required step', () => {
    const steps = ['a', 'b', 'c', 'd']
    expect(stepStates(steps, { current: 'b', completed: ['a'] }).map(state => state.reachable))
      .toEqual([true, true, false, false])
    expect(stepStates(steps, { current: 'b', completed: ['a', 'b'] }).map(state => state.reachable))
      .toEqual([true, true, true, false])
    expect(stepStates(steps, { current: 'a' }).map(state => state.reachable))
      .toEqual([true, false, false, false])
    expect(stepStates(steps, { current: 'c', completed: ['a', 'b', 'c'] }).map(state => state.reachable))
      .toEqual([true, true, true, true])
    // An optional step never blocks the ones after it.
    expect(stepStates(['a', { id: 'b', optional: true }, 'c'], { current: 'a', completed: ['a'] })
      .map(state => state.reachable)).toEqual([true, true, true])
    // Every step completed: nothing is locked.
    expect(stepStates(steps, { current: 'd', completed: steps }).every(state => state.reachable)).toBe(true)
    // Non-linear mode unlocks everything.
    expect(stepStates(steps, { current: 'a', linear: false }).every(state => state.reachable)).toBe(true)
  })

  it('locks every step past the barrier, even the one a flow was left on', () => {
    const states = stepStates(['a', 'b', 'c'], { current: 'c', completed: [] })
    expect(states.map(state => state.status)).toEqual(['upcoming', 'upcoming', 'current'])
    expect(states.map(state => state.reachable)).toEqual([true, false, false])
  })

  it('handles an unknown current id, an empty list and malformed steps', () => {
    const unknown = stepStates(['a', 'b'], { current: 'gone', completed: ['a'] })
    expect(unknown.map(state => state.status)).toEqual(['done', 'upcoming'])
    expect(unknown.map(state => state.reachable)).toEqual([true, true])
    expect(stepStates([], { current: 'a' })).toEqual([])
    expect(stepStates(undefined as unknown as string[], { current: null })).toEqual([])
    expect(stepStates([null as unknown as string, { id: 'b' }], { current: 'b' }).map(state => state.id)).toEqual(['b'])
    expect(stepStates(['a', 'b'], { current: null }).map(state => state.status)).toEqual(['upcoming', 'upcoming'])
  })

  it('accepts arrays and sets for the id lists', () => {
    const withSets = stepStates(['a', 'b', 'c'], {
      current: 'b',
      completed: new Set(['a']),
      errors: new Set<string>(),
      optional: new Set(['c']),
    })
    expect(withSets.map(state => state.status)).toEqual(['done', 'current', 'upcoming'])
    expect(withSets.map(state => state.reachable)).toEqual([true, true, false])
  })
})

const steps = (current: string, completed: string[], linear = true): StepState[] =>
  stepStates(['a', 'b', 'c', 'd'], { current, completed, linear })

describe('stepKeyboard', () => {
  it('moves forward on the inline-end arrow and back on the inline-start arrow', () => {
    const states = steps('b', ['a', 'b'])
    expect(stepKeyboard('ArrowRight', { states, current: 'b', dir: 'ltr' })).toBe('c')
    expect(stepKeyboard('ArrowLeft', { states, current: 'b', dir: 'ltr' })).toBe('a')
    expect(stepKeyboard('ArrowLeft', { states, current: 'b', dir: 'rtl' })).toBe('c')
    expect(stepKeyboard('ArrowRight', { states, current: 'b', dir: 'rtl' })).toBe('a')
  })

  it('jumps to the first and last reachable step with Home and End', () => {
    const states = steps('b', ['a'])
    expect(stepKeyboard('Home', { states, current: 'b', dir: 'ltr' })).toBe('a')
    expect(stepKeyboard('End', { states, current: 'b', dir: 'ltr' })).toBe('b')
    expect(stepKeyboard('Home', { states, current: 'b', dir: 'rtl' })).toBe('a')
    expect(stepKeyboard('End', { states, current: 'b', dir: 'rtl' })).toBe('b')
    const open = steps('b', ['a'], false)
    expect(stepKeyboard('End', { states: open, current: 'b', dir: 'ltr' })).toBe('d')
  })

  it('skips unreachable steps and returns null when nothing lies that way', () => {
    const states = steps('b', ['a'])
    expect(stepKeyboard('ArrowRight', { states, current: 'b', dir: 'ltr' })).toBeNull()
    expect(stepKeyboard('ArrowLeft', { states, current: 'a', dir: 'ltr' })).toBeNull()
    expect(stepKeyboard('ArrowUp', { states, current: 'b', dir: 'ltr' })).toBeNull()
    expect(stepKeyboard('ArrowRight', { states: [], current: 'a', dir: 'ltr' })).toBeNull()
    expect(stepKeyboard('Home', { states: [], current: null, dir: 'rtl' })).toBeNull()
    // Unknown current: forward starts at the first reachable step, back has nowhere to go.
    expect(stepKeyboard('ArrowRight', { states, current: 'gone', dir: 'ltr' })).toBe('a')
    expect(stepKeyboard('ArrowLeft', { states, current: 'gone', dir: 'ltr' })).toBeNull()
  })

  it('skips a locked step in the middle of a non-linear-looking list', () => {
    const states: StepState[] = [
      { id: 'a', index: 0, status: 'done', reachable: true },
      { id: 'b', index: 1, status: 'upcoming', reachable: false },
      { id: 'c', index: 2, status: 'upcoming', reachable: true },
    ]
    expect(stepKeyboard('ArrowRight', { states, current: 'a', dir: 'ltr' })).toBe('c')
    expect(stepKeyboard('ArrowLeft', { states, current: 'c', dir: 'ltr' })).toBe('a')
    expect(stepKeyboard('Home', { states, current: 'c', dir: 'ltr' })).toBe('a')
    expect(stepKeyboard('End', { states, current: 'a', dir: 'ltr' })).toBe('c')
  })
})

describe('stepperAria', () => {
  it('marks the current step and disables unreachable ones', () => {
    const states = stepStates(['a', 'b', 'c'], { current: 'b', completed: ['a'] })
    expect(stepperAria(states[1]!, { total: 3 })).toEqual({
      'aria-current': 'step',
      'aria-disabled': undefined,
      'aria-label': 'Step 2 of 3',
    })
    expect(stepperAria(states[2]!, { total: 3 })).toEqual({
      'aria-current': undefined,
      'aria-disabled': 'true',
      'aria-label': 'Step 3 of 3',
    })
    expect(stepperAria(states[0]!, { total: 3, label: 'Account' })['aria-label']).toBe('Account')
    expect(stepperAria(states[0]!, { total: 3, locale: 'ar' })['aria-label']).toBe('الخطوة ١ من ٣ خطوات')
    expect(stepperAria(states[0]!, { total: 0 })['aria-label']).toBeUndefined()
  })
})

describe('stepProgressLabel', () => {
  it('writes the English position', () => {
    expect(stepProgressLabel(0, 3)).toBe('Step 1 of 3')
    expect(stepProgressLabel(2, 3, 'en-GB')).toBe('Step 3 of 3')
    expect(stepProgressLabel(9, 3)).toBe('Step 3 of 3')
    expect(stepProgressLabel(-4, 3)).toBe('Step 1 of 3')
    expect(stepProgressLabel(Number.NaN, 3)).toBe('Step 1 of 3')
    expect(stepProgressLabel(0, 0)).toBe('')
    expect(stepProgressLabel(0, Number.NaN)).toBe('')
  })

  it('agrees the Arabic noun with the total', () => {
    expect(stepProgressLabel(0, 1, 'ar')).toBe('الخطوة ١ من ١ خطوة واحدة')
    expect(stepProgressLabel(0, 2, 'ar-EG')).toBe('الخطوة ١ من ٢ خطوتان')
    expect(stepProgressLabel(1, 5, 'ar')).toBe('الخطوة ٢ من ٥ خطوات')
    expect(stepProgressLabel(2, 10, 'ar')).toBe('الخطوة ٣ من ١٠ خطوات')
    expect(stepProgressLabel(2, 11, 'ar')).toBe('الخطوة ٣ من ١١ خطوة')
    expect(stepProgressLabel(2, 99, 'ar')).toBe('الخطوة ٣ من ٩٩ خطوة')
    expect(stepProgressLabel(2, 103, 'ar')).toBe('الخطوة ٣ من ١٠٣ خطوات')
    expect(stepProgressLabel(2, 100, 'ar')).toBe('الخطوة ٣ من ١٠٠ خطوة')
    expect(stepProgressLabel(0, 12, 'ar_SA')).toBe('الخطوة ١ من ١٢ خطوة')
  })

  it('honours an explicit numbering system', () => {
    expect(stepProgressLabel(1, 5, 'ar-EG-u-nu-latn')).toBe('الخطوة 2 من 5 خطوات')
    expect(stepProgressLabel(1, 5, 'ar-EG-u-nu-arab')).toBe('الخطوة ٢ من ٥ خطوات')
    // Any other numbering system falls back to Western digits.
    expect(stepProgressLabel(1, 5, 'ar-EG-u-nu-arabext')).toBe('الخطوة 2 من 5 خطوات')
    expect(stepProgressLabel(1, 5, 'en-u-nu-arab')).toBe('Step 2 of 5')
  })
})

describe('stepKeyboard direction symmetry', () => {
  it('mirrors the forward and backward keys in every random state set', () => {
    // A tiny deterministic PRNG keeps the property reproducible.
    let seed = 0x2f6e2b1
    const random = (): number => {
      seed ^= seed << 13
      seed ^= seed >>> 17
      seed ^= seed << 5
      return (seed >>> 0) / 0x1_0000_0000
    }

    for (let round = 0; round < 500; round++) {
      const count = 1 + Math.floor(random() * 6)
      const stepIds = Array.from({ length: count }, (_, index) => `s${index}`)
      const completed = stepIds.filter(() => random() < 0.4)
      const current = stepIds[Math.floor(random() * count)]!
      const linear = random() < 0.5
      const states = stepStates(stepIds, { current, completed, linear })

      // The key that moves forward in RTL is the key that moves back in LTR,
      // and the forward target is the same in both directions.
      const forwardRtl = stepKeyboard('ArrowLeft', { states, current, dir: 'rtl' })
      const backwardLtr = stepKeyboard('ArrowLeft', { states, current, dir: 'ltr' })
      const forwardLtr = stepKeyboard('ArrowRight', { states, current, dir: 'ltr' })
      const backwardRtl = stepKeyboard('ArrowRight', { states, current, dir: 'rtl' })

      expect(forwardRtl).toBe(forwardLtr)
      expect(backwardRtl).toBe(backwardLtr)
      expect(stepKeyboard('ArrowRight', { states, current, dir: 'rtl' })).toBe(backwardLtr)
      expect(stepKeyboard('Home', { states, current, dir: 'rtl' })).toBe(stepKeyboard('Home', { states, current, dir: 'ltr' }))
      expect(stepKeyboard('End', { states, current, dir: 'rtl' })).toBe(stepKeyboard('End', { states, current, dir: 'ltr' }))

      // Forward and backward never agree unless there is nowhere to go.
      if (forwardRtl !== null && backwardLtr !== null) expect(forwardRtl).not.toBe(backwardLtr)
      const currentIndex = states.findIndex(state => state.id === current)
      if (forwardRtl !== null) expect(states.findIndex(state => state.id === forwardRtl)).toBeGreaterThan(currentIndex)
      if (backwardLtr !== null) expect(states.findIndex(state => state.id === backwardLtr)).toBeLessThan(currentIndex)
      for (const target of [forwardRtl, backwardLtr]) {
        if (target !== null) expect(states.find(state => state.id === target)!.reachable).toBe(true)
      }
    }
  })
})
