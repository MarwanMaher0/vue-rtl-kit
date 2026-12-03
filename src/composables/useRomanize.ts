import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { RomanizeOptions } from '../romanize'
import { romanizeArabic } from '../romanize'

/**
 * The Latin spelling of an Arabic name field, kept up to date as it is typed.
 *
 * Returns `romanizeArabic(source, options)` as a computed ref. Both arguments
 * accept a value, a ref or a getter, so switching `scheme` between `'icao'`
 * and `'simple'` updates the result as well as editing the text. A source
 * that is not a string (`null`, `undefined`) gives `''`.
 *
 * Holds only a computed ref: no DOM access, no watchers and no lifecycle
 * hooks, so it is safe during SSR and outside `setup()`.
 *
 * @example
 * const name = ref('عبد العزيز')
 * const latin = useRomanize(name, { scheme: 'icao' })
 * latin.value // 'EBD ALEZYZ'
 */
export function useRomanize(
  source: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<RomanizeOptions | undefined>,
): ComputedRef<string> {
  return computed(() => romanizeArabic(toValue(source) as string, toValue(options)))
}
