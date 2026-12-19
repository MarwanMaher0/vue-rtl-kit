import { describe, expect, it } from 'vitest'
import { comboboxAnnounce, comboboxAria, comboboxFilter, comboboxKeyboard } from '../src/combobox'
import type { ComboboxKeyboardState } from '../src/combobox'
import { FSI, PDI } from '../src/bidi'

const names = ['أَحْمَد', 'إبراهيم', 'خالد', 'فَاطِمَة', 'مُصْطَفَى', '١٢٣ شارع التحرير', '٤٥٦ طريق الملك']

describe('comboboxFilter', () => {
  it('folds Arabic orthography in contains mode (the default)', () => {
    expect(comboboxFilter(names, 'احمد')).toEqual([{ item: 'أَحْمَد', index: 0 }])
    expect(comboboxFilter(names, 'ابراهيم')).toEqual([{ item: 'إبراهيم', index: 1 }])
    expect(comboboxFilter(names, 'فاطمه')).toEqual([{ item: 'فَاطِمَة', index: 3 }])
    expect(comboboxFilter(names, 'مصطفي')).toEqual([{ item: 'مُصْطَفَى', index: 4 }])
    expect(comboboxFilter(names, '123')).toEqual([{ item: '١٢٣ شارع التحرير', index: 5 }])
    expect(comboboxFilter(['Settings', 'Search'], 'set')).toEqual([{ item: 'Settings', index: 0 }])
  })

  it('keeps source order and original indexes', () => {
    const items = ['محمد', 'خالد', 'محمود', 'أحمد']
    expect(comboboxFilter(items, 'م')).toEqual([
      { item: 'محمد', index: 0 },
      { item: 'محمود', index: 2 },
      { item: 'أحمد', index: 3 },
    ])
  })

  it('matches only at the start in prefix mode', () => {
    const items = ['أحمد', 'محمد أحمد', 'خالد']
    expect(comboboxFilter(items, 'احمد', { mode: 'prefix' })).toEqual([{ item: 'أحمد', index: 0 }])
    expect(comboboxFilter(items, 'احمد', { mode: 'contains' })).toEqual([
      { item: 'أحمد', index: 0 },
      { item: 'محمد أحمد', index: 1 },
    ])
    expect(comboboxFilter(['١٢٣ شارع', 'رقم ١٢٣'], '123', { mode: 'prefix' })).toEqual([{ item: '١٢٣ شارع', index: 0 }])
  })

  it('tolerates typos in fuzzy mode but restores source order', () => {
    const items = ['محمود', 'خالد', 'محمد']
    const result = comboboxFilter(items, 'محمود', { mode: 'fuzzy' })
    expect(result.map(r => r.index)).toEqual([0, 2])
    expect(result[0]!.item).toBe('محمود')
    // A single stray letter stays below fuzzyMatch's minimum query length.
    expect(comboboxFilter(items, 'م', { mode: 'fuzzy' })).toEqual([])
    // Digit variants fold before scoring, so Arabic-Indic queries work too.
    expect(comboboxFilter(['١٢٣ شارع', '٩٩٩ طريق'], '123', { mode: 'fuzzy' })).toEqual([{ item: '١٢٣ شارع', index: 0 }])
  })

  it('returns everything up to the limit for an empty query', () => {
    expect(comboboxFilter(names, '')).toEqual(names.map((item, index) => ({ item, index })))
    expect(comboboxFilter(names, null)).toEqual(names.map((item, index) => ({ item, index })))
    expect(comboboxFilter(names, undefined, { limit: 2 })).toEqual([
      { item: 'أَحْمَد', index: 0 },
      { item: 'إبراهيم', index: 1 },
    ])
    const sixty = Array.from({ length: 60 }, (_, i) => `عنصر ${i}`)
    expect(comboboxFilter(sixty, '')).toHaveLength(50)
    expect(comboboxFilter(sixty, '', { limit: 60 })).toHaveLength(60)
  })

  it('treats a diacritics-only query as empty', () => {
    const marks = '\u064B\u064C\u064D\u0652'
    expect(comboboxFilter(names, marks)).toEqual(names.map((item, index) => ({ item, index })))
    expect(comboboxFilter(names, marks, { mode: 'prefix', limit: 1 })).toEqual([{ item: 'أَحْمَد', index: 0 }])
    expect(comboboxFilter(names, marks, { mode: 'fuzzy', limit: 1 })).toEqual([{ item: 'أَحْمَد', index: 0 }])
    expect(comboboxFilter(names, '\u0640\u200F')).toEqual(names.map((item, index) => ({ item, index })))
  })

  it('respects and sanitises the limit in every mode', () => {
    for (const mode of ['contains', 'prefix', 'fuzzy'] as const) {
      expect(comboboxFilter(names, '', { mode, limit: 0 })).toEqual([])
      expect(comboboxFilter(names, '', { mode, limit: -3 })).toEqual([])
      expect(comboboxFilter(names, '', { mode, limit: Number.NaN })).toHaveLength(names.length)
      expect(comboboxFilter(names, '', { mode, limit: 2.9 })).toHaveLength(2)
    }
    expect(comboboxFilter(names, 'ا', { limit: 1 })).toHaveLength(1)
    expect(comboboxFilter(names, 'ا', { mode: 'prefix', limit: 1 })).toHaveLength(1)
    const many = ['محمد', 'محمود', 'محمود', 'محمود']
    expect(comboboxFilter(many, 'محمود', { mode: 'fuzzy', limit: 2 })).toHaveLength(2)
  })

  it('reads labels through getLabel and the default label rules', () => {
    const items = [{ label: 'أَحْمَد' }, { name: 'خالد' }, { text: 'فَاطِمَة' }, { other: 'لا' }]
    expect(comboboxFilter(items, 'احمد')).toEqual([{ item: items[0], index: 0 }])
    expect(comboboxFilter(items, 'خالد')).toEqual([{ item: items[1], index: 1 }])
    expect(comboboxFilter(items, 'فاطمه')).toEqual([{ item: items[2], index: 2 }])
    expect(comboboxFilter(items, '', { limit: 10 })).toHaveLength(4)
    expect(comboboxFilter(items, 'احمد', { getLabel: item => (item as { label?: string }).label ?? '' }))
      .toEqual([{ item: items[0], index: 0 }])
    // A throwing or non-string getLabel skips the item instead of throwing.
    expect(comboboxFilter(items, 'احمد', { getLabel: () => { throw new Error('boom') } })).toEqual([])
    expect(comboboxFilter(items, 'احمد', { getLabel: () => 42 as unknown as string })).toEqual([])
  })

  it('skips null items and never throws on bad input', () => {
    expect(comboboxFilter([null, 'أحمد', undefined, 'خالد'], 'احمد')).toEqual([{ item: 'أحمد', index: 1 }])
    expect(comboboxFilter([null, undefined], '')).toEqual([])
    expect(comboboxFilter(null, 'ا')).toEqual([])
    expect(comboboxFilter(undefined, '')).toEqual([])
    expect(comboboxFilter('not an array' as unknown as string[], '')).toEqual([])
    expect(comboboxFilter([], 'ا')).toEqual([])
    expect(comboboxFilter(names, 42 as unknown as string)).toEqual(names.map((item, index) => ({ item, index })))
  })
})

