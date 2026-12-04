// @vitest-environment node
import { Buffer } from 'node:buffer'
import { describe, expect, it } from 'vitest'
import {
  checkCsvRows,
  decodeCsvBytes,
  matchHeaders,
  parseArabicCsv,
  toNumber,
} from '../src/csvimport'
import * as publicApi from '../src'

const LRM = '\u200E'
const RLM = '\u200F'
const ALM = '\u061C'
const LRE = '\u202A'
const PDF = '\u202C'
const RLI = '\u2067'
const PDI = '\u2069'
const BOM = '\uFEFF'
const NBSP = '\u00A0'

const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text)

/** Windows-1256 has no encoder in any runtime, so invert the decoder byte by byte. */
const cp1256 = new Map<string, number>()
for (let byte = 0; byte < 256; byte++) {
  cp1256.set(new TextDecoder('windows-1256').decode(new Uint8Array([byte])), byte)
}
function windows1256(text: string): Uint8Array {
  return Uint8Array.from([...text], (char) => {
    const byte = cp1256.get(char)
    if (byte === undefined) throw new Error(`No Windows-1256 byte for ${JSON.stringify(char)}`)
    return byte
  })
}

function utf16(text: string, littleEndian: boolean): Uint8Array {
  const bytes = new Uint8Array(2 + text.length * 2)
  const view = new DataView(bytes.buffer)
  view.setUint16(0, 0xFEFF, littleEndian)
  for (let i = 0; i < text.length; i++) view.setUint16(2 + i * 2, text.charCodeAt(i), littleEndian)
  return bytes
}

const concat = (...parts: Uint8Array[]): Uint8Array => Uint8Array.from(parts.flatMap(part => [...part]))

const SHEET = 'الاسم,الكمية,السعر\r\nقلم رصاص,١٢,٣٫٥٠\r\nدفتر,٣,١٥\r\n'

describe('decodeCsvBytes', () => {
  it('reads UTF-8 without a byte order mark', () => {
    expect(decodeCsvBytes(utf8(SHEET))).toEqual({ text: SHEET, encoding: 'utf-8' })
  })

  it('reads UTF-8 with a byte order mark and removes the mark', () => {
    const bytes = concat(Uint8Array.of(0xEF, 0xBB, 0xBF), utf8(SHEET))
    expect(decodeCsvBytes(bytes)).toEqual({ text: SHEET, encoding: 'utf-8' })
  })

  it('reads Windows-1256, the code page of Arabic Excel "CSV (Comma delimited)"', () => {
    const sheet = 'الاسم;المدينة;الهاتف\r\nمحمد عبد الله;الرياض;0551234567\r\nفاطمة الزهراء;جدة;0509876543\r\n'
    const bytes = windows1256(sheet)
    expect(bytes).toHaveLength(sheet.length)
    expect(bytes[0]).toBe(0xC7)
    expect(decodeCsvBytes(bytes)).toEqual({ text: sheet, encoding: 'windows-1256' })
  })

  it('keeps the Arabic comma, the bidi marks and the Persian letters Windows-1256 has', () => {
    const text = `الاسم، العمر${RLM}\r\nپرويز گچ ژاله${LRM}، 30`
    expect(decodeCsvBytes(windows1256(text))).toEqual({ text, encoding: 'windows-1256' })
  })

  it('reads UTF-16LE and UTF-16BE by their byte order mark', () => {
    const sheet = 'الاسم\tالسعر\r\nقلم\t٣٫٥٠\r\n'
    expect(decodeCsvBytes(utf16(sheet, true))).toEqual({ text: sheet, encoding: 'utf-16le' })
    expect(decodeCsvBytes(utf16(sheet, false))).toEqual({ text: sheet, encoding: 'utf-16be' })
  })

  it('reads plain ASCII and empty input as UTF-8', () => {
    expect(decodeCsvBytes(utf8('name,price\r\npen,3.5'))).toEqual({ text: 'name,price\r\npen,3.5', encoding: 'utf-8' })
    expect(decodeCsvBytes(new Uint8Array(0))).toEqual({ text: '', encoding: 'utf-8' })
    expect(decodeCsvBytes(new ArrayBuffer(0))).toEqual({ text: '', encoding: 'utf-8' })
    expect(decodeCsvBytes([])).toEqual({ text: '', encoding: 'utf-8' })
  })

  it('puts a byte order mark before UTF-8 validity', () => {
    // A marked UTF-8 file with one bad byte stays UTF-8 instead of becoming Windows-1256 mojibake.
    const bytes = concat(Uint8Array.of(0xEF, 0xBB, 0xBF), utf8('الاسم,'), Uint8Array.of(0xC7), utf8('\nقلم'))
    expect(decodeCsvBytes(bytes)).toEqual({ text: 'الاسم,\uFFFD\nقلم', encoding: 'utf-8' })
  })

  it('puts UTF-8 validity before the Windows-1256 fallback', () => {
    // One byte that cannot be UTF-8 sends the whole file to the fallback.
    const bytes = concat(utf8('name,'), Uint8Array.of(0xE3), utf8('\npen'))
    expect(decodeCsvBytes(bytes)).toEqual({ text: 'name,م\npen', encoding: 'windows-1256' })
    // The same Arabic word is five bytes in Windows-1256 and ten in UTF-8.
    expect(decodeCsvBytes(windows1256('الاسم')).encoding).toBe('windows-1256')
    expect(decodeCsvBytes(utf8('الاسم')).encoding).toBe('utf-8')
  })

  it('decodes with a forced encoding and skips detection', () => {
    // "ب،" in Windows-1256 is C8 A1, which is also a valid UTF-8 sequence (U+0221).
    const ambiguous = Uint8Array.of(0xC8, 0xA1)
    expect(decodeCsvBytes(ambiguous)).toEqual({ text: '\u0221', encoding: 'utf-8' })
    expect(decodeCsvBytes(ambiguous, { encoding: 'windows-1256' })).toEqual({ text: 'ب،', encoding: 'windows-1256' })
    // The reported name is the canonical one, whatever label was passed.
    expect(decodeCsvBytes(ambiguous, { encoding: 'cp1256' }).encoding).toBe('windows-1256')
    expect(decodeCsvBytes(utf8(SHEET), { encoding: 'UTF8' })).toEqual({ text: SHEET, encoding: 'utf-8' })
  })

  it('uses another fallback code page when asked', () => {
    // "الاسم" in ISO-8859-6, the Arabic code page of old Unix exports, is other letters in Windows-1256.
    const bytes = Uint8Array.of(0xC7, 0xE4, 0xC7, 0xD3, 0xE5)
    expect(decodeCsvBytes(bytes)).toEqual({ text: 'اناسه', encoding: 'windows-1256' })
    expect(decodeCsvBytes(bytes, { fallback: 'iso-8859-6' })).toEqual({ text: 'الاسم', encoding: 'iso-8859-6' })
    // The fallback is not consulted for bytes that are valid UTF-8.
    expect(decodeCsvBytes(utf8('الاسم'), { fallback: 'iso-8859-6' })).toEqual({ text: 'الاسم', encoding: 'utf-8' })
  })

  it('ignores a label the runtime does not know and never throws on it', () => {
    expect(decodeCsvBytes(utf8(SHEET), { encoding: 'not-an-encoding' })).toEqual({ text: SHEET, encoding: 'utf-8' })
    expect(decodeCsvBytes(windows1256('الاسم'), { encoding: 'not-an-encoding' }))
      .toEqual({ text: 'الاسم', encoding: 'windows-1256' })
    // With no usable fallback either, the bytes are read as UTF-8 with replacement characters.
    expect(decodeCsvBytes(Uint8Array.of(0x61, 0xE3, 0x62), { fallback: 'not-an-encoding' }))
      .toEqual({ text: 'a\uFFFDb', encoding: 'utf-8' })
  })

  it('accepts an ArrayBuffer, a Uint8Array view, a Node Buffer and an array of bytes', () => {
    const bytes = windows1256('الاسم;السعر')
    const expected = { text: 'الاسم;السعر', encoding: 'windows-1256' }
    expect(decodeCsvBytes(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)).toEqual(expected)
    expect(decodeCsvBytes(Buffer.from(bytes))).toEqual(expected)
    expect(decodeCsvBytes([...bytes])).toEqual(expected)

    // A view into the middle of a larger buffer is read from its own offset.
    const padded = concat(Uint8Array.of(0x41, 0x42, 0x43), bytes, Uint8Array.of(0x58, 0x59))
    expect(decodeCsvBytes(padded.subarray(3, 3 + bytes.length))).toEqual(expected)
  })

  it('does not change the bytes it is given', () => {
    const bytes = concat(Uint8Array.of(0xEF, 0xBB, 0xBF), utf8('الاسم'))
    const before = [...bytes]
    decodeCsvBytes(bytes)
    expect([...bytes]).toEqual(before)
  })
})

