---
"vue-rtl-kit": minor
---

Add `normalizeNationalId`, `validateNationalId`, `parseNationalId`, `formatNationalId`, and the reactive `useNationalId` composable for Saudi (`SA`), Emirati (`AE`), Egyptian (`EG`), and Kuwaiti (`KW`) national identity numbers. Accepts Arabic-Indic and Persian digits, checks documented prefixes, real calendar dates, Egyptian governorate codes, and SA/AE Luhn and KW PACI weighted checksums, returns stable error reason codes (`length`, `characters`, `checksum`, `date`, `region`, `prefix`), and formats grouped IDs with `LRI`…`PDI` isolation for RTL text.
