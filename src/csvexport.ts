/**
 * CSV export for spreadsheets that Arabic users open in Excel.
 *
 * `toCsv` writes rows as RFC 4180 CSV with a UTF-8 byte order mark so Excel
 * reads Arabic instead of mojibake, `csvDelimiterFor` picks the comma or
 * semicolon a locale's Excel expects, and `downloadCsv` saves the text through
 * a Blob with a sanitized Arabic filename. `guardFormulas` neutralizes the
 * OWASP CSV-injection prefixes, and `keepAsText` keeps leading zeros on phone
 * numbers, national IDs and IBANs.
 *
 * Pure and Vue-free: no DOM access at import time, no network calls, and no
 * dependencies. `downloadCsv` touches the DOM only when it is called in a
 * browser and is a no-op on the server. The output round-trips through
 * `parseArabicCsv` in `./csvimport`: the same cells come back (line breaks
 * inside a cell normalize to `\n`, and outer spaces and bidi marks are trimmed
 * by the parser, as they are from any file).
 *
 * `{ toCsv }` and `{ useCsvExport }` each fit under 3 kB gzip, so the code here
 * is written for size.
 */

/** One row to write: an object keyed by column, or an array of cells in column order. */
export type CsvExportRow = Record<string, unknown> | readonly unknown[]

/** A column written out in full. */
export interface CsvExportColumn {
  /** The row key this column reads; for an array row, the zero-based cell index. */
  key: string | number
  /** The header cell, in Arabic or English. Defaults to the key. */
  header?: string
  /**
   * `true` marks the column numeric, so a leading `-` or `+` is read as a sign
   * and kept, not neutralized by `guardFormulas`. A `number` or `bigint` value
   * is always treated as numeric, whatever the column says.
   */
  numeric?: boolean
  /** `true` keeps the cell as text so leading zeros survive, as `keepAsText` does for its keys. */
  text?: boolean
}

/** One column entry: a row key (or array index), or a {@link CsvExportColumn}. */
export type CsvExportColumnSpec = string | number | CsvExportColumn

/** Options for {@link toCsv}. */
export interface CsvExportOptions {
  /**
   * The columns to write, in order, with their headers. Left out (or empty),
   * object rows write every key in first-seen order across all rows, and array
   * rows write every cell with no header row.
   */
  columns?: readonly CsvExportColumnSpec[]
  /**
   * The one-character field separator. Defaults to `csvDelimiterFor(locale)`
   * when `locale` is given, and to `','` otherwise.
   */
  delimiter?: string
  /**
   * Prepend the UTF-8 byte order mark (`U+FEFF`, the bytes `EF BB BF`) so Excel
   * reads the file as UTF-8 and Arabic survives. Defaults to `true`. The mark
   * is only written when there is content.
   */
  bom?: boolean
  /** The row ending. Defaults to `'\r\n'`, the RFC 4180 line break. Written after every row, including the last. */
  eol?: string
  /** A BCP 47 locale used to pick the delimiter when `delimiter` is not given. See {@link csvDelimiterFor}. */
  locale?: string
  /**
   * Neutralize a cell that starts with `=`, `+`, `-`, `@`, tab (`U+0009`) or CR
   * (`U+000D`) by prefixing a single quote (`'`), the OWASP CSV-injection
   * guidance. Defaults to `true`. A `number` or `bigint` value, a `numeric`
   * column, and a string that is entirely a plain decimal number keep their
   * sign, so negative numbers are not broken.
   */
  guardFormulas?: boolean
  /**
   * Row keys (or array indices) whose cells are kept as text: prefixed with a
   * tab and quoted, so Excel reads them as text and leading zeros survive on
   * phone numbers, national IDs and IBANs. `parseArabicCsv` trims the tab back
   * off, so the round trip returns the original cell.
   */
  keepAsText?: readonly (string | number)[]
}

