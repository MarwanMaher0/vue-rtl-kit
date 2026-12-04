import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createRtl, RtlProvider } from '../src'
import * as entry from '../src/index'
import { formatWhileTyping, normalizeNumericInput } from '../src/numberinput'
import { useNumberInput } from '../src/composables/useNumberInput'

const ARABIC_DEC = '\u066B' // ٫
const ARABIC_GROUP = '\u066C' // ٬
const MINUS = '\u2212' // −
const ALM = '\u061C'
const LRM = '\u200E'
const NNBSP = '\u202F'

describe('normalizeNumericInput', () => {
  describe('digit systems', () => {
    it('normalizes Western (latn), Arabic-Indic (arab), and Persian (arabext) digits', () => {
      expect(normalizeNumericInput('0123456789')).toEqual({ value: 123456789, text: '0123456789', valid: true })
      expect(normalizeNumericInput('١٢٣٤٥٦٧٨٩٠', { locale: 'ar-EG' })).toEqual({ value: 1234567890, text: '1234567890', valid: true })
      expect(normalizeNumericInput('۱۲۳۴۵۶۷۸۹۰', { locale: 'fa-IR' })).toEqual({ value: 1234567890, text: '1234567890', valid: true })
      expect(normalizeNumericInput('٠', { locale: 'ar-EG' })).toEqual({ value: 0, text: '0', valid: true })
      expect(normalizeNumericInput('۰', { locale: 'fa-IR' })).toEqual({ value: 0, text: '0', valid: true })
    })

    it('accepts Arabic-Indic and Persian digits regardless of locale', () => {
      expect(normalizeNumericInput('١٢٣', { locale: 'en' })).toEqual({ value: 123, text: '123', valid: true })
      expect(normalizeNumericInput('۴۵۶', { locale: 'en' })).toEqual({ value: 456, text: '456', valid: true })
      expect(normalizeNumericInput('١٢٣', { locale: 'de' })).toEqual({ value: 123, text: '123', valid: true })
    })

    it('accepts fullwidth and locale-specific numbering systems (deva, beng)', () => {
      expect(normalizeNumericInput('１２３.４５', { locale: 'en' })).toEqual({ value: 123.45, text: '123.45', valid: true })
      expect(normalizeNumericInput('१२३.४', { locale: 'hi', numberingSystem: 'deva' })).toEqual({ value: 123.4, text: '123.4', valid: true })
      expect(normalizeNumericInput('১২৩.৪', { locale: 'bn', numberingSystem: 'beng' })).toEqual({ value: 123.4, text: '123.4', valid: true })
    })
  })

  describe('Arabic and locale separators', () => {
    it('maps both Arabic separators (U+066B decimal and U+066C thousands) in any locale', () => {
      const arabicAmount = `١${ARABIC_GROUP}٢٣٤${ARABIC_GROUP}٥٦٧${ARABIC_DEC}٨٩`
      for (const locale of ['ar-EG', 'ar-SA', 'fa-IR', 'en', 'de', 'fr']) {
        expect(normalizeNumericInput(arabicAmount, { locale })).toEqual({
          value: 1234567.89,
          text: '1234567.89',
          valid: true,
        })
      }
    })

    it('maps locale decimal and grouping separators accurately', () => {
      expect(normalizeNumericInput('1,234,567.89', { locale: 'en' })).toEqual({ value: 1234567.89, text: '1234567.89', valid: true })
      expect(normalizeNumericInput('1.234.567,89', { locale: 'de' })).toEqual({ value: 1234567.89, text: '1234567.89', valid: true })
      expect(normalizeNumericInput(`1${NNBSP}234,50`, { locale: 'fr' })).toEqual({ value: 1234.5, text: '1234.50', valid: true })
      expect(normalizeNumericInput('1.234,50', { locale: 'ar-MA' })).toEqual({ value: 1234.5, text: '1234.50', valid: true })
      expect(normalizeNumericInput('12,34,567.5', { locale: 'en-IN' })).toEqual({ value: 1234567.5, text: '1234567.5', valid: true })
    })

    it('accepts mixed digit systems and mixed Arabic/ASCII separators', () => {
      expect(normalizeNumericInput(`1${ARABIC_GROUP}٢۳4${ARABIC_DEC}5٦`, { locale: 'ar-EG' })).toEqual({
        value: 1234.56,
        text: '1234.56',
        valid: true,
      })
      expect(normalizeNumericInput('١,٢٣٤.٥٠', { locale: 'ar-EG' })).toEqual({
        value: 1234.5,
        text: '1234.50',
        valid: true,
      })
      expect(normalizeNumericInput('۱,۲۳۴.۵', { locale: 'fa-IR' })).toEqual({
        value: 1234.5,
        text: '1234.5',
        valid: true,
      })
    })

    it('keeps only the first decimal separator and preserves partial typing states', () => {
      expect(normalizeNumericInput('12.34.56')).toEqual({ value: 12.3456, text: '12.3456', valid: true })
      expect(normalizeNumericInput(`١٢${ARABIC_DEC}٣٤${ARABIC_DEC}٥٦`, { locale: 'ar-EG' })).toEqual({
        value: 12.3456,
        text: '12.3456',
        valid: true,
      })
      expect(normalizeNumericInput('12.')).toEqual({ value: 12, text: '12.', valid: true })
      expect(normalizeNumericInput('.5')).toEqual({ value: 0.5, text: '.5', valid: true })
      expect(normalizeNumericInput('.')).toEqual({ value: null, text: '.', valid: false })
      expect(normalizeNumericInput(ARABIC_DEC, { locale: 'ar-EG' })).toEqual({ value: null, text: '.', valid: false })
    })
  })

  describe('pasted currency strings and mixed text', () => {
    it('extracts the numeric amount from Arabic currency strings with both Arabic separators', () => {
      expect(normalizeNumericInput(`١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥٠ ر.س`, { locale: 'ar-SA' })).toEqual({
        value: 1234.5,
        text: '1234.50',
        valid: true,
      })
      expect(normalizeNumericInput(`ر.س ١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥٠`, { locale: 'ar-SA' })).toEqual({
        value: 1234.5,
        text: '1234.50',
        valid: true,
      })
      expect(normalizeNumericInput(`ج.م. ١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥٠`, { locale: 'ar-EG' })).toEqual({
        value: 1234.5,
        text: '1234.50',
        valid: true,
      })
      expect(normalizeNumericInput(`١${ARABIC_GROUP}٢٣٤ ج.م.`, { locale: 'ar-EG' })).toEqual({
        value: 1234,
        text: '1234',
        valid: true,
      })
      expect(normalizeNumericInput('S.R. 1,234.50', { locale: 'en' })).toEqual({
        value: 1234.5,
        text: '1234.50',
        valid: true,
      })
      expect(normalizeNumericInput(`${ALM}-١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥٠ ر.س`, { locale: 'ar-SA' })).toEqual({
        value: -1234.5,
        text: '-1234.50',
        valid: true,
      })
    })
  })

  describe('negative numbers', () => {
    it('accepts leading ASCII hyphen and Unicode minus U+2212 by default', () => {
      expect(normalizeNumericInput('-42.5')).toEqual({ value: -42.5, text: '-42.5', valid: true })
      expect(normalizeNumericInput(`${MINUS}٤٢${ARABIC_DEC}٥`, { locale: 'ar-EG' })).toEqual({ value: -42.5, text: '-42.5', valid: true })
      expect(normalizeNumericInput(`${MINUS}۱٬۲۳۴`, { locale: 'fa-IR' })).toEqual({ value: -1234, text: '-1234', valid: true })
      expect(normalizeNumericInput(`${LRM}-100`)).toEqual({ value: -100, text: '-100', valid: true })
      expect(normalizeNumericInput('-')).toEqual({ value: null, text: '-', valid: false })
      expect(normalizeNumericInput('-.')).toEqual({ value: null, text: '-.', valid: false })
      expect(normalizeNumericInput('-.5')).toEqual({ value: -0.5, text: '-.5', valid: true })
    })

    it('normalizes -0 value to +0 while keeping text for continued typing', () => {
      const res = normalizeNumericInput('-0')
      expect(Object.is(res.value, 0)).toBe(true)
      expect(res.text).toBe('-0')
      expect(res.valid).toBe(true)
    })

    it('ignores non-leading or repeated minus signs and word hyphens', () => {
      expect(normalizeNumericInput('--5')).toEqual({ value: -5, text: '-5', valid: true })
      expect(normalizeNumericInput('12-34')).toEqual({ value: 1234, text: '1234', valid: true })
      expect(normalizeNumericInput('foo-bar 42')).toEqual({ value: 42, text: '42', valid: true })
    })

    it('strips all minus signs when allowNegative is false', () => {
      expect(normalizeNumericInput('-123.45', { allowNegative: false })).toEqual({ value: 123.45, text: '123.45', valid: true })
      expect(normalizeNumericInput(`${MINUS}١٢٣`, { locale: 'ar-EG', allowNegative: false })).toEqual({ value: 123, text: '123', valid: true })
      expect(normalizeNumericInput('-', { allowNegative: false })).toEqual({ value: null, text: '', valid: false })
    })
  })

  describe('fraction limits', () => {
    it('truncates fraction digits to maxFractionDigits without rounding', () => {
      expect(normalizeNumericInput('12.349', { maxFractionDigits: 2 })).toEqual({ value: 12.34, text: '12.34', valid: true })
      expect(normalizeNumericInput(`١٢${ARABIC_DEC}٣٤٥٦`, { locale: 'ar-EG', maxFractionDigits: 3 })).toEqual({
        value: 12.345,
        text: '12.345',
        valid: true,
      })
      expect(normalizeNumericInput('12.3', { maxFractionDigits: 2 })).toEqual({ value: 12.3, text: '12.3', valid: true })
      expect(normalizeNumericInput('12.', { maxFractionDigits: 2 })).toEqual({ value: 12, text: '12.', valid: true })
    })

    it('disallows decimals and drops the fractional part when maxFractionDigits is 0', () => {
      expect(normalizeNumericInput('123.45', { maxFractionDigits: 0 })).toEqual({ value: 123, text: '123', valid: true })
      expect(normalizeNumericInput(`١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥٠`, { locale: 'ar-EG', maxFractionDigits: 0 })).toEqual({
        value: 1234,
        text: '1234',
        valid: true,
      })
      expect(normalizeNumericInput('.5', { maxFractionDigits: 0 })).toEqual({ value: null, text: '', valid: false })
      expect(normalizeNumericInput('-12.', { maxFractionDigits: 0 })).toEqual({ value: -12, text: '-12', valid: true })
      expect(normalizeNumericInput('12.34', { maxFractionDigits: -3 })).toEqual({ value: 12, text: '12', valid: true })
    })
  })

  describe('resilience (never throws)', () => {
    it('returns an invalid empty result for empty, non-numeric, overflow, and non-string inputs', () => {
      const empty = { value: null, text: '', valid: false }
      expect(normalizeNumericInput('')).toEqual(empty)
      expect(normalizeNumericInput('   ')).toEqual(empty)
      expect(normalizeNumericInput('مرحبا')).toEqual(empty)
      expect(normalizeNumericInput(null as unknown as string)).toEqual(empty)
      expect(normalizeNumericInput(undefined as unknown as string)).toEqual(empty)
      expect(normalizeNumericInput(123 as unknown as string)).toEqual(empty)
      expect(normalizeNumericInput('12', null as never)).toEqual({ value: 12, text: '12', valid: true })
      expect(normalizeNumericInput('12.34', { locale: 'not-a-valid-locale-!!', maxFractionDigits: Number.NaN })).toEqual({
        value: 12.34,
        text: '12.34',
        valid: true,
      })
      const huge = '9'.repeat(400)
      expect(normalizeNumericInput(huge)).toEqual({ value: null, text: huge, valid: false })
    })
  })
})

