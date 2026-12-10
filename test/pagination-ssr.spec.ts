// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRtl, PaginationNav } from '../src'

it('renders PaginationNav from the root export without a window or document', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const app = createSSRApp({
    render: () => h(PaginationNav, { page: 5, pageCount: 10, locale: 'ar-MA' }),
  })
  const html = await renderToString(app)

  expect(html).toMatch(/<nav\b[^>]*\bdir="rtl"/)
  expect(html).toContain('aria-label="ترقيم الصفحات"')
  expect(html).toContain('lang="ar"')
  expect(html).toMatch(/<button(?=[^>]*data-page="5")(?=[^>]*aria-current="page")(?=[^>]*tabindex="0")[^>]*>٥<\/button>/)
  expect(html.match(/aria-current="page"/g)).toHaveLength(1)
  expect(html.match(/tabindex="0"/g)).toHaveLength(1)
  expect(html.match(/aria-hidden="true"[^>]*>…<\/span>/g)).toHaveLength(2)
})

it('registers PaginationNav globally and renders it with the server app locale', async () => {
  const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
  const app = createSSRApp(defineComponent({ template: '<PaginationNav :page-count="1" />' }))
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('aria-label="ترقيم الصفحات"')
    expect(html).toContain('lang="ar"')
    expect(html).toContain('dir="rtl"')
    expect(html).toMatch(/<button[^>]*data-page="1"[^>]*>١<\/button>/)
    expect(html.match(/<button [^>]*\bdisabled(?:="")?(?=[\s>])/g)).toHaveLength(2)
  }
  finally {
    rtl.dispose()
  }
})
