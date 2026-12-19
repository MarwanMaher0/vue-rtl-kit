// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports combobox helpers and renders the closed popup without a DOM', async () => {
  expect(typeof document).toBe('undefined')
  expect(typeof window).toBe('undefined')
  const { comboboxAnnounce, comboboxAria, comboboxFilter, comboboxKeyboard, useCombobox, ComboBox, RtlProvider } = await import('../src')

  const items = ['أَحْمَد', 'خالد', 'فَاطِمَة']
  expect(comboboxFilter(items, 'احمد')).toEqual([{ item: 'أَحْمَد', index: 0 }])
  expect(comboboxKeyboard('ArrowDown', { open: false, active: null, count: 3 }).open).toBe(true)
  expect(comboboxAria({ id: 'ssr', open: false, active: null }).inputProps['aria-expanded']).toBe('false')
  expect(comboboxAnnounce(2, 'ar')).toBe('نتيجتان')

  // The composable runs on the server: no DOM access, popup closed.
  const query = ref('')
  const combobox = useCombobox<string>({ items, query })
  expect(combobox.open.value).toBe(false)
  expect(combobox.filtered.value).toHaveLength(3)
  expect(combobox.inputProps.value.dir).toBe('ltr')
  expect(combobox.announcement.value).toBe('')
  combobox.inputProps.value.onKeydown({ key: 'ArrowDown', isComposing: false, preventDefault: () => {} } as unknown as KeyboardEvent)
  expect(combobox.open.value).toBe(true)

  const app = createSSRApp({
    render: () => h(RtlProvider, { dir: 'rtl', locale: 'ar' }, () => h(ComboBox, {
      items,
      label: 'المدينة',
      placeholder: 'ابحث',
    })),
  })
  const html = await renderToString(app)
  expect(html).toContain('role="combobox"')
  expect(html).toContain('aria-expanded="false"')
  expect(html).toContain('aria-autocomplete="list"')
  expect(html).toContain('aria-controls="')
  expect(html).toContain('aria-label="المدينة"')
  expect(html).toContain('placeholder="ابحث"')
  expect(html).toContain('dir="rtl"')
  expect(html).toContain('role="status"')
  expect(html).toContain('aria-live="polite"')
  // The popup is closed on the server: no listbox, no options, no scroll.
  expect(html).not.toContain('role="listbox"')
  expect(html).not.toContain('role="option"')
  expect(html).not.toContain('left:')
})

it('server-renders an open popup driven by the composable', async () => {
  const { useCombobox } = await import('../src')
  const app = createSSRApp({
    setup() {
      const combobox = useCombobox<string>({ items: ['أَحْمَد', 'خالد'], query: 'احمد', id: 'open-ssr' })
      combobox.open.value = true
      return () => h('div', [
        h('input', combobox.inputProps.value),
        combobox.open.value && h('div', combobox.listboxProps.value, combobox.filtered.value.map((entry, index) =>
          h('div', { key: entry.index, ...combobox.optionProps(index) }, entry.item))),
      ])
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('aria-expanded="true"')
  expect(html).toContain('id="open-ssr-listbox"')
  expect(html).toContain('id="open-ssr-option-0"')
  expect(html).toContain('أَحْمَد')
})
it('numbers ComboBox ids per app, so every server render produces the same ids', async () => {
  const { ComboBox } = await import('../src')
  const makeApp = () => createSSRApp({
    render: () => h('div', [
      h(ComboBox, { items: ['أَحْمَد'], label: 'الأول' }),
      h(ComboBox, { items: ['خالد'], label: 'الثاني' }),
    ]),
  })
  const first = await renderToString(makeApp())
  const second = await renderToString(makeApp())
  const third = await renderToString(makeApp())
  expect(second).toBe(first)
  expect(third).toBe(first)
  expect(first).toContain('id="rtl-combobox-1"')
  expect(first).toContain('aria-controls="rtl-combobox-1-listbox"')
  expect(first).toContain('id="rtl-combobox-2"')
  expect(first).toContain('aria-controls="rtl-combobox-2-listbox"')
})
