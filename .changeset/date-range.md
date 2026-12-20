---
"vue-rtl-kit": minor
---

Add RTL date range selection: Vue-free `rangeSelect`, `rangeCellState`, `rangeEdges`, `rangePresets`, `rangePresetLabel`, and `rangeAnnouncement` in `src/daterange.ts`, the SSR-safe `useDateRange` composable reusing `buildMonthGrid` and `moveFocus`, and the `RangeCalendar` component with a `cell` slot, logical border-radius styling, and no `v-html`. `rangePresetLabel` returns an empty string for an unknown id, and a malformed locale falls back to `en` instead of throwing in `rangePresetLabel`, `rangeAnnouncement` and `useDateRange`. `{ rangeSelect }` tree-shakes under 4 kB gzip (no Vue); `{ RangeCalendar }` is budgeted at 7.25 kB gzip (7.19 kB measured) because the Hijri grid, presets and announcement text it shares put its floor above 4 kB, and the main bundle budgets are re-measured.
