import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { gridFocusDirective, vGridFocus } from '../src'

enableAutoUnmount(afterEach)

describe('v-grid-focus', () => {
  it('navigates a data-row/data-col table in both directions from the closest dir', async () => {
    const wrapper = mount(defineComponent({
      setup() {
        return () => h('section', { dir: 'rtl' }, [
          withDirectives(h('div', { role: 'grid', id: 'grid' }, [
            h('div', { role: 'gridcell', id: 'g-0-0', 'data-row': 0, 'data-col': 0 }, 'a'),
            h('div', { role: 'gridcell', id: 'g-0-1', 'data-row': 0, 'data-col': 1 }, 'b'),
            h('div', { role: 'gridcell', id: 'g-0-2', 'data-row': 0, 'data-col': 2 }, 'c'),
            h('div', { role: 'gridcell', id: 'g-1-0', 'data-row': 1, 'data-col': 0 }, 'd'),
            h('div', { role: 'gridcell', id: 'g-1-1', 'data-row': 1, 'data-col': 1 }, 'e'),
            h('div', { role: 'gridcell', id: 'g-1-2', 'data-row': 1, 'data-col': 2 }, 'f'),
          ]), [[vGridFocus]]),
        ])
      },
    }), { attachTo: document.body })
    try {
      await nextTick()
      const cell = (r: number, c: number): HTMLElement => wrapper.get(`#g-${r}-${c}`).element as HTMLElement
      expect(cell(0, 0).getAttribute('tabindex')).toBe('0')
      expect(cell(0, 1).getAttribute('tabindex')).toBe('-1')

      cell(0, 0).focus()
      const left = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
      document.activeElement!.dispatchEvent(left)
      expect(left.defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(cell(0, 1))
      expect(cell(0, 1).getAttribute('tabindex')).toBe('0')
      expect(cell(0, 0).getAttribute('tabindex')).toBe('-1')

      cell(0, 1).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
      expect(document.activeElement).toBe(cell(1, 1))
      cell(1, 1).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
      expect(document.activeElement).toBe(cell(1, 0))
      cell(1, 0).dispatchEvent(new KeyboardEvent('keydown', { key: 'Ctrl+End', bubbles: true, cancelable: true }))
      expect(document.activeElement).toBe(cell(1, 2))
    }
    finally {
      wrapper.unmount()
    }
  })

  it('supports a plain table, explicit options and cleans listeners on unmount', async () => {
    const show = ref(true)
    const wrapper = mount(defineComponent({
      setup() {
        return () => h('div', [
          show.value
            ? withDirectives(h('table', { dir: 'ltr', id: 'plain' }, [
                h('tbody', [
                  h('tr', [h('td', { id: 't-0-0' }, 'a'), h('td', { id: 't-0-1' }, 'b'), h('td', { id: 't-0-2' }, 'c')]),
                ]),
              ]), [[vGridFocus, { dir: 'ltr', wrap: 'row' }]])
            : null,
        ])
      },
    }), { attachTo: document.body })
    const table = wrapper.get('#plain').element as HTMLElement
    const last = wrapper.get('#t-0-2').element as HTMLElement
    try {
      await nextTick()
      const first = wrapper.get('#t-0-0').element as HTMLElement
      expect(first.getAttribute('data-row')).toBe('0')
      expect(last.getAttribute('data-col')).toBe('2')
      expect(first.getAttribute('tabindex')).toBe('0')
      last.focus()
      last.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
      expect(document.activeElement).toBe(first)
      expect(gridFocusDirective).toBe(vGridFocus)
    }
    finally {
      show.value = false
      await nextTick()
      const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
      last.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
      expect(table.id).toBe('plain')
      wrapper.unmount()
    }
  })

  it('reads dir from the closest dir attribute and updates options', async () => {
    const wrap = ref<'none' | 'row'>('none')
    const wrapper = mount(defineComponent({
      setup() {
        return () => h('section', { dir: 'rtl' }, [
          withDirectives(h('div', { id: 'wrap-grid' }, [
            h('button', { id: 'w-0-0', 'data-row': 0, 'data-col': 0 }, 'a'),
            h('button', { id: 'w-0-1', 'data-row': 0, 'data-col': 1 }, 'b'),
          ]), [[vGridFocus, { wrap: wrap.value }]]),
        ])
      },
    }), { attachTo: document.body })
    try {
      await nextTick()
      const first = wrapper.get('#w-0-0').element as HTMLElement
      const second = wrapper.get('#w-0-1').element as HTMLElement
      first.focus()
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
      expect(document.activeElement).toBe(second)
      second.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
      expect(document.activeElement).toBe(second)
      wrap.value = 'row'
      await nextTick()
      second.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
      expect(document.activeElement).toBe(first)
    }
    finally {
      wrapper.unmount()
    }
  })
})
