// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { computed, effectScope, isReadonly, ref } from 'vue'
import { useCsvExport } from '../src/composables/useCsvExport'
import type { CsvExportOptions, CsvExportRow } from '../src/csvexport'
import { parseArabicCsv } from '../src/csvimport'

const BOM = '\uFEFF'

describe('useCsvExport', () => {
  it('exposes the CSV text of plain rows', () => {
    const { csv } = useCsvExport([{ name: 'قلم', qty: 12 }], { bom: false })
    expect(csv.value).toBe('name,qty\r\nقلم,12\r\n')
  })

  it('follows a rows ref and an options ref', () => {
    const rows = ref<CsvExportRow[]>([{ name: 'قلم' }])
    const options = ref<CsvExportOptions>({ bom: false })
    const { csv } = useCsvExport(rows, options)
    expect(csv.value).toBe('name\r\nقلم\r\n')

    rows.value = [{ name: 'دفتر' }]
    expect(csv.value).toBe('name\r\nدفتر\r\n')

    options.value = { bom: false, columns: [{ key: 'name', header: 'الاسم' }] }
    expect(csv.value).toBe('الاسم\r\nدفتر\r\n')
  })

  it('accepts getters for rows and options', () => {
    const count = ref(1)
    const { csv } = useCsvExport(
      () => [{ n: count.value }],
      () => ({ bom: false, delimiter: ';' }),
    )
    expect(csv.value).toBe('n\r\n1\r\n')
    count.value = 2
    expect(csv.value).toBe('n\r\n2\r\n')
  })

  it('treats null and undefined rows as empty', () => {
    expect(useCsvExport(null).csv.value).toBe('')
    expect(useCsvExport(undefined).csv.value).toBe('')
    const rows = ref<CsvExportRow[] | null>(null)
    const { csv } = useCsvExport(rows)
    expect(csv.value).toBe('')
    rows.value = [{ a: 1 }]
    expect(csv.value).toBe(`${BOM}a\r\n1\r\n`)
  })

  it('round-trips its text through the parser', () => {
    const { csv } = useCsvExport([{ name: 'قلم رصاص', price: 3.5 }], {
      columns: [{ key: 'name', header: 'الاسم' }, { key: 'price', header: 'السعر' }],
    })
    const parsed = parseArabicCsv(csv.value, { delimiter: ',' })
    expect(parsed.headers).toEqual(['الاسم', 'السعر'])
    expect(parsed.rows).toEqual([['قلم رصاص', '3.5']])
  })

  it('download is a no-op on the server and returns false', () => {
    const { download } = useCsvExport([{ name: 'قلم' }])
    expect(typeof document).toBe('undefined')
    expect(download('العملاء.csv')).toBe(false)
    expect(download()).toBe(false)
  })

  it('returns a read-only csv ref and works outside a component', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const scope = effectScope()
    const { csv, download } = scope.run(() => useCsvExport([{ a: 1 }]))!
    expect(isReadonly(csv)).toBe(true)
    expect(csv.value).toBe(`${BOM}a\r\n1\r\n`)
    expect(download()).toBe(false)
    scope.stop()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('works with a computed rows source', () => {
    const source = ref([{ name: 'قلم' }])
    const rows = computed(() => source.value)
    const { csv } = useCsvExport(rows, { bom: false })
    expect(csv.value).toBe('name\r\nقلم\r\n')
    source.value = [{ name: 'دفتر' }, { name: 'ممحاة' }]
    expect(csv.value).toBe('name\r\nدفتر\r\nممحاة\r\n')
  })
})
