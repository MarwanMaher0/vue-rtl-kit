/**
 * Decide which icons flip in a right-to-left layout.
 *
 * Icons that point along the reading direction (back, next, undo, reply,
 * indent) are mirrored in RTL. Icons that show a real object or a fixed
 * direction (clocks, media transport, logos, checkmarks, digits) are not.
 * This module holds that decision as a table of icon-name words, so it is
 * made once instead of once per icon.
 *
 * Vue-free, no DOM access, and nothing runs at import: the built-in table is
 * compiled on first use and the rule registry starts empty.
 */
import type { Direction } from './types'

/** One decision: icons whose name matches `pattern` are mirrored in RTL, or never. */
export interface IconMirrorRule {
  /**
   * A name such as `'arrow-left'`, `'chevron-*'` or `'mdi:send'`, or a
   * regular expression.
   *
   * A string is split into words the same way an icon name is, and matches
   * when every one of its words is in the name, so `'arrow-left'` also covers
   * `ArrowLeft24`, `mdi:arrow-left-circle` and `arrow_circle_left`. `*` is
   * accepted for readability and adds no condition. A regular expression is
   * tested against the lower-cased kebab name (`ArrowLeft24` is `arrow-left-24`).
   */
  pattern: string | RegExp
  /** `true`: directional, flips in RTL. `false`: neutral, never flips. */
  mirror: boolean
}

/** Rules for one call: a list, or a `{ pattern: mirror }` map. Later entries win. */
export type IconMirrorRules = readonly IconMirrorRule[] | Readonly<Record<string, boolean>>

export interface ShouldMirrorIconOptions {
  /** Direction the icon is rendered in. Default `'rtl'`. */
  dir?: Direction
  /** Rules for this call only. They are checked before registered and built-in rules. */
  rules?: IconMirrorRules
  /** Throw {@link UnknownIconError} for a name that no rule covers. Default `false`. */
  strict?: boolean
  /**
   * Skip the name lookup: `true` treats the icon as directional, `false` as
   * neutral. The direction still applies, so `true` does not flip in LTR.
   */
  mirror?: boolean
}

/** The inline style that mirrors an icon, or an empty object. */
export interface IconMirrorStyle {
  transform?: 'scaleX(-1)'
}

/** The class that mirrors an icon with `vue-rtl-kit/styles.css`, or an empty string. */
export type IconMirrorClass = 'rtl-flip' | ''

/** Thrown by `shouldMirrorIcon(name, { strict: true })` when no rule covers `name`. */
export class UnknownIconError extends Error {
  /** The icon name as it was passed in; `''` for an empty or missing name. */
  readonly icon: string

  constructor(icon: string) {
    super(
      `[vue-rtl-kit] No mirror rule covers the icon ${JSON.stringify(icon)}. `
      + 'Decide whether it flips in RTL with registerMirrorRule(pattern, mirror) or the `rules` option.',
    )
    this.name = 'UnknownIconError'
    this.icon = icon
  }
}

interface CompiledRule {
  words?: readonly string[]
  regex?: RegExp
  mirror: boolean
}

// Checked first, so `play-forward`, `logo-arrow-right` and `list-numbered` stay as drawn.
const NEUTRAL
  = 'play pause stop record rewind replay skip fast step shuffle repeat forward-5 forward-10 forward-30 '
  + 'clock time timer alarm watch stopwatch hourglass history refresh reload sync rotate '
  + 'check checkmark plus minus close search logo brand '
  + 'number numeric numbered ordered ol music volume '
  + 'copyright bright brightness upright ltr rtl'

const MIRROR
  = 'arrow-left arrow-right angle-left angle-right chevron caret '
  + 'back forward next previous prev navigate-before first-page last-page '
  + 'undo redo reply send backspace indent outdent align-left align-right '
  + 'list-bullet list-bulleted list-ul external-link open-in-new launch '
  + 'sign-in sign-out log-in log-out login logout '
  + 'quote blockquote text-direction paragraph pilcrow'

/** An acronym, a capitalised or lower-case word, or a run of digits. */
const WORD = /[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g

/** Split kebab, snake, camel and prefixed names into lower-case words. */
function wordsOf(name: string): string[] {
  return (name.match(WORD) ?? []).map(word => word.toLowerCase())
}

/** `chevrons` and `quotes` match `chevron` and `quote`; `plus` and `previous` are left alone. */
function singular(word: string): string {
  return word.length > 3 && /[^su]s$/.test(word) ? word.slice(0, -1) : word
}

function compile(pattern: unknown, mirror: unknown): CompiledRule {
  if (typeof mirror !== 'boolean') {
    throw new TypeError('[vue-rtl-kit] An icon mirror rule needs `mirror` to be true or false.')
  }
  if (pattern instanceof RegExp) {
    // A copy without `g` and `y`, so `lastIndex` cannot change the result between calls.
    return { regex: new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, '')), mirror }
  }
  const words = typeof pattern === 'string' ? wordsOf(pattern).map(singular) : []
  if (!words.length) {
    throw new TypeError('[vue-rtl-kit] An icon mirror rule needs a pattern with an icon name or a RegExp.')
  }
  return { words, mirror }
}

function compileRules(rules: IconMirrorRules): CompiledRule[] {
  return Array.isArray(rules)
    ? (rules as readonly IconMirrorRule[]).map(rule => compile(rule?.pattern, rule?.mirror))
    : Object.keys(rules).map(pattern => compile(pattern, (rules as Record<string, boolean>)[pattern]))
}

