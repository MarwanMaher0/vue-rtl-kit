/**
 * Reactive, SSR-safe date range selection composable for RTL and LTR grids.
 *
 * Reuses `buildMonthGrid` and `moveFocus` from `src/calendargrid.ts`, direction
 * context from `src/keys.ts`, and pure helpers from `src/daterange.ts`.
 */
import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, isReadonly, isRef, nextTick, ref, shallowRef, toValue, watch } from 'vue'
import type { CalendarCell, CalendarDateInput, CalendarGridCalendar, CalendarGridCountry } from '../calendargrid'
import { buildMonthGrid, moveFocus } from '../calendargrid'
import type {
  DateRange,
  RangeBorderRadiusStyle,
  RangeCellState,
  RangeDisabledPredicate,
  RangePresetId,
  RangePresetsMap,
  RangeRejectReason,
  RangeSelectResult,
} from '../daterange'
import {
  _calParts,
  _dateOf,
  _dayOf,
  _isDis,
  normalizeRangeLocale,
  rangeAnnouncement,
  rangeCellState,
  rangeEdges,
  rangePresets,
  rangeSelect,
} from '../daterange'
import type { HijriCalendar } from '../hijri'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { Direction, NumberingSystem } from '../types'
import type { Weekday } from '../workweek'

export interface RangeWeekdayName {
  day: Weekday
  long: string
  short: string
  narrow: string
}

export interface RangeGridAttrs {
  role: 'grid'
  dir: Direction
  lang: string
  'aria-label': string
}

export interface RangeCellProps {
  tabindex: 0 | -1
  'data-date': string
  'data-range-state': RangeCellState
  'data-in-month': 'true' | 'false'
  'data-today': 'true' | undefined
  'data-weekend': 'true' | undefined
  'aria-label': string
  'aria-selected': 'true' | 'false' | undefined
  'aria-current': 'date' | undefined
  'aria-disabled': 'true' | undefined
  style: RangeBorderRadiusStyle
  onClick: () => void
  onMouseenter: () => void
  onFocus: () => void
}

export interface UseDateRangeOptions {
  value: Ref<DateRange> | Ref<DateRange | null> | MaybeRefOrGetter<DateRange | null | undefined>
  month?: Ref<CalendarDateInput> | MaybeRefOrGetter<CalendarDateInput | undefined>
  calendar?: MaybeRefOrGetter<CalendarGridCalendar | undefined>
  hijriCalendar?: MaybeRefOrGetter<HijriCalendar | undefined>
  country?: MaybeRefOrGetter<CalendarGridCountry | null | undefined>
  dir?: MaybeRefOrGetter<Direction | undefined>
  locale?: MaybeRefOrGetter<string | undefined>
  numberingSystem?: MaybeRefOrGetter<NumberingSystem | undefined>
  min?: MaybeRefOrGetter<CalendarDateInput | null | undefined>
  max?: MaybeRefOrGetter<CalendarDateInput | null | undefined>
  disabled?: MaybeRefOrGetter<RangeDisabledPredicate | null | undefined>
  maxDays?: MaybeRefOrGetter<number | null | undefined>
  today?: MaybeRefOrGetter<CalendarDateInput | undefined>
  fixedWeeks?: MaybeRefOrGetter<boolean | undefined>
  onChange?: (result: RangeSelectResult) => void
}

export interface UseDateRangeReturn {
  weeks: ComputedRef<CalendarCell[][]>
  title: ComputedRef<string>
  weekdayNames: ComputedRef<RangeWeekdayName[]>
  dir: ComputedRef<Direction>
  locale: ComputedRef<string>
  calendar: ComputedRef<CalendarGridCalendar>
  focused: Ref<Date>
  hovered: Ref<Date | null>
  lastRejected: Ref<RangeRejectReason | null>
  presets: ComputedRef<RangePresetsMap>
  announcement: ComputedRef<string>
  gridAttrs: ComputedRef<RangeGridAttrs>
  cellState: (date: CalendarDateInput) => RangeCellState
  cellProps: (cell: CalendarCell) => RangeCellProps
  select: (date: CalendarDateInput) => RangeSelectResult
  onHover: (date: CalendarDateInput | null) => void
  onPointerLeave: () => void
  onKeydown: (event: KeyboardEvent) => void
  applyPreset: (preset: RangePresetId | DateRange) => void
  prevMonth: () => void
  nextMonth: () => void
}

