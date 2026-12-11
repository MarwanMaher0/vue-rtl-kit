/**
 * useQuantity: a text field that holds a quantity, parsed, converted to one
 * unit and formatted for the current locale.
 *
 * Covers refs, getters and plain values, every error reason, reactive
 * options, the locale of createRtl() and of the nearest RtlProvider,
 * read-only computed refs, and use inside and outside a component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, effectScope, h, isReadonly, isRef, nextTick, ref } from 'vue'
import { createRtl, formatQuantity, LRI, PDI, RLI, RtlProvider, useQuantity } from '../src'
import type { UnitDimension, UnitId, UseQuantityReturn } from '../src'

describe('useQuantity', () => {
  it('follows a text ref: parsed, converted, formatted and error', () => {
    const text = ref<string | null>('٥ كم')
    const { parsed, converted, formatted, error } = useQuantity(text, { to: 'mi', locale: 'ar-EG' })
    expect(parsed.value).toEqual({ ok: true, value: 5, unit: 'km', dimension: 'length' })
    expect(converted.value).toBe(3.10685596119)
    expect(formatted.value).toBe(`${RLI}٣٫١٠٧ ميل${PDI}`)
    expect(error.value).toBeNull()

    text.value = '10 miles'
    expect(parsed.value).toEqual({ ok: true, value: 10, unit: 'mi', dimension: 'length' })
    expect(converted.value).toBe(10)
    expect(formatted.value).toBe(`${RLI}١٠ ميل${PDI}`)
    expect(error.value).toBeNull()

    text.value = '0 km'
    expect(converted.value).toBe(0)
    expect(formatted.value).toBe(`${RLI}٠ ميل${PDI}`)
    expect(error.value).toBeNull()

    text.value = '-5 km'
    expect(converted.value).toBe(-3.10685596119)
    expect(formatted.value).toBe(`${RLI}\u061C-٣٫١٠٧ ميل${PDI}`)
  })

  it.each<[string | null | undefined, string]>([
    ['', 'empty'],
    ['   ', 'empty'],
    [null, 'empty'],
    [undefined, 'empty'],
    ['km', 'syntax'],
    ['1 m 80 cm', 'syntax'],
    ['2,5 km', 'syntax'],
    ['5', 'unit'],
    ['5 parsecs', 'unit'],
    ['5 kg', 'unit'],
    [`${'9'.repeat(400)} km`, 'range'],
  ])('reports %j as %s', (input, reason) => {
    const { parsed, converted, formatted, error } = useQuantity(input, { to: 'mi' })
    expect(parsed.value).toEqual({ ok: false, reason })
    expect(converted.value).toBeNull()
    expect(formatted.value).toBe('')
    expect(error.value).toBe(reason)
  })

  it('reports a temperature below absolute zero as range', () => {
    const { parsed, converted, formatted, error } = useQuantity('-300 celsius', { to: 'kelvin' })
    expect(parsed.value).toEqual({ ok: false, reason: 'range' })
    expect(converted.value).toBeNull()
    expect(formatted.value).toBe('')
    expect(error.value).toBe('range')
  })

  it('reads the dimension of the target unit by default', () => {
    // A bare kilo is a kilogram, and a kilometre in a field that converts lengths.
    expect(useQuantity('3 kilo', { to: 'lb' }).converted.value).toBe(6.61386786555)
    expect(useQuantity('3 kilo', { to: 'mi' }).converted.value).toBe(1.86411357671)
    expect(useQuantity('3 كيلو', { to: 'm' }).converted.value).toBe(3000)
    expect(useQuantity('25 م', { to: 'fahrenheit' }).converted.value).toBe(77)
    expect(useQuantity('25 م', { to: 'ft' }).converted.value).toBe(82.0209973753)
    expect(useQuantity('5 مللي', { to: 'l' }).converted.value).toBe(0.005)
  })

  it('accepts an explicit dimension', () => {
    const dimension = ref<UnitDimension | undefined>('mass')
    const { parsed, converted, error } = useQuantity('3 kilo', { to: 'mi', dimension })
    expect(parsed.value).toEqual({ ok: true, value: 3, unit: 'kg', dimension: 'mass' })
    expect(converted.value).toBeNull()
    expect(error.value).toBe('unit')

    dimension.value = 'length'
    expect(converted.value).toBe(1.86411357671)
    expect(error.value).toBeNull()

    dimension.value = undefined
    expect(parsed.value).toMatchObject({ unit: 'km' })
    expect(error.value).toBeNull()
  })

  it('reports an unknown target unit as unit, and an overflow as range', () => {
    const bogus = useQuantity('5 km', { to: 'parsec' as UnitId })
    expect(bogus.parsed.value).toMatchObject({ ok: true, unit: 'km' })
    expect(bogus.converted.value).toBeNull()
    expect(bogus.formatted.value).toBe('')
    expect(bogus.error.value).toBe('unit')

    const huge = useQuantity(`${'9'.repeat(308)} km`, { to: 'mm' })
    expect(huge.parsed.value).toMatchObject({ ok: true, unit: 'km' })
    expect(huge.converted.value).toBeNull()
    expect(huge.formatted.value).toBe('')
    expect(huge.error.value).toBe('range')
  })

  it('follows reactive to, locale and unitDisplay', () => {
    const to = ref<UnitId>('mi')
    const locale = ref<string | undefined>('en')
    const unitDisplay = ref<'short' | 'long' | undefined>(undefined)
    const { converted, formatted } = useQuantity(() => '5 km', { to, locale: () => locale.value, unitDisplay })
    expect(formatted.value).toBe(`${LRI}3.107 mi${PDI}`)

    unitDisplay.value = 'long'
    expect(formatted.value).toBe(`${LRI}3.107 miles${PDI}`)

    locale.value = 'ar'
    expect(formatted.value).toBe(`${RLI}٣٫١٠٧ ميل${PDI}`)

    to.value = 'm'
    expect(converted.value).toBe(5000)
    expect(formatted.value).toBe(`${RLI}٥٬٠٠٠ متر${PDI}`)

    to.value = 'kg'
    expect(converted.value).toBeNull()
    expect(formatted.value).toBe('')

    locale.value = undefined
    to.value = 'cm'
    expect(formatted.value).toBe(`${LRI}500,000 centimeters${PDI}`)
  })

  it('formats exactly what formatQuantity formats', () => {
    for (const [input, to] of [['2.5 feddan', 'm2'], ['70 F', 'celsius'], ['120 كم/س', 'mph'], ['١٢ دونمًا', 'feddan']] as const) {
      for (const locale of ['ar', 'en', 'ar-EG-u-nu-latn']) {
        const { converted, formatted, error } = useQuantity(input, { to, locale, unitDisplay: 'long' })
        expect(error.value).toBeNull()
        expect(formatted.value).toBe(formatQuantity(converted.value!, to, { locale, unitDisplay: 'long' }))
      }
    }
    expect(useQuantity('2.5 feddan', { to: 'm2', locale: 'ar' }).formatted.value).toBe(`${RLI}١٠٬٥٠٢٫٠٧٥ م²${PDI}`)
    expect(useQuantity('70 F', { to: 'celsius' }).formatted.value).toBe(`${LRI}21.111°C${PDI}`)
  })

  it('never throws for an invalid locale or unitDisplay', () => {
    const broken = useQuantity('5 km', { to: 'mi', locale: 'not a locale' })
    expect(broken.converted.value).toBe(3.10685596119)
    expect(broken.formatted.value).toBe('')
    expect(broken.error.value).toBeNull()
    expect(useQuantity('5 km', { to: 'mi', unitDisplay: 'tiny' as never }).formatted.value).toBe('')
    expect(useQuantity(42 as never, { to: 'mi' }).error.value).toBe('syntax')
  })

  it('returns read-only computed refs', () => {
    const result: UseQuantityReturn = useQuantity('5 km', { to: 'mi' })
    expect(Object.keys(result)).toEqual(['parsed', 'converted', 'formatted', 'error'])
    for (const value of Object.values(result)) {
      expect(isRef(value)).toBe(true)
      expect(isReadonly(value)).toBe(true)
    }
  })

  it('works outside a component and inside an effect scope', () => {
    const outside = useQuantity('5 km', { to: 'm' })
    expect(outside.formatted.value).toBe(`${LRI}5,000 m${PDI}`)

    const scope = effectScope()
    const inside = scope.run(() => useQuantity('5 km', { to: 'm', locale: 'ar' }))!
    expect(inside.formatted.value).toBe(`${RLI}٥٬٠٠٠ متر${PDI}`)
    scope.stop()
  })

  it('takes its locale from createRtl() and from the nearest RtlProvider', async () => {
    const rtl = createRtl({ syncDocument: false, locales: ['en', 'ar-EG'], defaultLocale: 'en' })
    let root: UseQuantityReturn | undefined
    let scoped: UseQuantityReturn | undefined
    let explicit: UseQuantityReturn | undefined
    const Probe = defineComponent({
      setup() {
        scoped = useQuantity('5 km', { to: 'mi' })
        explicit = useQuantity('5 km', { to: 'mi', locale: 'en' })
        return () => h('output', scoped!.formatted.value)
      },
    })
    const wrapper = mount(defineComponent({
      setup() {
        root = useQuantity('5 km', { to: 'mi' })
        return () => h('div', [h('output', root!.formatted.value), h(RtlProvider, { locale: 'ar' }, () => h(Probe))])
      },
    }), { global: { plugins: [rtl] } })

    try {
      expect(root!.formatted.value).toBe(`${LRI}3.107 mi${PDI}`)
      expect(scoped!.formatted.value).toBe(`${RLI}٣٫١٠٧ ميل${PDI}`)
      expect(explicit!.formatted.value).toBe(`${LRI}3.107 mi${PDI}`)
      expect(wrapper.findAll('output').map(node => node.text())).toEqual([`${LRI}3.107 mi${PDI}`, `${RLI}٣٫١٠٧ ميل${PDI}`])

      rtl.setLocale('ar-EG')
      await nextTick()
      expect(root!.formatted.value).toBe(`${RLI}٣٫١٠٧ ميل${PDI}`)
      expect(wrapper.findAll('output')[0]!.text()).toBe(`${RLI}٣٫١٠٧ ميل${PDI}`)
    }
    finally {
      wrapper.unmount()
      rtl.dispose()
    }
  })

  it('updates a rendered field as the user types', async () => {
    const Field = defineComponent({
      setup() {
        const text = ref('')
        const { formatted, error } = useQuantity(text, { to: 'feddan', locale: 'ar-EG', unitDisplay: 'long' })
        return () => h('label', [
          h('input', { value: text.value, onInput: (event: Event) => { text.value = (event.target as HTMLInputElement).value } }),
          h('output', { 'data-error': error.value ?? '' }, formatted.value),
        ])
      },
    })
    const wrapper = mount(Field)
    const output = wrapper.find('output')
    expect(output.attributes('data-error')).toBe('empty')

    await wrapper.find('input').setValue('٢ هكتار')
    expect(output.text()).toBe(`${RLI}٤٫٧٦١ فدان${PDI}`)
    expect(output.attributes('data-error')).toBe('')

    await wrapper.find('input').setValue('4200.83 م²')
    expect(output.text()).toBe(`${RLI}فدان${PDI}`)

    await wrapper.find('input').setValue('٢ كجم')
    expect(output.text()).toBe('')
    expect(output.attributes('data-error')).toBe('unit')
    wrapper.unmount()
  })
})
