# CSV import from Arabic spreadsheets

An import screen that calls `file.text()` and splits on commas works for the developer's test file and fails for the customer's. Arabic Excel saves "CSV (Comma delimited)" in Windows-1256, so the names arrive as `ÇáÇÓã`. The separator is a semicolon wherever the Windows list separator is one, a tab in "Unicode Text", and the Arabic comma (`،`) in a list typed by hand. Headers come as `الإســم` or `الاسم` or `Name`, with tashkeel, tatweel and pasted bidi marks. Amounts are written `١٬٢٥٠٫٥٠`. `decodeCsvBytes`, `parseArabicCsv`, `matchHeaders`, and `toNumber` handle one of these each. They are pure, Vue-free functions with no dependency, no DOM access and no network call, and `useCsvImport` runs them over a `File` for a Vue form.

## Decode the file bytes

`decodeCsvBytes(bytes, options?)` takes an `ArrayBuffer`, a `Uint8Array` (a Node.js `Buffer` is one), or an array of byte values, and returns `{ text, encoding }`. The text has no byte order mark.

```ts
import { decodeCsvBytes } from 'vue-rtl-kit'

const utf8 = new TextEncoder().encode('الاسم,المبلغ')
const excel = [0xC7, 0xE1, 0xC7, 0xD3, 0xE3, 0x3B, 0xC7, 0xE1, 0xE3, 0xC8, 0xE1, 0xDB]

decodeCsvBytes(utf8) // → { text: 'الاسم,المبلغ', encoding: 'utf-8' }
decodeCsvBytes([0xEF, 0xBB, 0xBF, ...utf8]) // → { text: 'الاسم,المبلغ', encoding: 'utf-8' }
decodeCsvBytes(excel) // → { text: 'الاسم;المبلغ', encoding: 'windows-1256' }
decodeCsvBytes([0xFF, 0xFE, 0x27, 0x06, 0x09, 0x00, 0x28, 0x06]) // → { text: 'ا\tب', encoding: 'utf-16le' }
decodeCsvBytes([0xFE, 0xFF, 0x06, 0x27, 0x00, 0x09, 0x06, 0x28]) // → { text: 'ا\tب', encoding: 'utf-16be' }
decodeCsvBytes([0xC8, 0xA1], { encoding: 'windows-1256' }) // → { text: 'ب،', encoding: 'windows-1256' }
decodeCsvBytes([0xC7, 0xE4, 0xC7, 0xD3, 0xE5], { fallback: 'iso-8859-6' }) // → { text: 'الاسم', encoding: 'iso-8859-6' }
```

The encoding is chosen in this order, and the first step that applies wins:

| Step | The bytes | `encoding` | Where such a file comes from |
| --- | --- | --- | --- |
| 1 | `options.encoding` is given | The name `TextDecoder` reports for that label | The app already knows the encoding, or the user picked it |
| 2 | Start with `EF BB BF` | `'utf-8'` | Excel "CSV UTF-8 (Comma delimited)", Notepad |
| 2 | Start with `FF FE` | `'utf-16le'` | Excel "Unicode Text (*.txt)" |
| 2 | Start with `FE FF` | `'utf-16be'` | Tools that write big-endian UTF-16 |
| 3 | Every byte sequence is valid UTF-8 | `'utf-8'` | Google Sheets, Numbers, LibreOffice, most web exports |
| 4 | Anything else | `'windows-1256'`, or `options.fallback` | Excel "CSV (Comma delimited)" on Arabic Windows |

- A byte order mark comes before the UTF-8 check, so a marked file with one damaged byte stays UTF-8 (with `U+FFFD` for that byte) instead of turning into Windows-1256 letters.
- The UTF-8 check is strict. Two Arabic letters in a row are two bytes above `0xBF` in Windows-1256, which is never valid UTF-8, so real Arabic text in Windows-1256 does not pass as UTF-8. Plain ASCII is valid UTF-8 and reads the same either way.
- `encoding` skips detection. Use it when the user picks the encoding from a list after seeing a wrong preview. A label the runtime does not know is ignored and detection runs.
- `fallback` replaces Windows-1256 in step 4, for example `'iso-8859-6'` for exports of old Unix systems or `'windows-1252'` for French files from the Maghreb.
- Decoding uses the runtime's `TextDecoder`. Browsers and the official Node.js builds know Windows-1256; a Node.js build without full ICU does not, and then the bytes are read as UTF-8 with `U+FFFD` for what cannot be read.

## Parse rows and cells

