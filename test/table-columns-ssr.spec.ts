// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { ColumnResizer, createRtl, fitColumns, pinOffsets, resizeColumn, resizeKeyboard, useTableColumns } from '../src'

it('imports the table column surface from the root export without a window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  expect(pinOffsets([120, 80], { start: [0] }, 'rtl')[0]).toEqual({ position: 'sticky', insetInlineStart: '0px' })
  expect(resizeColumn(200, { startX: 300, currentX: 260, dir: 'rtl' })).toBe(240)
  expect(resizeKeyboard('ArrowRight', { width: 200, dir: 'rtl' })).toBe(192)
  expect(fitColumns([300, 200], 450)).toEqual([250, 200])
})

it('renders pinned cells and handles to server HTML with logical styles only', async () => {
  const widths = ref([160, 120, 240])
  const app = createSSRApp({
    setup() {
      const { styles, handleProps } = useTableColumns({ widths, pinned: { start: [0], end: [2] }, dir: 'rtl', label: () => 'الاسم' })
      return () => h('table', { dir: 'rtl' }, [
        h('tr', widths.value.map((_, index) => h('th', { style: styles(index) }, [
          'العمود',
          h(ColumnResizer, { modelValue: widths.value[index], dir: 'rtl', min: 100, max: 500, label: 'الاسم' }),
          h('span', { ...handleProps(index) }),
        ]))),
      ])
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('dir="rtl"')
  expect(html).toContain('style="position:sticky;inset-inline-start:0px;z-index:1;inline-size:160px;"')
  expect(html).toContain('style="position:sticky;inset-inline-end:0px;z-index:1;inline-size:240px;"')
  expect(html).toContain('style="inline-size:120px;"')
  expect(html).toContain('role="separator"')
  expect(html).toContain('aria-orientation="vertical"')
  expect(html).toContain('aria-valuenow="160"')
  expect(html).toContain('aria-valuemin="100"')
  expect(html).toContain('aria-valuemax="500"')
  expect(html).toContain('aria-label="الاسم"')
  // No physical placement leaks into the server markup.
  expect(html).not.toMatch(/\bleft:|\bright:|margin-left|margin-right/)
})

it('renders ColumnResizer inside an RTL scope without touching the DOM', async () => {
  const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
  const app = createSSRApp({
    render: () => h('th', { style: 'position: relative' }, [h('span', 'الاسم'), h(ColumnResizer, { modelValue: 900, max: 400 })]),
  })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('aria-valuenow="400"')
    expect(html).toContain('aria-label="Resize column"')
    expect(html).toContain('cursor:col-resize')
    expect(html).toContain('touch-action:none')
  }
  finally {
    rtl.dispose()
  }
})

it('runs useTableColumns during SSR setup, clamping an out-of-bounds model without writing it', async () => {
  const widths = ref([900, 20])
  const app = createSSRApp({
    setup() {
      const { styles, handleProps, dragging } = useTableColumns({ widths, min: 100, max: 400, pinned: { start: [0, 1] } })
      expect(dragging.value).toBeNull()
      return () => h('tr', widths.value.map((_, index) => {
        const { style, ...handle } = handleProps(index)
        return h('td', { style: [styles(index), style], ...handle })
      }))
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('inset-inline-start:400px')
  expect(html).toContain('aria-valuenow="400"')
  expect(html).toContain('aria-valuenow="100"')
  expect(widths.value).toEqual([900, 20])
})
