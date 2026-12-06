// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRtl, SmsCounter, smsInfo, suggestGsm7, useSmsCounter } from '../src'

it('imports and renders the SMS helpers on the server with an empty live region', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  expect(smsInfo(suggestGsm7('“Hi”')).encoding).toBe('gsm7')

  const rtl = createRtl({ defaultLocale: 'ar-u-nu-arab' })
  const app = createSSRApp({
    setup() {
      const text = ref('م'.repeat(71))
      const { label } = useSmsCounter(text)
      return () => h('div', [
        h('p', label.value),
        h(SmsCounter, { text: text.value }),
      ])
    },
  }).use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('<p>عدد أجزاء الرسالة: ٢، الوحدات المتبقية: ٦٣</p>')
    expect(html).toContain('<span lang="ar" dir="auto">عدد أجزاء الرسالة: ٢، الوحدات المتبقية: ٦٣</span>')
    expect(html).toMatch(/<span role="status" aria-live="polite" aria-atomic="true"[^>]*><\/span>/)
  }
  finally {
    rtl.dispose()
  }
})
