import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { SwipeRow } from '../../src'
import type { SwipeRowState } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

function pointer(type: string, clientX: number, clientY: number): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    button: 0,
    clientX,
    clientY,
    pointerType: 'touch',
  })
}

describe('SwipeRow in real Chromium', () => {
  it('in rtl a swipe left reveals the start action on the physical right edge', async () => {
    const model = ref<SwipeRowState>('closed')
    const host = attachHost(document.createElement('div'))
    host.style.width = '360px'
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(SwipeRow, {
          'dir': 'rtl',
          'maxReveal': 100,
          'modelValue': model.value,
          'onUpdate:modelValue': (value: SwipeRowState) => { model.value = value },
        }, {
          default: () => h('div', { style: { height: '56px', display: 'flex', alignItems: 'center', paddingInline: '16px' } }, 'رسالة'),
          start: () => h('button', { type: 'button', class: 'start-action', style: { inlineSize: '100%' } }, 'أرشفة'),
          end: () => h('button', { type: 'button', class: 'end-action', style: { inlineSize: '100%' } }, 'حذف'),
        })
      },
    }), { attachTo: host })

    try {
      await nextTick()
      const root = wrapper.get<HTMLElement>('.rtl-swipe-row').element
      const content = wrapper.get<HTMLElement>('.rtl-swipe-row-content').element
      const startPanel = wrapper.get<HTMLElement>('.rtl-swipe-row-start').element
      const endPanel = wrapper.get<HTMLElement>('.rtl-swipe-row-end').element

      const rootRect = root.getBoundingClientRect()
      const startRect = startPanel.getBoundingClientRect()
      const endRect = endPanel.getBoundingClientRect()

      // In RTL the start action sits at the physical right edge, end at the left.
      expect(startRect.right).toBeCloseTo(rootRect.right, 1)
      expect(endRect.left).toBeCloseTo(rootRect.left, 1)
      expect(getComputedStyle(content).touchAction).toBe('pan-y')

      const startX = rootRect.left + rootRect.width / 2
      const y = rootRect.top + rootRect.height / 2

      // Swipe left by 90px in RTL -> reveals the start action.
      content.dispatchEvent(pointer('pointerdown', startX, y))
      content.dispatchEvent(pointer('pointermove', startX - 90, y))
      await nextTick()
      expect(content.getBoundingClientRect().left).toBeCloseTo(rootRect.left - 90, 1)

      content.dispatchEvent(pointer('pointerup', startX - 90, y))
      await nextTick()

      expect(model.value).toBe('start')
      expect(root.getAttribute('data-state')).toBe('start')
      expect(content.getBoundingClientRect().right).toBeCloseTo(rootRect.right - 100, 1)
      // The uncovered strip on the physical right hits the start action button.
      const hit = document.elementFromPoint(rootRect.right - 50, y)
      expect(hit).toBe(wrapper.get('.start-action').element)
    }
    finally {
      wrapper.unmount()
    }
  })
})
