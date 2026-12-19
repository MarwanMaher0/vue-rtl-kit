import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { BreadcrumbNav } from '../src'
import { FSI, PDI, stripBidiControls } from '../src/bidi'
import type { BreadcrumbItem } from '../src'

const trail: BreadcrumbItem[] = [
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'Gaming', href: '/products/laptops/gaming' },
  { label: 'X15' },
]
/** Visible labels in logical order: each crumb's content, without its separator. */
const labels = (wrapper: ReturnType<typeof mount>): string[] => wrapper
  .findAll('.rtl-breadcrumb-item > :not(.rtl-breadcrumb-separator)')
  .map(node => stripBidiControls(node.text()))

describe('BreadcrumbNav', () => {
  it('renders a labelled ordered list with isolated labels, one current page and hidden separators', () => {
    const wrapper = mount(BreadcrumbNav, { props: { items: trail } })
    try {
      const nav = wrapper.get('nav')
      expect(nav.attributes()).toMatchObject({ 'aria-label': 'Breadcrumb', dir: 'ltr' })
      expect(nav.element.tagName).toBe('NAV')
      const items = nav.findAll('ol > li.rtl-breadcrumb-item')
      expect(labels(wrapper)).toEqual(['Home', 'Gaming', 'X15'])
      expect(items[0]!.get('a').attributes()).toMatchObject({ href: '/', class: 'rtl-breadcrumb-link' })
      expect(items[0]!.get('a').text()).toBe(`${FSI}Home${PDI}`)
      expect(items[1]!.get('a').attributes('href')).toBe('/products/laptops/gaming')
      // The current page is text, not a link, and is the only aria-current.
      expect(items[2]!.find('a').exists()).toBe(false)
      expect(items[2]!.get('.rtl-breadcrumb-current').text()).toBe(`${FSI}X15${PDI}`)
      expect(nav.get('li[aria-current="page"]').classes()).toContain('rtl-breadcrumb-item')
      expect(nav.findAll('[aria-current="page"]')).toHaveLength(1)
      expect(nav.get('[aria-current="page"] .rtl-breadcrumb-current').text()).toBe(`${FSI}X15${PDI}`)
      expect(nav.findAll('[data-crumb]')).toHaveLength(3)
      // A separator sits inside every crumb but the first, hidden from assistive technology.
      const separators = nav.findAll('.rtl-breadcrumb-separator')
      expect(separators).toHaveLength(2)
      for (const separator of separators) {
        expect(separator.attributes()).toMatchObject({ 'aria-hidden': 'true', 'data-crumb-separator': '' })
        expect(separator.text()).toBe('›')
      }
      expect(nav.findAll('script')).toHaveLength(0)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('reveals the hidden items from a button and keeps the button for collapsing', async () => {
    const wrapper = mount(BreadcrumbNav, { props: { items: trail } })
    try {
      const nav = wrapper.get('nav')
      const toggle = nav.get<HTMLButtonElement>('button.rtl-breadcrumb-toggle')
      expect(toggle.attributes()).toMatchObject({
        type: 'button',
        'aria-expanded': 'false',
        'aria-label': 'Show 2 hidden items',
        'data-crumb-toggle': '',
      })
      expect(toggle.text()).toBe('…')
      // The button follows the first crumb, where the hidden items belong.
      expect(nav.findAll('ol > li').map(li => li.classes()[0])).toEqual([
        'rtl-breadcrumb-item', 'rtl-breadcrumb-overflow', 'rtl-breadcrumb-item', 'rtl-breadcrumb-item',
      ])

      await toggle.trigger('click')
      expect(labels(wrapper)).toEqual(['Home', 'المنتجات', 'Laptops', 'Gaming', 'X15'])
      expect(nav.findAll('[data-crumb-separator]')).toHaveLength(4)
      expect(nav.findAll('li.rtl-breadcrumb-overflow')).toHaveLength(1)
      expect(toggle.attributes()).toMatchObject({ 'aria-expanded': 'true', 'aria-label': 'Hide 2 items' })

      await toggle.trigger('click')
      expect(labels(wrapper)).toEqual(['Home', 'Gaming', 'X15'])
      expect(toggle.attributes('aria-expanded')).toBe('false')

      // A trail that fits has no button at all.
      await wrapper.setProps({ items: trail.slice(0, 4) })
      expect(nav.find('button').exists()).toBe(false)
      expect(labels(wrapper)).toEqual(['Home', 'المنتجات', 'Laptops', 'Gaming'])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('mirrors the separator for RTL, keeps the glyph in an LTR isolate, and follows a direction change', async () => {
    const wrapper = mount(BreadcrumbNav, { props: { items: trail, dir: 'rtl', maxVisible: 6 } })
    try {
      const nav = wrapper.get('nav')
      expect(nav.attributes('dir')).toBe('rtl')
      const separators = nav.findAll('.rtl-breadcrumb-separator')
      expect(separators).toHaveLength(4)
      for (const separator of separators) {
        expect(separator.text()).toBe('‹')
        expect(separator.attributes()).toMatchObject({ dir: 'ltr' })
        expect(separator.element.getAttribute('style')).toContain('unicode-bidi: isolate')
      }
      // Labels stay in logical order; the trail is never reversed.
      expect(labels(wrapper)).toEqual(['Home', 'المنتجات', 'Laptops', 'Gaming', 'X15'])
      expect(nav.get('[aria-current="page"] .rtl-breadcrumb-current').text()).toBe(`${FSI}X15${PDI}`)
      expect(nav.get('.rtl-breadcrumb-item a').text()).toBe(`${FSI}Home${PDI}`)

      await wrapper.setProps({ dir: 'ltr' })
      expect(nav.attributes('dir')).toBe('ltr')
      for (const separator of nav.findAll('.rtl-breadcrumb-separator')) {
        expect(separator.text()).toBe('›')
        expect(separator.attributes('dir')).toBeUndefined()
      }
      // Without an explicit direction and outside any scope the trail is LTR.
      await wrapper.setProps({ dir: undefined })
      expect(nav.attributes('dir')).toBe('ltr')
      expect(nav.attributes('aria-label')).toBe('Breadcrumb')
      expect(nav.findAll('.rtl-breadcrumb-separator')[0]!.text()).toBe('›')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('accepts every separator kind and lets the separator slot replace the glyph', () => {
    const wrapper = mount(BreadcrumbNav, {
      props: { items: trail, maxVisible: 6, separator: 'arrow' },
      slots: {
        separator: ({ char, mirrored, dir, index }: { char: string, mirrored: boolean, dir: string, index: number }) =>
          h('i', { class: 'sep' }, `${char}|${mirrored}|${dir}|${index}`),
      },
    })
    try {
      const separators = wrapper.findAll('.rtl-breadcrumb-separator')
      expect(separators.map(separator => separator.get('.sep').text())).toEqual([
        '→|false|ltr|1', '→|false|ltr|2', '→|false|ltr|3', '→|false|ltr|4',
      ])
    }
    finally {
      wrapper.unmount()
    }
    for (const [kind, char] of [['slash', '/'], ['dot', '•'], ['chevron', '›']] as const) {
      const plain = mount(BreadcrumbNav, { props: { items: trail.slice(0, 2), separator: kind } })
      try {
        expect(plain.get('.rtl-breadcrumb-separator').text()).toBe(char)
        expect(plain.get('.rtl-breadcrumb-separator').attributes('dir')).toBeUndefined()
      }
      finally {
        plain.unmount()
      }
    }
  })

  it('lets the item slot replace the link while the crumb keeps its list semantics', () => {
    const wrapper = mount(BreadcrumbNav, {
      props: { items: [trail[0]!, trail[4]!] },
      slots: {
        item: ({ item, index, current, label }: { item: BreadcrumbItem, index: number, current: boolean, label: string }) =>
          h('router-link', { to: item.href, 'data-current': current, 'data-index': index }, label),
      },
    })
    try {
      const items = wrapper.findAll('.rtl-breadcrumb-item')
      expect(items.map(item => item.get('router-link').attributes('data-index'))).toEqual(['0', '1'])
      expect(items[1]!.get('router-link').attributes('data-current')).toBe('true')
      expect(items[1]!.attributes('aria-current')).toBe('page')
      expect(items[1]!.get('router-link').text()).toBe(`${FSI}X15${PDI}`)
      expect(items[0]!.get('router-link').attributes('data-current')).toBe('false')
      expect(items[0]!.attributes('aria-current')).toBeUndefined()
      expect(wrapper.find('a.rtl-breadcrumb-link').exists()).toBe(false)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('shortens long labels on grapheme boundaries and isolates them', () => {
    const long = `${'الإعداد'.repeat(12)} 👨‍👩‍👧‍👦 نهاية`
    const wrapper = mount(BreadcrumbNav, { props: { items: [{ label: 'Home', href: '/' }, { label: long }], dir: 'rtl' } })
    try {
      const current = wrapper.get('.rtl-breadcrumb-current')
      const shown = current.text()
      expect(shown.startsWith(FSI)).toBe(true)
      expect(shown.endsWith(`${PDI}`)).toBe(true)
      expect(shown).toContain('…')
      const stripped = stripBidiControls(shown)
      expect([...new Intl.Segmenter().segment(stripped)]).toHaveLength(32)
      expect(stripped.endsWith('…')).toBe(true)
      expect(current.attributes('title')).toBeUndefined()
      // The cut is a prefix of whole grapheme clusters of the original label.
      const original = [...new Intl.Segmenter().segment(long)].map(part => part.segment)
      expect([...new Intl.Segmenter().segment(stripped.slice(0, -1))].map(part => part.segment)).toEqual(original.slice(0, 31))
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders escaped JSON-LD with absolute urls only when asked', () => {
    const items = [...trail.slice(0, 2), { label: 'A <b>& "x"</b>', href: '/x?y=1&z=2' }]
    const wrapper = mount(BreadcrumbNav, { props: { items, maxVisible: 6, baseUrl: 'https://example.com/docs/', jsonLd: true } })
    try {
      const script = wrapper.get('nav > script')
      expect(script.attributes()).toEqual({ type: 'application/ld+json' })
      const html = script.element.innerHTML
      expect(html).not.toContain('<')
      expect(html).not.toContain('>')
      expect(html).not.toContain('&')
      expect(JSON.parse(html)).toEqual({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://example.com/' },
          { '@type': 'ListItem', position: 2, name: 'المنتجات', item: 'https://example.com/products' },
          { '@type': 'ListItem', position: 3, name: 'A <b>& "x"</b>', item: 'https://example.com/x?y=1&z=2' },
        ],
      })
      // A label is never truncated inside the structured data.
      expect(JSON.parse(html).itemListElement[2].name).toBe('A <b>& "x"</b>')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders a translated toggle label from a string or a function and follows prop changes', async () => {
    const wrapper = mount(BreadcrumbNav, { props: { items: trail, dir: 'rtl', toggleLabel: 'إظهار العناصر المخفية' } })
    try {
      const toggle = wrapper.get('button.rtl-breadcrumb-toggle')
      expect(toggle.attributes('aria-label')).toBe('إظهار العناصر المخفية')
      await toggle.trigger('click')
      expect(toggle.attributes('aria-label')).toBe('إظهار العناصر المخفية')

      await wrapper.setProps({ toggleLabel: (count: number, expanded: boolean) => (expanded ? `إخفاء ${count}` : `إظهار ${count}`) })
      expect(toggle.attributes('aria-label')).toBe('إخفاء 2')
      await toggle.trigger('click')
      expect(toggle.attributes('aria-label')).toBe('إظهار 2')

      await wrapper.setProps({ toggleLabel: undefined })
      expect(toggle.attributes('aria-label')).toBe('Show 2 hidden items')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('passes attributes to the landmark and honours maxVisible', async () => {
    const wrapper = mount(BreadcrumbNav, {
      props: { items: trail, maxVisible: 3 },
      attrs: { 'aria-label': 'You are here', 'data-testid': 'trail', class: 'extra' },
    })
    try {
      const nav = wrapper.get('nav')
      expect(nav.attributes()).toMatchObject({ 'aria-label': 'You are here', 'data-testid': 'trail' })
      expect([...nav.classes()].sort()).toEqual(['extra', 'rtl-breadcrumb'])
      // Three slots: the button, then the two crumbs nearest the current page.
      expect(labels(wrapper)).toEqual(['Gaming', 'X15'])
      expect(nav.get('button').attributes('aria-label')).toBe('Show 3 hidden items')

      await wrapper.setProps({ maxVisible: 2 })
      expect(labels(wrapper)).toEqual(['X15'])
      expect(nav.get('button').attributes('aria-label')).toBe('Show 4 hidden items')
      await nextTick()
    }
    finally {
      wrapper.unmount()
    }
  })

  it('uses logical styles only and never injects HTML', () => {
    const wrapper = mount(BreadcrumbNav, { props: { items: trail, jsonLd: true, baseUrl: 'https://example.com' } })
    try {
      const styles = wrapper.findAll('[style]').map(node => node.element.getAttribute('style') ?? '')
      expect(styles.length).toBeGreaterThanOrEqual(4)
      for (const style of styles) {
        expect(style).not.toMatch(/(^|;)\s*(margin|padding|border|inset)-(left|right)\s*:/)
        expect(style).not.toMatch(/(^|;)\s*(left|right|float|text-align|clear)\s*:/)
      }
      expect(wrapper.get('ol').element.getAttribute('style')).toContain('flex-wrap: wrap')
      expect(wrapper.html()).not.toContain('v-html')
      // Only the JSON-LD script uses innerHTML, and its content is escaped.
      expect(wrapper.findAll('script')).toHaveLength(1)
    }
    finally {
      wrapper.unmount()
    }
  })
})
