# Vehicle plates

Fleet, parking, insurance, and delivery forms for Saudi Arabia (`SA`) and Egypt (`EG`) receive vehicle registration plates in every possible spelling: Arabic or Latin letters, ASCII, Arabic-Indic (`٠–٩`), or Persian (`۰–۹`) digits, letters before digits or digits before letters, spaces, dashes, tatweel (`هـ`), and pasted Unicode bidi marks. Rendering a plate such as `1234 ABJ` inside an Arabic RTL paragraph without bidi isolation also flips the digits and letters backwards. `normalizePlate`, `formatPlate`, and `isSamePlate` are pure, Vue-free, SSR-safe helpers with zero dependencies, and `usePlateInput` wires them into a reactive Vue form field without moving the caret.

## Normalize and validate

`normalizePlate(input, options?)` defaults `options.country` to `'SA'` and never throws. It returns either `{ ok: true, country, letters, latinLetters, digits, text }` or `{ ok: false, error }` with a stable error code.

```ts
import { normalizePlate } from 'vue-rtl-kit'

normalizePlate('ا ب ح ١٢٣٤') // → { ok: true, country: 'SA', letters: 'ابح', latinLetters: 'ABJ', digits: '1234', text: 'ا ب ح 1234' }
normalizePlate('1234-abj') // → { ok: true, country: 'SA', letters: 'ابح', latinLetters: 'ABJ', digits: '1234', text: 'ا ب ح 1234' }
normalizePlate('هـ و ي ۴۲') // → { ok: true, country: 'SA', letters: 'هوى', latinLetters: 'HUV', digits: '42', text: 'ه و ى 42' }
normalizePlate('أ ب ج ١٢٣', { country: 'EG' }) // → { ok: true, country: 'EG', letters: 'ابج', latinLetters: 'ABG', digits: '123', text: 'ا ب ج 123' }
normalizePlate('٤٥٦٧ س ن', { country: 'EG' }) // → { ok: true, country: 'EG', letters: 'سن', latinLetters: 'SN', digits: '4567', text: 'س ن 4567' }
normalizePlate('C 1234') // → { ok: false, error: 'invalid-letter' }
normalizePlate('ا ب ح 12345') // → { ok: false, error: 'digits-length' }
```

Input normalization rules:

- Strips Unicode bidi control characters (`U+061C`, `U+200E`, `U+200F`, `U+202A–U+202E`, `U+2066–U+2069`), tatweel (`ـ`, `U+0640`, so `هـ` becomes `ه`), and `ZWNJ` (`U+200C`).
- Accepts whitespace and ASCII or Unicode dashes (`-`, `–`, `—`, `−`) as separators.
- Folds Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits to ASCII `0–9`, keeping leading zeros intact.
- Folds Arabic alef variants (`أ`, `إ`, `آ`, `ٱ`) to `ا`, yeh variants (`ي`, `ی`) to `ى`, and lowercase Latin `a–z` to uppercase `A–Z`.
- Accepts either group order (`'ا ب ح 1234'` or `'1234 ABJ'`), 1 to 4 digits, and 1 to 3 letters. Interleaved letters and digits such as `'12 AB 34'` fail with `'invalid-format'`.

## Official letter tables

Both countries restrict license plates to 17 visually distinct Arabic letters so dotted pairs cannot be confused by drivers or cameras. Fifteen letters are shared; Saudi Arabia adds `ح` and `ك`, while Egypt adds `ج` and `ف`.

### Saudi Arabia (`SA`)

1 to 4 digits and 1 to 3 letters from the official 17-letter set and fixed Arabic-to-Latin code table published by the Saudi General Department of Traffic (المرور السعودي), documented in [Vehicle registration plates of Saudi Arabia (Wikipedia)](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Saudi_Arabia). Any Arabic or Latin letter outside this table returns `{ ok: false, error: 'invalid-letter' }`.