`parseArabicCsv(text, options?)` returns `{ headers, rows, delimiter, errors, rowNumbers }` and never throws. `headers` is the first row that is not blank, `rows` holds the cells of every later row, and `rowNumbers[i]` is the row of the file that `rows[i]` came from, counted from 1 the way a spreadsheet numbers it.

```ts
import { parseArabicCsv } from 'vue-rtl-kit'

parseArabicCsv('الاسم;المبلغ\r\nقلم رصاص;٣٫٥٠\r\n') // → { headers: ['الاسم', 'المبلغ'], rows: [['قلم رصاص', '٣٫٥٠']], delimiter: ';', errors: [], rowNumbers: [2] }
parseArabicCsv('الاسم,المدينة\nسارة,القاهرة').delimiter // → ','
parseArabicCsv('الاسم\tالمدينة\nسارة\tالقاهرة').delimiter // → '\t'
parseArabicCsv('الاسم، المدينة\nسارة، القاهرة').rows // → [['سارة', 'القاهرة']]
parseArabicCsv('الاسم;السعر, بالريال;الكمية\nقلم;3,5;12').headers // → ['الاسم', 'السعر, بالريال', 'الكمية']
parseArabicCsv('الاسم|المبلغ\nقلم|3,5', { delimiter: '|' }).rows // → [['قلم', '3,5']]
```

The delimiter is `options.delimiter`, or it is sniffed from the header row: each of the four candidates below splits that row, and the one that gives the most cells wins. A delimiter inside a quoted header does not count. On a tie the order of the table decides, so a file with a single column reports `','`. Only the header row is read for this: decimal commas in the data rows do not change the result, but a comma inside an unquoted header counts as a comma, so pass `delimiter` when the app knows it.

| Delimiter | Code point | Where such a file comes from |
| --- | --- | --- |
| `,` | `U+002C` | Excel with a comma as the list separator, Google Sheets, most web exports |
| `;` | `U+003B` | Excel on Windows where the regional list separator is a semicolon, as it is for Arabic and most European formats |
| Tab | `U+0009` | Excel "Unicode Text (*.txt)", TSV files |
| `،` | `U+060C` | Lists typed by hand on an Arabic keyboard |

A field in double quotes may hold the delimiter, line breaks, and a quote written twice:

```ts
parseArabicCsv('الاسم,العنوان\n"العتيبي, سلطان","حي النرجس\nشارع ١٥"').rows // → [['العتيبي, سلطان', 'حي النرجس\nشارع ١٥']]
parseArabicCsv('الاسم,الشركة\nسعد,"مؤسسة ""النور"" للتجارة"').rows // → [['سعد', 'مؤسسة "النور" للتجارة']]
parseArabicCsv('المنتج,المقاس\nشاشة 32",32"').rows // → [['شاشة 32"', '32"']]
parseArabicCsv('الاسم,العنوان\n"نورة","سطر أول\r\nسطر ثان"\nسعد,جدة').rowNumbers // → [2, 3]
```

- A quote opens a field only at its start, after any spaces or bidi marks. Anywhere else it is text, so `32"` stays as it is.
- Rows end at `\r\n`, `\n`, or `\r`. A line break inside a quoted cell is returned as `\n`, and the row still counts as one row, as it does in a spreadsheet.

Every cell is cleaned the same way, quoted or not:

```ts
parseArabicCsv('\u200Fالاسم\u200F, المبلغ \n\u200Eقلم\u200E,  5 ').headers // → ['الاسم', 'المبلغ']
parseArabicCsv('\u200Fالاسم\u200F, المبلغ \n\u200Eقلم\u200E,  5 ').rows // → [['قلم', '5']]
parseArabicCsv('\uFEFFالاسم,المبلغ\nقلم,5').headers // → ['الاسم', 'المبلغ']
parseArabicCsv('الاسم,المدينة,الهاتف\nسارة\n\n,,\nعلي,جدة,055,,').rows // → [['سارة', '', ''], ['علي', 'جدة', '055']]
parseArabicCsv('الاسم,المدينة,الهاتف\nسارة\n\n,,\nعلي,جدة,055,,').rowNumbers // → [2, 5]
```

- Bidi marks (`U+061C`, `U+200E`, `U+200F`, `U+202A–U+202E`, `U+2066–U+2069`) are removed from the whole cell, then the spaces, no-break spaces and byte order mark around it. Spaces inside the cell stay. The zero width non-joiner (`U+200C`) stays too, because Persian spelling needs it.
- Rows whose cells are all empty are left out. `rowNumbers` keeps the file row of the rows that stay, so an error message can name the row the user sees in Excel.
- Empty cells at the end of a row are dropped, and a short row is padded with `''` to the width of the header. Excel leaves out the delimiters of empty trailing cells, so a short row is not an error.

