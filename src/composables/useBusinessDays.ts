import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type {
  BusinessDayOptions,
  BusinessDaysBetweenOptions,
  DateInput,
  HolidayInput,
  Weekday,
  WeekendCheckOptions,
  WorkweekCountry,
} from '../workweek'
import {
  addBusinessDays,
  businessDaysBetween,
  getFirstDayOfWeek,
  getWeekend,
  isBusinessDay,
} from '../workweek'

/** Reactive options for {@link useBusinessDays}. Both the options object and individual fields may be refs or getters. */
export interface UseBusinessDaysOptions {
  /** ISO 3166-1 alpha-2 country code (or BCP-47 locale tag with region, e.g. `'ar-SA'`). */
  country?: MaybeRefOrGetter<(WorkweekCountry | (string & {})) | undefined>
  /** Custom weekend days (`0` = Sunday … `6` = Saturday) overriding `country`. */
  weekend?: MaybeRefOrGetter<readonly Weekday[] | undefined>
  /** Observed public holidays as `'YYYY-MM-DD'` strings or `{ start, end }` inclusive ranges. */
  holidays?: MaybeRefOrGetter<readonly HolidayInput[] | undefined>
  /** IANA time zone (e.g. `'Asia/Riyadh'`) used to resolve calendar days. Defaults to the runtime zone. */
  timeZone?: MaybeRefOrGetter<string | undefined>
}

/** Reactive helpers and computed state returned by {@link useBusinessDays}. */
export interface UseBusinessDaysReturn {
  /** Weekend weekdays (`0` = Sunday … `6` = Saturday) following `country` and `weekend`. */
  weekend: ComputedRef<Weekday[]>
  /** First day of the week (`0` = Sunday, `1` = Monday, `6` = Saturday) following `country`. */
  firstDayOfWeek: ComputedRef<Weekday>
  /** Check whether `date` falls on a weekend under the current reactive options (with optional per-call overrides). */
  isWeekend: (date: DateInput, overrides?: WeekendCheckOptions) => boolean
  /** Check whether `date` is a business day under the current reactive options (with optional per-call overrides). */
  isBusinessDay: (date: DateInput, overrides?: BusinessDayOptions) => boolean
  /** Add `n` business days (`> 0`, `< 0`, or `0`) under the current reactive options. */
  addBusinessDays: (date: DateInput, n: number, overrides?: BusinessDayOptions) => Date
  /** Count business days between `start` and `end` under the current reactive options. */
  businessDaysBetween: (start: DateInput, end: DateInput, overrides?: BusinessDaysBetweenOptions) => number
  /** Return the first business day strictly after `date` under the current reactive options. */
  nextBusinessDay: (date: DateInput, overrides?: BusinessDayOptions) => Date
  /** Return the last business day strictly before `date` under the current reactive options. */
  previousBusinessDay: (date: DateInput, overrides?: BusinessDayOptions) => Date
}

/**
 * Reactive Arab-region workweek state and business-day helpers.
 *
 * `weekend` and `firstDayOfWeek` are computed refs that track `country` (and
 * `weekend`), and every helper method reads the current reactive `country`,
 * `weekend`, `holidays`, and `timeZone` so calling them inside a template or
 * `computed()` automatically re-evaluates when options change. Holds only
 * computed refs: no DOM access, no network calls, no plugin required, and
 * SSR-safe.
 *
 * @example
 * const country = ref<WorkweekCountry>('SA')
 * const { weekend, addBusinessDays } = useBusinessDays({ country, timeZone: 'Asia/Riyadh' })
 */
export function useBusinessDays(
  options?: MaybeRefOrGetter<UseBusinessDaysOptions | undefined>,
): UseBusinessDaysReturn {
  const m = <T extends WeekendCheckOptions>(ov?: T): BusinessDayOptions & T => {
    const o = toValue(options) || {}
    return Object.assign(
      {
        country: toValue(o.country),
        weekend: toValue(o.weekend),
        holidays: toValue(o.holidays),
        timeZone: toValue(o.timeZone),
      },
      ov,
    ) as BusinessDayOptions & T
  }
  const add = (d: DateInput, n: number, ov?: BusinessDayOptions): Date => addBusinessDays(d, n, m(ov))

  return {
    weekend: computed(() => {
      const o = m()
      return getWeekend(o.country, o)
    }),
    firstDayOfWeek: computed(() => getFirstDayOfWeek(m().country)),
    isWeekend: (d, ov) => !isBusinessDay(d, Object.assign(m(ov), { holidays: undefined })),
    isBusinessDay: (d, ov) => isBusinessDay(d, m(ov)),
    addBusinessDays: add,
    businessDaysBetween: (s, e, ov) => businessDaysBetween(s, e, m(ov)),
    nextBusinessDay: (d, ov) => add(d, 1, ov),
    previousBusinessDay: (d, ov) => add(d, -1, ov),
  }
}
