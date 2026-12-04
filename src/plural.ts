/**
 * Count-aware Arabic messages.
 *
 * The bug this file exists for: an Arabic label that changes only the number -
 * `{n} ملفات` for every count - is wrong the moment the count changes. Arabic
 * has six CLDR plural categories, not two:
 *
 * - `zero` for `0`
 * - `one` for `1`
 * - `two` for `2`
 * - `few` for `3`–`10` and `103`–`110`, …
 * - `many` for `11`–`99` and `111`–`199`, …
 * - `other` for `100`, `101`, `102`, fractions, and the rest
 *
 * `Intl.PluralRules` knows those rules for every locale, but it only returns
 * the category (`'few'`, `'many'`, …), not a sentence. These helpers turn the
 * category into the form a message needs, and put a correctly formatted,
 * isolated number into it.
 *
 * Pure functions, zero Vue imports, no DOM access and no network: safe during
 * SSR and tree-shakeable on their own.
 */
import type { NumberFormatOptions, PluralForms } from './format'
import { formatNumber } from './format'

export type { PluralForms } from './format'
/** Alias for the category-keyed form map, for call sites that prefer a count name. */
export type CountForms = PluralForms

/** A CLDR plural category. Arabic uses all six. */
export type PluralCategory = Intl.LDMLPluralRule

/**
 * Options for {@link formatCount}: the shared number-formatting options
 * (`locale`, `numberingSystem`, `isolate` and any `Intl.NumberFormatOptions`)
 * plus the plural rules used to choose the form.
 */
export interface FormatCountOptions extends NumberFormatOptions {
  /**
   * Rules that pick the form: `'cardinal'` (default) counts things; `'ordinal'`
   * ranks them. Number formatting itself is unaffected.
   */
  type?: 'cardinal' | 'ordinal'
}

/** Upper bound on the `Intl.PluralRules` instances this module keeps. */
export const PLURAL_CACHE_LIMIT = 32

/**
 * The LRU of `Intl.PluralRules` instances. `format.ts` keeps its own cache
 * private, so this module keeps a small one for the same reason: constructing
 * a rules object is the expensive part, and a locale-switching app should not
 * rebuild it on every render.
 */
const rulesCache = /*#__PURE__*/ new Map<string, Intl.PluralRules | null>()

/** Inspect the plural-rules cache. Test helper; not part of the public contract. */
export function pluralCacheStats(): { size: number, limit: number } {
  return { size: rulesCache.size, limit: PLURAL_CACHE_LIMIT }
}

/** Empty the plural-rules cache. Test helper; not part of the public contract. */
export function resetPluralCache(): void {
  rulesCache.clear()
}

function normaliseLocale(locale: string | undefined | null): string {
  if (typeof locale !== 'string') return 'en'
  const tag = locale.trim().replace(/_/g, '-')
  return tag || 'en'
}

function localeCandidates(locale: string): string[] {
  const base = normaliseLocale(locale)
  const language = base.split('-')[0] || 'en'
  return [...new Set([base, language, 'en'])]
}

function makeRules(locale: string, type: 'cardinal' | 'ordinal'): Intl.PluralRules | null {
  if (typeof Intl === 'undefined' || typeof Intl.PluralRules !== 'function') return null
  for (const candidate of localeCandidates(locale)) {
    try {
      return new Intl.PluralRules(candidate, { type })
    }
    catch {
      continue
    }
  }
  try {
    return new Intl.PluralRules('en', { type })
  }
  catch {
    return null
  }
}

function getRules(locale: string, type: 'cardinal' | 'ordinal'): Intl.PluralRules | null {
  const key = `${normaliseLocale(locale)}|${type}`
  const cached = rulesCache.get(key)
  if (cached !== undefined) return cached
  const rules = makeRules(locale, type)
  if (rulesCache.size >= PLURAL_CACHE_LIMIT) rulesCache.delete(rulesCache.keys().next().value!)
  rulesCache.set(key, rules)
  return rules
}

/** The `forms.other` template when it is a usable string, else `''`. */
function fallbackForm(forms: PluralForms | null | undefined): string {
  return forms && typeof forms.other === 'string' ? forms.other : ''
}

/** The category for `n`, or `'other'` when it cannot be selected. */
function selectCategory(n: number, locale: string, type: 'cardinal' | 'ordinal'): PluralCategory {
  if (!Number.isFinite(n)) return 'other'
  const rules = getRules(locale, type)
  if (!rules) return 'other'
  try {
    return rules.select(Math.abs(n)) as PluralCategory
  }
  catch {
    return 'other'
  }
}

/** The form selected for `n`, or `forms.other` when that category has none. */
function formFor(
  n: number,
  forms: PluralForms | null | undefined,
  locale: string,
  type: 'cardinal' | 'ordinal',
): string {
  const other = fallbackForm(forms)
  if (!other) return ''
  const chosen = forms?.[selectCategory(n, locale, type)]
  return typeof chosen === 'string' && chosen ? chosen : other
}

