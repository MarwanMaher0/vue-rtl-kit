/**
 * Compile-time checks for toCsv, csvDelimiterFor, downloadCsv, and
 * useCsvExport against the built declarations (ESM and CommonJS twins).
 */
import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'
import { csvDelimiterFor, downloadCsv, toCsv, useCsvExport } from 'vue-rtl-kit'
import type {
  CsvExportColumn,
  CsvExportColumnSpec,
  CsvExportOptions,
  CsvExportRow,
  UseCsvExportReturn,
} from 'vue-rtl-kit'

const objectRows: CsvExportRow[] = [{ name: 'قلم', qty: 12, price: 3.5 }]
const arrayRows: CsvExportRow[] = [['قلم', 12], ['دفتر', 3]]
const mixed: CsvExportRow[] = [{ name: 'قلم' }, ['دفتر', 3]]

export const plain: string = toCsv(objectRows)
export const withOptions: string = toCsv(objectRows, {
  columns: ['name', 'qty'],
  delimiter: ';',
  bom: false,
  eol: '\n',
  locale: 'ar-EG',
  guardFormulas: true,
  keepAsText: ['name'],
})
export const arrays: string = toCsv(arrayRows)
export const mixedOut: string = toCsv(mixed)

const column: CsvExportColumn = { key: 'name', header: 'الاسم', numeric: false, text: true }
const numericColumn: CsvExportColumn = { key: 'price', header: 'السعر', numeric: true }
const indexColumn: CsvExportColumn = { key: 0, header: 'الاسم' }
const specs: CsvExportColumnSpec[] = ['name', 0, column, numericColumn, indexColumn]
export const fromSpecs: string = toCsv(objectRows, { columns: specs })

const options: CsvExportOptions = { columns: [column], keepAsText: ['name', 0] }
export const fromOptions: string = toCsv(objectRows, options)

// @ts-expect-error rows are required
toCsv()
// @ts-expect-error a string is not rows
toCsv('الاسم,السعر')
// @ts-expect-error delimiter must be a string
toCsv(objectRows, { delimiter: 44 })
// @ts-expect-error bom must be a boolean
toCsv(objectRows, { bom: 'yes' })
// @ts-expect-error a column key is a string or number, not a boolean
toCsv(objectRows, { columns: [{ key: true }] })
// @ts-expect-error keepAsText is a list of keys
toCsv(objectRows, { keepAsText: 'name' })

export const delimiter: string = csvDelimiterFor('de-DE')
export const defaultDelimiter: string = csvDelimiterFor()
// @ts-expect-error locale must be a string
csvDelimiterFor(49)

export const triggered: boolean = downloadCsv('العملاء.csv', plain)
// @ts-expect-error filename is required
downloadCsv()
// @ts-expect-error csv must be a string
downloadCsv('العملاء.csv', 12)

const rowsRef = ref<CsvExportRow[]>(objectRows)
const optionsRef = ref<CsvExportOptions>({ bom: false })
const api: UseCsvExportReturn = useCsvExport(rowsRef, optionsRef)
export const csvRef: ComputedRef<string> = api.csv
export const downloadFn: (filename?: string) => boolean = api.download
export const downloaded: boolean = api.download('العملاء.csv')
export const downloadedDefault: boolean = api.download()

export const fromGetter: UseCsvExportReturn = useCsvExport(() => objectRows, () => ({ delimiter: ';' }))
export const fromComputed: UseCsvExportReturn = useCsvExport(computed(() => objectRows))
export const fromNull: UseCsvExportReturn = useCsvExport(null)
export const fromUndefined: UseCsvExportReturn = useCsvExport(undefined)
export const nullableRows: UseCsvExportReturn = useCsvExport(ref<CsvExportRow[] | null>(null))

// @ts-expect-error csv is read-only
api.csv.value = 'x'
// @ts-expect-error rows are required
useCsvExport()
// @ts-expect-error a number is not rows
useCsvExport(12)
