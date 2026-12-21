import { cdp, userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { ImageCompare } from '../../src'
import { attachHost, removeHosts } from './hosts'

function mountCompare(dir: 'ltr' | 'rtl', initial = 50) {
  const host = attachHost(document.createElement('div'))
  host.style.cssText = 'inline-size: 400px; block-size: 200px;'
  const position = ref(initial)
  const wrapper = mount(defineComponent({
    setup() {
      return () => h(ImageCompare, {
        modelValue: position.value,
        dir,
        step: 5,
        style: 'inline-size: 400px; block-size: 200px;',
        'onUpdate:modelValue': (next: number) => { position.value = next },
      }, {
        before: () => h('div', { style: 'inline-size: 100%; block-size: 100%; background: #c0392b;' }, 'قبل'),
        after: () => h('div', { style: 'inline-size: 100%; block-size: 100%; background: #2980b9;' }, 'بعد'),
      })
    },
  }), { attachTo: host })
  return { position, wrapper }
}

/** Drag with the real Chromium mouse through CDP input events, relative to the test iframe. */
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

describe('ImageCompare in real Chromium', () => {
  afterEach(removeHosts)

  it('raises the position when dragging left in RTL', async () => {
    const { position, wrapper } = mountCompare('rtl', 50)
    try {
      await nextTick()
      const root = wrapper.get('.rtl-compare').element as HTMLElement
      const handle = wrapper.get('.rtl-compare-handle').element as HTMLElement
      const before = wrapper.get('.rtl-compare-before').element as HTMLElement
      expect(getComputedStyle(root).direction).toBe('rtl')

      const rect = handle.getBoundingClientRect()
      const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      // Drag 100px left inside a 400px container: in RTL, position moves from 50% to 75%.
      await dragMouse(from, { x: from.x - 100, y: from.y })
      await nextTick()

      expect(position.value).toBeCloseTo(75, 0)
      expect(Number(handle.getAttribute('aria-valuenow'))).toBeCloseTo(75, 0)
      // before stays anchored at the inline start (right edge) with left inset 25%.
      expect(getComputedStyle(before).clipPath).toBe('inset(0px 0px 0px 25%)')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('lowers the position when dragging left in LTR and mirrors arrow keys', async () => {
    const { position, wrapper } = mountCompare('ltr', 50)
    try {
      await nextTick()
      const handle = wrapper.get('.rtl-compare-handle').element as HTMLElement
      const rect = handle.getBoundingClientRect()
      const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      await dragMouse(from, { x: from.x - 100, y: from.y })
      await nextTick()
      expect(position.value).toBeCloseTo(25, 0)

      handle.focus()
      await userEvent.keyboard('{ArrowRight}')
      await nextTick()
      expect(position.value).toBeCloseTo(30, 0)
    }
    finally {
      wrapper.unmount()
    }
  })
})
