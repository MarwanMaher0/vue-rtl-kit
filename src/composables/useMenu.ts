/**
 * State for a nested menu: the open path, keyboard handling, ARIA props and
 * submenu placement. Pair it with your own markup, or use `MenuList`.
 *
 * Safe during SSR: on the server it attaches no listeners, measures nothing
 * and focuses nothing, and `side()` answers the default inline-end side.
 */
import type { ComponentPublicInstance, ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, getCurrentInstance, getCurrentScope, hasInjectionContext, inject, nextTick, onScopeDispose, ref, toValue, watch } from 'vue'
import { isClient } from '../env'
import { directionScopeKey } from '../keys'
import { menuItemAt, menuKeyboard, normalizeMenuPath, submenuSide } from '../menu'
import type { MenuItem, MenuSide } from '../menu'
import type { Direction } from '../types'

export type MenuKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
  & Partial<Pick<KeyboardEvent, 'defaultPrevented' | 'altKey' | 'ctrlKey' | 'metaKey' | 'isComposing'>>

export interface UseMenuOptions<Extra extends object = object> {
  /** The item tree. A ref, a getter or a plain array. */
  items: MaybeRefOrGetter<MenuItem<Extra>[]>
  /** Direction the keys and submenu sides follow. Defaults to the nearest `<RtlProvider>` or `createRtl()` direction. */
  dir?: MaybeRefOrGetter<Direction | undefined>
  /** Called with the chosen leaf entry and its path. The menu closes afterwards. */
  onSelect?: (item: MenuItem<Extra>, path: number[]) => void
  /**
   * Element that opened the menu. Focus returns to it when the menu closes.
   * Defaults to the element that had focus when `open()` was called.
   */
  trigger?: MaybeRefOrGetter<HTMLElement | null | undefined>
  /** Milliseconds an entry must be hovered before its submenu opens or a sibling's closes. Default `100`. */
  hoverDelay?: number
  /** Base for the generated DOM ids. Default `rtl-menu-N`. */
  id?: string
}

/** Props to spread on a `role="menuitem"` element. */
export interface MenuItemProps {
  id: string
  role: 'menuitem'
  tabindex: 0 | -1
  'aria-disabled'?: 'true'
  'aria-haspopup'?: 'menu'
  'aria-expanded'?: 'true' | 'false'
  'aria-controls'?: string
  'data-menu-path': string
  ref: (element: Element | ComponentPublicInstance | null) => void
  onClick: (event: MouseEvent) => void
  onPointerenter: () => void
  onPointerleave: () => void
}

/** Props to spread on a `role="menu"` element. */
export interface MenuProps {
  id: string
  role: 'menu'
  'aria-orientation': 'vertical'
  'aria-labelledby'?: string
  ref?: (element: Element | ComponentPublicInstance | null) => void
  onKeydown?: (event: MenuKeyEvent) => void
}

export interface UseMenuReturn {
  /** Base id every generated DOM id starts with. */
  id: string
  /** Index of the current entry at every open level; `[]` while closed. */
  path: Ref<number[]>
  /** `true` while at least one level is open. */
  isOpen: ComputedRef<boolean>
  /** Resolved direction. */
  dir: ComputedRef<Direction>
  /** Open at `path`, or on the first enabled entry, and focus that entry. */
  open: (path?: number[]) => void
  /** Close every level. Focus returns to the trigger unless `restoreFocus` is `false`. */
  close: (restoreFocus?: boolean) => void
  /** Run a leaf entry through `onSelect`, or toggle the submenu of a trigger entry. */
  activate: (path: number[]) => void
  /**
   * `onKeydown` for the menu element; also opens a closed menu on ArrowDown /
   * ArrowUp. Printable keys are left alone: call {@link menuTypeahead} from
   * your own listener to add typeahead.
   */
  onKeydown: (event: MenuKeyEvent) => void
  /** Props for the entry at `path`. */
  itemProps: (path: number[]) => MenuItemProps
  /** Props for the menu element at `level` (`0` is the root menu). */
  menuProps: (level?: number) => MenuProps
  /** Side the submenu at `level` (`1` is the first submenu level) is placed on. */
  side: (level?: number, submenuWidth?: number) => MenuSide
  /** Open the submenu of the entry at `path` after `hoverDelay`, or make a leaf entry current. */
  hover: (path: number[]) => void
  /** Drop a pending {@link hover}. */
  cancelHover: () => void
}

