import { isolate, stripBidiControls } from './bidi'
import { formatFileSize } from './filesize'
import { withNumberingSystem } from './format'
import { pickForm } from './plural'
import type { NumberingSystem } from './types'

export const ENGLISH_MESSAGES = /*#__PURE__*/ Object.freeze({
  required: 'Required',
  minLength: 'At least {min}',
  maxLength: 'At most {max}',
  exactLength: 'Exactly {length}',
  min: 'At least {min}',
  max: 'At most {max}',
  between: 'Between {min} and {max}',
  email: 'Invalid email',
  url: 'Invalid URL',
  pattern: 'Invalid format',
  integer: 'Integer required',
  oneOf: 'One of: {values}',
  mismatch: 'No match',
  minItems: 'At least {min}',
  maxItems: 'At most {max}',
  fileTooLarge: 'Maximum file size: {maxBytes}',
})

export type ValidationCode = keyof typeof ENGLISH_MESSAGES

export const ARABIC_MESSAGES = /*#__PURE__*/ Object.freeze({
  required: 'مطلوب',
  minLength: 'الحد الأدنى {min}',
  maxLength: 'الحد الأقصى {max}',
  exactLength: '{length} بالضبط',
  min: 'الحد الأدنى {min}',
  max: 'الحد الأقصى {max}',
  between: 'بين {min} و{max}',
  email: 'بريد إلكتروني غير صالح',
  url: 'رابط غير صالح',
  pattern: 'صيغة غير صالحة',
  integer: 'أدخل عددًا صحيحًا',
  oneOf: 'اختر من {values}',
  mismatch: 'القيم غير متطابقة',
  minItems: 'الحد الأدنى {min}',
  maxItems: 'الحد الأقصى {max}',
  fileTooLarge: 'الحد الأقصى لحجم الملف {maxBytes}',
} satisfies Record<ValidationCode, string>)

export interface ValidationParams {
  min?: number
  max?: number
  length?: number
  maxBytes?: number
  values?: readonly (string | number)[]
}

export interface ValidationMessageOptions {
  locale?: string
  field?: string
  numberingSystem?: NumberingSystem
}

const letters = { zero: '# أحرف', one: 'حرف واحد', two: 'حرفان', few: '# أحرف', many: '# حرفًا', other: '# حرف' }
const items = { zero: '# عناصر', one: 'عنصر واحد', two: 'عنصران', few: '# عناصر', many: '# عنصرًا', other: '# عنصر' }

/**
 * Render a failed rule as plain text. Counts are nonnegative integers, but
 * numeric bounds may be signed. A single substitution pass keeps braces and
 * dollar signs in labels and enum choices literal.
 *
 * @throws RangeError for an unknown code or an invalid count.
 * @throws TypeError for a missing parameter or non-finite number.
 * @example validationMessage('minLength', { min: 2 }, { locale: 'ar' }) // 'الحد الأدنى حرفان'
 */
export function validationMessage(
  code: ValidationCode,
  params: ValidationParams = {},
  { locale = 'en', field = '', numberingSystem }: ValidationMessageOptions = {},
): string {
  locale = locale.trim()
  const ar = /^ar(?:[-_]|$)/i.test(locale)
  const template = (ar ? ARABIC_MESSAGES : ENGLISH_MESSAGES)[code]
  if (typeof template !== 'string') throw new RangeError(code)
  const tag = withNumberingSystem(locale, numberingSystem || (ar ? 'arab' : 'latn'))
  const number = (n: number) => {
    if (!Number.isFinite(n)) throw new TypeError(code)
    if (code === 'fileTooLarge') return formatFileSize(n, { locale: tag })
    return n.toLocaleString(tag, { useGrouping: false, maximumFractionDigits: 20 })
  }
  const clean = (value: string | number) => isolate(typeof value === 'string' ? stripBidiControls(value).trim() : number(value))
  const label = clean(field)
  const prefix = label && (ar ? 'حقل ' : '') + label + ': '
  return prefix + template.replace(/\{(\w+)\}/g, (_, key: keyof ValidationParams) => {
    if (key === 'values') {
      const { values = [] } = params
      if (!values.length) throw new TypeError(key)
      return values.map(clean).join(ar ? '، ' : ', ')
    }
    if (key === 'maxBytes' && params.maxBytes === undefined) key = 'max'
    const n = params[key]!
    const digits = number(n)
    const list = /Items$/.test(code)
    if (!list && !/Length$/.test(code)) return digits
    if (n < 0 || n % 1) throw new RangeError(key)
    if (ar) return pickForm(n, list ? items : letters, 'ar').replace('#', digits)
    return `${digits} ${list ? 'item' : 'character'}${n === 1 ? '' : 's'}`
  })
}

