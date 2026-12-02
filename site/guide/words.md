---
description: Spell integers and monetary amounts in Modern Standard Arabic words (tafqit) with gender agreement, exact decimal rounding, and built-in currencies.
---

# Arabic words (tafqit)

Use `numberToArabicWords` and `amountToArabicWords` to spell integers and monetary amounts in Modern Standard Arabic (*tafqit*) for invoices, receipts, cheques, and contracts. Both helpers are pure TypeScript with zero Vue imports, and `useArabicWords` exposes them as a reactive Vue composable.

## Spelling integers

`numberToArabicWords(value, options?)` accepts safe integers and `bigint` values from `-999_999_999_999_999` to `999_999_999_999_999`. Output uses one consistent nominative written style: unvocalized prose with tanwīn fatḥah (`ً`, `U+064B`) **only** on declinable accusative (*tamyīz*) nouns and adjectives (`ألفًا`, `مليونًا`, `ريالًا سعوديًا`, `هللةً`), and no kasratān or other harakat anywhere:

- **1 and 2** agree with `gender` (`واحد` / `واحدة`, `اثنان` / `اثنتان`).
- **3 to 10** take the opposite gender of the counted noun (`ثلاثة` for masculine, `ثلاث` for feminine). Feminine 8 is written unvocalized as `ثمان` when standalone or compound (`ثمان وعشرون`), and keeps its `ي` in construct before a plural noun (`ثماني هللات`) and in the teen (`ثماني عشرة`).
- **11 to 19** form compounds (`أحد عشر`, `اثنا عشر`, `إحدى عشرة`, `اثنتا عشرة`, `ثماني عشرة`).
- **Tens and compounds** join units before tens with `و` (`واحد وعشرون`, `إحدى وعشرون`).
- **Hundreds** default to `مئة` / `مئتان` / `ثلاثمئة`; pass `hundredAlef: true` to spell them with alef (`مائة` / `مائتان` / `ثلاثمائة`).
- **Scales** inflect across singular, dual, plural (3–10), and accusative singular (11–99) for thousands (`ألف` / `ألفان` / `آلاف` / `ألفًا`), millions, billions, and trillions.
- **Counts ending in 1 or 2 above a hundred** follow the standard cheque form: `101000` is `مئة ألف وألف`, `102000` is `مئة ألف وألفان`, `201000` is `مئتا ألف وألف`, and `101000000` is `مئة مليون ومليون`, whereas `103000` switches to the 3–10 plural `مئة وثلاثة آلاف`.
- **Negatives** prepend `negativePrefix` (default `'سالب'`); zero and `-0` always return `'صفر'`.

```ts
import { numberToArabicWords } from 'vue-rtl-kit'

numberToArabicWords(0) // → 'صفر'
numberToArabicWords(12) // → 'اثنا عشر'
numberToArabicWords(21, { gender: 'feminine' }) // → 'إحدى وعشرون'
numberToArabicWords(28, { gender: 'feminine' }) // → 'ثمان وعشرون'
numberToArabicWords(200, { hundredAlef: true }) // → 'مائتان'
numberToArabicWords(2025) // → 'ألفان وخمسة وعشرون'
numberToArabicWords(-11000) // → 'سالب أحد عشر ألفًا'
numberToArabicWords(BigInt(2_000_000)) // → 'مليونان'
numberToArabicWords(101000) // → 'مئة ألف وألف'
numberToArabicWords(102000) // → 'مئة ألف وألفان'
numberToArabicWords(103000) // → 'مئة وثلاثة آلاف'
numberToArabicWords(201000) // → 'مئتا ألف وألف'
numberToArabicWords(101000000) // → 'مئة مليون ومليون'
```

## Spelling monetary amounts

`amountToArabicWords(value, options)` spells both major and minor currency units using the grammatical gender and inflection of each unit: singular (`1` and `100+` multiples), dual (`2`), plural (`3`–`10`), and accusative singular (`11`–`99`, carrying tanwīn fatḥah on declinable nouns and adjectives, including `هللةً` and `بيسةً`), joined with `و`. Dual scale nouns and `مئتان` drop their trailing `ن` in construct state directly before the currency noun (`مئتا ريال سعودي`, `ألفا ريال سعودي`).

When a count above a hundred ends in `1` or `2`, the trailing singular or dual unit does **not** repeat the country adjective: `101 SAR` is `مئة ريال سعودي وريال واحد` and `102 SAR` is `مئة ريال سعودي وريالان`.

