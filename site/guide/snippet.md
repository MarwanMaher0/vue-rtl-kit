# Search result snippets with highlighted matches

A result list shows a short excerpt of each hit with the words the user searched for highlighted. The usual code finds the query with `indexOf` and cuts a fixed number of characters around it:

```ts
const index = text.indexOf(query)
const excerpt = `…${text.slice(index - 60, index + 60)}…`
```

In Arabic text that breaks four ways at once. The query `محمد` is not found in the stored spelling `مُحَمَّدٌ`, so nothing is highlighted. `slice` counts UTF-16 code units, so it cuts a letter away from its harakat, splits an emoji or a flag in two, and stops in the middle of a word. An ellipsis is added even when the excerpt starts at the first word of the text. And `…` is a neutral character: next to a Latin word, or in a container with the other direction, the browser draws it at the wrong end of the line.

`src/snippet.ts` has two pure helpers for this (no Vue, no DOM, no `Intl`): `buildSnippet` cuts the excerpt and `segmentsToHtml` turns it into an HTML string. `useSnippet` is the SSR-safe composable and `<HighlightText>` the component.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const snippet = buildSnippet('ذهب مُحَمَّدٌ إلى المدرسة صباحًا', 'محمد', { radius: 6 })

snippet.segments.map(segment => segment.text) // → ['ذهب ', 'مُحَمَّدٌ', ' إلى المدرسة', '\u200F…\u200F']
snippet.segments.map(segment => segment.match) // → [false, true, false, false]
snippet.truncatedStart // → false
snippet.truncatedEnd // → true
snippet.matchCount // → 1
snippet.dir // → 'rtl'
segmentsToHtml(snippet.segments) // → 'ذهب <mark>مُحَمَّدٌ</mark> إلى المدرسة\u200F…\u200F'
```

## What buildSnippet returns

`buildSnippet(text, query, options?)` never throws. Bidi control characters in `text` (`U+202E` and the others) are removed before anything else, so an override in the data cannot reorder the result list.

| Field | Meaning |
| --- | --- |
| `segments` | The excerpt in reading order as `{ text, match }` pieces: context, matches and ellipses. Joining every `text` gives the excerpt. |
| `truncatedStart` | Text before the excerpt was left out. Whitespace alone does not count. |
| `truncatedEnd` | Text after the excerpt was left out. |
| `matchCount` | Matches found in the whole text. It can be larger than the number of highlighted segments, which `maxMatches` limits. |
| `dir` | `'rtl'` or `'ltr'`, from the first strong character of the whole text (`detectDirection`). Every excerpt of one text gets the same direction, wherever its window starts. |

| Option | Default | Description |
| --- | --- | --- |
| `radius` | `60` | Characters of context on each side of a match. A letter with its harakat, tatweel or joiner counts as one, and so does an emoji sequence or a flag. `0` keeps the matched word alone and `Infinity` the whole text. A negative number or `NaN` falls back to `60`. |
| `maxMatches` | `3` | Most matches to highlight, counted from the start of the text. A value below `1` falls back to `3`; `Infinity` highlights all. |
| `ellipsis` | `'…'` | Marker for left-out text. `''` writes none. |
| `wordBoundary` | `true` | Widen each cut to the nearest whitespace so no word is shown in part. |
| `search` | `{}` | The `taMarbuta`, `alefMaqsura` and `digits` switches of the [search helpers](./text-helpers#search-helpers). |

## Matching follows the search helpers

Matches come from `findSearchMatches`, so a snippet highlights exactly what `matchesSearch` accepts: harakat, tatweel, alef and hamza forms, `ى` and `ي`, `ة` and `ه`, digit shapes and letter case are ignored. The highlighted segment keeps the spelling of the text, not of the query.

```ts
import { buildSnippet } from 'vue-rtl-kit'

