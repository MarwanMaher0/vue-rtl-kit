import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, nextTick, readonly, shallowRef, toValue, watch } from 'vue'
import { isClient } from '../env'
import { directionScopeKey, rtlInstanceKey } from '../keys'
import { getScrollInline, scrollToInline } from '../scroll'
import type { Direction } from '../types'
import type { VirtualAlign, VirtualAxis, VirtualItemSize, VirtualItemStyle, VirtualRange } from '../virtuallist'
import { scrollOffsetFor, virtualItemStyle, virtualKeyboard, virtualRange } from '../virtuallist'

export interface UseVirtualListOptions {
  /** Number of items. */
  count: MaybeRefOrGetter<number>
  /** Size of every item in pixels along the axis, one size per item, or `(index) => size`. */
  itemSize: MaybeRefOrGetter<VirtualItemSize>
  /** Items rendered beyond each edge of the viewport. Default `3`. */
  overscan?: MaybeRefOrGetter<number | undefined>
  /** Space between two items, in pixels. Default `0`. */
  gap?: MaybeRefOrGetter<number | undefined>
  /** `'inline'` for a horizontal list, `'block'` for a vertical one. Default `'block'`. */
  axis?: MaybeRefOrGetter<VirtualAxis | undefined>
  /** Defaults to the nearest `<RtlProvider>` or `createRtl()` direction, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /**
   * The visible size along the axis in pixels, used until the container is measured
   * (and when it measures `0`). Give it for server rendering: without it the server
   * renders only the overscan items, because nothing is measured there. Default `0`.
   */
  viewportSize?: MaybeRefOrGetter<number | undefined>
  /** The scroll container, usually a template ref. */
  container?: MaybeRefOrGetter<HTMLElement | null | undefined>
}

/** One rendered item. */
export interface VirtualListItem {
  index: number
  /** Pixels from the start edge of the list (the right edge in RTL). */
  offset: number
  size: number
  /** `true` for the item the keyboard is on. */
  active: boolean
  /** Logical absolute placement inside the spacer. */
  style: VirtualItemStyle
}

export interface VirtualScrollToIndexOptions {
  /** Default `'start'`: the item's start edge meets the viewport's, which is the right edge in RTL. */
  align?: VirtualAlign
  behavior?: ScrollBehavior
}

export interface UseVirtualListReturn {
  /** The items to render, in index order. The active item is always included. */
  items: ComputedRef<VirtualListItem[]>
  /** Size of the whole list in pixels: give it to the spacer inside the container. */
  totalSize: ComputedRef<number>
  /** The rendered window, before the active item is added. */
  range: ComputedRef<VirtualRange>
  /** The resolved direction. */
  dir: ComputedRef<Direction>
  /** Distance scrolled from the start edge, never negative, also in RTL. */
  offset: Readonly<Ref<number>>
  /** Index of the item the keyboard moves from. */
  activeIndex: Ref<number>
  /** Bind to the container's `scroll` event. */
  onScroll: () => void
  /** Scroll an item into view, measured from the start edge in both directions. */
  scrollToIndex: (index: number, options?: VirtualScrollToIndexOptions) => void
  /**
   * Bind to the container's `keydown`. The arrows follow the direction, and
   * focus moves to the new item when it was inside an item with `data-index`.
   */
  onKeydown: (event: KeyboardEvent) => void
  /** Bind to the container's `focusin`, so a clicked or tabbed item becomes the active one. */
  onFocusin: (event: FocusEvent) => void
}

const EDITABLE = 'input,textarea,select,[contenteditable]:not([contenteditable="false"])'

/**
 * A virtual list for your own markup. Offsets are measured from the start
 * edge with `getScrollInline`, so an RTL scroller's negative `scrollLeft` never
 * reaches the maths, and items are placed with logical insets. The logical
 * offset is kept when the direction changes. Nothing is measured on the
 * server; the first render shows the item at the offset plus the overscan,
 * or the window of `viewportSize` when you give it.
 */
