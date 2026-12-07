# Reviewing edits to Arabic text

A CMS revision, a translation review or a contract redline needs a diff a human can read. A generic character diff splits Arabic words between their joined letters, reports an added tashkeel as a full word replacement, and renders insertions and deletions in the wrong visual order inside RTL paragraphs. `diffText` compares whole words with a Myers diff over grapheme-safe tokens, can treat spelling noise as equal, and always emits the original text. `<TextDiff>` renders the result with `<ins>` and `<del>` in logical order.

```ts
import { diffText } from 'vue-rtl-kit'

diffText('مرحبا بالعالم', 'مرحبا يا بالعالم') // → [{ type: 'equal', text: 'مرحبا ' }, { type: 'insert', text: 'يا ' }, { type: 'equal', text: 'بالعالم' }]
diffText('وافق المجلس على العقد', 'اعتمد المجلس على العقد') // → [{ type: 'delete', text: 'وافق' }, { type: 'insert', text: 'اعتمد' }, { type: 'equal', text: ' المجلس على العقد' }]
diffText('تم حذف هذا النص', 'تم هذا النص') // → [{ type: 'equal', text: 'تم ' }, { type: 'delete', text: 'حذف ' }, { type: 'equal', text: 'هذا النص' }]
diffText('وافق المجلس،', 'وافق المجلس.') // → [{ type: 'equal', text: 'وافق المجلس' }, { type: 'delete', text: '،' }, { type: 'insert', text: '.' }]
diffText('', 'مرحبا') // → [{ type: 'insert', text: 'مرحبا' }]
diffText('مرحبا', '') // → [{ type: 'delete', text: 'مرحبا' }]
diffText('', '') // → []
diffText('نص', 'نص') // → [{ type: 'equal', text: 'نص' }]
```

Segments are ordered and adjacent segments of the same type are merged. Concatenating the `equal` and `insert` text rebuilds `after` exactly; with no ignore options, `equal` plus `delete` rebuilds `before`. Equal and inserted segments keep the **after** spelling, deleted segments keep the **before** spelling. Non-string input is treated as `''`; the function never throws, touches no DOM and uses no network, so it is SSR-safe.

## Ignore spelling noise {#ignore}

All four flags default to `false`. They fold the comparison keys only — the emitted text is never rewritten, so a reviewer still sees exactly what the author typed.

| Option | Effect when `true` |
| --- | --- |
| `ignoreTashkeel` | Added or removed tashkeel (U+064B–U+065F, U+0670, U+06D6–U+06ED) counts as equal. |
| `ignoreTatweel` | Added or removed tatweel (U+0640) counts as equal. |
| `normalizeDigits` | Arabic-Indic (`٠`–`٩`) and Persian (`۰`–`۹`) digits compare as their ASCII equivalents. |
| `normalizeAlef` | `آ`, `أ`, `إ` and `ٱ` compare as plain `ا`. Alef maqsura (`ى`) is not an alef variant. |

```ts
import { diffText } from 'vue-rtl-kit'

diffText('محمد', 'مُحَمَّد') // → [{ type: 'delete', text: 'محمد' }, { type: 'insert', text: 'مُحَمَّد' }]
diffText('محمد', 'مُحَمَّد', { ignoreTashkeel: true }) // → [{ type: 'equal', text: 'مُحَمَّد' }]
diffText('عبدالله', 'عـبـدالله', { ignoreTatweel: true }) // → [{ type: 'equal', text: 'عـبـدالله' }]
diffText('احمد', 'أحمد', { normalizeAlef: true }) // → [{ type: 'equal', text: 'أحمد' }]
diffText('طلب 123', 'طلب ١٢٣', { normalizeDigits: true }) // → [{ type: 'equal', text: 'طلب ١٢٣' }]
diffText('احمد كتب 123', 'أَحْمَد كـتـب ١٢٣', { ignoreTashkeel: true, ignoreTatweel: true, normalizeAlef: true, normalizeDigits: true }) // → [{ type: 'equal', text: 'أَحْمَد كـتـب ١٢٣' }]
```

A real word change is still reported with the flags on. A token that folds away completely — a lone tatweel or tashkeel mark — never produces a change in either granularity; its original text rides along with the neighbouring segment, so the rebuilt `after` text still contains it. Presentation forms are not folded; run [text cleanup](/guide/text-fix) first if the source may contain them.

## Word or grapheme granularity {#granularity}

