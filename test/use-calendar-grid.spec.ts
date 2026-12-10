import type { VueWrapper } from '@vue/test-utils'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Plugin } from 'vue'
import { computed, defineComponent, h, nextTick, readonly, ref } from 'vue'
import { useCalendarGrid } from '../src/calendargrid'
import type { CalendarGridCell, UseCalendarGridOptions, UseCalendarGridReturn } from '../src/calendargrid'
import { RtlProvider } from '../src/components'
import { createRtl } from '../src/core'
import { fromHijri, hijriMonthLength, toHijri } from '../src/hijri'
import { directionOfLocale, RTL_LANGUAGES } from '../src/locale'
import type { Weekday } from '../src/workweek'

const day = (year: number, month: number, date: number): Date => new Date(year, month - 1, date)
const iso = (date: Date | null): string | null =>
  date && [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
const cells = (grid: UseCalendarGridReturn): CalendarGridCell[] => grid.weeks.value.flat()
const inMonth = (grid: UseCalendarGridReturn): CalendarGridCell[] => cells(grid).filter(cell => cell.inMonth)
const todays = (grid: UseCalendarGridReturn): string[] => cells(grid).filter(cell => cell.isToday).map(cell => cell.key)

interface Mounted {
  grid: UseCalendarGridReturn
  wrapper: VueWrapper
  table: HTMLTableElement
  /** The `data-date` of the cell that holds DOM focus. */
  active: () => string | null
  /** The `data-date` of every cell with `tabindex="0"`. */
  stops: () => string[]
  /** Dispatch a keydown on the focused element and wait for the grid to render and move focus. */
  press: (key: string, modifiers?: KeyboardEventInit) => Promise<KeyboardEvent>
}

const mounted: VueWrapper[] = []

/** The table a consumer would write: one `<td>` per cell, attributes straight from the composable. */
function mountGrid(options: UseCalendarGridOptions, plugins: Plugin[] = [], provider?: Record<string, unknown>): Mounted {
  let grid!: UseCalendarGridReturn
  const Table = defineComponent({
    setup() {
      grid = useCalendarGrid(options)
      return () => h('table', { ...grid.gridAttrs.value, onKeydown: grid.onKeydown }, [
        h('caption', [grid.title.value, h('button', { type: 'button', class: 'next', onClick: grid.nextMonth }, '>')]),
        h('thead', h('tr', grid.weekdayNames.value.map(name =>
          h('th', { key: name.day, scope: 'col', abbr: name.long }, name.narrow)))),
        h('tbody', grid.weeks.value.map(week => h('tr', { key: week[0]!.key }, week.map(cell =>
          h('td', { ...cell.attrs, key: cell.key, onClick: () => grid.select(cell.date) }, String((cell.hijri ?? cell.gregorian).d)))))),
      ])
    },
  })
  const Root = provider ? defineComponent({ render: () => h(RtlProvider, provider, () => h(Table)) }) : Table
  const wrapper = mount(Root, { attachTo: document.body, global: { plugins } })
  mounted.push(wrapper)
  const table = wrapper.element.matches('table')
    ? wrapper.element as HTMLTableElement
    : wrapper.element.querySelector('table')!

  return {
    grid,
    wrapper,
    table,
    active: () => document.activeElement && document.activeElement.getAttribute('data-date'),
    stops: () => [...table.querySelectorAll('td[tabindex="0"]')].map(cell => cell.getAttribute('data-date')!),
    async press(key, modifiers = {}) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers })
      document.activeElement!.dispatchEvent(event)
      // One tick for the render, one for the focus that follows it.
      await nextTick()
      await nextTick()
      return event
    },
  }
}

/** Focus the cell that holds the tab stop, as Tab would. */
function tabInto({ table }: Mounted): void {
  table.querySelector<HTMLElement>('td[tabindex="0"]')!.focus()
}

beforeEach(() => {
  // Monday 10 March 2025, 10 Ramadan 1446.
  vi.useFakeTimers({ now: new Date(2025, 2, 10, 12) })
})

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.useRealTimers()
})

