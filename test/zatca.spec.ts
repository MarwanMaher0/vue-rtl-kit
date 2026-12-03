import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { reactive, ref } from 'vue'
import {
  LRI,
  PDI,
  checkVatConsistency,
  decodeZatcaQr,
  encodeZatcaQr,
  useZatcaQr,
  validateVatNumber,
} from '../src'
import type { VatNumberInvalidReason, ZatcaInvoice } from '../src'

/**
 * The worked example in ZATCA's QR code guide for phase 1: seller
 * "Bobs Records", VAT number 310122393500003, 2022-04-25T15:30:00Z, total
 * 1000.00, VAT 150.00.
 */
const REFERENCE = 'AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA=='

const VAT_NUMBER = '310122393500003'

const invoice = (overrides: Partial<Record<keyof ZatcaInvoice, unknown>> = {}): ZatcaInvoice => ({
  sellerName: 'Bobs Records',
  vatNumber: VAT_NUMBER,
  timestamp: '2022-04-25T15:30:00Z',
  total: '1000.00',
  vat: '150.00',
  ...overrides,
} as ZatcaInvoice)

interface TlvRecord {
  tag: number
  length: number
  value: Buffer
}

/** An independent reader built on Node's Buffer, so the tests do not check the module against itself. */
function records(payload: string): TlvRecord[] {
  const bytes = Buffer.from(payload, 'base64')
  const found: TlvRecord[] = []
  for (let offset = 0; offset < bytes.length;) {
    const length = bytes[offset + 1]!
    found.push({ tag: bytes[offset]!, length, value: bytes.subarray(offset + 2, offset + 2 + length) })
    offset += 2 + length
  }
  return found
}

/** An independent writer: each item is `[tag, value]` or `[tag, value, statedLength]`. */
function tlv(...items: Array<[tag: number, value: string | number[], length?: number]>): string {
  return Buffer.concat(items.map(([tag, value, length]) => {
    const bytes = typeof value === 'string' ? Buffer.from(value, 'utf8') : Buffer.from(value)
    return Buffer.concat([Buffer.from([tag, length ?? bytes.length]), bytes])
  })).toString('base64')
}

const timestampOf = (timestamp: unknown): string => decodeZatcaQr(encodeZatcaQr(invoice({ timestamp }))).timestamp
const totalOf = (total: unknown): string => decodeZatcaQr(encodeZatcaQr(invoice({ total }))).total

describe('the ZATCA reference payload', () => {
  it('is reproduced character for character by encodeZatcaQr', () => {
    expect(encodeZatcaQr({
      sellerName: 'Bobs Records',
      vatNumber: '310122393500003',
      timestamp: '2022-04-25T15:30:00Z',
      total: 1000,
      vat: 150,
    })).toBe(REFERENCE)
  })

  it('decodes field by field', () => {
    const decoded = decodeZatcaQr(REFERENCE)
    expect(decoded.sellerName).toBe('Bobs Records')
    expect(decoded.vatNumber).toBe('310122393500003')
    expect(decoded.timestamp).toBe('2022-04-25T15:30:00Z')
    expect(decoded.total).toBe('1000.00')
    expect(decoded.vat).toBe('150.00')
    expect(decoded.problems).toEqual([])
    expect(Object.keys(decoded)).toEqual(['sellerName', 'vatNumber', 'timestamp', 'total', 'vat', 'problems'])
  })

  it('holds 70 bytes: tags 1 to 5 in order with the documented lengths', () => {
    expect(Buffer.from(REFERENCE, 'base64')).toHaveLength(70)
    expect(records(REFERENCE).map(record => [record.tag, record.length, record.value.toString('utf8')])).toEqual([
      [1, 12, 'Bobs Records'],
      [2, 15, '310122393500003'],
      [3, 20, '2022-04-25T15:30:00Z'],
      [4, 7, '1000.00'],
      [5, 6, '150.00'],
    ])
  })

  it('has a VAT number in the documented format and amounts that only illustrate the layout', () => {
    const { vatNumber, total, vat } = decodeZatcaQr(REFERENCE)
    expect(validateVatNumber(vatNumber)).toEqual({ valid: true, normalized: '310122393500003' })
    // 1000.00 including 15 percent VAT holds 130.43 of VAT, not 150.00.
    expect(checkVatConsistency(total, vat)).toEqual({ consistent: false, expectedVat: 130.43, difference: 19.57 })
  })
})

