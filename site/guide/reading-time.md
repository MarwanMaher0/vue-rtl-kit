# Reading time for Arabic and mixed-script content

Word counters that split on ASCII spaces miscount Arabic, Persian, Urdu, and Hebrew prose and time every language at an English reading speed. Attached clitics (`وبالكتاب`), tashkeel, tatweel (`ـ`), Arabic punctuation without spaces (`،؛؟`), and mixed English or URLs skew both the word count and the badge.

`vue-rtl-kit` ships three pure, Vue-free helpers (`countWords`, `readingTime`, `formatReadingTime`) and the SSR-safe `useReadingTime` composable. No DOM access and no network are required.

```ts
import { countWords, formatReadingTime, readingTime } from 'vue-rtl-kit'

countWords('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ') // → 4
countWords('بسم الله الرحمن الرحيم') // → 4
countWords('وَبِالْكِتَابِ، كــــتــــاب ١٬٢٣٤') // → 3
countWords('راسلنا على info@example.com أو https://example.com') // → 5

readingTime('مرحبا بالعالم') // → { words: 2, minutes: 1, seconds: 1, text: 'دقيقة واحدة للقراءة' }
formatReadingTime(5, 'ar-EG') // → '٥ دقائق للقراءة'
formatReadingTime(5, 'en') // → '5 min read'
```

## Word counting rules {#word-counting}

`countWords(text, { locale? })` counts words across Arabic, Persian, Urdu, Hebrew, and Latin scripts deterministically:

| Case | Rule |
| --- | --- |
| Tashkeel, niqqud, and tatweel | Combining marks (`\p{M}`), tatweel (`ـ`, `U+0640`), soft hyphens, and Persian/Urdu ZWNJ (`U+200C`, e.g. `می‌روم`, `کتاب‌ها`) never split or add words. Arabic with and without tashkeel gives the exact same count. |
| Attached clitics | Proclitics and enclitics (`وبالكتاب`, `فسيكفيكهم`, `والقمر`) stay part of one orthographic word and count once. |
| Arabic and Urdu punctuation | Arabic comma (`،`), semicolon (`؛`), question mark (`؟`), and Urdu full stop (`۔`) always separate words, even with no spaces around them. |
| Hebrew internal punctuation | Geresh (`׳`), gershayim (`״`, `"`), and maqaf (`־`) inside Hebrew words (`צה״ל`, `תל־אביב`) keep the token as one word. |
| Numbers | Western (`0–9`), Arabic-Indic (`٠–٩`), and Persian (`۰–۹`) numbers — including decimal and thousands separators (`1,234.56`, `١٬٢٣٤٫٥٦`) — count as one word each. |
| URLs and emails | `http://`, `https://`, `ftp://`, `mailto:`, `www.` URLs (including Arabic IRIs) and email addresses count as one word each. |
| Emoji | Pictographs, skin-tone modifiers, regional flags, keycap sequences (`1️⃣`), and ZWJ chains are ignored and act as separators if adjacent to letters. |

## Script-dependent reading speeds {#speeds}

Because Arabic and Hebrew pack conjunctions, prepositions, articles, and pronouns onto the stem, one orthographic word carries more morphemes than an English word — so silent reading is slower in **words per minute** even when information rate is comparable.

`DEFAULT_WORDS_PER_MINUTE` sets per-script silent reading defaults:

| Script | Default WPM | Basis and source |
| --- | --- | --- |
| `arab` (Arabic, Persian, Urdu) | `180` | Scaled from the IReST Arabic reading rate of 138 WPM (Trauzettel-Klosinski & Dietz, 2012, *IOVS* 53(9):5452–5461) using Brysbaert's (2019) silent-to-oral ratio (`138 × 238 / 183 ≈ 180 WPM`). |
| `hebr` (Hebrew) | `195` | Scaled from the IReST Hebrew-to-English ratio (187 vs. 228 WPM; Trauzettel-Klosinski & Dietz, 2012) against Brysbaert's 238 WPM English silent baseline (`238 × 187 / 228 ≈ 195 WPM`). |
| `latn` (Latin and default) | `238` | Adult silent non-fiction English reading mean from Brysbaert (2019), *"How many words do we read per minute? A review and meta-analysis of reading rate"*, *Journal of Memory and Language*, 109, 104047 (190 studies, 18,573 participants; oral mean 183 WPM). |

