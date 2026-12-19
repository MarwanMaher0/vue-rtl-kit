import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, hasInjectionContext, inject, ref, toValue, watch } from 'vue'
import {
  breadcrumbAria,
  breadcrumbLabel,
  breadcrumbRange,
  breadcrumbSchema,
  breadcrumbSeparator,
  breadcrumbToggleLabel,
  fitBreadcrumbs,
} from '../breadcrumb'
import type {
  BreadcrumbAria,
  BreadcrumbItem,
  BreadcrumbSchema,
  BreadcrumbSeparator,
  BreadcrumbSeparatorKind,
  CollapseBreadcrumbsOptions,
} from '../breadcrumb'
import { directionScopeKey } from '../keys'
import type { Direction } from '../types'

/** Options for {@link useBreadcrumbs}. */
export interface UseBreadcrumbsOptions<T extends BreadcrumbItem = BreadcrumbItem> {
  /** The trail, in logical order. The last item is the current page. */
  items: MaybeRefOrGetter<readonly T[]>
  /** Direction of the separators and the label isolates. Defaults to the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Separator glyph. Default `'chevron'`. */
  separator?: MaybeRefOrGetter<BreadcrumbSeparatorKind | undefined>
  /** Maximum number of rendered entries, the reveal button included. Default `4`. */
  maxVisible?: MaybeRefOrGetter<number | undefined>
  /** Items kept before the gap. Default `1`. */
  keepFirst?: MaybeRefOrGetter<number | undefined>
  /** Items kept after the gap. At least `1`. Default `2`. */
  keepLast?: MaybeRefOrGetter<number | undefined>
  /** Maximum label length in grapheme clusters. Default `32`. */
  maxChars?: MaybeRefOrGetter<number | undefined>
  /** Absolute URL used to resolve relative `href` values for `schema`. */
  baseUrl?: MaybeRefOrGetter<string | undefined>
  /**
   * Element whose rendered crumbs are measured. Mark each crumb with
   * `data-crumb`, separators with `data-crumb-separator` and
   * the reveal button with `data-crumb-toggle`. The trail then collapses
   * further whenever the crumbs do not fit the container's width.
   */
  container?: MaybeRefOrGetter<HTMLElement | null | undefined>
}

/** Return value of {@link useBreadcrumbs}. */
export interface UseBreadcrumbsReturn<T extends BreadcrumbItem = BreadcrumbItem> {
  /** Items to render, in logical order: the kept leading items followed by the kept trailing items. Every item while expanded. */
  visible: ComputedRef<T[]>
  /** Items replaced by the reveal button. Empty while expanded. */
  hidden: ComputedRef<T[]>
  /** Number of items the collapsed state hides, also while expanded. */
  hiddenCount: ComputedRef<number>
  /** Position in `visible` where the hidden items and the reveal button belong. */
  hiddenAt: ComputedRef<number>
  /** Separator for the resolved direction. */
  separator: ComputedRef<BreadcrumbSeparator>
  /** Show every item. */
  expand: () => void
  /** Return to the collapsed trail. */
  collapse: () => void
  /** `true` after `expand()` until `collapse()`, a new trail or a new limit. */
  isExpanded: Ref<boolean>
  /** Accessible name of the reveal button: `Show 3 hidden items` or `Hide 3 items` in the resolved locale. */
  toggleLabel: ComputedRef<string>
  /** Isolate and shorten one label with `maxChars`. The isolate follows the label's first strong character, so `Account (2)` keeps its brackets inside an Arabic trail. */
  label: (item: T) => string
  /** schema.org `BreadcrumbList` for the complete trail. */
  schema: ComputedRef<BreadcrumbSchema>
  /** Accessible names and states: `navProps` for the `<nav>`, `itemProps(isCurrent)` for one crumb. */
  aria: BreadcrumbAria
  /** Resolved direction. */
  dir: ComputedRef<Direction>
}

/** Elements a container is measured through. */
const ITEM_SELECTOR = '[data-crumb]'
const SEPARATOR_SELECTOR = '[data-crumb-separator]'
const TOGGLE_SELECTOR = '[data-crumb-toggle]'

/** The first and last `range` items of a trail, in logical order. */
function kept<T>(all: readonly T[], range: { keepFirst: number, keepLast: number }): T[] {
  const shown = all.slice(0, range.keepFirst)
  if (range.keepLast) shown.push(...all.slice(all.length - range.keepLast))
  return shown
}