describe('encodeZatcaQr and decodeZatcaQr round trips', () => {
  const names: Array<[label: string, name: string, bytes: number]> = [
    ['Latin', 'Bobs Records', 12],
    ['Latin with accents', 'Café Zoé', 10],
    ['Arabic', 'مؤسسة الرياض للتجارة', 38],
    ['Arabic with tashkeel', 'مَتْجَرُ النُّور', 31],
    ['Arabic and Latin', 'شركة ACME المحدودة', 30],
    ['Arabic-Indic digits', 'فرع ٢٤', 11],
    ['an emoji outside the BMP', 'Shop 🛒', 9],
    ['a single letter', 'ع', 2],
  ]

  it.each(names)('writes the UTF-8 byte length for a %s seller name', (_label, name, bytes) => {
    const payload = encodeZatcaQr(invoice({ sellerName: name }))
    const [seller, ...rest] = records(payload)
    expect(Buffer.byteLength(name, 'utf8')).toBe(bytes)
    expect(seller!.tag).toBe(1)
    expect(seller!.length).toBe(bytes)
    expect(seller!.value.toString('utf8')).toBe(name)
    // The records after the name still start where the byte length says they do.
    expect(rest.map(record => record.tag)).toEqual([2, 3, 4, 5])
    expect(decodeZatcaQr(payload)).toEqual({
      sellerName: name,
      vatNumber: VAT_NUMBER,
      timestamp: '2022-04-25T15:30:00Z',
      total: '1000.00',
      vat: '150.00',
      problems: [],
    })
  })

  it('does not write the JavaScript string length for an Arabic name', () => {
    const name = 'مؤسسة الرياض للتجارة'
    expect(name).toHaveLength(20)
    expect(records(encodeZatcaQr(invoice({ sellerName: name })))[0]!.length).toBe(38)
  })

  it('matches a payload built independently for an Arabic receipt', () => {
    const payload = encodeZatcaQr({
      sellerName: 'مؤسسة الرياض للتجارة',
      vatNumber: '٣١٠١٢٢٣٩٣٥٠٠٠٠٣',
      timestamp: new Date(Date.UTC(2024, 2, 10, 11, 45, 30)),
      total: 115,
      vat: 15,
    })
    expect(payload).toBe('ASbZhdik2LPYs9ipINin2YTYsdmK2KfYtiDZhNmE2KrYrNin2LHYqQIPMzEwMTIyMzkzNTAwMDAzAxQyMDI0LTAzLTEwVDExOjQ1OjMwWgQGMTE1LjAwBQUxNS4wMA==')
    expect(payload).toBe(tlv(
      [1, 'مؤسسة الرياض للتجارة'],
      [2, '310122393500003'],
      [3, '2024-03-10T11:45:30Z'],
      [4, '115.00'],
      [5, '15.00'],
    ))
  })

  it('pads the Base64 text for every payload length', () => {
    for (const name of ['a', 'ab', 'abc', 'abcd']) {
      const payload = encodeZatcaQr(invoice({ sellerName: name }))
      expect(payload).toBe(tlv([1, name], [2, VAT_NUMBER], [3, '2022-04-25T15:30:00Z'], [4, '1000.00'], [5, '150.00']))
      expect(payload).toMatch(/^[A-Za-z0-9+/]+={0,2}$/)
      expect(payload.length % 4).toBe(0)
      expect(decodeZatcaQr(payload).sellerName).toBe(name)
    }
  })

  it('trims the seller name and otherwise keeps it as given', () => {
    expect(decodeZatcaQr(encodeZatcaQr(invoice({ sellerName: '  متجر  النور \n' }))).sellerName).toBe('متجر  النور')
  })

  it('accepts a seller name of exactly 255 bytes and rejects 256', () => {
    const longest = `${'ع'.repeat(127)}a`
    expect(Buffer.byteLength(longest)).toBe(255)
    const payload = encodeZatcaQr(invoice({ sellerName: longest }))
    expect(records(payload)[0]!.length).toBe(255)
    expect(decodeZatcaQr(payload).sellerName).toBe(longest)
    // 128 Arabic letters are 256 bytes, which one length byte cannot state.
    expect(() => encodeZatcaQr(invoice({ sellerName: 'ع'.repeat(128) }))).toThrow(RangeError)
    expect(() => encodeZatcaQr(invoice({ sellerName: 'ع'.repeat(128) }))).toThrow('sellerName is too-long')
  })

  it('writes the VAT number as fifteen ASCII digits', () => {
    for (const vatNumber of ['٣١٠١٢٢٣٩٣٥٠٠٠٠٣', '۳۱۰۱۲۲۳۹۳۵۰۰۰۰۳', '310 122 393 500 003', ` ${LRI}310122393500003${PDI} `]) {
      const tag2 = records(encodeZatcaQr(invoice({ vatNumber })))[1]!
      expect([tag2.tag, tag2.length, tag2.value.toString('latin1')]).toEqual([2, 15, '310122393500003'])
    }
  })
})

describe('encodeZatcaQr amounts', () => {
  it.each<[input: number | string, written: string]>([
    [1000, '1000.00'],
    [0, '0.00'],
    [115, '115.00'],
    [57.5, '57.50'],
    [0.1 + 0.2, '0.30'],
    [1.1 + 2.2, '3.30'],
    // The cases where Number#toFixed(2) rounds the binary value down.
    [1.005, '1.01'],
    [1.115, '1.12'],
    [2.675, '2.68'],
    [8.345, '8.35'],
    [9.995, '10.00'],
    [1.255, '1.26'],
    [1.004, '1.00'],
    [1.0049999, '1.00'],
    [0.005, '0.01'],
    [0.004, '0.00'],
    [0.994999, '0.99'],
    [0.995, '1.00'],
    [99.995, '100.00'],
    [999999.995, '1000000.00'],
    [1e-7, '0.00'],
    [123456789.129, '123456789.13'],
    [-0, '0.00'],
    [-0.004, '0.00'],
    [-0.005, '-0.01'],
    [-1.005, '-1.01'],
    [-115, '-115.00'],
    ['1000', '1000.00'],
    ['1000.5', '1000.50'],
    ['1.005', '1.01'],
    ['1.0050', '1.01'],
    ['1.00499999999999999999', '1.00'],
    ['0099.999', '100.00'],
    ['.5', '0.50'],
    ['5.', '5.00'],
    [' 12.3 ', '12.30'],
    ['-0.00', '0.00'],
    ['-12.345', '-12.35'],
    ['١١٥٫٠٠', '115.00'],
    ['۱۱۵.۵', '115.50'],
    ['١٬٢٣٤٫٥٦٥', '1234.57'],
    ['123456789012345678901234567890.125', '123456789012345678901234567890.13'],
    ['99999999999999999999.995', '100000000000000000000.00'],
  ])('writes %s as %s', (input, written) => {
    const payload = encodeZatcaQr(invoice({ total: input, vat: input }))
    const [, , , total, vat] = records(payload)
    expect(total!.value.toString('latin1')).toBe(written)
    expect(total!.length).toBe(written.length)
    expect(vat!.value.toString('latin1')).toBe(written)
    expect(written).toMatch(/^-?\d+\.\d\d$/)
  })

  it('differs from toFixed(2) exactly where toFixed is wrong', () => {
    expect((1.005).toFixed(2)).toBe('1.00')
    expect((8.345).toFixed(2)).toBe('8.35')
    expect(totalOf(1.005)).toBe('1.01')
    expect(totalOf(8.345)).toBe('8.35')
  })

  it.each<[label: string, input: unknown, code: string]>([
    ['NaN', Number.NaN, 'invalid'],
    ['Infinity', Number.POSITIVE_INFINITY, 'invalid'],
    ['a number too large to print in digits', 1e21, 'invalid'],
    ['a thousands comma', '1,000.00', 'invalid'],
    ['a currency symbol', '115 SAR', 'invalid'],
    ['two decimal points', '1.2.3', 'invalid'],
    ['a lone point', '.', 'invalid'],
    ['a lone sign', '-', 'invalid'],
    ['exponent notation', '1e3', 'invalid'],
    ['a boolean', true, 'invalid'],
    ['an object', {}, 'invalid'],
    ['an empty string', '', 'empty'],
    ['spaces', '   ', 'empty'],
    ['null', null, 'empty'],
    ['undefined', undefined, 'empty'],
  ])('rejects %s', (_label, input, code) => {
    expect(() => encodeZatcaQr(invoice({ total: input }))).toThrow(RangeError)
    expect(() => encodeZatcaQr(invoice({ total: input }))).toThrow(`[vue-rtl-kit] encodeZatcaQr: total is ${code}`)
    expect(() => encodeZatcaQr(invoice({ vat: input }))).toThrow(`[vue-rtl-kit] encodeZatcaQr: vat is ${code}`)
  })
})

