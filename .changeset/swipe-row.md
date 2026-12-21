---
"vue-rtl-kit": minor
---

Add RTL-aware swipe rows with pure `swipeProgress`, `swipeSettle`, `swipeKeyboard`, `swipeStyle`, and `SWIPE_ROW_MIN_VELOCITY` in `src/swiperow.ts` (shared types only), the SSR-safe `useSwipeRow` composable in `src/composables/useSwipeRow.ts`, and the locally imported `SwipeRow` component in `src/components/SwipeRow.ts`.

- Dragging toward the inline end (right in LTR, left in RTL) reveals the `start` action, clamped to `maxReveal`; `swipeSettle` is monotonic in signed `reveal` and supports directional flick velocity; `ArrowRight` opens `start` in LTR and `end` in RTL; `Escape` closes when open.
- `SwipeRow` accepts `dir`, `maxReveal`, and `modelValue`, exposes `default`, `start`, and `end` slots, and places action panels with logical insets (`inset-inline-start` / `inset-inline-end`) and no required stylesheet.
- `{ swipeProgress, swipeSettle, swipeKeyboard, swipeStyle }` (0.55 kB gzip, no Vue), `{ useSwipeRow }` (1.98 kB gzip), and `{ SwipeRow }` (2.50 kB gzip) are each budgeted under 4 kB gzip in `scripts/check-treeshake.mjs`.
- Main bundle `check:size` budgets are raised to measured + margin: ESM raw 522517 → 531739 B and gzip 165857 → 167878 B; CJS raw 389440 → 396260 B and gzip 145100 → 146851 B.
- Covered by unit, seeded monotonicity property, composable, component, SSR, ESM/CJS type, and Chromium tests, plus English and Arabic docs.