## Problems in the file

`errors` lists what is wrong with the file in row order, as `{ row, code }`. The rest of the file is still read.

```ts
parseArabicCsv('').errors // → [{ row: 0, code: 'empty' }]
parseArabicCsv('الاسم,المبلغ\nقلم,3\nحاسوب,1,250').errors // → [{ row: 3, code: 'too-many-fields' }]
parseArabicCsv('الاسم,المبلغ\nقلم,3\nحاسوب,1,250').rows // → [['قلم', '3'], ['حاسوب', '1', '250']]
parseArabicCsv('الاسم,المبلغ\n"دفتر,5\nممحاة,1').errors // → [{ row: 2, code: 'unclosed-quote' }]
parseArabicCsv('الاسم,المبلغ\n"دفتر" جديد,5').errors // → [{ row: 2, code: 'invalid-quote' }]
parseArabicCsv('الاسم,المبلغ\n"دفتر" جديد,5').rows // → [['دفتر جديد', '5']]
```

| `code` | `row` | Meaning |
| --- | --- | --- |
| `'empty'` | `0` | The file has no header row: it is empty, or holds only blank rows. |
| `'too-many-fields'` | The row | The row has more cells than the header. The extra cells are kept at the end of the row. The usual cause is an unquoted thousands separator, as in `1,250`. |
| `'unclosed-quote'` | The row the field is on | A quoted field runs to the end of the file. What was read is kept as that cell. |
| `'invalid-quote'` | The row | Text follows a closing quote. The text is kept in the cell. Reported once per field. |

## Match headers to your columns

`matchHeaders(headers, schema)` maps the keys your code works with to the columns of the file. A schema entry is one header name, a list of names in Arabic or English, or an object with `names`, `required`, and `parse`. The key itself always counts as a name.

```ts
import { matchHeaders } from 'vue-rtl-kit'

const schema = {
  name: ['الاسم', 'اسم العميل'],
  phone: ['رقم الجوال', 'Mobile'],
  city: { names: 'المدينة', required: false },
}

matchHeaders(['الإســم', 'رَقْم الجوّال', 'المدينه'], schema) // → { columns: { name: 0, phone: 1, city: 2 }, missing: [], unknown: [] }
matchHeaders(['MOBILE', 'Name'], schema) // → { columns: { name: 1, phone: 0, city: -1 }, missing: [], unknown: [] }
matchHeaders(['اسم العميل', 'ملاحظات'], schema) // → { columns: { name: 0, phone: -1, city: -1 }, missing: ['phone'], unknown: ['ملاحظات'] }
matchHeaders(['الاسم', 'الأسم', 'رقم الجوال'], schema).unknown // → ['الأسم']
matchHeaders(parseArabicCsv('\u200Fالاسم\u200F;رقم_الجوال\n').headers, schema).missing // → []
```

- `columns` has the zero-based column of every key, or `-1` where no header matched.
- `missing` lists the required keys without a column. An entry is required unless it says `required: false`.
- `unknown` lists the headers no key was mapped to, as written in the file. A repeat of a header that an earlier column already took is listed here too. Blank headers are ignored.
- Where two keys claim the same name, the later key has it.

A header matches a name when the two are equal after both are normalized. These differences are ignored:

| Difference | Header in the file | Name in the schema |
| --- | --- | --- |
| Tashkeel | `الاِسْمُ` | `الاسم` |
| Tatweel | `الاســـم` | `الاسم` |
| Alef with hamza | `الأسم` | `الاسم` |
| Alef with hamza below | `الاجمالي` | `الإجمالي` |
| Alef with madda | `اخر تحديث` | `آخر تحديث` |
| Hamza on waw or ya | `قايمة الاسعار` | `قائمة الأسعار` |
| Alef maqsura for ya | `الإجمالى` | `الإجمالي` |
| Persian ya | `الإجمالی` | `الإجمالي` |
| Ha for ta marbuta | `المدينه` | `المدينة` |
| Spaces, `_`, and `-` | `رقم_الجوال` | `رقم الجوال` |
| Letter case | `MOBILE` | `Mobile` |
| Latin accents | `Prenom` | `Prénom` |
| Presentation forms | `ﺍﻻﺳﻢ` | `الاسم` |

