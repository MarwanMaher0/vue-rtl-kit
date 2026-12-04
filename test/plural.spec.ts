import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import {
  formatCount,
  pickForm,
  pluralCategory,
  usePluralize,
} from '../src'
import type { FormatCountOptions, PluralForms, PluralCategory, UsePluralizeReturn } from '../src'
import { FSI, LRI, PDI, RLI } from '../src/bidi'
import {
  PLURAL_CACHE_LIMIT,
  pluralCacheStats,
  resetPluralCache,
} from '../src/plural'
import { createRtl } from '../src/core'
import { RtlProvider } from '../src/components/RtlProvider'

const FILES: PluralForms = {
  zero: 'لا ملفات',
  one: 'ملف واحد',
  two: 'ملفان',
  few: '{n} ملفات',
  many: '{n} ملفًا',
  other: '{n} ملف',
}

const ARABIC_BOUNDARIES: Array<[count: number, category: PluralCategory, form: string]> = [
  [0, 'zero', 'لا ملفات'],
  [1, 'one', 'ملف واحد'],
  [2, 'two', 'ملفان'],
  [3, 'few', '3 ملفات'],
  [10, 'few', '10 ملفات'],
  [11, 'many', '11 ملفًا'],
  [99, 'many', '99 ملفًا'],
  [100, 'other', '100 ملف'],
  [101, 'other', '101 ملف'],
  [102, 'other', '102 ملف'],
  [103, 'few', '103 ملفات'],
  [111, 'many', '111 ملفًا'],
  [1000, 'other', '1,000 ملف'],
  [1002, 'other', '1,002 ملف'],
]

const ARABIC_INDIC_DIGIT = /[\u0660-\u0669]/
const EXTENDED_ARABIC_INDIC_DIGIT = /[\u06F0-\u06F9]/
const WESTERN_DIGIT = /\d/

afterEach(() => {
  resetPluralCache()
})

describe('pluralCategory', () => {
  it.each(ARABIC_BOUNDARIES)('selects the CLDR Arabic category for %i', (count, category) => {
    expect(pluralCategory(count, 'ar')).toBe(category)
    expect(pluralCategory(count, 'ar-EG')).toBe(category)
    expect(pluralCategory(count, 'ar_SA')).toBe(category)
  })

  it('selects one and other for English', () => {
    expect(pluralCategory(1, 'en')).toBe('one')
    expect(pluralCategory(0, 'en')).toBe('other')
    expect(pluralCategory(2, 'en')).toBe('other')
    expect(pluralCategory(11, 'en')).toBe('other')
    expect(pluralCategory(1.5, 'en')).toBe('other')
  })

  it('uses the absolute value for the category and keeps negative counts out of the sign', () => {
    expect(pluralCategory(-1, 'ar')).toBe('one')
    expect(pluralCategory(-2, 'ar')).toBe('two')
    expect(pluralCategory(-3, 'ar')).toBe('few')
    expect(pluralCategory(-11, 'ar')).toBe('many')
    expect(pluralCategory(-100, 'ar')).toBe('other')
    expect(pluralCategory(-1, 'en')).toBe('one')
  })

  it.each([0.5, 1.5, 3.5, 10.5, 11.5, 99.5, 100.5])(
    'follows the CLDR fraction rule for %s in Arabic (other)',
    (count) => {
      expect(pluralCategory(count, 'ar')).toBe('other')
    },
  )

  it('handles very large numbers', () => {
    expect(pluralCategory(1e21, 'ar')).toBe(new Intl.PluralRules('ar').select(1e21))
    expect(pluralCategory(Number.MAX_VALUE, 'ar')).toBe(new Intl.PluralRules('ar').select(Number.MAX_VALUE))
    expect(pluralCategory(Number.MAX_SAFE_INTEGER, 'ar')).toBe('many')
  })

  it.each([NaN, Infinity, -Infinity])('returns other for %s without throwing', (count) => {
    expect(() => pluralCategory(count, 'ar')).not.toThrow()
    expect(pluralCategory(count, 'ar')).toBe('other')
  })

  it('never throws on a non-number and falls back from an invalid locale', () => {
    expect(() => pluralCategory('3' as unknown as number, 'ar')).not.toThrow()
    expect(pluralCategory('3' as unknown as number, 'ar')).toBe('other')
    expect(pluralCategory(3, 'ar--EG')).toBe('few')
    expect(pluralCategory(3, '')).toBe('other')
    expect(pluralCategory(3)).toBe('other')
  })

  it('defaults to English and caches rules per locale and type', () => {
    expect(pluralCategory(1)).toBe('one')
    resetPluralCache()
    expect(pluralCacheStats().size).toBe(0)
    for (let i = 0; i < 50; i++) pluralCategory(3, 'ar')
    expect(pluralCacheStats().size).toBe(1)
    expect(pluralCacheStats().limit).toBe(PLURAL_CACHE_LIMIT)
  })
})

