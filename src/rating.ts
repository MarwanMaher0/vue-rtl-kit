import type { Direction } from './types'

/** The horizontal part of a bounding client rect, in CSS pixels. */
export interface RatingRect {
  left: number
  width: number
  right?: number
}

export interface RatingPointerOptions {
  /** Number of stars. Default `5`. */
  max?: number
  /** `1` for whole stars (default), `0.5` for half stars. */
  step?: number
  dir?: Direction
}

export interface RatingKeyboardOptions extends RatingPointerOptions {
  value: number
  min?: number
}

export type StarFill = 0 | 0.5 | 1

/** @internal */
export function ratingMax(max = 5): number {
  return Number.isFinite(max) ? Math.max(0, Math.trunc(max)) : 0
}

/** @internal */
export function clampRating(value: number, max: number, min = 0): number {
  return Math.max(min, Math.min(max, value || 0))
}

/**
 * Select the interval under the pointer, not the nearest boundary. The first
 * half of a star therefore selects 0.5 even very close to its starting edge.
 */
export function ratingFromPointer(
  clientX: number,
  { left, width, right = left + width }: RatingRect,
  { max = 5, step = 1, dir = 'ltr' }: RatingPointerOptions = {},
): number {
  if (!Number.isFinite(left) || !Number.isFinite(right) || !Number.isFinite(width) || width <= 0) return 0
  const count = ratingMax(max)
  if (!count || !Number.isFinite(step) || step <= 0) return 0
  const increment = Math.min(step, count)
  const distance = dir === 'rtl' ? right - clientX : clientX - left
  const ticks = distance * count / (width * increment)
  return clampRating(Math.ceil(ticks) * increment, count)
}

/** Return null for keys the control should leave to the browser. */
export function ratingKeyboard(
  key: string,
  { value, max = 5, step = 1, dir = 'ltr', min = 0 }: RatingKeyboardOptions,
): number | null {
  const end = ratingMax(max)
  const start = clampRating(min, end)
  const current = clampRating(value, end, start)
  const increment = step > 0 && Number.isFinite(step) ? step : 1
  switch (key) {
    case 'Home': return start
    case 'End': return end
    case 'ArrowUp':
    case dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight':
      return Math.min(end, current + increment)
    case 'ArrowDown':
    case dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft':
      return Math.max(start, current - increment)
  }
  // ASCII, Arabic-Indic and Extended Arabic-Indic digits all start at ...0.
  if (!/^[0-9٠-٩۰-۹]$/.test(key)) return null
  const digit = key.charCodeAt(0) & 15
  return digit >= start && digit <= end ? digit : null
}

/** Fill of a zero-based star in logical order. */
export function starFill(index: number, value: number): StarFill {
  const remaining = value - index
  return remaining >= 1 ? 1 : remaining >= 0.5 ? 0.5 : 0
}

/** Clip a foreground star. CSS inset() uses physical top/right/bottom/left order. */
export function starFillStyle(index: number, value: number, dir: Direction = 'ltr'): { clipPath: string } {
  const fill = starFill(index, value)
  if (fill === 1) return { clipPath: 'inset(0)' }
  const hidden = fill === 0 ? '100%' : '50%'
  return { clipPath: dir === 'rtl' ? `inset(0 0 0 ${hidden})` : `inset(0 ${hidden} 0 0)` }
}

function isArabic(locale: string): boolean {
  return /^ar(?:[-_]|$)/i.test(locale.trim())
}

/** Localize the score and scale, inflecting the Arabic noun after the maximum. */
export function formatRatingText(value: number, max: number, locale = 'en'): string {
  const ar = isArabic(locale)
  const tag = locale.trim().replace(/_/g, '-')
  const numberingSystem = ar && !/-nu-/i.test(tag) ? 'arab' : undefined
  let numbers: Intl.NumberFormat
  try {
    numbers = new Intl.NumberFormat(tag, { numberingSystem })
  }
  catch {
    numbers = new Intl.NumberFormat(ar ? 'ar-EG' : 'en')
  }
  const score = numbers.format(value)
  const total = numbers.format(max)
  if (!ar) return `${score} of ${total}`
  switch (new Intl.PluralRules('ar').select(max)) {
    case 'one': return `${score} من نجمة واحدة`
    case 'two': return `${score} من نجمتين`
    case 'few': return `${score} من ${total} نجوم`
    default: return `${score} من ${total} نجمة`
  }
}

export interface RatingAriaOptions {
  value: number
  max?: number
  label?: string
  readonly?: boolean
  locale?: string
}

export interface RatingAria {
  role: 'slider' | 'img'
  'aria-label': string
  'aria-valuemin': 0
  'aria-valuemax': number
  'aria-valuenow': number
  'aria-valuetext': string
  'aria-readonly': 'true' | 'false'
}

/** Describe the committed rating, never the pointer preview. */
export function ratingAria({ value, max, label, readonly = false, locale = 'en' }: RatingAriaOptions): RatingAria {
  const count = ratingMax(max)
  const current = clampRating(value, count)
  const text = formatRatingText(current, count, locale)
  return {
    role: readonly ? 'img' : 'slider',
    'aria-label': label ?? (readonly ? text : isArabic(locale) ? 'التقييم' : 'Rating'),
    'aria-valuemin': 0,
    'aria-valuemax': count,
    'aria-valuenow': current,
    'aria-valuetext': text,
    'aria-readonly': readonly ? 'true' : 'false',
  }
}
