# Money in Arab currencies

`Intl.NumberFormat` knows symbols and ISO digits, but not the facts an Arab checkout needs. It has no Arabic unit names in the right number form, no subunit names such as halala, fils, qirsh or baisa, and no cash rounding. It also uses ISO digits where everyday practice differs: Iraqi dinars and Lebanese pounds are not paid in fractions. `vue-rtl-kit` adds a currency table and five Vue-free helpers in `src/money.ts`, plus the `useMoney` composable. No dependency is added.

## Currency facts

```ts
import { ARAB_CURRENCIES, currencyInfo } from 'vue-rtl-kit'

Object.keys(ARAB_CURRENCIES).length // → 20
currencyInfo('kwd').digits // → 3
currencyInfo('IQD').digits // → 0
currencyInfo('SAR').subunit.one // → 'هللة'
currencyInfo('OMR').subunit.one // → 'بيسة'
currencyInfo('MRU').subunitPerUnit // → 5
currencyInfo('AED').cashStep // → 0.25
currencyInfo('XAF') // → null
```

`ARAB_CURRENCIES` covers SAR, AED, EGP, KWD, BHD, OMR, QAR, JOD, IQD, LBP, MAD, DZD, TND, LYD, SDG, YER, SYP and MRU, plus USD and EUR. Each frozen entry has `code`, `digits`, `symbolAr`, `name` and `subunit` (four noun forms each), `subunitPerUnit` and `cashStep`. KWD, BHD, OMR, JOD, TND and LYD use 3 digits; IQD and LBP use 0. Any other code is formatted with 2 digits.

## Format an amount

```ts
import { formatMoney } from 'vue-rtl-kit'

formatMoney(1234.5, 'KWD', { numerals: 'arab' }) // → '\u200F١٬٢٣٤٫٥٠٠\u00A0د.ك.\u200F'
formatMoney(1234.5, 'IQD', { locale: 'en', style: 'code' }) // → 'IQD\u00A01,235'
formatMoney(1.005, 'SAR', { style: 'name', numerals: 'latn' }) // → '1.01 ريال'
formatMoney(11, 'SAR', { style: 'name', numerals: 'arab' }) // → '١١ ريالًا'
formatMoney(12.5, 'SAR', { style: 'words', numerals: 'arab' }) // → '١٢ ريالًا و٥٠ هللةً'
formatMoney(10.13, 'SAR', { style: 'name', numerals: 'latn', cash: true }) // → '10.15 ريال'
```

Options are `locale` (default `'ar'`), `style`, `numerals` and `cash`:

| `style` | Output |
| --- | --- |
| `'symbol'` (default) | `Intl.NumberFormat` currency symbol with the table digits |
| `'code'` | The ISO code instead of the symbol |
| `'name'` | The amount and the Arabic unit noun in its number form |
| `'words'` | Units and subunits joined by the conjunction `و` |

`numerals: 'auto'` keeps the locale's own digits; `'latn'` and `'arab'` override them, including a `-u-nu-` already in the tag. `cash: true` first rounds to `cashStep`. Amounts are numbers or decimal strings. They are rounded half away from zero through their decimal text, so `1.005` gives `1.01`, not `1.00`. Strings keep every digit: `'1000000000000000.0005'` KWD rounds to `…000.001`.

## Arabic number forms

The noun after a count depends on the count's last two digits. One and two need no digit.

| Amount | Form | `name` style |
| --- | --- | --- |
| 1 | singular with واحد | ريال واحد |
| 2 | dual | ريالان |
| 3–10 | plural | ٣ ريالات |
| 11–99 | accusative singular | ١١ ريالًا |
| 100, 101, 102 | singular | ١٠٠ ريال |
| 12.5 | decimal with singular | ١٢٫٥٠ ريال |

```ts
formatMoney(2, 'LBP', { style: 'name' }) // → 'ليرتان'
formatMoney(1, 'SYP', { style: 'name' }) // → 'ليرة واحدة'
formatMoney(5, 'KWD', { style: 'name', numerals: 'arab' }) // → '٥ دنانير'
formatMoney(2.02, 'SAR', { style: 'words' }) // → 'ريالان وهللتان'
formatMoney(7.25, 'OMR', { style: 'words', numerals: 'arab' }) // → '٧ ريالات و٢٥٠ بيسةً'
formatMoney(-3.05, 'EGP', { style: 'words', numerals: 'arab' }) // → 'سالب ٣ جنيهات و٥ قروش'
```

