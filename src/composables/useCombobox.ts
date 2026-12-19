/**
 * useCombobox: an Arabic-aware autocomplete input with a listbox popup.
 *
 * Wraps the pure helpers in `combobox.ts` with reactive state: the filtered
 * list follows `items`, `query` and `mode`, the keyboard state machine drives
 * `open` and `active`, the active option scrolls into view after each DOM
 * update, and a localized announcement follows the result count. Nothing
 * touches the DOM on the server, and scope disposal clears everything.
 */
import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentInstance, getCurrentScope, hasInjectionContext, inject, isReadonly, isRef, onScopeDispose, shallowRef, toValue, watch } from 'vue'
import type {
  ComboboxInputAria,
  ComboboxListboxAria,
  ComboboxMode,
  ComboboxOption,
  ComboboxOptionAria,
} from '../combobox'
import { comboboxAnnounce, comboboxAria, comboboxFilter, comboboxKeyboard } from '../combobox'
import { isClient } from '../env'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import type { Direction } from '../types'

/** Options for {@link useCombobox}. */
export interface UseComboboxOptions<T> {
  /** The full option list; a ref or getter, `null` / `undefined` mean none. */
  items: MaybeRefOrGetter<readonly T[] | null | undefined>
  /** Read the searchable text of an item; defaults to the `comboboxFilter` label rules. */
  getLabel?: (item: T, index: number) => string
  /** The currently selected value, compared to items by identity for `aria-selected`. */
  value?: MaybeRefOrGetter<T | null | undefined>
  /**
   * The input text. A writable ref is updated on input; a getter is
   * read-only and the caller owns the text.
   */
  query?: MaybeRefOrGetter<string | null | undefined>
  /** Matching mode; a ref or getter. Defaults to `'contains'`. */
  mode?: MaybeRefOrGetter<ComboboxMode | undefined>
  /** Direction; defaults to the nearest `<RtlProvider>` / `createRtl()` scope, else `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Accessible name shared by the input and the listbox. */
  label?: MaybeRefOrGetter<string | null | undefined>
  /** Locale of the result-count announcement; defaults to the nearest scope's locale, else `'en'`. */
  locale?: MaybeRefOrGetter<string | undefined>
  /** Base id for the ARIA wiring; generated when omitted. */
  id?: string
  /** Called with the committed item and its index in the source array. */
  onSelect?: (item: T, index: number) => void
}

/** Attributes and listeners for the combobox `<input>` (`v-bind="inputProps"`). */
export interface ComboboxInputProps extends ComboboxInputAria {
  id: string
  type: 'text'
  dir: Direction
  value: string
  autocomplete: 'off'
  onInput: (event: Event) => void
  onCompositionend: (event: Event) => void
  onBlur: () => void
  onKeydown: (event: KeyboardEvent) => void
}

/** Attributes for the listbox popup (`v-bind="listboxProps"`). */
export type ComboboxListboxProps = ComboboxListboxAria

/** Attributes and listeners for one option (`v-bind="optionProps(index)"`). */
export interface ComboboxOptionProps extends ComboboxOptionAria {
  onMouseenter: () => void
  onMousedown: (event: MouseEvent) => void
  onClick: () => void
}

/** Reactive state and bindings returned by {@link useCombobox}. */
export interface UseComboboxReturn<T> {
  /** The filtered options, in source order. */
  filtered: ComputedRef<ComboboxOption<T>[]>
  /** Whether the popup is open. */
  open: Ref<boolean>
  /** Active option index in `filtered`, or `null`. */
  active: Ref<number | null>
  /** Ready-to-bind input attributes and listeners. */
  inputProps: ComputedRef<ComboboxInputProps>
  /** Ready-to-bind listbox attributes. */
  listboxProps: ComputedRef<ComboboxListboxProps>
  /** Ready-to-bind attributes and listeners for the option at `index` in `filtered`. */
  optionProps: (index: number) => ComboboxOptionProps
  /** Live-region text for the current result count while open, else `''`. */
  announcement: ComputedRef<string>
}

interface ScopedAppContext {
  _rtlC?: number
}

/** Fallback numbering for use outside a component (no app to scope it to). */
let detachedId = 0

/**
 * Bind an Arabic-aware combobox to your own `<input>` and listbox markup.
 *
 * `filtered` is {@link comboboxFilter} over `items`, `query` and `mode`.
 * Typing opens the popup and resets the active option; ArrowDown / ArrowUp
 * open or move with wrap-around, Home / End jump to the edges, Enter
 * commits through `onSelect` and closes, Escape closes then clears, and
 * ArrowLeft / ArrowRight always reach the caret — in RTL as in LTR. The
 * active option is scrolled into view with `scrollIntoView({ block:
 * 'nearest' })` after each DOM update, client-side only. When the filtered
 * list changes while an option is active, the highlight follows the same item
 * (by identity) to its new position and clears if the item is gone.
 *
 * Blur, Tab and a pointer press outside the input and the listbox close the
 * popup; clicking an option does not, because its `mousedown` is prevented
 * and keeps the focus in the input.
 *
 * `announcement` is {@link comboboxAnnounce} in `locale` (else the scope's) while
 * the popup is open. All listeners are bound through the returned props,
 * so unmount removes them, and scope disposal stops the watchers. On the
 * server no DOM API runs and the popup starts closed.
 *
 * @example
 * const query = ref('')
 * const { filtered, inputProps, listboxProps, optionProps } = useCombobox({
 *   items: ['أَحْمَد', 'خالد', 'فاطمة'],
 *   query,
 *   onSelect: item => { query.value = item },
 * })
 */
