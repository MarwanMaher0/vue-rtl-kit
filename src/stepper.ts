/**
 * Direction-aware wizards, steppers, and progress bars.
 *
 * The bug this file exists for: a progress fill drawn with `width: 40%` grows
 * from the left edge in every direction, and a stepper that listens to
 * `ArrowRight` as "next" walks the wrong way in Arabic. CSS logical properties
 * cannot fix either one, because both values are computed in JavaScript.
 *
 * Everything here is pure, Vue-free, DOM-free, and safe to import during SSR.
 * The module imports nothing but types from the rest of `src/`, so a bundler
 * can drop the parts a page does not use.
 */
import type { Direction } from './types'

/** Options for {@link progressInline}. */
export interface ProgressInlineOptions {
  /** Lower bound of the range. Default `0`. Non-finite values use the default. */
  min?: number
  /** Upper bound of the range. Default `100`. Non-finite values use the default. */
  max?: number
  /** Writing direction the fill grows in. Default `'ltr'`. */
  dir?: Direction
}

/** What {@link progressInline} computed for a progress fill. */
export interface ProgressInlineResult {
  /** Fill fraction, always within `0..1`. */
  ratio: number
  /** {@link ProgressInlineResult.ratio} as a percentage within `0..100`. */
  percent: number
  /** Value for `transform: scaleX()`; identical to {@link ProgressInlineResult.ratio}. */
  scaleX: number
  /** Physical edge the fill grows from: `'right'` in RTL, `'left'` in LTR. */
  transformOrigin: 'left' | 'right'
}

/** A finite number, or the fallback when the input is not one. */
function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/**
 * Compute a direction-aware inline progress fill.
 *
 * The fill always grows from the inline start of the reading direction: from
 * the right edge in `dir: 'rtl'` and from the left edge in `dir: 'ltr'`. Bind
 * `transformOrigin` and `scaleX` to the fill element and the bar mirrors with
 * no extra CSS:
 *
 * ```ts
 * const fill = progressInline(40, { min: 0, max: 100, dir: 'rtl' })
 * // { ratio: 0.4, percent: 40, scaleX: 0.4, transformOrigin: 'right' }
 * // style: { transform: `scaleX(${fill.scaleX})`, transformOrigin: fill.transformOrigin }
 * ```
 *
 * `NaN` (and any non-number) gives a ratio of `0`. Non-finite `min` / `max`
 * fall back to `0` / `100`. A `min` above `max` is swapped. The value is
 * clamped into the resolved range, and equal bounds give a ratio of `0`.
 */
export function progressInline(
  value: number,
  options: ProgressInlineOptions = {},
): ProgressInlineResult {
  const { min = 0, max = 100, dir = 'ltr' } = options || {}
  const transformOrigin: 'left' | 'right' = dir === 'rtl' ? 'right' : 'left'

  let low = finiteOr(min, 0)
  let high = finiteOr(max, 100)
  if (low > high) {
    const swap = low
    low = high
    high = swap
  }

  if (typeof value !== 'number' || Number.isNaN(value)) {
    return { ratio: 0, percent: 0, scaleX: 0, transformOrigin }
  }

  const clamped = Math.min(high, Math.max(low, value))
  const span = high - low
  let ratio = span > 0 ? (clamped - low) / span : 0
  // A span that overflows to Infinity makes the division NaN at the top end.
  if (!Number.isFinite(ratio)) ratio = clamped >= high ? 1 : 0
  ratio = Math.min(1, Math.max(0, ratio))

  return { ratio, percent: ratio * 100, scaleX: ratio, transformOrigin }
}

/** A step, as either a bare id or an object with its own `optional` flag. */
export type StepInput = string | { id: string, optional?: boolean }

/** The state a step is in. */
export type StepStatus = 'done' | 'current' | 'upcoming' | 'error' | 'skipped'

/** One resolved step, in the order it was given. */
export interface StepState {
  /** The step id, unchanged. */
  id: string
  /** Zero-based position of the step. */
  index: number
  /** Resolved status. */
  status: StepStatus
  /** Whether navigation may move to this step. */
  reachable: boolean
}

/** Ids, as an array or a set. */
export type StepIdList = readonly string[] | ReadonlySet<string>

/** Options for {@link stepStates}. */
export interface StepStatesOptions {
  /** Id of the active step. An unknown id matches no step. */
  current: string | null | undefined
  /** Ids of completed steps. */
  completed?: StepIdList
  /** Ids of steps holding an error. */
  errors?: StepIdList
  /** Ids of optional steps (on top of any `optional` flag on a step). */
  optional?: StepIdList
  /** Whether steps unlock in order. Default `true`. */
  linear?: boolean
}

/** Normalise an id list into a set, or `null` when nothing was given. */
function toIdSet(ids: StepIdList | undefined): ReadonlySet<string> | null {
  if (!ids) return null
  return Array.isArray(ids) ? new Set(ids as readonly string[]) : ids as ReadonlySet<string>
}

