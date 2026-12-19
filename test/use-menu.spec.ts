import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import type { Ref } from 'vue'
import { computed, defineComponent, h, nextTick, ref } from 'vue'
import { RtlProvider } from '../src/components/RtlProvider'
import { createRtl } from '../src/core'
import { useMenu } from '../src/composables/useMenu'
import type { UseMenuOptions, UseMenuReturn } from '../src/composables/useMenu'
import { menuTypeahead } from '../src/menu'
import type { MenuItem } from '../src/menu'

const tree: MenuItem[] = [
  { label: 'New' },
  { label: 'Open', items: [{ label: 'Recent', items: [{ label: 'a.txt' }] }, { label: 'Folder', disabled: true }] },
  { separator: true },
  { label: 'احمد' },
  { label: 'Ahmed', disabled: true },
]

interface Harness {
  wrapper: VueWrapper
  menu: UseMenuReturn
  selected: Array<[MenuItem, number[]]>
  items: typeof tree | { value: MenuItem[] }
}

const flush = async (): Promise<void> => {
  await nextTick()
  await nextTick()
}

/** A trigger button plus two levels of plain markup bound to the composable. */
function renderMenu(options: Partial<UseMenuOptions> = {}, items: MenuItem[] | Ref<MenuItem[]> = tree, provide?: 'rtl' | 'ltr'): Harness {
  const selected: Array<[MenuItem, number[]]> = []
  const list: Ref<MenuItem[]> = Array.isArray(items) ? (ref(items) as unknown as Ref<MenuItem[]>) : items
  let menu!: UseMenuReturn
  const trigger = ref<HTMLElement | null>(null)
  const Child = defineComponent({
    setup() {
      menu = useMenu({ items: () => list.value, onSelect: (item, path) => selected.push([item, path]), trigger, ...options })
      const entry = (at: number[]): ReturnType<typeof h> => h('button', { ...menu.itemProps(at) }, String(menuItemAt(at)?.label))
      const menuItemAt = (at: number[]): MenuItem | undefined => {
        let item: MenuItem | undefined
        let siblings = list.value
        for (const index of at) {
          item = siblings[index]
          siblings = item?.items ?? []
        }
        return item
      }
      const level = (at: number[]): ReturnType<typeof h> => h('ul', menu.menuProps(at.length), (menuItemAt(at)?.items ?? list.value).map((item, index) => h('li', [
        item.separator ? h('div', { role: 'separator' }) : entry([...at, index]),
        item.items?.length && menu.path.value.length > at.length + 1 && at.every((v, i) => menu.path.value[i] === v) && menu.path.value[at.length] === index ? level([...at, index]) : null,
      ])))
      return () => h('div', [
        h('button', { id: 'trigger', ref: trigger, type: 'button' }, 'Trigger'),
        menu.isOpen.value ? level([]) : null,
      ])
    },
  })
  const Root = provide
    ? defineComponent({ setup: () => () => h(RtlProvider, { dir: provide, locale: provide === 'rtl' ? 'ar' : 'en' }, () => h(Child)) })
    : Child
  const wrapper = mount(Root, { attachTo: document.body })
  return { wrapper, menu, selected, items: list }
}

