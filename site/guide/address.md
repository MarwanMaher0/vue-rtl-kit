# Postal addresses

Arab-region addresses vary in line order, postal code format, and script. Saudi Arabia uses a 5-digit postal code (with an optional 4-digit secondary number) and an 8-character National Address short address (`RRRD2929`), Egypt places a labeled 5-digit postal code on its own line, the UAE and Qatar do not use postal codes at all, and real shipping forms mix Arabic districts with Latin street names and Arabic-Indic digits.

`formatAddress`, `formatAddressText`, `parseSaudiShortAddress`, and `validatePostalCode` are pure, Vue-free, SSR-safe helpers. `useAddress` wraps `formatAddress` in reactive `lines` and `text` computed refs that follow both the address and the active locale.

## Supported countries and line orders

Every optional field is skipped when empty, so missing lines never leave blank rows or stray commas.

| Country | National line order | Postal code |
| --- | --- | --- |
| `SA` | Short address → Building + street, unit → District → P.O. Box → City + postal (`12214-2345`) → Region | 5 digits or 5+4 (`12214`, `12214-2345`) |
| `AE` | Unit, building + street → District → P.O. Box → City, emirate | Not required |
| `EG` | Building + street → Unit → District → P.O. Box → City, governorate → Labeled postal code | 5 digits (`11511`) |
| `JO` | Building + street, unit → District → P.O. Box → City + postal → Region | 5 digits (`11118`) |
| `KW` | District, Block (`قطعة`) → Street, Building, unit → P.O. Box → Postal + city → Region | 5 digits (`20010`) |
| `QA` | Zone (`منطقة`), street, Building, unit → District → P.O. Box → City, region | Not required |
| `BH` | Unit, Building, street → District, Block (`مجمع`) → P.O. Box → City + postal → Region | 3 or 4 digits (`428`, `1014`) |
| `OM` | Building + street, unit → District → P.O. Box → Labeled postal code → City, region | 3 digits (`112`) |
| `MA` | Building + street, unit → District → P.O. Box → Postal + city → Region | 5 digits (`20000`) |
| Other | Building + street, unit → District, block → P.O. Box → City, region + postal | Generic fallback |

`recipient` and `organization` appear above the country lines when present, and `countryName` appears on the final line.

## Format an address

```ts
import { formatAddress, formatAddressText } from 'vue-rtl-kit'

const lines = formatAddress(
  {
    recipient: 'عبدالله العتيبي',
    shortAddress: 'rrrd ٢٩٢٩',
    buildingNumber: '8228',
    street: 'طريق الملك فهد',
    district: 'العليا',
    city: 'الرياض',
    postalCode: '12214',
    secondaryNumber: '2345',
  },
  { country: 'SA', locale: 'ar-SA' },
)

const text = formatAddressText(
  {
    recipient: 'أحمد محمود',
    buildingNumber: '15',
    street: 'شارع التحرير',
    district: 'الدقي',
    city: 'الجيزة',
    postalCode: '12311',
  },
  { country: 'EG', locale: 'ar-EG', isolate: false },
)
// أحمد محمود
// ١٥ شارع التحرير
// الدقي
// الجيزة
// الرمز البريدي ١٢٣١١
```

- **Labels** adapt to the locale: Arabic locales use `ص.ب.` (P.O. Box), `الرمز البريدي` (Postal Code), `مبنى` (Building), and `قطعة` / `مجمع` / `منطقة` for blocks and zones; Latin locales use English labels. Following national postal conventions, the postal code label (`الرمز البريدي` / `Postal Code`) is printed on standalone postal-code lines (`EG` and `OM`), while countries that place the postal code inline beside the city (`SA`, `JO`, `KW`, `BH`, `MA`, and the generic fallback) print it bare.
- **Digits** follow the locale's numbering system (for example `ar-EG` and `ar-SA` produce Arabic-Indic digits `٠–٩`, while `en` and `ar-MA` produce Western digits `0–9`) and can be overridden with `numberingSystem: 'latn' | 'arab' | 'arabext'`. A valid Saudi short address keeps its uppercase Latin letters and ASCII digits.
- **RTL-safe wrapping** is on by default (`isolate: true`): each line is wrapped in `RLI ... PDI` (for RTL locales) or `LRI ... PDI` (for LTR locales), and opposite-direction spans inside a line — such as a Latin street name in an Arabic address or a Saudi short address — are isolated so mixed lines do not scramble.
- **Line limits**: pass `lines: 2` (or any positive integer) to merge overflow lines with the locale comma (`، ` in Arabic, `, ` in Latin).

