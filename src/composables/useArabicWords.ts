import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { AmountToArabicWordsOptions, NumberToArabicWordsOptions } from '../words'
import { amountToArabicWords, numberToArabicWords } from '../words'

export type ArabicWordsInput = number | bigint | string | null | undefined
export type UseArabicWordsOptions = NumberToArabicWordsOptions | AmountToArabicWordsOptions

const INTEGER_PATTERN = /^[+-]?\d+$/

/**
 * Reactively spell a number or monetary amount in Arabic words (tafqit).
 *
 * When `options` includes `currency`, formats via {@link amountToArabicWords};
 * otherwise formats an integer via {@link numberToArabicWords}. Returns `''`
 * when the input is `null`, `undefined`, empty, or invalid so live form
 * bindings do not throw while the user edits a field. Holds only a computed
 * ref: no DOM access, no plugin required, and SSR-safe.
 */
export function useArabicWords(
  value: MaybeRefOrGetter<ArabicWordsInput>,
  options?: MaybeRefOrGetter<UseArabicWordsOptions | undefined>,
): ComputedRef<string> {
  return computed(() => {
    const raw = toValue(value)
    if (raw === null || raw === undefined) return ''
    if (typeof raw === 'string' && raw.trim() === '') return ''

    const opts = toValue(options)
    try {
      if (opts && 'currency' in opts && opts.currency !== undefined) {
        return amountToArabicWords(raw, opts)
      }
      if (typeof raw === 'string') {
        const trimmed = raw.trim()
        if (!INTEGER_PATTERN.test(trimmed)) return ''
        return numberToArabicWords(BigInt(trimmed), opts)
      }
      return numberToArabicWords(raw, opts)
    }
    catch (error) {
      if (error instanceof RangeError) return ''
      throw error
    }
  })
}