describe('parseArabicCsv delimiters', () => {
  const expected = {
    headers: ['الاسم', 'الكمية', 'السعر'],
    rows: [['قلم رصاص', '١٢', '٣٫٥٠'], ['دفتر', '٣', '١٥']],
    errors: [],
    rowNumbers: [2, 3],
  }

  it.each([
    ['comma', ','],
    ['semicolon', ';'],
    ['tab', '\t'],
    ['Arabic comma', '،'],
  ])('sniffs the %s', (_name, delimiter) => {
    const text = SHEET.replace(/,/g, delimiter)
    expect(parseArabicCsv(text)).toEqual({ ...expected, delimiter })
  })

  it('reads the Arabic comma as a delimiter with spaces after it, as typed by hand', () => {
    expect(parseArabicCsv('الاسم، المدينة، الهاتف\nسارة أحمد، القاهرة، 01001234567')).toEqual({
      headers: ['الاسم', 'المدينة', 'الهاتف'],
      rows: [['سارة أحمد', 'القاهرة', '01001234567']],
      delimiter: '،',
      errors: [],
      rowNumbers: [2],
    })
  })

  it('picks the candidate that splits the header into the most cells', () => {
    // Decimal commas in a semicolon file, and a comma inside one header.
    expect(parseArabicCsv('الاسم;السعر, بالريال;الكمية\nقلم;3,5;12')).toMatchObject({
      delimiter: ';',
      headers: ['الاسم', 'السعر, بالريال', 'الكمية'],
      rows: [['قلم', '3,5', '12']],
    })
    // Arabic commas inside the headers of a comma file.
    expect(parseArabicCsv('الاسم,العنوان (الحي، الشارع، المبنى),الهاتف,البريد\nأ,ب,ج,د')).toMatchObject({
      delimiter: ',',
      headers: ['الاسم', 'العنوان (الحي، الشارع، المبنى)', 'الهاتف', 'البريد'],
    })
  })

  it('does not count a delimiter inside quotes when sniffing', () => {
    expect(parseArabicCsv('"الاسم, اللقب, الكنية";"السعر"\n"علي, بن, أبي";"5"')).toMatchObject({
      delimiter: ';',
      headers: ['الاسم, اللقب, الكنية', 'السعر'],
      rows: [['علي, بن, أبي', '5']],
    })
  })

  it('breaks a tie as comma, semicolon, tab, then Arabic comma', () => {
    expect(parseArabicCsv('a,b;c').delimiter).toBe(',')
    expect(parseArabicCsv('a;b\tc').delimiter).toBe(';')
    expect(parseArabicCsv('a\tb،c').delimiter).toBe('\t')
    expect(parseArabicCsv('a،b').delimiter).toBe('،')
  })

  it('reports a comma for a single column', () => {
    expect(parseArabicCsv('الاسم\nمحمد\nفاطمة')).toEqual({
      headers: ['الاسم'],
      rows: [['محمد'], ['فاطمة']],
      delimiter: ',',
      errors: [],
      rowNumbers: [2, 3],
    })
  })

  it('sniffs from the header row even when blank lines come first', () => {
    expect(parseArabicCsv('\n\n  \nالاسم;السعر\nقلم;3,5')).toMatchObject({
      delimiter: ';',
      headers: ['الاسم', 'السعر'],
      rows: [['قلم', '3,5']],
      rowNumbers: [5],
    })
  })

  it('skips the rows of nothing but delimiters that Excel writes for empty rows above the header', () => {
    expect(parseArabicCsv(';;\r\n;;\r\nالاسم;السعر, بالريال;الكمية\r\n;;\r\nقلم;3,5;12\r\n')).toEqual({
      headers: ['الاسم', 'السعر, بالريال', 'الكمية'],
      rows: [['قلم', '3,5', '12']],
      delimiter: ';',
      errors: [],
      rowNumbers: [5],
    })
  })

  it('uses a given delimiter instead of sniffing', () => {
    expect(parseArabicCsv('الاسم|السعر, بالريال\nقلم|3,5', { delimiter: '|' })).toEqual({
      headers: ['الاسم', 'السعر, بالريال'],
      rows: [['قلم', '3,5']],
      delimiter: '|',
      errors: [],
      rowNumbers: [2],
    })
    // A given comma wins over a header that would sniff as semicolon.
    expect(parseArabicCsv('a;b;c,d', { delimiter: ',' })).toMatchObject({ delimiter: ',', headers: ['a;b;c', 'd'] })
    // An empty delimiter is the same as none.
    expect(parseArabicCsv('a;b', { delimiter: '' }).delimiter).toBe(';')
  })
})