/** Normalise the step list into `{ id, optional }` records. */
function normaliseSteps(steps: readonly StepInput[] | null | undefined): Array<{ id: string, optional: boolean }> {
  if (!Array.isArray(steps)) return []
  const list: Array<{ id: string, optional: boolean }> = []
  for (const step of steps) {
    if (typeof step === 'string') list.push({ id: step, optional: false })
    else if (step && typeof step.id === 'string') list.push({ id: step.id, optional: step.optional === true })
  }
  return list
}

/**
 * Resolve the status and reachability of every step.
 *
 * Status precedence is `current` → `error` → `done` → `skipped` → `upcoming`:
 * the active step is always `'current'` (so `aria-current` is never lost to an
 * error), an errored step that is not active reads as `'error'`, and an
 * optional step that was passed without being completed reads as `'skipped'`.
 *
 * In linear mode a step is reachable only up to the first required step that
 * is not completed - that step included, so the step a flow still has to do
 * can always be opened. In non-linear mode every step is reachable.
 *
 * An unknown `current` id matches no step: nothing is `'current'`, and
 * reachability still stops at the first uncompleted required step.
 */
export function stepStates(
  steps: readonly StepInput[],
  options: StepStatesOptions,
): StepState[] {
  const list = normaliseSteps(steps)
  const completed = toIdSet(options.completed)
  const errors = toIdSet(options.errors)
  const optional = toIdSet(options.optional)
  const linear = options.linear ?? true
  const current = options.current ?? null

  const currentIndex = current === null ? -1 : list.findIndex(step => step.id === current)

  // The first required step nobody completed is the barrier a linear flow
  // cannot walk past. `list.length` means "no barrier at all".
  let barrier = list.length
  for (let index = 0; index < list.length; index++) {
    const step = list[index]!
    const isOptional = step.optional || (optional ? optional.has(step.id) : false)
    if (!isOptional && !(completed && completed.has(step.id))) {
      barrier = index
      break
    }
  }

  return list.map((step, index): StepState => {
    const isOptional = step.optional || (optional ? optional.has(step.id) : false)
    let status: StepStatus
    if (index === currentIndex) status = 'current'
    else if (errors && errors.has(step.id)) status = 'error'
    else if (completed && completed.has(step.id)) status = 'done'
    else if (isOptional && index < currentIndex) status = 'skipped'
    else status = 'upcoming'

    return { id: step.id, index, status, reachable: !linear || index <= barrier }
  })
}

/** Options for {@link stepKeyboard}. */
export interface StepKeyboardOptions {
  /** The resolved steps, as returned by {@link stepStates}. */
  states: readonly StepState[]
  /** Id of the active step. */
  current: string | null | undefined
  /** Writing direction of the stepper. */
  dir: Direction
}

/** First reachable step at or after `from`, or `null`. */
function forwardFrom(states: readonly StepState[], from: number): string | null {
  for (let index = Math.max(0, from + 1); index < states.length; index++) {
    if (states[index]!.reachable) return states[index]!.id
  }
  return null
}

/** First reachable step at or before `from` going back, or `null`. */
function backwardFrom(states: readonly StepState[], from: number): string | null {
  const start = from < 0 ? -1 : Math.min(states.length - 1, from - 1)
  for (let index = start; index >= 0; index--) {
    if (states[index]!.reachable) return states[index]!.id
  }
  return null
}

/**
 * Resolve the step a key press moves to, or `null` when the key is not handled
 * or nothing reachable lies that way.
 *
 * The inline-end arrow moves forward and the inline-start arrow moves back, so
 * `ArrowRight` advances in LTR and goes back in RTL, while `ArrowLeft` does the
 * opposite. `Home` and `End` jump to the first and last reachable step.
 * Unreachable steps are skipped rather than focused.
 */
export function stepKeyboard(key: string, options: StepKeyboardOptions): string | null {
  const states = Array.isArray(options.states) ? options.states : []
  if (states.length === 0) return null
  const rtl = options.dir === 'rtl'
  const from = options.current == null ? -1 : states.findIndex(state => state.id === options.current)

  switch (key) {
    case 'ArrowRight':
      return rtl ? backwardFrom(states, from) : forwardFrom(states, from)
    case 'ArrowLeft':
      return rtl ? forwardFrom(states, from) : backwardFrom(states, from)
    case 'Home':
      return forwardFrom(states, -1)
    case 'End': {
      for (let index = states.length - 1; index >= 0; index--) {
        if (states[index]!.reachable) return states[index]!.id
      }
      return null
    }
    default:
      return null
  }
}

/** Options for {@link stepperAria}. */
export interface StepperAriaOptions {
  /** Number of steps in the stepper. */
  total: number
  /** Overrides the generated accessible name. */
  label?: string
  /** Locale for the generated accessible name. Default `'en'`. */
  locale?: string
}

