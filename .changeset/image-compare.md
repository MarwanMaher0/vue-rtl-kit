---
"vue-rtl-kit": minor
---

Add RTL before/after image comparison: Vue-free `comparePosition`, `compareClip`, `compareKeyboard` and `compareAria` in `src/compare.ts` (types only), the SSR-safe `useImageCompare` composable, and the locally imported `ImageCompare` component with `modelValue`, `dir`, `step` and `before`/`after` slots. `before` stays anchored at the inline start edge (right in RTL), dragging left in RTL raises the position, arrow keys mirror with direction, and `compareAria` formats `aria-valuetext` with Arabic-Indic digits for `ar` locales. `compareClip` and `aria-valuenow` round to 4 decimals, `aria-valuetext` carries no bidi marks, and `comparePosition` returns `0` without a rect. Main bundle budgets: see the kanban board entry (raised together).