describe('formatWhileTyping', () => {
  it('formats with grouping separators in latn, arab, and arabext numbering systems', () => {
    expect(formatWhileTyping('1234567.89', 10, { locale: 'en', numberingSystem: 'latn' })).toEqual({
      text: '1,234,567.89',
      caret: 12,
      value: 1234567.89,
      valid: true,
    })
    expect(formatWhileTyping('1234567.89', 10, { locale: 'ar-EG', numberingSystem: 'arab' })).toEqual({
      text: `١${ARABIC_GROUP}٢٣٤${ARABIC_GROUP}٥٦٧${ARABIC_DEC}٨٩`,
      caret: 12,
      value: 1234567.89,
      valid: true,
    })
    expect(formatWhileTyping('1234567.89', 10, { locale: 'fa-IR', numberingSystem: 'arabext' })).toEqual({
      text: `۱${ARABIC_GROUP}۲۳۴${ARABIC_GROUP}۵۶۷${ARABIC_DEC}۸۹`,
      caret: 12,
      value: 1234567.89,
      valid: true,
    })
    expect(formatWhileTyping('-1234.5', 7, { locale: 'fa-IR' })).toEqual({
      text: `${MINUS}۱${ARABIC_GROUP}۲۳۴${ARABIC_DEC}۵`,
      caret: 8,
      value: -1234.5,
      valid: true,
    })
    expect(formatWhileTyping('-1234.5', 7, { locale: 'ar-EG' })).toEqual({
      text: `-١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥`,
      caret: 8,
      value: -1234.5,
      valid: true,
    })
  })

  it('supports Indian lakh grouping, German/French separators, and useGrouping: false', () => {
    expect(formatWhileTyping('1234567', 7, { locale: 'en-IN' })).toEqual({
      text: '12,34,567',
      caret: 9,
      value: 1234567,
      valid: true,
    })
    expect(formatWhileTyping('1234,5', 6, { locale: 'de' })).toEqual({
      text: '1.234,5',
      caret: 7,
      value: 1234.5,
      valid: true,
    })
    expect(formatWhileTyping('1234,5', 6, { locale: 'fr' })).toEqual({
      text: `1${NNBSP}234,5`,
      caret: 7,
      value: 1234.5,
      valid: true,
    })
    expect(formatWhileTyping('1234567', 7, { locale: 'ar-EG', numberingSystem: 'arab', useGrouping: false })).toEqual({
      text: '١٢٣٤٥٦٧',
      caret: 7,
      value: 1234567,
      valid: true,
    })
  })

  describe('caret preservation for insert and delete in the middle', () => {
    it('tracks caret when inserting digits in the middle across group boundaries (latn)', () => {
      // '1|23' + insert '9' -> '19|23' (caret 2) -> '1,9|23' (caret 3)
      expect(formatWhileTyping('1923', 2, { locale: 'en' })).toMatchObject({ text: '1,923', caret: 3 })
      // '1,9|23' + insert '8' -> '1,98|23' (caret 4) -> '19,8|23' (caret 4)
      expect(formatWhileTyping('1,9823', 4, { locale: 'en' })).toMatchObject({ text: '19,823', caret: 4 })
      // '1|,234' + insert '5' -> '15|,234' (caret 2) -> '15|,234' (caret 2)
      expect(formatWhileTyping('15,234', 2, { locale: 'en' })).toMatchObject({ text: '15,234', caret: 2 })
      // '156|,234' + insert '7' -> '1567|,234' (caret 4) -> '1,567|,234' (caret 5)
      expect(formatWhileTyping('1567,234', 4, { locale: 'en' })).toMatchObject({ text: '1,567,234', caret: 5 })
    })

    it('tracks caret when inserting digits in the middle in Arabic-Indic (arab)', () => {
      // '١|٢٣' + insert '٩' -> '١٩|٢٣' (caret 2) -> '١٬٩|٢٣' (caret 3)
      expect(formatWhileTyping('١٩٢٣', 2, { locale: 'ar-EG', numberingSystem: 'arab' })).toMatchObject({
        text: `١${ARABIC_GROUP}٩٢٣`,
        caret: 3,
      })
      // '١٬٩|٢٣' + insert '٨' -> '١٬٩٨|٢٣' (caret 4) -> '١٩٬٨|٢٣' (caret 4)
      expect(formatWhileTyping(`١${ARABIC_GROUP}٩٨٢٣`, 4, { locale: 'ar-EG', numberingSystem: 'arab' })).toMatchObject({
        text: `١٩${ARABIC_GROUP}٨٢٣`,
        caret: 4,
      })
    })

    it('tracks caret when deleting digits in the middle with Backspace or Delete', () => {
      // '1,2|34' -> Backspace deletes '2' -> '1,|34' (caret 2) -> '1|34' (caret 1)
      expect(formatWhileTyping('1,34', 2, { locale: 'en' })).toMatchObject({ text: '134', caret: 1 })
      // '12,3|45' -> Backspace deletes '3' -> '12,|45' (caret 3) -> '1,2|45' (caret 3)
      expect(formatWhileTyping('12,45', 3, { locale: 'en' })).toMatchObject({ text: '1,245', caret: 3 })
      // '1,234,5|67' -> Backspace deletes '5' -> '1,234,|67' (caret 6) -> '123,4|67' (caret 5)
      expect(formatWhileTyping('1,234,67', 6, { locale: 'en' })).toMatchObject({ text: '123,467', caret: 5 })
      // '12,|345' -> Backspace deletes ',' -> '12|345' (caret 2) -> '12|,345' (caret 2)
      expect(formatWhileTyping('12345', 2, { locale: 'en' })).toMatchObject({ text: '12,345', caret: 2 })
      // Arabic: '١٢٬٣|٤٥' -> Backspace deletes '٣' -> '١٢٬|٤٥' (caret 3) -> '١٬٢|٤٥' (caret 3)
      expect(formatWhileTyping(`١٢${ARABIC_GROUP}٤٥`, 3, { locale: 'ar-EG', numberingSystem: 'arab' })).toMatchObject({
        text: `١${ARABIC_GROUP}٢٤٥`,
        caret: 3,
      })
    })

    it('collapses leading zeros when a digit follows a lone zero, unless a decimal separator follows (latn and arab)', () => {
      // Western (latn)
      expect(formatWhileTyping('05', 2, { locale: 'en' })).toEqual({ text: '5', caret: 1, value: 5, valid: true })
      expect(formatWhileTyping('00', 2, { locale: 'en' })).toEqual({ text: '0', caret: 1, value: 0, valid: true })
      expect(formatWhileTyping('0007', 4, { locale: 'en' })).toEqual({ text: '7', caret: 1, value: 7, valid: true })
      expect(formatWhileTyping('05', 1, { locale: 'en' })).toEqual({ text: '5', caret: 0, value: 5, valid: true })
      expect(formatWhileTyping('0.', 2, { locale: 'en' })).toEqual({ text: '0.', caret: 2, value: 0, valid: true })
      expect(formatWhileTyping('0.5', 3, { locale: 'en' })).toEqual({ text: '0.5', caret: 3, value: 0.5, valid: true })
      expect(formatWhileTyping('-05', 3, { locale: 'en' })).toEqual({ text: '-5', caret: 2, value: -5, valid: true })
      expect(formatWhileTyping('-05', 2, { locale: 'en' })).toEqual({ text: '-5', caret: 1, value: -5, valid: true })
      expect(formatWhileTyping('-0.5', 4, { locale: 'en' })).toEqual({ text: '-0.5', caret: 4, value: -0.5, valid: true })

      // Arabic-Indic (arab)
      const ar = { locale: 'ar-EG', numberingSystem: 'arab' as const }
      expect(formatWhileTyping('٠٥', 2, ar)).toEqual({ text: '٥', caret: 1, value: 5, valid: true })
      expect(formatWhileTyping('٠٠', 2, ar)).toEqual({ text: '٠', caret: 1, value: 0, valid: true })
      expect(formatWhileTyping('٠٠٠٧', 4, ar)).toEqual({ text: '٧', caret: 1, value: 7, valid: true })
      expect(formatWhileTyping(`٠${ARABIC_DEC}`, 2, ar)).toEqual({ text: `٠${ARABIC_DEC}`, caret: 2, value: 0, valid: true })
      expect(formatWhileTyping(`٠${ARABIC_DEC}٥`, 3, ar)).toEqual({ text: `٠${ARABIC_DEC}٥`, caret: 3, value: 0.5, valid: true })
    })

    it('keeps caret accurate at 0, after minus, around decimal, and when rejected chars are typed', () => {
      expect(formatWhileTyping('1234', 0, { locale: 'en' })).toMatchObject({ text: '1,234', caret: 0 })
      expect(formatWhileTyping('-1234', 0, { locale: 'en' })).toMatchObject({ text: '-1,234', caret: 0 })
      expect(formatWhileTyping('-1234', 1, { locale: 'en' })).toMatchObject({ text: '-1,234', caret: 1 })
      expect(formatWhileTyping('1234.', 5, { locale: 'en' })).toMatchObject({ text: '1,234.', caret: 6 })
      expect(formatWhileTyping('1234.5', 4, { locale: 'en' })).toMatchObject({ text: '1,234.5', caret: 5 })
      expect(formatWhileTyping('1,2a34', 4, { locale: 'en' })).toMatchObject({ text: '1,234', caret: 3 })
      expect(formatWhileTyping('12.345', 6, { locale: 'en', maxFractionDigits: 2 })).toMatchObject({ text: '12.34', caret: 5 })
      expect(formatWhileTyping('12.354', 5, { locale: 'en', maxFractionDigits: 2 })).toMatchObject({ text: '12.35', caret: 5 })
      expect(formatWhileTyping('', 0)).toEqual({ text: '', caret: 0, value: null, valid: false })
      expect(formatWhileTyping('1234', Number.NaN, { locale: 'en' })).toMatchObject({ text: '1,234', caret: 5 })
    })
  })
})

