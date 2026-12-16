# Fuzzy matching for Arabic search boxes

Search boxes and name lookups fail on the typos Arabic users actually make. `search.ts` folds text and answers exact folded substring questions, which is enough while the user types the right letters; one wrong character and the row is gone. Plain edit distance is not the answer either, because it charges a full substitution for differences Arabic readers do not consider differences at all: alef forms, hamza seats, yeh against alef maqsura, ta marbuta against heh, dropped harakat, tatweel and Arabic-Indic digits.

`vue-rtl-kit` ships four pure, Vue-free helpers (`arabicDistance`, `fuzzyScore`, `fuzzyMatch`, `suggestClosest`) and the SSR-safe `useFuzzyMatch` composable. They import nothing from the rest of the library, need no DOM and no network, and add no dependency.

```ts
import { arabicDistance, fuzzyMatch, fuzzyScore, suggestClosest } from 'vue-rtl-kit'

arabicDistance('محمد', 'محمود') // → 1
arabicDistance('احمد', 'أحمد') // → 0.2
fuzzyScore('محمد', 'مُحَمَّدٌ') // → 1
fuzzyMatch('محمود', ['محمد', 'خالد']) // → [{ item: 'محمد', score: 0.8, index: 0, ranges: [{ start: 0, end: 4 }] }]
suggestClosest('محمود', ['خالد', 'محمد']) // → 'محمد'
```

## The weighted distance {#distance}

`arabicDistance(a, b, { maxDistance?, costs? })` is a weighted Damerau-Levenshtein distance over code points.

| Edit | Cost |
| --- | --- |
| Substitution inside a confusable group | `0.2` |
| Inserting, deleting or substituting a diacritic or tatweel | `0` |
| Swapping two adjacent code points | `1` |
| Any other insertion, deletion or substitution | `1` |

The confusable groups are the alef forms `آ` `أ` `إ` `ا` (U+0622, U+0623, U+0625, U+0627), yeh against alef maqsura (`ي` U+064A and `ى` U+0649), and ta marbuta against heh (`ة` U+0629 and `ه` U+0647). Both strings are compared after `NFKC` and Latin case folding, so `Hello` and `hello` are the same text and presentation forms such as `ﻻ` become plain letters.

```ts
import { arabicDistance } from 'vue-rtl-kit'

arabicDistance('محمد', 'محمد') // → 0
arabicDistance('مُحَمَّدٌ', 'محمد') // → 0 (harakat are free)
arabicDistance('عـبـدالله', 'عبدالله') // → 0 (tatweel is free)
arabicDistance('فاطمة', 'فاطمه') // → 0.2
arabicDistance('سلمى', 'سلما') // → 1 (not a confusable pair)
arabicDistance('احمد', 'احدم') // → 1 (one adjacent swap)
arabicDistance('محمد', 'محمود', { maxDistance: 0.5 }) // → Infinity
```

With `maxDistance`, the computation stops as soon as a row of the matrix proves the distance is larger, and returns `Infinity` instead of the exact value; a distance within the bound is always exact. `costs` overrides any of `insert`, `delete`, `substitute`, `swap`, `confusable` and `ignorable`. Non-string input is read as an empty string, and the function never throws.

Orthography variants that are not in a group — hamza seats such as `ؤ`, Arabic-Indic digits, Persian letters — are **not** unified by `arabicDistance`. The scoring helpers below fold first, so they treat those as equal.

## Scoring {#scoring}

`fuzzyScore(query, text)` returns a relevance in `0..1`. Both sides are folded first with the same rules as `foldSearchText`, so harakat, tatweel, bidi controls, alef and hamza variants, ta marbuta, alef maqsura and Arabic-Indic or Persian digits never cost anything. What is left is the distance against the best candidate — the whole text or any single word of it — normalised by the longer side, scaled by how much of the text the query covers, and then lifted by two bonuses:

| Part | Value |
| --- | --- |
| Similarity | `1 - distance / max(length(query), length(candidate))` |
| Coverage | `length(query) / max(length(query), length(text))`, blended at `0.25` |
| Prefix bonus | `+0.15` when the text starts with the query |
| Word-start bonus | `+0.10` when any word of the text starts with the query |

The total is clamped to `0..1`. An empty query, an empty text or non-string input returns `0`, and the function never throws.

