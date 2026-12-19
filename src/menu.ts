/**
 * Direction-aware keyboard model, placement, typeahead and ARIA props for
 * nested menus.
 *
 * Menu code written for LTR hardcodes two things: submenus open to the right,
 * and ArrowRight opens them. Both are wrong in RTL. The submenu belongs on the
 * inline-end side of its parent, which is the left, and ArrowLeft is the key
 * that points that way. This module derives the key bindings and the side from
 * `dir`, so one item tree works in either direction, and flips the side only
 * when the viewport leaves no room for it.
 *
 * Pure module: no Vue runtime import and no DOM access. Safe during SSR.
 */
import { foldSearchText } from './search'
import type { Direction } from './types'

/** Axis along which ArrowUp / ArrowDown (vertical) or ArrowLeft / ArrowRight (horizontal) move. */
export type MenuOrientation = 'vertical' | 'horizontal'

/** Logical side a submenu is placed on relative to its parent item. */
export type MenuSide = 'start' | 'end'

/**
 * One entry of a menu tree. `Extra` widens the entry with your own data
 * (`MenuItem<{ value: string }>`); extra properties are passed through
 * untouched.
 */
export type MenuItem<Extra extends object = object> = Extra & {
  /** Text of the entry. Also matched by {@link menuTypeahead}. */
  label?: string
  /** Draw a divider instead of an entry. Skipped by keyboard and typeahead. */
  separator?: boolean
  /** Skip this entry for keyboard navigation, typeahead and activation. */
  disabled?: boolean
  /** Child entries. An entry with a non-empty list is a submenu trigger. */
  items?: MenuItem<Extra>[]
}

/** What {@link menuKeyboard} decided to do with a key. */
export type MenuAction = 'none' | 'move' | 'open' | 'close' | 'activate'

export interface MenuKeyOptions {
  /**
   * Index of the current entry at every open level, outermost first. The last
   * index is the focused entry; every earlier index is an open submenu trigger.
   * `[]` when the menu is closed.
   */
  path: readonly number[]
  items: readonly MenuItem[]
  dir: Direction
  /** Axis of the menu the focused entry belongs to. Default `'vertical'`. */
  orientation?: MenuOrientation
}

export interface MenuKeyResult {
  /** The path after the key was applied. */
  path: number[]
  /**
   * - `'move'`: the path now points to another entry of the same level.
   * - `'open'`: a submenu (or the closed root menu) opened; focus its last entry.
   * - `'close'`: one level closed; an empty path means the whole menu closed.
   * - `'activate'`: the leaf entry was chosen.
   * - `'none'`: the key is not a menu key here; leave the event alone.
   */
  action: MenuAction
}

/** Box of the parent item, as `getBoundingClientRect()` reports it. */
export interface MenuRect {
  left: number
  right: number
}

/** Visible horizontal area a submenu has to fit into. */
export interface MenuViewport {
  /** Left edge of the viewport in CSS pixels. Default `0`. */
  left?: number
  /** Width of the viewport in CSS pixels. `Infinity` (the default) never flips. */
  width: number
}

export interface MenuAriaOptions {
  /** DOM id of the element with `role="menu"`. */
  id?: string
  /** Depth of the item: `0` in the root menu, `1` in a submenu, and so on. */
  level?: number
  /** Whether the submenu controlled by the item is open. */
  expanded?: boolean
  /** Whether the item opens a submenu. */
  hasPopup?: boolean
  /** Axis of the root menu. Default `'vertical'`. Submenus are always vertical. */
  orientation?: MenuOrientation
}

/** Props for a `role="menu"`, `role="menuitem"` or `role="group"` element. */
export interface MenuAriaProps {
  role: 'menu' | 'menuitem' | 'group'
  id?: string
  tabindex?: 0 | -1
  'aria-orientation'?: MenuOrientation
  'aria-haspopup'?: 'menu'
  'aria-expanded'?: 'true' | 'false'
  'aria-controls'?: string
  'aria-disabled'?: 'true'
}

/** `MenuAriaProps` narrowed to one role. */
export type MenuRoleProps<Role extends MenuAriaProps['role']> = MenuAriaProps & { role: Role }

function isEntry(item: MenuItem | undefined): item is MenuItem {
  return Boolean(item) && !item!.separator
}

function isEnabled(item: MenuItem | undefined): boolean {
  return isEntry(item) && !item!.disabled
}

/**
 * First (`step === 1`) or last (`step === -1`) enabled entry of `items`, or
 * `-1` when there is none.
 */
function firstEnabled(items: readonly MenuItem[], step: 1 | -1 = 1): number {
  for (let k = 0; k < items.length; k++) {
    const index = step === 1 ? k : items.length - 1 - k
    if (isEnabled(items[index])) return index
  }
  return -1
}

/**
 * Index of the next enabled entry from `from` in `step` direction, wrapping
 * around. `from` may be `-1` when nothing is current. `-1` when nothing is enabled.
 */
