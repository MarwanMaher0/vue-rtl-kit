# Initials for avatars and short labels

An avatar needs two letters. The rule most projects start with is "first letter of the first two words", and for Arabic names it is wrong in three ways at once: it reads the definite article, it splits compound names, and it keeps the marks nobody sees.

```ts
const naive = (name) => name.trim().split(/\s+/).map(word => word[0]).slice(0, 2).join('')

naive('عبد الرحمن') // → 'عا'
naive('محمد بن سلمان') // → 'مب'
naive('الرضا') // → 'ا'
'مُحَمَّد'.slice(0, 2) // → 'مُ'
```

`عا` is `ع` plus the alef of `الرحمن`, not a person's initials. `مب` is the first name plus the particle `بن`. `الرضا` gives the article instead of `ر`. And a name pasted from a document carries tashkeel, tatweel and bidi controls that a slice keeps.

`getInitials` is a pure helper (zero Vue imports, no DOM access, no network) that normalises the name first and then picks the letters that belong to the person:

```ts
import { getInitials } from 'vue-rtl-kit'

getInitials('عبد الرحمن') // → { text: 'ع‌ر', letters: ['ع', 'ر'], dir: 'rtl' }
getInitials('محمد بن سلمان').text // → 'م‌س'
getInitials('فاطمة الزهراء').text // → 'ف‌ز'
getInitials('Jane Doe').text // → 'JD'
```

