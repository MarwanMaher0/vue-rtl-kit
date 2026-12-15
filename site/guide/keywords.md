# Keywords for Arabic content

Apps that tag, index or summarize Arabic text need more than character folding: they need word tokens with offsets into the original string, a stopword list, a cheap stem that groups `المعلم` / `المعلمون` / `المعلمين`, and a ranked keyword list. Naive `text.split(' ')` breaks on attached clitics, tashkeel, tatweel and Arabic punctuation, and treats every spelling variant as a different term.

`vue-rtl-kit` ships four pure, Vue-free helpers (`tokenizeArabic`, `lightStem`, `stopwordsFor`, `extractKeywords`) and the SSR-safe `useKeywords` composable. They import only `foldSearchText` and `stripBidiControls`, need no DOM and no network, and add no dependency.

```ts
import { extractKeywords, lightStem, stopwordsFor, tokenizeArabic } from 'vue-rtl-kit'

tokenizeArabic('الْكِتَابُ، كِتَابٌ').length // → 2
lightStem('وَالْمُعَلِّمُونَ') // → 'معلم'
lightStem('الْمُعَلِّمِينَ') // → 'معلم'
lightStem('كتاباتهم') // → 'كتاب'
lightStem('Hello') // → 'hello'
stopwordsFor('ar').size // → 120
extractKeywords('الكتاب كتاب الكتاب', { limit: 1 })[0].term // → 'الكتاب'
extractKeywords('الكتاب كتاب الكتاب', { limit: 1 })[0].count // → 3
```

## Tokenization rules {#tokenization}

`tokenizeArabic(text, { keepNumbers?, minLength?, includeLatin? })` returns `{ text, folded, start, end }` tokens whose `start` / `end` are UTF-16 offsets into the **original** input, so `text.slice(start, end)` always reproduces the surface (after stripping bidi controls and tatweel).

| Case | Rule |
| --- | --- |
| Segmenter | Uses `Intl.Segmenter` word granularity when available, with a script-run regex fallback. |
| Bidi and tatweel | Bidi controls and tatweel (`ـ`, `U+0640`) are removed from `text`, but the offsets still span them. |
| Harakat | Tashkeel stays inside the surface `text`; `folded` is `foldSearchText(text)` with the marks removed. |
| Arabic punctuation | The Arabic comma (`،`, `U+060C`), semicolon (`؛`, `U+061B`) and question mark (`؟`, `U+061F`) separate words even without spaces. |
| Numbers | Digit-only tokens are dropped unless `keepNumbers: true`; Arabic-Indic and Persian digits fold to ASCII. |
| Latin | Latin words inside Arabic are kept unless `includeLatin: false`. A segment mixing Arabic with Latin or digits is split into script-homogeneous tokens. |
| Length | Tokens shorter than `minLength` (default `2`) folded characters are dropped. |

`tokenizeArabic` returns `[]` for `null`, `undefined`, empty or non-string input and never throws.

## Light stemming {#stemming}

`lightStem(word, { level? })` works on the folded form and strips clitics from one frozen table written with code points. It removes **at most one prefix** and **up to two suffixes**, and never leaves fewer than three letters. Latin words are returned lowercased and unchanged; `level: 'none'` only folds.

| Prefixes (longest first) | Suffixes (longest first) |
| --- | --- |
| `وال`، `بال`، `كال`، `فال`، `ال`، `لل`، `و` | `ية`، `هم`، `هن`، `كم`، `نا`، `ان`، `ين`، `ون`، `ات`، `ه`، `ي` |

Because ta marbuta (`ة`) and alef maqsura (`ى`) are already folded to `ه` and `ي`, the suffix table covers them without separate entries. A singular with alef-lam and its regular plurals therefore share one stem:

```ts
import { lightStem } from 'vue-rtl-kit'

lightStem('المعلم') // → 'معلم'
lightStem('المعلمون') // → 'معلم'
lightStem('المعلمين') // → 'معلم'
lightStem('مدرسة') // → 'مدرس'
lightStem('ولد') // → 'ولد' (stripping و would leave fewer than 3 letters)
```

This is a heuristic, not a root extractor: it never unify broken plurals (`كتاب` / `كتب`), and it can over-strip a word whose initial `و` or final `ه` is part of the root.

## Stopwords {#stopwords}

`stopwordsFor(locale)` returns a frozen, immutable `ReadonlySet<string>` — `add`, `delete` and `clear` throw. `'ar'` (and any `ar-*` tag) yields at least 120 folded particles, pronouns, prepositions, conjunctions and question words; `'en'` yields a folded English list; any other locale yields an empty set. Every entry is already folded, so it matches the `folded` field of a token.

```ts
import { stopwordsFor } from 'vue-rtl-kit'

stopwordsFor('ar').has('في') // → true
stopwordsFor('ar-EG') === stopwordsFor('ar') // → true
stopwordsFor('xx').size // → 0
```

## Ranking and scoring {#ranking}

`extractKeywords(text, { limit?, minCount?, locale?, stopwords?, ngrams? })` tokenizes the text, removes stopwords (the built-in list for `locale`, or a custom folded `stopwords` iterable), and groups the survivors by their light stem. Each group reports:

| Field | Meaning |
| --- | --- |
| `term` | The most frequent surface form of the group (ties break by first occurrence). |
| `stem` | The shared light stem (bigrams join two stems with a space). |
| `count` | Number of occurrences. |
| `score` | `count * (1 + 1 / (1 + firstTokenIndex))`, rounded to four decimals. |
| `positions` | The start offset of every occurrence, ascending. |

The early-occurrence boost means a frequent term seen near the start outranks an equally frequent term seen later. Results sort by `score` descending, then first position ascending, then a locale-aware comparison of the terms. `limit` (default `10`) caps the list and `minCount` (default `1`) drops rare groups.

```ts
import { extractKeywords } from 'vue-rtl-kit'

extractKeywords('قلم قلم كتاب كتاب', { limit: 2 }).map(k => k.term) // → ['قلم', 'كتاب']
extractKeywords('الكتاب كتاب', { stopwords: ['الكتاب'] }).map(k => k.term) // → ['كتاب']
extractKeywords('the book a book', { locale: 'en' }).map(k => k.term) // → ['book']
```

## Bigrams {#bigrams}

With `ngrams: 2`, only bigrams of **adjacent non-stopword tokens in the same sentence** are extracted. A stopword between two words breaks adjacency, and a sentence terminator (`.`, `!`, `?`, `؟`, `۔`, or a newline) breaks the sentence, so no bigram crosses it.

```ts
import { extractKeywords } from 'vue-rtl-kit'

extractKeywords('الكتاب الجميل كتاب جميل', { ngrams: 2 })[0].stem // → 'كتاب جميل'
extractKeywords('الكتاب في المكتبة', { ngrams: 2 }) // → []
```

## Reactive keywords in Vue {#vue}

`useKeywords(source, options?)` accepts a plain string, ref or getter for both `source` and `options`, and returns read-only computed refs `{ tokens, keywords }`. It holds only computed refs with no DOM access, so SSR and client hydration match.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useKeywords } from 'vue-rtl-kit'

const article = ref('الكتاب كتاب الكتاب في المكتبة')
const { tokens, keywords } = useKeywords(article, { limit: 5 })
</script>

<template>
  <ul dir="rtl" lang="ar">
    <li v-for="k in keywords" :key="k.stem">
      {{ k.term }} ({{ k.count }})
    </li>
  </ul>
</template>
```

See the [keywords API](/api#keywords) for full signatures and types.