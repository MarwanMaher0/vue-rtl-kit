import type { ComponentPublicInstance, PropType, SlotsType, VNode } from 'vue'
import { defineComponent, h, ref } from 'vue'
import { useMenu } from '../composables/useMenu'
import { menuItemAt, menuKeyboard } from '../menu'
import type { MenuItem, MenuSide } from '../menu'
import type { Direction } from '../types'

export interface MenuItemSlotProps<Extra extends object = object> {
  /** The entry being rendered. */
  item: MenuItem<Extra>
  /** Index of the entry at every open level, outermost first. */
  path: number[]
  /** Index of the entry inside its own menu. */
  index: number
  /** `true` for the current entry of the deepest open level. */
  active: boolean
  disabled: boolean
  /** The entry opens a submenu. */
  hasPopup: boolean
  /** The submenu of the entry is open. */
  expanded: boolean
  /** Choose the entry: runs `onSelect` for a leaf, toggles the submenu of a trigger. */
  activate: () => void
}

const listStyle = {
  listStyle: 'none',
  margin: '0',
  padding: '0.25em',
  minInlineSize: '12em',
  background: 'Canvas',
  border: '1px solid',
} as const

// The root menu drops below the trigger; the trigger is its label.
const rootStyle = { position: 'absolute', insetBlockStart: '100%', insetInlineStart: '0', zIndex: '1' } as const

// Submenus sit against the inline-end edge of their entry by default and move
// to the inline-start edge when `side()` flips. Logical insets resolve against
// the `dir` of the wrapper, so one style serves both directions.
const submenuStyle = (side: MenuSide) => ({
  position: 'absolute',
  insetBlockStart: '0',
  insetInlineStart: side === 'end' ? '100%' : 'auto',
  insetInlineEnd: side === 'start' ? '100%' : 'auto',
} as const)

const entryStyle = { display: 'flex', alignItems: 'center', gap: '0.5em', inlineSize: '100%', textAlign: 'start', font: 'inherit', color: 'inherit' } as const
const separatorStyle = { borderTop: '1px solid', marginBlock: '0.25em' } as const

/** A chevron glyph pointing at the inline-end side: right in LTR, left in RTL. */
function chevron(right: boolean): VNode {
  return h('span', { 'aria-hidden': 'true', style: { flexShrink: 0, marginInlineStart: 'auto' } }, right ? '›' : '‹')
}

