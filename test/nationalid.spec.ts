import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import {
  LRI,
  PDI,
  formatNationalId,
  normalizeNationalId,
  parseNationalId,
  useNationalId,
  validateNationalId,
} from '../src'
import type { NationalIdCountry, NationalIdInvalidReason } from '../src'

// Synthetic test helpers built strictly from the documented algorithms
// (never real people's numbers).
function luhnCheckDigit(prefix: string): string {
  let sum = 0
  for (let i = prefix.length - 1, double = true; i >= 0; i--, double = !double) {
    let n = prefix.charCodeAt(i) - 48
    if (double) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
  }
  return String((10 - (sum % 10)) % 10)
}

function makeSaId(first9: string): string {
  return first9 + luhnCheckDigit(first9)
}

function makeAeId(first14: string): string {
  return first14 + luhnCheckDigit(first14)
}

function makeKwId(first11: string): string {
  const weights = [2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]
  let sum = 0
  for (let i = 0; i < 11; i++) sum += (first11.charCodeAt(i) - 48) * weights[i]!
  const check = 11 - (sum % 11)
  if (check < 1 || check > 9) throw new Error(`Prefix ${first11} has no single-digit KW check digit (${check})`)
  return first11 + String(check)
}

describe('normalizeNationalId', () => {
  it('strips spaces, dashes, and bidi controls and converts Arabic-Indic and Persian digits', () => {
    expect(normalizeNationalId('١٠٠٠ ٠٠٠ ٠٠٨', 'SA')).toBe('1000000008')
    expect(normalizeNationalId('۷۸۴-۱۹۹۰-۰۰۰۰۰۰۰-۲', 'AE')).toBe('784199000000002')
    expect(normalizeNationalId(`${LRI}٢ ٩٠٠١١٥-٠١\u00A0٠٠٠١٠${PDI}`, 'EG')).toBe('29001150100010')
    expect(normalizeNationalId('2—900115–0000−9', 'KW')).toBe('290011500009')
  })

  it('preserves non-digit characters so validation can report characters', () => {
    expect(normalizeNationalId('1000-abc-008', 'SA')).toBe('1000abc008')
  })

  it('handles non-string runtime inputs safely', () => {
    expect(normalizeNationalId(null as unknown as string, 'SA')).toBe('')
    expect(normalizeNationalId(undefined as unknown as string, 'AE')).toBe('')
  })
})

describe('validateNationalId and parseNationalId — SA', () => {
  const validCitizen = makeSaId('100000000') // 1000000008
  const validCitizen2 = makeSaId('123456789') // 1234567897
  const validResident = makeSaId('200000000') // 2000000006

  it('accepts valid Saudi citizen and resident Iqama IDs', () => {
    expect(validateNationalId(validCitizen, 'SA')).toEqual({ valid: true, normalized: '1000000008' })
    expect(parseNationalId(validCitizen, 'SA')).toEqual({ country: 'SA', holderType: 'citizen' })

    expect(validateNationalId(validCitizen2, 'SA')).toEqual({ valid: true, normalized: '1234567897' })
    expect(parseNationalId(validCitizen2, 'SA')).toEqual({ country: 'SA', holderType: 'citizen' })

    expect(validateNationalId(validResident, 'SA')).toEqual({ valid: true, normalized: '2000000006' })
    expect(parseNationalId(validResident, 'SA')).toEqual({ country: 'SA', holderType: 'resident' })
  })

  it('accepts Arabic-Indic and grouped input', () => {
    expect(validateNationalId('١٠٠٠ ٠٠٠ ٠٠٨', 'SA')).toEqual({ valid: true, normalized: '1000000008' })
    expect(validateNationalId('۲۰۰۰-۰۰۰-۰۰۶', 'SA')).toEqual({ valid: true, normalized: '2000000006' })
  })

  it('rejects wrong prefix, length, characters, and checksum', () => {
    expect(validateNationalId(makeSaId('300000000'), 'SA')).toEqual({
      valid: false,
      normalized: '3000000004',
      reason: 'prefix',
    })
    expect(validateNationalId('0000000000', 'SA')).toEqual({
      valid: false,
      normalized: '0000000000',
      reason: 'prefix',
    })
    expect(validateNationalId('1000000009', 'SA')).toEqual({
      valid: false,
      normalized: '1000000009',
      reason: 'checksum',
    })
    expect(validateNationalId('100000000', 'SA')).toEqual({
      valid: false,
      normalized: '100000000',
      reason: 'length',
    })
    expect(validateNationalId('', 'SA')).toEqual({
      valid: false,
      normalized: '',
      reason: 'length',
    })
    expect(validateNationalId('100000000A', 'SA')).toEqual({
      valid: false,
      normalized: '100000000A',
      reason: 'characters',
    })
    expect(parseNationalId('1000000009', 'SA')).toBeNull()
  })
})

