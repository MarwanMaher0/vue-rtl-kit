# CSV export for Arabic Excel

An admin table that joins cells with commas and writes the result to a `.csv` file works for the developer's test data and fails for the customer's. Arabic Excel opens a comma file as one merged column wherever the Windows list separator is a semicolon, reads UTF-8 without a byte order mark as Windows-1256 mojibake (`ÇáÇÓã`), turns `0551234567` into `551234567`, reads `1-2` as a date, and runs a cell that starts with `=` as a formula. `toCsv`, `csvDelimiterFor`, and `downloadCsv` handle one of these each. They are pure, Vue-free functions with no dependency and no network call; `downloadCsv` touches the DOM only when it is called in a browser and is a no-op on the server. `useCsvExport` wraps them for a Vue export button. The text round-trips through [`parseArabicCsv`](/guide/csv-import): the same cells come back.

## Write rows as CSV

`toCsv(rows, options?)` takes an array of rows — each an object keyed by column or an array of cells — and returns the CSV text. A UTF-8 byte order mark is prepended by default so Excel reads Arabic; pass `bom: false` to leave it out.

```ts
import { toCsv } from 'vue-rtl-kit'

toCsv([{ name: 'قلم', qty: 12 }], { bom: false }) // → 'name,qty\r\nقلم,12\r\n'
toCsv([{ name: 'قلم' }], { bom: false, columns: [{ key: 'name', header: 'الاسم' }] }) // → 'الاسم\r\nقلم\r\n'
toCsv([{ a: 1, b: 2 }], { bom: false, columns: ['b', 'a'] }) // → 'b,a\r\n2,1\r\n'
toCsv([['قلم', 12], ['دفتر', 3]], { bom: false }) // → 'قلم,12\r\nدفتر,3\r\n'
toCsv([{ d: new Date('2026-12-07T10:30:00Z') }], { bom: false }) // → 'd\r\n2026-12-07T10:30:00.000Z\r\n'
toCsv([{ a: null, b: undefined }], { bom: false }) // → 'a,b\r\n,\r\n'
```

- `columns` picks and orders the keys and gives each a `header` in Arabic or English. A column is a key (or, for an array row, a zero-based index) or `{ key, header?, numeric?, text? }`. The header defaults to the key.
- Without `columns`, object rows write every key in first-seen order across all rows, and array rows write every cell with no header row.
- A `Date` is written as ISO 8601 (`toISOString()`). `null`, `undefined`, an invalid `Date`, and a non-finite number are written as an empty cell.
- The row ending is `options.eol` (default `'\r\n'`, the RFC 4180 line break), written after every row including the last. With no rows and no columns the result is `''`, which `parseArabicCsv` reports as `'empty'`.

The byte order mark is the three bytes `EF BB BF`. Excel uses it to tell UTF-8 from the local code page, so Arabic survives a double-click open:

```ts
toCsv([{ name: 'قلم' }], { columns: [{ key: 'name', header: 'الاسم' }] }).charCodeAt(0) // → 0xFEFF
toCsv([{ name: 'قلم' }], { bom: false, columns: [{ key: 'name', header: 'الاسم' }] }).charCodeAt(0) // → 0x627
```

## Pick the delimiter for a locale

`csvDelimiterFor(locale?)` returns the field separator a locale's Excel expects: `';'` where the decimal separator is a comma, and `','` otherwise. The decimal separator is read from `Intl.NumberFormat`.

```ts
import { csvDelimiterFor, toCsv } from 'vue-rtl-kit'

csvDelimiterFor('en-US') // → ','
csvDelimiterFor('de-DE') // → ';'
csvDelimiterFor('fr-FR') // → ';'
csvDelimiterFor('ar-EG') // → ';'
csvDelimiterFor('ar-SA') // → ';'
csvDelimiterFor('fa-IR') // → ';'
csvDelimiterFor('ja-JP') // → ','
toCsv([{ name: 'قلم', price: 3.5 }], { bom: false, locale: 'de-DE' }) // → 'name;price\r\nقلم;3.5\r\n'
```

| Decimal separator | Locales (examples) | `csvDelimiterFor` |
| --- | --- | --- |
| Comma `,` | `de`, `fr`, `es`, `it`, `pt-BR`, `ru`, `tr`, `nl`, `pl`, `sv`, `fi`, `da`, `nb`, `cs`, `uk`, `vi`, `id` | `';'` |
| Arabic decimal separator `٫` (U+066B) | `ar-SA`, `ar-EG`, `fa-IR` | `';'` |
| Dot `.` | `en`, `ja`, `zh`, `he`, `hi` | `','` |

A comma decimal separator means Excel cannot also use a comma as the list separator, so it uses a semicolon. The Arabic decimal separator `٫` is the comma of Arabic and Persian locales, so they get a semicolon too. A malformed tag, or a runtime without the locale, falls back to `','`; with no argument the runtime's default locale is used. In `toCsv`, `delimiter` wins over `locale`, and `locale` wins over the default comma.

## Quote cells and keep the round trip

Quoting follows RFC 4180: a cell holding the delimiter, a double quote, CR or LF is wrapped in double quotes, and each inner quote is doubled.

```ts
import { parseArabicCsv, toCsv } from 'vue-rtl-kit'

toCsv([{ a: 'الشمري, خالد', b: 'شركة "النور"' }], { bom: false }) // → 'a,b\r\n"الشمري, خالد","شركة ""النور"""\r\n'
toCsv([{ a: 'سطر أول\nسطر ثان' }], { bom: false }) // → 'a\r\n"سطر أول\nسطر ثان"\r\n'
parseArabicCsv(toCsv([{ name: 'قلم رصاص', price: 3.5 }], { columns: [{ key: 'name', header: 'الاسم' }, { key: 'price', header: 'السعر' }] }), { delimiter: ',' }).rows // → [['قلم رصاص', '3.5']]
```

