import { directionOfLocale } from './locale'
import type { Direction } from './types'

export interface ParsedShortcut {
  readonly key: string
  readonly mod: boolean
  readonly ctrl: boolean
  readonly alt: boolean
  readonly shift: boolean
  readonly meta: boolean
}

export type Shortcut = string | ParsedShortcut
export type ShortcutPlatform = 'mac' | 'ios' | 'windows' | 'linux'

export interface FormatShortcutOptions {
  locale?: string
  platform?: ShortcutPlatform
  dir?: Direction
}

const MODIFIERS = ['mod', 'ctrl', 'alt', 'shift', 'meta'] as const
const NAMED_KEYS = [
  'Enter', 'Escape', 'Tab', 'Space', 'Backspace', 'Delete', 'Insert',
  'Home', 'End', 'PageUp', 'PageDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
]

function normalizeKey(value: string): string | undefined {
  const key = value.toLowerCase()
  switch (key) {
    case 'esc': return 'Escape'
    case 'return': return 'Enter'
    case ' ':
    case 'spacebar': return 'Space'
    case 'del': return 'Delete'
    case 'left': return 'ArrowLeft'
    case 'right': return 'ArrowRight'
    case 'up': return 'ArrowUp'
    case 'down': return 'ArrowDown'
    case 'plus': return '+'
  }
  if (/^f(?:[1-9]|1\d|2[0-4])$/.test(key)) return key.toUpperCase()
  if ([...value].length === 1 && !/\s/.test(value)) return /^[a-z]$/i.test(value) ? key : value
  return NAMED_KEYS.find(name => name.toLowerCase() === key)
}

/** Parse a case-insensitive `modifier+key` chord, leaving `mod` platform-neutral. */
export function parseShortcut(input: string): ParsedShortcut {
  const source = input.trim()
  const parts = source === '+' ? ['plus'] : source.endsWith('++')
    ? [...source.slice(0, -2).split('+'), 'plus']
    : source.split('+')
  const key = normalizeKey(parts.pop()!.trim())
  const modifiers = { mod: false, ctrl: false, alt: false, shift: false, meta: false }
  const invalid = () => new SyntaxError(`[vue-rtl-kit] Invalid shortcut: ${JSON.stringify(input)}`)
  if (!key) throw invalid()
  for (const part of parts) {
    const token = part.trim().toLowerCase()
    const modifier = token === 'control' ? 'ctrl' : MODIFIERS.find(name => name === token)
    if (!modifier || modifiers[modifier]) throw invalid()
    modifiers[modifier] = true
  }
  return { key, ...modifiers }
}

export function detectShortcutPlatform(): ShortcutPlatform {
  if (typeof window === 'undefined') return 'windows'
  const nav = window.navigator as Navigator & { userAgentData?: { platform?: string } }
  const platform = nav.userAgentData?.platform || nav.platform || nav.userAgent
  if (/iphone|ipad|ipod|ios/i.test(platform)) return 'ios'
  if (/mac/i.test(platform)) return 'mac'
  return /linux|android/i.test(platform) ? 'linux' : 'windows'
}

function isApple(platform: ShortcutPlatform): boolean {
  return platform === 'mac' || platform === 'ios'
}

function resolveModifiers(shortcut: ParsedShortcut, apple: boolean) {
  return {
    ctrl: shortcut.ctrl || (shortcut.mod && !apple),
    alt: shortcut.alt,
    shift: shortcut.shift,
    meta: shortcut.meta || (shortcut.mod && apple),
  }
}

/** Match physical Latin letter and top-row digit positions, or the produced symbol/named key. */
export function matchShortcut(event: KeyboardEvent, shortcut: Shortcut): boolean {
  // Some IMEs (notably in Safari) mark a composing keydown only with keyCode 229.
  if (event.isComposing || event.keyCode === 229) return false
  const parsed = typeof shortcut === 'string' ? parseShortcut(shortcut) : shortcut
  const { key } = parsed
  const { ctrl, alt, shift, meta } = resolveModifiers(parsed, parsed.mod && isApple(detectShortcutPlatform()))
  if (event.ctrlKey !== ctrl || event.altKey !== alt || event.metaKey !== meta) return false

  const letter = /^[a-z]$/.test(key)
  const digit = /^\d$/.test(key)
  // Punctuation may require Shift on one layout and not on another. An explicitly
  // requested Shift is still required; no implicit Shift for letters/digits/named keys.
  const symbol = !letter && !digit && [...key].length === 1
  if (event.shiftKey !== shift && (shift || !symbol)) return false

  if ((letter || digit) && event.code && event.code !== 'Unidentified') {
    return event.code === (letter ? `Key${key.toUpperCase()}` : `Digit${key}`)
  }
  return normalizeKey(event.key) === key
}