describe('useCalendarGrid: state', () => {
  it('shows the month of today in Arabic, with one tab stop on today', () => {
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: ref(null) })

    expect(grid.title.value).toBe('رمضان ١٤٤٦ هـ')
    expect(grid.weeks.value).toHaveLength(5)
    expect(grid.weeks.value.every(week => week.length === 7)).toBe(true)
    expect(inMonth(grid)).toHaveLength(hijriMonthLength(1446, 9))
    expect(inMonth(grid)[0]!.date.getTime()).toBe(fromHijri(1446, 9, 1).getTime())
    expect(iso(grid.focused.value)).toBe('2025-03-10')
    expect(grid.selected.value).toBeNull()

    const focused = cells(grid).filter(cell => cell.isFocused)
    expect(focused.map(cell => cell.key)).toEqual(['2025-03-10'])
    expect(cells(grid).filter(cell => cell.attrs.tabindex === 0)).toEqual(focused)
    expect(cells(grid).filter(cell => cell.attrs.tabindex === -1)).toHaveLength(34)
    expect(focused[0]).toMatchObject({
      isToday: true,
      isSelected: false,
      isDisabled: false,
      hijri: { y: 1446, m: 9, d: 10 },
      gregorian: { y: 2025, m: 3, d: 10 },
      label: 'الاثنين، ١٠ رمضان ١٤٤٦ هـ',
      attrs: {
        tabindex: 0,
        'data-date': '2025-03-10',
        'aria-label': 'الاثنين، ١٠ رمضان ١٤٤٦ هـ',
        'aria-selected': 'false',
        'aria-current': 'date',
        'aria-disabled': undefined,
      },
    })
    expect(todays(grid)).toEqual(['2025-03-10'])
    expect(cells(grid).filter(cell => cell.attrs['aria-current']).map(cell => cell.key)).toEqual(['2025-03-10'])
    expect(cells(grid).every(cell => cell.attrs['aria-selected'] === 'false')).toBe(true)

    expect(grid.gridAttrs.value).toEqual({ role: 'grid', dir: 'rtl', lang: 'ar-SA', 'aria-label': 'رمضان ١٤٤٦ هـ' })
  })

  it('names the seven columns from the first day of the country\'s week', () => {
    const names = (options: Partial<UseCalendarGridOptions>): string =>
      useCalendarGrid({ calendar: 'hijri', modelValue: null, ...options }).weekdayNames.value.map(name => name.day).join('')

    const saudi = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: null }).weekdayNames.value
    expect(saudi.map(name => name.day)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(saudi[0]).toEqual({ day: 0, long: 'الأحد', short: 'الأحد', narrow: 'ح' })
    expect(saudi[6]).toEqual({ day: 6, long: 'السبت', short: 'السبت', narrow: 'س' })

    const american = useCalendarGrid({ calendar: 'gregory', locale: 'en-US', modelValue: null }).weekdayNames.value
    expect(american[0]).toEqual({ day: 0, long: 'Sunday', short: 'Sun', narrow: 'S' })

    // The country defaults to the region of the locale.
    expect(names({ locale: 'ar-EG' })).toBe('6012345')
    expect(names({ locale: 'ar-AE' })).toBe('1234560')
    expect(names({ locale: 'ar-MA' })).toBe('1234560')
    expect(names({ locale: 'en-US' })).toBe('0123456')
    expect(names({ locale: 'ar_SA' })).toBe('0123456')
    // No region, no country: Monday.
    expect(names({ locale: 'ar' })).toBe('1234560')
    // An explicit country wins over the locale, and firstDayOfWeek over both.
    expect(names({ locale: 'ar-EG', country: 'SA' })).toBe('0123456')
    expect(names({ locale: 'ar-EG', country: null })).toBe('1234560')
    expect(names({ locale: 'ar-EG', country: 'SA', firstDayOfWeek: 5 })).toBe('5601234')
  })

  it('marks the weekend of the country, or the days it is given', () => {
    const weekend = (options: Partial<UseCalendarGridOptions>): number[] => [...new Set(
      cells(useCalendarGrid({ calendar: 'gregory', modelValue: null, ...options }))
        .filter(cell => cell.isWeekend)
        .map(cell => cell.date.getDay()),
    )].sort()
    expect(weekend({ locale: 'ar-SA' })).toEqual([5, 6])
    expect(weekend({ locale: 'ar-AE' })).toEqual([0, 6])
    expect(weekend({ locale: 'ar-SA', weekend: [5] })).toEqual([5])
    expect(weekend({ locale: 'ar', country: 'EG' })).toEqual([5, 6])
  })

  it('opens on the selected day and reports it at local midnight', () => {
    const model = ref<Date | null>(new Date(2025, 3, 2, 15, 30))
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: model })

    expect(grid.title.value).toBe('شوال ١٤٤٦ هـ')
    expect(iso(grid.focused.value)).toBe('2025-04-02')
    expect(grid.selected.value!.getTime()).toBe(day(2025, 4, 2).getTime())
    const selected = cells(grid).filter(cell => cell.isSelected)
    expect(selected.map(cell => cell.key)).toEqual(['2025-04-02'])
    expect(selected[0]!.attrs).toMatchObject({ tabindex: 0, 'aria-selected': 'true', 'aria-current': undefined })
    expect(cells(grid).filter(cell => cell.attrs['aria-selected'] === 'true')).toHaveLength(1)
    // Today is in the previous month, which this grid does not reach.
    expect(todays(grid)).toEqual([])
  })

  it('accepts a plain value, a timestamp, a date string or a getter as the model', () => {
    const open = (modelValue: UseCalendarGridOptions['modelValue']): string | null =>
      iso(useCalendarGrid({ calendar: 'gregory', locale: 'en-US', modelValue }).selected.value)
    expect(open(day(2025, 6, 5))).toBe('2025-06-05')
    expect(open(day(2025, 6, 5).getTime())).toBe('2025-06-05')
    expect(open('2025-06-05')).toBe('2025-06-05')
    expect(open(() => '2025-06-05')).toBe('2025-06-05')
    expect(open(null)).toBeNull()
    expect(open(undefined)).toBeNull()
    expect(open('someday')).toBeNull()
    expect(open(new Date(Number.NaN))).toBeNull()
  })

  it('follows the model when it changes from outside', () => {
    const model = ref<Date | null>(null)
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: model })
    expect(grid.title.value).toBe('رمضان ١٤٤٦ هـ')

    // 3 Ramadan 1447.
    model.value = day(2026, 2, 20)
    expect(iso(grid.focused.value)).toBe('2026-02-20')
    expect(grid.title.value).toBe('رمضان ١٤٤٧ هـ')
    expect(inMonth(grid)).toHaveLength(30)
    expect(cells(grid).find(cell => cell.isSelected)!.hijri).toEqual({ y: 1447, m: 9, d: 3 })

    // Clearing the selection leaves the grid where it is.
    model.value = null
    expect(grid.selected.value).toBeNull()
    expect(iso(grid.focused.value)).toBe('2026-02-20')
    expect(cells(grid).some(cell => cell.isSelected)).toBe(false)
  })

  it('moves the tab stop when focused is assigned, and ignores what is not a date', () => {
    const grid = useCalendarGrid({ calendar: 'gregory', locale: 'en-US', modelValue: null })
    expect(grid.title.value).toBe('March 2025')

    grid.focused.value = new Date(2025, 5, 1, 9)
    expect(grid.title.value).toBe('June 2025')
    expect(grid.focused.value.getTime()).toBe(day(2025, 6, 1).getTime())
    expect(cells(grid).filter(cell => cell.attrs.tabindex === 0).map(cell => cell.key)).toEqual(['2025-06-01'])

    grid.focused.value = new Date(Number.NaN)
    expect(iso(grid.focused.value)).toBe('2025-06-01')
    // Focus is not selection.
    expect(grid.selected.value).toBeNull()
  })

  it('does not rebuild the month while focus moves inside it', () => {
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: null })
    const first = grid.weeks.value[0]![0]!.date
    grid.focused.value = day(2025, 3, 20)
    expect(grid.weeks.value[0]![0]!.date).toBe(first)
    expect(cells(grid).filter(cell => cell.isFocused).map(cell => cell.key)).toEqual(['2025-03-20'])

    grid.focused.value = day(2025, 3, 30)
    expect(grid.weeks.value[0]![0]!.date).not.toBe(first)
  })

  it('follows reactive options', () => {
    const calendar = ref<'gregory' | 'hijri'>('hijri')
    const locale = ref('ar-SA')
    const fixedWeeks = ref(false)
    const firstDayOfWeek = ref<Weekday | undefined>()
    const numberingSystem = ref<'arab' | 'latn' | undefined>()
    const hijriCalendar = ref<'islamic-umalqura' | 'islamic-civil'>()
    const grid = useCalendarGrid({ calendar, locale, fixedWeeks, firstDayOfWeek, numberingSystem, hijriCalendar, modelValue: null })
    expect(grid.title.value).toBe('رمضان ١٤٤٦ هـ')
    expect(grid.weeks.value).toHaveLength(5)

    fixedWeeks.value = true
    expect(grid.weeks.value).toHaveLength(6)

    numberingSystem.value = 'latn'
    expect(grid.title.value).toBe('رمضان 1446 هـ')
    expect(cells(grid).find(cell => cell.isFocused)!.label).toBe('الاثنين، 10 رمضان 1446 هـ')

    firstDayOfWeek.value = 6
    expect(grid.weekdayNames.value.map(name => name.day)).toEqual([6, 0, 1, 2, 3, 4, 5])
    expect(grid.weeks.value[0]![0]!.date.getDay()).toBe(6)

    // The civil calendar starts Ramadan 1446 one day earlier than Umm al-Qura.
    hijriCalendar.value = 'islamic-civil'
    expect(inMonth(grid)).toHaveLength(hijriMonthLength(1446, 9, { calendar: 'islamic-civil' }))
    expect(inMonth(grid)[0]!.date.getTime()).toBe(fromHijri(1446, 9, 1, { calendar: 'islamic-civil' }).getTime())
    expect(cells(grid).find(cell => cell.isFocused)!.hijri).toEqual(
      (({ year, month, day: d }) => ({ y: year, m: month, d }))(toHijri(day(2025, 3, 10), { calendar: 'islamic-civil' })!),
    )

    calendar.value = 'gregory'
    expect(grid.title.value).toBe('مارس 2025')
    expect(inMonth(grid)).toHaveLength(31)
    expect(cells(grid).find(cell => cell.isFocused)!.label).toBe('الاثنين، 10 مارس 2025')
    // The same day keeps the tab stop across calendars.
    expect(iso(grid.focused.value)).toBe('2025-03-10')

    locale.value = 'en-US'
    numberingSystem.value = undefined
    expect(grid.title.value).toBe('March 2025')
    expect(grid.gridAttrs.value.lang).toBe('en-US')
    expect(grid.gridAttrs.value['aria-label']).toBe('March 2025')
  })

  it('falls back to English names and a Monday week for a locale Intl rejects', () => {
    const grid = useCalendarGrid({ calendar: 'gregory', locale: 'not a locale', modelValue: null })
    expect(grid.title.value).toBe('March 2025')
    expect(grid.weekdayNames.value.map(name => name.short)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  })

  it.each(['islamic-umalqura', 'islamic-civil', 'islamic-tbla'] as const)('shows every %s month of two years with the first day and the length the hijri module reports', (hijriCalendar) => {
    const calendar = { calendar: hijriCalendar }
    const grid = useCalendarGrid({ calendar: 'hijri', hijriCalendar, locale: 'ar-SA', modelValue: fromHijri(1446, 1, 1, calendar) })
    for (const year of [1446, 1447]) {
      for (let month = 1; month <= 12; month += 1) {
        const length = hijriMonthLength(year, month, calendar)
        const days = inMonth(grid)
        expect(days, `${year}-${month}`).toHaveLength(length)
        expect(days[0]!.date.getTime()).toBe(fromHijri(year, month, 1, calendar).getTime())
        expect(days[0]!.hijri).toEqual({ y: year, m: month, d: 1 })
        expect(days[length - 1]!.hijri).toEqual({ y: year, m: month, d: length })
        grid.nextMonth()
      }
    }
    expect(toHijri(grid.focused.value, calendar)).toMatchObject({ year: 1448, month: 1, day: 1 })
  })

  it('reads the length of the last Umm al-Qura month, which has no Hijri day after it', () => {
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', fixedWeeks: true, modelValue: fromHijri(1600, 12, 1) })
    const length = hijriMonthLength(1600, 12)
    expect(grid.title.value).toBe('ذو الحجة ١٦٠٠ هـ')
    expect(inMonth(grid)).toHaveLength(length)
    expect(inMonth(grid)[length - 1]!.hijri).toEqual({ y: 1600, m: 12, d: length })
    const after = cells(grid).slice(cells(grid).indexOf(inMonth(grid)[length - 1]!) + 1)
    expect(after.length).toBeGreaterThan(0)
    expect(after.every(cell => cell.hijri === null)).toBe(true)
  })

  it('shows a Gregorian month where the Hijri calendar has no dates', () => {
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: day(1850, 1, 15) })
    expect(grid.title.value).toBe('يناير ١٨٥٠')
    expect(inMonth(grid)).toHaveLength(31)
    expect(cells(grid).every(cell => cell.hijri === null)).toBe(true)
    expect(cells(grid).find(cell => cell.isFocused)!.label).toBe('الثلاثاء، ١٥ يناير ١٨٥٠')

    grid.nextMonth()
    expect(grid.title.value).toBe('فبراير ١٨٥٠')
    expect(iso(grid.focused.value)).toBe('1850-02-15')

    // The first Umm al-Qura month is Hijri, and the days before it carry their Gregorian names.
    const start = fromHijri(1300, 1, 1)
    grid.focused.value = start
    expect(grid.title.value).toBe('محرم ١٣٠٠ هـ')
    expect(inMonth(grid)).toHaveLength(hijriMonthLength(1300, 1))
    for (const cell of cells(grid)) {
      expect(cell.hijri === null).toBe(cell.date < start)
      expect(cell.label.includes('هـ')).toBe(cell.date >= start)
    }
    grid.prevMonth()
    expect(toHijri(grid.focused.value)).toBeNull()
    expect(grid.title.value).not.toContain('هـ')
  })
})

