import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import type { Direction, UseBoardOptions, UseBoardReturn } from '../src'
import { createRtl, RtlProvider, useBoard } from '../src'

const FSI = '\u2068'
const PDI = '\u2069'

interface Harness {
  board: UseBoardReturn<string>
  columns: ReturnType<typeof ref<string[][]>>
  cards: () => string[][]
  press: (key: string, init?: KeyboardEventInit) => boolean
  wrapper: ReturnType<typeof mount>
}

function harness(
  options: Partial<UseBoardOptions<string>> = {},
  plugins: ReturnType<typeof createRtl>[] = [],
): Harness {
  const columns = ref<string[][]>([['a', 'b'], ['c'], []])
  let board!: UseBoardReturn<string>
  const wrapper = mount(defineComponent({
    setup() {
      board = useBoard<string>({ columns, names: ['Backlog', 'Doing', 'Done'], ...options })
      return () => h('div', { 'data-board': '', onKeydown: board.onKeydown }, board.board.value.map((cards, col) =>
        h('div', { key: col, 'data-column': col }, cards.map((card, row) =>
          h('div', { key: card, 'data-card': card, 'data-col': col, 'data-row': row }, card)))))
    },
  }), { attachTo: document.body, global: { plugins } })

  const root = wrapper.get('[data-board]').element
  return {
    board,
    columns,
    cards: () => board.board.value.map(column => [...column]),
    press(key, init = {}) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      root.dispatchEvent(event)
      return event.defaultPrevented
    },
    wrapper,
  }
}

