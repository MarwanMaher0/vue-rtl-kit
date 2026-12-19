import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import type { DateRange, UseDateRangeReturn } from '../src'
import { RtlProvider, useDateRange } from '../src'

const iso = (d: Date | null): string | null =>
  d
    ? `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    : null

function makeKey(key: string): KeyboardEvent {
  const ev = {
    key,
    defaultPrevented: false,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    currentTarget: null,
    preventDefault() {
      ev.defaultPrevented = true
    },
  }
  return ev as unknown as KeyboardEvent
}

describe('useDateRange', () => {
  it('builds weeks with buildMonthGrid and updates range via cellProps click and hover', () => {
    const value = ref<DateRange>({ start: null, end: null })
    const month = ref<Date>(new Date(2025, 2, 1))
    const range = useDateRange({
      value,
      month,
      calendar: 'gregory',
      country: 'SA',
      dir: 'rtl',
      locale: 'ar-SA',
      today: '2025-03-10',
    })

    expect(range.weeks.value.length).toBeGreaterThanOrEqual(4)
    expect(range.weeks.value[0]).toHaveLength(7)
    // SA starts on Sunday
    expect(range.weeks.value[0]![0]!.date.getDay()).toBe(0)
    expect(range.dir.value).toBe('rtl')

    const flat = range.weeks.value.flat()
    const d10 = flat.find(c => iso(c.date) === '2025-03-10')!
    const d12 = flat.find(c => iso(c.date) === '2025-03-12')!
    const d15 = flat.find(c => iso(c.date) === '2025-03-15')!

    range.cellProps(d10).onClick()
    expect(iso(value.value.start)).toBe('2025-03-10')
    expect(value.value.end).toBeNull()

    range.cellProps(d15).onMouseenter()
    expect(range.cellProps(d10)['data-range-state']).toBe('start')
    expect(range.cellProps(d12)['data-range-state']).toBe('preview')
    expect(range.cellProps(d15)['data-range-state']).toBe('end')

    range.onPointerLeave()
    expect(range.cellProps(d12)['data-range-state']).toBe('none')

    range.cellProps(d15).onClick()
    expect(iso(value.value.start)).toBe('2025-03-10')
    expect(iso(value.value.end)).toBe('2025-03-15')
    expect(range.cellProps(d12)['data-range-state']).toBe('between')
    expect(range.announcement.value).toContain('أيام')
  })

  it('uses moveFocus in onKeydown (ArrowLeft = next day in rtl) and Escape drops a half pick', () => {
    const value = ref<DateRange>({ start: null, end: null })
    const month = ref<Date>(new Date(2025, 2, 10))
    const range = useDateRange({
      value,
      month,
      calendar: 'gregory',
      country: 'SA',
      dir: 'rtl',
      locale: 'ar-SA',
      today: '2025-03-10',
    })

    expect(iso(range.focused.value)).toBe('2025-03-10')

    // ArrowLeft advances in RTL
    const left = makeKey('ArrowLeft')
    range.onKeydown(left)
    expect(left.defaultPrevented).toBe(true)
    expect(iso(range.focused.value)).toBe('2025-03-11')

    // ArrowRight goes back in RTL
    range.onKeydown(makeKey('ArrowRight'))
    expect(iso(range.focused.value)).toBe('2025-03-10')

    // Enter picks start
    range.onKeydown(makeKey('Enter'))
    expect(iso(value.value.start)).toBe('2025-03-10')
    expect(value.value.end).toBeNull()

    // Escape drops a half pick
    const esc = makeKey('Escape')
    range.onKeydown(esc)
    expect(esc.defaultPrevented).toBe(true)
    expect(value.value.start).toBeNull()
    expect(value.value.end).toBeNull()

    // Escape does NOT drop a complete range
    range.applyPreset('last7')
    expect(iso(value.value.start)).toBe('2025-03-04')
    expect(iso(value.value.end)).toBe('2025-03-10')
    const esc2 = makeKey('Escape')
    range.onKeydown(esc2)
    expect(esc2.defaultPrevented).toBe(false)
    expect(iso(value.value.start)).toBe('2025-03-04')
    expect(iso(value.value.end)).toBe('2025-03-10')
  })

  it('supports prevMonth, nextMonth, and Hijri 29-day month presets', () => {
    const value = ref<DateRange>({ start: null, end: null })
    const month = ref<Date>(new Date(2025, 2, 10))
    const range = useDateRange({
      value,
      month,
      calendar: 'hijri',
      country: 'SA',
      locale: 'ar-SA',
      today: '2025-03-10',
    })

    const inMonth = range.weeks.value.flat().filter(c => c.inMonth)
    expect(inMonth).toHaveLength(29) // Ramadan 1446

    range.applyPreset('thisMonth')
    expect(iso(value.value.start)).toBe('2025-03-01')
    expect(iso(value.value.end)).toBe('2025-03-29')

    range.nextMonth()
    expect(range.title.value).toContain('شوال')

    range.prevMonth()
    expect(range.title.value).toContain('رمضان')
  })

  it('inherits dir from RtlProvider context when omitted', () => {
    let captured!: UseDateRangeReturn
    const Child = defineComponent({
      setup() {
        captured = useDateRange({
          value: ref<DateRange>({ start: null, end: null }),
          today: '2025-03-10',
        })
        return () => h('div', { dir: captured.dir.value })
      },
    })
    mount(defineComponent({
      render: () => h(RtlProvider, { dir: 'rtl', locale: 'ar-EG' }, () => h(Child)),
    }))
    expect(captured.dir.value).toBe('rtl')
    expect(captured.locale.value).toBe('ar-EG')
  })
})
