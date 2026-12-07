---
"vue-rtl-kit": minor
---

Add script-aware word counting and reading-time estimation: pure, Vue-free `countWords`, `readingTime`, `formatReadingTime`, and `DEFAULT_WORDS_PER_MINUTE` in `src/readtime.ts`, plus the SSR-safe `useReadingTime` composable. Handles Arabic, Persian, Urdu, Hebrew, and Latin text (tashkeel, tatweel, clitics, Arabic punctuation, Arabic-Indic and Persian digits, URLs, emails, and ignored emoji), uses documented script-dependent reading speeds (`arab: 180`, `hebr: 195`, `latn: 238` WPM), strips HTML tags and `<script>`/`<style>`/`<code>`/`<pre>` blocks safely without a DOM, and formats all six Arabic CLDR plural categories plus English.
