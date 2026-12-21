/**
 * Kanban board geometry, card moves and live-region announcements.
 *
 * Pure and Vue-free: the module imports types only, touches no DOM and never
 * throws. Board data stays in logical order - the first column is the inline
 * start, which the browser puts on the right in RTL and on the left in LTR -
 * so nothing here reverses an array; direction only decides which way the
 * horizontal arrow keys run and which column a gap between two columns
 * belongs to.
 */
import type { Direction } from './types'

/** A zero-based cell: a column in logical reading order and a card row inside it. */
export interface BoardCell {
  /** Zero-based column in logical order: `0` is the inline start. */
  col: number
  /** Zero-based card row, top to bottom. */
  row: number
}

export interface BoardMoveOptions {
  /** Zero-based column the focus is in. */
  col: number
  /** Zero-based row the focus is in. */
  row: number
  /** Cards in each column, in logical order. */
  counts: readonly number[]
  /** Reading direction. Default `'ltr'`. */
  dir?: Direction
}

/** U+2068 FIRST STRONG ISOLATE */
const FSI = '\u2068'
/** U+2069 POP DIRECTIONAL ISOLATE */
const PDI = '\u2069'

const ARROWS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])

/** @internal Cards in a column: anything that is not a positive number counts as none. */
function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

/** @internal Clamp to `0..max`, truncating toward zero; anything not finite is `0`. */
function index(value: unknown, max: number): number {
  const top = max > 0 ? Math.trunc(max) : 0
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0
  return n < 0 ? 0 : n > top ? top : n
}

/** @internal Read a cell, tolerating a missing or malformed one. */
function cellOf(cell: BoardCell | null | undefined): BoardCell {
  return { col: Number(cell?.col), row: Number(cell?.row) }
}

/**
 * Return the cell an arrow key moves focus to, or `null` when the key is not
 * an arrow key or the board has no columns.
 *
 * `ArrowRight` goes to the next column in LTR and to the previous one in RTL,
 * `ArrowLeft` the other way round, and the row is clamped to the cards that
 * column really has - so a shorter column lands on its last card and an empty
 * one on row `0`. `ArrowUp` and `ArrowDown` stay in the column and stop at
 * its first and last card. At an edge the same cell comes back.
 */
export function boardMove(key: string, { col, row, counts, dir = 'ltr' }: BoardMoveOptions): BoardCell | null {
  if (!ARROWS.has(key) || !Array.isArray(counts) || !counts.length) return null
  const lastColumn = counts.length - 1
  const fromCol = index(col, lastColumn)
  const fromRow = index(row, count(counts[fromCol]) - 1)

  if (key === 'ArrowUp' || key === 'ArrowDown') {
    return { col: fromCol, row: index(fromRow + (key === 'ArrowDown' ? 1 : -1), count(counts[fromCol]) - 1) }
  }

  const forward = dir === 'rtl' ? -1 : 1
  const step = key === 'ArrowRight' ? forward : -forward
  const toCol = index(fromCol + step, lastColumn)
  return { col: toCol, row: index(fromRow, count(counts[toCol]) - 1) }
}

/**
 * Move one card and return a new board; the input is never mutated.
 *
 * `from` and `to` are cells. The card leaves `from`, then lands at the
 * position `to.row` of the column `to.col`, both clamped: a column index
 * outside the board becomes the nearest edge column, a row past the end of the
 * destination becomes its last position, a negative row its first, and a card
 * moved inside its own column counts the positions of the column without it.
 * An empty source column, an empty board, and any malformed cell simply give
 * back an equal copy.
 */
export function boardMoveCard<T>(board: readonly (readonly T[])[], from: BoardCell, to: BoardCell): T[][] {
  const columns = (Array.isArray(board) ? board : []).map(column => (Array.isArray(column) ? column.slice() : [] as T[]))
  if (!columns.length) return columns
  const start = cellOf(from)
  const source = columns[index(start.col, columns.length - 1)]!
  if (!source.length) return columns
  const [card] = source.splice(index(start.row, source.length - 1), 1)
  const end = cellOf(to)
  const target = columns[index(end.col, columns.length - 1)]!
  target.splice(index(end.row, target.length), 0, card!)
  return columns
}

/** A point in the coordinate space the column rectangles were measured in. */
export interface BoardPoint {
  x: number
  y: number
}

/** The vertical box of one card, measured from its column. */
export interface BoardCardRect {
  top: number
  height: number
}

/**
 * The box of one column and of its cards. `left` and `width` are physical, so
 * an RTL board reports the first column on the right; `cards` is top to bottom.
 */
export interface BoardColumnRect {
  left: number
  width: number
  cards: readonly BoardCardRect[]
}

export interface BoardDropTarget {
  /** Zero-based column in logical order. */
  col: number
  /** Position in that column: `0` before its first card, `cards.length` after its last. */
  index: number
}

/**
 * Resolve a pointer position to the column and position a card would drop at,
 * or `null` when the point is outside the board.
 *
 * Columns are given in logical order with physical rectangles, so the first
 * column is on the right in RTL and is returned as `col: 0`. A point inside a
 * column resolves to that column, and the position is the number of cards
 * whose vertical middle lies above the point: above the first card that is
 * `0`, below the last one `cards.length`. A point in the gap between two
 * columns resolves to the nearer one, and an exact tie goes to the column
 * further along the reading direction - the one on the right in LTR, the one
 * on the left in RTL. Outside the columns' horizontal span, or for a point
 * that is not finite, the answer is `null`.
 */
