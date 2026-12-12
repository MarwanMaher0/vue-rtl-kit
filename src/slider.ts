import { formatNumber, withNumberingSystem } from './format'
import { logicalArrow } from './logical'
import type { Direction } from './types'

export type SliderOrientation = 'horizontal' | 'vertical'

export interface SliderOptions {
  min: number
  max: number
  /** Positive interval from `min`. Omit for continuous values. */
  step?: number
}

export type SliderPointer = Pick<PointerEvent, 'clientX' | 'clientY'>
export type SliderRect = Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'> & Partial<DOMRectReadOnly>

export interface PointerToRatioOptions {
  dir: Direction
  orientation: SliderOrientation
}

export interface SliderKeyOptions extends SliderOptions {
  dir: Direction
  /** Value increment for PageUp and PageDown. Defaults to ten steps. */
  largeStep?: number
}

export interface FormatSliderValueOptions extends Intl.NumberFormatOptions {
  locale?: string
}

/** @internal */
export function clampSlider(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n))
}

function decimalPlaces(value: number): number {
  const [mantissa, exponent] = String(value).split('e')
  return (mantissa!.split('.')[1] || '').length - (Number(exponent) || 0)
}

function roundDecimal(value: number, a: number, b: number): number {
  const places = Math.max(0, decimalPlaces(a), decimalPlaces(b))
  return places <= 100 ? +value.toFixed(places) : value
}

/** @internal */
export function addSliderValues(a: number, b: number): number {
  return roundDecimal(a + b, a, b)
}

/** @internal Snap to the grid anchored at min, treating max as an additional stop. */
export function snapSliderValue(value: number, { min, max, step }: SliderOptions, round = Math.round): number {
  if (!Number.isFinite(max - min) || min > max || Number.isNaN(value)
    || (step !== undefined && (!Number.isFinite(step) || step <= 0))) {
    throw new RangeError('Invalid slider input, bounds or step')
  }
  if (value <= min) return min
  if (value >= max) return max
  if (step === undefined) return value

  const tick = (value - min) / step
  if (!Number.isFinite(tick)) return value
  // Correct decimal division just below a whole tick or a midpoint.
  const epsilon = Math.min(0.25, Number.EPSILON * Math.max(1, tick) * 2)
  const index = round(tick + (round === Math.ceil ? -epsilon : epsilon))
  const snapped = roundDecimal(min + index * step, min, step)
  return round === Math.round && max - value <= value - snapped ? max : Math.min(max, snapped)
}

/** Clamp and optionally snap a value, then normalize it to the interval [0, 1]. */
export function valueToRatio(value: number, options: SliderOptions): number {
  return sliderRatio(snapSliderValue(value, options), options)
}

/** @internal Normalize a value already on the step grid. */
export function sliderRatio(value: number, { min, max }: SliderOptions): number {
  return min === max ? 0 : addSliderValues(value, -min) / addSliderValues(max, -min)
}

/** Clamp a ratio to [0, 1] and convert it to a value, optionally snapping to step. */
export function ratioToValue(ratio: number, options: SliderOptions): number {
  const { min, max } = options
  return snapSliderValue(ratio <= 0 ? min : ratio >= 1 ? max : min + ratio * (max - min), options)
}

/** Measure from inline-start for horizontal tracks, or from the bottom for vertical tracks. */
export function pointerToRatio(
  { clientX, clientY }: SliderPointer,
  rect: SliderRect,
  { dir, orientation }: PointerToRatioOptions,
): number {
  const vertical = orientation === 'vertical'
  const size = vertical ? rect.height : rect.width
  if (size <= 0) return 0
  const ratio = (vertical ? clientY - rect.top : clientX - rect.left) / size
  return clampSlider(vertical || dir === 'rtl' ? 1 - ratio : ratio, 0, 1)
}

/** Return the value after a slider key press, or null for an unrelated key. */
export function sliderKey(key: string, value: number, options: SliderKeyOptions): number | null {
  const direction = logicalArrow(key, options.dir)
  const pageUp = key === 'PageUp'
  if (!direction && !pageUp && key !== 'PageDown') return null
  const { min, max, step = 1, largeStep = step * 10 } = options
  const bounds = { min, max, step }
  const current = snapSliderValue(value, bounds)
  if (direction === 'first') return min
  if (direction === 'last') return max
  const delta = direction ? step : Math.max(0, largeStep)
  return snapSliderValue(current + (direction === 'next' || direction === 'up' || pageUp ? delta : -delta), bounds)
}

function arabicNumberingSystem(locale: string): 'arab' | undefined {
  return /^ar(?:[-_]|$)/i.test(locale) ? 'arab' : undefined
}

/** @internal A per-slider formatter, recreated only when the locale changes. */
export function createSliderAriaFormatter(locale: string): Intl.NumberFormat {
  const tag = locale.trim().replace(/_/g, '-')
  const numberingSystem = arabicNumberingSystem(tag)
  const format = (candidate: string) => new Intl.NumberFormat(withNumberingSystem(candidate, numberingSystem), { maximumFractionDigits: 20 })
  for (const candidate of [tag, tag.split('-')[0]!]) {
    try { return format(candidate) }
    catch { /* Try the base language before falling back to English. */ }
  }
  return format('en')
}

/** Format an accessible slider value. Arabic locales default to Arabic-Indic digits. */
export function formatSliderValue(value: number, options: FormatSliderValueOptions = {}): string {
  const locale = (options.locale || 'en').trim()
  const numberingSystem = options.numberingSystem || arabicNumberingSystem(locale)
  return formatNumber(value, { ...options, locale, numberingSystem })
}
