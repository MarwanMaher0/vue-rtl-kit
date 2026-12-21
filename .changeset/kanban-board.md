---
"vue-rtl-kit": minor
---

Add RTL kanban boards: Vue-free `boardMove`, `boardMoveCard`, `boardDropTarget`, `boardAnnounce`, `boardColumnName` and `boardLanguage` in `src/board.ts`, the SSR-safe `useBoard` composable, and the `KanbanBoard` component with `column` and `card` slots and a `move` event. Columns stay in logical order, so the first column is on the right in RTL and the arrow keys mirror with the direction. Space or Enter grabs a card, the arrows move it through a preview, Space or Enter drops it and Escape returns it; every step is announced in English or Arabic. The columns sit side by side by default (inline flex on the board, overridable), a drop also emits `update:columns` for `v-model:columns`, and the main bundle budgets rise together with the image compare slider: ESM raw 522517 → 541088 B and gzip 165857 → 170721 B, CJS raw 389440 → 402563 B and gzip 145100 → 148994 B (before the +256 B raw / +102 B gzip margins).