describe('pickForm', () => {
  it.each(ARABIC_BOUNDARIES)('picks the Arabic form for %i', (count, category) => {
    expect(pickForm(count, FILES, 'ar')).toBe(FILES[category] ?? FILES.other)
    expect(pickForm(count, FILES, 'ar-EG')).toBe(FILES[category] ?? FILES.other)
  })

  it('picks English one and other', () => {
    const days = { one: '{n} day', other: '{n} days' }
    expect(pickForm(1, days, 'en')).toBe('{n} day')
    expect(pickForm(0, days, 'en')).toBe('{n} days')
    expect(pickForm(2, days, 'en')).toBe('{n} days')
    expect(pickForm(-1, days, 'en')).toBe('{n} day')
  })

  it('falls back to other when a category is missing', () => {
    expect(pickForm(3, { other: '{n} items' }, 'ar')).toBe('{n} items')
    expect(pickForm(0, { other: '{n} items' }, 'ar')).toBe('{n} items')
    expect(pickForm(2, { one: '{n} file', other: '{n} files' }, 'he')).toBe('{n} files')
    expect(pickForm(2, { one: '{n} file' } as PluralForms, 'en')).toBe('')
  })

  it('uses the other form for bad input and never throws', () => {
    expect(pickForm(NaN, FILES, 'ar')).toBe('{n} ملف')
    expect(pickForm(Infinity, FILES, 'ar')).toBe('{n} ملف')
    expect(() => pickForm('3' as unknown as number, FILES, 'ar')).not.toThrow()
    expect(pickForm('3' as unknown as number, FILES, 'ar')).toBe('{n} ملف')
    expect(pickForm(3, null as unknown as PluralForms, 'ar')).toBe('')
  })
})