describe('validateNationalId and parseNationalId — AE', () => {
  const validAe = makeAeId('78419900000000') // 784199000000002
  const validAe2005 = makeAeId('78420050000001') // 784200500000011

  it('accepts valid Emirates IDs and extracts birthYear', () => {
    expect(validateNationalId('784-1990-0000000-2', 'AE')).toEqual({ valid: true, normalized: validAe })
    expect(parseNationalId('784-1990-0000000-2', 'AE')).toEqual({ country: 'AE', birthYear: 1990 })

    expect(validateNationalId('٧٨٤-٢٠٠٥-٠٠٠٠٠٠١-١', 'AE')).toEqual({ valid: true, normalized: validAe2005 })
    expect(parseNationalId('٧٨٤-٢٠٠٥-٠٠٠٠٠٠١-١', 'AE')).toEqual({ country: 'AE', birthYear: 2005 })
  })

  it('rejects wrong prefix, impossible birth year, checksum, length, and characters', () => {
    expect(validateNationalId(makeAeId('78519900000000'), 'AE').reason).toBe('prefix')
    expect(validateNationalId(makeAeId('78418990000000'), 'AE').reason).toBe('date')
    expect(validateNationalId(makeAeId('78421000000000'), 'AE').reason).toBe('date')
    expect(validateNationalId(makeAeId('78400000000000'), 'AE').reason).toBe('date')
    expect(validateNationalId('784-1990-0000000-3', 'AE').reason).toBe('checksum')
    expect(validateNationalId('784-1990-000000-2', 'AE').reason).toBe('length')
    expect(validateNationalId('784-1990-000000X-2', 'AE').reason).toBe('characters')
    expect(parseNationalId('784-1990-0000000-3', 'AE')).toBeNull()
  })
})

describe('validateNationalId and parseNationalId — EG', () => {
  it('accepts valid Egyptian IDs and parses birth date, governorate, and gender', () => {
    expect(validateNationalId('29001150100010', 'EG')).toEqual({ valid: true, normalized: '29001150100010' })
    expect(parseNationalId('29001150100010', 'EG')).toEqual({
      country: 'EG',
      birthDate: '1990-01-15',
      birthYear: 1990,
      governorateCode: '01',
      governorate: 'Cairo',
      gender: 'male',
    })

    expect(parseNationalId('٣ ٠٤٠٥٢٠ ٢١ ٠٠٠٢٩', 'EG')).toEqual({
      country: 'EG',
      birthDate: '2004-05-20',
      birthYear: 2004,
      governorateCode: '21',
      governorate: 'Giza',
      gender: 'female',
    })

    // 2000-02-29 is a real leap day; 88 is official code for outside Egypt.
    expect(parseNationalId('30002298800045', 'EG')).toEqual({
      country: 'EG',
      birthDate: '2000-02-29',
      birthYear: 2000,
      governorateCode: '88',
      governorate: 'Outside Egypt',
      gender: 'female',
    })
  })

  it('accepts exactly the 28 official Egyptian governorate codes and rejects all other 00-99 codes', () => {
    const official: Record<string, string> = {
      '01': 'Cairo', '02': 'Alexandria', '03': 'Port Said', '04': 'Suez',
      '11': 'Damietta', '12': 'Dakahlia', '13': 'Sharqia', '14': 'Qalyubia',
      '15': 'Kafr El Sheikh', '16': 'Gharbia', '17': 'Monufia', '18': 'Beheira', '19': 'Ismailia',
      '21': 'Giza', '22': 'Beni Suef', '23': 'Fayoum', '24': 'Minya', '25': 'Asyut',
      '26': 'Sohag', '27': 'Qena', '28': 'Aswan', '29': 'Luxor',
      '31': 'Red Sea', '32': 'New Valley', '33': 'Matrouh', '34': 'North Sinai', '35': 'South Sinai',
      '88': 'Outside Egypt',
    }
    for (let i = 0; i < 100; i++) {
      const code = String(i).padStart(2, '0')
      const id = `2900115${code}00010`
      if (official[code]) {
        expect(validateNationalId(id, 'EG').valid).toBe(true)
        const info = parseNationalId(id, 'EG')
        expect(info?.governorateCode).toBe(code)
        expect(info?.governorate).toBe(official[code])
      }
      else {
        expect(validateNationalId(id, 'EG').reason).toBe('region')
        expect(parseNationalId(id, 'EG')).toBeNull()
      }
    }
  })

  it('does not verify the undocumented 14th check digit (accepts 0-9)', () => {
    for (let d = 0; d <= 9; d++) {
      expect(validateNationalId(`2900115010001${d}`, 'EG').valid).toBe(true)
    }
  })

  it('rejects impossible calendar dates including Feb 30, month 13, and non-leap Feb 29', () => {
    expect(validateNationalId('29002300100010', 'EG').reason).toBe('date') // Feb 30
    expect(validateNationalId('29013010100010', 'EG').reason).toBe('date') // month 13
    expect(validateNationalId('29000100100010', 'EG').reason).toBe('date') // month 00
    expect(validateNationalId('29001000100010', 'EG').reason).toBe('date') // day 00
    expect(validateNationalId('29004310100010', 'EG').reason).toBe('date') // April 31
    expect(validateNationalId('20002290100010', 'EG').reason).toBe('date') // 1900 not leap
    expect(validateNationalId('29902290100010', 'EG').reason).toBe('date') // 1999 not leap
    expect(validateNationalId('29602290100010', 'EG').valid).toBe(true) // 1996 leap
  })

  it('rejects unknown governorate codes, invalid century prefix, length, and characters', () => {
    for (const badGov of ['00', '05', '10', '20', '30', '36', '87', '89', '99']) {
      expect(validateNationalId(`2900115${badGov}00010`, 'EG').reason).toBe('region')
    }
    expect(validateNationalId('19001150100010', 'EG').reason).toBe('prefix')
    expect(validateNationalId('49001150100010', 'EG').reason).toBe('prefix')
    expect(validateNationalId('2900115010001', 'EG').reason).toBe('length')
    expect(validateNationalId('2900115010001X', 'EG').reason).toBe('characters')
    expect(parseNationalId('29001159900010', 'EG')).toBeNull()
  })
})

