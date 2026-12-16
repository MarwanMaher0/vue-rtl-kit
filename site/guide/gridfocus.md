# Grid focus

Data tables, calendars and image grids need two-dimensional keyboard navigation: arrow keys move between rows and columns, and Left and Right follow the reading direction. In RTL the columns read right to left, so `ArrowLeft` advances to the next column and `ArrowRight` goes back.

`vue-rtl-kit` ships three layers built on the same engine:

- `v-grid-focus` (`vGridFocus` / `gridFocusDirective`) — a Vue directive for a table or grid element.
- `useGridFocus(containerRef, options)` — a Vue composable that follows reactive options, queries cells by `data-row` and `data-col`, focuses the active cell and re-syncs when rows change.
- `nextGridCell(cell, key, options)` and `createGridFocus(options)` — Vue-free helpers, safe to import during SSR.

## Quick start with `v-grid-focus`

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { vGridFocus } from 'vue-rtl-kit'

const rows = ref([
  ['الاسم', 'المدينة', 'الحالة'],
  ['سارة', 'الرياض', 'نشط'],
  ['خالد', 'جدة', 'موقوف'],
])
</script>

<template>
  <table dir="rtl" v-grid-focus="{ wrap: 'row' }">
    <tbody>
      <tr v-for="(row, r) in rows" :key="r">
        <td v-for="(cell, c) in row" :key="c" :data-row="r" :data-col="c">
          {{ cell }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
```

A plain `<table>` gets `data-row` and `data-col` attributes from its rows and cells; grids with `role="row"` and `role="gridcell"` work the same way. When cells already carry `data-row` and `data-col`, those coordinates are used. The directive keeps exactly one cell at `tabindex="0"` and the rest at `tabindex="-1"`. It reads `dir` from the closest `dir` attribute when no explicit `dir` option is given. Listeners and its `MutationObserver` are removed on unmount.

## Using the composable

Use `useGridFocus(containerRef, options)` when rows, columns or direction are reactive, or when you want ready-to-bind cell attributes:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useGridFocus } from 'vue-rtl-kit'

const grid = ref<HTMLElement | null>(null)
const rows = ref(3)
const cols = ref(4)
const dir = ref<'ltr' | 'rtl'>('rtl')

const focus = useGridFocus(grid, () => ({ rows: rows.value, cols: cols.value, dir: dir.value }))
</script>

<template>
  <div ref="grid" role="grid" :dir="dir">
    <template v-for="row in rows" :key="row">
      <button
        v-for="col in cols"
        :key="col"
        type="button"
        v-bind="focus.attrs({ row: row - 1, col: col - 1 })"
      >
        {{ row }},{{ col }}
      </button>
    </template>
  </div>
</template>
```

The composable finds cells with `[data-row][data-col]`, focuses the active element after a move, and re-synchronises `tabindex` and focus when the rows shrink or change. When `dir` is omitted it reads the closest `dir` attribute on every key press, so runtime direction flips work immediately. During SSR it attaches nothing and calmly returns no-op DOM methods.

## Using the pure helpers

For non-Vue code or custom rendering, call `nextGridCell` to compute a move and `createGridFocus` to keep the roving state:

```ts
import { createGridFocus, nextGridCell } from 'vue-rtl-kit'

nextGridCell({ row: 1, col: 1 }, 'ArrowLeft', { rows: 3, cols: 3, dir: 'rtl' })
// → { row: 1, col: 2 }

const focus = createGridFocus({ rows: 3, cols: 3, dir: 'rtl' })
focus.move('ArrowLeft')
focus.active
// → { row: 0, col: 1 }
focus.attrs(focus.active)
// → { tabindex: 0, 'data-row': 0, 'data-col': 1 }
```

`nextGridCell` returns the next cell or the same cell at an edge. `createGridFocus` returns `{ active, move(key, event?), set(cell), onKeydown(event), tabIndexFor(cell), attrs(cell) }` with one tab stop. Neither helper imports Vue or touches the DOM.

## Navigation options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `rows` | `number` | required | Number of rows. `0` rows is safe and moves stay put. |
| `cols` | `number` | required | Number of columns in a full row. |
| `dir` | `'ltr' \| 'rtl'` | `'ltr'` | Reading direction. Left and Right swap in `'rtl'`. |
| `wrap` | `'none' \| 'row' \| 'grid'` | `'none'` | Stop at edges, wrap within a row, or wrap both rows and columns. |
| `skip` | `(cell) => boolean` | — | Marks disabled cells; a whole disabled row is skipped. |
| `rowLengths` | `readonly number[]` | `cols` | Different lengths for ragged rows. |
| `pageSize` | `number` | `1` | Rows moved by `PageUp` and `PageDown`. |
| `spans` | `(cell) => { rowSpan?, colSpan? }` | — | Merged cells; covered cells are skipped like disabled cells. A map keyed by `"row,col"` is also accepted. |

## Keyboard and DOM behavior

| Key | Behavior |
| --- | --- |
| `ArrowLeft` / `ArrowRight` | Move one column in reading order; swapped in `dir="rtl"`. |
| `ArrowUp` / `ArrowDown` | Move one row, keeping the column when the row has it. |
| `Home` / `End` | Go to the row start and row end in reading order, skipping disabled cells. |
| `Ctrl+Home` / `Ctrl+End` | Go to the first and last cell of the grid. |
| `PageUp` / `PageDown` | Jump by `pageSize` rows. |
| `Tab` | Leaves the grid normally; the active cell remains the single tab stop. |
| `Ctrl` / `Meta` / `Alt` / `Shift` | Other modifier combinations are ignored, except the listed `Ctrl+Home` and `Ctrl+End`. |
| IME composition | Ignored (`isComposing`, `'Process'`, `keyCode === 229`). |

A `1x1` grid and `0` rows never throw: moves return the same cell and `tabIndexFor` is `-1` when there is no cell. When rows shrink while a cell is focused, the active cell is clamped to the nearest remaining cell and focus follows it. `skip` removes disabled cells from every move, including `Home`, `End` and wrapping, and a disabled whole row is passed over by vertical moves.
