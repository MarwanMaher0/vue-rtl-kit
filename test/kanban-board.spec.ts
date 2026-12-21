import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { BoardCardSlotProps, BoardColumnSlotProps } from '../src'
import { KanbanBoard, RtlProvider } from '../src'

const columns = [
  ['a', 'b'],
  ['c'],
  [],
]

function mountBoard(props: Record<string, unknown> = {}) {
  return mount(KanbanBoard, {
    attachTo: document.body,
    props: { columns, names: ['Backlog', 'Doing', 'Done'], ...props },
  })
}

/** Anything that can find an element by selector, whatever the wrapper is. */
interface Query {
  get: (selector: string) => { element: HTMLElement }
}

const cellOf = (wrapper: Query, col: number, row: number): HTMLElement =>
  wrapper.get(`[data-col="${col}"][data-row="${row}"]`).element

const texts = (wrapper: { findAll: (selector: string) => { text: () => string }[] }, selector: string): string[] =>
  wrapper.findAll(selector).map(node => node.text())

/** Press a key on the element that has the focus, the way a browser delivers it. */
async function press(key: string): Promise<void> {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await nextTick()
}

describe('KanbanBoard', () => {
  it('renders named columns, a roving tab stop and a polite live region', async () => {
    const wrapper = mountBoard({ dir: 'rtl' })
    try {
      expect(wrapper.attributes('dir')).toBe('rtl')
      expect(wrapper.classes()).toContain('rtl-board')
      expect(wrapper.findAll('[role="group"]')).toHaveLength(3)
      expect(wrapper.findAll('[role="group"]').map(node => node.attributes('aria-label'))).toEqual(['Backlog', 'Doing', 'Done'])
      expect(texts(wrapper, '.rtl-board-column-header')).toEqual(['Backlog', 'Doing', 'Done'])
      expect(texts(wrapper, '[role="listitem"]')).toEqual(['a', 'b', 'c'])
      expect(wrapper.findAll('[tabindex="0"]')).toHaveLength(1)
      expect(cellOf(wrapper, 0, 0).getAttribute('tabindex')).toBe('0')
      expect(cellOf(wrapper, 0, 0).getAttribute('data-grabbed')).toBeNull()
      // An empty column takes the tab stop itself.
      expect(wrapper.get('.rtl-board-column[data-col="2"]').attributes('data-row')).toBe('0')
      const live = wrapper.get('[role="status"]')
      expect(live.attributes('aria-live')).toBe('polite')
      expect(live.text()).toBe('')

      // In RTL the inline-end column is on the left, so ArrowLeft moves to the next column.
      cellOf(wrapper, 0, 0).focus()
      await press('ArrowLeft')
      expect(wrapper.findAll('[tabindex="0"]')).toHaveLength(1)
      expect(document.activeElement).toBe(cellOf(wrapper, 1, 0))
      await press('ArrowLeft')
      expect(document.activeElement).toBe(wrapper.get('.rtl-board-column[data-col="2"]').element)
      await press('ArrowRight')
      expect(document.activeElement).toBe(cellOf(wrapper, 1, 0))
    }
    finally {
      wrapper.unmount()
    }
  })

  it('grabs, previews, drops and emits move, then returns a card on Escape', async () => {
    const wrapper = mountBoard({ dir: 'ltr' })
    try {
      cellOf(wrapper, 0, 0).focus()
      await press(' ')
      expect(cellOf(wrapper, 0, 0).getAttribute('data-grabbed')).toBe('true')
      expect(wrapper.get('[role="status"]').text()).toContain('Picked up')

      await press('ArrowDown')
      expect(texts(wrapper, '[role="listitem"]')).toEqual(['b', 'a', 'c'])
      expect(cellOf(wrapper, 0, 1).getAttribute('data-grabbed')).toBe('true')
      expect(document.activeElement).toBe(cellOf(wrapper, 0, 1))

      await press('ArrowRight')
      expect(texts(wrapper, '[role="listitem"]')).toEqual(['b', 'a', 'c'])
      expect(wrapper.get('[role="status"]').text()).toContain('Moved')

      await press(' ')
      expect(wrapper.emitted('move')).toEqual([[{
        from: { col: 0, row: 0 },
        to: { col: 1, row: 0 },
        card: 'a',
        board: [['b'], ['a', 'c'], []],
      }]])
      expect(wrapper.find('[data-grabbed]').exists()).toBe(false)
      expect(wrapper.get('[role="status"]').text()).toContain('Placed')
      // The board keeps the dropped card even when the parent does not update `columns`.
      expect(texts(wrapper, '[role="listitem"]')).toEqual(['b', 'a', 'c'])

      // Escape puts a grabbed card back and commits nothing.
      await press(' ')
      await press('ArrowLeft')
      expect(texts(wrapper, '[role="listitem"]')).toEqual(['a', 'b', 'c'])
      await press('Escape')
      expect(wrapper.emitted('move')).toHaveLength(1)
      expect(wrapper.find('[data-grabbed]').exists()).toBe(false)
      expect(texts(wrapper, '[role="listitem"]')).toEqual(['b', 'a', 'c'])
      expect(wrapper.get('[role="status"]').text()).toContain('Returned')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('lays the columns out side by side by default, and a style on the board overrides it', () => {
    const wrapper = mountBoard({ dir: 'rtl' })
    try {
      const board = wrapper.get<HTMLElement>('.rtl-board').element
      expect(board.style.display).toBe('flex')
      expect(board.style.alignItems).toBe('flex-start')
      expect(board.getAttribute('style')).not.toMatch(/\b(left|right)\b/)
    }
    finally {
      wrapper.unmount()
    }
    const custom = mount(KanbanBoard, {
      attachTo: document.body,
      props: { columns },
      attrs: { style: 'display: grid' },
    })
    try {
      expect(custom.get<HTMLElement>('.rtl-board').element.style.display).toBe('grid')
    }
    finally {
      custom.unmount()
    }
  })

  it('emits update:columns with the new board on drop, so v-model:columns works', async () => {
    const Host = defineComponent({
      setup() {
        const model = ref<string[][]>([['a', 'b'], ['c'], []])
        return () => h(KanbanBoard, {
          'columns': model.value,
          'onUpdate:columns': (board: unknown[][]) => { model.value = board as string[][] },
          'names': ['Backlog', 'Doing', 'Done'],
          'dir': 'ltr',
        })
      },
    })
    const wrapper = mount(Host, { attachTo: document.body })
    try {
      cellOf(wrapper, 0, 0).focus()
      await press(' ')
      await press('ArrowRight')
      // Nothing is committed while the card is only being previewed.
      const board = wrapper.findComponent(KanbanBoard)
      expect(board.emitted('update:columns')).toBeUndefined()
      await press(' ')
      expect(board.emitted('update:columns')).toEqual([[[['b'], ['a', 'c'], []]]])
      expect(board.props('columns')).toEqual([['b'], ['a', 'c'], []])
      // Escape commits nothing.
      await press(' ')
      await press('ArrowRight')
      await press('Escape')
      expect(board.emitted('update:columns')).toHaveLength(1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('keeps the DOM focus on the card through grab, move, drop and Escape', async () => {
    const wrapper = mountBoard({ dir: 'rtl' })
    try {
      cellOf(wrapper, 0, 0).focus()
      await press(' ')
      expect(document.activeElement).toBe(cellOf(wrapper, 0, 0))
      expect(document.activeElement?.textContent).toBe('a')
      // ArrowLeft is the inline-end key in RTL: the card goes to the second column.
      await press('ArrowLeft')
      expect(document.activeElement).toBe(cellOf(wrapper, 1, 0))
      expect(document.activeElement?.textContent).toBe('a')
      await press('ArrowDown')
      expect(document.activeElement).toBe(cellOf(wrapper, 1, 1))
      expect(document.activeElement?.textContent).toBe('a')
      await press('Escape')
      expect(document.activeElement).toBe(cellOf(wrapper, 0, 0))
      expect(document.activeElement?.textContent).toBe('a')
      expect(wrapper.find('[data-grabbed]').exists()).toBe(false)
      // Grab, move and drop: the focus stays on the dropped card.
      await press(' ')
      await press('ArrowLeft')
      await press(' ')
      expect(document.activeElement).toBe(cellOf(wrapper, 1, 0))
      expect(document.activeElement?.textContent).toBe('a')
      expect(wrapper.findAll('[tabindex="0"]')).toHaveLength(1)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('renders the column and card slots, and follows a click', async () => {
    const wrapper = mount(defineComponent({
      setup: () => () => h(KanbanBoard, { columns, names: ['Backlog', 'Doing', 'Done'], dir: 'rtl', 'aria-label': 'Tasks' }, {
        column: ({ index, name, cards }: BoardColumnSlotProps) => h('h2', `${index + 1}. ${name} (${cards.length})`),
        card: ({ card, col, row, grabbed }: BoardCardSlotProps) => h('b', `${String(card)}:${col}:${row}${grabbed ? '!' : ''}`),
      }),
    }), { attachTo: document.body })
    try {
      expect(wrapper.attributes('aria-label')).toBe('Tasks')
      expect(texts(wrapper, 'h2')).toEqual(['1. Backlog (2)', '2. Doing (1)', '3. Done (0)'])
      expect(texts(wrapper, 'b')).toEqual(['a:0:0', 'b:0:1', 'c:1:0'])

      cellOf(wrapper, 0, 1).focus()
      await nextTick()
      expect(cellOf(wrapper, 0, 1).getAttribute('tabindex')).toBe('0')
      expect(cellOf(wrapper, 0, 0).getAttribute('tabindex')).toBe('-1')

      await press(' ')
      expect(texts(wrapper, 'b')[1]).toBe('b:0:1!')
    }
    finally {
      wrapper.unmount()
    }
  })

  it('announces in Arabic, follows the direction scope and survives new columns', async () => {
    const model = ref([['a'], ['b']])
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { dir: 'rtl', locale: 'ar' }, () =>
        h(KanbanBoard, { columns: model.value }, {
          card: ({ card }: BoardCardSlotProps) => h('span', String(card)),
        })),
    }), { attachTo: document.body })
    try {
      expect(wrapper.get('.rtl-board').attributes('dir')).toBe('rtl')
      expect(wrapper.findAll('[role="group"]').map(node => node.attributes('aria-label'))).toEqual(['العمود ١', 'العمود ٢'])
      cellOf(wrapper, 0, 0).focus()
      await press(' ')
      expect(wrapper.get('[role="status"]').text()).toBe('تم التقاط \u2068a\u2069 في \u2068العمود ١\u2069، الموضع ١ من ١.')

      // Replacing the columns while a card is grabbed cancels the grab.
      model.value = [['a', 'b'], []]
      await nextTick()
      expect(wrapper.find('[data-grabbed]').exists()).toBe(false)
      expect(texts(wrapper, '[role="listitem"]')).toEqual(['a', 'b'])
      expect(wrapper.get('.rtl-board-column[data-col="1"]').attributes('data-row')).toBe('0')
    }
    finally {
      wrapper.unmount()
    }
  })
})
