import type { ComputedRef, MaybeRefOrGetter, Ref, WritableComputedRef } from 'vue'
import { computed, hasInjectionContext, inject, isReadonly, isRef, nextTick, ref, shallowRef, toValue, watch } from 'vue'
import { formatNumber } from './format'
import { directionScopeKey } from './keys'
import { directionOfLocale } from './locale'
import type { Direction } from './types'

export interface PaginationRangeOptions {
  page: number
  pageCount: number
  /** Pages on each side of the current page. Default `1`. */
  siblings?: number
  /** Pages at each end of the range. Default `1`. */
  boundaries?: number
}

export type PaginationItem =
  | { type: 'page'; page: number; key: string }
  | { type: 'ellipsis'; page?: never; key: string }

function nonnegativeInteger(n: number | undefined, fallback: number): number {
  return n === undefined || !Number.isFinite(n)
    ? fallback
    : Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.trunc(n)))
}

function clampPage(page: number, count: number): number {
  return count === 0 ? 0 : Math.max(1, Math.min(count, nonnegativeInteger(page, 1)))
}

/**
 * Build a 1-based, ascending list whose length depends only on the count and
 * the window options. Integers are truncated and bounded to a safe range;
 * non-finite inputs use defaults (0 for count, 1 for the other fields).
 * An empty count returns no items; otherwise the page is clamped to 1..count.
 */
export function paginationRange({ page, pageCount, siblings, boundaries }: PaginationRangeOptions): PaginationItem[] {
  const count = nonnegativeInteger(pageCount, 0)
  const side = nonnegativeInteger(boundaries, 1)
  const neighbors = nonnegativeInteger(siblings, 1)
  const width = 2 * neighbors + 1
  const items: PaginationItem[] = []

  function pages(from: number, to: number): void {
    for (let n = from; n <= to; n++) items.push({ type: 'page', page: n, key: `page-${n}` })
  }

  if (count <= 2 * side + width + 2) {
    pages(1, count)
  }
  else {
    // Shift the entire window at the edges. Each gap reserves one slot;
    // when it represents just one page, show that page instead of an ellipsis.
    const start = Math.max(side + 2, Math.min(count - side - width, clampPage(page, count) - neighbors))
    const end = start + (width - 1)
    pages(1, side)
    if (start === side + 2) pages(side + 1, side + 1)
    else items.push({ type: 'ellipsis', key: 'ellipsis-start' })
    pages(start, end)
    if (end === count - side - 1) pages(end + 1, end + 1)
    else items.push({ type: 'ellipsis', key: 'ellipsis-end' })
    pages(count - side + 1, count)
  }
  return items
}

export type PaginationLabelKind = 'page' | 'of' | 'prev' | 'next' | 'first' | 'last'

export interface PageLabelOptions {
  locale?: string
  kind?: PaginationLabelKind
  total?: number
}

function isArabicLocale(locale: string): boolean {
  return /^ar(?:[-_]|$)/i.test(locale.trim())
}

/** @internal */
export function paginationLanguage(locale: string): 'ar' | 'en' {
  return isArabicLocale(locale) ? 'ar' : 'en'
}

/** @internal */
export function paginationNumber(n: number, locale: string): string {
  return formatNumber(n, { locale: locale.trim(), numberingSystem: isArabicLocale(locale) ? 'arab' : 'latn', useGrouping: false })
}

/**
 * Label a numbered page or a navigation action. Arabic locales use Arabic
 * copy and Arabic-Indic digits, unless the locale explicitly requests a
 * different numbering system via its Unicode extension.
 */
export function pageLabel(n: number, { locale = 'en', kind = 'page', total }: PageLabelOptions = {}): string {
  const ar = isArabicLocale(locale)
  switch (kind) {
    case 'prev': return ar ? 'الصفحة السابقة' : 'Previous page'
    case 'next': return ar ? 'الصفحة التالية' : 'Next page'
    case 'first': return ar ? 'الصفحة الأولى' : 'First page'
    case 'last': return ar ? 'الصفحة الأخيرة' : 'Last page'
  }
  const label = `${ar ? 'الصفحة' : 'Page'} ${paginationNumber(n, locale)}`
  return kind === 'of' && total !== undefined
    ? `${label} ${ar ? 'من' : 'of'} ${paginationNumber(total, locale)}`
    : label
}