/**
 * The CLDR plural category for `n` in `locale`.
 *
 * The sign is ignored when choosing the category (`-3` is `few` in Arabic,
 * like `3`) but kept by {@link formatCount} in the number it writes. Fractions
 * follow the locale's CLDR rule, which for Arabic means `other`: `1.5` is
 * `other`, never `one` or `few`. `NaN`, `Infinity` and anything that is not a
 * finite number return `'other'` and never throw.
 *
 * @example
 * pluralCategory(0, 'ar') // 'zero'
 * pluralCategory(2, 'ar') // 'two'
 * pluralCategory(11, 'ar') // 'many'
 * pluralCategory(100, 'ar') // 'other'
 * pluralCategory(-3, 'ar') // 'few'
 * pluralCategory(1, 'en') // 'one'
 */
export function pluralCategory(n: number, locale?: string): PluralCategory {
  return selectCategory(n, normaliseLocale(locale), 'cardinal')
}

/**
 * Pick the message form for `n` and return it unchanged, `{n}` placeholder
 * included.
 *
 * Use this when the number is formatted somewhere else - a translation
 * pipeline that already owns the number, or a template that needs the raw
 * markup. If the selected category has no form, `forms.other` is returned; a
 * missing/empty `forms.other` returns `''`. Bad input (`NaN`, `Infinity`, a
 * non-number) selects the `other` form and never throws.
 *
 * @example
 * const files = { zero: 'لا ملفات', one: 'ملف واحد', two: 'ملفان', few: '{n} ملفات', many: '{n} ملفًا', other: '{n} ملف' }
 * pickForm(11, files, 'ar') // '{n} ملفًا'
 * pickForm(2, { one: '{n} day', other: '{n} days' }, 'en') // '{n} days'
 */
export function pickForm(n: number, forms: PluralForms, locale?: string): string {
  return formFor(n, forms, normaliseLocale(locale), 'cardinal')
}

/** Safe `String(value)` that never throws (e.g. on a hostile `toString`). */
function rawValue(value: unknown): string {
  try {
    return String(value)
  }
  catch {
    return ''
  }
}

/**
 * Fill the selected form's `{n}` placeholders with `n` formatted in the
 * locale's numbering system and isolated so it keeps its place in RTL text.
 *
 * The category comes from `Intl.PluralRules` (see {@link pluralCategory}), so
 * the noun agrees with the number; the number itself goes through the existing
 * `formatNumber()`, which means `locale`, `numberingSystem` (`'latn'`,
 * `'arab'`, `'arabext'`, …) and the other `Intl.NumberFormatOptions` behave
 * exactly as they do elsewhere in the library. Every `{n}` is replaced; text
 * without `{n}` is returned unchanged.
 *
 * By default the formatted number is wrapped in a first-strong isolate
 * (FSI ... PDI), so `١١ ملفًا` reads with the number in the right place even
 * inside a `dir="rtl"` paragraph next to Latin text. Pass `isolate: false` to
 * turn that off, or a direction (`'ltr'` / `'rtl'` / `'auto'`) to choose the
 * isolate explicitly.
 *
 * A missing category falls back to `forms.other`; a missing/empty
 * `forms.other` returns `''`. The function never throws on a bad count:
 * `NaN`, `Infinity` and non-numbers still choose `other` and are written as
 * the raw value (`'NaN'`, `'Infinity'`, `'12 files'` for the string `'12'`),
 * without number formatting or isolation. A runtime without
 * `Intl.PluralRules` also uses `other`.
 *
 * @example
 * const files = { zero: 'لا ملفات', one: 'ملف واحد', two: 'ملفان', few: '{n} ملفات', many: '{n} ملفًا', other: '{n} ملف' }
 * formatCount(11, files, { locale: 'ar' })    // '\u2068١١\u2069 ملفًا'
 * formatCount(3, files, { locale: 'ar-EG', numberingSystem: 'latn' })
 * // '\u20683\u2069 ملفات'
 * formatCount(1, { one: '{n} day', other: '{n} days' }, { locale: 'en' })
 * // '\u20681\u2069 day'
 * formatCount(2, { one: '{n} day', other: '{n} days' }, { locale: 'en', isolate: false })
 * // '2 days'
 * formatCount(NaN, { other: '{n} items' }) // 'NaN items'
 */
export function formatCount(
  n: number,
  forms: PluralForms,
  options: FormatCountOptions = {},
): string {
  const {
    locale = 'en',
    type = 'cardinal',
    isolate = true,
    ...numberOptions
  } = options || {}
  const form = formFor(n, forms, normaliseLocale(locale), type)
  if (!form) return ''

  if (!Number.isFinite(n)) return form.replace(/\{n\}/g, () => rawValue(n))

  let value: string
  try {
    value = formatNumber(n, {
      ...numberOptions,
      locale,
      isolate,
    })
  }
  catch {
    // A bad Intl option must not take a render down with it.
    value = rawValue(n)
  }
  return form.replace(/\{n\}/g, () => value)
}
