// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRtl } from '../src/core'

it('imports and renders useQuantity without a window or a document', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { convertQuantity, formatQuantity, parseQuantity } = await import('../src/units')
  const { useQuantity } = await import('../src/composables/useQuantity')
  expect(parseQuantity('٥ كم')).toEqual({ ok: true, value: 5, unit: 'km', dimension: 'length' })
  expect(convertQuantity(5, 'km', 'mi')).toBe(3.10685596119)
  expect(formatQuantity(5, 'km', { locale: 'ar' })).toBe('\u2067٥ كم\u2069')

  const html = await renderToString(createSSRApp({
    setup() {
      const text = shallowRef('٥ كم')
      const { converted, formatted, error } = useQuantity(text, { to: 'mi', locale: 'ar-EG' })
      return () => h('p', { 'dir': 'rtl', 'data-value': String(converted.value), 'data-error': String(error.value) }, formatted.value)
    },
  }))
  expect(html).toBe('<p dir="rtl" data-value="3.10685596119" data-error="null">\u2067٣٫١٠٧ ميل\u2069</p>')
})

it('uses the locale of the server app when none is passed', async () => {
  const { useQuantity } = await import('../src/composables/useQuantity')
  const rtl = createRtl({ locales: { 'en': 'ltr', 'ar-SA': 'rtl' }, defaultLocale: 'ar-SA', syncDocument: false })
  const app = createSSRApp({
    setup() {
      const { formatted } = useQuantity(() => '2.5 feddan', { to: 'm2', unitDisplay: 'long' })
      return () => h('p', formatted.value)
    },
  })
  app.use(rtl)
  try {
    expect(await renderToString(app)).toBe('<p>\u2067١٠٬٥٠٢٫٠٧٥ متر مربع\u2069</p>')
  }
  finally {
    rtl.dispose()
  }
})

it('is importable from the root entry on the server', async () => {
  const kit = await import('../src')
  expect(typeof kit.useQuantity).toBe('function')
  expect(kit.useQuantity('70 F', { to: 'celsius' }).formatted.value).toBe('\u206621.111°C\u2069')
  expect(Object.keys(kit.UNIT_DIMENSIONS)).toHaveLength(26)
})
