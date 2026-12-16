/**
 * Icon mirroring: which icon names flip in RTL.
 *
 * Covers the built-in table over more than 80 real icon names, name styles
 * and set prefixes, size suffixes, words that only contain "left" or "right",
 * unknown and empty names, strict mode, the explicit override, per-call
 * rules, the rule registry and the style and class helpers.
 */
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  iconMirrorClass,
  iconMirrorStyle,
  registerMirrorRule,
  shouldMirrorIcon,
  UnknownIconError,
} from '../src/icons'
import * as entry from '../src'

const disposers: (() => void)[] = []

/** Register a rule that is removed after the test, so no test sees another's rules. */
function register(pattern: string | RegExp, mirror: boolean): () => void {
  const dispose = registerMirrorRule(pattern, mirror)
  disposers.push(dispose)
  return dispose
}

afterEach(() => {
  for (const dispose of disposers.splice(0)) dispose()
})

/** `[name, mirrored in RTL]` for names taken from common icon sets. */
const TABLE: [name: string, mirrored: boolean][] = [
  // Arrows that point along the reading direction.
  ['arrow-left', true],
  ['arrow-right', true],
  ['arrow_left', true],
  ['arrowRight', true],
  ['ArrowLeft', true],
  ['ARROW_RIGHT', true],
  ['mdi:arrow-left', true],
  ['mdi-arrow-right', true],
  ['i-lucide-arrow-left', true],
  ['heroicons:arrow-left-20-solid', true],
  ['ArrowLeft24Regular', true],
  ['arrow-left-circle', true],
  ['arrow-circle-right', true],
  ['long-arrow-alt-left', true],
  ['arrow-narrow-right', true],
  ['arrow-up-right', true],
  ['faArrowRightFromBracket', true],
  ['fa-solid fa-arrow-left fa-lg', true],
  ['arrow-back', true],
  ['arrow-forward', true],
  ['ic_arrow_back_24dp', true],
  ['IoMdArrowBack', true],
  // Chevrons, carets and angles.
  ['chevron-left', true],
  ['chevron-right', true],
  ['i-lucide-chevron-right', true],
  ['chevrons-left', true],
  ['ChevronRightIcon', true],
  ['chevron-back', true],
  ['caret-left', true],
  ['caret-right', true],
  ['ph:caret-double-right', true],
  ['angle-left', true],
  ['angles-right', true],
  // Navigation and history.
  ['back', true],
  ['forward', true],
  ['next', true],
  ['previous', true],
  ['prev', true],
  ['navigate-next', true],
  ['navigate-before', true],
  ['first-page', true],
  ['last-page', true],
  ['undo', true],
  ['redo', true],
  ['reply', true],
  ['reply-all', true],
  ['send', true],
  ['backspace', true],
  // Text layout.
  ['indent', true],
  ['outdent', true],
  ['format-indent-increase', true],
  ['align-left', true],
  ['align-right', true],
  ['format_align_left', true],
  ['list-bullet', true],
  ['list-bullets', true],
  ['format-list-bulleted', true],
  ['list-ul', true],
  ['quote', true],
  ['quotes', true],
  ['quote-left', true],
  ['blockquote', true],
  ['text-direction', true],
  ['paragraph', true],
  ['pilcrow', true],
  // Leaving and entering.
  ['external-link', true],
  ['link-external', true],
  ['open-in-new', true],
  ['launch', true],
  ['sign-in', true],
  ['sign-out', true],
  ['sign-out-alt', true],
  ['log-in', true],
  ['log-out', true],
  ['login', true],
  ['logout', true],
  // Media transport keeps its direction.
  ['play', false],
  ['pause', false],
  ['stop', false],
  ['play-forward', false],
  ['play-skip-back', false],
  ['skip-next', false],
  ['skip-previous', false],
  ['fast-forward', false],
  ['step-forward', false],
  ['rewind', false],
  ['forward-10', false],
  ['replay-30', false],
  ['shuffle', false],
  ['repeat', false],
  ['music-note', false],
  ['music-next', false],
  ['volume', false],
  ['volume-up', false],
  // Clocks and rotation turn the same way everywhere.
  ['clock', false],
  ['clock-arrow-right', false],
  ['mdi:clock-outline', false],
  ['time', false],
  ['history', false],
  ['refresh', false],
  ['rotate-left', false],
  ['arrow-rotate-right', false],
  // Symbols, marks, brands and digits.
  ['check', false],
  ['check-circle', false],
  ['list-check', false],
  ['calendar-check', false],
  ['plus', false],
  ['minus', false],
  ['close', false],
  ['search', false],
  ['logo-github', false],
  ['logo-arrow-right', false],
  ['tabler:brand-github', false],
  ['number-1', false],
  ['numeric-1-box', false],
  ['list-numbered', false],
  ['list-ol', false],
  ['text-direction-rtl', false],
  // Names that contain "left" or "right" inside another word.
  ['copyright', false],
  ['bright', false],
  ['brightness-high', false],
  ['upright-text', false],
  ['copyRight', false],
  // Names no rule covers.
  ['home', false],
  ['user', false],
  ['settings', false],
  ['arrow-up', false],
  ['arrow-down', false],
  ['left', false],
  ['right', false],
  ['arrowleft', false],
]

