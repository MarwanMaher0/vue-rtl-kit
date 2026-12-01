# International bank account numbers (IBANs)

A transfer form needs two versions of the account number: a grouped IBAN the payer can read back, and a compact IBAN to send to the bank. Keep the original input until you validate it. A preview can look correct even when the pasted text contains a stray character.

## Validate the original input

```ts
import { normalizeIban, validateIban } from 'vue-rtl-kit'

const raw = 'sa٠٣ ٨٠٠٠ ٠٠٠٠ ٦٠٨٠ ١٠١٦ ٧٥١٩'
validateIban(raw, { countries: ['SA'] })
// { valid: true, iban: 'SA0380000000608010167519', country: 'SA' }

normalizeIban(raw + '!')         // 'SA0380000000608010167519'
validateIban(raw + '!').reason   // 'chars' — validate the paste, not the preview
validateIban(raw.slice(0, -1)).reason // 'length'
validateIban('SA0380000000608010167518').reason // 'checksum'
```

Both functions accept Latin letters regardless of case, convert Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits to ASCII, and ignore whitespace (including NBSP), dashes, dots, bidi controls, soft hyphens, zero-width spaces and joiners. `normalizeIban` drops other characters too: it returns only `A–Z` and `0–9` and does not require a complete IBAN. `validateIban` rejects those other characters instead.

On success, `iban` is the uppercase electronic form without separators, `country` is the matched country code, and `reason` is `undefined`. On failure, `valid` is `false`, `iban` is `''`, and `country` is available if a supported prefix was matched. Use `reason` to choose a message in the user's language:

| `reason` | What to check |
| --- | --- |
| `'empty'` | Nothing remains after removing accepted separators and controls. |
| `'chars'` | An unexpected character such as `!` or `/` is present, or a letter appears in the two check-digit positions after the country code. |
| `'country'` | The country code is not supported, or the `countries` option excludes it. An empty list accepts none. |
| `'length'` | The compact IBAN does not have the length required for that country. |
| `'checksum'` | The check digits do not match the ISO 13616 MOD-97 calculation. |

To calculate the expected check digits, move the country code to the end of the account part, append `00`, replace `A`–`Z` with `10`–`35`, and subtract the remainder modulo 97 from 98. For `SA0380000000608010167519` that gives `03`. The check detects many transcription errors. It does not verify an account's existence, its owner, or that a bank will accept a transfer.

## Supported countries

`getIbanCountries()` returns the 21 supported country codes. Use `countries` to narrow that set for a form, not to add new countries. The electronic lengths below include the two country letters and two check digits; spaces and other separators do not count. The reference for national lengths is the [SWIFT IBAN Registry](https://www.swift.com/standards/data-standards/iban-international-bank-account-number).

| Length | Countries (`IbanCountry`) |
| --- | --- |
| 18 | Netherlands (`NL`), Sudan (`SD`) |
| 22 | Bahrain (`BH`), Germany (`DE`), United Kingdom (`GB`) |
| 23 | Iraq (`IQ`), Oman (`OM`), United Arab Emirates (`AE`) |
| 24 | Pakistan (`PK`), Saudi Arabia (`SA`), Tunisia (`TN`) |
| 25 | Libya (`LY`) |
| 26 | Türkiye (`TR`) |
| 27 | France (`FR`), Mauritania (`MR`) |
| 28 | Lebanon (`LB`) |
| 29 | Egypt (`EG`), Palestine (`PS`), Qatar (`QA`) |
| 30 | Jordan (`JO`), Kuwait (`KW`) |

## Display groups in reading order

`formatIban` groups the normalized text from the left, four characters at a time. By default it separates the groups with a space and encloses the result in a left-to-right isolate (LRI, `U+2066`) and its closing marker (PDI, `U+2069`). This keeps the country code on the left and the groups in reading order inside an Arabic sentence. The escapes below represent actual, invisible characters in the returned string.

```ts
import { formatIban } from 'vue-rtl-kit'

formatIban('SA0380000000608010167519') // '\u2066SA03 8000 0000 6080 1016 7519\u2069'
formatIban('sa٠٣ ۸')                    // '\u2066SA03 8\u2069' — still typing
formatIban('sa٠٣ ۸', { separator: '-', isolate: false }) // 'SA03-8'
formatIban('')                         // '' — no isolate around empty text
```

Use `isolate: false` when the surrounding element already enforces LTR isolation, such as `<bdi dir="ltr">`. For storage, use the validated `iban` rather than a display string with invisible controls.

## A reactive transfer field

`useIban(source, options?)` accepts a plain value, ref, or getter **for either argument**. Its five read-only computed refs are `normalized`, `formatted`, `valid`, `reason`, and `country`. `countries` affects validation; `separator` and `isolate` affect display. The field below keeps the editable value untouched and emits only a validated IBAN. Changing the country prop rechecks the same input.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useIban, type IbanCountry } from 'vue-rtl-kit'

const props = defineProps<{ country: IbanCountry }>()
const emit = defineEmits<{ confirm: [iban: string] }>()
const raw = ref('')
const { normalized, formatted, valid } = useIban(raw, () => ({ countries: [props.country] }))

function confirm() {
  if (valid.value) emit('confirm', normalized.value)
}
</script>

<template>
  <form @submit.prevent="confirm">
    <label>IBAN <input v-model="raw" dir="ltr" type="text" spellcheck="false"></label>
    <p v-if="formatted" dir="rtl" lang="ar">رقم حساب المستفيد: {{ formatted }}</p>
    <button :disabled="!valid">Confirm account</button>
  </form>
</template>
```

The four standalone helpers do not import Vue. Neither they nor `useIban` need the DOM or the direction plugin, so they can run during SSR. See the [IBAN API reference](/api#iban) for signatures and types.