describe('useCalendarGrid: today', () => {
  it('reads the clock again on a key press and on a selection, so today moves on after midnight', async () => {
    vi.setSystemTime(new Date(2025, 2, 10, 23, 59, 30))
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', modelValue: ref(null) })
    const { grid } = view
    expect(todays(grid)).toEqual(['2025-03-10'])
    expect(view.table.querySelector('[aria-current="date"]')!.getAttribute('data-date')).toBe('2025-03-10')

    // There is no timer: nothing changes until the grid is used.
    vi.setSystemTime(new Date(2025, 2, 11, 0, 0, 30))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(vi.getTimerCount()).toBe(0)
    expect(todays(grid)).toEqual(['2025-03-10'])

    tabInto(view)
    await view.press('ArrowDown')
    expect(todays(grid)).toEqual(['2025-03-11'])
    expect(view.table.querySelectorAll('[aria-current="date"]')).toHaveLength(1)
    expect(view.table.querySelector('[aria-current="date"]')!.getAttribute('data-date')).toBe('2025-03-11')
    // The tab stop is where the key put it, not on the new today.
    expect(view.stops()).toEqual(['2025-03-17'])

    vi.setSystemTime(new Date(2025, 2, 12, 8))
    expect(grid.select(day(2025, 3, 20))).toBe(true)
    expect(todays(grid)).toEqual(['2025-03-12'])
  })

  it('uses the today it is given instead of the clock', () => {
    const today = ref<string | undefined>('2025-03-20')
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', today, modelValue: null })
    expect(todays(grid)).toEqual(['2025-03-20'])
    expect(iso(grid.focused.value)).toBe('2025-03-20')

    today.value = '2025-03-21'
    expect(todays(grid)).toEqual(['2025-03-21'])
    // The tab stop stays where the visitor left it.
    expect(iso(grid.focused.value)).toBe('2025-03-20')

    today.value = undefined
    expect(todays(grid)).toEqual(['2025-03-10'])
  })

  it('reads the clock when the today it is given is not a date', () => {
    const grid = useCalendarGrid({ calendar: 'gregory', locale: 'en-US', today: 'whenever', modelValue: null })
    expect(iso(grid.focused.value)).toBe('2025-03-10')
    expect(todays(grid)).toEqual(['2025-03-10'])
  })
})

