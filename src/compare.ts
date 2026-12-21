/**
 * Before/after image comparison math, clip paths, keyboard steps and slider
 * ARIA attributes. Pure and Vue-free: imports shared types only.
 */
import type { Direction } from './types'

/** The horizontal part of a bounding client rect, in CSS pixels. */
export interface CompareRect {
  left: number
  width: number
}

export interface ComparePositionOptions {
  clientX: number
  rect: CompareRect
  dir?: Direction
}

export interface CompareClip {
  /** `clip-path` for the before layer, anchored at the inline start edge. */
  before: string
  /** `clip-path` for the after layer, anchored at the inline end edge. */
  after: string
}

export interface CompareKeyboardOptions {
  position: number
  dir?: Direction
  /** Arrow key step in percentage points. Default `5`. */
  step?: number
  /** PageUp / PageDown step in percentage points. Default `20`. */
  bigStep?: number
}

export interface CompareAriaOptions {
  /** Accessible name of the handle. Default `'Image comparison'` (`'مقارنة الصور'` in Arabic). */
  label?: string
  /** BCP-47 locale for `aria-valuetext`. Default `'en'`. Arabic locales use Arabic-Indic digits unless `-u-nu-` overrides it. */
  locale?: string
}

export interface CompareAria {
  role: 'slider'
  'aria-label': string
  'aria-orientation': 'horizontal'
  'aria-valuemin': 0
  'aria-valuemax': 100
  'aria-valuenow': number
  'aria-valuetext': string
}

function clampPercent(value: number): number {
  if (Number.isNaN(value) || value <= 0) return 0
  return value >= 100 ? 100 : value
}

/** Round to 4 decimals so float noise such as `66.66667000000001` never reaches CSS or ARIA. */
function round4(value: number): number {
  return Math.round(value * 1e4) / 1e4
}

/** Unicode bidi marks, embeddings and isolates that `Intl` adds around percent signs. */
const BIDI_MARKS = /[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g

function isArabic(locale: string): boolean {
  return /^ar(?:[-_]|$)/i.test(locale.trim())
}

/**
 * Convert a pointer X coordinate into a percentage from `0` to `100` measured
 * from the inline start edge (left in LTR, right in RTL), clamped to bounds.
 * Returns `0` for non-finite coordinates, a non-positive width or a missing rect.
 */
export function comparePosition({ clientX, rect, dir = 'ltr' }: ComparePositionOptions): number {
  const left = rect?.left
  const width = rect?.width as number
  if (!Number.isFinite(clientX) || !Number.isFinite(left) || !Number.isFinite(width) || width <= 0) return 0
  const offset = dir === 'rtl' ? left + width - clientX : clientX - left
  return clampPercent((offset / width) * 100)
}

/**
 * Build physical CSS `clip-path: inset(...)` strings for the `before` and
 * `after` layers. `before` stays anchored at the inline start edge (left in
 * LTR, right in RTL), and `after` fills the remainder from the inline end.
 */
export function compareClip(position: number, dir: Direction = 'ltr'): CompareClip {
  const p = round4(clampPercent(position))
  const rest = round4(100 - p)
  if (dir === 'rtl') {
    return {
      before: `inset(0 0 0 ${rest}%)`,
      after: `inset(0 ${p}% 0 0)`,
    }
  }
  return {
    before: `inset(0 ${rest}% 0 0)`,
    after: `inset(0 0 0 ${p}%)`,
  }
}

/**
 * Compute the next split percentage for a slider key press, or `null` for an
 * unhandled key. `ArrowRight` increases the position in LTR and decreases it
 * in RTL; `ArrowLeft` mirrors it. `PageUp`/`PageDown` move by `bigStep`,
 * `Home` jumps to `0`, and `End` jumps to `100`.
 */
export function compareKeyboard(
  key: string,
  { position, dir = 'ltr', step = 5, bigStep = 20 }: CompareKeyboardOptions,
): number | null {
  const current = clampPercent(position)
  const s = Number.isFinite(step) && step > 0 ? step : 5
  const bs = Number.isFinite(bigStep) && bigStep > 0 ? bigStep : 20
  switch (key) {
    case 'Home': return 0
    case 'End': return 100
    case 'ArrowRight': return clampPercent(current + (dir === 'rtl' ? -s : s))
    case 'ArrowLeft': return clampPercent(current + (dir === 'rtl' ? s : -s))
    case 'ArrowUp': return clampPercent(current + s)
    case 'ArrowDown': return clampPercent(current - s)
    case 'PageUp': return clampPercent(current + bs)
    case 'PageDown': return clampPercent(current - bs)
    default: return null
  }
}

/**
 * Build WAI-ARIA slider attributes for a before/after comparison handle.
 * Formats `aria-valuetext` as a percentage with Arabic-Indic digits for
 * Arabic locales unless the locale tag explicitly sets `-u-nu-`. Unicode bidi
 * marks that `Intl` inserts around the percent sign are removed: they are
 * announced by some screen readers and break exact string comparisons, and the
 * text sits in an attribute, not in rendered content, so it needs no isolation.
 */
export function compareAria(position: number, { label, locale = 'en' }: CompareAriaOptions = {}): CompareAria {
  const value = round4(clampPercent(position))
  const tag = locale.trim().replace(/_/g, '-') || 'en'
  const ar = isArabic(tag)
  const numberingSystem = ar && !/-nu-/i.test(tag) ? 'arab' : undefined
  let formatter: Intl.NumberFormat
  try {
    formatter = new Intl.NumberFormat(tag, { style: 'percent', numberingSystem, maximumFractionDigits: 1 })
  }
  catch {
    formatter = new Intl.NumberFormat(ar ? 'ar-EG' : 'en', { style: 'percent', maximumFractionDigits: 1 })
  }
  return {
    role: 'slider',
    'aria-label': label ?? (ar ? 'مقارنة الصور' : 'Image comparison'),
    'aria-orientation': 'horizontal',
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': value,
    'aria-valuetext': formatter.format(value / 100).replace(BIDI_MARKS, ''),
  }
}
