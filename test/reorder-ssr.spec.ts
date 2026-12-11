// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { FSI, moveItem, PDI, reorderAnnouncement, reorderKey, useReorderList } from '../src'

it('imports and renders reordering bindings without browser globals', async () => {
  expect(typeof document).toBe('undefined')
  expect(typeof window).toBe('undefined')
  expect(moveItem(['A', 'B'], 0, 1)).toEqual(['B', 'A'])
  expect(reorderKey('ArrowRight', { orientation: 'horizontal', dir: 'rtl' })).toEqual({ type: 'move', offset: -1 })
  expect(reorderAnnouncement({ type: 'grab', label: 'A', position: 1, total: 2 }, { locale: 'ar' })).toContain(`${FSI}A${PDI}`)

  const html = await renderToString(createSSRApp({
    setup() {
      const reorder = useReorderList(ref(['A', 'B']), { getKey: item => item, locale: 'ar' })
      return () => h('div', [
        ...reorder.items.value.map(item => h('button', { key: item, ...reorder.itemProps(item) }, item)),
        h('p', { 'aria-live': 'polite' }, reorder.announcement.value),
      ])
    },
  }))
  expect(html).toContain('<button tabindex="0" aria-roledescription="عنصر قابل لإعادة الترتيب">A</button>')
  expect(html).toContain('<button tabindex="-1" aria-roledescription="عنصر قابل لإعادة الترتيب">B</button>')
  expect(html).toContain('<p aria-live="polite"></p>')
  expect(html).not.toContain('aria-grabbed')
})
