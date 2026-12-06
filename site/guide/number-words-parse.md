---
description: Parse Arabic number words from voice input, OCR and chat text back into numbers and currency amounts with parseArabicNumberWords, parseArabicAmount and useArabicNumberWords.
---

# Parsing Arabic number words

Voice input, OCR and chat text arrive as Arabic words, not digits. `parseArabicNumberWords` reads those words back into a number, `parseArabicAmount` reads a monetary amount into `{ ok, value, currency, minor, matched, rest }`, and `useArabicNumberWords` exposes both as computed refs. All three are pure or hold only computed refs: no network, no DOM access on the server, and no new dependency. The parser never throws; failures return a stable reason code.

## Quick start

```ts
import { parseArabicAmount, parseArabicNumberWords } from 'vue-rtl-kit'

parseArabicNumberWords('ألفان وخمسة وعشرون') // → { ok: true, value: 2025, matched: 'ألفان وخمسة وعشرون', rest: '' }
parseArabicNumberWords('خمسة تفاحات') // → { ok: true, value: 5, matched: 'خمسة', rest: 'تفاحات' }
parseArabicNumberWords('مرحبا') // → { ok: false, reason: 'no-match' }
parseArabicAmount('خمسة ريالات سعودية وخمسون هللة') // → { ok: true, value: 5.5, currency: 'SAR', minor: 50, matched: '…', rest: '' }
parseArabicAmount('ريال') // → { ok: true, value: 1, currency: 'SAR', minor: 0, matched: 'ريال', rest: '' }
```

## Grammar

The parser reads a leading number phrase and stops at the first token it cannot read, returning that remainder in `rest`. Tashkeel, tatweel, alef variants (`أ إ آ ٱ`), `ى`/`ی` and Arabic-Indic or Persian digits are folded before matching.

| Pattern | Example | Value | Notes |
| --- | --- | --- | --- |
| Zero | `صفر` | 0 | Stands alone. |
| Units (masculine) | `واحد`، `ثلاثة`، `ثمانية` | 1, 3, 8 | Masculine 3–10 end in `ة`. |
| Units (feminine) | `واحدة`، `ثلاث`، `ثمان` / `ثماني` | 1, 3, 8 | Feminine 3–10 are bare stems. |
| Teens | `أحد عشر`، `إحدى عشرة`، `ثماني عشرة` | 11, 11, 18 | Unit plus `عشر`/`عشرة`. |
| Tens and compounds | `عشرون`، `واحد وعشرون`، `إحدى وعشرون` | 20, 21, 21 | Case endings `ون`/`ين` both parse. |
| Hundreds | `مئة`، `ثلاثمئة`، `ثلاث مائة` | 100, 300, 300 | Both `مئة` and `مائة` spellings, joined or separate. |
| Dual forms | `ألفان`، `مئتان`، `مليونان` | 2000, 200, 2000000 | Also `ألفين`, `مئتين`, `مليونين`. |
| Construct forms | `ألفا ريال`، `مئتا ألف` | 2000, 200000 | The dual drops its `ن` before a noun. |
| Case endings | `أحد عشر ألفًا`، `اثنين وعشرين` | 11000, 22 | Accusative `ًا` and genitive `ين` forms. |
| Scales | `ثلاثة آلاف`، `ثلاثة ملايين`، `مليار` | 3000, 3000000, 1000000000 | Scales must strictly descend: trillion, billion, million, thousand. Scale groups are joined by `و`: bare adjacent scale words are not summed — the second scale is left in `rest` (`مليون ألف` → value 1000000, rest `ألف`). A repeated scale is allowed only as the bare cheque remainder after a hundred coefficient (`مئة ألف وألف` = 101000, as `numberToArabicWords` writes it); any other `و`-joined repeated scale is `invalid-sequence`. |
| Conjunction | `مئة وخمسة وعشرون` | 125 | `و` joins groups, standalone or attached (`وخمسة`). |
| Fractions | `نصف`، `ربع`، `ثلث`، `نصف مليون` | 0.5, 0.25, 1/3, 500000 | A fraction before a scale multiplies it; after a scale it takes that scale (`مليون ونص` = 1500000). |
| Decimals | `ثلاثة فاصلة خمسة`، `ثلاثة فاصلة خمسة وسبعون` | 3.5, 3.75 | After `فاصلة`, the decimal phrase is read by place value, so `فاصلة أربعة عشر` is `.14`. The digits after it take no sign and no second `فاصلة`: `خمسة فاصلة سالب ثلاثة` and `خمسة فاصلة فاصلة خمسة` fail with `invalid-sequence`. |
| Negatives | `سالب خمسة`، `ناقص ثلاثة`، `-٤٢` | -5, -3, -42 | Both negative words and a minus sign. A lone minus (hyphen-minus `-`, U+2212 `−` and en dash) is negative with or without a space: `- 5` and `− ٥` are -5. A dangling or doubled sign fails. |
| Mixed digits and words | `٣ آلاف وخمسة`، `5 آلاف`، `١٢٣` | 3005, 5000, 123 | Western, Arabic-Indic and Persian digits mix with words. |
| Egyptian spoken forms | `تلاتة`، `اتنين`، `ميتين`، `تلتمية`، `حداشر`، `تلتاشر`، `تمانين` | 3, 2, 200, 300, 11, 13, 80 | Egyptian teens (`…اشر`/`…تاشر`) and tens are included. Enabled when `dialects` includes the exact name `'egyptian'` (default). |
| Gulf spoken forms | `ثنتين`، `تنتين`، `ثلاثمية`، `ألف ونص` | 2, 2, 300, 1500 | Enabled when `dialects` includes the exact name `'gulf'` (default). |