`granularity: 'word'` (the default) compares words, whitespace runs and punctuation runs as separate tokens, so editing a trailing comma or full stop no longer replaces the whole word. Boundaries never fall inside an Arabic word, a grapheme or an emoji ZWJ sequence: tashkeel, tatweel, ZWJ and emoji are word characters, keycap sequences like `#️⃣` stay whole, and the Arabic decimal and thousands separators (`٫`, `٬`) stay inside numbers. `granularity: 'char'` compares extended grapheme clusters with `Intl.Segmenter`: a base letter keeps its tashkeel, and a ZWJ sequence or a flag stays one unit. Without `Intl.Segmenter` the char mode falls back to a documented approximation (emoji ZWJ chains, flags, and a code point plus its combining marks).

```ts
import { diffText } from 'vue-rtl-kit'

diffText('محمد', 'محمود', { granularity: 'char' }) // → [{ type: 'equal', text: 'محم' }, { type: 'insert', text: 'و' }, { type: 'equal', text: 'د' }]
diffText('رد', 'رَدّ', { granularity: 'char' }) // → [{ type: 'delete', text: 'رد' }, { type: 'insert', text: 'رَدّ' }]
diffText('رد', 'رَدّ', { granularity: 'char', ignoreTashkeel: true }) // → [{ type: 'equal', text: 'رَدّ' }]
diffText('عبدالله', 'عـبـدالله', { granularity: 'char', ignoreTatweel: true }) // → [{ type: 'equal', text: 'عـبـدالله' }]
diffText('🎉👨‍👩‍👧‍👦', '🎉👨‍👩‍👧‍👦🇪🇬', { granularity: 'char' }) // → [{ type: 'equal', text: '🎉👨‍👩‍👧‍👦' }, { type: 'insert', text: '🇪🇬' }]
```

In char mode a cluster is the unit: adding a shadda changes the whole cluster unless `ignoreTashkeel` folds it, and a tatweel cluster folds away with `ignoreTatweel` instead of becoming an insertion or deletion.

## Count the changes {#stats}

`diffStats(segments)` returns `{ inserted, deleted, unchanged }` word counts. A word is a whitespace-delimited run containing at least one Unicode letter or number; punctuation, symbols and emoji alone do not count. The counts are computed on the emitted segment text, so they reflect what a reader sees.

```ts
import { diffStats, diffText } from 'vue-rtl-kit'

diffStats(diffText('تم حذف هذا النص', 'تم إضافة هذا النص الجديد')) // → { inserted: 2, deleted: 1, unchanged: 3 }
diffStats(diffText('محمد كتب', 'مُحَمَّد كَتَبَ', { ignoreTashkeel: true })) // → { inserted: 0, deleted: 0, unchanged: 2 }
diffStats([]) // → { inserted: 0, deleted: 0, unchanged: 0 }
```

## Render the diff in Vue {#vue}

`<TextDiff>` renders `<ins>` and `<del>` inside a `dir="auto"` container. Every segment — equal text in a `<span>`, insertions and deletions in `<ins>` and `<del>` — is isolated with `unicode-bidi: isolate`, so mixed Arabic and English segments keep their logical order inside RTL paragraphs instead of being reordered by the bidi algorithm. Only logical, direction-neutral CSS is used. The visual diff is `aria-hidden`; a visually hidden text alternative reads the revised text followed by the inserted and deleted words announced in Arabic and English. Import the component locally; the plugin does not register it globally.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TextDiff, useTextDiff } from 'vue-rtl-kit'

const before = ref('وافق المجلس على العقد')
const after = ref('اعتمد المجلس على العقد الجديد')
const { stats } = useTextDiff(before, after)
</script>

<template>
  <section dir="rtl" lang="ar">
    <TextDiff :before="before" :after="after" as="p" />
    <p>أُضيفت {{ stats.inserted }} كلمات وحُذفت {{ stats.deleted }} كلمات</p>
  </section>
</template>
```

Props: `before` and `after` (required strings), `as` (default `'span'`), `granularity`, and the four ignore flags. Other attributes fall through to the container.

`useTextDiff(before, after, options?)` returns read-only computed `segments` and `stats`. Both texts and the options accept a value, ref or getter; the diff recomputes only when one of them changes. It holds only computed refs, so it is SSR-safe and usable outside `setup()`.

## Performance and limits {#limits}

The diff is a linear-space Myers algorithm (middle-snake divide and conquer) with common prefix/suffix trimming: memory is O(N + M) and wholly different documents do not blow the stack. The test suite enforces a documented budget of **500 ms** for 3600 Arabic words with 40 scattered word edits, and for 1000 wholly replaced words; both measure about 5 ms and 60 ms on Node 20. Word mode tokenizes with a single regex over whitespace, punctuation and word runs; only char mode pays for an `Intl.Segmenter` pass.

This is a plain-text diff, not a rich-text or HTML diff. It does not fold Arabic presentation forms, and it does not detect moved blocks — a move reads as a delete plus an insert.

See the [text diff API](/api#text-diff) for signatures and types.