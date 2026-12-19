# Combobox (autocomplete) in Arabic

An autocomplete input written for English breaks in Arabic twice over. `label.includes(query)` never matches `أَحْمَد` when the user types `احمد`, `فَاطِمَة` when they type `فاطمه`, or `١٢٣` when they type `123`. And a keyboard handler that grabs every arrow key steals ArrowLeft and ArrowRight — inside a text input those two keys move the caret, in RTL exactly as in LTR, so the user can no longer edit the query.

`vue-rtl-kit` ships a combobox built on the same folding as the [search helpers](/guide/fuzzy): four Vue-free helpers (`comboboxFilter`, `comboboxKeyboard`, `comboboxAria`, `comboboxAnnounce`), the SSR-safe `useCombobox` composable, and the ready-made `ComboBox` component.

## Quick start

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ComboBox } from 'vue-rtl-kit'

const cities = ['أَحْمَد آباد', 'الإسكندرية', 'خالد سيتي', 'فَاطِمَة بور']
const city = ref<string | null>(null)
</script>

<template>
  <ComboBox
    v-model="city"
    :items="cities"
    dir="rtl"
    label="المدينة"
    placeholder="اكتب اسم المدينة"
  >
    <template #option="{ label, active }">
      <strong :data-active="active">{{ label }}</strong>
    </template>
  </ComboBox>
</template>
```

Typing filters the list with Arabic folding, ArrowDown/ArrowUp move through the options, Enter commits the active one, and the chosen label is written back into the input. `v-model` receives the original item, and a `select` event carries `(item, index)` with the index in the source array. The `#option` slot receives `{ item, index, label, active, selected }`. The popup is positioned with logical properties (`inset-inline-start`, `inset-block-start`), so it opens on the correct side in both directions, and option content renders as text — never `v-html`.

## Filtering without Vue

`comboboxFilter(items, query, options)` returns `{ item, index }` pairs in source order. Both sides are folded with `foldSearchText` first, so harakat, tatweel, alef and hamza variants, ta marbuta, alef maqsura, Persian letters and Arabic-Indic / Persian digits never block a match.

```ts
import { comboboxFilter } from 'vue-rtl-kit'

comboboxFilter(['أَحْمَد', 'خالد', 'فَاطِمَة'], 'احمد') // → [{ item: 'أَحْمَد', index: 0 }]
comboboxFilter(['١٢٣ شارع', '٤٥٦ طريق'], '123', { mode: 'prefix' }) // → [{ item: '١٢٣ شارع', index: 0 }]
comboboxFilter(['محمود', 'خالد', 'محمد'], 'محمود', { mode: 'fuzzy' }) // → [{ item: 'محمود', index: 0 }, { item: 'محمد', index: 2 }]
comboboxFilter(['أحمد', 'خالد'], '') // → [{ item: 'أحمد', index: 0 }, { item: 'خالد', index: 1 }]
comboboxFilter(['أحمد', 'خالد'], '\u064B\u064C\u064D') // → [{ item: 'أحمد', index: 0 }, { item: 'خالد', index: 1 }]
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `getLabel` | `(item, index) => string \| null \| undefined` | the item itself, else its `label`, `name` or `text` string property | Read the searchable text of an item. |
| `mode` | `'contains' \| 'prefix' \| 'fuzzy'` | `'contains'` | Folded substring, folded prefix, or typo-tolerant ranking through `fuzzyMatch` (threshold `0.6`, minimum folded query length `2`), re-sorted into source order. |
| `limit` | `number` | `50` | Maximum number of results; below `1` returns `[]`. |

An empty query — or one that folds away to nothing, such as the diacritics-only `ًٌٍ` — lists every item up to `limit`. `null` and `undefined` items are skipped, and the function never throws.

## Keyboard

`comboboxKeyboard(key, state)` is a pure state machine: it reads `{ open, active, count, disabled, autoSelect, composing }` and returns the `{ open, active, commit, close }` to apply. Unhandled keys return the input state unchanged, so you decide whether to `preventDefault()`. Pass `'Alt+ArrowDown'` for the Alt combination.

```ts
import { comboboxKeyboard } from 'vue-rtl-kit'

comboboxKeyboard('ArrowDown', { open: false, active: null, count: 3 }) // → { open: true, active: null, commit: false, close: false }
comboboxKeyboard('ArrowDown', { open: true, active: 2, count: 3 }) // → { open: true, active: 0, commit: false, close: false }
comboboxKeyboard('ArrowLeft', { open: true, active: 1, count: 3 }) // → { open: true, active: 1, commit: false, close: false }
comboboxKeyboard('Enter', { open: true, active: 1, count: 3 }) // → { open: false, active: 1, commit: true, close: true }
comboboxKeyboard('Escape', { open: true, active: 1, count: 3 }) // → { open: false, active: 1, commit: false, close: true }
```

| Key | Behavior |
| --- | --- |
| `ArrowDown` | Opens the popup, or moves to the next enabled option with wrap-around. |
| `ArrowUp` | Opens the popup, or moves to the previous enabled option with wrap-around. |
| `Alt+ArrowDown` | Opens the popup without moving. |
| `Home` / `End` | First / last enabled option, only while open. |
| `Enter` | Commits (`commit: true`, `close: true`) only while open with an active, enabled option; otherwise left to the form. |
| `Escape` | Closes first keeping `active`, then clears `active` on the next press. With nothing open and nothing active it is not handled. |
| `ArrowLeft` / `ArrowRight` | Never intercepted in any direction: they move the caret, in RTL as in LTR. |
| IME composition | `composing: true` handles nothing. |

`disabled` indexes are skipped by every move; a list with no enabled options keeps `active` as it is, and an `active` index outside `0..count - 1` (items changed while open) is treated as unset. With `autoSelect: true`, opening with ArrowDown or Alt+ArrowDown activates the first enabled option and ArrowUp the last.

## ARIA bindings

`comboboxAria({ id, open, active, label, multiple })` returns the ARIA 1.2 combobox pattern as three groups. Focus stays on the input; the active option is announced through `aria-activedescendant`, never through DOM focus.

```ts
import { comboboxAria } from 'vue-rtl-kit'

