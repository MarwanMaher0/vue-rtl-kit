// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  createRtl,
  rangeAnnouncement,
  RangeCalendar,
  rangeCellState,
  rangeEdges,
  rangePresetLabel,
  rangePresets,
  rangeSelect,
  RtlProvider,
  useDateRange,
} from '../src'

it('imports date-range helpers on Node without window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const sel = rangeSelect(null, '2025-03-10')
  expect(sel.phase).toBe('picking')
  expect(rangeCellState('2025-03-10', { start: sel.start, end: sel.end })).toBe('single')
  expect(rangeEdges('start', 'rtl').roundInlineStart).toBe(true)
  expect(rangePresets({ today: '2025-03-10', country: 'SA', calendar: 'hijri' }).thisMonth.start.getDate()).toBe(1)
  expect(rangePresetLabel('today', 'ar')).toBe('اليوم')
  expect(rangeAnnouncement({ start: '2025-03-10', end: '2025-03-11' }, { locale: 'ar' })).toContain('يومان')
})

it('renders RangeCalendar on the server with logical properties and dir="rtl"', async () => {
  const rtl = createRtl({ defaultLocale: 'ar-SA', locales: { 'ar-SA': 'rtl', en: 'ltr' } })
  const app = createSSRApp({
    render: () => h(RangeCalendar, {
      modelValue: { start: new Date(2025, 2, 10), end: new Date(2025, 2, 15) },
      calendar: 'hijri',
      country: 'SA',
      month: '2025-03-10',
      today: '2025-03-10',
    }),
  })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('data-range-state="start"')
    expect(html).toContain('border-start-start-radius:9999px')
    expect(html).not.toMatch(/border-(?:top|bottom)-(?:left|right)-radius/)
    expect(html).toContain('أيام')
  }
  finally {
    rtl.dispose()
  }
})

it('renders useDateRange inside RtlProvider and detached outside any app', async () => {
  const Child = defineComponent({
    setup() {
      const range = useDateRange({
        value: ref({ start: null, end: null }),
        month: '2025-03-10',
        today: '2025-03-10',
      })
      return () => h('div', { dir: range.dir.value }, range.announcement.value)
    },
  })
  const app = createSSRApp({
    render: () => h(RtlProvider, { dir: 'rtl', locale: 'ar-EG' }, () => h(Child)),
  })
  const html = await renderToString(app)
  expect(html).toContain('dir="rtl"')
  expect(html).toContain('لم يتم تحديد نطاق تاريخ')

  const detached = useDateRange({
    value: ref({ start: null, end: null }),
    today: '2025-03-10',
  })
  expect(detached.dir.value).toBe('ltr')
  expect(detached.announcement.value).toBe('No date range selected')
})