describe('useCalendarGrid: select', () => {
  it('writes local midnight to a writable model, calls onSelect and moves the tab stop', () => {
    const model = ref<Date | null>(null)
    const onSelect = vi.fn()
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: model, onSelect })

    expect(grid.select(new Date(2025, 2, 15, 18, 45))).toBe(true)
    expect(model.value!.getTime()).toBe(day(2025, 3, 15).getTime())
    expect(grid.selected.value!.getTime()).toBe(day(2025, 3, 15).getTime())
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0]![0].getTime()).toBe(day(2025, 3, 15).getTime())
    expect(cells(grid).filter(cell => cell.isSelected).map(cell => cell.key)).toEqual(['2025-03-15'])
    expect(cells(grid).filter(cell => cell.isFocused).map(cell => cell.key)).toEqual(['2025-03-15'])

    // A day of another month shows that month.
    expect(grid.select('2025-04-02')).toBe(true)
    expect(grid.title.value).toBe('شوال ١٤٤٦ هـ')
    expect(iso(model.value)).toBe('2025-04-02')
    expect(grid.select(day(2025, 4, 3).getTime())).toBe(true)
    expect(iso(model.value)).toBe('2025-04-03')
    expect(onSelect).toHaveBeenCalledTimes(3)
  })

  it('refuses what is not a date and what is outside min and max', () => {
    const model = ref<Date | null>(null)
    const onSelect = vi.fn()
    const grid = useCalendarGrid({
      calendar: 'gregory',
      locale: 'en-US',
      modelValue: model,
      min: day(2025, 3, 5),
      max: '2025-03-20',
      onSelect,
    })
    for (const value of [day(2025, 3, 4), day(2025, 3, 21), 'someday', Number.NaN, new Date(Number.NaN)]) {
      expect(grid.select(value)).toBe(false)
    }
    expect(model.value).toBeNull()
    expect(onSelect).not.toHaveBeenCalled()
    expect(iso(grid.focused.value)).toBe('2025-03-10')

    expect(grid.select(day(2025, 3, 5))).toBe(true)
    expect(grid.select(new Date(2025, 2, 20, 23, 59))).toBe(true)
    expect(iso(model.value)).toBe('2025-03-20')
  })

  it('only reports the choice when the model cannot be written', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const source = ref<Date | null>(day(2025, 3, 12))
    for (const modelValue of [() => source.value, readonly(source), computed(() => source.value)]) {
      const onSelect = vi.fn()
      const grid = useCalendarGrid({ calendar: 'gregory', locale: 'en-US', modelValue, onSelect })
      expect(grid.select(day(2025, 3, 18))).toBe(true)
      expect(iso(source.value)).toBe('2025-03-12')
      expect(iso(grid.selected.value)).toBe('2025-03-12')
      expect(iso(onSelect.mock.calls[0]![0])).toBe('2025-03-18')
      // The tab stop still follows the choice, and the parent decides what is selected.
      expect(iso(grid.focused.value)).toBe('2025-03-18')
    }
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()

    // A writable computed is a model like any other.
    const stored = ref<Date | null>(null)
    const model = computed({ get: () => stored.value, set: (value) => { stored.value = value } })
    useCalendarGrid({ calendar: 'gregory', locale: 'en-US', modelValue: model }).select(day(2025, 3, 18))
    expect(iso(stored.value)).toBe('2025-03-18')
  })
})

describe('useCalendarGrid: a read-only getter model', () => {
  it('only calls onSelect: the getter is read, never written, and the parent decides', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const parent = ref<Date | null>(day(2025, 3, 12))
    const before = parent.value
    const read = vi.fn(() => parent.value)
    const onSelect = vi.fn()
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', max: '2025-03-20', modelValue: read, onSelect })

    expect(grid.select(new Date(2025, 2, 18, 9, 30))).toBe(true)
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0]).toHaveLength(1)
    expect(onSelect.mock.calls[0]![0]).toBeInstanceOf(Date)
    expect(onSelect.mock.calls[0]![0].getTime()).toBe(day(2025, 3, 18).getTime())

    // Nothing was written: the parent's value is the same object and the selection has not moved.
    expect(parent.value).toBe(before)
    expect(iso(grid.selected.value)).toBe('2025-03-12')
    expect(cells(grid).filter(cell => cell.isSelected).map(cell => cell.key)).toEqual(['2025-03-12'])
    expect(cells(grid).filter(cell => cell.attrs['aria-selected'] === 'true').map(cell => cell.key)).toEqual(['2025-03-12'])
    // The tab stop is the grid's own state and follows the choice.
    expect(iso(grid.focused.value)).toBe('2025-03-18')
    expect(read).toHaveBeenCalled()

    // A refused day reports nothing.
    expect(grid.select(day(2025, 3, 21))).toBe(false)
    expect(grid.select('someday')).toBe(false)
    expect(onSelect).toHaveBeenCalledTimes(1)

    // The parent accepts the choice, and the grid shows it.
    parent.value = onSelect.mock.calls[0]![0]
    expect(iso(grid.selected.value)).toBe('2025-03-18')
    expect(cells(grid).filter(cell => cell.isSelected).map(cell => cell.key)).toEqual(['2025-03-18'])
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('reports Enter and a click the same way', async () => {
    const parent = ref<string | null>(null)
    const onSelect = vi.fn()
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: () => parent.value, onSelect })
    tabInto(view)
    await view.press('ArrowDown')
    expect((await view.press('Enter')).defaultPrevented).toBe(true)
    expect(onSelect.mock.calls.map(call => iso(call[0]))).toEqual(['2025-03-17'])

    view.table.querySelector<HTMLElement>('td[data-date="2025-03-19"]')!.click()
    await nextTick()
    expect(onSelect.mock.calls.map(call => iso(call[0]))).toEqual(['2025-03-17', '2025-03-19'])
    expect(parent.value).toBeNull()
    expect(view.table.querySelector('td[aria-selected="true"]')).toBeNull()

    parent.value = '2025-03-19'
    await nextTick()
    expect(view.table.querySelector('td[aria-selected="true"]')!.getAttribute('data-date')).toBe('2025-03-19')
  })
})

