/**
 * parseArabicName, formatArabicName and nameSortKey: the 60-name regional
 * fixture, every particle rule, the normalisation edge cases, the formatted
 * orders and the sort key.
 */
import { describe, expect, it } from 'vitest'
import { formatArabicName, nameSortKey, parseArabicName } from '../src'
import type { ParsedArabicName } from '../src'
import { ARABIC_NAMES } from './fixtures/arabic-names'

const FSI = '\u2068'
const PDI = '\u2069'

function split(full: string, style?: 'auto' | 'gulf' | 'levant' | 'egypt' | 'maghreb') {
  const { given, middle, family, kunya } = parseArabicName(full, { style })
  return { given, middle, family, kunya }
}

describe('the regional fixture', () => {
  it('has 60 names, 15 for each style', () => {
    expect(ARABIC_NAMES).toHaveLength(60)
    for (const style of ['gulf', 'levant', 'egypt', 'maghreb']) {
      expect(ARABIC_NAMES.filter(name => name.style === style), style).toHaveLength(15)
    }
    expect(new Set(ARABIC_NAMES.map(name => name.full)).size).toBe(60)
  })

  for (const name of ARABIC_NAMES) {
    it(`${name.style}: ${name.full}`, () => {
      const expected = { given: name.given, middle: name.middle, family: name.family, kunya: name.kunya ?? '' }
      expect(split(name.full, name.style)).toEqual(expected)
      if (name.auto !== false) expect(split(name.full)).toEqual(expected)
      const parsed = parseArabicName(name.full, { style: name.style })
      expect(parsed.confidence).toBeGreaterThanOrEqual(0.7)
      expect(parsed.confidence).toBeLessThanOrEqual(1)
    })
  }
})

describe('parseArabicName particles', () => {
  it('keeps abd plus a divine name as one given name', () => {
    for (const full of ['عبد الرحمن', 'عبد الله', 'عبدالله', 'Abd al-Rahman', 'Abd Allah', 'Abdul Rahman', 'Abdel Aziz', 'Abd Al Rahman', 'abdur Rahman']) {
      const parsed = parseArabicName(full)
      expect(parsed.given, full).toBe(full)
      expect(parsed.family, full).toBe('')
      expect(parsed.confidence, full).toBe(0.5)
    }
    expect(parseArabicName('عبد الرحمن').particles).toEqual([{ text: 'عبد', kind: 'compound' }])
    expect(parseArabicName('محمد عبد الله').family).toBe('عبد الله')
    // A lone `عبد` is a word, not a compound.
    expect(parseArabicName('عبد').given).toBe('عبد')
  })

  it('links bin, ibn and bint to the next name as nasab, including compounds', () => {
    const parsed = parseArabicName('علي بن أبي طالب')
    expect(parsed.given).toBe('علي')
    expect(parsed.middle).toEqual(['بن أبي طالب'])
    expect(parsed.family).toBe('')
    expect(parsed.particles).toEqual([{ text: 'بن', kind: 'nasab' }, { text: 'أبي', kind: 'kunya' }])
    expect(parseArabicName('Khalid ibn al-Walid').middle).toEqual(['ibn al-Walid'])
    expect(parseArabicName('عائشة ابنة').given).toBe('عائشة')
    expect(parseArabicName('مريم بنت عمران').middle).toEqual(['بنت عمران'])
    expect(parseArabicName('إبراهيم إبن أدهم').middle).toEqual(['إبن أدهم'])
    expect(parseArabicName('سعيد بن عبد الرحمن الشهري')).toMatchObject({
      middle: ['بن عبد الرحمن'],
      particles: [{ text: 'بن', kind: 'nasab' }, { text: 'عبد', kind: 'compound' }],
    })
  })

  it('starts a kunya with abu or umm and makes a trailing one the family name', () => {
    expect(split('أبو أحمد محمد الحربي')).toEqual({ given: 'محمد', middle: [], family: 'الحربي', kunya: 'أبو أحمد' })
    expect(split('Umm Khalid Huda Saleh')).toEqual({ given: 'Huda', middle: [], family: 'Saleh', kunya: 'Umm Khalid' })
    expect(split('ابو عبد الله خالد')).toEqual({ given: 'خالد', middle: [], family: '', kunya: 'ابو عبد الله' })
    expect(split('محمد أبو زيد')).toEqual({ given: 'محمد', middle: [], family: 'أبو زيد', kunya: '' })
    // A lone kunya is the name the person goes by.
    expect(split('أبو بكر')).toEqual({ given: 'أبو بكر', middle: [], family: '', kunya: '' })
    // `بو` is a kunya only in the Gulf and Maghreb styles.
    expect(split('بو خالد راشد', 'gulf').kunya).toBe('بو خالد')
    expect(split('بو خالد راشد').kunya).toBe('')
  })

  it('glues al-, el-, آل and Ait written apart to the next word', () => {
    expect(parseArabicName('Omar al Harbi')).toMatchObject({ family: 'al Harbi', particles: [{ text: 'al', kind: 'prefix' }] })
    expect(parseArabicName('Hassan El Sayed').family).toBe('El Sayed')
    expect(parseArabicName('Hassan El- Sayed').family).toBe('El-Sayed')
    expect(parseArabicName('محمد ال حربي').family).toBe('الحربي')
    expect(parseArabicName('فيصل آل سعود').family).toBe('آل سعود')
    expect(parseArabicName('Lounes Ait Menguellet').family).toBe('Ait Menguellet')
    // The article joined to a word is part of the word, not a particle.
    expect(parseArabicName('فهد الدوسري').particles).toEqual([])
    // A lone `Al` is a name.
    expect(parseArabicName('Al').given).toBe('Al')
  })

  it('reads Maghreb Ben and Ould before the last word as the family name', () => {
    expect(parseArabicName('Mohamed Ben Ali').particles).toEqual([{ text: 'Ben', kind: 'prefix' }])
    expect(split('يوسف بن علي', 'maghreb').family).toBe('بن علي')
    expect(split('يوسف بن علي', 'gulf').family).toBe('')
    expect(split('Sidi Ould Ahmed', 'maghreb').family).toBe('Ould Ahmed')
    expect(split('سيدي ولد أحمد', 'maghreb').family).toBe('ولد أحمد')
    expect(split('سيدي ولد أحمد').family).toBe('أحمد')
    expect(split('Driss Bou Ali', 'maghreb').family).toBe('Bou Ali')
  })
})

