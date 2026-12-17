# Tree views

A folder tree needs more than [roving focus](/guide/roving-focus). A horizontal arrow might open a folder, enter it, close it or return to its parent. In an Arabic interface the key that opens a folder is **ArrowLeft**. In English it is **ArrowRight**. Keep the data in the same order in both directions.

## Render a tree {#component}

Import `TreeView` locally. Give each node a stable string or number `id`, unique across the entire tree. A missing or empty `children` array makes a leaf. Name the tree with `aria-label` or `aria-labelledby`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TreeView } from 'vue-rtl-kit'

const nodes = [
  { id: 'ملفات', children: [{ id: 'تقرير' }, { id: 'فاتورة' }] },
  { id: 'صور', children: [{ id: 'شعار' }] },
]
const expanded = ref<string[]>([])
const active = ref<string | null>('ملفات')
</script>

<template>
  <TreeView :nodes="nodes" v-model:expanded="expanded" v-model:active="active"
    dir="rtl" aria-label="المستندات">
    <template #label="{ row }">
      <span v-if="row.hasChildren" aria-hidden="true">{{ row.expanded ? '−' : '+' }}</span>
      {{ row.id }}
    </template>
  </TreeView>
</template>
```

The `label` slot gets `{ row }`. Its default is the ID as text, never HTML. Keep the label non-interactive so Tab has one stop in the tree. Rows are indented with `padding-inline-start`. Set `dir` explicitly or inherit it from the nearest `RtlProvider` or `createRtl()` context. Without either, the default is LTR.

`expanded` holds open IDs as an array or Set. `active` is the focus ID, not the selection. Omit either model to let the component manage it. Clicking a row selects it and toggles its branch, if any. Listen for `@select` to receive the selected ID.

## Keyboard and focus {#keyboard}

| LTR | RTL | Action |
| --- | --- | --- |
| `ArrowRight` | `ArrowLeft` | Open a closed branch, or move to the first child of an open one. Stop at a leaf. |
| `ArrowLeft` | `ArrowRight` | Close an open branch, otherwise move to its parent if it has one. |
| `ArrowDown` / `ArrowUp` | Same | Move one visible row without wrapping. |
| `Home` / `End` | Same | Focus the first or last visible row. |
| `*` | Same | Open closed branches with the same parent, including the active branch. |
| `Enter` / `Space` | Same | Select the active row. |

Only the active item has `tabindex="0"`. Closing an ancestor of the active item moves focus to that ancestor. Removing the active item falls back to the first visible row. An empty tree has no tab stop and its active ID is `null`.

## Custom markup {#composable}

Pass three refs to `useTreeFocus`. `dir` can be a ref or getter. Bind `containerProps` once: it includes `role="tree"`, `dir` and the returned `onKeydown` handler. Bind `itemProps(id)` to the actual focusable element, including its ref callback.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTreeFocus } from 'vue-rtl-kit'

const nodes = ref([{ id: 'صور', children: [{ id: 'شعار' }] }])
const expanded = ref(new Set<string>())
const active = ref<string | null>(null)
const selected = ref<string>()
const { rows, containerProps, itemProps } = useTreeFocus({
  nodes, expanded, active, dir: () => 'rtl',
  onSelect: id => { selected.value = id },
})
</script>

<template>
  <div v-bind="containerProps" aria-label="المجلدات">
    <div v-for="row in rows" :key="row.id" v-bind="itemProps(row.id)"
      :style="{ paddingInlineStart: `${row.level - 1}em` }">
      {{ row.id }}
    </div>
  </div>
  <output>{{ selected }}</output>
</template>
```

Focus follows changes to `active` after Vue updates the DOM. Await `nextTick()` before reading it. Vue handles event bindings and cleanup on unmount. Both APIs can render on the server.

## Without Vue {#helpers}

```ts
import { treeAria, treeFlatten, treeKeyboard } from 'vue-rtl-kit'

const nodes = [{ id: 'docs', children: [{ id: 'notes' }] }]
const rows = treeFlatten(nodes, ['docs'])
treeKeyboard('ArrowLeft', { rows, activeId: 'docs', dir: 'rtl' })?.activeId // → 'notes'
treeKeyboard(' ', { rows, activeId: 'notes', selectionMode: 'multiple' })?.toggle // → 'notes'
treeAria(rows[1]!, { selected: false, label: 'Notes' })['aria-level'] // → 2
```

- `treeFlatten` walks visible nodes in depth-first order, skipping repeated IDs to break cycles. Each row has `id`, `parentId` (`null` for roots), `level` (from 1), `index` (from 0), `hasChildren`, `expanded`, `setSize` and `posInSet` (from 1 among siblings).
- `treeKeyboard` returns `null` for an empty tree or unrelated key. Otherwise apply the returned `activeId`, add the IDs in `expand` and remove those in `collapse`. `select` and `toggle` are IDs or `null`. In `multiple` mode Space toggles instead of selecting. `none` is true for a handled key with no change, such as Up at the first row.
- `treeAria` returns `role="treeitem"`, `aria-level`, `aria-setsize`, `aria-posinset`, `aria-selected` and optionally `aria-label`. Only branches have `aria-expanded`, so leaves are not announced as closed folders.
