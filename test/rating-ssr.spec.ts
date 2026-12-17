// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports, computes and renders ratings without a DOM', async () => {
  expect(typeof document).toBe('undefined')
  expect(typeof window).toBe('undefined')
  const { RatingStars, RtlProvider, ratingFromPointer, useRating } = await import('../src')
  const rating = useRating({ value: ref(3.5) })
  expect(rating.preview.value).toBe(3.5)
  expect(rating.rootProps.value.dir).toBe('ltr')
  expect(ratingFromPointer(10, { left: 0, width: 50 })).toBe(1)
  const html = await renderToString(createSSRApp({
    render: () => h(RtlProvider, { locale: 'ar' }, () => h(RatingStars, { modelValue: 3.5, readonly: true })),
  }))
  expect(html).toContain('role="img"')
  expect(html).toContain('aria-valuetext="٣٫٥ من ٥ نجوم"')
  expect(html).toContain('clip-path:inset(0 0 0 50%)')
  expect(html).not.toContain('tabindex')
})
