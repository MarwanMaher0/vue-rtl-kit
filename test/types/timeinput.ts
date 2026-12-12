import type { ComputedRef, Ref } from 'vue'
import { ref } from 'vue'
import { formatTimeOfDay, parseTimeInput, stepTime, useTimeInput } from 'vue-rtl-kit'
import type {
  FormatTimeOfDayOptions,
  Meridiem,
  ParsedTime,
  ParseTimeInputOptions,
  ParseTimeInputResult,
  StepTimeOptions,
  TimeInputAttrs,
  TimeInputError,
  TimeInputKeyEvent,
  TimeOfDay,
  TimeStepUnit,
  UseTimeInputOptions,
  UseTimeInputReturn,
} from 'vue-rtl-kit'

const meridiem: Meridiem = 'pm'
const parseOptions: ParseTimeInputOptions = { hour12: true, defaultMeridiem: meridiem, allowSeconds: true, allowEndOfDay: true }
export const result: ParseTimeInputResult = parseTimeInput('٣:٣٠ م', parseOptions)
if (result.ok) {
  const hour: number = result.hour
  const text24: string = result.text24
  void [hour, text24]
  // @ts-expect-error A successful result has no reason.
  void result.reason
}
else {
  const reason: TimeInputError = result.reason
  void reason
  // @ts-expect-error A failed result has no hour.
  void result.hour
}
// @ts-expect-error Only 'am' and 'pm' are meridiems.
parseTimeInput('3', { defaultMeridiem: 'noon' })
// @ts-expect-error The text is a string.
parseTimeInput(330)

const time: TimeOfDay = { hour: 15, minute: 30 }
const formatOptions: FormatTimeOfDayOptions = { locale: 'ar', hour12: false, numberingSystem: 'arab', isolate: false }
export const shown: string = formatTimeOfDay(time, formatOptions)
export const isolated: string = formatTimeOfDay({ hour: 9, minute: 0, second: 5 }, { isolate: 'rtl' })
// @ts-expect-error minute is required.
formatTimeOfDay({ hour: 3 })

const unit: TimeStepUnit = 'minute'
const stepOptions: StepTimeOptions = { unit, delta: 1, step: 15, wrap: false }
export const stepped: Required<TimeOfDay> = stepTime(time, stepOptions)
// @ts-expect-error Seconds are not a step unit.
stepTime(time, { unit: 'second', delta: 1 })

const text = ref('')
const options: UseTimeInputOptions = {
  locale: () => 'ar-EG',
  hour12: ref(true),
  step: 15,
  defaultMeridiem: 'am',
  allowSeconds: false,
  allowEndOfDay: ref(false),
  onCommit: (value: ParsedTime | null) => void value,
}
export const field: UseTimeInputReturn = useTimeInput(text, options)
export const fromOptional: UseTimeInputReturn = useTimeInput(ref<string | undefined>())
export const fromNullable: UseTimeInputReturn = useTimeInput(ref<string | null>(null))
export const value: ComputedRef<ParsedTime | null> = field.value
export const isValid: ComputedRef<boolean> = field.isValid
export const error: ComputedRef<TimeInputError | null> = field.error
export const attrs: TimeInputAttrs = field.inputAttrs.value
export const invalid: 'true' | 'false' = attrs['aria-invalid']
export const announcement: Readonly<Ref<string>> = field.announcement
const event: TimeInputKeyEvent = { key: 'ArrowUp', preventDefault: () => {} }
field.onKeydown(event)
field.onBlur()
// @ts-expect-error value is computed and read-only.
field.value.value = null
// @ts-expect-error The model holds text, not a number.
useTimeInput(ref(330))
