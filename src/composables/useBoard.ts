/**
 * Keyboard state for a kanban board: one roving focus cell, one grabbed card
 * that previews its moves, and the live-region text that describes them.
 *
 * Headless and SSR-safe: nothing here reads the DOM, so the same state renders
 * on the server. Bind `onKeydown` to the element that contains the cards.
 */
import type { ComputedRef, MaybeRefOrGetter, Ref, ShallowRef } from 'vue'
import { computed, hasInjectionContext, inject, isReadonly, isRef, shallowRef, toValue, watch } from 'vue'
import type { BoardCell, BoardMoveType } from '../board'
import { boardAnnounce, boardColumnName, boardMove, boardMoveCard } from '../board'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { Direction } from '../types'

/** The fields of a `KeyboardEvent` that board navigation reads. */
export type BoardKeyEvent = Pick<KeyboardEvent, 'key'> & Partial<Pick<
  KeyboardEvent,
  'altKey' | 'ctrlKey' | 'defaultPrevented' | 'isComposing' | 'metaKey' | 'preventDefault' | 'repeat' | 'target'
>>

/** One committed move, handed to `onMove`. */
export interface BoardChange<T> {
  /** Cell the card left. */
  from: BoardCell
  /** Cell the card now occupies. */
  to: BoardCell
  /** The card that moved. */
  card: T
  /** The whole board after the move, in logical order. */
  board: T[][]
}

export interface UseBoardOptions<T> {
  /** Columns of cards in logical order: the first column is the inline start. A ref, a getter or a plain array. */
  columns: MaybeRefOrGetter<readonly (readonly T[])[]>
  /** Direction the arrow keys follow. Defaults to the nearest `<RtlProvider>` or `createRtl()` direction, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Accessible name of each column, in logical order. Missing entries fall back to a numbered name. */
  names?: MaybeRefOrGetter<readonly string[] | undefined>
  /** Locale of the announcements. Defaults to the nearest direction scope's locale, then `'en'`. */
  locale?: MaybeRefOrGetter<string | undefined>
  /** Label of a card in the announcements. Default `String(card)`. */
  getLabel?: (card: T) => string
  /**
   * Called when a grabbed card is dropped somewhere else. A writable `columns`
   * ref is updated with the new board as well.
   */
  onMove?: (change: BoardChange<T>) => void
}

export interface UseBoardReturn<T> {
  /** The board to render: the columns passed in, or the preview while a card is grabbed. */
  board: ComputedRef<readonly (readonly T[])[]>
  /** The focused cell. */
  focus: ShallowRef<BoardCell>
  /** Cell of the grabbed card, or `null` when no card is grabbed. */
  grabbed: ComputedRef<BoardCell | null>
  /** Text for a polite live region. */
  announcement: ShallowRef<string>
  /** Keydown handler: arrows move the focus, Space or Enter grabs and drops, Escape returns the card. */
  onKeydown: (event: BoardKeyEvent) => void
  /** Grab the focused card, if there is one. */
  grab: () => void
  /** Place the grabbed card where it is and commit the move. */
  drop: () => void
  /** Put the grabbed card back where it was. */
  cancel: () => void
  /** Accessible name of a column, as used in the announcements. */
  columnName: (col: number) => string
  /** The resolved direction the arrow keys follow. */
  dir: ComputedRef<Direction>
}

interface Session<T> {
  /** The board as it would look with the card at `to`. */
  preview: T[][]
  from: BoardCell
  to: BoardCell
  card: T
}

const INTERACTIVE = 'input,select,textarea,a,button,[contenteditable="true"],[contenteditable=""]'

/** @internal Clamp a cell into a board; anything not finite becomes `0`. */
function fit(cell: BoardCell, columns: readonly (readonly unknown[])[]): BoardCell {
  const col = Math.min(Math.max(0, Math.trunc(cell.col) || 0), Math.max(0, columns.length - 1))
  const rows = columns[col]?.length ?? 0
  return { col, row: Math.min(Math.max(0, Math.trunc(cell.row) || 0), Math.max(0, rows - 1)) }
}

function same(a: BoardCell, b: BoardCell): boolean {
  return a.col === b.col && a.row === b.row
}

/**
 * Kanban keyboard state for your own markup, or for `<KanbanBoard>`.
 *
 * Without a grabbed card the arrow keys move a single focus cell across the
 * columns - to the right in LTR, to the left in RTL - with the row clamped to
 * the cards each column has. Space (or Enter) grabs the focused card, the
 * arrow keys then move *that card* through a preview board, Space (or Enter)
 * drops it and reports the change through `onMove`, and Escape returns it to
 * where it was grabbed. Replacing the columns while a card is grabbed cancels
 * the grab.
 */
