# Arabic punctuation

Text pasted from chat can mix an Arabic question with an English phrase or a link. A global replacement of `?` would break a query string. Use `localizePunctuation` on plain text instead:

```ts
import { localizePunctuation } from 'vue-rtl-kit'

localizePunctuation('مرحبا ,كيف حالك?') // → 'مرحبا، كيف حالك؟'
localizePunctuation('قال Hello, world ثم سأل?') // → 'قال Hello, world ثم سأل؟'
localizePunctuation('الخصم ١,٢٣٤.٥% أم 3.5%?') // → 'الخصم ١٬٢٣٤٫٥٪ أم 3.5%؟'
localizePunctuation('هل وصلت؟', { to: 'latin' }) // → 'هل وصلت?'
```

## Choose what to change

- `to: 'arabic'` (default) changes commas, semicolons and question marks to `،` `؛` `؟` only when the preceding strong letter belongs to the Arabic script. Digits and tashkeel don't change that context. `to: 'latin'` reverses the mapping.
- Numeric punctuation follows the digits, not the sentence. A period or comma **between** Arabic-Indic digits becomes `٫` or `٬`; a percent sign immediately **after** a digit becomes `٪`. This includes extended Arabic-Indic digits. Latin mode reverses these marks, not the digits.
- `spacing: true` removes spaces and nonbreaking spaces before the three Arabic sentence marks and inserts a space when a letter immediately follows. It preserves line breaks. Set it to `false` to keep spacing as typed.
- `ellipsis: true` folds `...` to `…`. The default is `false`.
- `quotes: 'keep'` preserves quotes. Choose `'guillemets'`, `'curly'` or `'straight'` to restyle matched double quotes. Unmatched quotes stay in place.

```ts
localizePunctuation('قال "سأل “متى?” ثم ذهب..."', { quotes: 'guillemets', ellipsis: true }) // → 'قال «سأل «متى؟» ثم ذهب…»'
```

Pairs close from the inside out. Store the opener `«` (U+00AB) first and the closer `»` (U+00BB) last. The browser mirrors them in a `dir="rtl"` paragraph; don't swap them in the string.

URLs (including `?` in a query), email addresses, backtick code spans, Latin runs, times like `10:30` and Western decimals like `3.5` are left alone. Running the same options again produces no further edits. `null` yields an empty string.

## Review edits before saving

```ts
import { findPunctuationIssues } from 'vue-rtl-kit'

const text = 'هل وصلت?'
const edits = findPunctuationIssues(text)
edits // → [{ code: 'question', index: 7, length: 1, found: '?', suggestion: '؟' }]
const fixed = edits.reduceRight((s, { index, length, suggestion }) =>
  s.slice(0, index) + suggestion + s.slice(index + length), text)
fixed // → 'هل وصلت؟'
```

Indices refer to UTF-16 code units in the original string. Apply edits from the end so insertions and deletions don't shift later indices. `fixed` is the same as `localizePunctuation(text)`.

## Preview in Vue

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useArabicPunctuation } from 'vue-rtl-kit'

const draft = ref('قال "مرحبا,كيف حالك?"')
const { fixed, issues, hasIssues, apply } = useArabicPunctuation(draft, { quotes: 'guillemets' })
</script>

<template>
  <textarea v-model="draft" dir="rtl" />
  <p dir="rtl">{{ fixed }}</p>
  <button :disabled="!hasIssues" @click="apply">Apply edits ({{ issues.length }})</button>
</template>
```

The computed preview follows the draft and options without writing to the field. Only `apply()` changes the ref. No plugin or browser globals are needed. See the [punctuation API](/api#punctuation).