describe('shouldMirrorIcon built-in table', () => {
  it('covers more than 80 distinct icon names', () => {
    expect(new Set(TABLE.map(([name]) => name)).size).toBe(TABLE.length)
    expect(TABLE.length).toBeGreaterThan(80)
    expect(TABLE.filter(([, mirrored]) => mirrored).length).toBeGreaterThan(40)
    expect(TABLE.filter(([, mirrored]) => !mirrored).length).toBeGreaterThan(40)
  })

  it.each(TABLE)('%s in RTL: %s', (name, mirrored) => {
    expect(shouldMirrorIcon(name)).toBe(mirrored)
    expect(shouldMirrorIcon(name, { dir: 'rtl' })).toBe(mirrored)
  })

  it('mirrors nothing in LTR', () => {
    for (const [name] of TABLE) expect({ name, mirrored: shouldMirrorIcon(name, { dir: 'ltr' }) }).toEqual({ name, mirrored: false })
  })

  it.each([
    'arrow-left, arrow-right, chevron-up, chevron-down, caret-up, caret-down',
    'back, forward, next, previous, undo, redo, reply, indent, outdent',
    'align-left, align-right, list-bullet, external-link, sign-in, sign-out, quote, text-direction, paragraph',
  ])('mirrors the documented directional names: %s', (names) => {
    for (const name of names.split(', ')) expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: true })
  })

  it('keeps the documented neutral names and their families', () => {
    for (const name of ['play', 'pause', 'clock', 'check', 'plus', 'search', 'volume', 'logo-apple', 'logo-vue', 'number-0', 'number-12', 'music-2', 'music-off']) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: false })
      expect(() => shouldMirrorIcon(name, { strict: true })).not.toThrow()
    }
  })

  it('lets a neutral word win over a directional one', () => {
    expect(shouldMirrorIcon('forward')).toBe(true)
    expect(shouldMirrorIcon('play-forward')).toBe(false)
    expect(shouldMirrorIcon('next')).toBe(true)
    expect(shouldMirrorIcon('music-next')).toBe(false)
    expect(shouldMirrorIcon('chevron-right')).toBe(true)
    expect(shouldMirrorIcon('logo-chevron-right')).toBe(false)
    expect(shouldMirrorIcon('list-bullet')).toBe(true)
    expect(shouldMirrorIcon('list-numbered')).toBe(false)
  })
})

