// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { MenuList, menuAria, menuKeyboard, menuTypeahead, submenuSide, useMenu } from '../src'
import type { MenuItem } from '../src'

const items: MenuItem[] = [
  { label: 'جديد' },
  { label: 'فتح', items: [{ label: 'الأخيرة' }, { label: 'مجلد', disabled: true }] },
  { separator: true },
  { label: 'حفظ', disabled: true },
]

it('renders MenuList from the root export without a window or document', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')

  const app = createSSRApp({ render: () => h(MenuList, { items, dir: 'rtl', label: 'خيارات' }) })
  const html = await renderToString(app)

  expect(html).toContain('<div class="rtl-menu" dir="rtl" style="position:relative;display:inline-block;">')
  expect(html).toMatch(/<button[^>]*type="button"[^>]*class="rtl-menu-trigger"[^>]*aria-haspopup="menu"[^>]*aria-expanded="false"[^>]*>خيارات<\/button>/)
  expect(html).not.toContain('role="menu"')
  expect(html).not.toContain('v-html')
})

it('server-renders an open menu built from useMenu with the inline-end side and no focus or measurement', async () => {
  const html = await renderToString(createSSRApp(defineComponent({
    setup() {
      const menu = useMenu({ items, dir: 'rtl', id: 'files' })
      menu.path.value = [1, 0]
      return () => h('div', [
        h('button', { id: 'trigger' }, 'Files'),
        h('ul', menu.menuProps(0), items.map((item, index) => h('li', [
          item.separator
            ? h('div', menuAria({ id: `sep-${index}` }).group)
            : h('button', { ...menu.itemProps([index]), type: 'button' }, item.label),
          index === 1 ? h('ul', { ...menu.menuProps(1), 'data-side': menu.side(1) }, (item.items ?? []).map((child, i) => h('li', h('button', { ...menu.itemProps([1, i]) }, child.label)))) : null,
        ]))),
      ])
    },
  })))

  expect(html).toMatch(/<ul(?=[^>]* role="menu")(?=[^>]* aria-orientation="vertical")(?=[^>]* id="files-menu-0")[^>]*>/)
  expect(html).toMatch(/<button(?=[^>]* role="menuitem")(?=[^>]* tabindex="0")(?=[^>]* aria-haspopup="menu")(?=[^>]* aria-expanded="true")(?=[^>]* aria-controls="files-menu-1")(?=[^>]* id="files-item-1")[^>]*>فتح<\/button>/)
  expect(html).toMatch(/<button(?=[^>]* role="menuitem")(?=[^>]* tabindex="-1")(?=[^>]* id="files-item-1-0")(?=[^>]* data-menu-path="1-0")[^>]*>الأخيرة/)
  expect(html).toMatch(/<button(?=[^>]* aria-disabled="true")[^>]*>حفظ/)
  expect(html).toMatch(/<ul(?=[^>]* id="files-menu-1")(?=[^>]* aria-labelledby="files-item-1")(?=[^>]* data-side="end")[^>]*>/)
  expect(html).toContain('role="group"')
  expect(html.match(/role="separator"/g)).toBeNull()
})

it('keeps the Vue-free helpers working on the server', () => {
  expect(menuKeyboard('ArrowLeft', { path: [1], items, dir: 'rtl' })).toEqual({ path: [1, 0], action: 'open' })
  expect(menuTypeahead(items, 'فتح', 0)).toBe(1)
  expect(menuTypeahead(items, 'حفظ', 0)).toBe(-1)
  expect(submenuSide({ left: 10, right: 90 }, 100, 1024, 'rtl')).toBe('start')
  expect(menuAria({ id: 'm', level: 0, expanded: false, hasPopup: true }).menuitem).toEqual({
    role: 'menuitem',
    tabindex: 0,
    'aria-haspopup': 'menu',
    'aria-expanded': 'false',
    'aria-controls': 'm',
  })
})
