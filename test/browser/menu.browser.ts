import { page, userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { MenuList } from '../../src'
import type { MenuItem } from '../../src'
import { attachHost, removeHosts } from './hosts'

const items: MenuItem[] = [
  { label: 'New' },
  { label: 'Open', items: [{ label: 'Recent' }, { label: 'Folder' }] },
  { label: 'Export' },
]

describe('MenuList in real Chromium', () => {
  afterEach(removeHosts)

  it('opens submenus to the left of their entry in RTL, where ArrowLeft opens and ArrowRight closes', async () => {
    const host = attachHost(document.createElement('section'))
    const dir = ref<'rtl' | 'ltr'>('rtl')
    // In RTL the root menu hangs to the left of its trigger, in LTR to its
    // right. Leave room on the inline-end side of the entries in both cases.
    const left = (): string => (dir.value === 'rtl' ? `${Math.max(window.innerWidth - 100, 330)}px` : '20px')
    const wrapper = mount(defineComponent({
      setup() {
        return () => h('div', { style: { position: 'absolute', top: '0', left: left() } }, [
          h(MenuList, { items, dir: dir.value, label: 'File' }),
        ])
      },
    }), { attachTo: host })
    const trigger = wrapper.get<HTMLButtonElement>('.rtl-menu-trigger')
    const settle = async (): Promise<void> => {
      await nextTick()
      await nextTick()
    }
    const box = (selector: string): DOMRect => wrapper.get(selector).element.getBoundingClientRect()
    try {
      trigger.element.focus()
      await userEvent.keyboard('{ArrowDown}')
      await settle()
      const open = wrapper.get('[data-menu-path="1"]').element
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="0"]').element)

      await userEvent.keyboard('{ArrowDown}')
      await settle()
      expect(document.activeElement).toBe(open)
      await userEvent.keyboard('{ArrowRight}')
      await settle()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(false)

      await userEvent.keyboard('{ArrowLeft}')
      await settle()
      const submenu = box('.rtl-menu-submenu')
      const parent = box('[data-menu-path="1"]')
      expect(getComputedStyle(wrapper.get('.rtl-menu').element).direction).toBe('rtl')
      // The whole submenu sits to the left of the entry that opened it.
      expect(submenu.right).toBeCloseTo(parent.left, 0)
      expect(submenu.right).toBeLessThanOrEqual(parent.left + 1)
      expect(submenu.left).toBeLessThan(parent.left)
      expect(submenu.top).toBeCloseTo(parent.top, 0)
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="1-0"]').element)

      await userEvent.keyboard('{ArrowRight}')
      await settle()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(false)
      expect(document.activeElement).toBe(open)

      // Flipping the direction moves the same submenu to the right of the entry.
      dir.value = 'ltr'
      await settle()
      expect(getComputedStyle(wrapper.get('.rtl-menu').element).direction).toBe('ltr')
      await userEvent.keyboard('{ArrowRight}')
      await settle()
      const flipped = box('.rtl-menu-submenu')
      const parentLtr = box('[data-menu-path="1"]')
      expect(flipped.left).toBeCloseTo(parentLtr.right, 0)
      expect(flipped.left).toBeGreaterThanOrEqual(parentLtr.right - 1)
      expect(flipped.left).toBeGreaterThan(parentLtr.left)
      await userEvent.keyboard('{ArrowLeft}')
      await settle()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(false)
      expect(document.activeElement).toBe(open)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('flips a submenu that would overflow the viewport and keeps focus inside the open levels', async () => {
    const host = attachHost(document.createElement('section'))
    const wrapper = mount(MenuList, {
      props: { items, dir: 'rtl', label: 'File' },
      attachTo: host,
    })
    ;(wrapper.get('.rtl-menu').element as HTMLElement).style.position = 'absolute'
    ;(wrapper.get('.rtl-menu').element as HTMLElement).style.left = '0px'
    const settle = async (): Promise<void> => {
      await nextTick()
      await nextTick()
    }
    try {
      const trigger = wrapper.get<HTMLButtonElement>('.rtl-menu-trigger')
      await userEvent.click(trigger.element)
      await settle()
      expect(document.activeElement).toBe(wrapper.get('[data-menu-path="0"]').element)
      await userEvent.click(wrapper.get('[data-menu-path="1"]').element)
      await settle()
      const submenu = wrapper.get('.rtl-menu-submenu').element.getBoundingClientRect()
      const parent = wrapper.get('[data-menu-path="1"]').element.getBoundingClientRect()
      // Pinned to the left edge there is no room on the inline-end side, so it flips.
      expect(submenu.left).toBeGreaterThanOrEqual(parent.right - 1)
      expect(submenu.right).toBeLessThanOrEqual(window.innerWidth)

      await userEvent.keyboard('{Escape}')
      await settle()
      expect(wrapper.find('.rtl-menu-submenu').exists()).toBe(false)
      await userEvent.keyboard('{Escape}')
      await settle()
      expect(wrapper.find('[role="menu"]').exists()).toBe(false)
      expect(document.activeElement).toBe(trigger.element)
      expect(trigger.element.getAttribute('aria-expanded')).toBe('false')

      await userEvent.click(trigger.element)
      await settle()
      await userEvent.click(document.body)
      await settle()
      expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('flips by the real width of the submenu when its entry is narrower than the submenu', async () => {
    await page.viewport(900, 700)
    const host = attachHost(document.createElement('section'))
    const wide: MenuItem[] = [
      { label: 'New' },
      { label: 'Open', items: [{ label: 'W'.repeat(18) }, { label: 'Folder' }] },
    ]
    const wrapper = mount(MenuList, { props: { items: wide, dir: 'rtl', label: 'File' }, attachTo: host })
    const settle = async (): Promise<void> => {
      await nextTick()
      await nextTick()
    }
    try {
      const menu = wrapper.get('.rtl-menu').element as HTMLElement
      menu.style.position = 'absolute'
      menu.style.top = '0px'
      menu.style.left = '0px'
      const trigger = wrapper.get<HTMLButtonElement>('.rtl-menu-trigger')
      await userEvent.click(trigger.element)
      await settle()
      // Slide the menu so that the entry has more room on its left than its own
      // width, but less than the submenu needs.
      const entry = wrapper.get('[data-menu-path="1"]').element
      await userEvent.click(entry)
      await settle()
      const submenuWidth = wrapper.get('.rtl-menu-submenu').element.getBoundingClientRect().width
      const entryWidth = entry.getBoundingClientRect().width
      expect(submenuWidth).toBeGreaterThan(entryWidth + 40)
      await userEvent.keyboard('{Escape}')
      await settle()
      menu.style.left = `${(entryWidth + submenuWidth) / 2 - entry.getBoundingClientRect().left}px`
      await settle()
      const room = entry.getBoundingClientRect().left
      expect(room).toBeGreaterThan(entryWidth)
      expect(room).toBeLessThan(submenuWidth)

      await userEvent.click(entry)
      await settle()
      const submenu = wrapper.get('.rtl-menu-submenu').element.getBoundingClientRect()
      const parent = entry.getBoundingClientRect()
      // No room on its left: it opens against the right edge of the entry and stays on screen.
      expect(submenu.left).toBeGreaterThanOrEqual(parent.right - 1)
      expect(submenu.left).toBeGreaterThanOrEqual(0)
      expect(submenu.right).toBeLessThanOrEqual(window.innerWidth)
    }
    finally {
      wrapper.unmount()
    }
  })
})
