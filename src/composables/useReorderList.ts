import type { ComputedRef, MaybeRefOrGetter, Ref, VNodeRef } from 'vue'
import { computed, hasInjectionContext, inject, nextTick, shallowRef, toValue, watch } from 'vue'
import { directionScopeKey } from '../keys'
import { RTL_LANGUAGES } from '../locale'
import { clampReorderIndex, moveItem, reorderAnnouncement, reorderKey, reorderLanguage } from '../reorder'
import type { ReorderAnnouncement, ReorderOrientation } from '../reorder'
import type { Direction } from '../types'

export type ReorderItemKey = string | number | symbol

export interface ReorderChange<T> {
  /** Zero-based indices in the original and final orders, respectively. */
  from: number
  to: number
  items: T[]
}

export interface UseReorderListOptions<T, K extends ReorderItemKey = ReorderItemKey> {
  getKey: (item: T) => K
  /** Defaults to the handle's aria-label or text, then the item's key. */
  getLabel?: (item: T) => string
  orientation?: MaybeRefOrGetter<ReorderOrientation | undefined>
  columns?: MaybeRefOrGetter<number | undefined>
  dir?: MaybeRefOrGetter<Direction | undefined>
  locale?: MaybeRefOrGetter<string | undefined>
  /** Commit the new order yourself instead of writing to the input ref. */
  onReorder?: (change: ReorderChange<T>) => void
}

export interface ReorderItemProps {
  ref: VNodeRef
  tabindex: 0 | -1
  'data-grabbed': 'true' | undefined
  'aria-roledescription': string
  onFocus: () => void
  onKeydown: (event: KeyboardEvent) => void
}

export interface UseReorderListReturn<T, K extends ReorderItemKey = ReorderItemKey> {
  /** Render this order, even before the change is committed. */
  items: ComputedRef<readonly T[]>
  grabbedKey: ComputedRef<K | null>
  announcement: ComputedRef<string>
  itemProps: (key: K) => ReorderItemProps
  grab: (key: K) => void
  drop: () => void
  abort: () => void
  moveBy: (offset: number) => void
  moveTo: (index: number) => void
}

// The direction fallback only needs the parsed locale subtags, not a full
// BCP-47 validator. An explicit script still wins over the default language.
function localeDirection(tag: string): Direction {
  try {
    const { language, script, region } = new Intl.Locale(tag.trim().replace(/_/g, '-'))
    if (script ? /^(Adlm|Arab|Aran|Hebr|Nkoo|Rohg|Syrc|Thaa|Yezi)$/.test(script)
      : RTL_LANGUAGES.has(language) || (language === 'uz' && region === 'AF')) return 'rtl'
  }
  catch { /* Invalid locale. */ }
  return 'ltr'
}

