# Table columns: pinning and resizing

A data grid that pins its first column with `left: 0` and grows a column when you drag its handle to the right is broken in Arabic: the first column sits on the right, `left: 0` lets it scroll away, and dragging left is what should make it grow. `useTableColumns`, `ColumnResizer`, and the Vue-free column helpers keep every offset and every drag in logical inline coordinates, so one table works in RTL and LTR.

## Pin columns at an edge

Keep the column widths in a ref, in DOM order, and pass the indices to pin at the inline start or end. Spread `styles(i)` onto every cell of column `i` — the header cell and the body cells alike — and give the table a fixed layout so those widths decide the columns:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTableColumns } from 'vue-rtl-kit'

const widths = ref([160, 120, 240, 100])
const { styles, handleProps } = useTableColumns({
  widths,
  pinned: { start: [0], end: [3] },
  dir: 'rtl',
})
</script>

<template>
  <div class="scroll" dir="rtl">
    <table class="cols">
      <thead>
        <tr>
          <th v-for="(width, i) in widths" :key="i" :style="styles(i, 'header')" scope="col">
            العمود {{ i + 1 }}
            <span v-bind="handleProps(i)" class="col-handle" />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td v-for="(width, i) in widths" :key="i" :style="styles(i)">خانة {{ i + 1 }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
```

```css
.scroll {
  overflow: auto;
  inline-size: 360px;
}
.cols {
  table-layout: fixed;
  width: max-content;
  border-collapse: separate;
  border-spacing: 0;
}
.cols th,
.cols td {
  background: #fff;
}
```

`styles(i)` returns the column's `inline-size` and, for a pinned column, a `z-index` and `position: sticky` with the logical inset that keeps it at its edge: `inset-inline-start` for a start pin and `inset-inline-end` for an end pin. A start pin is pushed in by the widths of the start-pinned columns before it, so several pins stack without overlapping. Because the insets are logical, the same values pin the first column to the left in LTR and to the right in RTL, with no `[dir="rtl"]` override; flipping `dir` at runtime moves the pins with it. Keep the direction on the table or its scroll container, not on individual sticky cells.

Pass `'header'` for header cells, `styles(i, 'header')`, and leave the argument out for body cells. A pinned cell gets `z-index: 2` in the header and `1` in the body, so a pinned header stays above pinned body cells and a later `position: relative` header cell, the one that hosts a resize handle, cannot paint over a pin while the table scrolls, in RTL and in LTR. Unpinned body cells are not positioned and stay below both.

Use `border-collapse: separate` (collapsed borders stop cells from sticking), give pinned cells a background, and keep the DOM order logical — start column first — so `dir` alone places it.

## Resize with the pointer and the keyboard

Bind `handleProps(i)` to an element inside the header cell of column `i`. It is a focusable `role="separator"` with `aria-orientation="vertical"`, the width as `aria-valuenow`, the bounds as `aria-valuemin` and `aria-valuemax`, and a name from `label` (default `Column ${i + 1}`). Put the header cell in a position of its own (`relative`, or `sticky` for a pinned column) and place the handle on its inline-end edge:

```css
.col-handle {
  position: absolute;
  inset-block: 0;
  inset-inline-end: -5px;
  inline-size: 10px;
  cursor: col-resize;
}
```

`dir` comes from the option, then the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`. Pointer drags use `setPointerCapture`, so mouse, touch, and pen moves keep reaching the handle outside its box.

| Input | Action |
| --- | --- |
| Drag | Follows the physical pointer: dragging toward the inline end grows the column, so right grows in LTR and left grows in RTL. Clamped to `min..max` (`48..600` by default). |
| `ArrowLeft` / `ArrowRight` | One `step` (`8` px) along the inline direction: Right grows the column in LTR and shrinks it in RTL. |
| `PageUp` / `PageDown` | One `bigStep` (`32` px) toward `min` or `max`, in either direction. `Shift` with an arrow key does not use `bigStep`; it moves one `step` like the plain arrow. |
| `Home` / `End` | Jump to `min` / `max`. |
| Double-click | Restores the width that column had when the composable was created, clamped to the current bounds. |

A direction change mid-drag does not reinterpret the movement so far: the drag re-anchors at the current width, and further movement follows the new direction. Every move writes into `widths`; `onCommit(width, index)` fires after a drag ends, after each keyboard move, and after a reset, which is where to persist the layout. `reset()` restores every column, `reset(i)` one. A model outside `min..max` renders clamped on mount without being written back.

## The ColumnResizer component

Import `ColumnResizer` locally when you would rather not bind the props yourself. It wraps the handle of one column and emits `update:modelValue` (`v-model`) with each new width; the direction rules, the keys, and the double-click reset are the same:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ColumnResizer } from 'vue-rtl-kit'

