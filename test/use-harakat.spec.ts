import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { UseHarakatOptions } from '../src'
import { useHarakat } from '../src'

describe('useHarakat', () => {
  it('exposes reactive stripped, normalized, coverage and issues computed refs', () => {
    const text = ref('مُحَمِ\u0651دٌ 5\u064E')
    const { stripped, normalized, coverage, issues } = useHarakat(text)

    expect(stripped.value).toBe('محمد 5')
    expect(normalized.value).toBe('مُحَم\u0651\u0650دٌ 5')
    expect(coverage.value).toBe(1)
    expect(issues.value).toEqual([
      { code: 'order', start: 5, end: 7 },
      { code: 'mark-on-non-letter', start: 11, end: 12 },
    ])

    text.value = 'محمد'
    expect(stripped.value).toBe('محمد')
    expect(normalized.value).toBe('محمد')
    expect(coverage.value).toBe(0)
    expect(issues.value).toEqual([])
  })

  it('accepts a getter, plain string or nullish source and reactive options', () => {
    const raw = ref('مُـحَمِ\u0651د قَالَ\u06D6')
    const options = ref<UseHarakatOptions>({
      keep: ['\u0651'],
      tatweel: false,
      quranic: false,
      order: 'shadda-first',
    })
    const state = useHarakat(() => raw.value, options)

    expect(state.stripped.value).toBe('مـحمّد قال\u06D6')
    expect(state.normalized.value).toBe('مُـحَم\u0651\u0650د قَالَ\u06D6')

    options.value = {
      tatweel: true,
      quranic: true,
      order: 'vowel-first',
    }
    expect(state.stripped.value).toBe('محمد قال')
    expect(state.normalized.value).toBe('مُـحَم\u0650\u0651د قَالَ\u06D6')

    const nullish = useHarakat(null)
    expect(nullish.stripped.value).toBe('')
    expect(nullish.normalized.value).toBe('')
    expect(nullish.coverage.value).toBe(0)
    expect(nullish.issues.value).toEqual([])
  })
})
