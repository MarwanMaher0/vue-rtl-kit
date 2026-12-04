// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useHijriDate } from '../src/composables/useHijriDate'
import { createRtl } from '../src/core'
import { formatHijri, fromHijri, toHijri } from '../src/hijri'

it('imports and renders Hijri dates on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(toHijri(new Date(2024, 2, 11))).toMatchObject({ year: 1445, month: 9, day: 1 })
  expect(fromHijri(1445, 9, 1).getHours()).toBe(0)
  expect(formatHijri(new Date(2024, 2, 11), { locale: 'ar', style: 'long' })).toContain('رمضان')

  const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
  const app = createSSRApp(defineComponent({
    setup() {
      const date = ref(new Date(2024, 2, 11))
      const { parts, formatted } = useHijriDate(date)
      return () => h('p', {
        dir: 'rtl',
        lang: 'ar',
        'data-year': String(parts.value?.year),
      }, formatted.value)
    },
  }))
  app.use(rtl)
  const html = await renderToString(app)
  rtl.dispose()

  expect(html).toContain('data-year="1445"')
  expect(html).toContain('رمضان')
})