The first argument is the name. The second is optional; see [Options](#options).

## What every name goes through

These steps run for every call:

1. **NFKC normalisation, then the marks are removed.** Tashkeel and every other combining mark (the Arabic presentation forms of tashkeel included), tatweel (`U+0640`) and bidi marks (LRM, RLM, ALM, the embeddings, overrides and isolates) disappear without leaving a gap.
2. **The rest is split into runs of letters.** Whitespace, punctuation, digits and emoji separate words and are never chosen as a letter.
3. **Each word loses its definite article**, and the documented particles are skipped (see [The definite article](#the-definite-article) and [Compound names and particles](#compound-names-and-particles)).
4. **The compounds are folded into units**, and at most [`max`](#options) letters are taken from the first and the last remaining unit.

```ts
getInitials('مُحَمَّدٌ').text // → 'م'
getInitials('مـحـمـد').text // → 'م'
getInitials('مح\uFC5Eمد').text // → 'م'
getInitials('\u2066محمد\u2069').text // → 'م'
getInitials('مُحَمَّدٌ عَبْدُ الرَّحْمَنِ').text // → 'م‌ع'
getInitials('محمد 2024').text // → 'م'
getInitials('محمد 😀').text // → 'م'
```

Two ways of typing the same name give the same initials, so the avatar does not change when a name is pasted from a document.

## The definite article

The article is dropped from **any** word, not only the first one, in every spelling: `ال`, the hamza-alef forms `أل` `إل` `آل`, the alef wasla `ٱل`, and the Latin `al-`, `ad-` and `el-` with or without its hyphen. A letter has to follow, so a word that is only the article is never eaten away.

```ts
getInitials('الرضا').text // → 'ر'
getInitials('الحسن علي').text // → 'ح‌ع'
getInitials('محمد القاهرة').text // → 'م‌ق'
getInitials('ألرضا').text // → 'ر'
getInitials('إلرضا').text // → 'ر'
getInitials('آلرضا').text // → 'ر'
getInitials('ٱلرضا').text // → 'ر'
getInitials('إسلام').text // → 'إ'
getInitials('al-Rahman').text // → 'R'
getInitials('Al-Rahman').text // → 'R'
getInitials('alRahman').text // → 'R'
getInitials('al Rahman').text // → 'R'
getInitials('Albert').text // → 'A'
getInitials('el-Sayed').text // → 'S'
getInitials('el Sayed Ahmed').text // → 'SA'
getInitials('Elena').text // → 'E'
getInitials('Elias').text // → 'E'
```

`إسلام` is the test that the rule is not a blind prefix strip: its second letter is a sin, not a lam, so nothing is removed and the initial is the alef the name is written with. `Albert` starts with the same two letters as `Al`, but a lower-case letter follows, so it is a name, not the article. The article written as its own word (`ال رضا`, `آل راشد`, `al Rahman`) introduces the next word and is skipped, while a lone `ال` is a name and keeps its alef. `el-Sayed` is the same rule as `al-Rahman`: the article stands as its own word and introduces `Sayed`. `Elena` and `Elias` are the other side of it — the letter after `El` is lower-case, so they are names, and so is a lone `el`.

## Compound names and particles

Three compounds are documented as one unit, so the pieces are never picked apart:

- **`عبد` plus the next word.** `عبد الرحمن` gives `ع` and `ر`, and in `محمد عبد الرحمن` the compound is still the last unit, so the letters are `م` and `ع` instead of the naive `م` and `ر`. `عبدالرحمن`, written joined, is split into the same two parts.
- **`أبو` plus the next word.** `أبو بكر` gives `أ` and `ب`: the two words are one unit, so the given name is never cut in half. In `أبو بكر الصديق` the letters are `أ` and `ص` — the first name and the family name.
- **A name plus `ad-Din` / `al-Din`.** `الدين` typed without the shadda and `الدّين` with it both reduce to the same core `دين` once the article and the mark are gone, so `علاء الدين` gives `ع` and `د`, and in `جلال الدين حسن` the compound is the first unit and the letters are `ج` and `ح`. The Latin spelling works the same: `Jamal ad-Din` gives `JD`.

The honorific and kinship particles `bin`, `ibn`, `bint` and their Arabic-script spellings `بن`, `ابن`, `بنت` are skipped, so they never become an initial:

```ts
getInitials('عبد الرحمن').text // → 'ع‌ر'
getInitials('محمد عبد الرحمن').text // → 'م‌ع'
getInitials('أبو بكر').text // → 'أ‌ب'
getInitials('أبو بكر الصديق').text // → 'أ‌ص'
getInitials('علاء الدين').text // → 'ع‌د'
getInitials('جلال الدين حسن').text // → 'ج‌ح'
getInitials('محمد بن سلمان').text // → 'م‌س'
getInitials('خالد بن الوليد').text // → 'خ‌و'
getInitials('Ibn Khalid').text // → 'K'
getInitials('سيدي محمد', { skipWords: new Set(['سيدي']) }).text // → 'م'
```

The set is exported as `INITIALS_SKIP_WORDS`, so it can be read, spread into a larger set, or replaced through `options.skipWords`. Matching is whole-word and lower-cased, so a Latin set also matches `Ibn` and `IBN`.

## Choosing the letters

`max` (default `2`) is the most letters returned. The default takes the **first** and the **last** remaining unit — the first name and the family name, with the particles already gone. `1` is the first letter of the first unit, and `3` or more fills the middle units in reading order, up to the letters the name actually has.

```ts
const name = 'أحمد علي محمود'

getInitials(name, { max: 1 }).text // → 'أ'
getInitials(name).text // → 'أ‌م'
getInitials(name, { max: 3 }).text // → 'أ‌ع‌م'
getInitials('محمد عبد الرحمن', { max: 3 }).text // → 'م‌ع‌ر'
getInitials('نور', { max: 3 }).text // → 'ن'
getInitials('عبد الرحمن', { max: 1 }).text // → 'ع'
```

A `max` that is not a usable number (`0`, a negative value, `NaN`, `Infinity`) falls back to `2`, and a fraction is rounded down. A name with fewer units than `max` simply returns fewer letters; it never repeats a letter to fill the avatar.

Every chosen letter is upper-cased as it is picked, so the case of the input never reaches the avatar — and an Arabic letter is already its own upper case:

```ts
getInitials('john smith').text // → 'JS'
getInitials('mArY jOnEs').text // → 'MJ'
getInitials('محمد ali').text // → 'م‌A'
```

## Rendering the letters

`letters` is the list, `text` is that list joined, and `dir` is the direction to render it in: `'rtl'` when the **first** chosen letter is an Arabic-script letter, `'ltr'` otherwise. The first letter leads the run, so a name that starts Latin reads left to right even when an Arabic name follows it, and the Arabic letters behind it are still kept apart.

Arabic letters join to each other by default, so two initials in a row would shape into one connected blob. `text` therefore joins them with the **zero width non-joiner** (`U+200C`): the letters sit next to each other and render as two separate letters. Pass `separator` for anything else — a thin space, a space, or nothing.

```ts
getInitials('فاطمة الزهراء').dir // → 'rtl'
getInitials('Jane Doe').dir // → 'ltr'
getInitials('محمد Ali').dir // → 'rtl'
getInitials('Ali محمد').dir // → 'ltr'
getInitials('Smith محمد علي').dir // → 'ltr'
getInitials('محمد Ali').text // → 'م‌A'
getInitials('فاطمة الزهراء', { separator: '\u2009' }).text // → 'ف\u2009ز'
getInitials('Jane Doe', { separator: ' ' }).text // → 'J D'
```

The `dir` belongs on the element, so the letters are laid out right to left and the mixed run in `م‌A` resolves the way an Arabic reader expects:

```html
<span class="avatar" dir="rtl" lang="ar">م‌س</span>
```

## Empty and unusual input

`getInitials` never throws. A name made only of punctuation, digits or emoji leaves nothing to choose from, and a value that is not a string behaves the same way.

```ts
getInitials('😀🎉').text // → ''
getInitials('؟؟؟').text // → ''
getInitials('2024').text // → ''
getInitials('').text // → ''
getInitials('').letters // → []
```

## A stable colour

`initialsColor(name, palette?)` hashes the same normalised name with FNV-1a, so the same name always gets the same colour: `مُحَمَّد` and `محمد` share one, a server render matches the client render, and pasting a name with tashkeel does not recolour the avatar. With no palette the answer is an index from `0` to `INITIALS_COLOR_BUCKETS - 1` (8 buckets) for a palette of the application's own; with a palette the answer is `palette[hash % palette.length]`.

```ts
import { initialsColor } from 'vue-rtl-kit'

initialsColor('محمد') // → 3
initialsColor('مُحَمَّد') // → 3
initialsColor('محمد', ['#e', '#d', '#c', '#b']) // → '#b'
```

## Options {#options}

```ts
interface InitialsOptions {
  max?: number
  separator?: string
  skipWords?: ReadonlySet<string>
}
```

| Option | Default | Description |
| --- | --- | --- |
| `max` | `2` | Most letters returned: `1` is the first unit, `2` the first and the last unit, `3` and above also fill the middle units. A non-finite number or one below `1` falls back to `2`; a fraction is rounded down. |
| `separator` | `'\u200C'` between Arabic letters, `''` otherwise | Placed between the letters. `'\u2009'` gives a thin space, `' '` a space, `''` joins the letters directly. |
| `skipWords` | `INITIALS_SKIP_WORDS` | The words skipped instead of the default set (`bin`, `ibn`, `bint`, `بن`, `ابن`, `بنت`). Matched whole-word after normalisation and lower-cased. |

## Following a name with useInitials

`useInitials(name, options?)` is the composable for a form or a list. `name` and `options` each accept a plain value, a ref or a getter, and `initials`, `dir` and `color` follow them.

```ts
import { ref } from 'vue'
import { useInitials } from 'vue-rtl-kit'

const name = ref('عبد الرحمن')
const { initials, dir, color } = useInitials(name, { palette: ['#336699', '#993366'] })

initials.value.text // → 'ع‌ر'
dir.value // → 'rtl'
['#336699', '#993366'].includes(color.value) // → true

name.value = 'فاطمة الزهراء'
initials.value.text // → 'ف‌ز'

name.value = 'Jane Doe'
initials.value.text // → 'JD'
dir.value // → 'ltr'
```

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useInitials } from 'vue-rtl-kit'

const name = ref('')
const { initials, dir, color } = useInitials(name, { palette: ['#336699', '#993366'] })
</script>

<template>
  <label>
    الاسم
    <input v-model="name">
  </label>
  <span class="avatar" :dir="dir" :data-color="color">{{ initials.text }}</span>
</template>
```

`useInitials` holds only computed refs: no watchers, no lifecycle hooks and no DOM access, so the same values are computed on the server as in the browser and hydration matches. In Nuxt, import it from `vue-rtl-kit` yourself; it is not auto-imported.

See the [API reference](/api#initials) for the full signatures.