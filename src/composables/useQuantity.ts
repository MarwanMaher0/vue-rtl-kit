import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import { directionScopeKey } from '../keys'
import type { FormatQuantityOptions, ParseQuantityReason, ParseQuantityResult, UnitDimension, UnitId } from '../units'
import { convertQuantity, formatQuantity, parseQuantity, UNIT_DIMENSIONS } from '../units'

/** Options for {@link useQuantity}. Every one may be a value, a ref or a getter. */
export interface UseQuantityOptions {
  /** The unit to convert to and to format in. */
  to: MaybeRefOrGetter<UnitId>
  /**
   * The dimension the text must have, as in `parseQuantity()`. Defaults to
   * the dimension of `to`, so `3 kilo` in a field that converts to miles is
   * three kilometres.
   */
  dimension?: MaybeRefOrGetter<UnitDimension | undefined>
  /**
   * Locale of `formatted`. Defaults to the locale of the nearest
   * `<RtlProvider>` or `createRtl()`, then `'en'`.
   */
  locale?: MaybeRefOrGetter<string | undefined>
  /** `'short'` (default), `'long'` or `'narrow'`, as in `formatQuantity()`. */
  unitDisplay?: MaybeRefOrGetter<FormatQuantityOptions['unitDisplay'] | undefined>
}

/** What {@link useQuantity} returns. */
export interface UseQuantityReturn {
  /** `parseQuantity(text, { dimension })`: the quantity as typed, or the reason it was not read. */
  parsed: ComputedRef<ParseQuantityResult>
  /** The value in the `to` unit, rounded as `convertQuantity()` rounds, or `null`. */
  converted: ComputedRef<number | null>
  /** `formatQuantity(converted, to, { locale, unitDisplay })`, or `''`. */
  formatted: ComputedRef<string>
  /**
   * `null` when there is a result. Otherwise the reason of `parsed`; `'unit'`
   * when `to` is not a unit or `dimension` is not its dimension; `'range'`
   * when the converted value is too large for a `number`.
   */
  error: ComputedRef<ParseQuantityReason | null>
}

/**
 * Follow a text field that holds a quantity: parse it, convert it to one
 * unit and format the result for the current locale.
 *
 * The locale is resolved like `usePagination()`: the `locale` option, then
 * the nearest `<RtlProvider>` or `createRtl()`, then `'en'`. The composable
 * holds only computed refs: no watchers, no timers, no DOM access, so it is
 * safe during SSR and outside `setup()`, and it never throws.
 *
 * @example
 * const text = ref('٥ كم')
 * const { converted, formatted, error } = useQuantity(text, { to: 'mi', locale: 'ar-EG' })
 * converted.value // 3.10685596119
 * formatted.value // '\u2067٣٫١٠٧ ميل\u2069'
 * error.value // null
 */
export function useQuantity(
  text: MaybeRefOrGetter<string | null | undefined>,
  options: UseQuantityOptions,
): UseQuantityReturn {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const parsed = computed(() => parseQuantity(toValue(text), {
    dimension: toValue(options.dimension) || UNIT_DIMENSIONS[toValue(options.to)],
  }))
  const converted = computed(() => {
    const quantity = parsed.value
    if (!quantity.ok) return null
    try {
      return convertQuantity(quantity.value, quantity.unit, toValue(options.to))
    }
    catch {
      return null
    }
  })
  const formatted = computed(() => {
    if (converted.value === null) return ''
    try {
      return formatQuantity(converted.value, toValue(options.to), {
        locale: toValue(options.locale) || (context ? context.locale.value : ''),
        unitDisplay: toValue(options.unitDisplay),
      })
    }
    catch {
      return ''
    }
  })
  const error = computed(() => {
    const quantity = parsed.value
    if (!quantity.ok) return quantity.reason
    if (converted.value !== null) return null
    return UNIT_DIMENSIONS[toValue(options.to)] === quantity.dimension ? 'range' : 'unit'
  })
  return { parsed, converted, formatted, error }
}
