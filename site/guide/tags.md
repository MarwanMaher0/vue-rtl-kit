# Hashtags and mentions in Arabic social text

A composer or a feed usually links its tags with a pattern written for English:

```ts
const naive = /#([A-Za-z0-9_]+)/g
// '#تقدير' and '#نیم‌شه' match nothing, '#vue_٢٠٢٤' matches only 'vue_',
// 'a#b' becomes a link, and '#vue' after Arabic is drawn as 'vue#'.
```

That fails five ways at once. An ASCII-only pattern stops `#تقدير_جيد` at the first Arabic letter, or cuts it at the underscore. A pattern that knows Arabic letters still cuts `#نیم‌شه` at the zero-width non-joiner, which Persian and Kurdish words carry, and swallows the Arabic comma (`،`) or full stop (`۔`) that follows. It takes the `#` of `a#b`, of an email address and of a URL fragment for a tag. And `#` is a weak character in the Unicode Bidirectional Algorithm, so `#vue` inside an Arabic paragraph is drawn as `vue#`, with the sign at the wrong end.

`src/tags.ts` has four helpers for this. `findTags`, `normalizeTag`, `countTags` and `tagSegments` are pure (no Vue, no DOM). `useTags` is the SSR-safe composable for a composer.

```ts
import { findTags } from 'vue-rtl-kit'

findTags('مرحبا #vue!') // → [{ start: 6, end: 10, kind: 'hashtag', value: 'vue', raw: '#vue' }]
findTags('#تقدير_جيد، بداية #نیم‌شه @علي').map(tag => tag.raw) // → ['#تقدير_جيد', '#نیم‌شه', '@علي']
findTags('#مُحَمَّد #سنة٢٠٢٤ #١٢٣vue #_').map(tag => tag.value) // → ['مُحَمَّد', 'سنة٢٠٢٤', '١٢٣vue', '_']
```

## Finding tags

`findTags(text, options?)` returns every hashtag and mention in order. Each one carries its `start` (the sign) and `end` as UTF-16 code-unit offsets in the original text, its `kind`, its `value` without the sign and its `raw` text with it, so `text.slice(start, end)` is always `raw`.

A hashtag is `#` followed by letters from any script, combining marks (tashkeel), digits (`0`–`9`, `٠`–`٩`, `۰`–`۹`), underscores and ZWNJ (`U+200C`). It must:

- start with a letter, a digit or an underscore, never a mark;
- contain one character that is not a digit, so `#123` and `#١٢٣` are not tags;
- follow something other than a letter, digit, underscore, slash, `#` or `@`.

```ts
import { findTags } from 'vue-rtl-kit'

findTags('a#b 1#b _#b /#b #@b').map(tag => tag.raw) // → []
findTags('me@example.com https://example.com/#/about').map(tag => tag.raw) // → []
findTags('#a#b @a@b').map(tag => tag.raw) // → ['#a', '@a']
findTags('#123 #١٢٣ #1a').map(tag => tag.raw) // → ['#1a']
findTags('# #. #َب').map(tag => tag.raw) // → []
```

The third rule keeps the `#` of a word (`a#b`), of an email (`me@example.com`), of a URL fragment (`/#/about`) and of a second sign (`#a#b` finds only `#a`) out of the results. Digits, Arabic-Indic and Persian ones included, count as letters for this rule, so `1#b` is not a tag either.

## What ends a tag

A tag ends at the first character outside its set. That covers whitespace, emoji, ASCII punctuation, and the Arabic punctuation that follows tags in real posts:

| Character | Code point | Effect |
| --- | --- | --- |
| Arabic comma `،` | `U+060C` | Ends the tag. |
| Arabic semicolon `؛` | `U+061B` | Ends the tag. |
| Arabic question mark `؟` | `U+061F` | Ends the tag. |
| Arabic full stop `۔` | `U+06D4` | Ends the tag. |
| ASCII punctuation | `U+0021`–`U+002F` and `U+003A`–`U+0040`, such as `!`, `,`, `.`, `:`, `?`, `-`, `/` and brackets | Ends the tag. `#` and `@` start a new tag only when the rule above allows it. |
| Emoji, symbols, other punctuation and digits of other scripts | any | Ends the tag. |
| Whitespace | space, tab, newline | Ends the tag. |

