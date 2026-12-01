// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import { formatIban, normalizeIban, useIban, validateIban } from 'vue-rtl-kit'
import type {
  FormatIbanOptions, IbanCountry, IbanInvalidReason, IbanValidationResult,
  UseIbanOptions, UseIbanReturn, ValidateIbanOptions,
} from 'vue-rtl-kit'

const countries: readonly IbanCountry[] = ['SA', 'BH'] as const
const validationOptions: ValidateIbanOptions = { countries }
const formatOptions: FormatIbanOptions = { separator: '-', isolate: false }
const options: UseIbanOptions = { ...validationOptions, ...formatOptions }
const source = ref('bh02')

export const normalized: string = normalizeIban(source.value)
export const formatted: string = formatIban(source.value, formatOptions)
export const result: IbanValidationResult = validateIban(source.value, validationOptions)
export const reason: IbanInvalidReason | undefined = result.reason
export const country: IbanCountry | undefined = result.country
const field: UseIbanReturn = useIban(source, ref(options))
export const values: [ComputedRef<string>, ComputedRef<string>, ComputedRef<boolean>,
  ComputedRef<IbanInvalidReason | undefined>, ComputedRef<IbanCountry | undefined>] =
  [field.normalized, field.formatted, field.valid, field.reason, field.country]
export const fromGetters: UseIbanReturn = useIban(() => source.value, () => options)

// @ts-expect-error arbitrary country codes are not supported
validateIban(source.value, { countries: ['ZZ'] })
// @ts-expect-error separator is a string
formatIban(source.value, { separator: 4 })
// @ts-expect-error computed state cannot be written back to the input
field.normalized.value = ''
