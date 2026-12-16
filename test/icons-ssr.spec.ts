// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports the icon helpers, the composable and the component and renders them without a DOM', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const globals = Object.getOwnPropertyNames(globalThis).sort()

  const icons = await import('../src/icons')
  // The Vue-free module adds nothing to the global object when it loads.
  expect(Object.getOwnPropertyNames(globalThis).sort()).toEqual(globals)
  const { useIconMirror } = await import('../src/composables/useIconMirror')
  const { RtlIcon } = await import('../src/components/RtlIcon')
  const entry = await import('../src')
  expect(entry.shouldMirrorIcon).toBe(icons.shouldMirrorIcon)
  expect(entry.registerMirrorRule).toBe(icons.registerMirrorRule)
  expect(entry.iconMirrorStyle).toBe(icons.iconMirrorStyle)
  expect(entry.iconMirrorClass).toBe(icons.iconMirrorClass)
  expect(entry.UnknownIconError).toBe(icons.UnknownIconError)
  expect(entry.useIconMirror).toBe(useIconMirror)
  expect(entry.RtlIcon).toBe(RtlIcon)

  expect(icons.shouldMirrorIcon('mdi:arrow-left')).toBe(true)
  expect(icons.shouldMirrorIcon('mdi:arrow-left', { dir: 'ltr' })).toBe(false)
  expect(icons.shouldMirrorIcon('copyright')).toBe(false)
  expect(icons.iconMirrorStyle('i-lucide-chevron-right', 'rtl')).toEqual({ transform: 'scaleX(-1)' })
  expect(icons.iconMirrorClass('clock', 'rtl')).toBe('')
  expect(() => icons.shouldMirrorIcon('home', { strict: true })).toThrow(icons.UnknownIconError)
  const dispose = icons.registerMirrorRule('app-bike', true)
  expect(icons.shouldMirrorIcon('app-bike')).toBe(true)
  dispose()
  expect(icons.shouldMirrorIcon('app-bike')).toBe(false)

  const render = (defaultLocale: string) => {
    const app = createSSRApp({
      async setup() {
        const back = useIconMirror(() => 'arrow-left')
        // Another request renders while this one waits.
        await Promise.resolve()
        return () => h('p', [
          h('i', { class: ['icon', back.class.value], style: back.style.value }),
          h(RtlIcon, { name: 'chevron-right' }, () => h('svg', { viewBox: '0 0 24 24' })),
          h(RtlIcon, { name: 'clock' }, () => 'c'),
          h(RtlIcon, { name: 'chevron-right', dir: 'ltr' }, () => 'l'),
          h(RtlIcon, { name: 'clock', dir: 'rtl', mirror: true }, () => 'm'),
          h(entry.RtlProvider, { dir: 'ltr', tag: 'b' }, () => h(RtlIcon, { name: 'reply' }, () => 'r')),
        ])
      },
    })
    app.use(entry.createRtl({ locales: ['en', 'ar'], defaultLocale }))
    return renderToString(app)
  }

  const [arabic, english] = await Promise.all([render('ar'), render('en')])
  expect(arabic).toBe(
    '<p><i class="icon rtl-flip" style="transform:scaleX(-1);"></i>'
    + '<span aria-hidden="true" style="display:inline-flex;transform:scaleX(-1);"><svg viewBox="0 0 24 24"></svg></span>'
    + '<span aria-hidden="true" style="display:inline-flex;">c</span>'
    + '<span aria-hidden="true" style="display:inline-flex;">l</span>'
    + '<span aria-hidden="true" style="display:inline-flex;transform:scaleX(-1);">m</span>'
    + '<b dir="ltr" lang="ar" style="unicode-bidi:isolate;" data-rtl-scope><span aria-hidden="true" style="display:inline-flex;">r</span></b></p>',
  )
  expect(english).toBe(
    // Vue's server renderer writes an empty style object as `style=""`.
    '<p><i class="icon" style=""></i>'
    + '<span aria-hidden="true" style="display:inline-flex;"><svg viewBox="0 0 24 24"></svg></span>'
    + '<span aria-hidden="true" style="display:inline-flex;">c</span>'
    + '<span aria-hidden="true" style="display:inline-flex;">l</span>'
    + '<span aria-hidden="true" style="display:inline-flex;transform:scaleX(-1);">m</span>'
    + '<b dir="ltr" lang="en" style="unicode-bidi:isolate;" data-rtl-scope><span aria-hidden="true" style="display:inline-flex;">r</span></b></p>',
  )

  // Without the plugin the direction is the detached left-to-right fallback.
  const detached = await renderToString(createSSRApp({ render: () => h(RtlIcon, { name: 'undo' }, () => 'u') }))
  expect(detached).toBe('<span aria-hidden="true" style="display:inline-flex;">u</span>')
})
