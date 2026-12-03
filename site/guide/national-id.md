# National IDs

Sign-up and verification forms for Arab users receive national IDs typed with Arabic-Indic (`٠–٩`) or Persian (`۰–۹`) digits, spaces, and dashes — and rendering a grouped Emirates ID such as `784-1990-0000000-2` inside an Arabic sentence without a left-to-right isolate flips the digit groups backwards. `normalizeNationalId`, `validateNationalId`, `parseNationalId`, and `formatNationalId` are pure, Vue-free, SSR-safe helpers covering Saudi Arabia (`SA`), the United Arab Emirates (`AE`), Egypt (`EG`), and Kuwait (`KW`), with `useNationalId` for reactive Vue forms.

## Normalize and validate

```ts
import { normalizeNationalId, validateNationalId } from 'vue-rtl-kit'

normalizeNationalId('١٠٠٠ ٠٠٠ ٠٠٨', 'SA')         // '1000000008'
normalizeNationalId('٧٨٤-١٩٩٠-٠٠٠٠٠٠٠-٢', 'AE')    // '784199000000002'

validateNationalId('١٠٠٠ ٠٠٠ ٠٠٨', 'SA')
// { valid: true, normalized: '1000000008' }

validateNationalId('29002300100010', 'EG')
// { valid: false, normalized: '29002300100010', reason: 'date' }

validateNationalId('29001159900010', 'EG')
// { valid: false, normalized: '29001159900010', reason: 'region' }
```

`normalizeNationalId` removes whitespace (including NBSP), ASCII and Unicode dashes, bidi controls, and zero-width joiners, and converts Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits to ASCII `0–9`. Unexpected characters are kept so `validateNationalId` can report `reason: 'characters'` instead of silently deleting them.

On failure, `validateNationalId` returns one of six stable string codes so your application can display localized error messages:

| `reason` | Meaning |
| --- | --- |
| `'length'` | The normalized input is empty or does not have the exact digit count required for the country. |
| `'characters'` | A non-digit character remains after stripping spaces, dashes, and invisible controls. |
| `'prefix'` | Leading digits do not match the country specification (`1`/`2` for SA, `784` for AE, century `2`/`3` for EG and KW). |
| `'date'` | The encoded birth date is not a real calendar date (for example February 30, month 13, or February 29 on a non-leap year) or the Emirates ID year is outside `1900–2099`. |
| `'region'` | The Egyptian 2-digit governorate code is not in the official list, or an unsupported country code was passed. |
| `'checksum'` | The Luhn check digit (`SA`, `AE`) or PACI weighted modulo-11 check digit (`KW`) does not match. |

## Supported countries and rules

| Country | Length | Prefix & structure | Checksum & notes |
| --- | --- | --- | --- |
| `SA` — Saudi Arabia | 10 | First digit `1` (citizen) or `2` (resident Iqama) | Luhn (mod 10) over all 10 digits. |
| `AE` — United Arab Emirates | 15 | `784-YYYY-NNNNNNN-C` (`784` + birth year `1900–2099`) | Luhn (mod 10) over all 15 digits. |
| `EG` — Egypt | 14 | Century `2`/`3` + `YYMMDD` + 2-digit governorate + 4-digit sequence (13th digit odd = male, even = female) + check digit | Validates real Gregorian date and the 28 official governorate codes (`01–04`, `11–19`, `21–29`, `31–35`, `88` outside Egypt). The 14th check digit algorithm is not public, so it is intentionally not verified. |
| `KW` — Kuwait | 12 | Century `2`/`3` + `YYMMDD` + 4-digit serial + check digit | PACI weighted checksum: weights `[2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]`, check digit must equal `11 - (sum % 11)` (1–9; remainders `0` and `1` are invalid). |

Format validation catches transcription mistakes and impossible dates before form submission. It does not confirm that an ID is actively issued or belongs to a specific person.

## Extract encoded information

`parseNationalId(value, country)` validates the input and returns the fields encoded in the number, or `null` when invalid. The return type is a discriminated union keyed by `country`:

