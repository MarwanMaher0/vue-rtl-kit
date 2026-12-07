import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { RtlProvider, ShortcutHint, formatShortcut, matchShortcut, parseShortcut, useShortcut } from '../src'

function keydown(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
}

const arabicSave = { key: 'س', code: 'KeyS', ctrlKey: true }

afterEach(() => vi.restoreAllMocks())

describe('parseShortcut', () => {
  it('normalizes case, whitespace, and named keys without resolving mod', () => {
    expect(parseShortcut(' MoD + ShIfT + K ')).toEqual({
      key: 'k', mod: true, shift: true, ctrl: false, alt: false, meta: false,
    })
    expect(parseShortcut('ALT + Ctrl + Meta + esc')).toMatchObject({ key: 'Escape', alt: true, ctrl: true, meta: true })
    expect(parseShortcut('left').key).toBe('ArrowLeft')
    expect(parseShortcut('f12').key).toBe('F12')
    expect(parseShortcut('return').key).toBe('Enter')
    expect(parseShortcut('spacebar').key).toBe('Space')
    expect(parseShortcut('del').key).toBe('Delete')
    expect(parseShortcut('ctrl++')).toEqual(parseShortcut('ctrl+plus'))
    expect(parseShortcut('+').key).toBe('+')
  })

  it('recognizes Control as a case-insensitive Ctrl alias', () => {
    expect(parseShortcut('Control+Esc')).toEqual(parseShortcut('Ctrl+Esc'))
    expect(parseShortcut(' CoNtRoL + Shift + S ')).toEqual(parseShortcut('ctrl+shift+s'))
    expect(matchShortcut(keydown({ key: 'Escape', ctrlKey: true }), 'Control+Esc')).toBe(true)
  })

  it.each(['', 'ctrl', 'ctrl+', '+x', 'k+alt', 'ctrl+ctrl+k', 'ctrl+s+x', 'ctrl+escpae'])('rejects %j', (shortcut) => {
    expect(() => parseShortcut(shortcut)).toThrow(SyntaxError)
  })

  it.each(['Control', 'Control+', 'Control+Ctrl+K', 'Ctrl+Control+K', 'Control+Control+K'])('rejects %j with the existing syntax error', (shortcut) => {
    const parse = () => parseShortcut(shortcut)
    expect(parse).toThrow(SyntaxError)
    expect(parse).toThrow(`[vue-rtl-kit] Invalid shortcut: ${JSON.stringify(shortcut)}`)
  })
})

