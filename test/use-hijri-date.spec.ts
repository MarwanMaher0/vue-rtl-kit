import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { RtlProvider } from '../src/components'
import { useHijriDate } from '../src/composables/useHijriDate'
import { createRtl } from '../src/core'
import { fromHijri, hijriMonthLength } from '../src/hijri'

describe('useHijriDate', () => {
  it('follows a reactive date, calendar, style, numbering system and scope locale', async () => {
    const date = ref<Date | string | null>(new Date(2024, 2, 11))
    const calendar = ref<'islamic-umalqura' | 'islamic-civil'>('islamic-umalqura')
    const style = ref<'short' | 'long'>('long')
    const numberingSystem = ref<'arab' | 'latn'>('arab')

    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const wrapper = mount(defineComponent({
      setup() {
        const hijri = useHijriDate(date, { calendar, style, numberingSystem })
        return () => h('p', {
          'data-year': String(hijri.parts.value?.year),
          'data-month': String(hijri.parts.value?.month),
          'data-day': String(hijri.parts.value?.day),
          'data-month-name': hijri.parts.value?.monthName ?? '',
          'data-weekday': hijri.parts.value?.weekday ?? '',
        }, hijri.formatted.value)
      },
    }), { global: { plugins: [rtl] } })

    expect(wrapper.attributes('data-year')).toBe('1445')
    expect(wrapper.attributes('data-month')).toBe('9')
    expect(wrapper.attributes('data-day')).toBe('1')
    expect(wrapper.attributes('data-month-name')).toBe('Ramadan')
    expect(wrapper.attributes('data-weekday')).toBe('Monday')
    expect(wrapper.text()).toContain('رمضان')
    expect(/[٠-٩]/.test(wrapper.text())).toBe(true)

    numberingSystem.value = 'latn'
    await nextTick()
    expect(/[0-9]/.test(wrapper.text())).toBe(true)
    expect(/[٠-٩]/.test(wrapper.text())).toBe(false)

    date.value = new Date(2024, 6, 7)
    await nextTick()
    expect(wrapper.attributes('data-month')).toBe('1')
    expect(wrapper.attributes('data-year')).toBe('1446')

    calendar.value = 'islamic-civil'
    await nextTick()
    expect(wrapper.attributes('data-year')).toBe('1445')
    expect(wrapper.attributes('data-month')).toBe('12')
    expect(wrapper.attributes('data-day')).toBe('30')

    style.value = 'short'
    await nextTick()
    expect(wrapper.text()).toContain('/')

    rtl.setLocale('en')
    await nextTick()
    expect(wrapper.text()).toContain('AH')
    expect(wrapper.text()).not.toContain('هـ')

    rtl.dispose()
  })

  it('returns null parts and an empty string while the date is empty or invalid', async () => {
    const date = ref<Date | string | null>(null)
    const hijri = useHijriDate(date)
    expect(hijri.parts.value).toBeNull()
    expect(hijri.formatted.value).toBe('')

    date.value = 'not a date'
    expect(hijri.parts.value).toBeNull()
    expect(hijri.formatted.value).toBe('')

    date.value = new Date(600, 0, 1)
    expect(hijri.parts.value).toBeNull()
    expect(hijri.formatted.value).toBe('')

    date.value = new Date(2025, 2, 30)
    expect(hijri.parts.value).toMatchObject({ year: 1446, month: 10, day: 1 })
    expect(hijri.formatted.value).not.toBe('')
  })

  it('keeps a hostile calendar quiet instead of throwing from a render', () => {
    const hijri = useHijriDate(new Date(2024, 2, 11), { calendar: 'nope' as never })
    expect(hijri.parts.value).toBeNull()
    expect(hijri.formatted.value).toBe('')
  })

  it('accepts getter options and a getter date', () => {
    const date = ref(new Date(2024, 2, 11))
    const style = ref<'long' | 'full'>('full')
    const hijri = useHijriDate(() => date.value, () => ({ style: style.value, locale: 'en' }))
    expect(hijri.formatted.value).toContain('Ramadan')
    expect(hijri.formatted.value).toContain('Monday')
    style.value = 'long'
    expect(hijri.formatted.value).not.toContain('Monday')
    date.value = new Date(2024, 6, 7)
    expect(hijri.parts.value).toMatchObject({ year: 1446, month: 1, day: 1 })
  })

  it('works with a computed date', () => {
    const offset = ref(0)
    const date = computed(() => new Date(2024, 2, 11 + offset.value))
    const hijri = useHijriDate(date)
    expect(hijri.parts.value?.day).toBe(1)
    offset.value = 1
    expect(hijri.parts.value?.day).toBe(2)
  })

  it('uses the numbering system configured in createRtl and lets an explicit option win', async () => {
    const date = ref(new Date(2024, 2, 11))
    const rtl = createRtl({
      locales: { en: 'ltr', ar: 'rtl' },
      defaultLocale: 'ar',
      numberingSystem: 'latn',
    })
    const wrapper = mount(defineComponent({
      setup() {
        const automatic = useHijriDate(date)
        const explicit = useHijriDate(date, { numberingSystem: 'arab' })
        return () => h('div', [
          h('p', { class: 'automatic' }, automatic.formatted.value),
          h('p', { class: 'explicit' }, explicit.formatted.value),
        ])
      },
    }), { global: { plugins: [rtl] } })

    expect(/[0-9]/.test(wrapper.find('.automatic').text())).toBe(true)
    expect(/[٠-٩]/.test(wrapper.find('.automatic').text())).toBe(false)
    expect(/[٠-٩]/.test(wrapper.find('.explicit').text())).toBe(true)
    expect(/[0-9]/.test(wrapper.find('.explicit').text())).toBe(false)
    rtl.dispose()
  })

  it('resolves a per-locale numbering-system map inside RtlProvider', async () => {
    const date = ref(new Date(2024, 2, 11))
    const rtl = createRtl({
      locales: { en: 'ltr', ar: 'rtl' },
      defaultLocale: 'ar',
      numberingSystem: { ar: 'latn', en: 'arab' },
    })
    const Probe = defineComponent({
      setup() {
        const { formatted } = useHijriDate(date)
        return () => h('p', formatted.value)
      },
    })
    const wrapper = mount(defineComponent({
      render: () => h(RtlProvider, { locale: 'en', tag: 'div' }, () => h(Probe)),
    }), { global: { plugins: [rtl] } })

    const text = wrapper.text()
    expect(text).toContain('Ramadan')
    expect(/[٠-٩]/.test(text)).toBe(true)
    expect(/[0-9]/.test(text)).toBe(false)
    rtl.dispose()
  })

  it('returns null for Umm al-Qura dates outside 1300 to 1600 AH and keeps tabular calendars working', () => {
    const first1300 = fromHijri(1300, 1, 1)
    const last1600 = fromHijri(1600, 12, hijriMonthLength(1600, 12))
    const before1300 = new Date(first1300)
    before1300.setDate(before1300.getDate() - 1)
    const after1600 = new Date(last1600)
    after1600.setDate(after1600.getDate() + 1)

    const date = ref<Date>(before1300)
    const umalqura = useHijriDate(date)
    const civil = useHijriDate(date, { calendar: 'islamic-civil' })
    expect(umalqura.parts.value).toBeNull()
    expect(umalqura.formatted.value).toBe('')
    expect(civil.parts.value).not.toBeNull()

    date.value = first1300
    expect(umalqura.parts.value).toMatchObject({ year: 1300, month: 1, day: 1 })
    expect(umalqura.formatted.value).not.toBe('')

    date.value = last1600
    expect(umalqura.parts.value).toMatchObject({ year: 1600, month: 12 })
    expect(umalqura.formatted.value).not.toBe('')

    date.value = after1600
    expect(umalqura.parts.value).toBeNull()
    expect(umalqura.formatted.value).toBe('')
    expect(civil.parts.value).not.toBeNull()
  })
})