/**
 * Collapse a breadcrumb trail and expose what to render.
 *
 * `visible` holds the items to show, `hidden` the items the reveal button
 * stands for, and `hiddenAt` the position in `visible` where the button goes.
 * The last item is the current page and is always in `visible`. `expand()`
 * shows the whole trail and `collapse()` returns to the limit; a new trail or
 * a new `maxVisible` collapses it again.
 *
 * Direction resolves from `dir`, then the nearest `<RtlProvider>` or
 * `createRtl()` scope, then `'ltr'`; it is never inferred from `locale`, so a
 * standalone trail in an Arabic page passes `dir="rtl"`. Direction drives
 * `separator` (chevrons point to the inline end) and the isolates around
 * labels, and follows a direction change at runtime.
 *
 * With a `container`, the composable measures the crumbs rendered inside it
 * through a `ResizeObserver` and lowers `visible` with
 * {@link fitBreadcrumbs} whenever they do not fit its width. Items that are
 * not rendered are estimated at the width of the widest crumb measured so
 * far, so the result never overflows and never oscillates. The observer is
 * disconnected on unmount.
 *
 * Safe during SSR: nothing is measured and no listener is attached without a
 * document.
 *
 * @example
 * const container = ref<HTMLElement | null>(null)
 * const { visible, hidden, hiddenAt, separator, toggleLabel, expand, collapse } = useBreadcrumbs({ items, container })
 * // <nav ref="container"><ol><li v-for="item in visible" data-crumb>...</li></ol></nav>
 */
export function useBreadcrumbs<T extends BreadcrumbItem = BreadcrumbItem>(
  options: UseBreadcrumbsOptions<T>,
): UseBreadcrumbsReturn<T> {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const dir = computed(() => toValue(options.dir) ?? context?.dir.value ?? 'ltr')
  const items = computed(() => toValue(options.items))
  const separator = computed(() => breadcrumbSeparator(toValue(options.separator), dir.value))
  const isExpanded = ref(false)
  /** `maxVisible` implied by measurement; infinite until something is measured. */
  const fitted = ref(Number.POSITIVE_INFINITY)

  const range = computed(() => breadcrumbRange(items.value.length, {
    maxVisible: Math.min(toValue(options.maxVisible) ?? Number.POSITIVE_INFINITY, fitted.value),
    keepFirst: toValue(options.keepFirst),
    keepLast: toValue(options.keepLast),
  } satisfies CollapseBreadcrumbsOptions))
  /** What the collapsed trail hides; `hidden` is this list unless the trail is expanded. */
  const omitted = computed(() => {
    const { keepFirst, keepLast, collapsed } = range.value
    return collapsed ? items.value.slice(keepFirst, items.value.length - keepLast) : []
  })
  const visible = computed(() => (isExpanded.value ? items.value.slice() : kept(items.value, range.value)))
  const hidden = computed(() => (isExpanded.value ? [] : omitted.value))
  const hiddenCount = computed(() => omitted.value.length)
  const hiddenAt = computed(() => range.value.keepFirst)
  const aria = breadcrumbAria()

  // Measured widths by logical index. `estimate` only grows for one trail, so
  // revealing an item can lower the fitted count but never raise it again
  // until the trail changes, which is what keeps the measurement stable.
  let widths: number[] = []
  let estimate = 0

  function measure(): void {
    const container = toValue(options.container)
    const available = container?.clientWidth ?? 0
    if (!container || available <= 0) return

    // The rendered crumbs are the visible ones: logical indexes below
    // `keepFirst` first, then the trailing ones (every crumb while expanded).
    const all = items.value
    const at = range.value.keepFirst
    const trailing = visible.value.length - at
    container.querySelectorAll<HTMLElement>(ITEM_SELECTOR).forEach((element, position) => {
      const index = position < at ? position : all.length - trailing + position
      const measured = element.getBoundingClientRect().width
      widths[index] = measured
      if (measured > estimate) estimate = measured
    })
    if (isExpanded.value || all.length < 3 || widths.length === 0) return

    const width = (selector: string): number => container.querySelector(selector)?.getBoundingClientRect().width ?? 0
    const list = all.map((_, index) => widths[index] ?? estimate)
    fitted.value = fitBreadcrumbs(list, {
      available,
      separatorWidth: width(SEPARATOR_SELECTOR),
      ellipsisWidth: width(TOGGLE_SELECTOR),
    }) + 3
  }

  watch(
    () => [toValue(options.items), toValue(options.maxVisible)],
    () => {
      widths = []
      estimate = 0
      fitted.value = Number.POSITIVE_INFINITY
      isExpanded.value = false
    },
    { flush: 'sync' },
  )
  watch(() => [visible.value.length, hiddenCount.value, isExpanded.value], measure, { flush: 'post' })

  // Nothing is observed on the server: `container` is null there and the
  // watcher stops with the effect scope, which also disconnects the observer.
  watch(
    () => toValue(options.container),
    (container, _previous, onCleanup) => {
      measure()
      if (!container || typeof ResizeObserver !== 'function') return
      const observer = new ResizeObserver(measure)
      observer.observe(container)
      onCleanup(() => observer.disconnect())
    },
    { immediate: true, flush: 'post' },
  )

  const expand = (): void => {
    isExpanded.value ||= range.value.collapsed
  }
  const collapse = (): void => {
    isExpanded.value = false
  }

  return {
    visible,
    hidden,
    hiddenCount,
    hiddenAt,
    separator,
    expand,
    collapse,
    isExpanded,
    toggleLabel: computed(() => breadcrumbToggleLabel(hiddenCount.value, { expanded: isExpanded.value })),
    label: item => breadcrumbLabel(item.label, { maxChars: toValue(options.maxChars) ?? 32 }),
    schema: computed(() => breadcrumbSchema(items.value, { baseUrl: toValue(options.baseUrl) })),
    aria,
    dir,
  }
}