describe('encodeZatcaQr timestamps', () => {
  const instant = Date.UTC(2022, 3, 25, 15, 30, 0)

  it.each<[label: string, input: unknown, written: string]>([
    ['a Date', new Date(instant), '2022-04-25T15:30:00Z'],
    ['epoch milliseconds', instant, '2022-04-25T15:30:00Z'],
    ['a UTC string', '2022-04-25T15:30:00Z', '2022-04-25T15:30:00Z'],
    ['a lowercase UTC string', '2022-04-25t15:30:00z', '2022-04-25T15:30:00Z'],
    ['Riyadh time', '2022-04-25T18:30:00+03:00', '2022-04-25T15:30:00Z'],
    ['New York time', '2022-04-25T11:30:00-04:00', '2022-04-25T15:30:00Z'],
    ['India time', '2022-04-25T21:00:00+05:30', '2022-04-25T15:30:00Z'],
    ['Nepal time', '2022-04-25T21:15:00+05:45', '2022-04-25T15:30:00Z'],
    ['an offset without a colon', '2022-04-25T18:30:00+0300', '2022-04-25T15:30:00Z'],
    ['an offset in hours only', '2022-04-25T18:30:00+03', '2022-04-25T15:30:00Z'],
    ['an offset after a space', '2022-04-25 18:30:00 +03:00', '2022-04-25T15:30:00Z'],
    ['a zone that moves the date forward', '2022-04-25T23:30:00-08:00', '2022-04-26T07:30:00Z'],
    ['a zone that moves the date back', '2022-01-01T01:00:00+03:00', '2021-12-31T22:00:00Z'],
    ['no zone, read as Saudi time', '2022-04-25T18:30:00', '2022-04-25T15:30:00Z'],
    ['no zone and no seconds, as datetime-local gives', '2022-04-25T18:30', '2022-04-25T15:30:00Z'],
    ['no zone with a space, as SQL gives', '2022-04-25 18:30:00', '2022-04-25T15:30:00Z'],
    ['no zone after midnight in Riyadh', '2022-04-25T00:10:00', '2022-04-24T21:10:00Z'],
    ['fractional seconds', '2022-04-25T15:30:00.999Z', '2022-04-25T15:30:00Z'],
    ['a long fraction with an offset', '2022-04-25T18:30:00.123456+03:00', '2022-04-25T15:30:00Z'],
    ['a Date with milliseconds', new Date(instant + 999), '2022-04-25T15:30:00Z'],
    ['Arabic-Indic digits', '٢٠٢٢-٠٤-٢٥T١٨:٣٠:٠٠+٠٣:٠٠', '2022-04-25T15:30:00Z'],
    ['a leap day', '2024-02-29T12:00:00Z', '2024-02-29T12:00:00Z'],
    ['the epoch', 0, '1970-01-01T00:00:00Z'],
    ['a time before the epoch', -1, '1969-12-31T23:59:59Z'],
  ])('writes %s in UTC', (_label, input, written) => {
    const payload = encodeZatcaQr(invoice({ timestamp: input }))
    const tag3 = records(payload)[2]!
    expect([tag3.tag, tag3.length, tag3.value.toString('latin1')]).toEqual([3, 20, written])
  })

  it('gives one payload for one instant written in different zones', () => {
    const payloads = [
      new Date(instant),
      instant,
      '2022-04-25T15:30:00Z',
      '2022-04-25T18:30:00+03:00',
      '2022-04-25T18:30:00',
      '2022-04-25T11:30:00-04:00',
      '2022-04-26T00:30:00+09:00',
    ].map(timestamp => encodeZatcaQr(invoice({ timestamp })))
    expect(new Set(payloads)).toEqual(new Set([REFERENCE]))
  })

  it('does not depend on the zone of the machine', () => {
    const inputs = [new Date(instant), instant, '2022-04-25T18:30:00+03:00', '2022-04-25T18:30:00', '2022-04-25T18:30']
    const original = process.env.TZ
    const offsets = new Set<number>()
    try {
      for (const zone of ['UTC', 'Asia/Riyadh', 'America/New_York', 'Asia/Kolkata', 'Pacific/Auckland']) {
        process.env.TZ = zone
        offsets.add(new Date(instant).getTimezoneOffset())
        expect(inputs.map(timestampOf), zone).toEqual(inputs.map(() => '2022-04-25T15:30:00Z'))
      }
    }
    finally {
      if (original === undefined) delete process.env.TZ
      else process.env.TZ = original
    }
    // Proof that the machine zone really changed between the runs.
    expect(offsets.size).toBe(5)
  })

  it.each<[label: string, input: unknown, code: string]>([
    ['a date with no time', '2022-04-25', 'invalid'],
    ['February 30', '2022-02-30T10:00:00Z', 'invalid'],
    ['February 29 in a common year', '2023-02-29T10:00:00Z', 'invalid'],
    ['month 13', '2022-13-01T10:00:00Z', 'invalid'],
    ['hour 24', '2022-04-25T24:00:00Z', 'invalid'],
    ['minute 60', '2022-04-25T10:60:00Z', 'invalid'],
    ['second 60', '2022-04-25T10:00:60Z', 'invalid'],
    ['an offset of 24 hours', '2022-04-25T10:00:00+24:00', 'invalid'],
    ['a day-first date', '25/04/2022 15:30', 'invalid'],
    ['a zone name', '2022-04-25T15:30:00 AST', 'invalid'],
    ['words', 'yesterday', 'invalid'],
    ['an invalid Date', new Date('nope'), 'invalid'],
    ['NaN', Number.NaN, 'invalid'],
    ['Infinity', Number.POSITIVE_INFINITY, 'invalid'],
    ['a year past 9999', 8.64e15, 'invalid'],
    ['a boolean', true, 'invalid'],
    ['an object', {}, 'invalid'],
    ['an empty string', '', 'empty'],
    ['null', null, 'empty'],
    ['undefined', undefined, 'empty'],
  ])('rejects %s', (_label, input, code) => {
    expect(() => encodeZatcaQr(invoice({ timestamp: input }))).toThrow(RangeError)
    expect(() => encodeZatcaQr(invoice({ timestamp: input }))).toThrow(`[vue-rtl-kit] encodeZatcaQr: timestamp is ${code}`)
  })
})