describe('parseArabicName normalisation', () => {
  it('returns the empty parse for empty, blank and non-string input', () => {
    const blank: ParsedArabicName = { given: '', middle: [], family: '', particles: [], kunya: '', confidence: 0, parts: [] }
    for (const value of ['', '   ', '\u200F\u200C', '()', '123 ٤٥', null, undefined, 42, {}]) {
      expect(parseArabicName(value as string), String(value)).toEqual(blank)
    }
    expect(parseArabicName('محمد', null as never).given).toBe('محمد')
  })

  it('takes a lone word as the given name only', () => {
    expect(parseArabicName('محمد')).toEqual({
      given: 'محمد', middle: [], family: '', particles: [], kunya: '', confidence: 0.5, parts: ['محمد'],
    })
    expect(parseArabicName('Marwan').given).toBe('Marwan')
  })

  it('collapses extra spaces, drops tatweel, bidi controls and edge ZWNJ, keeps harakat', () => {
    expect(parseArabicName('   محمد \t\n  أحمد   الخطيب  ').parts).toEqual(['محمد', 'أحمد', 'الخطيب'])
    expect(parseArabicName('مـحـمـــد الـعـلـي').parts).toEqual(['محمد', 'العلي'])
    expect(parseArabicName('\u202Bمحمد\u202C \u2067Ali\u2069').parts).toEqual(['محمد', 'Ali'])
    expect(parseArabicName('\u200Cمحمد\u200C رضا\u200C').parts).toEqual(['محمد', 'رضا'])
    // ZWNJ inside a Persian-style word is its spelling and stays.
    expect(parseArabicName('علی\u200Cرضا کریمی').given).toBe('علی\u200Cرضا')
    expect(parseArabicName('عَبْدُ الرَّحْمَنِ الشَّامِيّ')).toMatchObject({ given: 'عَبْدُ الرَّحْمَنِ', family: 'الشَّامِيّ' })
    expect(parseArabicName('مُحَمَّد بِنْ سَلْمَانَ').middle).toEqual(['بِنْ سَلْمَانَ'])
  })

  it('reads Persian ya and kaf in particles and family names', () => {
    expect(parseArabicName('علی بن موسی')).toMatchObject({ given: 'علی', middle: ['بن موسی'] })
    expect(split('ابوالفضل کریمی')).toEqual({ given: 'ابوالفضل', middle: [], family: 'کریمی', kunya: '' })
  })

  it('ignores text in parentheses and brackets, and an unclosed bracket', () => {
    expect(parseArabicName('محمد (أبو علي) الحربي').parts).toEqual(['محمد', 'الحربي'])
    expect(parseArabicName('Sara [nickname] Haddad （x） Saleh').parts).toEqual(['Sara', 'Haddad', 'Saleh'])
    expect(parseArabicName('خالد العتيبي (مدير').parts).toEqual(['خالد', 'العتيبي'])
  })

  it('keeps a hyphenated double family name whole', () => {
    expect(parseArabicName('سارة الأحمد-الحربي').family).toBe('الأحمد-الحربي')
    expect(parseArabicName('سارة الأحمد - الحربي').family).toBe('الأحمد-الحربي')
    expect(parseArabicName('Leila Haddad–Khoury').family).toBe('Haddad-Khoury')
  })

  it('splits names of one to eight words', () => {
    const words = ['محمد', 'أحمد', 'علي', 'حسن', 'محمود', 'سالم', 'خالد', 'العمري']
    for (let count = 1; count <= 8; count++) {
      const parsed = parseArabicName(words.slice(0, count).join(' '))
      expect(parsed.parts).toHaveLength(count)
      expect(parsed.given).toBe('محمد')
      expect(parsed.family).toBe(count === 1 ? '' : words[count - 1])
      expect(parsed.middle).toEqual(words.slice(1, Math.max(1, count - 1)))
    }
    expect(parseArabicName(words.join(' ')).confidence).toBe(0.7)
  })

  it('parses Latin names', () => {
    expect(split('John Ronald Smith')).toEqual({ given: 'John', middle: ['Ronald'], family: 'Smith', kunya: '' })
    expect(split('José García')).toEqual({ given: 'José', middle: [], family: 'García', kunya: '' })
    expect(split("Mary O'Brien")).toEqual({ given: 'Mary', middle: [], family: "O'Brien", kunya: '' })
  })

  it('reports confidence by shape, particles, style and script mix', () => {
    expect(parseArabicName('محمد العلي').confidence).toBe(0.8)
    expect(parseArabicName('محمد أحمد العلي').confidence).toBe(0.9)
    expect(parseArabicName('محمد بن أحمد العلي').confidence).toBe(1)
    expect(parseArabicName('محمد أحمد العلي', { style: 'levant' }).confidence).toBe(0.95)
    expect(parseArabicName('محمد أحمد علي حسن', { style: 'egypt' }).confidence).toBe(0.95)
    expect(parseArabicName('محمد Ali').confidence).toBe(0.6)
  })
})