describe('shouldMirrorIcon name matching', () => {
  it('treats kebab, snake, camel, Pascal and upper case as one name', () => {
    for (const name of ['chevron-right', 'chevron_right', 'chevronRight', 'ChevronRight', 'CHEVRON_RIGHT', 'Chevron-Right', 'chevron right', 'chevron.right', 'chevron/right']) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: true })
    }
    for (const name of ['logo-github', 'logo_github', 'logoGithub', 'LogoGithub', 'LOGO_GITHUB']) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: false })
      expect(() => shouldMirrorIcon(name, { strict: true })).not.toThrow()
    }
  })

  it('ignores icon set prefixes and style suffixes', () => {
    for (const name of [
      'mdi:arrow-left', 'mdi-arrow-left', 'mdiArrowLeft', 'i-lucide-arrow-left', 'i-mdi:arrow-left', 'lucide:arrow-left',
      'ph:arrow-left-bold', 'tabler:arrow-left', 'material-symbols:arrow-left-rounded', 'fa6-solid:arrow-left',
      'heroicons-outline:arrow-left', 'IconArrowLeft', 'ArrowLeftIcon', 'LuArrowLeft', 'bi bi-arrow-left',
    ]) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: true })
    }
    expect(shouldMirrorIcon('mdi:play')).toBe(false)
    expect(shouldMirrorIcon('i-lucide-clock')).toBe(false)
    expect(shouldMirrorIcon('i-lucide-home')).toBe(false)
  })

  it('ignores size suffixes', () => {
    for (const name of ['arrow-left-24', 'arrow-left-16', 'arrow_left_24', 'arrowLeft24', 'ArrowLeft24', 'arrow-left-24px', 'arrow-left-2x', 'arrow-left24', 'arrow-left-20-solid', 'ArrowLeft16Filled', 'mdi:arrow-left-48']) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: true })
    }
    for (const name of ['play-24', 'clock-16', 'check24', 'Search20Regular']) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: false })
      expect(() => shouldMirrorIcon(name, { strict: true })).not.toThrow()
    }
    // A size is not a seek length: Material's forward_10 is a media control.
    expect(shouldMirrorIcon('forward-24')).toBe(true)
    expect(shouldMirrorIcon('forward-10')).toBe(false)
  })

  it('matches plural words', () => {
    expect(shouldMirrorIcon('chevrons-right')).toBe(true)
    expect(shouldMirrorIcon('arrows-left')).toBe(true)
    expect(shouldMirrorIcon('quotes')).toBe(true)
    expect(shouldMirrorIcon('list-checks')).toBe(false)
    expect(() => shouldMirrorIcon('logos-vue', { strict: true })).not.toThrow()
    // `plus` and `previous` end in "s" and are not plurals.
    expect(() => shouldMirrorIcon('plus', { strict: true })).not.toThrow()
    expect(shouldMirrorIcon('previous')).toBe(true)
  })

  it('does not match "left" or "right" inside another word', () => {
    for (const name of ['copyright', 'Copyright', 'copyright-24', 'mdi:copyright', 'bright', 'brightness', 'brightness-6', 'upright-text', 'upright', 'playwright', 'rightwards', 'leftover', 'cleft', 'arrowright', 'chevronleft']) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: false })
    }
    for (const name of ['copyright', 'bright', 'upright-text']) expect(() => shouldMirrorIcon(name, { strict: true })).not.toThrow()
    // "left" and "right" alone are a physical side, not a direction of travel.
    for (const name of ['left', 'right', 'border-left', 'turn-right', 'copy-right']) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: false })
    }
  })
})

