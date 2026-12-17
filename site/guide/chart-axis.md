# RTL chart axes

`dir="rtl"` changes how a browser lays out text, but SVG still measures x from the left. Reverse the **pixel range**, not the data. Reflecting the entire SVG would also flip the lettering.

## Draw an axis in Vue

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useChartAxis } from 'vue-rtl-kit'

const width = ref(480)
const { ticks, labels, scale, invert } = useChartAxis({
  domain: [0, 4000], width, dir: 'rtl', locale: 'ar',
})
</script>

<template>
  <svg dir="rtl" :width="width + 120" height="64" role="img" aria-label="المبيعات">
    <g transform="translate(60 12)">
      <line :x2="width" stroke="currentColor" />
      <g v-for="(tick, i) in ticks" :key="tick" :transform="`translate(${scale(tick)} 0)`">
        <line y2="6" stroke="currentColor" />
        <text y="28" text-anchor="middle" fill="currentColor">{{ labels[i] }}</text>
      </g>
    </g>
  </svg>
</template>
```

The label `٠` sits at the right edge of the plot and `٤ آلاف` at the left. `scale(1000)` is `360`. For a tooltip, pass the pointer's **plot-local** x coordinate to `invert`: `invert(360)` gives `1000`. In this unscaled SVG subtract the SVG's left edge and the 60-pixel margin from `clientX`. Do not mirror the pointer again.

All four options accept values, refs or getters. Omit `dir` and `locale` to follow the nearest `RtlProvider` or `createRtl()` scope. Without a scope, the defaults are `'ltr'` and `'ar'`. The computed arrays and functions work in SSR. A width of zero collapses the range; `invert` then returns the lower tick.

## Choose ticks and labels without Vue

```ts
import { formatTick, formatTicks, niceTicks } from 'vue-rtl-kit'

const { ticks, step, min, max } = niceTicks(9800, 100, { includeZero: true })
// ticks: [0, 2500, 5000, 7500, 10000], step: 2500, min: 0, max: 10000
const labels = formatTicks(ticks) // ٠٫٠, ٢٫٥ ألف, ٥٫٠ آلاف, ٧٫٥ ألف, ١٠٫٠ آلاف
formatTick(1500) // ١٫٥ ألف
formatTick(-12.5, { unit: '%' }) // -١٢٫٥٪
formatTick(1500000, { currency: 'SAR', numberingSystem: 'latn' }) // 1.5 مليون SAR
```

`niceTicks` targets five labels, not five intervals. It sorts the bounds, expands a constant domain and selects a step from `1, 2, 2.5, 5` times a power of ten. Set `count` for a different target or `step` to override the ladder. The endpoints expand to the grid; the composable maps these **outer ticks** to the plot edges. A step of `0.1` yields `0.3`, not `0.30000000000000004`. Non-finite input throws `TypeError`.

Use `formatTicks` once per axis instead of mapping `formatTick`. It shares decimal places, even for zero. Arabic locales use Arabic-Indic digits by default, including `ar-MA`. Choose `numberingSystem: 'latn'` or a locale such as `ar-EG-u-nu-latn` for Western digits. As in `pageLabel`, an explicit `nu` extension wins. Arabic labels choose forms for thousands, millions, billions and trillions; other locales use K/M/B/T. Pass `compact: false` for full numbers.

Keep the invisible Unicode isolates in the rendered text: they hold the minus sign, digits and percent sign together. Percent values are already in percentage points. Other `unit` strings and `currency` codes are literal suffixes.

## Adapt a renderer or legend

```ts
import { axisSide, legendOrder, mirrorAnchor, mirrorBand, mirrorScale } from 'vue-rtl-kit'

const dir = 'rtl'
mirrorScale([20, 500], { dir }) // [500, 20]
mirrorBand(0, 4, dir) // category index 3
mirrorBand(20, 80, 480, dir) // left edge of an 80px tooltip: 380
mirrorAnchor('start', dir) // 'end'; 'middle' stays unchanged
axisSide('start', dir) // 'right'
legendOrder(['A', 'B'], dir) // ['B', 'A']
```

Use `legendOrder` for renderers that draw from left to right. An HTML flex row that already follows `dir` needs no second reversal. None of these helpers changes the input array or imports a chart library.

See the [chart axis API](/api#chart-axis).
