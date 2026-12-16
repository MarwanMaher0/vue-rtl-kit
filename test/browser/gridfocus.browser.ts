import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { useGridFocus, vGridFocus } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('grid focus in real Chromium', () => {
  afterEach(removeHosts)

  it('presses arrow keys in a dir=rtl table and moves document.activeElement', async () => {
    const page = attachHost(document.createElement('section'))
    page.dir = 'ltr'
    let focus!: ReturnType<typeof useGridFocus>
    const wrapper = mount(defineComponent({
      setup() {
        const root = ref<HTMLElement | null>(null)
        focus = useGridFocus(root, { rows: 3, cols: 3 })
        return () => h('table', { ref: root, dir: 'rtl', role: 'grid' }, [
          h('tbody', [0, 1, 2].map(row => h('tr', { key: row }, [0, 1, 2].map(col => h('td', {
            key: col,
            id: `cell-${row}-${col}`,
            ...focus.attrs({ row, col }),
          }, `${row},${col}`))))),
        ])
      },
    }), { attachTo: page })

    const cell = (r: number, c: number): HTMLElement => wrapper.get(`#cell-${r}-${c}`).element as HTMLElement
    try {
      await nextTick()
      cell(0, 0).focus()
      expect(document.activeElement).toBe(cell(0, 0))

      // RTL: ArrowLeft advances, ArrowRight goes back.
      await userEvent.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(cell(0, 1))
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(cell(0, 0))
      await userEvent.keyboard('{ArrowDown}')
      expect(document.activeElement).toBe(cell(1, 0))
      await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
      expect(document.activeElement).toBe(cell(1, 2))
      await userEvent.keyboard('{Home}')
      expect(document.activeElement).toBe(cell(1, 0))
      await userEvent.keyboard('{End}')
      expect(document.activeElement).toBe(cell(1, 2))
      await userEvent.keyboard('{Control>}{Home}{/Control}')
      expect(document.activeElement).toBe(cell(0, 0))

      // One tab stop in the table.
      const stops = [...wrapper.element.parentElement!.querySelectorAll('td[tabindex="0"]')]
      expect(stops).toEqual([cell(0, 0)])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('drives a dir=rtl table with v-grid-focus and no explicit options', async () => {
    const page = attachHost(document.createElement('section'))
    page.dir = 'rtl'
    const wrapper = mount(defineComponent({
      setup() {
        return () => withDirectives(h('table', { id: 'directive-table' }, [
          h('tbody', [0, 1].map(row => h('tr', { key: row }, [0, 1].map(col =>
            h('td', { key: col, id: `d-${row}-${col}` }, `${row},${col}`))))),
        ]), [[vGridFocus]])
      },
    }), {
      attachTo: page,
    })
    try {
      await nextTick()
      const table = wrapper.get('#directive-table').element as HTMLElement
      table.setAttribute('dir', 'rtl')
      const first = wrapper.get('#d-0-0').element as HTMLElement
      const second = wrapper.get('#d-0-1').element as HTMLElement
      first.focus()
      await userEvent.keyboard('{ArrowLeft}')
      expect(document.activeElement).toBe(second)
      await userEvent.keyboard('{ArrowDown}')
      expect(document.activeElement).toBe(wrapper.get('#d-1-1').element)
      await userEvent.keyboard('{ArrowRight}')
      expect(document.activeElement).toBe(wrapper.get('#d-1-0').element)
    }
    finally {
      wrapper.unmount()
    }
  })
})