Bidi marks and other invisible format characters are ignored as well. Matching is exact after that: `الاسم الأول` does not match `الاسم`, so list every header your customers use.

## Read numbers

`toNumber(cell)` reads a cell as a number and returns `null` when it is not one. It needs no locale, because a spreadsheet cell does not say which one wrote it.

```ts
import { toNumber } from 'vue-rtl-kit'

toNumber('١٢٣') // → 123
toNumber('۱۲۳') // → 123
toNumber('١٬٢٣٤٫٥٦') // → 1234.56
toNumber('1,234.56') // → 1234.56
toNumber('1.234,56') // → 1234.56
toNumber('1 234,5') // → 1234.5
toNumber('1,234') // → 1234
toNumber('12,5') // → 12.5
toNumber('1.234') // → 1.234
toNumber('١٢٣-') // → -123
toNumber('(١٬٢٠٠)') // → -1200
toNumber('\u200F-٥\u200F') // → -5
toNumber('١٢ ريال') // → null
toNumber('2026-01-04') // → null
toNumber('') // → null
```

- Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits are folded to `0–9`. Bidi marks and outer spaces are dropped.
- `٫` (`U+066B`) is the decimal separator. `٬` (`U+066C`), spaces, and the apostrophe are thousands separators, and must sit before groups of three digits.
- `.` is the decimal separator and `,` (or `،`) the thousands separator, except where only the other reading fits: `1.234,56`, `12,5`, and `1.234.567` are read as `1234.56`, `12.5`, and `1234567`. `1,234` is one thousand two hundred thirty-four, and `1.234` is one and a fraction.
- A minus sign (`-` or `−`) may come first or last, and accounting parentheses are negative. A leading `+` is allowed.
- Letters, currency names, percent signs, exponents, dates, and thousands groups that are not three digits give `null`. A finite number is returned as it is.

`toNumber` is for file cells. For a number typed into a form field in a known locale, use [`useNumberInput`](/guide/number-input) or [`parseNumber`](/guide/use-format).

## Vue import form with `useCsvImport`

`useCsvImport(schema, options?)` takes a `File` or `Blob` through `load(file)` and runs the four steps: decode, parse, match, and check every row against the schema. Give a schema entry a `parse` function, such as `toNumber`, to turn the cell text into the value your code needs.

```ts
import { toNumber, useCsvImport } from 'vue-rtl-kit'

const csv = useCsvImport({
  name: ['الاسم', 'اسم العميل'],
  amount: { names: ['المبلغ'], parse: toNumber },
  notes: { names: ['ملاحظات'], required: false },
})

csv.status.value // → 'idle'
await csv.load(new Blob(['الإسم;المبلغ;المدينة\nسلطان;١٬٢٥٠٫٥٠;الرياض\n;مجاناً;جدة\n']))
csv.status.value // → 'ready'
csv.encoding.value // → 'utf-8'
csv.delimiter.value // → ';'
csv.headers.value // → ['الإسم', 'المبلغ', 'المدينة']
csv.mapping.value // → { columns: { name: 0, amount: 1, notes: -1 }, missing: [], unknown: ['المدينة'] }
csv.preview.value // → [{ row: 2, values: { name: 'سلطان', amount: 1250.5, notes: '' } }, { row: 3, values: { name: '', amount: null, notes: '' } }]
csv.errors.value // → [{ row: 3, code: 'required', key: 'name' }, { row: 3, code: 'invalid', key: 'amount' }]
csv.reset()
csv.status.value // → 'idle'
csv.rows.value // → []
```

| Returned | Value |
| --- | --- |
| `status` | `'idle'` before a file, `'reading'` while it loads, `'ready'` once it is parsed, `'error'` when the file could not be read. |
| `error` | What the read failed with while `status` is `'error'`, otherwise `undefined`. |
| `encoding` | The encoding `decodeCsvBytes` used, or `undefined` until `status` is `'ready'`. |
| `delimiter` | The delimiter `parseArabicCsv` used, or `undefined` until `status` is `'ready'`. |
| `headers` | The header cells as written in the file. |
| `mapping` | The result of `matchHeaders`: `columns`, `missing`, and `unknown`. |
| `preview` | The first `previewRows` entries of `rows`. `previewRows` defaults to `10`. |
| `rows` | Every data row as `{ row, values }`: the file row number and the cells keyed by the schema. |
| `errors` | Every problem of every row in row order, as `{ row, code, key? }`. |
| `load(file)` | Reads a `File` or `Blob`. The promise resolves when `status` has left `'reading'` and never rejects. Called without a file, it resets. |
| `reset()` | Drops the file and returns to `'idle'`. |