describe('useCalendarGrid: min and max', () => {
  it('disables the days outside the range and keeps the tab stop inside it', () => {
    const min = ref<Date | null>(day(2025, 3, 12))
    const max = ref<Date | string | null>('2025-03-20')
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', min, max, modelValue: null })

    // Today is before the range: the tab stop is on its first day.
    expect(iso(grid.focused.value)).toBe('2025-03-12')
    expect(cells(grid).filter(cell => cell.attrs.tabindex === 0).map(cell => cell.key)).toEqual(['2025-03-12'])
    for (const cell of cells(grid)) {
      const outside = cell.date < day(2025, 3, 12) || cell.date > day(2025, 3, 20)
      expect(cell.isDisabled).toBe(outside)
      expect(cell.attrs['aria-disabled']).toBe(outside ? 'true' : undefined)
      expect(cell.attrs['aria-selected']).toBe(outside ? undefined : 'false')
    }

    // The range ends in this month, so there is no next month to show.
    grid.nextMonth()
    expect(iso(grid.focused.value)).toBe('2025-03-20')
    expect(grid.title.value).toBe('رمضان ١٤٤٦ هـ')
    grid.prevMonth()
    expect(iso(grid.focused.value)).toBe('2025-03-12')

    // A key never leaves the range, so widening it afterwards moves nothing.
    min.value = null
    expect(iso(grid.focused.value)).toBe('2025-03-12')
    expect(cells(grid).some(cell => cell.isDisabled && cell.date < day(2025, 3, 12))).toBe(false)
    // Narrowing it brings the tab stop back inside.
    max.value = day(2025, 3, 3)
    expect(iso(grid.focused.value)).toBe('2025-03-03')
    expect(cells(grid).filter(cell => cell.attrs.tabindex === 0).map(cell => cell.key)).toEqual(['2025-03-03'])
  })

  it('returns to the day it opened on when the range that held it back is lifted', () => {
    const min = ref<Date | null>(day(2025, 3, 12))
    const grid = useCalendarGrid({ calendar: 'hijri', locale: 'ar-SA', min, modelValue: null })
    expect(iso(grid.focused.value)).toBe('2025-03-12')
    min.value = null
    expect(iso(grid.focused.value)).toBe('2025-03-10')
  })

  it('still marks a selected day outside the range as selected', () => {
    const grid = useCalendarGrid({ calendar: 'gregory', locale: 'en-US', modelValue: day(2025, 3, 2), min: day(2025, 3, 5) })
    const selected = cells(grid).find(cell => cell.isSelected)!
    expect(selected.attrs).toMatchObject({ tabindex: -1, 'aria-selected': 'true', 'aria-disabled': 'true' })
    expect(iso(grid.focused.value)).toBe('2025-03-05')
  })
})

