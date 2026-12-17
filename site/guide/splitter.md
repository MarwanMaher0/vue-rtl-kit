# Resizable split panes

A sidebar that grows when you drag its separator to the right is broken for half your users: in an Arabic interface the sidebar sits on the right, and dragging it left is what should make it grow. `SplitPane`, `useSplitter`, and the Vue-free splitter helpers keep the first pane at the inline start and resolve every drag and arrow key against the reading direction, so the same code works in RTL and LTR.

## Add a split pane

Import `SplitPane` locally and bind `v-model:size` to the start pane's size in pixels. The `start` slot renders at the inline start — left in LTR, right in RTL, on top for a vertical split — and the `end` slot fills the rest. No plugin is required.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { SplitPane } from 'vue-rtl-kit'

const sidebar = ref(240)
</script>

<template>
  <SplitPane v-model:size="sidebar" :min="160" :max="480" label="التنقل" style="block-size: 420px">
    <template #start>
      <nav aria-label="التنقل">قائمة التنقل</nav>
    </template>
    <template #end>
      <main>محتوى الصفحة</main>
    </template>
  </SplitPane>
</template>
```

The component lays the panes out with a CSS grid whose first track follows the container's `dir`, so placement is logical: no `left`/`right` styles are involved, and a direction change moves the start pane to the other side without re-rendering your content. Give the container a block size (height) yourself; the panes scroll independently with `overflow: auto`.

The separator is a focusable `role="separator"` with `tabindex="0"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-orientation`, and the `label` you pass as `aria-label`. Style it through `.rtl-split-separator`, and use the container's `data-dragging` attribute to quiet the panes while a drag is in progress:

```css
.rtl-split-separator {
  background: #d0d7de;
  border-radius: 4px;
}
.rtl-split[data-dragging] .rtl-split-start,
.rtl-split[data-dragging] .rtl-split-end {
  pointer-events: none;
}
```

Omit `size` to let the component manage its own size starting at `200`. A model outside `min..max` renders clamped on mount without emitting; the first interaction writes a value inside the bounds. `orientation="vertical"` stacks the panes and switches the grid to rows; the writing direction no longer affects the drag.

## Keyboard and pointer behavior

The separator handles pointer drags (mouse, touch, and pen, through pointer capture), the keyboard, and a double-click reset. `dir` comes from the prop, then the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`.

| Input | Action |
| --- | --- |
| Drag | Moves the separator with the physical pointer: right grows the start pane in LTR, left grows it in RTL, down grows the top pane of a vertical split. Clamped to `min..max`. |
| `ArrowLeft` / `ArrowRight` | One `step` (`16` px) along the inline direction. Left grows the start pane in RTL; Right grows it in LTR. Ignored for vertical splits. |
| `ArrowUp` / `ArrowDown` | One `step` for vertical splits only: Down grows the top pane, Up shrinks it. |
| `PageUp` / `PageDown` | One `bigStep` (`64` px) toward the start or end of the range, in either orientation, unmirrored. |
| `Home` / `End` | Jump to `min` / `max`. `End` does nothing when `max` is not finite. |
| `Enter` | Toggles `collapsedSize` when one is configured: collapse to it, then expand back to `min` (or `max` when `min` equals the collapsed size). |
| Double-click | Resets to the size the separator was created with, clamped to the current bounds. |

A direction change mid-drag does not reinterpret the movement so far: the drag re-anchors at the current size, and further movement follows the new direction. Touch drags work because the separator sets `touch-action: none`; a cancelled pointer ends the drag without committing.

## Build your own separator

Use `useSplitter` when you own the markup. Pass a writable `size` ref and bind `separatorProps` to the separator element; it carries the role, tabindex, ARIA values, drag styles, and every pointer and keyboard listener. Listeners are bound through Vue, so unmounting removes all of them, and an active drag ends when the component's effect scope is disposed. Setup touches no DOM, so it is SSR-safe.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSplitter } from 'vue-rtl-kit'

const size = ref(240)
const { separatorProps, dragging } = useSplitter({
  size,
  min: 160,
  max: 480,
  snap: [240, 320],
  collapsedSize: 0,
  label: 'التنقل',
})
</script>

<template>
  <div dir="rtl" lang="ar" class="layout" :style="{ gridTemplateColumns: `${size}px 8px 1fr` }">
    <nav aria-label="التنقل">قائمة التنقل</nav>
    <div v-bind="separatorProps" :data-dragging="dragging || undefined" />
    <main>محتوى الصفحة</main>
  </div>
</template>
```

`snap` lists sizes the pointer drag snaps to within `snapThreshold` pixels (default `8`); keyboard moves are not snapped. `onCommit(size)` fires after a drag ends, after each keyboard move, and after a double-click reset — use it to persist the layout. `step`, `bigStep`, `collapsedSize`, `min`, `max`, `dir`, `orientation`, and `label` all accept a value, ref, or getter.

## Pure helpers outside Vue

`splitSize`, `splitKeyboard`, `snapSize`, and `separatorAria` are Vue-free and DOM-free, so you can drive a custom splitter in plain TypeScript or test layout math on the server.

```ts
import { separatorAria, snapSize, splitKeyboard, splitSize } from 'vue-rtl-kit'

splitSize({ size: 200, delta: 30 }) // → 230
splitSize({ size: 200, delta: -30, dir: 'rtl' }) // → 230
splitSize({ size: 200, delta: 30, dir: 'rtl' }) // → 170
splitSize({ size: 200, delta: 40, orientation: 'vertical', dir: 'rtl' }) // → 240
splitSize({ size: 200, delta: -500, min: 120, max: 480 }) // → 120
splitSize({ size: 200, delta: 500, min: 480, max: 120 }) // → 480
splitKeyboard('ArrowLeft', { size: 200, dir: 'rtl' }) // → 216
splitKeyboard('ArrowRight', { size: 200, dir: 'rtl' }) // → 184
splitKeyboard('ArrowDown', { size: 200, orientation: 'vertical' }) // → 216
splitKeyboard('PageDown', { size: 200 }) // → 264
splitKeyboard('Home', { size: 200, min: 120, max: 480 }) // → 120
splitKeyboard('End', { size: 200, min: 120, max: 480 }) // → 480
splitKeyboard('Enter', { size: 300, min: 120, collapsedSize: 0 }) // → 0
splitKeyboard('Enter', { size: 0, min: 120, collapsedSize: 0 }) // → 120
snapSize(297, [200, 300, 400]) // → 300
snapSize(280, [200, 300, 400]) // → 280
separatorAria(240, { min: 120, max: 480, label: 'Sidebar' }) // → { role: 'separator', 'aria-valuemin': 120, 'aria-orientation': 'horizontal', 'aria-valuenow': 240, 'aria-valuemax': 480, 'aria-label': 'Sidebar' }
```

`splitSize` applies a physical pointer delta to the start pane and clamps the result; a `min` above `max` swaps the two, and a `NaN` size or delta keeps the size. `splitKeyboard` returns the new size or `null` for keys it does not handle. `snapSize` picks the nearest point within the threshold, keeping the earlier point on ties. `separatorAria` omits `aria-valuemax` when the maximum is not finite and `aria-valuenow` when the size is `NaN`.

## Accessibility

The separator follows the WAI-ARIA window splitter pattern: it is a focusable `separator` whose value is the start pane's size, named after that pane. Pass `label` so screen readers announce something meaningful, such as the navigation landmark's name. Keep the pane order in the DOM logical — start first — and let `dir` do the visual placement; never reverse the DOM for RTL, which would also reverse the reading order for assistive technology.

See the [split panes API](/api#splitter) for every option, return value, and type.
