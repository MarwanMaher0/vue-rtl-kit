---
"vue-rtl-kit": minor
---

Add Arabic number-words parsing: pure `parseArabicNumberWords` and `parseArabicAmount` in `src/wordsparse.ts` (zero Vue imports, never throws, stable reason codes) plus the reactive `useArabicNumberWords` composable. Parses MSA cardinals to `999_999_999_999_999` in both genders with dual, construct and case forms, Egyptian and Gulf spoken forms, fractions, `فاصلة` decimals, negatives and mixed digits, round-tripping every `numberToArabicWords` output; `parseArabicAmount` returns `{ ok: true, value, currency, minor, matched, rest }` for all ten built-in currencies, resolving bare units to the first currency that uses them.
