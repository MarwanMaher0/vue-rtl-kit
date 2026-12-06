import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import { parseArabicAmount, parseArabicNumberWords, useArabicNumberWords } from 'vue-rtl-kit'
import type {
  ArabicNumberWordsDialect,
  ArabicNumberWordsParseReason,
  ParseArabicAmountOptions,
  ParseArabicAmountResult,
  ParseArabicNumberWordsOptions,
  ParseArabicNumberWordsResult,
  UseArabicNumberWordsReturn,
} from 'vue-rtl-kit'

const dialect: ArabicNumberWordsDialect = 'egyptian'
const numOpts: ParseArabicNumberWordsOptions = { dialects: [dialect, 'gulf'] }
const amountOpts: ParseArabicAmountOptions = { currency: 'SAR', dialects: ['egyptian'] }

export const p1: ParseArabicNumberWordsResult = parseArabicNumberWords('خمسة', numOpts)
export const p2: ParseArabicAmountResult = parseArabicAmount('خمسة ريالات سعودية', amountOpts)

const text = ref('خمسة')
export const c1: UseArabicNumberWordsReturn = useArabicNumberWords(text, amountOpts)
export const v1: ComputedRef<number | null> = c1.value
export const e1: ComputedRef<ArabicNumberWordsParseReason | null> = c1.error
if (p1.ok) {
  const _value: number = p1.value
  const _matched: string = p1.matched
  void _value
  void _matched
}
else {
  const _reason: ArabicNumberWordsParseReason = p1.reason
  void _reason
}
if (p2.ok) {
  const _minor: number = p2.minor
  const _matched: string = p2.matched
  const _rest: string = p2.rest
  void _minor
  void _matched
  void _rest
}
else {
  const _reason: ArabicNumberWordsParseReason = p2.reason
  void _reason
}
export const noMatch: ArabicNumberWordsParseReason = 'no-match'

// @ts-expect-error dialect must be a known dialect name shape checked at runtime
parseArabicNumberWords('خمسة', { dialects: [42] })
