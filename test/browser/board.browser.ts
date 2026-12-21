import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { KanbanBoard } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

const STYLE = `
  .rtl-board { display: flex; gap: 8px; align-items: flex-start; }
  .rtl-board-column { inline-size: 120px; }
  .rtl-board-card { block-size: 24px; }
`

it('puts the first column on the right in RTL and focuses column 2 with ArrowLeft', async () => {
  const host = attachHost(document.createElement('section'))
  const style = document.createElement('style')
  style.textContent = STYLE
  host.append(style)
  const wrapper = mount(KanbanBoard, {
    attachTo: host,
    props: {
      columns: [['a', 'b'], ['c'], ['d']],
      names: ['Backlog', 'Doing', 'Done'],
      dir: 'rtl',
    },
  })

  async function press(key: string): Promise<void> {
    await userEvent.keyboard(key)
    await nextTick()
  }

  function focused(): HTMLElement {
    const stops = wrapper.findAll<HTMLElement>('[tabindex="0"]')
    expect(stops).toHaveLength(1)
    expect(document.activeElement).toBe(stops[0]!.element)
    return stops[0]!.element
  }

  const cardsIn = (col: number): string[] =>
    wrapper.findAll(`.rtl-board-card[data-col="${col}"]`).map(node => node.text())

  try {
    const board = wrapper.get<HTMLElement>('.rtl-board').element
    expect(getComputedStyle(board).direction).toBe('rtl')

    // The first column is on the right, the second to its left.
    const columns = wrapper.findAll('.rtl-board-column').map(node => node.element.getBoundingClientRect())
    expect(columns[0]!.left).toBeGreaterThan(columns[1]!.left)
    expect(columns[1]!.left).toBeGreaterThan(columns[2]!.left)
    expect(columns[0]!.right).toBeGreaterThan(columns[1]!.right)
    expect(columns[0]!.width).toBeGreaterThan(0)

    // ArrowLeft is the inline-end key in RTL, so it focuses the second column.
    wrapper.get<HTMLElement>('.rtl-board-card[data-col="0"][data-row="0"]').element.focus()
    expect(focused().getAttribute('data-col')).toBe('0')
    await press('{ArrowLeft}')
    expect(focused().getAttribute('data-col')).toBe('1')
    expect(focused().textContent).toBe('c')
    await press('{ArrowLeft}')
    expect(focused().getAttribute('data-col')).toBe('2')
    // The last column keeps the focus.
    await press('{ArrowLeft}')
    expect(focused().getAttribute('data-col')).toBe('2')

    // ArrowRight walks back; Space grabs the card and the arrows then move it.
    await press('{ArrowRight}')
    expect(focused().getAttribute('data-col')).toBe('1')
    await press(' ')
    expect(wrapper.get('[data-grabbed="true"]').text()).toBe('c')
    await press('{ArrowRight}')
    expect(focused().getAttribute('data-col')).toBe('0')
    expect(focused().textContent).toBe('c')
    expect(cardsIn(0)).toEqual(['c', 'a', 'b'])
    expect(cardsIn(1)).toEqual([])
    await press(' ')
    expect(wrapper.find('[data-grabbed]').exists()).toBe(false)
    expect(cardsIn(0)).toEqual(['c', 'a', 'b'])
    expect(wrapper.emitted('move')).toHaveLength(1)

    // The same markup in LTR starts on the left and ArrowRight moves on.
    await wrapper.setProps({ dir: 'ltr' })
    const ltr = wrapper.findAll('.rtl-board-column').map(node => node.element.getBoundingClientRect())
    expect(ltr[0]!.left).toBeLessThan(ltr[1]!.left)
    wrapper.get<HTMLElement>('.rtl-board-card[data-col="0"][data-row="0"]').element.focus()
    await press('{ArrowRight}')
    expect(focused().getAttribute('data-col')).toBe('1')
  }
  finally {
    wrapper.unmount()
  }
})
