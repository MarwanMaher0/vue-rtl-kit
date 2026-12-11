import { describe, expect, it } from 'vitest'
import { FSI, PDI } from '../src/bidi'
import { moveItem, reorderAnnouncement, reorderKey } from '../src/reorder'
import type { ReorderAnnouncement, ReorderOrientation } from '../src/reorder'
import type { Direction } from '../src/types'

const label = 'Plan (Q4) - v2'
const isolated = `${FSI}${label}${PDI}`

describe('moveItem', () => {
  const list = Object.freeze(['a', 'b', 'c', 'd'])

  it('moves to the final index without changing the input', () => {
    expect(moveItem(list, 1, 3)).toEqual(['a', 'c', 'd', 'b'])
    expect(moveItem(list, 3, 0)).toEqual(['d', 'a', 'b', 'c'])
    expect(list).toEqual(['a', 'b', 'c', 'd'])
  })

  it('clamps both ends and truncates fractions', () => {
    expect(moveItem(list, 99, -5)).toEqual(['d', 'a', 'b', 'c'])
    expect(moveItem(list, -Infinity, Infinity)).toEqual(['b', 'c', 'd', 'a'])
    expect(moveItem(list, 1.9, 0.9)).toEqual(['b', 'a', 'c', 'd'])
  })

  it('returns the original for a no-op, empty or single-item list', () => {
    const empty: string[] = []
    const single = ['a']
    expect(moveItem(empty, 2, 5)).toBe(empty)
    expect(moveItem(single, 1, 5)).toBe(single)
    expect(moveItem(list, 4, Infinity)).toBe(list)
    expect(moveItem(list, 2, 2)).toBe(list)
    expect(moveItem(list, NaN, 2)).toBe(list)
  })
})

describe('reorderKey', () => {
  it.each<[ReorderOrientation, Direction, number, number | null, number | null]>([
    ['vertical', 'rtl', 3, null, -1],
    ['horizontal', 'ltr', 3, 1, null],
    ['horizontal', 'rtl', 3, -1, null],
    ['grid', 'ltr', 3, 1, -3],
    ['grid', 'rtl', 4, -1, -4],
  ])('maps %s arrows in %s with %i columns', (orientation, dir, columns, right, up) => {
    const opts = { orientation, dir, columns }
    expect(reorderKey('ArrowRight', opts)).toEqual(right === null ? null : { type: 'move', offset: right })
    expect(reorderKey('ArrowLeft', opts)).toEqual(right === null ? null : { type: 'move', offset: -right })
    expect(reorderKey('ArrowUp', opts)).toEqual(up === null ? null : { type: 'move', offset: up })
    expect(reorderKey('ArrowDown', opts)).toEqual(up === null ? null : { type: 'move', offset: -up })
    expect(reorderKey('Home', opts)).toEqual({ type: 'edge', to: 'first' })
    expect(reorderKey('End', opts)).toEqual({ type: 'edge', to: 'last' })
    expect(reorderKey('Enter', opts)).toBeNull()
  })

  it('defaults to vertical, and uses a grid stride of at least one', () => {
    expect(reorderKey('ArrowDown', { dir: 'ltr' })).toEqual({ type: 'move', offset: 1 })
    for (const columns of [undefined, 0, -5, Infinity, NaN]) {
      expect(reorderKey('ArrowDown', { dir: 'rtl', orientation: 'grid', columns })).toEqual({ type: 'move', offset: 1 })
    }
    expect(reorderKey('ArrowDown', { dir: 'rtl', orientation: 'grid', columns: 2.9 })).toEqual({ type: 'move', offset: 2 })
  })
})

describe('reorderAnnouncement', () => {
  it.each<[ReorderAnnouncement['type'], string, string]>([
    ['grab', 'Picked up', 'تم تحديد'],
    ['move', 'Moved', 'تم نقل'],
    ['drop', 'Placed', 'تم تثبيت'],
    ['abort', 'Reordering cancelled', 'أُلغي ترتيب'],
    ['boundary', 'Reached a list boundary', 'حد القائمة'],
  ])('localizes %s and isolates mixed-direction labels', (type, en, ar) => {
    const event = { type, label, position: 2, total: 10 }
    const english = reorderAnnouncement(event)
    const arabic = reorderAnnouncement(event, { locale: ' AR_MA ' })
    expect(english).toContain(en)
    expect(arabic).toContain(ar)
    expect(english).toContain(isolated)
    expect(arabic).toContain(isolated)
    expect(english).toContain('Position 2 of 10.')
    expect(arabic).toContain('الموضع ٢ من ١٠.')
  })

  it.each([
    ['ar-u-nu-latn', 'تم نقل', 'الموضع 2 من 12.'],
    ['en-u-nu-arab', 'Moved', 'Position ٢ of ١٢.'],
    ['fa-IR', 'Moved', 'Position ۲ of ۱۲.'],
  ])('uses locale %s for digits independently of the message language', (locale, action, position) => {
    const message = reorderAnnouncement({ type: 'move', label: 'x', position: 2, total: 12 }, { locale })
    expect(message).toBe(`${action} ${FSI}x${PDI}. ${position}`)
  })
})
