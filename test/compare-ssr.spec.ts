// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { compareAria, compareClip, compareKeyboard, comparePosition, createRtl, ImageCompare, useImageCompare } from '../src'

it('imports the image compare surface from the root export without a window or document', () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  expect(comparePosition({ clientX: 250, rect: { left: 100, width: 200 }, dir: 'rtl' })).toBe(25)
  expect(compareClip(25, 'rtl')).toEqual({ before: 'inset(0 0 0 75%)', after: 'inset(0 25% 0 0)' })
  expect(compareKeyboard('ArrowRight', { position: 50, dir: 'rtl' })).toBe(45)
  expect(compareAria(50, { locale: 'ar' })['aria-valuetext']).toContain('٥٠')
})

it('renders ImageCompare to server HTML with logical positioning only', async () => {
  const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
  const app = createSSRApp({
    render: () => h(ImageCompare, { modelValue: 35 }, {
      before: () => h('span', 'قبل'),
      after: () => h('span', 'بعد'),
    }),
  })
  app.use(rtl)
  try {
    const html = await renderToString(app)
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('clip-path:inset(0 0 0 65%)')
    expect(html).toContain('clip-path:inset(0 35% 0 0)')
    expect(html).toContain('inset-inline-start:35%')
    expect(html).toContain('role="slider"')
    expect(html).toContain('aria-valuenow="35"')
    expect(html).toContain('٣٥')
    expect(html).not.toMatch(/\bleft:|\bright:/)
  }
  finally {
    rtl.dispose()
  }
})

it('runs useImageCompare during SSR setup without touching the DOM', async () => {
  const position = ref(120)
  const app = createSSRApp({
    setup() {
      const { handleStyle, clipStyles, handleProps } = useImageCompare({ position, dir: 'ltr', label: 'Compare' })
      return () => h('div', [
        h('div', { style: clipStyles.value.before }),
        h('div', { style: clipStyles.value.after }),
        h('div', { style: handleStyle.value, ...handleProps.value }),
      ])
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('aria-valuenow="100"')
  expect(html).toContain('inset-inline-start:100%')
  expect(position.value).toBe(120)
})