describe('matchShortcut', () => {
  it.each([['MacIntel', true], ['iPhone', true], ['Win32', false], ['Linux x86_64', false]] as const)(
    'resolves the same parsed mod on %s', (platform, apple) => {
      vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue(platform)
      const shortcut = parseShortcut('mod+shift+k')
      expect(matchShortcut(keydown({ key: 'ن', code: 'KeyK', shiftKey: true, metaKey: apple, ctrlKey: !apple }), shortcut)).toBe(true)
      expect(matchShortcut(keydown({ key: 'ن', code: 'KeyK', shiftKey: true, metaKey: !apple, ctrlKey: apple }), shortcut)).toBe(false)
      expect(matchShortcut(keydown({ key: 'ن', code: 'KeyK', metaKey: apple, ctrlKey: !apple }), shortcut)).toBe(false)
    },
  )

  it('matches physical letters and digits, preferring code when it is available', () => {
    expect(matchShortcut(keydown(arabicSave), 'ctrl+s')).toBe(true)
    expect(matchShortcut(keydown({ ...arabicSave, key: 'ד' }), 'ctrl+s')).toBe(true)
    expect(matchShortcut(keydown({ ...arabicSave, key: 'ی' }), 'ctrl+s')).toBe(true)
    expect(matchShortcut(keydown({ ...arabicSave, code: 'KeyA', key: 's' }), 'ctrl+s')).toBe(false)
    expect(matchShortcut(keydown({ ...arabicSave, altKey: true }), 'ctrl+s')).toBe(false)
    expect(matchShortcut(keydown({ ctrlKey: true, key: '۳', code: 'Digit3' }), 'ctrl+3')).toBe(true)
    expect(matchShortcut(keydown({ ctrlKey: true, key: '3', code: 'Numpad3' }), 'ctrl+3')).toBe(false)
    expect(matchShortcut(keydown({ ctrlKey: true, key: 'S' }), 'ctrl+s')).toBe(true)
    expect(matchShortcut(keydown({ ctrlKey: true, key: 's', code: 'Unidentified' }), 'ctrl+s')).toBe(true)
  })

  it('matches produced punctuation regardless of position or implicit Shift', () => {
    expect(matchShortcut(keydown({ key: '/', code: 'KeyQ' }), '/')).toBe(true)
    expect(matchShortcut(keydown({ key: 'ظ', code: 'Slash' }), '/')).toBe(false)
    expect(matchShortcut(keydown({ key: '?', code: 'Slash', shiftKey: true }), '?')).toBe(true)
    expect(matchShortcut(keydown({ key: '?', code: 'KeyZ' }), '?')).toBe(true)
    expect(matchShortcut(keydown({ key: '?', code: 'KeyZ' }), 'shift+?')).toBe(false)
    expect(matchShortcut(keydown({ key: '?', code: 'Slash', shiftKey: true }), 'shift+?')).toBe(true)
    expect(matchShortcut(keydown({ key: '+', ctrlKey: true, shiftKey: true }), 'ctrl++')).toBe(true)
    expect(matchShortcut(keydown({ key: 'Escape', ctrlKey: true, shiftKey: true }), 'ctrl+esc')).toBe(false)
    expect(matchShortcut(keydown({ key: ' ', code: 'Space' }), 'space')).toBe(true)
    expect(matchShortcut(keydown({ key: 'Escape' }), 'esc')).toBe(true)
  })

  it('ignores both standard and legacy IME keydown events', () => {
    expect(matchShortcut(keydown({ ...arabicSave, isComposing: true }), 'ctrl+s')).toBe(false)
    const legacy = keydown(arabicSave)
    Object.defineProperty(legacy, 'keyCode', { value: 229 })
    expect(matchShortcut(legacy, 'ctrl+s')).toBe(false)
  })
})