describe('formatCount', () => {
  it.each(ARABIC_BOUNDARIES)('writes every Arabic category boundary for %i', (count, _category, expected) => {
    expect(formatCount(count, FILES, {
      locale: 'ar',
      numberingSystem: 'latn',
      isolate: false,
    })).toBe(expected)
  })

  it('selects English one and other', () => {
    const days = { one: '{n} day', other: '{n} days' }
    const options: FormatCountOptions = { locale: 'en', isolate: false }
    expect(formatCount(1, days, options)).toBe('1 day')
    expect(formatCount(0, days, options)).toBe('0 days')
    expect(formatCount(2, days, options)).toBe('2 days')
    expect(formatCount(11, days, options)).toBe('11 days')
    expect(formatCount(21, days, options)).toBe('21 days')
    expect(formatCount(1.5, days, options)).toBe('1.5 days')
  })

  it('uses the absolute value for the form and keeps the sign in the number', () => {
    const options: FormatCountOptions = { locale: 'ar', numberingSystem: 'latn', isolate: false }
    expect(formatCount(-1, FILES, options)).toBe('ملف واحد')
    expect(formatCount(-2, FILES, options)).toBe('ملفان')
    // Intl.NumberFormat puts an LRM before the minus sign in Arabic locales.
    expect(formatCount(-3, FILES, options)).toBe('\u200E-3 ملفات')
    expect(formatCount(-11, FILES, options)).toBe('\u200E-11 ملفًا')
    expect(formatCount(-100, FILES, options)).toBe('\u200E-100 ملف')
    expect(formatCount(-1, { one: '{n} day', other: '{n} days' }, { locale: 'en', isolate: false }))
      .toBe('-1 day')
  })

  it('follows the Arabic fraction rule as documented by CLDR', () => {
    const options: FormatCountOptions = { locale: 'ar', numberingSystem: 'latn', isolate: false }
    expect(formatCount(0.5, FILES, options)).toBe('0.5 ملف')
    expect(formatCount(1.5, FILES, options)).toBe('1.5 ملف')
    expect(formatCount(3.5, FILES, options)).toBe('3.5 ملف')
    expect(formatCount(10.5, FILES, options)).toBe('10.5 ملف')
    expect(formatCount(99.5, FILES, options)).toBe('99.5 ملف')
    expect(formatCount(100.5, FILES, options)).toBe('100.5 ملف')
  })

  it('formats very large numbers instead of throwing', () => {
    const options: FormatCountOptions = { locale: 'ar', numberingSystem: 'latn', isolate: false }
    expect(formatCount(1e21, FILES, options)).toBe('1,000,000,000,000,000,000,000 ملف')
    expect(formatCount(Number.MAX_SAFE_INTEGER, FILES, options)).toBe('9,007,199,254,740,991 ملفًا')
    expect(() => formatCount(Number.MAX_VALUE, FILES, options)).not.toThrow()
  })

  it('falls back to other when the selected category is missing', () => {
    expect(formatCount(3, { other: '{n} items' }, { locale: 'ar', isolate: false })).toBe('3 items')
    expect(formatCount(0, { other: '{n} items' }, { locale: 'ar', isolate: false })).toBe('0 items')
    expect(formatCount(2, { one: '{n} file', other: '{n} files' }, { locale: 'he', isolate: false }))
      .toBe('2 files')
    expect(formatCount(1, { one: '{n} file' } as PluralForms, { isolate: false })).toBe('')
  })

  it.each([
    { count: NaN, expected: 'NaN items' },
    { count: Infinity, expected: 'Infinity items' },
    { count: -Infinity, expected: '-Infinity items' },
  ])('uses other and the raw value for $count without throwing', ({ count, expected }) => {
    expect(() => formatCount(count, { other: '{n} items' })).not.toThrow()
    expect(formatCount(count, { other: '{n} items' })).toBe(expected)
    expect(formatCount(count, { other: '{n} items' }, { isolate: true })).toBe(expected)
  })

  it.each([
    { value: '12', expected: '12 items' },
    { value: null, expected: 'null items' },
    { value: undefined, expected: 'undefined items' },
    { value: {}, expected: '[object Object] items' },
  ])('uses other and the raw value for non-number $value', ({ value, expected }) => {
    expect(() => formatCount(value as unknown as number, { other: '{n} items' })).not.toThrow()
    expect(formatCount(value as unknown as number, { other: '{n} items' })).toBe(expected)
  })

  it('replaces every {n} and leaves text without a placeholder as is', () => {
    expect(formatCount(3, { other: '{n} من {n}' }, { locale: 'en', isolate: false })).toBe('3 من 3')
    expect(formatCount(5, { other: 'plusieurs fichiers' }, { locale: 'fr' })).toBe('plusieurs fichiers')
    expect(formatCount(2, { other: '$& {n}' }, { locale: 'en', isolate: false })).toBe('$& 2')
    expect(formatCount(0, { zero: 'لا ملفات', other: '{n} ملف' }, { locale: 'ar' })).toBe('لا ملفات')
  })

  it('formats all three digit systems', () => {
    const eg = (numberingSystem: FormatCountOptions['numberingSystem']) =>
      formatCount(3, FILES, { locale: 'ar-EG', numberingSystem, isolate: false })
    expect(eg('latn')).toBe('3 ملفات')
    expect(eg('arab')).toBe('٣ ملفات')
    expect(eg('arabext')).toBe('۳ ملفات')
    expect(WESTERN_DIGIT.test(eg('arab')!)).toBe(false)
    expect(ARABIC_INDIC_DIGIT.test(eg('arab')!)).toBe(true)
    expect(EXTENDED_ARABIC_INDIC_DIGIT.test(eg('arabext')!)).toBe(true)

    const many = (numberingSystem: FormatCountOptions['numberingSystem']) =>
      formatCount(11, FILES, { locale: 'ar-EG', numberingSystem, isolate: false })
    expect(many('latn')).toBe('11 ملفًا')
    expect(many('arab')).toBe('١١ ملفًا')
    expect(many('arabext')).toBe('۱۱ ملفًا')

    const grouped = (numberingSystem: FormatCountOptions['numberingSystem']) =>
      formatCount(1000, FILES, { locale: 'ar-EG', numberingSystem, isolate: false })
    expect(grouped('latn')).toBe('1,000 ملف')
    expect(grouped('arab')).toBe('١٬٠٠٠ ملف')
    expect(grouped('arabext')).toBe('۱٬۰۰۰ ملف')
  })

  it('isolates the formatted number by default so it reads correctly in RTL text', () => {
    expect(formatCount(11, FILES, { locale: 'ar-EG' })).toBe(`${FSI}١١${PDI} ملفًا`)
    expect(formatCount(1, { one: '{n} day', other: '{n} days' }, { locale: 'en' }))
      .toBe(`${FSI}1${PDI} day`)
  })

  it('can disable isolation or choose the isolate direction', () => {
    expect(formatCount(3, FILES, { locale: 'ar-EG', isolate: false })).toBe('٣ ملفات')
    expect(formatCount(3, FILES, { locale: 'ar-EG', isolate: 'ltr' }))
      .toBe(`${LRI}٣${PDI} ملفات`)
    expect(formatCount(3, FILES, { locale: 'ar-EG', isolate: 'rtl' }))
      .toBe(`${RLI}٣${PDI} ملفات`)
  })

  it('passes Intl number options through to the number formatter', () => {
    expect(formatCount(1234, { other: '{n} files' }, {
      locale: 'en',
      isolate: false,
      maximumFractionDigits: 0,
    })).toBe('1,234 files')
    expect(formatCount(0.256, { other: '{n}' }, {
      locale: 'en',
      isolate: false,
      style: 'percent',
      maximumFractionDigits: 1,
    })).toBe('25.6%')
  })

  it('never throws on a bad Intl option', () => {
    expect(() => formatCount(3, FILES, {
      locale: 'ar',
      style: 'currency',
      currency: 'not-a-currency',
    })).not.toThrow()
    expect(formatCount(3, FILES, {
      locale: 'ar',
      style: 'currency',
      currency: 'not-a-currency',
    })).toBe('3 ملفات')
  })

  it('supports ordinal plural rules when asked', () => {
    const ordinal = { one: '{n}st', two: '{n}nd', few: '{n}rd', other: '{n}th' }
    const options: FormatCountOptions = { locale: 'en', type: 'ordinal', isolate: false }
    expect(formatCount(1, ordinal, options)).toBe('1st')
    expect(formatCount(2, ordinal, options)).toBe('2nd')
    expect(formatCount(3, ordinal, options)).toBe('3rd')
    expect(formatCount(4, ordinal, options)).toBe('4th')
    expect(formatCount(11, ordinal, options)).toBe('11th')
    expect(formatCount(21, ordinal, options)).toBe('21st')
    expect(formatCount(103, ordinal, options)).toBe('103rd')
  })

  it('falls back to other when Intl.PluralRules is unavailable', () => {
    const descriptor = Object.getOwnPropertyDescriptor(Intl, 'PluralRules')
    delete (Intl as { PluralRules?: unknown }).PluralRules
    resetPluralCache()
    try {
      expect(formatCount(3, FILES, { locale: 'ar', numberingSystem: 'latn', isolate: false }))
        .toBe('3 ملف')
      expect(pluralCategory(3, 'ar')).toBe('other')
    }
    finally {
      if (descriptor) Object.defineProperty(Intl, 'PluralRules', descriptor)
      resetPluralCache()
    }
  })
})

