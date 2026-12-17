# RTL carousel

In an Arabic page the next slide sits to the left, but the slide order in your data does not change. `CarouselTrack` keeps the logical order, mirrors the track with a single transform, and swaps the arrow keys with the direction, so "next" always means "toward the inline end".

## Add a carousel

Import `CarouselTrack` locally. Bind `v-model:index` to the index of the first visible slide, put your slides in the default slot, and name the region with `aria-label`. No plugin is required.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { CarouselTrack } from 'vue-rtl-kit'

const index = ref(0)
const slides = ['one', 'two', 'three', 'four']
</script>

<template>
  <CarouselTrack v-model:index="index" :per-view="2" loop aria-label="Featured photos">
    <figure v-for="slide in slides" :key="slide">
      <img :src="`/slides/${slide}.jpg`" alt="">
    </figure>
  </CarouselTrack>
</template>
```

Every slide you render is wrapped in an element that carries the slide ARIA props, and slides outside the visible window get `aria-hidden`. The slide count comes from the slot, so the track follows your data: removing slides pulls the index back into range, and an empty slot renders an empty region with both controls disabled.

The track is translated with the signed offset from `slidePosition`, which is positive in LTR and negative in RTL, so one `translateX()` serves both directions and flipping `dir` at runtime only changes the sign. Slide width and gap are measured from the first slide and the track's computed `column-gap` after mount; pass `slide-size` and `gap` to set them yourself.

## Keyboard and direction

- **Left/Right** move one slide: Right advances in LTR, Left advances in RTL. The keys follow the inline end, not the screen.
- **Home/End** jump to the first and last position. Navigation stops at the ends unless `loop` is set.
- `prev` and `next` stay in logical order in the DOM. Their arrows point toward the inline start and inline end, so in RTL the arrows swap and the buttons keep their meaning.
- Bind the region with `tabindex="0"` if it should take keyboard focus without a control inside it.

## Autoplay

`autoplay` takes an interval in milliseconds and the two pause switches. It never starts on the server, never starts while the user prefers reduced motion, and pauses while the pointer is over the carousel, while focus is inside it, and while the tab is hidden. Timers and listeners are released on unmount.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { CarouselTrack } from 'vue-rtl-kit'

const index = ref(0)
const autoplay = { interval: 4000, pauseOnHover: true, pauseOnFocus: true }
</script>

<template>
  <CarouselTrack v-model:index="index" loop :autoplay="autoplay">
    <img v-for="slide in ['one', 'two', 'three']" :key="slide" :src="`/slides/${slide}.jpg`" alt="">
  </CarouselTrack>
</template>
```

## Render your own track

Use `useCarousel` when you own the markup. Pass a writable `ref` as `index`, and spread `rootProps` on the element that wraps the carousel: it carries the keydown, focus and pointer handlers plus the region ARIA.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useCarousel } from 'vue-rtl-kit'

const index = ref(0)
const { next, prev, offset, rootProps, isPlaying } = useCarousel({
  index,
  count: () => 4,
  perView: 2,
  loop: true,
  dir: () => 'rtl',
  slideSize: 200,
  gap: 16,
})
</script>

<template>
  <div v-bind="rootProps" tabindex="0" style="overflow: hidden">
    <div style="display: flex" :style="{ transform: `translateX(${-offset}px)` }">
      <div v-for="slide in 4" :key="slide" style="flex: 0 0 auto; width: 200px">{{ slide }}</div>
    </div>
    <button type="button" @click="prev">Prev</button>
    <button type="button" @click="next">Next</button>
    <span v-if="isPlaying">Playing</span>
  </div>
</template>
```

The composable clamps the index to the reachable range, so a shrinking `count` or a growing `perView` can never strand the track on an empty window. `canPrev` and `canNext` tell you whether a step would move.

## Do the maths outside Vue

```ts
import { carouselAria, carouselBounds, carouselKeyboard, carouselNext, slidePosition } from 'vue-rtl-kit'

carouselBounds({ count: 5, perView: 2 }) // { maxIndex: 3, pageCount: 3 }
carouselNext({ index: 0, count: 5, perView: 2 }) // { index: 1, pageCount: 3 }
carouselNext({ index: 3, count: 5, perView: 2, loop: true }) // { index: 0, pageCount: 3 }
carouselKeyboard('ArrowLeft', { index: 0, count: 5, dir: 'rtl' }) // 1
carouselKeyboard('ArrowLeft', { index: 0, count: 5, dir: 'ltr' }) // 0
carouselKeyboard('Home', { index: 3, count: 5 }) // 0
carouselKeyboard('a', { index: 0, count: 5 }) // null
slidePosition(2, { dir: 'ltr', slideSize: 200, gap: 16 }) // 432
slidePosition(2, { dir: 'rtl', slideSize: 200, gap: 16 }) // -432
const { region, slide } = carouselAria({ index: 0, count: 3, label: 'Featured' })
region // { role: 'group', 'aria-roledescription': 'carousel', 'aria-label': 'Featured' }
slide(1, '2 of 3') // { role: 'group', 'aria-roledescription': 'slide', 'aria-label': '2 of 3', 'aria-hidden': true }
```

An empty carousel (`count: 0`), a `perView` larger than the count, and `NaN` in any field all resolve to a valid index. The offset uses the same sign convention as `scrollLeft`: apply `translateX(-offset)`.

The helpers, composable, and component are safe to render on the server. See the [carousel API](/api#carousel) for options, return values, and slot props.
