import type { ComputedRef, Ref } from 'vue'
import { h, ref } from 'vue'
import { MenuList, menuAria, menuKeyboard, menuTypeahead, submenuSide, useMenu } from 'vue-rtl-kit'
import type {
  MenuAction,
  MenuAriaOptions,
  MenuAriaProps,
  MenuItem,
  MenuItemProps,
  MenuItemSlotProps,
  MenuKeyOptions,
  MenuKeyResult,
  MenuKeyEvent,
  MenuOrientation,
  MenuProps,
  MenuRect,
  MenuRoleProps,
  MenuSide,
  MenuViewport,
  UseMenuOptions,
  UseMenuReturn,
} from 'vue-rtl-kit'

export interface FileItem {
  value?: string
  icon?: string
}

export const items: MenuItem<FileItem>[] = [
  { label: 'New', value: 'new' },
  { separator: true },
  { label: 'Open', value: 'open', items: [{ label: 'Recent', value: 'recent', icon: 'clock' }] },
]

export const options: MenuKeyOptions = { path: [1, 0], items, dir: 'rtl', orientation: 'vertical' }
export const result: MenuKeyResult = menuKeyboard('ArrowLeft', options)
export const action: MenuAction = result.action
export const next: number[] = result.path

export const side: MenuSide = submenuSide({ left: 10, right: 90 }, 120, 1024, 'ltr')
const viewport: MenuViewport = { left: 0, width: 1024 }
const rect: MenuRect = { left: 0, right: 10 }
submenuSide(rect, 120, viewport, 'rtl')
submenuSide(rect, 120, undefined, 'rtl')
submenuSide(rect, 120, { width: 1024 }, 'rtl')

export const ariaOptions: MenuAriaOptions = { id: 'file-menu', level: 1, expanded: true, hasPopup: true, orientation: 'horizontal' }
export const menu: MenuRoleProps<'menu'> = menuAria(ariaOptions).menu
export const menuitem: MenuRoleProps<'menuitem'> = menuAria(ariaOptions).menuitem
export const group: MenuRoleProps<'group'> = menuAria(ariaOptions).group
export const props: MenuAriaProps = menu
export const orientation: MenuOrientation | undefined = menu['aria-orientation']
export const tabStop: 0 | -1 = menuitem.tabindex!
// @ts-expect-error Only the three menu roles exist.
const noList = menuAria(ariaOptions).list
// @ts-expect-error A menu item cannot take the group role.
const wrong: MenuRoleProps<'menuitem'> = group

export const match: number = menuTypeahead(items, 'احمد', 0)

export const useOptions: UseMenuOptions<FileItem> = {
  items,
  dir: () => 'rtl',
  trigger: ref<HTMLElement | null>(null),
  hoverDelay: 150,
  id: 'files',
  onSelect: (item, path) => {
    const value: string | undefined = item.value
    const index: number = path[0]!
    return [value, index] as const
  },
}
const localItems = ref(items)
export const menuState: UseMenuReturn = useMenu({ items: localItems, onSelect: item => String(item.value) })
export const path: Ref<number[]> = menuState.path
export const open: boolean = menuState.isOpen.value
export const dir: ComputedRef<'rtl' | 'ltr'> = menuState.dir
menuState.open([1, 0])
menuState.close(false)
menuState.activate([0])
menuState.hover([1])
menuState.cancelHover()
export const keydown: (event: KeyboardEvent) => void = menuState.onKeydown
export const menuKey: MenuKeyEvent = { key: 'Escape', preventDefault: () => {} }
menuState.onKeydown(menuKey)
export const itemProps: MenuItemProps = menuState.itemProps([1, 0])
export const menuProps: MenuProps = menuState.menuProps(1)
export const itemSide: MenuSide = menuState.side(1, 200)
export const baseId: string = menuState.id
export const slot: (props: MenuItemSlotProps<FileItem>) => void = ({ item, path: at, index, active, disabled, hasPopup, expanded, activate }) => {
  const value: string | undefined = item.value
  activate()
  return [value, at, index, active, disabled, hasPopup, expanded] as const
}

export const list = h(MenuList, {
  items,
  dir: 'rtl',
  label: 'Files',
  onSelect: (item: MenuItem<FileItem>, path: number[]) => [item.label, path],
}, { item: ({ item, activate }: MenuItemSlotProps<FileItem>) => h('span', { onClick: activate }, item.value) })
h(MenuList, { items: [{ label: 'Plain' }] })

// @ts-expect-error The item tree is required.
h(MenuList, { label: 'Files' })
// @ts-expect-error A side is either the start or the end.
const invalidSide: MenuSide = 'left'
// @ts-expect-error A menu action names one of the five outcomes.
const invalidAction: MenuAction = 'toggle'
// @ts-expect-error The orientation is vertical or horizontal.
menuKeyboard('ArrowDown', { path: [], items, dir: 'ltr', orientation: 'diagonal' })
void [wrong, noList, invalidSide, invalidAction, props, tabStop, next, action, side, match, open, keydown, itemProps, menuProps, itemSide, baseId, slot, list, orientation]
