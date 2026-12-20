import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { Direction, VirtualListExposed } from '../../src'
import { VirtualList } from '../../src'
import { attachHost, removeHosts } from './hosts'

const WIDTH = 200
const SIZE = 50

interface Fixture {
  dir: ReturnType<typeof ref<Direction>>
  list: () => VirtualListExposed
  scroller: () => HTMLElement
  item: (index: number) => HTMLElement
  indexes: () => number[]
  unmount: () => void
}

/** A horizontal list of fixed-size items in a 200px scroller with no scrollbar. */
function fixture(dir: Direction): Fixture {
  const host = attachHost(document.createElement('section'))
  // The page direction is the opposite of the list's, so only the list's own dir can place the items.
  host.dir = dir === 'rtl' ? 'ltr' : 'rtl'
  const dirRef = ref<Direction>(dir)
  const exposed = ref<VirtualListExposed>()
  const wrapper = mount(defineComponent({
    setup: () => () => h(VirtualList, {
      ref: exposed,
      count: 100,
      itemSize: SIZE,
      axis: 'inline',
      dir: dirRef.value,
      overscan: 1,
      style: { inlineSize: `${WIDTH}px`, blockSize: '40px', scrollbarWidth: 'none' },
    }, { default: ({ index }: { index: number }) => `#${index}` }),
  }), { attachTo: host })
  return {
    dir: dirRef,
    list: () => exposed.value!,
    scroller: () => wrapper.get<HTMLElement>('.rtl-virtual-list').element,
    item: index => wrapper.get<HTMLElement>(`[data-index="${index}"]`).element,
    indexes: () => wrapper.findAll('.rtl-virtual-list-item').map(node => Number(node.attributes('data-index'))),
    unmount: () => wrapper.unmount(),
  }
}

/** Wait for the scroll event the browser fires after a programmatic scroll, and the render after it. */
async function settle(): Promise<void> {
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  await nextTick()
}

describe('VirtualList in real Chromium', () => {
  afterEach(removeHosts)

  it('starts at the right edge in dir=rtl, and scrollToIndex(3) shows item 3 at the right', async () => {
    const view = fixture('rtl')
    try {
      await settle()
      const box = view.scroller().getBoundingClientRect()
      // Item 0 is the first one at the inline start, which is the right edge in RTL.
      expect(view.item(0).getBoundingClientRect().right).toBeCloseTo(box.right, 0)
      expect(view.item(1).getBoundingClientRect().right).toBeCloseTo(box.right - SIZE, 0)

      view.list().scrollToIndex(3)
      await settle()
      // The browser's own coordinate is negative; the list never sees it.
      expect(view.scroller().scrollLeft).toBeCloseTo(-3 * SIZE, 0)
      const item = view.item(3).getBoundingClientRect()
      expect(item.right).toBeCloseTo(box.right, 0)
      expect(item.left).toBeCloseTo(box.right - SIZE, 0)
      // Items 3 to 6 fill the viewport, from right to left.
      expect(view.item(6).getBoundingClientRect().left).toBeCloseTo(box.left, 0)
      expect(view.indexes()).toEqual([0, 2, 3, 4, 5, 6, 7])
    }
    finally {
      view.unmount()
    }
  })

  it('shows the same item at the left edge in dir=ltr', async () => {
    const view = fixture('ltr')
    try {
      await settle()
      view.list().scrollToIndex(3)
      await settle()
      const box = view.scroller().getBoundingClientRect()
      expect(view.scroller().scrollLeft).toBeCloseTo(3 * SIZE, 0)
      expect(view.item(3).getBoundingClientRect().left).toBeCloseTo(box.left, 0)
    }
    finally {
      view.unmount()
    }
  })

  it('renders the right window while the user scrolls toward the left in RTL', async () => {
    const view = fixture('rtl')
    try {
      await settle()
      view.scroller().scrollLeft = -40 * SIZE
      await settle()
      expect(view.indexes()).toEqual([0, 39, 40, 41, 42, 43, 44])
      const box = view.scroller().getBoundingClientRect()
      expect(view.item(40).getBoundingClientRect().right).toBeCloseTo(box.right, 0)

      // Past the end, the last item sits at the left edge.
      view.scroller().scrollLeft = -1e6
      await settle()
      expect(view.indexes().at(-1)).toBe(99)
      expect(view.item(99).getBoundingClientRect().left).toBeCloseTo(box.left, 0)
    }
    finally {
      view.unmount()
    }
  })

  it('keeps the item in view when the direction flips at runtime', async () => {
    const view = fixture('rtl')
    try {
      await settle()
      view.list().scrollToIndex(10)
      await settle()
      view.dir.value = 'ltr'
      await settle()
      expect(view.scroller().scrollLeft).toBeCloseTo(10 * SIZE, 0)
      expect(view.item(10).getBoundingClientRect().left).toBeCloseTo(view.scroller().getBoundingClientRect().left, 0)
    }
    finally {
      view.unmount()
    }
  })

  it('moves focus to the left with ArrowLeft in RTL and scrolls the item into view', async () => {
    const view = fixture('rtl')
    try {
      await settle()
      view.item(0).focus()
      for (let i = 0; i < 5; i++) await userEvent.keyboard('{ArrowLeft}')
      await settle()
      expect(document.activeElement).toBe(view.item(5))
      const box = view.scroller().getBoundingClientRect()
      const item = view.item(5).getBoundingClientRect()
      // Item 5 is the next one toward the inline end; it was scrolled just into view at the left edge.
      expect(item.left).toBeCloseTo(box.left, 0)
      expect(view.scroller().scrollLeft).toBeCloseTo(-(6 * SIZE - WIDTH), 0)

      await userEvent.keyboard('{ArrowRight}')
      await settle()
      expect(document.activeElement).toBe(view.item(4))
    }
    finally {
      view.unmount()
    }
  })
})