## Parse Saudi short addresses

Saudi National Address short addresses consist of 4 Latin location letters followed by 4 building digits (for example `RRRD2929`). `parseSaudiShortAddress` accepts lowercase letters, spaces, bidi controls, and Arabic-Indic or Persian digits, and rejects wrong lengths or unexpected characters:

```ts
import { parseSaudiShortAddress } from 'vue-rtl-kit'

parseSaudiShortAddress('rrrd ٢٩٢٩')
// { valid: true, normalized: 'RRRD2929', region: 'RRRD', digits: '2929' }

parseSaudiShortAddress('RRRD-2929')
// { valid: false, normalized: '', region: '', digits: '' }
```

## Validate postal codes

`validatePostalCode(code, country)` strips whitespace (including spaces pasted inside the digits) and bidi controls, converts Arabic-Indic and Persian digits to ASCII, validates each supported country's format (including Saudi Arabia's optional 5+4 `13337-1234` form), and reports countries without postal codes (`AE`, `QA`) as not required:

```ts
import { validatePostalCode } from 'vue-rtl-kit'

validatePostalCode('١٢٢١٤', 'SA')
// { valid: true, required: true, normalized: '12214', country: 'SA' }

validatePostalCode(' 13 337 ', 'SA')
// { valid: true, required: true, normalized: '13337', country: 'SA' }

validatePostalCode('13337-1234', 'SA')
// { valid: true, required: true, normalized: '13337-1234', country: 'SA' }

validatePostalCode('', 'AE')
// { valid: true, required: false, normalized: '', country: 'AE', reason: 'not-required' }

validatePostalCode('12', 'OM')
// { valid: false, required: true, normalized: '', country: 'OM', reason: 'format' }
```

## Checkout form with `useAddress`

`useAddress(source, options?)` returns read-only computed `lines` and `text` refs. When `options.locale` is omitted, it follows the nearest `<RtlProvider>` or `createRtl()` locale (and its configured `numberingSystem`).

```vue
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  parseSaudiShortAddress,
  useAddress,
  useDirection,
  validatePostalCode,
} from 'vue-rtl-kit'
import type { AddressCountry, PostalAddress } from 'vue-rtl-kit'

const { dir, locale } = useDirection()
const country = ref<AddressCountry>('SA')

const form = reactive<PostalAddress>({
  recipient: '',
  shortAddress: '',
  buildingNumber: '',
  street: '',
  district: '',
  city: '',
  postalCode: '',
  secondaryNumber: '',
})

const shortCheck = computed(() =>
  country.value === 'SA' && form.shortAddress
    ? parseSaudiShortAddress(form.shortAddress)
    : null,
)

const postalCheck = computed(() =>
  validatePostalCode(form.postalCode ?? '', country.value),
)

const { lines } = useAddress(form, () => ({
  country: country.value,
  locale: locale.value,
}))
</script>

<template>
  <form :dir="dir">
    <label>
      Country
      <select v-model="country">
        <option value="SA">Saudi Arabia</option>
        <option value="AE">United Arab Emirates</option>
        <option value="EG">Egypt</option>
        <option value="JO">Jordan</option>
        <option value="KW">Kuwait</option>
        <option value="QA">Qatar</option>
        <option value="BH">Bahrain</option>
        <option value="OM">Oman</option>
        <option value="MA">Morocco</option>
      </select>
    </label>

    <label v-if="country === 'SA'">
      National Address short code
      <input v-model="form.shortAddress" placeholder="RRRD2929" />
      <small v-if="shortCheck && !shortCheck.valid">
        Enter 4 letters followed by 4 digits.
      </small>
    </label>

    <label>
      Street
      <input v-model="form.street" />
    </label>

    <label>
      City
      <input v-model="form.city" />
    </label>

    <label v-if="postalCheck.required">
      Postal code
      <input v-model="form.postalCode" inputmode="numeric" />
      <small v-if="form.postalCode && !postalCheck.valid">
        Invalid postal code for {{ country }}.
      </small>
    </label>

    <address v-if="lines.length" :dir="dir">
      <div v-for="(line, index) in lines" :key="index">{{ line }}</div>
    </address>
  </form>
</template>
```

See the [Address API reference](/api#addresses) for full TypeScript signatures.
