# Slugs for Arabic titles

A post titled `مرحبا بالعالم` needs an address. The slug helper most projects start with keeps `a-z` and `0-9` and turns everything else into a hyphen:

```ts
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
```

For `مرحبا بالعالم` that line returns an empty string, and for `إصدار Vue 3.5 الجديد` it returns `vue-3-5`. Every Arabic letter is gone. The post lands on `/posts/`, or on the same address as every other Arabic post.

Keeping the letters is only half of the fix. A title pasted from a word processor or a chat window carries characters nobody sees: tashkeel (`مُحَمَّد`), tatweel (`مـحـمـد`), bidi controls, Arabic-Indic digits (`٢٠٢٤`). Left in, the same title gets a different address for each way of typing it, and every extra mark adds six percent-encoded characters to the link.

`slugify` is a pure helper (zero Vue imports, no DOM access) that normalises the title first and then keeps only letters and digits.

```ts
import { slugify } from 'vue-rtl-kit'

slugify('مَرْحَبًا بِالْعَالَم') // → 'مرحبا-بالعالم'
slugify('إصدار Vue 3.5 الجديد') // → 'اصدار-vue-3-5-الجديد'
slugify('أخبار ٢٠٢٤') // → 'اخبار-2024'
slugify('القاهرة الجديدة', { mode: 'ascii' }) // → 'alqahra-aljdyda'
```