export interface UsePaginationOptions {
  /** A writable model ref, a controlled getter, or an initial page number. */
  page: MaybeRefOrGetter<number>
  pageCount: MaybeRefOrGetter<number>
  siblings?: MaybeRefOrGetter<number | undefined>
  boundaries?: MaybeRefOrGetter<number | undefined>
  locale?: MaybeRefOrGetter<string | undefined>
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Handle updates instead of writing to the input (e.g. emit `update:page`). */
  onPageChange?: (page: number) => void
}

export type PaginationKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
  & Partial<Pick<KeyboardEvent, 'defaultPrevented' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing'>>

export interface UsePaginationReturn {
  items: ComputedRef<PaginationItem[]>
  page: WritableComputedRef<number>
  canPrev: ComputedRef<boolean>
  canNext: ComputedRef<boolean>
  locale: ComputedRef<string>
  dir: ComputedRef<Direction>
  /** Bind to the container, and set `data-page` on each numbered control. */
  navRef: Ref<HTMLElement | null>
  tabIndex: (item: PaginationItem) => 0 | -1
  prev: () => void
  next: () => void
  first: () => void
  last: () => void
  goTo: (page: number) => void
  onKeydown: (event: PaginationKeyEvent) => void
  ariaLabel: (item: PaginationItem | PaginationLabelKind) => string | undefined
}

/** Manage a page model and keep keyboard focus on its current page control. */
export function usePagination(options: UsePaginationOptions): UsePaginationReturn {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const locale = computed(() => toValue(options.locale) ?? context?.locale.value ?? 'en')
  const dir = computed(() => toValue(options.dir) ?? context?.dir.value ?? directionOfLocale(locale.value))
  const source = typeof options.page === 'number' && !options.onPageChange ? ref(options.page) : options.page
  const count = computed(() => nonnegativeInteger(toValue(options.pageCount), 0))
  const page = computed({ get: () => clampPage(toValue(source), count.value), set: goTo })
  const items = computed(() => paginationRange({
    page: page.value,
    pageCount: count.value,
    siblings: toValue(options.siblings),
    boundaries: toValue(options.boundaries),
  }))
  const canPrev = computed(() => page.value > 1)
  const canNext = computed(() => page.value < count.value)
  const navRef = shallowRef<HTMLElement | null>(null)

  function goTo(n: number): void {
    const nextPage = clampPage(n, count.value)
    if (nextPage === page.value) return
    if (options.onPageChange) options.onPageChange(nextPage)
    else if (isRef(source) && !isReadonly(source)) (source as Ref<number>).value = nextPage
  }

  const prev = () => goTo(page.value - 1)
  const next = () => goTo(page.value + 1)
  const first = () => goTo(1)
  const last = () => goTo(count.value)

  function onKeydown(event: PaginationKeyEvent): void {
    if (!count.value || event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    switch (event.key) {
      case 'ArrowLeft': event.preventDefault(); (dir.value === 'rtl' ? next : prev)(); break
      case 'ArrowRight': event.preventDefault(); (dir.value === 'rtl' ? prev : next)(); break
      case 'Home': event.preventDefault(); first(); break
      case 'End': event.preventDefault(); last(); break
    }
  }

  watch(page, (selected, _previous, onCleanup) => {
    const nav = navRef.value
    if (!nav || selected === 0) return
    const root = nav.getRootNode() as Document | ShadowRoot
    const focused = root.activeElement
    if (!nav.contains(focused)) return

    // Capture focus before Vue replaces a control or disables an arrow, then
    // find the selected button in the updated range. Respect a move outside.
    let current = true
    onCleanup(() => { current = false })
    void nextTick(() => {
      if (!current || navRef.value !== nav) return
      const active = root.activeElement
      if (active && active !== nav.ownerDocument.body && !nav.contains(active)) return
      nav.querySelector<HTMLElement>(`[data-page="${selected}"]`)?.focus()
    })
  })

  return {
    items, page, canPrev, canNext, locale, dir, navRef, prev, next, first, last, goTo, onKeydown,
    tabIndex: item => item.type === 'page' && item.page === page.value ? 0 : -1,
    ariaLabel: (item) => {
      if (typeof item === 'string') return pageLabel(page.value, { locale: locale.value, kind: item, total: count.value })
      if (item.type === 'page') return pageLabel(item.page, { locale: locale.value })
    },
  }
}