describe('formatShortcut', () => {
  it('prefers UA Client Hints and falls back to the user agent if platform is empty', () => {
    const clientHints = { platform: 'macOS' }
    const nav = window.navigator as Navigator & { userAgentData?: { platform: string } }
    Object.defineProperty(nav, 'userAgentData', { configurable: true, value: clientHints })
    vi.spyOn(nav, 'platform', 'get').mockReturnValue('')
    vi.spyOn(nav, 'userAgent', 'get').mockReturnValue('Linux')
    try {
      expect(formatShortcut('mod+k')).toBe('⌘K')
      clientHints.platform = ''
      expect(formatShortcut('mod+k')).toBe('Ctrl+K')
    }
    finally {
      delete nav.userAgentData
    }
  })

  it('uses platform modifiers, with localized named keys in Arabic', () => {
    expect(formatShortcut('mod+alt+shift+k', { platform: 'windows', locale: 'en' })).toBe('Ctrl+Alt+Shift+K')
    expect(formatShortcut('mod+alt+shift+k', { platform: 'mac', locale: 'en' })).toBe('⌥⇧⌘K')
    expect(formatShortcut('mod+enter', { platform: 'windows', locale: 'ar' })).toBe('تحكم+إدخال')
    expect(formatShortcut('mod+enter', { platform: 'mac', locale: 'ar-SA' })).toBe('⌘إدخال')
    expect(formatShortcut('mod+enter', { platform: 'ios' })).toBe('⌘Enter')
    expect(formatShortcut('ctrl+meta+pageup', { platform: 'linux' })).toBe('Ctrl+Meta+Page Up')
  })

  it('uses the Arabic vendor label for Backspace and keeps Alt as printed', () => {
    expect(formatShortcut('alt+backspace', { locale: 'ar', platform: 'windows' })).toBe('Alt+مفتاح مسافة للخلف')
    expect(formatShortcut('alt+delete', { locale: 'ar', platform: 'mac' })).toBe('⌥حذف للأمام')
  })

  it.each(['ar', 'ar-EG', 'fa-IR', 'he', 'ur-PK'])('infers RTL from %s when dir is omitted', (locale) => {
    expect(formatShortcut('alt+left', { locale, platform: 'windows' })).toBe('Alt+→')
    expect(formatShortcut('right', { locale })).toBe('←')
    expect(formatShortcut('up', { locale })).toBe('↑')
    expect(formatShortcut('alt+left', { locale, platform: 'windows', dir: 'ltr' })).toBe('Alt+←')
  })

  it('uses LTR without an RTL locale and lets an explicit RTL direction win', () => {
    expect(formatShortcut('left')).toBe('←')
    expect(formatShortcut('left', { locale: 'en' })).toBe('←')
    expect(formatShortcut('left', { locale: 'ar-Latn' })).toBe('←')
    expect(formatShortcut('left', { locale: 'en', dir: 'rtl' })).toBe('→')
  })

  it('maps both horizontal arrows for RTL labels and leaves vertical arrows alone', () => {
    const ltr = { platform: 'windows', dir: 'ltr' } as const
    const rtl = { ...ltr, dir: 'rtl' } as const
    expect(formatShortcut('ctrl+left', ltr)).toBe('Ctrl+←')
    expect(formatShortcut('ctrl+left', rtl)).toBe('Ctrl+→')
    expect(formatShortcut('right', rtl)).toBe('←')
    expect(formatShortcut('up', rtl)).toBe('↑')
    expect(formatShortcut('down', rtl)).toBe('↓')
    expect(matchShortcut(keydown({ key: 'ArrowLeft', ctrlKey: true }), 'ctrl+left')).toBe(true)
    expect(matchShortcut(keydown({ key: 'ArrowRight', ctrlKey: true }), 'ctrl+left')).toBe(false)
  })
})

