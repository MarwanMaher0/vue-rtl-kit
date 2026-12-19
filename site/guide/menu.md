# Menus and submenus

A menu written for LTR opens every submenu to the right of its entry and binds ArrowRight to "open". Both are wrong in an Arabic interface. The submenu belongs on the inline-end side of its entry, which is the left, and ArrowLeft is the key that points that way. Reversing the keys alone is not enough either: near the edge of the viewport the submenu has to flip to the other side, whichever direction the page is in.

`vue-rtl-kit` derives the keys and the side from `dir`, so one item tree works in both directions.

## Add a menu

Import `MenuList` locally. Pass the entry tree and, unless the surrounding `<RtlProvider>` or `createRtl()` already sets the direction, a `dir`. An entry with an `items` array is a submenu trigger; `disabled` and `separator: true` entries are skipped by the keyboard.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { MenuList } from 'vue-rtl-kit'
import type { MenuItem } from 'vue-rtl-kit'

const items: MenuItem[] = [
  { label: 'ملف', items: [
    { label: 'جديد' },
    { label: 'فتح', items: [{ label: 'الأخيرة' }, { label: 'مجلد', disabled: true }] },
    { separator: true },
    { label: 'حفظ' },
  ] },
  { label: 'تحرير', items: [{ label: 'تراجع' }, { label: 'إعادة' }] },
  { label: 'مساعدة' },
]
const last = ref('')
</script>

<template>
  <MenuList :items="items" dir="rtl" label="خيارات" @select="last = $event.label" />
</template>
```

The trigger shows `label` and is the accessible name of the menu (`Menu` or `القائمة` by default). Choosing a leaf entry emits `select` with the entry and its path, then closes the menu and returns focus to the trigger. The `item` slot replaces the text of every entry; its `activate` callback chooses the entry, so custom content stays clickable:

```vue
<MenuList :items="items" dir="rtl">
  <template #item="{ item, active, hasPopup, expanded, activate }">
    <span :class="{ 'is-current': active }" @click="activate">{{ item.label }}</span>
    <small v-if="hasPopup">{{ expanded ? 'مفتوح' : '' }}</small>
  </template>
</MenuList>
```

Labels are rendered as text. Pass real elements through the slot instead of HTML strings. Submenus fade in over 120 ms; under `prefers-reduced-motion` they appear at once.

## Keyboard navigation and focus

- **Tab** reaches the trigger, then the entry at the root of the open path. Entries inside submenus are reached with the arrow keys.
- **ArrowDown / ArrowUp** move to the next or previous entry, wrapping around and skipping disabled entries and separators. On the trigger, they open the menu on the first or last entry.
- **ArrowRight** opens the submenu of the current entry in LTR and **ArrowLeft** closes it. In RTL the keys swap: **ArrowLeft** opens and **ArrowRight** goes back.
- **Home / End** jump to the first or last enabled entry of the current level.
- **Escape** closes one level. On the root level it closes the menu and returns focus to the trigger.
- **Enter / Space** choose a leaf entry. On a submenu trigger they open its submenu.

Focus follows the open path: opening a submenu focuses its first entry, closing a level returns to the entry that owns it, and choosing an entry or pressing Escape at the root returns to the trigger. A pointer press outside the menu closes it without moving focus. If the direction changes while a submenu is open, the same submenu moves to the other side and the keys swap at once.

## Own markup with useMenu

`useMenu` holds the open path and gives you props to spread on your own elements. `path` is the index of the current entry at every open level, outermost first; `[]` means closed.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useMenu } from 'vue-rtl-kit'
import type { MenuItem } from 'vue-rtl-kit'

const items: MenuItem[] = [{ label: 'جديد' }, { label: 'فتح', items: [{ label: 'الأخيرة' }] }]
const trigger = ref<HTMLElement | null>(null)
const { path, isOpen, dir, open, close, onKeydown, itemProps, menuProps, side } = useMenu({
  items,
  dir: 'rtl',
  trigger,
  onSelect: (item) => console.log(item.label, path.value),
})
function entries(at: number[]): MenuItem[] {
  let siblings = items
  for (const index of at.slice(0, -1)) siblings = siblings[index]?.items ?? []
  return siblings
}
function openAt(at: number[]): boolean {
  return path.value.length > at.length && at.every((index, i) => path.value[i] === index)
}
</script>

<template>
  <button ref="trigger" type="button" :aria-expanded="isOpen" @click="isOpen ? close() : open()">ملف</button>
  <ul v-if="isOpen" v-bind="menuProps(0)" :style="{ position: 'absolute' }">
    <li v-for="(item, index) in items" :key="index" role="none" style="position: relative">
      <button v-bind="itemProps([index])" type="button">{{ item.label }}</button>
      <ul
        v-if="item.items?.length && openAt([index])"
        v-bind="menuProps(1)"
        :style="{ position: 'absolute', insetBlockStart: 0, insetInlineStart: side(1) === 'end' ? '100%' : 'auto', insetInlineEnd: side(1) === 'start' ? '100%' : 'auto' }"
      >
        <li v-for="(child, i) in entries([index])" :key="i" role="none">
          <button v-bind="itemProps([index, i])" type="button">{{ child.label }}</button>
        </li>
      </ul>
    </li>
  </ul>
</template>
```