| Arabic | Unicode | Latin | Input variants folded |
| --- | --- | --- | --- |
| `ا` | `U+0627` | `A` | `أ`, `إ`, `آ`, `ٱ` |
| `ب` | `U+0628` | `B` | — |
| `ح` | `U+062D` | `J` | — |
| `د` | `U+062F` | `D` | — |
| `ر` | `U+0631` | `R` | — |
| `س` | `U+0633` | `S` | — |
| `ص` | `U+0635` | `X` | — |
| `ط` | `U+0637` | `T` | — |
| `ع` | `U+0639` | `E` | — |
| `ق` | `U+0642` | `G` | — |
| `ك` | `U+0643` | `K` | — |
| `ل` | `U+0644` | `L` | — |
| `م` | `U+0645` | `Z` | — |
| `ن` | `U+0646` | `N` | — |
| `ه` | `U+0647` | `H` | `هـ` (tatweel stripped) |
| `و` | `U+0648` | `U` | — |
| `ى` | `U+0649` | `V` | `ي`, `ی` |

### Egypt (`EG`)

1 to 4 digits and 1 to 3 letters from the official 17-letter set introduced under Egyptian Traffic Law No. 121 of 2008, published on the Egyptian Ministry of Interior plate portal ([lo7tak.com.eg](https://lo7tak.com.eg/)) and documented with its 2008 Latin equivalents in [Vehicle registration plates of Egypt (Wikipedia)](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Egypt). Modern Egyptian plates normally print Arabic letters only (Cairo uses 3 letters + 3 digits, Giza 2 letters + 4 digits, and other governorates 3 letters + 4 digits), while the documented 2008 Latin equivalents are supported for cross-script matching and `'latin'` / `'both'` formatting.

| Arabic | Unicode | Latin | Input variants folded |
| --- | --- | --- | --- |
| `ا` | `U+0627` | `A` | `أ`, `إ`, `آ`, `ٱ` |
| `ب` | `U+0628` | `B` | — |
| `ج` | `U+062C` | `G` | — |
| `د` | `U+062F` | `D` | — |
| `ر` | `U+0631` | `R` | — |
| `س` | `U+0633` | `S` | — |
| `ص` | `U+0635` | `C` | — |
| `ط` | `U+0637` | `T` | — |
| `ع` | `U+0639` | `E` | — |
| `ف` | `U+0641` | `F` | — |
| `ق` | `U+0642` | `K` | — |
| `ل` | `U+0644` | `L` | — |
| `م` | `U+0645` | `M` | — |
| `ن` | `U+0646` | `N` | — |
| `ه` | `U+0647` | `H` | `هـ` (tatweel stripped) |
| `و` | `U+0648` | `W` | — |
| `ى` | `U+0649` | `Y` | `ي`, `ی` |

## Error codes

On failure, `normalizePlate` returns `{ ok: false, error }` with one of nine stable codes so your UI can render localized messages:

| `error` | Meaning |
| --- | --- |
| `'empty'` | Input is empty or contains only spaces, dashes, or invisible control marks. |
| `'unsupported-country'` | `options.country` is not `'SA'` or `'EG'`. |
| `'invalid-character'` | Input contains a symbol or punctuation mark that is not a letter, digit, space, dash, or bidi control. |
| `'invalid-letter'` | A letter is outside the 17-letter table for the chosen country (for example `C` or `ج` in `SA`, or `ح`, `ك`, or `X` in `EG`). |
| `'invalid-format'` | Digits and letters are interleaved into more than two groups (for example `'12 AB 34'`). |
| `'missing-digits'` | Letters are present, but there are no digits. |
| `'missing-letters'` | Digits are present, but there are no letters. |
| `'digits-length'` | More than 4 digits were entered. |
| `'letters-length'` | More than 3 letters were entered. |

## Format for RTL display

Without bidi isolates, placing `'1234 ABJ'` inside an Arabic `dir="rtl"` paragraph causes the Unicode Bidirectional Algorithm to place `1234` to the visual right of `ABJ`, swapping the two halves of the plate. `formatPlate(plate, style?)` wraps its output in explicit Unicode isolates (`U+2067 RLI`, `U+2066 LRI`, and `U+2069 PDI`) so every style keeps its exact visual order inside both RTL and LTR sentences:

```ts
import { formatPlate, normalizePlate } from 'vue-rtl-kit'

const plate = normalizePlate('1234 ABJ')

formatPlate(plate, 'arabic') // → '\u2067ا ب ح ١٢٣٤\u2069'
formatPlate(plate, 'latin') // → '\u20661234 ABJ\u2069'
formatPlate(plate, 'both') // → '\u2067ا ب ح ١٢٣٤\u2069 / \u20661234 ABJ\u2069'
formatPlate('أ ب ج ١٢٣', 'arabic', { country: 'EG' }) // → '\u2067ا ب ج ١٢٣\u2069'
```

- `'arabic'` (default) wraps space-separated Arabic letters and Arabic-Indic digits in `RLI … PDI`.
- `'latin'` wraps ASCII digits and uppercase Latin letters in `LRI … PDI`.
- `'both'` formats both halves, each inside its own isolate, separated by ` / `.
- Invalid plates return `''` without throwing.

## Compare plates across scripts

`isSamePlate(a, b, options?)` compares two raw strings or `NormalizedPlate` values after full normalization. Two invalid plates always return `false`.

```ts
import { isSamePlate } from 'vue-rtl-kit'

isSamePlate('ا ب ح ١٢٣٤', '1234 ABJ')                        // → true
isSamePlate('أ ب ح - ١٢٣٤', 'abj 1234')                      // → true
isSamePlate('۱۲۳۴ ا ب ی', 'ABV 1234')                        // → true
isSamePlate('أ ب ج ١٢٣', '123 ABG', { country: 'EG' })       // → true
isSamePlate('ا ب ح 1234', 'ح ب ا 1234')                      // → false
isSamePlate('invalid', 'invalid')                             // → false
```

## Vue form input with `usePlateInput`

`usePlateInput(modelRef, options?)` binds to a `Ref<string>` and returns computed `normalized`, `error`, and `displayText` plus an `onInput` handler that folds Arabic-Indic/Persian digits, letter variants, and Latin case as the user types without moving the caret. Pass `script: 'arabic'` or `script: 'latin'` to also fold valid cross-script letters live while typing. No DOM APIs are touched on the server, so it is SSR-safe.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { usePlateInput } from 'vue-rtl-kit'
import type { PlateCountry, PlateErrorCode } from 'vue-rtl-kit'

const country = ref<PlateCountry>('SA')
const rawPlate = ref('ا ب ح ١٢٣٤')

const { normalized, error, displayText, onInput } = usePlateInput(rawPlate, () => ({
  country: country.value,
  style: 'both',
}))

const messages: Record<PlateErrorCode, string> = {
  'empty': 'أدخل رقم اللوحة.',
  'unsupported-country': 'الدولة غير مدعومة.',
  'invalid-character': 'يُسمح بالحروف والأرقام والمسافات والشرطات فقط.',
  'invalid-letter': 'أحد الحروف غير معتمد في لوحات هذه الدولة.',
  'invalid-format': 'اكتب الحروف في مجموعة واحدة والأرقام في مجموعة واحدة.',
  'missing-digits': 'أدخل من رقم واحد إلى أربعة أرقام.',
  'missing-letters': 'أدخل من حرف واحد إلى ثلاثة حروف.',
  'digits-length': 'الحد الأقصى للأرقام هو 4 أرقام.',
  'letters-length': 'الحد الأقصى للحروف هو 3 حروف.',
}
</script>

<template>
  <form dir="rtl" lang="ar">
    <select v-model="country">
      <option value="SA">السعودية</option>
      <option value="EG">مصر</option>
    </select>

    <input
      :value="rawPlate"
      placeholder="مثال: ا ب ح 1234 أو 1234 ABJ"
      @input="onInput"
    >

    <p v-if="normalized">رقم اللوحة: {{ displayText }} مسجّلة</p>
    <p v-else-if="error" role="alert">{{ messages[error] }}</p>
  </form>
</template>
```