describe('parseArabicCsv quoted fields', () => {
  it('keeps the delimiter inside a quoted field', () => {
    expect(parseArabicCsv('الاسم,العنوان\n"الشمري, خالد","شارع الملك فهد, الرياض"')).toMatchObject({
      rows: [['الشمري, خالد', 'شارع الملك فهد, الرياض']],
      errors: [],
    })
  })

  it('keeps line breaks inside a quoted field and counts the row once', () => {
    const text = 'الاسم,العنوان,الهاتف\r\n"نورة","حي النرجس\r\nشارع ١٥\rمبنى ٤\nالدور الثاني",0551234567\r\nسعد,جدة,0501112223\r\n'
    expect(parseArabicCsv(text)).toEqual({
      headers: ['الاسم', 'العنوان', 'الهاتف'],
      rows: [
        ['نورة', 'حي النرجس\nشارع ١٥\nمبنى ٤\nالدور الثاني', '0551234567'],
        ['سعد', 'جدة', '0501112223'],
      ],
      delimiter: ',',
      errors: [],
      // A spreadsheet shows the second record on row 3, however many lines the first one took.
      rowNumbers: [2, 3],
    })
  })

  it('reads a doubled quote as one quote', () => {
    expect(parseArabicCsv('الاسم,الوصف\n"شركة ""النور"" للتجارة","قال: ""مرحبا"""\n"""","a""""b"')).toMatchObject({
      rows: [['شركة "النور" للتجارة', 'قال: "مرحبا"'], ['"', 'a""b']],
      errors: [],
    })
  })

  it('reads an empty quoted field as an empty cell', () => {
    expect(parseArabicCsv('a,b,c\n"",x,""\n1,"",3')).toMatchObject({
      rows: [['', 'x', ''], ['1', '', '3']],
      errors: [],
    })
  })

  it('treats a quote that is not at the start of a field as text', () => {
    expect(parseArabicCsv('المنتج,المقاس\nشاشة 32",32"\nمسمار 5" طويل,5')).toMatchObject({
      rows: [['شاشة 32"', '32"'], ['مسمار 5" طويل', '5']],
      errors: [],
    })
  })

  it('opens a quoted field after leading spaces, bidi marks or a byte order mark', () => {
    expect(parseArabicCsv(`${BOM}"الاسم", "السعر",${RLM}"الكمية"\n  "قلم, أزرق" ,\t"3,5"\t,${LRM}"1,000"${LRM}`)).toEqual({
      headers: ['الاسم', 'السعر', 'الكمية'],
      rows: [['قلم, أزرق', '3,5', '1,000']],
      delimiter: ',',
      errors: [],
      rowNumbers: [2],
    })
  })

  it('reports text after a closing quote once per field and keeps it', () => {
    expect(parseArabicCsv('الاسم,السعر\n"شركة "النور" للتجارة",5\nقلم,3')).toEqual({
      headers: ['الاسم', 'السعر'],
      rows: [['شركة النور" للتجارة"', '5'], ['قلم', '3']],
      delimiter: ',',
      errors: [{ row: 2, code: 'invalid-quote' }],
      rowNumbers: [2, 3],
    })
    expect(parseArabicCsv('a,b\n"x"y"z,"p"q\n1,2').errors).toEqual([
      { row: 2, code: 'invalid-quote' },
      { row: 2, code: 'invalid-quote' },
    ])
  })

  it('reports a quote the file ends in and keeps what it read', () => {
    expect(parseArabicCsv('الاسم,السعر\nقلم,3\n"دفتر,5\nممحاة,1\n')).toEqual({
      headers: ['الاسم', 'السعر'],
      rows: [['قلم', '3'], ['دفتر,5\nممحاة,1', '']],
      delimiter: ',',
      errors: [{ row: 3, code: 'unclosed-quote' }],
      rowNumbers: [2, 3],
    })
    expect(parseArabicCsv('"')).toEqual({
      headers: [],
      rows: [],
      delimiter: ',',
      errors: [{ row: 0, code: 'empty' }, { row: 1, code: 'unclosed-quote' }],
      rowNumbers: [],
    })
  })
})

