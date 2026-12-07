// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { csvDelimiterFor, downloadCsv, toCsv } from '../src/csvexport'
import type { CsvExportColumn, CsvExportOptions, CsvExportRow } from '../src/csvexport'
import { parseArabicCsv, toNumber } from '../src/csvimport'
import * as publicApi from '../src'

const BOM = '\uFEFF'
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text)
const bytes = (text: string): number[] => [...utf8(text)]

/** The data rows of a CSV string, parsed with an explicit delimiter so nothing is sniffed. */
const cellsOf = (csv: string, delimiter = ','): string[][] => parseArabicCsv(csv, { delimiter }).rows

describe('toCsv byte order mark', () => {
  it('prepends the UTF-8 mark by default so Excel reads Arabic', () => {
    const csv = toCsv([{ name: 'قلم' }])
    expect(csv.startsWith(BOM)).toBe(true)
    expect(bytes(csv).slice(0, 3)).toEqual([0xEF, 0xBB, 0xBF])
  })

  it('omits the mark with bom: false', () => {
    const csv = toCsv([{ name: 'قلم' }], { bom: false })
    expect(csv.startsWith(BOM)).toBe(false)
    expect(bytes(csv).slice(0, 3)).not.toEqual([0xEF, 0xBB, 0xBF])
  })

  it('writes no mark and no content for no rows and no columns', () => {
    expect(toCsv([])).toBe('')
    expect(toCsv([], { bom: true })).toBe('')
  })

  it('writes the mark before a header-only file', () => {
    const csv = toCsv([], { columns: [{ key: 'name', header: 'الاسم' }] })
    expect(csv).toBe(`${BOM}الاسم\r\n`)
  })
})

describe('toCsv headers and columns', () => {
  it('writes Arabic headers from columns, in order', () => {
    const csv = toCsv([{ name: 'قلم', qty: 12 }], {
      bom: false,
      columns: [{ key: 'name', header: 'الاسم' }, { key: 'qty', header: 'الكمية' }],
    })
    expect(csv).toBe('الاسم,الكمية\r\nقلم,12\r\n')
  })

  it('writes English headers and picks and orders keys', () => {
    const csv = toCsv([{ a: 1, b: 2, c: 3 }], { bom: false, columns: ['c', 'a'] })
    expect(csv).toBe('c,a\r\n3,1\r\n')
  })

  it('defaults a header to the key', () => {
    const csv = toCsv([{ name: 'قلم' }], { bom: false, columns: ['name'] })
    expect(csv).toBe('name\r\nقلم\r\n')
  })

  it('writes every object key in first-seen order without columns', () => {
    const csv = toCsv([{ name: 'قلم', qty: 1 }, { price: 3, name: 'دفتر' }], { bom: false })
    expect(csv).toBe('name,qty,price\r\nقلم,1,\r\nدفتر,,3\r\n')
  })

  it('writes array rows positionally with no header when no columns are given', () => {
    const csv = toCsv([['قلم', 12], ['دفتر', 3]], { bom: false })
    expect(csv).toBe('قلم,12\r\nدفتر,3\r\n')
  })

  it('reads array rows by index when columns are given', () => {
    const csv = toCsv([['قلم', 12, 3.5]], {
      bom: false,
      columns: [{ key: 0, header: 'الاسم' }, { key: 2, header: 'السعر' }],
    })
    expect(csv).toBe('الاسم,السعر\r\nقلم,3.5\r\n')
  })
})

describe('toCsv quoting (RFC 4180)', () => {
  it('quotes a cell holding the delimiter and doubles inner quotes', () => {
    const csv = toCsv([{ a: 'الشمري, خالد', b: 'شركة "النور"' }], { bom: false })
    expect(csv).toBe('a,b\r\n"الشمري, خالد","شركة ""النور"""\r\n')
  })

  it('quotes a cell holding CR or LF', () => {
    const csv = toCsv([{ a: 'سطر أول\nسطر ثان', b: 'سطر\rآخر' }], { bom: false, guardFormulas: false })
    expect(csv).toBe('a,b\r\n"سطر أول\nسطر ثان","سطر\rآخر"\r\n')
  })

  it('does not quote a plain cell', () => {
    const csv = toCsv([{ a: 'قلم', b: 12 }], { bom: false })
    expect(csv).toBe('a,b\r\nقلم,12\r\n')
  })

  it('quotes with the semicolon delimiter too', () => {
    const csv = toCsv([{ a: 'قلم; أزرق' }], { bom: false, delimiter: ';' })
    expect(csv).toBe('a\r\n"قلم; أزرق"\r\n')
  })
})

