import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import type {
  CalendarCell,
  DateRange,
  RangeBorderRadiusStyle,
  RangeCalendarCellSlotProps,
  RangeCellProps,
  RangeCellState,
  RangeEdges,
  RangeGridAttrs,
  RangePhase,
  RangePresetId,
  RangePresetsMap,
  RangeRejectReason,
  RangeSelectOptions,
  RangeSelectResult,
  UseDateRangeReturn,
} from 'vue-rtl-kit'
import {
  rangeAnnouncement,
  RangeCalendar,
  rangeCellState,
  rangeEdges,
  rangePresetLabel,
  rangePresets,
  rangeSelect,
  useDateRange,
} from 'vue-rtl-kit'

const selectOptions: RangeSelectOptions = { min: '2025-03-01', max: new Date(2025, 2, 31), disabled: ['2025-03-12'], maxDays: 7 }
export const sel: RangeSelectResult = rangeSelect({ start: null, end: null }, '2025-03-10', selectOptions)
export const phase: RangePhase = sel.phase
export const rejected: RangeRejectReason | null = sel.rejected

export const cellState: RangeCellState = rangeCellState('2025-03-10', { start: sel.start, end: sel.end, hover: '2025-03-15' })
export const edges: RangeEdges = rangeEdges(cellState, 'rtl')
export const radiusStyle: RangeBorderRadiusStyle = edges.style
export const roundStart: boolean = edges.roundInlineStart
export const roundEnd: boolean = edges.roundInlineEnd

export const presets: RangePresetsMap = rangePresets({ today: '2025-03-10', country: 'SA', calendar: 'hijri' })
export const presetId: RangePresetId = 'thisWeek'
export const label: string = rangePresetLabel(presetId, 'ar-SA')
export const phrase: string = rangeAnnouncement(sel, { locale: 'ar-SA' })

const value = ref<DateRange>({ start: null, end: null })
export const composable: UseDateRangeReturn = useDateRange({
  value,
  month: ref('2025-03-01'),
  calendar: 'hijri',
  country: 'SA',
  dir: 'rtl',
  min: '2025-03-01',
  max: '2025-03-29',
  disabled: d => d.getDay() === 5,
  maxDays: 10,
})
export const weeks: ComputedRef<CalendarCell[][]> = composable.weeks
export const attrs: ComputedRef<RangeGridAttrs> = composable.gridAttrs
export const announcement: ComputedRef<string> = composable.announcement
export const focused: Ref<Date> = composable.focused
export const sampleProps: RangeCellProps = composable.cellProps(weeks.value[0]![0]!)
composable.applyPreset('last7')
composable.prevMonth()
composable.nextMonth()

export const vnode = h(RangeCalendar, {
  modelValue: value.value,
  calendar: 'hijri',
  country: 'SA',
  dir: 'rtl',
  min: '2025-03-01',
  max: '2025-03-29',
})

export function checkSlots(instance: InstanceType<typeof RangeCalendar>): void {
  const slotProps: RangeCalendarCellSlotProps = {
    cell: weeks.value[0]![0]!,
    state: cellState,
    edges,
    props: sampleProps,
    day: 1,
  }
  instance.$slots.cell?.(slotProps)
}

// @ts-expect-error Only known preset IDs are accepted.
rangePresetLabel('lastYear', 'en')
// @ts-expect-error Only 'gregory' or 'hijri' calendar values are accepted.
rangePresets({ calendar: 'persian' })
// @ts-expect-error Direction must be 'rtl' or 'ltr'.
rangeEdges('start', 'auto')
// @ts-expect-error Radius style is logical, never physical.
export const phys: string = edges.style.borderTopLeftRadius
