import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useGridFocus } from '../src'

enableAutoUnmount(afterEach)

function press(key: string): KeyboardEvent {
  const target = document.activeElement || document.body
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

describe('useGridFocus', () => {
  it('queries cells by data-row/data-col, keeps one tab stop and moves DOM focus', async () => {
    const rows = ref(3)
    const dir = ref<'ltr' | 'rtl'>('ltr')
    let focus!: ReturnType<typeof useGridFocus>
    const wrapper = mount(defineComponent({
      setup() {
        const root = ref<HTMLElement | null>(null)
        focus = useGridFocus(root, () => ({ rows: rows.value, cols: 3, dir: dir.value }))
        return () => h('table', { ref: root, dir: dir.value }, [
          h('tbody', Array.from({ length: rows.value }, (_, row) => h('tr', { key: row },
            Array.from({ length: 3 }, (_, col) => h('td', {
              key: col,
              id: `c-${row}-${col}`,
              ...focus.attrs({ row, col }),
            }, `${row},${col}`))))),
        ])
      },
    }), { attachTo: document.body })
    try {
      await nextTick()
      const cell = (r: number, c: number): HTMLElement => wrapper.get(`#c-${r}-${c}`).element as HTMLElement
      expect(focus.active).toEqual({ row: 0, col: 0 })
      expect(wrapper.findAll('td[tabindex="0"]')).toHaveLength(1)
      expect(cell(0, 0).getAttribute('tabindex')).toBe('0')
      expect(cell(0, 1).getAttribute('tabindex')).toBe('-1')

      cell(0, 0).focus()
      await nextTick()
      expect(document.activeElement).toBe(cell(0, 0))
      press('ArrowRight')
      expect(document.activeElement).toBe(cell(0, 1))
      expect(focus.active).toEqual({ row: 0, col: 1 })
      expect(cell(0, 0).getAttribute('tabindex')).toBe('-1')
      expect(cell(0, 1).getAttribute('tabindex')).toBe('0')

      press('ArrowDown')
      expect(document.activeElement).toBe(cell(1, 1))
      expect(focus.active).toEqual({ row: 1, col: 1 })
      press('Home')
      expect(document.activeElement).toBe(cell(1, 0))
      press('End')
      expect(document.activeElement).toBe(cell(1, 2))
      press('Ctrl+Home')
      expect(document.activeElement).toBe(cell(0, 0))
      press('ArrowRight')

      // Reactive direction flip: ArrowRight now moves back.
      dir.value = 'rtl'
      await nextTick()
      press('ArrowRight')
      expect(focus.active).toEqual({ row: 0, col: 0 })
      expect(document.activeElement).toBe(cell(0, 0))
      press('ArrowLeft')
      expect(focus.active).toEqual({ row: 0, col: 1 })
      expect(document.activeElement).toBe(cell(0, 1))

      // set() moves the active cell and focuses it.
      focus.set({ row: 2, col: 2 })
      expect(focus.active).toEqual({ row: 2, col: 2 })
      expect(document.activeElement).toBe(cell(2, 2))

      // Rows shrinking while focused clamps the active cell and moves focus with it.
      rows.value = 2
      await nextTick()
      await nextTick()
      expect(focus.active).toEqual({ row: 1, col: 2 })
      expect(document.activeElement).toBe(cell(1, 2))
      expect(wrapper.findAll('td[tabindex="0"]')).toHaveLength(1)

      focus.destroy()
      cell(1, 2).focus()
      press('ArrowRight')
      expect(focus.active).toEqual({ row: 1, col: 2 })
    }
    finally {
      wrapper.unmount()
    }
  })

  it('reads dir from the closest dir attribute when dir is not given', async () => {
    let focus!: ReturnType<typeof useGridFocus>
    const wrapper = mount(defineComponent({
      setup() {
        const root = ref<HTMLElement | null>(null)
        focus = useGridFocus(root, { rows: 2, cols: 3 })
        return () => h('section', { dir: 'rtl' }, [
          h('table', { ref: root }, [
            h('tbody', [0, 1].map(row => h('tr', { key: row }, [0, 1, 2].map(col => h('td', {
              key: col,
              id: `rtl-${row}-${col}`,
              ...focus.attrs({ row, col }),
            }))))),
          ]),
        ])
      },
    }), { attachTo: document.body })
    try {
      await nextTick()
      const first = wrapper.get('#rtl-0-0').element as HTMLElement
      const second = wrapper.get('#rtl-0-1').element as HTMLElement
      first.focus()
      press('ArrowLeft')
      expect(document.activeElement).toBe(second)
      expect(focus.active).toEqual({ row: 0, col: 1 })
      press('ArrowRight')
      expect(document.activeElement).toBe(first)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('respects skip, rowLengths, spans and handles empty rows', async () => {
    const rows = ref(1)
    let focus!: ReturnType<typeof useGridFocus>
    const wrapper = mount(defineComponent({
      setup() {
        const root = ref<HTMLElement | null>(null)
        focus = useGridFocus(root, () => ({
          rows: rows.value,
          cols: 3,
          skip: cell => cell.row === 0 && cell.col === 1,
        }))
        return () => h('div', { ref: root, dir: 'ltr' }, [
          h('button', { id: 'zero', ...focus.attrs({ row: 0, col: 0 }) }, '0'),
          h('button', { id: 'two', ...focus.attrs({ row: 0, col: 2 }) }, '2'),
        ])
      },
    }), { attachTo: document.body })
    try {
      await nextTick()
      expect(focus.active).toEqual({ row: 0, col: 0 })
      expect(wrapper.get('#zero').attributes('tabindex')).toBe('0')
      focus.move('ArrowRight')
      expect(focus.active).toEqual({ row: 0, col: 2 })
      expect(document.activeElement).toBe(wrapper.get('#two').element)
      // Disabled cells are never accepted by set().
      focus.set({ row: 0, col: 1 })
      expect(focus.active).toEqual({ row: 0, col: 2 })
      rows.value = 0
      await nextTick()
      expect(() => focus.move('ArrowRight')).not.toThrow()
    }
    finally {
      wrapper.unmount()
    }
  })
})
