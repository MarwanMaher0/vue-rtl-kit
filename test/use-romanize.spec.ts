/**
 * useRomanize: the Latin spelling of an Arabic name field as a computed ref.
 *
 * Covers following a ref, a getter, a computed ref and a plain string,
 * reactive options (switching the scheme), values that are not strings,
 * laziness, read-only results, and use inside and outside a component.
 */
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, isReadonly, isRef, nextTick, reactive, ref, watch } from 'vue'
import { romanizeArabic, useRomanize } from '../src'
import type { RomanizeOptions, RomanizeScheme } from '../src'

describe('useRomanize following the source', () => {
  it('follows a ref', () => {
    const name = ref('مروان')
    const latin = useRomanize(name)
    expect(latin.value).toBe('Marwan')

    name.value = 'عبد العزيز'
    expect(latin.value).toBe('Abd al-Aziz')

    name.value = ''
    expect(latin.value).toBe('')
  })

  it('follows a getter and a computed ref', () => {
    const form = reactive({ first: 'سلوى', family: 'الرازي' })
    const fromGetter = useRomanize(() => `${form.first} ${form.family}`)
    const fromComputed = useRomanize(computed(() => form.first), { scheme: 'icao' })
    expect(fromGetter.value).toBe('Salwa al-Razi')
    expect(fromComputed.value).toBe('SLWXAY')

    form.first = 'فاطمة'
    expect(fromGetter.value).toBe('Fatima al-Razi')
    expect(fromComputed.value).toBe('FAXTTMXAH')
  })

  it('accepts a plain string', () => {
    expect(useRomanize('عبد الله').value).toBe('Abdullah')
    expect(useRomanize('عبد الله', { scheme: 'icao' }).value).toBe('EBD ALLH')
  })

  it('gives the same result as romanizeArabic', () => {
    for (const text of ['محمد بن سلمان', 'يوسف ٢٠٢٤', 'Ali علي', '\uFDF2']) {
      for (const scheme of ['simple', 'icao'] as RomanizeScheme[]) {
        expect(useRomanize(text, { scheme }).value).toBe(romanizeArabic(text, { scheme }))
      }
    }
  })

  it('returns an empty string for null, undefined and other values that are not strings', () => {
    const name = ref<string | null | undefined>(null)
    const latin = useRomanize(name)
    expect(latin.value).toBe('')
    name.value = undefined
    expect(latin.value).toBe('')
    name.value = 'علي'
    expect(latin.value).toBe('Ali')
    expect(useRomanize(42 as unknown as string).value).toBe('')
  })
})

describe('useRomanize options', () => {
  it('follows a scheme held in a ref', () => {
    const name = ref('عبد العزيز')
    const options = ref<RomanizeOptions>({ scheme: 'simple' })
    const latin = useRomanize(name, options)
    expect(latin.value).toBe('Abd al-Aziz')

    options.value = { scheme: 'icao' }
    expect(latin.value).toBe('EBD ALEZYZ')

    name.value = 'مروان'
    expect(latin.value).toBe('MRWAN')

    options.value = {}
    expect(latin.value).toBe('Marwan')
  })

  it('follows a scheme behind a getter and a reactive options object', () => {
    const scheme = ref<RomanizeScheme>('icao')
    const fromGetter = useRomanize('سلوى', () => ({ scheme: scheme.value }))
    const options = reactive<RomanizeOptions>({ scheme: 'icao' })
    const fromReactive = useRomanize('سلوى', () => options)
    expect(fromGetter.value).toBe('SLWXAY')
    expect(fromReactive.value).toBe('SLWXAY')

    scheme.value = 'simple'
    options.scheme = 'simple'
    expect(fromGetter.value).toBe('Salwa')
    expect(fromReactive.value).toBe('Salwa')
  })

  it('accepts undefined options in a ref', () => {
    const options = ref<RomanizeOptions | undefined>(undefined)
    const latin = useRomanize('حمزة', options)
    expect(latin.value).toBe('Hamza')
    options.value = { scheme: 'icao' }
    expect(latin.value).toBe('XHMZXAH')
  })
})

describe('useRomanize reactivity', () => {
  it('returns a read-only computed ref', () => {
    const latin = useRomanize('علي')
    expect(isRef(latin)).toBe(true)
    expect(isReadonly(latin)).toBe(true)
  })

  it('is lazy and recomputes only when a dependency changes', async () => {
    const getter = vi.fn(() => 'مروان')
    const latin = useRomanize(getter)
    expect(getter).not.toHaveBeenCalled()
    expect(latin.value).toBe('Marwan')
    expect(latin.value).toBe('Marwan')
    expect(getter).toHaveBeenCalledTimes(1)
  })

  it('triggers watchers when the result changes', async () => {
    const name = ref('علي')
    const scheme = ref<RomanizeScheme>('simple')
    const seen: string[] = []
    const scope = effectScope()
    scope.run(() => {
      const latin = useRomanize(name, () => ({ scheme: scheme.value }))
      watch(latin, value => seen.push(value))
    })
    name.value = 'حسن'
    await nextTick()
    scheme.value = 'icao'
    await nextTick()
    expect(seen).toEqual(['Hasan', 'XHSN'])
    scope.stop()
  })

  it('works inside a component and updates the rendered name', async () => {
    const name = ref('محمد')
    const scheme = ref<RomanizeScheme>('simple')
    const wrapper = mount(defineComponent({
      setup() {
        const latin = useRomanize(name, () => ({ scheme: scheme.value }))
        return () => h('output', latin.value)
      },
    }))
    expect(wrapper.text()).toBe('Muhammad')

    name.value = 'خالد بن الوليد'
    await nextTick()
    expect(wrapper.text()).toBe('Khalid bin al-Walid')

    scheme.value = 'icao'
    await nextTick()
    expect(wrapper.text()).toBe('XKHALD BN ALWLYD')
    wrapper.unmount()
  })

  it('works outside setup() with no component instance', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const latin = useRomanize('يحيى', { scheme: 'icao' })
    expect(latin.value).toBe('YXHYXAY')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})
