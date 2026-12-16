import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { FuzzyMatchOptions, FuzzyMatchResult } from '../fuzzy'
import { fuzzyMatch } from '../fuzzy'

/**
 * Reactive fuzzy ranking of a list against a query.
 *
 * `items`, `query` and `options` each accept a plain value, a ref or a getter,
 * and the returned computed ref re-ranks whenever any of them changes. It
 * holds only a computed ref — no watchers, no lifecycle hooks, no DOM access —
 * so it is safe during SSR and produces identical server and client output.
 *
 * The value is exactly `fuzzyMatch(query, items, options)`: `[{ item, score,
 * index, ranges }]` sorted by score descending and then original order, with
 * highlight ranges in UTF-16 offsets of each item's original text.
 *
 * @example
 * const query = ref('')
 * const people = ref([{ name: 'محمد' }, { name: 'خالد' }])
 * const matches = useFuzzyMatch(people, query, { getText: p => p.name })
 */
export function useFuzzyMatch<T>(
  items: MaybeRefOrGetter<readonly T[] | null | undefined>,
  query: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<FuzzyMatchOptions<T> | null | undefined>,
): ComputedRef<FuzzyMatchResult<T>[]> {
  return computed<FuzzyMatchResult<T>[]>(() => fuzzyMatch(toValue(query), toValue(items), toValue(options)))
}
