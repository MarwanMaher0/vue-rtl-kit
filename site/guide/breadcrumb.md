# Breadcrumbs

A breadcrumb trail is a row of labels joined by neutral separators, and in RTL three things go wrong at once. The chevron still points right, so the trail reads backwards. The separator sits between an Arabic label and an English one, or next to an English label with brackets such as `Account (2)`, so the Unicode Bidirectional Algorithm resolves those characters against the paragraph instead of against their neighbours. And a long trail is cut with `slice()`, which hides the current page and can split a label in the middle of a grapheme cluster.

`BreadcrumbNav` and `useBreadcrumbs` handle all three: separators point toward the inline end, every label is isolated, and the middle of a long trail collapses behind a button while the current page stays visible.

## Add a trail

Import `BreadcrumbNav` locally; it is not registered by `createRtl()`. Pass the trail in logical order: the first item is the home page and the last item is the current page. Give each crumb an `href` except the current one.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { BreadcrumbNav } from 'vue-rtl-kit'

const trail = ref([
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'Gaming', href: '/products/laptops/gaming' },
  { label: 'X15' },
])
</script>

<template>
  <BreadcrumbNav :items="trail" dir="rtl" max-visible="4" />
</template>
```

The component renders a `<nav>` landmark with an `<ol>`. With five items and the default `maxVisible` of `4`, the trail shows `Home … Gaming X15`: the first crumb, a button that reveals the two hidden crumbs, and the last two crumbs. The button is a real `<button>` with `aria-expanded` and a label such as `Show 2 hidden items`; pressing it again collapses the trail. `maxVisible` counts the button.

Direction resolves from the `dir` prop, then the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`. It is never inferred from the labels, so pass `dir="rtl"` for a trail that is not inside an RTL scope. Changing `dir` at runtime flips the separators in place; the labels stay in logical order and are never reversed, so assistive technology reads them from the home page to the current page in both directions.

## Separators and labels

| `separator` | LTR | RTL |
| --- | --- | --- |
| `chevron` (default) | `›` | `‹` |
| `arrow` | `→` | `←` |
| `slash` | `/` | `/` |
| `dot` | `•` | `•` |

Chevrons and arrows point toward the inline end: right in LTR, left in RTL. Slashes and dots do not change. Each separator is an `aria-hidden` span, so screen readers skip it, and a mirrored separator is wrapped in an LTR isolate (`dir="ltr"` with `unicode-bidi: isolate`) because `‹` is paired punctuation that the bidi algorithm would otherwise mirror back inside RTL text.

Every label passes through `breadcrumbLabel`: embedded bidi control characters are stripped, the label is cut to `maxChars` grapheme clusters (default `32`) with an ellipsis, and it is wrapped in `FSI … PDI`. The isolate follows the first strong character of the label, so `Account (2)` keeps its brackets in place between Arabic crumbs, an Arabic label keeps its ellipsis at its logical end inside an English trail, and a letter is never cut away from its marks. Set `max-chars` to change the limit.

The `#item` slot replaces the link or text of a crumb, and the `#separator` slot replaces the separator glyph. Slots replace content only: the component keeps the list item, `aria-current="page"` on the current crumb, the `aria-hidden` separator wrapper, and the reveal button.

```vue
<BreadcrumbNav :items="trail" dir="rtl">
  <template #item="{ item, current, label }">
    <router-link v-if="item.href && !current" :to="item.href">{{ label }}</router-link>
    <span v-else>{{ label }}</span>
  </template>
  <template #separator="{ char, mirrored }">
    <span :data-mirrored="mirrored">{{ char }}</span>
  </template>
</BreadcrumbNav>
```

Put text or decorative icons in the slots, not buttons. The current crumb has no link, so its slot content should not be a link either.

## Translating the reveal button

The reveal button's accessible name is English by default (`Show 3 hidden items`, `Hide 3 items`). Pass `toggle-label` to translate it: a string is used as is, and a function receives the hidden count and whether the items are shown.

```vue
<BreadcrumbNav :items="trail" dir="rtl" toggle-label="إظهار العناصر المخفية" />
<BreadcrumbNav :items="trail" dir="rtl" :toggle-label="(count, expanded) => (expanded ? 'إخفاء العناصر' : `إظهار ${count} من العناصر المخفية`)" />
```

With `useBreadcrumbs` you own the markup, so set `aria-label` on your own button from `hiddenCount` and `isExpanded`.

## Structured data

Set `json-ld` and pass the absolute `base-url` of your site to render a `<script type="application/ld+json">` with a schema.org `BreadcrumbList`. Positions are 1-based and follow logical order, which is what search engines expect for RTL pages too. `name` is the full label, never truncated, and `item` is an absolute URL: an `href` with a scheme is kept, a relative one is resolved against `base-url` the way the browser resolves links, and a crumb without an `href` (the current page) has no `item`.

