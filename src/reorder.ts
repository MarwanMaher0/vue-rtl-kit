import { isolate } from './bidi'
import { formatNumber } from './format'
import { logicalArrow } from './logical'
import type { Direction } from './types'

/** @internal Clamp a zero-based list index, truncating fractions toward zero. */
export function clampReorderIndex(index: number, length: number): number {
  return Math.max(0, Math.min(length - 1, Math.trunc(index)))
}

/** Move an item to its final, zero-based index without mutating the input. */
export function moveItem<T>(list: T[], from: number, to: number): T[]
export function moveItem<T>(list: readonly T[], from: number, to: number): readonly T[]
export function moveItem<T>(list: readonly T[], from: number, to: number): readonly T[] {
  const start = clampReorderIndex(from, list.length)
  const end = clampReorderIndex(to, list.length)
  if (start === end || Number.isNaN(start) || Number.isNaN(end)) return list
  const next = list.slice()
  const [item] = next.splice(start, 1)
  next.splice(end, 0, item!)
  return next
}

export type ReorderOrientation = 'vertical' | 'horizontal' | 'grid'

export interface ReorderKeyOptions {
  dir: Direction
  /** Default `'vertical'`. */
  orientation?: ReorderOrientation
  /** Grid row stride. Defaults to one column. */
  columns?: number
}

export type ReorderKeyAction =
  | { type: 'move'; offset: number }
  | { type: 'edge'; to: 'first' | 'last' }

/** Map a physical arrow or Home/End to a step in logical list order. */
export function reorderKey(
  key: string,
  { dir, orientation = 'vertical', columns = 1 }: ReorderKeyOptions,
): ReorderKeyAction | null {
  const step = logicalArrow(key, dir)
  if (step === 'first' || step === 'last') return { type: 'edge', to: step }
  if (step === 'up' || step === 'down') {
    if (orientation === 'horizontal') return null
    const stride = orientation === 'grid' && Number.isFinite(columns) ? Math.max(1, Math.trunc(columns)) : 1
    return { type: 'move', offset: step === 'up' ? -stride : stride }
  }
  if (orientation !== 'vertical' && step) return { type: 'move', offset: step === 'next' ? 1 : -1 }
  return null
}

export interface ReorderAnnouncement {
  type: 'grab' | 'move' | 'drop' | 'abort' | 'boundary'
  label: string
  /** One-based position in the list. */
  position: number
  total: number
}

export interface ReorderAnnouncementOptions {
  locale?: string
}

/** @internal Announcements and role descriptions use the same language. */
export function reorderLanguage(locale: string): 'ar' | 'en' {
  return /^ar(?:[-_]|$)/i.test(locale.trim()) ? 'ar' : 'en'
}

/** Localized live-region text with an isolated label and localized digits. */
export function reorderAnnouncement(
  { type, label, position, total }: ReorderAnnouncement,
  { locale = 'en' }: ReorderAnnouncementOptions = {},
): string {
  const ar = reorderLanguage(locale) === 'ar'
  const action = ar
    ? { grab: 'تم تحديد', move: 'تم نقل', drop: 'تم تثبيت', abort: 'أُلغي ترتيب', boundary: 'حد القائمة:' }
    : { grab: 'Picked up', move: 'Moved', drop: 'Placed', abort: 'Reordering cancelled for', boundary: 'Reached a list boundary for' }
  const text = `${action[type]} ${isolate(label, 'auto')}.`
  const number = (n: number) => formatNumber(n, { locale: locale.trim(), numberingSystem: ar ? 'arab' : undefined, useGrouping: false })
  return `${text} ${ar ? 'الموضع' : 'Position'} ${number(position)} ${ar ? 'من' : 'of'} ${number(total)}.`
}
