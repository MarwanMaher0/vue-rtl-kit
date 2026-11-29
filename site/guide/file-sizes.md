# Formatting file sizes

Upload widgets and download lists usually build their size labels by hand:

```ts
const label = (bytes / 1e6).toFixed(1) + ' MB'
// '1.5 MB' — on every page, in every language
```

That label is wrong on an Arabic page in three ways at once: the unit stays Latin (`MB`) where the reader expects `ميغابايت`, the digits stay Western where an Egyptian or Saudi page may want `١٫٥`, and the unit never changes with the size — a 999-byte file is `0.0 MB`. `toFixed` also rounds against the binary float, not the decimal the reader sees, and a `bigint` byte count from the File System Access API turns into `NaN`. CLDR already has the unit names, the plural forms and the digits for every locale.

`formatFileSize` is a pure helper (zero Vue imports, no DOM access) that scales the byte count to the largest unit whose value is at least 1 and asks `Intl.NumberFormat` for the rest.

```ts
import { formatFileSize } from 'vue-rtl-kit'

const ar = { locale: 'ar', numberingSystem: 'latn' }
const eg = { locale: 'ar-EG', numberingSystem: 'arab' }

formatFileSize(1_500_000, ar) // '1.5 ميغابايت'
formatFileSize(1_500_000, eg) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'en', unitDisplay: 'short' }) // '1.5 MB'
formatFileSize(1_572_864, { ...eg, standard: 'iec' }) // '١٫٥ \u2066MiB\u2069'
```

The first argument is a `number` or a `bigint` of bytes. The second is optional; `locale` defaults to `'en'`, `standard` to `'si'` and `unitDisplay` to `'long'`.

## Units and standards

Two standards share the same six steps. `si` (the default) scales by powers of 1000 and writes the locale's own unit names through `Intl.NumberFormat` in `style: 'unit'`, using the sanctioned units `byte`, `kilobyte`, `megabyte`, `gigabyte`, `terabyte` and `petabyte`. `iec` scales by powers of 1024 and writes the documented IEC symbols, the same in every locale.

| Step | si name (×1000) | iec symbol (×1024) |
| --- | --- | --- |
| 0 | byte | B |
| 1 | kilobyte | KiB |
| 2 | megabyte | MiB |
| 3 | gigabyte | GiB |
| 4 | terabyte | TiB |
| 5 | petabyte | PiB |

```ts
const ar = { locale: 'ar', numberingSystem: 'latn' }

formatFileSize(999, ar) // '999 بايت'
formatFileSize(1000, ar) // '1 كيلوبايت'
formatFileSize(1_500_000, ar) // '1.5 ميغابايت'
formatFileSize(3_000_000_000, ar) // '3 غيغابايت'
formatFileSize(1024, { ...ar, standard: 'iec' }) // '1 \u2066KiB\u2069'
formatFileSize(1_048_576, { ...ar, standard: 'iec' }) // '1 \u2066MiB\u2069'
formatFileSize(1_073_741_824, { ...ar, standard: 'iec' }) // '1 \u2066GiB\u2069'
formatFileSize(1e15, ar) // '1 بيتابايت'
```

The largest unit whose value is at least 1 wins: 999 bytes stay bytes, 1000 is one kilobyte, 1024 with `standard: 'iec'` is one KiB. Petabyte (PiB) is the ceiling; a bigger value stays in it, so an exabyte is `1,000 petabytes`. A rounded value that reaches the next unit's size is carried into it — see [Rounding](#rounding).

The IEC symbols are Latin in every locale, so the helper appends them by hand and wraps each one in LRI ... PDI (`U+2066` / `U+2069`), the same isolate [`isolate()`](/guide/text-helpers) emits. Inside an Arabic sentence the number reads right to left with the text while `MiB` keeps its left-to-right order; `unitDisplay` does not apply to these fixed symbols.

## Arabic unit names

The unit names come from CLDR, with the plural machinery of `Intl.NumberFormat` behind them. For the borrowed byte units Arabic writes the number and keeps the counted noun in the same form for every count — `1 بايت`, `2 بايت`, `3 بايت`, `11 بايت`, `100 بايت` — while English switches between `byte` and `bytes`. Whatever forms a locale has, the helper picks them; you never join a number to a word yourself.

| Count | ar (long) | en (long) |
| --- | --- | --- |
| 1 | `1 بايت` | `1 byte` |
| 2 | `2 بايت` | `2 bytes` |
| 3 | `3 بايت` | `3 bytes` |
| 11 | `11 بايت` | `11 bytes` |
| 100 | `100 بايت` | `100 bytes` |

