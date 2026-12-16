// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, ref, withDirectives } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createGridFocus, nextGridCell, useGridFocus, vGridFocus } from '../src'

it('imports grid focus without browser globals and navigates on the server', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const next = nextGridCell({ row: 0, col: 0 }, 'ArrowLeft', { rows: 2, cols: 3, dir: 'rtl' })
  expect(next).toEqual({ row: 0, col: 1 })
  const focus = createGridFocus({ rows: 2, cols: 2, dir: 'rtl' })
  focus.move('ArrowLeft')
  expect(focus.active).toEqual({ row: 0, col: 1 })
  expect(focus.attrs(focus.active)).toEqual({ tabindex: 0, 'data-row': 0, 'data-col': 1 })
})

it('renders cells with one tab stop on the server and attaches nothing', async () => {
  const app = createSSRApp(defineComponent({
    setup() {
      const root = ref<HTMLElement | null>(null)
      const grid = useGridFocus(root, { rows: 2, cols: 2, dir: 'rtl' })
      expect(grid.active).toEqual({ row: 0, col: 0 })
      expect(() => grid.refresh()).not.toThrow()
      return () => h('table', { ref: root }, [
        h('tbody', [0, 1].map(row => h('tr', { key: row }, [0, 1].map(col =>
          h('td', { key: col, ...grid.attrs({ row, col }) }, `${row},${col}`))))),
      ])
    },
  }))
  const html = await renderToString(app)
  expect(html.match(/tabindex="0"/g)).toHaveLength(1)
  expect(html.match(/tabindex="-1"/g)).toHaveLength(3)
  expect(html).toContain('data-row="0" data-col="0"')

  const directiveHtml = await renderToString(createSSRApp(defineComponent({
    render: () => withDirectives(h('table', [h('tr', [h('td', 'a')])]), [[vGridFocus]]),
  })))
  expect(directiveHtml).toContain('<table>')
})