function motionReduced(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Fade a submenu in over 120 ms once it is in the DOM. Nothing runs under
 * `prefers-reduced-motion`, where the submenu simply appears.
 */
const entered = new WeakSet<Element>()

function enter(element: Element | ComponentPublicInstance | null): void {
  const el = element instanceof HTMLElement ? element : null
  // Vue runs a function ref on every patch; fade each submenu in only once.
  if (!el || entered.has(el) || motionReduced() || typeof el.animate !== 'function') return
  entered.add(el)
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' })
}

/**
 * A nested menu behind a trigger button. Submenus open on the inline-end side
 * of their entry (the left in RTL) and flip when the viewport has no room,
 * the keys that open and close them follow `dir`, and focus stays inside the
 * open levels. Import locally.
 *
 * @example
 * <MenuList :items="[{ label: 'ملف', items: [{ label: 'جديد' }] }]" dir="rtl" label="خيارات" />
 */
export const MenuList = /*#__PURE__*/ defineComponent({
  name: 'MenuList',
  props: {
    /** The entry tree. An entry with `items` is a submenu trigger. */
    items: { type: Array as PropType<MenuItem[]>, required: true },
    /** Direction. Defaults to the nearest `<RtlProvider>` or `createRtl()` direction. */
    dir: { type: String as PropType<Direction>, default: undefined },
    /** Trigger text and accessible name of the menu. Default `Menu`, or `القائمة` in RTL. */
    label: { type: String, default: undefined },
  },
  emits: ['select'],
  slots: Object as SlotsType<{ item: MenuItemSlotProps }>,
  setup(props, { emit, slots }) {
    const trigger = ref<HTMLButtonElement | null>(null)
    const menu = useMenu({
      items: () => props.items,
      dir: () => props.dir,
      trigger,
      onSelect: (item, path) => emit('select', item, path),
    })
    const { path, isOpen, dir } = menu
    const triggerId = `${menu.id}-trigger`
    const covers = (at: number[]): boolean => at.every((index, i) => path.value[i] === index)

    // Enter and Space use the trigger's native click. Escape closes, and the
    // arrow keys open the menu directly on its first or last entry.
    function onTriggerKeydown(event: KeyboardEvent): void {
      if (event.defaultPrevented || event.isComposing) return
      if (event.key === 'Escape' && isOpen.value) {
        event.preventDefault()
        menu.close()
      }
      else if (!isOpen.value && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        const result = menuKeyboard(event.key, { path: [], items: props.items, dir: dir.value })
        if (result.action === 'open') {
          event.preventDefault()
          menu.open(result.path)
        }
      }
    }

    function renderLevel(level: number, at: number[]): VNode {
      const submenu = level > 0
      const entries = at.length ? menuItemAt(props.items, at)?.items ?? [] : props.items
      const listProps = menu.menuProps(level)
      const list = h('ul', {
        ...listProps,
        key: `level-${level}`,
        'aria-labelledby': level === 0 ? triggerId : listProps['aria-labelledby'],
        class: ['rtl-menu-list', submenu ? 'rtl-menu-submenu' : 'rtl-menu-root'],
        style: [listStyle, submenu ? submenuStyle(menu.side(level)) : rootStyle],
        // The root keeps the ref `menuProps()` uses to recognise outside presses.
        ...(submenu ? { ref: enter } : {}),
      }, entries.map((item, index) => renderItem(item, [...at, index])))
      return list
    }

    function renderItem(item: MenuItem, at: number[]): VNode {
      const index = at[at.length - 1]!
      if (item.separator) {
        return h('li', { key: `separator-${index}`, role: 'none', class: 'rtl-menu-separator' },
          h('div', { role: 'separator', style: separatorStyle }))
      }
      const hasPopup = Boolean(item.items?.length)
      const expanded = hasPopup && path.value.length > at.length && covers(at)
      const active = path.value.length === at.length && covers(at)
      const activate = (): void => menu.activate(at)
      const content = slots.item
        ? slots.item({ item, path: at, index, active, disabled: Boolean(item.disabled), hasPopup, expanded, activate })
        : item.label
      return h('li', { key: `entry-${index}`, role: 'none', class: 'rtl-menu-entry', style: { position: 'relative' } }, [
        h('button', {
          ...menu.itemProps(at),
          type: 'button',
          class: active ? 'rtl-menu-item is-active' : 'rtl-menu-item',
          style: entryStyle,
        }, [
          h('span', { class: 'rtl-menu-label' }, content),
          hasPopup ? chevron(dir.value === 'ltr') : null,
        ]),
        expanded ? renderLevel(at.length, at) : null,
      ])
    }

    return () => h('div', { class: 'rtl-menu', dir: dir.value, style: { position: 'relative', display: 'inline-block' } }, [
      h('button', {
        id: triggerId,
        ref: trigger,
        type: 'button',
        class: 'rtl-menu-trigger',
        'aria-haspopup': 'menu',
        'aria-expanded': isOpen.value ? 'true' : 'false',
        'aria-controls': isOpen.value ? `${menu.id}-menu-0` : undefined,
        onClick: () => (isOpen.value ? menu.close() : menu.open()),
        onKeydown: onTriggerKeydown,
      }, props.label ?? (dir.value === 'rtl' ? 'القائمة' : 'Menu')),
      isOpen.value ? renderLevel(0, []) : null,
    ])
  },
})