describe('comboboxKeyboard', () => {
  const base: ComboboxKeyboardState = { open: true, active: null, count: 4 }

  it('ArrowDown opens, then moves with wrap and skips disabled', () => {
    expect(comboboxKeyboard('ArrowDown', { ...base, open: false })).toEqual({ open: true, active: null, commit: false, close: false })
    expect(comboboxKeyboard('ArrowDown', { ...base, open: false, autoSelect: true })).toEqual({ open: true, active: 0, commit: false, close: false })
    expect(comboboxKeyboard('ArrowDown', base)).toEqual({ open: true, active: 0, commit: false, close: false })
    expect(comboboxKeyboard('ArrowDown', { ...base, active: 0 })).toEqual({ open: true, active: 1, commit: false, close: false })
    expect(comboboxKeyboard('ArrowDown', { ...base, active: 3 })).toEqual({ open: true, active: 0, commit: false, close: false })
    expect(comboboxKeyboard('ArrowDown', { ...base, active: 0, disabled: [1, 2] })).toEqual({ open: true, active: 3, commit: false, close: false })
    expect(comboboxKeyboard('ArrowDown', { ...base, active: 3, disabled: [0] })).toEqual({ open: true, active: 1, commit: false, close: false })
  })

  it('ArrowUp opens, then moves upward with wrap and skips disabled', () => {
    expect(comboboxKeyboard('ArrowUp', { ...base, open: false })).toEqual({ open: true, active: null, commit: false, close: false })
    expect(comboboxKeyboard('ArrowUp', { ...base, open: false, autoSelect: true })).toEqual({ open: true, active: 3, commit: false, close: false })
    expect(comboboxKeyboard('ArrowUp', base)).toEqual({ open: true, active: 3, commit: false, close: false })
    expect(comboboxKeyboard('ArrowUp', { ...base, active: 0 })).toEqual({ open: true, active: 3, commit: false, close: false })
    expect(comboboxKeyboard('ArrowUp', { ...base, active: 2, disabled: [1] })).toEqual({ open: true, active: 0, commit: false, close: false })
  })

  it('Alt+ArrowDown opens without moving', () => {
    expect(comboboxKeyboard('Alt+ArrowDown', { ...base, open: false, active: null })).toEqual({ open: true, active: null, commit: false, close: false })
    expect(comboboxKeyboard('Alt+ArrowDown', { ...base, open: false, autoSelect: true, disabled: [0] })).toEqual({ open: true, active: 1, commit: false, close: false })
    expect(comboboxKeyboard('Alt+ArrowDown', { ...base, active: 2 })).toEqual({ open: true, active: 2, commit: false, close: false })
  })

  it('Home and End jump to the enabled edges only while open', () => {
    expect(comboboxKeyboard('Home', { ...base, active: 2, disabled: [0] })).toEqual({ open: true, active: 1, commit: false, close: false })
    expect(comboboxKeyboard('End', { ...base, active: 0, disabled: [3] })).toEqual({ open: true, active: 2, commit: false, close: false })
    expect(comboboxKeyboard('Home', { ...base, open: false, active: 2 })).toEqual({ open: false, active: 2, commit: false, close: false })
    expect(comboboxKeyboard('End', { ...base, open: false })).toEqual({ open: false, active: null, commit: false, close: false })
  })

  it('Enter commits only when open with an enabled active option', () => {
    expect(comboboxKeyboard('Enter', { ...base, active: 1 })).toEqual({ open: false, active: 1, commit: true, close: true })
    expect(comboboxKeyboard('Enter', base)).toEqual({ open: true, active: null, commit: false, close: false })
    expect(comboboxKeyboard('Enter', { ...base, open: false, active: 1 })).toEqual({ open: false, active: 1, commit: false, close: false })
    expect(comboboxKeyboard('Enter', { ...base, active: 1, disabled: [1] })).toEqual({ open: true, active: 1, commit: false, close: false })
    expect(comboboxKeyboard('Enter', { ...base, active: 9 })).toEqual({ open: true, active: 9, commit: false, close: false })
  })

  it('Escape closes first, then clears the active option', () => {
    expect(comboboxKeyboard('Escape', { ...base, active: 2 })).toEqual({ open: false, active: 2, commit: false, close: true })
    expect(comboboxKeyboard('Escape', { ...base, open: false, active: 2 })).toEqual({ open: false, active: null, commit: false, close: true })
    expect(comboboxKeyboard('Escape', { ...base, open: false })).toEqual({ open: false, active: null, commit: false, close: false })
  })

  it('never intercepts ArrowLeft or ArrowRight in any state', () => {
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      for (const open of [true, false]) {
        for (const active of [null, 0, 2]) {
          const state = { ...base, open, active }
          expect(comboboxKeyboard(key, state)).toEqual({ open, active, commit: false, close: false })
        }
      }
    }
  })

  it('handles nothing while composing', () => {
    for (const key of ['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Home', 'End', 'Alt+ArrowDown']) {
      expect(comboboxKeyboard(key, { ...base, active: 1, composing: true })).toEqual({ open: true, active: 1, commit: false, close: false })
    }
  })

  it('stays safe with an empty list, all-disabled options and stale indexes', () => {
    expect(comboboxKeyboard('ArrowDown', { open: false, active: null, count: 0 })).toEqual({ open: true, active: null, commit: false, close: false })
    expect(comboboxKeyboard('ArrowDown', { open: true, active: null, count: 0 })).toEqual({ open: true, active: null, commit: false, close: false })
    expect(comboboxKeyboard('ArrowDown', { ...base, active: 1, disabled: [0, 1, 2, 3] })).toEqual({ open: true, active: 1, commit: false, close: false })
    expect(comboboxKeyboard('Home', { ...base, disabled: [0, 1, 2, 3] })).toEqual({ open: true, active: null, commit: false, close: false })
    // Items changed while open: an out-of-range active index acts as unset.
    expect(comboboxKeyboard('ArrowDown', { ...base, active: 9 })).toEqual({ open: true, active: 0, commit: false, close: false })
    expect(comboboxKeyboard('ArrowUp', { ...base, active: -2 })).toEqual({ open: true, active: 3, commit: false, close: false })
    expect(comboboxKeyboard('x', base)).toEqual({ open: true, active: null, commit: false, close: false })
  })
})