describe('validateNationalId and parseNationalId — KW', () => {
  const validKw1990 = makeKwId('29001150000') // 290011500009
  const validKw2000Leap = makeKwId('30002290001') // 300022900012

  it('accepts valid Kuwaiti Civil IDs and extracts birth date', () => {
    expect(validateNationalId(validKw1990, 'KW')).toEqual({ valid: true, normalized: '290011500009' })
    expect(parseNationalId(validKw1990, 'KW')).toEqual({
      country: 'KW',
      birthDate: '1990-01-15',
      birthYear: 1990,
    })

    expect(validateNationalId('٣ ٠٠٠٢٢٩ ٠٠٠١٢', 'KW')).toEqual({ valid: true, normalized: validKw2000Leap })
    expect(parseNationalId('٣ ٠٠٠٢٢٩ ٠٠٠١٢', 'KW')).toEqual({
      country: 'KW',
      birthDate: '2000-02-29',
      birthYear: 2000,
    })
  })

  it('enforces the documented PACI weighted checksum including mod-11 remainders 0 and 1', () => {
    // Flip check digit from 9 to 8
    expect(validateNationalId('290011500008', 'KW').reason).toBe('checksum')

    // Prefix 29001151002 has weighted sum 88 (88 % 11 === 0 => 11 - 0 = 11, impossible single digit).
    for (let d = 0; d <= 9; d++) {
      expect(validateNationalId(`29001151002${d}`, 'KW').reason).toBe('checksum')
    }

    // Prefix 29001150005 has weighted sum 89 (89 % 11 === 1 => 11 - 1 = 10, impossible single digit).
    for (let d = 0; d <= 9; d++) {
      expect(validateNationalId(`29001150005${d}`, 'KW').reason).toBe('checksum')
    }
  })

  it('rejects impossible dates, invalid century prefix, length, and characters', () => {
    expect(validateNationalId('290023000009', 'KW').reason).toBe('date') // Feb 30
    expect(validateNationalId('290130100009', 'KW').reason).toBe('date') // month 13
    expect(validateNationalId('200022900009', 'KW').reason).toBe('date') // 1900 not leap
    expect(validateNationalId('190011500009', 'KW').reason).toBe('prefix')
    expect(validateNationalId('29001150000', 'KW').reason).toBe('length')
    expect(validateNationalId('29001150000a', 'KW').reason).toBe('characters')
    expect(parseNationalId('290011500008', 'KW')).toBeNull()
  })
})