const { inputProps, listboxProps, optionProps } = comboboxAria({ id: 'city', open: true, active: 0, label: 'المدينة' })
inputProps['aria-controls'] // → 'city-listbox'
inputProps['aria-activedescendant'] // → 'city-option-0'
listboxProps.role // → 'listbox'
optionProps(0, true).id // → 'city-option-0'
optionProps(1, false, true)['aria-disabled'] // → 'true'
```

The input carries `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` and `aria-activedescendant` only while open with an active option. The listbox carries the matching `id` and `role="listbox"`, plus `aria-multiselectable="true"` when `multiple`. `optionProps(index, selected, disabled)` returns the option `id`, `role="option"`, `aria-selected`, and `aria-disabled="true"` when disabled. A `label` becomes `aria-label` on both the input and the listbox.

## Announcements

`comboboxAnnounce(count, locale)` writes the live-region text with the grammatical Arabic count through `formatCount`: the singular for 1, the dual for 2, `{n} نتائج` for 3–10 and `{n} نتيجة` for 11+, with Arabic-Indic digits (unless the locale tag names another numbering system) and a Unicode isolate around the number. Zero announces `لا توجد نتائج` (`No results` for other locales), so an empty list is not silent; negative and non-finite counts return `''` — an empty live region announces nothing.

```ts
import { comboboxAnnounce } from 'vue-rtl-kit'

comboboxAnnounce(1, 'ar') // → 'نتيجة واحدة'
comboboxAnnounce(2, 'ar') // → 'نتيجتان'
comboboxAnnounce(11, 'ar') // → '\u2068١١\u2069 نتيجة'
comboboxAnnounce(0, 'ar') // → 'لا توجد نتائج'
comboboxAnnounce(1, 'en') // → '\u20681\u2069 result'
```

## Custom markup with useCombobox

Bind the composable to your own input and listbox when you need full control of the markup:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useCombobox } from 'vue-rtl-kit'

const users = ['أَحْمَد', 'إبراهيم', 'خالد', 'فَاطِمَة']
const query = ref('')
const picked = ref<string | null>(null)

const { filtered, open, inputProps, listboxProps, optionProps, announcement } = useCombobox({
  items: users,
  query,
  value: picked,
  dir: 'rtl',
  onSelect: (item) => {
    picked.value = item
    query.value = item
  },
})
</script>

<template>
  <div dir="rtl">
    <input v-bind="inputProps" aria-label="المستخدمون">
    <div v-if="open" v-bind="listboxProps">
      <div v-for="(entry, index) in filtered" :key="entry.index" v-bind="optionProps(index)">
        {{ entry.item }}
      </div>
    </div>
    <span role="status" aria-live="polite">{{ announcement }}</span>
  </div>
</template>
```

`filtered` follows `items`, `query` and `mode` reactively. Typing opens the popup and resets the active option; a writable `query` ref is updated on input, while a getter is read-only. The active option scrolls into view with `scrollIntoView({ block: 'nearest' })` after each DOM update, client-side only. When the items change while an option is active, the highlight follows the same item to its new position and clears if that item is gone; it never moves silently to another item. Blur, `Tab` and a pointer press outside the input and the listbox close the popup, while clicking an option does not (its `mousedown` is prevented, so focus stays in the input). IME input is applied on `compositionend`, and `keyCode` 229 counts as composing. `announcement` is `comboboxAnnounce` in the `locale` option, else the nearest `<RtlProvider>` / `createRtl()` locale, while the popup is open; ids are numbered per app, so server renders produce the same ids. All listeners are bound through the returned props, so unmount removes them, and nothing touches the DOM on the server.

## Edge cases

- **Items change while open:** the filtered list recomputes, and an active index past the new end resets to `null` instead of pointing at the wrong option.
- **Diacritics-only query:** `ًٌٍ` folds to nothing and lists everything, exactly like an empty query, in every mode.
- **Counts 0, 1, 2, 11:** the announcement is `''`, `نتيجة واحدة`, `نتيجتان` and `'\u2068١١\u2069 نتيجة'` — never a bare `{n} نتائج` for every count.
- **Caret editing in RTL:** ArrowLeft and ArrowRight always reach the input, so the user can fix a typo without closing the popup or losing the active option.

See the [combobox API](/api#combobox) for full TypeScript signatures.