describe('parseArabicCsv cells', () => {
  it('removes bidi marks from headers and cells', () => {
    const text = [
      `${RLM}الاسم${RLM},${RLI}السعر${PDI},${ALM}الهاتف`,
      `${RLM}محمد${LRM} علي,${LRM}3.50${LRM},${LRE}+966 55 123 4567${PDF}`,
    ].join('\n')
    expect(parseArabicCsv(text)).toEqual({
      headers: ['الاسم', 'السعر', 'الهاتف'],
      rows: [['محمد علي', '3.50', '+966 55 123 4567']],
      delimiter: ',',
      errors: [],
      rowNumbers: [2],
    })
  })

  it('removes every bidi control character and nothing else that is invisible', () => {
    for (const mark of ['\u061C', '\u200E', '\u200F', '\u202A', '\u202B', '\u202C', '\u202D', '\u202E', '\u2066', '\u2067', '\u2068', '\u2069']) {
      expect(parseArabicCsv(`a,b\nx${mark}y,${mark}z${mark}`).rows).toEqual([['xy', 'z']])
    }
    // The zero width non-joiner is a letter-shaping character in Persian and stays.
    expect(parseArabicCsv('a\nمی\u200Cخواهم').rows).toEqual([['می\u200Cخواهم']])
  })

  it('trims outer spaces, tabs and no-break spaces but keeps inner ones', () => {
    expect(parseArabicCsv(`  الاسم  ; السعر${NBSP}\n\t عبد  الله \t;${NBSP}3,5 `)).toMatchObject({
      headers: ['الاسم', 'السعر'],
      rows: [['عبد  الله', '3,5']],
    })
    // Quoted fields are trimmed too.
    expect(parseArabicCsv('a,b\n"  x  "," y\n"').rows).toEqual([['x', 'y']])
  })

  it('drops a byte order mark left at the start of the text', () => {
    expect(parseArabicCsv(`${BOM}الاسم,السعر\nقلم,3`).headers).toEqual(['الاسم', 'السعر'])
  })

  it('reads \\r\\n, \\n and \\r row endings, with or without one after the last row', () => {
    const expected = { headers: ['a', 'b'], rows: [['1', '2'], ['3', '4']], rowNumbers: [2, 3], errors: [] }
    for (const eol of ['\r\n', '\n', '\r']) {
      expect(parseArabicCsv(['a,b', '1,2', '3,4'].join(eol))).toMatchObject(expected)
      expect(parseArabicCsv(['a,b', '1,2', '3,4', ''].join(eol))).toMatchObject(expected)
    }
  })

  it('leaves blank rows out and keeps the file row of the others', () => {
    const text = '\nالاسم,السعر\n\nقلم,3\n,\n   \n"",""\nدفتر,5\n\n\n'
    expect(parseArabicCsv(text)).toEqual({
      headers: ['الاسم', 'السعر'],
      rows: [['قلم', '3'], ['دفتر', '5']],
      delimiter: ',',
      errors: [],
      rowNumbers: [4, 8],
    })
  })
})