const activePath = (): string | null => (document.activeElement as HTMLElement | null)?.dataset.menuPath ?? null
const press = async (harness: Harness, key: string, init: KeyboardEventInit = {}): Promise<void> => {
  const target = document.activeElement instanceof HTMLElement && document.activeElement.dataset.menuPath
    ? document.activeElement
    : harness.wrapper.get('[role="menu"]').element
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
  await flush()
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('useMenu', () => {
  it('opens on the first enabled entry, moves with the arrow keys and closes back to the trigger', async () => {
    const harness = renderMenu()
    const { wrapper, menu } = harness
    const trigger = wrapper.get<HTMLButtonElement>('#trigger').element
    expect(menu.path.value).toEqual([])
    expect(menu.isOpen.value).toBe(false)
    expect(menu.dir.value).toBe('ltr')
    expect(menu.side()).toBe('end')
    expect(menu.menuProps().onKeydown).toBe(menu.onKeydown)

    trigger.focus()
    menu.open()
    await flush()
    expect(menu.path.value).toEqual([0])
    expect(activePath()).toBe('0')
    expect(menu.itemProps([0]).tabindex).toBe(0)
    expect(menu.itemProps([1]).tabindex).toBe(-1)
    expect(menu.itemProps([0]).id).toBe(`${menu.id}-item-0`)
    expect(menu.itemProps([0]).role).toBe('menuitem')
    expect(menu.itemProps([4])['aria-disabled']).toBe('true')
    expect(menu.itemProps([0])['aria-disabled']).toBeUndefined()
    expect(menu.itemProps([0])['aria-haspopup']).toBeUndefined()

    await press(harness, 'ArrowDown')
    expect(menu.path.value).toEqual([1])
    await press(harness, 'ArrowDown')
    expect(menu.path.value).toEqual([3])
    expect(activePath()).toBe('3')
    await press(harness, 'ArrowDown')
    expect(menu.path.value).toEqual([0])

    await press(harness, 'End')
    expect(menu.path.value).toEqual([3])
    await press(harness, 'Home')
    expect(menu.path.value).toEqual([0])

    await press(harness, 'Escape')
    expect(menu.path.value).toEqual([])
    expect(menu.isOpen.value).toBe(false)
    expect(document.activeElement).toBe(trigger)
  })

  it('opens submenus with the inline-end key and closes them with the other one', async () => {
    const harness = renderMenu({ dir: 'rtl' })
    const { menu } = harness
    harness.wrapper.get<HTMLElement>('#trigger').element.focus()
    menu.open()
    await flush()
    expect(menu.dir.value).toBe('rtl')

    await press(harness, 'ArrowDown')
    expect(menu.path.value).toEqual([1])
    expect(menu.itemProps([1])).toMatchObject({ 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': `${menu.id}-menu-1` })
    await press(harness, 'ArrowLeft')
    expect(menu.path.value).toEqual([1, 0])
    expect(activePath()).toBe('1-0')
    expect(menu.itemProps([1])).toMatchObject({ 'aria-expanded': 'true' })
    expect(menu.itemProps([1]).tabindex).toBe(0)
    expect(menu.itemProps([1, 0])).toMatchObject({ tabindex: -1, id: `${menu.id}-item-1-0` })
    expect(menu.itemProps([1, 1])).toMatchObject({ 'aria-disabled': 'true', tabindex: -1 })
    const submenu = harness.wrapper.findAll('[role="menu"]')[1]!
    expect(submenu.attributes()).toMatchObject({ id: `${menu.id}-menu-1`, 'aria-labelledby': `${menu.id}-item-1`, 'aria-orientation': 'vertical' })
    expect(harness.wrapper.get('[role="menu"]').attributes()).toMatchObject({ id: `${menu.id}-menu-0`, 'aria-orientation': 'vertical' })

    // ArrowRight goes back in RTL, and the entry that owned the submenu is focused again.
    await press(harness, 'ArrowRight')
    expect(menu.path.value).toEqual([1])
    expect(activePath()).toBe('1')
    expect(harness.wrapper.findAll('[role="menu"]')).toHaveLength(1)

    await press(harness, 'ArrowLeft')
    expect(menu.path.value).toEqual([1, 0])
    await press(harness, 'ArrowLeft')
    expect(menu.path.value).toEqual([1, 0, 0])
    expect(activePath()).toBe('1-0-0')
    await press(harness, 'Escape')
    expect(menu.path.value).toEqual([1, 0])
    await press(harness, 'Escape')
    expect(menu.path.value).toEqual([1])
    await press(harness, 'Escape')
    expect(menu.path.value).toEqual([])
    expect(document.activeElement).toBe(harness.wrapper.get<HTMLElement>('#trigger').element)
  })

  it('takes the direction from the nearest provider and follows a direction change while a submenu is open', async () => {
    const dir = ref<'ltr' | 'rtl'>('ltr')
    const harness = renderMenu({ dir })
    const { menu } = harness
    harness.wrapper.get<HTMLElement>('#trigger').element.focus()
    menu.open()
    await flush()
    await press(harness, 'ArrowDown')
    await press(harness, 'ArrowRight')
    expect(menu.path.value).toEqual([1, 0])

    dir.value = 'rtl'
    await nextTick()
    // Same open path, mirrored keys: ArrowRight now closes and ArrowLeft opens.
    expect(menu.path.value).toEqual([1, 0])
    await press(harness, 'ArrowRight')
    expect(menu.path.value).toEqual([1])
    await press(harness, 'ArrowLeft')
    expect(menu.path.value).toEqual([1, 0])
    expect(menu.dir.value).toBe('rtl')
  })

  it('reads the direction from the direction context', async () => {
    const rtl = renderMenu({}, tree, 'rtl')
    expect(rtl.menu.dir.value).toBe('rtl')
    const ltr = renderMenu({}, tree, 'ltr')
    expect(ltr.menu.dir.value).toBe('ltr')
    const app = createRtl({ defaultLocale: 'ar', locales: { ar: 'rtl', en: 'ltr' } })
    let fromApp = ''
    const wrapper = mount(defineComponent({
      setup() {
        fromApp = useMenu({ items: tree }).dir.value
        return () => null
      },
    }), { global: { plugins: [app] } })
    expect(fromApp).toBe('rtl')
    wrapper.unmount()
    app.dispose()
    rtl.wrapper.unmount()
    ltr.wrapper.unmount()
  })

  it('activates leaves with Enter, Space and click, then closes and returns focus to the trigger', async () => {
    const harness = renderMenu()
    const { wrapper, menu, selected } = harness
    const trigger = wrapper.get<HTMLButtonElement>('#trigger').element
    trigger.focus()
    menu.open()
    await flush()

    await press(harness, 'ArrowDown')
    const open = wrapper.get<HTMLButtonElement>('[data-menu-path="1"]')
    open.element.click()
    await flush()
    expect(selected).toEqual([])
    expect(menu.path.value).toEqual([1, 0])

    await press(harness, 'Enter')
    expect(menu.path.value).toEqual([1, 0, 0])
    expect(selected).toEqual([])
    await press(harness, 'Enter')
    expect(selected).toEqual([[{ label: 'a.txt' }, [1, 0, 0]]])
    expect(menu.isOpen.value).toBe(false)
    expect(document.activeElement).toBe(trigger)

    menu.open([3])
    await flush()
    await press(harness, ' ')
    expect(selected.map(([item]) => item.label)).toEqual(['a.txt', 'احمد'])
    expect(document.activeElement).toBe(trigger)

    // A disabled entry never activates.
    menu.open([4])
    await flush()
    await press(harness, 'Enter')
    wrapper.get<HTMLButtonElement>('[data-menu-path="4"]').element.click()
    await flush()
    expect(selected).toHaveLength(2)

    // Closing without restoring focus leaves focus alone, like Tab does.
    menu.open([0])
    await flush()
    await press(harness, 'Tab')
    expect(menu.isOpen.value).toBe(false)
    expect(document.activeElement).not.toBe(trigger)
  })

  it('ignores modified keys, handled events and composition', async () => {
    const harness = renderMenu()
    const { wrapper, menu } = harness
    wrapper.get<HTMLElement>('#trigger').element.focus()
    menu.open([0])
    await flush()
    for (const init of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { isComposing: true }]) {
      await press(harness, 'ArrowDown', init)
      expect(menu.path.value).toEqual([0])
    }
    const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    event.preventDefault()
    wrapper.get('[role="menu"]').element.dispatchEvent(event)
    await flush()
    expect(menu.path.value).toEqual([0])
    expect(event.defaultPrevented).toBe(true)
  })

  it('leaves printable keys to the caller, so menuTypeahead can be wired separately', async () => {
    const harness = renderMenu()
    const { wrapper, menu } = harness
    wrapper.get<HTMLElement>('#trigger').element.focus()
    menu.open([0])
    await flush()
    const event = new KeyboardEvent('keydown', { key: 'ا', bubbles: true, cancelable: true })
    wrapper.get('[role="menu"]').element.dispatchEvent(event)
    await flush()
    expect(event.defaultPrevented).toBe(false)
    expect(menu.path.value).toEqual([0])
    expect(menuTypeahead(tree, 'ا', 0)).toBe(3)
    // Writing the path directly does not move focus; opening at it does.
    menu.path.value = [menuTypeahead(tree, 'ا', 0)]
    await flush()
    expect(activePath()).toBe('0')
    menu.open([menuTypeahead(tree, 'ا', 0)])
    await flush()
    expect(activePath()).toBe('3')
  })

  it('closes on a pointer press outside the menu and its trigger, but not inside', async () => {
    const { wrapper, menu } = renderMenu()
    const trigger = wrapper.get<HTMLButtonElement>('#trigger').element
    trigger.focus()
    menu.open()
    await flush()
    const outside = document.createElement('button')
    document.body.appendChild(outside)

    wrapper.get('[data-menu-path="0"]').element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    await flush()
    expect(menu.isOpen.value).toBe(true)
    trigger.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    await flush()
    expect(menu.isOpen.value).toBe(true)

    outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    await flush()
    expect(menu.isOpen.value).toBe(false)
    expect(document.activeElement).not.toBe(trigger)

    // Opening again re-arms the listener; unmounting removes it.
    menu.open()
    await flush()
    outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    await flush()
    expect(menu.isOpen.value).toBe(false)
    menu.open()
    await flush()
    wrapper.unmount()
    outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    await flush()
    expect(menu.isOpen.value).toBe(true)
    outside.remove()
  })

  it('opens a hovered submenu after the delay, cancels a pending hover, and clears the timer on unmount', async () => {
    vi.useFakeTimers()
    const { wrapper, menu } = renderMenu({ dir: 'rtl', hoverDelay: 150 })
    wrapper.get<HTMLElement>('#trigger').element.focus()
    menu.open()
    await flush()

    menu.itemProps([1]).onPointerenter()
    vi.advanceTimersByTime(149)
    expect(menu.path.value).toEqual([0])
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(menu.path.value).toEqual([1, 0])
    // Hovering does not move focus.
    expect(document.activeElement).toBe(wrapper.get('[data-menu-path="0"]').element)

    // A leaf entry hovered later becomes current and closes the deeper levels.
    menu.itemProps([3]).onPointerenter()
    vi.advanceTimersByTime(150)
    await nextTick()
    expect(menu.path.value).toEqual([3])

    // Hovering the entry whose submenu is open changes nothing.
    menu.itemProps([1]).onPointerenter()
    vi.advanceTimersByTime(150)
    await nextTick()
    expect(menu.path.value).toEqual([1, 0])

    // Leaving the entry cancels the pending hover, and so does a key press.
    menu.itemProps([3]).onPointerenter()
    menu.itemProps([3]).onPointerleave()
    vi.advanceTimersByTime(150)
    expect(menu.path.value).toEqual([1, 0])
    menu.itemProps([3]).onPointerenter()
    wrapper.get('[data-menu-path="1"]').element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
    vi.advanceTimersByTime(150)
    expect(menu.path.value).toEqual([1, 0, 0])
    menu.cancelHover()
    menu.itemProps([0]).onPointerenter()
    // Unmounting clears the pending hover: nothing opens afterwards.
    wrapper.unmount()
    vi.advanceTimersByTime(150)
    expect(menu.path.value).toEqual([1, 0, 0])
  })

  it('flips the submenu side when the viewport has no room on the inline-end side', async () => {
    const dir = ref<'ltr' | 'rtl'>('rtl')
    const { wrapper, menu } = renderMenu({ dir })
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => 1024 })
    const trigger = wrapper.get<HTMLElement>('#trigger').element
    trigger.focus()
    menu.open([1, 0])
    await flush()
    const entry = wrapper.get<HTMLElement>('[data-menu-path="1"]').element
    const rect = (left: number): DOMRect => ({ left, right: left + 80, width: 80, height: 20, top: 0, bottom: 20, x: left, y: 0, toJSON: () => ({}) }) as DOMRect
    try {
      // In RTL the inline-end side is the left of the entry.
      entry.getBoundingClientRect = () => rect(900)
      expect(menu.side(1)).toBe('end')
      expect(menu.side()).toBe('end')
      entry.getBoundingClientRect = () => rect(40)
      expect(menu.side(1)).toBe('start')
      expect(menu.side(1, 20)).toBe('end')
      // In LTR the inline-end side is the right of the entry: the same measurements flip the other way.
      dir.value = 'ltr'
      await nextTick()
      expect(menu.side(1)).toBe('end')
      entry.getBoundingClientRect = () => rect(900)
      expect(menu.side(1)).toBe('start')
      expect(menu.side(1, 20)).toBe('end')
      // Nothing is measured for a level that is not open, or without a viewport.
      expect(menu.side(2)).toBe('end')
      Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => 0 })
      expect(menu.side(1)).toBe('end')
    }
    finally {
      delete (document.documentElement as { clientWidth?: number }).clientWidth
    }
  })

  it('flips by the measured submenu width and the offset parent, not by the width of the entry', async () => {
    const { wrapper, menu } = renderMenu({ dir: 'rtl' })
    document.body.append(wrapper.element)
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => 1024 })
    wrapper.get<HTMLElement>('#trigger').element.focus()
    menu.open([1, 0])
    await flush()
    const entry = wrapper.get<HTMLElement>('[data-menu-path="1"]').element
    const submenu = wrapper.get<HTMLElement>('#' + menu.menuProps(1).id).element
    const wrapperEl = document.createElement('li')
    const rect = (left: number, width: number): DOMRect => ({ left, right: left + width, width, height: 20, top: 0, bottom: 20, x: left, y: 0, toJSON: () => ({}) }) as DOMRect
    try {
      // The entry is a narrow 80 px button; the submenu is 300 px wide. In RTL
      // it needs 300 px to the left of the entry, and only 200 px are there.
      entry.getBoundingClientRect = () => rect(200, 80)
      expect(menu.side(1)).toBe('end')
      submenu.getBoundingClientRect = () => rect(0, 300)
      expect(menu.side(1)).toBe('start')
      // An explicit width still wins over the measurement.
      expect(menu.side(1, 20)).toBe('end')

      // The submenu is placed against its offset parent, here wider than the entry:
      // its left edge, not the entry's, is where the submenu ends.
      submenu.getBoundingClientRect = () => rect(0, 150)
      expect(menu.side(1)).toBe('end')
      wrapperEl.getBoundingClientRect = () => rect(120, 400)
      Object.defineProperty(submenu, 'offsetParent', { configurable: true, get: () => wrapperEl })
      expect(menu.side(1)).toBe('start')
    }
    finally {
      delete (document.documentElement as { clientWidth?: number }).clientWidth
      wrapper.element.remove()
    }
  })

  it('keeps the open path valid when entries change under it', async () => {
    const items = ref<MenuItem[]>([{ label: 'A', items: [{ label: 'a1' }, { label: 'a2' }] }, { label: 'B' }]) as Ref<MenuItem[]>
    const { wrapper, menu } = renderMenu({}, items)
    wrapper.get<HTMLElement>('#trigger').element.focus()
    menu.open([0, 1])
    await flush()
    expect(menu.path.value).toEqual([0, 1])

    // Removing the focused entry truncates the path to its parent.
    items.value = [{ label: 'A', items: [{ label: 'a1' }] }, { label: 'B' }]
    await nextTick()
    expect(menu.path.value).toEqual([0])

    // Removing the submenu from the open trigger keeps the trigger current.
    menu.open([0, 0])
    await flush()
    items.value = [{ label: 'A' }, { label: 'B' }]
    await nextTick()
    expect(menu.path.value).toEqual([0])

    // Removing the root entry closes the menu, and a stale path never throws.
    menu.open([0, 1])
    await flush()
    expect(menu.path.value).toEqual([0])
    items.value = []
    await nextTick()
    expect(menu.path.value).toEqual([])
    expect(menu.isOpen.value).toBe(false)
    menu.path.value = [5, 1]
    await nextTick()
    expect(menu.path.value).toEqual([])
    items.value = [{ label: 'B', items: [{ label: 'b1' }] }]
    menu.open([0, 9])
    expect(menu.path.value).toEqual([0])
  })

  it('is safe to call outside a component and on the server', () => {
    const menu = useMenu({ items: computed(() => tree) })
    expect(menu.path.value).toEqual([])
    expect(menu.side()).toBe('end')
    expect(menu.itemProps([0]).id).toBe(`${menu.id}-item-0`)
    menu.onKeydown({ key: 'ArrowDown', preventDefault: vi.fn() })
    expect(menu.path.value).toEqual([0])
    menu.close()
    expect(menu.isOpen.value).toBe(false)
  })
})
