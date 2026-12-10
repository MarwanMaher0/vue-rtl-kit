# Swipe gestures in RTL

A swipe is a physical gesture: the finger moves left, right, up, or down on the glass. What it *means* is logical — "next", "previous", or the edge a drawer belongs to. Almost every swipe implementation hardcodes the physical reading, so an Arabic carousel treats a left swipe as "next" when its content runs the other way, a drawer opens from the wrong edge, and a vertical scroll gets swallowed by a carousel that only wants horizontal moves.

`vue-rtl-kit` ships three entry points that keep the two apart:

- `classifySwipe(points, options)` — pure, Vue-free, DOM-free: pointer samples in, a classified swipe or `null` out.
- `edgeSwipe(points, options)` — the same rules, restricted to drawer gestures that start at a logical edge.
- `useSwipe(target, options)` — a Vue composable that collects the samples from Pointer Events (with pointer capture) or touch events, and never blocks scrolling it does not own.

## Quick start

```ts
import { classifySwipe, edgeSwipe } from 'vue-rtl-kit'

classifySwipe([{ x: 200, y: 10, t: 0 }, { x: 120, y: 14, t: 100 }], { dir: 'ltr' })
// → { axis: 'x', physical: 'left', logical: 'next', distance: 80, velocity: 0.8 }

classifySwipe([{ x: 200, y: 10, t: 0 }, { x: 120, y: 14, t: 100 }], { dir: 'rtl' })
// → { axis: 'x', physical: 'left', logical: 'prev', distance: 80, velocity: 0.8 }

edgeSwipe([{ x: 8, y: 40, t: 0 }, { x: 158, y: 44, t: 100 }], { dir: 'ltr', edge: 'start', width: 400 })
// → { axis: 'x', edge: 'start', physical: 'right', logical: 'start', distance: 150, velocity: 1.5 }
```

In a Vue component, bind the surface and let the composable collect the samples:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSwipe } from 'vue-rtl-kit'

const track = ref<HTMLElement | null>(null)
const page = ref(0)

useSwipe(track, {
  axis: 'x',
  onSwipe: ({ logical }) => {
    page.value += logical === 'next' ? 1 : -1
  },
})
</script>

<template>
  <div ref="track" class="carousel">
    <p>الصفحة {{ page + 1 }}</p>
  </div>