describe('toCsv formula guard', () => {
  it.each(['=SUM(A1)', '+1+2', '-1+2', '@SUM(A1)', '\tcmd', '\rcmd'])('neutralizes a cell starting with %j', (value) => {
    const csv = toCsv([{ x: value }], { bom: false })
    expect(csv).toContain(`'${value}`)
  })

  it('guards by default and can be turned off', () => {
    expect(toCsv([{ x: '=1' }], { bom: false })).toBe('x\r\n\'=1\r\n')
    expect(toCsv([{ x: '=1' }], { bom: false, guardFormulas: false })).toBe('x\r\n=1\r\n')
  })

  it('keeps a negative number value', () => {
    const csv = toCsv([{ n: -5, m: -3.5 }], { bom: false })
    expect(csv).toBe('n,m\r\n-5,-3.5\r\n')
    expect(cellsOf(csv).map(row => row.map(toNumber))).toEqual([[-5, -3.5]])
  })

  it('keeps a negative number in a numeric column', () => {
    const columns: CsvExportColumn[] = [{ key: 'n', numeric: true }]
    const csv = toCsv([{ n: '-٥' }], { bom: false, columns })
    expect(csv).toBe('n\r\n-٥\r\n')
    expect(toNumber(cellsOf(csv)[0]![0]!)).toBe(-5)
  })

  it('keeps a plain decimal string without a numeric flag', () => {
    const csv = toCsv([{ n: '-5', m: '+7', p: '3.5' }], { bom: false })
    expect(csv).toBe('n,m,p\r\n-5,+7,3.5\r\n')
  })

  it('still guards a formula that only looks numeric', () => {
    const csv = toCsv([{ x: '-2+3' }], { bom: false })
    expect(csv).toBe('x\r\n\'-2+3\r\n')
  })
})

describe('toCsv keepAsText', () => {
  it('keeps a leading-zero phone, national ID and IBAN as text', () => {
    const rows = [{ phone: '0551234567', id: '0123456789', iban: 'SA0380000000608010167519' }]
    const csv = toCsv(rows, { bom: false, keepAsText: ['phone', 'id', 'iban'] })
    expect(csv).toBe('phone,id,iban\r\n"\t0551234567","\t0123456789","\tSA0380000000608010167519"\r\n')
  })

  it('round-trips a text-kept cell back to the original through the parser', () => {
    const rows = [{ phone: '0551234567', id: '007' }]
    const csv = toCsv(rows, { keepAsText: ['phone', 'id'] })
    expect(cellsOf(csv)).toEqual([['0551234567', '007']])
  })

  it('keeps a column marked text', () => {
    const csv = toCsv([{ phone: '0551234567' }], { bom: false, columns: [{ key: 'phone', text: true }] })
    expect(csv).toBe('phone\r\n"\t0551234567"\r\n')
  })

  it('does not prefix an empty cell', () => {
    const csv = toCsv([{ phone: null }], { bom: false, keepAsText: ['phone'] })
    expect(csv).toBe('phone\r\n\r\n')
  })
})

describe('csvDelimiterFor and locale delimiters', () => {
  it.each(['de-DE', 'fr-FR', 'es-ES', 'it-IT', 'pt-BR', 'ru-RU', 'tr-TR', 'nl-NL', 'pl-PL', 'ar-SA', 'ar-EG', 'fa-IR'])(
    'returns a semicolon for %s', (locale) => {
      expect(csvDelimiterFor(locale)).toBe(';')
    },
  )

  it.each(['en-US', 'en-GB', 'ja-JP', 'zh-CN', 'he-IL', 'hi-IN'])('returns a comma for %s', (locale) => {
    expect(csvDelimiterFor(locale)).toBe(',')
  })

  it('falls back to a comma for a malformed tag', () => {
    expect(csvDelimiterFor('not-a-locale')).toBe(',')
  })

  it('uses the locale delimiter in toCsv when no delimiter is given', () => {
    const csv = toCsv([{ name: 'قلم', price: 3.5 }], { bom: false, locale: 'de-DE' })
    expect(csv).toBe('name;price\r\nقلم;3.5\r\n')
  })

  it('lets an explicit delimiter win over the locale', () => {
    const csv = toCsv([{ a: 1, b: 2 }], { bom: false, locale: 'de-DE', delimiter: ',' })
    expect(csv).toBe('a,b\r\n1,2\r\n')
  })
})

