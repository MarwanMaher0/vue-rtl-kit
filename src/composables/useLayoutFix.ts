import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { GuessLayoutMistakeOptions, LayoutMistake } from '../layout'
import { guessLayoutMistake } from '../layout'

/** What {@link useLayoutFix} returns. */
export interface UseLayoutFixReturn {
  /**
   * Whether the current value looks like it was typed on the wrong keyboard
   * layout. Drives the `v-if` of the hint.
   */
  mistaken: ComputedRef<boolean>
  /**
   * The corrected text for the hint, `''` while there is no mistake, so a
   * template can render it without checking the flag first.
   */
  suggestion: ComputedRef<string>
  /**
   * The text to put in the field: the conversion when a mistake was detected,
   * the source value unchanged otherwise, so applying it blindly is safe.
   */
  apply: () => string
}

/**
 * A reactive "did you mean …?" hint for a search box that received text typed
 * on the wrong keyboard layout.
 *
 * `mistaken` and `suggestion` follow `source` and `options` as they change:
 * both arguments accept a value, a ref or a getter, and the result is recomputed
 * only when one of them changes. `apply()` reads the same computation, so a
 * click on the suggestion writes exactly what the hint showed.
 *
 * Holds only computed refs: no DOM access, no watchers, no lifecycle hooks, so
 * it is safe during SSR and outside `setup()`.
 *
 * @example
 * const query = ref('hgjv')
 * const { mistaken, suggestion, apply } = useLayoutFix(query)
 * mistaken.value // true
 * suggestion.value // 'التر'
 * query.value = apply() // 'التر'
 * mistaken.value // false
 */
export function useLayoutFix(
  source: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<GuessLayoutMistakeOptions | undefined>,
): UseLayoutFixReturn {
  const result = computed<LayoutMistake>(() => {
    const raw = toValue(source)
    return guessLayoutMistake(typeof raw === 'string' ? raw : '', toValue(options))
  })
  return {
    mistaken: computed(() => result.value.mistaken),
    suggestion: computed(() => (result.value.mistaken ? result.value.converted : '')),
    apply: () => result.value.converted,
  }
}