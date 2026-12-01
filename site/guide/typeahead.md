# Typeahead in listboxes, menus, and trees

Typing a letter in a listbox, menu, or tree should move focus to the next item whose label starts with what the user typed. Arabic makes that simple rule fail in both directions: the stored label is often vocalised or spelled with a different alef, ta marbuta, or alef maqsura, while the user types bare letters and may use Arabic-Indic or Persian digits. `vue-rtl-kit` ships an Arabic-aware typeahead built on the same `foldSearchText` folding used by the search helpers.

Three entry points share one engine:

- `createTypeahead(root, options)` — a pure DOM helper with zero Vue imports, safe to import during SSR.
- `useTypeahead(containerRef, options)` — a Vue composable that attaches when the container mounts, follows reactive options, and cleans up on unmount.
- `typeahead-match` — a bubbling `CustomEvent` emitted whenever an item matches.

## Quick start

```ts
import { createTypeahead } from 'vue-rtl-kit'

const list = document.querySelector<HTMLElement>('[role="listbox"]')!
const typeahead = createTypeahead(list, {
  onMatch: ({ index, element, query }) => {
    console.log(index, element.textContent, query)
  },
})

typeahead.refresh()
typeahead.reset()
typeahead.destroy()
```

With Vue, bind the container ref and let the composable handle mounting and unmounting:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTypeahead } from 'vue-rtl-kit'
import type { TypeaheadMatchDetail } from 'vue-rtl-kit'

const users = ['خالد', 'أَحْمَد', 'فَاطِمَة', 'مُصْطَفَى', '١٢٣ رَقْم']
const list = ref<HTMLElement | null>(null)

function onMatch(detail: TypeaheadMatchDetail) {
  console.log(detail.index, detail.query)
}

useTypeahead(list, { onMatch })
</script>

<template>
  <div ref="list" role="listbox" aria-label="المستخدمون">
    <button v-for="user in users" :key="user" role="option" type="button">
      {{ user }}
    </button>
  </div>
</template>
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `selector` | `string` | `[data-typeahead]`, else `[role="option"]`, `[role="menuitem"]`, `[role="treeitem"]`, `[role="tab"]` | CSS selector for the items inside the container. |
| `label` | `(element: HTMLElement) => string \| null \| undefined` | `aria-label`, else `textContent` | Return the text to match for an item. |
| `timeout` | `number` | `500` | Milliseconds between keystrokes before the buffer resets. |
| `skipDisabled` | `boolean` | `true` | Skip `disabled`, `aria-disabled="true"`, `hidden`, `aria-hidden="true"`, `display: none`, and `visibility: hidden` items. |
| `wrap` | `boolean` | `true` | Continue from the first item after reaching the end. |
| `onMatch` | `(detail: TypeaheadMatchDetail) => void` | — | Called with `{ index, element, query }` whenever an item matches. |

`TypeaheadMatchDetail` is `{ index: number; element: HTMLElement; query: string }`. `index` is the position among all typeahead items (the items matched by `selector`), so it lines up with the `roving-change` detail when both are used on the same container.

## Matching rules

Both the typed buffer and every label pass through `foldSearchText` before a prefix comparison. That means:

- `احمد` matches `أَحْمَد`, `إبراهيم`, `آدم`, and `ٱلرحمن`.
- `فاطمه` matches `فَاطِمَة` because ta marbuta folds to heh.
- `مصطفي` matches `مُصْطَفَى` because alef maqsura folds to yeh.
- `123` matches `١٢٣` and `۱۲۳` because Arabic-Indic and Persian digits fold to ASCII.
- `settings` matches `Settings` because Latin characters are lowercased.

Search starts after the currently focused item. Repeating one character cycles through the items that start with it instead of searching for an impossible repeated prefix. If the buffer is idle for `timeout` milliseconds it resets, and `reset()` clears it immediately.

## Keyboard and DOM behavior

| Input or event | Behavior |
| --- | --- |
| Printable characters | Move focus to the next matching item. `preventDefault()` is called only when a match moves focus. |
| Space | Ignored when the buffer is empty; otherwise it is part of the query. |
| Repeated character | Cycles through items whose labels start with that character. |
| `Ctrl`, `Alt`, `Meta` | Modifier combinations are ignored. |
| Cancelled event | Keydown events with `defaultPrevented` set are ignored. |
| IME composition | `isComposing` and `keyCode === 229` are ignored. |
| Inputs, textareas, selects, contenteditable | Typing inside a nested `<input>`, `<textarea>`, `<select>`, or `contenteditable` element is never hijacked. |
| Dynamic items | A `MutationObserver` re-queries items after child nodes change. |
| `typeahead-match` event | A bubbling `CustomEvent<TypeaheadMatchDetail>` with the matched index, element, and query. |

## Combined with roving focus

Typeahead and [roving focus](/guide/roving-focus) complement each other: roving focus handles arrow keys and keeps one tab stop, typeahead handles printable keys. When they share a container, a match updates `tabindex` the same way roving focus does — the matched item becomes `tabindex="0"` and the rest become `-1`.

```ts
import { createRovingFocus, createTypeahead } from 'vue-rtl-kit'

const menu = document.querySelector<HTMLElement>('[role="menu"]')!
const roving = createRovingFocus(menu, { selector: '[data-typeahead]', orientation: 'vertical' })
const typeahead = createTypeahead(menu, { selector: '[data-typeahead]' })

// Later: typeahead.destroy(); roving.destroy()
```

Use the same `selector` for both helpers so their item lists and event indexes agree. Both destroy their listeners and observers when `destroy()` is called; `useTypeahead` also tears down on unmount.

See the [typeahead API](/api#typeahead) for full TypeScript signatures.
