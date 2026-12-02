# Wrong keyboard layout

A reader types `;jhf` into a search box that is meant for Arabic. The word in their head was `كتاب`, the operating system was sitting on the US layout, and the field received the characters that live under their fingers instead. Nothing matches, the results page is empty, and nobody says why.

Three exports close that gap:

- `convertLayout(text, { from, to })` maps a string between the US QWERTY layout and the Arabic (101) layout, key by key.
- `guessLayoutMistake(text, options?)` decides whether a string looks like one of these mistakes and what it was meant to be.
- `useLayoutFix(source, options?)` is the reactive version: `mistaken`, `suggestion` and `apply()` for a "did you mean …?" hint.

## convertLayout

```ts
import { convertLayout } from 'vue-rtl-kit'

convertLayout(';jhf', { from: 'us', to: 'ar' }) // → 'كتاب'
convertLayout(';jhf') // → 'كتاب'
convertLayout('كتاب', { from: 'ar', to: 'us' }) // → ';jhf'
convertLayout('hello 2024!', { from: 'us', to: 'ar' }) // → 'اثممخ 2024!'
convertLayout('Q', { from: 'us', to: 'ar' }) // → 'َ'
convertLayout('b', { from: 'us', to: 'ar' }) // → 'لا'
```

The table is Microsoft's Arabic (101) layout — the layout Windows installs for Saudi Arabia, Egypt, the Levant, Iraq and the Gulf — read key for key against a US keyboard:

- **Both layers.** `q` gives `ض` and `Q` gives the fatha `َ`. The Shift layer carries the rest of the harakat, the tatweel `ـ` and the Arabic punctuation `،` `؛` `؟`.
- **The lam-alef key.** `b` types two characters, `لا`, and the other lam-alef forms sit on Shift (`لآ`, `لأ`, `آ`).
- **Digits do not move.** `2024` is `2024` in either direction, and neither does an emoji or an Arabic-Indic digit `٢٠٢٤`: a character the two layouts do not share passes through unchanged, along with a space, a newline or a Hebrew letter.
- **The layout is not only letters.** Shift+9 is `)` on Arabic (101) and `(` on US, the period is Shift+`.` where `<` and `>` sit next to `[` and `]` — so `(` becomes `)` on the way in and comes back as `(`.

```ts
convertLayout('42', { from: 'us', to: 'ar' }) // → '42'
convertLayout('👋', { from: 'us', to: 'ar' }) // → '👋'
convertLayout('(', { from: 'us', to: 'ar' }) // → ')'
convertLayout('؟', { from: 'ar', to: 'us' }) // → '?'
```

Both directions are bijections, so converting back returns the original string, with one documented exception: the US sequence `gh` becomes `لا`, and `لا` comes back as the single key `b`.

```ts
convertLayout('gh', { from: 'us', to: 'ar' }) // → 'لا'
convertLayout('لا', { from: 'ar', to: 'us' }) // → 'b'
convertLayout('مرحبا بالعالم', { from: 'ar', to: 'us' }) // → 'lvpfh fhguhgl'
```

## guessLayoutMistake

```ts
import { guessLayoutMistake } from 'vue-rtl-kit'

guessLayoutMistake(';jhf') // → { mistaken: true, from: 'us', to: 'ar', converted: 'كتاب', score: 0.75 }
guessLayoutMistake('lvpfh') // → { mistaken: true, from: 'us', to: 'ar', converted: 'مرحبا', score: 1 }
guessLayoutMistake('اثممخ') // → { mistaken: true, from: 'ar', to: 'us', converted: 'hello', score: 0.75 }
guessLayoutMistake('hello world') // → { mistaken: false, from: 'us', to: 'ar', converted: 'hello world', score: 0.05 }
```

`converted` is the text to use: the conversion when `mistaken` is `true`, the original text when it is `false`, so it can be applied without checking the flag first. `from` and `to` say which way the conversion went, and `score` is the confidence in `[0, 1]`.

### How it decides

No network, no dictionary, no model — six rules:

1. **Short strings are not examined.** Fewer than `minLength` letters (default `3`) returns `mistaken: false` with `score: 0`.
2. **The script picks the direction.** Letters that are mostly Arabic mean `from: 'ar', to: 'us'`; anything else means the other way round. Text that mixes both scripts is returned untouched with `score: 0` — a bilingual query is intentional.
3. **The conversion should land in the target script.** The share of the converted letters that belong to it carries `0.4`.
4. **A known word after the conversion carries `0.35`** — one word from the small built-in list of very common Arabic and English short words and everyday technical tokens (`html`, `http`, `css`), or from your own `words`. `;jhf` converts to `كتاب`, which is in the Arabic list.
5. **A known word before the conversion takes `0.35` off.** That is what keeps `hello world`, `السلام عليكم` and your own vocabulary out of the hint.
6. **Latin letters that cannot be English carry `0.25`**: at least `4` letters, no vowel at all — `y` counts as a vowel — not written in capitals, and no known English word in the string (`hgjv`). Vowels separate `hello`, `crypt` and `rhythm` from a key-mash, a technical token such as `html` counts as a known English word rather than a mash, and capitals separate `HTTP` from one, which is also why URLs and e-mail addresses are safe: they always contain a vowel.