```ts
const ar = { locale: 'ar', numberingSystem: 'latn' }

formatFileSize(1, ar) // '1 بايت'
formatFileSize(2, ar) // '2 بايت'
formatFileSize(3, ar) // '3 بايت'
formatFileSize(11, ar) // '11 بايت'
formatFileSize(100, ar) // '100 بايت'
formatFileSize(2, { locale: 'en' }) // '2 bytes'
```

The same holds for every unit: `كيلوبايت`, `ميغابايت`, `غيغابايت`, `تيرابايت` and `بيتابايت` keep their form after a number, and the digits follow the numbering system you ask for.

## Digit shapes

`numberingSystem` picks the digits: `'latn'` for `0123`, `'arab'` for `٠١٢٣`, `'arabext'` for the Persian `۰۱۲۳`. Without it the digits are the locale's own, and those depend on the CLDR version of the runtime: `ar-EG` and `ar-SA` use Arabic-Indic digits, while plain `ar` uses Western digits in current engines and Arabic-Indic digits in older ones. Pass `numberingSystem` whenever the design calls for one shape, and always when the page is rendered on a server and hydrated in a browser.

```ts
formatFileSize(1_500_000, { locale: 'ar-EG' }) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'ar-EG', numberingSystem: 'latn' }) // '1.5 ميغابايت'
formatFileSize(1_500_000, { locale: 'ar-SA', numberingSystem: 'arab' }) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'fa' }) // '۱٫۵ مگابایت'
```

An unknown numbering system falls back to `'latn'`. A `-u-nu-` extension already in the locale tag wins over the option. The decimal and grouping separators are the locale's own too: `١٫٥` with the Arabic decimal separator `٫`, `١٬٠٠٠` with the Arabic thousands separator `٬`.

## Unit display styles

`unitDisplay` chooses between the long name, the short symbol and the narrow form the locale has. It applies to `si` only; the IEC symbols are fixed.

| unitDisplay | ar with latn (1.5 MB) | en (1.5 MB) |
| --- | --- | --- |
| `'long'` (default) | `1.5 ميغابايت` | `1.5 megabytes` |
| `'short'` | `1.5 م.ب` | `1.5 MB` |
| `'narrow'` | `1.5 م.ب` | `1.5MB` |

```ts
const ar = { locale: 'ar', numberingSystem: 'latn' }

formatFileSize(1_500_000, { ...ar, unitDisplay: 'short' }) // '1.5 م.ب'
formatFileSize(1_500_000, { ...ar, unitDisplay: 'narrow' }) // '1.5 م.ب'
formatFileSize(512, { ...ar, unitDisplay: 'narrow' }) // '512 ب'
formatFileSize(1_500_000, { locale: 'en', unitDisplay: 'narrow' }) // '1.5MB'
```

Some Arabic short and long forms coincide (`كيلوبايت` for both), and some narrow forms carry a space (`1.5 م.ب`) where English closes it up (`1.5MB`). The helper returns whatever CLDR ships; it does not strip or insert spaces of its own.

## Rounding

`maximumFractionDigits` (0 to 20) caps the digits after the decimal point. It defaults to 1, and to 0 for bytes, so a byte count is always whole. Rounding is `Intl.NumberFormat`'s own — half away from zero on the decimal value, not `toFixed` on the binary float.

```ts
formatFileSize(1_234_567) // '1.2 megabytes'
formatFileSize(1_234_567, { maximumFractionDigits: 0 }) // '1 megabyte'
formatFileSize(1_234_567, { maximumFractionDigits: 2 }) // '1.23 megabytes'
formatFileSize(1_250_000) // '1.3 megabytes'
formatFileSize(512.6) // '513 bytes'
formatFileSize(999_949) // '999.9 kilobytes'
formatFileSize(999_950) // '1 megabyte'
formatFileSize(999_999) // '1 megabyte'
formatFileSize(1_048_575, { standard: 'iec' }) // '1 \u2066MiB\u2069'
```

The unit is chosen from the exact value, then the rounded number is checked against the step: if it reaches 1000 (or 1024 for `iec`), the value is carried into the next unit and recomputed, so 999,999 bytes is `1 megabyte`, never `1,000 kilobytes`, and 1,048,575 bytes with `standard: 'iec'` is `1 MiB`. At petabyte (`PiB`) there is no next unit, so the value is kept (`1,000 petabytes`). The plural form follows the rounded number, so `1_500_000` with `maximumFractionDigits: 0` is `2 megabytes`.

## Zero, negative and bigint values

```ts
const ar = { locale: 'ar', numberingSystem: 'latn' }

formatFileSize(0, ar) // '0 بايت'
formatFileSize(0, { locale: 'ar-EG', numberingSystem: 'arab' }) // '٠ بايت'
formatFileSize(-0) // '0 bytes'
formatFileSize(-1_500_000, ar) // '\u200E-1.5 ميغابايت'
formatFileSize(-1_500_000, { locale: 'en' }) // '-1.5 megabytes'
formatFileSize(BigInt(2) ** BigInt(60)) // '1,152.9 petabytes'
formatFileSize(BigInt(2) ** BigInt(60), { standard: 'iec' }) // '1,024 \u2066PiB\u2069'
formatFileSize(BigInt(1024), { standard: 'iec' }) // '1 \u2066KiB\u2069'
```

