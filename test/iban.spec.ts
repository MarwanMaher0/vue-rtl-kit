import { describe, expect, it } from 'vitest'
import { LRI, PDI, formatIban, getIbanCountries, normalizeIban, validateIban } from '../src'
import { exampleIbans } from './fixtures/ibans'

const bh = exampleIbans.BH
const groupedBh = 'BH02 CITI 0000 1077 1816 11'
const validBh = { valid: true, iban: bh, country: 'BH' }

describe.each(Object.entries(exampleIbans))('%s IBAN', (country, iban) => {
  it('validates the published example', () => {
    const result = validateIban(iban)
    expect(result).toEqual({ valid: true, country, iban })
    expect(result).not.toHaveProperty('reason')
  })

  it('rejects a single corrupted check digit without losing the country', () => {
    const changedDigit = (Number(iban[3]) + 1) % 10
    const corrupt = iban.slice(0, 3) + changedDigit + iban.slice(4)
    expect(validateIban(corrupt)).toEqual({ valid: false, iban: '', country, reason: 'checksum' })
  })

  it('rejects a missing or extra account digit as length, not checksum', () => {
    for (const wrongLength of [iban.slice(0, -1), iban + '0']) {
      expect(validateIban(wrongLength)).toEqual({ valid: false, iban: '', country, reason: 'length' })
    }
  })
})

describe('IBAN input', () => {
  it('lists the supported fixture countries', () => {
    expect(getIbanCountries()).toEqual(expect.arrayContaining(Object.keys(exampleIbans)))
  })

  it.each([
    ['lowercase and Arabic-Indic digits', 'bh٠٢citi٠٠٠٠١٠٧٧١٨١٦١١'],
    ['Persian digits', 'BH۰۲CITI۰۰۰۰۱۰۷۷۱۸۱۶۱۱'],
    ['mixed-script paste with RLM, NBSP, and dashes', '\u200Fbh۰٢.citi-0000\u00A0١0٧۷\u2013۱۸۱۶\t11'],
    ['previously formatted clipboard text', `\u200E${LRI}${groupedBh}${PDI}`],
    ['bidi controls', '\u061C\u200F\u2067b\u200Eh\u2069\u202E02\u202C\u2066citi\u2069\u206800001077181611\u2069'],
    ['soft hyphen and narrow no-break space', 'BH02\u00ADCITI\u202F00001077181611'],
    ['zero-width space, joiners, and BOM', '\uFEFFbh\u200B02\u200Cciti\u200D0000\u20601077181611'],
  ])('accepts %s', (_label, input) => {
    expect(normalizeIban(input)).toBe(bh)
    expect(validateIban(input)).toEqual(validBh)
  })

  it('normalizes incomplete input without pretending it is valid', () => {
    expect(normalizeIban('b')).toBe('B')
    expect(normalizeIban('bh٠۲ ci')).toBe('BH02CI')
    expect(validateIban('bh٠۲ ci')).toEqual({ valid: false, iban: '', country: 'BH', reason: 'length' })
  })

  it.each(['#', '/', 'ع', 'ß', '😀'])('drops %s for display but rejects it in the raw input', (unexpected) => {
    const input = `${bh.slice(0, 8)}${unexpected}${bh.slice(8)}`
    expect(normalizeIban(input)).toBe(bh)
    expect(validateIban(input)).toEqual({ valid: false, iban: '', country: 'BH', reason: 'chars' })
  })

  // Both would pass a remainder-only check that allowed letters in positions 3–4.
  it.each([
    ['AE', 'AEG00090000000123456789'],
    ['BH', 'BH0BCITI00001077181611'],
  ])('requires numeric check digits for %s', (country, input) => {
    expect(validateIban(input)).toEqual({ valid: false, iban: '', country, reason: 'chars' })
  })

  // These aliases differ by ±97 from the canonical digits. All three would
  // pass a bare remainder === 1 test, despite not being ISO check digits.
  it.each([
    ['00', 'BH97CITI00001077181647'],
    ['01', 'BH98CITI00001077181629'],
    ['99', 'BH02CITI00001077181611'],
  ])('rejects noncanonical check digits %s', (alias, canonical) => {
    expect(validateIban(canonical).valid).toBe(true)
    const input = `BH${alias}${canonical.slice(4)}`
    expect(validateIban(input)).toEqual({ valid: false, iban: '', country: 'BH', reason: 'checksum' })
  })

  it.each(['', '  \t\n', '\u2066- .\u200B\u2069'])('treats allowed decoration alone as empty (%j)', (input) => {
    expect(normalizeIban(input)).toBe('')
    expect(validateIban(input)).toEqual({ valid: false, iban: '', reason: 'empty' })
  })

  it('distinguishes an unexpected character from an empty value', () => {
    expect(validateIban('#')).toEqual({ valid: false, iban: '', reason: 'chars' })
  })

  it('does not expose an unsupported code as a country', () => {
    expect(validateIban('ZZ' + bh.slice(2))).toEqual({ valid: false, iban: '', reason: 'country' })
  })

  it('applies the allowlist to the identified country, including an empty list', () => {
    expect(validateIban(bh.toLowerCase(), { countries: ['SA', 'BH'] })).toEqual(validBh)
    for (const countries of [['AE', 'SA'], []] as const) {
      expect(validateIban(bh, { countries })).toEqual({ valid: false, iban: '', country: 'BH', reason: 'country' })
    }
  })
})

describe('formatIban', () => {
  it('groups from the left with spaces, wraps in LRI/PDI, and round-trips', () => {
    const display = formatIban('bh٠٢ citi 0000-1077.1816-11')
    expect(display).toBe(`${LRI}${groupedBh}${PDI}`)
    expect(validateIban(display)).toEqual(validBh)
    expect(formatIban(display)).toBe(display)
  })

  it('applies separator and isolation options independently', () => {
    expect(formatIban(bh, { isolate: false })).toBe(groupedBh)
    expect(formatIban(bh, { separator: '-' })).toBe(`${LRI}BH02-CITI-0000-1077-1816-11${PDI}`)
    expect(formatIban(bh, { separator: '', isolate: false })).toBe(bh)
  })

  it('formats partial groups as entered, without padding or a trailing separator', () => {
    expect(formatIban('b')).toBe(`${LRI}B${PDI}`)
    expect(formatIban('bh٠٢')).toBe(`${LRI}BH02${PDI}`)
    expect(formatIban('bh٠٢ ci')).toBe(`${LRI}BH02 CI${PDI}`)
    expect(formatIban('bh٠٢ ci', { separator: ' / ', isolate: false })).toBe('BH02 / CI')
  })

  it('does not wrap an empty normalized value', () => {
    expect(formatIban('')).toBe('')
    expect(formatIban('\u200B -')).toBe('')
  })
})
