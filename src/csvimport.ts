/**
 * CSV import for spreadsheets saved by Arabic Excel and typed by Arabic users.
 *
 * `decodeCsvBytes` picks the encoding (BOM, then valid UTF-8, then
 * Windows-1256), `parseArabicCsv` sniffs the delimiter and reads quoted
 * fields, `matchHeaders` maps Arabic or English header spellings to schema
 * keys, and `toNumber` reads Arabic-Indic digits and Arabic separators.
 *
 * Pure and Vue-free: no DOM access, no network calls, and no dependencies.
 * `{ useCsvImport }` has to fit all of it but `toNumber` in 1.5 kB gzip, so
 * the code here is written for size.
 */

/**
 * Encoding reported by {@link decodeCsvBytes}: one of the four detected values,
 * or the canonical `TextDecoder` name of a forced `encoding` or `fallback`.
 */
export type CsvEncoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'windows-1256' | (string & {})

/** Bytes accepted by {@link decodeCsvBytes}: a buffer, a `Uint8Array` (a Node.js `Buffer` is one), or byte values. */
export type CsvBytes = ArrayBuffer | Uint8Array | ArrayLike<number>

/** Options for {@link decodeCsvBytes}. */
export interface DecodeCsvOptions {
  /**
   * `TextDecoder` label to decode with instead of detecting, such as
   * `'windows-1256'` for a file that also happens to be valid UTF-8. A label
   * the runtime does not know is ignored and detection runs.
   */
  encoding?: string
  /**
   * `TextDecoder` label used when the bytes have no BOM and are not valid
   * UTF-8. Defaults to `'windows-1256'`.
   */
  fallback?: string
}

/** Result of {@link decodeCsvBytes}. */
export interface DecodedCsv {
  /** The decoded text, without the byte order mark. */
  text: string
  /** The encoding the text was read with, as `TextDecoder` names it. */
  encoding: CsvEncoding
}

/** Options for {@link parseArabicCsv}. */
export interface ParseCsvOptions {
  /**
   * The one-character field separator. Left out, it is sniffed from the header
   * row among comma, semicolon, tab, and the Arabic comma (`،`, U+060C).
   */
  delimiter?: string
}

/** Stable codes reported in {@link ParsedCsv.errors}. */
export type CsvParseErrorCode =
  | 'empty'
  | 'unclosed-quote'
  | 'invalid-quote'
  | 'too-many-fields'

/** One problem found by {@link parseArabicCsv}. */
export interface CsvParseError {
  /**
   * The 1-based row of the file the problem is on, as a spreadsheet numbers
   * it (the header is usually row 1). `0` for `'empty'`, which is about the
   * whole file.
   */
  row: number
  code: CsvParseErrorCode
}

/** Result of {@link parseArabicCsv}. */
export interface ParsedCsv {
  /** The cells of the first row that is not blank, without trailing empty cells. */
  headers: string[]
  /** Every later row that is not blank, each with at least `headers.length` cells. */
  rows: string[][]
  /** The field separator that was given or sniffed. */
  delimiter: string
  /** Problems in row order. Empty for a well-formed file. */
  errors: CsvParseError[]
  /** `rowNumbers[i]` is the 1-based row of the file that `rows[i]` came from. */
  rowNumbers: number[]
}

/** A schema column written out in full. */
export interface CsvColumn<T = unknown> {
  /** Header names that mean this column, in Arabic or English. The schema key always counts as one. */
  names?: string | readonly string[]
  /**
   * `false` lets the column be absent from the file and its cells be empty.
   * Defaults to `true`.
   */
  required?: boolean
  /**
   * Turns the cell text into the value of the record, such as {@link toNumber}.
   * It is called for an empty cell too. A cell with text for which it returns
   * `null` or `undefined` is reported as `'invalid'`; it should not throw.
   */
  parse?: (cell: string) => T
}

/** One schema entry: a header name, a list of header names, or a {@link CsvColumn}. */
export type CsvColumnSpec = string | readonly string[] | CsvColumn

/** Maps the keys an app works with to the header names a file may use for them. */
export type CsvSchema = Readonly<Record<string, CsvColumnSpec>>

/** Result of {@link matchHeaders}. */
export interface HeaderMatch<K extends string = string> {
  /** The zero-based column of every schema key, or `-1` where no header matched. */
  columns: Record<K, number>
  /** Required schema keys that no header matched. */
  missing: K[]
  /**
   * Headers no schema key was mapped to, as written in the file: the ones
   * that match nothing, and a repeat of a header an earlier column took.
   */
  unknown: string[]
}