describe('usePluralize', () => {
  it('follows the root locale and configured numbering system', async () => {
    const rtl = createRtl({
      locales: ['ar', 'en'],
      defaultLocale: 'en',
      numberingSystem: { ar: 'latn', 'ar-EG': 'arab', en: 'latn' },
    })
    let plural!: UsePluralizeReturn
    const wrapper = mount(defineComponent({
      setup() {
        plural = usePluralize(FILES)
        return () => h('p', plural(3))
      },
    }), { global: { plugins: [rtl] } })

    try {
      expect(wrapper.text()).toBe(`${FSI}3${PDI} ملف`)
      rtl.setLocale('ar')
      await nextTick()
      expect(wrapper.text()).toBe(`${FSI}3${PDI} ملفات`)
      rtl.setLocale('ar-EG')
      await nextTick()
      expect(wrapper.text()).toBe(`${FSI}٣${PDI} ملفات`)
      expect(plural.numberingSystem.value).toBe('arab')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('follows an RtlProvider locale and the root digit configuration', async () => {
    const rtl = createRtl({
      locales: ['ar', 'en'],
      defaultLocale: 'en',
      numberingSystem: { ar: 'latn', 'ar-EG': 'arab', en: 'latn' },
    })
    const locale = ref('ar-EG')
    let plural!: UsePluralizeReturn
    const child = defineComponent({
      setup() {
        plural = usePluralize(FILES)
        return () => h('p', plural(3))
      },
    })
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(RtlProvider, { locale: locale.value, dir: 'rtl' }, () => h(child))
      },
    }), { global: { plugins: [rtl] } })

    try {
      await nextTick()
      expect(wrapper.text()).toBe(`${FSI}٣${PDI} ملفات`)
      locale.value = 'ar'
      await nextTick()
      await nextTick()
      expect(wrapper.text()).toBe(`${FSI}3${PDI} ملفات`)
      expect(plural.numberingSystem.value).toBe('latn')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('exposes formatCount, pickForm, category and the computed form helper', async () => {
    const rtl = createRtl({ locales: ['ar'], defaultLocale: 'ar', numberingSystem: 'latn' })
    let plural!: UsePluralizeReturn
    const wrapper = mount(defineComponent({
      setup() {
        plural = usePluralize(FILES)
        return () => h('div')
      },
    }), { global: { plugins: [rtl] } })

    try {
      expect(plural.formatCount(11)).toBe(`${FSI}11${PDI} ملفًا`)
      expect(plural.pickForm(2)).toBe('ملفان')
      expect(plural.form.value(11)).toBe('{n} ملفًا')
      expect(plural(1)).toBe('ملف واحد')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('accepts a ref or getter for forms and handles a missing value', async () => {
    const forms = ref<PluralForms | null>(null)
    const rtl = createRtl({ locales: ['ar'], defaultLocale: 'ar', numberingSystem: 'latn' })
    let plural!: UsePluralizeReturn
    const wrapper = mount(defineComponent({
      setup() {
        plural = usePluralize(forms)
        return () => h('div')
      },
    }), { global: { plugins: [rtl] } })

    try {
      expect(plural(3)).toBe('')
      forms.value = FILES
      await nextTick()
      expect(plural(3)).toBe(`${FSI}3${PDI} ملفات`)
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('works outside setup with the detached fallback', () => {
    const plural = usePluralize(FILES)
    expect(plural.numberingSystem.value).toBeUndefined()
    expect(plural(1)).toBe('ملف واحد')
    expect(plural(2)).toBe(`${FSI}2${PDI} ملف`)
  })
})
