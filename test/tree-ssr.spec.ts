// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports tree helpers and renders the active tab stop without a DOM', async () => {
  expect(typeof document).toBe('undefined')
  const { treeAria, treeFlatten, treeKeyboard, useTreeFocus, TreeView, RtlProvider } = await import('../src')
  const nodes = [{ id: 0, children: [{ id: '<leaf>' }] }]
  const rows = treeFlatten<string | number>(nodes, [0])
  expect(treeKeyboard('ArrowRight', { rows, activeId: 0 })?.activeId).toBe('<leaf>')
  expect(treeAria(rows[1]!, { selected: false })['aria-level']).toBe(2)
  const focus = useTreeFocus({ nodes: ref([]), expanded: ref([]), active: ref(null) })
  expect(focus.containerProps.dir).toBe('ltr')
  const app = createSSRApp({
    render: () => h(RtlProvider, { dir: 'rtl' }, () => h(TreeView, { nodes, expanded: [0], active: 'missing' })),
  })
  const html = await renderToString(app)
  expect(html).toContain('role="tree" dir="rtl"')
  expect(html.match(/tabindex="0"/g)).toHaveLength(1)
  expect(html).toContain('aria-expanded="true"')
  expect(html).toContain('padding-inline-start:1em')
  expect(html).toContain('&lt;leaf&gt;')
})
