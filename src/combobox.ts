/**
 * Arabic-aware combobox (autocomplete) filtering, keyboard state, ARIA
 * bindings and screen-reader announcements.
 *
 * The bug this file exists for: an autocomplete input written for English
 * filters with `label.includes(query)`, so typing `احمد` never finds
 * `أَحْمَد`, `فاطمه` never finds `فَاطِمَة`, and `123` never finds `١٢٣`.
 * Its keyboard handler also grabs ArrowLeft and ArrowRight, which in an
 * RTL input are caret keys, not list keys — the caret stops moving and the
 * user cannot edit the query at all.
 *
 * Scope: deterministic filtering over {@link foldSearchText} keys (with an
 * opt-in typo-tolerant mode built on {@link fuzzyMatch}), a pure keyboard
 * state machine that never intercepts the horizontal arrows in either
 * direction, the ARIA 1.2 combobox/listbox attribute set, and a count
 * announcement with the Arabic dual and plural forms via {@link formatCount}.
 * Everything here is pure, Vue-free and DOM-free: safe during SSR and
 * tree-shakeable on its own.
 */
import type { FuzzyMatchOptions } from './fuzzy'
import { fuzzyMatch } from './fuzzy'
import { formatCount } from './plural'
import { foldSearchText, matchesSearch } from './search'

/** How {@link comboboxFilter} compares the query to each label. */
export type ComboboxMode = 'contains' | 'prefix' | 'fuzzy'

/** One filtered result: the original item and its position in the source array. */
export interface ComboboxOption<T> {
  /** The original item, untouched. */
  item: T
  /** Zero-based index of the item in the array passed to {@link comboboxFilter}. */
  index: number
}

/** Options for {@link comboboxFilter}. */
export interface ComboboxFilterOptions<T> {
  /**
   * Read the searchable text of an item. Defaults to the item itself for
   * strings, then to a string `label`, `name` or `text` property.
   */
  getLabel?: (item: T, index: number) => string | null | undefined
  /**
   * `'contains'` matches a folded substring anywhere in the label,
   * `'prefix'` only at its start, and `'fuzzy'` tolerates typos through
   * {@link fuzzyMatch} (default threshold `0.6`, minimum query length `2`).
   * @default 'contains'
   */
  mode?: ComboboxMode
  /**
   * Maximum number of results.
   * @default 50
   */
  limit?: number
}

/** State read by {@link comboboxKeyboard}. */
export interface ComboboxKeyboardState {
  /** Whether the listbox popup is open. */
  open: boolean
  /** Index of the active option in the filtered list, or `null`. */
  active: number | null
  /** Number of options currently in the filtered list. */
  count: number
  /** Indexes of disabled options; arrow keys, Home and End skip them. */
  disabled?: readonly number[]
  /**
   * When `true`, opening the popup with ArrowDown, ArrowUp or Alt+ArrowDown
   * also activates the first (ArrowDown, Alt+ArrowDown) or last (ArrowUp)
   * enabled option. When `false`, opening leaves `active` untouched.
   * @default false
   */
  autoSelect?: boolean
  /**
   * `true` while an IME composition is in progress; every key is then left
   * to the composition and nothing is handled.
   * @default false
   */
  composing?: boolean
}

/** The state to apply after {@link comboboxKeyboard}. */
export interface ComboboxKeyboardResult {
  /** The popup state to apply. */
  open: boolean
  /** The active option index to apply, or `null`. */
  active: number | null
  /** `true` when Enter committed the active option. */
  commit: boolean
  /** `true` when the popup must close (Enter commit, or Escape). */
  close: boolean
}

/** Options for {@link comboboxAria}. */
export interface ComboboxAriaOptions {
  /** Base id; the listbox gets `${id}-listbox` and option `i` gets `${id}-option-${i}`. */
  id: string
  /** Whether the listbox popup is open. */
  open: boolean
  /** Index of the active option, or `null`. */
  active: number | null
  /** Accessible name shared by the input and the listbox. */
  label?: string
  /** Mark the listbox `aria-multiselectable` for multi-select pickers. */
  multiple?: boolean
}

/** ARIA attributes for the combobox `<input>`. */
export interface ComboboxInputAria {
  'role': 'combobox'
  'aria-expanded': 'true' | 'false'
  'aria-controls': string
  'aria-activedescendant'?: string
  'aria-autocomplete': 'list'
  'aria-label'?: string
}