describe('encodeZatcaQr rejects an invoice it cannot write in full', () => {
  it('names every field that has a problem, in tag order', () => {
    expect(() => encodeZatcaQr({} as ZatcaInvoice)).toThrow(
      '[vue-rtl-kit] encodeZatcaQr: sellerName is empty, vatNumber is empty, timestamp is empty, total is empty, vat is empty',
    )
    expect(() => encodeZatcaQr(invoice({ sellerName: ' ', vatNumber: '123', total: 'abc' }))).toThrow(
      '[vue-rtl-kit] encodeZatcaQr: sellerName is empty, vatNumber is invalid, total is invalid',
    )
    expect(() => encodeZatcaQr(invoice({ sellerName: 42 }))).toThrow('sellerName is invalid')
  })

  it.each([null, undefined, 'text', 7])('throws RangeError for %s instead of an invoice', (value) => {
    expect(() => encodeZatcaQr(value as unknown as ZatcaInvoice)).toThrow(RangeError)
  })

  it.each(['300000000000004', '100000000000003', '31012239350000', '3101223935000033', '31012239350000A', '1234567891'])(
    'throws for the VAT number %s',
    (vatNumber) => {
      expect(() => encodeZatcaQr(invoice({ vatNumber }))).toThrow('[vue-rtl-kit] encodeZatcaQr: vatNumber is invalid')
    },
  )
})

describe('validateVatNumber', () => {
  it.each(['310122393500003', '300000000000003', '399999999900003', '312345678912343'])('accepts %s', (value) => {
    expect(validateVatNumber(value)).toEqual({ valid: true, normalized: value })
  })

  it.each<[label: string, value: string]>([
    ['Arabic-Indic digits', '٣١٠١٢٢٣٩٣٥٠٠٠٠٣'],
    ['Persian digits', '۳۱۰۱۲۲۳۹۳۵۰۰۰۰۳'],
    ['mixed digits', '٣١٠١٢٢٣93500003'],
    ['spaces between groups', '310 122 393 500 003'],
    ['Arabic-Indic digits and spaces', '٣١٠ ١٢٢ ٣٩٣ ٥٠٠ ٠٠٣'],
    ['surrounding and non-breaking spaces', ' 310122\u00A0393500003\t\n'],
    ['an isolate from formatted text', `${LRI}310122393500003${PDI}`],
    ['a right-to-left mark', '\u200F310122393500003'],
  ])('accepts %s', (_label, value) => {
    expect(validateVatNumber(value)).toEqual({ valid: true, normalized: '310122393500003' })
  })

  it.each<[label: string, value: string, normalized: string, reason: VatNumberInvalidReason]>([
    ['an empty string', '', '', 'empty'],
    ['spaces only', '   ', '', 'empty'],
    ['a letter', '31012239350000A', '31012239350000A', 'characters'],
    ['a dash', '310122-393500003', '310122-393500003', 'characters'],
    ['a decimal point', '310122393500003.0', '310122393500003.0', 'characters'],
    ['a plus sign', '+310122393500003', '+310122393500003', 'characters'],
    ['14 digits', '31012239350003', '31012239350003', 'length'],
    ['16 digits', '3101223935000003', '3101223935000003', 'length'],
    ['one digit', '3', '3', 'length'],
    ['a 10-digit national ID', '1234567891', '1234567891', 'length'],
    ['a first digit other than 3', '110122393500003', '110122393500003', 'prefix'],
    ['a first digit of 0', '010122393500003', '010122393500003', 'prefix'],
    ['a last digit other than 3', '310122393500001', '310122393500001', 'suffix'],
    ['Arabic-Indic digits ending in 4', '٣١٠١٢٢٣٩٣٥٠٠٠٠٤', '310122393500004', 'suffix'],
    ['neither end being 3', '110122393500001', '110122393500001', 'prefix'],
  ])('rejects %s', (_label, value, normalized, reason) => {
    expect(validateVatNumber(value)).toEqual({ valid: false, normalized, reason })
  })

  it('reports every reason code', () => {
    const seen = new Set(['', 'x', '3', '100000000000003', '300000000000001'].map(value => validateVatNumber(value).reason))
    expect([...seen].sort()).toEqual(['characters', 'empty', 'length', 'prefix', 'suffix'])
  })

  it('treats null and undefined as empty and reads a number as its digits', () => {
    expect(validateVatNumber(null as unknown as string)).toEqual({ valid: false, normalized: '', reason: 'empty' })
    expect(validateVatNumber(undefined as unknown as string)).toEqual({ valid: false, normalized: '', reason: 'empty' })
    expect(validateVatNumber(310122393500003 as unknown as string)).toEqual({ valid: true, normalized: '310122393500003' })
  })
})