By default, `only: true` wraps the result with `فقط ... لا غير` as expected on cheques and formal invoices. Pass `only: false` for bare text.

```ts
import { amountToArabicWords } from 'vue-rtl-kit'

amountToArabicWords('1250.75', { currency: 'SAR' }) // → 'فقط ألف ومئتان وخمسون ريالًا سعوديًا وخمس وسبعون هللةً لا غير'
amountToArabicWords('12.500', { currency: 'KWD' }) // → 'فقط اثنا عشر دينارًا كويتيًا وخمسمئة فلس لا غير'
amountToArabicWords('0.208', { currency: 'OMR', only: false }) // → 'مئتان وثماني بيسات'
amountToArabicWords(2000, { currency: 'SAR', only: false }) // → 'ألفا ريال سعودي'
amountToArabicWords(101, { currency: 'SAR', only: false }) // → 'مئة ريال سعودي وريال واحد'
amountToArabicWords(102, { currency: 'SAR', only: false }) // → 'مئة ريال سعودي وريالان'
amountToArabicWords(101000, { currency: 'SAR', only: false }) // → 'مئة ألف وألف ريال سعودي'
```

## Built-in currencies

Each currency defines its minor-unit precision (2 or 3 decimal places), grammatical gender, and singular, dual, plural, and accusative forms:

| Code | Major unit | Minor unit | Minor digits |
| --- | --- | --- | --- |
| `SAR` | `ريال سعودي` (masculine) | `هللة` (feminine) | 2 |
| `AED` | `درهم إماراتي` (masculine) | `فلس` (masculine) | 2 |
| `EGP` | `جنيه مصري` (masculine) | `قرش` (masculine) | 2 |
| `KWD` | `دينار كويتي` (masculine) | `فلس` (masculine) | 3 |
| `BHD` | `دينار بحريني` (masculine) | `فلس` (masculine) | 3 |
| `OMR` | `ريال عماني` (masculine) | `بيسة` (feminine) | 3 |
| `QAR` | `ريال قطري` (masculine) | `درهم` (masculine) | 2 |
| `JOD` | `دينار أردني` (masculine) | `فلس` (masculine) | 3 |
| `USD` | `دولار أمريكي` (masculine) | `سنت` (masculine) | 2 |
| `EUR` | `يورو` (masculine) | `سنت` (masculine) | 2 |

Currency codes are matched case-insensitively (`'sar'` and `'SAR'` both work).

## Exact rounding and error handling

Binary floating-point multiplication turns values such as `2.675 * 100` into `267.49999999999994` and rounds them down. `amountToArabicWords` parses exact decimal strings (including scientific notation) and rounds half away from zero with integer arithmetic, carrying overflows cleanly into the major unit:

```ts
amountToArabicWords('0.005', { currency: 'SAR', only: false }) // → 'هللة واحدة'
amountToArabicWords('2.675', { currency: 'SAR', only: false }) // → 'ريالان سعوديان وثمان وستون هللةً'
amountToArabicWords('1.995', { currency: 'SAR', only: false }) // → 'ريالان سعوديان'
amountToArabicWords('0.0005', { currency: 'KWD', only: false }) // → 'فلس واحد'
amountToArabicWords('-0.004', { currency: 'SAR', only: false }) // → 'صفر ريال سعودي'
```

Both `numberToArabicWords` and `amountToArabicWords` throw `RangeError` with a descriptive message when given `NaN`, `Infinity`, out-of-range values, fractional numbers for `numberToArabicWords`, malformed decimal strings, or an unsupported currency code.

## Reactive composable

Use `useArabicWords(value, options?)` in Vue components when binding an amount or count field to a live tafqit preview. When `options` includes `currency`, it delegates to `amountToArabicWords`; otherwise it formats integers with `numberToArabicWords`.

While a user is typing an incomplete or invalid value (or when the value is `null`, `undefined`, or empty), `useArabicWords` returns `''` instead of throwing. It holds only a computed ref, reads no DOM, requires no plugin, and works during SSR. Import it explicitly in Nuxt.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useArabicWords } from 'vue-rtl-kit'

const total = ref('1250.75')
const currency = ref<'SAR' | 'KWD' | 'EGP'>('SAR')
const spelled = useArabicWords(total, () => ({ currency: currency.value }))
</script>

<template>
  <input v-model="total" inputmode="decimal">
  <p dir="rtl" lang="ar">{{ spelled }}</p>
</template>
```

See the [Arabic words API reference](/api#arabic-words) for all options and exported types.
