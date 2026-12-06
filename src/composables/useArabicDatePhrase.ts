import { computed, toValue } from 'vue'
import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { parseArabicDatePhrase } from '../datephrase'
import type { ArabicDatePhraseOptions, ArabicDatePhraseResult } from '../datephrase'

export interface UseArabicDatePhraseOptions extends ArabicDatePhraseOptions {
  /** BCP-47 locale for the preview. Defaults to Arabic ('ar'). */
  locale?: string
}

export interface UseArabicDatePhraseReturn {
  result: ComputedRef<ArabicDatePhraseResult>
  date: ComputedRef<Date | null>
  preview: ComputedRef<string>
}

/** Parse a reactive text field and preview the result without accessing the DOM. */
export function useArabicDatePhrase(
  text: MaybeRefOrGetter<string>,
  options?: MaybeRefOrGetter<UseArabicDatePhraseOptions | undefined>,
): UseArabicDatePhraseReturn {
  const result = computed(() => parseArabicDatePhrase(toValue(text), toValue(options)))
  const date = computed(() => result.value.ok ? result.value.date : null)
  const preview = computed(() => {
    const value = result.value
    if (!value.ok) return ''
    const { locale = 'ar', timeZone } = toValue(options) ?? {}
    try {
      // Display the last included instant, not the exclusive range bound.
      const last = value.end && new Date(+value.end - 1)
      const format = new Intl.DateTimeFormat(locale, {
        timeZone,
        dateStyle: 'medium',
        timeStyle: value.precision === 'time' || (last && +last - +value.date < 86_400_000) ? 'short' : undefined,
      })
      return last ? format.formatRange(value.date, last) : format.format(value.date)
    }
    catch {
      return ''
    }
  })
  return { result, date, preview }
}