export function useVirtualList(options: UseVirtualListOptions): UseVirtualListReturn {
  const context = hasInjectionContext()
    ? inject(directionScopeKey, null) || inject(rtlInstanceKey, null)
    : null
  const dir = computed<Direction>(() => (toValue(options.dir) || (context && context.dir.value)) === 'rtl' ? 'rtl' : 'ltr')
  const axis = computed<VirtualAxis>(() => toValue(options.axis) === 'inline' ? 'inline' : 'block')
  const count = computed(() => {
    const value = toValue(options.count)
    return value > 0 && Number.isFinite(value) ? Math.floor(value) : 0
  })
  const sizes = computed(() => toValue(options.itemSize))
  const gap = computed(() => {
    const value = toValue(options.gap)
    return value! > 0 && Number.isFinite(value) ? value! : 0
  })

  const offset = shallowRef(0)
  const measured = shallowRef(0)
  const viewport = computed(() => {
    const fallback = toValue(options.viewportSize)
    return measured.value || (fallback! > 0 && Number.isFinite(fallback) ? fallback! : 0)
  })
  const activeIndex = shallowRef(0)
  // An offset asked for before the container exists, applied once it does.
  let pending: number | undefined

  const range = computed(() => virtualRange({
    offset: offset.value,
    viewport: viewport.value,
    count: count.value,
    itemSize: sizes.value,
    overscan: toValue(options.overscan),
    gap: gap.value,
  }))

  const active = computed(() => Math.min(Math.max(0, Math.floor(activeIndex.value) || 0), count.value - 1))

  const items = computed<VirtualListItem[]>(() => {
    const { start, end } = range.value
    const indexes: number[] = []
    // The active item stays rendered, so focus is not lost when it scrolls away.
    if (active.value >= 0 && active.value < start) indexes.push(active.value)
    for (let index = start; index < end; index++) indexes.push(index)
    if (active.value >= end) indexes.push(active.value)
    const styleOptions = { axis: axis.value, dir: dir.value, gap: gap.value }
    return indexes.map((index) => {
      const style = virtualItemStyle(index, sizes.value, styleOptions)
      return {
        index,
        offset: parseFloat(axis.value === 'inline' ? style.insetInlineStart : style.insetBlockStart),
        size: parseFloat(axis.value === 'inline' ? style.inlineSize : style.blockSize),
        active: index === active.value,
        style,
      }
    })
  })

  const container = (): HTMLElement | null | undefined => toValue(options.container)

  function measure(): void {
    const el = container()
    if (!el) return
    const inline = axis.value === 'inline'
    measured.value = (inline ? el.clientWidth : el.clientHeight) || 0
    offset.value = inline ? getScrollInline(el) : Math.max(0, el.scrollTop || 0)
  }

  function apply(el: HTMLElement, target: number, behavior?: ScrollBehavior): void {
    if (axis.value === 'inline') {
      scrollToInline(el, target, behavior ? { behavior } : undefined)
      return
    }
    try {
      if (typeof el.scrollTo === 'function') el.scrollTo(behavior ? { top: target, behavior } : { top: target })
      else el.scrollTop = target
    }
    catch {
      // Never throw on non-standard or detached targets.
    }
  }

  function scrollToIndex(index: number, scrollOptions: VirtualScrollToIndexOptions = {}): void {
    const target = scrollOffsetFor(index, sizes.value, {
      align: scrollOptions.align,
      viewport: viewport.value,
      gap: gap.value,
      count: count.value,
      offset: offset.value,
    })
    const el = isClient ? container() : null
    if (!el) {
      offset.value = target
      pending = target
      return
    }
    apply(el, target, scrollOptions.behavior)
    measure()
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    const target = event.target as Element | null
    if (target && target !== event.currentTarget && typeof target.closest === 'function' && target.closest(EDITABLE)) return
    // A page is as many average items as fit in the viewport.
    const stride = (range.value.total + gap.value) / Math.max(1, count.value)
    const next = virtualKeyboard(event.key, {
      index: active.value,
      count: count.value,
      dir: dir.value,
      axis: axis.value,
      pageSize: stride > 0 ? Math.floor((viewport.value + gap.value) / stride) : 1,
    })
    if (next === null) return
    event.preventDefault()
    activeIndex.value = next
    scrollToIndex(next, { align: 'nearest' })
    const el = container()
    const focused = isClient ? document.activeElement : null
    if (!el || !focused || focused === el || !el.contains(focused)) return
    void nextTick(() => {
      const item = el.querySelector<HTMLElement>(`[data-index="${next}"]`)
      if (item) item.focus({ preventScroll: true })
    })
  }

  function onFocusin(event: FocusEvent): void {
    const target = event.target as Element | null
    const item = target && typeof target.closest === 'function' ? target.closest('[data-index]') : null
    const el = container()
    if (!item || (el && !el.contains(item))) return
    const index = Number(item.getAttribute('data-index'))
    if (Number.isInteger(index) && index >= 0) activeIndex.value = index
  }

  if (isClient) {
    watch(container, (el, _previous, onCleanup) => {
      if (!el) return
      if (pending !== undefined) {
        apply(el, pending)
        pending = undefined
      }
      measure()
      if (typeof ResizeObserver !== 'function') return
      const observer = new ResizeObserver(() => measure())
      observer.observe(el)
      onCleanup(() => observer.disconnect())
    }, { immediate: true, flush: 'post' })

    // A direction change resets the browser's scroll position; keep the logical one.
    watch(dir, () => {
      const el = container()
      if (!el || axis.value !== 'inline') return
      apply(el, offset.value)
      measure()
    }, { flush: 'post' })

    watch(axis, () => measure(), { flush: 'post' })
  }

  return {
    items,
    totalSize: computed(() => range.value.total),
    range,
    dir,
    offset: readonly(offset),
    activeIndex,
    onScroll: measure,
    scrollToIndex,
    onKeydown,
    onFocusin,
  }
}