describe('ShortcutHint', () => {
  it('inherits Arabic labels and mirrored arrows from the nearest RTL scope without props', () => {
    const wrapper = mount(RtlProvider, {
      props: { locale: 'ar-EG' },
      slots: { default: () => h(ShortcutHint, { shortcut: 'Control+Left', platform: 'windows' }) },
    })
    try {
      expect(wrapper.attributes('dir')).toBe('rtl')
      const hint = wrapper.get('bdi')
      expect(hint.attributes('dir')).toBe('ltr')
      expect(hint.attributes('lang')).toBe('ar-EG')
      expect(hint.attributes('aria-label')).toBe('تحكم مع سهم لليمين')
      expect(hint.findAll('kbd').map(cap => cap.text())).toEqual(['تحكم', '→'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it.each(['en', 'ar'])('shows Esc but exposes the full Escape name in %s', (locale) => {
    const wrapper = mount(ShortcutHint, { props: { shortcut: 'escape', locale, platform: 'windows' } })
    try {
      expect(wrapper.get('kbd').text()).toBe('Esc')
      expect(wrapper.attributes('role')).toBe('group')
      expect(wrapper.attributes('aria-label')).toBe('Escape')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('uses readable names for Apple glyphs and localizes the label and language', async () => {
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('MacIntel')
    const wrapper = mount(ShortcutHint, { props: { shortcut: parseShortcut('mod+ctrl+alt+shift+escape'), locale: 'ar-SA' } })
    try {
      await nextTick()
      expect(wrapper.text()).toBe('⌃⌥⇧⌘Esc')
      expect(wrapper.attributes('aria-label')).toBe('تحكم مع الاختيار مع Shift مع الأوامر مع Escape')
      expect(wrapper.attributes('lang')).toBe('ar-SA')
      await wrapper.setProps({ locale: 'en' })
      expect(wrapper.attributes('aria-label')).toBe('Control plus Option plus Shift plus Command plus Escape')
      expect(wrapper.text()).toBe('⌃⌥⇧⌘Esc')
    }
    finally {
      wrapper.unmount()
    }
  })
})

describe('useShortcut', () => {
  it('ignores form controls and editable descendants unless opted in; prevents only a matched default', () => {
    const handler = vi.fn()
    const optedIn = vi.fn()
    const wrapper = mount(defineComponent({
      setup() {
        useShortcut('ctrl+s', handler)
        useShortcut('ctrl+s', optedIn, { ignoreInputs: false, preventDefault: true })
        return () => h('div', [
          h('input'), h('textarea'), h('select'),
          h('div', { contenteditable: 'plaintext-only' }, [
            h('span', { id: 'editable' }), h('span', { id: 'non-editable', contenteditable: 'false' }),
          ]),
        ])
      },
    }), { attachTo: document.body })

    try {
      for (const selector of ['input', 'textarea', 'select', '#editable']) {
        const event = keydown(arabicSave)
        wrapper.get(selector).element.dispatchEvent(event)
        expect(event.defaultPrevented).toBe(true)
      }
      expect(handler).not.toHaveBeenCalled()
      expect(optedIn).toHaveBeenCalledTimes(4)
      const composing = keydown({ ...arabicSave, isComposing: true })
      wrapper.element.dispatchEvent(composing)
      expect(composing.defaultPrevented).toBe(false)
      expect(optedIn).toHaveBeenCalledTimes(4)
      const event = keydown(arabicSave)
      wrapper.get('#non-editable').element.dispatchEvent(event)
      expect(handler).toHaveBeenCalledTimes(1)
      expect(handler).toHaveBeenCalledWith(event)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('moves the listener when its reactive target changes', async () => {
    const handler = vi.fn()
    const target = ref<EventTarget | null>(null)
    const first = document.createElement('div')
    const second = document.createElement('div')
    const wrapper = mount(defineComponent({
      setup() {
        useShortcut('ctrl+s', handler, { target })
        return () => h('div')
      },
    }))

    try {
      window.dispatchEvent(keydown(arabicSave))
      expect(handler).not.toHaveBeenCalled()
      target.value = first
      await nextTick()
      const event = keydown(arabicSave)
      first.dispatchEvent(event)
      expect(handler).toHaveBeenCalledTimes(1)
      expect(event.defaultPrevented).toBe(false)

      target.value = second
      await nextTick()
      first.dispatchEvent(keydown(arabicSave))
      second.dispatchEvent(keydown(arabicSave))
      expect(handler).toHaveBeenCalledTimes(2)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('respects a template target, reacts to shortcut and enabled changes, and removes the listener on unmount', async () => {
    const handler = vi.fn()
    const enabled = ref(false)
    const shortcut = ref('ctrl+s')
    const wrapper = mount(defineComponent({
      setup() {
        const target = ref<HTMLElement | null>(null)
        useShortcut(shortcut, handler, { target, enabled })
        return () => h('div', { ref: target })
      },
    }))
    const target = wrapper.element
    try {
      target.dispatchEvent(keydown(arabicSave))
      expect(handler).not.toHaveBeenCalled()
      enabled.value = true
      shortcut.value = 'ctrl+k'
      await nextTick()
      target.dispatchEvent(keydown(arabicSave))
      window.dispatchEvent(keydown({ ...arabicSave, code: 'KeyK' }))
      expect(handler).not.toHaveBeenCalled()
      target.dispatchEvent(keydown({ ...arabicSave, code: 'KeyK' }))
      expect(handler).toHaveBeenCalledTimes(1)
    }
    finally {
      wrapper.unmount()
    }
    target.dispatchEvent(keydown({ ...arabicSave, code: 'KeyK' }))
    expect(handler).toHaveBeenCalledTimes(1)
  })
})
