// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and server-renders the slider without a window or document', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { useRangeSlider, valueToRatio } = await import('../src')
  expect(valueToRatio(2, { min: 0, max: 4 })).toBe(0.5)
  const app = createSSRApp({
    setup() {
      const { trackRef, trackProps, thumbs, fillStyle, thumbStyle } = useRangeSlider({
        modelValue: ref(2), min: 0, max: 4, locale: 'ar-MA',
      })
      return () => h('div', { ...trackProps.value, ref: trackRef }, [
        h('div', { style: fillStyle.value }),
        h('span', { ...thumbs.value[0], style: thumbStyle(0), 'aria-label': 'القيمة' }),
      ])
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('dir="rtl"')
  expect(html).toContain('inset-inline-start:0%;inline-size:50%;')
  expect(html).toContain('inset-inline-start:50%;')
  expect(html).toContain('role="slider"')
  expect(html).toContain('aria-valuetext="٢"')
})
