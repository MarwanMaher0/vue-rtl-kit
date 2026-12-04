---
"vue-rtl-kit": minor
---

Add Saudi (`SA`) and Egyptian (`EG`) vehicle plate normalization, comparison, bidi-isolated formatting, and reactive Vue input support: pure, Vue-free `normalizePlate(input, options?)`, `formatPlate(plate, style?, options?)`, and `isSamePlate(a, b, options?)` in `src/plates.ts` plus the SSR-safe `usePlateInput(modelRef, options?)` composable in `src/composables/usePlateInput.ts`. Both `{ normalizePlate }` and `{ usePlateInput }` tree-shake under 1.5 kB gzip.