/** ARIA attributes for the listbox popup. */
export interface ComboboxListboxAria {
  'id': string
  'role': 'listbox'
  'aria-label'?: string
  'aria-multiselectable'?: 'true'
}

/** ARIA attributes for one option. */
export interface ComboboxOptionAria {
  'id': string
  'role': 'option'
  'aria-selected': 'true' | 'false'
  'aria-disabled'?: 'true'
}

/** The three attribute groups returned by {@link comboboxAria}. */
export interface ComboboxAria {
  /** Bind on the `<input>` (`v-bind="inputProps"`). */
  inputProps: ComboboxInputAria
  /** Bind on the listbox popup (`v-bind="listboxProps"`). */
  listboxProps: ComboboxListboxAria
  /** Bind on option `index` (`v-bind="optionProps(index, selected, disabled)"`). */
  optionProps: (index: number, selected: boolean, disabled?: boolean) => ComboboxOptionAria
}

const DEFAULT_LIMIT = 50

function resolveLimit(limit: unknown): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) return DEFAULT_LIMIT
  return Math.floor(limit)
}

function defaultLabel(item: unknown): string {
  if (typeof item === 'string') return item
  if (item !== null && typeof item === 'object') {
    const record = item as Record<string, unknown>
    for (const key of ['label', 'name', 'text'] as const) {
      const value = record[key]
      if (typeof value === 'string') return value
    }
  }
  return ''
}

function readLabel<T>(
  item: T,
  index: number,
  getLabel: ComboboxFilterOptions<T>['getLabel'],
): string {
  if (typeof getLabel !== 'function') return defaultLabel(item)
  try {
    const value = getLabel(item, index)
    return typeof value === 'string' ? value : ''
  }
  catch {
    return ''
  }
}

/**
 * Filter `items` against `query` with Arabic folding, in source order.
 *
 * Both sides are folded with {@link foldSearchText} first, so harakat,
 * tatweel, bidi controls, alef and hamza variants, ta marbuta, alef maqsura,
 * Persian letters and Arabic-Indic / Persian digits never block a match:
 * `احمد` finds `أَحْمَد`, `فاطمه` finds `فَاطِمَة`, and `123` finds `١٢٣`.
 *
 * - `'contains'` (default) keeps items whose folded label contains the
 *   folded query ({@link matchesSearch}).
 * - `'prefix'` keeps items whose folded label starts with the folded query.
 * - `'fuzzy'` ranks with {@link fuzzyMatch} (default threshold `0.6`,
 *   minimum folded query length `2`), then restores source order.
 *
 * An empty query — or one that folds away to nothing, such as a
 * diacritics-only `ًٌٍ` — returns every item up to `limit` (default `50`).
 * Results are `{ item, index }` pairs where `index` is the position in the
 * original array, always ascending. `null` and `undefined` items are
 * skipped, a `limit` below `1` returns `[]`, and the function never throws.
 *
 * @example
 * comboboxFilter(['أَحْمَد', 'خالد', 'فاطمة'], 'احمد')
 * // => [{ item: 'أَحْمَد', index: 0 }]
 * comboboxFilter(['١٢٣ شارع', '٤٥٦ طريق'], '123')
 * // => [{ item: '١٢٣ شارع', index: 0 }]
 */
export function comboboxFilter<T>(
  items: readonly T[] | null | undefined,
  query: string | null | undefined,
  options: ComboboxFilterOptions<T> = {},
): ComboboxOption<T>[] {
  try {
    if (!Array.isArray(items) || !items.length) return []
    const limit = resolveLimit(options?.limit)
    if (limit < 1) return []
    const mode: ComboboxMode = options?.mode === 'prefix' || options?.mode === 'fuzzy'
      ? options.mode
      : 'contains'
    const text = typeof query === 'string' ? query : ''
    const foldedQuery = foldSearchText(text)
    const getLabel = options?.getLabel

    // An empty or marks-only query lists everything, in source order.
    if (!foldedQuery) {
      const all: ComboboxOption<T>[] = []
      for (let index = 0; index < items.length && all.length < limit; index++) {
        const item = items[index]
        if (item === null || item === undefined) continue
        all.push({ item, index })
      }
      return all
    }

    if (mode === 'fuzzy') {
      const ranked = fuzzyMatch(text, items, {
        getText: getLabel as FuzzyMatchOptions<T>['getText'],
        limit: items.length,
      })
      return ranked
        .sort((a, b) => a.index - b.index)
        .slice(0, limit)
        .map(({ item, index }) => ({ item, index }))
    }

    const results: ComboboxOption<T>[] = []
    for (let index = 0; index < items.length && results.length < limit; index++) {
      const item = items[index]
      if (item === null || item === undefined) continue
      const label = readLabel(item, index, getLabel)
      const hit = mode === 'prefix'
        ? foldSearchText(label).startsWith(foldedQuery)
        : matchesSearch(label, text)
      if (hit) results.push({ item, index })
    }
    return results
  }
  catch {
    return []
  }
}

