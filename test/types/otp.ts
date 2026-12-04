// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import {
  extractCode,
  normalizeCodeInput,
  OTP_BOX_DIRECTION,
  useOtpInput,
} from 'vue-rtl-kit'
import type {
  ExtractCodeOptions,
  NormalizeCodeInputOptions,
  OtpBoxProps,
  OtpContainerProps,
  OtpInputModel,
  UseOtpInputOptions,
  UseOtpInputReturn,
} from 'vue-rtl-kit'

export const boxDir: 'ltr' = OTP_BOX_DIRECTION

const extractOpts: ExtractCodeOptions = { length: 6 }
export const extracted: string | null = extractCode('رمز التحقق ٤٨٢٩١٠', extractOpts)

const normOpts: NormalizeCodeInputOptions = { length: 6, allowLetters: true }
export const normalized: string = normalizeCodeInput('AB-١٢cd', normOpts)

const model: OtpInputModel = ref('')
const opts: UseOtpInputOptions = {
  length: 6,
  autoSubmit: false,
  onComplete: (code: string) => {
    void code
  },
  allowLetters: false,
  locale: 'ar-SA',
  ariaLabel: (pos: number, len: number) => `الرقم ${pos} من ${len}`,
}
const otp: UseOtpInputReturn = useOtpInput(model, opts)
export const values: ComputedRef<string[]> = otp.values
export const boxes: ComputedRef<OtpBoxProps[]> = otp.boxes
export const containerProps: OtpContainerProps = otp.containerProps
export const complete: ComputedRef<boolean> = otp.complete
otp.focus(0)
otp.clear(true)

const optionalModel: Ref<string | undefined> = ref<string | undefined>(undefined)
export const reactiveOtp: UseOtpInputReturn = useOtpInput(optionalModel, () => ({ length: 4 }))

// @ts-expect-error text must be a string
extractCode(123456)

// @ts-expect-error value must be a string
normalizeCodeInput(123456)
