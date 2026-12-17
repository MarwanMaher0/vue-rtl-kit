import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { RtlProvider, createRtl, formatMoney, useMoney } from '../src'
import type { UseMoneyReturn } from '../src'

function capture(setup: () => UseMoneyReturn, plugin?: ReturnType<typeof createRtl>, provider?: Record<string, unknown>) {
  let result!: UseMoneyReturn
  const Probe = defineComponent({
    setup() {
      result = setup()
      return () => h('span', result.format(11))
    },
  })
  const root = provider ? () => h(RtlProvider, provider, () => h(Probe)) : () => h(Probe)
  const wrapper = mount(defineComponent({ render: root }), { global: { plugins: plugin ? [plugin] : [] } })
  return { wrapper, get: () => result }
}

describe('useMoney', () => {
  it('works outside setup with Arabic defaults', () => {
    const { format, parse, info, locale } = useMoney('SAR', { style: 'name', numerals: 'arab' })
    expect(locale.value).toBe('ar')
    expect(info.value?.digits).toBe(2)
    expect(format(11)).toBe('١١ ريالًا')
    expect(format(11, { style: 'code', numerals: 'latn' })).toBe(formatMoney(11, 'SAR', { style: 'code', numerals: 'latn' }))
    expect(parse('١١ ريالًا')).toEqual({ amount: 11, currency: 'SAR', minor: 1100n, ambiguous: false })
  })

  it('follows a currency ref or getter', () => {
    const code = ref('KWD')
    const { format, parse, info } = useMoney(() => code.value, { locale: 'en', style: 'code' })
    expect(format(1.5)).toBe(formatMoney(1.5, 'KWD', { locale: 'en', style: 'code' }))
    expect(parse('12 دينار')).toMatchObject({ currency: 'KWD', ambiguous: false })
    expect(info.value?.code).toBe('KWD')
    code.value = 'IQD'
    expect(info.value?.digits).toBe(0)
    expect(format(1.5)).toBe(formatMoney(2, 'IQD', { locale: 'en', style: 'code' }))
    expect(parse('12 دينار')).toMatchObject({ currency: 'IQD', minor: 12n })
    code.value = 'nope'
    expect(info.value).toBeNull()
  })

  it('binds the locale and numbering system of the direction context', async () => {
    const rtl = createRtl({ locales: ['en', 'ar-MA'], defaultLocale: 'ar-MA', numberingSystem: { ar: 'arab' }, syncDocument: false })
    const { wrapper, get } = capture(() => useMoney('MAD', { style: 'name' }), rtl)
    expect(get().locale.value).toBe('ar-MA')
    expect(wrapper.text()).toBe('١١ درهمًا')
    rtl.setLocale('en')
    await nextTick()
    expect(get().locale.value).toBe('en')
    expect(wrapper.text()).toBe(formatMoney(11, 'MAD', { locale: 'en', style: 'name' }))
    rtl.dispose()
  })

  it('reads the nearest RtlProvider locale and lets options win', () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'en', numberingSystem: 'latn', syncDocument: false })
    const scoped = capture(() => useMoney('SAR', { style: 'name' }), rtl, { locale: 'ar-SA' })
    expect(scoped.get().locale.value).toBe('ar-SA')
    expect(scoped.wrapper.text()).toBe('11 ريالًا')
    const own = capture(() => useMoney('SAR', () => ({ style: 'name', locale: 'ar-EG', numerals: 'arab' })), rtl)
    expect(own.get().locale.value).toBe('ar-EG')
    expect(own.wrapper.text()).toBe('١١ ريالًا')
    rtl.dispose()
  })

  it('never throws on bad input', () => {
    const { format, parse } = useMoney(() => undefined as unknown as string)
    expect(format(NaN)).toBe('')
    expect(parse('')).toBeNull()
    expect(format(1, { locale: 'en', style: 'code' })).toBe('1.00')
  })
})