describe('decodeZatcaQr on truncated and malformed payloads', () => {
  const full: Array<[number, string]> = [[1, 'متجر النور'], [2, VAT_NUMBER], [3, '2022-04-25T15:30:00Z'], [4, '115.00'], [5, '15.00']]
  const empty = { sellerName: '', vatNumber: '', timestamp: '', total: '', vat: '' }
  const missing = (...tags: number[]) => tags.map(tag => ({
    code: 'missing-tag',
    tag,
    field: (['sellerName', 'vatNumber', 'timestamp', 'total', 'vat'] as const)[tag - 1],
  }))

  it.each(['***', 'AQxC!!', 'A', 'AQxCb', 'AQ=xCb2J', 'ليس Base64', 'https://example.com/invoice/1'])(
    'reports %s as not Base64',
    (text) => {
      expect(decodeZatcaQr(text)).toEqual({ ...empty, problems: [{ code: 'base64' }] })
    },
  )

  it.each(['', '   ', '==', null, undefined, 42, {}])('reports five missing tags for %s', (text) => {
    expect(decodeZatcaQr(text as string)).toEqual({ ...empty, problems: missing(1, 2, 3, 4, 5) })
  })

  it('accepts whitespace, missing padding, and the URL-safe alphabet', () => {
    const decoded = decodeZatcaQr(REFERENCE)
    expect(decodeZatcaQr(`  ${REFERENCE.slice(0, 40)}\n${REFERENCE.slice(40)}\r\n`)).toEqual(decoded)
    expect(decodeZatcaQr(REFERENCE.replace(/=+$/, ''))).toEqual(decoded)
    const standard = tlv([1, '>>>???'], ...full.slice(1))
    expect(standard).toMatch(/[+/]/)
    const urlSafe = standard.replace(/\+/g, '-').replace(/\//g, '_')
    expect(decodeZatcaQr(urlSafe)).toEqual(decodeZatcaQr(standard))
    expect(decodeZatcaQr(urlSafe).sellerName).toBe('>>>???')
  })

  it('reports a record whose value runs past the end and keeps the bytes that are there', () => {
    const bytes = Buffer.from(tlv(...full), 'base64')
    const cut = bytes.subarray(0, bytes.length - 3).toString('base64')
    expect(decodeZatcaQr(cut)).toEqual({
      sellerName: 'متجر النور',
      vatNumber: VAT_NUMBER,
      timestamp: '2022-04-25T15:30:00Z',
      total: '115.00',
      vat: '15',
      problems: [{ code: 'truncated', tag: 5, field: 'vat', offset: bytes.length - 7 }],
    })
  })

  it('reports a record cut inside an Arabic letter as truncated only', () => {
    // 01 13 then 3 of the 19 bytes: "م" and half of "ت".
    const decoded = decodeZatcaQr(Buffer.from(tlv(...full), 'base64').subarray(0, 5).toString('base64'))
    expect(decoded.sellerName).toBe('م\uFFFD')
    expect(decoded.problems).toEqual([{ code: 'truncated', tag: 1, field: 'sellerName', offset: 0 }, ...missing(2, 3, 4, 5)])
  })

  it('reports a record cut after its tag byte', () => {
    const bytes = Buffer.from(tlv(...full.slice(0, 4)), 'base64')
    const cut = Buffer.concat([bytes, Buffer.from([5])]).toString('base64')
    expect(decodeZatcaQr(cut)).toEqual({
      sellerName: 'متجر النور',
      vatNumber: VAT_NUMBER,
      timestamp: '2022-04-25T15:30:00Z',
      total: '115.00',
      vat: '',
      problems: [{ code: 'truncated', tag: 5, field: 'vat', offset: bytes.length }],
    })
  })

  it('reports every truncation point of the reference payload without throwing', () => {
    const bytes = Buffer.from(REFERENCE, 'base64')
    const boundaries = new Set([0, 14, 31, 53, 62, 70])
    for (let length = 0; length <= bytes.length; length++) {
      const { problems } = decodeZatcaQr(bytes.subarray(0, length).toString('base64'))
      const codes = new Set(problems.map(problem => problem.code))
      expect(codes.has('truncated'), `length ${length}`).toBe(!boundaries.has(length))
      expect(codes.has('missing-tag'), `length ${length}`).toBe(length <= 62)
      expect(problems.length === 0, `length ${length}`).toBe(length === 70)
    }
  })

  it('reports the payload of an app that wrote the character count of an Arabic name', () => {
    // "متجر" is 4 characters and 8 bytes. Writing 4 makes the reader take "مت" as the name,
    // then read the first byte of "ج" (0xD8) as a tag and the second (0xAC, 172) as its length.
    const rest = full.slice(1)
    const broken = tlv([1, 'متجر', 4], ...rest)
    expect(broken).toBe('AQTZhdiq2KzYsQIPMzEwMTIyMzkzNTAwMDAzAxQyMDIyLTA0LTI1VDE1OjMwOjAwWgQGMTE1LjAwBQUxNS4wMA==')
    expect(decodeZatcaQr(broken)).toEqual({
      ...empty,
      sellerName: 'مت',
      problems: [
        { code: 'unknown-tag', tag: 0xD8, offset: 6 },
        { code: 'truncated', tag: 0xD8, offset: 6 },
        ...missing(2, 3, 4, 5),
      ],
    })
    // The same values with the byte length read cleanly.
    expect(decodeZatcaQr(tlv([1, 'متجر'], ...rest))).toEqual({
      sellerName: 'متجر',
      vatNumber: VAT_NUMBER,
      timestamp: '2022-04-25T15:30:00Z',
      total: '115.00',
      vat: '15.00',
      problems: [],
    })
  })

  it('reports a character count that ends inside a letter as invalid UTF-8 as well', () => {
    // "متجر النور" is 10 characters and 19 bytes; byte 10 is the first half of "ا".
    const decoded = decodeZatcaQr(tlv([1, 'متجر النور', 10], ...full.slice(1)))
    expect(decoded).toEqual({
      ...empty,
      sellerName: 'متجر \uFFFD',
      problems: [
        { code: 'invalid-utf8', tag: 1, field: 'sellerName', offset: 0 },
        { code: 'unknown-tag', tag: 0xA7, offset: 12 },
        { code: 'truncated', tag: 0xA7, offset: 12 },
        ...missing(2, 3, 4, 5),
      ],
    })
  })

  it('skips unknown tags, reports them, and keeps reading', () => {
    const payload = tlv([9, 'x'], full[0]!, [0, ''], full[1]!, full[2]!, [200, 'abc'], full[3]!, full[4]!)
    expect(decodeZatcaQr(payload)).toEqual({
      sellerName: 'متجر النور',
      vatNumber: VAT_NUMBER,
      timestamp: '2022-04-25T15:30:00Z',
      total: '115.00',
      vat: '15.00',
      problems: [
        { code: 'unknown-tag', tag: 9, offset: 0 },
        { code: 'unknown-tag', tag: 0, offset: 24 },
        { code: 'unknown-tag', tag: 200, offset: 65 },
      ],
    })
  })

  it('returns tags 1 to 5 of a phase 2 payload and reports tags 6 to 9', () => {
    const phase2 = tlv(...full, [6, 'aGFzaA=='], [7, 'c2lnbmF0dXJl'], [8, [0x30, 0x56, 0x30, 0x10, 0xFF, 0x00]], [9, [0x30, 0x45, 0x02, 0x21]])
    const decoded = decodeZatcaQr(phase2)
    expect({ ...decoded, problems: [] }).toEqual({ ...decodeZatcaQr(tlv(...full)) })
    expect(decoded.problems.map(problem => [problem.code, problem.tag])).toEqual([
      ['unknown-tag', 6],
      ['unknown-tag', 7],
      ['unknown-tag', 8],
      ['unknown-tag', 9],
    ])
  })

  it('reports an unknown tag that also runs past the end', () => {
    expect(decodeZatcaQr(tlv(...full, [6, 'abc', 40])).problems).toEqual([
      { code: 'unknown-tag', tag: 6, offset: 75 },
      { code: 'truncated', tag: 6, offset: 75 },
    ])
  })

  it('keeps the first value of a repeated tag', () => {
    const payload = tlv(full[0]!, full[1]!, [1, 'second'], full[2]!, full[3]!, full[4]!, [5, '99.00'])
    const decoded = decodeZatcaQr(payload)
    expect(decoded.sellerName).toBe('متجر النور')
    expect(decoded.vat).toBe('15.00')
    expect(decoded.problems).toEqual([
      { code: 'duplicate-tag', tag: 1, field: 'sellerName', offset: 38 },
      { code: 'duplicate-tag', tag: 5, field: 'vat', offset: 83 },
    ])
  })

  it('reports each missing tag', () => {
    expect(decodeZatcaQr(tlv(full[0]!, full[2]!, full[4]!))).toEqual({
      sellerName: 'متجر النور',
      vatNumber: '',
      timestamp: '2022-04-25T15:30:00Z',
      total: '',
      vat: '15.00',
      problems: missing(2, 4),
    })
  })

  it('reads tags in any order and zero-length values', () => {
    expect(decodeZatcaQr(tlv(full[4]!, full[3]!, [3, ''], full[1]!, full[0]!))).toEqual({
      sellerName: 'متجر النور',
      vatNumber: VAT_NUMBER,
      timestamp: '',
      total: '115.00',
      vat: '15.00',
      problems: [],
    })
  })

  it.each<[label: string, bytes: number[], text: string]>([
    ['a byte that never appears in UTF-8', [0x41, 0xFF, 0x42], 'A\uFFFDB'],
    ['a lone continuation byte', [0x80], '\uFFFD'],
    ['a two-byte letter with its second byte missing', [0xD9, 0x41], '\uFFFDA'],
    ['an overlong encoding', [0xC0, 0xAF], '\uFFFD\uFFFD'],
    ['a UTF-16 surrogate', [0xED, 0xA0, 0x80], '\uFFFD\uFFFD\uFFFD'],
    ['Windows-1256 Arabic', [0xE3, 0xCA, 0xCC, 0xD1], '\uFFFD\uFFFD\uFFFD\uFFFD'],
  ])('reports %s as invalid UTF-8', (_label, bytes, text) => {
    const decoded = decodeZatcaQr(tlv([1, bytes], ...full.slice(1)))
    expect(decoded.sellerName).toBe(text)
    expect(decoded.vatNumber).toBe(VAT_NUMBER)
    expect(decoded.problems).toEqual([{ code: 'invalid-utf8', tag: 1, field: 'sellerName', offset: 0 }])
  })

  it('reports invalid UTF-8 in a later field with its offset', () => {
    const decoded = decodeZatcaQr(tlv(full[0]!, full[1]!, full[2]!, [4, [0x31, 0xFE]], full[4]!))
    expect(decoded.total).toBe('1\uFFFD')
    expect(decoded.problems).toEqual([{ code: 'invalid-utf8', tag: 4, field: 'total', offset: 60 }])
  })

  it('keeps a byte order mark that is part of a value', () => {
    const decoded = decodeZatcaQr(tlv([1, '\uFEFFمتجر'], ...full.slice(1)))
    expect(decoded.sellerName).toBe('\uFEFFمتجر')
    expect(decoded.problems).toEqual([])
  })

  it('returns the values as written, without checking them', () => {
    expect(decodeZatcaQr(tlv([1, ''], [2, '123'], [3, 'yesterday'], [4, '1,000'], [5, 'خمسة عشر']))).toEqual({
      sellerName: '',
      vatNumber: '123',
      timestamp: 'yesterday',
      total: '1,000',
      vat: 'خمسة عشر',
      problems: [],
    })
  })

  it('never throws on arbitrary bytes', () => {
    // A small deterministic generator, so a failure can be reproduced.
    let seed = 0x2F6E2B1
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
      return seed
    }
    for (let round = 0; round < 500; round++) {
      const bytes = Array.from({ length: next() % 80 }, () => (next() >> 8) % (round % 2 ? 256 : 8))
      const decoded = decodeZatcaQr(Buffer.from(bytes).toString('base64'))
      expect(Array.isArray(decoded.problems)).toBe(true)
      for (const field of ['sellerName', 'vatNumber', 'timestamp', 'total', 'vat'] as const) {
        expect(typeof decoded[field]).toBe('string')
      }
      for (const problem of decoded.problems) {
        expect(problem.code).not.toBe('base64')
        if (problem.offset !== undefined) expect(problem.offset).toBeLessThan(bytes.length)
      }
    }
  })
})