The first argument is the title. The second is optional; see [Options](#options).

## What every slug goes through

These steps run for every call, in both modes:

1. **NFKC normalisation.** Presentation forms such as `ﻻ` and `ﷲ`, fullwidth letters and fullwidth digits become their plain characters.
2. **Invisible characters are removed.** Bidi controls (LRM, RLM, ALM, the embeddings, overrides and isolates), zero-width space, word joiner, the byte order mark and soft hyphen disappear without splitting the word. ZWNJ (`U+200C`) and ZWJ (`U+200D`) are the exception: they separate words.
3. **Tashkeel and tatweel are removed.** Every combining mark goes, so fatha, damma, kasra, shadda, sukun, tanween and the superscript alef all disappear, and so does tatweel (`U+0640`). The presentation forms of tashkeel (`U+FC5E`–`U+FC63` and the tashkeel in `U+FE70`–`U+FE7F`) are removed as well; NFKC would otherwise turn each one into a space followed by the mark and split the word.
4. **Alef forms are folded.** `آ`, `أ`, `إ` and `ٱ` become `ا`, and alef maksura `ى` becomes `ي`. Teh marbuta `ة` is kept, and so are `ؤ`, `ئ` and `ء`.
5. **Everything else becomes a separator.** Whitespace, Arabic punctuation (`،` `؛` `؟` `٪`), Latin punctuation, symbols, emoji and letters of other scripts each turn into the separator. Repeated separators collapse to one, and none is left at the start or the end.

```ts
slugify('مُحَمَّدٌ') // → 'محمد'
slugify('مـحـمـد') // → 'محمد'
slugify('مح\uFC5Eمد') // → 'محمد'
slugify('ﻻ إله إلا ﷲ') // → 'لا-اله-الا-الله'
slugify('أحمد وإبراهيم وآدم') // → 'احمد-وابراهيم-وادم'
slugify('مستشفى القاهرة') // → 'مستشفي-القاهرة'
slugify('ما الجديد؟ كل شيء، تقريبًا!') // → 'ما-الجديد-كل-شيء-تقريبا'
slugify('\u2067الإصدار \u20661.2.3\u2069\u2069') // → 'الاصدار-1-2-3'
slugify('می\u200Cخواهم') // → 'می-خواهم'
```

The alef forms are folded because people type `أحمد` and `احمد` for the same name, and `على` and `علي` for the same word; one title should not have two addresses. Teh marbuta is kept because a slug is read, not only matched: `مدرسه` is a misspelling of `مدرسة`. That is the difference from [`foldSearchText`](/guide/text-helpers#search-helpers), which builds a key nobody sees and folds further.

The result holds only the allowed letters and digits and the [sanitised separator](#separator-and-case), and it is stable: `slugify(slugify(title))` returns the same string as `slugify(title)`.

## Unicode mode

`mode: 'unicode'` is the default. It keeps letters of the Arabic script, which includes the Persian and Urdu letters, and letters of the Latin script, accented ones included. Apostrophes are removed instead of splitting the word.

```ts
slugify('پژوهش و کتاب') // → 'پژوهش-و-کتاب'
slugify('Crème Brûlée') // → 'crème-brûlée'
slugify("What's new") // → 'whats-new'
slugify('مرحبا 👋 بالعالم 🌍') // → 'مرحبا-بالعالم'
slugify('שלום world') // → 'world'
```

Letters of any other script (Hebrew, Greek, Cyrillic, Chinese) are not kept. They act as separators, so a title written only in one of them gives an empty result; see [Empty results and the fallback](#empty-results-and-the-fallback).

## ASCII mode

`mode: 'ascii'` returns only ASCII letters and digits between separators, for systems that reject anything else. Arabic-script letters are written with the tables below. Latin letters lose their diacritics, and the few that have no plain letter under a diacritic have a table of their own.

```ts
slugify('مرحبا بالعالم', { mode: 'ascii' }) // → 'mrhba-balaalm'
slugify('محمد علي', { mode: 'ascii' }) // → 'mhmd-aly'
slugify('شركة الخليج', { mode: 'ascii' }) // → 'shrka-alkhlyj'
slugify('تعلّم Vue في ٣٠ يومًا', { mode: 'ascii' }) // → 'talm-vue-fy-30-ywma'
slugify('Crème Brûlée', { mode: 'ascii' }) // → 'creme-brulee'
slugify('Straße', { mode: 'ascii' }) // → 'strasse'
```

The tables are this library's own. They follow no published romanization standard, so do not label the output as one. They are lossy: `س` and `ص` both give `s`, `ت` and `ط` both give `t`, and the result cannot be turned back into Arabic. Arabic spelling leaves out the short vowels, so the output has none either: `محمد` gives `mhmd`.

A letter that is in none of the tables is treated like punctuation and becomes a separator. That covers the remaining Arabic-script letters (the Pashto `ښ`, for one) and the remaining Latin letters outside `a`–`z`, such as `ə`:

```ts
slugify('Azərbaycan', { mode: 'ascii' }) // → 'az-rbaycan'
```

### Arabic letters

The alef forms and alef maksura are folded before the table is read, so they share the output of `ا` and `ي`.

| Letter | Output |
| --- | --- |
| `ا` | `a` |
| `ب` | `b` |
| `ت` | `t` |
| `ث` | `th` |
| `ج` | `j` |
| `ح` | `h` |
| `خ` | `kh` |
| `د` | `d` |
| `ذ` | `dh` |
| `ر` | `r` |
| `ز` | `z` |
| `س` | `s` |
| `ش` | `sh` |
| `ص` | `s` |
| `ض` | `d` |
| `ط` | `t` |
| `ظ` | `z` |
| `ع` | `a` |
| `غ` | `gh` |
| `ف` | `f` |
| `ق` | `q` |
| `ك` | `k` |
| `ل` | `l` |
| `م` | `m` |
| `ن` | `n` |
| `ه` | `h` |
| `و` | `w` |
| `ي` | `y` |
| `ة` | `a` |
| `ء` | removed |
| `ؤ` | `w` |
| `ئ` | `y` |
| `آ` | `a` |
| `أ` | `a` |
| `إ` | `a` |
| `ٱ` | `a` |
| `ى` | `y` |

### Other Arabic-script letters

Persian and Urdu add letters to the Arabic alphabet. Each one is written like the Arabic letter it is a form of, not by its sound: every form of heh gives `h`, every form of yeh gives `y`, the Urdu letters `ٹ`, `ڈ` and `ڑ` give plain `t`, `d` and `r`, and noon ghunna `ں` gives `n`. A hamza above a letter (`ۀ`, `ۂ`, `ۓ`) is dropped like any other mark. Several of these letters look alike, so the table gives the code point.

| Letter | Code point | Output |
| --- | --- | --- |
| `پ` | `U+067E` | `p` |
| `چ` | `U+0686` | `ch` |
| `ژ` | `U+0698` | `zh` |
| `ڤ` | `U+06A4` | `v` |
| `ک` | `U+06A9` | `k` |
| `گ` | `U+06AF` | `g` |
| `ی` | `U+06CC` | `y` |
| `ٹ` | `U+0679` | `t` |
| `ڈ` | `U+0688` | `d` |
| `ڑ` | `U+0691` | `r` |
| `ں` | `U+06BA` | `n` |
| `ھ` | `U+06BE` | `h` |
| `ۀ` | `U+06C0` | `h` |
| `ہ` | `U+06C1` | `h` |
| `ۂ` | `U+06C2` | `h` |
| `ۃ` | `U+06C3` | `a` |
| `ے` | `U+06D2` | `y` |
| `ۓ` | `U+06D3` | `y` |

```ts
slugify('اردو زبان', { mode: 'ascii' }) // → 'ardw-zban'
slugify('لڑکے ٹھیک ہیں', { mode: 'ascii' }) // → 'lrky-thyk-hyn'
slugify('خانۀ دوست', { mode: 'ascii' }) // → 'khanh-dwst'
```

### Latin letters

Removing diacritics turns `é` into `e`, but the letters below have no plain letter underneath, so each one is written out. A capital gives the same letters in capitals; that only shows when `lowercase` is `false`.

| Letter | Output | Capital | Output with `lowercase: false` |
| --- | --- | --- | --- |
| `ß` | `ss` | `ẞ` | `SS` |
| `æ` | `ae` | `Æ` | `AE` |
| `œ` | `oe` | `Œ` | `OE` |
| `ø` | `o` | `Ø` | `O` |
| `ð` | `d` | `Ð` | `D` |
| `þ` | `th` | `Þ` | `TH` |
| `ł` | `l` | `Ł` | `L` |
| `đ` | `d` | `Đ` | `D` |
| `ħ` | `h` | `Ħ` | `H` |
| `ı` | `i` | `I` | `I` |

```ts
slugify('Þór Guðmundsson', { mode: 'ascii' }) // → 'thor-gudmundsson'
slugify('Łódź', { mode: 'ascii' }) // → 'lodz'
slugify('ÆØÐ', { mode: 'ascii', lowercase: false }) // → 'AEOD'
```

## Digits

`digits: 'latin'` is the default: Arabic-Indic digits (`٠`–`٩`) and Persian digits (`۰`–`۹`) are written as `0`–`9`, so `٢٠٢٤` and `2024` give one address. `digits: 'native'` keeps each digit in the script it was typed in. ASCII mode always writes `0`–`9`.

```ts
slugify('أخبار ٢٠٢٤') // → 'اخبار-2024'
slugify('سنة ۱۴۰۳') // → 'سنة-1403'
slugify('أخبار ٢٠٢٤', { digits: 'native' }) // → 'اخبار-٢٠٢٤'
slugify('أخبار ٢٠٢٤', { mode: 'ascii', digits: 'native' }) // → 'akhbar-2024'
```

## Separator and case {#separator-and-case}

`separator` is the string placed between words; the default is `'-'`. It is sanitised before it is used, so a separator cannot put a character into the slug that a title could not:

- `-`, `.`, `_` and `~` are kept. These are the punctuation marks that RFC 3986 lists as unreserved, so they need no percent-encoding in a path segment.
- A separator with none of those four keeps its letters and digits, but only the ones `slugify` returns unchanged with the same options. `é` is kept in Unicode mode and dropped in ASCII mode, and `X` is dropped while `lowercase` is on.
- Everything else is dropped: whitespace, `%`, `/`, `?`, `#`, line breaks, emoji and letters of other scripts.
- If nothing is left, the separator is `-`.
- An empty string is kept as it is and joins the words with nothing between them.

```ts
slugify('مرحبا بالعالم', { separator: '_' }) // → 'مرحبا_بالعالم'
slugify('مرحبا بالعالم', { separator: '' }) // → 'مرحبابالعالم'
slugify('مرحبا بالعالم', { separator: ' ' }) // → 'مرحبا-بالعالم'
slugify('مرحبا بالعالم', { separator: '%20' }) // → 'مرحبا20بالعالم'
slugify('مرحبا بالعالم', { separator: ' / ' }) // → 'مرحبا-بالعالم'
slugify('مرحبا بالعالم', { separator: '😀_' }) // → 'مرحبا_بالعالم'
slugify('Vue RTL', { separator: 'é' }) // → 'vueértl'
slugify('Vue RTL', { separator: 'é', mode: 'ascii' }) // → 'vue-rtl'
```

Characters are kept or dropped, never rewritten, which is why `'%20'` leaves `20`. Letters and digits are dropped when they stand next to `-`, `.`, `_` or `~`: a separator that is part word and part punctuation would be read back as words, and slugifying the slug a second time would change it.

`lowercase` is `true` by default and only affects cased letters; Arabic has none.

```ts
slugify('دليل Vue RTL', { lowercase: false }) // → 'دليل-Vue-RTL'
```

## Length limit

`maxLength` is the longest result, counted in UTF-16 code units, the same count as `String.length`. The default is `80`. A longer slug is cut at the last separator that fits, so no word is left half-written.

```ts
const title = 'مرحبا بالعالم يا أصدقاء'

slugify(title) // → 'مرحبا-بالعالم-يا-اصدقاء'
slugify(title, { maxLength: 16 }) // → 'مرحبا-بالعالم-يا'
slugify(title, { maxLength: 13 }) // → 'مرحبا-بالعالم'
slugify(title, { maxLength: 12 }) // → 'مرحبا'
slugify(title, { maxLength: 4 }) // → 'مرحب'
```

The last line is the one exception: when the first word alone is longer than the limit there is no separator to cut at, so the word itself is cut. That cut never lands between the two halves of a surrogate pair. `Infinity` removes the limit; zero, a negative number, `NaN` and a non-number fall back to `80`, and a fraction is rounded down.

## Empty results and the fallback {#empty-results-and-the-fallback}

A title made only of punctuation, emoji or another script leaves nothing. `fallback` is returned, exactly as given, whenever the result is empty; the default is an empty string.

```ts
slugify('؟؟؟') // → ''
slugify('؟؟؟', { fallback: 'untitled' }) // → 'untitled'
slugify('🎉🎉', { fallback: 'untitled' }) // → 'untitled'
slugify(undefined, { fallback: 'untitled' }) // → 'untitled'
slugify(2024) // → ''
```

`slugify` never throws. Its type asks for a string, but data is not always what its type says: a first argument that is `undefined`, `null`, a number or an object returns the fallback, and a number is not converted to text. An option with a value of the wrong type falls back to its default.

## Options {#options}

```ts
interface SlugOptions {
  mode?: 'unicode' | 'ascii'
  separator?: string
  maxLength?: number
  lowercase?: boolean
  digits?: 'latin' | 'native'
  fallback?: string
}
```

| Option | Default | Description |
| --- | --- | --- |
| `mode` | `'unicode'` | `'unicode'` keeps Arabic-script and Latin-script letters. `'ascii'` writes Arabic-script letters and a few Latin letters with the tables above and drops Latin diacritics. |
| `separator` | `'-'` | String placed between words. Sanitised: only `-`, `.`, `_` and `~` are kept, or else the letters and digits the mode returns unchanged; `-` when nothing is left. An empty string joins the words directly. |
| `maxLength` | `80` | Longest result in UTF-16 code units. Cut at a separator, never inside a surrogate pair. `Infinity` removes the limit. |
| `lowercase` | `true` | Lowercase cased letters. |
| `digits` | `'latin'` | `'latin'` writes `0`–`9`; `'native'` keeps Arabic-Indic and Persian digits as typed. ASCII mode always writes `0`–`9`. |
| `fallback` | `''` | Returned as given when the result is empty or the input is not a string. |

## Following a title with useSlug

An editor form usually fills the slug from the title until the author edits the slug by hand, and from then on leaves it alone. `useSlug(source, options?)` holds that state. `source` and `options` can each be a plain value, a ref or a getter.

```ts
import { ref } from 'vue'
import { useSlug } from 'vue-rtl-kit'

const title = ref('مرحبا بالعالم')
const { slug, setManual, reset, isManual } = useSlug(title)

slug.value // → 'مرحبا-بالعالم'
title.value = 'إصدار Vue 3.5 الجديد'
slug.value // → 'اصدار-vue-3-5-الجديد'

setManual('ما الجديد في Vue')
slug.value // → 'ما-الجديد-في-vue'
isManual.value // → true
title.value = 'عنوان آخر'
slug.value // → 'ما-الجديد-في-vue'

reset()
slug.value // → 'عنوان-اخر'
isManual.value // → false
```

- `slug` is a read-only computed ref. While following, it is `slugify(source, options)`.
- `setManual(value)` stops following. `slug` becomes `slugify(value, options)`, so a hand-typed slug is cleaned by the same rules, and it no longer reads the source.
- `reset()` drops the manual value and follows the source again.
- `isManual` is a read-only computed ref: `true` between `setManual()` and `reset()`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSlug } from 'vue-rtl-kit'

const title = ref('')
const { slug, setManual, reset, isManual } = useSlug(title, { fallback: 'untitled' })

function onSlugChange(event: Event) {
  const field = event.target as HTMLInputElement
  setManual(field.value)
  field.value = slug.value
}
</script>

<template>
  <label>
    العنوان
    <input v-model="title">
  </label>
  <label>
    الرابط
    <input :value="slug" dir="auto" @change="onSlugChange">
  </label>
  <button type="button" :disabled="!isManual" @click="reset">
    اتبع العنوان
  </button>
</template>
```

The handler writes the cleaned slug back into the field, so the author sees what will be saved. `useSlug` holds only refs: it has no watchers, lifecycle hooks or DOM access, so it works during SSR and outside `setup()`. In Nuxt, import it from `vue-rtl-kit` yourself; it is not auto-imported.

## Slugs in links

An Arabic slug is a valid path segment. In the request it travels as percent-encoded UTF-8, which `new URL()` and `encodeURIComponent()` produce for you, and it decodes back to the same string:

```ts
const slug = slugify('إصدار Vue 3.5 الجديد')
const path = new URL(`/posts/${slug}`, 'https://example.com').pathname

path // → '/posts/%D8%A7%D8%B5%D8%AF%D8%A7%D8%B1-vue-3-5-%D8%A7%D9%84%D8%AC%D8%AF%D9%8A%D8%AF'
decodeURIComponent(path) // → '/posts/اصدار-vue-3-5-الجديد'
```

Slugs are not unique. The folding is lossy on purpose, and two posts can simply share a title, so check a new slug against the ones you already store and add a number or an id when it is taken.

See the [API reference](/api#slugify) for the full signatures.
