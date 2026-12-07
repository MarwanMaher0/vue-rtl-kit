// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports and renders a text diff without browser globals', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { TextDiff, diffStats, diffText, useTextDiff } = await import('../src')

  const before = ref('مرحبا بالعالم')
  const after = ref('مرحبا يا بالعالم')
  const app = createSSRApp({
    setup() {
      const { segments, stats } = useTextDiff(before, after)
      return () => h('div', [
        h(TextDiff, { before: before.value, after: after.value, as: 'p' }),
        h('p', { class: 'count' }, String(segments.value.length)),
        h('p', { class: 'stats' }, JSON.stringify(stats.value)),
      ])
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('<p dir="auto">')
  expect(html).toContain('<ins style="unicode-bidi:isolate;">يا </ins>')
  // Equal segments are isolated spans too, never bare text nodes.
  expect(html).toContain('<span style="unicode-bidi:isolate;">مرحبا </span>')
  expect(html).toContain('<span style="unicode-bidi:isolate;">بالعالم</span>')
  expect(html).toContain('aria-hidden="true"')
  // The hidden alternative uses logical CSS only.
  expect(html).toContain('inline-size:1px;block-size:1px;')
  expect(html).not.toMatch(/(^|[;"])(width|height):/)
  expect(html).toContain('<span lang="ar" dir="rtl">أُضيف: «يا».</span>')
  expect(html).toContain('<span lang="en" dir="ltr">Inserted: “يا”.</span>')
  expect(html).toContain('<p class="count">3</p>')
  expect(html).toContain('<p class="stats">{&quot;inserted&quot;:1,&quot;deleted&quot;:0,&quot;unchanged&quot;:2}</p>')
  expect(before.value).toBe('مرحبا بالعالم')

  // The pure helpers run on the server too.
  expect(diffStats(diffText('تم حذف هذا النص', 'تم هذا النص'))).toEqual({ inserted: 0, deleted: 1, unchanged: 3 })
})