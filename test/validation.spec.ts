import { describe, expect, it } from 'vitest'
import {
  ARABIC_MESSAGES, createZodErrorMap, ENGLISH_MESSAGES, formatFileSize, FSI, generateVeeMessage,
  isolate, pageLabel, PDI, validationMessage,
} from '../src'
import type { ValidationCode, ValidationParams, ZodIssueLike } from '../src'

const ar = { locale: 'ar' }
const examples = {
  required: {}, minLength: { min: 3 }, maxLength: { max: 11 }, exactLength: { length: 2 },
  min: { min: -5 }, max: { max: 1200 }, between: { min: 1, max: 2.5 },
  email: {}, url: {}, pattern: {}, integer: {}, oneOf: { values: ['A-1', 'ب', 3] }, mismatch: {},
  minItems: { min: 1 }, maxItems: { max: 100 }, fileTooLarge: { maxBytes: 1_500_000 },
} satisfies Record<ValidationCode, ValidationParams>

const codes = Object.keys(examples) as ValidationCode[]

describe('validationMessage', () => {
  it('exports a complete, frozen template table for each language', () => {
    for (const table of [ENGLISH_MESSAGES, ARABIC_MESSAGES]) {
      expect(Object.isFrozen(table)).toBe(true)
      expect(Object.keys(table).sort()).toEqual([...codes].sort())
    }
  })

  it.each(['ar', 'en'])('renders every code in %s', (locale) => {
    // Make the invisible marks visible in the snapshot diff.
    const messages = codes.map(code => [code, validationMessage(code, examples[code], { locale, field: 'ID' })
      .replaceAll(FSI, '<FSI>').replaceAll(PDI, '<PDI>').replaceAll('\u061C', '<ALM>').replaceAll('\u200E', '<LRM>')])
    expect(Object.fromEntries(messages)).toMatchSnapshot()
  })

  it.each([
    [0, '٠ أحرف', '٠ عناصر'], [1, 'حرف واحد', 'عنصر واحد'], [2, 'حرفان', 'عنصران'],
    [3, '٣ أحرف', '٣ عناصر'], [11, '١١ حرفًا', '١١ عنصرًا'], [100, '١٠٠ حرف', '١٠٠ عنصر'],
    [103, '١٠٣ أحرف', '١٠٣ عناصر'],
  ] as const)('uses the right Arabic nouns for %i', (min, letters, items) => {
    expect(validationMessage('minLength', { min }, ar)).toBe(`الحد الأدنى ${letters}`)
    expect(validationMessage('maxLength', { max: min }, ar)).toBe(`الحد الأقصى ${letters}`)
    expect(validationMessage('exactLength', { length: min }, ar)).toBe(`${letters} بالضبط`)
    expect(validationMessage('minItems', { min }, ar)).toBe(`الحد الأدنى ${items}`)
    expect(validationMessage('maxItems', { max: min }, ar)).toBe(`الحد الأقصى ${items}`)
  })

  it('uses English by default and retains signed bounds and decimal precision', () => {
    expect(validationMessage('minLength', { min: 1 })).toBe('At least 1 character')
    expect(validationMessage('maxItems', { max: 2 }, { locale: 'fr' })).toBe('At most 2 items')
    expect(validationMessage('min', { min: -4.12345 })).toBe('At least -4.12345')
    expect(validationMessage('between', { min: -2, max: 0 }, ar)).toContain('-٢ و٠')
  })

  it.each(['ar-MA', 'ar-EG-u-nu-latn', ' ar_SA ', 'AR', 'en-US'])('uses pageLabel digits for %s', (locale) => {
    expect(validationMessage('min', { min: 1234 }, { locale })).toContain(pageLabel(1234, { locale }).split(' ')[1])
  })

  it('applies digit overrides to numbers, counts and file sizes', () => {
    for (const numberingSystem of ['latn', 'arab']) {
      const options = { locale: 'ar-MA', numberingSystem }
      const digits = numberingSystem === 'latn' ? '12' : '١٢'
      expect(validationMessage('min', { min: 12 }, options)).toContain(digits)
      expect(validationMessage('minItems', { min: 12 }, options)).toContain(`${digits} عنصرًا`)
      expect(validationMessage('fileTooLarge', { maxBytes: 1_500_000 }, options)).toContain(formatFileSize(1_500_000, options))
    }
    expect(validationMessage('fileTooLarge', { max: 5000 }, ar)).toContain('٥')
  })

  it('strips supplied controls before isolating each label and value, never reinterpreting placeholders', () => {
    expect(validationMessage('oneOf', { values: ['\u202EX-Y', `ب${PDI}`, 17] }, { ...ar, field: `${PDI}ID ${FSI}$& {values}\u200F` }))
      .toBe(`حقل ${isolate('ID $& {values}')}: اختر من ${isolate('X-Y')}، ${isolate('ب')}، ${isolate('١٧')}`)
    for (const field of ['', '   ', '\u202E\u061C\u2069 ']) {
      expect(validationMessage('required', {}, { ...ar, field })).toBe('مطلوب')
    }
  })

  it('rejects unknown and inherited keys, missing params and invalid numbers', () => {
    for (const code of ['nope', 'constructor', '__proto__']) {
      expect(() => validationMessage(code as ValidationCode)).toThrow(RangeError)
    }
    for (const code of codes.filter(code => Object.keys(examples[code]).length)) {
      expect(() => validationMessage(code)).toThrow(TypeError)
    }
    expect(() => validationMessage('between', { min: 0 })).toThrow(TypeError)
    expect(() => validationMessage('oneOf', { values: [] })).toThrow(TypeError)
    for (const n of [NaN, Infinity, -Infinity]) {
      expect(() => validationMessage('oneOf', { values: [n] })).toThrow(TypeError)
      expect(() => validationMessage('min', { min: n })).toThrow(TypeError)
      expect(() => validationMessage('maxLength', { max: n })).toThrow(TypeError)
      expect(() => validationMessage('fileTooLarge', { maxBytes: n })).toThrow(TypeError)
    }
    expect(() => validationMessage('minLength', { min: -1 })).toThrow(RangeError)
    expect(() => validationMessage('minItems', { min: 1.2 })).toThrow(RangeError)
  })
})

