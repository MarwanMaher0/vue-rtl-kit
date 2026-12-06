import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { createRtl, RtlProvider, useSmsCounter } from '../src'

describe('useSmsCounter', () => {
  it('reacts to text and the segment limit without mutating the draft', () => {
    const text = ref('')
    const maxSegments = ref<number | undefined>(1)
    const counter = useSmsCounter(text, { maxSegments })
    expect(counter.info.value.segments).toBe(0)
    expect(counter.overLimit.value).toBe(false)

    text.value = 'A'.repeat(160)
    expect(counter.label.value).toBe('1 SMS segment · 0 units left')
    expect(counter.overLimit.value).toBe(false)

    text.value += '’'
    expect(counter.info.value).toMatchObject({ encoding: 'ucs2', segments: 3 })
    expect(counter.label.value).toBe('3 SMS segments · 40 units left')
    expect(counter.overLimit.value).toBe(true)
    expect(text.value.endsWith('’')).toBe(true)

    maxSegments.value = 3
    expect(counter.overLimit.value).toBe(false)
    maxSegments.value = 0
    expect(counter.overLimit.value).toBe(true)
    maxSegments.value = undefined
    expect(counter.overLimit.value).toBe(false)
  })

  it('uses the requested language and Unicode numbering system independently', () => {
    const locale = ref('ar-u-nu-arab')
    const { label } = useSmsCounter(() => 'م'.repeat(69), { locale })
    expect(label.value).toBe('عدد أجزاء الرسالة: ١، الوحدات المتبقية: ١')
    locale.value = 'ar-u-nu-latn'
    expect(label.value).toBe('عدد أجزاء الرسالة: 1، الوحدات المتبقية: 1')
    locale.value = 'en-u-nu-arab'
    expect(label.value).toBe('١ SMS segment · ١ unit left')
    locale.value = 'en--US'
    expect(label.value).toBe('1 SMS segment · 1 unit left')
  })

  it('follows the nearest RTL scope, then the app locale and numbering configuration', async () => {
    const rtl = createRtl({ defaultLocale: 'en', syncDocument: false, numberingSystem: { ar: 'latn' } })
    const scopedLocale = ref<string | undefined>('ar-EG')
    const Label = defineComponent({
      setup() {
        const { label } = useSmsCounter('مرحبا')
        return () => h('span', label.value)
      },
    })
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { locale: scopedLocale.value }, { default: () => h(Label) }),
    }), { global: { plugins: [rtl] } })
    try {
      expect(wrapper.text()).toBe('عدد أجزاء الرسالة: 1، الوحدات المتبقية: 65')
      scopedLocale.value = undefined
      await nextTick()
      expect(wrapper.text()).toBe('1 SMS segment · 65 units left')
      rtl.setLocale('ar-EG-u-nu-arab')
      await nextTick()
      expect(wrapper.text()).toBe('عدد أجزاء الرسالة: ١، الوحدات المتبقية: ٦٥')
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })
})
