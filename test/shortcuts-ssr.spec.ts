// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

it('imports, formats, and renders shortcuts without accessing browser globals or targets on the server', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const { ShortcutHint, formatShortcut, useShortcut } = await import('../src')
  expect(formatShortcut('mod+k')).toBe('Ctrl+K')
  const target = vi.fn(() => { throw new Error('target accessed during SSR') })
  const handler = vi.fn()
  const app = createSSRApp({
    setup() {
      useShortcut('mod+k', handler)
      useShortcut('mod+k', handler, { target })
      return () => h('p', { dir: 'rtl' }, ['بحث ', h(ShortcutHint, { shortcut: 'mod+k' })])
    },
  })
  const html = await renderToString(app)
  expect(html).toContain('<bdi dir="ltr" lang="en" role="group" aria-label="Control plus K">')
  expect(html).toContain('<kbd dir="ltr">Ctrl</kbd>+<kbd dir="ltr">K</kbd>')
  expect(target).not.toHaveBeenCalled()
  expect(handler).not.toHaveBeenCalled()
})