const options = { locale: 'ar', labels: { 'user.0.id': 'Order ID' } }
const render = (code: ValidationCode, params?: ValidationParams) => validationMessage(code, params, { ...ar, field: 'Order ID' })

describe('createZodErrorMap', () => {
  const ctx = { defaultError: 'fallback' }
  const map = createZodErrorMap(options)
  const cases: [ZodIssueLike, ValidationCode, ValidationParams?][] = [
    [{ code: 'too_small', type: 'string', minimum: 2 }, 'minLength', { min: 2 }],
    [{ code: 'too_big', type: 'string', maximum: 10 }, 'maxLength', { max: 10 }],
    [{ code: 'too_small', type: 'string', minimum: 2, exact: true }, 'exactLength', { length: 2 }],
    [{ code: 'too_small', type: 'number', minimum: -1 }, 'min', { min: -1 }],
    [{ code: 'too_big', type: 'number', maximum: 0 }, 'max', { max: 0 }],
    [{ code: 'too_small', type: 'array', minimum: 1 }, 'minItems', { min: 1 }],
    [{ code: 'too_big', type: 'array', maximum: 2 }, 'maxItems', { max: 2 }],
    [{ code: 'invalid_string', validation: 'email' }, 'email'],
    [{ code: 'invalid_string', validation: 'url' }, 'url'],
    [{ code: 'invalid_string', validation: 'regex' }, 'pattern'],
    [{ code: 'invalid_type', received: 'undefined' }, 'required'],
    [{ code: 'invalid_type', received: undefined }, 'required'],
    [{ code: 'invalid_enum_value', options: ['A', 'B'] }, 'oneOf', { values: ['A', 'B'] }],
    [{ code: 'custom', params: { code: 'mismatch' } }, 'mismatch'],
    [{ code: 'custom', params: { code: 'minItems', min: 3 } }, 'minItems', { min: 3 }],
  ]
  it.each(cases)('maps %o to %s with a dotted path label', (issue, code, params) => {
    expect(map({ path: ['user', 0, 'id'], ...issue }, ctx)).toEqual({ message: render(code, params) })
  })

  it('preserves an explicit custom message and falls back on other or malformed issues', () => {
    expect(map({ code: 'custom', message: 'custom text' }, ctx)).toEqual({ message: 'custom text' })
    for (const issue of [
      { code: 'custom' }, { code: 'custom', params: { code: 'unknown' } }, { code: 'other' },
      { code: 'invalid_type', received: 'null' }, { code: 'invalid_string', validation: 'uuid' },
      { code: 'too_small', type: 'date', minimum: 12 }, { code: 'too_small', type: 'string' },
      { code: 'invalid_enum_value' }, { code: 'too_big', type: 'number', maximum: NaN },
    ]) expect(map(issue, ctx)).toEqual({ message: 'fallback' })
  })
})

describe('generateVeeMessage', () => {
  const generate = generateVeeMessage(options)
  it.each([
    ['required', 'required'], ['email', 'email'], ['url', 'url'], ['regex', 'pattern'],
    ['confirmed', 'mismatch'], ['numeric', 'integer'],
  ] as const)('maps %s to %s', (name, code) => {
    expect(generate({ field: 'user.0.id', rule: { name } })).toBe(render(code))
  })
  it('reads positional and named params and falls back to an isolated field key', () => {
    expect(generate({ field: 'user.0.id', rule: { name: 'min', params: ['1'] } })).toBe(render('minLength', { min: 1 }))
    expect(generate({ field: 'user.0.id', rule: { name: 'max', params: { length: 3 } } })).toBe(render('maxLength', { max: 3 }))
    expect(generate({ field: 'other' })).toContain(isolate('other'))
    expect(generate({ field: 'constructor', rule: { name: 'required' } })).toContain(isolate('constructor'))
  })
})
