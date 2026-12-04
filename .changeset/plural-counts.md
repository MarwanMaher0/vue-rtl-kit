---
"vue-rtl-kit": minor
---

Add count-aware Arabic messages: `formatCount(n, forms, options)` picks the CLDR plural form with `Intl.PluralRules` and fills every `{n}` with the existing `formatNumber()` in `latn`, `arab` or `arabext`, isolating the number so it keeps its place inside RTL text. `pickForm(n, forms, locale)` returns the form alone, and `pluralCategory(n, locale)` returns the CLDR category.

- Arabic uses all six categories (`zero`, `one`, `two`, `few`, `many`, `other`); `forms` is keyed by category with `other` required, and a missing category falls back to `other`.
- The category uses the absolute value (`-3` is `few`) while the number keeps its sign. Fractions follow CLDR (Arabic fractions are `other`), and very large numbers work.
- `NaN`, `Infinity` and non-numbers never throw: they use `other` and the raw value, without number formatting or isolation. An empty `forms.other` returns `''`.
- `usePluralize(forms)` binds `formatCount`, `pickForm`, a computed `form` helper and the numbering system to the nearest `createRtl()` / `<RtlProvider>` locale and the configured numbering system. It holds only computed refs and closures, so it is SSR-safe and usable outside `setup()`.
- `{ formatCount }` and `{ usePluralize }` tree-shake under 1.5 kB gzip. Documented in the README, the English and Arabic API reference, and the new [plural counts guide](./site/guide/plural.md) ([العربية](./site/ar/guide/plural.md)) with an Arabic cart example, SEO metadata and LLM reference entries. No existing API changes.
