---
"vue-rtl-kit": minor
---

Add pure, Vue-free Arabic harakat helpers (`stripHarakat`, `inspectHarakat`, `normalizeHarakat`, `hasHarakat`) in `src/harakat.ts` and the SSR-safe reactive `useHarakat` composable in `src/composables/useHarakat.ts`. Strip diacritics with `keep`, `quranic`, `tatweel` and `daggerAlef` options; inspect vowelling coverage, missing sun-letter shadda and UTF-16 issue offsets (`orphan-mark`, `double-vowel`, `order`, `mark-on-non-letter`); and normalize combining mark order (`shadda-first` or `vowel-first`) without altering base letters, bidi controls, joiners or Quranic marks.
