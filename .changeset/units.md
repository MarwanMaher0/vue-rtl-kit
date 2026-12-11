---
"vue-rtl-kit": minor
---

Add `parseQuantity`, `convertQuantity`, `formatQuantity`, and the SSR-safe `useQuantity` composable for distance, weight, land-area, speed and temperature fields in Arabic apps. They read quantities such as `٥ كم`, `3 kilo` and `2.5 feddan` with Arabic-Indic digits and Arabic unit names, convert between 26 units including the Egyptian feddan and the dunam, and write the result with all six Arabic plural forms, Arabic-Indic digits, and a Unicode isolate that keeps the number and its sign beside the unit in RTL text.
