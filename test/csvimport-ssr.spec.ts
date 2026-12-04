// @vitest-environment node
/**
 * CSV decoding, parsing, header matching, number folding, and `useCsvImport`
 * must work cleanly during SSR with no `window` or `document`.
 */
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports src/csvimport on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const mod = await import('../src/csvimport')
  const bytes = new TextEncoder().encode('\uFEFFالاسم;المبلغ\r\nقلم رصاص;٣٫٥٠\r\n')
  const decoded = mod.decodeCsvBytes(bytes)
  expect(decoded).toEqual({ text: 'الاسم;المبلغ\r\nقلم رصاص;٣٫٥٠\r\n', encoding: 'utf-8' })

  const parsed = mod.parseArabicCsv(decoded.text)
  expect(parsed).toEqual({
    headers: ['الاسم', 'المبلغ'],
    rows: [['قلم رصاص', '٣٫٥٠']],
    delimiter: ';',
    errors: [],
    rowNumbers: [2],
  })
  expect(mod.matchHeaders(parsed.headers, { name: ['الإسم'], amount: ['المبلغ'] })).toEqual({
    columns: { name: 0, amount: 1 },
    missing: [],
    unknown: [],
  })
  expect(mod.toNumber(parsed.rows[0]![1])).toBe(3.5)
})

it('renders a component using useCsvImport during SSR without DOM access', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const { useCsvImport, toNumber } = await import('../src')

  const app = createSSRApp(
    defineComponent({
      setup() {
        const csv = useCsvImport({ name: ['الاسم'], amount: { names: ['المبلغ'], parse: toNumber } })
        const onChange = (event: Event): Promise<void> => csv.load((event.target as HTMLInputElement).files?.[0])
        return () => h('form', { 'dir': 'rtl', 'data-status': csv.status.value }, [
          h('input', { type: 'file', accept: '.csv', onChange }),
          h('output', `${csv.mapping.value.missing.join('، ')} | ${csv.preview.value.length} | ${csv.errors.value.length}`),
        ])
      },
    }),
  )

  const html = await renderToString(app)
  expect(html).toContain('data-status="idle"')
  expect(html).toContain('<output>name، amount | 0 | 0</output>')
})

it('reads a file on the server, where a Blob comes from an upload', async () => {
  expect(typeof window).toBe('undefined')

  const { useCsvImport } = await import('../src')
  const csv = useCsvImport({ name: ['الاسم'], city: ['المدينة'] })
  await csv.load(new Blob(['الاسم,المدينة\nمريم,الدوحة\n']))

  expect(csv.status.value).toBe('ready')
  expect(csv.rows.value).toEqual([{ row: 2, values: { name: 'مريم', city: 'الدوحة' } }])
})
