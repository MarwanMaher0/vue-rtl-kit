# RTL kanban boards

A kanban board breaks in RTL when its columns are placed with physical offsets, or when the arrow keys are read left to right. `KanbanBoard` keeps the data in logical order — the first column is the inline start, which the browser puts on the right in RTL and on the left in LTR — and mirrors the horizontal arrows with the direction. The card order inside a column never changes with the direction.

## Render a board {#component}

Import `KanbanBoard` locally. `columns` is an array of card arrays in logical order; `names` gives each column its accessible name. The component renders a `div.rtl-board` with one `div.rtl-board-column` per column, a `div.rtl-board-column-header`, a `div.rtl-board-cards` list, and one focusable `div.rtl-board-card` per card.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { KanbanBoard } from 'vue-rtl-kit'

const columns = ref([
  ['تصميم الواجهة', 'مراجعة الكود'],
  ['كتابة الاختبارات'],
  [],
])
const names = ['قائمة الانتظار', 'قيد التنفيذ', 'مكتمل']
</script>

<template>
  <KanbanBoard v-model:columns="columns" :names="names" dir="rtl" aria-label="المهام">
    <template #column="{ name, cards }">
      <h2>{{ name }} <small>({{ cards.length }})</small></h2>
    </template>
    <template #card="{ card, grabbed }">
      <span dir="auto">{{ card }}</span>
      <span v-if="grabbed" aria-hidden="true">✋</span>
    </template>
  </KanbanBoard>
</template>

<style>
.rtl-board {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}

.rtl-board-column {
  inline-size: 16rem;
}

.rtl-board-card[data-grabbed='true'] {
  outline: 2px dashed currentColor;
}
</style>
```

The `column` slot receives `{ index, name, cards }` and fills the header; without it the header shows the column name. The `card` slot receives `{ card, col, row, grabbed }`; without it a card renders as text, never as HTML. `getLabel` names a card in the announcements, and `locale` picks their language. Attributes such as `aria-label` fall through to the board element.

The component ships no stylesheet, but the board root carries an inline `display: flex; align-items: flex-start` layout, so the columns sit side by side with the first one at the inline start (right in RTL) without any CSS. Override it with a `style` or `class` on the board (for example `display: grid`) and let the `dir` attribute do the mirroring. Set `dir` explicitly, or inherit it from the nearest `<RtlProvider>` or `createRtl()` context; without either, the board is LTR.

A drop emits `move` with `{ from, to, card, board }`, where `from` and `to` are `{ col, row }` cells and `board` is the whole board after the move. The same drop emits `update:columns` with the new board, so `v-model:columns="columns"` keeps your array in sync without an `onMove` handler (Escape emits neither). The component also keeps that board itself, so it works uncontrolled; passing a new `columns` array replaces it.

## Keyboard and focus {#keyboard}

| Key | Action |
| --- | --- |
| Arrow keys | Move the focus. Left and right follow the direction: in RTL, ArrowLeft goes to the next column and ArrowRight to the previous one. |
| `Space` or `Enter` | Grab the focused card, or drop the grabbed card where it is. |
| Arrow keys while a card is grabbed | Move that card through a preview of the board. The focus follows it. |
| `Escape` | Put the grabbed card back where it was grabbed and announce it. |

The row is clamped to the cards the destination column really has, so moving into a shorter column lands on its last card, and an empty column on row `0`. Up and Down stay inside one column and stop at its first and last card.

Only the focused cell has `tabindex="0"`; every other card has `-1`, so the board is one tab stop. An empty column has no card to focus, so the column element itself takes the tab stop. Clicking or focusing a card moves the focus cell to it, and clicking another card while one is grabbed puts the grabbed card back first.

Every grab, move, drop and cancel is written to a polite live region inside the board, `div.rtl-board-announcement`, in English or Arabic. The card label and the column name are wrapped in a Unicode isolate, so a Latin card title inside an Arabic sentence keeps its own direction, and positions use the digits of the locale: Arabic-Indic for Arabic unless the tag names another numbering system.

## Custom markup {#composable}

`useBoard` holds the same state without the component. Pass `columns` as a ref, a getter or a plain array; a writable ref is updated with the new board on drop. Bind `onKeydown` to the element that contains the cards, and render `board.value`, the columns with the preview applied.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useBoard } from 'vue-rtl-kit'

const columns = ref([['a', 'b'], ['c'], []])
const { board, focus, grabbed, announcement, onKeydown } = useBoard({
  columns,
  names: ['Backlog', 'Doing', 'Done'],
  dir: () => 'rtl',
  onMove: ({ from, to, board }) => console.log(from, to, board),
})
</script>

<template>
  <div class="board" dir="rtl" @keydown="onKeydown">
    <section v-for="(cards, col) in board" :key="col">
      <div
        v-for="(card, row) in cards"
        :key="card"
        :tabindex="focus.col === col && focus.row === row ? 0 : -1"
        :data-grabbed="grabbed && grabbed.col === col && grabbed.row === row ? 'true' : undefined"
      >
        {{ card }}
      </div>
    </section>
    <p role="status" aria-live="polite">{{ announcement }}</p>
  </div>
</template>
```

