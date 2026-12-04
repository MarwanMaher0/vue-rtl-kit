---
"vue-rtl-kit": minor
---

Add CSV import for Arabic spreadsheets: pure, Vue-free `decodeCsvBytes(bytes, options?)` (byte order mark, then valid UTF-8, then Windows-1256, reporting the encoding used), `parseArabicCsv(text, options?)` (comma, semicolon, tab, or Arabic comma sniffed from the header row; quoted fields with line breaks and doubled quotes; bidi marks and outer spaces removed; never throws), `matchHeaders(headers, schema)` (Arabic or English header names matched through tashkeel, tatweel, alef and ya forms, and case, with `missing` and `unknown` lists), and `toNumber(cell)` (Arabic-Indic and Persian digits, Arabic decimal and thousands separators) in `src/csvimport.ts`, plus the SSR-safe `useCsvImport(schema, options?)` composable in `src/composables/useCsvImport.ts` with reactive status, header mapping, preview rows, per-row errors, the encoding and delimiter used, and `reset()`. Both `{ parseArabicCsv }` and `{ useCsvImport }` tree-shake under 1.5 kB gzip.