describe('shouldMirrorIcon unknown and empty names', () => {
  it('does not mirror an unknown name', () => {
    for (const name of ['home', 'user-circle', 'mdi:account', 'zzz', 'arrow', 'link', 'sign', 'text', 'list']) {
      expect({ name, mirrored: shouldMirrorIcon(name) }).toEqual({ name, mirrored: false })
    }
  })

  it('throws a typed error for an unknown name in strict mode, in either direction', () => {
    for (const dir of ['rtl', 'ltr'] as const) {
      let caught: unknown
      try {
        shouldMirrorIcon('mdi:account', { strict: true, dir })
      }
      catch (error) {
        caught = error
      }
      expect(caught).toBeInstanceOf(UnknownIconError)
      expect(caught).toBeInstanceOf(Error)
      const error = caught as UnknownIconError
      expect(error.name).toBe('UnknownIconError')
      expect(error.icon).toBe('mdi:account')
      expect(error.message).toContain('"mdi:account"')
      expect(error.message).toContain('registerMirrorRule')
      expect(String(error)).toMatch(/^UnknownIconError: \[vue-rtl-kit\]/)
    }
  })

  it('returns the normal result for a known name in strict mode', () => {
    expect(shouldMirrorIcon('arrow-left', { strict: true })).toBe(true)
    expect(shouldMirrorIcon('arrow-left', { strict: true, dir: 'ltr' })).toBe(false)
    expect(shouldMirrorIcon('clock', { strict: true })).toBe(false)
    expect(shouldMirrorIcon('home', { strict: false })).toBe(false)
  })

  it('does not mirror an empty or missing name, and rejects it in strict mode', () => {
    for (const name of ['', ' ', '\t\n', '-', '::', '__', null, undefined, 42 as unknown as string, {} as unknown as string]) {
      expect(shouldMirrorIcon(name)).toBe(false)
      expect(shouldMirrorIcon(name, { dir: 'ltr' })).toBe(false)
      expect(() => shouldMirrorIcon(name, { strict: true })).toThrow(UnknownIconError)
    }
    expect((() => {
      try {
        shouldMirrorIcon(null, { strict: true })
      }
      catch (error) {
        return (error as UnknownIconError).icon
      }
    })()).toBe('')
    // Digits alone are a size, not a name.
    expect(shouldMirrorIcon('24')).toBe(false)
    expect(() => shouldMirrorIcon('24', { strict: true })).toThrow(UnknownIconError)
  })

  it('treats any direction other than rtl as not mirrored', () => {
    expect(shouldMirrorIcon('arrow-left', { dir: undefined })).toBe(true)
    expect(shouldMirrorIcon('arrow-left', { dir: 'auto' as 'ltr' })).toBe(false)
    expect(shouldMirrorIcon('arrow-left', { dir: 'RTL' as 'rtl' })).toBe(false)
  })
})

describe('shouldMirrorIcon explicit override', () => {
  it('uses mirror: true or false instead of the name', () => {
    expect(shouldMirrorIcon('clock', { mirror: true })).toBe(true)
    expect(shouldMirrorIcon('home', { mirror: true })).toBe(true)
    expect(shouldMirrorIcon('', { mirror: true })).toBe(true)
    expect(shouldMirrorIcon(undefined, { mirror: true })).toBe(true)
    expect(shouldMirrorIcon('arrow-left', { mirror: false })).toBe(false)
  })

  it('still follows the direction', () => {
    expect(shouldMirrorIcon('clock', { mirror: true, dir: 'ltr' })).toBe(false)
    expect(shouldMirrorIcon('arrow-left', { mirror: false, dir: 'rtl' })).toBe(false)
  })

  it('wins over rules and strict mode, and ignores a value that is not a boolean', () => {
    expect(shouldMirrorIcon('arrow-left', { mirror: false, rules: { 'arrow-left': true } })).toBe(false)
    expect(shouldMirrorIcon('home', { mirror: true, rules: { home: false } })).toBe(true)
    expect(shouldMirrorIcon('zzz', { mirror: false, strict: true })).toBe(false)
    expect(shouldMirrorIcon('zzz', { mirror: true, strict: true })).toBe(true)
    expect(shouldMirrorIcon('arrow-left', { mirror: undefined })).toBe(true)
    expect(shouldMirrorIcon('arrow-left', { mirror: null as unknown as boolean })).toBe(true)
    expect(shouldMirrorIcon('clock', { mirror: 'true' as unknown as boolean })).toBe(false)
  })
})