describe('every reason code and unsupported countries', () => {
  it('covers all six stable reason codes', () => {
    const cases: Array<[string, NationalIdCountry, NationalIdInvalidReason]> = [
      ['10000', 'SA', 'length'],
      ['100000000x', 'SA', 'characters'],
      ['1000000009', 'SA', 'checksum'],
      ['29002300100010', 'EG', 'date'],
      ['29001159900010', 'EG', 'region'],
      ['3000000004', 'SA', 'prefix'],
    ]
    const seen = new Set<NationalIdInvalidReason>()
    for (const [value, country, expected] of cases) {
      const result = validateNationalId(value, country)
      expect(result.valid).toBe(false)
      expect(result.reason).toBe(expected)
      seen.add(result.reason!)
    }
    expect(seen).toEqual(new Set(['length', 'characters', 'checksum', 'date', 'region', 'prefix']))
  })

  it('handles unsupported runtime country codes without throwing', () => {
    const badCountry = 'XX' as NationalIdCountry
    expect(validateNationalId('1234567890', badCountry)).toEqual({
      valid: false,
      normalized: '1234567890',
      reason: 'region',
    })
    expect(parseNationalId('1234567890', badCountry)).toBeNull()
    expect(formatNationalId('1234567890', badCountry)).toBe('')
  })
})

describe('formatNationalId', () => {
  it('formats each country with its usual grouping and LRI...PDI isolation by default', () => {
    expect(formatNationalId('1000000008', 'SA')).toBe(`${LRI}1000 000 008${PDI}`)
    expect(formatNationalId('784199000000002', 'AE')).toBe(`${LRI}784-1990-0000000-2${PDI}`)
    expect(formatNationalId('29001150100010', 'EG')).toBe(`${LRI}2 900115 01 00010${PDI}`)
    expect(formatNationalId('290011500009', 'KW')).toBe(`${LRI}2 900115 00009${PDI}`)
  })

  it('normalizes Arabic-Indic digits and handles partial, unisolated, overlong, and empty values', () => {
    expect(formatNationalId('٧٨٤ ١٩٩٠ ٠٠٠٠٠٠٠ ٢', 'AE')).toBe(`${LRI}784-1990-0000000-2${PDI}`)
    expect(formatNationalId('784199000000002', 'AE', { isolate: false })).toBe('784-1990-0000000-2')
    expect(formatNationalId('7841990', 'AE')).toBe(`${LRI}784-1990${PDI}`)
    expect(formatNationalId('100000000899', 'SA', { isolate: false })).toBe('1000 000 008 99')
    expect(formatNationalId('', 'SA')).toBe('')
    expect(formatNationalId('   ---  ', 'AE')).toBe('')
  })
})

describe('useNationalId', () => {
  it('reactively tracks source, country, and options changes', () => {
    const source = ref('١٠٠٠ ٠٠٠ ٠٠')
    const country = ref<NationalIdCountry>('SA')
    const isolate = ref(true)
    const field = useNationalId(source, country, () => ({ isolate: isolate.value }))

    expect(field.valid.value).toBe(false)
    expect(field.normalized.value).toBe('100000000')
    expect(field.formatted.value).toBe(`${LRI}1000 000 00${PDI}`)
    expect(field.info.value).toBeNull()
    expect(field.reason.value).toBe('length')

    // Complete a valid Saudi citizen ID
    source.value = '١٠٠٠ ٠٠٠ ٠٠٨'
    expect(field.valid.value).toBe(true)
    expect(field.normalized.value).toBe('1000000008')
    expect(field.formatted.value).toBe(`${LRI}1000 000 008${PDI}`)
    expect(field.info.value).toEqual({ country: 'SA', holderType: 'citizen' })
    expect(field.reason.value).toBeUndefined()

    // Toggle isolate option
    isolate.value = false
    expect(field.formatted.value).toBe('1000 000 008')

    // Switch country to EG -> 10 digits is wrong length for Egypt
    country.value = 'EG'
    expect(field.valid.value).toBe(false)
    expect(field.reason.value).toBe('length')
    expect(field.info.value).toBeNull()

    // Enter a valid Egyptian ID
    source.value = '٢٩٠٠١١٥٠١٠٠٠١٠'
    expect(field.valid.value).toBe(true)
    expect(field.normalized.value).toBe('29001150100010')
    expect(field.formatted.value).toBe('2 900115 01 00010')
    expect(field.info.value).toEqual({
      country: 'EG',
      birthDate: '1990-01-15',
      birthYear: 1990,
      governorateCode: '01',
      governorate: 'Cairo',
      gender: 'male',
    })
  })

  it('accepts plain values, getters, and nullish sources', () => {
    const empty = useNationalId(ref<string | null>(null), 'AE')
    expect(empty.valid.value).toBe(false)
    expect(empty.normalized.value).toBe('')
    expect(empty.formatted.value).toBe('')
    expect(empty.reason.value).toBe('length')
    expect(empty.info.value).toBeNull()

    const fromGetter = useNationalId(() => '784-1990-0000000-2', () => 'AE' as const)
    expect(fromGetter.valid.value).toBe(true)
    expect(fromGetter.info.value).toEqual({ country: 'AE', birthYear: 1990 })
  })
})
