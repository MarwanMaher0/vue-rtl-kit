---
"vue-rtl-kit": minor
---

Add `formatFileSize(bytes, options?)`, a pure locale-aware file size formatter (zero Vue imports) that stops hand-joined `(bytes / 1e6).toFixed(1) + ' MB'` labels from keeping Latin units and wrong digit shapes on Arabic upload widgets and download lists:

- Scales a `number` or `bigint` byte count to the largest unit whose value is at least 1 and returns the locale's own unit names, plural forms and digits: `1.5 ميغابايت`, `١٫٥ ميغابايت`, `1.5 MB`.
- `standard: 'si'` (the default, powers of 1000) formats through `Intl.NumberFormat` in `style: 'unit'` with the sanctioned units `byte`, `kilobyte`, `megabyte`, `gigabyte`, `terabyte` and `petabyte`. `standard: 'iec'` (powers of 1024) appends the documented Latin symbols `B`, `KiB`, `MiB`, `GiB`, `TiB`, `PiB` wrapped in LRI ... PDI so they stay left to right inside Arabic text.
- `unitDisplay` picks `'long'` (default), `'short'` or `'narrow'` names for si; the IEC symbols are fixed. `numberingSystem` picks `'latn'`, `'arab'` or any other CLDR numbering system.
- `maximumFractionDigits` defaults to 1, and to 0 for bytes; rounding is half away from zero, and a rounded value that reaches the next unit's size is carried into it and recomputed (999,999 bytes is `1 megabyte`, never `1,000 kilobytes`; 1,048,575 bytes with `standard: 'iec'` is `1 MiB`). Petabyte is the largest unit; bigger values stay in it.
- Zero is written in bytes and never carries a sign (`-0` included); a negative value keeps the locale's minus sign with its bidi mark. A `bigint` keeps its exact value above `Number.MAX_SAFE_INTEGER`.
- Invalid input (`NaN`, `Infinity`, a numeric string, an unknown `standard` or `unitDisplay`, a `maximumFractionDigits` outside 0–20) throws `TypeError` in development and returns an empty string in production.

Also exports the `FileSizeStandard` and `FormatFileSizeOptions` types. No existing API changes.