// Ids count per app, never per module: a long-lived server renders many apps,
// and a module-level counter would make server and client ids diverge.
interface ScopedAppContext {
  _rtlM?: number
}

export function useMenu<Extra extends object = object>(options: UseMenuOptions<Extra>): UseMenuReturn {
  const context = hasInjectionContext() ? inject(directionScopeKey, null) : null
  const dir = computed<Direction>(() => toValue(options.dir) ?? context?.dir.value ?? 'ltr')
  const tree = computed(() => toValue(options.items) ?? [])
  const path = ref<number[]>([]) as Ref<number[]>
  const isOpen = computed(() => path.value.length > 0)
  const inst = getCurrentInstance()
  const app = inst ? (inst.appContext as ScopedAppContext) : undefined
  const id = options.id ?? `rtl-menu-${app ? (app._rtlM = (app._rtlM || 0) + 1) : 0}`
  const elements = new Map<string, HTMLElement>()
  // Bumped after each path change so the renderer can re-run `side()` once the submenu exists.
  const measured = ref(0)
  let root: HTMLElement | null = null
  let triggerAtOpen: HTMLElement | null = null
  let hoverTimer: ReturnType<typeof setTimeout> | undefined

  const itemId = (at: readonly number[]): string => `${id}-item-${at.join('-')}`
  const menuId = (level: number): string => `${id}-menu-${level}`
  const onOpenPath = (at: readonly number[]): boolean => at.every((index, i) => path.value[i] === index)

  function cancelHover(): void {
    clearTimeout(hoverTimer)
  }

  function focusCurrent(): void {
    if (!isClient) return
    const key = path.value.join('-')
    void nextTick(() => elements.get(key)?.focus())
  }

  // The key that opens a submenu in the current direction, applied to the
  // entry at `at`, so a hover or a click opens exactly what the keyboard would.
  function openSubmenu(at: number[], focus: boolean): void {
    const result = menuKeyboard(dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight', { path: at, items: tree.value, dir: dir.value })
    if (result.action === 'open') {
      path.value = result.path
      if (focus) focusCurrent()
    }
  }

  watch(path, () => measured.value++, { flush: 'post' })

  // Keep the open path inside the tree when entries are removed, become
  // separators, or lose their submenu while the menu is open. Focus that sat
  // on a level about to disappear returns to the entry that stays.
  watch([tree, path], () => {
    const valid = normalizeMenuPath(tree.value, path.value)
    if (valid.length === path.value.length) return
    const active = isClient ? document.activeElement : null
    const focused = active instanceof HTMLElement && [...elements.values()].includes(active) ? path.value.join('-') : undefined
    path.value = valid
    if (focused !== undefined && focused !== valid.join('-')) focusCurrent()
  })

  function open(at?: number[]): void {
    cancelHover()
    if (!isOpen.value) {
      const active = isClient ? document.activeElement : null
      triggerAtOpen = active instanceof HTMLElement && active !== document.body ? active : null
    }
    const first = menuKeyboard('ArrowDown', { path: [], items: tree.value, dir: dir.value })
    path.value = normalizeMenuPath(tree.value, at ?? first.path)
    focusCurrent()
  }

  function close(restoreFocus = true): void {
    cancelHover()
    if (!isOpen.value) return
    const target = restoreFocus ? (toValue(options.trigger) ?? triggerAtOpen) : null
    triggerAtOpen = null
    path.value = []
    target?.focus()
  }

  function activate(at: number[]): void {
    const item = menuItemAt(tree.value, at)
    if (!item || item.disabled) return
    if (item.items?.length) {
      if (path.value.length > at.length && onOpenPath(at)) path.value = [...at]
      else openSubmenu(at, true)
      return
    }
    options.onSelect?.(item, [...at])
    close()
  }

  function onKeydown(event: MenuKeyEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    if (event.key === 'Tab') return close(false)
    // Enter and Space on a closed menu belong to the trigger's click.
    if (!isOpen.value && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const result = menuKeyboard(event.key, { path: path.value, items: tree.value, dir: dir.value })
    if (result.action === 'none') return
    event.preventDefault()
    cancelHover()
    if (result.action === 'activate') return activate(result.path)
    if (!isOpen.value) return open(result.path)
    if (result.path.length === 0) return close()
    path.value = result.path
    focusCurrent()
  }

  function itemProps(at: number[]): MenuItemProps {
    const item = menuItemAt(tree.value, at)
    const hasPopup = Boolean(item?.items?.length)
    return {
      id: itemId(at),
      role: 'menuitem',
      tabindex: at.length === 1 && path.value[0] === at[0] ? 0 : -1,
      'aria-disabled': item?.disabled ? 'true' : undefined,
      'aria-haspopup': hasPopup ? 'menu' : undefined,
      'aria-expanded': hasPopup ? (path.value.length > at.length && onOpenPath(at) ? 'true' : 'false') : undefined,
      'aria-controls': hasPopup ? menuId(at.length) : undefined,
      'data-menu-path': at.join('-'),
      ref: (element) => {
        const key = at.join('-')
        if (element instanceof Element) elements.set(key, element as HTMLElement)
        else elements.delete(key)
      },
      onClick: () => activate(at),
      onPointerenter: () => hover(at),
      onPointerleave: cancelHover,
    }
  }

  function menuProps(level = 0): MenuProps {
    const props: MenuProps = {
      id: menuId(level),
      role: 'menu',
      'aria-orientation': 'vertical',
      'aria-labelledby': level > 0 && path.value.length >= level ? itemId(path.value.slice(0, level)) : undefined,
    }
    if (level === 0) {
      props.ref = (element) => {
        root = element instanceof Element ? element as HTMLElement : null
      }
      props.onKeydown = onKeydown
    }
    return props
  }

  function side(level = path.value.length - 1, submenuWidth?: number): MenuSide {
    const parent = level >= 1 && path.value.length >= level ? elements.get(path.value.slice(0, level).join('-')) : undefined
    if (!parent) return 'end'
    void measured.value
    // The submenu is positioned against its offset parent (the entry's wrapper),
    // not against the entry, and its own box says how wide it really is.
    const submenu = isClient ? document.getElementById(menuId(level)) : null
    const anchor = submenu?.offsetParent instanceof HTMLElement && submenu.offsetParent !== document.body ? submenu.offsetParent : parent
    const rect = anchor.getBoundingClientRect()
    const real = submenu?.getBoundingClientRect().width ?? 0
    const width = submenuWidth ?? (real || rect.width)
    // A document without layout (or a server) has no viewport to overflow against.
    const viewport = isClient && document.documentElement.clientWidth > 0 ? document.documentElement.clientWidth : Number.POSITIVE_INFINITY
    return submenuSide(rect, width, viewport, dir.value)
  }

  function hover(at: number[]): void {
    cancelHover()
    if (!isOpen.value) return
    hoverTimer = setTimeout(() => {
      const item = menuItemAt(tree.value, at)
      if (isOpen.value && item && !item.disabled && !onOpenPath(at)) {
        if (item.items?.length) openSubmenu(at, false)
        else path.value = [...at]
      }
    }, options.hoverDelay ?? 100)
  }

  // A pointer press outside the menu and its trigger closes the menu.
  watch(isOpen, (open, _previous, onCleanup) => {
    if (!open || !isClient) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (root?.contains(target) || toValue(options.trigger)?.contains(target)) return
      for (const element of elements.values()) {
        if (element.contains(target)) return
      }
      close(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    onCleanup(() => document.removeEventListener('pointerdown', onPointerDown, true))
  }, { flush: 'post' })

  if (getCurrentScope()) {
    onScopeDispose(() => {
      cancelHover()
      elements.clear()
      root = null
    })
  }

  return { id, path, isOpen, dir, open, close, activate, onKeydown, itemProps, menuProps, side, hover, cancelHover }
}
