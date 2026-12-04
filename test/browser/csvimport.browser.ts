import { afterEach, beforeEach, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import { decodeCsvBytes, parseArabicCsv, toNumber, useCsvImport } from '../../src'
import type { UseCsvImportReturn } from '../../src'
import { attachHost, removeHosts } from './hosts'

const schema = {
  name: ['الاسم', 'اسم العميل'],
  phone: { names: ['رقم الجوال'] },
  amount: { names: ['المبلغ'], parse: toNumber },
} as const

let pageDir = ''
beforeEach(() => {
  pageDir = document.documentElement.dir
  document.documentElement.dir = 'rtl'
  document.documentElement.lang = 'ar'
})
afterEach(() => {
  removeHosts()
  document.documentElement.dir = pageDir
  document.documentElement.removeAttribute('lang')
})

/** No browser encodes Windows-1256, so invert the browser's own decoder byte by byte. */
function windows1256(text: string) {
  const decoder = new TextDecoder('windows-1256')
  const table = new Map<string, number>()
  for (let byte = 0; byte < 256; byte++) table.set(decoder.decode(new Uint8Array([byte])), byte)
  return Uint8Array.from([...text], char => table.get(char)!)
}

/** Mount a file input and a preview table the way an import screen would. */
function mountImport(): { host: HTMLElement, csv: UseCsvImportReturn<typeof schema>, unmount: () => void } {
  const host = attachHost(document.createElement('div'))
  let csv!: UseCsvImportReturn<typeof schema>
  const app = createApp(
    defineComponent({
      setup() {
        csv = useCsvImport(schema, { previewRows: 2 })
        const onChange = (event: Event): Promise<void> => csv.load((event.target as HTMLInputElement).files?.[0])
        return () => h('section', { 'data-status': csv.status.value }, [
          h('input', { 'type': 'file', 'accept': '.csv', 'aria-label': 'ملف العملاء', onChange }),
          h('table', [
            h('thead', h('tr', csv.headers.value.map(header => h('th', { scope: 'col' }, header)))),
            h('tbody', csv.preview.value.map(row => h('tr', { key: row.row }, [
              h('td', row.values.name),
              h('td', row.values.phone),
              h('td', String(row.values.amount)),
            ]))),
          ]),
          h('ul', csv.errors.value.map(error => h('li', `${error.row}:${error.code}:${error.key ?? ''}`))),
        ])
      },
    }),
  )
  app.mount(host)
  return { host, csv, unmount: () => app.unmount() }
}

/**
 * Put a file in the input the way a file dialog does: a real `FileList` on a
 * real `<input type="file">`, then `change`. (`userEvent.upload` in this
 * vitest version garbles the bytes of a `File` object.)
 */
function pickFile(input: HTMLInputElement, file: File): void {
  const transfer = new DataTransfer()
  transfer.items.add(file)
  input.files = transfer.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

async function waitForStatus(host: HTMLElement, status: string): Promise<void> {
  await expect.poll(() => host.querySelector('section')!.dataset.status, { timeout: 5_000 }).toBe(status)
  await nextTick()
}

const cellTexts = (row: Element): string[] => [...row.children].map(cell => cell.textContent!)

it('reads a Windows-1256 File picked through a file input in a dir="rtl" page', async () => {
  expect(getComputedStyle(document.body).direction).toBe('rtl')
  const { host, csv, unmount } = mountImport()

  try {
    const sheet = [
      'الاســم;رقم الجوّال;المبلغ;ملاحظات',
      '"العتيبي، سلطان";0551234567;"1,250.50";عميل دائم',
      'نورة القحطاني;0509876543;300;',
      ';0561112223;مجاناً;',
      '',
    ].join('\r\n')
    const file = new File([windows1256(sheet)], 'العملاء.csv', { type: 'text/csv' })
    // One byte per character: these really are code page bytes, not UTF-8.
    expect(file.size).toBe(sheet.length)

    const input = host.querySelector('input')!
    pickFile(input, file)
    await waitForStatus(host, 'ready')

    expect(input.files).toHaveLength(1)
    expect(input.files![0]!.name).toBe('العملاء.csv')
    expect(csv.encoding.value).toBe('windows-1256')
    expect(csv.delimiter.value).toBe(';')
    expect(csv.mapping.value).toEqual({
      columns: { name: 0, phone: 1, amount: 2 },
      missing: [],
      unknown: ['ملاحظات'],
    })
    expect(csv.rows.value).toHaveLength(3)

    // The preview is the first two rows, rendered as the Arabic the file holds.
    const headerCells = [...host.querySelectorAll('th')]
    expect(headerCells.map(cell => cell.textContent)).toEqual(['الاســم', 'رقم الجوّال', 'المبلغ', 'ملاحظات'])
    const bodyRows = [...host.querySelectorAll('tbody tr')]
    expect(bodyRows.map(cellTexts)).toEqual([
      ['العتيبي، سلطان', '0551234567', '1250.5'],
      ['نورة القحطاني', '0509876543', '300'],
    ])
    expect([...host.querySelectorAll('li')].map(item => item.textContent)).toEqual([
      '4:required:name',
      '4:invalid:amount',
    ])

    // The page direction reaches the table: the first column sits to the right of the second.
    expect(getComputedStyle(host.querySelector('table')!).direction).toBe('rtl')
    expect(headerCells[0]!.getBoundingClientRect().left).toBeGreaterThan(headerCells[1]!.getBoundingClientRect().right - 1)
  }
  finally {
    unmount()
  }
})

it('reads UTF-8 with a byte order mark, then resets when the input is cleared', async () => {
  const { host, csv, unmount } = mountImport()

  try {
    const input = host.querySelector('input')!
    const file = new File(['\uFEFFاسم العميل\tرقم الجوال\tالمبلغ\r\nهند\t0551112223\t٣٫٥٠\r\n'], 'عملاء.csv')
    // `File` writes the U+FEFF as the three bytes EF BB BF.
    expect([...new Uint8Array(await file.slice(0, 3).arrayBuffer())]).toEqual([0xEF, 0xBB, 0xBF])

    pickFile(input, file)
    await waitForStatus(host, 'ready')

    expect(csv.encoding.value).toBe('utf-8')
    expect(csv.delimiter.value).toBe('\t')
    expect(csv.headers.value).toEqual(['اسم العميل', 'رقم الجوال', 'المبلغ'])
    expect([...host.querySelectorAll('tbody tr')].map(cellTexts)).toEqual([['هند', '0551112223', '3.5']])

    // Clearing the input fires `change` with no file, which goes back to idle.
    input.value = ''
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await waitForStatus(host, 'idle')
    expect(csv.headers.value).toEqual([])
    expect(host.querySelectorAll('tbody tr')).toHaveLength(0)
  }
  finally {
    unmount()
  }
})

it('decodes UTF-16 from Excel "Unicode Text" and the Arabic comma with the browser TextDecoder', async () => {
  const sheet = 'الاسم\tالمبلغ\r\nقلم\t٣٫٥٠\r\n'
  const bytes = new Uint8Array(2 + sheet.length * 2)
  const view = new DataView(bytes.buffer)
  view.setUint16(0, 0xFEFF, true)
  for (let i = 0; i < sheet.length; i++) view.setUint16(2 + i * 2, sheet.charCodeAt(i), true)

  const decoded = decodeCsvBytes(await new Blob([bytes]).arrayBuffer())
  expect(decoded).toEqual({ text: sheet, encoding: 'utf-16le' })
  expect(parseArabicCsv(decoded.text)).toMatchObject({ delimiter: '\t', headers: ['الاسم', 'المبلغ'], rows: [['قلم', '٣٫٥٠']] })

  // 0xA1 is the Arabic comma in Windows-1256, and typed sheets use it between cells.
  const typed = decodeCsvBytes(windows1256('الاسم، المدينة\r\nسارة، القاهرة'))
  expect(typed.encoding).toBe('windows-1256')
  expect(parseArabicCsv(typed.text)).toMatchObject({ delimiter: '،', rows: [['سارة', 'القاهرة']] })
})