Every integer that `numberToArabicWords` spells — in either gender and either hundred spelling — parses back to the same number, up to `999_999_999_999_999`.

## Failure reasons

| Reason | Meaning |
| --- | --- |
| `empty` | The text is empty, whitespace only, or not a string. |
| `no-match` | No number word or digit stands at the start of the text. |
| `invalid-sequence` | Number words appear in an impossible order or repeat a part. |
| `out-of-range` | The value exceeds `999_999_999_999_999`. |
| `unknown-currency` | `parseArabicAmount` found no resolvable currency unit. |

## Amounts

`parseArabicAmount` reuses the Arab currency names of `amountToArabicWords` (all ten: `SAR`, `AED`, `EGP`, `KWD`, `BHD`, `OMR`, `QAR`, `JOD`, `USD`, `EUR`): a major unit (`ريال`, `جنيه`, `درهم`, `دينار`, `دولار`, `يورو`), a country adjective (`سعودي`, `مصري`, `إماراتي`, `كويتي`, `بحريني`, `عماني`, `قطري`, `أردني`, `أمريكي`, …), and a minor unit (`هللة`, `قرش`, `فلس`, `بيسة`, `سنت`, or `درهم` for QAR), so `مئة دينار بحريني` is 100 BHD. The currency is resolved from `options.currency` first, then a country adjective, and otherwise from the unit itself: a bare major or minor unit resolves to the first currency in the built-in table that uses it — `ريال`→SAR, `جنيه`→EGP, `درهم`→AED, `دينار`→KWD, `هللة`→SAR, `قرش`→EGP, `فلس`→AED, `بيسة`→OMR, `سنت`→USD, `دولار`→USD, `يورو`→EUR —  so `parseArabicAmount('خمسون هللة')` is `{ ok: true, value: 0.5, currency: 'SAR', minor: 50, … }` and `خمسة ريال ونص` reads as 5.5 SAR. On success it returns `{ ok: true, value, currency, minor, matched, rest }` like the number parser, with any unmatched trailing text in `rest`. The `فقط … لا غير` wrapper is accepted. `minor` is the minor-unit count, so 75 halalas in SAR and 500 fils in KWD both read naturally. A phrase of minor units only (`خمسون فلسًا`) has no adjective in `amountToArabicWords` output, so pass `options.currency` to read it as KWD, BHD or JOD instead of the default AED.

## Reactive composable

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useArabicNumberWords } from 'vue-rtl-kit'

const heard = ref('مليون ونص')
const { value, amount, error } = useArabicNumberWords(heard)
</script>

<template>
  <div dir="rtl" lang="ar">
    <input v-model="heard" dir="rtl">
    <p>{{ value }} {{ amount }} {{ error }}</p>
  </div>
</template>
```

`value` is the parsed number or `null`, `amount` is the parsed amount or `null`, and `error` is the stable reason or `null`. `amount` comes from `parseArabicAmount` on the same text and options: for `خمسة جنيهات مصرية وخمسة قروش` it is `{ ok: true, value: 5.05, currency: 'EGP', minor: 5, matched: '…', rest: '' }`, for `خمسة ريالات سعودية وخمسون هللة` it is `{ ok: true, value: 5.5, currency: 'SAR', minor: 50, matched: '…', rest: '' }`, and it is `null` whenever the text is not a resolvable amount. The composable holds only computed refs, reads no DOM, and is SSR-safe. See the [Arabic words parse API reference](/api#arabic-words) for signatures.