buildSnippet('زارت فاطمة المكتبة', 'فاطمه').segments[1] // → { text: 'فاطمة', match: true }
buildSnippet('جاء أحمد ومصطفى', ['احمد', 'مصطفي']).matchCount // → 2
buildSnippet('قال عـبـدالله كلمته', 'عبدالله').segments[1].text // → 'عـبـدالله'
buildSnippet('نستخدم مكتبة Vue Router في كل مشروع', 'router').segments[1].text // → 'Router'
buildSnippet('زارت فاطمة المكتبة', 'فاطمه', { search: { taMarbuta: false } }).matchCount // → 0
```

Like the search helpers, it does no stemming and no fuzzy matching.

## Windows, radius and word boundaries

Each match gets a window of `radius` characters on both sides. With `wordBoundary` the window then grows to the end of the word on each side, so the excerpt can be a little longer than `2 × radius` but never shows half a word. Whitespace at the edges of a window is dropped.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const article = 'تأسست المكتبة العامة عام ١٩٥٠، وتضم المكتبة اليوم آلاف الكتب والمخطوطات النادرة، ويزور المكتبة كل يوم مئات الطلاب والباحثين.'

segmentsToHtml(buildSnippet(article, 'مخطوطات', { radius: 12 }).segments) // → '\u200F…\u200Fآلاف الكتب وال<mark>مخطوطات</mark> النادرة، ويزور\u200F…\u200F'
segmentsToHtml(buildSnippet(article, 'مخطوطات', { radius: 0 }).segments) // → '\u200F…\u200Fوال<mark>مخطوطات</mark>\u200F…\u200F'
segmentsToHtml(buildSnippet(article, 'مخطوطات', { radius: 4, wordBoundary: false }).segments) // → '\u200F…\u200Fوال<mark>مخطوطات</mark> الن\u200F…\u200F'
buildSnippet(article, 'مخطوطات', { radius: Infinity }).segments.length // → 3
```

A word boundary is whitespace. Punctuation stays with its word, and ZWNJ, ZWJ and tatweel are never boundaries. A word that continues for more than 32 characters past the window (a URL, a hash) is not followed: the cut is made between two characters instead.

## Characters that are never split

The radius is counted, and every cut is made, in whole clusters:

- a letter with its combining marks: harakat, shadda, Quranic marks, Hebrew points;
- a letter with the tatweel, ZWNJ or ZWJ that follows it;
- an emoji with its skin tone or variation selector, and a whole ZWJ sequence such as a family;
- the two regional indicators of a flag, and CRLF.

A highlight is widened the same way, so `<mark>` never ends between a letter and its tatweel or joiner, and a query for one member of a family emoji highlights the whole emoji.

```ts
import { buildSnippet } from 'vue-rtl-kit'

buildSnippet('قَرَأَ الطَّالِبُ كِتَابًا', 'الطالب', { radius: 2, wordBoundary: false }).segments.map(segment => segment.text) // → ['\u200F…\u200F', 'أَ ', 'الطَّالِبُ', ' كِ', '\u200F…\u200F']
buildSnippet('فرحة 👨‍👩‍👧 كبيرة بالفوز', 'كبيره', { radius: 2, wordBoundary: false }).segments.map(segment => segment.text) // → ['\u200F…\u200F', '👨‍👩‍👧 ', 'كبيرة', ' ب', '\u200F…\u200F']
buildSnippet('فاز الفريق 🇸🇦 بالكأس', 'الفريق', { radius: 2, wordBoundary: false }).segments.map(segment => segment.text) // → ['\u200F…\u200F', 'ز ', 'الفريق', ' 🇸🇦', '\u200F…\u200F']
buildSnippet('کتاب\u200Cهای تازه را خواندم', 'تازه', { radius: 5, wordBoundary: false }).segments.map(segment => segment.text) // → ['\u200F…\u200F', 'ب\u200Cهای ', 'تازه', ' را خ', '\u200F…\u200F']
buildSnippet('قال عـبـدالله كلمته', 'عبد').segments[1].text // → 'عـبـد'
```

The clusters come from one regular expression, not from `Intl.Segmenter`, so the server and every browser cut at the same offsets and hydration never sees a different excerpt.

## Several matches and several queries

The first `maxMatches` matches each get a window. Windows that meet are merged into one, so matches closer than the radius share their context and no text is ever repeated. Windows that stay apart are joined by one ellipsis with a space on each side.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const article = 'تأسست المكتبة العامة عام ١٩٥٠، وتضم المكتبة اليوم آلاف الكتب والمخطوطات النادرة، ويزور المكتبة كل يوم مئات الطلاب والباحثين.'

