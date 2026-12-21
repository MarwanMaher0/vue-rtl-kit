# RTL image compare slider

A before/after slider breaks in RTL when it assumes the `before` image sits on the left and dragging right reveals more of it. `ImageCompare` anchors `before` at the inline start edge (left in LTR, right in RTL), moves the divider logically with `inset-inline-start`, and mirrors both pointer dragging and arrow keys.

## Use the component

Import `ImageCompare` locally and provide `before` and `after` slots. Bind `v-model` to a percentage from `0` to `100`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ImageCompare } from 'vue-rtl-kit'

const position = ref(50)
</script>

<template>
  <ImageCompare v-model="position" dir="rtl" :step="5">
    <template #before>
      <img src="/before.jpg" alt="Before" />
    </template>
    <template #after>
      <img src="/after.jpg" alt="After" />
    </template>
  </ImageCompare>
</template>
```

Without a `dir` prop, the component reads direction and locale from the nearest `<RtlProvider>` or `createRtl()` scope and defaults to `'ltr'`.

## Custom markup with `useImageCompare`

Use `useImageCompare` when you need full control over the DOM. Pass a writable `position` ref and a `container` element ref, then spread `handleStyle` and `handleProps` on the divider handle and `clipStyles.before` / `clipStyles.after` on the two layers.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useImageCompare } from 'vue-rtl-kit'

const container = ref<HTMLElement | null>(null)
const position = ref(50)
const { handleStyle, clipStyles, handleProps } = useImageCompare({
  position,
  container,
  step: 5,
})
</script>

<template>
  <div ref="container" class="compare">
    <div class="layer" :style="clipStyles.after">
      <img src="/after.jpg" alt="After" />
    </div>
    <div class="layer" :style="clipStyles.before">
      <img src="/before.jpg" alt="Before" />
    </div>
    <div class="handle" :style="handleStyle" v-bind="handleProps" />
  </div>
</template>
```

`handleStyle` uses logical CSS (`inset-block: 0` and `inset-inline-start`). `handleProps` includes `role="slider"`, `tabindex="0"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext` (Arabic-Indic digits in Arabic locales), and pointer/keyboard handlers with pointer capture. `aria-valuenow` and the `clip-path` percentages are rounded to 4 decimals, and `aria-valuetext` has the Unicode bidi marks that `Intl` adds around the percent sign removed, so it is a plain string you can compare exactly.

## Style the handle

The handle has a 20px hit area but draws nothing by default, and the layers stack only if you place them. Add a line, a focus ring and the layout for custom markup yourself:

```css
.rtl-compare-handle, .handle {
  inline-size: 20px;
  margin-inline-start: -10px; /* centre the 20px hit area on the split */
  background: linear-gradient(#fff, #fff) center / 2px 100% no-repeat;
  filter: drop-shadow(0 0 2px rgb(0 0 0 / 0.6));
}
.rtl-compare-handle:focus-visible, .handle:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.compare { position: relative; overflow: hidden; aspect-ratio: 16 / 9; }
.layer { position: absolute; inset: 0; }
.layer img { inline-size: 100%; block-size: 100%; object-fit: cover; }
```

## Keyboard controls

| Key | LTR | RTL |
| --- | --- | --- |
| `ArrowRight` | `+step` | `-step` |
| `ArrowLeft` | `-step` | `+step` |
| `ArrowUp` | `+step` | `+step` |
| `ArrowDown` | `-step` | `-step` |
| `PageUp` | `+bigStep` | `+bigStep` |
| `PageDown` | `-bigStep` | `-bigStep` |
| `Home` | `0` | `0` |
| `End` | `100` | `100` |

Default steps are `step = 5` and `bigStep = 20`.

## Use the helpers without Vue

The calculation and ARIA helpers in `src/compare.ts` have no Vue or DOM dependency:

```ts
import { compareAria, compareClip, compareKeyboard, comparePosition } from 'vue-rtl-kit'

comparePosition({ clientX: 250, rect: { left: 100, width: 200 }, dir: 'rtl' }) // 25
compareClip(25, 'rtl') // { before: 'inset(0 0 0 75%)', after: 'inset(0 25% 0 0)' }
compareKeyboard('ArrowRight', { position: 50, dir: 'rtl' }) // 45
compareAria(50, { label: 'Compare', locale: 'ar' })
```

See the [image compare API](/api#image-compare) for every option, return value, and type.
