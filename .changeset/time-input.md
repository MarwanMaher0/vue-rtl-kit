---
"vue-rtl-kit": minor
---

Add `parseTimeInput`, `formatTimeOfDay`, `stepTime`, and the SSR-safe `useTimeInput` composable for time fields in Arabic and RTL forms. The parser reads `٣:٣٠ م`, compact `330`, `3.30 p.m.`, Arabic-Indic and Persian digits, `ص`/`م` and period words such as `عصرًا` and `ليلًا`, and reports `'empty'`, `'syntax'`, `'range'` or `'ambiguous'` without throwing. The formatter writes times with the locale's hour cycle and Arabic-Indic digits for Arabic locales, and the composable rewrites a valid time on blur and steps it with arrow and page keys.
