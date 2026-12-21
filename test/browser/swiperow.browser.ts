import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { SwipeRow } from '../../src'
import type { SwipeRowState } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

/** Wait out the 200 ms settle transition. */
function settled(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 350))
}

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
      await settled()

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

  function mountRow(dir: 'rtl' | 'ltr', counts: { action: number, inner: number, link: number }) {
    const model = ref<SwipeRowState>('closed')
    const host = attachHost(document.createElement('div'))
    host.style.cssText = 'position:relative;width:360px;height:140px'
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(SwipeRow, {
          dir,
          'maxReveal': 100,
          'modelValue': model.value,
          'onUpdate:modelValue': (value: SwipeRowState) => { model.value = value },
        }, {
          default: () => h('div', { style: { height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '8px' } }, [
            h('a', { href: '#row-link', class: 'row-link', onClick: () => { counts.link++ } }, 'link'),
            h('button', { type: 'button', class: 'inner-btn', onClick: () => { counts.inner++ } }, 'inner'),
          ]),
          start: () => h('button', { type: 'button', class: 'start-action', style: { inlineSize: '100%' }, onClick: () => { counts.action++ } }, 'start'),
        })
      },
    }), { attachTo: host })
    return { model, host, wrapper }
  }

  function marker(host: HTMLElement, x: number): HTMLElement {
    const el = document.createElement('div')
    el.style.cssText = `position:absolute;top:100px;width:2px;height:2px;left:${x - 1}px`
    host.appendChild(el)
    return el
  }

  it('real mouse: clicks reach the revealed action button and a button inside the content once each', async () => {
    const counts = { action: 0, inner: 0, link: 0 }
    const { model, wrapper } = mountRow('rtl', counts)
    try {
      await nextTick()
      await userEvent.click(wrapper.get('.inner-btn').element, { timeout: 5000 })
      expect(counts.inner).toBe(1)
      expect(model.value).toBe('closed')

      model.value = 'start'
      await nextTick()
      await userEvent.click(wrapper.get('.start-action').element, { timeout: 5000 })
      expect(counts.action).toBe(1)
      expect(counts.inner).toBe(1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('real mouse: dragging from a link swipes in rtl (left) without clicking the link', async () => {
    const counts = { action: 0, inner: 0, link: 0 }
    const { model, host, wrapper } = mountRow('rtl', counts)
    try {
      await nextTick()
      const root = wrapper.get<HTMLElement>('.rtl-swipe-row').element
      const rect = root.getBoundingClientRect()
      const hostRect = host.getBoundingClientRect()
      // In rtl the link (first child) sits at the right; drag it to the left of the row.
      await userEvent.dragAndDrop(wrapper.get('.row-link').element, marker(host, rect.left - hostRect.left + 40), { timeout: 5000 })
      await nextTick()
      expect(model.value).toBe('start')
      expect(counts.link).toBe(0)
      expect(wrapper.get<HTMLElement>('.rtl-swipe-row-content').element.getBoundingClientRect().right).toBeCloseTo(rect.right - 100, 1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('real mouse: dragging from a link swipes in ltr (right) without clicking the link', async () => {
    const counts = { action: 0, inner: 0, link: 0 }
    const { model, host, wrapper } = mountRow('ltr', counts)
    try {
      await nextTick()
      const rect = wrapper.get<HTMLElement>('.rtl-swipe-row').element.getBoundingClientRect()
      const hostRect = host.getBoundingClientRect()
      await userEvent.dragAndDrop(wrapper.get('.row-link').element, marker(host, rect.right - hostRect.left - 40), { timeout: 5000 })
      await nextTick()
      expect(model.value).toBe('start')
      expect(counts.link).toBe(0)
      expect(wrapper.get<HTMLElement>('.rtl-swipe-row-content').element.getBoundingClientRect().left).toBeCloseTo(rect.left + 100, 1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('real mouse: a drag from an open row continues from the open offset', async () => {
    const counts = { action: 0, inner: 0, link: 0 }
    const { model, host, wrapper } = mountRow('rtl', counts)
    try {
      model.value = 'start'
      await nextTick()
      await settled()
      const content = wrapper.get<HTMLElement>('.rtl-swipe-row-content').element
      const rootLeft = wrapper.get<HTMLElement>('.rtl-swipe-row').element.getBoundingClientRect().left
      const hostRect = host.getBoundingClientRect()
      // A small grip on the visible strip of the open row, so nothing scrolls it into view.
      const grip = document.createElement('div')
      grip.style.cssText = 'position:absolute;inset-block-start:4px;inset-inline-start:200px;width:20px;height:20px'
      content.appendChild(grip)
      const gripRect = grip.getBoundingClientRect()
      expect(gripRect.left).toBeGreaterThan(rootLeft)
      let atRelease = Number.NaN
      const record = () => { atRelease = content.getBoundingClientRect().left - rootLeft }
      window.addEventListener('pointerup', record, true)
      try {
        // Drag 40px back toward the closed side: open offset -100 becomes about -60.
        await userEvent.dragAndDrop(grip, marker(host, gripRect.left + gripRect.width / 2 - hostRect.left + 40), { timeout: 5000 })
      }
      finally {
        window.removeEventListener('pointerup', record, true)
      }
      expect(atRelease).toBeGreaterThan(-75)
      expect(atRelease).toBeLessThan(-45)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('settles with a transform transition, switched off under prefers-reduced-motion', async () => {
    const counts = { action: 0, inner: 0, link: 0 }
    const { wrapper } = mountRow('rtl', counts)
    const original = window.matchMedia
    try {
      await nextTick()
      const content = wrapper.get<HTMLElement>('.rtl-swipe-row-content').element
      const style = getComputedStyle(content)
      expect(style.transitionProperty).toBe('transform')
      expect(style.transitionDuration).toBe('0.2s')

      window.matchMedia = ((query: string) => ({ matches: query.includes('prefers-reduced-motion'), media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
      await userEvent.click(content, { position: { x: 120, y: 4 }, timeout: 5000 })
      await nextTick()
      expect(getComputedStyle(content).transitionDuration).toBe('0s')
    }
    finally {
      window.matchMedia = original
      wrapper.unmount()
    }
  })
})