const TAB = '\t'
const BOM = '\uFEFF'
// OWASP CSV injection: a cell that starts with one of these runs as a formula in Excel.
const FORMULA_PREFIX = /^[=+\-@\t\r]/
// A string that is entirely a plain decimal number is a value, not a formula, so it keeps its sign.
const PLAIN_NUMBER = /^[+-]?\d+(\.\d+)?$/

/**
 * The field separator a locale's Excel expects: `';'` where the decimal
 * separator is a comma, and `','` otherwise.
 *
 * The decimal separator is read from `Intl.NumberFormat(locale)`. It is a comma
 * in most European and many other locales — for example `de`, `fr`, `es`, `it`,
 * `pt-BR`, `ru`, `tr`, `nl`, `pl`, `sv`, `fi`, `da`, `nb`, `cs`, `uk`, `vi` and
 * `id` — and the Arabic decimal separator `٫` (`U+066B`) in Arabic and Persian
 * locales such as `ar-SA`, `ar-EG` and `fa-IR`; all of these get `';'`. Locales
 * with a dot decimal separator, such as `en`, `ja`, `zh`, `he` and `hi`, get
 * `','`. A malformed tag, or a runtime without the locale, falls back to `','`.
 * With no argument the runtime's default locale is used.
 */
export function csvDelimiterFor(locale?: string): string {
  try {
    const decimal = new Intl.NumberFormat(locale).formatToParts(1.1).find(part => part.type === 'decimal')?.value
    return decimal === ',' || decimal === '\u066B' ? ';' : ','
  }
  catch {
    return ','
  }
}

/** The text of one cell: ISO 8601 for a `Date`, empty for `null`, `undefined` and non-finite numbers. */
function cellText(value: unknown): string {
  if (value == null) return ''
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString()
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  return String(value)
}

/** Quote a cell per RFC 4180 when it holds the delimiter, a quote, CR or LF; a text-kept cell is always quoted. */
function quote(cell: string, delimiter: string, text: boolean): string {
  if (text || cell.includes('"') || cell.includes(delimiter) || cell.includes('\r') || cell.includes('\n')) {
    return `"${cell.replace(/"/g, '""')}"`
  }
  return cell
}

/** Write one cell: serialize it, guard a formula prefix, keep it as text, then quote it. */
function writeCell(
  value: unknown,
  column: CsvExportColumn | undefined,
  delimiter: string,
  guard: boolean,
  text: boolean,
): string {
  let cell = cellText(value)
  const numeric = typeof value === 'number' || typeof value === 'bigint' || column?.numeric === true
  if (guard && !numeric && cell && FORMULA_PREFIX.test(cell) && !PLAIN_NUMBER.test(cell)) cell = `'${cell}`
  const keep = text && cell !== ''
  if (keep) cell = TAB + cell
  return quote(cell, delimiter, keep)
}

/**
 * Write `rows` as CSV text for an Arabic user's Excel.
 *
 * - Each row is an object keyed by column or an array of cells. `columns` picks
 *   and orders the keys and gives each an Arabic or English `header`; without
 *   it, object rows write every key in first-seen order and array rows write
 *   every cell with no header row. For an array row a column `key` is the
 *   zero-based cell index.
 * - The delimiter is `options.delimiter`, else `csvDelimiterFor(options.locale)`
 *   when a `locale` is given, else `','`. The row ending is `options.eol`
 *   (default `'\r\n'`), written after every row including the last.
 * - A UTF-8 byte order mark is prepended unless `bom: false`, so Excel reads
 *   Arabic. With no rows and no columns the result is `''` (no mark), which
 *   `parseArabicCsv` reports as `'empty'`.
 * - Quoting follows RFC 4180: a cell holding the delimiter, a double quote, CR
 *   or LF is wrapped in double quotes and each inner quote is doubled.
 * - `guardFormulas` (default `true`) prefixes a single quote to a cell that
 *   starts with `=`, `+`, `-`, `@`, tab or CR, so it cannot run as a formula.
 *   A `number` or `bigint`, a `numeric` column, and a plain decimal string keep
 *   their sign, so negative numbers are not broken.
 * - `keepAsText` (and a column's `text: true`) prefixes a tab and quotes the
 *   cell so Excel keeps leading zeros on phone numbers, national IDs and IBANs.
 * - A `Date` is written as ISO 8601 (`toISOString()`); an invalid `Date`,
 *   `null`, `undefined` and a non-finite number are written as an empty cell.
 *
 * The text round-trips through `parseArabicCsv`: the same cells come back. A
 * line break inside a cell reads back as `\n`, outer spaces and bidi marks are
 * trimmed by the parser, and a guarded cell reads back with its leading quote.
 */
