import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { BreadcrumbNav } from '../../src'
import { attachHost, removeHosts } from './hosts'

const trail = [
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'Account (2)', href: '/account' },
  { label: 'X15' },
]

/** Horizontal gap between two rects: negative when they overlap. */
function gap(left: DOMRect, right: DOMRect): number {
  return right.left - left.right
}

describe('BreadcrumbNav in real Chromium', () => {
  afterEach(removeHosts)

  it('points the separator left in dir=rtl and right in dir=ltr, keeping logical order', async () => {
    const host = attachHost(document.createElement('section'))
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(BreadcrumbNav, { items: trail, dir: dir.value, maxVisible: 6, 'aria-label': 'Trail' })
      },
    }), { attachTo: host })
    try {
      const nav = wrapper.get('nav').element
      const crumbs = (): HTMLElement[] => [...nav.querySelectorAll<HTMLElement>('li.rtl-breadcrumb-item')]
      const separators = (): HTMLElement[] => [...nav.querySelectorAll<HTMLElement>('.rtl-breadcrumb-separator')]
      const contents = (): HTMLElement[] => [...nav.querySelectorAll<HTMLElement>('.rtl-breadcrumb-item > :not(.rtl-breadcrumb-separator)')]
      const rect = (element: HTMLElement): DOMRect => element.getBoundingClientRect()

      // English and Arabic labels stay in logical order, isolated, in both directions.
      expect(contents().map(node => node.textContent)).toEqual([
        '\u2068Home\u2069', '\u2068المنتجات\u2069', '\u2068Laptops\u2069', '\u2068Account (2)\u2069', '\u2068X15\u2069',
      ])
      expect(getComputedStyle(nav).direction).toBe('ltr')
      expect(separators().map(node => node.textContent)).toEqual(['›', '›', '›', '›'])
      for (const separator of separators()) {
        expect(separator.hasAttribute('dir')).toBe(false)
        expect(getComputedStyle(separator).direction).toBe('ltr')
      }
      // LTR: Home, then the separator, then the next crumb, left to right.
      expect(gap(rect(crumbs()[0]!), rect(separators()[0]!))).toBeGreaterThanOrEqual(0)
      expect(gap(rect(separators()[0]!), rect(contents()[1]!))).toBeGreaterThanOrEqual(0)
      expect(rect(contents()[1]!).left).toBeGreaterThan(rect(contents()[0]!).left)
      // The trailing bracket stays a closing bracket in an LTR trail too.
      expect(contents()[3]!.textContent).toContain(')')

      dir.value = 'rtl'
      await nextTick()
      await nextTick()
      expect(getComputedStyle(nav).direction).toBe('rtl')
      expect(separators().map(node => node.textContent)).toEqual(['‹', '‹', '‹', '‹'])
      // The mirrored glyph lives in an LTR isolate so the bidi algorithm cannot flip it back.
      for (const separator of separators()) {
        expect(separator.getAttribute('dir')).toBe('ltr')
        expect(getComputedStyle(separator).direction).toBe('ltr')
        expect(getComputedStyle(separator).unicodeBidi).toBe('isolate')
      }
      // RTL: Home is on the right, the separator points left toward the next crumb.
      expect(contents().map(node => node.textContent)).toEqual([
        '\u2068Home\u2069', '\u2068المنتجات\u2069', '\u2068Laptops\u2069', '\u2068Account (2)\u2069', '\u2068X15\u2069',
      ])
      expect(rect(contents()[0]!).left).toBeGreaterThan(rect(contents()[1]!).left)
      expect(gap(rect(separators()[0]!), rect(crumbs()[0]!))).toBeGreaterThanOrEqual(0)
      expect(gap(rect(contents()[1]!), rect(separators()[0]!))).toBeGreaterThanOrEqual(0)
      expect(gap(rect(contents()[4]!), rect(separators()[3]!))).toBeGreaterThanOrEqual(0)
      expect(gap(rect(separators()[3]!), rect(contents()[3]!))).toBeGreaterThanOrEqual(0)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('expands the hidden items from the keyboard and collapses them again', async () => {
    const host = attachHost(document.createElement('section'))
    const events: string[] = []
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(BreadcrumbNav, { items: trail, dir: 'rtl', onVnodeMounted: () => events.push('mount') })
      },
    }), { attachTo: host })
    const nav = wrapper.get('nav').element
    const crumbs = (): string[] => [...nav.querySelectorAll('.rtl-breadcrumb-item')]
      .map(node => node.textContent?.replace(/[‹›\u2068\u2069]/g, '') ?? '')
    const toggle = (): HTMLButtonElement => nav.querySelector<HTMLButtonElement>('[data-crumb-toggle]')!

    try {
      expect(crumbs()).toEqual(['Home', 'Account (2)', 'X15'])
      expect(toggle().getAttribute('aria-expanded')).toBe('false')
      expect(toggle().getAttribute('aria-label')).toBe('Show 2 hidden items')
      // The button is between the first crumb and the last one, reading right to left.
      const first = nav.querySelectorAll('.rtl-breadcrumb-item')[0]!.getBoundingClientRect()
      const last = nav.querySelectorAll('.rtl-breadcrumb-item')[1]!.getBoundingClientRect()
      const button = toggle().getBoundingClientRect()
      expect(first.left).toBeGreaterThanOrEqual(button.right)
      expect(button.left).toBeGreaterThanOrEqual(last.right)

      // Tab reaches the button after the first link; Enter and Space toggle it.
      nav.querySelector<HTMLElement>('a')!.focus()
      await userEvent.tab()
      expect(document.activeElement).toBe(toggle())
      await userEvent.keyboard('{Enter}')
      await nextTick()
      await nextTick()
      expect(crumbs()).toEqual(['Home', 'المنتجات', 'Laptops', 'Account (2)', 'X15'])
      expect(toggle().getAttribute('aria-expanded')).toBe('true')
      expect(toggle().getAttribute('aria-label')).toBe('Hide 2 items')
      expect(nav.querySelectorAll('[data-crumb-separator]')).toHaveLength(4)
      expect(document.activeElement).toBe(toggle())
      expect(nav.querySelector('[aria-current="page"]')?.textContent).toContain('X15')

      await userEvent.keyboard(' ')
      await nextTick()
      await nextTick()
      expect(crumbs()).toEqual(['Home', 'Account (2)', 'X15'])
      expect(toggle().getAttribute('aria-expanded')).toBe('false')
      expect(events).toEqual(['mount'])
      expect(document.activeElement).toBe(toggle())
    }
    finally {
      wrapper.unmount()
    }
  })
})