export function useBoard<T>(options: UseBoardOptions<T>): UseBoardReturn<T> {
  const context = hasInjectionContext()
    ? inject(directionScopeKey, null) || inject(rtlInstanceKey, null)
    : null
  const source = computed<readonly (readonly T[])[]>(() => toValue(options.columns) ?? [])
  const dir = computed<Direction>(() => (toValue(options.dir) || context?.dir.value) === 'rtl' ? 'rtl' : 'ltr')
  const locale = computed<string>(() => toValue(options.locale) || context?.locale.value || 'en')
  const names = computed<readonly string[]>(() => toValue(options.names) ?? [])

  const session = shallowRef<Session<T> | null>(null)
  const focus = shallowRef<BoardCell>(fit({ col: 0, row: 0 }, source.value))
  const message = shallowRef('')

  const board = computed<readonly (readonly T[])[]>(() => session.value?.preview ?? source.value)
  const grabbed = computed<BoardCell | null>(() => (session.value ? { ...session.value.to } : null))

  function announce(
    type: BoardMoveType,
    cell: BoardCell,
    card: T,
    columns: readonly (readonly T[])[],
    from: BoardCell,
  ): void {
    message.value = boardAnnounce(
      {
        type,
        card: options.getLabel?.(card) ?? String(card),
        from,
        to: cell,
        total: columns[cell.col]?.length ?? 0,
      },
      { names: names.value, locale: locale.value },
    )
  }

  function grab(): void {
    if (session.value) return
    const cell = fit(focus.value, source.value)
    focus.value = cell
    const column = source.value[cell.col]
    if (!column || cell.row >= column.length) return
    const card = column[cell.row]!
    const state: Session<T> = {
      preview: source.value.map(cards => cards.slice()),
      from: { ...cell },
      to: { ...cell },
      card,
    }
    session.value = state
    announce('grab', state.to, card, state.preview, state.from)
  }

  function drop(): void {
    const state = session.value
    if (!state) return
    session.value = null
    focus.value = { ...state.to }
    announce('drop', state.to, state.card, state.preview, state.from)
    if (same(state.from, state.to)) return
    const change: BoardChange<T> = { from: state.from, to: state.to, card: state.card, board: state.preview }
    options.onMove?.(change)
    if (isRef(options.columns) && !isReadonly(options.columns)) {
      (options.columns as Ref<readonly (readonly T[])[]>).value = state.preview
    }
  }

  function cancel(): void {
    const state = session.value
    if (!state) return
    session.value = null
    focus.value = { ...state.from }
    announce('cancel', state.from, state.card, source.value, state.from)
  }

  // A preview built from columns that no longer exist is dropped, not committed.
  watch(source, (columns) => {
    const state = session.value
    session.value = null
    if (state) {
      focus.value = { ...state.from }
      announce('cancel', state.from, state.card, columns, state.from)
    }
    focus.value = fit(focus.value, columns)
  })

  function moveCard(next: BoardCell): void {
    const state = session.value
    if (!state || same(state.to, next)) return
    const preview = boardMoveCard(state.preview, state.to, next)
    const moved: Session<T> = { ...state, preview, to: { ...next } }
    session.value = moved
    focus.value = { ...next }
    announce('move', moved.to, state.card, preview, state.from)
  }

  function onKeydown(event: BoardKeyEvent): void {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return
    const target = event.target as { matches?: (selector: string) => boolean } | null | undefined
    if (target?.matches?.(INTERACTIVE)) return
    const key = event.key

    if (key === ' ' || key === 'Spacebar' || key === 'Enter') {
      event.preventDefault?.()
      if (event.repeat) return
      if (session.value) drop()
      else grab()
      return
    }
    if (key === 'Escape') {
      if (!session.value) return
      event.preventDefault?.()
      cancel()
      return
    }

    const columns = session.value ? session.value.preview : source.value
    const next = boardMove(key, {
      col: focus.value.col,
      row: focus.value.row,
      counts: columns.map(cards => cards.length),
      dir: dir.value,
    })
    if (!next) return
    event.preventDefault?.()
    if (session.value) moveCard(next)
    else if (!same(focus.value, next)) focus.value = next
  }

  return {
    board,
    focus,
    grabbed,
    announcement: message,
    onKeydown,
    grab,
    drop,
    cancel,
    columnName: col => boardColumnName(names.value, col, locale.value),
    dir,
  }
}
