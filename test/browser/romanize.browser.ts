/**
 * Real-Chromium proof for romanizeArabic: NFKC folding of presentation
 * forms, NFC composition of hamza and madda, and the Unicode property
 * escapes resolve the same way as in Node, and a passport-name form fills
 * its Latin field while the Arabic field is typed into.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { romanizeArabic, useRomanize } from '../../src'
import type { RomanizeScheme } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('romanizeArabic in real Chromium', () => {
  it('writes names in both schemes the same way as in Node', () => {
    expect(romanizeArabic('عبد العزيز', { scheme: 'icao' })).toBe('EBD ALEZYZ')
    expect(romanizeArabic('عبد العزيز')).toBe('Abd al-Aziz')
    expect(romanizeArabic('مروان')).toBe('Marwan')
    expect(romanizeArabic('سلوى', { scheme: 'icao' })).toBe('SLWXAY')
    expect(romanizeArabic('مُحَمَّد', { scheme: 'icao' })).toBe('MXHMMD')
    expect(romanizeArabic('مُحَمَّد')).toBe('Muhammad')
    expect(romanizeArabic('فاطمة الزهراء', { scheme: 'icao' })).toBe('FAXTTMXAH ALZHRAXE')
  })

  it('folds presentation forms and composes decomposed hamza and madda', () => {
    expect(romanizeArabic('\uFDF2', { scheme: 'icao' })).toBe('ALLH')
    expect(romanizeArabic('\uFEFB')).toBe('La')
    expect(romanizeArabic('\uFEE3\uFEA4\uFEE4\uFEAA')).toBe('Muhammad')
    expect(romanizeArabic('ا\u0654حمد', { scheme: 'icao' })).toBe('XAEXHMD')
    expect(romanizeArabic('ا\u0653منة', { scheme: 'icao' })).toBe('XAAMNXAH')
  })

  it('passes Latin text through and writes Arabic digits and punctuation in ASCII', () => {
    expect(romanizeArabic('Ali علي ٢٠٢٤، Dr. الرازي')).toBe('Ali Ali 2024, Dr. al-Razi')
    expect(romanizeArabic('')).toBe('')
  })
})

describe('the passport-name form in real Chromium', () => {
  afterEach(() => {
    removeHosts()
  })

  it('fills the Latin field while the Arabic name is typed and the scheme switches', async () => {
    const PassportForm = defineComponent({
      setup() {
        const name = ref('')
        const scheme = ref<RomanizeScheme>('icao')
        const latin = useRomanize(name, () => ({ scheme: scheme.value }))
        return () => h('form', [
          h('input', {
            class: 'arabic',
            dir: 'rtl',
            lang: 'ar',
            value: name.value,
            onInput: (event: Event) => { name.value = (event.target as HTMLInputElement).value },
          }),
          h('select', {
            class: 'scheme',
            value: scheme.value,
            onChange: (event: Event) => { scheme.value = (event.target as HTMLSelectElement).value as RomanizeScheme },
          }, [h('option', { value: 'icao' }, 'ICAO'), h('option', { value: 'simple' }, 'Simple')]),
          h('input', { class: 'latin', dir: 'ltr', readonly: true, value: latin.value }),
        ])
      },
    })
    const wrapper = mount(PassportForm, { attachTo: attachHost(document.createElement('div')) })
    const arabic = wrapper.get('.arabic').element as HTMLInputElement
    const select = wrapper.get('.scheme').element as HTMLSelectElement
    const latin = (): string => (wrapper.get('.latin').element as HTMLInputElement).value
    const type = async (value: string): Promise<void> => {
      arabic.value = value
      arabic.dispatchEvent(new Event('input', { bubbles: true }))
      await nextTick()
    }

    expect(latin()).toBe('')
    await type('عبد')
    expect(latin()).toBe('EBD')
    await type('عبد العزيز')
    expect(latin()).toBe('EBD ALEZYZ')
    await type('عبد العزيز بن فهد')
    expect(latin()).toBe('EBD ALEZYZ BN FHD')

    select.value = 'simple'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await nextTick()
    expect(latin()).toBe('Abd al-Aziz bin Fahad')

    await type('')
    expect(latin()).toBe('')
    expect(document.body.contains(arabic)).toBe(true)
    wrapper.unmount()
  })
})