describe('shouldMirrorIcon rules option', () => {
  it('accepts a map of patterns', () => {
    const rules = { 'app-bike': true, 'arrow-left': false }
    expect(shouldMirrorIcon('app-bike', { rules })).toBe(true)
    expect(shouldMirrorIcon('AppBike24', { rules })).toBe(true)
    expect(shouldMirrorIcon('app-bike', { rules, dir: 'ltr' })).toBe(false)
    expect(shouldMirrorIcon('arrow-left', { rules })).toBe(false)
    expect(shouldMirrorIcon('mdi:arrow-left-circle', { rules })).toBe(false)
    expect(shouldMirrorIcon('arrow-right', { rules })).toBe(true)
    expect(shouldMirrorIcon('app-bike')).toBe(false)
  })

  it('accepts a list of rules with strings and regular expressions', () => {
    const rules = [
      { pattern: 'volume-*', mirror: true },
      { pattern: /^app-.*-nav$/, mirror: true },
      { pattern: /arrowleft$/, mirror: true },
    ]
    expect(shouldMirrorIcon('volume-up', { rules })).toBe(true)
    expect(shouldMirrorIcon('mdi:volume-high', { rules })).toBe(true)
    expect(shouldMirrorIcon('app-side-nav', { rules })).toBe(true)
    expect(shouldMirrorIcon('AppSideNav', { rules })).toBe(true)
    expect(shouldMirrorIcon('app-side-nav-24', { rules })).toBe(false)
    expect(shouldMirrorIcon('icon-arrowleft', { rules })).toBe(true)
    expect(shouldMirrorIcon('play', { rules })).toBe(false)
  })

  it('needs every word of a string pattern, in any order', () => {
    const rules = { 'mdi:send': false, 'hand-point': true }
    expect(shouldMirrorIcon('mdi:send', { rules })).toBe(false)
    expect(shouldMirrorIcon('send-mdi', { rules })).toBe(false)
    expect(shouldMirrorIcon('lucide:send', { rules })).toBe(true)
    expect(shouldMirrorIcon('point-hand-up', { rules })).toBe(true)
    expect(shouldMirrorIcon('hand', { rules })).toBe(false)
    expect(shouldMirrorIcon('hand-pointer', { rules })).toBe(false)
  })

  it('lets a later rule replace an earlier one', () => {
    expect(shouldMirrorIcon('arrow-left', { rules: [{ pattern: 'arrow', mirror: false }, { pattern: 'arrow-left', mirror: true }] })).toBe(true)
    expect(shouldMirrorIcon('arrow-left', { rules: [{ pattern: 'arrow-left', mirror: true }, { pattern: 'arrow', mirror: false }] })).toBe(false)
    expect(shouldMirrorIcon('arrow-left', { rules: { 'arrow-left': true, arrow: false } })).toBe(false)
  })

  it('makes an unknown name known in strict mode', () => {
    expect(shouldMirrorIcon('home', { strict: true, rules: { home: false } })).toBe(false)
    expect(shouldMirrorIcon('home', { strict: true, rules: [{ pattern: /^home$/, mirror: true }] })).toBe(true)
    expect(() => shouldMirrorIcon('user', { strict: true, rules: { home: false } })).toThrow(UnknownIconError)
  })

  it('does not keep rules between calls or change the caller\'s rules', () => {
    const rules = Object.freeze([Object.freeze({ pattern: /clock/g, mirror: true })])
    expect(shouldMirrorIcon('clock', { rules })).toBe(true)
    expect(shouldMirrorIcon('clock', { rules })).toBe(true)
    expect(rules[0]!.pattern.lastIndex).toBe(0)
    expect(shouldMirrorIcon('clock')).toBe(false)
    expect(shouldMirrorIcon('clock', { rules: [] })).toBe(false)
    expect(shouldMirrorIcon('clock', { rules: {} })).toBe(false)
  })

  it('rejects a rule without a usable pattern or decision', () => {
    const bad = (rules: unknown) => () => shouldMirrorIcon('clock', { rules: rules as [] })
    expect(bad({ '': true })).toThrow(TypeError)
    expect(bad({ '*': true })).toThrow(TypeError)
    expect(bad({ clock: 'yes' })).toThrow(TypeError)
    expect(bad([{ pattern: 'clock' }])).toThrow(TypeError)
    expect(bad([{ pattern: 5, mirror: true }])).toThrow(TypeError)
    expect(bad([null])).toThrow(TypeError)
    expect(bad({ '': true })).toThrow(/\[vue-rtl-kit\]/)
    // An invalid rule is reported even when the name is empty.
    expect(() => shouldMirrorIcon('', { rules: { '': true } })).toThrow(TypeError)
  })
})