describe('checkVatConsistency', () => {
  it('accepts a total that holds 15 percent VAT by default', () => {
    expect(checkVatConsistency(115, 15)).toEqual({ consistent: true, expectedVat: 15, difference: 0 })
    expect(checkVatConsistency('115.00', '15.00')).toEqual({ consistent: true, expectedVat: 15, difference: 0 })
    expect(checkVatConsistency('١١٥٫٠٠', '١٥٫٠٠')).toEqual({ consistent: true, expectedVat: 15, difference: 0 })
    expect(checkVatConsistency(0, 0)).toEqual({ consistent: true, expectedVat: 0, difference: 0 })
    expect(checkVatConsistency(1150000.5, 150000.07)).toEqual({ consistent: true, expectedVat: 150000.07, difference: 0 })
  })

  it('matches exactly when VAT is rounded once for the invoice, for every net amount up to 50.00', () => {
    for (let net = 1; net <= 5000; net++) {
      const vat = Math.round(net * 15 / 100)
      const result = checkVatConsistency((net + vat) / 100, vat / 100)
      expect({ net, ...result }).toEqual({ net, consistent: true, expectedVat: vat / 100, difference: 0 })
    }
  })

  it('accepts a difference of one halala and rejects two', () => {
    expect(checkVatConsistency(115, 15.01)).toEqual({ consistent: true, expectedVat: 15, difference: 0.01 })
    expect(checkVatConsistency(115, 14.99)).toEqual({ consistent: true, expectedVat: 15, difference: -0.01 })
    expect(checkVatConsistency(115, 15.02)).toEqual({ consistent: false, expectedVat: 15, difference: 0.02 })
    expect(checkVatConsistency(115, 14.98)).toEqual({ consistent: false, expectedVat: 15, difference: -0.02 })
  })

  it('uses the tolerance it is given, inclusive', () => {
    expect(checkVatConsistency(115, 15.01, { tolerance: 0 }).consistent).toBe(false)
    expect(checkVatConsistency(115, 15, { tolerance: 0 }).consistent).toBe(true)
    expect(checkVatConsistency(115, 15.05, { tolerance: 0.05 }).consistent).toBe(true)
    expect(checkVatConsistency(115, 15.06, { tolerance: 0.05 }).consistent).toBe(false)
    expect(checkVatConsistency(115, 14.95, { tolerance: 0.05 }).consistent).toBe(true)
    // 0.07 is not exactly representable; the comparison still includes it.
    expect(checkVatConsistency(115, 15.07, { tolerance: 0.07 }).consistent).toBe(true)
  })

  it('needs a larger tolerance when VAT is rounded on every line', () => {
    // Seven lines of 0.10 net: 0.015 VAT each, rounded up to 0.02.
    const lines = Array.from({ length: 7 }, () => ({ net: 0.1, vat: 0.02 }))
    const vat = lines.reduce((sum, line) => sum + line.vat, 0)
    const total = lines.reduce((sum, line) => sum + line.net + line.vat, 0)
    expect(checkVatConsistency(total, vat)).toEqual({ consistent: false, expectedVat: 0.11, difference: 0.03 })
    expect(checkVatConsistency(total, vat, { tolerance: 0.005 * lines.length }).consistent).toBe(true)
  })

  it('uses the rate it is given', () => {
    expect(checkVatConsistency(105, 5, { rate: 0.05 })).toEqual({ consistent: true, expectedVat: 5, difference: 0 })
    expect(checkVatConsistency(115, 15, { rate: 0.05 })).toEqual({ consistent: false, expectedVat: 5.48, difference: 9.52 })
    expect(checkVatConsistency(100, 0, { rate: 0 })).toEqual({ consistent: true, expectedVat: 0, difference: 0 })
    expect(checkVatConsistency(100, 15, { rate: 0 })).toEqual({ consistent: false, expectedVat: 0, difference: 15 })
    expect(checkVatConsistency(115, 15, {})).toEqual({ consistent: true, expectedVat: 15, difference: 0 })
    expect(checkVatConsistency(115, 15, { rate: undefined, tolerance: undefined }).consistent).toBe(true)
  })

  it('reads a refund with negative amounts', () => {
    expect(checkVatConsistency(-115, -15)).toEqual({ consistent: true, expectedVat: -15, difference: 0 })
    expect(checkVatConsistency(-115, 15).consistent).toBe(false)
    expect(checkVatConsistency(-0.03, 0)).toEqual({ consistent: true, expectedVat: 0, difference: 0 })
  })

  it('is false, without throwing, for amounts or a rate it cannot use', () => {
    expect(checkVatConsistency('abc', 15)).toEqual({ consistent: false, expectedVat: Number.NaN, difference: Number.NaN })
    expect(checkVatConsistency(115, 'abc')).toEqual({ consistent: false, expectedVat: 15, difference: Number.NaN })
    expect(checkVatConsistency(null as unknown as number, undefined as unknown as number).consistent).toBe(false)
    expect(checkVatConsistency(Number.NaN, Number.POSITIVE_INFINITY).consistent).toBe(false)
    expect(checkVatConsistency(115, 15, { rate: -0.15 }).consistent).toBe(false)
    expect(checkVatConsistency(115, 15, { rate: Number.NaN }).consistent).toBe(false)
    expect(checkVatConsistency(115, 15, { tolerance: Number.NaN }).consistent).toBe(false)
  })
})