describe('useBoard', () => {
  it('moves the focus with the arrow keys, mirrored in RTL', () => {
    const ltr = harness()
    expect(ltr.board.focus.value).toEqual({ col: 0, row: 0 })
    expect(ltr.press('ArrowRight')).toBe(true)
    expect(ltr.board.focus.value).toEqual({ col: 1, row: 0 })
    expect(ltr.press('ArrowDown')).toBe(true)
    expect(ltr.board.focus.value).toEqual({ col: 1, row: 0 })
    expect(ltr.press('ArrowLeft')).toBe(true)
    expect(ltr.press('ArrowUp')).toBe(true)
    expect(ltr.board.focus.value).toEqual({ col: 0, row: 0 })
    // The row is clamped to the cards the column has.
    ltr.press('ArrowLeft')
    expect(ltr.board.focus.value).toEqual({ col: 0, row: 0 })
    ltr.press('ArrowRight')
    ltr.press('ArrowRight')
    expect(ltr.board.focus.value).toEqual({ col: 2, row: 0 })
    ltr.wrapper.unmount()

    const rtl = harness({ dir: () => 'rtl' })
    expect(rtl.press('ArrowLeft')).toBe(true)
    expect(rtl.board.focus.value).toEqual({ col: 1, row: 0 })
    expect(rtl.press('ArrowRight')).toBe(true)
    expect(rtl.board.focus.value).toEqual({ col: 0, row: 0 })
    expect(rtl.press('ArrowRight')).toBe(true)
    expect(rtl.board.focus.value).toEqual({ col: 0, row: 0 })
    rtl.wrapper.unmount()
  })

  it('grabs a card with Space, previews the moves and commits on the next Space', async () => {
    const onMove = vi.fn()
    const { board, columns, cards, press, wrapper } = harness({ onMove, getLabel: card => `Card ${card}` })
    press('ArrowDown')
    expect(press(' ')).toBe(true)
    expect(board.grabbed.value).toEqual({ col: 0, row: 1 })
    expect(board.announcement.value).toBe(`Picked up ${FSI}Card b${PDI} in ${FSI}Backlog${PDI}, position 2 of 2.`)
    expect(cards()).toEqual([['a', 'b'], ['c'], []])

    press('ArrowRight')
    expect(board.grabbed.value).toEqual({ col: 1, row: 0 })
    expect(board.focus.value).toEqual({ col: 1, row: 0 })
    expect(cards()).toEqual([['a'], ['b', 'c'], []])
    expect(board.announcement.value).toBe(`Moved ${FSI}Card b${PDI} to ${FSI}Doing${PDI}, position 1 of 2.`)

    // The card can go on into the empty column, and back again.
    press('ArrowRight')
    expect(cards()).toEqual([['a'], ['c'], ['b']])
    expect(board.announcement.value).toBe(`Moved ${FSI}Card b${PDI} to ${FSI}Done${PDI}, position 1 of 1.`)
    press('ArrowLeft')
    expect(cards()).toEqual([['a'], ['b', 'c'], []])

    press(' ')
    expect(board.grabbed.value).toBeNull()
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({
      from: { col: 0, row: 1 },
      to: { col: 1, row: 0 },
      card: 'b',
      board: [['a'], ['b', 'c'], []],
    })
    await nextTick()
    expect(columns.value).toEqual([['a'], ['b', 'c'], []])
    expect(cards()).toEqual(columns.value)
    expect(board.announcement.value).toBe(`Placed ${FSI}Card b${PDI} in ${FSI}Doing${PDI}, position 1 of 2.`)
    wrapper.unmount()
  })

  it('moves a card inside its own column and returns it on Escape', () => {
    const onMove = vi.fn()
    const { board, columns, cards, press, wrapper } = harness({ onMove })
    press(' ')
    press('ArrowDown')
    expect(cards()).toEqual([['b', 'a'], ['c'], []])
    expect(board.grabbed.value).toEqual({ col: 0, row: 1 })

    expect(press('Escape')).toBe(true)
    expect(board.grabbed.value).toBeNull()
    expect(cards()).toEqual([['a', 'b'], ['c'], []])
    expect(columns.value).toEqual([['a', 'b'], ['c'], []])
    expect(onMove).not.toHaveBeenCalled()
    expect(board.focus.value).toEqual({ col: 0, row: 0 })
    expect(board.announcement.value).toBe(`Returned ${FSI}a${PDI} to ${FSI}Backlog${PDI}, position 1 of 2.`)

    // Escape without a grabbed card is left to the page.
    expect(press('Escape')).toBe(false)
    wrapper.unmount()
  })

  it('announces in Arabic for an Arabic locale and reports a drop that changed nothing', () => {
    const onMove = vi.fn()
    const { board, press, wrapper } = harness({
      onMove,
      locale: () => 'ar-EG',
      names: ['قائمة الانتظار', 'قيد التنفيذ', 'مكتمل'],
    })
    expect(board.columnName(1)).toBe('قيد التنفيذ')
    press(' ')
    expect(board.announcement.value).toBe(`تم التقاط ${FSI}a${PDI} في ${FSI}قائمة الانتظار${PDI}، الموضع ١ من ٢.`)
    press(' ')
    expect(board.announcement.value).toBe(`تم تثبيت ${FSI}a${PDI} في ${FSI}قائمة الانتظار${PDI}، الموضع ١ من ٢.`)
    expect(onMove).not.toHaveBeenCalled()
    expect(board.columnName(9)).toBe('العمود ١٠')
    wrapper.unmount()
  })

  it('reads the nearest direction scope and its locale', () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
    const { board, press, wrapper } = harness({}, [rtl])
    expect(board.dir.value).toBe('rtl')
    press('ArrowLeft')
    expect(board.focus.value).toEqual({ col: 1, row: 0 })
    expect(board.announcement.value).toBe('')
    press(' ')
    expect(board.announcement.value).toContain('تم التقاط')
    wrapper.unmount()
    rtl.dispose()

    const dir = ref<Direction>('ltr')
    let scoped!: UseBoardReturn<string>
    // The composable reads the scope it is set up in, so it lives inside the provider.
    const inner = defineComponent({
      setup() {
        scoped = useBoard<string>({ columns: () => [['a'], ['b']], dir: () => dir.value })
        return () => h('div', { onKeydown: scoped.onKeydown })
      },
    })
    const wrapper2 = mount(defineComponent({
      setup: () => () => h(RtlProvider, { dir: 'rtl', locale: 'ar' }, () => h(inner)),
    }))
    expect(scoped.dir.value).toBe('ltr')
    expect(scoped.columnName(0)).toBe('العمود ١')
    wrapper2.unmount()
  })

  it('does nothing on an empty cell and cancels a grab when the columns change', async () => {
    const { board, columns, cards, press, wrapper } = harness()
    press('ArrowRight')
    press('ArrowRight')
    expect(board.focus.value).toEqual({ col: 2, row: 0 })
    press(' ')
    expect(board.grabbed.value).toBeNull()
    expect(board.announcement.value).toBe('')

    press('ArrowLeft')
    press(' ')
    expect(board.grabbed.value).toEqual({ col: 1, row: 0 })
    columns.value = [['a', 'b'], [], []]
    await nextTick()
    expect(board.grabbed.value).toBeNull()
    expect(cards()).toEqual([['a', 'b'], [], []])
    expect(board.focus.value).toEqual({ col: 1, row: 0 })
    expect(board.announcement.value).toContain('Returned')

    // The focus cell is refitted when the focused column shrinks.
    board.focus.value = { col: 0, row: 1 }
    columns.value = [['a'], ['b']]
    await nextTick()
    expect(board.focus.value).toEqual({ col: 0, row: 0 })
    wrapper.unmount()
  })

  it('leaves keys it does not own alone', () => {
    const { board, press, wrapper } = harness()
    expect(press('a')).toBe(false)
    expect(press('Tab')).toBe(false)
    expect(press('ArrowRight', { ctrlKey: true })).toBe(false)
    expect(press('ArrowRight', { altKey: true })).toBe(false)
    expect(press('ArrowRight', { metaKey: true })).toBe(false)
    expect(press('ArrowRight', { isComposing: true })).toBe(false)
    expect(board.focus.value).toEqual({ col: 0, row: 0 })

    // A prevented event, a repeated Space and a key from a control inside the board are ignored.
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    event.preventDefault()
    wrapper.get('[data-board]').element.dispatchEvent(event)
    expect(board.focus.value).toEqual({ col: 0, row: 0 })
    press(' ')
    press(' ', { repeat: true })
    expect(board.grabbed.value).toEqual({ col: 0, row: 0 })

    const button = document.createElement('button')
    wrapper.get('[data-board]').element.appendChild(button)
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    expect(board.grabbed.value).toEqual({ col: 0, row: 0 })
    wrapper.unmount()
  })

  it('works without a columns change handler and with plain getters', () => {
    let board!: UseBoardReturn<number>
    const wrapper = mount(defineComponent({
      setup() {
        board = useBoard<number>({ columns: () => [[1, 2], [3]] })
        return () => h('div', { onKeydown: board.onKeydown })
      },
    }))
    expect(board.board.value).toEqual([[1, 2], [3]])
    expect(board.columnName(0)).toBe('Column 1')
    board.onKeydown({ key: ' ', preventDefault: () => {} })
    board.onKeydown({ key: 'ArrowRight', preventDefault: () => {} })
    expect(board.grabbed.value).toEqual({ col: 1, row: 0 })
    expect(board.board.value).toEqual([[2], [1, 3]])
    board.onKeydown({ key: 'Enter', preventDefault: () => {} })
    expect(board.grabbed.value).toBeNull()
    // A getter cannot be written back, so the board falls back to the columns.
    expect(board.board.value).toEqual([[1, 2], [3]])
    wrapper.unmount()
  })
})
