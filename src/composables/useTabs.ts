import type {
  ComponentPublicInstance,
  ComputedRef,
  MaybeRefOrGetter,
  Ref,
  WritableComputedRef,
} from 'vue'
import {
  computed,
  getCurrentInstance,
  hasInjectionContext,
  inject,
  isRef,
  nextTick,
  onScopeDispose,
  shallowRef,
  toValue,
  watch,
} from 'vue'
import { isClient } from '../env'
import { directionScopeKey } from '../keys'
import type {
  TabActivation,
  TabAriaPanelProps,
  TabAriaTabProps,
  TabDisabled,
  TabOrientation,
  TabRect,
} from '../tabs'
import {
  clampTab,
  isTabDisabled,
  runTabKey,
  tabAria,
  tabIndicator,
  tabScrollTarget,
} from '../tabs'
import type { Direction } from '../types'

interface ScopedAppContext {
  _rtlT?: number
}

/** Keyboard event shape accepted by `useTabs().onKeydown`. */
export type TabKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
  & Partial<Pick<
    KeyboardEvent,
    'target' | 'currentTarget' | 'defaultPrevented' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing'
  >>

/** Logical inline or block CSS properties produced for the active-tab indicator. */
export interface TabIndicatorStyle {
  insetInlineStart?: string
  inlineSize?: string
  insetBlockStart?: string
  blockSize?: string
}

/** Attributes, event handlers, and ref callback returned by `useTabs().tabProps(i)`. */
export interface UseTabProps extends TabAriaTabProps {
  'aria-disabled'?: 'true'
  disabled?: true
  onClick: () => void
  onFocus: () => void
  ref: (el: Element | ComponentPublicInstance | null) => void
}

/** Options for {@link useTabs}. */
export interface UseTabsOptions {
  count: MaybeRefOrGetter<number>
  modelValue?: Ref<number> | MaybeRefOrGetter<number | undefined>
  dir?: MaybeRefOrGetter<Direction | undefined>
  orientation?: MaybeRefOrGetter<TabOrientation | undefined>
  activation?: MaybeRefOrGetter<TabActivation | undefined>
  disabled?: MaybeRefOrGetter<TabDisabled | undefined>
  id?: MaybeRefOrGetter<string | undefined>
  onChange?: (index: number) => void
}

/** Reactive state, props builders, and actions returned by {@link useTabs}. */
export interface UseTabsReturn {
  active: WritableComputedRef<number>
  dir: ComputedRef<Direction>
  listRef: Ref<HTMLElement | null>
  onKeydown: (event: TabKeyEvent) => void
  tabProps: (index: number) => UseTabProps
  panelProps: (index: number) => TabAriaPanelProps
  indicatorStyle: Readonly<Ref<TabIndicatorStyle>>
  scrollIntoView: (index: number) => void
  select: (index: number) => void
}

/**
 * Headless RTL-aware tabs composable managing keyboard navigation, roving focus,
 * ARIA attributes, `ResizeObserver`-driven logical indicator styles, and
 * RTL-normalized inline scrolling. Safe during SSR.
 */