const ARROWS: Readonly<Record<string, string>> = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
}
const ENGLISH_NAMES: Readonly<Record<string, string>> = {
  ctrl: 'Control', alt: 'Alt', shift: 'Shift', meta: 'Meta', command: 'Command', option: 'Option',
  ArrowLeft: 'Left Arrow', ArrowRight: 'Right Arrow', ArrowUp: 'Up Arrow', ArrowDown: 'Down Arrow',
  PageUp: 'Page Up', PageDown: 'Page Down', '+': 'Plus', '/': 'Slash', '?': 'Question Mark',
}
// Arabic labels use these vendor terms (some shortened for keycaps):
// https://support.apple.com/ar-sa/102650
// https://support.microsoft.com/ar-sa/windows/keyboard-shortcuts-in-windows-dcc61a57-8ff0-cffe-9796-cb9706c75eec
// Keep their Latin Alt, Shift and Esc spellings. Generic Meta follows MDN:
// https://developer.mozilla.org/en-US/docs/Web/API/UI_Events/Keyboard_event_key_values#modifier_keys
const ARABIC_NAMES: Readonly<Record<string, string>> = {
  ctrl: 'تحكم', command: 'الأوامر', option: 'الاختيار',
  Enter: 'إدخال', Tab: 'جدولة', Space: 'مسافة', Backspace: 'مفتاح مسافة للخلف',
  Delete: 'حذف للأمام', Insert: 'إدراج', Home: 'البداية', End: 'النهاية',
  PageUp: 'صفحة لأعلى', PageDown: 'صفحة لأسفل',
  ArrowLeft: 'سهم لليسار', ArrowRight: 'سهم لليمين', ArrowUp: 'سهم لأعلى', ArrowDown: 'سهم لأسفل',
  '+': 'علامة الجمع', '/': 'شرطة مائلة', '?': 'علامة الاستفهام',
}

/** Shared by the string formatter and the Vue hint. Not a package-root export. */
export function shortcutLabels(shortcut: Shortcut, options: FormatShortcutOptions = {}) {
  const parsed = typeof shortcut === 'string' ? parseShortcut(shortcut) : shortcut
  const apple = isApple(options.platform ?? detectShortcutPlatform())
  const arabic = /^ar(?:-|$)/i.test(options.locale ?? '')
  const { ctrl, alt, shift, meta } = resolveModifiers(parsed, apple)
  const keys: string[] = []
  const names: string[] = []
  const addModifier = (key: string, label: string, glyph: string) => {
    const localizedName = arabic ? ARABIC_NAMES[key] : undefined
    keys.push(apple ? glyph : localizedName ?? label)
    names.push(localizedName ?? ENGLISH_NAMES[key] ?? label)
  }
  if (ctrl) addModifier('ctrl', 'Ctrl', '⌃')
  if (alt) addModifier(apple ? 'option' : 'alt', 'Alt', '⌥')
  if (shift) addModifier('shift', 'Shift', '⇧')
  if (meta) addModifier(apple ? 'command' : 'meta', 'Meta', '⌘')

  let { key } = parsed
  if ((options.dir ?? directionOfLocale(options.locale)) === 'rtl') {
    if (key === 'ArrowLeft') key = 'ArrowRight'
    else if (key === 'ArrowRight') key = 'ArrowLeft'
  }
  const fallback = /^[a-z]$/.test(key) ? key.toUpperCase() : key
  const englishName = ENGLISH_NAMES[key] ?? fallback
  const name = (arabic ? ARABIC_NAMES[key] : undefined) ?? englishName
  const symbol = [...key].length === 1
  keys.push(ARROWS[key] ?? (symbol ? fallback : key === 'Escape' ? 'Esc' : name))
  names.push(name)
  return {
    keys,
    separator: apple ? '' : '+',
    language: arabic ? options.locale : 'en',
    accessibleLabel: names.join(arabic ? ' مع ' : ' plus '),
  }
}

/** Format a platform label; in RTL, swap horizontal arrows for display only. */
export function formatShortcut(shortcut: Shortcut, options?: FormatShortcutOptions): string {
  const { keys, separator } = shortcutLabels(shortcut, options)
  return keys.join(separator)
}