describe('parseArabicCsv empty and malformed files', () => {
  it('reports an empty file', () => {
    const empty = { headers: [], rows: [], delimiter: ',', errors: [{ row: 0, code: 'empty' }], rowNumbers: [] }
    expect(parseArabicCsv('')).toEqual(empty)
    expect(parseArabicCsv('\r\n\r\n')).toEqual(empty)
    expect(parseArabicCsv(` \t${NBSP}\n${RLM}\n`)).toEqual(empty)
    expect(parseArabicCsv(BOM)).toEqual(empty)
    expect(parseArabicCsv('\t\t\n\t\n')).toEqual(empty)
  })

  it('reads a header with no data rows', () => {
    expect(parseArabicCsv('الاسم,السعر\n')).toEqual({
      headers: ['الاسم', 'السعر'],
      rows: [],
      delimiter: ',',
      errors: [],
      rowNumbers: [],
    })
  })

  it('pads a short row without an error, as Excel leaves out trailing empty cells', () => {
    expect(parseArabicCsv('الاسم,المدينة,الهاتف,ملاحظات\nمحمد,الرياض\nسارة\nعلي,جدة,055,')).toEqual({
      headers: ['الاسم', 'المدينة', 'الهاتف', 'ملاحظات'],
      rows: [['محمد', 'الرياض', '', ''], ['سارة', '', '', ''], ['علي', 'جدة', '055', '']],
      delimiter: ',',
      errors: [],
      rowNumbers: [2, 3, 4],
    })
  })

  it('drops empty cells after the last header and after the last value', () => {
    expect(parseArabicCsv('الاسم,السعر,,,\nقلم,3,,,,,\nدفتر,,,\n')).toEqual({
      headers: ['الاسم', 'السعر'],
      rows: [['قلم', '3'], ['دفتر', '']],
      delimiter: ',',
      errors: [],
      rowNumbers: [2, 3],
    })
    // An empty header between two named ones stays, so the columns keep their place.
    expect(parseArabicCsv('الاسم,,السعر\nقلم,x,3')).toMatchObject({ headers: ['الاسم', '', 'السعر'], rows: [['قلم', 'x', '3']] })
  })

  it('reports a row with more cells than the header and keeps the extra cells', () => {
    // An unquoted thousands separator is the usual cause.
    expect(parseArabicCsv('الاسم,السعر\nقلم,3\nحاسوب,1,250\nدفتر,5')).toEqual({
      headers: ['الاسم', 'السعر'],
      rows: [['قلم', '3'], ['حاسوب', '1', '250'], ['دفتر', '5']],
      delimiter: ',',
      errors: [{ row: 3, code: 'too-many-fields' }],
      rowNumbers: [2, 3, 4],
    })
  })

  it('lists problems in row order', () => {
    const text = 'a,b\n1,2,3\n"x"y,2\n\n"p"q,2,3\n"z'
    expect(parseArabicCsv(text).errors).toEqual([
      { row: 2, code: 'too-many-fields' },
      { row: 3, code: 'invalid-quote' },
      { row: 5, code: 'invalid-quote' },
      { row: 5, code: 'too-many-fields' },
      { row: 6, code: 'unclosed-quote' },
    ])
  })

  it('never throws on input that is not text or on odd options', () => {
    const empty = { headers: [], rows: [], delimiter: ',', errors: [{ row: 0, code: 'empty' }], rowNumbers: [] }
    for (const value of [undefined, null, 0, 12, true, {}, [], Symbol('csv'), () => 'a,b', new Uint8Array(3)]) {
      expect(parseArabicCsv(value as unknown as string)).toEqual(empty)
    }
    expect(parseArabicCsv('a,b\n1,2', null as unknown as undefined)).toMatchObject({ headers: ['a', 'b'], rows: [['1', '2']] })
    expect(parseArabicCsv('a,b\n1,2', { delimiter: ', ' })).toMatchObject({ headers: ['a,b'], rows: [['1,2']] })
    expect(() => parseArabicCsv('a,b\n1,2', { delimiter: 7 as unknown as string })).not.toThrow()
    expect(() => parseArabicCsv('a"b\n"c""', { delimiter: '"' })).not.toThrow()
    expect(() => parseArabicCsv('a\nb', { delimiter: '\n' })).not.toThrow()
  })

  it('never throws on arbitrary text and always returns rows as wide as the header', () => {
    const alphabet = ['"', ',', ';', '\t', '،', '\n', '\r', ' ', RLM, LRM, BOM, 'ا', 'ب', '١', 'a', '0', '""', '"\n', ',"']
    let seed = 20261204
    const next = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7FFFFFFF
      return seed
    }
    for (let round = 0; round < 400; round++) {
      let text = ''
      for (let length = next() % 60; length > 0; length--) text += alphabet[next() % alphabet.length]
      const parsed = parseArabicCsv(text)
      expect(parsed.rows).toHaveLength(parsed.rowNumbers.length)
      expect(parsed.headers.length === 0).toBe(parsed.errors.some(error => error.code === 'empty'))
      for (const cells of parsed.rows) {
        expect(cells.length).toBeGreaterThanOrEqual(parsed.headers.length)
        for (const cell of cells) expect(cell).toBe(cell.trim())
      }
      expect([...parsed.rowNumbers].sort((a, b) => a - b)).toEqual(parsed.rowNumbers)
      expect(parsed.errors.map(error => error.row)).toEqual(parsed.errors.map(error => error.row).sort((a, b) => a - b))
    }
  })

  it('reads a long quoted field and many rows without blowing the stack', () => {
    const long = 'س'.repeat(200_000)
    expect(parseArabicCsv(`a,b\n"${long}",1`).rows[0]![0]).toHaveLength(200_000)
    expect(parseArabicCsv(`a,b\n"${long}`).errors).toEqual([{ row: 2, code: 'unclosed-quote' }])

    const rows = Array.from({ length: 20_000 }, (_, index) => `منتج ${index},${index}`)
    const parsed = parseArabicCsv(['الاسم,الكمية', ...rows].join('\r\n'))
    expect(parsed.rows).toHaveLength(20_000)
    expect(parsed.rows[19_999]).toEqual(['منتج 19999', '19999'])
    expect(parsed.rowNumbers[19_999]).toBe(20_001)
  })
})

