import { isolate, stripBidiControls } from './bidi'
import type { FormatOptionsBase } from './format'
import { formatNumber } from './format'
import { pickForm } from './plural'

export interface NiceTicksOptions {
  /** Target number of labels, including the ends. Defaults to 5. */
  count?: number
  includeZero?: boolean
  /** Positive interval, overriding the automatic ladder. */
  step?: number
}

export interface NiceTicksResult {
  ticks: number[]
  step: number
  min: number
  max: number
}

function finite(value: number): number {
  if (!Number.isFinite(value)) throw new TypeError('Expected a finite axis value')
  return value
}

function ladder(interval: number): number {
  // Decimal construction keeps e.g. 2.5 × 10^-5 on the intended rung.
  if (interval >= 1e308) return 1e308
  const [mantissa, exponent] = (interval || Number.MIN_VALUE).toExponential().split('e')
  const m = Number(mantissa)
  const rung = m < 1.5 ? 1 : m < 2.25 ? 2 : m < 3.75 ? 2.5 : m < 7.5 ? 5 : 10
  return Number(`${rung}e${exponent}`)
}

// Represent a decimal as coefficient × 10^exponent without treating
// scientific notation as a fractional suffix (e.g. 2.5e-8 → 25 × 10^-9).
function decimalParts(value: number) {
  const [mantissa, exponent] = Math.abs(value).toExponential().split('e')
  const digits = mantissa!.replace('.', '')
  return { coefficient: Number(digits), exponent: Number(exponent) - digits.length + 1 }
}

/** Ascending ticks covering the domain. Direction belongs to the pixel range. */
export function niceTicks(
  min: number, max: number, { count = 5, includeZero = false, step }: NiceTicksOptions = {},
): NiceTicksResult {
  finite(min)
  finite(max)
  if (finite(count) <= 0 || (step !== undefined && finite(step) <= 0)) throw new RangeError('Expected positive count and step')
  if (min > max) [min, max] = [max, min]
  if (includeZero) {
    min = Math.min(min, 0)
    max = Math.max(max, 0)
  }
  if (min === max) {
    const pad = step ?? (min === 0 ? 1 : Math.abs(min) / 10 || Number.MIN_VALUE)
    min = Math.max(-Number.MAX_VALUE, min - pad)
    max = Math.min(Number.MAX_VALUE, max + pad)
    if (min === max) throw new RangeError('Step below axis resolution')
  }

  const intervals = Math.max(1, count - 1)
  const span = max - min
  step ??= ladder(Number.isFinite(span) ? span / intervals : max / intervals - min / intervals)
  // Snap near-integer quotients before floor/ceil (0.3 / 0.1, for example).
  const index = (ratio: number) => Math.abs(ratio) < 1e14 ? Number(ratio.toPrecision(15)) : ratio
  const first = Math.floor(index(min / step))
  const last = Math.ceil(index(max / step))
  const length = last - first + 1
  if (!(length <= 100_000)) throw new RangeError('Too many ticks')
  // At large offsets the requested spacing may be smaller than one ULP.
  // There is then no reliable integer grid between these two values.
  if (length < 2 || !Number.isSafeInteger(first) || !Number.isSafeInteger(last)) {
    return { ticks: [min, max], step, min, max }
  }

  // Multiply integer coefficients, never accumulate floating-point steps.
  // Restoring the decimal exponent also works beyond toFixed's 100 places.
  const { coefficient, exponent } = decimalParts(step)
  const ticks: number[] = []
  for (let i = first; i <= last; i++) {
    const product = i * coefficient
    const raw = Number.isSafeInteger(product) ? Number(`${product}e${exponent}`) : i * step
    const tick = Number.isFinite(raw) ? raw : i < 0 ? min : max
    if (!ticks.length || tick > ticks[ticks.length - 1]!) ticks.push(tick || 0)
  }
  return { ticks, step, min: ticks[0]!, max: ticks[ticks.length - 1]! }
}

export interface FormatTickOptions extends Pick<FormatOptionsBase, 'locale' | 'numberingSystem'> {
  compact?: boolean
  /** Literal suffix. '%' and 'percent' take percentage points, not ratios. */
  unit?: string
  /** Currency code to place after the magnitude. */
  currency?: string
}

const magnitudes = [
  { other: 'ألف', two: 'ألفان', few: 'آلاف', many: 'ألفًا' },
  { other: 'مليون', two: 'مليونان', few: 'ملايين', many: 'مليونًا' },
  { other: 'مليار', two: 'ملياران', few: 'مليارات', many: 'مليارًا' },
  { other: 'تريليون', two: 'تريليونان', few: 'تريليونات', many: 'تريليونًا' },
]