```ts
import { parseNationalId } from 'vue-rtl-kit'

parseNationalId('2000000006', 'SA')
// { country: 'SA', holderType: 'resident' }

parseNationalId('784-1990-0000000-2', 'AE')
// { country: 'AE', birthYear: 1990 }

parseNationalId('29001150100010', 'EG')
// {
//   country: 'EG',
//   birthDate: '1990-01-15',
//   birthYear: 1990,
//   governorateCode: '01',
//   governorate: 'Cairo',
//   gender: 'male',
// }

parseNationalId('290011500009', 'KW')
// { country: 'KW', birthDate: '1990-01-15', birthYear: 1990 }
```

## Format for RTL display

`formatNationalId(value, country, options?)` formats full or partial input with each country's usual grouping and wraps non-empty output in `U+2066 LRI` … `U+2069 PDI` by default so digit groups and hyphens stay left-to-right inside an Arabic paragraph:

```ts
import { formatNationalId } from 'vue-rtl-kit'

formatNationalId('1000000008', 'SA')      // '\u20661000 000 008\u2069'
formatNationalId('784199000000002', 'AE') // '\u2066784-1990-0000000-2\u2069'
formatNationalId('29001150100010', 'EG')  // '\u20662 900115 01 00010\u2069'
formatNationalId('290011500009', 'KW')    // '\u20662 900115 00009\u2069'

// Pass isolate: false when the element already enforces LTR isolation, e.g. <bdi dir="ltr">
formatNationalId('784199000000002', 'AE', { isolate: false }) // '784-1990-0000000-2'
```

Store `normalized` on submission rather than `formatted`, which contains separators and invisible bidi isolation controls.

## Sign-up form with `useNationalId`

`useNationalId(source, country, options?)` accepts plain values, refs, or getters for all arguments and returns five read-only computed refs: `valid`, `normalized`, `formatted`, `info`, and `reason`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import {
  useNationalId,
  type NationalIdCountry,
  type NationalIdInvalidReason,
} from 'vue-rtl-kit'

const emit = defineEmits<{ submit: [payload: { country: NationalIdCountry; id: string }] }>()

const country = ref<NationalIdCountry>('SA')
const rawId = ref('')
const touched = ref(false)

const { valid, normalized, formatted, info, reason } = useNationalId(rawId, country)

const errorMessages: Record<NationalIdInvalidReason, string> = {
  length: 'Please enter the full national ID number.',
  characters: 'Use digits only (spaces and dashes are allowed).',
  prefix: 'The starting digits do not match the selected country.',
  date: 'The birth date encoded in this ID is not a valid calendar date.',
  region: 'The governorate or region code is not recognized.',
  checksum: 'The check digit does not match; please verify the number.',
}

function onSubmit() {
  touched.value = true
  if (!valid.value) return
  emit('submit', { country: country.value, id: normalized.value })
}
</script>

<template>
  <form @submit.prevent="onSubmit">
    <label>
      Country
      <select v-model="country">
        <option value="SA">Saudi Arabia</option>
        <option value="AE">United Arab Emirates</option>
        <option value="EG">Egypt</option>
        <option value="KW">Kuwait</option>
      </select>
    </label>

    <label>
      National ID
      <input
        v-model="rawId"
        dir="ltr"
        inputmode="numeric"
        autocomplete="off"
        @blur="touched = true"
      >
    </label>

    <p v-if="formatted" dir="rtl" lang="ar">المعاينة: {{ formatted }}</p>

    <p v-if="touched && !valid && reason" role="alert">
      {{ errorMessages[reason] }}
    </p>

    <p v-else-if="info?.country === 'EG'">
      {{ info.governorate }} — {{ info.birthDate }} ({{ info.gender }})
    </p>

    <button type="submit" :disabled="!valid">Create account</button>
  </form>
</template>
```

The four standalone functions do not import Vue, and neither they nor `useNationalId` touch the DOM, network, or direction plugin — they work identically during SSR. See the [National ID API reference](/api#national-id) for complete signatures and TypeScript types.
