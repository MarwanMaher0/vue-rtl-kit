---
"vue-rtl-kit": minor
---

Add `encodeZatcaQr`, `decodeZatcaQr`, `validateVatNumber`, `checkVatConsistency`, and the reactive `useZatcaQr` composable for the ZATCA (Fatoora) phase 1 QR code of a Saudi tax invoice. `encodeZatcaQr` returns the Base64 text of TLV tags 1 to 5 with lengths counted in UTF-8 bytes, so Arabic seller names stay readable, writes the timestamp in UTC and the amounts with two decimals and ASCII digits, and throws a `RangeError` naming each field it cannot write. `decodeZatcaQr` returns the five values and a list of problems (`base64`, `truncated`, `unknown-tag`, `duplicate-tag`, `missing-tag`, `invalid-utf8`) and never throws. `validateVatNumber` checks for 15 digits starting and ending with `3` and accepts Arabic-Indic digits and spaces. `checkVatConsistency` compares the VAT total with the total at a rate (default 15%) within one halala. The library builds the payload text only; it does not draw the QR image and adds no QR dependency.
