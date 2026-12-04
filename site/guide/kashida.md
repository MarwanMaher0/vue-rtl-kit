# Justifying Arabic headings with kashida

A heading such as `شمس الصباح` can gain width *inside* the words: `شـمس الصـباح`. A kashida extends an existing letter join with a tatweel (`ـ`, U+0640); the space between the words stays the same. Keep the original title for storage and search, and use the extended string for display.

## Examples from Arabic headings {#headings}

With room for one tatweel per word, these headings gain width at different letters. In `المسافر`, the join after `س` takes precedence over the earlier join after `ل`.

| Original heading | With kashida |
| --- | --- |
| دليل المسافر | دلـيل المسـافر |
| أخبار السوق | أخـبار السـوق |
| مستقبل المدن العربية | مسـتقبل الـمدن الـعربية |

## Fit a single-line Vue heading {#vue-heading}

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useKashidaJustify } from 'vue-rtl-kit'

const heading = ref<HTMLElement | null>(null)
const title = ref('مستقبل المدن العربية')
const displayTitle = useKashidaJustify(heading, title, { targetUnits: 320 })
</script>

<template>
  <h2 ref="heading" lang="ar" dir="rtl" class="headline">{{ displayTitle }}</h2>
</template>

<style scoped>
.headline { white-space: pre; }
</style>
```

Use a **text-only, single-line** heading whose width comes from its container, not from its text. `displayTitle` is a read-only string ref. During SSR it contains exactly `title.value`. After mount, `useKashidaJustify` measures with the heading’s font on a detached canvas and writes the fitted line to `heading.textContent`; binding the ref also renders the title on the server. A `ResizeObserver` tracks changes to the content box (excluding padding and borders); changing the title also recalculates the result. The optional `targetUnits` caps the measured content width in pixels: a 280 px heading with a 320 px cap uses 280 px, not 320. Omit the option to use the full content width.

The result can be shorter than the box. It does not shrink text that is already too wide, lay out a paragraph, or measure icons and inline markup.

## Choose a join within a word {#joining-rules}

`kashidaPoints(word)` returns insertion offsets for JavaScript `slice` (UTF-16 code units), measured in the word **after removing existing tatweels**. It considers only adjacent letters in the supported standard Arabic alphabet. In logical input order the first letter must join to the next; the second can be right-joining. Do not insert after alef, dal, dhal, ra, zay, waw, ta marbuta, or a standalone hamza. Thus `بد` can become `بـد`, but `دب` cannot be stretched. There is no insertion between lam and alef (`لا`, `لآ`, `لأ`, `لإ`, `لٱ`), next to a combining mark, or across a digit, punctuation, or non-Arabic letter.

Eligible positions are ranked **after `س` or `ش` first, after `ص` or `ض` second, then all other joins**. Within each group, the earlier position in the input comes first; there is no visual reordering.

```ts
import { kashidaPoints, stretchWord } from 'vue-rtl-kit'

kashidaPoints('مسـتقبل') // [2, 1, 3, 4, 5] in 'مستقبل'; after س is first
kashidaPoints('لأ')      // []
kashidaPoints('بِت')     // [] — the kasra is not skipped to make a join
stretchWord('شمس', 3)    // 'شــمـس' — offsets 1, 2, then 1 again
stretchWord('شــمـس', 1) // 'شـمس', not a fourth tatweel
```

`stretchWord(word, count)` replaces prior tatweels with the requested count, cycling through the priority list. If there are no eligible positions, it preserves the exact original word.

## Measure the whole line {#measure-line}

```ts
import { justifyLine } from 'vue-rtl-kit'

// Count code units here so the example has the same result in every font.
const units = (line: string) => line.length
justifyLine('شمس  الصباح', 13, units)  // { text: 'شـمس  الصـباح', added: 2 }
justifyLine('شــمس', 3, units)         // { text: 'شمس', added: 0 }
justifyLine('شــمس', 20, () => 3)      // { text: 'شــمس', added: 0 }
```

`justifyLine(text, targetUnits, measure)` starts from text stripped of tatweels and preserves all whitespace, including repeated spaces. It visits eligible words in logical order, inserting one tatweel per word per round, up to **three per word**. Pass a target in the same units as `measure`; for pixels, measure the whole candidate line in its display font, not the width of an isolated tatweel. Arabic shaping can change the width of neighboring letters.

- **It fits:** `added` is the number inserted relative to the clean text, not the net change from the input. If the next candidate would exceed the target, the last fitting line wins; an exact fit is accepted.
- **No fill needed:** if the clean line has eligible joins but already meets or exceeds the target, the result is the clean line with `added: 0`.
- **No safe result:** if no join is eligible, `measure` throws, or a candidate measurement fails to grow, the result is the exact original text (including prior tatweels) with `added: 0`, not a partially stretched line.

See the [kashida API reference](/api#kashida) for signatures.