describe('registerMirrorRule', () => {
  it('adds a rule and returns the function that removes it', () => {
    expect(shouldMirrorIcon('app-bike')).toBe(false)
    const dispose = register('app-bike', true)
    expect(typeof dispose).toBe('function')
    expect(shouldMirrorIcon('app-bike')).toBe(true)
    expect(shouldMirrorIcon('AppBike')).toBe(true)
    expect(shouldMirrorIcon('app:bike-24')).toBe(true)
    expect(shouldMirrorIcon('app-bike', { dir: 'ltr' })).toBe(false)
    expect(shouldMirrorIcon('app-bike', { strict: true })).toBe(true)
    expect(dispose()).toBeUndefined()
    expect(shouldMirrorIcon('app-bike')).toBe(false)
    expect(() => shouldMirrorIcon('app-bike', { strict: true })).toThrow(UnknownIconError)
  })

  it('overrides the built-in table in both directions', () => {
    register('volume-*', true)
    register('arrow-left', false)
    expect(shouldMirrorIcon('volume-up')).toBe(true)
    expect(shouldMirrorIcon('arrow-left')).toBe(false)
    expect(shouldMirrorIcon('arrow-right')).toBe(true)
  })

  it('accepts a regular expression and does not depend on its lastIndex', () => {
    const pattern = /^app-/g
    register(pattern, true)
    expect(shouldMirrorIcon('app-anything')).toBe(true)
    expect(shouldMirrorIcon('app-anything')).toBe(true)
    expect(shouldMirrorIcon('AppAnything')).toBe(true)
    expect(shouldMirrorIcon('my-app-anything')).toBe(false)
    expect(pattern.lastIndex).toBe(0)
    register(/^APP-STICKY/iy, true)
    expect(shouldMirrorIcon('app-sticky')).toBe(true)
    expect(shouldMirrorIcon('app-sticky')).toBe(true)
  })

  it('lets the newest matching rule win and restores the older one on dispose', () => {
    register('app-bike', true)
    const dispose = register('app-bike', false)
    expect(shouldMirrorIcon('app-bike')).toBe(false)
    dispose()
    expect(shouldMirrorIcon('app-bike')).toBe(true)
  })

  it('removes only its own rule, once', () => {
    const first = register('app-bike', true)
    const second = register('app-bike', true)
    first()
    first()
    expect(shouldMirrorIcon('app-bike')).toBe(true)
    second()
    expect(shouldMirrorIcon('app-bike')).toBe(false)
    second()
    first()
    expect(shouldMirrorIcon('app-bike')).toBe(false)
  })

  it('ranks below the rules option and the explicit override', () => {
    register('app-bike', true)
    expect(shouldMirrorIcon('app-bike', { rules: { 'app-bike': false } })).toBe(false)
    expect(shouldMirrorIcon('app-bike', { rules: { other: false } })).toBe(true)
    expect(shouldMirrorIcon('app-bike', { mirror: false })).toBe(false)
  })

  it('rejects an empty pattern or a decision that is not a boolean, and adds nothing', () => {
    expect(() => registerMirrorRule('', true)).toThrow(TypeError)
    expect(() => registerMirrorRule(' * ', true)).toThrow(TypeError)
    expect(() => registerMirrorRule(null as unknown as string, true)).toThrow(TypeError)
    expect(() => registerMirrorRule('home', 'true' as unknown as boolean)).toThrow(TypeError)
    expect(() => registerMirrorRule('home', undefined as unknown as boolean)).toThrow(/true or false/)
    expect(shouldMirrorIcon('home')).toBe(false)
    expect(() => shouldMirrorIcon('home', { strict: true })).toThrow(UnknownIconError)
  })

  it('has no side effect at import: a fresh module starts empty and adds no global', async () => {
    register('app-bike', true)
    const globals = Object.getOwnPropertyNames(globalThis).sort()
    vi.resetModules()
    try {
      const fresh = await import('../src/icons')
      expect(fresh.shouldMirrorIcon).not.toBe(shouldMirrorIcon)
      expect(fresh.shouldMirrorIcon('app-bike')).toBe(false)
      expect(fresh.shouldMirrorIcon('arrow-left')).toBe(true)
      const dispose = fresh.registerMirrorRule('app-train', true)
      expect(fresh.shouldMirrorIcon('app-train')).toBe(true)
      // The registry belongs to the module instance, not to a global.
      expect(shouldMirrorIcon('app-train')).toBe(false)
      expect(shouldMirrorIcon('app-bike')).toBe(true)
      dispose()
      expect(Object.getOwnPropertyNames(globalThis).sort()).toEqual(globals)
    }
    finally {
      vi.resetModules()
    }
  })

  it('imports nothing at runtime, so the module stays Vue-free', async () => {
    const source = await readFile(resolve(process.cwd(), 'src/icons.ts'), 'utf8')
    const imports = source.split('\n').filter(line => /^\s*import\b/.test(line))
    expect(imports).toEqual(['import type { Direction } from \'./types\''])
    expect(source).not.toMatch(/\b(?:window|document|globalThis|navigator)\b/)
  })
})