export function useCombobox<T>({
  items, getLabel, value, query, mode, dir, label, locale, id, onSelect,
}: UseComboboxOptions<T>): UseComboboxReturn<T> {
  const scope = hasInjectionContext() ? inject(directionScopeKey, null) ?? inject(rtlInstanceKey, null) : null
  // Numbered per app, like useTabs, so every server render of the same tree
  // produces the same ids and hydration finds matching `aria-controls`.
  const instance = getCurrentInstance()
  const baseId = id ?? `rtl-combobox-${instance
    ? ((instance.appContext as ScopedAppContext)._rtlC = ((instance.appContext as ScopedAppContext)._rtlC || 0) + 1)
    : ++detachedId}`
  const open = shallowRef(false)
  const active = shallowRef<number | null>(null)
  let disposed = false
  if (getCurrentScope()) onScopeDispose(() => { disposed = true })

  const filtered = computed(() => comboboxFilter(toValue(items), toValue(query), {
    getLabel,
    mode: toValue(mode),
  }))

  // The list changes while an option is active: the highlight follows the
  // same item to its new position, or clears when that item is gone. It
  // never moves silently to a different item.
  watch(filtered, (list, previous) => {
    if (active.value === null) return
    const before = previous[active.value]
    if (!before) {
      active.value = null
      return
    }
    const same = list.map((entry, position) => ({ entry, position })).filter(({ entry }) => entry.item === before.item)
    const found = same.find(({ entry }) => entry.index === before.index) ?? same[0]
    active.value = found ? found.position : null
  })

  const aria = computed(() => comboboxAria({
    id: baseId,
    open: open.value,
    active: active.value,
    label: toValue(label) ?? undefined,
  }))

  function commit(index: number | null): void {
    if (index === null) return
    const entry = filtered.value[index]
    if (!entry) return
    open.value = false
    active.value = null
    onSelect?.(entry.item, entry.index)
  }

  function applyText(event: Event): void {
    const text = (event.target as HTMLInputElement | null)?.value ?? ''
    if (isRef(query) && !isReadonly(query)) (query as Ref<string>).value = text
    active.value = null
    open.value = true
  }

  function onInput(event: Event): void {
    if (disposed || (event as InputEvent).isComposing) return
    applyText(event)
  }

  // An IME commit may arrive after its last `input` event, which was still
  // flagged as composing; the committed text is applied here.
  function onCompositionend(event: Event): void {
    if (disposed) return
    applyText(event)
  }

  // Some browsers report the composing state only as keyCode 229 on keydown.
  const isComposingKey = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229

  function close(): void {
    open.value = false
    active.value = null
  }

  function onBlur(): void {
    if (!disposed && open.value) close()
  }

  function onKeydown(event: KeyboardEvent): void {
    if (disposed || event.defaultPrevented || isComposingKey(event) || event.ctrlKey || event.metaKey) return
    // Tab leaves the field: close the popup and let the focus move on.
    if (event.key === 'Tab') {
      if (open.value) close()
      return
    }
    if (event.altKey && event.key !== 'ArrowDown') return
    const key = event.altKey ? 'Alt+ArrowDown' : event.key
    const result = comboboxKeyboard(key, {
      open: open.value,
      active: active.value,
      count: filtered.value.length,
      composing: isComposingKey(event),
    })
    const navigation = key === 'ArrowDown' || key === 'ArrowUp' || key === 'Alt+ArrowDown' || key === 'Home' || key === 'End'
    const handled = result.commit || result.close
      || result.open !== open.value || result.active !== active.value
      || (navigation && open.value)
    if (!handled) return
    event.preventDefault()
    open.value = result.open
    active.value = result.active
    if (result.commit) commit(result.active)
  }

  // After Vue patches the options, keep the active one visible. Client only.
  if (isClient) {
    watch(active, (index) => {
      if (index === null || !open.value) return
      const element = document.getElementById(`${baseId}-option-${index}`)
      if (element && typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'nearest' })
    }, { flush: 'post' })
  }

  // A press outside the input and the listbox closes the popup. Options keep
  // the focus in the input (mousedown is prevented), so clicking one is inside.
  if (isClient) {
    const onPress = (event: Event): void => {
      if (disposed || !open.value) return
      const target = event.target as Node | null
      const inside = [baseId, `${baseId}-listbox`].some(id => document.getElementById(id)?.contains(target))
      if (!inside) close()
    }
    watch(open, (isOpen, _was, onCleanup) => {
      if (!isOpen) return
      document.addEventListener('pointerdown', onPress, true)
      onCleanup(() => document.removeEventListener('pointerdown', onPress, true))
    }, { flush: 'post' })
  }

  const inputProps = computed<ComboboxInputProps>(() => ({
    ...aria.value.inputProps,
    id: baseId,
    type: 'text',
    dir: toValue(dir) ?? scope?.dir.value ?? 'ltr',
    value: toValue(query) ?? '',
    autocomplete: 'off',
    onInput,
    onCompositionend,
    onBlur,
    onKeydown,
  }))

  const listboxProps = computed<ComboboxListboxProps>(() => aria.value.listboxProps)

  function optionProps(index: number): ComboboxOptionProps {
    const entry = filtered.value[index]
    const selected = entry !== undefined && entry.item === toValue(value)
    return {
      ...aria.value.optionProps(index, selected),
      onMouseenter() {
        if (!disposed) active.value = index
      },
      onMousedown(event) {
        // Keep focus (and the caret) in the input while clicking an option.
        event.preventDefault()
      },
      onClick() {
        if (!disposed) commit(index)
      },
    }
  }

  const announcement = computed(() => (open.value
    ? comboboxAnnounce(filtered.value.length, toValue(locale) ?? scope?.locale.value ?? 'en')
    : ''))

  return { filtered, open, active, inputProps, listboxProps, optionProps, announcement }
}