/** The value one schema entry gives in a {@link CsvRecord}: what its `parse` returns, or the cell text. */
export type CsvValue<C> = C extends string | readonly string[]
  ? string
  : C extends { readonly parse: (cell: string) => infer T }
    ? T
    : 'parse' extends keyof C ? unknown : string

/** One data row keyed by the schema. A column the file does not have reads as an empty cell. */
export type CsvRecord<S extends CsvSchema = CsvSchema> = {
  -readonly [K in keyof S]: CsvValue<S[K]>
}

/** Codes of a row problem: those of the parser plus two from checking the schema. */
export type CsvRowErrorCode = CsvParseErrorCode | 'required' | 'invalid'

/** One problem with a row of an imported file. */
export interface CsvRowError<K extends string = string> {
  /** The 1-based row of the file, as a spreadsheet numbers it. `0` for `'empty'`. */
  row: number
  code: CsvRowErrorCode
  /** The schema key of the cell, for `'required'` and `'invalid'`. */
  key?: K
}

/** One data row of a checked file. */
export interface CsvRow<S extends CsvSchema = CsvSchema> {
  /** The 1-based row of the file, as a spreadsheet numbers it. */
  row: number
  /** The cells of the row keyed by the schema. */
  values: CsvRecord<S>
}

const clean = (text: string): string => text.replace(/\p{Bidi_Control}/gu, '').trim()

