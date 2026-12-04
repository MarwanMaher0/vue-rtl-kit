// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRtl, extractCode, normalizeCodeInput, OTP_BOX_DIRECTION, useOtpInput } from '../src'

it('imports OTP helpers and renders useOtpInput on the server with no DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  expect(OTP_BOX_DIRECTION).toBe('ltr')
  expect(extractCode('رمز التحقق الخاص بك هو ٤٨٢-٩١٠ صالح لمدة 5 دقائق', { length: 6 })).toBe('482910')
  expect(normalizeCodeInput('AB-١٢cd', { length: 6, allowLetters: true })).toBe('AB12cd')

  let completed = ''
  const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
  const app = createSSRApp(defineComponent({
    setup() {
      const code = ref('٤٨٢٩١٠')
      const { boxes, containerProps, complete, focus, clear } = useOtpInput(code, {
        length: 6,
        autoSubmit: true,
        onComplete(value) {
          completed = value
        },
      })
      // Imperative helpers must be safe no-ops on the server.
      focus(2)
      expect(complete.value).toBe(true)
      expect(typeof clear).toBe('function')
      return () => h('form', { dir: 'rtl', lang: 'ar' }, [
        h('div', containerProps, boxes.value.map((box, i) => h('input', { key: i, ...box }))),
      ])
    },
  }))
  app.use(rtl)
  const html = await renderToString(app)
  rtl.dispose()

  expect(completed).toBe('')
  expect(html).toContain('<div role="group" dir="ltr">')
  expect(html).toContain('inputmode="numeric"')
  expect(html).toContain('autocomplete="one-time-code"')
  expect(html).toContain('aria-label="الرقم 1 من 6" value="4"')
  expect(html).toContain('aria-label="الرقم 6 من 6" value="0"')
  // Only the first box receives autocomplete="one-time-code".
  expect(html.match(/autocomplete="one-time-code"/g)).toHaveLength(1)
})
