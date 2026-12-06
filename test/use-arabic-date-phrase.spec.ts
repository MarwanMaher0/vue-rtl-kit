// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { parseArabicDatePhrase, useArabicDatePhrase } from '../src'

const now = new Date('2024-03-06T12:00:00Z')

it('updates result, date and preview when text and options change', () => {
  const text = ref('بكرة')
  const options = ref({ now, timeZone: 'UTC', locale: 'en-GB' })
  const { result, date, preview } = useArabicDatePhrase(text, options)

  expect(result.value).toMatchObject({ ok: true, precision: 'day' })
  expect(date.value?.toISOString()).toBe('2024-03-07T00:00:00.000Z')
  expect(preview.value).toBe('7 Mar 2024')

  options.value.timeZone = 'Asia/Riyadh'
  text.value = 'هذا المساء'
  expect(result.value).toMatchObject({ ok: true, precision: 'range' })
  expect(date.value?.toISOString()).toBe('2024-03-06T15:00:00.000Z')
  expect(preview.value).toContain('18:00')
  expect(preview.value).toContain('20:59')

  text.value = 'لا يوجد موعد'
  expect(result.value).toEqual({ ok: false })
  expect(date.value).toBeNull()
  expect(preview.value).toBe('')
})

it('imports the package and renders an Arabic preview with no DOM', async () => {
  expect(typeof document).toBe('undefined')
  expect(typeof window).toBe('undefined')
  expect(parseArabicDatePhrase('غدًا', { now, timeZone: 'UTC' }).ok).toBe(true)
  const app = createSSRApp({
    setup() {
      const { preview } = useArabicDatePhrase(ref('الخميس القادم'), { now, timeZone: 'UTC', locale: 'ar-u-nu-arab' })
      return () => h('output', { dir: 'rtl' }, preview.value)
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('<output dir="rtl">')
  expect(html).toContain('١٤')
})