The sum is rounded to two decimals, and `0.6` or more is a mistake. Either kind of positive evidence clears that on its own — a known word gives `0.4 + 0.35 = 0.75`, a key-mash gives `0.4 + 0.25 = 0.65` — while correct text only scores the script share, or less when it already holds a known word.

```ts
guessLayoutMistake('hgjv') // → { mistaken: true, from: 'us', to: 'ar', converted: 'التر', score: 0.65 }
guessLayoutMistake('oqhv') // → { mistaken: false, from: 'us', to: 'ar', converted: 'oqhv', score: 0.4 }
guessLayoutMistake('oqhv', { words: ['خضار'] }) // → { mistaken: true, from: 'us', to: 'ar', converted: 'خضار', score: 0.75 }
```

The built-in list is deliberately tiny — it only has to say "this is a real word", never "this is the only word it could be". Pass your own search index through `words` and the same evidence applies to the vocabulary of your application.

### What is never flagged

Correct text, addresses, technical tokens and short strings stay as they are, with the original text in `converted`:

```ts
guessLayoutMistake('السلام عليكم') // → { mistaken: false, from: 'ar', to: 'us', converted: 'السلام عليكم', score: 0.05 }
guessLayoutMistake('https://example.com/docs?q=1') // → { mistaken: false, from: 'us', to: 'ar', converted: 'https://example.com/docs?q=1', score: 0.05 }
guessLayoutMistake('name@example.org') // → { mistaken: false, from: 'us', to: 'ar', converted: 'name@example.org', score: 0.4 }
guessLayoutMistake('ab') // → { mistaken: false, from: 'us', to: 'ar', converted: 'ab', score: 0 }
guessLayoutMistake('كتاب book') // → { mistaken: false, from: 'us', to: 'ar', converted: 'كتاب book', score: 0 }
guessLayoutMistake('HTTP') // → { mistaken: false, from: 'us', to: 'ar', converted: 'HTTP', score: 0.05 }
guessLayoutMistake('html') // → { mistaken: false, from: 'us', to: 'ar', converted: 'html', score: 0.05 }
guessLayoutMistake('rhythm') // → { mistaken: false, from: 'us', to: 'ar', converted: 'rhythm', score: 0.4 }
```

## The search box

`useLayoutFix` wraps `guessLayoutMistake` in a computed, so the hint appears and disappears while the reader types:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useLayoutFix } from 'vue-rtl-kit'

const query = ref(';jhf')
const { mistaken, suggestion, apply } = useLayoutFix(query)
</script>

<template>
  <input v-model="query" placeholder="ابحث…" />
  <p v-if="mistaken">
    هل تقصد:
    <button type="button" @click="query = apply()">{{ suggestion }}</button>؟
  </p>
</template>
```

`suggestion` is `''` while there is no mistake, so a template can render it without checking the flag, and `apply()` returns exactly what the hint showed:

```ts
import { ref } from 'vue'
import { useLayoutFix } from 'vue-rtl-kit'

const query = ref('hgjv')
const { mistaken, suggestion, apply } = useLayoutFix(query)

mistaken.value // → true
suggestion.value // → 'التر'
query.value = apply()
query.value // → 'التر'
mistaken.value // → false
```

Both arguments accept a value, a ref or a getter, and the result is recomputed only when one of them changes. The composable holds only computed refs — no watchers, no DOM, no lifecycle hooks — so it is safe during SSR and outside `setup()`.

## Options

| Option | Default | Description |
| --- | --- | --- |
| `minLength` | `3` | Fewest letters the text needs before it is examined at all. Below it the answer is always `mistaken: false` with `score: 0`, so a two-letter abbreviation is never corrected. |
| `words` | `[]` | Your own vocabulary — product names, categories, a search index. Entries are matched as whole words, case-insensitively, against the converted text (evidence of a mistake) and against the text as typed (evidence that it is already right). A phrase contributes each of its words. |

`convertLayout` takes `from` and `to`, the two layouts: `'us'` for US QWERTY and `'ar'` for Arabic (101). Both may be left out, and then default to the primary mistake, `{ from: 'us', to: 'ar' }`. A `guessLayoutMistake` text that is not a string — `null`, `undefined`, a value the field has not bound yet — is treated as an empty string and answered neutrally: `mistaken: false`, `converted: ''`, `score: 0`. Neither function throws on the value a live search box can hold.

```ts
guessLayoutMistake('hgjvs', { minLength: 6 }) // → { mistaken: false, from: 'us', to: 'ar', converted: 'hgjvs', score: 0 }
guessLayoutMistake('oqhv', { words: ['خضار طازج'] }) // → { mistaken: true, from: 'us', to: 'ar', converted: 'خضار', score: 0.75 }
```

Nothing here touches the network or a dictionary, and `src/layout.ts` has no DOM access and no Vue import, so both functions are SSR-safe on their own. See the [API reference](/api#layout) for the signatures.