# RTL marquee and ticker

Marquees written for left-to-right pages scroll the wrong way in Arabic and keep moving even when the reader prefers reduced motion. `MarqueeTrack` flows content toward the inline end by default (right to left in RTL), repeats the slot enough times to avoid blank gaps, marks repeated copies `aria-hidden`, and stops completely under `prefers-reduced-motion: reduce`.

## Add a marquee

Import `MarqueeTrack` locally. Put your ticker items in the default slot, name the region with `label`, and optionally tune `speed` (pixels per second) and `flow` (`'end'` or `'start'`). No plugin is required.

```vue
<script setup lang="ts">
import { MarqueeTrack } from 'vue-rtl-kit'

const headlines = ['إطلاق الإصدار الجديد', 'دعم كامل للغة العربية', 'خصم خاص اليوم']
</script>

<template>
  <MarqueeTrack :speed="60" flow="end" label="آخر الأخبار">
    <span v-for="item in headlines" :key="item" style="margin-inline-end: 24px">
      {{ item }}
    </span>
  </MarqueeTrack>
</template>
```

The component measures the first copy and its container after mount with a `ResizeObserver`, repeats the default slot enough times to fill the container plus one extra copy, and injects a single `@keyframes` stylesheet once per document. Only copy `0` is exposed to assistive technology; repeated copies carry `aria-hidden="true"` and `inert`, so keyboard users never tab into them (where `inert` is unsupported, their focusable elements get `tabindex="-1"`).

All layout styles use CSS logical properties (`inline-size`, `margin-inline-start`, `column-gap`) and no `v-html` is ever used.

## Direction and reduced motion

- **Default flow (`flow="end"`)** moves content toward the inline end: right to left in `dir="rtl"` and left to right in `dir="ltr"`. Pass `flow="start"` to reverse it in both directions.
- **Runtime `dir` changes** update the track direction and animation immediately without re-mounting or re-injecting stylesheets.
- **Reduced motion** stops the animation (`animation: none`), renders a single copy, and runs no observers.
- **Hover, focus, and hidden tabs** pause the animation in place without resetting its position.

## Render your own track

Use `useMarquee` when you own the markup. Pass `dir` as a ref or getter (or omit it to inherit the nearest direction scope), bind `style` and `rootProps`, and call `measure(contentEl, containerEl)` on mount.

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { marqueeAria, useMarquee } from 'vue-rtl-kit'

const rootEl = ref<HTMLElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)
const aria = marqueeAria({ label: 'Headlines' })
const { copies, style, paused, toggle, measure, rootProps } = useMarquee({
  speed: 60,
  flow: 'end',
  pauseOnHover: true,
  pauseOnFocus: true,
})

onMounted(() => {
  measure(contentEl.value, rootEl.value)
})
</script>

<template>
  <div ref="rootEl" v-bind="{ ...aria.region, ...rootProps }" style="overflow: hidden; inline-size: 100%">
    <div style="display: flex; inline-size: max-content; column-gap: 24px" :style="style">
      <div
        v-for="index in copies"
        :key="index"
        :ref="(el) => { if (index === 1) contentEl = el as HTMLElement | null }"
        v-bind="aria.copy(index - 1)"
        style="flex-shrink: 0"
      >
        <span>Breaking news</span>
      </div>
    </div>
    <button type="button" @click="toggle">{{ paused ? 'Resume' : 'Pause' }}</button>
  </div>
</template>
```

The composable attaches a `ResizeObserver` to re-measure when the container or content changes size, pauses automatically when the tab becomes hidden (`visibilitychange`), runs nothing on the server or under reduced motion, and disconnects every observer and listener on unmount.

## Do the maths outside Vue

```ts
import {
  marqueeAria,
  marqueeDirection,
  marqueeDuration,
  marqueeKeyframes,
  marqueeLoop,
  marqueeStyle,
} from 'vue-rtl-kit'

marqueeDirection('end', 'rtl') // 'left'
marqueeDirection('end', 'ltr') // 'right'
marqueeDirection('start', 'rtl') // 'right'
marqueeDirection('start', 'ltr') // 'left'
marqueeLoop({ contentWidth: 200, containerWidth: 400, gap: 24 }) // { copies: 3, distance: 224, shift: 33.333333333333336 }
marqueeLoop({ contentWidth: 0, containerWidth: 400 }) // { copies: 1, distance: 0, shift: 0 }
marqueeDuration({ distance: 600, speed: 60 }) // 10
marqueeDuration({ distance: 60, speed: 60 }) // 5
marqueeKeyframes('ticker', { direction: 'left', distance: 224 })
// '@keyframes ticker { from { transform: translate3d(0px, 0, 0); } to { transform: translate3d(-224px, 0, 0); } }'
marqueeStyle({ direction: 'left', duration: 10, paused: false, reducedMotion: true }) // { animation: 'none' }
const { region, copy } = marqueeAria({ label: 'News' })
region // { role: 'marquee', 'aria-live': 'off', 'aria-label': 'News' }
copy(1) // { 'aria-hidden': true, inert: '' }
```

Zero, negative, and `NaN` widths resolve safely to `{ copies: 1, distance: 0, shift: 0 }`, and duration is always clamped between `5` and `240` seconds.

The helpers, composable, and component are safe to render on the server. See the [marquee API](/api#marquee) for options, return values, and slot props.
