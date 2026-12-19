# RTL tabs

Horizontal tab bars break in three places on Arabic, Persian, and Hebrew pages: `ArrowRight` moves visually backward instead of advancing to the next tab, active-tab underline indicators anchored with `left` or `translateX()` jump to the wrong side, and `scrollLeft` goes negative when overflowing tabs scroll toward the inline-end edge. `TabList`, `useTabs`, and the pure helpers in `vue-rtl-kit` handle all three while keeping SSR clean.

## Render tabs with `TabList`

Import `TabList` locally and pass `items` (plain label strings or `{ label, key?, disabled?, content? }` objects) with `v-model` for the 0-based active tab index. When `dir` is omitted, `TabList` inherits direction from the nearest `<RtlProvider>` or `createRtl()` store.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TabList } from 'vue-rtl-kit'

const active = ref(0)
const sections = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'billing', label: 'الفواتير' },
  { key: 'security', label: 'الأمان', disabled: true },
  { key: 'team', label: 'الفريق' },
]
</script>

<template>
  <TabList
    v-model="active"
    :items="sections"
    label="أقسام الحساب"
  >
    <template #tab="{ item, selected }">
      <span>{{ typeof item === 'string' ? item : item.label }}</span>
      <strong v-if="selected" aria-hidden="true"> •</strong>
    </template>
    <template #panel="{ item, index }">
      <p>القسم {{ index + 1 }}: {{ typeof item === 'string' ? item : item.label }}</p>
    </template>
  </TabList>
</template>
```

The indicator is positioned exclusively with CSS logical properties (`inset-inline-start`, `inline-size`, `inset-block-end`, `block-size`), tracks tab and container size changes via `ResizeObserver`, disables transitions automatically when `prefers-reduced-motion: reduce` matches, and never uses `v-html`.

## Custom markup with `useTabs`

When you need complete control over DOM structure and classes, call `useTabs` directly. Spread `tabProps(i)` onto each tab `<button>`, `panelProps(i)` onto each panel, `@keydown="onKeydown"` onto the `[role="tablist"]` container, and `:style="indicatorStyle"` onto your indicator element.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTabs } from 'vue-rtl-kit'

const tabs = ref(['الملف الشخصي', 'الإشعارات', 'التكاملات'])
const selected = ref(0)

const { active, onKeydown, tabProps, panelProps, indicatorStyle, scrollIntoView } = useTabs({
  count: () => tabs.value.length,
  modelValue: selected,
  activation: 'auto',
})
</script>

<template>
  <div role="tablist" aria-label="الإعدادات" style="position: relative; display: flex" @keydown="onKeydown">
    <button
      v-for="(title, i) in tabs"
      :key="title"
      type="button"
      v-bind="tabProps(i)"
    >
      {{ title }}
    </button>
    <span
      aria-hidden="true"
      style="position: absolute; inset-block-end: 0; block-size: 2px; background: currentColor"
      :style="indicatorStyle"
    />
  </div>

  <section v-for="(title, i) in tabs" :key="title" v-bind="panelProps(i)">
    {{ title }} ({{ active === i ? 'نشط' : 'مخفي' }})
  </section>
</template>
```

On the server, `indicatorStyle` is an empty object `{}` and no `ResizeObserver` is created. If `dir` flips at runtime or the currently selected tab is removed from `tabs`, `useTabs` clamps `active` (and `modelValue`) to a valid enabled tab, preserves keyboard focus inside the tab list, and re-measures the indicator. Call `scrollIntoView(i)` to bring an overflowing tab into view using normalized inline scroll coordinates.

## Keyboard navigation rules

| Key | Horizontal (`dir="ltr"`) | Horizontal (`dir="rtl"`) | Vertical (`ltr` or `rtl`) |
| --- | --- | --- | --- |
| `ArrowRight` | Next enabled tab (wraps) | Previous enabled tab (wraps) | Ignored |
| `ArrowLeft` | Previous enabled tab (wraps) | Next enabled tab (wraps) | Ignored |
| `ArrowDown` | Ignored | Ignored | Next enabled tab (wraps) |
| `ArrowUp` | Ignored | Ignored | Previous enabled tab (wraps) |
| `Home` / `End` | First / last enabled tab | First / last enabled tab | First / last enabled tab |
| `Enter` / `Space` | Activates focused tab | Activates focused tab | Activates focused tab |

With `activation: 'auto'` (the default), arrow keys and `Home`/`End` immediately select the focused tab. With `activation: 'manual'`, arrow keys move roving `tabindex` focus without changing selection until the user presses `Enter` or `Space` (or clicks).

## Vue-free helpers

All four underlying calculations are exported as pure functions with zero Vue or DOM imports, so you can tree-shake them into vanilla widgets or design-system primitives:

```ts
import { tabAria, tabIndicator, tabKeyboard, tabScrollTarget } from 'vue-rtl-kit'

// 1. Direction-aware keyboard resolution
tabKeyboard('ArrowLeft', { index: 0, count: 4, dir: 'rtl', disabled: [1] })
// → { index: 2, activate: true }

// 2. Logical indicator coordinates from getBoundingClientRect() boxes
tabIndicator(
  [{ left: 320, width: 80 }, { left: 220, width: 100 }],
  1,
  { dir: 'rtl', container: { left: 100, width: 300 } },
)
// → { insetInlineStart: 80, inlineSize: 100 }

// 3. Logical inline scroll offset with 16px breathing room
tabScrollTarget(
  [{ left: 20, width: 100 }],
  0,
  { dir: 'rtl', viewport: { left: 100, width: 300 }, scrollStart: 0, padding: 16 },
)
// → 96

// 4. Linked WAI-ARIA tab and tabpanel attributes
tabAria({ id: 'account', index: 0, selected: true })
```

See the [Tabs API reference](/api#tabs) for every option and TypeScript type.
