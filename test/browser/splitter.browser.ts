import { cdp, userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { SplitPane } from '../../src'
import { attachHost, removeHosts } from './hosts'

function mountSplit(dir: 'ltr' | 'rtl') {
  const host = attachHost(document.createElement('div'))
  host.style.cssText = 'inline-size: 600px; block-size: 200px;'
  const size = ref(200)
  const wrapper = mount(defineComponent({
    setup() {
      return () => h(SplitPane, {
        size: size.value,
        min: 50,
        max: 550,
        dir,
        style: 'inline-size: 100%; block-size: 100%;',
        'onUpdate:size': (next: number) => { size.value = next },
      }, {
        start: () => h('div', 'start'),
        end: () => h('div', 'end'),
      })
    },
  }), { attachTo: host })
  return { size, wrapper }
}

/**
 * Drag with the real Chromium mouse through CDP input events. Coordinates
 * are relative to the test iframe; the iframe's own offset in the page is
 * added so the events land where the separator is rendered.
 */
async function dragMouse(from: { x: number, y: number }, to: { x: number, y: number }): Promise<void> {
  const frame = window.frameElement?.getBoundingClientRect()
  const ox = frame?.left ?? 0
  const oy = frame?.top ?? 0
  const session = cdp()
  await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ox + from.x, y: oy + from.y })
  await session.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: ox + from.x,
    y: oy + from.y,
    button: 'left',
    buttons: 1,
    clickCount: 1,
  })
  const steps = 4
  for (let step = 1; step <= steps; step++) {
    await session.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: ox + from.x + ((to.x - from.x) * step) / steps,
      y: oy + from.y + ((to.y - from.y) * step) / steps,
      button: 'left',
      buttons: 1,
    })
  }
  await session.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: ox + to.x,
    y: oy + to.y,
    button: 'left',
    buttons: 0,
    clickCount: 1,
  })
}

describe('SplitPane separator dragged with the real mouse in Chromium', () => {
  afterEach(removeHosts)

  for (const dir of ['ltr', 'rtl'] as const) {
    it(`grows the start pane when dragging toward the inline end in dir=${dir}`, async () => {
      const { size, wrapper } = mountSplit(dir)
      try {
        const start = wrapper.get('.rtl-split-start').element as HTMLElement
        const end = wrapper.get('.rtl-split-end').element as HTMLElement
        const separator = wrapper.get('.rtl-split-separator').element as HTMLElement
        await nextTick()

        expect(getComputedStyle(wrapper.get('.rtl-split').element).direction).toBe(dir)
        expect(start.getBoundingClientRect().width).toBeCloseTo(200, 0)
        const startRect = start.getBoundingClientRect()
        const endRect = end.getBoundingClientRect()
        if (dir === 'rtl') {
          // The start pane sits at the inline start: on the right in RTL.
          expect(startRect.left).toBeGreaterThan(endRect.left)
        }
        else {
          expect(startRect.left).toBeLessThan(endRect.left)
        }

        const rect = separator.getBoundingClientRect()
        const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        // Drag 60px toward the inline end: right in LTR, left in RTL.
        const delta = dir === 'rtl' ? -60 : 60
        await dragMouse(from, { x: from.x + delta, y: from.y })
        await nextTick()
        expect(size.value).toBe(260)
        expect(start.getBoundingClientRect().width).toBeCloseTo(260, 0)

        // Dragging back by the same physical distance restores the width.
        const back = separator.getBoundingClientRect()
        const backFrom = { x: back.left + back.width / 2, y: back.top + back.height / 2 }
        await dragMouse(backFrom, { x: backFrom.x - delta, y: backFrom.y })
        await nextTick()
        expect(size.value).toBe(200)
        expect(start.getBoundingClientRect().width).toBeCloseTo(200, 0)
      }
      finally {
        wrapper.unmount()
      }
    })
  }

  it('mirrors arrow keys on the focused separator in RTL', async () => {
    const { size, wrapper } = mountSplit('rtl')
    try {
      const separator = wrapper.get('.rtl-split-separator').element as HTMLElement
      separator.focus()
      expect(document.activeElement).toBe(separator)
      await userEvent.keyboard('{ArrowLeft}')
      await nextTick()
      expect(size.value).toBe(216)
      await userEvent.keyboard('{ArrowRight}')
      await nextTick()
      expect(size.value).toBe(200)
    }
    finally {
      wrapper.unmount()
    }
  })
})