segmentsToHtml(buildSnippet(article, 'المكتبه', { radius: 8 }).segments) // → 'تأسست <mark>المكتبة</mark> العامة \u200F…\u200F ١٩٥٠، وتضم <mark>المكتبة</mark> اليوم آلاف \u200F…\u200F النادرة، ويزور <mark>المكتبة</mark> كل يوم\u200F…\u200F'
segmentsToHtml(buildSnippet(article, 'المكتبه', { radius: 30, maxMatches: 2 }).segments) // → 'تأسست <mark>المكتبة</mark> العامة عام ١٩٥٠، وتضم <mark>المكتبة</mark> اليوم آلاف الكتب والمخطوطات النادرة،\u200F…\u200F'
buildSnippet(article, 'المكتبه', { radius: 30, maxMatches: 2 }).matchCount // → 3
segmentsToHtml(buildSnippet(article, ['1950', 'الباحثين'], { radius: 8 }).segments) // → '\u200F…\u200Fالعامة عام <mark>١٩٥٠</mark>، وتضم المكتبة \u200F…\u200F الطلاب و<mark>الباحثين</mark>.'
buildSnippet('زار عبدالرحمن المدينة', ['عبدال', 'الرحمن']).segments.map(segment => segment.text) // → ['زار ', 'عبدالرحمن', ' المدينة']
```

The excerpt stops before the first match that is not shown: in the second line the third `المكتبة` is left out rather than shown without a highlight. `matchCount` still counts it, for a label such as "2 of 3".

`query` is a string or an array of strings. Matches are ordered by their position in the text, whichever query found them. Matches of different queries that overlap become one highlight and count once; matches that only touch stay separate.

## When nothing matches

With no match the result is the start of the text, `2 × radius` characters long, with `matchCount: 0`. The same happens for an empty query, a query that is only harakat, and a query longer than the text. A result list can call `buildSnippet` for every row without checking first.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const article = 'تأسست المكتبة العامة عام ١٩٥٠، وتضم المكتبة اليوم آلاف الكتب والمخطوطات النادرة، ويزور المكتبة كل يوم مئات الطلاب والباحثين.'

segmentsToHtml(buildSnippet(article, 'غير موجود', { radius: 10 }).segments) // → 'تأسست المكتبة العامة\u200F…\u200F'
buildSnippet(article, '', { radius: 10 }).matchCount // → 0
buildSnippet('نص قصير', 'استعلام أطول من النص').segments // → [{ text: 'نص قصير', match: false }]
buildSnippet('', 'محمد').segments // → []
```

Empty text, `null` and `undefined` give no segments and `dir: 'ltr'`.

## The ellipsis and the direction

An ellipsis is written only where text was left out: before the excerpt when `truncatedStart` is `true`, after it when `truncatedEnd` is `true`, and between two windows. A match at the very start or the very end of the text has no ellipsis on that side.

Each ellipsis is its own segment and sits between two direction marks: RLM (`U+200F`) when `dir` is `'rtl'`, LRM (`U+200E`) when it is `'ltr'`. The marks are invisible and have no width. They give the ellipsis the direction of the text, which fixes two things:

- At the end of an Arabic excerpt inside a left-to-right container, a bare `…` is drawn on the right, beside the first word. With the marks it stays on the left, after the last word. The mirror case, an English excerpt in an RTL list, is fixed the same way.
- Between two windows that end and start with Latin words, a bare `…` joins them into one left-to-right run, and the second window is drawn before the first. With the marks the windows keep their reading order.

```ts
import { buildSnippet } from 'vue-rtl-kit'

const article = 'تأسست المكتبة العامة عام ١٩٥٠، وتضم المكتبة اليوم آلاف الكتب والمخطوطات النادرة، ويزور المكتبة كل يوم مئات الطلاب والباحثين.'

buildSnippet(article, 'الطلاب', { radius: 4 }).segments.map(segment => segment.text) // → ['\u200F…\u200F', 'مئات ', 'الطلاب', ' والباحثين.']
buildSnippet(article, ['1950', 'الطلاب'], { radius: 0 }).segments.map(segment => segment.text) // → ['\u200F…\u200F', '١٩٥٠', '،', ' \u200F…\u200F ', 'الطلاب', '\u200F…\u200F']
buildSnippet('The quick brown fox jumps over the lazy dog', 'fox', { radius: 6 }).segments.map(segment => segment.text) // → ['\u200E…\u200E', 'brown ', 'fox', ' jumps', '\u200E…\u200E']
buildSnippet(article, 'الطلاب', { radius: 4, ellipsis: '[...]' }).segments[0].text // → '\u200F[...]\u200F'
buildSnippet(article, 'الطلاب', { radius: 4, ellipsis: '' }).segments.map(segment => segment.text) // → ['مئات ', 'الطلاب', ' والباحثين.']
buildSnippet('الملف invoice_\u202Efdp.exe مرفق', 'fdp').segments.map(segment => segment.text) // → ['الملف invoice_', 'fdp', '.exe مرفق']
```

