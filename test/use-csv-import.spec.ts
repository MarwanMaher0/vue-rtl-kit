// @vitest-environment node
// jsdom 25 has no `Blob.arrayBuffer()`, so the composable is tested with Node's own `File` and `Blob`.
import { describe, expect, it, vi } from 'vitest'
import { effectScope, isReadonly, ref, watch } from 'vue'
import { useCsvImport } from '../src/composables/useCsvImport'
import type { CsvImportStatus, UseCsvImportOptions } from '../src/composables/useCsvImport'
import type { CsvSchema } from '../src/csvimport'
import { toNumber } from '../src/csvimport'

const RLM = '\u200F'

/** Windows-1256 has no encoder in any runtime, so invert the decoder byte by byte. */
const cp1256 = new Map<string, number>()
for (let byte = 0; byte < 256; byte++) {
  cp1256.set(new TextDecoder('windows-1256').decode(new Uint8Array([byte])), byte)
}
const windows1256 = (text: string): BlobPart => Uint8Array.from([...text], char => cp1256.get(char)!)

const csvFile = (content: BlobPart, name = 'العملاء.csv'): File => new File([content], name, { type: 'text/csv' })

/** A blob whose read finishes when the test says so. */
function deferredBlob(content: string): { blob: Blob, finish: () => void, fail: (reason: unknown) => void } {
  let finish!: () => void
  let fail!: (reason: unknown) => void
  const bytes = new TextEncoder().encode(content)
  const pending = new Promise<ArrayBuffer>((resolve, reject) => {
    finish = () => resolve(bytes.buffer as ArrayBuffer)
    fail = reject
  })
  return { blob: { arrayBuffer: () => pending } as unknown as Blob, finish, fail }
}

const schema = {
  name: ['الاسم', 'اسم العميل'],
  phone: { names: ['رقم الجوال', 'الهاتف'] },
  amount: { names: ['المبلغ', 'Amount'], parse: toNumber },
  notes: { names: 'ملاحظات', required: false },
} as const

const SHEET = [
  `${RLM}الإســم;رقم الجوّال;المَبْلَغ;ملاحظات;تاريخ التسجيل`,
  '"العتيبي، سلطان";0551234567;"١٬٢٥٠٫٥٠";عميل دائم;2026-01-04',
  'نورة القحطاني;0509876543;٣٠٠;;2026-02-11',
  ';0561112223;مجاناً;;2026-03-01',
  'خالد الدوسري;;٧٥;"سطر أول\nسطر ثان";2026-03-09',
  '',
].join('\r\n')

