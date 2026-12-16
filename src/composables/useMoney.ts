import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { CurrencyInfo, FormatMoneyOptions, MoneyAmount, MoneyNumerals, ParsedMoney, ParseMoneyOptions } from '../money'
import { currencyInfo, formatMoney, parseMoney } from '../money'

export interface UseMoneyReturn {
  /** Format an amount in the bound currency; per-call options win. */
  format: (amount: MoneyAmount, options?: FormatMoneyOptions) => string
  /** Parse text, assuming the bound currency when the text has none or only a shared name. */
  parse: (text: string, options?: ParseMoneyOptions) => ParsedMoney | null
  /** The table entry for the bound currency, or `null` for an unknown code. */
  info: ComputedRef<CurrencyInfo | null>
  /** Locale used by `format` and `parse`: `options.locale`, else the direction scope's, else `'ar'`. */
  locale: ComputedRef<string>
}

/**
 * Money helpers bound to a currency and to the nearest `<RtlProvider>` or
 * `createRtl()` locale. When `numerals` is not set, a configured `latn` or
 * `arab` numbering system for that locale is used.
 *
 * Holds only computed refs and plain functions (no watchers, no DOM), so it is
 * SSR-safe and works outside setup with `'ar'` as the locale.
 *
 * @example
 * const { format } = useMoney(() => order.currency, { style: 'name' })
 * format(11) // '١١ ريالًا' for SAR in an Arabic-Indic scope
 */
export function useMoney(
  currency: MaybeRefOrGetter<string>,
  options?: MaybeRefOrGetter<FormatMoneyOptions | undefined>,
): UseMoneyReturn {
  const inContext = hasInjectionContext()
  const scope = inContext ? inject(directionScopeKey, null) : null
  const instance = inContext ? inject(rtlInstanceKey, null) : null

  const locale = computed(() =>
    toValue(options)?.locale || (scope && scope.locale.value) || (instance && instance.locale.value) || 'ar')

  const defaults = computed<FormatMoneyOptions>(() => {
    const own = toValue(options) || {}
    let numerals = own.numerals
    const configured = instance && instance.options.numberingSystem
    if (!numerals && configured) {
      const tag = locale.value
      const system = typeof configured === 'string' ? configured : configured[tag] || configured[tag.split(/[-_]/)[0]!]
      if (system === 'latn' || system === 'arab') numerals = system as MoneyNumerals
    }
    return { ...own, locale: locale.value, numerals }
  })

  return {
    format: (amount, overrides) => formatMoney(amount, toValue(currency), { ...defaults.value, ...overrides }),
    parse: (text, overrides) => parseMoney(text, { currency: toValue(currency), locale: locale.value, ...overrides }),
    info: computed(() => currencyInfo(toValue(currency))),
    locale,
  }
}
