---
title: Arabic list markers
description: Number Arabic clauses with abjad numerals or hijai letters, with the marker and its punctuation on the correct side in RTL, using listMarker, counterStyleCss, or the v-arabic-list directive.
---

# Arabic list markers

Arabic contracts, regulations and religious editions number their clauses two ways that browsers do not provide: abjad numerals (حساب الجُمَّل), where `ا` is 1, `ب` is 2 and `قيا` is 111, and the hijai letter sequence `ا، ب، ت، …`. Browsers offer `list-style-type: arabic-indic` and Latin styles only. A marker assembled by hand then tends to come out wrong in RTL: the hyphen or bracket drifts to the wrong side of the number, or a digit marker joins an item that begins with digits.

The helpers are Vue-free. Import them explicitly from `vue-rtl-kit`, including in Nuxt. See the [API reference](/api#list-markers).

## Abjad numerals {#abjad-numerals}

`toAbjad(value, options?)` writes an integer from 1 to 1999 with the standard values, largest value first. Pass `{ separator }` to place a space or a dot between the letters.

```ts
import { fromAbjad, toAbjad } from 'vue-rtl-kit'

toAbjad(1) // → 'ا'
toAbjad(26) // → 'كو'
toAbjad(66) // → 'سو'
toAbjad(100) // → 'ق'
toAbjad(111) // → 'قيا'
toAbjad(999) // → 'ظصط'
toAbjad(1446) // → 'غتمو'
toAbjad(1999) // → 'غظصط'
toAbjad(1446, { separator: ' ' }) // → 'غ ت م و'
fromAbjad('سو') // → 66
fromAbjad('غ. ت. م. و') // → 1446
fromAbjad('اب') // → null
fromAbjad('') // → null
```

| Letter | Value | Letter | Value | Letter | Value | Letter | Value |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ا` | 1 | `ي` | 10 | `ق` | 100 | `خ` | 600 |
| `ب` | 2 | `ك` | 20 | `ر` | 200 | `ذ` | 700 |
| `ج` | 3 | `ل` | 30 | `ش` | 300 | `ض` | 800 |
| `د` | 4 | `م` | 40 | `ت` | 400 | `ظ` | 900 |
| `ه` | 5 | `ن` | 50 | `ث` | 500 | `غ` | 1000 |
| `و` | 6 | `س` | 60 |  |  |  |  |
| `ز` | 7 | `ع` | 70 |  |  |  |  |
| `ح` | 8 | `ف` | 80 |  |  |  |  |
| `ط` | 9 | `ص` | 90 |  |  |  |  |

Each value is written with one letter, so a numeral never repeats a letter and the letters run from the largest value down: 30 is `ل`, 38 is `لح`, and 1999 is `غظصط`. `toAbjad` throws `RangeError` for anything outside 1 to 1999, including fractions and `NaN`.

`fromAbjad(text)` reads a numeral back. It ignores spaces, tashkeel, tatweel and the separators `.`, `,`, `،`, `٬` and `·` between the letters, and accepts the alef variants `أ`, `إ`, `آ` and `ٱ` and the ya `ى`. It returns `null` for empty text, other characters, letters that repeat or are out of abjad order, and values above 1999.

## Marker text {#marker-text}

`listMarker(value, style, suffix?)` returns the text of one marker. The styles are `'abjad'`, `'hijai'`, `'arabic-indic'` and `'latin'`. The suffix is `'-'` by default, `')'`, `'.'`, or `'none'`.

| Style | 1 | 5 | 28 | 29 | 111 |
| --- | --- | --- | --- | --- | --- |
| `'abjad'` | `ا` | `ه` | `كح` | `كط` | `قيا` |
| `'hijai'` | `ا` | `ج` | `ي` | `اا` | `تو` |
| `'arabic-indic'` | `١` | `٥` | `٢٨` | `٢٩` | `١١١` |
| `'latin'` | `1` | `5` | `28` | `29` | `111` |

`hijai` uses the letters of the [alphabet index](/guide/alphabet-index). After the 28th it continues with two letters, `اا`, `اب`, `ات`, as spreadsheet columns do. Values that `abjad` cannot write, including 0 and 2000, fall back to Arabic-Indic digits, the same as the CSS rule below.

The returned string is in logical order, number first and punctuation after it, wrapped in a right-to-left isolate (`U+2067` … `U+2069`). In RTL display the number is therefore read first, at the right, and its punctuation follows on its left, next to the item's text. The isolate keeps the punctuation from taking the direction of the item's text or from joining a number at the start of the item, as in `2024 تقرير`.

The isolate characters `U+2067` and `U+2069` are part of the returned string, so do not compare it with a plain string: `listMarker(1, 'abjad')` is not equal to `'ا-'`. Compare markers with other `listMarker` results, or remove the first and last character first. `listMarker` throws `RangeError` for a value that is not an integer and for a style or suffix outside the four of each.

```ts
import { listMarker } from 'vue-rtl-kit'

listMarker(1, 'abjad') // → '\u2067ا-\u2069'
listMarker(3, 'hijai', ')') // → '\u2067ت)\u2069'
listMarker(29, 'hijai') // → '\u2067اا-\u2069'
listMarker(5, 'arabic-indic') // → '\u2067٥-\u2069'
listMarker(5, 'latin', 'none') // → '\u20675\u2069'
listMarker(2000, 'abjad') // → '\u2067٢٠٠٠-\u2069'
```

## CSS counter styles {#css-counter-styles}

`counterStyleCss(name, style, suffix?)` returns a CSS `@counter-style` rule. Put it in a stylesheet and set `list-style-type` to the same name on a plain `<ol>`, and the browser draws the markers itself.

```ts
import { counterStyleCss } from 'vue-rtl-kit'

const css = counterStyleCss('contract-clauses', 'abjad')
const style = document.createElement('style')
style.textContent = css
document.head.appendChild(style)
```

```css
@counter-style contract-clauses {
  system: additive;
  additive-symbols: 1000 "غ", 900 "ظ", …, 10 "ي", 9 "ط", …, 1 "ا";
  range: 1 1999;
  fallback: arabic-indic;
  suffix: "- ";
}
```

```html
<ol dir="rtl" style="list-style-type: contract-clauses" start="4">
  <li>تلتزم الأطراف…</li>
</ol>
```

The abjad rule is additive and limited to 1–1999; other values use its `fallback`, the browser's `arabic-indic` style. The `hijai` rule uses the alphabetic system, which continues with two letters after the 28th. The `arabic-indic` and `latin` rules extend the browser's presets to supply the suffix. The suffix always ends with a space, as the browser's own styles do. `counterStyleCss` throws `RangeError` for a name that is not a CSS identifier.

## The v-arabic-list directive {#v-arabic-list}

`vArabicList` applies a style to an `<ol>` and keeps its `start` and `reversed` attributes. A bare directive means abjad with a hyphen; pass a style name or `{ style, suffix }`.

```vue
<script setup>
import { vArabicList } from 'vue-rtl-kit'
</script>

<template>
  <ol v-arabic-list dir="rtl">
    <li>البند الأول</li>
    <li>البند الثاني</li>
  </ol>

  <ol v-arabic-list="{ style: 'hijai', suffix: ')' }" dir="rtl" reversed :start="clauses.length">
    <li v-for="clause in clauses" :key="clause.id">{{ clause.text }}</li>
  </ol>
</template>
```

`createRtl()` registers the directive as `v-arabic-list` unless `registerGlobals` is `false`; otherwise register `vArabicList` with `app.directive('arabic-list', vArabicList)`. It does nothing on other elements.

- **Browsers with `@counter-style`** (Chrome 91, Firefox 33, Safari 17) keep native markers. The directive adds one stylesheet per document with the rules it needs, names the rule in `list-style-type`, and reserves `2.5em` of `padding-inline-start` when the list has none, because native markers are drawn in that padding and a CSS reset such as `ol { padding: 0 }` pushes them outside the list.
- **Older browsers** get a marker drawn before the text of each item. The directive writes the `listMarker` text to a `data-arabic-list-marker` attribute on the `<li>`, and a `::before` rule in its stylesheet renders it. Nothing is added to the item's content, so `textContent`, copy and paste, and find in page see only the item's own text. The marker hangs in a `2.5em` indent on the inline-start side, so it stays on the right of the text in RTL. Items added or reordered by Vue are marked again.
- **SSR** only names the counter style in the `style` attribute. Add `counterStyleCss('vue-rtl-kit-abjad', 'abjad')` to your global styles to get abjad markers in the server HTML before hydration; without the rule the list shows its default numbers until the directive runs.

When the list is removed, the directive puts back the list's `list-style-type` and padding and the padding and indent of each item, and removes the marker attributes. The shared stylesheet stays for the next list.

The directive's rule names are `vue-rtl-kit-<style>` for the hyphen and `vue-rtl-kit-<style>-paren`, `-period` or `-none` for the other suffixes. Reserve them for the directive.

Both modes place markers on the inline-start side, following the list's `dir`. In an LTR list the marker is on the left; its text still reads right to left.

## Sources

- Abjad values: [Ḥisāb al-jummal (Wikipedia)](https://en.wikipedia.org/wiki/Abjad_numerals).
- Counter style systems, `range` and `fallback`: [CSS Counter Styles Level 3](https://www.w3.org/TR/css-counter-styles-3/).
- Marker boxes and `@counter-style` support: [CSS Lists and Counters Module Level 3](https://www.w3.org/TR/css-lists-3/).

Browser versions come from [caniuse for `@counter-style`](https://caniuse.com/mdn-css_at-rules_at-counter-style).
