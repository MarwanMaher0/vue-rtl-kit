---
"vue-rtl-kit": minor
---

Add `formatOrdinal`, a Vue-free formatter for ranks, steps and floors. Spell out Arabic ordinals through 100 (`الطابق الثاني`, `الخطوة الحادية والعشرون`) with gender and definiteness options. The Arabic numeric form puts the article marker `الـ` and a space before the localized digits in string order (`الـ ١٥`), following the [CLDR Arabic ordinal example](https://www.unicode.org/cldr/charts/49/verify/numbers/ar.html#ar). It is a definite article, not a suffix, and appears to the right of the digits in RTL text. English, Persian and Hebrew have locale-specific numeric forms; other locales use localized digits alone.
