# Roving focus

Composite widgets — toolbars, tab lists, menus, and radio groups — follow the WAI-ARIA roving `tabindex` pattern: one item in the group has `tabindex="0"` and the rest have `tabindex="-1"`, so pressing `Tab` enters and leaves the group in a single stop while arrow keys move between items. In an RTL interface, the reading axis reverses: `ArrowLeft` advances to the next item and `ArrowRight` moves back to the previous one.

`vue-rtl-kit` ships three layers built on the same engine:

- `v-roving` (`vRoving` / `rovingDirective`) — a Vue directive registered globally by `createRtl()`.
- `useRovingFocus(containerRef, options)` — a Vue composable that tracks reactive options and cleans up on unmount.
- `createRovingFocus(root, options)` — a pure DOM helper with zero Vue imports, safe to import during SSR.

## Quick start with `v-roving`

```vue
<script setup lang="ts">
import { ref } from 'vue'
import type { RovingChangeDetail } from 'vue-rtl-kit'

const tabs = ['نظرة عامة', 'التفاصيل', 'المراجعات']
const activeTab = ref(tabs[0])

function onRovingChange(event: CustomEvent<RovingChangeDetail>) {
  activeTab.value = tabs[event.detail.index] ?? activeTab.value
}
</script>

<template>
  <div
    role="tablist"
    aria-label="أقسام المنتج"
    v-roving="{ activateOnFocus: true }"
    @roving-change="onRovingChange"
  >
    <button
      v-for="tab in tabs"
      :key="tab"
      role="tab"
      type="button"
      :aria-selected="activeTab === tab"
      @click="activeTab = tab"
    >
      {{ tab }}
    </button>
  </div>
</template>
```

Because the buttons carry `role="tab"`, no extra attribute is needed. When a container uses `[data-roving]` elements (for example a formatting toolbar), those elements are selected instead; otherwise `[role="tab"], [role="menuitem"], [role="radio"]` are used as the fallback.

`createRtl()` registers `v-roving` globally unless `registerGlobals: false`. For local registration or without the plugin, import `vRoving` (or its alias `rovingDirective`) from `vue-rtl-kit`.

## Using the composable

Use `useRovingFocus(containerRef, options?)` when you want imperative control (`focus(index)`, `refresh()`, `destroy()`) or reactive options:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useRovingFocus } from 'vue-rtl-kit'

const toolbar = ref<HTMLElement | null>(null)
const vertical = ref(false)

const { focus } = useRovingFocus(toolbar, () => ({
  orientation: vertical.value ? 'vertical' : 'horizontal',
  loop: true,
}))
</script>

<template>
  <div ref="toolbar" role="toolbar" aria-label="أدوات التنسيق">
    <button data-roving type="button">غامق</button>
    <button data-roving type="button">مائل</button>
    <button data-roving type="button" disabled>معطّل</button>
    <button data-roving type="button">تسطير</button>
  </div>
  <button type="button" @click="focus(0)">Focus first tool</button>
</template>
```

The composable attaches automatically once `containerRef` resolves to an element, updates when reactive options change, and tears down listeners and its `MutationObserver` on unmount. During SSR it attaches nothing and returns no-op methods.

## Using the pure DOM helper

For non-Vue code or custom integrations, import `createRovingFocus` directly. It has no Vue dependency and tree-shakes under 1.5 kB gzip:

```ts
import { createRovingFocus } from 'vue-rtl-kit'

const controller = createRovingFocus(toolbarElement, {
  orientation: 'horizontal',
  loop: true,
})

controller.focus(2)
controller.refresh()
controller.destroy()
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `selector` | `string` | `[data-roving]`, else `[role="tab"], [role="menuitem"], [role="radio"]` | CSS selector for roving items inside the container. |
| `orientation` | `'horizontal' \| 'vertical' \| 'both'` | `'horizontal'` | Axis handled by arrow keys. Unhandled arrow axes are not prevented. |
| `loop` | `boolean` | `true` | Wrap focus from the last eligible item to the first and vice versa. |
| `direction` | `'ltr' \| 'rtl'` | container's computed direction | Explicit direction override. When omitted, the container's direction is re-read on every key press so runtime `dir` flips work immediately. |
| `skipDisabled` | `boolean` | `true` | Skip items that are `disabled`, `aria-disabled="true"`, `hidden`, `aria-hidden="true"`, `display: none`, or `visibility: hidden`. |
| `activateOnFocus` | `boolean` | `false` | Call `.click()` on the newly focused item when roving focus moves to it. |

## Keyboard and DOM behavior

| Input or event | Behavior |
| --- | --- |
| `ArrowRight` / `ArrowLeft` | Routed through `logicalArrow` against the container's live direction (`ArrowLeft` moves forward in RTL, backward in LTR) when `orientation` is `'horizontal'` or `'both'`. |
| `ArrowDown` / `ArrowUp` | Moves next / previous when `orientation` is `'vertical'` or `'both'`. Left untouched when `orientation` is `'horizontal'`. |
| `Home` / `End` | Jumps to the first / last eligible item in any orientation. |
| `Tab` | Leaves the group normally without calling `preventDefault()`, keeping `tabindex="0"` on the last active item so returning restores it. |
| `Ctrl`, `Alt`, `Meta`, and IME | Modifier combinations and IME composition keys (`isComposing`, `'Process'`, `keyCode === 229`) are ignored. |
| Inputs inside items | Typing or using arrows inside an `<input>`, `<textarea>`, `<select>`, or `contenteditable` element nested inside an item is never hijacked. Native radio inputs acting as the roving items themselves remain navigable. |
| Dynamic items | A `MutationObserver` refreshes `tabindex` whenever items are added, removed, hidden, or disabled. If the currently focused item is removed or disabled, focus moves to the nearest remaining neighbour. |
| `roving-change` event | Dispatches a bubbling `CustomEvent<{ index: number; element: HTMLElement }>` on the container whenever the active item changes. |

See the [roving focus API](/api#roving-focus) for full TypeScript signatures.