describe('useCsvImport', () => {
  it('starts idle with nothing read', () => {
    const csv = useCsvImport(schema)

    expect(csv.status.value).toBe('idle')
    expect(csv.error.value).toBeUndefined()
    expect(csv.encoding.value).toBeUndefined()
    expect(csv.delimiter.value).toBeUndefined()
    expect(csv.headers.value).toEqual([])
    expect(csv.preview.value).toEqual([])
    expect(csv.rows.value).toEqual([])
    expect(csv.errors.value).toEqual([])
    // Matching no headers at all: every required key is missing.
    expect(csv.mapping.value).toEqual({
      columns: { name: -1, phone: -1, amount: -1, notes: -1 },
      missing: ['name', 'phone', 'amount'],
      unknown: [],
    })
  })

  it('reads a File: status, encoding, delimiter, headers, mapping, rows, and row errors', async () => {
    const csv = useCsvImport(schema)
    const seen: CsvImportStatus[] = []
    const stop = watch(csv.status, status => seen.push(status), { flush: 'sync' })

    const loading = csv.load(csvFile(SHEET))
    expect(csv.status.value).toBe('reading')
    expect(csv.headers.value).toEqual([])
    await expect(loading).resolves.toBeUndefined()
    stop()

    expect(seen).toEqual(['reading', 'ready'])
    expect(csv.status.value).toBe('ready')
    expect(csv.error.value).toBeUndefined()
    expect(csv.encoding.value).toBe('utf-8')
    expect(csv.delimiter.value).toBe(';')
    expect(csv.headers.value).toEqual(['الإســم', 'رقم الجوّال', 'المَبْلَغ', 'ملاحظات', 'تاريخ التسجيل'])
    expect(csv.mapping.value).toEqual({
      columns: { name: 0, phone: 1, amount: 2, notes: 3 },
      missing: [],
      unknown: ['تاريخ التسجيل'],
    })
    expect(csv.rows.value).toEqual([
      { row: 2, values: { name: 'العتيبي، سلطان', phone: '0551234567', amount: 1250.5, notes: 'عميل دائم' } },
      { row: 3, values: { name: 'نورة القحطاني', phone: '0509876543', amount: 300, notes: '' } },
      { row: 4, values: { name: '', phone: '0561112223', amount: null, notes: '' } },
      { row: 5, values: { name: 'خالد الدوسري', phone: '', amount: 75, notes: 'سطر أول\nسطر ثان' } },
    ])
    expect(csv.preview.value).toEqual(csv.rows.value)
    expect(csv.errors.value).toEqual([
      { row: 4, code: 'required', key: 'name' },
      { row: 4, code: 'invalid', key: 'amount' },
      { row: 5, code: 'required', key: 'phone' },
    ])
  })

  it('reads a Windows-1256 File saved by Arabic Excel and a plain Blob', async () => {
    const csv = useCsvImport({ name: 'الاسم', city: 'المدينة' })

    await csv.load(csvFile(windows1256('الاسم;المدينة\r\nمحمد عبد الله;الرياض\r\nفاطمة الزهراء;جدة\r\n')))
    expect(csv.encoding.value).toBe('windows-1256')
    expect(csv.delimiter.value).toBe(';')
    expect(csv.rows.value.map(row => row.values)).toEqual([
      { name: 'محمد عبد الله', city: 'الرياض' },
      { name: 'فاطمة الزهراء', city: 'جدة' },
    ])

    await csv.load(new Blob(['\uFEFFالاسم\tالمدينة\nسارة\tالقاهرة\n']))
    expect(csv.encoding.value).toBe('utf-8')
    expect(csv.delimiter.value).toBe('\t')
    expect(csv.rows.value).toEqual([{ row: 2, values: { name: 'سارة', city: 'القاهرة' } }])
  })

  it('carries the parser problems with their file rows, merged in row order', async () => {
    const csv = useCsvImport({ name: 'الاسم', amount: { names: 'المبلغ', parse: toNumber } })

    await csv.load(csvFile('الاسم,المبلغ\nقلم,x\nحاسوب,1,250\n\n,5\n"دفتر'))
    expect(csv.status.value).toBe('ready')
    expect(csv.errors.value).toEqual([
      { row: 2, code: 'invalid', key: 'amount' },
      { row: 3, code: 'too-many-fields' },
      { row: 5, code: 'required', key: 'name' },
      { row: 6, code: 'unclosed-quote' },
      { row: 6, code: 'required', key: 'amount' },
    ])
    expect(csv.rows.value.map(row => row.row)).toEqual([2, 3, 5, 6])
  })

  it('shows the first ten rows in preview by default and follows previewRows', async () => {
    const lines = Array.from({ length: 25 }, (_, index) => `عميل ${index + 1}`)
    const file = csvFile(['الاسم', ...lines].join('\n'))
    const options = ref<UseCsvImportOptions | undefined>()
    const csv = useCsvImport({ name: 'الاسم' }, options)

    await csv.load(file)
    expect(csv.rows.value).toHaveLength(25)
    expect(csv.preview.value).toHaveLength(10)
    expect(csv.preview.value[0]).toEqual({ row: 2, values: { name: 'عميل 1' } })
    expect(csv.preview.value[9]).toEqual({ row: 11, values: { name: 'عميل 10' } })

    options.value = { previewRows: 3 }
    expect(csv.preview.value.map(row => row.values.name)).toEqual(['عميل 1', 'عميل 2', 'عميل 3'])

    options.value = { previewRows: 100 }
    expect(csv.preview.value).toHaveLength(25)

    options.value = { previewRows: 0 }
    expect(csv.preview.value).toEqual([])

    // Not a count: back to the default.
    for (const previewRows of [-1, Number.NaN, undefined]) {
      options.value = { previewRows }
      expect(csv.preview.value).toHaveLength(10)
    }
    expect(csv.rows.value).toHaveLength(25)
  })

  it('follows a schema change without reading the file again', async () => {
    const file = csvFile('الاسم,المبلغ,المدينة\nقلم,٣٫٥٠,الرياض\nدفتر,,جدة\n')
    const read = vi.spyOn(file, 'arrayBuffer')
    const columns = ref<CsvSchema>({ name: 'الاسم' })
    const csv = useCsvImport(columns)

    await csv.load(file)
    expect(csv.mapping.value).toEqual({ columns: { name: 0 }, missing: [], unknown: ['المبلغ', 'المدينة'] })
    expect(csv.rows.value.map(row => row.values)).toEqual([{ name: 'قلم' }, { name: 'دفتر' }])
    expect(csv.errors.value).toEqual([])

    columns.value = { product: 'الاسم', price: { names: 'المبلغ', parse: toNumber }, sku: { names: 'الرمز' } }
    expect(csv.mapping.value).toEqual({
      columns: { product: 0, price: 1, sku: -1 },
      missing: ['sku'],
      unknown: ['المدينة'],
    })
    expect(csv.rows.value.map(row => row.values)).toEqual([
      { product: 'قلم', price: 3.5, sku: '' },
      { product: 'دفتر', price: null, sku: '' },
    ])
    // A column the file does not have is reported once in `missing`, not on every row.
    expect(csv.errors.value).toEqual([{ row: 3, code: 'required', key: 'price' }])
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('accepts the schema and the options as getters and reads the options on each load', async () => {
    const delimiter = ref<string | undefined>('|')
    const encoding = ref<string | undefined>()
    const csv = useCsvImport(() => ({ name: 'الاسم', price: 'السعر' }), () => ({
      delimiter: delimiter.value,
      encoding: encoding.value,
    }))

    await csv.load(csvFile('الاسم|السعر, بالريال\nقلم|3,5'))
    expect(csv.delimiter.value).toBe('|')
    expect(csv.headers.value).toEqual(['الاسم', 'السعر, بالريال'])

    // "ب،" in Windows-1256 is also a valid UTF-8 sequence, so only a forced encoding reads it right.
    const ambiguous = csvFile(Uint8Array.of(0xC8, 0xA1))
    delimiter.value = undefined
    await csv.load(ambiguous)
    expect(csv.encoding.value).toBe('utf-8')
    expect(csv.headers.value).toEqual(['\u0221'])

    encoding.value = 'windows-1256'
    await csv.load(ambiguous)
    expect(csv.encoding.value).toBe('windows-1256')
    expect(csv.headers.value).toEqual(['ب،'])
  })

  it('reports an empty file as ready with an empty error and every required key missing', async () => {
    const csv = useCsvImport(schema)

    await csv.load(csvFile(''))
    expect(csv.status.value).toBe('ready')
    expect(csv.encoding.value).toBe('utf-8')
    expect(csv.delimiter.value).toBe(',')
    expect(csv.headers.value).toEqual([])
    expect(csv.rows.value).toEqual([])
    expect(csv.errors.value).toEqual([{ row: 0, code: 'empty' }])
    expect(csv.mapping.value.missing).toEqual(['name', 'phone', 'amount'])
  })

  it('reset drops the file and returns to idle', async () => {
    const csv = useCsvImport(schema)
    await csv.load(csvFile(SHEET))
    expect(csv.rows.value).toHaveLength(4)

    csv.reset()
    expect(csv.status.value).toBe('idle')
    expect(csv.encoding.value).toBeUndefined()
    expect(csv.delimiter.value).toBeUndefined()
    expect(csv.headers.value).toEqual([])
    expect(csv.preview.value).toEqual([])
    expect(csv.rows.value).toEqual([])
    expect(csv.errors.value).toEqual([])
    expect(csv.mapping.value.columns).toEqual({ name: -1, phone: -1, amount: -1, notes: -1 })

    // The composable can be used again after a reset.
    await csv.load(csvFile('الاسم,الهاتف,المبلغ\nسعد,055,٥'))
    expect(csv.status.value).toBe('ready')
    expect(csv.rows.value).toEqual([{ row: 2, values: { name: 'سعد', phone: '055', amount: 5, notes: '' } }])
  })

  it('load without a file resets, as when a file input is cleared', async () => {
    const csv = useCsvImport(schema)
    await csv.load(csvFile(SHEET))

    await expect(csv.load(null)).resolves.toBeUndefined()
    expect(csv.status.value).toBe('idle')
    expect(csv.rows.value).toEqual([])

    await csv.load(csvFile(SHEET))
    await csv.load(undefined)
    expect(csv.status.value).toBe('idle')
    expect(csv.headers.value).toEqual([])
  })

  it('ignores a read that a reset overtook', async () => {
    const csv = useCsvImport(schema)
    const slow = deferredBlob('الاسم\nقديم')

    const loading = csv.load(slow.blob)
    expect(csv.status.value).toBe('reading')
    csv.reset()
    expect(csv.status.value).toBe('idle')

    slow.finish()
    await loading
    expect(csv.status.value).toBe('idle')
    expect(csv.headers.value).toEqual([])
  })

  it('keeps the newest file when an older read finishes late or fails late', async () => {
    const csv = useCsvImport({ name: 'الاسم' })
    const first = deferredBlob('الاسم\nالأول')
    const second = deferredBlob('الاسم\nالثاني')
    const third = deferredBlob('الاسم\nالثالث')

    const loadingFirst = csv.load(first.blob)
    const loadingSecond = csv.load(second.blob)
    const loadingThird = csv.load(third.blob)

    third.finish()
    await loadingThird
    expect(csv.rows.value).toEqual([{ row: 2, values: { name: 'الثالث' } }])

    first.finish()
    second.fail(new Error('late'))
    await Promise.all([loadingFirst, loadingSecond])
    expect(csv.status.value).toBe('ready')
    expect(csv.error.value).toBeUndefined()
    expect(csv.rows.value).toEqual([{ row: 2, values: { name: 'الثالث' } }])
  })

  it('turns a failed read into the error status and never rejects', async () => {
    const csv = useCsvImport(schema)
    await csv.load(csvFile(SHEET))

    const reason = new DOMException('The file could not be read', 'NotReadableError')
    const broken = deferredBlob('')
    const loading = csv.load(broken.blob)
    broken.fail(reason)
    await expect(loading).resolves.toBeUndefined()

    expect(csv.status.value).toBe('error')
    expect(csv.error.value).toBe(reason)
    // Nothing of the earlier file is left behind.
    expect(csv.encoding.value).toBeUndefined()
    expect(csv.delimiter.value).toBeUndefined()
    expect(csv.headers.value).toEqual([])
    expect(csv.rows.value).toEqual([])
    expect(csv.errors.value).toEqual([])

    // A value that cannot be read at all (no `arrayBuffer`) is an error too, not a throw.
    await expect(csv.load({} as Blob)).resolves.toBeUndefined()
    expect(csv.status.value).toBe('error')
    expect(csv.error.value).toBeInstanceOf(TypeError)

    await csv.load(csvFile(SHEET))
    expect(csv.status.value).toBe('ready')
    expect(csv.error.value).toBeUndefined()
  })

  it('returns read-only refs and works outside a component', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const scope = effectScope()
    const csv = scope.run(() => useCsvImport(schema))!

    for (const key of ['status', 'error', 'encoding', 'delimiter', 'headers', 'mapping', 'preview', 'rows', 'errors'] as const) {
      expect(isReadonly(csv[key])).toBe(true)
    }
    await csv.load(csvFile(SHEET))
    expect(csv.status.value).toBe('ready')
    scope.stop()
    // No lifecycle hook was registered, so Vue has nothing to warn about.
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('keeps two imports on one page apart', async () => {
    const customers = useCsvImport({ name: 'الاسم' })
    const products = useCsvImport({ product: 'المنتج' })

    await Promise.all([customers.load(csvFile('الاسم\nهند')), products.load(csvFile('المنتج;السعر\nقلم;3'))])
    expect(customers.rows.value).toEqual([{ row: 2, values: { name: 'هند' } }])
    expect(products.rows.value).toEqual([{ row: 2, values: { product: 'قلم' } }])
    expect(customers.delimiter.value).toBe(',')
    expect(products.delimiter.value).toBe(';')

    customers.reset()
    expect(products.status.value).toBe('ready')
  })
})
