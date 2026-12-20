# Date range selection in RTL

Date range pickers break in right-to-left interfaces when range caps use physical `border-top-left-radius` / `border-bottom-right-radius`, when `ArrowLeft` moves backward instead of forward, or when week presets assume a Monday start.

`vue-rtl-kit` adds three pieces that stay SSR-safe and reuse `buildMonthGrid`, `moveFocus`, and `getFirstDayOfWeek`:

- Pure helpers in `src/daterange.ts`: `rangeSelect`, `rangeCellState`, `rangeEdges`, `rangePresets`, `rangePresetLabel`, and `rangeAnnouncement`
- The reactive composable `useDateRange`
- The `RangeCalendar` component with a `cell` slot, logical CSS properties, and no `v-html`

## Pure helpers

```ts
import {
  rangeAnnouncement,
  rangeCellState,
  rangeEdges,
  rangePresetLabel,
  rangePresets,
  rangeSelect,
} from 'vue-rtl-kit'

const r1 = rangeSelect(null, '2025-03-10')
// { start: Date(2025-03-10), end: null, phase: 'picking', rejected: null }

const r2 = rangeSelect(r1, '2025-03-05')
// { start: Date(2025-03-05), end: Date(2025-03-10), phase: 'complete', rejected: null }

const rejected = rangeSelect(r1, '2025-03-20', { maxDays: 7 })
// { start: Date(2025-03-10), end: null, phase: 'picking', rejected: 'max-days' }

const state = rangeCellState('2025-03-05', { start: r2.start, end: r2.end }) // 'start'
const edges = rangeEdges(state, 'rtl')
// {
//   roundInlineStart: true,
//   roundInlineEnd: false,
//   dir: 'rtl',
//   style: {
//     borderStartStartRadius: '9999px',
//     borderEndStartRadius: '9999px',
//     borderStartEndRadius: '0',
//     borderEndEndRadius: '0',
//   },
// }

const presets = rangePresets({ today: '2025-03-10', country: 'SA', calendar: 'hijri' })
// Ramadan 1446 has 29 days: presets.thisMonth = 2025-03-01 .. 2025-03-29
rangePresetLabel('last7', 'ar-EG-u-nu-latn') // 'آخر 7 أيام'
rangeAnnouncement(r2, { locale: 'ar-SA' }) // Arabic phrase with pluralized day count via Intl
```

### Rejection reasons

`rangeSelect(state, clicked, options)` returns `{ start, end, phase, rejected }` and never returns `end` before `start`. When a click is rejected, the existing normalized range is preserved and `rejected` is one of:

| Reason | When it happens |
| --- | --- |
| `'invalid'` | `clicked` is not a valid date |
| `'before-min'` | `clicked` is before `options.min` |
| `'after-max'` | `clicked` is after `options.max` |
| `'disabled'` | `clicked` matches `options.disabled` |
| `'crosses-disabled'` | The range between `start` and `clicked` includes a disabled day |
| `'max-days'` | The inclusive day count exceeds `options.maxDays` |

### Logical border-radius

`rangeEdges(cellState, dir)` uses CSS logical border-radius properties (`borderStartStartRadius`, `borderEndStartRadius`, `borderStartEndRadius`, `borderEndEndRadius`). Inside `dir="rtl"`, the inline start of the first day resolves to the **right** side and the inline end of the last day resolves to the **left** side.

### Presets and announcements

`rangePresets({ today, country, calendar })` returns `today`, `yesterday`, `last7`, `thisWeek`, `lastWeek` (using `getFirstDayOfWeek(country)`), `thisMonth`, and `lastMonth` for both Gregorian and Hijri calendars, including 29-day Hijri months. `rangeAnnouncement(range, { locale })` formats the endpoints and inclusive day count via `Intl`, using Arabic CLDR plural categories (`يوم واحد`, `يومان`, `أيام`, `يومًا`, `يوم`).

## `useDateRange` composable

```ts
import { ref } from 'vue'
import { useDateRange } from 'vue-rtl-kit'
import type { DateRange } from 'vue-rtl-kit'

const value = ref<DateRange>({ start: null, end: null })
const month = ref(new Date(2025, 2, 1))
const range = useDateRange({
  value,
  month,
  calendar: 'hijri',
  country: 'SA',
  locale: 'ar-SA',
})
```

Returns `weeks` (from `buildMonthGrid`), `cellProps(cell)`, `onKeydown` (`moveFocus` so `ArrowLeft` is the next day in RTL; `Escape` drops a half-picked range), `onHover`, `onPointerLeave`, `applyPreset`, `announcement`, `prevMonth`, `nextMonth`, `title`, `weekdayNames`, `gridAttrs`, `presets`, `focused`, `hovered`, and `lastRejected`.

## `RangeCalendar` component

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RangeCalendar } from 'vue-rtl-kit'
import type { DateRange } from 'vue-rtl-kit'

const range = ref<DateRange>({ start: null, end: null })
</script>

<template>
  <RangeCalendar
    v-model="range"
    calendar="hijri"
    country="SA"
    dir="rtl"
    min="2025-03-01"
    max="2025-03-29"
  >
    <template #cell="{ day, state }">
      <span :data-state="state">{{ day }}</span>
    </template>
  </RangeCalendar>
</template>
```

`RangeCalendar` uses logical CSS properties only and never uses `v-html`.
