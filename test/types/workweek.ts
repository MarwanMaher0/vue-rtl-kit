// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  addBusinessDays,
  businessDaysBetween,
  getFirstDayOfWeek,
  getWeekend,
  isBusinessDay,
  isWeekend,
  nextBusinessDay,
  previousBusinessDay,
  useBusinessDays,
} from 'vue-rtl-kit'
import type {
  BusinessDayOptions,
  BusinessDaysBetweenOptions,
  DateInput,
  HolidayInput,
  HolidayRange,
  UseBusinessDaysOptions,
  UseBusinessDaysReturn,
  Weekday,
  WeekendCheckOptions,
  WeekendOptions,
  WorkweekCountry,
} from 'vue-rtl-kit'

const country: WorkweekCountry = 'SA'
const range: HolidayRange = { start: '2026-03-20', end: '2026-03-23' }
const holidays: HolidayInput[] = ['2026-09-23', range]
const weekendOpts: WeekendOptions = { weekend: [5, 6] }
const checkOpts: WeekendCheckOptions = { country, timeZone: 'Asia/Riyadh' }
const bizOpts: BusinessDayOptions = { ...checkOpts, holidays }
const betweenOpts: BusinessDaysBetweenOptions = { ...bizOpts, inclusive: true }
const input: DateInput = '2026-04-09'

export const weekend: Weekday[] = getWeekend(country, weekendOpts)
export const firstDay: Weekday = getFirstDayOfWeek(country)
export const weekendFlag: boolean = isWeekend(input, checkOpts)
export const bizFlag: boolean = isBusinessDay(input, bizOpts)
export const shifted: Date = addBusinessDays(input, 3, bizOpts)
export const diff: number = businessDaysBetween(input, '2026-04-15', betweenOpts)
export const next: Date = nextBusinessDay(input, bizOpts)
export const prev: Date = previousBusinessDay(input, bizOpts)

const countryRef = ref<WorkweekCountry>('AE')
const useOpts: UseBusinessDaysOptions = { country: countryRef, holidays, timeZone: 'Asia/Dubai' }
const bd: UseBusinessDaysReturn = useBusinessDays(useOpts)
export const reactiveWeekend: ComputedRef<Weekday[]> = bd.weekend
export const reactiveFirstDay: ComputedRef<Weekday> = bd.firstDayOfWeek
export const reactiveNext: Date = bd.nextBusinessDay(new Date())

// @ts-expect-error Weekday only accepts 0..6
getWeekend('SA', { weekend: [7] })