function nextEnabled(items: readonly MenuItem[], from: number, step: 1 | -1): number {
  const count = items.length
  if (!count) return -1
  const start = from >= 0 && from < count ? from : step === 1 ? -1 : 0
  for (let k = 1; k <= count; k++) {
    const index = ((start + step * k) % count + count) % count
    if (isEnabled(items[index])) return index
  }
  return -1
}

/**
 * Entry at `path`, or `undefined` when the path leaves the tree or crosses a
 * separator. Never throws.
 */
export function menuItemAt<Extra extends object>(items: readonly MenuItem<Extra>[], path: readonly number[]): MenuItem<Extra> | undefined {
  let item: MenuItem<Extra> | undefined
  let siblings: readonly MenuItem<Extra>[] = items
  for (const index of path) {
    item = siblings[index]
    if (!isEntry(item)) return undefined
    siblings = item.items ?? []
  }
  return item
}

/** Entries of the level the last index of `path` lives in; the root list when `path` is `[]`. */
export function menuItemsAt<Extra extends object>(items: readonly MenuItem<Extra>[], path: readonly number[]): readonly MenuItem<Extra>[] {
  const parent = path.length > 1 ? menuItemAt(items, path.slice(0, -1)) : undefined
  return path.length > 1 ? parent?.items ?? [] : items
}

/**
 * Shorten `path` to its longest valid prefix: every index must point to an
 * entry, and every entry but the last must own a submenu. Used when the item
 * tree changes under an open menu.
 */
export function normalizeMenuPath<Extra extends object>(items: readonly MenuItem<Extra>[], path: readonly number[]): number[] {
  const valid: number[] = []
  let siblings: readonly MenuItem<Extra>[] = items
  for (const index of path) {
    const item = siblings[index]
    if (!isEntry(item)) break
    valid.push(index)
    if (!item!.items?.length) break
    siblings = item!.items!
  }
  return valid
}

/**
 * Apply one key to an open menu path.
 *
 * ArrowDown and ArrowUp (or ArrowLeft and ArrowRight in a horizontal menu)
 * move with wrap and skip disabled entries and separators. The key that points
 * to the inline-end side - ArrowRight in LTR, ArrowLeft in RTL - opens a
 * submenu, and the opposite key closes it. Home and End jump to the first and
 * last enabled entries. Escape closes one level and returns an empty path when
 * the root level closes. Enter and Space activate a leaf entry; on a submenu
 * trigger they open it. A closed menu (`path: []`) opens on ArrowDown (first
 * entry), ArrowUp (last entry), Enter and Space.
 *
 * Keys that do nothing here return `action: 'none'` so the caller leaves the
 * keyboard event alone. Never throws, even for a stale path.
 *
 * @example
 * menuKeyboard('ArrowLeft', { path: [1], items, dir: 'rtl' })
 * // => { path: [1, 0], action: 'open' }
 */
export function menuKeyboard(key: string, options: MenuKeyOptions): MenuKeyResult {
  const { items, dir } = options
  const horizontal = (options.orientation ?? 'vertical') === 'horizontal'
  const none: MenuKeyResult = { path: [...options.path], action: 'none' }

  // Deepest level the path still describes: stop at a missing entry, a
  // separator, an entry without the submenu the path descends into, or a
  // child index that left the tree. Everything below is ignored.
  let siblings: readonly MenuItem[] = items
  let depth = 0
  for (let i = 0; i < options.path.length; i++) {
    const item = siblings[options.path[i]!]
    if (!isEntry(item)) break
    depth = i + 1
    if (i + 1 >= options.path.length || !isEntry(item!.items?.[options.path[i + 1]!])) break
    siblings = item!.items!
  }
  const base = options.path.slice(0, depth)
  const current = depth ? base[depth - 1]! : -1
  const item = current < 0 ? undefined : siblings[current]

  const move = (step: 1 | -1): MenuKeyResult => {
    const index = nextEnabled(siblings, current, step)
    return index < 0 ? none : { path: [...base.slice(0, -1), index], action: 'move' }
  }
  const jump = (step: 1 | -1): MenuKeyResult => {
    const index = firstEnabled(siblings, step)
    return index < 0 ? none : { path: [...base.slice(0, -1), index], action: 'move' }
  }
  const open = (): MenuKeyResult => {
    if (!isEnabled(item) || !item!.items?.some(isEntry)) return none
    const children = item!.items!
    const index = nextEnabled(children, -1, 1)
    return { path: [...base, index < 0 ? children.findIndex(isEntry) : index], action: 'open' }
  }
  // Opening the root menu from its trigger: first or last enabled entry.
  const openRoot = (step: 1 | -1): MenuKeyResult => {
    const index = firstEnabled(siblings, step)
    return index < 0 ? none : { path: [index], action: 'open' }
  }
  const close = (): MenuKeyResult => (depth > 1 ? { path: base.slice(0, -1), action: 'close' } : none)

  // The key that points at the inline-end side opens; the other one goes back.
  const openKey = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  const closeKey = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'

  if (depth === 0) {
    if (key === 'ArrowDown' || key === 'Enter' || key === ' ') return openRoot(1)
    if (key === 'ArrowUp') return openRoot(-1)
    return none
  }

  switch (key) {
    case 'ArrowDown':
    case 'ArrowUp': {
      const down = key === 'ArrowDown'
      return horizontal ? (down ? open() : close()) : move(down ? 1 : -1)
    }
    case openKey:
    case closeKey:
      return horizontal ? move(key === openKey ? 1 : -1) : (key === openKey ? open() : close())
    case 'Home':
      return jump(1)
    case 'End':
      return jump(-1)
    case 'Escape':
      return { path: base.slice(0, -1), action: 'close' }
    case 'Enter':
    case ' ':
      if (!isEnabled(item)) return none
      return item!.items?.some(isEntry) ? open() : { path: base, action: 'activate' }
  }
  return none
}