const widths = ref([160, 120])
</script>

<template>
  <table dir="rtl" style="table-layout: fixed; border-collapse: separate">
    <thead>
      <tr>
        <th v-for="(width, i) in widths" :key="i" :style="{ position: 'relative', inlineSize: `${width}px` }">
          العمود {{ i + 1 }}
          <ColumnResizer v-model="widths[i]" :label="`العمود ${i + 1}`" />
        </th>
      </tr>
    </thead>
  </table>
</template>
```

Props are `modelValue`, `dir`, `min` (`48`), `max` (`600`), `step` (`8`), `bigStep` (`32`), and `label` (default `Resize column`). The handle carries `data-dragging` while a drag is in progress, and fallthrough attributes land on it. An `aria-label` attribute you pass wins over `label` and the default. A `step` that is `NaN` makes the arrow keys do nothing.

## Pure helpers outside Vue

`pinOffsets`, `resizeColumn`, `resizeKeyboard`, and `fitColumns` are Vue-free and DOM-free, so you can compute column layout in plain TypeScript or on the server.

```ts
import { fitColumns, pinOffsets, resizeColumn, resizeKeyboard } from 'vue-rtl-kit'

pinOffsets([160, 120, 240], { start: [0, 1] })[1] // → { position: 'sticky', insetInlineStart: '160px' }
pinOffsets([160, 120, 240], { end: [2] })[2] // → { position: 'sticky', insetInlineEnd: '0px' }
pinOffsets([160, 120, 240], { start: [0] }, 'rtl')[0] // → { position: 'sticky', insetInlineStart: '0px' }
resizeColumn(200, { startX: 320, currentX: 360 }) // → 240
resizeColumn(200, { startX: 320, currentX: 280, dir: 'rtl' }) // → 240
resizeColumn(200, { startX: 320, currentX: 1000 }) // → 600
resizeKeyboard('ArrowRight', { width: 200 }) // → 208
resizeKeyboard('ArrowRight', { width: 200, dir: 'rtl' }) // → 192
resizeKeyboard('PageDown', { width: 200 }) // → 232
resizeKeyboard('End', { width: 200, max: 400 }) // → 400
fitColumns([300, 200], 450) // → [250, 200]
fitColumns([300, 200], 150) // → [75, 75]
fitColumns([120, 80], 100) // → [50, 50]
fitColumns([120, 80], 40) // → [48, 48]
```

`pinOffsets(widths, pinned, dir)` returns one `{ position, insetInlineStart?, insetInlineEnd? }` per column: `'static'` for unpinned columns and the stacked sticky offset for pinned ones. In RTL the inline start edge is on the right, so `insetInlineStart: '0px'` keeps the first column at the right edge. `resizeColumn` applies a horizontal pointer movement and clamps to `min..max`; a `min` above `max` swaps the two, and a `NaN` width or pointer position keeps the width. `resizeKeyboard` returns the new width or `null` for keys it does not handle; `End` returns `null` when `max` is not finite.

## Fit columns to the container

When the table is wider than its container, `fitColumns(widths, container, { min })` shrinks the widest columns first until the total fits, and never takes a column below `min` (`48` by default):

```ts
fitColumns([480, 120, 120], 600) // → [360, 120, 120]
fitColumns([480, 120, 120], 400) // → [160, 120, 120]
```

Tied columns shrink together, a column that is already narrower than `min` is left alone, and a container that cannot hold every column at `min` gets them all at `min`. The input is never mutated. The composable's `fit(container)` runs the same rule on `widths` and writes the result.

## Accessibility

Each handle is a focusable `separator` whose value is the column width, so pass `label` (or the component's `label` prop) with the column's header text in the interface language. Announce a committed width change through `onCommit`, for example with a polite live region. Keep the column order logical in the DOM and let `dir` place it; never reverse the columns for RTL, which would also reverse the reading order for assistive technology.

See the [table columns API](/api#table-columns) for every option, return value, and type.
