// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  formatNationalId,
  normalizeNationalId,
  parseNationalId,
  useNationalId,
  validateNationalId,
} from 'vue-rtl-kit'
import type {
  EgyptianNationalIdInfo,
  EmiratesNationalIdInfo,
  FormatNationalIdOptions,
  KuwaitiNationalIdInfo,
  NationalIdCountry,
  NationalIdInfo,
  NationalIdInvalidReason,
  NationalIdValidationResult,
  SaudiNationalIdInfo,
  UseNationalIdReturn,
} from 'vue-rtl-kit'

const country = ref<NationalIdCountry>('SA')
const source = ref('1000000008')
const formatOptions: FormatNationalIdOptions = { isolate: false }

export const normalized: string = normalizeNationalId(source.value, 'SA')
export const formatted: string = formatNationalId(source.value, 'SA', formatOptions)
export const result: NationalIdValidationResult = validateNationalId(source.value, country.value)
export const reason: NationalIdInvalidReason | undefined = result.reason

export const saInfo: SaudiNationalIdInfo | null = parseNationalId(source.value, 'SA')
export const aeInfo: EmiratesNationalIdInfo | null = parseNationalId(source.value, 'AE')
export const egInfo: EgyptianNationalIdInfo | null = parseNationalId(source.value, 'EG')
export const kwInfo: KuwaitiNationalIdInfo | null = parseNationalId(source.value, 'KW')
export const dynamicInfo: NationalIdInfo | null = parseNationalId(source.value, country.value)

const field: UseNationalIdReturn = useNationalId(source, country, ref(formatOptions))
export const fieldRefs: [
  ComputedRef<boolean>,
  ComputedRef<string>,
  ComputedRef<string>,
  ComputedRef<NationalIdInfo | null>,
  ComputedRef<NationalIdInvalidReason | undefined>,
] = [field.valid, field.normalized, field.formatted, field.info, field.reason]

const egField = useNationalId(() => source.value, 'EG')
export const narrowedGov: string | undefined = egField.info.value?.governorate

// @ts-expect-error unsupported country code
validateNationalId(source.value, 'XX')
// @ts-expect-error isolate must be a boolean
formatNationalId(source.value, 'SA', { isolate: 'yes' })
// @ts-expect-error computed state is read-only
field.valid.value = true