The text round-trips through `parseArabicCsv`: the same cells come back. Two normalizations are the parser's, not the writer's: a line break inside a cell reads back as `\n`, and outer spaces and bidi marks are trimmed from every cell, as they are from any file. Pass the same `delimiter` to the parser when your headers contain another candidate separator, so nothing is sniffed wrong.

## Guard formula injection

A cell that starts with `=`, `+`, `-`, `@`, tab or CR can run as a formula when Excel opens the file — the OWASP CSV-injection risk. `guardFormulas` (default `true`) prefixes a single quote so the cell is read as text, not executed.

```ts
import { toCsv } from 'vue-rtl-kit'

toCsv([{ x: '=SUM(A1)' }], { bom: false }) // → "x\r\n'=SUM(A1)\r\n"
toCsv([{ x: '+1+2' }], { bom: false }) // → "x\r\n'+1+2\r\n"
toCsv([{ x: '@SUM(A1)' }], { bom: false }) // → "x\r\n'@SUM(A1)\r\n"
toCsv([{ x: '=1' }], { bom: false, guardFormulas: false }) // → 'x\r\n=1\r\n'
```

Negative numbers are not broken. A `number` or `bigint` value, a column marked `numeric: true`, and a string that is entirely a plain decimal number all keep their sign:

```ts
toCsv([{ n: -5, m: -3.5 }], { bom: false }) // → 'n,m\r\n-5,-3.5\r\n'
toCsv([{ n: '-٥' }], { bom: false, columns: [{ key: 'n', numeric: true }] }) // → 'n\r\n-٥\r\n'
toCsv([{ n: '-5' }], { bom: false }) // → 'n\r\n-5\r\n'
toCsv([{ x: '-2+3' }], { bom: false }) // → "x\r\n'-2+3\r\n"
```

A guarded cell reads back through `parseArabicCsv` with its leading quote, because the quote is part of the neutralized text.

## Keep leading zeros as text

Excel drops the leading zero of a phone number, national ID or IBAN, and reads a long digit run as a number or a date. `keepAsText` (and a column's `text: true`) prefixes the cell with a tab and quotes it, so Excel reads it as text and the zeros survive. `parseArabicCsv` trims the tab back off, so the round trip returns the original cell.

```ts
import { parseArabicCsv, toCsv } from 'vue-rtl-kit'

toCsv([{ phone: '0551234567' }], { bom: false, keepAsText: ['phone'] }) // → 'phone\r\n"\t0551234567"\r\n'
parseArabicCsv(toCsv([{ phone: '0551234567', id: '007' }], { keepAsText: ['phone', 'id'] }), { delimiter: ',' }).rows // → [['0551234567', '007']]
```

The tab has to sit inside the quotes. An empty cell is left empty, not prefixed.

## Download the file

`downloadCsv(filename, csv)` saves the text through a `Blob` (`text/csv;charset=utf-8`) and a temporary anchor, and returns `true` when the download was triggered. On the server, or anywhere without a DOM, it is a no-op that returns `false`, so it is safe during SSR.

```ts
import { downloadCsv, toCsv } from 'vue-rtl-kit'

downloadCsv('العملاء.csv', toCsv([{ name: 'قلم' }])) // → false
```

The result above is the server's; in a browser it is `true`. The filename keeps Arabic letters and loses path separators, the characters Windows forbids (`\ / : * ? " < > |`), control characters and bidi controls (so an RTL override cannot disguise the extension). It is trimmed, falls back to `export` when nothing is left, and gains a `.csv` extension when it does not already end in one. The CSV text itself carries the byte order mark when `toCsv` wrote one.

## Vue export button with useCsvExport

`useCsvExport(rows, options?)` returns `{ csv, download }`. `csv` is a read-only computed ref of the CSV text; `download(filename?)` saves the current text (default filename `'export.csv'`) and returns `false` on the server. `rows` and `options` accept a value, a ref, or a getter, and `csv` recomputes when they change. Setup touches no DOM API and registers no lifecycle hook, so the composable is SSR-safe and also works outside a component.

```ts
import { useCsvExport } from 'vue-rtl-kit'
import { ref } from 'vue'

const rows = ref([{ name: 'قلم', qty: 12 }])
const { csv, download } = useCsvExport(rows, { bom: false, columns: [{ key: 'name', header: 'الاسم' }, { key: 'qty', header: 'الكمية' }] })
csv.value // → 'الاسم,الكمية\r\nقلم,12\r\n'
rows.value = [{ name: 'دفتر', qty: 3 }]
csv.value // → 'الاسم,الكمية\r\nدفتر,3\r\n'
download('العملاء.csv') // → false
```

```vue
<script setup lang="ts">
import { useCsvExport } from 'vue-rtl-kit'
import { ref } from 'vue'

const rows = ref([
  { name: 'قلم رصاص', phone: '0551234567', amount: 3.5 },
  { name: 'دفتر', phone: '0509876543', amount: 15 },
])

const { csv, download } = useCsvExport(rows, {
  columns: [
    { key: 'name', header: 'الاسم' },
    { key: 'phone', header: 'رقم الجوال', text: true },
    { key: 'amount', header: 'المبلغ', numeric: true },
  ],
})
</script>

<template>
  <section dir="rtl" lang="ar">
    <button type="button" @click="download('العملاء.csv')">تصدير CSV</button>
    <pre>{{ csv }}</pre>
  </section>
</template>
```

See the [CSV export API reference](/api#csv-export) for the full TypeScript signatures, and the [CSV import guide](/guide/csv-import) for reading the file back.