describe('matchHeaders', () => {
  const schema = {
    name: ['الاسم', 'اسم العميل'],
    phone: { names: ['رقم الهاتف', 'الجوال', 'Mobile'] },
    city: { names: 'المدينة', required: false },
    amount: { names: ['المبلغ', 'Amount'], parse: toNumber },
  } as const

  it('maps schema keys to columns by Arabic or English names', () => {
    expect(matchHeaders(['المدينة', 'الاسم', 'المبلغ', 'رقم الهاتف'], schema)).toEqual({
      columns: { name: 1, phone: 3, city: 0, amount: 2 },
      missing: [],
      unknown: [],
    })
    expect(matchHeaders(['Name', 'MOBILE', 'city', 'amount'], schema)).toEqual({
      columns: { name: 0, phone: 1, city: 2, amount: 3 },
      missing: [],
      unknown: [],
    })
  })

  it('matches through tashkeel', () => {
    expect(matchHeaders(['الاِسْمُ', 'رَقْمُ الهَاتِفِ', 'المَدِينَةُ', 'المَبْلَغُ'], schema).missing).toEqual([])
    // Tashkeel on the schema side folds too, and so does the dagger alef.
    expect(matchHeaders(['الرحمن'], { a: ['الرَّحْمٰن'] }).columns).toEqual({ a: 0 })
  })

  it('matches through tatweel', () => {
    expect(matchHeaders(['الاســـم', 'رقـم الهـاتـف', 'المـبـلـغ'], schema)).toEqual({
      columns: { name: 0, phone: 1, city: -1, amount: 2 },
      missing: [],
      unknown: [],
    })
  })

  it('matches through alef forms and hamza seats', () => {
    const alef = { name: ['الاسم'], total: ['الإجمالي'], date: ['تاريخ الإنشاء'], other: ['آخر تحديث'], owner: ['المسؤول'], list: ['القائمة'] }
    expect(matchHeaders(['الأسم', 'الاجمالي', 'تاريخ الانشاء', 'اخر تحديث', 'المسوول', 'القايمة'], alef).missing).toEqual([])
    expect(matchHeaders(['الإسم', 'الأجمالي', 'تاريخ الأنشاء', 'أخر تحديث', 'المسؤول', 'القائمة'], alef).missing).toEqual([])
    // A hamza written as a separate combining mark is the same letter.
    expect(matchHeaders(['الا\u0655جمالي'], { total: ['الإجمالي'] }).columns).toEqual({ total: 0 })
  })

  it('matches through ya forms and ta marbuta', () => {
    const ya = { total: ['الإجمالي'], hospital: ['المستشفى'], city: ['المدينة'], qty: ['الكمية'] }
    // Alef maqsura for ya (Egyptian spelling), ya for alef maqsura, Persian yeh, and ha for ta marbuta.
    expect(matchHeaders(['الإجمالى', 'المستشفي', 'المدينه', 'الكميه'], ya).missing).toEqual([])
    expect(matchHeaders(['الإجمالی', 'المستشفی', 'المدینة', 'الكمیة'], ya).missing).toEqual([])
  })

  it('matches through case, spaces, underscores, hyphens and accents', () => {
    const latin = { firstName: ['First Name', 'Prénom'], unitPrice: ['unit_price'], email: ['E-mail'] }
    expect(matchHeaders(['FIRST NAME', 'Unit Price', 'email'], latin).missing).toEqual([])
    expect(matchHeaders(['first_name', 'UNIT-PRICE', 'E mail'], latin).missing).toEqual([])
    expect(matchHeaders(['firstname', 'unitPrice', 'EMAIL'], latin).missing).toEqual([])
    expect(matchHeaders(['prenom', 'UnitPrice', 'e-mail'], latin).missing).toEqual([])
    expect(matchHeaders([`رقم${NBSP}الهاتف`, 'رقم  الهاتف', 'رقم_الهاتف'], { phone: ['رقم الهاتف'] }))
      .toEqual({ columns: { phone: 0 }, missing: [], unknown: ['رقم  الهاتف', 'رقم_الهاتف'] })
  })

  it('matches through bidi marks, zero width characters and presentation forms', () => {
    expect(matchHeaders([`${RLM}الاسم${LRM}`, `${RLI}المبلغ${PDI}`, 'رقم\u200Bالهاتف'], schema).missing).toEqual([])
    // "الاسم" as it comes out of a PDF or an old system: isolated and ligature presentation forms.
    expect(matchHeaders(['\uFE8D\uFEDF\uFE8D\uFEB3\uFEE2'], { name: ['الاسم'] }).columns).toEqual({ name: 0 })
    expect(matchHeaders(['ﺍﻻﺳﻢ'], { name: ['الاسم'] }).columns).toEqual({ name: 0 })
    expect(matchHeaders(['ﺍﻟﻤﺒﻠﻎ'], { amount: ['المبلغ'] }).columns).toEqual({ amount: 0 })
    // Fullwidth Latin letters fold to ASCII.
    expect(matchHeaders(['Ｎａｍｅ'], { name: [] }).columns).toEqual({ name: 0 })
  })

  it('does not match a different word', () => {
    expect(matchHeaders(['الاسم الأول', 'اسم', 'المبالغ', 'هاتف'], schema)).toEqual({
      columns: { name: -1, phone: -1, city: -1, amount: -1 },
      missing: ['name', 'phone', 'amount'],
      unknown: ['الاسم الأول', 'اسم', 'المبالغ', 'هاتف'],
    })
  })

  it('reports missing required keys, and leaves optional ones out', () => {
    expect(matchHeaders(['الاسم'], schema)).toEqual({
      columns: { name: 0, phone: -1, city: -1, amount: -1 },
      missing: ['phone', 'amount'],
      unknown: [],
    })
    expect(matchHeaders([], schema).missing).toEqual(['name', 'phone', 'amount'])
  })

  it('reports unknown headers as written and ignores blank ones', () => {
    expect(matchHeaders(['الاسم', 'ملاحظات', '', 'تاريخ الميلاد', '  ', RLM, 'المبلغ', '_'], schema)).toEqual({
      columns: { name: 0, phone: -1, city: -1, amount: 6 },
      missing: ['phone'],
      unknown: ['ملاحظات', 'تاريخ الميلاد'],
    })
  })

  it('gives a repeated header to the first column and lists the repeat as unknown', () => {
    expect(matchHeaders(['الاسم', 'المبلغ', 'الإسم', 'Amount'], schema)).toEqual({
      columns: { name: 0, phone: -1, city: -1, amount: 1 },
      missing: ['phone'],
      unknown: ['الإسم', 'Amount'],
    })
  })

  it('accepts a single name, a list, or a full column for each key', () => {
    expect(matchHeaders(['أ', 'ب', 'ج', 'د'], { a: 'أ', b: ['ب'], c: { names: 'ج' }, d: { names: ['د'] }, e: {} })).toEqual({
      columns: { a: 0, b: 1, c: 2, d: 3, e: -1 },
      missing: ['e'],
      unknown: [],
    })
  })

  it('always matches the schema key itself, and handles keys that are object members', () => {
    expect(matchHeaders(['constructor', 'toString', 'hasOwnProperty', 'valueOf'], { constructor: [], toString: [] })).toEqual({
      columns: { constructor: 0, toString: 1 },
      missing: [],
      unknown: ['hasOwnProperty', 'valueOf'],
    })
  })

  it('gives a name two keys claim to the later key', () => {
    expect(matchHeaders(['الاسم'], { first: ['الاسم'], second: ['الاسم'] })).toEqual({
      columns: { first: -1, second: 0 },
      missing: ['first'],
      unknown: [],
    })
  })

  it('works on the headers parseArabicCsv returns', () => {
    const { headers } = parseArabicCsv(`${RLM}الإســم${RLM};رقم الجوّال;المَبْلَغ;ملاحظات\n`)
    expect(matchHeaders(headers, { name: ['الاسم'], phone: ['رقم الجوال'], amount: ['المبلغ'] })).toEqual({
      columns: { name: 0, phone: 1, amount: 2 },
      missing: [],
      unknown: ['ملاحظات'],
    })
  })
})

