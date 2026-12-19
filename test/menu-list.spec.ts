import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { RtlProvider } from '../src/components/RtlProvider'
import { MenuList } from '../src/components/MenuList'
import type { MenuItem } from '../src/menu'

const items: MenuItem[] = [
  { label: 'New' },
  { label: 'Open', items: [{ label: 'Recent', items: [{ label: 'a.txt' }] }, { label: 'Folder', disabled: true }] },
  { separator: true },
  { label: 'احمد' },
  { label: '<b>Export</b>' },
]

const flush = async (): Promise<void> => {
  await nextTick()
  await nextTick()
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('MenuList', () => {
  it('renders a closed trigger and opens the menu from it', async () => {
    const wrapper = mount(MenuList, { props: { items }, attachTo: document.body })
    try {
      const trigger = wrapper.get<HTMLButtonElement>('.rtl-menu-trigger')
      expect(wrapper.get('.rtl-menu').attributes()).toMatchObject({ dir: 'ltr' })
      expect(trigger.attributes()).toMatchObject({ type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false' })
      expect(trigger.attributes('aria-controls')).toBeUndefined()
      expect(trigger.text()).toBe('Menu')
      expect(wrapper.find('[role="menu"]').exists()).toBe(false)

      await trigger.trigger('click')
      await flush()
      expect(trigger.attributes('aria-expanded')).toBe('true')
      const menus = wrapper.findAll('[role="menu"]')
      expect(menus).toHaveLength(1)
      expect(menus[0]!.attributes()).toMatchObject({ id: trigger.attributes('aria-controls'), 'aria-labelledby': trigger.attributes('id'), 'aria-orientation': 'vertical' })
      const entries = wrapper.findAll('[role="menuitem"]')
      expect(entries.map(entry => entry.get('.rtl-menu-label').text())).toEqual(['New', 'Open', 'احمد', '<b>Export</b>'])
      expect(wrapper.find('[role="separator"]').exists()).toBe(true)
      expect(wrapper.findAll('li[role="none"]')).toHaveLength(5)
      expect(entries[3]!.attributes('aria-disabled')).toBeUndefined()
      expect(entries[1]!.attributes()).toMatchObject({ 'aria-haspopup': 'menu', 'aria-expanded': 'false' })
      expect(entries[1]!.get('[aria-hidden]').text()).toBe('›')
      expect(entries[0]!.find('[aria-hidden]').exists()).toBe(false)
      // The current entry is the only tab stop of the root menu.
      expect(entries.map(entry => entry.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1'])
      expect(document.activeElement).toBe(entries[0]!.element)

      await trigger.trigger('click')
      await flush()
      expect(trigger.attributes('aria-expanded')).toBe('false')
      expect(wrapper.find('[role="menu"]').exists()).toBe(false)
      expect(document.activeElement).toBe(trigger.element)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('uses the label, the direction and the provider direction', async () => {
    const wrapper = mount(MenuList, { props: { items, dir: 'rtl', label: 'خيارات' }, attachTo: document.body })
    try {
      expect(wrapper.get('.rtl-menu').attributes('dir')).toBe('rtl')
      expect(wrapper.get('.rtl-menu-trigger').text()).toBe('خيارات')
      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      // The chevron points at the inline-end side: left in RTL, so unmirrored.
      expect(wrapper.get('[data-menu-path="1"] [aria-hidden]').text()).toBe('‹')
      await wrapper.setProps({ dir: 'ltr' })
      expect(wrapper.get('.rtl-menu').attributes('dir')).toBe('ltr')
      expect(wrapper.get('[data-menu-path="1"] [aria-hidden]').text()).toBe('›')
    }
    finally {
      wrapper.unmount()
    }

    const scoped = mount(defineComponent({
      setup: () => () => h(RtlProvider, { dir: 'rtl', locale: 'ar' }, () => h(MenuList, { items: [{ label: 'a' }] })),
    }))
    try {
      expect(scoped.get('.rtl-menu').attributes('dir')).toBe('rtl')
      expect(scoped.get('.rtl-menu-trigger').text()).toBe('القائمة')
    }
    finally {
      scoped.unmount()
    }
  })

  it('opens submenus towards the inline-end side with logical insets and flips them when the viewport is full', async () => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => 1024 })
    const wrapper = mount(MenuList, { props: { items, dir: 'rtl' }, attachTo: document.body })
    try {
      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      const open = wrapper.get<HTMLElement>('[data-menu-path="1"]')
      open.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      await flush()
      expect(open.attributes('tabindex')).toBe('0')
      expect(wrapper.get('[data-menu-path="0"]').attributes('tabindex')).toBe('-1')

      open.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
      await flush()
      expect(open.attributes('aria-expanded')).toBe('true')
      const submenu = wrapper.get<HTMLElement>('.rtl-menu-submenu')
      expect(submenu.attributes()).toMatchObject({ id: open.attributes('aria-controls'), 'aria-labelledby': open.attributes('id'), 'aria-orientation': 'vertical' })
      expect(submenu.element.style.position).toBe('absolute')
      expect(submenu.element.style.insetInlineStart).toBe('100%')
      expect(submenu.element.style.insetInlineEnd).toBe('auto')
      expect(submenu.element.style.left).toBe('')
      expect(submenu.element.style.right).toBe('')
      expect(submenu.findAll('[role="menuitem"]').map(entry => entry.get('.rtl-menu-label').text())).toEqual(['Recent', 'Folder'])
      expect(document.activeElement).toBe(submenu.get('[data-menu-path="1-0"]').element)
      expect(submenu.get('[data-menu-path="1-1"]').attributes('aria-disabled')).toBe('true')
      expect(submenu.get('[data-menu-path="1-1"]').element.hasAttribute('disabled')).toBe(false)

      // Without room on the left of the entry the submenu flips to its inline-start edge.
      open.element.getBoundingClientRect = () => ({ left: 40, right: 120, width: 80, height: 20, top: 0, bottom: 20, x: 40, y: 0, toJSON: () => ({}) }) as DOMRect
      open.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await flush()
      open.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
      await flush()
      expect(wrapper.get<HTMLElement>('.rtl-menu-submenu').element.style.insetInlineEnd).toBe('100%')
      expect(wrapper.get<HTMLElement>('.rtl-menu-submenu').element.style.insetInlineStart).toBe('auto')
    }
    finally {
      wrapper.unmount()
      delete (document.documentElement as { clientWidth?: number }).clientWidth
    }
  })

  it('mirrors the keys and the placement when the direction changes under an open submenu', async () => {
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const wrapper = mount(MenuList, { props: { items, dir: dir.value }, attachTo: document.body })
    try {
      const trigger = wrapper.get<HTMLButtonElement>('.rtl-menu-trigger')
      trigger.element.focus()
      await trigger.trigger('keydown', { key: 'ArrowDown' })
      await flush()
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="0"]').element)
      await wrapper.get('[role="menu"]').trigger('keydown', { key: 'ArrowDown' })
      await flush()
      await wrapper.get('[data-menu-path="1"]').trigger('keydown', { key: 'ArrowRight' })
      await flush()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(true)
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="1-0"]').element)

      dir.value = 'rtl'
      await wrapper.setProps({ dir: 'rtl' })
      expect(wrapper.get('.rtl-menu').attributes('dir')).toBe('rtl')
      expect(wrapper.get<HTMLElement>('.rtl-menu-submenu').element.style.insetInlineStart).toBe('100%')
      expect(wrapper.get('[data-menu-path="1"] [aria-hidden]').text()).toBe('‹')

      await wrapper.get<HTMLElement>('.rtl-menu-submenu').trigger('keydown', { key: 'ArrowRight' })
      await flush()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(false)
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="1"]').element)
      await wrapper.get('[role="menu"]').trigger('keydown', { key: 'ArrowLeft' })
      await flush()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(true)
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="1-0"]').element)
      await wrapper.get<HTMLElement>('.rtl-menu-submenu').trigger('keydown', { key: 'ArrowLeft' })
      await flush()
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="1-0-0"]').element)
      expect(wrapper.findAll('[role="menu"]')).toHaveLength(3)
      await wrapper.get('[data-menu-path="1-0-0"]').trigger('keydown', { key: 'ArrowRight' })
      await flush()
      expect(wrapper.findAll('[role="menu"]')).toHaveLength(2)
      await wrapper.get('[data-menu-path="1-0"]').trigger('keydown', { key: 'Escape' })
      await flush()
      expect(wrapper.findAll('[role="menu"]')).toHaveLength(1)
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="1"]').element)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('emits select for leaves, toggles submenus on click, and ignores disabled entries', async () => {
    const wrapper = mount(MenuList, { props: { items }, attachTo: document.body })
    try {
      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      await wrapper.get('[data-menu-path="4"]').trigger('click')
      expect(wrapper.emitted('select')).toEqual([[{ label: '<b>Export</b>' }, [4]]])
      expect(wrapper.find('[role="menu"]').exists()).toBe(false)

      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      await wrapper.get('[data-menu-path="1"]').trigger('click')
      await flush()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(true)
      expect(wrapper.emitted('select')).toHaveLength(1)
      await wrapper.get('[data-menu-path="1"]').trigger('click')
      await flush()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(false)

      await wrapper.get('[data-menu-path="1"]').trigger('click')
      await flush()
      await wrapper.get('[data-menu-path="1-1"]').trigger('click')
      await flush()
      expect(wrapper.emitted('select')).toHaveLength(1)
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(true)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders the item slot with an activate callback and never interprets labels as HTML', async () => {
    const wrapper = mount(MenuList, {
      props: { items },
      attachTo: document.body,
      slots: {
        item: ({ item, path, active, hasPopup, expanded, activate }) => h('span', { class: 'custom', 'data-active': String(active), 'data-expanded': String(expanded) }, [
          h('i', { class: 'icon' }, hasPopup ? '+' : '·'),
          h('span', { class: 'text' }, String(item.label).toUpperCase()),
          h('button', { class: 'go', type: 'button', onClick: (event: Event) => { event.stopPropagation(); activate() } }, '→'),
          h('small', path.join('.')),
        ]),
      },
    })
    try {
      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      const entries = wrapper.findAll('[role="menuitem"]')
      expect(entries.map(entry => entry.get('.text').text())).toEqual(['NEW', 'OPEN', 'احمد', '<B>EXPORT</B>'])
      expect(wrapper.find('[role="menuitem"] b').exists()).toBe(false)
      expect(entries[0]!.get('.custom').attributes()).toMatchObject({ 'data-active': 'true' })
      expect(entries[1]!.get('.custom').attributes()).toMatchObject({ 'data-active': 'false', 'data-expanded': 'false' })
      expect(entries[1]!.get('.icon').text()).toBe('+')
      expect(entries[0]!.get('small').text()).toBe('0')

      await entries[1]!.get('.text').trigger('click')
      await flush()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(true)
      await entries[2]!.get('.go').trigger('click')
      expect(wrapper.emitted('select')).toEqual([[{ label: 'احمد' }, [3]]])
      expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('follows item changes under the open path and closes on an outside pointer press', async () => {
    const tree = ref<MenuItem[]>([{ label: 'A', items: [{ label: 'a1' }, { label: 'a2' }] }, { label: 'B' }])
    const wrapper = mount(MenuList, { props: { items: tree.value }, attachTo: document.body })
    try {
      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      await wrapper.get('[data-menu-path="0"]').trigger('click')
      await flush()
      expect(wrapper.get<HTMLElement>('.rtl-menu-submenu').text()).toBe('a1a2')

      tree.value = [{ label: 'A' }, { label: 'B' }]
      await wrapper.setProps({ items: tree.value })
      await flush()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(false)
      expect(wrapper.get('[data-menu-path="0"]').attributes('aria-haspopup')).toBeUndefined()
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="0"]').element)

      tree.value = []
      await wrapper.setProps({ items: tree.value })
      expect(wrapper.find('[role="menu"]').exists()).toBe(false)

      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      expect(wrapper.find('[role="menu"]').exists()).toBe(false)
      wrapper.setProps({ items: [{ label: 'B' }, { label: 'C' }] })
      await flush()
      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      expect(wrapper.find('[role="menu"]').exists()).toBe(true)
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="0"]').element)
    }
    finally {
      wrapper.unmount()
    }

    const outside = mount(MenuList, { props: { items }, attachTo: document.body })
    const elsewhere = document.createElement('button')
    document.body.appendChild(elsewhere)
    try {
      await outside.get('.rtl-menu-trigger').trigger('click')
      await flush()
      await outside.get('[role="menu"]').trigger('pointerdown')
      expect(outside.find('[role="menu"]').exists()).toBe(true)
      elsewhere.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
      await flush()
      expect(outside.find('[role="menu"]').exists()).toBe(false)
      expect(outside.get('.rtl-menu-trigger').attributes('aria-expanded')).toBe('false')
    }
    finally {
      outside.unmount()
      elsewhere.remove()
    }
  })

  it('animates a submenu in unless the user prefers reduced motion', async () => {
    const animate = vi.fn((_frames: Keyframe[] | PropertyIndexedKeyframes | null, _options?: KeyframeAnimationOptions) => ({ finished: Promise.resolve() }))
    Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animate })
    const matchMedia = vi.fn().mockReturnValue({ matches: false })
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: matchMedia })
    const wrapper = mount(MenuList, { props: { items }, attachTo: document.body })
    try {
      await wrapper.get('.rtl-menu-trigger').trigger('click')
      await flush()
      await wrapper.get('[data-menu-path="1"]').trigger('click')
      await flush()
      expect(animate).toHaveBeenCalledTimes(1)
      expect(animate.mock.calls[0]![1]).toMatchObject({ duration: 120 })

      await wrapper.get('[data-menu-path="1"]').trigger('click')
      await flush()
      matchMedia.mockReturnValue({ matches: true })
      await wrapper.get('[data-menu-path="1"]').trigger('click')
      await flush()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(true)
      expect(animate).toHaveBeenCalledTimes(1)
      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    }
    finally {
      wrapper.unmount()
      delete (Element.prototype as { animate?: unknown }).animate
      delete (window as { matchMedia?: unknown }).matchMedia
    }
  })
})
