import { describe, expect, it, vi } from 'vitest'
import { reactive, ref } from 'vue'
import { alphabetLetters, getInitial, groupByInitial, sortByLocale, useAlphabetIndex } from '../src'

const hijai = 'ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي'.split(' ')
const abjadi = 'أبجد هوز حطي كلمن سعفص قرشت ثخذ ضظغ'.replaceAll(' ', '').replace('أ', 'ا').split('')
const latinAndOther = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#']

describe('Arabic alphabet orders', () => {
  it.each([
    ['hijai', hijai],
    ['abjadi', abjadi],
  ] as const)('puts every letter in its %s position', (order, expected) => {
    expect(alphabetLetters(order)).toEqual([...expected, ...latinAndOther])
    const items = [...expected].reverse().map(letter => `${letter}اب`)
    expect(groupByInitial(items, { order }).map(({ letter }) => letter)).toEqual(expected)
  })

  it('defaults to hijai and returns a new jump bar each time', () => {
    alphabetLetters().reverse()
    expect(alphabetLetters()).toEqual([...hijai, ...latinAndOther])
  })
})

describe('getInitial', () => {
  it.each([
    ['ا', 'ا'], ['آ', 'ا'], ['أ', 'ا'], ['إ', 'ا'], ['ٱ', 'ا'], ['ٲ', 'ا'], ['ٳ', 'ا'], ['ٵ', 'ا'], ['ء', 'ا'],
    ['ؤ', 'و'], ['ئ', 'ي'], ['ا\u0653', 'ا'], ['ا\u0654', 'ا'], ['ا\u0655', 'ا'], ['و\u0654', 'و'], ['ي\u0654', 'ي'],
    ['ى', 'ي'], ['ة', 'ه'], ['ﻷ', 'ل'],
  ])('folds %s to %s', (form, base) => {
    expect(getInitial(`${form}سم`)).toBe(base)
  })

  it('ignores tashkeel, tatweel and leading whitespace', () => {
    expect(getInitial(' \tَـمُـحَـمَّدٌ')).toBe('م')
    expect(getInitial('ٰـــ')).toBe('#')
  })

  it.each([
    ['الشَّمْس', 'ش'], ['النَّجّار', 'ن'], ['ٱلرَّحْمَة', 'ر'], ['الْقَمَر', 'ق'], ['اَلـْبَحْر', 'ب'], ['الأمل', 'ا'],
  ])('optionally skips the article in %s', (text, withoutArticle) => {
    expect(getInitial(text)).toBe('ا')
    expect(getInitial(text, { stripArticle: false })).toBe('ا')
    expect(getInitial(text, { stripArticle: true })).toBe(withoutArticle)
  })

  it.each(['ال', 'ال أحمد', 'ال123', 'الPDF', 'آل سعود', 'إلهام'])('does not strip unrelated prefixes in %s', (text) => {
    expect(getInitial(text, { stripArticle: true })).toBe('ا')
  })

  it.each(['', '  ', '9 من المنتجات', '٩ منتجات', '۹ کالا', '🔎 البحث', 'שלום'])('places %j in #', (text) => {
    expect(getInitial(text)).toBe('#')
  })

  it.each([['zen', 'Z'], ['Élodie', 'E'], ['aisha', 'A']])('uppercases the Latin initial of %s', (text, letter) => {
    expect(getInitial(text)).toBe(letter)
  })
})

