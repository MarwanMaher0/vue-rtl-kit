// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports harakat helpers and renders useHarakat without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const {
    hasHarakat,
    inspectHarakat,
    normalizeHarakat,
    stripHarakat,
    useHarakat,
  } = await import('../src')

  expect(hasHarakat('مُحَمَّد')).toBe(true)
  expect(stripHarakat('مُحَمَّد')).toBe('محمد')
  expect(normalizeHarakat('رَب\u0650\u0651')).toBe('رَب\u0651\u0650')
  expect(inspectHarakat('مُحَمَّد').letters).toBe(4)

  const text = ref('رَب\u0650\u0651 الْعَالَمِينَ')
  const app = createSSRApp({
    setup() {
      const { stripped, normalized, coverage, issues } = useHarakat(text)
      return () => h('p', {
        'dir': 'rtl',
        'data-stripped': stripped.value,
        'data-issues': String(issues.value.length),
        'data-coverage': coverage.value.toFixed(2),
      }, normalized.value)
    },
  })

  expect(await renderToString(app)).toBe(
    '<p dir="rtl" data-stripped="رب العالمين" data-issues="1" data-coverage="0.70">رَب\u0651\u0650 الْعَالَمِينَ</p>',
  )
})