export interface ValidationAdapterOptions {
  locale?: string
  labels?: Readonly<Record<string, string>>
}

/** The subset of a Zod issue read by the adapter. */
export interface ZodIssueLike {
  code: string
  expected?: unknown
  inclusive?: boolean
  path?: readonly (string | number)[]
  type?: string
  minimum?: number | bigint
  maximum?: number | bigint
  exact?: boolean
  validation?: unknown
  received?: unknown
  // Other Zod issues (e.g. invalid_union_discriminator) also have options.
  options?: readonly unknown[]
  message?: string
  params?: Record<string, unknown>
}

export interface VeeMessageContext {
  field: string
  rule?: { name: string, params?: readonly unknown[] | Record<string, unknown> }
}

/** @internal */
export function bindValidation(options: ValidationAdapterOptions) {
  return (code: ValidationCode, params?: ValidationParams, field = '') => {
    const { locale, labels = {} } = options
    return validationMessage(code, params, { locale, field: Object.hasOwn(labels, field) ? labels[field] : field })
  }
}

const formats: Record<string, ValidationCode> = { email: 'email', url: 'url', regex: 'pattern' }

/** Zod 3 error map. For custom refinements, send the rule and its arguments in issue.params. */
export function createZodErrorMap(options: ValidationAdapterOptions = {}) {
  const t = bindValidation(options)
  return (issue: ZodIssueLike, ctx: { defaultError: string, data?: unknown }): { message: string } => {
    const { code, type, path = [], params = {} } = issue
    let rule: ValidationCode | undefined
    let args: ValidationParams = params
    if (code === 'too_small' || code === 'too_big') {
      const bound = code === 'too_small' ? 'min' : 'max'
      const n = Number(bound === 'min' ? issue.minimum : issue.maximum)
      args = { [bound]: n, length: n }
      if (type === 'string') rule = issue.exact ? 'exactLength' : `${bound}Length`
      if (type === 'array') rule = `${bound}Items`
      if (type === 'number') rule = bound
    }
    if (code === 'invalid_string') rule = formats[String(issue.validation)]
    if (code === 'invalid_type' && String(issue.received) === 'undefined') rule = 'required'
    if (code === 'invalid_enum_value') {
      rule = 'oneOf'
      args = { values: issue.options as ValidationParams['values'] }
    }
    if (code === 'custom') rule = params.code as ValidationCode
    try {
      if (rule) return { message: t(rule, args, path.join('.')) }
    }
    catch {
      // Unsupported or incomplete issue: let Zod supply the message.
    }
    return { message: (code === 'custom' && issue.message) || ctx.defaultError }
  }
}

const vee: Record<string, ValidationCode> = {
  required: 'required', confirmed: 'mismatch', numeric: 'integer',
}

/** vee-validate accepts positional or named parameters, often supplied as strings. */
export function generateVeeMessage(options: ValidationAdapterOptions = {}) {
  const t = bindValidation(options)
  return ({ field, rule: { name, params = [] } = { name: '' } }: VeeMessageContext): string => {
    if (name === 'min' || name === 'max') return t(`${name}Length`, { [name]: Number(Object.values(params)[0]) }, field)
    return t(vee[name] || formats[name] || 'pattern', {}, field)
  }
}
