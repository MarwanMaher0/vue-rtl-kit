import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, shallowRef, toValue } from 'vue'
import { directionScopeKey } from '../keys'
import { formatTimeOfDay, parseTimeInput, stepTime } from '../timeinput'
import type { Meridiem, ParsedTime, ParseTimeInputResult, TimeInputError, TimeOfDay, TimeStepUnit } from '../timeinput'

/** Text `v-model` ref accepted by {@link useTimeInput} (including `defineModel<string>()`). */
export type TimeInputModel =
  | Ref<string>
  | Ref<string | undefined>
  | Ref<string | null>
  | Ref<string | null | undefined>

/** Options for {@link useTimeInput}. */
export interface UseTimeInputOptions {
  /** Locale to format in. Defaults to the nearest `<RtlProvider>` or `createRtl()` locale, then `'en'`. */
  locale?: MaybeRefOrGetter<string | undefined>
  /**
   * Read hours 1–12 without AM/PM as 12-hour times (see `parseTimeInput`),
   * and write a 12-hour (`true`) or 24-hour (`false`) clock. By default the
   * text is read as a 24-hour time and written in the locale's hour cycle.
   */
  hour12?: MaybeRefOrGetter<boolean | undefined>
  /** Minutes moved by ArrowUp and ArrowDown, on a grid from midnight. Default `1`. */
  step?: MaybeRefOrGetter<number | undefined>
  /** Half of the day for an hour 1–12 without a marker when `hour12` is on. */
  defaultMeridiem?: MaybeRefOrGetter<Meridiem | undefined>
  /** Accept and keep seconds. Default `false`. */
  allowSeconds?: MaybeRefOrGetter<boolean | undefined>
  /** Accept `24:00`. Default `false`. */
  allowEndOfDay?: MaybeRefOrGetter<boolean | undefined>
  /** Called with the time when a valid value is committed (blur or a key step), or `null` when the field is left empty. */
  onCommit?: (value: ParsedTime | null) => void
}

/** Attributes for the `<input>`, ready for `v-bind`. */
export interface TimeInputAttrs {
  'dir': 'auto'
  /** `'true'` while the text is not empty and not a time. */
  'aria-invalid': 'true' | 'false'
}

/** The keyboard event fields {@link useTimeInput} reads. */
export type TimeInputKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
  & Partial<Pick<KeyboardEvent, 'defaultPrevented' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing' | 'keyCode'>>

/** Reactive state and handlers returned by {@link useTimeInput}. */
export interface UseTimeInputReturn {
  /** The parsed time, or `null` while the text is empty or not a time. */
  value: ComputedRef<ParsedTime | null>
  isValid: ComputedRef<boolean>
  /** Why the text is not a time (`'empty'` for an empty field), or `null`. */
  error: ComputedRef<TimeInputError | null>
  inputAttrs: ComputedRef<TimeInputAttrs>
  /** Text for an `aria-live` region: the new time after a key step, or the problem after an invalid blur. */
  announcement: Readonly<Ref<string>>
  /** Rewrite a valid time in the locale's format and commit it. */
  onBlur: () => void
  /** ArrowUp/ArrowDown step minutes, PageUp/PageDown step hours. */
  onKeydown: (event: TimeInputKeyEvent) => void
}

const KEYS: Record<string, [TimeStepUnit, number]> = {
  ArrowUp: ['minute', 1],
  ArrowDown: ['minute', -1],
  PageUp: ['hour', 1],
  PageDown: ['hour', -1],
}

const MESSAGES: Record<Exclude<TimeInputError, 'empty'>, [en: string, ar: string]> = {
  syntax: ['Enter a time, such as 3:30 PM', 'أدخل وقتًا مثل ٣:٣٠ م'],
  range: ['This time does not exist', 'هذا الوقت غير موجود'],
  ambiguous: ['Add AM or PM', 'أضف ص أو م'],
}

function toParsed(result: ParseTimeInputResult): ParsedTime | null {
  return result.ok ? { hour: result.hour, minute: result.minute, second: result.second, text24: result.text24 } : null
}

/**
 * Bind a text `v-model` ref to a time field that accepts `٣:٣٠ م`, `330`,
 * `3.30 pm` or `٣ عصرًا` (see `parseTimeInput`). On blur a valid time is
 * rewritten in the locale's own format without bidi isolates; ArrowUp and
 * ArrowDown step minutes on the `step` grid, PageUp and PageDown step hours,
 * both wrapping at midnight. Holds only refs and touches no DOM, so it is
 * safe during SSR.
 */
export function useTimeInput(text: TimeInputModel, options: UseTimeInputOptions = {}): UseTimeInputReturn {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const locale = computed(() => toValue(options.locale) ?? context?.locale.value ?? 'en')
  const hour12 = () => toValue(options.hour12)
  const allowSeconds = () => toValue(options.allowSeconds) ?? false
  const parse = (source: string | null | undefined) => parseTimeInput(source ?? '', {
    hour12: hour12(),
    defaultMeridiem: toValue(options.defaultMeridiem),
    allowSeconds: allowSeconds(),
    allowEndOfDay: toValue(options.allowEndOfDay),
  })
  const result = computed(() => parse(text.value))
  const value = computed(() => toParsed(result.value))
  const error = computed(() => (result.value.ok ? null : result.value.reason))
  const announcement = shallowRef('')

  function show(time: TimeOfDay, inLocale: string): string {
    return formatTimeOfDay(
      allowSeconds() ? time : { hour: time.hour, minute: time.minute },
      { locale: inLocale, hour12: hour12(), isolate: false },
    )
  }

  function commit(time: TimeOfDay): void {
    let shown = show(time, locale.value)
    let parsed = parse(shown)
    // A locale whose format does not read back (a day period before the hour) falls back to English.
    if (!parsed.ok || parsed.hour !== time.hour || parsed.minute !== time.minute) {
      shown = show(time, 'en')
      parsed = parse(shown)
    }
    if (text.value !== shown) (text as Ref<string>).value = shown
    options.onCommit?.(toParsed(parsed))
  }

  function onBlur(): void {
    const r = result.value
    announcement.value = ''
    if (r.ok) commit(r)
    else if (r.reason === 'empty') options.onCommit?.(null)
    else announcement.value = MESSAGES[r.reason][/^ar(?:[-_]|$)/i.test(locale.value.trim()) ? 1 : 0]
  }

  function onKeydown(event: TimeInputKeyEvent): void {
    const move = KEYS[event.key]
    const r = result.value
    if (!move || !r.ok || event.defaultPrevented || event.isComposing || event.keyCode === 229
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    const [unit, delta] = move
    const next = stepTime(r, { unit, delta, step: unit === 'minute' ? toValue(options.step) : 1 })
    commit(next)
    announcement.value = text.value ?? ''
  }

  return {
    value,
    isValid: computed(() => result.value.ok),
    error,
    inputAttrs: computed(() => ({
      'dir': 'auto',
      'aria-invalid': error.value && error.value !== 'empty' ? 'true' : 'false',
    })),
    announcement,
    onBlur,
    onKeydown,
  }
}
