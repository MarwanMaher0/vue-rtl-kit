# RTL keyboard reordering

Use `useReorderList` to let users reorder a list or grid without dragging. Arrow keys move focus when idle and preview a new order when an item is grabbed. The source list changes only when the user drops an item in a different position.

## Render a reorderable grid

Render `items` rather than the source array so the preview is visible. Use the same stable key for Vue's `:key` and `v-bind="itemProps(item.id)"` on a native button. The bindings provide the handle ref, keyboard and focus handlers, roving `tabindex`, a localized `aria-roledescription`, and `data-grabbed` for styling the grabbed handle.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useReorderList } from 'vue-rtl-kit'

const dir = 'rtl'
const locale = 'en'
const columns = 2
const model = ref([
  { id: 'overview', label: 'Overview' },
  { id: 'reports', label: 'التقارير' },
  { id: 'orders', label: 'Orders' },
  { id: 'settings', label: 'الإعدادات' },
])
const { items, itemProps, announcement } = useReorderList(model, {
  getKey: item => item.id,
  orientation: 'grid',
  columns,
  dir,
  locale,
})
</script>

<template>
  <section :dir="dir" :lang="locale">
    <p id="reorder-instructions">
      Use arrow keys to navigate. Press Space or Enter to pick up an item,
      use the arrows to move it, then press Space or Enter to drop it.
      Press Escape to cancel.
    </p>
    <ol class="reorder-grid" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
      <li v-for="item in items" :key="item.id">
        <button type="button" aria-describedby="reorder-instructions" v-bind="itemProps(item.id)">
          <bdi>{{ item.label }}</bdi>
        </button>
      </li>
    </ol>
    <p aria-live="polite" aria-atomic="true" :lang="locale">{{ announcement }}</p>
  </section>
</template>

<style scoped>
.reorder-grid {
  display: grid;
  gap: 0.5rem 2rem;
  padding-inline-start: 1.75rem;
}

button[data-grabbed] {
  font-weight: bold;
}
</style>
```

Keep the live region mounted even when the message is empty and set its `lang` to the announcement language (`ar` for Arabic locales, `en` otherwise). Give the instruction element a unique ID per list and point each handle's `aria-describedby` to it. Use `<bdi>` around the visible label to isolate mixed-direction text. Without `getLabel`, the composable uses the bound button's `aria-label`, then its trimmed text, then `String(key)`. Supply `getLabel` when the handle text isn't a useful name for the item.

## Direction and keyboard behavior

`locale` resolves from the explicit option, then the nearest `<RtlProvider>` or `createRtl()` scope, then `'en'`. `dir` resolves separately: the explicit option wins, then the nearest kit scope, then the direction of the resolved locale. The composable does not read direction from the DOM. Match the list's `dir` attribute or CSS direction to the composable's direction, and keep the array and DOM in logical order. Don't reverse the array or use `row-reverse`.

| Key | While idle | While grabbed |
| --- | --- | --- |
| Up/Down | Focus by one item in a vertical list or by `columns` in a grid. | Preview a move by the same amount. |
| Left/Right | Focus by one item in a horizontal list or grid. Right advances in LTR; Left advances in RTL. | Preview a move by one item in the same direction. |
| Home/End | Focus the first/last item. | Preview a move to the first/last position. |
| Space/Enter | Grab the focused item. | Drop the item. |
| Escape | — | Cancel the preview and restore focus to the grabbed item's handle. |
| Tab / Shift+Tab | Move focus normally. | Cancel the preview and let focus leave naturally. |

Tab enters on the active handle (initially the first); only one handle is in the tab order. The default orientation is `'vertical'`. For a grid, keep `columns` in sync with the rendered column count (it defaults to `1`). Movement stops at the list ends rather than wrapping; a clamped reorder announces the boundary. IME composition and modifier combinations are ignored except normal Shift+Tab navigation.

## Commit a reorder

With a writable model and no callback, a changed drop assigns a new array to the model. If you pass `onReorder`, the composable calls it with `{ from, to, items }` instead of assigning; use `items` to update your store or parent state. The payload's `from` and `to` indexes are zero-based. Canceling or dropping at the starting position does not write or call back.

If the source array is replaced or its entries, order, or keys change during a grab, the preview is canceled. Use unique string, number, or symbol keys that stay with each item as it moves; duplicate keys throw a `RangeError`.

## Use the helpers without Vue

```ts
import { moveItem, reorderAnnouncement, reorderKey } from 'vue-rtl-kit'

moveItem(['Overview', 'Reports', 'Orders'], 0, 2) // ['Reports', 'Orders', 'Overview']
reorderKey('ArrowLeft', { dir: 'rtl', orientation: 'horizontal' }) // Move by +1
reorderAnnouncement({ type: 'abort', label: 'Reports', position: 2, total: 3 }, { locale: 'en' })
```

`moveItem` accepts a readonly array without mutating it. It truncates and clamps zero-based indexes and returns the original array if nothing moves. Every announcement includes a one-based position and isolates the item label. Arabic locales default to Arabic-Indic digits; a tag such as `ar-u-nu-latn` keeps the Arabic text and uses Western digits. Other locales use English text with the locale's digits. When a preview is cancelled, the composable announces the original position, for example: “Reordering cancelled for Reports. Position 2 of 3.”

The helpers are Vue-free and `useReorderList` supports SSR. See the [keyboard reordering API](/api#reorder) for options and return values.