describe('iconMirrorStyle and iconMirrorClass', () => {
  it('returns the flip style or an empty object', () => {
    expect(iconMirrorStyle('arrow-left', 'rtl')).toEqual({ transform: 'scaleX(-1)' })
    expect(iconMirrorStyle('arrow-left', 'ltr')).toEqual({})
    expect(iconMirrorStyle('arrow-left')).toEqual({ transform: 'scaleX(-1)' })
    expect(iconMirrorStyle('clock', 'rtl')).toEqual({})
    expect(iconMirrorStyle('home', 'rtl')).toEqual({})
    expect(iconMirrorStyle('', 'rtl')).toEqual({})
    expect(iconMirrorStyle(null, 'rtl')).toEqual({})
  })

  it('returns a new style object on every call', () => {
    const first = iconMirrorStyle('arrow-left', 'rtl')
    first.transform = undefined
    expect(iconMirrorStyle('arrow-left', 'rtl')).toEqual({ transform: 'scaleX(-1)' })
    expect(iconMirrorStyle('clock', 'rtl')).not.toBe(iconMirrorStyle('clock', 'rtl'))
  })

  it('returns the rtl-flip class or an empty string', () => {
    expect(iconMirrorClass('chevron-right', 'rtl')).toBe('rtl-flip')
    expect(iconMirrorClass('chevron-right', 'ltr')).toBe('')
    expect(iconMirrorClass('chevron-right')).toBe('rtl-flip')
    expect(iconMirrorClass('logo-github', 'rtl')).toBe('')
    expect(iconMirrorClass('', 'rtl')).toBe('')
    expect(iconMirrorClass(undefined)).toBe('')
  })

  it('takes the same options as shouldMirrorIcon in place of the direction', () => {
    expect(iconMirrorStyle('home', { rules: { home: true } })).toEqual({ transform: 'scaleX(-1)' })
    expect(iconMirrorStyle('home', { rules: { home: true }, dir: 'ltr' })).toEqual({})
    expect(iconMirrorStyle('clock', { mirror: true })).toEqual({ transform: 'scaleX(-1)' })
    expect(iconMirrorClass('arrow-left', { mirror: false })).toBe('')
    expect(iconMirrorClass('home', { rules: [{ pattern: 'home', mirror: true }], dir: 'rtl' })).toBe('rtl-flip')
    expect(() => iconMirrorStyle('home', { strict: true })).toThrow(UnknownIconError)
    expect(() => iconMirrorClass('home', { strict: true })).toThrow(UnknownIconError)
  })

  it('follows registered rules', () => {
    register('app-bike', true)
    expect(iconMirrorStyle('app-bike', 'rtl')).toEqual({ transform: 'scaleX(-1)' })
    expect(iconMirrorClass('app-bike', 'rtl')).toBe('rtl-flip')
    expect(iconMirrorClass('app-bike', 'ltr')).toBe('')
  })

  it('names the class that the stylesheet mirrors in RTL', async () => {
    const css = await readFile(resolve(process.cwd(), 'src/styles/logical.css'), 'utf8')
    expect(css).toMatch(/\.rtl-flip:dir\(rtl\)\s*\{\s*scale: -1 1;/)
  })
})

describe('package entry', () => {
  it('exports the icon helpers', () => {
    expect(entry.shouldMirrorIcon).toBe(shouldMirrorIcon)
    expect(entry.registerMirrorRule).toBe(registerMirrorRule)
    expect(entry.iconMirrorStyle).toBe(iconMirrorStyle)
    expect(entry.iconMirrorClass).toBe(iconMirrorClass)
    expect(entry.UnknownIconError).toBe(UnknownIconError)
    expect(typeof entry.useIconMirror).toBe('function')
    expect(entry.RtlIcon.name).toBe('RtlIcon')
  })
})
