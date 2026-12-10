// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRtl } from '../src/core'

it('imports the calendar grid without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const { buildMonthGrid, moveFocus, useCalendarGrid } = await import('../src')
  const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA' })
  expect(weeks).toHaveLength(5)
  expect(weeks.flat().filter(cell => cell.inMonth)).toHaveLength(29)

  const next = moveFocus(new Date(2025, 2, 10), 'ArrowLeft', { dir: 'rtl', calendar: 'hijri' })
  expect([next.getFullYear(), next.getMonth(), next.getDate()]).toEqual([2025, 2, 11])

  // Outside a component and with no DOM: state, selection and month moves all work.
  const model = ref<Date | null>(null)
  const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', today: '2025-03-10', modelValue: model })
  expect(grid.title.value).toBe('رمضان ١٤٤٦ هـ')
  expect(grid.select(new Date(2025, 2, 12))).toBe(true)
  expect(model.value!.getDate()).toBe(12)
  grid.nextMonth()
  expect(grid.title.value).toBe('شوال ١٤٤٦ هـ')
})

it('renders the grid table on the server with one tab stop', async () => {
  const { useCalendarGrid } = await import('../src')
  const rtl = createRtl({ locales: { en: 'ltr', 'ar-SA': 'rtl' }, defaultLocale: 'ar-SA', syncDocument: false })
  const app = createSSRApp(defineComponent({
    setup() {
      const grid = useCalendarGrid({
        calendar: 'hijri',
        today: '2025-03-10',
        modelValue: new Date(2025, 2, 12),
        min: '2025-03-02',
      })
      return () => h('table', { ...grid.gridAttrs.value, onKeydown: grid.onKeydown }, [
        h('caption', grid.title.value),
        h('thead', h('tr', grid.weekdayNames.value.map(name => h('th', { scope: 'col', abbr: name.long }, name.narrow)))),
        h('tbody', grid.weeks.value.map(week => h('tr', week.map(cell =>
          h('td', { ...cell.attrs, onClick: () => grid.select(cell.date) }, String(cell.hijri!.d)))))),
      ])
    },
  }))
  app.use(rtl)
  const html = await renderToString(app)
  rtl.dispose()

  expect(html).toContain('<table role="grid" dir="rtl" lang="ar-SA" aria-label="رمضان ١٤٤٦ هـ">')
  expect(html).toContain('<caption>رمضان ١٤٤٦ هـ</caption>')
  expect(html).toContain('<th scope="col" abbr="الأحد">ح</th>')
  expect(html.match(/<tr>/g)).toHaveLength(6)
  expect(html.match(/<td /g)).toHaveLength(35)

  // Roving tabindex: the selected day is the only tab stop.
  expect(html.match(/tabindex="0"/g)).toHaveLength(1)
  expect(html.match(/tabindex="-1"/g)).toHaveLength(34)
  expect(html).toContain(
    '<td tabindex="0" data-date="2025-03-12" aria-label="الأربعاء، ١٢ رمضان ١٤٤٦ هـ" aria-selected="true">12</td>',
  )
  expect(html).toContain(
    '<td tabindex="-1" data-date="2025-03-10" aria-label="الاثنين، ١٠ رمضان ١٤٤٦ هـ" aria-selected="false" aria-current="date">10</td>',
  )
  // Days before `min` are disabled and cannot be selected.
  expect(html).toContain(
    '<td tabindex="-1" data-date="2025-03-01" aria-label="السبت، ١ رمضان ١٤٤٦ هـ" aria-disabled="true">1</td>',
  )
  expect(html.match(/aria-disabled="true"/g)).toHaveLength(7)
  // No handlers and no `undefined` attributes leak into the markup.
  expect(html).not.toMatch(/onkeydown|onclick|undefined/i)
})

it('renders dir="rtl" from the locale alone, and moves the right way with nothing to measure', async () => {
  expect(typeof getComputedStyle).toBe('undefined')
  const { useCalendarGrid } = await import('../src')
  const table = (locale: string, dir?: 'ltr' | 'rtl'): Promise<string> => renderToString(createSSRApp(defineComponent({
    setup() {
      const grid = useCalendarGrid({ calendar: 'gregory', locale, dir, today: '2025-03-10', modelValue: null })
      return () => h('table', grid.gridAttrs.value, h('caption', grid.title.value))
    },
  })))

  // No createRtl() store and no <RtlProvider>: the locale is all there is.
  expect(await table('ar-SA')).toBe('<table role="grid" dir="rtl" lang="ar-SA" aria-label="مارس ٢٠٢٥"><caption>مارس ٢٠٢٥</caption></table>')
  expect(await table('fa')).toContain('<table role="grid" dir="rtl" lang="fa"')
  expect(await table('he')).toContain('<table role="grid" dir="rtl" lang="he"')
  expect(await table('en')).toContain('<table role="grid" dir="ltr" lang="en"')
  expect(await table('ar-SA', 'ltr')).toContain('<table role="grid" dir="ltr" lang="ar-SA"')
  expect(await table('en', 'rtl')).toContain('<table role="grid" dir="rtl" lang="en"')

  const press = (locale: string, key: string, dir?: 'ltr' | 'rtl'): number => {
    const grid = useCalendarGrid({ calendar: 'gregory', locale, dir, today: '2025-03-10', modelValue: null })
    let prevented = 0
    grid.onKeydown({ key, defaultPrevented: false, currentTarget: null, target: null, preventDefault: () => { prevented += 1 } } as unknown as KeyboardEvent)
    expect(prevented).toBe(1)
    return grid.focused.value.getDate()
  }
  for (const locale of ['ar-SA', 'fa', 'he']) {
    expect(press(locale, 'ArrowLeft')).toBe(11)
    expect(press(locale, 'ArrowRight')).toBe(9)
    expect(press(locale, 'ArrowLeft', 'ltr')).toBe(9)
  }
  expect(press('en', 'ArrowLeft')).toBe(9)
  expect(press('en', 'ArrowRight')).toBe(11)
  expect(press('en', 'ArrowLeft', 'rtl')).toBe(11)
})
