import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { FormatIbanOptions, IbanCountry, IbanInvalidReason, ValidateIbanOptions } from '../iban'
import { formatIban, normalizeIban, validateIban } from '../iban'

export type UseIbanOptions = ValidateIbanOptions & FormatIbanOptions

export interface UseIbanReturn {
  normalized: ComputedRef<string>
  formatted: ComputedRef<string>
  valid: ComputedRef<boolean>
  reason: ComputedRef<IbanInvalidReason | undefined>
  country: ComputedRef<IbanCountry | undefined>
}

/** Reactive IBAN field state; no plugin, DOM or lifecycle hooks required. */
export function useIban(
  source: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<UseIbanOptions | undefined>,
): UseIbanReturn {
  const raw = computed(() => toValue(source) ?? '')
  // Validate the paste, not the lossy normalized/display value.
  const result = computed(() => validateIban(raw.value, toValue(options)))
  return {
    normalized: computed(() => normalizeIban(raw.value)),
    formatted: computed(() => formatIban(raw.value, toValue(options))),
    valid: computed(() => result.value.valid),
    reason: computed(() => result.value.reason),
    country: computed(() => result.value.country),
  }
}
