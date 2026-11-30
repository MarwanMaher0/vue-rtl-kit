/**
 * Direction-aware roving tabindex focus manager for composite widgets
 * (toolbars, tab lists, menus, radio groups).
 *
 * Pure DOM module with zero Vue imports. Safe to import during SSR.
 */
import { logicalArrow } from './logical'
import type { Direction } from './types'

/** Axis handled by arrow keys in roving focus navigation. */
export type RovingOrientation = 'horizontal' | 'vertical' | 'both'

/** Options for {@link createRovingFocus}, `useRovingFocus`, and `v-roving`. */
export interface RovingFocusOptions {
  /**
   * CSS selector matching roving items inside the container.
   * Defaults to `[data-roving]`, falling back to `[role="tab"], [role="menuitem"], [role="radio"]`
   * when no `[data-roving]` elements exist.
   */
  selector?: string
  /** Axis handled by arrow keys. Default `'horizontal'`. */
  orientation?: RovingOrientation
  /** Wrap focus from the last item to the first and vice versa. Default `true`. */
  loop?: boolean
  /**
   * Explicit direction override. When omitted, the container's computed
   * direction is re-read on every handled key press.
   */
  direction?: Direction
  /** Skip `disabled`, `aria-disabled="true"`, and hidden items. Default `true`. */
  skipDisabled?: boolean
  /** Call `.click()` on the focused item when focus moves via roving navigation. Default `false`. */
  activateOnFocus?: boolean
}

/** Detail payload of the bubbling `roving-change` `CustomEvent`. */
export interface RovingChangeDetail {
  /** Zero-based index of the newly active item among matched items. */
  index: number
  /** The newly active item element. */
  element: HTMLElement
}

/** Handle returned by {@link createRovingFocus} and `useRovingFocus`. */
export interface RovingFocusController {
  /** Remove event listeners and disconnect the `MutationObserver`. */
  destroy: () => void
  /** Re-query items and re-synchronise `tabindex` attributes. */
  refresh: () => void
  /** Focus the item at `index` (when valid and eligible). */
  focus: (index: number) => void
}

