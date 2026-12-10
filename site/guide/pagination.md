# RTL pagination

In an Arabic results list, the next page is visually to the left, but page numbers still increase in the data. Keep the buttons in ascending logical order and let `dir` position them. Reversing the array would also reverse the order in which assistive technology reads it.

## Add a pagination control

Import `PaginationNav` locally, or use the global component registered by `createRtl()` unless `registerGlobals` is `false`. Bind `v-model:page` to your current page, and pass the number of pages, not the number of results. No plugin is required for a local import. If you omit `page`, the component manages its own selection starting at page `1`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { PaginationNav } from 'vue-rtl-kit'

const page = ref(3)
const pageCount = ref(10)
</script>

<template>
  <PaginationNav
    v-model:page="page"
    :page-count="pageCount"
    locale="ar-EG"
    aria-label="صفحات نتائج البحث"
  >
    <template #next="{ label }">{{ label }}</template>
  </PaginationNav>
</template>
```

Use `page` to render or fetch the matching results. The component uses buttons to change your state; it does not fetch data or update the URL. The `item`, `prev`, and `next` slots customize content without replacing the control's buttons, labels, or keyboard behavior. Put text or decorative icons in the slots, not links or other buttons.

Without `locale`, the control uses the nearest `<RtlProvider>` or `createRtl()` locale, then English. Direction resolves independently: explicit `dir` wins, then the nearest RTL kit scope's direction, then [`directionOfLocale`](/guide/text-helpers) for the resolved locale. Inside an LTR scope, use `dir="rtl"` if this control must be RTL even when the surrounding UI is not.

## Keyboard navigation and focus

- **Tab** enters on the current page button, the only tab stop in the control. The current button has `aria-current="page"`.
- **Left/Right** move one page: Right moves forward in LTR, Left moves forward in RTL.
- **Home/End** go to the first/last page. Navigation stops at the ends; it does not wrap.
- If focus is in the control when the page changes, it follows the new current button after rendering. A page change from outside the control doesn't pull focus away from another element.

## Render your own buttons

Use `usePagination` if you need to own the markup. Pass a writable `ref` or computed setter as `page`; the navigation methods update it. To keep state in a parent or router, pass a getter for `page` and an `onPageChange` callback that commits the new value. The UI will follow that external value.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { usePagination } from 'vue-rtl-kit'

const model = ref(3)
const pageCount = ref(10)
const { items, page, dir, locale, navRef, onKeydown, tabIndex, goTo, ariaLabel } = usePagination({
  page: model, pageCount, locale: 'ar-EG-u-nu-arab',
})
const digits = new Intl.NumberFormat(locale.value, { useGrouping: false })
</script>

<template>
  <nav ref="navRef" :dir="dir" :lang="locale" aria-label="صفحات نتائج البحث" @keydown="onKeydown">
    <template v-for="item in items" :key="item.key">
      <button
        v-if="item.type === 'page'"
        type="button"
        :data-page="item.page"
        :tabindex="tabIndex(item)"
        :aria-current="item.page === page ? 'page' : undefined"
        :aria-label="ariaLabel(item)"
        @click="goTo(item.page)"
      >
        {{ digits.format(item.page) }}
      </button>
      <span v-else aria-hidden="true">…</span>
    </template>
  </nav>
</template>
```

Keep `data-page` numeric (`3`, not `٣`): the composable uses it to find the button to focus. Bind `navRef` and `@keydown` to the same container. If you add previous and next buttons, take them out of the tab order with `tabindex="-1"` to keep a single stop, and bind their disabled states to `!canPrev` and `!canNext`.

## Build a range or format a label outside Vue

```ts
import { pageLabel, paginationRange } from 'vue-rtl-kit'

paginationRange({ page: 8, pageCount: 20 })
// Page numbers and gaps: 1, …, 7, 8, 9, …, 20

pageLabel(3, { kind: 'of', total: 10 }) // 'Page 3 of 10'
pageLabel(3, { locale: 'ar-MA' }) // 'الصفحة ٣'
pageLabel(3, { locale: 'ar-MA-u-nu-latn' }) // 'الصفحة 3'
pageLabel(3, { locale: 'en-u-nu-arab' }) // 'Page ٣'
```

With the defaults, the range has seven items when there are at least seven pages. `siblings` controls the number of nearby pages on either side of the current page; `boundaries` controls how many pages to keep at each end. As you move toward an end, the window shifts without changing the number of items. An ellipsis represents omitted pages and isn't a button. Use `item.key` rather than the array index as the render key.

The helpers, composable, and component are safe to render on the server. See the [pagination API](/api#pagination) for options, return values, and slot props.
