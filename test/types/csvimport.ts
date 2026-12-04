/**
 * Compile-time checks for decodeCsvBytes, parseArabicCsv, matchHeaders,
 * toNumber, and useCsvImport against the built declarations (ESM and
 * CommonJS twins).
 */
import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  decodeCsvBytes,
  matchHeaders,
  parseArabicCsv,
  toNumber,
  useCsvImport,
} from 'vue-rtl-kit'
import type {
  CsvBytes,
  CsvColumn,
  CsvColumnSpec,
  CsvEncoding,
  CsvImportStatus,
  CsvParseError,
  CsvParseErrorCode,
  CsvRecord,
  CsvRow,
  CsvRowError,
  CsvRowErrorCode,
  CsvSchema,
  CsvValue,
  DecodeCsvOptions,
  DecodedCsv,
  HeaderMatch,
  ParseCsvOptions,
  ParsedCsv,
  UseCsvImportOptions,
  UseCsvImportReturn,
} from 'vue-rtl-kit'

const fromBuffer: CsvBytes = new ArrayBuffer(8)
const fromView: CsvBytes = new Uint8Array(8)
const fromArray: CsvBytes = [0xEF, 0xBB, 0xBF]
const decodeOptions: DecodeCsvOptions = { encoding: 'windows-1256', fallback: 'iso-8859-6' }

export const decoded: DecodedCsv = decodeCsvBytes(fromBuffer)
export const decodedView: DecodedCsv = decodeCsvBytes(fromView, decodeOptions)
export const decodedArray: DecodedCsv = decodeCsvBytes(fromArray, {})
export const text: string = decoded.text
export const encoding: CsvEncoding = decoded.encoding
export const known: CsvEncoding[] = ['utf-8', 'utf-16le', 'utf-16be', 'windows-1256', 'iso-8859-6']

// @ts-expect-error bytes are required
decodeCsvBytes()
// @ts-expect-error text is not bytes
decodeCsvBytes('الاسم,السعر')
// @ts-expect-error encoding must be a string label
decodeCsvBytes(fromView, { encoding: 1256 })

const parseOptions: ParseCsvOptions = { delimiter: ';' }
export const parsed: ParsedCsv = parseArabicCsv('الاسم;السعر\nقلم;٣٫٥٠', parseOptions)
export const sniffed: ParsedCsv = parseArabicCsv('الاسم،السعر')
export const headers: string[] = parsed.headers
export const cells: string[][] = parsed.rows
export const delimiter: string = parsed.delimiter
export const rowNumbers: number[] = parsed.rowNumbers
export const parseErrors: CsvParseError[] = parsed.errors
export const parseCodes: CsvParseErrorCode[] = ['empty', 'unclosed-quote', 'invalid-quote', 'too-many-fields']
export const firstErrorRow: number | undefined = parsed.errors[0]?.row

// @ts-expect-error text must be a string
parseArabicCsv(new Uint8Array(4))
// @ts-expect-error delimiter must be a string
parseArabicCsv('a,b', { delimiter: 44 })
// @ts-expect-error 'required' is a row code, not a parser code
export const notParseCode: CsvParseErrorCode = 'required'

const schema = {
  name: 'الاسم',
  phone: ['رقم الجوال', 'الهاتف'],
  amount: { names: ['المبلغ', 'Amount'], parse: toNumber },
  joined: { names: 'تاريخ التسجيل', required: false, parse: (cell: string) => (cell ? new Date(cell) : undefined) },
  notes: { names: ['ملاحظات'], required: false },
  code: {},
} as const

export const asSchema: CsvSchema = schema
export const asSpec: CsvColumnSpec[] = [schema.name, schema.phone, schema.amount, schema.notes, schema.code]
export const numberColumn: CsvColumn<number | null> = { names: 'المبلغ', parse: toNumber }

export const match: HeaderMatch<'name' | 'phone' | 'amount' | 'joined' | 'notes' | 'code'> = matchHeaders(parsed.headers, schema)
export const nameColumn: number = match.columns.name
export const missing: ('name' | 'phone' | 'amount' | 'joined' | 'notes' | 'code')[] = match.missing
export const unknown: string[] = match.unknown
export const loose: HeaderMatch = matchHeaders(['a', 'b'], { a: 'A' })

// @ts-expect-error 'email' is not a schema key
void match.columns.email
// @ts-expect-error headers must be a list of strings
matchHeaders('الاسم', schema)
// @ts-expect-error a schema entry is a name, a list of names, or a column
matchHeaders(parsed.headers, { name: 5 })