describe('useCalendarGrid: keyboard', () => {
  it('renders a grid table with one tab stop', () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', modelValue: ref(null) })
    const { table } = view
    expect(table.getAttribute('role')).toBe('grid')
    expect(table.getAttribute('dir')).toBe('rtl')
    expect(table.getAttribute('lang')).toBe('ar-SA')
    expect(table.getAttribute('aria-label')).toBe('رمضان ١٤٤٦ هـ')
    expect(table.querySelectorAll('th[scope="col"]')).toHaveLength(7)
    expect(table.querySelector('th')!.getAttribute('abbr')).toBe('الأحد')
    expect(table.querySelectorAll('tbody tr')).toHaveLength(5)
    expect(table.querySelectorAll('td')).toHaveLength(35)
    expect(table.querySelectorAll('td[tabindex="-1"]')).toHaveLength(34)
    expect(view.stops()).toEqual(['2025-03-10'])
    expect(table.querySelectorAll('td[aria-selected="false"]')).toHaveLength(35)
    expect(table.querySelector('td[aria-disabled]')).toBeNull()
  })

  it('moves DOM focus and the tab stop with every key in RTL', async () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', modelValue: ref(null) })
    tabInto(view)
    expect(view.active()).toBe('2025-03-10')

    const steps: [string, KeyboardEventInit, string][] = [
      ['ArrowLeft', {}, '2025-03-11'], // the next day is to the left
      ['ArrowRight', {}, '2025-03-10'],
      ['ArrowRight', {}, '2025-03-09'],
      ['ArrowDown', {}, '2025-03-16'],
      ['ArrowUp', {}, '2025-03-09'],
      ['End', {}, '2025-03-15'], // Saudi weeks run from Sunday to Saturday
      ['Home', {}, '2025-03-09'],
      ['ArrowRight', {}, '2025-03-08'],
      ['PageDown', {}, '2025-04-06'], // 8 Ramadan to 8 Shawwal 1446
      ['PageUp', {}, '2025-03-08'],
      ['PageDown', { shiftKey: true }, iso(fromHijri(1447, 9, 8))!],
      ['PageUp', { shiftKey: true }, '2025-03-08'],
    ]
    for (const [key, modifiers, expected] of steps) {
      const event = await view.press(key, modifiers)
      expect(event.defaultPrevented).toBe(true)
      expect([key, view.active()]).toEqual([key, expected])
      expect(view.stops()).toEqual([expected])
      expect(iso(view.grid.focused.value)).toBe(expected)
    }
    // Moving focus selects nothing.
    expect(view.grid.selected.value).toBeNull()
  })

  it('moves the other way with Left and Right in LTR', async () => {
    const view = mountGrid({ calendar: 'gregory', locale: 'en-US', dir: 'ltr', modelValue: ref(null) })
    tabInto(view)
    await view.press('ArrowRight')
    expect(view.active()).toBe('2025-03-11')
    await view.press('ArrowLeft')
    await view.press('ArrowLeft')
    expect(view.active()).toBe('2025-03-09')
    await view.press('End')
    expect(view.active()).toBe('2025-03-15')
    await view.press('PageDown')
    expect(view.active()).toBe('2025-04-15')
    expect(view.table.getAttribute('aria-label')).toBe('April 2025')
  })

  it('changes month when an arrow leaves the visible one, and keeps focus on the day', async () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', modelValue: ref(fromHijri(1446, 9, 29)) })
    tabInto(view)
    expect(view.table.querySelector('caption')!.textContent).toContain('رمضان ١٤٤٦ هـ')

    // 29 Ramadan is the last day: Left goes to 1 Shawwal.
    await view.press('ArrowLeft')
    expect(view.active()).toBe(iso(fromHijri(1446, 10, 1)))
    expect(view.table.querySelector('caption')!.textContent).toContain('شوال ١٤٤٦ هـ')
    expect(view.table.getAttribute('aria-label')).toBe('شوال ١٤٤٦ هـ')
    expect(view.stops()).toEqual([iso(fromHijri(1446, 10, 1))])
    expect(document.activeElement!.textContent).toBe('1')

    await view.press('ArrowRight')
    expect(view.active()).toBe(iso(fromHijri(1446, 9, 29)))
    expect(view.table.getAttribute('aria-label')).toBe('رمضان ١٤٤٦ هـ')

    // The 30th of Shawwal goes to the 29th of Dhu al-Qadah, a month of 29 days.
    view.grid.focused.value = fromHijri(1446, 10, 30)
    await nextTick()
    tabInto(view)
    await view.press('PageDown')
    expect(view.active()).toBe(iso(fromHijri(1446, 11, 29)))
    expect(view.table.querySelectorAll('td')).toHaveLength(view.grid.weeks.value.length * 7)
  })

  it('selects the focused day with Enter and with Space', async () => {
    const model = ref<Date | null>(null)
    const onSelect = vi.fn()
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', modelValue: model, onSelect })
    tabInto(view)

    await view.press('ArrowLeft')
    const enter = await view.press('Enter')
    expect(enter.defaultPrevented).toBe(true)
    expect(iso(model.value)).toBe('2025-03-11')
    expect(view.table.querySelector('td[aria-selected="true"]')!.getAttribute('data-date')).toBe('2025-03-11')
    expect(view.active()).toBe('2025-03-11')

    await view.press('ArrowDown')
    const space = await view.press(' ')
    expect(space.defaultPrevented).toBe(true)
    expect(iso(model.value)).toBe('2025-03-18')
    expect(view.table.querySelectorAll('td[aria-selected="true"]')).toHaveLength(1)
    expect(onSelect).toHaveBeenCalledTimes(2)

    // With a modifier the key is not a selection.
    await view.press('ArrowDown')
    for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) {
      expect((await view.press('Enter', modifiers)).defaultPrevented).toBe(false)
    }
    expect(iso(model.value)).toBe('2025-03-18')
  })

  it('leaves Enter and Space to a button inside the table', async () => {
    const model = ref<Date | null>(null)
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', modelValue: model })
    view.table.querySelector<HTMLElement>('button.next')!.focus()
    for (const key of ['Enter', ' ']) {
      expect((await view.press(key)).defaultPrevented).toBe(false)
    }
    expect(model.value).toBeNull()

    view.table.querySelector<HTMLElement>('button.next')!.click()
    await nextTick()
    expect(view.table.getAttribute('aria-label')).toBe('شوال ١٤٤٦ هـ')
    // A button is not a cell, so focus stays on it.
    expect(document.activeElement).toBe(view.table.querySelector('button.next'))
  })

  it('ignores keys it does not handle, modified keys and handled events', async () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', modelValue: ref(null) })
    tabInto(view)
    for (const key of ['Tab', 'Escape', 'a', 'F5']) {
      expect((await view.press(key)).defaultPrevented).toBe(false)
    }
    for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
      expect((await view.press('ArrowLeft', modifiers)).defaultPrevented).toBe(false)
    }
    expect((await view.press('Home', { shiftKey: true })).defaultPrevented).toBe(false)
    expect(view.active()).toBe('2025-03-10')

    // A handler before the grid's took the key.
    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })
    event.preventDefault()
    document.activeElement!.dispatchEvent(event)
    await nextTick()
    expect(view.active()).toBe('2025-03-10')
    expect(view.stops()).toEqual(['2025-03-10'])
  })

  it('stops at min and max', async () => {
    const view = mountGrid({
      calendar: 'hijri',
      locale: 'ar-SA',
      dir: 'rtl',
      min: day(2025, 3, 9),
      max: day(2025, 3, 12),
      modelValue: ref(null),
    })
    tabInto(view)
    const trail: (string | null)[] = []
    for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'PageDown', 'End', 'Home', 'ArrowRight', 'ArrowUp', 'PageUp']) {
      const event = await view.press(key)
      expect(event.defaultPrevented).toBe(true)
      trail.push(view.active())
    }
    expect(trail).toEqual([
      '2025-03-11', '2025-03-12', '2025-03-12', '2025-03-12', '2025-03-12',
      '2025-03-12', '2025-03-09', '2025-03-09', '2025-03-09', '2025-03-09',
    ])
    expect(view.table.querySelectorAll('td[aria-disabled="true"]')).toHaveLength(31)
    expect(view.table.getAttribute('aria-label')).toBe('رمضان ١٤٤٦ هـ')
  })

  it('follows a click on a day of the neighbouring month', async () => {
    const model = ref<Date | null>(null)
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', fixedWeeks: true, modelValue: model })
    // 2 Shawwal, in the sixth week of the Ramadan grid.
    const cell = view.table.querySelector<HTMLElement>('td[data-date="2025-03-31"]')!
    expect(cell.textContent).toBe('2')
    cell.focus()
    cell.click()
    await nextTick()
    await nextTick()

    expect(iso(model.value)).toBe('2025-03-31')
    expect(view.table.getAttribute('aria-label')).toBe('شوال ١٤٤٦ هـ')
    expect(view.active()).toBe('2025-03-31')
    expect(view.stops()).toEqual(['2025-03-31'])
    expect(document.activeElement!.getAttribute('aria-selected')).toBe('true')
  })

  it('keeps DOM focus on the focused day when nextMonth() and prevMonth() replace the cells', async () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: ref(null) })
    tabInto(view)
    expect(view.active()).toBe('2025-03-10')

    // 10 Ramadan to 10 Shawwal: every cell of the table is replaced.
    view.grid.nextMonth()
    await nextTick()
    await nextTick()
    expect(view.table.getAttribute('aria-label')).toBe('شوال ١٤٤٦ هـ')
    expect(view.active()).toBe(iso(fromHijri(1446, 10, 10)))
    expect(view.table.contains(document.activeElement)).toBe(true)
    expect(view.stops()).toEqual([iso(fromHijri(1446, 10, 10))])

    view.grid.prevMonth()
    view.grid.prevMonth()
    await nextTick()
    await nextTick()
    expect(view.table.getAttribute('aria-label')).toBe('شعبان ١٤٤٦ هـ')
    expect(view.active()).toBe(iso(fromHijri(1446, 8, 10)))
    expect(view.stops()).toEqual([iso(fromHijri(1446, 8, 10))])

    // The keys carry on from the day the month buttons left.
    await view.press('ArrowLeft')
    expect(view.active()).toBe(iso(fromHijri(1446, 8, 11)))
  })

  it('leaves focus on the button that called nextMonth(), with the tab stop on the new day', async () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: ref(null) })
    const button = view.table.querySelector<HTMLElement>('button.next')!
    button.focus()
    button.click()
    await nextTick()
    await nextTick()
    expect(view.table.getAttribute('aria-label')).toBe('شوال ١٤٤٦ هـ')
    expect(document.activeElement).toBe(button)
    expect(view.stops()).toEqual([iso(fromHijri(1446, 10, 10))])
  })

  it('moves DOM focus with select() when the focused day had it', async () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: ref(null) })
    tabInto(view)
    view.grid.select(day(2025, 3, 20))
    await nextTick()
    await nextTick()
    expect(view.active()).toBe('2025-03-20')
    expect(view.stops()).toEqual(['2025-03-20'])
  })

  it('does not take focus from another grid', async () => {
    const first = mountGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: ref(day(2025, 3, 12)) })
    const second = mountGrid({ calendar: 'hijri', locale: 'ar-SA', fixedWeeks: true, modelValue: ref(day(2025, 4, 2)) })
    tabInto(first)
    second.grid.prevMonth()
    second.grid.select(day(2025, 3, 20))
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(first.table.querySelector('td[data-date="2025-03-12"]'))
    expect(second.stops()).toEqual(['2025-03-20'])
  })

  it('does not take focus when select() is called while focus is elsewhere', async () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', dir: 'rtl', modelValue: ref(null) })
    const outside = document.createElement('input')
    document.body.append(outside)
    outside.focus()
    view.grid.select(day(2025, 3, 20))
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(outside)
    expect(view.stops()).toEqual(['2025-03-20'])
    outside.remove()
  })
})

