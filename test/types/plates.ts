/**
 * Compile-time checks for normalizePlate, formatPlate, isSamePlate, and
 * usePlateInput against the built declarations (ESM and CommonJS twins).
 */
import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  formatPlate,
  isSamePlate,
  normalizePlate,
  usePlateInput,
} from 'vue-rtl-kit'
import type {
  NormalizedPlate,
  NormalizePlateOptions,
  NormalizePlateResult,
  PlateCountry,
  PlateError,
  PlateErrorCode,
  PlateFormatStyle,
  PlateInputScript,
  UsePlateInputOptions,
  UsePlateInputReturn,
} from 'vue-rtl-kit'

const country: PlateCountry = 'SA'
const style: PlateFormatStyle = 'both'
const script: PlateInputScript = 'arabic'
const opts: NormalizePlateOptions = { country }

export const res: NormalizePlateResult = normalizePlate('ا ب ح ١٢٣٤', opts)
if (res.ok) {
  const valid: NormalizedPlate = res
  const c: PlateCountry = valid.country
  const ar: string = valid.letters
  const la: string = valid.latinLetters
  const d: string = valid.digits
  const t: string = valid.text
  void [c, ar, la, d, t]
}
else {
  const err: PlateError = res
  const code: PlateErrorCode = err.error
  void code
}

export const defaultCountry: NormalizePlateResult = normalizePlate('1234 ABJ')
export const egPlate: NormalizePlateResult = normalizePlate('أ ب ج ١٢٣', { country: 'EG' })

export const formattedArabic: string = formatPlate(res, 'arabic')
export const formattedLatin: string = formatPlate('1234 ABJ', 'latin')
export const formattedBoth: string = formatPlate(res, style)
export const formattedDefault: string = formatPlate(res)
export const formattedEg: string = formatPlate('أ ب ج ١٢٣', 'both', { country: 'EG' })

export const same1: boolean = isSamePlate('ا ب ح ١٢٣٤', '1234 ABJ')
export const same2: boolean = isSamePlate(res, '1234 ABJ', { country: 'SA' })
export const same3: boolean = isSamePlate('أ ب ج ١٢٣', '123 ABG', { country: 'EG' })

// @ts-expect-error input must be a string
normalizePlate(1234)
// @ts-expect-error country must be 'SA' | 'EG'
normalizePlate('1234 ABJ', { country: 'AE' })
// @ts-expect-error style must be 'arabic' | 'latin' | 'both'
formatPlate(res, 'english')
// @ts-expect-error country must be 'SA' | 'EG'
isSamePlate('1234 ABJ', 'ا ب ح ١٢٣٤', { country: 'KW' })

const model = ref('')
const reactiveOpts = ref<UsePlateInputOptions>({ country: 'SA', style: 'arabic', script })
const api: UsePlateInputReturn = usePlateInput(model, reactiveOpts)

export const normRef: ComputedRef<NormalizedPlate | null> = api.normalized
export const errRef: ComputedRef<PlateErrorCode | null> = api.error
export const displayRef: ComputedRef<string> = api.displayText
export const handler: (event: Event) => void = api.onInput

export const fromGetter: UsePlateInputReturn = usePlateInput(model, () => ({ country: 'EG', style: 'both' }))
export const fromComputed: UsePlateInputReturn = usePlateInput(model, computed(() => undefined))
export const fromDefault: UsePlateInputReturn = usePlateInput(model)

// @ts-expect-error normalized is read-only
api.normalized.value = null
// @ts-expect-error error is read-only
api.error.value = null
// @ts-expect-error displayText is read-only
api.displayText.value = ''
// @ts-expect-error modelRef must be a Ref<string>
usePlateInput('1234 ABJ')
// @ts-expect-error unknown script value
usePlateInput(model, { script: 'hebrew' })
