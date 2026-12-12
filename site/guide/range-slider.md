# RTL range slider

Use `useRangeSlider` when you need custom slider markup: one thumb for a value such as volume, or two thumbs for an interval such as a price filter. It supplies keyboard and pointer handlers, slider ARIA attributes, and positioning styles. You supply the elements, visual styling, and accessible names.

## Build a two-thumb price filter

Keep the model in numeric order (`[low, high]`) even in RTL. The minimum is at inline-start: left in LTR and right in RTL. Don't reverse the tuple or the thumb order. If the model comes in reversed, the slider displays the values in ascending order without writing them back.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useRangeSlider } from 'vue-rtl-kit'

const price = ref<[number, number]>([100, 350])
const { trackRef, trackProps, fillStyle, thumbs, thumbStyle } = useRangeSlider({
  modelValue: price,
  onUpdate(value) { price.value = value },
  min: 0,
  max: 500,
  step: 5,
  minGap: 25,
  dir: 'rtl',
})
const names = ['Minimum price', 'Maximum price']
</script>

<template>
  <div ref="trackRef" class="price-track" v-bind="trackProps">
    <span class="price-fill" :style="fillStyle" aria-hidden="true"></span>
    <div
      v-for="(thumb, index) in thumbs"
      :key="index"
      class="price-thumb"
      v-bind="thumb"
      :style="thumbStyle(index)"
      :aria-label="names[index]"
    ></div>
  </div>
  <p>Price: {{ price[0] }} to {{ price[1] }}</p>
</template>

<style scoped>
.price-track {
  position: relative;
  block-size: 2rem;
  margin-inline: 1rem;
}
.price-track::before,
.price-fill {
  position: absolute;
  inset-block-start: 50%;
  block-size: 0.5rem;
  border-radius: 0.25rem;
  transform: translateY(-50%);
  pointer-events: none;
}
.price-track::before {
  content: '';
  inset-inline: 0;
  background: #d1d5db;
}
.price-fill { background: #1d4ed8; }
.price-thumb {
  position: absolute;
  inset-block-start: 50%;
  inline-size: 1.5rem;
  block-size: 1.5rem;
  box-sizing: border-box;
  margin-inline-start: -0.75rem;
  transform: translateY(-50%);
  border: 2px solid #1d4ed8;
  border-radius: 50%;
  background: white;
}
.price-thumb:focus-visible {
  outline: 2px solid #1e3a8a;
  outline-offset: 2px;
}
</style>
```

Bind `trackRef` and `trackProps` to the same element and give it `position: relative`. Position the fill and thumbs absolutely inside it. The style bindings set their positions on the main axis; the CSS above centers them across the track and centers each thumb over its value. Bind every thumb's props intact: they include its `tabindex`, ARIA values, and event handlers. Label each thumb with `aria-label` or `aria-labelledby`. The composable supplies localized `aria-valuetext`; override it if the number needs units or a more descriptive spoken value. The fill is decorative: keep it hidden from assistive technology.

`minGap` is the minimum distance in value units between the two thumbs. The slider rounds each thumb's allowed limit to a step that preserves at least that distance, or uses the endpoints if the gap exceeds the whole range. Each thumb moves within those limits without crossing the other. The fill covers the interval between them. To follow the surrounding direction instead of pinning it, omit `dir`: the nearest `<RtlProvider>` or `createRtl()` direction wins before the locale's direction. Locale itself comes from `locale`, then the nearest scope, then `'en'`.

## Use one thumb or a vertical track

Pass a number ref instead of a tuple. The same bindings render a single thumb, and the fill starts at `min` and ends at the selected value. Use one accessible name, for example `['Volume']`.

```ts
const volume = ref(60)
const { trackRef, trackProps, fillStyle, thumbs, thumbStyle } = useRangeSlider({
  modelValue: volume,
  onUpdate(value) { volume.value = value },
  min: 0,
  max: 100,
  orientation: 'vertical',
})
```

On a vertical track the minimum is at the bottom in both LTR and RTL. Give the track an explicit height and width. For the vertical version of the CSS above, replace the rail's `inset-inline: 0` with `inset-block: 0` and the rail and fill's `block-size: 0.5rem` with `inline-size: 0.5rem`. Remove `inset-block-start` and `transform`. Center the rail, fill, and thumbs across the track with `inset-inline: 0; margin-inline: auto`. On the thumb, add a negative `margin-block-end` of half the thumb's height. Leave the fill's height and the fill and thumbs' `inset-block-end` to the style bindings.

To connect a parent-owned model, pass a getter such as `modelValue: () => props.modelValue` and use `onUpdate` to emit `update:modelValue` with the new number or tuple. With a writable ref, you can omit `onUpdate` to let the composable write to the ref directly.

## Keyboard and pointer behavior

- **Tab** reaches each enabled thumb in DOM order. Keep focus styling visible.
- **Left/Right** move by `step`: Right increases in LTR; Left increases in RTL.
- **Up/Down** increase/decrease by `step` in either orientation, regardless of direction.
- **Home/End** go to the focused thumb's allowed minimum/maximum. **Page Up/Page Down** make a larger move (`largeStep`, ten ordinary steps by default).
- Clicking or tapping the track and dragging a thumb use the same bounds and step rules. The maximum is reachable even if it is not a whole number of steps from the minimum. Set `disabled` to prevent interaction.

## Convert values or format labels outside Vue

The helpers don't need a component or a DOM. Omit `step` in the ratio helpers for continuous values. `pointerToRatio` measures a point on a supplied track rectangle; `sliderKey` maps a key to a value, or returns `null` for unrelated keys.

```ts
import { formatSliderValue, ratioToValue, valueToRatio } from 'vue-rtl-kit'

const bounds = { min: 0, max: 95, step: 10 }
valueToRatio(95, bounds) // 1
ratioToValue(1, bounds) // 95, even though max is off-grid
ratioToValue(0.5, { min: 5, max: 5 }) // 5; the only possible value
formatSliderValue(25, { locale: 'ar-EG' }) // '٢٥'
```

See the [range slider API](/api#range-slider) for all options and return values.
