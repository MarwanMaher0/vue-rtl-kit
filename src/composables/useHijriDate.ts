import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import type {
  HijriCalendar,
  HijriDateInput,
  HijriFormatOptions,
  HijriParts,
  HijriStyle,
} from '../hijri'
import { formatHijri, toHijri } from '../hijri'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { NumberingSystem } from '../types'

/** Reactive options for {@link useHijriDate}. Every field may be a value, ref or getter. */
export interface UseHijriDateOptions {
  /** `'islamic-umalqura'` (default), `'islamic-civil'` or `'islamic-tbla'`. */
  calendar?: MaybeRefOrGetter<HijriCalendar | undefined>
  /** `'short'`, `'medium'`, `'long'` (default) or `'full'`. */
  style?: MaybeRefOrGetter<HijriStyle | undefined>
  /** `'latn'` or `'arab'`; defaults to the numbering system configured in `createRtl()`, then the locale's digits. */
  numberingSystem?: MaybeRefOrGetter<NumberingSystem | undefined>
  /** Override the locale taken from the nearest direction scope. */
  locale?: MaybeRefOrGetter<string | undefined>
}

/** Reactive Hijri parts and localized text returned by {@link useHijriDate}. */
export interface UseHijriDateReturn {
  /** Hijri parts for the current date, or `null` when it is invalid or outside the supported range. */
  parts: ComputedRef<HijriParts | null>
  /** `formatHijri()` for the current date and locale; `''` when `parts` is `null`. */
  formatted: ComputedRef<string>
}

/**
 * Follow a Gregorian date as Hijri parts and localized text.
 *
 * The locale comes from the nearest `<RtlProvider>` or the app-level
 * `createRtl()` store, exactly like `useFormat()`, and can be overridden with
 * `options.locale`. The default numbering system is the one configured in
 * `createRtl()` (a single value or a per-locale map), resolved for the active
 * locale; `options.numberingSystem` wins when supplied. Every option may be a
 * value, ref or getter, so changing the calendar, style, numbering system or
 * locale updates both refs.
 *
 * The date may be a `Date`, timestamp, ISO string, or `null`/`undefined` while
 * a field is empty. Invalid dates, dates before year 1 AH, and Umm al-Qura
 * dates outside 1300 to 1600 AH return `null` parts and an empty string
 * instead of throwing. Holds only computed refs: no DOM access, no network,
 * no plugin required, and SSR-safe.
 *
 * @example
 * const date = ref(new Date(2024, 2, 11))
 * const { parts, formatted } = useHijriDate(date, { style: 'full' })
 * parts.value?.year // 1445
 * formatted.value // 'الاثنين، ١ رمضان ١٤٤٥ هـ' with an Arabic locale
 */
export function useHijriDate(
  date: MaybeRefOrGetter<HijriDateInput | null | undefined>,
  options?: MaybeRefOrGetter<UseHijriDateOptions | undefined>,
): UseHijriDateReturn {
  const scope = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const instance = hasInjectionContext() ? inject(rtlInstanceKey, null) : null
  const contextLocale = computed(() => scope?.locale.value ?? instance?.locale.value ?? 'en')

  const configuredNumberingSystem = computed<NumberingSystem | undefined>(() => {
    const configured = instance?.options.numberingSystem
    if (configured === undefined) return undefined
    if (typeof configured === 'string') return configured
    const locale = contextLocale.value
    return configured[locale] ?? configured[locale.split(/[-_]/)[0]!]
  })

  const settings = (): UseHijriDateOptions => toValue(options) || {}

  const parts = computed<HijriParts | null>(() => {
    const value = toValue(date)
    if (value === null || value === undefined) return null
    try {
      return toHijri(value, { calendar: toValue(settings().calendar) })
    }
    catch {
      // A hostile calendar name is the only way toHijri throws; keep a live
      // form binding quiet rather than breaking the render.
      return null
    }
  })

  const formatted = computed<string>(() => {
    if (!parts.value) return ''
    const value = toValue(date)
    if (value === null || value === undefined) return ''
    const current = settings()
    const formatting: HijriFormatOptions = {
      locale: toValue(current.locale) ?? contextLocale.value,
      style: toValue(current.style),
      numberingSystem: toValue(current.numberingSystem) ?? configuredNumberingSystem.value,
      calendar: toValue(current.calendar),
    }
    try {
      return formatHijri(value, formatting)
    }
    catch {
      return ''
    }
  })

  return { parts, formatted }
}