export const n1: number | null = toNumber('١٬٢٣٤٫٥٦')
export const n2: number | null = toNumber(12)
export const n3: number | null = toNumber(null)
export const n4: number | null = toNumber(parsed.rows[0]?.[1])
export const mapped: (number | null)[] = ['١', '٢'].map(toNumber)

// @ts-expect-error toNumber may return null
export const notNullable: number = toNumber('١٢')
// @ts-expect-error a boolean is not a cell
toNumber(true)

type Schema = typeof schema
export const value1: CsvValue<Schema['name']> = 'text'
export const value2: CsvValue<Schema['phone']> = 'text'
export const value3: CsvValue<Schema['amount']> = null
export const value4: CsvValue<Schema['joined']> = new Date()
export const value5: CsvValue<Schema['notes']> = 'text'
export const record: CsvRecord<Schema> = {
  name: 'سلطان',
  phone: '0551234567',
  amount: 1250.5,
  joined: undefined,
  notes: '',
  code: '',
}
// @ts-expect-error amount is number | null, as toNumber returns
export const badValue: CsvValue<Schema['amount']> = '12'

const reactiveSchema = ref<CsvSchema>(schema)
const options = ref<UseCsvImportOptions>({ previewRows: 5, delimiter: ';', encoding: 'windows-1256', fallback: 'windows-1256' })
const api: UseCsvImportReturn<Schema> = useCsvImport(schema, options)

export const statusRef: ComputedRef<CsvImportStatus> = api.status
export const errorRef: ComputedRef<unknown> = api.error
export const encodingRef: ComputedRef<CsvEncoding | undefined> = api.encoding
export const delimiterRef: ComputedRef<string | undefined> = api.delimiter
export const headersRef: ComputedRef<string[]> = api.headers
export const mappingRef: ComputedRef<HeaderMatch<keyof Schema>> = api.mapping
export const previewRef: ComputedRef<CsvRow<Schema>[]> = api.preview
export const rowsRef: ComputedRef<CsvRow<Schema>[]> = api.rows
export const errorsRef: ComputedRef<CsvRowError<keyof Schema>[]> = api.errors
export const loading: Promise<void> = api.load(new Blob(['الاسم\nقلم']))
export const loadingFile: Promise<void> = api.load(new File(['الاسم\nقلم'], 'a.csv'))
export const cleared: Promise<void> = api.load(null)
export const clearedInput: Promise<void> = api.load((document.querySelector('input') as HTMLInputElement).files?.[0])
export const resetResult: void = api.reset()

const firstRow = api.rows.value[0]
if (firstRow) {
  const row: number = firstRow.row
  const name: string = firstRow.values.name
  const phone: string = firstRow.values.phone
  const amount: number | null = firstRow.values.amount
  const joined: Date | undefined = firstRow.values.joined
  const notes: string = firstRow.values.notes
  const code: string = firstRow.values.code
  // @ts-expect-error amount is not a string once toNumber parses it
  const wrong: string = firstRow.values.amount
  void [row, name, phone, amount, joined, notes, code, wrong]
}

const firstError = api.errors.value[0]
if (firstError) {
  const row: number = firstError.row
  const code: CsvRowErrorCode = firstError.code
  const key: keyof Schema | undefined = firstError.key
  void [row, code, key]
}
export const rowCodes: CsvRowErrorCode[] = ['empty', 'unclosed-quote', 'invalid-quote', 'too-many-fields', 'required', 'invalid']
export const statuses: CsvImportStatus[] = ['idle', 'reading', 'ready', 'error']

export const fromRef: UseCsvImportReturn = useCsvImport(reactiveSchema)
export const fromGetter: UseCsvImportReturn<{ name: string }> = useCsvImport(() => ({ name: 'الاسم' }), () => ({ previewRows: 3 }))
export const fromComputed: UseCsvImportReturn = useCsvImport(computed<CsvSchema>(() => schema), computed(() => undefined))

// @ts-expect-error status is read-only
api.status.value = 'ready'
// @ts-expect-error rows are read-only
api.rows.value = []
// @ts-expect-error a schema is required
useCsvImport()
// @ts-expect-error previewRows must be a number
useCsvImport(schema, { previewRows: '5' })
// @ts-expect-error load takes a File or Blob, not text
void api.load('الاسم,السعر')
// @ts-expect-error unknown status
export const badStatus: CsvImportStatus = 'done'
