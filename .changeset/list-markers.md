---
"vue-rtl-kit": minor
---

Add Arabic list markers for contracts, regulations and religious editions. The Vue-free `toAbjad` writes 1–1999 as abjad numerals (حساب الجُمَّل) and `fromAbjad` reads them back; `listMarker(value, style, suffix?)` builds an abjad, hijai, Arabic-Indic or Latin marker with a hyphen, bracket, dot or no punctuation, isolated so it sits on the correct side of the number in RTL; and `counterStyleCss(name, style, suffix?)` returns a CSS `@counter-style` rule that lets a plain `<ol>` draw native abjad or hijai markers. The `v-arabic-list` directive, registered globally by `createRtl()`, applies a style to an `<ol>`, honours `start` and `reversed`, keeps native markers where the browser supports `@counter-style`, and draws its own markers through a `::before` rule where it does not, leaving each item's text content unchanged and restoring the styles it changed when the list is removed.