All but `load` and `reset` are read-only computed refs. `errors` holds the problems `parseArabicCsv` found plus two that come from the schema:

| Row `code` | `key` | Meaning |
| --- | --- | --- |
| `'required'` | The schema key | The cell is empty and the column is required. |
| `'invalid'` | The schema key | The cell has text and the column's `parse` returned `null` or `undefined` for it. |

- `values` holds what `parse` returned, or the cell text for a column without `parse`. A column the file does not have reads as an empty cell. It is named once in `mapping.missing`, not on every row.
- `schema` and `options` accept a value, a ref, or a getter. A schema change updates `mapping`, `preview`, `rows`, and `errors` without reading the file again. The options `encoding`, `fallback`, and `delimiter` are read on each `load`.
- When `load` is called again before the last read finished, or `reset` is called, the older read is ignored.
- The file is read with `Blob.arrayBuffer()` inside `load` only. Setup touches no DOM API and registers no lifecycle hook, so the composable is safe during SSR and can also be used outside a component.
- The whole file is held in memory. That suits the spreadsheets people upload by hand; send a file of hundreds of megabytes to the server instead.
- jsdom 25 has no `Blob.arrayBuffer()`, so there `load` ends in `'error'` with a `TypeError`. Test a component that uses `useCsvImport` in the `node` or `happy-dom` environment of Vitest, or in a real browser.

```vue
<script setup lang="ts">
import { toNumber, useCsvImport } from 'vue-rtl-kit'
import type { CsvRowErrorCode } from 'vue-rtl-kit'

const columns = {
  name: { names: ['الاسم', 'اسم العميل', 'Name'] },
  phone: { names: ['رقم الجوال', 'الهاتف', 'Mobile'] },
  amount: { names: ['المبلغ', 'الإجمالي', 'Amount'], parse: toNumber },
  notes: { names: ['ملاحظات', 'Notes'], required: false },
}

const labels: Record<keyof typeof columns, string> = {
  name: 'الاسم',
  phone: 'رقم الجوال',
  amount: 'المبلغ',
  notes: 'ملاحظات',
}

const messages: Record<CsvRowErrorCode, string> = {
  'empty': 'الملف فارغ',
  'unclosed-quote': 'علامة تنصيص لم تُغلق',
  'invalid-quote': 'نص بعد علامة التنصيص الختامية',
  'too-many-fields': 'عدد الخلايا أكبر من عدد الأعمدة',
  'required': 'خلية مطلوبة فارغة',
  'invalid': 'قيمة غير صالحة',
}

const { status, encoding, mapping, preview, rows, errors, load, reset } = useCsvImport(columns, { previewRows: 5 })

function onChange(event: Event) {
  void load((event.target as HTMLInputElement).files?.[0])
}
</script>

<template>
  <form dir="rtl" lang="ar" @reset="reset()">
    <label>
      ملف العملاء (CSV)
      <input type="file" accept=".csv,.txt,text/csv" @change="onChange">
    </label>
    <button type="reset">إزالة الملف</button>

    <p v-if="status === 'reading'">جارٍ قراءة الملف…</p>
    <p v-else-if="status === 'error'" role="alert">تعذّرت قراءة الملف.</p>

    <template v-else-if="status === 'ready'">
      <p>عدد الصفوف: {{ rows.length }}، الترميز: <bdi>{{ encoding }}</bdi></p>
      <p v-if="mapping.missing.length" role="alert">
        أعمدة ناقصة: {{ mapping.missing.map(key => labels[key]).join('، ') }}
      </p>
      <p v-if="mapping.unknown.length">أعمدة لن تُستورد: {{ mapping.unknown.join('، ') }}</p>

      <table>
        <thead>
          <tr>
            <th scope="col">الصف</th>
            <th v-for="(label, key) in labels" :key="key" scope="col">{{ label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in preview" :key="row.row">
            <th scope="row">{{ row.row }}</th>
            <td v-for="(label, key) in labels" :key="key" dir="auto">{{ row.values[key] }}</td>
          </tr>
        </tbody>
      </table>

      <ul v-if="errors.length">
        <li v-for="(error, index) in errors" :key="index">
          الصف {{ error.row }}: {{ messages[error.code] }}<template v-if="error.key"> ({{ labels[error.key] }})</template>
        </li>
      </ul>
    </template>
  </form>
</template>
```

See the [CSV import API reference](/api#csv-import) for the full TypeScript signatures.