/** Format an axis together so even whole numbers have the same decimal places. */
export function formatTicks(
  ticks: readonly number[], { locale = 'ar', numberingSystem, compact = true, unit, currency }: FormatTickOptions = {},
): string[] {
  locale = locale.trim()
  const ar = /^ar(?:[-_]|$)/i.test(locale)
  numberingSystem ??= ar ? 'arab' : 'latn'
  const percent = unit === '%' || unit === '٪' || unit === 'percent'
  // Keep compact labels short, but allow more places on a zoomed-in
  // axis: a one-unit change near a million needs six decimal places.
  let precision = 0
  let limit = 3
  const parts = ticks.map((tick, i) => {
    const abs = Math.abs(finite(tick))
    const power = !compact ? 0 : abs >= 1e12 ? 4 : abs >= 1e9 ? 3 : abs >= 1e6 ? 2 : abs >= 1e3 ? 1 : 0
    const divisor = 1000 ** power
    const value = tick / divisor
    const places = Number.isInteger(value) ? 0 : -decimalParts(Number(value.toPrecision(15))).exponent
    precision = Math.max(precision, places)
    if (!power) limit = Math.max(limit, places)
    else if (i && tick !== ticks[i - 1]) {
      const gap = Math.abs(tick - ticks[i - 1]!) / divisor
      limit = Math.max(limit, Math.ceil(-Math.log10(gap)))
    }
    return { value, power }
  })
  precision = Math.min(precision, limit, 20)
  return parts.map(({ value, power }) => {
    // Intl may insert an ALM before a minus. Isolate the *whole* numeric
    // run instead, so the minus stays left and the percent stays right.
    const number = stripBidiControls(formatNumber(value || 0, {
      locale, numberingSystem, minimumFractionDigits: precision, maximumFractionDigits: precision,
    }))
    const sign = percent ? (/[٠-٩۰-۹]/.test(number) ? '٪' : '%') : ''
    const suffix = !ar && power ? 'KMBT'[power - 1] : ''
    let label = isolate(number + sign + suffix, 'ltr')
    if (ar && power) {
      const forms = magnitudes[power - 1]!
      // PluralRules rounds to three places. A finer visible fraction must
      // not turn 2.00001 into a dual or 3.00001 into a plural.
      const form = precision > 3 && !Number.isInteger(value) ? forms.other : pickForm(value, forms, 'ar')
      label += ` ${form}`
    }
    if (unit && !percent) label += ` ${unit}`
    if (currency) label += ` ${currency}`
    return label
  })
}

/** For a single value, e.g. a tooltip. Use formatTicks for an entire axis. */
export function formatTick(value: number, options?: FormatTickOptions): string {
  return formatTicks([value], options)[0]!
}

type Direction = 'rtl' | 'ltr'
export interface MirrorOptions { dir: Direction }
export type AxisAnchor = 'start' | 'middle' | 'end'

/** Mirror the range, not the data or the SVG text. */
export function mirrorScale([start, end]: readonly [number, number], { dir }: MirrorOptions): [number, number] {
  return dir === 'rtl' ? [end, start] : [start, end]
}

function isRtl(direction: Direction | MirrorOptions): boolean {
  return (typeof direction === 'string' ? direction : direction.dir) === 'rtl'
}

/** Reflect a category index, or the left edge of a band or tooltip box in pixels. */
export function mirrorBand(index: number, count: number, direction: Direction | MirrorOptions): number
export function mirrorBand(x: number, bandwidth: number, width: number, direction: Direction | MirrorOptions): number
export function mirrorBand(x: number, size: number, width: number | Direction | MirrorOptions, direction?: Direction | MirrorOptions): number {
  if (typeof width !== 'number') return mirrorBand(x, 1, size, width)
  return isRtl(direction!) ? width - x - size : x
}

export function mirrorAnchor(anchor: AxisAnchor, direction: Direction | MirrorOptions): AxisAnchor {
  return !isRtl(direction) || anchor === 'middle' ? anchor : anchor === 'start' ? 'end' : 'start'
}

/** Left-to-right drawing order; never reverse the caller's data in place. */
export function legendOrder<T>(items: readonly T[], dir: Direction): T[] {
  return dir === 'rtl' ? [...items].reverse() : [...items]
}

export function axisSide(side: 'start' | 'end', dir: Direction): 'left' | 'right' {
  return (side === 'start') === (dir === 'ltr') ? 'left' : 'right'
}