/** Preview keyboard reordering without writing to the model before drop. */
export function useReorderList<T, K extends ReorderItemKey>(
  model: Ref<T[]>,
  options: UseReorderListOptions<T, K>,
): UseReorderListReturn<T, K> {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const locale = () => toValue(options.locale) ?? context?.locale.value ?? 'en'
  const dir = () => toValue(options.dir) ?? context?.dir.value ?? localeDirection(locale())
  const keys = computed(() => {
    // Track replacements and in-place edits, including key changes on reactive items.
    const list = model.value.map(item => options.getKey(item))
    if (new Set(list).size !== list.length) throw new RangeError('Duplicate reorder key')
    return list
  })
  type Session = { keys: K[]; key: K; from: number; to: number; label: string }
  const session = shallowRef<Session | null>(null)
  const current = () => session.value?.keys === keys.value ? session.value : null
  const items = computed(() => {
    const state = current()
    return state ? moveItem(model.value, state.from, state.to) : model.value
  })
  const grabbedKey = computed(() => current()?.key ?? null)
  const message = shallowRef('')
  const announcement = computed(() => message.value)
  const active = shallowRef(keys.value[0])
  const tabKey = () => keys.value.includes(active.value!) ? active.value : keys.value[0]
  const handles = new Map<K, HTMLElement>()

  function refocus(key: K, previous = key): void {
    const handle = handles.get(previous)
    if (!handle) return
    const root = handle.getRootNode() as Document | ShadowRoot
    if (root.activeElement !== handle) return
    void nextTick(() => {
      // A keyed DOM move may blur the handle. Don't steal focus from another control.
      const focused = root.activeElement
      if (tabKey() === key && (!focused || focused === handle || focused === handle.ownerDocument.body)) handles.get(key)?.focus()
    })
  }

  function announce(type: ReorderAnnouncement['type'], { label, from, to, keys }: Session): void {
    const position = (type === 'abort' ? from : to) + 1
    message.value = reorderAnnouncement({ type, label, position, total: keys.length }, { locale: locale() })
  }

  function finish(commit: boolean, restoreFocus = true): void {
    const state = session.value
    if (!state) return
    const { from, to, key } = state
    commit = commit && state === current()
    const next = commit && to !== from ? items.value : null
    session.value = null
    announce(commit ? 'drop' : 'abort', state)
    if (next) {
      if (options.onReorder) options.onReorder({ from, to, items: next })
      else model.value = next
    }
    if (restoreFocus) refocus(key)
  }

  // Batch in-place writes (e.g. reverse/splice). Reads and commands already
  // discard a stale preview via current(), before this watcher runs.
  watch(keys, () => { if (!current()) finish(false) })

  function grab(key: K): void {
    if (current()) return
    const order = keys.value
    const from = order.indexOf(key)
    if (from === -1) return
    const handle = handles.get(key)
    const label = options.getLabel?.(model.value[from]!) ?? (handle?.getAttribute('aria-label') || handle?.textContent?.trim() || String(key))
    active.value = key
    const state = { keys: order, key, from, to: from, label }
    session.value = state
    announce('grab', state)
  }

  function moveTo(index: number): void {
    const state = current()
    if (!state || Number.isNaN(index)) return
    const to = clampReorderIndex(index, state.keys.length)
    if (to !== state.to) {
      session.value = { ...state, to }
      refocus(state.key)
    }
    if (to !== Math.trunc(index)) announce('boundary', session.value!)
    else if (to !== state.to) announce('move', session.value!)
  }

  function moveBy(offset: number): void {
    moveTo((current()?.to ?? 0) + offset)
  }

  function onKeydown(key: K, event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229
      || event.ctrlKey || event.altKey || event.metaKey || (event.shiftKey && event.key !== 'Tab')) return
    if (event.target !== event.currentTarget) return
    const state = current()
    if (state && event.key === 'Tab') return finish(false, false)
    if (state && event.key === 'Escape') {
      event.preventDefault()
      return finish(false)
    }
    if (state && state.key !== key) return
    const order = keys.value
    const index = order.indexOf(key)
    if (index === -1) return
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) {
        if (state) finish(true)
        else grab(key)
      }
      return
    }
    const action = reorderKey(event.key, { dir: dir(), orientation: toValue(options.orientation), columns: toValue(options.columns) })
    if (!action) return
    event.preventDefault()
    const to = action.type === 'edge' ? (action.to === 'first' ? 0 : order.length - 1) : (state?.to ?? index) + action.offset
    if (state) return moveTo(to)
    const next = order[clampReorderIndex(to, order.length)]!
    if (next !== key) {
      active.value = next
      refocus(next, key)
    }
  }

  function itemProps(key: K): ReorderItemProps {
    return {
      ref: (el) => {
        if (el && 'focus' in el) handles.set(key, el as HTMLElement)
        else handles.delete(key)
      },
      tabindex: key === tabKey() ? 0 : -1,
      'data-grabbed': key === grabbedKey.value ? 'true' : undefined,
      'aria-roledescription': reorderLanguage(locale()) === 'ar' ? 'عنصر قابل لإعادة الترتيب' : 'Reorderable item',
      onFocus: () => { if (!current()) active.value = key },
      onKeydown: event => onKeydown(key, event),
    }
  }

  return { items, grabbedKey, announcement, itemProps, grab, drop: () => finish(true), abort: () => finish(false), moveBy, moveTo }
}
