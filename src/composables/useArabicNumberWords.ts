import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type {
  ArabicNumberWordsParseReason,
  ParseArabicAmountOptions,
  ParseArabicAmountResult,
  ParseArabicNumberWordsOptions,
} from '../wordsparse'
import { parseArabicAmount, parseArabicNumberWords } from '../wordsparse'

export type UseArabicNumberWordsOptions = ParseArabicAmountOptions & ParseArabicNumberWordsOptions

export interface UseArabicNumberWordsReturn {
  /** Parsed number, or `null` while the text is empty or invalid. */
  value: ComputedRef<number | null>
  /** Parsed monetary amount (`{ ok, value, currency, minor, matched, rest }`), or `null`. */
  amount: ComputedRef<Exclude<ParseArabicAmountResult, { ok: false }> | null>
  /** Stable parse reason (`'empty'`, `'no-match'`, …), or `null` on success. */
  error: ComputedRef<ArabicNumberWordsParseReason | null>
}

/**
 * Reactively parse Arabic number words from a text field (voice input, OCR,
 * chat) with {@link parseArabicNumberWords} and {@link parseArabicAmount}.
 * Holds only computed refs: no DOM access, no plugin required, SSR-safe.
 */
export function useArabicNumberWords(
  text: MaybeRefOrGetter<string | null | undefined>,
  options?: MaybeRefOrGetter<UseArabicNumberWordsOptions | undefined>,
): UseArabicNumberWordsReturn {
  const parsed = computed(() => parseArabicNumberWords(toValue(text) ?? '', toValue(options)))
  const value = computed(() => (parsed.value.ok ? parsed.value.value : null))
  const amount = computed(() => {
    const result = parseArabicAmount(toValue(text) ?? '', toValue(options))
    return result.ok ? result : null
  })
  const error = computed(() => (parsed.value.ok ? null : parsed.value.reason))
  return { value, amount, error }
}
