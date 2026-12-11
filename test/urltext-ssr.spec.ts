// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and runs urltext helpers and useLinkify in Node SSR without window or document', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const {
    LRI,
    PDI,
    displayUrl,
    findUrls,
    isMixedScriptHost,
    linkifyArabic,
    useLinkify,
  } = await import('../src')

  expect(findUrls('زر https://example.com، الآن')).toHaveLength(1)
  expect(displayUrl('https://xn--mgbh0fb.xn--mgberp4a5d4ar')).toBe(`${LRI}https://مثال.السعودية${PDI}`)
  expect(isMixedScriptHost('xn--pple-43d.com')).toBe(true)
  expect(linkifyArabic('javascript:alert(1)')).toEqual([{ type: 'text', text: 'javascript:alert(1)' }])

  const html = await renderToString(createSSRApp({
    setup() {
      const body = ref('راجع https://example.com/docs?q=1#top، ثم أكمل.')
      const segments = useLinkify(body)
      return () => h(
        'p',
        { dir: 'rtl', lang: 'ar' },
        segments.value.map((seg, i) =>
          seg.type === 'link'
            ? h('a', { key: i, href: seg.href }, seg.text)
            : seg.text,
        ),
      )
    },
  }))

  expect(html).toContain('<p dir="rtl" lang="ar">')
  expect(html).toContain(`<a href="https://example.com/docs?q=1#top">${LRI}https://example.com/docs?q=1#top${PDI}</a>، ثم أكمل.</p>`)
})