/** @internal Shared core accepting a live options getter for `v-roving`. */
export function mountRovingFocus(
  root: HTMLElement | null | undefined,
  opts: () => RovingFocusOptions,
): RovingFocusController {
  if (typeof document === 'undefined' || !root) {
    return { destroy() {}, refresh() {}, focus() {} }
  }

  let items: HTMLElement[] = []
  let active: HTMLElement | null = null
  let activeIndex = -1
  let hasFocus = false

  const isDisabled = (el: HTMLElement): boolean => {
    if (opts().skipDisabled === false) return false
    for (let n: HTMLElement | null = el; n && n !== root; n = n.parentElement) {
      const s = getComputedStyle(n)
      if (
        (n === el && ((el as HTMLButtonElement).disabled || (s.visibility && s.visibility !== 'visible')))
        || n.matches('[disabled],[aria-disabled=true],[hidden],[aria-hidden=true]')
        || s.display === 'none'
      ) {
        return true
      }
    }
    return false
  }

  const query = (): HTMLElement[] => {
    items = [...root!.querySelectorAll<HTMLElement>(
      opts().selector || (root!.querySelector('[data-roving]') ? '[data-roving]' : '[role=tab],[role=menuitem],[role=radio]'),
    )]
    return items
  }

  const findItem = (t: EventTarget | null): HTMLElement | undefined =>
    items.find(el => el.contains(t as Node))

  const sync = (): void => {
    for (const el of items) {
      const v = el === active ? '0' : '-1'
      if (el.getAttribute('tabindex') !== v) el.setAttribute('tabindex', v)
    }
  }

  const select = (el: HTMLElement | undefined, move: boolean, emit = move): void => {
    if (!el || isDisabled(el)) return
    const changed = el !== active || (move && document.activeElement !== el)
    active = el
    activeIndex = items.indexOf(el)
    sync()
    if (emit) hasFocus = true
    if (move) el.focus()
    if (emit && changed) {
      root!.dispatchEvent(new CustomEvent<RovingChangeDetail>('roving-change', {
        bubbles: true,
        detail: { index: activeIndex, element: el },
      }))
    }
    if (move && changed && opts().activateOnFocus) el.click()
  }

  const refresh = (): HTMLElement[] => {
    if (!root) return []
    const prev = active
    const list = query().filter(el => !isDisabled(el))
    if (prev && list.includes(prev)) {
      activeIndex = items.indexOf(prev)
      sync()
    }
    else {
      const focused = document.activeElement as HTMLElement
      const next = prev
        ? list.find(el => items.indexOf(el) >= activeIndex) || list[list.length - 1]
        : (list.includes(focused) && focused) || list.find(el => el.getAttribute('tabindex') === '0') || list[0]
      if (next) {
        const had = Boolean(prev && (hasFocus || focused === prev))
        hasFocus = focused === next
        select(next, had)
      }
      else {
        active = null
        hasFocus = false
        sync()
      }
    }
    return list
  }

  const onFocusIn = (e: FocusEvent): void => {
    query()
    select(findItem(e.target), false, true)
  }

  const onFocusOut = (e: FocusEvent): void => {
    if (e.relatedTarget && !root!.contains(e.relatedTarget as Node)) hasFocus = false
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.key === 'Process' || e.keyCode === 229) return
    const list = refresh()
    const t = e.target as HTMLElement
    const cur = findItem(t)
    if (!cur || t.isContentEditable || (t.matches('input,textarea,select') && (t !== cur || !/^(button|checkbox|image|radio|reset|submit)$/.test((t as HTMLInputElement).type)))) return

    const o = opts()
    const dir: Direction = o.direction
      || (getComputedStyle(root!).direction === 'rtl' || /^rtl$/i.test(root!.style.direction || ((root!.closest('[dir]') as HTMLElement | null) || root!).dir) ? 'rtl' : 'ltr')
    const raw = logicalArrow(e.key, dir)
    const len = list.length
    if (!raw || !len) return

    let i: number
    if (raw === 'first') i = 0
    else if (raw === 'last') i = len - 1
    else {
      const ori = o.orientation
      const v = raw === 'up' || raw === 'down'
      if (v ? ori !== 'vertical' && ori !== 'both' : ori === 'vertical') return
      const d = raw === 'next' || raw === 'down' ? 1 : -1
      const pos = list.indexOf(cur)
      i = (pos < 0 && d < 0 ? len : pos) + d
      i = o.loop !== false ? (i + len) % len : i < 0 ? 0 : i >= len ? len - 1 : i
    }
    e.preventDefault()
    if (list[i] !== cur) select(list[i], true)
  }

  const on = (fn: 'addEventListener' | 'removeEventListener'): void => {
    root![fn]('keydown', onKeyDown as EventListener)
    root![fn]('focusin', onFocusIn as EventListener)
    root![fn]('focusout', onFocusOut as EventListener)
  }

  refresh()
  on('addEventListener')
  const observer = typeof MutationObserver !== 'undefined' && new MutationObserver(refresh)
  if (observer) observer.observe(root, { childList: true, subtree: true, attributes: true })

  return {
    refresh,
    focus(index: number) {
      refresh()
      select(items[index], true)
    },
    destroy() {
      if (!root) return
      on('removeEventListener')
      if (observer) observer.disconnect()
      items = []
      active = null
      root = null
    },
  }
}

/**
 * Attach direction-aware roving tabindex keyboard navigation to `root`.
 *
 * Keeps one eligible item at `tabindex="0"` and the rest at `-1`, maps
 * `ArrowLeft`/`ArrowRight` through {@link logicalArrow} against the container's
 * current direction, refreshes via `MutationObserver`, and emits a bubbling
 * `roving-change` `CustomEvent` with `{ index, element }`.
 */
export function createRovingFocus(
  root: HTMLElement | null | undefined,
  options: RovingFocusOptions = {},
): RovingFocusController {
  return mountRovingFocus(root, () => options)
}
