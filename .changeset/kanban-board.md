---
"vue-rtl-kit": minor
---

Add RTL kanban boards: Vue-free `boardMove`, `boardMoveCard`, `boardDropTarget`, `boardAnnounce`, `boardColumnName` and `boardLanguage` in `src/board.ts`, the SSR-safe `useBoard` composable, and the `KanbanBoard` component with `column` and `card` slots and a `move` event. Columns stay in logical order, so the first column is on the right in RTL and the arrow keys mirror with the direction. Space or Enter grabs a card, the arrows move it through a preview, Space or Enter drops it and Escape returns it; every step is announced in English or Arabic.