```ts
import { fuzzyScore } from 'vue-rtl-kit'

fuzzyScore('محمد', 'محمد') // → 1
fuzzyScore('محمد', 'مُحَمَّدٌ') // → 1
fuzzyScore('123', '١٢٣') // → 1
fuzzyScore('محمود', 'محمد') // → 0.8
fuzzyScore('محمد', 'محمد علي') // → 1
fuzzyScore('محمد', 'علي محمد') // → 0.975
fuzzyScore('خالد', 'محمد') // → 0.25
fuzzyScore('', 'محمد') // → 0
```

## Ranking a list {#match}

`fuzzyMatch(query, items, { getText?, threshold = 0.6, limit = 10, minLength = 2 })` returns `[{ item, score, index, ranges }]` sorted by `score` descending and then by original order, cut to `limit`. `index` is the position of the item in the array you passed, and `ranges` are highlight ranges in UTF-16 offsets of the item's original text, so wrapping `text.slice(start, end)` in `<mark>` never splits a letter from its harakat.

```ts
import { fuzzyMatch } from 'vue-rtl-kit'

fuzzyMatch('محمد', ['مرحبا مُحَمَّدٌ!'])[0].ranges // → [{ start: 6, end: 15 }]

fuzzyMatch('محمد', [{ name: 'محمد علي' }, { name: 'خالد' }], {
  getText: person => person.name,
  threshold: 0.7,
}) // → [{ item: { name: 'محمد علي' }, score: 1, index: 0, ranges: [{ start: 0, end: 4 }] }]
```

| Option | Default | Description |
| --- | --- | --- |
| `getText` | item itself, then `text`, `name`, `label` | Read the searchable text of an item. |
| `threshold` | `0.6` | Lowest score an item needs to be returned. |
| `limit` | `10` | Maximum number of results. |
| `minLength` | `2` | Shortest folded query that is scored at all. |

An empty query, a query shorter than `minLength`, a non-array `items` or a `limit` below `1` returns `[]`. Queries longer than 64 characters are truncated to their first 64 code points. `null` and `undefined` items are skipped, an item whose text cannot be read as a string is skipped, and the function never throws.

## Did you mean {#suggest}

`suggestClosest(word, dictionary, { maxDistance = 2 })` returns the closest entry of any iterable of strings, or `null` when nothing is close enough. Both sides are folded first, so a word typed without harakat, with a bare alef or with Arabic-Indic digits still matches the stored spelling. Ties keep the first candidate in dictionary order.

```ts
import { suggestClosest } from 'vue-rtl-kit'

suggestClosest('محمود', ['خالد', 'محمد']) // → 'محمد'
suggestClosest('ابراهيم', ['إبراهيم']) // → 'إبراهيم'
suggestClosest('xyz', ['محمد']) // → null
suggestClosest('محمد', ['خالد'], { maxDistance: 1 }) // → null
```

## Reactive matching in Vue {#vue}

`useFuzzyMatch(items, query, options?)` accepts a plain value, a ref or a getter for all three arguments and returns a read-only computed ref of the same `[{ item, score, index, ranges }]` list. It holds only a computed ref — no watchers, no lifecycle hooks, no DOM access — so SSR and client hydration match.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useFuzzyMatch } from 'vue-rtl-kit'

const query = ref('')
const people = ref([{ name: 'محمد علي' }, { name: 'خالد العتيبي' }])
const matches = useFuzzyMatch(people, query, { getText: person => person.name })
</script>

<template>
  <ul dir="rtl" lang="ar">
    <li v-for="match in matches" :key="match.index">
      {{ match.item.name }} ({{ match.score.toFixed(2) }})
    </li>
  </ul>
</template>
```

## Limits {#limits}

This is character-level typo tolerance, not a morphological analyser: there is no stemming, no root extraction and no phonetic matching, so `كتاب` and `كتب` stay one edit apart. Distances are computed over code points after `NFKC`; combining marks and tatweel are free, everything else costs what the table says. Scoring folds both sides first, which is why variants that `arabicDistance` charges `1` for (a hamza seat, an Arabic-Indic digit) cost nothing in `fuzzyScore`, `fuzzyMatch` and `suggestClosest`.

See the [fuzzy matching API](/api#fuzzy) for full signatures and types.