/**
 * Pick the side a submenu goes on. The inline-end side (`'end'`: right in LTR,
 * left in RTL) is tried first; when the submenu would overflow the viewport
 * there it flips to `'start'`. When neither side fits, the roomier one wins.
 * Non-finite measurements never flip: the result is `'end'`.
 *
 * @example
 * submenuSide({ left: 700, right: 800 }, 300, 1024, 'ltr') // => 'start'
 * submenuSide({ left: 700, right: 800 }, 300, 1024, 'rtl') // => 'end' (left of the item)
 */
export function submenuSide(
  rect: MenuRect,
  submenuWidth: number,
  viewport: number | MenuViewport = { width: Number.POSITIVE_INFINITY },
  dir: Direction,
): MenuSide {
  const finite = (value: number | undefined, fallback: number): number =>
    value !== undefined && Number.isFinite(value) ? value : fallback
  const width = Math.max(0, finite(submenuWidth, 0))
  const { left: viewportLeft, width: viewportWidth } = typeof viewport === 'number' ? { left: 0, width: viewport } : viewport
  // Without a usable viewport there is nothing to overflow against.
  if (!Number.isFinite(viewportWidth)) return 'end'
  const viewportStart = finite(viewportLeft, 0)
  const viewportEnd = viewportStart + Math.max(0, finite(viewportWidth, Number.POSITIVE_INFINITY))
  const itemStart = finite(rect?.left, 0)
  const itemEnd = Math.max(itemStart, finite(rect?.right, itemStart))
  // Physical space beyond the item's inline-end edge and before its inline-start edge.
  const endSpace = dir === 'rtl' ? itemStart - viewportStart : viewportEnd - itemEnd
  const startSpace = dir === 'rtl' ? viewportEnd - itemEnd : itemStart - viewportStart
  if (endSpace >= width) return 'end'
  if (startSpace >= width) return 'start'
  return endSpace >= startSpace ? 'end' : 'start'
}

/**
 * Props for the three ARIA roles of a menu: the `menu` container, its
 * `menuitem` entries and optional `group` wrappers.
 *
 * `menu` carries the `id` and `aria-orientation`. `menuitem` gets
 * `aria-haspopup="menu"`, `aria-expanded` and `aria-controls` only when it
 * opens a submenu, `tabindex="0"` in the root menu and `-1` in submenus, and
 * `aria-disabled="true"` for disabled entries.
 *
 * @example
 * const { menu, menuitem, group } = menuAria({ id: 'file-menu', hasPopup: true, expanded: false })
 */
export function menuAria(options: MenuAriaOptions = {}): { menu: MenuRoleProps<'menu'>; menuitem: MenuRoleProps<'menuitem'>; group: MenuRoleProps<'group'> } {
  const level = options.level ?? 0
  const hasPopup = options.hasPopup === true
  const menu: MenuRoleProps<'menu'> = {
    role: 'menu',
    'aria-orientation': level === 0 ? (options.orientation ?? 'vertical') : 'vertical',
  }
  if (options.id) menu.id = options.id
  return {
    menu,
    menuitem: {
      role: 'menuitem',
      tabindex: level === 0 ? 0 : -1,
      'aria-haspopup': hasPopup ? 'menu' : undefined,
      'aria-expanded': hasPopup ? (options.expanded ? 'true' : 'false') : undefined,
      'aria-controls': hasPopup && options.id ? options.id : undefined,
    },
    group: { role: 'group' },
  }
}

/**
 * Index of the next entry in `items` whose folded label starts with the folded
 * `buffer`, searching from `current + 1` and wrapping around. Disabled entries,
 * separators and entries without a label are skipped. Labels are folded with
 * {@link foldSearchText}, so `احمد` finds `أَحْمَد`. Returns `-1` when nothing matches.
 *
 * @example
 * menuTypeahead([{ label: 'أَحْمَد' }, { label: 'زياد' }], 'احمد', -1) // => 0
 */
export function menuTypeahead<Extra extends object>(items: readonly MenuItem<Extra>[], buffer: string, current?: number): number {
  const query = foldSearchText(buffer)
  const count = items.length
  if (!query || !count) return -1
  const start = current !== undefined && current >= 0 && current < count ? current + 1 : 0
  for (let k = 0; k < count; k++) {
    const index = (start + k) % count
    const item = items[index]
    if (!isEnabled(item) || !foldSearchText(item!.label).startsWith(query)) continue
    return index
  }
  return -1
}
