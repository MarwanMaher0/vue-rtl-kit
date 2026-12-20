# RTL drawers and sheets

A navigation drawer at `start` belongs on the left edge of an English page and on the right edge of an Arabic one. It should slide in from that edge, dismiss with a swipe back toward that edge, capture edge swipes on that side, and lock the page scroll by padding the scrollbar side (the left in RTL, the right in LTR). `DrawerPanel` and `useDrawer` position the panel with logical CSS properties and resolve every physical axis from the active direction.

## Add a drawer panel

Import `DrawerPanel` locally and bind its open state with `v-model`. The component ships no stylesheet beyond positioning, so give the panel your own width or height, background, padding, and `z-index`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DrawerPanel } from 'vue-rtl-kit'

const open = ref(false)
</script>

<template>
  <button type="button" @click="open = true">القائمة</button>

  <DrawerPanel v-model="open" side="start" label="التنقّل الرئيسي" class="drawer">
    <template #default="{ close }">
      <header class="drawer-head">
        <h2>القائمة</h2>
        <button type="button" aria-label="إغلاق" @click="close">×</button>
      </header>
      <nav>
        <a href="/home">الرئيسية</a>
        <a href="/settings">الإعدادات</a>
      </nav>
    </template>
  </DrawerPanel>
</template>

<style>
.rtl-drawer-backdrop {
  z-index: 40;
  background: rgb(0 0 0 / 0.4);
}

.drawer {
  z-index: 50;
  inline-size: min(20rem, 85vw);
  padding: 1rem;
  background: Canvas;
  color: CanvasText;
  transition: transform 200ms ease-out;
}
</style>
```

When `modal` is `true` (the default), `DrawerPanel` renders a `div.rtl-drawer-backdrop` behind `div.rtl-drawer-panel`, traps `Tab` and `Shift+Tab` inside the panel, restores focus to the trigger when closed, locks body scroll with direction-aware scrollbar-gutter padding, and closes on backdrop click or `Escape`. Set `:modal="false"` for a non-modal side sheet without a backdrop, focus trap, or scroll lock.

## Logical sides and physical edges

`side` names a logical edge. The panel carries the resolved `dir` attribute and uses `inset-block` and `inset-inline` exclusively, so changing direction at runtime moves the drawer to the opposite edge immediately.

| `side` | Physical edge in LTR | Physical edge in RTL | `enterSign` in LTR / RTL |
| --- | --- | --- | --- |
| `start` (default) | `left` | `right` | `-1` / `1` |
| `end` | `right` | `left` | `1` / `-1` |
| `top` | `top` | `top` | `-1` / `-1` |
| `bottom` | `bottom` | `bottom` | `1` / `1` |

Without a `dir` prop, the drawer reads the direction of the nearest `<RtlProvider>` or `createRtl()` store, then falls back to `'ltr'`.

## Gestures, keyboard, and reduced motion

- **Swipe to close**: Dragging the panel toward its edge follows the pointer and dismisses when released past `40%` of the panel size (`threshold: 0.4`) or with a flick toward the edge of at least `0.5 px/ms` (`minVelocity: 0.5`, and `0` is honoured). A flick back toward the open side never closes it. Perpendicular scrolling and drags away from the edge stay open. Presses starting on links, buttons, or form controls are left to those controls.
- **Escape and focus trap**: `Escape` closes the drawer unless `closeOnEscape` is `false`; with several drawers open, only the top-most (the last opened) reacts. In modal mode, `Tab` and `Shift+Tab` wrap across focusable elements inside the panel, or keep focus on the panel itself when it has none.
- **Reduced motion**: New panels slide in over 200 ms from their edge via the Web Animations API; under `prefers-reduced-motion: reduce` they appear in place without animating.

## Render your own markup

`useDrawer` provides the same placement, keyboard, focus-trap, scroll-lock, and swipe behavior without prescribing markup. Spread `backdropProps` on your overlay and `panelProps` on your panel, or bind `swipeHandlers` separately on a drag handle.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useDrawer } from 'vue-rtl-kit'

const open = ref(false)
const { panelProps, backdropProps, placement } = useDrawer({
  open,
  side: 'end',
  modal: true,
  closeOnEscape: true,
})
</script>

<template>
  <button type="button" @click="open = true">تصفية ({{ placement.physical }})</button>

  <div v-if="open" v-bind="backdropProps" class="backdrop" />
  <aside v-if="open" v-bind="panelProps" class="sheet">
    <button type="button" @click="open = false">إغلاق</button>
  </aside>
</template>
```

On the server, `useDrawer` touches neither `window` nor `document`, locks no scroll, attaches no listeners, and returns the exact logical `panelProps` and `backdropProps` needed for SSR hydration.

## Use the rules outside Vue

All five drawer helpers in `src/drawer.ts` are pure, Vue-free, and DOM-free.

```ts
import {
  drawerEdgeZone,
  drawerGesture,
  drawerPlacement,
  focusTrapStep,
  scrollLockInfo,
} from 'vue-rtl-kit'

drawerPlacement('start', 'rtl')
// { physical: 'right', insets: { insetBlock: '0', insetInline: '0 auto' }, enterSign: 1 }

drawerGesture({ dx: 140, dy: 0, velocity: 0.2, size: 300, side: 'start', dir: 'rtl' }) // 'close'
drawerGesture({ dx: -140, dy: 0, velocity: 0.2, size: 300, side: 'start', dir: 'rtl' }) // 'stay'

drawerEdgeZone(390, 400, 'start', 'rtl') // true
drawerEdgeZone(10, 400, 'start', 'rtl') // false

focusTrapStep('Tab', false, { index: 2, count: 3 }) // 0
focusTrapStep('Tab', true, { index: 0, count: 3 }) // 2
focusTrapStep('Tab', false, { index: 0, count: 0 }) // -1

scrollLockInfo({ innerWidth: 1280, clientWidth: 1265, dir: 'rtl' })
// { gutter: 15, side: 'left' }
```

See the [drawer API](/api#drawer) for every option, return value, and type.
