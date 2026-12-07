import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, ref } from 'vue'
import { csvDelimiterFor, downloadCsv, parseArabicCsv, toCsv, useCsvExport } from '../../src'
import { attachHost, removeHosts } from './hosts'

let pageDir = ''
beforeEach(() => {
  pageDir = document.documentElement.dir
  document.documentElement.dir = 'rtl'
  document.documentElement.lang = 'ar'
})
afterEach(() => {
  removeHosts()
  vi.restoreAllMocks()
  document.documentElement.dir = pageDir
  document.documentElement.removeAttribute('lang')
})

/** Capture the Blob and the anchor a download uses, without letting a real download run. */
function captureDownload(): { blob: () => Blob | undefined, anchor: () => HTMLAnchorElement | undefined, revoked: () => number } {
  let blob: Blob | undefined
  let anchor: HTMLAnchorElement | undefined
  let revoked = 0
  vi.spyOn(URL, 'createObjectURL').mockImplementation((value: Blob | MediaSource) => {
    blob = value as Blob
    return 'blob:captured'
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => { revoked++ })
  // The anchor is in the document while click runs (append, click, remove), so read it from the DOM.
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
    anchor = document.querySelector('a[download]') as HTMLAnchorElement
  })
  return { blob: () => blob, anchor: () => anchor, revoked: () => revoked }
}

it('downloads a UTF-8 CSV Blob with the Arabic text and a safe Arabic filename', async () => {
  expect(getComputedStyle(document.body).direction).toBe('rtl')
  const capture = captureDownload()
  const csv = toCsv([{ name: 'قلم رصاص', price: 3.5 }], {
    columns: [{ key: 'name', header: 'الاسم' }, { key: 'price', header: 'السعر' }],
  })

  expect(downloadCsv('العملاء.csv', csv)).toBe(true)

  const blob = capture.blob()!
  expect(blob).toBeInstanceOf(Blob)
  expect(blob.type).toBe('text/csv;charset=utf-8')
  // Blob.text() decodes UTF-8 and drops the BOM; the bytes still carry it.
  expect(await blob.text()).toBe(csv.replace(/^\uFEFF/, ''))
  expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(await blob.arrayBuffer())).toBe(csv)

  // The byte order mark really is the three bytes EF BB BF in the Blob.
  const head = new Uint8Array(await blob.slice(0, 3).arrayBuffer())
  expect([...head]).toEqual([0xEF, 0xBB, 0xBF])

  const anchor = capture.anchor()!
  expect(anchor.download).toBe('العملاء.csv')
  expect(anchor.href).toBe('blob:captured')
  expect(capture.revoked()).toBe(1)
  // The temporary anchor is removed from the document again.
  expect(document.querySelector('a[download="العملاء.csv"]')).toBeNull()
})

it('sanitizes a filename: keeps Arabic, drops path and illegal characters and bidi controls', () => {
  const capture = captureDownload()
  const csv = toCsv([{ a: 1 }])

  downloadCsv('عملاء/2026?.csv', csv)
  expect(capture.anchor()!.download).toBe('عملاء2026.csv')

  downloadCsv('تقرير\u202E.csv', csv)
  expect(capture.anchor()!.download).toBe('تقرير.csv')

  downloadCsv('..', csv)
  expect(capture.anchor()!.download).toBe('export.csv')

  downloadCsv('بيانات', csv)
  expect(capture.anchor()!.download).toBe('بيانات.csv')
})

it('round-trips the exported text through the browser parser', () => {
  const rows = [{ name: 'الشمري, خالد', note: 'شركة "النور"', phone: '0551234567' }]
  const csv = toCsv(rows, { bom: false, guardFormulas: false, keepAsText: ['phone'] })
  const parsed = parseArabicCsv(csv, { delimiter: ',' })
  expect(parsed.rows).toEqual([['الشمري, خالد', 'شركة "النور"', '0551234567']])
  expect(csvDelimiterFor('ar-EG')).toBe(';')
})

it('drives a Vue export button with useCsvExport in a dir="rtl" page', async () => {
  const capture = captureDownload()
  const host = attachHost(document.createElement('div'))
  const rows = ref([{ name: 'قلم', qty: 12 }])
  let download!: (filename?: string) => boolean
  const app = createApp(defineComponent({
    setup() {
      const exporter = useCsvExport(rows, {
        bom: false,
        columns: [{ key: 'name', header: 'الاسم' }, { key: 'qty', header: 'الكمية' }],
      })
      download = exporter.download
      return () => h('section', [
        h('pre', exporter.csv.value),
        h('button', { onClick: () => exporter.download('العملاء.csv') }, 'تصدير'),
      ])
    },
  }))
  app.mount(host)

  try {
    expect(host.querySelector('pre')!.textContent).toBe('الاسم,الكمية\r\nقلم,12\r\n')
    host.querySelector('button')!.click()
    expect(await capture.blob()!.text()).toBe('الاسم,الكمية\r\nقلم,12\r\n')
    expect(capture.anchor()!.download).toBe('العملاء.csv')

    rows.value = [{ name: 'دفتر', qty: 3 }]
    await vi.waitFor(() => expect(host.querySelector('pre')!.textContent).toBe('الاسم,الكمية\r\nدفتر,3\r\n'))
    expect(download('تصدير.csv')).toBe(true)
    expect(await capture.blob()!.text()).toBe('الاسم,الكمية\r\nدفتر,3\r\n')
  }
  finally {
    app.unmount()
  }
})