const toLocal = (v: CalendarDateInput | null | undefined): Date | null => {
  const n = _dayOf(v)
  return n === n ? _dateOf(n) : null
}
const keyOf = (d: Date): number => _dayOf(d)
const isoOf = (d: Date): string => `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const ymOf = (d: Date, cal: CalendarGridCalendar, hcal: HijriCalendar): { y: number, m: number } => {
  if (cal !== 'hijri') return { y: d.getFullYear(), m: d.getMonth() + 1 }
  const [y, m] = _calParts(_dayOf(d), hcal)
  return { y, m }
}

/** State and handlers for an RTL-safe date-range calendar grid. */
export function useDateRange(options: UseDateRangeOptions): UseDateRangeReturn {
  const inj = hasInjectionContext()
  const scope = (inj && inject(directionScopeKey, null)) || (inj ? inject(rtlInstanceKey, null) : null)
  const locale = computed(() => normalizeRangeLocale(toValue(options.locale) || scope?.locale.value))
  const dir = computed<Direction>(() => toValue(options.dir) || scope?.dir.value || (/^(ar|ckb|dv|fa|he|iw|ps|sd|ug|ur|yi)(?:$|-)/i.test(locale.value) ? 'rtl' : 'ltr'))
  const calendar = computed<CalendarGridCalendar>(() => toValue(options.calendar) ?? 'gregory')
  const hcal = computed<HijriCalendar>(() => toValue(options.hijriCalendar) ?? 'islamic-umalqura')
  const country = computed<CalendarGridCountry | null | undefined>(() => {
    const c = toValue(options.country)
    return c !== undefined ? c : /^[a-z]{2,3}(?:-[a-z]{4})?-([a-z]{2})(?:$|-)/i.exec(locale.value)?.[1]?.toUpperCase()
  })
  const cur = (): DateRange | null | undefined => toValue(options.value as MaybeRefOrGetter<DateRange | null | undefined>)
  const anchor = shallowRef<Date>(toLocal(toValue(options.month as MaybeRefOrGetter<CalendarDateInput | undefined>)) ?? toLocal(cur()?.start) ?? toLocal(toValue(options.today)) ?? toLocal(new Date())!)
  const localYm = ref(ymOf(anchor.value, calendar.value, hcal.value))
  const hovered = shallowRef<Date | null>(null)
  const lastRejected = shallowRef<RangeRejectReason | null>(null)
  const extMonth = computed(() => toLocal(toValue(options.month as MaybeRefOrGetter<CalendarDateInput | undefined>)))
  watch([extMonth, calendar], ([d]) => {
    localYm.value = ymOf(d ?? anchor.value, calendar.value, hcal.value)
  })
  const viewYm = computed(() => localYm.value)
  const weeks = computed(() => buildMonthGrid({
    year: viewYm.value.y,
    month: viewYm.value.m,
    calendar: calendar.value,
    hijriCalendar: hcal.value,
    country: country.value,
    fixedWeeks: toValue(options.fixedWeeks),
    today: toValue(options.today),
  }))
  const fmt = (o: Intl.DateTimeFormatOptions, c = 'gregory') => {
    const ns = toValue(options.numberingSystem)
    return new Intl.DateTimeFormat(locale.value, { ...o, calendar: c, ...(ns ? { numberingSystem: ns } : {}) })
  }
  const activeCal = () => (calendar.value === 'hijri' ? hcal.value : 'gregory')
  const title = computed(() => fmt({ month: 'long', year: 'numeric' }, activeCal()).format(weeks.value.flat().find(c => c.inMonth)?.date ?? anchor.value))
  const weekdayNames = computed<RangeWeekdayName[]>(() => {
    const fs = (['long', 'short', 'narrow'] as const).map(w => fmt({ weekday: w }))
    return (weeks.value[0] ?? []).map(({ date }) => ({ day: date.getDay() as Weekday, long: fs[0]!.format(date), short: fs[1]!.format(date), narrow: fs[2]!.format(date) }))
  })
  const gridAttrs = computed<RangeGridAttrs>(() => ({ role: 'grid', dir: dir.value, lang: locale.value, 'aria-label': title.value }))
  const presets = computed(() => rangePresets({ today: toValue(options.today), country: country.value, calendar: calendar.value, hijriCalendar: hcal.value }))
  const announcement = computed(() => rangeAnnouncement(cur(), { locale: locale.value, calendar: calendar.value, hijriCalendar: hcal.value, numberingSystem: toValue(options.numberingSystem) }))

  const isDis = (d: Date): boolean => {
    const k = keyOf(d)
    return k < _dayOf(toValue(options.min)) || k > _dayOf(toValue(options.max)) || _isDis(k, toValue(options.disabled))
  }
  const write = (next: DateRange) => {
    if (isRef(options.value) && !isReadonly(options.value)) (options.value as Ref<DateRange>).value = next
  }
  const syncMonth = (d: Date) => {
    localYm.value = ymOf(d, calendar.value, hcal.value)
    if (isRef(options.month) && !isReadonly(options.month)) (options.month as Ref<Date>).value = d
  }
  const shiftMonth = (delta: number) => {
    let { y, m } = viewYm.value
    m += delta
    if (m > 12) { y += 1; m = 1 }
    else if (m < 1) { y -= 1; m = 12 }
    const first = buildMonthGrid({ year: y, month: m, calendar: calendar.value, hijriCalendar: hcal.value, country: country.value, today: toValue(options.today) }).flat().find(c => c.inMonth)?.date
    localYm.value = { y, m }
    if (first) {
      anchor.value = first
      if (isRef(options.month) && !isReadonly(options.month)) (options.month as Ref<Date>).value = first
    }
  }
  const cellState = (d: CalendarDateInput): RangeCellState => rangeCellState(d, { start: cur()?.start ?? null, end: cur()?.end ?? null, hover: hovered.value })
  const select = (d: CalendarDateInput): RangeSelectResult => {
    const res = rangeSelect(cur(), d, { min: toValue(options.min), max: toValue(options.max), disabled: toValue(options.disabled), maxDays: toValue(options.maxDays) })
    lastRejected.value = res.rejected
    if (!res.rejected) {
      write({ start: res.start, end: res.end })
      if (res.phase === 'complete') hovered.value = null
      const p = toLocal(d)
      if (p) anchor.value = p
    }
    options.onChange?.(res)
    return res
  }
  const onHover = (d: CalendarDateInput | null) => {
    const r = cur()
    hovered.value = d !== null && r?.start && !r.end ? toLocal(d) : null
  }
  const onPointerLeave = () => { hovered.value = null }
  const applyPreset = (p: RangePresetId | DateRange) => {
    const v = typeof p === 'string' ? presets.value[p] : p
    const s = toLocal(v?.start)
    const e = toLocal(v?.end)
    if (!s || !e) return
    const [lo, hi] = keyOf(s) <= keyOf(e) ? [s, e] : [e, s]
    lastRejected.value = null
    hovered.value = null
    write({ start: lo, end: hi })
    anchor.value = lo
    syncMonth(lo)
    options.onChange?.({ start: lo, end: hi, phase: 'complete', rejected: null })
  }
  const onKeydown = (ev: KeyboardEvent) => {
    if (ev.defaultPrevented) return
    if (ev.key === 'Escape') {
      const r = cur()
      if (r?.start && !r.end) {
        ev.preventDefault()
        hovered.value = null
        lastRejected.value = null
        write({ start: null, end: null })
        options.onChange?.({ start: null, end: null, phase: 'picking', rejected: null })
      }
      return
    }
    if (ev.key === 'Enter' || ev.key === ' ') {
      if (!(ev.ctrlKey || ev.altKey || ev.metaKey || ev.shiftKey)) { ev.preventDefault(); select(anchor.value) }
      return
    }
    const next = moveFocus(anchor.value, ev, { dir: dir.value, calendar: calendar.value, hijriCalendar: hcal.value, country: country.value, min: toValue(options.min), max: toValue(options.max) })
    if (!next) return
    ev.preventDefault()
    anchor.value = next
    const cy = viewYm.value
    const ny = ymOf(next, calendar.value, hcal.value)
    if (cy.y !== ny.y || cy.m !== ny.m) syncMonth(next)
    if (cur()?.start && !cur()?.end) hovered.value = next
    const root = (ev.currentTarget as Element | null)?.closest?.('[role="grid"],table')
    if (root && typeof document !== 'undefined') {
      void nextTick(() => root.querySelector<HTMLElement>(`[data-date="${isoOf(next)}"]`)?.focus())
    }
  }
  const cellProps = (cell: CalendarCell): RangeCellProps => {
    const state = cellState(cell.date)
    const disabled = isDis(cell.date)
    const selected = state === 'start' || state === 'end' || state === 'single' || state === 'between'
    return {
      tabindex: keyOf(cell.date) === keyOf(anchor.value) ? 0 : -1,
      'data-date': isoOf(cell.date),
      'data-range-state': state,
      'data-in-month': cell.inMonth ? 'true' : 'false',
      'data-today': cell.isToday ? 'true' : undefined,
      'data-weekend': cell.isWeekend ? 'true' : undefined,
      'aria-label': fmt({ dateStyle: 'full' }, cell.hijri && calendar.value === 'hijri' ? hcal.value : 'gregory').format(cell.date),
      'aria-selected': selected ? 'true' : disabled ? undefined : 'false',
      'aria-current': cell.isToday ? 'date' : undefined,
      'aria-disabled': disabled ? 'true' : undefined,
      style: rangeEdges(state, dir.value).style,
      onClick: () => select(cell.date),
      onMouseenter: () => onHover(cell.date),
      onFocus: () => { anchor.value = cell.date },
    }
  }
  const focused = computed<Date>({
    get: () => anchor.value,
    set: (v) => {
      const p = toLocal(v)
      if (p) anchor.value = p
    },
  })

  return {
    weeks,
    title,
    weekdayNames,
    dir,
    locale,
    calendar,
    focused,
    hovered,
    lastRejected,
    presets,
    announcement,
    gridAttrs,
    cellState,
    cellProps,
    select,
    onHover,
    onPointerLeave,
    onKeydown,
    applyPreset,
    prevMonth: () => shiftMonth(-1),
    nextMonth: () => shiftMonth(1),
  }
}
