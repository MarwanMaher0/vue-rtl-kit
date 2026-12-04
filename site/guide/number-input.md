# Localized number input

Arab users type prices and quantities with Arabic-Indic (`٠–٩`) or Persian (`۰–۹`) digits, the Arabic decimal separator (`٫`, `U+066B`), the Arabic thousands separator (`٬`, `U+066C`), or a mix of Arabic and Western ASCII characters. Native `<input type="number">` fields reject or corrupt these inputs, and pasting a formatted currency amount such as `١٬٢٣٤٫٥٠ ر.س` fails outright.

`normalizeNumericInput` and `formatWhileTyping` are pure, Vue-free helpers in `src/numberinput.ts`, and `useNumberInput` binds them to a Vue `<input>` with live grouping, caret preservation, paste sanitization, `min`/`max` clamping on blur, and LTR isolation inside RTL forms.

## Normalize mixed numeric text

`normalizeNumericInput(text, options?)` keeps only characters that can belong to a number, converts any digit system (Western, Arabic-Indic, Persian, fullwidth, or the locale's own numbering system) to ASCII `0–9`, maps both Arabic separators (`٫` and `٬`) and the locale's separators to a canonical form, and returns `{ value, text, valid }` without throwing.

```ts
import { normalizeNumericInput } from 'vue-rtl-kit'

normalizeNumericInput('١٬٢٣٤٫٥٠ ر.س', { locale: 'ar-SA' })
// { value: 1234.5, text: '1234.50', valid: true }

normalizeNumericInput('1٬٢۳4.5٦', { locale: 'ar-EG' })
// { value: 1234.56, text: '1234.56', valid: true }

normalizeNumericInput('−۱٬۲۳۴٫۵۶۷', { locale: 'fa-IR', maxFractionDigits: 2 })
// { value: -1234.56, text: '-1234.56', valid: true }

normalizeNumericInput('-50', { allowNegative: false })
// { value: 50, text: '50', valid: true }

normalizeNumericInput('١٬٢٣٤٫٥٠', { locale: 'ar-EG', maxFractionDigits: 0 })
// { value: 1234, text: '1234', valid: true }
```

Dots attached to letters — such as currency abbreviations `ر.س`, `ج.م.`, or `S.R.` — are ignored rather than mistaken for a decimal point. Partial typing states such as `'-'`, `'.'`, or `'12.'` preserve their canonical `text` while reporting `valid: false` until a finite number is present (`'12.'` parses as `12`).

| Option | Type | Default | Behavior |
| --- | --- | --- | --- |
| `locale` | `string` | `'en'` | BCP-47 locale tag whose decimal, grouping, and minus symbols are read via `Intl.NumberFormat`. |
| `numberingSystem` | `NumberingSystem` | locale default | Additional numbering system (`'latn'`, `'arab'`, `'arabext'`, `'deva'`, `'beng'`, …) whose digits and separators are recognized. |
| `allowNegative` | `boolean` | `true` | Allow a leading ASCII `-`, Unicode minus `−` (`U+2212`), or the locale's minus sign. Set `false` to strip all minus signs. |
| `maxFractionDigits` | `number` | unlimited | Truncate fraction digits to at most this count without rounding. Pass `0` to disallow decimals altogether. |

## Format while typing without caret jumps

`formatWhileTyping(text, caret, options?)` inserts grouping separators in the chosen locale and numbering system while computing the updated UTF-16 `caret` position so editing in the middle of a number never sends the cursor to the end.

```ts
import { formatWhileTyping } from 'vue-rtl-kit'

// Typing '4' at the end of '123' in Arabic-Indic digits
formatWhileTyping('١٢٣٤', 4, { locale: 'ar-EG', numberingSystem: 'arab' })
// { text: '١٬٢٣٤', caret: 5, value: 1234, valid: true }

// Inserting '9' in the middle of '1|23' -> '1,9|23'
formatWhileTyping('1923', 2, { locale: 'en' })
// { text: '1,923', caret: 3, value: 1923, valid: true }

// Deleting '3' in '12,3|45' -> '1,2|45'
formatWhileTyping('12,45', 3, { locale: 'en' })
// { text: '1,245', caret: 3, value: 1245, valid: true }
```

### Caret preservation algorithm

1. Scan `text` from left to right in a single pass, counting how many **surviving significant tokens** (an optional leading minus sign, digits, and an optional decimal separator) appear strictly before the input `caret`. Rejected characters, grouping separators, and fraction digits beyond `maxFractionDigits` are not counted.
2. Emit the localized output in the chosen numbering system, inserting grouping separators (`٬`, `,`, `.`, or narrow no-break space) into the integer part without adding invisible bidi control marks inside the field.
3. While emitting, count emitted significant tokens (skipping grouping separators). Once the saved left-of-caret count is reached, the current UTF-16 output offset becomes the returned `caret`.

## Price field example with `useNumberInput`

`useNumberInput(model, options?)` connects a numeric `Ref<number | null>` (including `defineModel<number | null>()`) to an `<input>` element. Spread `inputProps` onto the input to bind `type="text"`, `inputmode`, `dir="ltr"`, `direction: ltr; unicode-bidi: isolate` (so negative signs and trailing decimal points never flip inside RTL forms or `dir="rtl"` inputs), `value`, and the `input`, `paste`, and `blur` handlers (ignoring intermediate IME composition events).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { formatCurrency, useNumberInput } from 'vue-rtl-kit'

const price = ref<number | null>(1250.5)

const { inputRef, inputProps, valid } = useNumberInput(price, {
  locale: 'ar-SA',
  numberingSystem: 'arab',
  min: 0,
  max: 1_000_000,
  maxFractionDigits: 2,
})
</script>

<template>
  <form dir="rtl" lang="ar">
    <label for="price">السعر (ريال سعودي)</label>
    <input id="price" ref="inputRef" v-bind="inputProps" placeholder="٠٫٠٠">
    <p v-if="valid && price !== null">
      الإجمالي: {{ formatCurrency(price, 'SAR', { locale: 'ar-SA', numberingSystem: 'arab' }) }}
    </p>
  </form>
</template>
```

Key behaviors:

- **Two-way model sync**: typing or pasting updates `price.value` with a finite JavaScript `number` (or `null` when cleared or incomplete). Updating `price.value` programmatically immediately reformats the field.
- **Paste of mixed text**: pasting `'١٬٢٣٤٫٥٠ ر.س'` or `'SAR 1,234.50'` strips the currency label, converts the digits and separators, updates `price.value` to `1234.5`, and displays `'١٬٢٣٤٫٥٠'`.
- **Min/max clamping on blur**: values outside `[min, max]` are allowed while typing (so typing `50` with `min: 10` is not interrupted at `5`) and clamped cleanly when the field loses focus. Incomplete text such as `'-'` or `'.'` clears to `''` and sets the model to `null` on blur.
- **RTL isolation and SSR safety**: `inputProps` isolates the number left-to-right via `dir="ltr"` and inline `direction: ltr; unicode-bidi: isolate`, and `useNumberInput` touches no DOM APIs during SSR — the server renders the localized initial `value` and attributes directly into HTML.
- **Context inheritance**: when `locale` or `numberingSystem` is omitted, `useNumberInput` inherits them from the nearest `<RtlProvider>` or `createRtl()` store, and falls back to `'en'` when no plugin is installed.

When you only need digit conversion without grouping or parsing into a `number` model, see the [`v-digits` guide](/guide/v-digits). For read-only formatting and parsing, see [`useFormat`](/guide/use-format) and the [Number input API reference](/api#number-input).
