// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders useTimeInput without a DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { formatTimeOfDay, parseTimeInput, stepTime } = await import('../src/timeinput')
  const { useTimeInput } = await import('../src/composables/useTimeInput')
  expect(parseTimeInput('٣:٣٠ م')).toEqual({ ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' })
  expect(formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: false })).toBe('٣:٣٠ م')
  expect(stepTime({ hour: 23, minute: 59 }, { unit: 'minute', delta: 1 })).toEqual({ hour: 0, minute: 0, second: 0 })

  const html = await renderToString(createSSRApp({
    setup() {
      const text = ref('10:60')
      const { inputAttrs, error, announcement } = useTimeInput(text, { locale: 'ar' })
      return () => h('label', { dir: 'rtl' }, [
        h('input', { ...inputAttrs.value, value: text.value }),
        h('span', { 'aria-live': 'polite' }, announcement.value),
        h('small', error.value ?? ''),
      ])
    },
  }))
  expect(html).toBe('<label dir="rtl"><input dir="auto" aria-invalid="true" value="10:60"><span aria-live="polite"></span><small>range</small></label>')
})

it('is exported from the package entry during SSR', async () => {
  const entry = await import('../src')
  expect(typeof entry.parseTimeInput).toBe('function')
  expect(typeof entry.formatTimeOfDay).toBe('function')
  expect(typeof entry.stepTime).toBe('function')
  expect(typeof entry.useTimeInput).toBe('function')
})
