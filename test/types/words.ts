// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import { amountToArabicWords, numberToArabicWords, useArabicWords } from 'vue-rtl-kit'
import type {
  AmountToArabicWordsOptions,
  ArabicCurrencyCode,
  ArabicWordsGender,
  ArabicWordsInput,
  NumberToArabicWordsOptions,
  UseArabicWordsOptions,
} from 'vue-rtl-kit'

const gender: ArabicWordsGender = 'feminine'
const currency: ArabicCurrencyCode = 'KWD'
const numOpts: NumberToArabicWordsOptions = { gender, negativePrefix: 'ناقص', hundredAlef: true }
const amountOpts: AmountToArabicWordsOptions = { currency, only: false, hundredAlef: true }
const composableOpts: UseArabicWordsOptions = amountOpts

export const n1: string = numberToArabicWords(42, numOpts)
export const n2: string = numberToArabicWords(BigInt(1000))
export const a1: string = amountToArabicWords('12.500', amountOpts)
export const a2: string = amountToArabicWords(250, { currency: 'SAR' })
export const a3: string = amountToArabicWords(BigInt(500), { currency: 'OMR' })

const source = ref<ArabicWordsInput>('1250.75')
export const c1: ComputedRef<string> = useArabicWords(source)
export const c2: ComputedRef<string> = useArabicWords(source, ref(composableOpts))
export const c3: ComputedRef<string> = useArabicWords(() => 21, () => ({ gender }))

// @ts-expect-error unsupported currency code
amountToArabicWords(10, { currency: 'ZZZ' })
// @ts-expect-error currency option is required for amountToArabicWords
amountToArabicWords(10, { only: true })
// @ts-expect-error invalid gender option
numberToArabicWords(10, { gender: 'neuter' })
// @ts-expect-error computed ref is read-only
c1.value = 'صفر'
