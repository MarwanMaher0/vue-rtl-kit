// Consumer checks against both published declaration entry points.
import { ref } from 'vue'
import type { ComputedRef } from 'vue'
import {
  DEFAULT_HIJRI_CALENDAR,
  formatHijri,
  fromHijri,
  HIJRI_CALENDARS,
  hijriMonthLength,
  toHijri,
  useHijriDate,
} from 'vue-rtl-kit'
import type {
  HijriCalendar,
  HijriDateInput,
  HijriFormatOptions,
  HijriOptions,
  HijriParts,
  HijriStyle,
  NumberingSystem,
  UseHijriDateOptions,
  UseHijriDateReturn,
} from 'vue-rtl-kit'

const calendar: HijriCalendar = 'islamic-umalqura'
const defaultCalendar: HijriCalendar = DEFAULT_HIJRI_CALENDAR
const calendars: readonly HijriCalendar[] = HIJRI_CALENDARS
const input: HijriDateInput = new Date(2024, 2, 11)
const options: HijriOptions = { calendar }
const style: HijriStyle = 'long'
const digits: NumberingSystem = 'arab'
const formatOptions: HijriFormatOptions = { calendar, locale: 'ar', style, numberingSystem: digits }

const parts: HijriParts | null = toHijri(input, options)
export const year: number | undefined = parts?.year
export const month: number | undefined = parts?.month
export const day: number | undefined = parts?.day
export const monthName: string | undefined = parts?.monthName
export const weekday: string | undefined = parts?.weekday
export const gregorian: Date = fromHijri(1445, 9, 1, options)
export const length: number = hijriMonthLength(1445, 9, options)
export const formatted: string = formatHijri(input, formatOptions)
export const defaultCalendarName: string = defaultCalendar
export const calendarNames: string = calendars.join(',')

const date = ref<Date | null>(new Date(2024, 2, 11))
const styleRef = ref<HijriStyle>('full')
const useOptions: UseHijriDateOptions = {
  calendar: ref<HijriCalendar>('islamic-civil'),
  style: styleRef,
  numberingSystem: () => 'latn' as NumberingSystem,
  locale: 'ar',
}
const hijri: UseHijriDateReturn = useHijriDate(date, useOptions)
export const reactiveParts: ComputedRef<HijriParts | null> = hijri.parts
export const reactiveFormatted: ComputedRef<string> = hijri.formatted
export const reactiveYear: number | undefined = hijri.parts.value?.year
export const fromGetter = useHijriDate(() => new Date(2024, 2, 11), { style: 'short' })
export const fromValue = useHijriDate(null)

// @ts-expect-error Only the three documented Hijri calendars are accepted.
const badCalendar: HijriOptions = { calendar: 'islamic-gregorian' }
export const invalidCalendar = badCalendar

// @ts-expect-error `short` and `long` are valid styles, `minimal` is not.
export const badStyle: HijriFormatOptions = { style: 'minimal' }

// @ts-expect-error A numbering system is a string, not a number.
export const badDigits: HijriFormatOptions = { numberingSystem: 12 }

// @ts-expect-error UseHijriDateOptions fields are reactive values, not raw booleans.
export const badUseOptions: UseHijriDateOptions = { style: true }
