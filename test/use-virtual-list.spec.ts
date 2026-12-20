import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref, shallowRef, toValue } from 'vue'
import type { Direction, UseVirtualListOptions, UseVirtualListReturn, VirtualAxis } from '../src'
import { createRtl, RtlProvider, useVirtualList } from '../src'

const VIEWPORT = 200

/**
 * jsdom has no layout, so give the scroller the geometry of a real one: a
 * fixed client size, a scroll size read from the spacer, and a scrollLeft
 * that runs from 0 to -max in RTL, as browsers do.
 */
const faked = new WeakSet<HTMLElement>()

function fakeScroller(el: HTMLElement): void {
  if (faked.has(el)) return
  faked.add(el)
  let left = 0
  let top = 0
  const spacer = (): HTMLElement => el.firstElementChild as HTMLElement
  const rtl = (): boolean => el.closest('[dir]')?.getAttribute('dir') === 'rtl'
  const maxLeft = (): number => Math.max(0, parseFloat(spacer().style.getPropertyValue('inline-size')) - VIEWPORT || 0)
  const maxTop = (): number => Math.max(0, parseFloat(spacer().style.getPropertyValue('block-size')) - VIEWPORT || 0)
  Object.defineProperties(el, {
    clientWidth: { configurable: true, get: () => VIEWPORT },
    clientHeight: { configurable: true, get: () => VIEWPORT },
    scrollWidth: { configurable: true, get: () => maxLeft() + VIEWPORT },
    scrollHeight: { configurable: true, get: () => maxTop() + VIEWPORT },
    scrollLeft: {
      configurable: true,
      get: () => (rtl() ? Math.min(0, Math.max(-maxLeft(), left)) : Math.max(0, Math.min(maxLeft(), left))),
      set: (value: number) => {
        left = value
      },
    },
    scrollTop: {
      configurable: true,
      get: () => Math.max(0, Math.min(maxTop(), top)),
      set: (value: number) => {
        top = value
      },
    },
  })
}

interface Harness {
  wrapper: VueWrapper
  list: UseVirtualListReturn
  scroller: () => HTMLElement
  indexes: () => number[]
}

/** Custom markup the way the guide shows it: a container, a spacer and one element per item. */
function harness(options: Omit<UseVirtualListOptions, 'container'>, wrap?: (child: () => ReturnType<typeof h>) => ReturnType<typeof h>, plugins: ReturnType<typeof createRtl>[] = []): Harness {
  let list!: UseVirtualListReturn
  const Inner = defineComponent({
    setup() {
      const container = shallowRef<HTMLElement | null>(null)
      list = useVirtualList({ ...options, container })
      return () => h('div', {
        ref: (el: unknown) => {
          if (el) fakeScroller(el as HTMLElement)
          container.value = el as HTMLElement | null
        },
        id: 'scroller',
        dir: list.dir.value,
        onScroll: list.onScroll,
        onKeydown: list.onKeydown,
        onFocusin: list.onFocusin,
      }, [
        h('div', {
          style: toValue(options.axis) === 'inline'
            ? { inlineSize: `${list.totalSize.value}px` }
            : { blockSize: `${list.totalSize.value}px` },
        }, list.items.value.map(item => h('button', {
          key: item.index,
          type: 'button',
          'data-index': item.index,
          tabindex: item.active ? 0 : -1,
          style: item.style,
        }, `item ${item.index}`))),
      ])
    },
  })
  const wrapper = mount(defineComponent({ setup: () => () => (wrap ? wrap(() => h(Inner)) : h(Inner)) }), {
    attachTo: document.body,
    global: { plugins },
  })
  return {
    wrapper,
    list,
    scroller: () => document.getElementById('scroller')!,
    indexes: () => list.items.value.map(item => item.index),
  }
}

function range(start: number, end: number): number[] {
  return Array.from({ length: end - start }, (_, i) => start + i)
}

