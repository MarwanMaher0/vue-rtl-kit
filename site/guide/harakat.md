# Arabic harakat (diacritics)

Arabic content often mixes fully vowelled, partly vowelled and bare words. Ad hoc regexes break shadda order (`\u0651\u0650` versus `\u0650\u0651`), accidentally strip tatweel or Quranic marks, or drop base letters. Use `stripHarakat`, `inspectHarakat`, `normalizeHarakat` and `hasHarakat` as pure, Vue-free helpers, or bind reactive text with `useHarakat`.

```ts
import { hasHarakat, inspectHarakat, normalizeHarakat, stripHarakat } from 'vue-rtl-kit'

hasHarakat('مُحَمَّد') // → true
hasHarakat('محمد') // → false
stripHarakat('مُـحَمَّدٌ قَالَ\u06D6') // → 'مـحمد قال\u06D6'
stripHarakat('مُحَمَّدٌ', { keep: ['\u0651'] }) // → 'محمّد'
stripHarakat('مُـحَمَّدٌ قَالَ\u06D6', { quranic: true, tatweel: true }) // → 'محمد قال'
normalizeHarakat('رَب\u0650\u0651') === normalizeHarakat('رَب\u0651\u0650') // → true
```

All four helpers are pure, DOM-free and SSR-safe. Base letters (`أ`, `إ`, `آ`, `ة`, `ى`), bidi controls, ZWJ/ZWNJ joiners, Latin text and emoji are never altered.

## Stripping harakat {#strip}

`stripHarakat(text, options?)` removes fatha, damma, kasra, sukun, shadda, tanwin (`U+064B–U+0652`) and superscript / dagger alef (`U+0670`).

| Option | Default | Effect |
| --- | --- | --- |
| `keep` | `[]` | Characters to keep even if they match a removed category (for example `['\u0651']` keeps shadda). |
| `quranic` | `false` | When `true`, also removes Quranic annotation marks (`U+0610–U+061A`, `U+0653`, `U+0656–U+065F`, `U+06D6–U+06ED`). |
| `tatweel` | `false` | When `true`, also removes tatweel (`U+0640`). |
| `daggerAlef` | `true` | Removes dagger alef (`U+0670`) unless set to `false`. |

## Inspecting coverage and issues {#inspect}

`inspectHarakat(text)` returns `{ letters, marked, coverage, words, issues }` using UTF-16 code unit offsets into the original string, so `text.slice(start, end)` always indexes the exact word or mark run even after emoji or bidi controls.

```ts
import { inspectHarakat } from 'vue-rtl-kit'

const report = inspectHarakat('الشَمسُ رَب\u0650\u0651 5\u064E')
report.letters // → 7
report.marked // → 4
report.words[0]?.missingShadda // → true
report.issues // → [{ code: 'order', start: 11, end: 13 }, { code: 'mark-on-non-letter', start: 15, end: 16 }]
```

Each entry in `words` is `{ text, start, end, marked, missingShadda }`: `marked` counts marked Arabic letters in the word, and `missingShadda` is `true` when a vowelled word begins with an assimilated definite article (`ال`, optionally prefixed with `و`/`ب`/`ف`/`ك`, or `لِل`) before a sun letter (`ت ث د ذ ر ز س ش ص ض ط ظ ل ن`) that lacks shadda. Bare words never trigger `missingShadda`.

| Issue code | Meaning |
| --- | --- |
| `orphan-mark` | A haraka at the start of the text or after whitespace, a bidi control, ZWJ or ZWNJ. |
| `mark-on-non-letter` | A haraka attached to a digit, punctuation, emoji, tatweel or non-Arabic character. |
| `double-vowel` | Two or more vowels/tanwin/sukun, shaddas or dagger alefs on the same letter. |
| `order` | Non-canonical mark order on a letter (for example a vowel before shadda). |

## Normalizing mark order {#normalize}

`normalizeHarakat(text, options?)` puts marks on each Arabic letter into one canonical order so visually equal words compare `===` and shape identically, while preserving every base letter, bidi control, joiner, tatweel and Quranic mark. For every input `x`, `stripHarakat(normalizeHarakat(x)) === stripHarakat(x)`.

| Flag | Default | Effect |
| --- | --- | --- |
| `order` | `'shadda-first'` | `'shadda-first'` puts shadda before vowel/tanwin/sukun; `'vowel-first'` puts vowel/tanwin/sukun before shadda. Dagger alef follows both. |
| `dedupe` | `true` | Keeps the first mark in each slot (shadda, vowel/tanwin/sukun, dagger alef) and drops duplicates. |
| `dropOrphans` | `true` | Drops orphan harakat and harakat after spaces, digits, punctuation or emoji. |

## Reactive Vue composable {#vue}

`useHarakat(text, options?)` accepts a ref, getter or plain string (and optional reactive options) and returns read-only computed `stripped`, `normalized`, `coverage` and `issues` refs. It uses no DOM APIs and is safe during SSR.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useHarakat } from 'vue-rtl-kit'

const text = ref('رَب\u0650\u0651 الْعَالَمِينَ')
const { stripped, normalized, coverage, issues } = useHarakat(text)
</script>

<template>
  <textarea v-model="text" dir="rtl" lang="ar" />
  <p dir="rtl" lang="ar">{{ normalized }}</p>
  <p>Coverage: {{ Math.round(coverage * 100) }}% · Issues: {{ issues.length }} · Plain: {{ stripped }}</p>
</template>
```

See the [Arabic harakat API](/api#harakat) for full TypeScript signatures.
