import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import type { AddressCountry, FormatAddressTextOptions, PostalAddress } from '../address'
import { formatAddress } from '../address'
import { directionScopeKey, rtlInstanceKey } from '../keys'

/** Options for {@link useAddress}. */
export interface UseAddressOptions extends Omit<FormatAddressTextOptions, 'country'> {
  /** ISO 3166-1 alpha-2 country code. Defaults to `''` (generic international line order). */
  country?: AddressCountry | (string & {})
}

/** Reactive formatted address returned by {@link useAddress}. */
export interface UseAddressReturn {
  /** Formatted display lines following the address, options, and active locale. */
  lines: ComputedRef<string[]>
  /** Formatted multi-line text joined by `separator` (defaults to `'\n'`). */
  text: ComputedRef<string>
}

/**
 * Reactively format a postal address as display `lines` and joined `text`.
 *
 * Follows reactive changes to `source`, `options`, and — when `options.locale`
 * is not provided — the active `<RtlProvider>` or `createRtl()` locale (and its
 * configured `numberingSystem`). Holds only computed refs: no DOM access, no
 * watchers, and safe during SSR or outside `setup()`.
 *
 * @example
 * const address = ref({ buildingNumber: '8228', street: 'طريق الملك فهد', district: 'العليا', city: 'الرياض', postalCode: '12214' })
 * const { lines, text } = useAddress(address, { country: 'SA', locale: 'ar-SA' })
 */
export function useAddress(
  source: MaybeRefOrGetter<PostalAddress | null | undefined>,
  options?: MaybeRefOrGetter<UseAddressOptions | undefined>,
): UseAddressReturn {
  const inCtx = hasInjectionContext()
  const scope = inCtx ? inject(directionScopeKey, null) : null
  const inst = inCtx ? inject(rtlInstanceKey, null) : null
  const ctx = scope || inst
  const get = (): UseAddressOptions => toValue(options) || {}

  const lines = computed<string[]>(() => {
    const o = get()
    const locale = (o.locale && o.locale.trim()) || (ctx ? ctx.locale.value : 'en')
    const cfg = o.numberingSystem === undefined && inst
      ? inst.options.numberingSystem
      : o.numberingSystem
    return formatAddress(toValue(source), {
      ...o,
      country: o.country || '',
      locale,
      numberingSystem: cfg && typeof cfg === 'object'
        ? (cfg[locale] || cfg[locale.split(/[-_]/)[0]!])
        : cfg,
    })
  })

  return {
    lines,
    text: computed<string>(() => {
      const sep = get().separator
      return lines.value.join(sep === undefined ? '\n' : sep)
    }),
  }
}