describe('toNumber', () => {
  it('folds Arabic-Indic and Persian digits', () => {
    expect(toNumber('١٢٣٤٥٦٧٨٩٠')).toBe(1234567890)
    expect(toNumber('۱۲۳۴۵۶۷۸۹۰')).toBe(1234567890)
    expect(toNumber('٠')).toBe(0)
    expect(toNumber('٠٠٧')).toBe(7)
    expect(toNumber('1٢۳')).toBe(123)
    expect(toNumber('42')).toBe(42)
  })

  it('reads the Arabic decimal and thousands separators', () => {
    expect(toNumber('٣٫٥٠')).toBe(3.5)
    expect(toNumber('١٬٢٣٤')).toBe(1234)
    expect(toNumber('١٬٢٣٤٫٥٦')).toBe(1234.56)
    expect(toNumber('١٢٬٣٤٥٬٦٧٨٫٩')).toBe(12345678.9)
    expect(toNumber('٫٥')).toBe(0.5)
    expect(toNumber('٥٫')).toBe(5)
    expect(toNumber('1٬234٫5')).toBe(1234.5)
    expect(toNumber('۱٬۲۳۴٫۵')).toBe(1234.5)
  })

  it('reads Western separators', () => {
    expect(toNumber('1,234')).toBe(1234)
    expect(toNumber('1,234.56')).toBe(1234.56)
    expect(toNumber('1,234,567')).toBe(1234567)
    expect(toNumber('1.234')).toBe(1.234)
    expect(toNumber('0.5')).toBe(0.5)
    expect(toNumber('.5')).toBe(0.5)
    expect(toNumber('5.')).toBe(5)
    expect(toNumber('١,٢٣٤.٥')).toBe(1234.5)
  })

  it('reads the Arabic comma as a thousands separator', () => {
    expect(toNumber('١،٢٣٤')).toBe(1234)
    expect(toNumber('١،٢٣٤،٥٦٧٫٨')).toBe(1234567.8)
  })

  it('reads a comma as the decimal separator where nothing else fits', () => {
    expect(toNumber('12,5')).toBe(12.5)
    expect(toNumber('3,50')).toBe(3.5)
    expect(toNumber('0,75')).toBe(0.75)
    expect(toNumber('1.234,56')).toBe(1234.56)
    expect(toNumber('1.234.567,89')).toBe(1234567.89)
    expect(toNumber('1.234.567')).toBe(1234567)
    expect(toNumber('1 234,56')).toBe(1234.56)
    expect(toNumber('١٢،٥')).toBe(12.5)
  })

  it('reads spaces and apostrophes as thousands separators', () => {
    expect(toNumber('1 234 567')).toBe(1234567)
    expect(toNumber(`1${NBSP}234`)).toBe(1234)
    expect(toNumber('1\u202F234,5')).toBe(1234.5)
    expect(toNumber('1\'234\'567.5')).toBe(1234567.5)
    expect(toNumber('1’234')).toBe(1234)
  })

  it('reads a leading or trailing minus, parentheses and a plus', () => {
    expect(toNumber('-5')).toBe(-5)
    expect(toNumber('−٥')).toBe(-5)
    expect(toNumber('١٢٣-')).toBe(-123)
    expect(toNumber('١٬٢٣٤٫٥−')).toBe(-1234.5)
    expect(toNumber('- 5')).toBe(-5)
    expect(toNumber('5 -')).toBe(-5)
    expect(toNumber('(١٬٢٠٠)')).toBe(-1200)
    expect(toNumber('(3.5)')).toBe(-3.5)
    expect(toNumber('+٧')).toBe(7)
    expect(toNumber('-0')).toBe(0)
    expect(Object.is(toNumber('-0'), 0)).toBe(true)
  })

  it('ignores bidi marks and outer spaces', () => {
    expect(toNumber(`${RLM}١٢٣${LRM}`)).toBe(123)
    expect(toNumber(`${LRM}-${LRM}5`)).toBe(-5)
    expect(toNumber(`${ALM}١٬٢٣٤٫٥${ALM}`)).toBe(1234.5)
    expect(toNumber(`${RLI}٣٫٥${PDI}`)).toBe(3.5)
    expect(toNumber(`  ٤٢${NBSP}\t`)).toBe(42)
  })

  it('returns null for text that is not a number', () => {
    for (const cell of ['', '  ', RLM, 'abc', 'اثنا عشر', '12abc', '١٢ ريال', '12 SAR', '$12', '١٢٪', '50%', '1e5', '0x10', 'Infinity', 'NaN', '-', '+', '.', ',', '٫', '()', '--5', '5--', '+-5', '(-5)', '1-2', '2024-05-12', '12/05/2024', '12:30', '٠٥٥-١٢٣-٤٥٦٧']) {
      expect({ cell, value: toNumber(cell) }).toEqual({ cell, value: null })
    }
  })

  it('returns null where the thousands groups are not three digits', () => {
    for (const cell of ['12,34,567', '1234,567.5', '1٬23', '١٬٢٣٤٥', '١٬٢٣', '12 34', '1 2345', '1.2.3', '1,2,3', '1.234.56', '1,234,56', '1..2', '1,,234', '1,234,']) {
      expect({ cell, value: toNumber(cell) }).toEqual({ cell, value: null })
    }
  })

  it('returns null for two decimal separators', () => {
    for (const cell of ['1.5.5,2', '١٫٢٫٣', '1,234.5.6', '1٫5.5']) {
      expect({ cell, value: toNumber(cell) }).toEqual({ cell, value: null })
    }
  })

  it('passes a finite number through and rejects everything that is not text', () => {
    expect(toNumber(12.5)).toBe(12.5)
    expect(toNumber(0)).toBe(0)
    expect(toNumber(Number.NaN)).toBeNull()
    expect(toNumber(Number.POSITIVE_INFINITY)).toBeNull()
    expect(toNumber(null)).toBeNull()
    expect(toNumber(undefined)).toBeNull()
    for (const value of [true, {}, [], ['5'], Symbol('5'), 5n]) {
      expect(toNumber(value as unknown as string)).toBeNull()
    }
  })

  it('maps over the cells of a parsed column', () => {
    const { rows } = parseArabicCsv('المنتج;السعر\nقلم;٣٫٥٠\nحاسوب;"١٬٢٥٠"\nهدية;مجاناً\nدفتر;')
    expect(rows.map(cells => cells[1]).map(toNumber)).toEqual([3.5, 1250, null, null])
  })
})