export function boardDropTarget(
  point: BoardPoint,
  columns: readonly BoardColumnRect[],
  dir: Direction = 'ltr',
): BoardDropTarget | null {
  const x = Number(point?.x)
  const y = Number(point?.y)
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Array.isArray(columns) || !columns.length) return null

  let hit = -1
  let nearest = -1
  let nearestDistance = Infinity
  let nearestLeft = 0
  let minLeft = Infinity
  let maxRight = -Infinity
  for (let col = 0; col < columns.length; col++) {
    const left = Number(columns[col]?.left)
    const width = Number(columns[col]?.width)
    if (!Number.isFinite(left) || !(width > 0)) continue
    const right = left + width
    if (x >= left && x < right && hit < 0) hit = col
    const distance = x < left ? left - x : x > right ? x - right : 0
    const tie = distance === nearestDistance && (dir === 'rtl' ? left < nearestLeft : left > nearestLeft)
    if (distance < nearestDistance || tie) {
      nearest = col
      nearestDistance = distance
      nearestLeft = left
    }
    if (left < minLeft) minLeft = left
    if (right > maxRight) maxRight = right
  }

  const col = hit >= 0 ? hit : x >= minLeft && x <= maxRight ? nearest : -1
  if (col < 0) return null

  const cards = columns[col]?.cards
  let position = 0
  if (Array.isArray(cards)) {
    for (const card of cards) {
      const top = Number(card?.top)
      const height = Number(card?.height)
      if (!Number.isFinite(top) || !Number.isFinite(height)) continue
      if (y >= top + height / 2) position++
    }
  }
  return { col, index: position }
}

export type BoardMoveType = 'grab' | 'move' | 'drop' | 'cancel'

/** What happened to a card, and where it is now. */
export interface BoardMove {
  type: BoardMoveType
  /** Label of the card. */
  card: string
  /** Zero-based cell the card was in before this move. */
  from: BoardCell
  /** Zero-based cell the card is in now. */
  to: BoardCell
  /** Cards in the destination column after the move. */
  total: number
}

export interface BoardAnnounceOptions {
  /** Accessible name of each column, in logical order. */
  names: readonly string[]
  /** BCP-47 tag; `ar` and `ar-*` are announced in Arabic. Default `'en'`. */
  locale?: string
}

const ACTION = {
  en: { grab: 'Picked up', move: 'Moved', drop: 'Placed', cancel: 'Returned' },
  ar: { grab: 'تم التقاط', move: 'تم نقل', drop: 'تم تثبيت', cancel: 'أُعيد' },
}

/** The language board announcements are written in. */
export function boardLanguage(locale?: string): 'ar' | 'en' {
  return /^\s*ar(?:[-_]|$)/i.test(String(locale ?? '')) ? 'ar' : 'en'
}

/** @internal Localized digits without grouping; a malformed locale falls back to plain digits. */
function number(value: number, locale: string): string {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0
  // Arabic gets Arabic-Indic digits through the tag, the portable way, unless
  // the tag already names a numbering system of its own.
  const tag = boardLanguage(locale) === 'ar' && !/-u-.*nu-/i.test(locale)
    ? locale.replace(/(?=-x-)|$/i, `${/-u-/i.test(locale) ? '-nu-' : '-u-nu-'}arab`)
    : locale
  try {
    return new Intl.NumberFormat(tag, { useGrouping: false }).format(n)
  }
  catch {
    return String(n)
  }
}

/**
 * The accessible name of a column: `names[col]`, or a numbered fallback in
 * the language of `locale`.
 */
export function boardColumnName(names: readonly string[] | undefined, col: number, locale?: string): string {
  const name = Array.isArray(names) && Number.isInteger(col) && col >= 0 && col < names.length ? names[col] : undefined
  if (typeof name === 'string' && name) return name
  const n = number(index(col, Number.MAX_SAFE_INTEGER) + 1, String(locale ?? 'en'))
  return boardLanguage(locale) === 'ar' ? `العمود ${n}` : `Column ${n}`
}

/**
 * Live-region text for one card move, in English or Arabic.
 *
 * The card label and the column name are wrapped in a Unicode isolate, so a
 * Latin card title inside an Arabic sentence keeps its own direction, and
 * positions use the digits of `locale`, Arabic-Indic for Arabic unless the tag
 * names another numbering system. The column comes from `names[to.col]`, or
 * from a numbered fallback when that entry is missing.
 */
export function boardAnnounce(move: BoardMove, { names, locale = 'en' }: BoardAnnounceOptions): string {
  const tag = String(locale)
  const ar = boardLanguage(tag) === 'ar'
  const type = ACTION[ar ? 'ar' : 'en'][move?.type] ? move.type : null
  if (!type) return ''
  const to = cellOf(move.to)
  const card = `${FSI}${move.card ?? ''}${PDI}`
  const name = `${FSI}${boardColumnName(names, to.col, tag)}${PDI}`
  const position = number(index(to.row, Number.MAX_SAFE_INTEGER) + 1, tag)
  const total = number(move.total, tag)
  const relocating = type === 'move' || type === 'cancel'
  const action = ACTION[ar ? 'ar' : 'en'][type]
  return ar
    ? `${action} ${card} ${relocating ? 'إلى' : 'في'} ${name}، الموضع ${position} من ${total}.`
    : `${action} ${card} ${relocating ? 'to' : 'in'} ${name}, position ${position} of ${total}.`
}
