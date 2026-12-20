# RTL virtual lists

A virtual list renders only the items in view and works out which ones those are from the scroll position. In a horizontal list on an Arabic page that position is the first thing to break: the list starts at its right edge, and browsers report the distance scrolled from there as a negative `scrollLeft`. A window computed from `scrollLeft` asks for item `-10`, items placed with `left` pile up on the wrong side, and `scrollTo({ left: 400 })` goes nowhere.

`VirtualList` and `useVirtualList` measure everything from the inline start instead. The offset comes from `getScrollInline`, which is never negative, items are placed with logical insets, and `scrollToIndex` writes through `scrollToInline`. Item 0 sits at the right edge in RTL and at the left edge in LTR, and the same numbers describe both.

## Render a virtual list

Import `VirtualList`, give it a size along its axis, and render each item through the default slot:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VirtualList } from 'vue-rtl-kit'

const photos = Array.from({ length: 5000 }, (_, i) => ({ id: i, title: `صورة ${i + 1}` }))
const list = ref<InstanceType<typeof VirtualList> | null>(null)
</script>

<template>
  <button type="button" @click="list?.scrollToIndex(99, { behavior: 'smooth' })">الصورة ١٠٠</button>

  <VirtualList ref="list" class="strip" :count="photos.length" :item-size="160" :gap="8" axis="inline" label="الصور">
    <template #default="{ index, active }">
      <figure :class="{ active }">
        <span dir="auto">{{ photos[index].title }}</span>
      </figure>
    </template>
  </VirtualList>
</template>

<style>
.strip {
  inline-size: 100%;
  block-size: 180px;
}

.rtl-virtual-list-item:focus-visible {
  outline: 2px solid;
  outline-offset: -2px;
}
</style>
```

| Prop | Default | Meaning |
| --- | --- | --- |
| `count` | Required | Number of items. |
| `itemSize` | Required | Pixels along the axis: one number for every item, an array with one size per item, or a function `(index) => size`. |
| `axis` | `'block'` | `'inline'` for a horizontal list, `'block'` for a vertical one. The default is `'block'`, so pass `axis="inline"` for a horizontal list, as the example above does. |
| `viewportSize` | `0` | Visible size along the axis in pixels, used for the first render and whenever the measured size is `0`. Give it for server rendering. |
| `dir` | From the context | The direction of the list. Without it, the nearest `<RtlProvider>` or `createRtl()` store, then `'ltr'`. |
| `overscan` | `3` | Items rendered beyond each edge of the viewport, so a fast scroll does not show blank space. |
| `gap` | `0` | Pixels between two items. There is no gap after the last one. |
| `label` | None | The `aria-label` of the list. |

The component renders a `div.rtl-virtual-list` with `role="list"`, its own `dir` and `overflow: auto`. Inside it, a `div.rtl-virtual-list-spacer` is as long as the whole list, and each rendered item is an absolutely positioned `div.rtl-virtual-list-item` with `role="listitem"`, `aria-setsize`, `aria-posinset` and `data-index`, so a screen reader knows where an item sits even though most of the list does not exist. Set the size of the list along its axis yourself; it ships no stylesheet.

## Where items go in each direction

An item's place is its distance from the inline start, so it is the same number in both directions. The browser turns that into a side:

| Item | `insetInlineStart` | In LTR | In RTL |
| --- | --- | --- | --- |
| 0 | `0px` | At the left edge | At the right edge |
| 1 | `160px` plus the gap | Right of item 0 | Left of item 0 |
| Last | `total - size` | At the far right | At the far left |

`scrollToIndex(index, { align, behavior })` brings an item into view. `align: 'start'` (the default) puts the item at the start edge of the viewport, which is the right edge in RTL, `'end'` at the end edge, `'center'` in the middle, and `'nearest'` scrolls only as far as needed. The browser's scroll position is negative while you do this in RTL; the list never sees it.

When the direction changes at runtime, browsers keep the physical `scrollLeft` and clamp it, which throws the reader back to the start. The list keeps its logical offset instead and scrolls back to the same items. A list scrolled to an index on the server, before it has a container, renders the window around that index and scrolls there once it mounts.

## Keyboard and focus

The rendered items are a roving tab stop: one item has `tabindex="0"` and the rest `-1`.

- **ArrowRight** moves to the next item in LTR and to the previous one in RTL, because the list grows toward the inline end. **ArrowLeft** does the opposite.
- **ArrowDown** and **ArrowUp** move to the next and previous item in a vertical list, whatever the direction. A horizontal list ignores them, and a vertical one ignores Left and Right, so the page can still scroll.
- **Home** and **End** jump to the first and last item. **PageDown** and **PageUp** move by the number of items that fit in the viewport.
- Movement stops at the ends; there is no wrapping.

The new item is scrolled just into view and receives focus. The item with focus stays rendered even after it scrolls out of the window, so focus is never dropped onto the page. Keys typed into an `input`, `textarea`, `select` or editable element inside an item are left alone, as are keys with Alt, Control or Meta.

## Render your own markup

`useVirtualList` gives you the same state without the component. Bind `onScroll`, `onKeydown` and `onFocusin` to your container, give the spacer `totalSize`, and spread each item's `style`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useVirtualList } from 'vue-rtl-kit'

const props = defineProps<{ rows: string[] }>()
const container = ref<HTMLElement | null>(null)

const { items, totalSize, dir, onScroll, onKeydown, onFocusin, scrollToIndex } = useVirtualList({
  count: () => props.rows.length,
  itemSize: 48,
  axis: 'block',
  container,
})
</script>

<template>
  <div ref="container" :dir="dir" class="rows" @scroll="onScroll" @keydown="onKeydown" @focusin="onFocusin">
    <div :style="{ position: 'relative', blockSize: `${totalSize}px` }">
      <div
        v-for="item in items"
        :key="item.index"
        :data-index="item.index"
        :tabindex="item.active ? 0 : -1"
        :style="item.style"
      >
        <span dir="auto">{{ props.rows[item.index] }}</span>
      </div>
    </div>
  </div>
  <button type="button" @click="scrollToIndex(0)">العودة إلى البداية</button>
</template>

<style>
.rows {
  position: relative;
  overflow: auto;
  block-size: 320px;
}
</style>
```