describe('comboboxAria', () => {
  it('wires the input, listbox and options together', () => {
    const closed = comboboxAria({ id: 'city', open: false, active: null, label: 'المدينة' })
    expect(closed.inputProps).toEqual({
      'role': 'combobox',
      'aria-expanded': 'false',
      'aria-controls': 'city-listbox',
      'aria-autocomplete': 'list',
      'aria-label': 'المدينة',
    })
    expect(closed.listboxProps).toEqual({ id: 'city-listbox', role: 'listbox', 'aria-label': 'المدينة' })

    const open = comboboxAria({ id: 'city', open: true, active: 2 })
    expect(open.inputProps['aria-expanded']).toBe('true')
    expect(open.inputProps['aria-activedescendant']).toBe('city-option-2')
    expect(open.inputProps['aria-label']).toBeUndefined()
    expect(open.optionProps(2, true)).toEqual({ id: 'city-option-2', role: 'option', 'aria-selected': 'true' })
    expect(open.optionProps(0, false, true)).toEqual({ id: 'city-option-0', role: 'option', 'aria-selected': 'false', 'aria-disabled': 'true' })
  })

  it('omits aria-activedescendant without an active option and marks multiselect listboxes', () => {
    expect(comboboxAria({ id: 'x', open: true, active: null }).inputProps['aria-activedescendant']).toBeUndefined()
    expect(comboboxAria({ id: 'x', open: false, active: 1 }).inputProps['aria-activedescendant']).toBeUndefined()
    expect(comboboxAria({ id: 'x', open: true, active: -1 }).inputProps['aria-activedescendant']).toBeUndefined()
    expect(comboboxAria({ id: 'x', open: true, active: 0, multiple: true }).listboxProps['aria-multiselectable']).toBe('true')
    expect(comboboxAria({ id: 'x', open: true, active: 0 }).listboxProps['aria-multiselectable']).toBeUndefined()
  })
})