- **Zero** is written in bytes (`0 bytes`, `٠ بايت`, `0 B`) and never carries a sign, so `-0` is `0 bytes`.
- **Negative** values keep the locale's minus sign with its bidi mark, in front of the number (`U+200E` before `-` in Arabic with Western digits, `U+061C` with Arabic-Indic digits). A size delta or a freed-space figure reads correctly; a file size itself should not be negative, so clamp the input if the source can produce one.
- **bigint** keeps its exact value above `Number.MAX_SAFE_INTEGER`: the helper scales it with bigint arithmetic and only converts the scaled value to a number, so `2n ** 60n` bytes is `1,152.9 petabytes`, not a rounded float of the raw count.

## In a component

`formatFileSize` is a standalone function: it does not read the direction store, so pass it the current locale, and the numbering system when the app pins one. In Nuxt it is not auto-imported; import it from `vue-rtl-kit`.

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { formatFileSize, useDirection } from 'vue-rtl-kit'

const props = defineProps<{ files: { name: string, bytes: number | bigint }[] }>()
const { locale } = useDirection()

const rows = computed(() =>
  props.files.map(file => ({
    name: file.name,
    size: formatFileSize(file.bytes, { locale: locale.value, numberingSystem: 'arab' }),
  })))
</script>

<template>
  <article class="card">
    <h3>الملفات المرفوعة</h3>
    <ul>
      <li v-for="row in rows" :key="row.name">
        <span class="name">{{ row.name }}</span>
        <span class="size">{{ row.size }}</span>
      </li>
    </ul>
  </article>
</template>
```

With `locale` set to `ar-EG`, a 1.5 MB report and a 240 KB image render as `١٫٥ ميغابايت` and `٢٤٠ كيلوبايت`, each reading right to left inside the RTL card. The helper never touches the DOM, so the same call works in any SSR render; the words come from the `Intl` data of whichever runtime formats them. For a Latin IEC symbol inside a sentence, the built-in LRI ... PDI isolate already keeps it in order — no extra `<bdi>` needed around the size.

## Options

```ts
type FileSizeStandard = 'si' | 'iec'

interface FormatFileSizeOptions {
  locale?: string // default 'en'
  standard?: FileSizeStandard // default 'si'
  maximumFractionDigits?: number // default 1, and 0 for bytes; an integer 0 to 20
  unitDisplay?: 'short' | 'long' | 'narrow' // default 'long'; si only
  numberingSystem?: string // default: the digits of the locale
}

function formatFileSize(bytes: number | bigint, options?: FormatFileSizeOptions): string
```

| Option | Default | Description |
| --- | --- | --- |
| `locale` | `'en'` | BCP 47 locale. `ar_EG` is read as `ar-EG`; a malformed tag falls back to its language subtag, then to `'en'`, instead of throwing. |
| `standard` | `'si'` | `'si'` scales by powers of 1000 with the locale's unit names; `'iec'` scales by powers of 1024 with the Latin IEC symbols. |
| `maximumFractionDigits` | `1`, and `0` for bytes | Digits after the decimal point, an integer from 0 to 20. Rounding is half away from zero; a rounded value that reaches the next unit is carried into it. |
| `unitDisplay` | `'long'` | `'long'`, `'short'` or `'narrow'` unit names for `si`. Not used by `iec`. |
| `numberingSystem` | the locale's own | `'latn'`, `'arab'`, `'arabext'` or any other CLDR numbering system; an unknown one falls back to `'latn'`. |

## Invalid input

In development invalid input throws a `TypeError` that names what is wrong. In production (`NODE_ENV === 'production'`, or a browser build with no `process` global) the helper returns an empty string instead, so a bad value leaves a gap rather than crashing a render.

```ts
formatFileSize(Number.NaN) // TypeError in development; '' in production
formatFileSize(Number.POSITIVE_INFINITY) // TypeError — every byte count must be finite
formatFileSize('1024') // TypeError — a numeric string is not a number
formatFileSize(1024, { standard: 'binary' }) // TypeError — not a standard
formatFileSize(1024, { maximumFractionDigits: 21 }) // TypeError — 0 to 20
```

Invalid means: a byte count that is not a finite `number` or a `bigint`, an unknown `standard` or `unitDisplay`, a `maximumFractionDigits` that is not an integer between 0 and 20, or a `locale` that is not a string. A malformed locale tag is not an error; it falls back as described above.

See the [API reference](/api#format-file-size) for the full signature.