`focus` is the focused `{ col, row }` cell, `grabbed` is the cell of the grabbed card or `null`, and `announcement` is the live-region text. `grab()`, `drop()` and `cancel()` do the same as the keys. Replacing `columns` while a card is grabbed cancels the grab, and a focus cell that no longer exists is moved back into the board. Nothing here touches the DOM, so the same state renders on the server.

## Pointer drops {#drops}

`boardDropTarget` turns a pointer position into the column and position a card would drop at. Give it the measured rectangles of the columns — `left` and `width` are physical, so an RTL board reports its first column on the right — and of their cards.

```ts
import { boardDropTarget } from 'vue-rtl-kit'

const columns = [
  { left: 200, width: 100, cards: [{ top: 0, height: 20 }] },
  { left: 0, width: 100, cards: [] },
]

boardDropTarget({ x: 250, y: 15 }, columns, 'rtl') // → { col: 0, index: 1 }
boardDropTarget({ x: -40, y: 15 }, columns, 'rtl') // → null
```

| Result | Meaning |
| --- | --- |
| `col` | Zero-based column in logical order, so the right-most column of an RTL board is `0`. |
| `index` | Position in that column: the number of cards whose vertical middle lies above the point, from `0` before the first card to `cards.length` after the last. |
| `null` | The point is outside the columns, or is not a finite number. |

A point in the gap between two columns resolves to the nearer one, and an exact tie goes to the column further along the reading direction — the one on the right in LTR, the one on the left in RTL. Overlapping rectangles give the first column in reading order.

## Without Vue {#helpers}

```ts
import { boardMove, boardMoveCard, boardAnnounce, boardColumnName } from 'vue-rtl-kit'

boardMove('ArrowLeft', { col: 0, row: 0, counts: [2, 1], dir: 'rtl' }) // → { col: 1, row: 0 }
boardMoveCard([['a', 'b'], ['c']], { col: 0, row: 1 }, { col: 1, row: 0 }) // → [['a'], ['b', 'c']]
boardColumnName(['Backlog', 'Doing'], 1) // → 'Doing'
boardAnnounce({ type: 'drop', card: 'Invoice', from: { col: 0, row: 0 }, to: { col: 1, row: 0 }, total: 2 }, { names: ['Backlog', 'Doing'], locale: 'en' })
```

- `boardMove(key, { col, row, counts, dir })` returns the cell an arrow key moves to, or `null` for any other key and for a board without columns. `counts` is the number of cards in each column. At an edge it returns the same cell.
- `boardMoveCard(board, from, to)` returns a new board and never mutates the input: the card leaves `from` and lands at position `to.row` of column `to.col`, both clamped to the board. A row past the end of the destination becomes its last position; an empty board or an empty source column gives back an equal copy.
- `boardAnnounce(move, { names, locale })` writes the live-region text for a `grab`, `move`, `drop` or `cancel`, in English or Arabic. It always describes where the card is now, which is `move.to`.
- `boardColumnName(names, col, locale)` is `names[col]`, or a numbered fallback (`Column 2`, `العمود ٢`) in the language of `locale`.