describe('comboboxAnnounce', () => {
  it('uses the Arabic singular, dual and plural forms with isolated digits', () => {
    expect(comboboxAnnounce(1, 'ar')).toBe('نتيجة واحدة')
    expect(comboboxAnnounce(2, 'ar')).toBe('نتيجتان')
    expect(comboboxAnnounce(3, 'ar')).toBe(`${FSI}٣${PDI} نتائج`)
    expect(comboboxAnnounce(10, 'ar-EG')).toBe(`${FSI}١٠${PDI} نتائج`)
    expect(comboboxAnnounce(11, 'ar')).toBe(`${FSI}١١${PDI} نتيجة`)
    expect(comboboxAnnounce(100, 'ar')).toBe(`${FSI}١٠٠${PDI} نتيجة`)
    expect(comboboxAnnounce(3, 'ar-u-nu-latn')).toBe(`${FSI}3${PDI} نتائج`)
  })

  it('uses English forms for other locales, a no-results message for zero, and empty text for invalid counts', () => {
    expect(comboboxAnnounce(1, 'en')).toBe(`${FSI}1${PDI} result`)
    expect(comboboxAnnounce(2, 'en')).toBe(`${FSI}2${PDI} results`)
    expect(comboboxAnnounce(11)).toBe(`${FSI}11${PDI} results`)
    expect(comboboxAnnounce(0, 'ar')).toBe('لا توجد نتائج')
    expect(comboboxAnnounce(0, 'ar-EG')).toBe('لا توجد نتائج')
    expect(comboboxAnnounce(0, 'en')).toBe('No results')
    expect(comboboxAnnounce(0)).toBe('No results')
    expect(comboboxAnnounce(-2, 'ar')).toBe('')
    expect(comboboxAnnounce(Number.NaN, 'ar')).toBe('')
    expect(comboboxAnnounce(Number.POSITIVE_INFINITY)).toBe('')
    expect(comboboxAnnounce(3, '')).toBe(`${FSI}3${PDI} results`)
  })
})

