import { h, ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  boardAnnounce,
  boardColumnName,
  boardDropTarget,
  boardLanguage,
  boardMove,
  boardMoveCard,
  KanbanBoard,
  useBoard,
} from 'vue-rtl-kit'
import type {
  BoardAnnounceOptions,
  BoardCardRect,
  BoardCardSlotProps,
  BoardCell,
  BoardChange,
  BoardColumnRect,
  BoardColumnSlotProps,
  BoardDropTarget,
  BoardKeyEvent,
  BoardMove,
  BoardMoveOptions,
  BoardMoveType,
  BoardPoint,
  Direction,
  UseBoardOptions,
  UseBoardReturn,
} from 'vue-rtl-kit'

const cell: BoardCell = { col: 0, row: 1 }
const counts: readonly number[] = [2, 1]
const moveOptions: BoardMoveOptions = { col: 0, row: 0, counts, dir: 'rtl' }
export const next: BoardCell | null = boardMove('ArrowLeft', moveOptions)
export const col: number | undefined = next?.col

const cards: string[][] = [['a', 'b'], ['c']]
export const moved: string[][] = boardMoveCard(cards, cell, { col: 1, row: 0 })
export const numbers: number[][] = boardMoveCard([[1], [2]], cell, cell)

const cardRect: BoardCardRect = { top: 0, height: 24 }
const rects: BoardColumnRect[] = [{ left: 0, width: 120, cards: [cardRect] }]
const point: BoardPoint = { x: 10, y: 20 }
export const target: BoardDropTarget | null = boardDropTarget(point, rects, 'rtl')
export const index: number | undefined = target?.index

const type: BoardMoveType = 'drop'
const move: BoardMove = { type, card: 'a', from: cell, to: { col: 1, row: 0 }, total: 2 }
const announceOptions: BoardAnnounceOptions = { names: ['Backlog', 'Doing'], locale: 'ar' }
export const text: string = boardAnnounce(move, announceOptions)
export const language: 'ar' | 'en' = boardLanguage('ar-EG')
export const name: string = boardColumnName(['Backlog'], 0, 'ar')

const columns = ref<string[][]>([['a'], []])
const dir = ref<Direction>('rtl')
const boardOptions: UseBoardOptions<string> = {
  columns,
  dir,
  names: () => ['Backlog', 'Done'],
  locale: ref('ar'),
  getLabel: card => card.toUpperCase(),
  onMove: (change: BoardChange<string>) => { const _board: string[][] = change.board },
}
const board: UseBoardReturn<string> = useBoard(boardOptions)
export const preview: ComputedRef<readonly (readonly string[])[]> = board.board
export const focus: BoardCell = board.focus.value
export const grabbed: BoardCell | null = board.grabbed.value
export const announcement: string = board.announcement.value
export const columnName: string = board.columnName(0)
export const boardDir: Direction = board.dir.value
const keyEvent: BoardKeyEvent = { key: 'ArrowLeft', preventDefault: () => {} }
board.onKeydown(keyEvent)
board.grab()
board.drop()
board.cancel()
useBoard({ columns, onMove: () => {} })

export const view = h(KanbanBoard, { columns: cards, dir: 'rtl', names: ['Backlog', 'Doing'] })

export function slots(instance: InstanceType<typeof KanbanBoard>): void {
  const column: BoardColumnSlotProps = { index: 0, name: 'Backlog', cards: [] }
  const card: BoardCardSlotProps = { card: 'a', col: 0, row: 0, grabbed: false }
  instance.$slots.column?.(column)
  instance.$slots.card?.(card)
}

// @ts-expect-error A move needs both the column and the row it starts from.
boardMove('ArrowLeft', { col: 0, counts })
// @ts-expect-error The direction is 'rtl' or 'ltr'.
boardMove('ArrowLeft', { col: 0, row: 0, counts, dir: 'auto' })
// @ts-expect-error A drop target is the column and the position, or null.
const _target: BoardDropTarget = boardDropTarget(point, rects, 'ltr')
// @ts-expect-error A point has an x and a y.
boardDropTarget({ x: 1 }, rects)
// @ts-expect-error A column rectangle needs its cards.
const _rect: BoardColumnRect = { left: 0, width: 10 }
// @ts-expect-error An announcement needs the column names.
boardAnnounce(move, { locale: 'ar' })
// @ts-expect-error Only grab, move, drop and cancel are announced.
const _type: BoardMoveType = 'teleport'
// @ts-expect-error Cards keep their own type through a move.
const _numbers: number[][] = boardMoveCard(cards, cell, cell)
// @ts-expect-error A focus cell needs both coordinates.
board.focus.value = { col: 0 }
// @ts-expect-error The board renders the columns it is given.
h(KanbanBoard, { dir: 'rtl' })
// @ts-expect-error There is no physical position on a drop target.
const _left: number = (target as BoardDropTarget).left