describe('toCsv line endings and empty cells', () => {
  it('uses CRLF by default and a custom eol when given', () => {
    expect(toCsv([{ a: 1 }], { bom: false })).toBe('a\r\n1\r\n')
    expect(toCsv([{ a: 1 }], { bom: false, eol: '\n' })).toBe('a\n1\n')
  })

  it('writes null and undefined as empty cells', () => {
    const csv = toCsv([{ a: null, b: undefined, c: 0 }], { bom: false })
    expect(csv).toBe('a,b,c\r\n,,0\r\n')
  })

  it('writes a Date as ISO 8601 and an invalid Date as empty', () => {
    const date = new Date('2026-12-07T10:30:00.000Z')
    const csv = toCsv([{ d: date, bad: new Date('nope') }], { bom: false })
    expect(csv).toBe('d,bad\r\n2026-12-07T10:30:00.000Z,\r\n')
  })

  it('writes a non-finite number as empty', () => {
    const csv = toCsv([{ a: Number.NaN, b: Number.POSITIVE_INFINITY }], { bom: false })
    expect(csv).toBe('a,b\r\n,\r\n')
  })
})

describe('toCsv round trip with csvimport', () => {
  it('returns the same cells for Arabic rows with numbers', () => {
    const rows = [
      { name: 'قلم رصاص', qty: 12, price: 3.5 },
      { name: 'دفتر', qty: 3, price: 15 },
    ]
    const csv = toCsv(rows, {
      columns: [{ key: 'name', header: 'الاسم' }, { key: 'qty', header: 'الكمية' }, { key: 'price', header: 'السعر' }],
    })
    const parsed = parseArabicCsv(csv, { delimiter: ',' })
    expect(parsed.headers).toEqual(['الاسم', 'الكمية', 'السعر'])
    expect(parsed.rows).toEqual([['قلم رصاص', '12', '3.5'], ['دفتر', '3', '15']])
    expect(parsed.errors).toEqual([])
  })

  it('returns the same cells for quotes, delimiters and line breaks', () => {
    const rows = [{ a: 'الشمري, خالد', b: 'شركة "النور" للتجارة', c: 'حي النرجس\nشارع ١٥' }]
    const csv = toCsv(rows, { bom: false, guardFormulas: false })
    expect(cellsOf(csv)).toEqual([['الشمري, خالد', 'شركة "النور" للتجارة', 'حي النرجس\nشارع ١٥']])
  })

  it('sniffs the semicolon of a locale export without a given delimiter', () => {
    const rows = [{ name: 'قلم', price: 3.5 }, { name: 'دفتر', price: 15 }]
    const csv = toCsv(rows, { locale: 'fr-FR', columns: [{ key: 'name', header: 'الاسم' }, { key: 'price', header: 'السعر' }] })
    const parsed = parseArabicCsv(csv)
    expect(parsed.delimiter).toBe(';')
    expect(parsed.rows).toEqual([['قلم', '3.5'], ['دفتر', '15']])
  })

  it('reads a guarded cell back with its leading quote', () => {
    const csv = toCsv([{ note: '=SUM(A1)' }], { bom: false })
    expect(cellsOf(csv)).toEqual([["'=SUM(A1)"]])
  })

  it('round-trips array rows as header plus data', () => {
    const rows = [['الاسم', 'الكمية'], ['قلم', '12'], ['دفتر', '3']]
    const csv = toCsv(rows, { bom: false })
    const parsed = parseArabicCsv(csv, { delimiter: ',' })
    expect([parsed.headers, ...parsed.rows]).toEqual(rows)
  })
})

describe('toCsv robustness', () => {
  it('never throws on input that is not rows or on odd options', () => {
    expect(toCsv(null as unknown as CsvExportRow[])).toBe('')
    expect(toCsv(undefined as unknown as CsvExportRow[])).toBe('')
    expect(toCsv([{ a: 1 }], null as unknown as CsvExportOptions)).toBe('\uFEFFa\r\n1\r\n')
    expect(() => toCsv([{ a: 1 }], { delimiter: '' })).not.toThrow()
    expect(() => toCsv([{ a: 1 }], { columns: [] })).not.toThrow()
  })
})

describe('downloadCsv on the server', () => {
  it('is a no-op without a DOM and returns false', () => {
    expect(typeof document).toBe('undefined')
    expect(downloadCsv('العملاء.csv', toCsv([{ name: 'قلم' }]))).toBe(false)
  })
})

describe('public exports', () => {
  it('exports the helpers and the composable from the package entry', () => {
    expect(publicApi.toCsv).toBe(toCsv)
    expect(publicApi.csvDelimiterFor).toBe(csvDelimiterFor)
    expect(publicApi.downloadCsv).toBe(downloadCsv)
    expect(typeof publicApi.useCsvExport).toBe('function')
  })
})