/** Mulberry32: a seeded generator keeps the property test reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩'
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹'

function digitVariant(text: string, digits: string): string {
  return text.replace(/[0-9]/g, d => digits[Number(d)]!)
}

describe('digit-variant property', () => {
  it('Arabic-Indic and Persian digit variants of a query match the same set in every mode', () => {
    const random = mulberry32(20261219)
    const letters = ['احمد', 'فاطمه', 'شارع', 'طريق', 'رقم', 'مدينة', 'خالد', 'مصطفي']
    const items: string[] = []
    for (let i = 0; i < 40; i++) {
      const word = letters[Math.floor(random() * letters.length)]!
      const digits = String(Math.floor(random() * 1000))
      const label = random() < 0.5 ? `${word} ${digits}` : `${digits} ${word}`
      // Store half the labels with Arabic-Indic or Persian digits.
      items.push(random() < 0.5 ? digitVariant(label, random() < 0.5 ? ARABIC_INDIC : PERSIAN) : label)
    }
    const indexes = (query: string, mode: 'contains' | 'prefix' | 'fuzzy'): number[] =>
      comboboxFilter(items, query, { mode, limit: 100 }).map(result => result.index)

    for (let trial = 0; trial < 120; trial++) {
      const word = letters[Math.floor(random() * letters.length)]!
      const digits = String(Math.floor(random() * 100))
      const query = random() < 0.5 ? `${word} ${digits}` : digits
      const arabic = digitVariant(query, ARABIC_INDIC)
      const persian = digitVariant(query, PERSIAN)
      for (const mode of ['contains', 'prefix', 'fuzzy'] as const) {
        const western = indexes(query, mode)
        expect({ trial, mode, indexes: indexes(arabic, mode) }).toEqual({ trial, mode, indexes: western })
        expect({ trial, mode, indexes: indexes(persian, mode) }).toEqual({ trial, mode, indexes: western })
      }
    }
  })
})