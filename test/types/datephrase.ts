import { ref } from 'vue'
import { parseArabicDatePhrase, useArabicDatePhrase } from 'vue-rtl-kit'
import type {
  ArabicDateDialect,
  ArabicDatePhraseOptions,
  ArabicDatePhrasePrecision,
  ArabicDatePhraseResult,
  UseArabicDatePhraseOptions,
  UseArabicDatePhraseReturn,
} from 'vue-rtl-kit'
import type { ComputedRef } from 'vue'

const dialect: ArabicDateDialect = 'gulf'
const options: ArabicDatePhraseOptions = { dialects: [dialect], timeZone: 'Asia/Riyadh', weekStart: 0 }
const result: ArabicDatePhraseResult = parseArabicDatePhrase('باجر', options)
if (result.ok) {
  const date: Date = result.date
  const end: Date | null = result.end
  const precision: ArabicDatePhrasePrecision = result.precision
  void [date, end, precision]
}
else {
  // @ts-expect-error A failed parse does not have a date field.
  void result.date
}
export const useOptions: UseArabicDatePhraseOptions = { ...options, locale: 'ar-SA' }
const model: UseArabicDatePhraseReturn = useArabicDatePhrase(ref('باجر'), ref(useOptions))
export const date: ComputedRef<Date | null> = model.date
export const preview: ComputedRef<string> = model.preview
export const parsed: ComputedRef<ArabicDatePhraseResult> = model.result
// @ts-expect-error Only the three documented dialects are accepted.
export const invalid = parseArabicDatePhrase('باجر', { dialects: ['other'] })
