import { describe, expect, it } from 'vitest'
import { isReadonly, isRef, ref } from 'vue'
import { LRI, PDI, useIban } from '../src'
import type { UseIbanOptions } from '../src'
import { exampleIbans } from './fixtures/ibans'

describe('useIban', () => {
  it('accepts a plain source and options and returns five read-only computed refs', () => {
    const { normalized, formatted, valid, reason, country } = useIban('bh٠٢ ci', { isolate: false, separator: '-' })
    for (const field of [normalized, formatted, valid, reason, country]) {
      expect(isRef(field)).toBe(true)
      expect(isReadonly(field)).toBe(true)
    }
    expect(normalized.value).toBe('BH02CI')
    expect(formatted.value).toBe('BH02-CI')
    expect(valid.value).toBe(false)
    expect(reason.value).toBe('length')
    expect(country.value).toBe('BH')
  })

  it('validates the raw ref even when normalizing an edit gives exactly the same value', () => {
    const source = ref(exampleIbans.BH.toLowerCase())
    const { normalized, formatted, valid, reason, country } = useIban(source)
    const display = `${LRI}BH02 CITI 0000 1077 1816 11${PDI}`
    expect([normalized.value, formatted.value, valid.value, reason.value, country.value])
      .toEqual([exampleIbans.BH, display, true, undefined, 'BH'])

    source.value += '#'
    expect([normalized.value, formatted.value, valid.value, reason.value, country.value])
      .toEqual([exampleIbans.BH, display, false, 'chars', 'BH'])

    source.value = ''
    expect([normalized.value, formatted.value, valid.value, reason.value, country.value])
      .toEqual(['', '', false, 'empty', undefined])
  })

  it('treats a cleared form model as empty input', () => {
    const source = ref<string | null>(exampleIbans.BH)
    const { formatted, valid, reason } = useIban(source)
    expect(valid.value).toBe(true)
    source.value = null
    expect([formatted.value, valid.value, reason.value]).toEqual(['', false, 'empty'])
  })

  it('reacts to options ref replacement without changing the source', () => {
    const options = ref<UseIbanOptions>({ countries: ['SA'], isolate: false })
    const { formatted, valid, reason, country } = useIban(exampleIbans.BH, options)
    expect([formatted.value, valid.value, reason.value, country.value])
      .toEqual(['BH02 CITI 0000 1077 1816 11', false, 'country', 'BH'])

    options.value = { countries: ['BH'], separator: '-', isolate: true }
    expect([formatted.value, valid.value, reason.value, country.value])
      .toEqual([`${LRI}BH02-CITI-0000-1077-1816-11${PDI}`, true, undefined, 'BH'])
  })

  it('tracks dependencies of both source and options getters', () => {
    const source = ref<string>(exampleIbans.SA)
    const allowBahrain = ref(false)
    const { normalized, valid, reason, country } = useIban(() => source.value, () => ({
      countries: allowBahrain.value ? ['BH'] : ['SA'],
    }))
    expect([normalized.value, valid.value, reason.value, country.value]).toEqual([exampleIbans.SA, true, undefined, 'SA'])
    source.value = exampleIbans.BH
    expect([normalized.value, valid.value, reason.value, country.value]).toEqual([exampleIbans.BH, false, 'country', 'BH'])
    allowBahrain.value = true
    expect([valid.value, reason.value, country.value]).toEqual([true, undefined, 'BH'])
  })
})