describe('groupByInitial', () => {
  it('groups Arabic first, then Latin, then ASCII, Arabic-Indic and Persian digits', () => {
    expect(groupByInitial(['Zain', '١٠ أرقام', 'سارة', 'Ali', '۳ أرقام', 'أحمد', '2 أرقام'], { locale: 'ar' })).toEqual([
      { letter: 'ا', items: ['أحمد'] },
      { letter: 'س', items: ['سارة'] },
      { letter: 'A', items: ['Ali'] },
      { letter: 'Z', items: ['Zain'] },
      { letter: '#', items: ['2 أرقام', '۳ أرقام', '١٠ أرقام'] },
    ])
    expect(groupByInitial([])).toEqual([])
  })

  it('uses original labels for stable locale sorting, and does not mutate the items', () => {
    const items = Object.freeze([
      { name: 'الصَّف ١٠' }, { name: 'الصـف 2' }, { name: 'الصَّف ٢' }, { name: 'الصَّف ١' },
    ])
    const key = vi.fn((entry: { name: string }) => entry.name)
    const options = { key, locale: ['ar'] }
    const section = groupByInitial(items, { ...options, stripArticle: true })[0]!
    expect(key).toHaveBeenCalledTimes(items.length)
    const { letter, items: sorted } = section
    expect(letter).toBe('ص')
    expect(sorted).toEqual(sortByLocale(items, options))
    expect(sorted).toEqual([items[3], items[1], items[2], items[0]])
    expect(sorted[1]).toBe(items[1])
  })

  it('honors the locale without changing the jump-bar letter order', () => {
    expect(groupByInitial(['Örjan', 'Oscar'], { locale: 'sv' })).toEqual([{ letter: 'O', items: ['Oscar', 'Örjan'] }])
    expect(groupByInitial(['Örjan', 'Oscar'], { locale: 'en' })).toEqual([{ letter: 'O', items: ['Örjan', 'Oscar'] }])
  })

  it.each([
    { locale: ['not_a_locale!', 'sv_SE'] },
    { locale: ['sv-invalid!'] },
  ])('keeps Swedish collation with locale preferences $locale', ({ locale }) => {
    expect(groupByInitial(['Örjan', 'Oscar'], { locale })).toEqual([{ letter: 'O', items: ['Oscar', 'Örjan'] }])
  })

  it('sorts truly empty labels first and keeps the order of equivalent numeric keys', () => {
    const labels = ['ـ', '١2', '', '۱۲', '2', '1٢']
    expect(groupByInitial(labels, { locale: 'ar' })).toEqual([{ letter: '#', items: ['', 'ـ', '2', '١2', '۱۲', '1٢'] }])
  })
})

describe('useAlphabetIndex', () => {
  it('reactively updates computed sections and the complete jump bar', () => {
    const contacts = ref<{ name: string }[]>([])
    const options = reactive({ key: (contact: { name: string }) => contact.name, stripArticle: false })
    const { sections, letters } = useAlphabetIndex(() => contacts.value, options)
    const enabled = () => letters.value.filter(letter => letter.enabled).map(letter => letter.letter)
    expect(sections.value).toEqual([])
    expect(letters.value.map(({ letter }) => letter)).toEqual(alphabetLetters())
    expect(enabled()).toEqual([])

    contacts.value.push({ name: 'الشَّمري' })
    expect(enabled()).toEqual(['ا'])
    options.stripArticle = true
    expect(enabled()).toEqual(['ش'])
    expect(sections.value).toEqual([{ letter: 'ش', items: contacts.value }])

    contacts.value[0]!.name = 'Ahmed'
    expect(enabled()).toEqual(['A'])
    contacts.value = [{ name: '١٢٣ للمساندة' }]
    expect(enabled()).toEqual(['#'])
  })

  it('does not throw when jumping to an enabled letter without sectionElement', () => {
    const { letters, scrollTo } = useAlphabetIndex(['أحمد'])
    expect(letters.value[0]).toEqual({ letter: 'ا', enabled: true })
    expect(() => scrollTo('ا')).not.toThrow()
  })

  it('does not look up section elements during setup or when reading computed values', () => {
    const sectionElement = vi.fn(() => null)
    const { letters, scrollTo } = useAlphabetIndex(['أحمد'], { sectionElement })
    expect(letters.value[0]).toEqual({ letter: 'ا', enabled: true })
    expect(sectionElement).not.toHaveBeenCalled()
    expect(() => scrollTo('ا')).not.toThrow()
    expect(sectionElement).toHaveBeenCalledOnce()
  })
})
