# Arabic web fonts

A headline can wrap onto a second line when the web font replaces the system font. Give the browser a suitable local face from the first render, then match its dimensions to the web font. Separately, serve a smaller file for the scripts the page actually uses.

## Start with the stack {#stack}

```ts
import { arabicFontStack } from 'vue-rtl-kit'

arabicFontStack('Cairo')
// "Cairo", "Segoe UI", "Tahoma", "Noto Naskh Arabic", "Noto Sans Arabic", "Geeza Pro", "Droid Arabic Naskh", sans-serif
arabicFontStack('serif', { system: false, generic: 'serif' }) // → '"serif", serif'
```

Pass a single name or a list in preference order, not a comma-separated CSS expression. `system: false` skips the six system names. `quoteNames: false` leaves simple names bare but still quotes a name that would parse as a generic, a CSS-wide keyword or multiple families. `generic` defaults to `sans-serif` and is always last.

## Serve smaller files {#subsets}

Prepare an Arabic WOFF2 subset at build time, keeping Arabic shaping and mark positioning. For a mixed page, let a separate Latin family handle English instead of putting two large files under the same face.

```ts
import { arabicFontFaceCss, arabicFontStack } from 'vue-rtl-kit'

const css = arabicFontFaceCss({
  family: 'Cairo',
  files: [
    { src: '/fonts/cairo-ar.woff2', weight: 400 },
    { src: '/fonts/cairo-ar (bold).woff2', weight: 700 },
  ],
})
const stack = arabicFontStack(['Cairo', 'My Latin'])
```

Put `css` in a stylesheet and use `stack` as `font-family`. The default `font-display: swap` keeps text visible while loading. The browser uses `unicode-range` to decide **whether to fetch** a file; it still downloads the entire file. The library does not subset binaries or supply fonts.

- `arabic` (default): `U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F`. This includes joining and direction controls.
- `arabic-latin`: also `U+0000-00FF`. Choose this for a single file that covers both scripts.
- `none`: no `unicode-range` restriction.

Files with the same weight and style are alternatives in one `src` list. Put the preferred format first. The defaults are `400` and `normal`; a variable font can use `weight: '200 900'`. Known extensions supply the format; set `format` explicitly for URLs without one. Supply raw names and trusted URLs, not `url(...)` expressions. Quotes, backslashes, spaces and parentheses are handled for you. Empty names and sources, braces, semicolons and line breaks throw `TypeError`.

## Match a local fallback {#metrics}

Take the metrics from the actual files in font units. These sample numbers illustrate the calculation, not measurements for Cairo or Tahoma.

```ts
import { arabicFontFaceCss, arabicFontStack, fontFallbackMetrics } from 'vue-rtl-kit'

const target = { unitsPerEm: 1000, ascent: 800, descent: -200, lineGap: 50, xWidthAvg: 500 }
const local = { unitsPerEm: 2000, ascent: 1400, descent: -450, lineGap: 150, xWidthAvg: 800 }
const metrics = fontFallbackMetrics(target, local)
// { sizeAdjust: 125, ascentOverride: 64, descentOverride: 16, lineGapOverride: 4 }
const css = arabicFontFaceCss({
  family: 'Cairo', files: [{ src: '/fonts/cairo-ar.woff2' }],
  fallback: { family: 'Tahoma', ...metrics },
})
const stack = arabicFontStack(['Cairo', 'Cairo Fallback'])
```

`sizeAdjust` compares average widths divided by each font's units per em. The other percentages use the target ascent, absolute descent and line gap divided by the adjusted em. The generated `Cairo Fallback` face uses `local("Tahoma")` so the overrides don't change Tahoma elsewhere. If it isn't installed, the browser continues down the stack. Average widths reduce layout shifts but cannot guarantee identical Arabic shaping.

## Use Vue or Nuxt {#vue}

In Nuxt, import the composable explicitly and pass `head` to `useHead`. In Vue, use the same object with your app's head manager. The composable inserts no elements itself.

```vue
<script setup lang="ts">
import { useArabicFont } from 'vue-rtl-kit'

const { stack, ready, head } = useArabicFont({
  family: 'Cairo',
  files: [{ src: '/fonts/cairo-ar.woff2' }],
  preload: true,
})
useHead(head)
</script>

<template>
  <p dir="rtl" lang="ar" :style="{ fontFamily: stack }" :data-font-ready="ready">
    مرحبا بالعالم
  </p>
</template>
```

`head` includes `style` and `link` arrays. If your renderer needs a flat list instead, use `headTags` (style with `innerHTML`, links with `href`, `as`, `rel`, `crossorigin` and optional `type`). `css` is the raw stylesheet. Supply `fallback` as above and the alias is included in `stack` automatically. `preload` defaults to `false`; set it only for critical faces because it fetches the first source for each weight/style even without matching text. Duplicate URLs are linked once.

## Check readiness {#detection}

Keep the text visible regardless of `ready`. The ref starts false during SSR and hydration. After mount the composable probes the family with `مرحبا بالعالم`. To check a different sample directly:

```ts
import { detectFontSupport } from 'vue-rtl-kit'

const { loaded, via } = await detectFontSupport('Cairo', { text: 'الرياض', timeout: 1500 })
```

`via: 'fontfaces'` means `document.fonts.load` matched at least one face if `loaded` is true. No match, failure or timeout (default 3000 ms) returns false. `via: 'check'` is the best-effort fallback when only `document.fonts.check` is available; it cannot prove glyph coverage. Without either method, including on the server, the result is `{ loaded: false, via: 'none' }`. See the [API reference](/api#fonts).