describe('checkCsvRows', () => {
  const schema = {
    name: ['الاسم'],
    amount: { names: ['المبلغ'], parse: toNumber },
    notes: { names: ['ملاحظات'], required: false },
    discount: { names: ['الخصم'], required: false, parse: toNumber },
  } as const

  it('keys rows by the schema and reports empty required cells and rejected values', () => {
    const parsed = parseArabicCsv('الاسم,المبلغ,ملاحظات,الخصم\nقلم,٣٫٥٠,,\n,١٢,جديد,١٠\nدفتر,مجاناً,,x\nممحاة,,,')
    const { columns } = matchHeaders(parsed.headers, schema)
    expect(checkCsvRows(parsed, schema, columns)).toEqual({
      rows: [
        { row: 2, values: { name: 'قلم', amount: 3.5, notes: '', discount: null } },
        { row: 3, values: { name: '', amount: 12, notes: 'جديد', discount: 10 } },
        { row: 4, values: { name: 'دفتر', amount: null, notes: '', discount: null } },
        { row: 5, values: { name: 'ممحاة', amount: null, notes: '', discount: null } },
      ],
      errors: [
        { row: 3, code: 'required', key: 'name' },
        { row: 4, code: 'invalid', key: 'amount' },
        { row: 4, code: 'invalid', key: 'discount' },
        { row: 5, code: 'required', key: 'amount' },
      ],
    })
  })

  it('reads a column the file does not have as empty without a row error', () => {
    const parsed = parseArabicCsv('الاسم\nقلم')
    const match = matchHeaders(parsed.headers, schema)
    expect(match.missing).toEqual(['amount'])
    expect(checkCsvRows(parsed, schema, match.columns)).toEqual({
      rows: [{ row: 2, values: { name: 'قلم', amount: null, notes: '', discount: null } }],
      errors: [],
    })
  })

  it('merges the parser problems in row order without changing the parsed file', () => {
    const parsed = parseArabicCsv('الاسم,المبلغ\nقلم,x\nحاسوب,1,250\n,5\n"دفتر"؟,٧')
    const before = JSON.stringify(parsed)
    const { columns } = matchHeaders(parsed.headers, schema)
    expect(checkCsvRows(parsed, schema, columns).errors).toEqual([
      { row: 2, code: 'invalid', key: 'amount' },
      { row: 3, code: 'too-many-fields' },
      { row: 4, code: 'required', key: 'name' },
      { row: 5, code: 'invalid-quote' },
    ])
    expect(JSON.stringify(parsed)).toBe(before)
  })
})

describe('public exports', () => {
  it('exports the four helpers and the composable from the package entry', () => {
    expect(publicApi.decodeCsvBytes).toBe(decodeCsvBytes)
    expect(publicApi.parseArabicCsv).toBe(parseArabicCsv)
    expect(publicApi.matchHeaders).toBe(matchHeaders)
    expect(publicApi.toNumber).toBe(toNumber)
    expect(typeof publicApi.useCsvImport).toBe('function')
    // The row check stays internal to the composable.
    expect('checkCsvRows' in publicApi).toBe(false)
  })

  it('reads an Excel "CSV (Comma delimited)" export end to end', () => {
    const file = windows1256([
      'الاسـم;رقم الجوال;المبلغ',
      '"العتيبي، سلطان";0551234567;"1,250.50"',
      'نورة القحطاني;0509876543;300',
      '',
    ].join('\r\n'))
    const decoded = decodeCsvBytes(file)
    const parsed = parseArabicCsv(decoded.text)
    const match = matchHeaders(parsed.headers, { name: ['الاسم'], phone: ['رقم الجوال'], amount: ['المبلغ'] })
    expect(decoded.encoding).toBe('windows-1256')
    expect(parsed.delimiter).toBe(';')
    expect(match).toEqual({ columns: { name: 0, phone: 1, amount: 2 }, missing: [], unknown: [] })
    expect(parsed.rows.map(cells => [cells[match.columns.name], toNumber(cells[match.columns.amount])])).toEqual([
      ['العتيبي، سلطان', 1250.5],
      ['نورة القحطاني', 300],
    ])
  })
})
