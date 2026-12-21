# RTL swipe rows

A swipe row hides leading and trailing actions behind the content. In English, dragging right reveals the `start` action on the left. In Arabic, dragging left reveals the `start` action on the right. `SwipeRow` places both action panels with logical insets (`inset-inline-start` and `inset-inline-end`) and derives every drag, settle, keyboard, and transform calculation from the reading direction, so the same markup works in both directions.

## Use `SwipeRow`

Import `SwipeRow` locally and provide row content in the default slot with optional `start` and `end` action slots. Bind `v-model` to control the open state (`'closed'`, `'start'`, or `'end'`), or omit it to let the component manage its own state.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { SwipeRow } from 'vue-rtl-kit'
import type { SwipeRowState } from 'vue-rtl-kit'

const state = ref<SwipeRowState>('closed')
</script>

<template>
  <SwipeRow v-model="state" dir="rtl" :max-reveal="100">
    <template #start="{ close }">
      <button type="button" @click="close">أرشفة</button>
    </template>
    <div class="row-body">رسالة جديدة</div>
    <template #end="{ close }">
      <button type="button" @click="close">حذف</button>
    </template>
  </SwipeRow>
</template>
```

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `dir` | `'ltr' \| 'rtl'` | Nearest scope, then `'ltr'` | Reading direction used for drag sign, keyboard arrows, and action placement. |
| `maxReveal` | `number` | `120` | Maximum distance in CSS pixels the row can slide open. |
| `modelValue` | `'closed' \| 'start' \| 'end'` | `'closed'` | Controlled state; emits `update:modelValue` when changed. |

| Slot | Slot props | Description |
| --- | --- | --- |
| `default` | `{ state, open, close }` | Foreground sliding row content. |
| `start` | `{ state, close }` | Action panel anchored at `inset-inline-start` (left in LTR, right in RTL). |
| `end` | `{ state, close }` | Action panel anchored at `inset-inline-end` (right in LTR, left in RTL). |

No stylesheet is required. The action panels sit behind the foreground row with logical insets; the foreground row uses `background: Canvas`, `z-index: 1`, and `touch-action: pan-y` so vertical scrolling still works on touch screens. Hidden action panels carry `aria-hidden="true"` and `inert` so keyboard focus skips them while closed.

## Keyboard and pointer behavior

- **Dragging toward the inline end** (right in LTR, left in RTL) reveals the `start` action, clamped to `maxReveal`.
- **Dragging toward the inline start** (left in LTR, right in RTL) reveals the `end` action, clamped to `maxReveal`.
- **Release settle** opens the revealed side once travel reaches `threshold` (default `0.5` of `maxReveal`) or when release velocity reaches `0.5` px/ms in the same direction. A fast flick in the opposite direction cancels back to `'closed'`.
- **`ArrowRight`** opens `'start'` in LTR and `'end'` in RTL (stepping back through `'closed'` when the opposite side is open).
- **`ArrowLeft`** opens `'end'` in LTR and `'start'` in RTL.
- **`Escape`** closes an open row and leaves the key untouched when already `'closed'`.
- **Links and buttons inside the row** can start a swipe. The row only takes over after about 4 px of horizontal travel and then swallows the click that ends the swipe, so a plain tap still clicks the link or button. `input`, `select` and `textarea` keep their own drags and never start a swipe. `pointercancel` or scope disposal restores the settled state.
- **Settling** animates the transform for 200 ms and uses no transition under `prefers-reduced-motion: reduce`.
- **Several rows** do not close each other. To keep one open at a time, hold the open row in your own state and set the others to `'closed'` through `v-model`.

## Render your own markup

Use `useSwipeRow` when you control the DOM structure:

```vue
<script setup lang="ts">
import { useSwipeRow } from 'vue-rtl-kit'

const { state, rowStyle, onPointerdown, onKeydown, open, close } = useSwipeRow({
  maxReveal: 120,
})
</script>

<template>
  <div class="swipe-row">
    <div
      class="swipe-row-content"
      tabindex="0"
      :style="rowStyle"
      @pointerdown="onPointerdown"
      @keydown="onKeydown"
    >
      <span>{{ state }}</span>
      <button type="button" @click="open('start')">Open</button>
      <button type="button" @click="close">Close</button>
    </div>
  </div>
</template>
```

Without an explicit `dir` option, `useSwipeRow` reads the nearest `<RtlProvider>` or `createRtl()` direction, then falls back to `'ltr'`.

## Use the rules outside Vue

`swipeProgress`, `swipeSettle`, `swipeKeyboard`, and `swipeStyle` are pure, Vue-free, DOM-free functions that import shared types only:

```ts
import { swipeKeyboard, swipeProgress, swipeSettle, swipeStyle } from 'vue-rtl-kit'

swipeProgress({ startX: 200, currentX: 120, dir: 'rtl', width: 320, maxReveal: 120 })
// { reveal: 80, side: 'start' }

swipeSettle(80, 0, { maxReveal: 120, threshold: 0.5 })
// 'start'

swipeKeyboard('ArrowRight', { state: 'closed', dir: 'rtl' })
// 'end'

swipeStyle(80, 'start', 'rtl')
// { transform: 'translateX(-80px)' }
```

`swipeSettle` takes a signed logical `reveal` (positive toward `'start'`, negative toward `'end'`) and signed logical `velocity` in px/ms. With the state order `'end' < 'closed' < 'start'`, the result is monotonically non-decreasing in `reveal` for any fixed velocity and option set.

See the [swipe row API](/api#swipe-row) for every option, return value, and type.
