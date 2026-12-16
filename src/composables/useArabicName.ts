import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { FormatArabicNameOptions, NameSortKeyOptions, ParseArabicNameOptions, ParsedArabicName } from '../personname'
import { formatArabicName, nameSortKey, parseArabicName } from '../personname'

/** Options for {@link useArabicName}: parse, format and sort-key options in one object. */
export interface UseArabicNameOptions extends ParseArabicNameOptions, FormatArabicNameOptions, NameSortKeyOptions {}

/** What {@link useArabicName} returns. */
export interface UseArabicNameReturn {
  /** `parseArabicName(full, { style })`. */
  parsed: ComputedRef<ParsedArabicName>
  /** `formatArabicName(parsed, { order, short, initials })`. */
  formatted: ComputedRef<string>
  /** `nameSortKey(parsed, { locale })`. */
  sortKey: ComputedRef<string>
}

/**
 * A full-name field split into parts, rebuilt and keyed for sorting as it is
 * typed.
 *
 * `full` and `options` each accept a value, a ref or a getter; `null` and
 * `undefined` give the empty parse. Holds only computed refs: no watchers,
 * no lifecycle hooks and no DOM access, so the server render matches the
 * client and it works outside `setup()`.
 *
 * @example
 * const full = ref('محمد بن سلمان آل سعود')
 * const { parsed, formatted, sortKey } = useArabicName(full, { short: true })
 * parsed.value.family // 'آل سعود'
 * formatted.value // 'محمد آل سعود'
 */
export function useArabicName(
  full: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<UseArabicNameOptions | undefined>,
): UseArabicNameReturn {
  const settings = computed(() => toValue(options) ?? {})
  const parsed = computed(() => parseArabicName(toValue(full) as string, settings.value))
  return {
    parsed,
    formatted: computed(() => formatArabicName(parsed.value, settings.value)),
    sortKey: computed(() => nameSortKey(parsed.value, settings.value)),
  }
}