describe('useCalendarGrid: direction scope', () => {
  it('takes the locale, direction and digits of createRtl()', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar', numberingSystem: 'latn' })
    const view = mountGrid({ calendar: 'hijri', country: 'SA', modelValue: ref(null) }, [rtl])
    expect(view.table.getAttribute('dir')).toBe('rtl')
    expect(view.table.getAttribute('lang')).toBe('ar')
    expect(view.table.getAttribute('aria-label')).toBe('رمضان 1446 هـ')
    expect(view.grid.weeks.value[0]![0]!.label).toBe('الأحد، 24 شعبان 1446 هـ')

    tabInto(view)
    await view.press('ArrowLeft')
    expect(view.active()).toBe('2025-03-11')

    // The store flips: the same key now goes back.
    rtl.setLocale('en')
    await nextTick()
    expect(view.table.getAttribute('dir')).toBe('ltr')
    expect(view.table.getAttribute('aria-label')).toBe('Ramadan 1446 AH')
    await view.press('ArrowLeft')
    expect(view.active()).toBe('2025-03-10')
    rtl.dispose()
  })

  it('prefers the nearest RtlProvider and resolves a per-locale digit map', async () => {
    const rtl = createRtl({
      locales: { en: 'ltr', ar: 'rtl', 'ar-EG': 'rtl' },
      defaultLocale: 'en',
      numberingSystem: { ar: 'arab', en: 'latn' },
    })
    const view = mountGrid({ calendar: 'hijri', modelValue: ref(null) }, [rtl], { locale: 'ar-EG', tag: 'div' })
    expect(view.table.getAttribute('dir')).toBe('rtl')
    expect(view.table.getAttribute('lang')).toBe('ar-EG')
    // `ar-EG` has no entry of its own and takes the one for `ar`.
    expect(view.table.getAttribute('aria-label')).toBe('رمضان ١٤٤٦ هـ')
    // Egyptian weeks start on Saturday.
    expect(view.grid.weekdayNames.value[0]!.day).toBe(6)

    tabInto(view)
    await view.press('ArrowLeft')
    expect(view.active()).toBe('2025-03-11')
    rtl.dispose()
  })

  it('lets the options override the scope', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const view = mountGrid({
      calendar: 'gregory',
      locale: 'en-US',
      dir: 'ltr',
      numberingSystem: 'arab',
      modelValue: ref(null),
    }, [rtl])
    expect(view.table.getAttribute('dir')).toBe('ltr')
    expect(view.table.getAttribute('lang')).toBe('en-US')
    expect(view.table.getAttribute('aria-label')).toBe('March ٢٠٢٥')
    tabInto(view)
    await view.press('ArrowRight')
    expect(view.active()).toBe('2025-03-11')
    rtl.dispose()
  })

  it('reads the direction the table is rendered in only when no option, scope or locale says', async () => {
    const view = mountGrid({ calendar: 'gregory', modelValue: ref(null) })
    expect(view.table.hasAttribute('dir')).toBe(false)
    expect(view.table.getAttribute('lang')).toBe('en')
    expect(view.grid.gridAttrs.value.dir).toBeUndefined()

    const direction = vi.spyOn(window, 'getComputedStyle')
    direction.mockReturnValue({ direction: 'rtl' } as CSSStyleDeclaration)
    tabInto(view)
    await view.press('ArrowLeft')
    expect(direction).toHaveBeenCalledWith(view.table)
    expect(view.active()).toBe('2025-03-11')

    direction.mockReturnValue({ direction: 'ltr' } as CSSStyleDeclaration)
    await view.press('ArrowLeft')
    expect(view.active()).toBe('2025-03-10')
    direction.mockRestore()
  })

  it('works outside a component, in English with Monday weeks', () => {
    const grid = useCalendarGrid({ calendar: 'gregory', modelValue: null })
    expect(grid.title.value).toBe('March 2025')
    expect(grid.gridAttrs.value).toEqual({ role: 'grid', dir: undefined, lang: 'en', 'aria-label': 'March 2025' })
    expect(grid.weekdayNames.value[0]!.long).toBe('Monday')
    grid.nextMonth()
    expect(grid.title.value).toBe('April 2025')
    grid.prevMonth()
    grid.prevMonth()
    expect(grid.title.value).toBe('February 2025')
    expect(iso(grid.focused.value)).toBe('2025-02-10')
  })
})

