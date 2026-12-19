import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { Direction, ToastPosition, ToastRegionExposed } from '../../src'
import { ToastRegion } from '../../src'
import { attachHost, removeHosts } from './hosts'

const WIDTH = 240
const HEIGHT = 40

interface Fixture {
  dir: ReturnType<typeof ref<Direction>>
  position: ReturnType<typeof ref<ToastPosition>>
  toasts: () => ToastRegionExposed
  region: () => HTMLElement
  item: (id: string) => HTMLElement
  ids: () => string[]
  unmount: () => void
}

/** A region with fixed-size toasts, so a swipe has a known distance to travel. */
function fixture(dir: Direction, position: ToastPosition): Fixture {
  const host = attachHost(document.createElement('section'))
  // The page direction is the opposite of the region's, so only the region's own dir can place it.
  host.dir = dir === 'rtl' ? 'ltr' : 'rtl'
  const dirRef = ref<Direction>(dir)
  const positionRef = ref<ToastPosition>(position)
  const exposed = ref<ToastRegionExposed>()
  const wrapper = mount(defineComponent({
    setup: () => () => h(ToastRegion, { ref: exposed, dir: dirRef.value, position: positionRef.value, limit: 5 }, {
      toast: ({ toast }: { toast: { text: string } }) => h('div', {
        style: { inlineSize: `${WIDTH}px`, blockSize: `${HEIGHT}px`, background: 'Canvas', color: 'CanvasText' },
      }, toast.text),
    }),
  }), { attachTo: host })
  return {
    dir: dirRef,
    position: positionRef,
    toasts: () => exposed.value!,
    region: () => wrapper.get<HTMLElement>('.rtl-toast-region').element,
    item: id => wrapper.get<HTMLElement>(`[data-toast-id="${id}"]`).element,
    ids: () => wrapper.findAll('.rtl-toast').map(node => node.attributes('data-toast-id')!),
    unmount: () => wrapper.unmount(),
  }
}

/** The entrance animation moves the box, so measure and press only once it has finished. */
async function settled(el: HTMLElement): Promise<void> {
  await Promise.all(el.getAnimations().map(animation => animation.finished))
}

/** A real mouse press, move and release from `from` to `to` px along the toast's own box. */
async function swipe(el: HTMLElement, from: number, to: number): Promise<void> {
  await userEvent.dragAndDrop(el, el, {
    sourcePosition: { x: from, y: HEIGHT / 2 },
    targetPosition: { x: to, y: HEIGHT / 2 },
    timeout: 5_000,
  })
  await nextTick()
}

describe('ToastRegion in real Chromium', () => {
  afterEach(removeHosts)

  it('puts a bottom-end region at the left edge in dir=rtl and at the right edge in dir=ltr', async () => {
    const view = fixture('rtl', 'bottom-end')
    try {
      const viewport = document.documentElement.clientWidth
      const id = view.toasts().push({ text: 'تم الحفظ', sticky: true })
      await nextTick()
      const item = view.item(id)

      // It slides in from the edge it sits on: the left one here.
      const [entrance] = item.getAnimations()
      expect((entrance!.effect as KeyframeEffect).getKeyframes()[0]!.transform).toBe('translate(-100%, 0%)')
      await settled(item)

      const style = getComputedStyle(view.region())
      expect(style.position).toBe('fixed')
      expect(style.direction).toBe('rtl')
      expect(view.region().getBoundingClientRect().left).toBeCloseTo(0, 0)
      expect(view.region().getBoundingClientRect().bottom).toBeCloseTo(window.innerHeight, 0)
      expect(item.getBoundingClientRect().left).toBeCloseTo(0, 0)
      expect(item.getBoundingClientRect().width).toBeCloseTo(WIDTH, 0)

      // The same logical position after a direction change at runtime.
      view.dir.value = 'ltr'
      await nextTick()
      expect(view.region().getBoundingClientRect().right).toBeCloseTo(viewport, 0)
      expect(view.region().getBoundingClientRect().bottom).toBeCloseTo(window.innerHeight, 0)
      expect(item.getBoundingClientRect().right).toBeCloseTo(viewport, 0)
      const next = view.toasts().push({ text: 'Saved', sticky: true })
      await nextTick()
      const [fromRight] = view.item(next).getAnimations()
      expect((fromRight!.effect as KeyframeEffect).getKeyframes()[0]!.transform).toBe('translate(100%, 0%)')

      // The region itself never takes the pointer; the page under its gaps stays clickable.
      expect(getComputedStyle(view.region()).pointerEvents).toBe('none')
      expect(getComputedStyle(item).pointerEvents).toBe('auto')
    }
    finally {
      view.unmount()
    }
  })

  it('mirrors every logical position between the two directions', async () => {
    const view = fixture('rtl', 'top-start')
    try {
      const viewport = document.documentElement.clientWidth
      const id = view.toasts().push({ text: 'a', sticky: true })
      await nextTick()
      await settled(view.item(id))
      const rect = (): DOMRect => view.item(id).getBoundingClientRect()

      // RTL: start is the right edge.
      expect(rect().right).toBeCloseTo(viewport, 0)
      expect(rect().top).toBeCloseTo(0, 0)
      view.position.value = 'top-end'
      await nextTick()
      expect(rect().left).toBeCloseTo(0, 0)
      view.position.value = 'bottom-start'
      await nextTick()
      expect(rect().right).toBeCloseTo(viewport, 0)
      expect(rect().bottom).toBeCloseTo(window.innerHeight, 0)

      view.position.value = 'top-center'
      await nextTick()
      expect(rect().left + rect().width / 2).toBeCloseTo(viewport / 2, 0)
      view.dir.value = 'ltr'
      await nextTick()
      expect(rect().left + rect().width / 2).toBeCloseTo(viewport / 2, 0)

      // LTR: start is the left edge.
      view.position.value = 'bottom-start'
      await nextTick()
      expect(rect().left).toBeCloseTo(0, 0)
      expect(rect().bottom).toBeCloseTo(window.innerHeight, 0)
    }
    finally {
      view.unmount()
    }
  })

  it('dismisses a toast with a real pointer swipe toward its edge, on the other side after a flip', async () => {
    // A top position, so the toasts are inside the part of the test frame the mouse can reach.
    const view = fixture('rtl', 'top-end')
    try {
      const a = view.toasts().push({ text: 'a', sticky: true })
      const b = view.toasts().push({ text: 'b', sticky: true })
      await nextTick()
      await settled(view.item(a))
      await settled(view.item(b))

      expect(view.item(a).getBoundingClientRect().left).toBeCloseTo(0, 0)

      // RTL top-end sits on the left: a pull to the right is not a dismissal.
      await swipe(view.item(a), 40, 220)
      expect(view.ids()).toEqual([a, b])
      expect(view.item(a).style.transform).toBe('')
      // Toward the left edge but short of the 60 px threshold: back in place.
      await swipe(view.item(a), 200, 160)
      expect(view.ids()).toEqual([a, b])
      await swipe(view.item(a), 220, 40)
      expect(view.ids()).toEqual([b])

      // The same toast after the direction flips: now it leaves to the right.
      view.dir.value = 'ltr'
      await nextTick()
      expect(view.item(b).getBoundingClientRect().right).toBeCloseTo(document.documentElement.clientWidth, 0)
      await swipe(view.item(b), 220, 40)
      expect(view.ids()).toEqual([b])
      await swipe(view.item(b), 40, 220)
      expect(view.ids()).toEqual([])
    }
    finally {
      view.unmount()
    }
  })
})