export function toCsv(rows: readonly CsvExportRow[], options?: CsvExportOptions): string {
  const o = options || {}
  const delimiter = o.delimiter || (o.locale ? csvDelimiterFor(o.locale) : ',')
  const eol = o.eol ?? '\r\n'
  const guard = o.guardFormulas !== false
  const list = Array.isArray(rows) ? rows : []
  const columns: CsvExportColumn[] = (o.columns?.length ? o.columns : []).map(spec =>
    typeof spec === 'object' && spec !== null ? spec : { key: spec },
  )
  // Without columns, object rows name every key in first-seen order; array rows have no keys and no header.
  const keys: (string | number)[] = columns.length
    ? columns.map(column => column.key)
    : [...new Set(list.flatMap(row => (Array.isArray(row) ? [] : Object.keys(row))))]
  const textKeys = new Set((o.keepAsText || []).map(String))
  const lines: string[] = []

  const header = columns.length
    ? columns.map(column => column.header ?? String(column.key))
    : keys.length ? keys.map(String) : null
  if (header) lines.push(header.map(cell => writeCell(cell, undefined, delimiter, guard, false)).join(delimiter))

  for (const row of list) {
    const isArray = Array.isArray(row)
    const cells = keys.length
      ? keys.map((key, index) => writeCell(
        isArray ? (row as readonly unknown[])[+key] : (row as Record<string, unknown>)[key],
        columns[index],
        delimiter,
        guard,
        textKeys.has(String(key)) || columns[index]?.text === true,
      ))
      : (isArray ? (row as readonly unknown[]).map(value => writeCell(value, undefined, delimiter, guard, false)) : [])
    lines.push(cells.join(delimiter))
  }

  const body = lines.join(eol)
  if (!body) return ''
  return (o.bom !== false ? BOM : '') + body + eol
}

/** Keep Arabic letters, drop path separators, illegal filename characters, control and bidi characters, and ensure `.csv`. */
function safeCsvName(filename: string): string {
  const cleaned = String(filename ?? '')
    .replace(/\p{Cc}/gu, '')
    .replace(/\p{Bidi_Control}/gu, '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/^\.+/, '')
    .trim()
    .replace(/[. ]+$/, '')
  const base = cleaned || 'export'
  return /\.csv$/i.test(base) ? base : `${base}.csv`
}

/**
 * Save `csv` as a browser download through a `Blob`, with a sanitized filename
 * that keeps Arabic letters. Returns `true` when the download was triggered and
 * `false` on the server or anywhere without a DOM, so it is a safe no-op during
 * SSR.
 *
 * The filename loses path separators, the characters Windows forbids
 * (`\ / : * ? " < > |`), control characters and bidi controls (so an RTL override
 * cannot disguise the extension), is trimmed, falls back to `export` when
 * nothing is left, and gains a `.csv` extension when it does not already end in
 * one. The Blob is `text/csv;charset=utf-8`; the CSV text itself carries the
 * byte order mark when `toCsv` wrote one.
 */
export function downloadCsv(filename: string, csv: string): boolean {
  if (typeof document === 'undefined' || !document.body || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false
  }
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = safeCsvName(filename)
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return true
}
