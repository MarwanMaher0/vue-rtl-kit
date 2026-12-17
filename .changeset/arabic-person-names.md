---
"vue-rtl-kit": minor
---

Add `parseArabicName`, `formatArabicName`, `nameSortKey` and the SSR-safe `useArabicName` composable for Arabic full names. Split a name into given name, father, grandfather and family name with `abd` compounds, `bin`/`ibn`/`bint` nasab, `abu`/`umm` kunyas and `al-`/`آل` prefixes, with Gulf, Levant, Egypt and Maghreb styles. Rebuild it in given-family, family-given or full order, short or with initials, using bidi isolates only when Arabic and Latin parts mix. Sort by family then given name with keys that are equal for variant spellings. Both `{ parseArabicName }` and `{ useArabicName }` tree-shake under 3 kB gzip, with no new dependency.