/** Attributes to spread onto a step control. */
export interface StepperAriaAttrs {
  'aria-current': 'step' | undefined
  'aria-disabled': 'true' | undefined
  'aria-label': string | undefined
}

/**
 * Build the ARIA attributes of one step control.
 *
 * The active step carries `aria-current="step"`; an unreachable step carries
 * `aria-disabled="true"`. The accessible name is `label` when given, otherwise
 * the localized progress label from {@link stepProgressLabel}.
 */
export function stepperAria(state: StepState, options: StepperAriaOptions): StepperAriaAttrs {
  const name = options?.label ?? stepProgressLabel(state?.index ?? 0, options?.total ?? 0, options?.locale ?? 'en')
  return {
    'aria-current': state?.status === 'current' ? 'step' : undefined,
    'aria-disabled': state?.reachable === false ? 'true' : undefined,
    'aria-label': name || undefined,
  }
}

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩'

/** `true` for `ar`, `ar-EG`, `ar_EG`, … */
function isArabicLocale(locale: string): boolean {
  return /^ar(?:[-_]|$)/i.test(locale.trim())
}

/**
 * Language and script subtags written right to left.
 *
 * @internal A local stand-in for `directionOfLocale` that keeps the stepper
 * module free of the full locale module: an explicit `dir` or a direction
 * scope always wins over this fallback.
 */
const RTL_SUBTAG = /(?:^|[-_])(?:ar|arc|bal|ckb|dv|fa|glk|he|iw|khw|ks|lrc|mzn|nqo|pnb|ps|sd|sdh|syr|ug|ur|yi|adlm|arab|aran|hebr|nkoo|rohg|syrc|thaa|yezi)(?:[-_]|$)/i

/**
 * Direction of a locale tag, read from its language or script subtag.
 *
 * @internal Used as the last fallback of `useStepper`.
 */
export function stepperDirection(locale: string | undefined | null): Direction {
  return locale && RTL_SUBTAG.test(locale.trim()) ? 'rtl' : 'ltr'
}

/** The `-u-nu-…` numbering system a tag asks for, if any. */
function numberingSystemOf(locale: string): string | undefined {
  return /[-_]nu-([a-z\d]+)/i.exec(locale)?.[1]?.toLowerCase()
}

/** Write a non-negative integer, in Arabic-Indic digits unless the tag says otherwise. */
function arabicDigits(value: number, locale: string): string {
  const text = String(value)
  const system = numberingSystemOf(locale)
  return system && system !== 'arab' ? text : text.replace(/\d/g, digit => ARABIC_INDIC[Number(digit)]!)
}

/** The Arabic noun form of خطوة that agrees with a count (CLDR cardinal rules). */
function arabicStepNoun(count: number): string {
  // After `من` the noun is genitive: خطوتين, and a bare خطوة for one (the
  // numeral already says "one", so خطوة واحدة would repeat it).
  if (count === 1) return 'خطوة'
  if (count === 2) return 'خطوتين'
  const mod100 = count % 100
  return mod100 >= 3 && mod100 <= 10 ? 'خطوات' : 'خطوة'
}

/** A safe non-negative integer, or the fallback. */
function wholeNumber(value: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : fallback
}

/**
 * Label a step by its position, with Arabic plural wording.
 *
 * `index` is the zero-based step index (the `index` of a {@link StepState})
 * and is clamped into the stepper; `total` is the number of steps. English
 * reads `Step 2 of 5`. Arabic agrees the noun with the total - `الخطوة ٢ من ٥
 * خطوات`, `الخطوة ١ من ٢ خطوتين`, `الخطوة ٣ من ١١ خطوة` - and uses Arabic-Indic
 * digits unless the tag asks for another numbering system
 * (`ar-EG-u-nu-latn` writes `الخطوة 2 من 5 خطوات`).
 *
 * A stepper with no steps returns `''`.
 */
export function stepProgressLabel(index: number, total: number, locale = 'en'): string {
  const count = wholeNumber(total, 0)
  if (count === 0) return ''
  const position = Math.min(count, Math.max(1, wholeNumber(index, 0) + 1))
  const tag = typeof locale === 'string' && locale.trim() ? locale : 'en'

  if (!isArabicLocale(tag)) return `Step ${position} of ${count}`
  return `الخطوة ${arabicDigits(position, tag)} من ${arabicDigits(count, tag)} ${arabicStepNoun(count)}`
}

/**
 * Localized digits for a step position.
 *
 * @internal Used by `StepperNav` for its default step content.
 */
export function stepNumber(value: number, locale = 'en'): string {
  const tag = typeof locale === 'string' && locale.trim() ? locale : 'en'
  return arabicDigits(wholeNumber(value, 0), tag)
}
