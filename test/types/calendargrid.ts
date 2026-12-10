import type {
  CalendarCell,
  CalendarCellAttrs,
  CalendarDateParts,
  CalendarGridAttrs,
  CalendarGridCell,
  CalendarGridKey,
  CalendarWeekdayName,
  MonthGridOptions,
  MoveFocusOptions,
  UseCalendarGridOptions,
  UseCalendarGridReturn,
} from 'vue-rtl-kit'
import { buildMonthGrid, moveFocus, useCalendarGrid } from 'vue-rtl-kit'
import type { ComputedRef, WritableComputedRef } from 'vue'
import { ref } from 'vue'

export const gridOptions: MonthGridOptions = { year: 1446, month: 9, calendar: 'hijri', country: 'SA', fixedWeeks: true }
export const weeks: CalendarCell[][] = buildMonthGrid(gridOptions)
export const gregorian: CalendarCell[][] = buildMonthGrid({
  year: 2025,
  month: 2,
  calendar: 'gregory',
  hijriCalendar: 'islamic-civil',
  firstDayOfWeek: 6,
  weekend: [5, 6],
  today: '2025-02-10',
})
export const first: CalendarCell = weeks[0]![0]!
export const date: Date = first.date
export const flags: boolean[] = [first.inMonth, first.isToday, first.isWeekend]
export const parts: CalendarDateParts = first.gregorian
export const hijri: CalendarDateParts | null = first.hijri
export const hijriDay: number | undefined = first.hijri?.d

export const moveOptions: MoveFocusOptions = { dir: 'rtl', calendar: 'hijri', min: new Date(2025, 2, 1), max: '2025-03-29' }
// A key the function knows always moves; any other string, or an event, may not.
export const moved: Date = moveFocus(date, 'ArrowLeft', moveOptions)
export const year: Date = moveFocus(date, 'Shift+PageDown' satisfies CalendarGridKey, moveOptions)
export const maybe: Date | null = moveFocus(date, 'Enter' as string, moveOptions)
export const fromEvent: Date | null = moveFocus(date, { key: 'PageUp', shiftKey: true }, moveOptions)
export function onKey(event: KeyboardEvent): Date | null {
  return moveFocus(date, event, { dir: 'ltr', calendar: 'gregory', country: 'ar-EG' })
}

const model = ref<Date | null>(null)
export const composableOptions: UseCalendarGridOptions = {
  calendar: () => 'hijri',
  locale: 'ar-SA',
  country: ref('SA'),
  min: new Date(2025, 0, 1),
  max: () => '2025-12-31',
  modelValue: model,
  onSelect: (selected: Date) => selected.getTime(),
}
export const grid: UseCalendarGridReturn = useCalendarGrid(composableOptions)
export const cells: ComputedRef<CalendarGridCell[][]> = grid.weeks
export const title: ComputedRef<string> = grid.title
export const names: ComputedRef<CalendarWeekdayName[]> = grid.weekdayNames
export const focused: WritableComputedRef<Date> = grid.focused
export const selected: ComputedRef<Date | null> = grid.selected
export const tableAttrs: CalendarGridAttrs = grid.gridAttrs.value
export const role: 'grid' = tableAttrs.role
export const cellAttrs: CalendarCellAttrs = grid.weeks.value[0]![0]!.attrs
export const tabindex: 0 | -1 = cellAttrs.tabindex
export const accepted: boolean = grid.select(new Date())
export const handler: (event: KeyboardEvent) => void = grid.onKeydown
grid.nextMonth()
grid.prevMonth()
grid.focused.value = new Date(2025, 2, 1)

// A getter or a plain value is a read-only model.
useCalendarGrid({ calendar: 'gregory', modelValue: () => model.value })
useCalendarGrid({ calendar: 'gregory', modelValue: '2025-03-10' })
useCalendarGrid({ calendar: 'gregory', modelValue: ref<Date | null | undefined>() })

// @ts-expect-error The calendar is 'gregory' or 'hijri'.
buildMonthGrid({ year: 2025, month: 1, calendar: 'persian' })
// @ts-expect-error The year, the month and the calendar are required.
buildMonthGrid({ year: 2025, calendar: 'gregory' })
// @ts-expect-error A weekday is 0 through 6.
buildMonthGrid({ year: 2025, month: 1, calendar: 'gregory', firstDayOfWeek: 7 })
// @ts-expect-error The direction is required: the arrows depend on it.
moveFocus(date, 'ArrowLeft', { calendar: 'hijri' })
// @ts-expect-error An unknown key may not move, so the result may be null.
export const unknown: Date = moveFocus(date, 'Enter' as string, moveOptions)
// @ts-expect-error The model is required.
useCalendarGrid({ calendar: 'hijri' })
// @ts-expect-error The selected day is read-only: call select().
grid.selected.value = new Date()
