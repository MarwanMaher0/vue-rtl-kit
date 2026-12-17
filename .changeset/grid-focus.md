---
"vue-rtl-kit": minor
---

Add two-dimensional direction-aware grid focus: pure `nextGridCell` and `createGridFocus` in `src/gridfocus.ts`, the reactive `useGridFocus` composable, and the `v-grid-focus` directive. Arrow keys follow the reading direction, Home/End, Ctrl+Home/Ctrl+End and PageUp/PageDown navigate rows and the grid, and disabled cells, disabled whole rows, ragged rows, merged cells, wrapping, 0 rows, 1x1 grids and rows shrinking while focused are handled safely.