let builtIn: CompiledRule[] | undefined

function builtInRules(): CompiledRule[] {
  if (!builtIn) {
    const table = (list: string, mirror: boolean) => list.split(' ').map(pattern => compile(pattern, mirror))
    builtIn = [...table(NEUTRAL, false), ...table(MIRROR, true)]
  }
  return builtIn
}

/** Rules added by `registerMirrorRule`, oldest first. Local to this module. */
const registered: CompiledRule[] = []

function matches(rule: CompiledRule, words: ReadonlySet<string>, kebab: string): boolean {
  return rule.regex ? rule.regex.test(kebab) : rule.words!.every(word => words.has(word))
}

/** `true` directional, `false` neutral, `undefined` when no rule covers the name. */
function lookup(name: string, rules: IconMirrorRules | undefined): boolean | undefined {
  const local = rules ? compileRules(rules) : []
  const raw = wordsOf(name)
  if (!raw.length) return undefined
  const words = new Set(raw.map(singular))
  const kebab = raw.join('-')
  // Newest first within each group: a later rule replaces an earlier one.
  for (const group of [local, registered]) {
    for (let index = group.length - 1; index >= 0; index--) {
      if (matches(group[index]!, words, kebab)) return group[index]!.mirror
    }
  }
  return builtInRules().find(rule => matches(rule, words, kebab))?.mirror
}

function toOptions(options: Direction | ShouldMirrorIconOptions | undefined): ShouldMirrorIconOptions {
  return typeof options === 'string' ? { dir: options } : options ?? {}
}

/**
 * Whether an icon is mirrored in the given direction.
 *
 * Names are matched word by word, without regard to case, across kebab,
 * snake and camel case and set prefixes, so `arrow-left`, `arrow_left`,
 * `ArrowLeft24`, `mdi:arrow-left` and `i-lucide-arrow-left` are one icon.
 * Words inside other words do not count: `copyright` and `bright` do not
 * contain `right`.
 *
 * Order: the `mirror` option, then `rules`, then `registerMirrorRule` rules,
 * then the built-in table, where a neutral word wins over a directional one.
 * A name that nothing covers is not mirrored, or throws when `strict` is set.
 *
 * @example
 * shouldMirrorIcon('mdi:arrow-left') // true
 * shouldMirrorIcon('copyright') // false
 * shouldMirrorIcon('arrow-left', { dir: 'ltr' }) // false
 *
 * @throws {UnknownIconError} with `strict: true`, when no rule covers `name`
 * @throws {TypeError} when a rule in `rules` has no usable pattern or a non-boolean `mirror`
 */
export function shouldMirrorIcon(name: string | null | undefined, options: ShouldMirrorIconOptions = {}): boolean {
  const { dir = 'rtl', rules, strict = false, mirror } = options ?? {}
  let directional = typeof mirror === 'boolean' ? mirror : undefined
  if (directional === undefined) {
    const icon = typeof name === 'string' ? name : ''
    directional = lookup(icon, rules)
    if (directional === undefined) {
      if (strict) throw new UnknownIconError(icon)
      directional = false
    }
  }
  return directional && dir === 'rtl'
}

/**
 * Add a rule for every later `shouldMirrorIcon` call and get back the
 * function that removes it. The newest matching rule wins, and registered
 * rules are checked before the built-in table.
 *
 * The registry lives in this module, so on a server it is shared by all
 * requests: register once at startup, and use the `rules` option for a
 * decision that belongs to one call. Vue does not track the registry, so
 * register before the icons render.
 *
 * @example
 * const dispose = registerMirrorRule('app-bike', true)
 * dispose()
 *
 * @throws {TypeError} when `pattern` has no icon name or `mirror` is not a boolean
 */
export function registerMirrorRule(pattern: string | RegExp, mirror: boolean): () => void {
  const rule = compile(pattern, mirror)
  registered.push(rule)
  return () => {
    const index = registered.indexOf(rule)
    if (index !== -1) registered.splice(index, 1)
  }
}

/**
 * The inline style for an icon: `{ transform: 'scaleX(-1)' }` when it is
 * mirrored, otherwise `{}`. `transform` has no effect on an inline box, so
 * the element needs `display: inline-block`, `inline-flex` or similar; an
 * `<svg>` works as it is.
 *
 * @example
 * iconMirrorStyle('chevron-right', 'rtl') // { transform: 'scaleX(-1)' }
 */
export function iconMirrorStyle(
  name: string | null | undefined,
  dir?: Direction | ShouldMirrorIconOptions,
): IconMirrorStyle {
  return shouldMirrorIcon(name, toOptions(dir)) ? { transform: 'scaleX(-1)' } : {}
}

/**
 * The class for an icon: `'rtl-flip'` from `vue-rtl-kit/styles.css` when it
 * is mirrored, otherwise `''`. The stylesheet mirrors `.rtl-flip` only where
 * the element's own direction is RTL. Use the class or the style, not both:
 * two mirrors cancel out.
 *
 * @example
 * iconMirrorClass('chevron-right', 'rtl') // 'rtl-flip'
 */
export function iconMirrorClass(
  name: string | null | undefined,
  dir?: Direction | ShouldMirrorIconOptions,
): IconMirrorClass {
  return shouldMirrorIcon(name, toOptions(dir)) ? 'rtl-flip' : ''
}