export function useTabs({
  count,
  modelValue,
  dir: dirOpt,
  orientation,
  activation,
  disabled,
  id,
  onChange,
}: UseTabsOptions): UseTabsReturn {
  const scope = hasInjectionContext() && inject(directionScopeKey, null)
  const inst = getCurrentInstance()
  const nId = inst
    ? ((inst.appContext as ScopedAppContext)._rtlT = ((inst.appContext as ScopedAppContext)._rtlT || 0) + 1)
    : 0

  const local = shallowRef(0)
  const dir = computed<Direction>(() => toValue(dirOpt) || (scope ? scope.dir.value : 'ltr'))
  const isVert = (): boolean => toValue(orientation) === 'vertical'
  const n = computed(() => Math.max(0, toValue(count) | 0))
  const raw = (): number => {
    const v = toValue(modelValue)
    return v === undefined ? local.value : v
  }
  const set = (v: number): void => {
    local.value = v
    if (isRef(modelValue)) (modelValue as Ref<number>).value = v
    if (onChange) onChange(v)
  }
  const valid = (i: number, d = toValue(disabled)): boolean =>
    (i | 0) === i && i >= 0 && i < n.value && !isTabDisabled(i, d)

  const active = computed<number>({
    get: () => clampTab(raw(), n.value, toValue(disabled)),
    set: select,
  })
  const focused = shallowRef(active.value)
  const listRef = shallowRef<HTMLElement | null>(null)
  const tabEls: Array<HTMLElement | null> = []
  const tabRefs: Array<(raw: Element | ComponentPublicInstance | null) => void> = []
  const indicatorStyle = shallowRef<TabIndicatorStyle>({})
  let obs: ResizeObserver | undefined

  function select(i: number): void {
    if (valid(i)) {
      focused.value = i
      if (i !== raw()) set(i)
    }
  }

  const focusTab = (i: number): void => {
    const el = tabEls[i]
    if (el) el.focus({ preventScroll: true })
  }

  const withBox = (
    i: number,
    fn: (
      c: HTMLElement,
      v: boolean,
      d: Direction,
      rects: [TabRect],
      start: number,
      size: number,
      sp: 'scrollTop' | 'scrollLeft',
    ) => void,
  ): boolean => {
    const el = (i | 0) === i && i >= 0 && tabEls[i]
    const c = el && (listRef.value || el.parentElement)
    if (!c) return false
    const v = isVert()
    const rect = (x: HTMLElement): TabRect => {
      const b = x.getBoundingClientRect()
      return v ? { left: b.top, width: b.height } : b
    }
    const cb = rect(c)
    fn(
      c,
      v,
      v ? 'ltr' : dir.value,
      [rect(el)],
      cb.left,
      (v ? c.clientHeight : c.clientWidth) || cb.width,
      v ? 'scrollTop' : 'scrollLeft',
    )
    return true
  }

  watch([active, n], ([act, curN], [oldAct, oldN]) => {
    const restore = isClient && curN < oldN && tabEls.some(e => e && e.contains(document.activeElement))
    tabEls.length = curN
    if (act !== raw()) set(act)
    if (act !== oldAct || !valid(focused.value)) focused.value = act
    if (restore) void nextTick(() => focusTab(active.value))
  })

  function updateIndicator(): void {
    if (!withBox(active.value, (c, v, d, rects, start, size, sp) => {
      if (obs) obs.observe(c)
      const p = tabIndicator(rects, 0, { dir: d, container: { left: start - c[sp], width: size } })
      indicatorStyle.value = {
        [v ? 'insetBlockStart' : 'insetInlineStart']: `${p.insetInlineStart}px`,
        [v ? 'blockSize' : 'inlineSize']: `${p.inlineSize}px`,
      }
    })) {
      indicatorStyle.value = {}
    }
  }

  if (isClient) {
    if (typeof ResizeObserver === 'function') obs = new ResizeObserver(updateIndicator)
    watch([listRef, active, n, dir, isVert], updateIndicator, { flush: 'post', immediate: true })
    onScopeDispose(() => {
      if (obs) obs.disconnect()
    })
  }

  function scrollIntoView(i: number): void {
    if (isClient) {
      withBox(i, (c, v, d, rects, start, size, sp) => {
        if (size > 0) {
          const cur = c[sp]
          const t = Math.min(
            Math.max(0, (v ? c.scrollHeight : c.scrollWidth) - size),
            tabScrollTarget(rects, 0, {
              dir: d,
              viewport: { left: start, width: size },
              scrollStart: d === 'rtl' ? -cur : cur,
            }),
          )
          c[sp] = d === 'rtl' && t ? -t : t
        }
      })
    }
  }

  function onKeydown(e: TabKeyEvent): void {
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const t = e.target as Node | undefined
    const idx = t ? tabEls.findIndex(el => el && el.contains(t)) : -1
    const [next, act, ok] = runTabKey(e.key, {
      index: idx >= 0 ? idx : focused.value,
      count: n.value,
      dir: dir.value,
      orientation: toValue(orientation),
      activation: toValue(activation),
      disabled: toValue(disabled),
    })
    if (ok && next >= 0) {
      e.preventDefault()
      focused.value = next
      if (act) select(next)
      focusTab(next)
      scrollIntoView(next)
    }
  }

  const aria = (i: number) =>
    tabAria({ id: toValue(id) || (nId ? `rtl-tabs-${nId}` : ''), index: i, selected: active.value === i })

  function tabProps(i: number): UseTabProps {
    const disList = toValue(disabled)
    const dis = isTabDisabled(i, disList)
    const stop = valid(focused.value, disList) ? focused.value : active.value

    return {
      ...aria(i).tabProps,
      tabindex: dis || stop !== i ? -1 : 0,
      'aria-disabled': dis ? 'true' : undefined,
      disabled: dis || undefined,
      onClick: () => {
        if (!dis) {
          select(i)
          scrollIntoView(i)
        }
      },
      onFocus: () => {
        if (!dis) focused.value = i
      },
      ref: tabRefs[i] || (tabRefs[i] = (rawEl) => {
        const node = (rawEl && (rawEl as ComponentPublicInstance).$el) || rawEl
        const el = node && (node as Node).nodeType === 1 ? (node as HTMLElement) : null
        tabEls[i] = i < n.value ? el : null
        if (el && obs) obs.observe(el)
      }),
    }
  }

  return {
    active,
    dir,
    listRef,
    onKeydown,
    tabProps,
    panelProps: i => aria(i).panelProps,
    indicatorStyle,
    scrollIntoView,
    select,
  }
}