Set `dir` on the element that shows the excerpt, as `<HighlightText>` does. An excerpt that starts on a Latin word in the middle of an Arabic article is still right-to-left text, and only the element's direction can say so.

## HighlightText component

`<HighlightText>` builds the snippet from its props and renders it: plain segments as text nodes, matches as `<mark>` elements, inside a root element that carries the `dir` of the text. It never uses `v-html` or `innerHTML`, so text and queries from users are shown as text, whatever they contain. Import it locally.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { HighlightText, matchesSearch } from 'vue-rtl-kit'

const props = defineProps<{ articles: { id: number, title: string, body: string }[] }>()
const query = ref('')
</script>

<template>
  <input v-model="query" type="search" dir="auto" aria-label="بحث">
  <ul dir="rtl">
    <li v-for="article in props.articles.filter(item => matchesSearch(item.body, query))" :key="article.id">
      <h3>{{ article.title }}</h3>
      <HighlightText as="p" :text="article.body" :query="query" :radius="40" mark-class="hit" />
    </li>
  </ul>
</template>
```

| Prop | Default | Description |
| --- | --- | --- |
| `text` | `''` | The full text to take the excerpt from. |
| `query` | `''` | One query, or an array of queries. |
| `as` | `'span'` | Element to render. |
| `radius`, `maxMatches`, `ellipsis`, `wordBoundary`, `search` | as `buildSnippet` | The snippet options. |
| `markClass` | none | `class` for each `<mark>`. |

Other attributes go to the root element; an explicit `dir` replaces the detected one. With `:radius="Infinity"` and `:max-matches="Infinity"` the component highlights inside the whole text without cutting it. The server and the client render the same markup.

## useSnippet for your own markup

`useSnippet(text, query, options?)` returns one read-only computed ref with the result of `buildSnippet`. Each argument is a value, a ref or a getter, and the snippet is rebuilt only when one of them changes.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSnippet } from 'vue-rtl-kit'

const props = defineProps<{ body: string }>()
const query = ref('محمد')
const snippet = useSnippet(() => props.body, query, { radius: 40, maxMatches: 2 })
</script>

<template>
  <p :dir="snippet.dir">
    <template v-for="(segment, index) in snippet.segments" :key="index">
      <mark v-if="segment.match">{{ segment.text }}</mark>
      <template v-else>{{ segment.text }}</template>
    </template>
  </p>
  <small v-if="snippet.matchCount > 2">+{{ snippet.matchCount - 2 }}</small>
</template>
```

The composable holds only a computed ref: no watchers, no lifecycle hooks and no DOM access. It is safe during SSR and outside `setup()`.

## segmentsToHtml for an HTML string

`segmentsToHtml(segments, { tag = 'mark', className? })` is for places that need a string: an email, a server-rendered template, a library that takes HTML. It escapes `&`, `<`, `>`, `"` and `'` in every segment and in the class, so the result is safe for `v-html` and `innerHTML` when the text and the query come from users.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

segmentsToHtml(buildSnippet('<b>سعر</b> المنتج & "الخصم"', 'الخصم').segments) // → '&lt;b&gt;سعر&lt;/b&gt; المنتج &amp; &quot;<mark>الخصم</mark>&quot;'
segmentsToHtml([{ text: 'قبل ', match: false }, { text: 'نص', match: true }], { tag: 'strong', className: 'hit' }) // → 'قبل <strong class="hit">نص</strong>'
segmentsToHtml([{ text: 'alert(1)', match: true }], { tag: 'script' }) // → '<mark>alert(1)</mark>'
segmentsToHtml(null) // → ''
```

`tag` must be a plain element name. A name with spaces or attributes, and an element whose content is not escaped text (`script`, `style`, `iframe`, `textarea`, `template`, `svg` and similar), falls back to `mark`. In a Vue template prefer `<HighlightText>` or `useSnippet`, which need no HTML string at all.

## Limits

- Matching is exact after folding. There is no stemming, no fuzzy matching and no ranking; a search engine that returns its own highlight offsets does not need this helper.
- `maxMatches` takes the first matches in the text, not the best ones.
- Word boundaries are whitespace. Text without spaces between words (Chinese, Japanese, Thai) is cut between characters once the 32-character search finds no space.
- Hangul written as separate jamo and Indic conjuncts are not kept together as one cluster.
- The whole text is scanned once on every call. For long articles in a long list, build the snippets for the visible rows only.
- Some browsers do not join Arabic letters across an element boundary, so a `<mark>` that covers part of a word can show its letters unjoined there. Highlighting whole words avoids it.