```ts
import { findTags } from 'vue-rtl-kit'

findTags('(#vue) "#a" «@b» [#c]').map(tag => tag.raw) // → ['#vue', '#a', '@b', '#c']
findTags('#vue😀 #مرحبا🎉').map(tag => tag.raw) // → ['#vue', '#مرحبا']
findTags('#vue-half #vue/half #vue:ok').map(tag => tag.raw) // → ['#vue', '#vue', '#vue']
findTags('#أ،#ب؛#ج؟#د۔').map(tag => tag.raw) // → ['#أ', '#ب', '#ج', '#د']
findTags('#تقدير، وهذا #آخر.').map(tag => tag.raw) // → ['#تقدير', '#آخر']
```

Parentheses and quotation marks do not block a tag: they are not letters, so `(#vue)` and `"#a"` are tags, and the closing mark ends them.

## Mentions

A mention is `@` followed by the same characters, and may also contain dots and hyphens, but only between two tag characters. A dot or hyphen at the start or the end, or next to another dot or hyphen, is left out.

```ts
import { findTags } from 'vue-rtl-kit'

findTags('@vue.core @marwan-maher @علي_محمد').map(tag => tag.value) // → ['vue.core', 'marwan-maher', 'علي_محمد']
findTags('@vue. (@nuxt)- @.vite @-pinia @a..b').map(tag => tag.raw) // → ['@vue', '@nuxt', '@a']
findTags('#vue.core').map(tag => tag.raw) // → ['#vue']
```

## Choosing kinds, limiting length and skipping ranges

| Option | Default | Description |
| --- | --- | --- |
| `kinds` | `['hashtag', 'mention']` | Which kinds to find. An empty or unknown list finds nothing. |
| `maxLength` | `100` | Longest tag in code points, without its sign. A longer tag is skipped whole, never cut, and the text after it is still read. `Infinity` removes the limit; zero, a negative number, `NaN` and a non-number fall back to `100`. |
| `ignore` | `[]` | `{ start, end }` ranges in UTF-16 code units, such as the spans of URLs or code. A tag that overlaps one is skipped. |

```ts
import { findTags } from 'vue-rtl-kit'

findTags('#vue @nuxt', { kinds: ['hashtag'] }).map(tag => tag.raw) // → ['#vue']
findTags('#aaaa #ok', { maxLength: 3 }).map(tag => tag.raw) // → ['#ok']
findTags('#' + 'a'.repeat(101), { maxLength: Infinity }).map(tag => tag.raw) // → ['#' + 'a'.repeat(101)]
const post = 'اليوم #vue وغدًا #nuxt'
findTags(post, { ignore: [{ start: 0, end: 11 }] }).map(tag => tag.raw) // → ['#nuxt']
```

A tag is counted in code points, so a tashkeel mark is one and an emoji is never part of it. Skipping instead of cutting keeps a tag from turning into a different, shorter tag.

## Keys and counts

