// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import {
  formatWhileTyping,
  normalizeNumericInput,
  useNumberInput,
} from 'vue-rtl-kit'
import type {
  FormatWhileTypingOptions,
  FormattedTypingResult,
  NormalizeNumericInputOptions,
  NormalizedNumericInput,
  NumberInputModel,
  NumberInputProps,
  UseNumberInputOptions,
  UseNumberInputReturn,
} from 'vue-rtl-kit'

const normOpts: NormalizeNumericInputOptions = {
  locale: 'ar-EG',
  numberingSystem: 'arab',
  allowNegative: true,
  maxFractionDigits: 2,
}
export const norm: NormalizedNumericInput = normalizeNumericInput('١٬٢٣٤٫٥٠', normOpts)

const typingOpts: FormatWhileTypingOptions = {
  ...normOpts,
  useGrouping: true,
}
export const typed: FormattedTypingResult = formatWhileTyping('1234.5', 6, typingOpts)

const model: NumberInputModel = ref<number | null>(1250.5)
const opts: UseNumberInputOptions = {
  locale: 'ar-SA',
  numberingSystem: 'arab',
  min: 0,
  max: 1_000_000,
  maxFractionDigits: 2,
}
const field: UseNumberInputReturn = useNumberInput(model, opts)
export const inputRef: Ref<HTMLInputElement | null> = field.inputRef
export const displayValue: Ref<string> = field.displayValue
export const valid: ComputedRef<boolean> = field.valid
export const inputProps: ComputedRef<NumberInputProps> = field.inputProps

// Also accepts a nullable/undefined model ref (such as defineModel<number | null>()).
const optionalModel = ref<number | null | undefined>(undefined)
export const optionalField: UseNumberInputReturn = useNumberInput(optionalModel, () => ({ locale: 'fa-IR' }))

// @ts-expect-error text must be a string
normalizeNumericInput(123)