describe('formatArabicName', () => {
  const saud = parseArabicName('أبو فهد محمد بن سلمان آل سعود')

  it('writes given-family, family-given and full orders', () => {
    expect(formatArabicName(saud)).toBe('محمد بن سلمان آل سعود')
    expect(formatArabicName(saud, { order: 'family-given' })).toBe('آل سعود، محمد بن سلمان')
    expect(formatArabicName(saud, { order: 'full' })).toBe('أبو فهد محمد بن سلمان آل سعود')
    expect(formatArabicName(parseArabicName('John Smith'), { order: 'family-given' })).toBe('Smith, John')
    expect(formatArabicName(parseArabicName('خالد بن الوليد'), { order: 'family-given' })).toBe('خالد بن الوليد')
  })

  it('shortens to given and family, and writes initials', () => {
    expect(formatArabicName(saud, { short: true })).toBe('محمد آل سعود')
    expect(formatArabicName(saud, { order: 'full', short: true })).toBe('محمد آل سعود')
    expect(formatArabicName(saud, { order: 'family-given', short: true })).toBe('آل سعود، محمد')
    expect(formatArabicName(saud, { initials: true })).toBe('م. س. آل سعود')
    expect(formatArabicName(saud, { initials: true, short: true })).toBe('م. آل سعود')
    expect(formatArabicName(parseArabicName('عبد الرحمن خالد العتيبي'), { initials: true })).toBe('ع. خ. العتيبي')
    expect(formatArabicName(parseArabicName('Abd al-Rahman ibn Khalid Al Saud'), { initials: true })).toBe('A. K. Al Saud')
    expect(formatArabicName(parseArabicName('john al-hasan smith'), { initials: true })).toBe('J. H. smith')
    expect(formatArabicName(parseArabicName('الحسن علي'), { initials: true, order: 'family-given' })).toBe('علي، ح.')
  })

  it('isolates the parts only when Arabic and Latin mix', () => {
    const mixed = parseArabicName('محمد Ali الحربي')
    expect(formatArabicName(mixed)).toBe(`${FSI}محمد${PDI} ${FSI}Ali${PDI} ${FSI}الحربي${PDI}`)
    expect(formatArabicName(mixed, { order: 'family-given' })).toBe(`${FSI}الحربي${PDI}، ${FSI}محمد${PDI} ${FSI}Ali${PDI}`)
    expect(formatArabicName(parseArabicName('Sara سعيد'), { order: 'family-given' })).toBe(`${FSI}سعيد${PDI}، ${FSI}Sara${PDI}`)
    expect(formatArabicName(parseArabicName('John Smith'))).not.toMatch(/[\u2066-\u2069]/)
    expect(formatArabicName(saud)).not.toMatch(/[\u2066-\u2069]/)
  })

  it('rebuilds the lone and empty names and never throws', () => {
    expect(formatArabicName(parseArabicName('محمد'), { order: 'family-given' })).toBe('محمد')
    expect(formatArabicName(parseArabicName(''))).toBe('')
    expect(formatArabicName(null as never)).toBe('')
    expect(formatArabicName({ given: 'Ali' } as ParsedArabicName, { order: 'full' })).toBe('Ali')
    expect(formatArabicName(saud, null as never)).toBe('محمد بن سلمان آل سعود')
    const hostile = { get given(): string { throw new Error('x') } } as ParsedArabicName
    expect(formatArabicName(hostile)).toBe('')
    expect(nameSortKey(hostile)).toBe('')
  })
})