// NFKD splits `أ`, `إ`, `آ`, `ؤ`, and `ئ` into a bare letter and a hamza mark, which goes with the tashkeel.
const foldHeader = (header: string): string =>
  header
    .normalize('NFKD')
    .replace(/[\s_\-\u0640\p{M}\p{Cf}]/gu, '')
    .replace(/[ىی]/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()

// A name and a list of names both have `concat`; a full column description does not.
const columnOf = (spec: CsvColumnSpec | undefined): CsvColumn =>
  spec && (spec as { concat?: unknown }).concat ? { names: spec as string } : (spec as CsvColumn) || {}

/**
 * Decode the bytes of a CSV file, trying in this order:
 *
 * 1. `options.encoding`, when given, with no detection;
 * 2. a byte order mark: UTF-8 (`EF BB BF`), UTF-16LE (`FF FE`), or UTF-16BE
 *    (`FE FF`), told apart by their first two bytes;
 * 3. UTF-8, when every byte sequence is valid UTF-8 (plain ASCII is);
 * 4. `options.fallback`, by default Windows-1256, the code page Arabic Excel
 *    writes for "CSV (Comma delimited)".
 *
 * Decoding goes through the runtime's `TextDecoder`, and `encoding` is the
 * name it reports. A runtime that lacks the fallback code page (Node.js built
 * without full ICU) gets UTF-8 with `U+FFFD` in place of the bytes it could
 * not read.
 */
export function decodeCsvBytes(bytes: CsvBytes, options?: DecodeCsvOptions): DecodedCsv {
  const o = options || {}
  const view = new Uint8Array(bytes as ArrayBuffer)
  // Two bytes tell the three marks apart, and Windows-1256 text does not start with any of the pairs.
  const mark = ({ 0xEFBB: 'utf-8', 0xFFFE: 'utf-16le', 0xFEFF: 'utf-16be' } as Record<number, string>)[
    view[0]! << 8 | view[1]!
  ]
  const read = (label: string, fatal?: boolean): DecodedCsv | undefined => {
    try {
      const decoder = new TextDecoder(label, { fatal })
      return { text: decoder.decode(view), encoding: decoder.encoding }
    }
    catch {
      // Unknown label, or bytes that are not valid in a fatal decoder: try the next step.
    }
  }
  return (o.encoding && read(o.encoding))
    || (mark && read(mark))
    || read('utf-8', true)
    || read(o.fallback || 'windows-1256')
    || read('utf-8')!
}

/** Read `text`, whose line breaks are all `\n`. `first` stops after the header row. */
function scan(text: string, delimiter: string, first?: boolean): ParsedCsv {
  const rows: string[][] = []
  const rowNumbers: number[] = []
  const errors: CsvParseError[] = []
  let headers: string[] = []
  let cells: string[] = []
  let cell = ''
  // 0: unquoted, 1: inside quotes, 2: after the closing quote.
  let quoted = 0
  let row = 1
  let width = 0
  const fail = (code: CsvParseErrorCode): number => errors.push({ row, code })

  // One step past the last character ends the last row.
  for (let i = 0; i <= text.length && !(first && width); i++) {
    const char = text[i]
    if (quoted === 1 && char) {
      if (char !== '"') cell += char
      else if (text[i + 1] === '"') cell += text[i++]
      else quoted = 2
    }
    // A quote opens a field only at its start; spaces and bidi marks before it do not count.
    else if (char === '"' && !quoted && !clean(cell)) {
      quoted = 1
      cell = ''
    }
    else if (char && char !== delimiter && char !== '\n') {
      if (quoted === 2 && clean(char)) {
        fail('invalid-quote')
        quoted = 0
      }
      cell += char
    }
    else {
      if (quoted === 1) fail('unclosed-quote')
      cells.push(clean(cell))
      cell = ''
      quoted = 0
      if (char !== delimiter) {
        while (cells.length && !cells[cells.length - 1]) cells.pop()
        if (!width) {
          width = (headers = cells).length
        }
        else if (cells.length) {
          if (cells.length > width) fail('too-many-fields')
          while (cells.length < width) cells.push('')
          rows.push(cells)
          rowNumbers.push(row)
        }
        cells = []
        row++
      }
    }
  }
  if (!width) errors.unshift({ row: 0, code: 'empty' })
  return { headers, rows, delimiter, errors, rowNumbers }
}

/**
 * Parse CSV text into a header row and data rows. Never throws: problems are
 * collected in `errors` and the rest of the file is still read.
 *
 * - The delimiter is `options.delimiter`, or is sniffed: the candidate that
 *   splits the header row into the most cells wins, and a tie goes to the
 *   comma, then the semicolon, then the tab, then the Arabic comma (`،`), so
 *   a single column reports `','`.
 * - A field in double quotes may hold the delimiter, line breaks, and a quote
 *   written twice (`""`). A quote only opens a field at its start, so `32"`
 *   is plain text. Rows end at `\r\n`, `\n`, or `\r`, and a line break inside
 *   a cell is returned as `\n`.
 * - Bidi marks (`U+061C`, `U+200E`, `U+200F`, `U+202A–U+202E`,
 *   `U+2066–U+2069`) are removed from every cell, then the spaces and byte
 *   order mark around it, quoted or not.
 * - The header is the first row that is not blank. Rows whose cells are all
 *   empty are left out, and `rowNumbers` keeps the file row of the ones that
 *   stay.
 * - Empty cells at the end of a row are dropped, then the row is padded with
 *   `''` to the width of the header: Excel leaves out the delimiters of empty
 *   trailing cells. A row that still has more cells than the header keeps
 *   them and is reported as `'too-many-fields'`.
 * - `'invalid-quote'` is text after a closing quote, which is kept, and
 *   `'unclosed-quote'` is a quoted field the file ends in. `'empty'` is a
 *   file without a header row.
 */
export function parseArabicCsv(text: string, options?: ParseCsvOptions): ParsedCsv {
  const source = (typeof text === 'string' ? text : '').replace(/\r\n?/g, '\n')
  const delimiter = options && options.delimiter
  const width = (candidate: string): number => scan(source, candidate, true).headers.length
  // The sort is stable, so candidates that tie stay in this order.
  return scan(source, delimiter || [...',;\t\u060C'].sort((a, b) => width(b) - width(a))[0]!)
}

/**
 * Map schema keys to the columns of a header row. A header matches a key when
 * it equals the key or one of its `names` after both are normalized:
 *
 * - tashkeel and every other combining mark, tatweel, bidi marks and other
 *   invisible format characters, spaces, `_`, and `-` are removed;
 * - `أ`, `إ`, and `آ` become `ا`, and the hamza seats `ؤ` and `ئ` become `و`
 *   and `ي`;
 * - `ى` and Persian `ی` become `ي`, and `ة` becomes `ه`;
 * - presentation and other compatibility forms become plain letters, and
 *   letters are lower-cased and lose their accents.
 *
 * The first column to match a key takes it, and a later one is listed in
 * `unknown`. Blank headers are ignored. Where two keys claim one name, the
 * later key has it.
 */
export function matchHeaders<S extends CsvSchema>(
  headers: readonly string[],
  schema: S,
): HeaderMatch<keyof S & string> {
  const keys = Object.keys(schema)
  const columns: Record<string, number> = {}
  const owners = new Map<string, string>()
  const unknown: string[] = []
  for (const key of keys) {
    columns[key] = -1
    for (const name of [key].concat(columnOf(schema[key]).names || [])) owners.set(foldHeader(name), key)
  }
  headers.forEach((header, index) => {
    const folded = foldHeader(header)
    const key = owners.get(folded)!
    if (!folded) return
    if (columns[key]! < 0) columns[key] = index
    else unknown.push(header)
  })
  return {
    columns,
    missing: keys.filter(key => columns[key]! < 0 && columnOf(schema[key]).required !== false),
    unknown,
  } as HeaderMatch<keyof S & string>
}

/**
 * Read a cell as a number, or return `null` when it is not one.
 *
 * - Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits are folded to ASCII, and
 *   bidi marks and outer spaces are dropped.
 * - `٫` (U+066B) is the decimal separator. `٬` (U+066C), spaces, and `'` are
 *   thousands separators, checked to sit before groups of three digits.
 * - `.` is the decimal separator and `,` (or `،`) the thousands separator,
 *   except where only the other reading fits: `1.234,56`, `12,5`, and
 *   `1.234.567` are read as `1234.56`, `12.5`, and `1234567`. `1,234` is one
 *   thousand two hundred thirty-four and `1.234` is one and a fraction.
 * - A minus sign (`-` or `−`) may lead or trail (`١٢٣-`), and accounting
 *   parentheses `(123)` are negative. A leading `+` is allowed.
 *
 * Empty text, letters, currency or percent signs, exponents, and groups that
 * are not three digits give `null`. A finite number is returned as is.
 */
export function toNumber(cell: string | number | null | undefined): number | null {
  if (typeof cell === 'number') return Number.isFinite(cell) ? cell : null
  if (typeof cell !== 'string') return null
  // U+0660–U+0669 and U+06F0–U+06F9 both end in the hex digit they stand for.
  const signed = clean(cell).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) & 15))
  const unsigned = signed.replace(/^\((.*)\)$|^[-\u2212]|[-\u2212]$/, '$1')
  let text = unsigned
    .replace(/^\+/, '')
    .trim()
    .replace(/[\s\u066C'\u2019]/g, '_')
    .replace(/\u060C/g, ',')
    .replace(/\u066B/g, '.')
  const dot = text.lastIndexOf('.')
  // The comma is the decimal separator when it comes last and is not plain grouping; dots that repeat are grouping.
  if (text.lastIndexOf(',') > dot ? dot >= 0 || !/^\d{1,3}(,\d{3})+$/.test(text) : text.indexOf('.') < dot) {
    text = text.replace(/[.,]/g, separator => (separator === ',' ? '.' : ','))
  }
  return /^(\d{1,3}([,_]\d{3})+|\d+)?(\.\d*)?$/.test(text) && /\d/.test(text)
    ? (unsigned === signed ? 1 : -1) * +text.replace(/[,_]/g, '') || 0
    : null
}

/**
 * Key every row of a parsed file by the schema and add an empty required cell
 * (`'required'`) and a cell its column's `parse` rejects (`'invalid'`) to the
 * parser's problems, in row order. Internal to `useCsvImport`.
 */
export function checkCsvRows<S extends CsvSchema>(
  parsed: Pick<ParsedCsv, 'rows' | 'rowNumbers' | 'errors'>,
  schema: S,
  columns: Record<string, number>,
): { rows: CsvRow<S>[], errors: CsvRowError<keyof S & string>[] } {
  const errors: CsvRowError[] = parsed.errors.slice()
  const rows = parsed.rows.map((cells, index) => {
    const row = parsed.rowNumbers[index]!
    const values: Record<string, unknown> = {}
    for (const key in columns) {
      const column = columnOf(schema[key])
      const cell = cells[columns[key]!] || ''
      const value = values[key] = column.parse ? column.parse(cell) : cell
      const code = !cell ? column.required !== false && 'required' : value == null && 'invalid'
      if (code && columns[key]! >= 0) errors.push({ row, code, key })
    }
    return { row, values }
  })
  return { rows, errors: errors.sort((a, b) => a.row - b.row) } as {
    rows: CsvRow<S>[]
    errors: CsvRowError<keyof S & string>[]
  }
}