describe('useNumberInput', () => {
  function mountField(
    initial: number | null = null,
    options: Parameters<typeof useNumberInput>[1] = {},
    plugin?: ReturnType<typeof createRtl>,
  ) {
    const model = ref<number | null>(initial)
    let state!: ReturnType<typeof useNumberInput>
    const Comp = defineComponent({
      setup() {
        state = useNumberInput(model, options)
        return () => h('input', { ref: state.inputRef, ...state.inputProps.value })
      },
    })
    const wrapper = mount(Comp, plugin ? { global: { plugins: [plugin] } } : undefined)
    const input = wrapper.get('input').element as HTMLInputElement
    return { wrapper, input, model, state }
  }

  it('shows localized initial text, isolates the number as LTR, and syncs model changes', async () => {
    const { wrapper, input, model, state } = mountField(1250.5, { locale: 'ar-EG', numberingSystem: 'arab' })
    expect(state.displayValue.value).toBe(`١${ARABIC_GROUP}٢٥٠${ARABIC_DEC}٥`)
    expect(input.value).toBe(`١${ARABIC_GROUP}٢٥٠${ARABIC_DEC}٥`)
    expect(input.dir).toBe('ltr')
    expect(input.style.direction).toBe('ltr')
    expect(input.style.unicodeBidi).toBe('isolate')
    expect(input.getAttribute('inputmode')).toBe('decimal')
    expect(state.valid.value).toBe(true)

    model.value = 98765.25
    await nextTick()
    expect(state.displayValue.value).toBe(`٩٨${ARABIC_GROUP}٧٦٥${ARABIC_DEC}٢٥`)
    expect(input.value).toBe(`٩٨${ARABIC_GROUP}٧٦٥${ARABIC_DEC}٢٥`)

    model.value = null
    await nextTick()
    expect(state.displayValue.value).toBe('')
    expect(input.value).toBe('')
    expect(state.valid.value).toBe(false)

    wrapper.unmount()
  })

  it('sets inputmode="numeric" when maxFractionDigits is 0', () => {
    const { wrapper, input } = mountField(42, { locale: 'en', maxFractionDigits: 0 })
    expect(input.getAttribute('inputmode')).toBe('numeric')
    wrapper.unmount()
  })

  it('normalizes live typing, preserves caret, and updates the numeric model', async () => {
    const { wrapper, input, model, state } = mountField(null, { locale: 'ar-EG', numberingSystem: 'arab' })
    input.value = '1234'
    input.setSelectionRange(4, 4)
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(input.value).toBe(`١${ARABIC_GROUP}٢٣٤`)
    expect(state.displayValue.value).toBe(`١${ARABIC_GROUP}٢٣٤`)
    expect(model.value).toBe(1234)
    expect([input.selectionStart, input.selectionEnd]).toEqual([5, 5])

    // Insert '٩' between '١' and '٬٢٣٤' -> '١٩٬٢٣٤' with caret after '٩'
    input.value = `١٩${ARABIC_GROUP}٢٣٤`
    input.setSelectionRange(2, 2)
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(input.value).toBe(`١٩${ARABIC_GROUP}٢٣٤`)
    expect(model.value).toBe(19234)
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2])

    // Typing a trailing decimal keeps the decimal visible without resetting from model watch
    input.value = `١٩${ARABIC_GROUP}٢٣٤.`
    input.setSelectionRange(7, 7)
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(input.value).toBe(`١٩${ARABIC_GROUP}٢٣٤${ARABIC_DEC}`)
    expect(model.value).toBe(19234)

    wrapper.unmount()
  })

  it('handles paste of a currency string written with Arabic-Indic digits and both Arabic separators', async () => {
    const { wrapper, input, model, state } = mountField(null, {
      locale: 'ar-SA',
      numberingSystem: 'arab',
      maxFractionDigits: 2,
    })

    const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
    Object.defineProperty(pasteEvent, 'clipboardData', {
      value: { getData: (type: string) => (type === 'text/plain' ? `١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥٠ ر.س` : '') },
    })
    input.dispatchEvent(pasteEvent)
    await nextTick()

    expect(pasteEvent.defaultPrevented).toBe(true)
    expect(model.value).toBe(1234.5)
    expect(state.displayValue.value).toBe(`١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥٠`)
    expect(input.value).toBe(`١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥٠`)
    wrapper.unmount()
  })

  it('clamps min and max on blur without interfering mid-typing, and clears incomplete input', async () => {
    const { wrapper, input, model, state } = mountField(null, {
      locale: 'en',
      min: 10,
      max: 1000,
      maxFractionDigits: 2,
    })

    // Typing '5' (below min: 10) is allowed while editing
    input.value = '5'
    input.setSelectionRange(1, 1)
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(model.value).toBe(5)
    expect(input.value).toBe('5')

    // Blur clamps to min
    input.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(model.value).toBe(10)
    expect(state.displayValue.value).toBe('10')
    expect(input.value).toBe('10')

    // Typing '2500' (above max: 1000) is allowed while editing, clamped on blur
    input.value = '2500'
    input.setSelectionRange(4, 4)
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(model.value).toBe(2500)
    expect(input.value).toBe('2,500')

    input.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(model.value).toBe(1000)
    expect(state.displayValue.value).toBe('1,000')
    expect(input.value).toBe('1,000')

    // Lone minus clears on blur
    input.value = '-'
    input.setSelectionRange(1, 1)
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(model.value).toBeNull()
    expect(input.value).toBe('-')

    input.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(model.value).toBeNull()
    expect(input.value).toBe('')

    wrapper.unmount()
  })

  it('moves caret past a restored grouping separator on forward delete (deleteContentForward)', async () => {
    const { wrapper, input, model } = mountField(1234, { locale: 'en' })
    expect(input.value).toBe('1,234')

    // Simulate Delete key pressed right before ',' ('1|,234' -> raw '1|234' with deleteContentForward)
    input.value = '1234'
    input.setSelectionRange(1, 1)
    input.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentForward' }))
    await nextTick()
    expect(input.value).toBe('1,234')
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2])
    expect(model.value).toBe(1234)

    // Next Delete now removes '2' ('1,|234' -> raw '1,|34')
    input.value = '1,34'
    input.setSelectionRange(2, 2)
    input.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentForward' }))
    await nextTick()
    expect(input.value).toBe('134')
    expect([input.selectionStart, input.selectionEnd]).toEqual([1, 1])
    expect(model.value).toBe(134)

    wrapper.unmount()

    // Also verify with Arabic-Indic grouping separator U+066C
    const ar = mountField(1234, { locale: 'ar-EG', numberingSystem: 'arab' })
    expect(ar.input.value).toBe(`١${ARABIC_GROUP}٢٣٤`)
    ar.input.value = '١٢٣٤'
    ar.input.setSelectionRange(1, 1)
    ar.input.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentForward' }))
    await nextTick()
    expect(ar.input.value).toBe(`١${ARABIC_GROUP}٢٣٤`)
    expect([ar.input.selectionStart, ar.input.selectionEnd]).toEqual([2, 2])
    ar.wrapper.unmount()
  })

  it('formats extreme model values (1e21, 1e-7, -1e-7) without scientific notation before and after blur', async () => {
    const { wrapper, input, model, state } = mountField(1e21, { locale: 'en' })
    expect(state.displayValue.value).toBe('1,000,000,000,000,000,000,000')
    expect(input.value).toBe('1,000,000,000,000,000,000,000')
    input.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(model.value).toBe(1e21)
    expect(input.value).toBe('1,000,000,000,000,000,000,000')

    model.value = 1e-7
    await nextTick()
    expect(state.displayValue.value).toBe('0.0000001')
    expect(input.value).toBe('0.0000001')
    input.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(model.value).toBe(1e-7)
    expect(input.value).toBe('0.0000001')

    model.value = -1e-7
    await nextTick()
    expect(state.displayValue.value).toBe('-0.0000001')
    expect(input.value).toBe('-0.0000001')
    input.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(model.value).toBe(-1e-7)
    expect(input.value).toBe('-0.0000001')

    wrapper.unmount()
  })

  it('inherits locale and numberingSystem from createRtl() and RtlProvider, and reacts to option changes', async () => {
    const rtl = createRtl({
      syncDocument: false,
      locales: ['ar-EG', 'en'],
      defaultLocale: 'ar-EG',
      numberingSystem: { ar: 'arab', en: 'latn' },
    })

    const { wrapper, input, state } = mountField(1234.5, undefined, rtl)
    expect(state.displayValue.value).toBe(`١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥`)

    rtl.setLocale('en')
    await nextTick()
    expect(state.displayValue.value).toBe('1,234.5')
    expect(input.value).toBe('1,234.5')
    wrapper.unmount()

    // Scoped RtlProvider
    const scopedModel = ref<number | null>(5000)
    let scopedState!: ReturnType<typeof useNumberInput>
    const Probe = defineComponent({
      setup() {
        scopedState = useNumberInput(scopedModel)
        return () => h('input', scopedState.inputProps.value)
      },
    })
    const scopedWrapper = mount(
      defineComponent({ render: () => h(RtlProvider, { dir: 'rtl', locale: 'ar-EG' }, () => h(Probe)) }),
      { global: { plugins: [rtl] } },
    )
    expect(scopedState.displayValue.value).toBe(`٥${ARABIC_GROUP}٠٠٠`)
    scopedWrapper.unmount()
    rtl.dispose()
  })

  it('exports all helpers from the package entry', () => {
    expect(entry.normalizeNumericInput).toBe(normalizeNumericInput)
    expect(entry.formatWhileTyping).toBe(formatWhileTyping)
    expect(entry.useNumberInput).toBe(useNumberInput)
  })
})
