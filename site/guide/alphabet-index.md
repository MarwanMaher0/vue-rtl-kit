---
title: Alphabet indexes
description: Group Arabic and Latin contact names by initial and build a Vue jump bar with hijai or eastern abjadi ordering.
---

# Alphabet indexes

In a contact list, `أَحْمَد` and `إبراهيم` belong under `ا`, `Élodie` under `E`, and `١٢ لخدمات التوصيل` under `#`. The section heading is a navigation aid, not a new spelling: display each name as entered.

Use `alphabetLetters`, `getInitial`, and `groupByInitial` without Vue, or `useAlphabetIndex` for a reactive list. Import all four explicitly from `vue-rtl-kit`, including in Nuxt. See the [API reference](/api#alphabet-index) for signatures and types.

## Section order {#section-order}

`alphabetLetters(order?)` always returns all 28 Arabic letters, then Latin `A`–`Z`, then `#`. It does not depend on the data or on the sorting locale.

| `order` | Arabic letters |
| --- | --- |
| `'hijai'` (default) | `ابتثجحخدذرزسشصضطظعغفقكلمنهوي` |
| `'abjadi'` (eastern abjadi) | `ابجدهوزحطيكلمنسعفصقرشتثخذضظغ` |

`groupByInitial(items, options?)` returns only nonempty `{ letter, items }` sections in that order. Within each section it uses the same stable [locale-aware sorting](/api#locale-aware-sorting) as `sortByLocale`, on the original labels. Set `locale` to a BCP 47 tag (or a list in order of preference) for sorting within sections; it defaults to `'en'`. Use `key` to read the label from an object; strings can be passed directly. The input is not modified.

```ts
import { groupByInitial } from 'vue-rtl-kit'

const contacts = [
  { name: 'Élodie Samir' },
  { name: 'أحمد ١٠' },
  { name: '١٢ لخدمات التوصيل' },
  { name: 'أحمد ٢' },
]

const sections = groupByInitial(contacts, { locale: 'ar', key: contact => contact.name })
sections.map(({ letter }) => letter) // → ['ا', 'E', '#']
sections[0]?.items.map(({ name }) => name) // → ['أحمد ٢', 'أحمد ١٠']
```

## Choosing the initial {#initials}

`getInitial` normalizes Unicode so decomposed spellings and compatibility forms such as Arabic presentation forms work too. It ignores tashkeel, tatweel, and leading whitespace, then assigns these Arabic variants to their base letters:

| Initial in the label | Index letter |
| --- | --- |
| `آ` `أ` `إ` `ٱ` `ٲ` `ٳ` `ٵ` `ء` | `ا` |
| `ؤ` | `و` |
| `ئ` `ى` | `ي` |
| `ة` | `ه` |

Latin initials are reduced to uppercase `A`–`Z` where possible, so `É` goes under `E`. Empty text and entries starting with a digit (Western, Arabic-Indic, or Persian), a symbol, or an unsupported letter go under the final `#` rather than being skipped.

Leave `stripArticle` off (the default) for contact names and any index that should follow the written form. In a glossary, set `stripArticle: true` if you want to ignore a single leading `ال` or `ٱل` followed by an Arabic letter. It works with sun and moon letters alike. It does not recognize names or find roots, and changes only the section, not the displayed label or the collation key.

```ts
import { getInitial } from 'vue-rtl-kit'

getInitial('  أَحْمَد') // → 'ا'
getInitial('Élodie') // → 'E'
getInitial('۱۲ لخدمات التوصيل') // → '#'
getInitial('الشَّمْس') // → 'ا'
getInitial('الشَّمْس', { stripArticle: true }) // → 'ش'
getInitial('ٱلْقَمَر', { stripArticle: true }) // → 'ق'
```

## A jump bar for a contact list {#vue-example}

`useAlphabetIndex` accepts an array, a ref, or a getter. Its options are a regular object (which can be reactive). The computed `sections` contains only groups with entries; the computed `letters` contains every jump label, with `enabled: true` only if that section has entries. Keep empty letters visible but disable their buttons with the native `disabled` attribute. Use `<bdi>` around names so mixed-direction text keeps its own reading order inside the list.

`scrollTo(letter)` does nothing unless you pass a `sectionElement` callback that returns the target element.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useAlphabetIndex } from 'vue-rtl-kit'

const indexRoot = ref<HTMLElement | null>(null)
const contacts = ref([
  { id: 1, name: 'أَحْمَد Salem' },
  { id: 2, name: 'بدر' },
  { id: 3, name: 'Élodie سمير' },
  { id: 4, name: '١٢ لخدمات التوصيل' },
])
const { sections, letters, scrollTo } = useAlphabetIndex(contacts, {
  key: contact => contact.name,
  locale: 'ar',
  sectionElement: letter => indexRoot.value?.querySelector(`[data-section="${CSS.escape(letter)}"]`),
})
</script>

<template>
  <div ref="indexRoot" dir="rtl" lang="ar">
    <nav aria-label="التنقّل حسب الحرف">
      <button
        v-for="{ letter, enabled } in letters"
        :key="letter"
        type="button"
        :disabled="!enabled"
        :aria-label="letter === '#' ? '# — أسماء أخرى' : undefined"
        @click="scrollTo(letter)"
      >
        {{ letter }}
      </button>
    </nav>

    <section v-for="{ letter, items } in sections" :key="letter" :data-section="letter">
      <h2>{{ letter }}</h2>
      <ul>
        <li v-for="contact in items" :key="contact.id"><bdi>{{ contact.name }}</bdi></li>
      </ul>
    </section>
  </div>
</template>
```

In this example, the callback searches only this index's container. Vue can compute the index during server rendering: there is no DOM access in setup or on the server. In the browser, `scrollTo(letter)` calls the callback only when asked to jump, then uses native scrolling with `block: 'start'` and `inline: 'nearest'` as the defaults. It does not move keyboard focus.