```vue
<BreadcrumbNav :items="trail" dir="rtl" json-ld base-url="https://example.com/docs/" />
```

The JSON is escaped for a script element: `<`, `>`, `&`, U+2028 and U+2029 become `\uXXXX` escapes, so a label can never close the element. The component sets it with `innerHTML` on a `<script>` of type `application/ld+json`, which browsers never execute; it uses no `v-html`.

## Render your own markup

Use `useBreadcrumbs` when you need to own the markup. It returns `visible` and `hidden` items, `hiddenAt` (the position in `visible` where the hidden items and the button belong), `hiddenCount`, `separator`, `toggleLabel`, `expand`, `collapse`, `isExpanded`, `label`, `schema` and `aria` (`navProps` for the `<nav>` and `itemProps(isCurrent)` for a crumb).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useBreadcrumbs } from 'vue-rtl-kit'

const trail = ref([
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'Gaming', href: '/products/laptops/gaming' },
  { label: 'X15' },
])
const container = ref<HTMLElement | null>(null)
const { visible, hiddenAt, hiddenCount, separator, toggleLabel, expand, collapse, isExpanded, label, aria } = useBreadcrumbs({
  items: trail,
  dir: 'rtl',
  container,
})
</script>

<template>
  <nav ref="container" v-bind="aria.navProps" dir="rtl">
    <ol>
      <template v-for="(item, position) in visible" :key="item.label">
        <li v-if="position === hiddenAt && hiddenCount">
          <button type="button" data-crumb-toggle :aria-expanded="isExpanded" :aria-label="toggleLabel" @click="isExpanded ? collapse() : expand()">…</button>
        </li>
        <li data-crumb :aria-current="position === visible.length - 1 ? 'page' : undefined">
          <span v-if="position" data-crumb-separator aria-hidden="true">{{ separator.char }}</span>
          <a v-if="item.href" :href="item.href">{{ label(item) }}</a>
          <span v-else>{{ label(item) }}</span>
        </li>
      </template>
    </ol>
  </nav>
</template>
```

A new trail or a new `maxVisible` collapses the trail again. `expand()` does nothing while the whole trail is already visible.

## Fit the trail to its container

Pass a `container` to collapse the trail further when the crumbs do not fit. The composable observes the element with a `ResizeObserver`, measures the crumbs rendered inside it through the `data-crumb`, `data-crumb-separator` and `data-crumb-toggle` attributes, and feeds the widths to `fitBreadcrumbs`. Crumbs that are not rendered are estimated at the width of the widest crumb measured so far, so the result never overflows and never oscillates. Nothing is measured on the server or when the element has no width, and the observer is disconnected on unmount.

```ts
import { fitBreadcrumbs } from 'vue-rtl-kit'

fitBreadcrumbs([40, 300, 40, 60], { available: 450, separatorWidth: 8, ellipsisWidth: 20 })
// => 1: the first and last crumb, the gap and one middle crumb fit
```

`fitBreadcrumbs(widths, { available, separatorWidth, ellipsisWidth })` returns how many middle items fit between the first and last crumb. When the whole trail fits, the result is `widths.length - 2`; otherwise middle items are counted widest first, so the answer holds whichever items are kept.

## Build a trail outside Vue

```ts
import { breadcrumbAria, breadcrumbLabel, breadcrumbSchema, breadcrumbSeparator, collapseBreadcrumbs, schemaToJsonLd } from 'vue-rtl-kit'

collapseBreadcrumbs(['Home', 'Products', 'Laptops', 'Gaming', 'X15'])
// => { visible: ['Home', 'Gaming', 'X15'], hidden: ['Products', 'Laptops'], collapsed: true }

breadcrumbSeparator('chevron', 'rtl') // => { char: '‹', mirrored: true }
breadcrumbLabel('Account (2)', { maxChars: 9 }) // => '\u2068Account …\u2069'
breadcrumbAria() // => { navProps: { 'aria-label': 'Breadcrumb' }, itemProps: [Function] }
schemaToJsonLd(breadcrumbSchema([{ label: 'Home', href: '/' }], { baseUrl: 'https://example.com' }))
// => '{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://example.com/"}]}'
```

`collapseBreadcrumbs(items, { maxVisible = 4, keepFirst = 1, keepLast = 2 })` always keeps the last item: `keepLast` is at least `1`, and when the limits do not fit together `keepFirst` shrinks first. Limits are truncated to integers and fall back to their defaults when they are not finite. A trail that fits `maxVisible` is returned whole with an empty `hidden`.

The helpers, composable and component are safe to render on the server. See the [breadcrumbs API](/api#breadcrumbs) for options, return values and slot props.