In mixed Arabic and English paragraphs, `readingTime()` weights each word by its script (`arabWords / 180 + hebrWords / 195 + latnWords / 238`) and assigns neutral tokens (digits, URLs, emails) to the dominant script so estimates never jump abruptly at a 50% threshold. Pass `{ wordsPerMinute }` to override the speed for all words.

`seconds` is the total estimated reading time in whole seconds (`0` for empty input, at least `1` when `words > 0`), and `minutes` is `Math.ceil(seconds / 60)`.

## Stripping HTML without a DOM {#html}

Pass `{ html: true }` when the article body is HTML (from a CMS, Markdown renderer, or rich-text editor):

```ts
import { readingTime } from 'vue-rtl-kit'

const html = `
  <article>
    <h1>مقال <strong>جديد</strong></h1>
    <style>.hero { color: red; }</style>
    <script>console.log('ignored')</script>
    <p>مرحبا&nbsp;بالعالم &amp; أهلاً</p>
    <pre><code>const x = 1</code></pre>
  </article>
`

readingTime(html, { html: true, locale: 'ar' })
// → { words: 5, minutes: 1, seconds: 2, text: 'دقيقة واحدة للقراءة' }
```

The built-in linear-time scanner removes HTML comments, `<script>`, `<style>`, `<code>`, and `<pre>` blocks (including nested `<code>` tags), strips all other tags without relying on `DOMParser` or browser globals, preserves word continuity across inline formatting tags (`<strong>ال</strong>كتاب` counts as 1 word), separates adjacent block tags (`<p>أول</p><p>ثان</p>` counts as 2 words), and decodes named, decimal, and hex entities **after** tag removal.

## Arabic plural forms {#plurals}

`formatReadingTime(minutes, locale)` uses `pickForm()` from the plural module with `Intl.NumberFormat`, producing all six CLDR Arabic categories and English:

| Minutes | `locale: 'ar'` | `locale: 'ar-EG'` | `locale: 'en'` |
| --- | --- | --- | --- |
| `0` | `أقل من دقيقة للقراءة` | `أقل من دقيقة للقراءة` | `< 1 min read` |
| `1` | `دقيقة واحدة للقراءة` | `دقيقة واحدة للقراءة` | `1 min read` |
| `2` | `دقيقتان للقراءة` | `دقيقتان للقراءة` | `2 min read` |
| `3` | `3 دقائق للقراءة` | `٣ دقائق للقراءة` | `3 min read` |
| `10` | `10 دقائق للقراءة` | `١٠ دقائق للقراءة` | `10 min read` |
| `11` | `11 دقيقة للقراءة` | `١١ دقيقة للقراءة` | `11 min read` |
| `100` | `100 دقيقة للقراءة` | `١٠٠ دقيقة للقراءة` | `100 min read` |

## Reactive badge in Vue {#vue}

`useReadingTime(source, options?)` accepts a plain string, ref, or getter for both `source` and `options`, and returns read-only computed refs `{ result, words, minutes, seconds, text }`. When `options.locale` is omitted inside a Vue app with `createRtl()` or `<RtlProvider>`, it automatically follows the nearest scope locale and configured numbering system. It holds only computed refs with no DOM access, so SSR and client hydration match.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useReadingTime } from 'vue-rtl-kit'

const articleHtml = ref('<article><p>مرحبا بكم في المدونة</p></article>')
const { words, minutes, text } = useReadingTime(articleHtml, { html: true })
</script>

<template>
  <span class="reading-time" :data-words="words" :data-minutes="minutes">
    {{ text }}
  </span>
</template>
```

See the [reading time API](/api#reading-time) for full signatures and types.
