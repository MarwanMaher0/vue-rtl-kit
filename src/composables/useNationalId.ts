import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type {
  FormatNationalIdOptions,
  NationalIdCountry,
  NationalIdInfoMap,
  NationalIdInvalidReason,
} from '../nationalid'
import { formatNationalId, inspectNationalId } from '../nationalid'

/** Computed field state returned by {@link useNationalId}. */
export interface UseNationalIdReturn<C extends NationalIdCountry = NationalIdCountry> {
  valid: ComputedRef<boolean>
  normalized: ComputedRef<string>
  formatted: ComputedRef<string>
  info: ComputedRef<NationalIdInfoMap[C] | null>
  reason: ComputedRef<NationalIdInvalidReason | undefined>
}

/**
 * Reactive national ID field state for Vue forms; no plugin, DOM, or lifecycle
 * hooks required (SSR-safe).
 */
export function useNationalId<C extends NationalIdCountry = NationalIdCountry>(
  source: MaybeRefOrGetter<string | null | undefined>,
  country: MaybeRefOrGetter<C>,
  options?: MaybeRefOrGetter<FormatNationalIdOptions | undefined>,
): UseNationalIdReturn<C> {
  const state = computed(() => inspectNationalId(toValue(source) || '', toValue(country)))
  return {
    valid: computed(() => state.value.valid),
    normalized: computed(() => state.value.normalized),
    formatted: computed(() => formatNationalId(state.value.normalized, toValue(country), toValue(options))),
    info: computed(() => state.value.info as NationalIdInfoMap[C] | null),
    reason: computed(() => state.value.reason),
  }
}
