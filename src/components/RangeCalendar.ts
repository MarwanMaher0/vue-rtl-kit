import type { PropType, SlotsType } from 'vue'
import { computed, defineComponent, h, ref } from 'vue'
import type { CalendarCell, CalendarDateInput, CalendarGridCalendar, CalendarGridCountry } from '../calendargrid'
import type { RangeCellProps } from '../composables/useDateRange'
import { useDateRange } from '../composables/useDateRange'
import type {
  DateRange,
  RangeCellState,
  RangeDisabledPredicate,
  RangeEdges,
  RangeSelectResult,
} from '../daterange'
import { rangeEdges } from '../daterange'
import type { HijriCalendar } from '../hijri'
import type { Direction } from '../types'

/** Scoped slot props passed to the `cell` slot of {@link RangeCalendar}. */
export interface RangeCalendarCellSlotProps {
  cell: CalendarCell
  state: RangeCellState
  edges: RangeEdges
  props: RangeCellProps
  day: number
}

const srOnlyStyle = {
  position: 'absolute',
  inlineSize: '1px',
  blockSize: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
} as const

/**
 * Accessible date-range calendar component with logical border-radius styling,
 * RTL keyboard navigation, and a customizable `cell` slot. No `v-html`.
 */
export const RangeCalendar = /*#__PURE__*/ defineComponent({
  name: 'RangeCalendar',
  props: {
    modelValue: { type: Object as PropType<DateRange | null>, default: undefined },
    calendar: { type: String as PropType<CalendarGridCalendar>, default: 'gregory' },
    hijriCalendar: { type: String as PropType<HijriCalendar>, default: undefined },
    country: { type: String as PropType<CalendarGridCountry | null>, default: undefined },
    dir: { type: String as PropType<Direction>, default: undefined },
    locale: { type: String, default: undefined },
    min: { type: [Date, Number, String] as PropType<CalendarDateInput | null>, default: undefined },
    max: { type: [Date, Number, String] as PropType<CalendarDateInput | null>, default: undefined },
    disabled: { type: [Function, Array] as PropType<RangeDisabledPredicate | null>, default: undefined },
    maxDays: { type: Number as PropType<number | null>, default: undefined },
    month: { type: [Date, Number, String] as PropType<CalendarDateInput>, default: undefined },
    today: { type: [Date, Number, String] as PropType<CalendarDateInput>, default: undefined },
    fixedWeeks: Boolean,
  },
  emits: {
    'update:modelValue': (_value: DateRange) => true,
    change: (_result: RangeSelectResult) => true,
  },
  slots: Object as SlotsType<{ cell: RangeCalendarCellSlotProps }>,
  setup(props, { emit, slots }) {
    const localValue = ref<DateRange>({ start: null, end: null })
    const value = computed<DateRange>({
      get: () => props.modelValue ?? localValue.value,
      set(next) {
        if (props.modelValue === undefined) localValue.value = next
        emit('update:modelValue', next)
      },
    })

    const range = useDateRange({
      value,
      month: () => props.month,
      calendar: () => props.calendar,
      hijriCalendar: () => props.hijriCalendar,
      country: () => props.country,
      dir: () => props.dir,
      locale: () => props.locale,
      min: () => props.min,
      max: () => props.max,
      disabled: () => props.disabled,
      maxDays: () => props.maxDays,
      today: () => props.today,
      fixedWeeks: () => props.fixedWeeks,
      onChange: result => emit('change', result),
    })

    return () => {
      const ar = /^ar(?:$|[-_])/i.test(range.locale.value)
      return h('div', {
        class: 'rtl-range-calendar',
        dir: range.dir.value,
        lang: range.locale.value,
        style: { display: 'inline-block' },
        onMouseleave: range.onPointerLeave,
      }, [
        h('div', {
          class: 'rtl-range-calendar-header',
          style: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBlockEnd: '0.5rem',
            paddingInline: '0.25rem',
          },
        }, [
          h('button', {
            type: 'button',
            'aria-label': ar ? 'الشهر السابق' : 'Previous month',
            onClick: range.prevMonth,
          }, '‹'),
          h('span', { class: 'rtl-range-calendar-title' }, range.title.value),
          h('button', {
            type: 'button',
            'aria-label': ar ? 'الشهر التالي' : 'Next month',
            onClick: range.nextMonth,
          }, '›'),
        ]),
        h('table', {
          ...range.gridAttrs.value,
          style: { borderCollapse: 'collapse', inlineSize: '100%' },
          onKeydown: range.onKeydown,
        }, [
          h('thead', h('tr', range.weekdayNames.value.map(w =>
            h('th', {
              key: w.day,
              scope: 'col',
              abbr: w.long,
              style: { paddingBlock: '0.25rem', paddingInline: '0.25rem', textAlign: 'center' },
            }, w.narrow)))),
          h('tbody', range.weeks.value.map((week, wi) =>
            h('tr', { key: wi }, week.map((cell) => {
              const cellProps = range.cellProps(cell)
              const state = cellProps['data-range-state']
              const edges = rangeEdges(state, range.dir.value)
              const day = range.calendar.value === 'hijri' && cell.hijri ? cell.hijri.d : cell.gregorian.d
              return h('td', {
                ...cellProps,
                key: cellProps['data-date'],
                class: 'rtl-range-calendar-cell',
                style: {
                  ...cellProps.style,
                  paddingBlock: '0.375rem',
                  paddingInline: '0.5rem',
                  textAlign: 'center',
                  cursor: cellProps['aria-disabled'] ? 'default' : 'pointer',
                },
              }, slots.cell?.({ cell, state, edges, props: cellProps, day }) ?? String(day))
            })))),
        ]),
        h('div', {
          role: 'status',
          'aria-live': 'polite',
          style: srOnlyStyle,
        }, range.announcement.value),
      ])
    }
  },
})