`normalizeTag(value)` folds a tag into the key it is counted and looked up under. It drops the sign (whether `value` carries one or not) and every ZWNJ, then applies [`foldSearchText`](/guide/text-helpers#search-helpers): Latin letters are lowercased, tashkeel and tatweel are removed, alef and yeh variants are folded, and Arabic-Indic and Persian digits become ASCII.

`countTags(text, options?)` returns a `Map` of key to count, in order of first appearance. It uses the same options as `findTags`.

```ts
import { countTags, normalizeTag } from 'vue-rtl-kit'

normalizeTag('#Vue') // → 'vue'
normalizeTag('#نیم‌شه') // → 'نيمشه'
normalizeTag('#١٢٣vue') // → '123vue'
normalizeTag('#فاطمة') === normalizeTag('#فاطمه') // → true
[...countTags('#Vue #vue @VUE #nuxt #١٢٣vue')] // → [['vue', 3], ['nuxt', 1], ['123vue', 1]]
```

The key drops the sign, so `#vue` and `@vue` are counted together. A tag whose key folds away to nothing, such as a lone tatweel, is not counted.

## Rendering tags

`tagSegments(text, options?)` splits the text into `{ type: 'text', text }` and `{ type: 'tag', text, kind, key, dir }` segments. Joining every `text` reproduces the input once the isolate characters are removed.

Each tag is wrapped in a first-strong isolate (`FSI` ... `PDI`, `U+2068` and `U+2069`), the same `isolate` helper as [`<BidiText>` and `isolateRuns`](/guide/bidi-text#strategies). Inside the isolate the sign belongs to the tag, so it stays at the tag's start in either paragraph direction: `#vue` keeps `#` on the left of `vue` inside Arabic text, and `#تقدير` keeps it on the right, where an Arabic tag starts. `dir` is `'ltr'` or `'rtl'`, from the first strong letter of the value, for an element that needs a `dir` attribute. `isolate: false` returns the raw tag instead.

```ts
import { tagSegments } from 'vue-rtl-kit'

tagSegments('مرحبا #vue!') // → [{ type: 'text', text: 'مرحبا ' }, { type: 'tag', text: '\u2068#vue\u2069', kind: 'hashtag', key: 'vue', dir: 'ltr' }, { type: 'text', text: '!' }]
tagSegments('#تقدير')[0].dir // → 'rtl'
tagSegments('#vue', { isolate: false }) // → [{ type: 'tag', text: '#vue', kind: 'hashtag', key: 'vue', dir: 'ltr' }]
tagSegments('بلا وسم') // → [{ type: 'text', text: 'بلا وسم' }]
```

Render the result as text (a text interpolation or `v-text`), never with `v-html`. It is not HTML and needs no sanitizing.

## useTags in a composer

`useTags(text, options?)` accepts a string, `null` or `undefined`, as a value, a ref or a getter, and the `tagSegments` options as a value, ref or getter. It returns three read-only computed refs: `tags` (what `findTags` returns), `segments` (what `tagSegments` returns) and `keys` (what `countTags` returns, a `Map` of key to count). With an empty text, `tags` and `segments` are `[]` and `keys` is an empty `Map`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTags } from 'vue-rtl-kit'

const draft = ref('مرحبا #vue و #nuxt')
const { segments, keys } = useTags(draft, { maxLength: 30 })
</script>

<template>
  <section dir="rtl" lang="ar">
    <textarea v-model="draft" rows="3" aria-label="منشور" />
    <p>
      <template v-for="(segment, index) in segments" :key="index">
        <a v-if="segment.type === 'tag'" href="#" :data-key="segment.key">{{ segment.text }}</a>
        <template v-else>{{ segment.text }}</template>
      </template>
    </p>
    <ul aria-label="الوسوم">
      <li v-for="[key, count] in keys" :key="key">{{ key }} × {{ count }}</li>
    </ul>
  </section>
</template>
```

The composable holds only computed refs: no watchers, no lifecycle hooks and no DOM access, so it is safe during SSR and outside `setup()`.

## Limits

- `findTags` finds tags in plain text. A rich-text editor should run it on each text node, and pass the spans of links through `ignore`.
- A hashtag and a mention share a key when their values are equal, because the key drops the sign. Keep the `kind` from `findTags` when a feature needs to tell them apart.
- The letter set is every Unicode letter. Tags in right-to-left and left-to-right scripts render correctly; other separators a platform allows, such as a hyphen in a hashtag, end the tag.
- The isolate keeps the sign with its tag. It does not change the font or the link colour an app gives a tag.
