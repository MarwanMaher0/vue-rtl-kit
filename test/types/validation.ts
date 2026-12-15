import { ref } from 'vue'
import {
  ARABIC_MESSAGES, createZodErrorMap, ENGLISH_MESSAGES, generateVeeMessage,
  useValidationMessages, validationMessage,
} from 'vue-rtl-kit'
import type {
  UseValidationMessagesOptions, UseValidationMessagesReturn, ValidationAdapterOptions,
  ValidationCode, ValidationMessageOptions, ValidationParams, VeeMessageContext, ZodIssueLike,
} from 'vue-rtl-kit'

const code: ValidationCode = 'oneOf'
const params: ValidationParams = { values: ['A', 'B', 3] as const }
const options: ValidationMessageOptions = { locale: 'ar-MA', field: 'ID', numberingSystem: 'latn' }
export const message: string = validationMessage(code, params, options)
export const en: string = ENGLISH_MESSAGES[code]
export const ar: string = ARABIC_MESSAGES[code]
// @ts-expect-error Templates are read-only.
ARABIC_MESSAGES.required = 'x'
// @ts-expect-error Unknown validation code.
validationMessage('min_length', { min: 3 })
// @ts-expect-error Numeric limits are not strings.
validationMessage('maxItems', { max: '4' })

const adapter: ValidationAdapterOptions = { locale: 'ar', labels: { id: 'ID' } }
const issue: ZodIssueLike = { code: 'too_small', type: 'string', minimum: 2, path: ['id'] }
const ctx = { defaultError: 'default', data: null }
const vee: VeeMessageContext = { field: 'id', rule: { name: 'min', params: ['2'] as const } }
export const mapped: { message: string } = createZodErrorMap(adapter)(issue, ctx)
export const generated: string = generateVeeMessage(adapter)(vee)
const reactive: UseValidationMessagesOptions = { locale: ref('ar'), labels: () => ({ id: 'ID' }) }
const bound: UseValidationMessagesReturn = useValidationMessages(reactive)
export const translated: string = bound.t('minLength', { min: 2 }, 'id')
export const error: string = bound.errorMap(issue, ctx).message
export const text: string = bound.generateMessage(vee)
// @ts-expect-error Zod fallback text is required.
bound.errorMap(issue, {})
// @ts-expect-error A field name is required.
bound.generateMessage({ rule: { name: 'numeric' } })
// @ts-expect-error The translator keeps the validation code union.
bound.t('unknown')
