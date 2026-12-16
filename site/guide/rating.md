# RTL star ratings

In RTL, a rating of `3.5` fills three stars from the right and the right half of the fourth. Keep the stars in logical order in both directions. The `dir` attribute on the `inline-flex` row positions the first star, so reversing the list would put it at the wrong end.

## Rate a product

Import `RatingStars` locally and bind `v-model` to a number. The default scale is five whole stars. Set `:step="0.5"` to allow half stars.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RatingStars, RtlProvider } from 'vue-rtl-kit'

const score = ref(3.5)
</script>

<template>
  <RtlProvider locale="ar">
    <RatingStars v-model="score" :step="0.5" label="تقييم المنتج" />
  </RtlProvider>
</template>
```

Here the provider sets both RTL layout and Arabic value text (`٣٫٥ من ٥ نجوم`). Without a provider or `createRtl()` scope, the defaults are LTR and English. Setting `dir="rtl"` alone changes the layout and controls, not the language.

Use `readonly` to display a rating as an image rather than an interactive slider. To replace the star content, use `#star="{ index, fill }"`. The first star has index `0`; `fill` is `0`, `0.5`, or `1`.

## Choose a value

- Hover to preview a rating without changing `score`. Click to select the whole or half star under the pointer.
- **Up** increases and **Down** decreases by one step. **Left** increases in RTL and **Right** increases in LTR. The opposite arrow decreases the rating.
- **Home** clears the rating to zero. **End** selects the maximum. A digit sets the rating directly: `4`, `٤`, and `۴` all select four stars.

## Render your own stars

Pass a writable ref to `useRating`. Bind `rootProps` to the row and `starProps(index)` to the filled layer only, so the empty star stays visible underneath. Vue counts `v-for` numbers from one, so subtract one for the star index.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useRating } from 'vue-rtl-kit'

const score = ref(3.5)
const { rootProps, starProps, preview } = useRating({
  value: score, step: 0.5, label: 'Product rating',
})
</script>

<template>
  <span v-bind="rootProps" style="display: inline-flex">
    <span v-for="n in 5" :key="n" style="display: grid">
      <span aria-hidden="true" style="grid-area: 1 / 1; color: silver">★</span>
      <span v-bind="starProps(n - 1)" style="grid-area: 1 / 1; color: darkorange">★</span>
    </span>
  </span>
  {{ preview }} / 5
</template>
```

Keep the preview outside the row so its width doesn't affect pointer calculations. `preview` follows the pointer and returns to `score` when it leaves. Use `onChange(value)` to act on a changed selection, not a preview.

## Calculate a rating outside Vue

For a row spanning `100` to `200` pixels, the same pointer position can select different stars. The distance starts at the right edge in RTL.

```ts
import { formatRatingText, ratingFromPointer, ratingKeyboard } from 'vue-rtl-kit'

const row = { left: 100, width: 100 }
ratingFromPointer(135, row, { step: 0.5 }) // 2
ratingFromPointer(135, row, { step: 0.5, dir: 'rtl' }) // 3.5
ratingKeyboard('ArrowLeft', { value: 3.5, step: 0.5, dir: 'rtl' }) // 4
formatRatingText(3.5, 5, 'ar') // '٣٫٥ من ٥ نجوم'
formatRatingText(3.5, 5, 'ar-u-nu-latn') // '3.5 من 5 نجوم'
```

See the [rating API](/api#rating) for options, star fill styles, and ARIA attributes.
