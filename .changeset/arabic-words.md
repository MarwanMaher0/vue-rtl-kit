---
"vue-rtl-kit": minor
---

Add Arabic number and currency spell-out (tafqit): pure `numberToArabicWords` and `amountToArabicWords` (zero Vue imports, SSR-safe, under 2 kB gzip each) plus the reactive `useArabicWords` composable. Supports Modern Standard Arabic grammar for masculine and feminine counted nouns from `-999_999_999_999_999` to `999_999_999_999_999` (including `bigint`), configurable negative prefix and `مئة`/`مائة` spelling, exact decimal rounding without floating-point error, `فقط ... لا غير` wrapping, and ten built-in currencies (`SAR`, `AED`, `EGP`, `KWD`, `BHD`, `OMR`, `QAR`, `JOD`, `USD`, `EUR`) including 3-digit minor units.