Negative amounts start with `سالب` in `name` and `words`. When the subunits are not a whole number of the named subunit, as with 1.30 ouguiya (5 khoums per ouguiya), `words` writes the decimal like `name`. Codes outside the table use `code` style for `name` and `words`.

## Split and round cash

```ts
import { roundCash, splitMoney } from 'vue-rtl-kit'

splitMoney('12.345', 'KWD') // → { negative: false, units: 12, subunits: 345 }
splitMoney(-1.005, 'SAR') // → { negative: true, units: 1, subunits: 1 }
splitMoney(1e15, 'KWD') // → { negative: false, units: 1e15, subunits: 0 }
splitMoney(NaN, 'SAR') // → null
roundCash(10.125, 'SAR') // → 10.15
roundCash(374, 'IQD') // → 250
roundCash(375, 'IQD') // → 500
roundCash(Infinity, 'SAR') // → null
```

`splitMoney` works in integer minor units, so `0.1 + 0.2` is 30 halalas. It returns `null` for NaN, Infinity, malformed strings and whole units above `Number.MAX_SAFE_INTEGER`. The cash steps reflect the smallest coin or note in common use, such as 5 fils in Kuwait and 250 dinars in Iraq. Use them for cash tills, not for card payments.

## Parse typed or pasted money

```ts
import { parseMoney } from 'vue-rtl-kit'

parseMoney('١٬٢٣٤٫٥٠ ر.س') // → { amount: 1234.5, currency: 'SAR', minor: 123450n, ambiguous: false }
parseMoney('-SAR 1,234.50').amount // → -1234.5
parseMoney('1.234,5', { currency: 'MAD', locale: 'ar-MA' }).amount // → 1234.5
parseMoney('١١ ريالًا و٥٠ بيسة').currency // → 'OMR'
parseMoney('١١ ريالًا') // → { amount: 11, currency: 'SAR', minor: 1100n, ambiguous: true }
parseMoney('١١ ريالًا', { currency: 'QAR' }).ambiguous // → false
parseMoney('12 دينار', { locale: 'ar-JO' }).currency // → 'JOD'
parseMoney('12 ر.س 13') // → null
```

`parseMoney` reads Arabic-Indic and Persian digits, the Arabic decimal separator `٫` and thousands separator `٬`, bidi marks, symbols, ISO codes and the noun forms written by `name` and `words`. A single `.` or `,` before exactly three digits follows the locale; otherwise it is the decimal point. `minor` is an exact `bigint`, and `amount` is rounded to the currency's digits.

Riyal, dinar, pound (جنيه), lira and dirham are used by several countries. When a shared name hides the country, `ambiguous` is `true` and `currency` is a guess: the `currency` option if it matches, else the locale's region, else the first match in the table. A subunit name can settle it: baisa means OMR. A code or symbol in the text wins over `options.currency`. Text with no amount, two amounts or contradicting currencies returns `null`.

## Follow the app locale

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useMoney } from 'vue-rtl-kit'

const currency = ref('SAR')
const { format, parse, info } = useMoney(currency, { style: 'words' })
const typed = ref('')
</script>

<template>
  <p>{{ format(1012.5) }}</p>
  <p>{{ info?.subunitPerUnit }}</p>
  <input v-model="typed" :placeholder="format(0, { style: 'symbol' })">
  <output>{{ parse(typed)?.amount }}</output>
</template>
```

`useMoney(currency, options?)` takes the currency and options as values, refs or getters. `format` and `parse` read the locale of the nearest `<RtlProvider>` or `createRtl()` unless `options.locale` is set. When `numerals` is not set, a `latn` or `arab` numbering system configured in `createRtl()` applies. `parse` assumes the bound currency. `info` is a computed table entry, and `locale` exposes the locale in use. The composable holds only computed refs, so it is SSR-safe and also works outside a component with `'ar'`.

## Edge cases

- **Never throws:** invalid amounts give `''` from `formatMoney` and `null` from `splitMoney`, `roundCash` and `parseMoney`. A malformed locale falls back to `ar`.
- **Zero and negative zero:** `-0.001` SAR rounds to zero and is not negative.
- **Halves:** `0.125` SAR is 13 halalas and `-0.125` is −13.
- **Large amounts:** `1e15` keeps every digit in all styles, and `parseMoney` reads it back.
- **Bidi:** symbol output from `Intl` includes RLM marks for RTL. Put amounts inside a `dir="rtl"` element or a [BidiText](/guide/bidi-text) isolate when they sit in English sentences.