describe('useVirtualList', () => {
  beforeEach(() => {
    // jsdom only reflects an inline `direction`; resolve it from the nearest dir attribute as a browser would.
    vi.spyOn(window, 'getComputedStyle').mockImplementation(el => ({
      direction: (el as Element).closest('[dir]')?.getAttribute('dir') || 'ltr',
    }) as CSSStyleDeclaration)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('renders the first window once the container is measured', async () => {
    const { wrapper, list, indexes } = harness({ count: 1000, itemSize: 40, axis: 'inline' })
    try {
      await nextTick()
      expect(list.totalSize.value).toBe(40_000)
      expect(indexes()).toEqual(range(0, 8))
      expect(list.items.value[2]).toMatchObject({
        index: 2,
        offset: 80,
        size: 40,
        active: false,
        style: { position: 'absolute', insetInlineStart: '80px', inlineSize: '40px', direction: 'ltr' },
      })
      expect(list.items.value[0]!.active).toBe(true)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('reads a negative RTL scrollLeft as a positive offset from the right edge', async () => {
    const { wrapper, list, scroller, indexes } = harness({ count: 1000, itemSize: 40, axis: 'inline', dir: 'rtl' })
    try {
      await nextTick()
      scroller().scrollLeft = -400
      await wrapper.get('#scroller').trigger('scroll')
      expect(list.offset.value).toBe(400)
      expect(list.range.value).toMatchObject({ start: 7, end: 18 })
      // Item 0 stays rendered because it is the active one.
      expect(indexes()).toEqual([0, ...range(7, 18)])
      expect(list.items.value.every(item => item.style.direction === 'rtl')).toBe(true)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('scrolls to an index with a negative scrollLeft in RTL and a positive one in LTR', async () => {
    for (const dir of ['rtl', 'ltr'] as const) {
      const { wrapper, list, scroller } = harness({ count: 100, itemSize: 40, axis: 'inline', dir })
      try {
        await nextTick()
        list.scrollToIndex(10)
        expect(scroller().scrollLeft).toBe(dir === 'rtl' ? -400 : 400)
        expect(list.offset.value).toBe(400)
        expect(list.range.value.start).toBe(7)

        list.scrollToIndex(10, { align: 'end' })
        expect(list.offset.value).toBe(240)
        list.scrollToIndex(99, { align: 'center' })
        expect(list.offset.value).toBe(3800)
      }
      finally {
        wrapper.unmount()
      }
    }
  })

  it('takes the direction from the nearest RtlProvider or createRtl, and the dir option over both', async () => {
    const provided = harness({ count: 10, itemSize: 40 }, child => h(RtlProvider, { dir: 'rtl' }, child))
    expect(provided.list.dir.value).toBe('rtl')
    provided.wrapper.unmount()

    const rtl = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
    const app = harness({ count: 10, itemSize: 40 }, undefined, [rtl])
    expect(app.list.dir.value).toBe('rtl')
    rtl.setLocale('en')
    expect(app.list.dir.value).toBe('ltr')
    app.wrapper.unmount()
    rtl.dispose()

    const explicit = harness({ count: 10, itemSize: 40, dir: 'ltr' }, child => h(RtlProvider, { dir: 'rtl' }, child))
    expect(explicit.list.dir.value).toBe('ltr')
    explicit.wrapper.unmount()

    const scope = effectScope()
    scope.run(() => {
      expect(useVirtualList({ count: 10, itemSize: 40 }).dir.value).toBe('ltr')
    })
    scope.stop()
  })

  it('keeps the logical offset when the direction changes', async () => {
    const dir = ref<Direction>('ltr')
    const { wrapper, list, scroller } = harness({ count: 100, itemSize: 40, axis: 'inline', dir })
    try {
      await nextTick()
      list.scrollToIndex(10)
      expect(scroller().scrollLeft).toBe(400)
      dir.value = 'rtl'
      await nextTick()
      await nextTick()
      expect(scroller().scrollLeft).toBe(-400)
      expect(list.offset.value).toBe(400)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('applies a scrollToIndex made before the container exists once it mounts', async () => {
    let list!: UseVirtualListReturn
    const container = shallowRef<HTMLElement | null>(null)
    const wrapper = mount(defineComponent({
      setup() {
        list = useVirtualList({ count: 100, itemSize: 40, axis: 'inline', dir: 'rtl', container })
        list.scrollToIndex(20)
        return () => h('div', { dir: 'rtl', ref: (el: unknown) => {
          if (el) fakeScroller(el as HTMLElement)
          container.value = el as HTMLElement | null
        } }, [h('div', { style: { inlineSize: `${list.totalSize.value}px` } })])
      },
    }), { attachTo: document.body })
    try {
      expect(list.offset.value).toBe(800)
      await nextTick()
      expect(container.value!.scrollLeft).toBe(-800)
      expect(list.offset.value).toBe(800)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('moves the keyboard with the reading direction and keeps focus on the new item', async () => {
    const { wrapper, list, scroller } = harness({ count: 100, itemSize: 40, axis: 'inline', dir: 'rtl' })
    try {
      await nextTick()
      const first = wrapper.get<HTMLButtonElement>('[data-index="0"]')
      first.element.focus()
      await first.trigger('focusin')

      const left = await keydown(first.element, 'ArrowLeft')
      expect(left.defaultPrevented).toBe(true)
      expect(list.activeIndex.value).toBe(1)
      await nextTick()
      expect(document.activeElement).toBe(scroller().querySelector('[data-index="1"]'))

      await keydown(document.activeElement!, 'ArrowRight')
      expect(list.activeIndex.value).toBe(0)

      // End scrolls the last item into view at the end edge, and focus follows it.
      await keydown(document.activeElement!, 'End')
      await nextTick()
      expect(list.activeIndex.value).toBe(99)
      expect(list.offset.value).toBe(3800)
      expect(scroller().scrollLeft).toBe(-3800)
      expect(document.activeElement).toBe(scroller().querySelector('[data-index="99"]'))

      // The vertical arrows do nothing in a horizontal list.
      const down = await keydown(document.activeElement!, 'ArrowDown')
      expect(down.defaultPrevented).toBe(false)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('pages by the number of items that fit and ignores modified keys and text fields', async () => {
    const { wrapper, list } = harness({ count: 100, itemSize: 40, gap: 10 })
    try {
      await nextTick()
      await keydown(wrapper.get('#scroller').element, 'PageDown')
      // (200 + 10) / 50 items fit: four of them.
      expect(list.activeIndex.value).toBe(4)
      expect(await keydown(wrapper.get('#scroller').element, 'ArrowDown', { altKey: true })).toMatchObject({ defaultPrevented: false })
      expect(list.activeIndex.value).toBe(4)

      const input = document.createElement('input')
      wrapper.get('[data-index="4"]').element.appendChild(input)
      expect(await keydown(input, 'ArrowDown')).toMatchObject({ defaultPrevented: false })
      expect(await keydown(wrapper.get('#scroller').element, 'Enter')).toMatchObject({ defaultPrevented: false })
      expect(list.activeIndex.value).toBe(4)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('makes a focused item the active one', async () => {
    const { wrapper, list } = harness({ count: 100, itemSize: 40 })
    try {
      await nextTick()
      await wrapper.get('[data-index="3"]').trigger('focusin')
      expect(list.activeIndex.value).toBe(3)
      await wrapper.get('#scroller').trigger('focusin')
      expect(list.activeIndex.value).toBe(3)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('scrolls a block list with scrollTop, whatever the direction', async () => {
    const { wrapper, list, scroller } = harness({ count: 100, itemSize: 40, dir: 'rtl' })
    try {
      await nextTick()
      list.scrollToIndex(10)
      expect(scroller().scrollTop).toBe(400)
      expect(scroller().scrollLeft).toBe(0)
      expect(list.items.value.find(item => item.index === 10)!.style).toMatchObject({ insetBlockStart: '400px', blockSize: '40px', inlineSize: '100%' })
      scroller().scrollTop = 1000
      await wrapper.get('#scroller').trigger('scroll')
      expect(list.range.value).toMatchObject({ start: 22, end: 33 })
    }
    finally {
      wrapper.unmount()
    }
  })

  it('follows count, itemSize and axis changes', async () => {
    const count = ref(100)
    const itemSize = ref<number | number[]>(40)
    const axis = ref<VirtualAxis>('block')
    const { wrapper, list, indexes } = harness({ count, itemSize, axis })
    try {
      await nextTick()
      list.scrollToIndex(50)
      count.value = 10
      expect(list.totalSize.value).toBe(400)
      // The offset is kept inside the shorter list; item 0 stays as the active one.
      expect(indexes()).toEqual([0, ...range(2, 10)])
      itemSize.value = [100, 100, 100]
      expect(list.totalSize.value).toBe(300)
      axis.value = 'inline'
      await nextTick()
      expect(list.items.value[0]!.style.insetInlineStart).toBe('0px')
      count.value = 0
      expect(list.items.value).toEqual([])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('re-measures on resize and disconnects the observer on unmount', async () => {
    const observe = vi.fn()
    const disconnect = vi.fn()
    let notify: () => void = () => {}
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) {
        notify = callback
      }

      observe = observe
      disconnect = disconnect
    })
    const { wrapper, list, scroller } = harness({ count: 100, itemSize: 40 })
    await nextTick()
    expect(observe).toHaveBeenCalledWith(scroller())
    Object.defineProperty(scroller(), 'clientHeight', { configurable: true, get: () => 400 })
    notify()
    expect(list.range.value.end).toBe(13)
    wrapper.unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })
})

async function keydown(target: Element, key: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  await nextTick()
  return event
}