Every option except `container` may be a ref or a getter. `items` holds `{ index, offset, size, active, style }` for each rendered item, in index order; `range` is the window itself and `offset` the distance scrolled from the start edge. Keep `data-index` on the items: it is how focus finds the next one. The composable re-measures the viewport with a `ResizeObserver` and disconnects it when the component unmounts. On the server nothing is measured, so the first render holds the item at the offset plus the overscan; pass `viewportSize` (a ref or a getter) to render the window that fits that size, and the browser replaces it with the measured size on mount. `axis` defaults to `'block'` here too.

## Use the maths outside Vue

The window, the placement, the scroll target and the keys are plain functions with no Vue or DOM dependency. `offset` is always measured from the start edge: pass `getScrollInline(el)`, never `scrollLeft`.

```ts
import { scrollOffsetFor, virtualItemStyle, virtualKeyboard, virtualRange } from 'vue-rtl-kit'

virtualRange({ offset: 400, viewport: 200, count: 1000, itemSize: 40 }) // → { start: 7, end: 18, before: 280, after: 39280, total: 40000 }
virtualRange({ offset: 0, viewport: 200, count: 0, itemSize: 40 }) // → { start: 0, end: 0, before: 0, after: 0, total: 0 }
virtualRange({ offset: 150, viewport: 50, count: 6, itemSize: [100, 20, 20, 20, 300, 20], overscan: 0 }) // → { start: 3, end: 5, before: 140, after: 20, total: 480 }

virtualItemStyle(3, 40, { axis: 'inline', dir: 'rtl', gap: 8 }) // → { position: 'absolute', insetInlineStart: '144px', insetBlockStart: '0px', inlineSize: '40px', blockSize: '100%', direction: 'rtl' }

scrollOffsetFor(10, 40, { align: 'start', viewport: 200 }) // → 400
scrollOffsetFor(10, 40, { align: 'end', viewport: 200 }) // → 240
scrollOffsetFor(99, 40, { align: 'start', viewport: 200, count: 100 }) // → 3800

virtualKeyboard('ArrowRight', { index: 4, count: 10, dir: 'ltr' }) // → 5
virtualKeyboard('ArrowRight', { index: 4, count: 10, dir: 'rtl' }) // → 3
virtualKeyboard('End', { index: 4, count: 10, dir: 'rtl' }) // → 9
virtualKeyboard('Enter', { index: 4, count: 10 }) // → null
```

`virtualRange` keeps the offset inside `0..total - viewport` and always includes the item at the offset, so it never returns a window that misses the viewport. `before` and `after` are the space before the first rendered item and after the last one, for lists laid out with padding instead of absolute positioning. A `count` of `0`, an empty array, or a fixed `itemSize` that is not a positive number, gives the empty range. In an array of sizes, or in the result of a size function, missing, negative and non-numeric values count as `0`. An array or a function is read from the start on each call, so keep it to the tens of thousands of items and keep a function cheap and pure.

`virtualItemStyle` sets `direction` when you pass `dir`, so a `dir` attribute on the item element cannot flip its inline inset; put `dir="auto"` on an element inside the item for text in the other direction, as the examples do.

## Limits

- Horizontal writing modes only. In `writing-mode: vertical-rl` the inline axis scrolls with `scrollTop`.
- Item sizes are given, not measured. For items whose size depends on their content, measure them yourself and pass the sizes as an array, or as a function `(index) => size` that reads your own table.
- Browsers cap the size of an element (about 33 million pixels in Chromium), which bounds `count × itemSize`.

See the [virtual list API](/api#virtual-list) for every option, return value and type.