</template>
```

## classifySwipe

`classifySwipe(points, { dir, threshold?, velocity?, maxAngle? })` takes an array of pointer samples — `{ x, y, t }` with coordinates in px and a timestamp in ms — and returns `null` or `{ axis, physical, logical, distance, velocity }`.

The first and last usable samples decide everything: the deltas give the axis (the one with the larger absolute movement), the physical direction, and the travel; the elapsed time gives the speed. A gesture is a swipe only when all three conditions hold:

- it travels at least `threshold` px along that axis,
- it stays within `maxAngle` degrees of that axis,
- it moves at least `velocity` px/ms.

`distance` is the travel along the dominant axis in px, and `velocity` is that distance over the elapsed milliseconds in px/ms; both are always positive. Middle samples are ignored, so a wobble does not change the classification. `classifySwipe` never throws: `null`, `undefined`, a non-array, and samples with a non-finite `x`, `y`, or `t` are dropped, and fewer than two usable samples return `null`.

### classifySwipe options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `dir` | `'ltr' \| 'rtl'` | — | Writing direction the gesture is interpreted in. |
| `threshold` | `number` | `24` | Minimum travel along the dominant axis, in px. |
| `velocity` | `number` | `0.3` | Minimum speed along the dominant axis, in px/ms (300 px/s). A slower drag is not a swipe. |
| `maxAngle` | `number` | `30` | Maximum angle from the dominant axis, in degrees. A wider diagonal is rejected as ambiguous. |

Because the dominant axis is the one with the larger delta, the angle from it never exceeds `45` degrees: a `maxAngle` of `45` or more accepts every move, and only a narrower value (the default `30`) rejects diagonals. Non-finite or negative option values fall back to these defaults.

### Logical mapping

| Physical gesture | `logical` in LTR | `logical` in RTL |
| --- | --- | --- |
| `left` | `next` | `prev` |
| `right` | `prev` | `next` |
| `up` | `up` | `up` |
| `down` | `down` | `down` |

A left swipe advances an English carousel and goes back in an Arabic one, which is what the reader expects: content that starts on the right is advanced by dragging it left.

## edgeSwipe

`edgeSwipe(points, { dir, edge, size?, width?, threshold?, velocity?, maxAngle? })` answers one question: is this a drawer being pulled out?

The logical `start` edge is the left edge in LTR and the right edge in RTL; the logical `end` edge is the opposite one. A gesture qualifies when its first sample lies within `size` px of the requested edge, it is a horizontal swipe by the same rules as `classifySwipe`, and it travels **away** from that edge — a drawer is pulled out, not pushed in. Everything else returns `null`.

### edgeSwipe options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `edge` | `'start' \| 'end'` | — | Logical edge the gesture must start at. |
| `size` | `number` | `24` | Distance from that edge, in px, a gesture may start within. |
| `width` | `number` | the viewport width | Width of the surface the samples are measured against, needed to locate the inline-end edge. Defaults to `document.documentElement.clientWidth`, else `window.innerWidth`; with no width to read — on the server, for instance — `edgeSwipe` returns `null`. |
| `threshold`, `velocity`, `maxAngle` | `number` | `24`, `0.3`, `30` | The same swipe rules as `classifySwipe`. |

The result is `{ axis: 'x', edge, physical, logical, distance, velocity }`, where `logical` is the logical edge the drawer belongs to — the same value as `edge` — and `physical` is the direction the finger actually moved.

Pass `width` whenever the samples are not viewport coordinates. Without it the viewport width locates the inline-end edge, and the samples are never used to guess a width: a pull from the end edge starts at the largest `x` in `points`, so guessing would let a pull that starts in the middle of the screen pass the edge check. With no width to read — on the server, or in a DOM stub without layout — `edgeSwipe` returns `null` instead of guessing.

## useSwipe

`useSwipe(target, options?)` returns reactive state for a surface: `swiping`, `direction`, `logical`, `deltaX`, `deltaY`, and `lastSwipe`.

Pointer Events are used when the environment has them: the pointer that starts a gesture is captured with `setPointerCapture`, so the gesture keeps reporting after the finger leaves the element. Where Pointer Events are missing, the composable falls back to `touchstart` / `touchmove` / `touchend` / `touchcancel`. Mouse pointers are ignored unless `mouse: true`, and a second finger cancels the gesture — multi-touch belongs to pinch-zoom, not to a carousel.

### useSwipe options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `dir` | `Direction \| Ref \| Getter` | the direction scope | Direction to interpret gestures in. Reads the nearest `<RtlProvider>` / `createRtl()` scope — the scope `useDirection()` resolves — when omitted, and `ltr` outside one. |
| `axis` | `'x' \| 'y' \| 'both'` | `'x'` | Axis gestures are recognised on. Swipes along the other axis are not reported and never block scrolling. |
| `threshold` | `number` | `24` | Minimum travel in px. |
| `velocity` | `number` | `0.3` | Minimum speed in px/ms. |
| `maxAngle` | `number` | `30` | Maximum angle from the axis in degrees. |
| `onSwipe` | `(swipe: SwipeResult) => void` | — | Called with the classified swipe when a gesture completes. |
| `preventScroll` | `boolean` | `true` | Call `preventDefault()` on moves along `axis` so the browser does not scroll the surface. Decided per move, from the movement of that event alone. |
| `mouse` | `boolean` | `false` | Also recognise mouse drags. |

### useSwipe return value

| Ref | Type | Description |
| --- | --- | --- |
| `swiping` | `boolean` | `true` while a gesture is in progress. |
| `direction` | `'left' \| 'right' \| 'up' \| 'down' \| null` | Physical direction of the last recognised swipe, or `null` before the first one. It keeps that value: a tap, a cancelled or multi-touch gesture, or a swipe along the other axis never clears it. |
| `logical` | `'next' \| 'prev' \| 'start' \| 'end' \| 'up' \| 'down' \| null` | Logical meaning of the last recognised swipe, or `null` before the first one. Like `direction`, it is only ever replaced by a recognised swipe. |
| `deltaX` | `number` | Live horizontal travel from the gesture start in px; `0` when idle. |
| `deltaY` | `number` | Live vertical travel from the gesture start in px; `0` when idle. |
| `lastSwipe` | `SwipeResult \| null` | The last recognised swipe. |

### Scrolling and touch-action

The decision is made per move, from the movement of the current event alone (current point minus previous point), never from the cumulative deltas: a vertical move that follows horizontal progress is not blocked on `axis: 'x'`, and a horizontal move that follows vertical progress is not blocked on `axis: 'y'`. A diagonal tie is left to the browser.

| Situation | Behavior |
| --- | --- |
| `axis: 'x'`, vertical move | `preventDefault()` is not called, even after horizontal progress, so the page keeps scrolling. |
| `axis: 'x'`, horizontal move | `preventDefault()` is called unless `preventScroll: false`. |
| `axis: 'y'`, horizontal move | `preventDefault()` is not called, even after vertical progress. |
| `axis: 'both'` | Every move is prevented while `preventScroll` is on. |
| Mounted | `touch-action` is set on the target: `pan-y` for `axis: 'x'`, `pan-x` for `axis: 'y'`, `none` for `axis: 'both'`. |
| Unmounted | The previous inline `touch-action` is restored and every listener is removed. |
| `pointercancel` / `touchcancel` | The gesture is dropped: no `onSwipe`, no `lastSwipe`. |
| Second pointer or finger | The gesture is dropped and ignored until every pointer is released. |

## A drawer that opens from the right in Arabic

`edgeSwipe` is pure, so it also works on samples you collect yourself — from your own pointer handlers, from a test, or from a recorded gesture — with no DOM and no Vue:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { edgeSwipe } from 'vue-rtl-kit'
import type { SwipePoint } from 'vue-rtl-kit'

const surface = ref<HTMLElement | null>(null)
const open = ref(false)
let points: SwipePoint[] = []

function down(event: PointerEvent) {
  points = [{ x: event.clientX, y: event.clientY, t: event.timeStamp }]
}

function move(event: PointerEvent) {
  points.push({ x: event.clientX, y: event.clientY, t: event.timeStamp })
}

function up(event: PointerEvent) {
  points.push({ x: event.clientX, y: event.clientY, t: event.timeStamp })
  const drawer = edgeSwipe(points, {
    dir: 'rtl',
    edge: 'start',
    width: surface.value?.clientWidth ?? 0,
  })
  if (drawer) open.value = true
  points = []
}
</script>

<template>
  <div
    ref="surface"
    class="page"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="points = []"
  >
    <aside v-if="open" class="drawer">القائمة</aside>
  </div>
</template>
```

In RTL the logical `start` edge is the right edge, so the drawer opens from the right — the side Arabic readers start from. See the [swipe API](/api#swipe) for full TypeScript signatures.
