---
"vue-rtl-kit": minor
---

Add RTL-aware swipe rows with pure `swipeProgress`, `swipeSettle`, `swipeKeyboard`, `swipeStyle`, and `SWIPE_ROW_MIN_VELOCITY` in `src/swiperow.ts` (shared types only), the SSR-safe `useSwipeRow` composable in `src/composables/useSwipeRow.ts`, and the locally imported `SwipeRow` component in `src/components/SwipeRow.ts`.

- Dragging toward the inline end (right in LTR, left in RTL) reveals the `start` action, clamped to `maxReveal`; `swipeSettle` is monotonic in signed `reveal` and supports directional flick velocity; `ArrowRight` opens `start` in LTR and `end` in RTL; `Escape` closes when open.
- `SwipeRow` accepts `dir`, `maxReveal`, and `modelValue`, exposes `default`, `start`, and `end` slots, and places action panels with logical insets (`inset-inline-start` / `inset-inline-end`) and no required stylesheet.
- `{ swipeProgress, swipeSettle, swipeKeyboard, swipeStyle }` (0.55 kB gzip, no Vue), `{ useSwipeRow }` (1.98 kB gzip), and `{ SwipeRow }` (2.50 kB gzip) are each budgeted under 4 kB gzip in `scripts/check-treeshake.mjs`.
- Main bundle `check:size` budgets are re-measured on the merged build (with the kanban board and image compare entries): ESM raw 541088 → 551497 B and gzip 170721 → 173098 B; CJS raw 402563 → 410263 B and gzip 148994 → 151054 B.
- A swipe may start on a link or button after about 4 px of horizontal travel (a plain tap still clicks), and settling animates the transform unless `prefers-reduced-motion: reduce`.
- Covered by unit, seeded monotonicity property, composable, component, SSR, ESM/CJS type, and Chromium tests, plus English and Arabic docs.