/** First enabled index at or after `from`, wrapping; `-1` when none exists. */
function nextEnabled(count: number, disabled: readonly number[], from: number, step: 1 | -1): number {
  for (let i = 0; i < count; i++) {
    const index = ((from + step * (i + 1)) % count + count) % count
    if (!disabled.includes(index)) return index
  }
  return -1
}

function edgeEnabled(count: number, disabled: readonly number[], end: 'first' | 'last'): number | null {
  if (end === 'first') {
    for (let i = 0; i < count; i++) if (!disabled.includes(i)) return i
  }
  else {
    for (let i = count - 1; i >= 0; i--) if (!disabled.includes(i)) return i
  }
  return null
}

/**
 * Interpret one key for a combobox input without touching the DOM.
 *
 * `key` is a `KeyboardEvent.key`; pass `'Alt+ArrowDown'` for the Alt
 * combination. The result is the state to apply — `{ open, active, commit,
 * close }` — and unhandled keys return the input state unchanged with
 * `commit: false` and `close: false`, so the caller can decide whether to
 * `preventDefault()`.
 *
 * - **ArrowDown** opens the popup, or moves to the next enabled option with
 *   wrap-around. **ArrowUp** does the same upward. With `autoSelect`,
 *   opening also activates the first (down) or last (up) enabled option.
 * - **Alt+ArrowDown** opens the popup without moving.
 * - **Home** / **End** jump to the first / last enabled option, only while
 *   open.
 * - **Enter** commits (`commit: true`, `close: true`) only while open with
 *   an active, enabled option; otherwise it is left to the form.
 * - **Escape** closes first, then clears: the first press closes the popup
 *   keeping `active`, the next press (already closed) clears `active` to
 *   `null`. With nothing open and nothing active it is not handled.
 * - **ArrowLeft** and **ArrowRight** are never intercepted in any direction:
 *   inside a text input they move the caret, in RTL as in LTR.
 * - `composing: true` (IME) handles nothing.
 *
 * Disabled indexes are skipped by every move; a list with no enabled
 * options keeps `active` as it is. An `active` index outside `0..count - 1`
 * is treated as unset by the moves.
 */
export function comboboxKeyboard(
  key: string,
  { open, active, count, disabled = [], autoSelect = false, composing = false }: ComboboxKeyboardState,
): ComboboxKeyboardResult {
  const unchanged: ComboboxKeyboardResult = { open, active, commit: false, close: false }
  if (composing) return unchanged

  const total = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
  const valid = active !== null && Number.isInteger(active) && active >= 0 && active < total
  const current = valid ? active : null

  switch (key) {
    case 'ArrowDown':
    case 'ArrowUp': {
      const step = key === 'ArrowDown' ? 1 : -1
      if (!open) {
        const edge = autoSelect ? edgeEnabled(total, disabled, step === 1 ? 'first' : 'last') : null
        return { open: true, active: autoSelect ? edge : active, commit: false, close: false }
      }
      if (total === 0) return unchanged
      const from = current ?? (step === 1 ? -1 : 0)
      const next = nextEnabled(total, disabled, from, step)
      return { open: true, active: next === -1 ? active : next, commit: false, close: false }
    }
    case 'Alt+ArrowDown': {
      if (open) return unchanged
      const edge = autoSelect ? edgeEnabled(total, disabled, 'first') : null
      return { open: true, active: autoSelect ? edge : active, commit: false, close: false }
    }
    case 'Home':
    case 'End': {
      if (!open) return unchanged
      return { open: true, active: edgeEnabled(total, disabled, key === 'Home' ? 'first' : 'last'), commit: false, close: false }
    }
    case 'Enter': {
      if (!open || current === null || disabled.includes(current)) return unchanged
      return { open: false, active: current, commit: true, close: true }
    }
    case 'Escape': {
      if (open) return { open: false, active, commit: false, close: true }
      if (active !== null) return { open: false, active: null, commit: false, close: true }
      return unchanged
    }
    // ArrowLeft and ArrowRight (and every other key) belong to the input:
    // they move the caret in both directions and are never intercepted.
    default:
      return unchanged
  }
}

