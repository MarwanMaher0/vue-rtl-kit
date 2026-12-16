// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders the stack, CSS and preloads without a document', async () => {
  expect(typeof document).toBe('undefined')
  const { detectFontSupport, useArabicFont } = await import('../src')
  expect(await detectFontSupport('Cairo')).toEqual({ loaded: false, via: 'none' })
  const options = { family: 'Cairo', files: [{ src: '/ar.woff2' }], preload: true }
  const standalone = useArabicFont(options)
  const html = await renderToString(createSSRApp({
    setup() {
      const { head, css, stack, ready } = useArabicFont(options)
      expect(head.style).toEqual([{ innerHTML: css }])
      expect(head.link[0]?.href).toBe('/ar.woff2')
      expect(head).toEqual(standalone.head)
      return () => h('p', { dir: 'rtl', style: { fontFamily: stack } }, String(ready.value))
    },
  }))
  expect(html).toContain('font-family:&quot;Cairo&quot;')
  expect(html).toContain('>false</p>')
})