`itemProps(path)` returns `role`, a unique `id`, the roving `tabindex`, `aria-disabled`, `aria-haspopup`, `aria-expanded` and `aria-controls` for submenu triggers, a `data-menu-path` attribute, click and pointer handlers, and the `ref` the composable uses to focus entries and measure them. `menuProps(level)` returns `role="menu"`, `aria-orientation`, an `aria-labelledby` for submenus, and on level `0` the `ref` and `onKeydown` that recognise outside presses and route keys. Keep the `dir` on an ancestor of the lists: `inset-inline-start` and `inset-inline-end` resolve against it, so the same style places the submenu on the correct physical side.

`side(level)` is `'end'` (the inline-end side: right in LTR, left in RTL) or `'start'` when the submenu would overflow the viewport. Pass a width as the second argument when you know it; otherwise the parent entry's width is used. Hover an entry through `hover(path)` to open its submenu after `hoverDelay` milliseconds (default `100`), and call `cancelHover()` when the pointer leaves. The timer is cleared on unmount. If an entry is removed while its level is open, the path shrinks to the entries that still exist and focus follows.

Printable keys are left alone. Add typeahead with `menuTypeahead`, which folds labels with [`foldSearchText`](/guide/text-helpers) so `احمد` finds `أَحْمَد`:

```ts
import { menuTypeahead } from 'vue-rtl-kit'

function onTypeahead(event: KeyboardEvent, entries: MenuItem[], current: number): number {
  const index = event.key.length === 1 && event.key !== ' ' ? menuTypeahead(entries, event.key, current) : -1
  if (index >= 0) event.preventDefault()
  return index
}
menuTypeahead([{ label: 'أَحْمَد' }, { label: 'زياد' }], 'احمد', -1) // 0
```

## Helpers outside Vue

```ts
import { menuAria, menuKeyboard, submenuSide } from 'vue-rtl-kit'

const items = [{ label: 'Open', items: [{ label: 'Recent' }] }, { label: 'Export' }]
menuKeyboard('ArrowLeft', { path: [0], items, dir: 'rtl' }) // { path: [0, 0], action: 'open' }
menuKeyboard('ArrowRight', { path: [0, 0], items, dir: 'rtl' }) // { path: [0], action: 'close' }
menuKeyboard('ArrowUp', { path: [], items, dir: 'rtl' }) // { path: [1], action: 'open' }

submenuSide({ left: 700, right: 800 }, 300, 1024, 'ltr') // 'start': no room on the right
submenuSide({ left: 700, right: 800 }, 300, 1024, 'rtl') // 'end': 700 px on the left

menuAria({ id: 'file-menu', hasPopup: true, expanded: false }).menuitem
// { role: 'menuitem', tabindex: 0, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': 'file-menu' }
```

`menuKeyboard(key, { path, items, dir, orientation? })` applies one key to an open path and returns `{ path, action }`. The action is `'move'`, `'open'`, `'close'`, `'activate'` for Enter and Space on a leaf, or `'none'` for a key the menu does not use, so you can leave that event alone. A horizontal menu (`orientation: 'horizontal'`) moves with ArrowLeft and ArrowRight and opens submenus with ArrowDown. `menuAria` returns `menu`, `menuitem`, and `group` props for a `role="menu"` tree. All helpers are Vue-free and safe during SSR. See the [menu API](/api#menu) for every option.
