# ZATCA QR codes

A Saudi simplified tax invoice must print a QR code, and ZATCA (the Zakat, Tax and Customs Authority) fixes what the code holds for its Fatoora e-invoicing programme: Base64 text that decodes to five TLV records. Each record states the length of its value in UTF-8 bytes. An Arabic letter is two bytes, so code that writes the JavaScript string length produces a code whose records cannot be read back as soon as the seller name is Arabic.

`encodeZatcaQr`, `decodeZatcaQr`, `validateVatNumber` and `checkVatConsistency` are pure, Vue-free and SSR-safe, with no DOM or network access, and `useZatcaQr` follows a reactive invoice. They build and read the text of the code. They do not draw the image and add no QR dependency: [Draw the QR code](#draw-the-qr-code) shows how to pass the text to any QR component.

This page covers phase 1 of Fatoora (the generation phase), tags 1 to 5. Phase 2 adds a cryptographic stamp in tags 6 to 9, which this library does not produce.

## What the code holds

Each record is one tag byte, one length byte, then the value in UTF-8. The records follow each other with nothing between them, and the whole byte sequence is written as Base64.

| Tag | Value | Written as |
| --- | --- | --- |
| 1 | Seller name | The name, trimmed |
| 2 | Seller VAT registration number | 15 ASCII digits |
| 3 | Invoice date and time | `YYYY-MM-DDTHH:mm:ssZ`, in UTC |
| 4 | Invoice total with VAT | ASCII digits with two decimals |
| 5 | VAT total | ASCII digits with two decimals |

ZATCA's QR code guide gives a worked example. `decodeZatcaQr` reads it back field by field:

```ts
import { decodeZatcaQr } from 'vue-rtl-kit'

const reference = 'AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA=='
const decoded = decodeZatcaQr(reference)

decoded.sellerName // → 'Bobs Records'
decoded.vatNumber // → '310122393500003'
decoded.timestamp // → '2022-04-25T15:30:00Z'
decoded.total // → '1000.00'
decoded.vat // → '150.00'
decoded.problems // → []
```

Those 96 characters are 70 bytes:

| Tag byte | Length byte | Value bytes, as text |
| --- | --- | --- |
| `01` | `0C` (12) | `Bobs Records` |
| `02` | `0F` (15) | `310122393500003` |
| `03` | `14` (20) | `2022-04-25T15:30:00Z` |
| `04` | `07` (7) | `1000.00` |
| `05` | `06` (6) | `150.00` |

## Build the payload

`encodeZatcaQr(invoice)` returns the Base64 text for the five values:

```ts
import { encodeZatcaQr } from 'vue-rtl-kit'

const payload = encodeZatcaQr({
  sellerName: 'مؤسسة الرياض للتجارة',
  vatNumber: '310122393500003',
  timestamp: '2024-03-10T14:45:30+03:00',
  total: 115,
  vat: 15,
})

payload // → 'ASbZhdik2LPYs9ipINin2YTYsdmK2KfYtiDZhNmE2KrYrNin2LHYqQIPMzEwMTIyMzkzNTAwMDAzAxQyMDI0LTAzLTEwVDExOjQ1OjMwWgQGMTE1LjAwBQUxNS4wMA=='
```

| Field | Accepts | Written |
| --- | --- | --- |
| `sellerName` | A string of at most 255 UTF-8 bytes | Trimmed, otherwise as given |
| `vatNumber` | A string of 15 digits starting and ending with `3`; Arabic-Indic and Persian digits and spaces are accepted | 15 ASCII digits |
| `timestamp` | A `Date`, epoch milliseconds, or an ISO 8601 date-time string | `YYYY-MM-DDTHH:mm:ssZ` in UTC |
| `total` | A number or a decimal string | Two decimals, ASCII digits |
| `vat` | A number or a decimal string | Two decimals, ASCII digits |

### Arabic seller names

The seller name above, `مؤسسة الرياض للتجارة`, is 20 characters and 38 UTF-8 bytes, so its record starts `01 26`. The next example shows what happens when the character count is written instead:

```ts
import { decodeZatcaQr, encodeZatcaQr } from 'vue-rtl-kit'

const receipt = { vatNumber: '310122393500003', timestamp: '2022-04-25T15:30:00Z', total: 115, vat: 15 }

// "متجر" is 4 letters and 8 UTF-8 bytes, so the record starts 01 08.
encodeZatcaQr({ ...receipt, sellerName: 'متجر' }) // → 'AQjZhdiq2KzYsQIPMzEwMTIyMzkzNTAwMDAzAxQyMDIyLTA0LTI1VDE1OjMwOjAwWgQGMTE1LjAwBQUxNS4wMA=='

// The same receipt from code that wrote the string length, 4. A reader takes "مت" as
// the name, then reads the first byte of "ج" as a tag and the second as a length.
const broken = 'AQTZhdiq2KzYsQIPMzEwMTIyMzkzNTAwMDAzAxQyMDIyLTA0LTI1VDE1OjMwOjAwWgQGMTE1LjAwBQUxNS4wMA=='
decodeZatcaQr(broken).sellerName // → 'مت'
decodeZatcaQr(broken).vatNumber // → ''
decodeZatcaQr(broken).problems[0] // → { code: 'unknown-tag', tag: 216, offset: 6 }
decodeZatcaQr(broken).problems[1] // → { code: 'truncated', tag: 216, offset: 6 }
```

One length byte can state at most 255, so a seller name can be at most 255 UTF-8 bytes: 127 Arabic letters. Surrounding whitespace is removed and the rest is written exactly as given. A name copied out of formatted text may carry invisible direction marks, which would be printed into the code; remove them with [`stripBidiControls`](/guide/text-helpers) first.

### Amounts

`total` is the invoice total including VAT and `vat` is the VAT total. Both are written with exactly two decimals and ASCII digits. Rounding is half away from zero on the decimal digits of the value, not on its binary form, so `1.005` becomes `1.01` where `(1.005).toFixed(2)` gives `1.00`:

```ts
import { decodeZatcaQr, encodeZatcaQr } from 'vue-rtl-kit'

const invoice = { sellerName: 'متجر النور', vatNumber: '310122393500003', timestamp: 0, vat: 0 }

decodeZatcaQr(encodeZatcaQr({ ...invoice, total: 1000 })).total // → '1000.00'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: 57.5 })).total // → '57.50'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: 1.005 })).total // → '1.01'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: 0.1 + 0.2 })).total // → '0.30'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: '99.995' })).total // → '100.00'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: '١١٥٫٥' })).total // → '115.50'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: '١٬٢٣٤٫٥٦' })).total // → '1234.56'
```

A string may use Arabic-Indic or Persian digits, the Arabic decimal separator `٫` and the Arabic thousands separator `٬`. A comma is not accepted, because `1,000` is one thousand in one locale and one in another: parse such input with [`parseNumber`](/guide/use-format) first. `NaN`, `Infinity` and text that is not a decimal number are rejected.

### Timestamps

`timestamp` is written in UTC as `YYYY-MM-DDTHH:mm:ssZ`, the form of ZATCA's example. One instant gives one payload, whichever zone it was written in:

```ts
import { decodeZatcaQr, encodeZatcaQr } from 'vue-rtl-kit'

const invoice = { sellerName: 'متجر النور', vatNumber: '310122393500003', total: 115, vat: 15 }

decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: new Date(Date.UTC(2022, 3, 25, 15, 30)) })).timestamp // → '2022-04-25T15:30:00Z'
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: 1650900600000 })).timestamp // → '2022-04-25T15:30:00Z'
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T15:30:00Z' })).timestamp // → '2022-04-25T15:30:00Z'
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T18:30:00+03:00' })).timestamp // → '2022-04-25T15:30:00Z'
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T11:30:00-04:00' })).timestamp // → '2022-04-25T15:30:00Z'

// No zone: read as Saudi time. This is what <input type="datetime-local"> gives.
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T18:30' })).timestamp // → '2022-04-25T15:30:00Z'
```

| Input | How it is read |
| --- | --- |
| `Date` | Its instant. |
| Number | Epoch milliseconds, as `Date.now()` returns. Not seconds. |
| String ending in `Z` or `±HH:mm` | That instant. `±HHmm` and `±HH` are accepted too. |
| String with no zone | Saudi time, UTC+03:00. Saudi Arabia has no daylight saving time. |

A string must have a date and a time: `YYYY-MM-DD`, then `T` or a space, then `HH:mm` or `HH:mm:ss`. Fractions of a second are dropped. A date with no time, a date that does not exist (`2022-02-30`) and any other format are rejected.

A string with no zone is never read in the zone of the machine. A server in UTC and a browser in Riyadh therefore print the same code, and server-rendered HTML matches after hydration.

### Invoices that cannot be encoded

`encodeZatcaQr` throws a `RangeError` instead of returning a payload with a field missing or cut, so a returned payload is always complete. The message names every field, for example `[vue-rtl-kit] encodeZatcaQr: vatNumber is invalid, total is empty`.

| Code | Meaning |
| --- | --- |
| `'empty'` | The field is missing, `null`, or blank. |
| `'invalid'` | The VAT number is not 15 digits starting and ending with `3`, or the timestamp or amount cannot be read. |
| `'too-long'` | The value is longer than 255 UTF-8 bytes. |

For a form that is still being filled in, use [`useZatcaQr`](#receipt): it reports the same codes as a list and never throws.

## Read a payload

`decodeZatcaQr(base64)` returns the five values exactly as they are written in the payload, `''` for a value that is absent, and a list of problems. It never throws, so it can take text straight from a scanner:

```ts
import { decodeZatcaQr } from 'vue-rtl-kit'

decodeZatcaQr('https://example.com/invoice/1').problems // → [{ code: 'base64' }]

// 01 0C "Bobs": the record states 12 bytes and 4 are left.
decodeZatcaQr('AQxCb2Jz').sellerName // → 'Bobs'
decodeZatcaQr('AQxCb2Jz').problems[0] // → { code: 'truncated', tag: 1, field: 'sellerName', offset: 0 }
decodeZatcaQr('AQxCb2Jz').problems[1] // → { code: 'missing-tag', tag: 2, field: 'vatNumber' }

// 01 02 FF 41: the two bytes of the name are not UTF-8.
decodeZatcaQr('AQL/QQ==').sellerName // → '\uFFFDA'
decodeZatcaQr('AQL/QQ==').problems[0] // → { code: 'invalid-utf8', tag: 1, field: 'sellerName', offset: 0 }
```

Each problem has a `code`, the `tag` it belongs to, the `field` when the tag is 1 to 5, and the byte `offset` of the record in the decoded payload:

| `code` | Meaning |
| --- | --- |
| `'base64'` | The text is not Base64. Nothing was read. |
| `'truncated'` | A record states more bytes than the payload has left. The bytes that are there are returned, and reading stops. |
| `'unknown-tag'` | A tag other than 1 to 5. The record is skipped and reading continues. |
| `'duplicate-tag'` | A tag appears again. The first value is kept. |
| `'missing-tag'` | One of the tags 1 to 5 is absent. |
| `'invalid-utf8'` | The value is not UTF-8. Bad bytes are returned as `U+FFFD`. |

An empty list means the payload holds tags 1 to 5 once each and nothing else. Whitespace, missing `=` padding and the URL-safe alphabet (`-` and `_`) are accepted.

The values themselves are not checked: a payload whose VAT number is `123` decodes with no problems. Call `validateVatNumber` and `checkVatConsistency` on the result when you need to. A phase 2 code decodes too: tags 1 to 5 are returned, and tags 6 to 9 are reported as `'unknown-tag'`.

## Validate the VAT number

`validateVatNumber(value)` checks the documented format of a Saudi VAT registration number: 15 digits, the first and the last being `3`.

```ts
import { validateVatNumber } from 'vue-rtl-kit'

validateVatNumber('310122393500003') // → { valid: true, normalized: '310122393500003' }
validateVatNumber('٣١٠ ١٢٢ ٣٩٣ ٥٠٠ ٠٠٣') // → { valid: true, normalized: '310122393500003' }
validateVatNumber('31012239350000') // → { valid: false, normalized: '31012239350000', reason: 'length' }
validateVatNumber('110122393500003') // → { valid: false, normalized: '110122393500003', reason: 'prefix' }
validateVatNumber('310122393500004') // → { valid: false, normalized: '310122393500004', reason: 'suffix' }
validateVatNumber('3101-2239-3500-003') // → { valid: false, normalized: '3101-2239-3500-003', reason: 'characters' }
validateVatNumber('') // → { valid: false, normalized: '', reason: 'empty' }
```

Spaces (including non-breaking spaces), zero-width characters and direction marks are removed, and Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits become ASCII, so `normalized` is the value to store and to print. Any other character is kept and reported.

| `reason` | Meaning |
| --- | --- |
| `'empty'` | Nothing is left after removing spaces. |
| `'characters'` | A character other than a digit is present. |
| `'length'` | The number does not have 15 digits. |
| `'prefix'` | The first digit is not `3`. |
| `'suffix'` | The last digit is not `3`. |

This is a format check. It does not confirm that the number is registered with ZATCA.

## Check VAT against the total

`checkVatConsistency(total, vat, options?)` checks that the VAT total matches a total that includes VAT. The VAT contained in `total` is `total × rate ÷ (1 + rate)`:

```ts
import { checkVatConsistency } from 'vue-rtl-kit'

checkVatConsistency(115, 15) // → { consistent: true, expectedVat: 15, difference: 0 }
checkVatConsistency('230.00', '30.00') // → { consistent: true, expectedVat: 30, difference: 0 }
checkVatConsistency(115, 15.01) // → { consistent: true, expectedVat: 15, difference: 0.01 }
checkVatConsistency(115, 15.02) // → { consistent: false, expectedVat: 15, difference: 0.02 }
checkVatConsistency(105, 5, { rate: 0.05 }) // → { consistent: true, expectedVat: 5, difference: 0 }
checkVatConsistency(115, 15.03, { tolerance: 0.05 }) // → { consistent: true, expectedVat: 15, difference: 0.03 }

// ZATCA's example shows the layout only: 1000.00 including 15 percent VAT holds 130.43.
checkVatConsistency('1000.00', '150.00') // → { consistent: false, expectedVat: 130.43, difference: 19.57 }
```

| Option | Default | Description |
| --- | --- | --- |
| `rate` | `0.15` | The VAT rate as a fraction: `0.15` is 15 percent, the standard Saudi rate. |
| `tolerance` | `0.01` | The largest accepted difference between `vat` and the expected VAT, inclusive. `0.01` is one halala. |

The expected VAT is computed in halalas and rounded to two decimals. When VAT is rounded once for the whole invoice, it always matches exactly; the default tolerance of one halala also accepts a total that was rounded on its own. An invoice that rounds VAT on every line can drift by up to half a halala per line, so pass a larger `tolerance` for it, for example `0.005 * lines.length`.

Use this check only for invoices taxed at one rate. An invoice with zero-rated or exempt lines is correct and still fails it, which is why `encodeZatcaQr` and `useZatcaQr` do not apply it. An amount that cannot be read, or a negative `rate`, gives `consistent: false`; the function never throws.

## Receipt with `useZatcaQr` {#receipt}

`useZatcaQr(source)` takes a reactive invoice object, a ref or a getter and returns three computed refs: `payload`, `valid` and `problems`. Fields may be missing or `null` while the form is being filled in. `payload` is `''` until every field can be written, so an incomplete code is never printed:

```ts
import { reactive } from 'vue'
import { useZatcaQr } from 'vue-rtl-kit'

const invoice = reactive({
  sellerName: 'متجر النور',
  vatNumber: '',
  timestamp: '2022-04-25T18:30',
  total: 115,
  vat: 15,
})
const { payload, valid, problems } = useZatcaQr(invoice)

valid.value // → false
payload.value // → ''
problems.value // → [{ code: 'empty', tag: 2, field: 'vatNumber' }]

invoice.vatNumber = '٣١٠١٢٢٣٩٣٥٠٠٠٠٣'
valid.value // → true
problems.value // → []
payload.value // → 'ARPZhdiq2KzYsSDYp9mE2YbZiNixAg8zMTAxMjIzOTM1MDAwMDMDFDIwMjItMDQtMjVUMTU6MzA6MDBaBAYxMTUuMDAFBTE1LjAw'
```

A receipt for a point of sale, with the Arabic labels a Saudi receipt prints. The QR component here is [`qrcode.vue`](https://github.com/scopewu/qrcode.vue); any other works the same way.

```vue
<script setup lang="ts">
import { computed, reactive } from 'vue'
import QrcodeVue from 'qrcode.vue'
import { checkVatConsistency, formatCurrency, formatDate, useZatcaQr } from 'vue-rtl-kit'
import type { ZatcaQrField, ZatcaQrProblem, ZatcaQrProblemCode } from 'vue-rtl-kit'

const invoice = reactive({
  sellerName: 'مؤسسة الرياض للتجارة',
  vatNumber: '310122393500003',
  timestamp: new Date(),
  total: 115,
  vat: 15,
})

const { payload, valid, problems } = useZatcaQr(invoice)
const vatCheck = computed(() => checkVatConsistency(invoice.total, invoice.vat))

const fieldNames: Record<ZatcaQrField, string> = {
  sellerName: 'اسم البائع',
  vatNumber: 'الرقم الضريبي',
  timestamp: 'تاريخ الفاتورة ووقتها',
  total: 'الإجمالي شامل الضريبة',
  vat: 'ضريبة القيمة المضافة',
}
const problemNames: Partial<Record<ZatcaQrProblemCode, string>> = {
  empty: 'مطلوب',
  invalid: 'غير صحيح',
  'too-long': 'أطول من 255 بايتًا',
}

function describe(problem: ZatcaQrProblem): string {
  return `${problem.field ? fieldNames[problem.field] : ''}: ${problemNames[problem.code] ?? problem.code}`
}

const money = (value: number): string => formatCurrency(value, 'SAR', { locale: 'ar-SA' })
</script>

<template>
  <article dir="rtl" lang="ar" class="receipt">
    <h2>{{ invoice.sellerName }}</h2>
    <p>فاتورة ضريبية مبسطة</p>

    <dl>
      <dt>الرقم الضريبي</dt>
      <dd><bdi dir="ltr">{{ invoice.vatNumber }}</bdi></dd>

      <dt>التاريخ والوقت</dt>
      <dd>
        {{ formatDate(invoice.timestamp, { locale: 'ar-SA', dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh' }) }}
      </dd>

      <dt>الإجمالي قبل الضريبة</dt>
      <dd>{{ money(invoice.total - invoice.vat) }}</dd>

      <dt>ضريبة القيمة المضافة (15%)</dt>
      <dd>{{ money(invoice.vat) }}</dd>

      <dt>الإجمالي شامل الضريبة</dt>
      <dd>{{ money(invoice.total) }}</dd>
    </dl>

    <p v-if="!vatCheck.consistent" role="alert">
      ضريبة القيمة المضافة لا تطابق الإجمالي: المتوقع {{ money(vatCheck.expectedVat) }}
    </p>

    <figure v-if="valid">
      <QrcodeVue :value="payload" :size="160" level="M" render-as="svg" />
      <figcaption>امسح الرمز للتحقق من الفاتورة</figcaption>
    </figure>
    <ul v-else role="alert">
      <li v-for="problem in problems" :key="problem.tag">{{ describe(problem) }}</li>
    </ul>
  </article>
</template>
```

`useZatcaQr` holds only computed refs: no plugin, DOM or lifecycle hooks, so it also works during SSR and outside `setup()`. In Nuxt, import it explicitly from `vue-rtl-kit`.

## Draw the QR code {#draw-the-qr-code}

vue-rtl-kit stops at the text. Give the string to the QR library you already use as its text or value. It is plain ASCII, so every QR library can encode it:

```vue
<script setup lang="ts">
import QrcodeVue from 'qrcode.vue'

defineProps<{ payload: string }>()
</script>

<template>
  <QrcodeVue :value="payload" :size="160" level="M" render-as="svg" />
</template>
```

Without a component, for example to print from a server, with [`qrcode`](https://github.com/soldair/node-qrcode):

```ts
import QRCode from 'qrcode'

const svg = await QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: 'M' })
const dataUrl = await QRCode.toDataURL(payload, { errorCorrectionLevel: 'M' })
```

- Pass the string unchanged. Do not decode it, wrap it in a URL or in JSON, or add a prefix: a scanner must read exactly the Base64 text.
- Do not put the invoice values into the code as plain text or as a link to the invoice. Only the Base64 TLV text is read as a ZATCA code.
- Draw the code only when `valid` is `true`, or after `encodeZatcaQr` has returned.
- Keep the quiet zone (the blank margin) the library draws, and print the code large enough for a phone to scan from thermal paper.

To check your own output, scan the printed code and pass the text to `decodeZatcaQr`: an empty `problems` list and the five values you expect mean the bytes are right. See the [ZATCA API reference](/api#zatca) for complete signatures and TypeScript types.
