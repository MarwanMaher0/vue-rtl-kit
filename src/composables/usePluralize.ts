import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, toValue } from 'vue'
import type { FormatCountOptions } from '../plural'
import { formatCount, pickForm } from '../plural'
import type { PluralForms } from '../format'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { NumberingSystem } from '../types'

/**
 * The callable result of {@link usePluralize}. It can be called directly
 * (`pluralize(3)`) and also exposes the individual helpers for destructuring.
 */
export interface UsePluralizeReturn {
  /** Bound `formatCount()`: the selected form with the formatted number filled in. */
  (count: number, options?: FormatCountOptions): string
  /** Bound `formatCount()`; same as calling the returned function directly. */
  formatCount: (count: number, options?: FormatCountOptions) => string
  /** Bound `pickForm()`: the selected form with `{n}` left in place. */
  pickForm: (count: number) => string
  /**
   * The form picker as a computed helper. It follows the scope locale, so
   * `form.value(3)` re-evaluates when `setLocale()` changes the locale.
   */
  form: ComputedRef<(count: number) => string>
  /** The configured numbering system, as a computed ref. */
  numberingSystem: ComputedRef<NumberingSystem | undefined>
}

/** A safe empty forms object for a `null`/`undefined` argument. */
const EMPTY_FORMS: PluralForms = { other: '' }

/** Locale used outside any app or scope; `'en'` matches the other composables. */
const detachedLocale = /*#__PURE__*/ ({ value: 'en' } as unknown as Ref<string>)

/**
 * Count-aware messages bound to the current direction scope and to the
 * numbering system configured in `createRtl()`.
 *
 * `usePluralize(forms)` returns a callable `formatCount` plus a computed
 * `form` picker. Both read the locale from the nearest `<RtlProvider>` (or the
 * app root, or the detached fallback) and the numbering system from the root
 * `createRtl()` instance, exactly like `useFormat()`. Changing the locale with
 * `setLocale()` therefore changes the form and the digits without any extra
 * wiring.
 *
 * `forms` may be a value, a ref or a getter. The composable holds only
 * computed refs and closures: no DOM access, no watchers and no lifecycle
 * hooks, so it is safe during SSR and outside `setup()`.
 *
 * @example
 * const files = { zero: 'لا ملفات', one: 'ملف واحد', two: 'ملفان', few: '{n} ملفات', many: '{n} ملفًا', other: '{n} ملف' }
 * const pluralize = usePluralize(files)
 *
 * pluralize(11) // '\u2068١١\u2069 ملفًا' with an Arabic locale
 * pluralize.pickForm(2) // 'ملفان'
 * pluralize.form.value(11) // '{n} ملفًا'
 */
export function usePluralize(
  forms: MaybeRefOrGetter<PluralForms | null | undefined>,
): UsePluralizeReturn {
  const inContext = hasInjectionContext()
  // Read only what this composable needs: the current scope's locale. The
  // direction store's actions and direction state are not part of pluralizing.
  const scope = inContext ? inject(directionScopeKey, null) : null
  const instance = inContext ? inject(rtlInstanceKey, null) : null
  const locale = scope?.locale ?? instance?.locale ?? detachedLocale

  const numberingSystem = computed<NumberingSystem | undefined>(() => {
    const configured = instance?.options.numberingSystem
    if (configured === undefined) return undefined
    if (typeof configured === 'string') return configured
    const tag = locale.value
    return configured[tag] ?? configured[tag.split(/[-_]/)[0]!]
  })

  const resolvedForms = computed<PluralForms>(() => toValue(forms) ?? EMPTY_FORMS)

  const run = (count: number, options: FormatCountOptions = {}): string =>
    formatCount(count, resolvedForms.value, {
      locale: locale.value,
      numberingSystem: numberingSystem.value,
      ...options,
    })

  const bound = run as UsePluralizeReturn
  bound.formatCount = run
  bound.pickForm = (count: number) => pickForm(count, resolvedForms.value, locale.value)
  bound.form = computed(() => (count: number) => bound.pickForm(count))
  bound.numberingSystem = numberingSystem
  return bound
}
