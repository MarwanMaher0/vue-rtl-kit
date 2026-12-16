import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type {
  HarakatIssue,
  NormalizeHarakatOptions,
  StripHarakatOptions,
} from '../harakat'
import { inspectHarakat, normalizeHarakat, stripHarakat } from '../harakat'

/** Options for {@link useHarakat}, forwarding to `stripHarakat` and `normalizeHarakat`. */
export interface UseHarakatOptions extends StripHarakatOptions, NormalizeHarakatOptions {}

/** Reactive harakat analysis and transforms returned by {@link useHarakat}. */
export interface UseHarakatReturn {
  /** Text with harakat removed via `stripHarakat`. */
  stripped: ComputedRef<string>
  /** Text with harakat normalized via `normalizeHarakat`. */
  normalized: ComputedRef<string>
  /** Fraction of Arabic letters carrying harakat (`0` to `1`). */
  coverage: ComputedRef<number>
  /** Harakat issues found by `inspectHarakat`. */
  issues: ComputedRef<HarakatIssue[]>
}

/**
 * Reactively strip, normalize and inspect Arabic harakat in a ref, getter or
 * plain string. Holds only computed refs with no DOM access, so it is SSR-safe.
 */
export function useHarakat(
  text: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<UseHarakatOptions | undefined>,
): UseHarakatReturn {
  const source = computed(() => {
    const value = toValue(text)
    return typeof value === 'string' ? value : ''
  })
  const inspection = computed(() => inspectHarakat(source.value))

  return {
    stripped: computed(() => stripHarakat(source.value, toValue(options))),
    normalized: computed(() => normalizeHarakat(source.value, toValue(options))),
    coverage: computed(() => inspection.value.coverage),
    issues: computed(() => inspection.value.issues),
  }
}
