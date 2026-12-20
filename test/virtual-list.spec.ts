import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import type { Direction, VirtualListExposed } from '../src'
import { createRtl, RtlProvider, VirtualList } from '../src'

const PHYSICAL = /(?:^|[;\s])(?:top|right|bottom|left|margin-left|margin-right|padding-left|padding-right)\s*:/

/** jsdom has no layout: give the list a 200px viewport and an RTL-aware scrollLeft. */
function layout(el: HTMLElement): void {
  let left = 0
  const max = (): number => Math.max(0, parseFloat((el.firstElementChild as HTMLElement).style.getPropertyValue('inline-size')) - 200 || 0)
  Object.defineProperties(el, {
    clientWidth: { configurable: true, get: () => 200 },
    clientHeight: { configurable: true, get: () => 200 },
    scrollWidth: { configurable: true, get: () => max() + 200 },
    scrollLeft: {
      configurable: true,
      get: () => (el.dir === 'rtl' ? Math.min(0, Math.max(-max(), left)) : Math.max(0, Math.min(max(), left))),
      set: (value: number) => {
        left = value
      },
    },
  })
}

describe('VirtualList', () => {
  beforeEach(() => {
    vi.spyOn(window, 'getComputedStyle').mockImplementation(el => ({
      direction: (el as Element).closest('[dir]')?.getAttribute('dir') || 'ltr',
    }) as CSSStyleDeclaration)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('renders a labelled list of positioned items with logical styles only', () => {
    const wrapper = mount(VirtualList, { props: { count: 500, itemSize: 30, label: 'Messages' } })
    try {
      const list = wrapper.get('.rtl-virtual-list')
      expect(list.attributes()).toMatchObject({ role: 'list', 'aria-label': 'Messages', dir: 'ltr', 'data-axis': 'block' })
      const spacer = wrapper.get<HTMLElement>('.rtl-virtual-list-spacer')
      expect(spacer.attributes('role')).toBe('none')
      expect(spacer.element.style.getPropertyValue('block-size')).toBe('15000px')
      expect(spacer.element.style.getPropertyValue('inline-size')).toBe('100%')

      // Nothing measured yet: the item at the offset and the overscan.
      const items = wrapper.findAll<HTMLElement>('.rtl-virtual-list-item')
      expect(items.map(item => item.attributes('data-index'))).toEqual(['0', '1', '2', '3'])
      expect(items[1]!.attributes()).toMatchObject({ role: 'listitem', 'aria-setsize': '500', 'aria-posinset': '2', tabindex: '-1' })
      expect(items[0]!.attributes()).toMatchObject({ tabindex: '0', 'data-active': '' })
      expect(items[1]!.text()).toBe('1')
      const style = items[1]!.element.style
      expect(style.position).toBe('absolute')
      expect(style.getPropertyValue('inset-block-start')).toBe('30px')
      expect(style.getPropertyValue('block-size')).toBe('30px')
      for (const node of [list, spacer, ...items]) expect(node.attributes('style') || '').not.toMatch(PHYSICAL)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders each item through the default slot', () => {
    const wrapper = mount(VirtualList, {
      props: { count: 3, itemSize: [20, 40, 60], axis: 'inline', dir: 'rtl' },
      slots: { default: ({ index, active, offset, size }: { index: number, active: boolean, offset: number, size: number }) => `${index}:${active}:${offset}:${size}` },
    })
    try {
      expect(wrapper.findAll('.rtl-virtual-list-item').map(item => item.text())).toEqual(['0:true:0:20', '1:false:20:40', '2:false:60:60'])
      expect(wrapper.get('.rtl-virtual-list').attributes()).toMatchObject({ dir: 'rtl', 'data-axis': 'inline' })
      const spacer = wrapper.get<HTMLElement>('.rtl-virtual-list-spacer').element
      expect(spacer.style.getPropertyValue('inline-size')).toBe('120px')
      const third = wrapper.findAll<HTMLElement>('.rtl-virtual-list-item')[2]!.element.style
      expect(third.getPropertyValue('inset-inline-start')).toBe('60px')
      expect(third.getPropertyValue('inline-size')).toBe('60px')
      expect(third.direction).toBe('rtl')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('takes the direction from the nearest scope and follows runtime changes', async () => {
    const dir = ref<Direction>('rtl')
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { dir: dir.value }, () => h(VirtualList, { count: 10, itemSize: 40, axis: 'inline' })),
    }))
    try {
      expect(wrapper.get('.rtl-virtual-list').attributes('dir')).toBe('rtl')
      dir.value = 'ltr'
      await nextTick()
      expect(wrapper.get('.rtl-virtual-list').attributes('dir')).toBe('ltr')
      expect(wrapper.get<HTMLElement>('.rtl-virtual-list-item').element.style.direction).toBe('ltr')
    }
    finally {
      wrapper.unmount()
    }

    const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
    const app = mount(VirtualList, { props: { count: 1, itemSize: 40 }, global: { plugins: [rtl] } })
    expect(app.get('.rtl-virtual-list').attributes('dir')).toBe('rtl')
    app.unmount()
    rtl.dispose()
  })

  it('scrolls to an index through the template ref, from the right edge in RTL', async () => {
    const exposed = ref<VirtualListExposed>()
    const wrapper = mount(defineComponent({
      setup: () => () => h(VirtualList, {
        ref: exposed,
        count: 100,
        itemSize: 40,
        axis: 'inline',
        dir: 'rtl',
        overscan: 1,
      }),
    }), { attachTo: document.body })
    try {
      const list = wrapper.get<HTMLElement>('.rtl-virtual-list').element
      layout(list)
      await wrapper.get('.rtl-virtual-list').trigger('scroll')
      exposed.value!.scrollToIndex(20)
      expect(list.scrollLeft).toBe(-800)
      await nextTick()
      const indexes = wrapper.findAll('.rtl-virtual-list-item').map(item => Number(item.attributes('data-index')))
      // The window around item 20, plus item 0, which keeps the tab stop.
      expect(indexes).toEqual([0, 19, 20, 21, 22, 23, 24, 25])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('moves focus with the arrows: ArrowLeft is the next item in RTL', async () => {
    const wrapper = mount(VirtualList, { props: { count: 50, itemSize: 40, axis: 'inline', dir: 'rtl' }, attachTo: document.body })
    try {
      layout(wrapper.element as HTMLElement)
      await wrapper.trigger('scroll')
      const first = wrapper.get<HTMLElement>('[data-index="0"]')
      first.element.focus()
      await first.trigger('keydown', { key: 'ArrowLeft' })
      await nextTick()
      const second = wrapper.get<HTMLElement>('[data-index="1"]')
      expect(second.attributes('tabindex')).toBe('0')
      expect(first.attributes('tabindex')).toBe('-1')
      expect(document.activeElement).toBe(second.element)
      await second.trigger('keydown', { key: 'ArrowRight' })
      await nextTick()
      expect(document.activeElement).toBe(first.element)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders nothing inside the spacer for an empty list', () => {
    const wrapper = mount(VirtualList, { props: { count: 0, itemSize: 40 } })
    try {
      expect(wrapper.findAll('.rtl-virtual-list-item')).toHaveLength(0)
      expect(wrapper.get<HTMLElement>('.rtl-virtual-list-spacer').element.style.getPropertyValue('block-size')).toBe('0px')
    }
    finally {
      wrapper.unmount()
    }
  })
})

describe('VirtualList with viewportSize', () => {
  it('hydrates the window the server rendered without a mismatch warning', async () => {
    const props = { count: 1000, itemSize: 40, axis: 'inline' as const, viewportSize: 400, label: 'x' }
    const html = await renderToString(createSSRApp({ render: () => h(VirtualList, props) }))
    expect(html.match(/role="listitem"/g)).toHaveLength(13)

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.appendChild(host)
    const app = createSSRApp({ render: () => h(VirtualList, props) })
    app.mount(host)
    await nextTick()
    expect(host.querySelectorAll('[role="listitem"]')).toHaveLength(13)
    expect(warn.mock.calls.filter(call => String(call[0]).includes('hydration'))).toEqual([])
    app.unmount()
    host.remove()
    warn.mockRestore()
  })

  it('accepts itemSize as a function', () => {
    const wrapper = mount(VirtualList, { props: { count: 100, itemSize: (i: number) => 40 + (i % 2) * 20, viewportSize: 200 } })
    expect(wrapper.findAll('[role="listitem"]').length).toBeGreaterThan(4)
    wrapper.unmount()
  })
})