/**
 * The ARIA 1.2 combobox pattern as three ready-to-bind attribute groups.
 *
 * `inputProps` carries `role="combobox"`, `aria-expanded`, `aria-controls`
 * (pointing at `${id}-listbox`), `aria-autocomplete="list"`, and
 * `aria-activedescendant` (pointing at `${id}-option-${active}`) only while
 * open with an active option. `listboxProps` carries the matching `id` and
 * `role="listbox"`, plus `aria-multiselectable="true"` when `multiple`.
 * `optionProps(index, selected, disabled)` returns the option `id`,
 * `role="option"`, `aria-selected`, and `aria-disabled="true"` when
 * disabled. A `label` becomes `aria-label` on both the input and the
 * listbox. Focus stays on the input; the active option is announced
 * through `aria-activedescendant`, never through DOM focus.
 */
export function comboboxAria({ id, open, active, label, multiple = false }: ComboboxAriaOptions): ComboboxAria {
  const listboxId = `${id}-listbox`
  const inputProps: ComboboxInputAria = {
    'role': 'combobox',
    'aria-expanded': open ? 'true' : 'false',
    'aria-controls': listboxId,
    'aria-autocomplete': 'list',
  }
  if (open && active !== null && Number.isInteger(active) && active >= 0) {
    inputProps['aria-activedescendant'] = `${id}-option-${active}`
  }
  if (label !== undefined) inputProps['aria-label'] = label

  const listboxProps: ComboboxListboxAria = { id: listboxId, role: 'listbox' }
  if (label !== undefined) listboxProps['aria-label'] = label
  if (multiple) listboxProps['aria-multiselectable'] = 'true'

  return {
    inputProps,
    listboxProps,
    optionProps(index, selected, disabled = false) {
      const attrs: ComboboxOptionAria = {
        id: `${id}-option-${index}`,
        role: 'option',
        'aria-selected': selected ? 'true' : 'false',
      }
      if (disabled) attrs['aria-disabled'] = 'true'
      return attrs
    },
  }
}

/** Arabic result-count forms: singular, dual, 3–10, 11+ and the rest. */
const ARABIC_COUNT_FORMS = {
  one: 'نتيجة واحدة',
  two: 'نتيجتان',
  few: '{n} نتائج',
  many: '{n} نتيجة',
  other: '{n} نتيجة',
} as const

/** English result-count forms. */
const ENGLISH_COUNT_FORMS = {
  one: '{n} result',
  other: '{n} results',
} as const

/**
 * Live-region text announcing how many options the popup lists.
 *
 * Arabic locales (`ar`, `ar-EG`, …) get the grammatical count through
 * {@link formatCount}: `نتيجة واحدة` for 1, the dual `نتيجتان` for 2,
 * `{n} نتائج` for 3–10 and `{n} نتيجة` for 11+, with Arabic-Indic digits
 * (unless the locale tag names another numbering system) and a Unicode
 * isolate around the number. Other locales get `1 result` / `{n} results`
 * with the locale's own digits. A count of `0` announces that there are no
 * results (`لا توجد نتائج` / `No results`); a negative or non-finite count
 * returns `''` — an empty live region announces nothing. Never throws.
 *
 * @example
 * comboboxAnnounce(2, 'ar') // 'نتيجتان'
 * comboboxAnnounce(11, 'ar') // '\u2068١١\u2069 نتيجة'
 * comboboxAnnounce(1, 'en') // '\u20681\u2069 result'
 * comboboxAnnounce(0, 'ar') // 'لا توجد نتائج'
 */
export function comboboxAnnounce(count: number, locale = 'en'): string {
  try {
    if (!Number.isFinite(count) || count < 0) return ''
    const tag = typeof locale === 'string' && locale.trim() ? locale.trim() : 'en'
    const arabic = /^ar(?:[-_]|$)/i.test(tag)
    if (count === 0) return arabic ? 'لا توجد نتائج' : 'No results'
    return formatCount(count, arabic ? ARABIC_COUNT_FORMS : ENGLISH_COUNT_FORMS, {
      locale: tag,
      numberingSystem: arabic ? 'arab' : undefined,
    })
  }
  catch {
    return ''
  }
}