describe('nameSortKey', () => {
  const key = (full: string, locale?: string) => nameSortKey(parseArabicName(full), { locale })

  it('is equal for variant spellings', () => {
    const groups = [
      ['أحمد الحربي', 'احمد حربي', 'أَحْمَد الْحَرْبِيّ', 'إحمد الـحـربـي', 'آحمد ال حربي', 'أحمد آل حربي'],
      ['عبدالله الشهري', 'عبد الله الشهري', 'عَبْدُ اللَّه الشِّهْرِي'],
      ['فاطمة علي', 'فاطمه علی'],
      ['مصطفى كامل', 'مصطفی کامل'],
      ['Abdul Rahman Al-Saud', 'Abd al-Rahman al Saud', 'abdelrahman Saud', 'ABDURRAHMAN AL SAUD'],
      ['José García', 'Jose Garcia', 'jose garcia'],
      ['محمد بن سلمان الحربي', 'محمد سلمان الحربي'],
    ]
    for (const group of groups) {
      const keys = new Set(group.map(name => key(name)))
      expect(keys.size, group.join(' / ')).toBe(1)
    }
    expect(key('علی\u200Cرضا کریمی')).toBe(key('عليرضا كريمي'))
  })

  it('sorts by family name, then given name, ignoring the article', () => {
    const names = ['سارة الزهراني', 'أحمد الحربي', 'خالد بدر', 'بدر الحربي', 'محمد', 'عمر آل سعود', 'زياد العتيبي']
    const sorted = [...names].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0))
    expect(sorted).toEqual(['خالد بدر', 'أحمد الحربي', 'بدر الحربي', 'سارة الزهراني', 'عمر آل سعود', 'زياد العتيبي', 'محمد'])
  })

  it('puts Arabic family names first for Arabic locales and last otherwise', () => {
    expect(key('محمد الحربي') < key('John Smith')).toBe(true)
    expect(key('محمد الحربي', 'ar-SA') < key('John Smith', 'ar-SA')).toBe(true)
    expect(key('محمد الحربي', 'en') > key('John Smith', 'en')).toBe(true)
    // Latin names are lower-cased with the locale's rules: Turkish dotless ı.
    expect(key('Ivan Ivanov', 'en')).toBe('0ivanov ivan')
    expect(key('Ivan Ivanov', 'tr')).toBe('0ıvanov ıvan')
    expect(key('محمد', 'not a locale!')).toBe(key('محمد'))
  })

  it('uses middle names as a tiebreak and gives empty for the empty parse', () => {
    expect(key('محمد أحمد الحربي') < key('محمد خالد الحربي')).toBe(true)
    expect(key('')).toBe('')
    expect(nameSortKey(null as never)).toBe('')
  })
})