/**
 * The documentation is executable. In the guides every `expression // → result`
 * line is run; in the README, the API reference and llms-full.txt, which write
 * results without the arrow, every line that starts with one of the functions
 * or reads `payload.value`, `valid.value`, `problems.value` or `decoded.field`.
 */
describe('ZATCA documented examples', () => {
  const DOCUMENTS: Array<[path: string, atLeast: number]> = [
    ['README.md', 8],
    ['site/guide/zatca.md', 40],
    ['site/ar/guide/zatca.md', 40],
    ['site/api.md', 6],
    ['site/ar/api.md', 6],
    ['site/public/llms-full.txt', 8],
  ]
  const FUNCTIONS = 'encodeZatcaQr|decodeZatcaQr|validateVatNumber|checkVatConsistency'
  const ARROW = /^(\S.*?)\s+\/\/\s+→\s+(.+)$/
  const PLAIN = new RegExp(`^((?:${FUNCTIONS})\\(.+?|(?:payload|valid|problems)\\.value|decoded\\.\\w+)\\s+//\\s+(.+)$`)
  const USES = new RegExp(`(?:${FUNCTIONS}|useZatcaQr)\\(`)
  const NAMES = ['encodeZatcaQr', 'decodeZatcaQr', 'validateVatNumber', 'checkVatConsistency', 'useZatcaQr', 'reactive', 'ref']

  // Vitest runs from the repository root.
  const readRepositoryFile = (path: string): Promise<string> => readFile(resolve(process.cwd(), path), 'utf8')

  async function documented(path: string): Promise<[source: string, actual: unknown, expected: unknown][]> {
    const markdown = await readRepositoryFile(path)
    const results: [string, unknown, unknown][] = []
    for (const [, block] of markdown.matchAll(/```ts\n([\s\S]*?)```/g)) {
      if (!USES.test(block!)) continue
      const body = block!.split('\n').map((line) => {
        const example = ARROW.exec(line) || PLAIN.exec(line)
        if (example) return `results.push([${JSON.stringify(example[1])}, (${example[1]}), (${example[2]})])`
        return /^import /.test(line) ? '' : line
      }).join('\n')
      new Function(...NAMES, 'results', body)(
        encodeZatcaQr, decodeZatcaQr, validateVatNumber, checkVatConsistency, useZatcaQr, reactive, ref, results,
      )
    }
    return results
  }

  it.each(DOCUMENTS)('%s matches the implementation', async (path, atLeast) => {
    const results = await documented(path)
    expect(results.length).toBeGreaterThanOrEqual(atLeast)
    for (const [source, actual, expected] of results) expect({ source, value: actual }).toEqual({ source, value: expected })
  })

  it('shows the reference payload and an Arabic seller name on every surface', async () => {
    for (const [path] of DOCUMENTS) {
      const markdown = await readRepositoryFile(path)
      expect(markdown.includes(REFERENCE), path).toBe(true)
      expect(/sellerName: '[^']*[\u0600-\u06FF]/.test(markdown), path).toBe(true)
    }
  })

  it('keeps the Arabic guide in the same heading order with the same code blocks', async () => {
    const [english, arabic] = await Promise.all([readRepositoryFile('site/guide/zatca.md'), readRepositoryFile('site/ar/guide/zatca.md')])
    const headings = (markdown: string): number[] => [...markdown.matchAll(/^(#{1,6})\s+/gm)].map(match => match[1]!.length)
    const blocks = (markdown: string): string[] => [...markdown.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map(match => match[1]!)
    expect(headings(arabic)).toEqual(headings(english))
    expect(blocks(arabic)).toEqual(blocks(english))
    expect(blocks(english).length).toBeGreaterThanOrEqual(8)
  })
})
