import type { PropType, SlotsType } from 'vue'
import { defineComponent, h, ref, shallowRef, watch } from 'vue'
import type { BoardChange } from '../composables/useBoard'
import { useBoard } from '../composables/useBoard'
import { isClient } from '../env'
import type { Direction } from '../types'

/** Scoped slot props of the `column` slot: the header of one column. */
export interface BoardColumnSlotProps {
  /** Zero-based column index in logical order: `0` is the inline start. */
  index: number
  /** Accessible name of the column, as announced. */
  name: string
  /** The cards of this column, top to bottom. */
  cards: readonly unknown[]
}

/** Scoped slot props of the `card` slot. */
export interface BoardCardSlotProps {
  /** The card, as it is in the `columns` prop. */
  card: unknown
  /** Zero-based column index in logical order. */
  col: number
  /** Zero-based row inside that column. */
  row: number
  /** `true` while this card is grabbed. */
  grabbed: boolean
}

const component = /*#__PURE__*/ defineComponent({
  name: 'KanbanBoard',
  props: {
    /** Columns of cards in logical order; the first column is the inline start (right in RTL). */
    columns: { type: Array as PropType<readonly (readonly unknown[])[]>, required: true },
    /** Direction. Defaults to the nearest `<RtlProvider>` or `createRtl()` direction, then `'ltr'`. */
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Accessible name of each column, in logical order. */
    names: { type: Array as PropType<readonly string[]>, default: undefined },
    /** Locale of the announcements. */
    locale: { type: String, default: undefined },
    /** Label of a card in the announcements. */
    getLabel: { type: Function as PropType<(card: never) => string>, default: undefined },
  },
  emits: {
    /** A card was dropped somewhere else. */
    move: (_change: BoardChange<unknown>) => true,
    /** The board after a drop, for `v-model:columns`. */
    'update:columns': (_board: unknown[][]) => true,
  },
  slots: Object as SlotsType<{ column: BoardColumnSlotProps, card: BoardCardSlotProps }>,
  setup(props, { emit, slots }) {
    const root = ref<HTMLElement | null>(null)
    // The board keeps the cards it was given until a drop changes them, so it
    // works uncontrolled as well as with a parent that updates `columns`.
    const model = shallowRef(props.columns)
    watch(() => props.columns, (next) => { model.value = next })
    const { board, focus, grabbed, announcement, onKeydown, cancel, columnName, dir } = useBoard<unknown>({
      columns: model,
      dir: () => props.dir,
      names: () => props.names,
      locale: () => props.locale,
      getLabel: props.getLabel ? card => props.getLabel!(card as never) : undefined,
      onMove: (change) => {
        emit('move', change)
        emit('update:columns', change.board)
      },
    })

    function focusOn(col: number, row: number): void {
      if (focus.value.col === col && focus.value.row === row) return
      // Clicking another card while one is grabbed puts that card back first.
      if (grabbed.value) cancel()
      focus.value = { col, row }
    }

    // Follow the focus cell with the real DOM focus, but never steal it from outside the board.
    watch([focus, grabbed, board], () => {
      const el = root.value
      if (!isClient || !el) return
      const active = document.activeElement
      if (active && active !== document.body && !el.contains(active)) return
      const { col, row } = focus.value
      el.querySelector<HTMLElement>(`[data-col="${col}"][data-row="${row}"]`)?.focus()
    }, { flush: 'post' })

    return () => {
      const { col, row } = focus.value
      return h('div', {
        ref: root,
        class: 'rtl-board',
        dir: dir.value,
        // Columns side by side, first one at the inline start; `style` on the board overrides it.
        style: { display: 'flex', alignItems: 'flex-start' },
        onKeydown,
      }, [
        ...board.value.map((cards, index) => {
          const empty = !cards.length
          const stops = (c: number, r: number): 0 | -1 => (c === col && r === row ? 0 : -1)
          return h('div', {
            key: index,
            class: 'rtl-board-column',
            role: 'group',
            'aria-label': columnName(index),
            'data-col': index,
            // An empty column has no card to focus, so the column itself takes the tab stop.
            ...(empty ? { 'data-row': 0, tabindex: stops(index, 0), onFocus: () => focusOn(index, 0) } : null),
          }, [
            h('div', { class: 'rtl-board-column-header' }, slots.column
              ? slots.column({ index, name: columnName(index), cards })
              : columnName(index)),
            h('div', { class: 'rtl-board-cards', role: 'list' }, cards.map((card, position) => {
              const isGrabbed = grabbed.value?.col === index && grabbed.value?.row === position
              return h('div', {
                key: position,
                class: 'rtl-board-card',
                role: 'listitem',
                tabindex: stops(index, position),
                'data-col': index,
                'data-row': position,
                'data-grabbed': isGrabbed ? 'true' : undefined,
                onFocus: () => focusOn(index, position),
              }, slots.card
                ? slots.card({ card, col: index, row: position, grabbed: isGrabbed })
                : String(card))
            })),
          ])
        }),
        h('div', {
          class: 'rtl-board-announcement',
          role: 'status',
          'aria-live': 'polite',
          'aria-atomic': 'true',
        }, announcement.value),
      ])
    }
  },
})

/**
 * A keyboard kanban board whose columns follow the reading direction: the
 * first column is on the left in LTR and on the right in RTL, and the arrow
 * keys mirror with it. Import it locally and style it with the `rtl-board`
 * classes; it ships no stylesheet, only an inline flex layout you can override.
 *
 * Arrow keys move one roving tab stop across the cards, Space or Enter grabs
 * the focused card, the arrows then move that card through a preview, Space
 * or Enter drops it and emits `move` and `update:columns` (for `v-model:columns`), and Escape puts it back. The `column`
 * slot renders a column header, the `card` slot renders a card; both default
 * to plain text. A polite live region inside the board announces every grab,
 * move, drop and cancel in English or Arabic.
 */
export const KanbanBoard = component

export default KanbanBoard
