import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { Direction, DrawerSide } from '../../src'
import { DrawerPanel } from '../../src'
import { attachHost, removeHosts } from './hosts'

const DRAWER_WIDTH = 280
const SHEET_HEIGHT = 200

async function settled(el: HTMLElement): Promise<void> {
  await Promise.all(el.getAnimations().map(animation => animation.finished))
}

describe('DrawerPanel in real Chromium', () => {
  afterEach(removeHosts)

  it('places side="start" at the right edge in dir="rtl" and at the left edge in dir="ltr"', async () => {
    const host = attachHost(document.createElement('section'))
    // Opposite host direction so only the drawer's own dir positions it.
    host.dir = 'ltr'
    const open = ref(true)
    const dir = ref<Direction>('rtl')
    const side = ref<DrawerSide>('start')

    const wrapper = mount(defineComponent({
      setup: () => () => h(DrawerPanel, {
        modelValue: open.value,
        'onUpdate:modelValue': (v: boolean) => { open.value = v },
        dir: dir.value,
        side: side.value,
        style: {
          inlineSize: side.value === 'top' || side.value === 'bottom' ? 'auto' : `${DRAWER_WIDTH}px`,
          blockSize: side.value === 'top' || side.value === 'bottom' ? `${SHEET_HEIGHT}px` : 'auto',
          background: 'Canvas',
          color: 'CanvasText',
        },
      }, () => [
        h('button', { type: 'button', id: 'drawer-first' }, 'الأول'),
        h('button', { type: 'button', id: 'drawer-second' }, 'الثاني'),
      ]),
    }), { attachTo: host })

    try {
      const panel = wrapper.get<HTMLElement>('.rtl-drawer-panel').element
      const [entrance] = panel.getAnimations()
      expect((entrance!.effect as KeyframeEffect).getKeyframes()[0]!.transform).toBe('translateX(100%)')
      await settled(panel)

      const viewport = document.documentElement.clientWidth
      const rect = panel.getBoundingClientRect()
      expect(getComputedStyle(panel).position).toBe('fixed')
      expect(getComputedStyle(panel).direction).toBe('rtl')
      expect(rect.right).toBeCloseTo(viewport, 0)
      expect(rect.width).toBeCloseTo(DRAWER_WIDTH, 0)
      expect(rect.top).toBeCloseTo(0, 0)
      expect(rect.bottom).toBeCloseTo(window.innerHeight, 0)

      // side="end" in RTL sits on the left edge.
      side.value = 'end'
      await nextTick()
      expect(panel.getBoundingClientRect().left).toBeCloseTo(0, 0)

      // side="start" in LTR sits on the left edge.
      side.value = 'start'
      dir.value = 'ltr'
      await nextTick()
      expect(panel.getBoundingClientRect().left).toBeCloseTo(0, 0)
      expect(panel.getBoundingClientRect().width).toBeCloseTo(DRAWER_WIDTH, 0)

      // side="bottom" spans the full inline width at the bottom edge.
      side.value = 'bottom'
      await nextTick()
      const bottomRect = panel.getBoundingClientRect()
      expect(bottomRect.bottom).toBeCloseTo(window.innerHeight, 0)
      expect(bottomRect.left).toBeCloseTo(0, 0)
      expect(bottomRect.right).toBeCloseTo(viewport, 0)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('closes an RTL start drawer on a real rightward swipe and stays open on a leftward drag', async () => {
    const host = attachHost(document.createElement('section'))
    const open = ref(true)
    const wrapper = mount(defineComponent({
      setup: () => () => h(DrawerPanel, {
        modelValue: open.value,
        'onUpdate:modelValue': (v: boolean) => { open.value = v },
        dir: 'rtl',
        side: 'start',
        style: {
          inlineSize: `${DRAWER_WIDTH}px`,
          background: 'Canvas',
          color: 'CanvasText',
        },
      }, () => h('div', { style: { padding: '24px' } }, 'القائمة')),
    }), { attachTo: host })

    try {
      const panel = wrapper.get<HTMLElement>('.rtl-drawer-panel').element
      await settled(panel)
      expect(panel.getBoundingClientRect().right).toBeCloseTo(document.documentElement.clientWidth, 0)

      // Drag left (inward): must stay open.
      await userEvent.dragAndDrop(panel, panel, {
        sourcePosition: { x: 220, y: 120 },
        targetPosition: { x: 40, y: 120 },
        timeout: 5_000,
      })
      await nextTick()
      expect(open.value).toBe(true)

      // Drag right (toward the right edge, > 40% of 280px): closes.
      await userEvent.dragAndDrop(panel, panel, {
        sourcePosition: { x: 40, y: 120 },
        targetPosition: { x: 230, y: 120 },
        timeout: 5_000,
      })
      await nextTick()
      expect(open.value).toBe(false)
    }
    finally {
      wrapper.unmount()
    }
  })
})