describe('useCalendarGrid: direction from the locale', () => {
  /** A key press with no DOM behind it: no target and no grid element to measure. */
  const keydown = (key: string): KeyboardEvent & { preventDefault: ReturnType<typeof vi.fn> } =>
    ({ key, defaultPrevented: false, preventDefault: vi.fn(), currentTarget: null, target: null }) as never

  /** Replace members of `Intl.Locale.prototype`, as an engine with other text info would have them. */
  function engine(members: Record<string, unknown>): void {
    const prototype = Intl.Locale.prototype as unknown as Record<string, unknown>
    for (const [name, value] of Object.entries(members)) {
      const original = Object.getOwnPropertyDescriptor(prototype, name)
      Object.defineProperty(prototype, name, { configurable: true, writable: true, value })
      restore.push(() => {
        if (original) Object.defineProperty(prototype, name, original)
        else delete prototype[name]
      })
    }
  }
  const restore: (() => void)[] = []
  afterEach(() => {
    for (const undo of restore.splice(0)) undo()
  })

  /** ArrowLeft from Monday 10 March: Tuesday in a right-to-left grid, Sunday in a left-to-right one. */
  function expectDirection(options: Partial<UseCalendarGridOptions>, expected: 'rtl' | 'ltr'): void {
    const measured = vi.spyOn(window, 'getComputedStyle')
    const grid = useCalendarGrid({ calendar: 'gregory', modelValue: null, ...options })
    expect(grid.gridAttrs.value.dir).toBe(expected)

    const left = keydown('ArrowLeft')
    grid.onKeydown(left)
    expect(left.preventDefault).toHaveBeenCalledTimes(1)
    expect(iso(grid.focused.value)).toBe(expected === 'rtl' ? '2025-03-11' : '2025-03-09')
    grid.onKeydown(keydown('ArrowRight'))
    grid.onKeydown(keydown('ArrowRight'))
    expect(iso(grid.focused.value)).toBe(expected === 'rtl' ? '2025-03-09' : '2025-03-11')

    // The locale answered: nothing was measured.
    expect(measured).not.toHaveBeenCalled()
    measured.mockRestore()
  }

  const TAGS: [string, 'rtl' | 'ltr'][] = [
    ['ar-SA', 'rtl'],
    ['fa', 'rtl'],
    ['he', 'rtl'],
    ['en', 'ltr'],
    ['ar', 'rtl'],
    ['ar_EG', 'rtl'],
    ['ur-PK', 'rtl'],
    ['ckb', 'rtl'],
    ['dv', 'rtl'],
    ['az-Arab', 'rtl'],
    ['ar-Latn', 'ltr'],
    ['en-US', 'ltr'],
    ['fr-MA', 'ltr'],
    ['tr', 'ltr'],
  ]

  it.each(TAGS)('makes a %s grid %s with no scope and no DOM', (locale, expected) => {
    expectDirection({ locale }, expected)
  })

  it.each(TAGS)('makes a %s grid %s in an engine without text info, from the script', (locale, expected) => {
    engine({ getTextInfo: undefined, textInfo: undefined })
    expect((new Intl.Locale('ar') as unknown as Record<string, unknown>).textInfo).toBeUndefined()
    expectDirection({ locale }, expected)
  })

  it.each(TAGS)('makes a %s grid %s in an engine that knows no likely script, from the language', (locale, expected) => {
    engine({ getTextInfo: undefined, textInfo: undefined, maximize(this: Intl.Locale) { return this } })
    expect(new Intl.Locale('ar').maximize().script).toBeUndefined()
    expectDirection({ locale }, expected)
  })

  it('asks getTextInfo() first and the older textInfo second', () => {
    // Neither Klingon nor its script is in the list, so only text info can call it right-to-left.
    expectDirection({ locale: 'tlh' }, 'ltr')

    engine({ getTextInfo: undefined, textInfo: { direction: 'rtl' } })
    expectDirection({ locale: 'tlh' }, 'rtl')

    engine({ getTextInfo: () => ({ direction: 'ltr' }), textInfo: { direction: 'rtl' } })
    expectDirection({ locale: 'tlh' }, 'ltr')
    engine({ getTextInfo: () => ({ direction: 'rtl' }), textInfo: { direction: 'ltr' } })
    expectDirection({ locale: 'tlh' }, 'rtl')

    // Text info without a direction, or one that is wrong about an Arabic-script locale, leaves the script to answer.
    engine({ getTextInfo: () => ({}) })
    expectDirection({ locale: 'ar-SA' }, 'rtl')
    engine({ getTextInfo: () => ({ direction: 'ltr' }) })
    expectDirection({ locale: 'az-Arab' }, 'rtl')
    expectDirection({ locale: 'en' }, 'ltr')
  })

  it('agrees with directionOfLocale() for every right-to-left language the kit lists', () => {
    const tags = [...RTL_LANGUAGES, 'ku-Arab', 'pa-Arab', 'ff-Adlm', 'ku', 'pa', 'az', 'en', 'de', 'ja', 'zh-Hant', 'sd-Deva', 'ur-Latn', 'he-Latn']
    const inferred = tags.map(locale => [locale, useCalendarGrid({ calendar: 'gregory', locale, modelValue: null }).gridAttrs.value.dir])
    expect(inferred).toEqual(tags.map(locale => [locale, directionOfLocale(locale)]))
    expect(inferred.filter(([, direction]) => direction === 'rtl')).toHaveLength(RTL_LANGUAGES.size + 3)
  })

  it('lets an explicit dir override the locale, either way', () => {
    expectDirection({ locale: 'ar-SA', dir: 'ltr' }, 'ltr')
    expectDirection({ locale: 'en', dir: 'rtl' }, 'rtl')
    expectDirection({ dir: 'rtl' }, 'rtl')
    expectDirection({ locale: 'not a locale', dir: 'rtl' }, 'rtl')
  })

  it('follows a dir and a locale that change', () => {
    const dir = ref<'rtl' | 'ltr' | undefined>('ltr')
    const locale = ref<string | undefined>('ar-SA')
    const grid = useCalendarGrid({ calendar: 'gregory', locale, dir, modelValue: null })
    expect(grid.gridAttrs.value.dir).toBe('ltr')
    grid.onKeydown(keydown('ArrowLeft'))
    expect(iso(grid.focused.value)).toBe('2025-03-09')

    // Without the override the Arabic locale decides.
    dir.value = undefined
    expect(grid.gridAttrs.value.dir).toBe('rtl')
    grid.onKeydown(keydown('ArrowLeft'))
    expect(iso(grid.focused.value)).toBe('2025-03-10')

    locale.value = 'en-GB'
    expect(grid.gridAttrs.value).toMatchObject({ dir: 'ltr', lang: 'en-GB' })
    grid.onKeydown(keydown('ArrowLeft'))
    expect(iso(grid.focused.value)).toBe('2025-03-09')

    // No locale either: nothing is known, and the attribute is left to the page.
    locale.value = undefined
    expect(grid.gridAttrs.value).toMatchObject({ dir: undefined, lang: 'en' })
  })

  it('moves left to right when nothing says and there is no element to measure', () => {
    const measured = vi.spyOn(window, 'getComputedStyle')
    const grid = useCalendarGrid({ calendar: 'gregory', modelValue: null })
    expect(grid.gridAttrs.value.dir).toBeUndefined()
    grid.onKeydown(keydown('ArrowLeft'))
    expect(iso(grid.focused.value)).toBe('2025-03-09')
    expect(measured).not.toHaveBeenCalled()
    measured.mockRestore()
  })

  it('measures the element the handler is on when it is not a table', async () => {
    let grid!: UseCalendarGridReturn
    const wrapper = mount(defineComponent({
      setup() {
        grid = useCalendarGrid({ calendar: 'gregory', modelValue: null })
        // Plain blocks instead of a table, and no `gridAttrs`: the handler's own element is the grid.
        return () => h('div', { class: 'days', onKeydown: grid.onKeydown }, grid.weeks.value.flat().map(cell =>
          h('span', { ...cell.attrs, key: cell.key }, String(cell.gregorian.d))))
      },
    }), { attachTo: document.body })
    mounted.push(wrapper)
    const days = wrapper.element as HTMLElement
    const measured = vi.spyOn(window, 'getComputedStyle')
    measured.mockReturnValue({ direction: 'rtl' } as CSSStyleDeclaration)

    days.querySelector<HTMLElement>('[tabindex="0"]')!.focus()
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
    await nextTick()
    await nextTick()
    expect(measured).toHaveBeenCalledWith(days)
    expect(document.activeElement!.getAttribute('data-date')).toBe('2025-03-11')
    expect(document.activeElement!.parentElement).toBe(days)
    measured.mockRestore()
  })

  it('treats a locale Intl rejects as English', () => {
    expectDirection({ locale: 'not a locale' }, 'ltr')
    expect(useCalendarGrid({ calendar: 'gregory', locale: 'not a locale', modelValue: null }).gridAttrs.value.lang).toBe('en')
  })

  it('renders dir="rtl" on the table and ignores the direction of the page', async () => {
    const view = mountGrid({ calendar: 'hijri', locale: 'ar-SA', modelValue: ref(null) })
    expect(view.table.getAttribute('dir')).toBe('rtl')
    expect(view.table.getAttribute('lang')).toBe('ar-SA')

    // A page that renders left to right does not turn the Arabic grid around.
    const measured = vi.spyOn(window, 'getComputedStyle')
    measured.mockReturnValue({ direction: 'ltr' } as CSSStyleDeclaration)
    tabInto(view)
    await view.press('ArrowLeft')
    expect(view.active()).toBe('2025-03-11')
    expect(measured).not.toHaveBeenCalled()
    measured.mockRestore()
  })

  it('leaves the direction to the scope when there is one', async () => {
    const rtl = createRtl({ locales: { en: 'ltr', ar: 'rtl' }, defaultLocale: 'ar' })
    const view = mountGrid({ calendar: 'gregory', locale: 'en-US', modelValue: ref(null) }, [rtl])
    // English names inside an Arabic page: the scope's direction is the one the table is laid out in.
    expect(view.table.getAttribute('lang')).toBe('en-US')
    expect(view.table.getAttribute('dir')).toBe('rtl')
    tabInto(view)
    await view.press('ArrowLeft')
    expect(view.active()).toBe('2025-03-11')
    rtl.dispose()
  })
})
