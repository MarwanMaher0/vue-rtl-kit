# Quantities and units

A distance, weight or land-area field in an Arabic app receives what people type, and `Number()` cannot read any of it:

```ts
Number('٥ كم') // NaN
Number('3 kilo') // NaN
Number('2.5 feddan') // NaN
```

The way back is broken too. A page that prints `5 km` or `2 feddan` in an Arabic sentence shows Latin unit names and Western digits, uses one noun form for every count where Arabic needs `فدانان`, `٣ أفدنة`, `١١ فدانًا` and `١٠٠ فدان`, and is drawn as `km 5` because the digit follows the Arabic word before it. `Intl.NumberFormat` has no feddan, no dunam and no square metre, and in Arabic it writes minus one metre as `متر`: the sign is lost together with the digit.

`src/units.ts` has three helpers for this. `parseQuantity`, `convertQuantity` and `formatQuantity` are pure (no Vue, no DOM). `useQuantity` is the SSR-safe composable for a text field.

```ts
import { convertQuantity, formatQuantity, parseQuantity } from 'vue-rtl-kit'

parseQuantity('٥ كم') // → { ok: true, value: 5, unit: 'km', dimension: 'length' }
convertQuantity(5, 'km', 'mi') // → 3.10685596119
formatQuantity(5, 'km', { locale: 'ar' }) // → '\u2067٥ كم\u2069'
formatQuantity(3, 'feddan', { locale: 'ar-EG' }) // → '\u2067٣ أفدنة\u2069'
```

## Units

There are 26 unit ids in six dimensions. Only units of one dimension convert into each other. `UNIT_DIMENSIONS` is the frozen table of the dimension of every id.

| Dimension | Unit ids |
| --- | --- |
| `length` | `mm`, `cm`, `m`, `km`, `in`, `ft`, `mi` |
| `mass` | `mg`, `g`, `kg`, `t`, `lb` |
| `volume` | `ml`, `l` |
| `area` | `m2`, `km2`, `ha`, `ft2`, `feddan`, `dunam` |
| `speed` | `km/h`, `m/s`, `mph` |
| `temperature` | `celsius`, `fahrenheit`, `kelvin` |

```ts
import { UNIT_DIMENSIONS } from 'vue-rtl-kit'

UNIT_DIMENSIONS.feddan // → 'area'
UNIT_DIMENSIONS['km/h'] // → 'speed'
Object.keys(UNIT_DIMENSIONS).length // → 26
```

## Reading what people type

`parseQuantity(text, options?)` reads one number followed by one unit. It never throws: the result is `{ ok: true, value, unit, dimension }` or `{ ok: false, reason }`. The value is the number as written, in the unit as written; nothing is converted or rounded.

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('3 kilo') // → { ok: true, value: 3, unit: 'kg', dimension: 'mass' }
parseQuantity('2.5 feddan') // → { ok: true, value: 2.5, unit: 'feddan', dimension: 'area' }
parseQuantity('70 F') // → { ok: true, value: 70, unit: 'fahrenheit', dimension: 'temperature' }
parseQuantity('١٬٢٥٠٫٥ كجم') // → { ok: true, value: 1250.5, unit: 'kg', dimension: 'mass' }
parseQuantity('\u2212٥ °م') // → { ok: true, value: -5, unit: 'celsius', dimension: 'temperature' }
parseQuantity('120 كم/س') // → { ok: true, value: 120, unit: 'km/h', dimension: 'speed' }
parseQuantity('٥ أمتار مربعة') // → { ok: true, value: 5, unit: 'm2', dimension: 'area' }
```

The number may be written with:

- Western digits, Arabic-Indic digits (`٠`–`٩`) or Persian digits (`۰`–`۹`);
- `.` or the Arabic decimal separator `٫` (`U+066B`);
- `,` or the Arabic thousands separator `٬` (`U+066C`), only between groups of three digits, so `1,250` is 1250 and `2,5` is refused instead of being read as 25;
- `-`, the minus sign `−` (`U+2212`) or `+` in front.

Bidi marks and isolates (ALM, LRM, RLM, LRI, RLI, FSI, PDI) are ignored, so text copied from a formatted page is read too. A degree sign (`U+00B0`), or the word `درجة` or `degrees`, may stand in front of a temperature unit.

## Spellings

The unit is looked up in a frozen alias table of Latin symbols, English names, Arabic abbreviations, Arabic names and dialect forms. Before the lookup the text is folded with `foldSearchText` (letter case, tashkeel, hamza, ta marbuta) and the article `ال` is dropped, so `KM`, `أمتار`, `امتار` and `الكيلو` are all found.

| Unit id | Spellings in the table |
| --- | --- |
| `mm` | `mm`, `millimeter`, `مم`, `ملم`, `مليمتر`, `مللي` |
| `cm` | `cm`, `centimeter`, `سم`, `سنتيمتر`, `سنتي` |
| `m` | `m`, `meter`, `م`, `متر`, `أمتار` |
| `km` | `km`, `kilometer`, `kilo`, `كم`, `كلم`, `كيلومتر`, `كيلو` |
| `in` | `in`, `inch`, `inches`, `بوصة`, `إنش` |
| `ft` | `ft`, `foot`, `feet`, `قدم`, `أقدام` |
| `mi` | `mi`, `mile`, `ميل`, `أميال` |
| `mg` | `mg`, `milligram`, `ملغ`, `ملغم`, `ملجم`, `مجم`, `مليغرام` |
| `g` | `g`, `gram`, `غ`, `غم`, `جم`, `غرام` |
| `kg` | `kg`, `kilogram`, `kilo`, `كغ`, `كغم`, `كجم`, `كلغ`, `كيلوغرام`, `كيلو` |
| `t` | `t`, `tonne`, `ton`, `طن`, `أطنان` |
| `lb` | `lb`, `pound`, `رطل`, `أرطال`, `باوند` |
| `ml` | `ml`, `milliliter`, `مل`, `ملتر`, `مليلتر`, `مللي` |
| `l` | `l`, `liter`, `ل`, `لتر` |
| `ha` | `ha`, `hectare`, `هكتار` |
| `feddan` | `feddan`, `faddan`, `فدان`, `أفدنة`, `فدادين` |
| `dunam` | `dunam`, `dunum`, `دونم`, `دوانم` |
| `km/h` | `kph`, `kmh` |
| `m/s` | `mps` |
| `mph` | `mph` |
| `celsius` | `C`, `°C`, `celsius`, `°م`, `م`, `مئوية`, `سلسيوس`, `سيلزيوس` |
| `fahrenheit` | `F`, `°F`, `fahrenheit`, `°ف`, `ف`, `فهرنهايت`, `فهرنهيت` |
| `kelvin` | `K`, `kelvin`, `كلفن`, `كيلفن` |

More is read by rule than is listed:

| Rule | Read as |
| --- | --- |
| English plural `s`: `meters`, `lbs`, `feddans` | the singular |
| `metre`, `litre`: `kilometres`, `millilitre` | `meter`, `liter` |
| `جرام`, `قرام`: `كيلوجرام`, `٥ قرام` | `غرام` |
| `ملليمتر`, `ميليمتر`, `ليتر` | `مليمتر`, `لتر` |
| Arabic plural `ات` and tanween: `كيلومترات`, `مترًا` | the singular name |
| Arabic dual `ان` / `ين`: `متران`, `كيلومترين` | the singular name, and the value 2 when there is no number |
| A length with `²`, `2`, `^2`, `sq`, `square`, `squared` or `مربع` | `m2`, `km2`, `ft2` |
| A length and a time joined by `/`, `per`, `في`, `بال` or `لكل` | `km/h`, `m/s`, `mph` |

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('5 kilometres') // → { ok: true, value: 5, unit: 'km', dimension: 'length' }
parseQuantity('٣ كيلو جرام') // → { ok: true, value: 3, unit: 'kg', dimension: 'mass' }
parseQuantity('5 sq. ft.') // → { ok: true, value: 5, unit: 'ft2', dimension: 'area' }
parseQuantity('5 كم مربع') // → { ok: true, value: 5, unit: 'km2', dimension: 'area' }
parseQuantity('60 miles per hour') // → { ok: true, value: 60, unit: 'mph', dimension: 'speed' }
parseQuantity('120 كيلومتر في الساعة') // → { ok: true, value: 120, unit: 'km/h', dimension: 'speed' }
```

Arabic writes one and two without a digit, and so does `Intl.NumberFormat`. A singular Arabic name on its own is 1 and a dual is 2. Symbols, abbreviations and Latin names always need a number.

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('متر') // → { ok: true, value: 1, unit: 'm', dimension: 'length' }
parseQuantity('كيلومترين') // → { ok: true, value: 2, unit: 'km', dimension: 'length' }
parseQuantity('فدانان') // → { ok: true, value: 2, unit: 'feddan', dimension: 'area' }
parseQuantity('km') // → { ok: false, reason: 'syntax' }
```

## Kilo, and the dimension option

Three spellings name two units. `dimension` chooses between them, and it also restricts the result: a unit of any other dimension is refused with `reason: 'unit'`.

| Spelling | Without `dimension` | With `dimension` |
| --- | --- | --- |
| `kilo`, `كيلو` | `kg` | `km` for `'length'` |
| `مللي` | `mm` | `ml` for `'volume'` |
| `م` | `m` | `celsius` for `'temperature'` |

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('3 kilo') // → { ok: true, value: 3, unit: 'kg', dimension: 'mass' }
parseQuantity('3 kilo', { dimension: 'length' }) // → { ok: true, value: 3, unit: 'km', dimension: 'length' }
parseQuantity('٢٥ م', { dimension: 'temperature' }) // → { ok: true, value: 25, unit: 'celsius', dimension: 'temperature' }
parseQuantity('5 kg', { dimension: 'length' }) // → { ok: false, reason: 'unit' }
```

A bare `كيلو` in front of a time is a speed, so `120 كيلو في الساعة` is 120 km/h without any option.

## When the text is not a quantity

| Reason | When | Examples |
| --- | --- | --- |
| `'empty'` | Nothing but spaces and bidi marks, `null` or `undefined`. | `''`, `'   '` |
| `'syntax'` | Not one number followed by one unit: no number, two quantities, a malformed number, or text that hides a bidi embedding or override (`U+202A`–`U+202E`). | `'km'`, `'1 m 80 cm'`, `'2,5 km'` |
| `'unit'` | There is a number, and the unit is missing, unknown, or not of the `dimension` asked for. | `'5'`, `'5 parsecs'` |
| `'range'` | A temperature below absolute zero, or a number too large for a `number`. | `'-300 celsius'`, `'-1 K'` |

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('') // → { ok: false, reason: 'empty' }
parseQuantity('km') // → { ok: false, reason: 'syntax' }
parseQuantity('1 m 80 cm') // → { ok: false, reason: 'syntax' }
parseQuantity('2,5 km') // → { ok: false, reason: 'syntax' }
parseQuantity('5') // → { ok: false, reason: 'unit' }
parseQuantity('5 parsecs') // → { ok: false, reason: 'unit' }
parseQuantity('-300 celsius') // → { ok: false, reason: 'range' }
parseQuantity('0 km') // → { ok: true, value: 0, unit: 'km', dimension: 'length' }
parseQuantity('-12.5 m') // → { ok: true, value: -12.5, unit: 'm', dimension: 'length' }
```

Zero and negative values are quantities. Only temperatures have a floor: `-273.15 °C`, `-459.67 °F` and `0 K`.

## Converting

`convertQuantity(value, from, to)` converts between two units of one dimension and rounds the result to 12 significant digits, which removes the binary noise of the factors.

```ts
import { convertQuantity } from 'vue-rtl-kit'

convertQuantity(5, 'km', 'mi') // → 3.10685596119
convertQuantity(2.5, 'feddan', 'm2') // → 10502.075
convertQuantity(1, 'ha', 'feddan') // → 2.38048195238
convertQuantity(10, 'dunam', 'ha') // → 1
convertQuantity(3.6, 'km/h', 'm/s') // → 1
convertQuantity(70, 'fahrenheit', 'celsius') // → 21.1111111111
convertQuantity(100, 'celsius', 'fahrenheit') // → 212
convertQuantity(-459.67, 'fahrenheit', 'kelvin') // → 0
```

| Unit | Size |
| --- | --- |
| `in`, `ft`, `mi` | 0.0254 m, 0.3048 m, 1609.344 m |
| `lb` | 0.45359237 kg |
| `t` | 1000 kg (the metric tonne) |
| `ha` | 10 000 m² |
| `ft2` | 0.09290304 m² |
| `feddan` | 4200.83 m² (the Egyptian feddan) |
| `dunam` | 1000 m² (the metric dunam) |
| `mph` | 0.44704 m/s |

Temperatures are converted with their offsets, not only a factor: `°C = (°F − 32) × 5 / 9` and `K = °C + 273.15`.

`convertQuantity` throws a `RangeError` for an unknown unit, two units of different dimensions, a value that is not a finite number, a temperature below absolute zero, and a result too large for a `number`.

```ts
import { convertQuantity } from 'vue-rtl-kit'

let message = ''
try {
  convertQuantity(5, 'km', 'kg')
}
catch (error) {
  message = String(error)
}
message // → 'RangeError: convertQuantity: cannot convert 5 km to kg'
```

## Formatting

`formatQuantity(value, unit, options?)` writes the value with its unit for a locale and wraps the result in a Unicode isolate.

```ts
import { formatQuantity } from 'vue-rtl-kit'

formatQuantity(5, 'km') // → '\u20665 km\u2069'
formatQuantity(5, 'km', { unitDisplay: 'long' }) // → '\u20665 kilometers\u2069'
formatQuantity(5, 'km', { locale: 'ar' }) // → '\u2067٥ كم\u2069'
formatQuantity(1234.5, 'km', { locale: 'ar-EG' }) // → '\u2067١٬٢٣٤٫٥ كم\u2069'
formatQuantity(21.5, 'celsius') // → '\u206621.5°C\u2069'
formatQuantity(2.5, 'm2') // → '\u20662.5 m²\u2069'
formatQuantity(2.5, 'feddan') // → '\u20662.5 feddans\u2069'
```

| Option | Default | Description |
| --- | --- | --- |
| `locale` | `'en'` | BCP-47 locale tag. Arabic locales get Arabic unit names and plural forms. |
| `unitDisplay` | `'short'` | `'short'` writes `5 km`, `'long'` writes `5 kilometers`. `'narrow'` is passed to `Intl`; the units `Intl` does not have treat it as `'short'`. |
| `numberingSystem` | `'arab'` for Arabic locales, `'latn'` otherwise | The digits to write, as in `pageLabel()`. A `-u-nu-` extension in the locale tag wins over the option. |

The units `Intl.NumberFormat` sanctions (`mm`, `cm`, `m`, `km`, `in`, `ft`, `mi`, `g`, `kg`, `lb`, `ml`, `l`, `ha`, `km/h`, `m/s`, `mph`, `celsius`, `fahrenheit`) are formatted by `Intl` in `style: 'unit'`, so their names and plural forms are the locale's own. `mg`, `t`, `m2`, `km2`, `ft2`, `kelvin`, `feddan` and `dunam` come from the Arabic and English tables of this module; every locale that is not Arabic gets the English names. The number is rounded and grouped as `Intl.NumberFormat` does by default, to at most three fraction digits.

### Arabic plural forms

The Arabic names of the module's own units have all six CLDR plural forms and are chosen with `pickForm()`. One and two are written without a digit, as `Intl` writes `متر` and `متران`.

| Count | Form | `feddan` | `m2`, long |
| --- | --- | --- | --- |
| 0 | zero | `٠ فدان` | `٠ متر مربع` |
| 1 | one | `فدان` | `متر مربع` |
| 2 | two | `فدانان` | `متران مربعان` |
| 3–10 | few | `٣ أفدنة` | `٣ أمتار مربعة` |
| 11–99 | many | `١١ فدانًا` | `١١ مترًا مربعًا` |
| 100, 1.5 | other | `١٠٠ فدان` | `١٠٠ متر مربع` |

```ts
import { formatQuantity } from 'vue-rtl-kit'

const ar = { locale: 'ar' }
formatQuantity(1, 'feddan', ar) // → '\u2067فدان\u2069'
formatQuantity(2, 'feddan', ar) // → '\u2067فدانان\u2069'
formatQuantity(3, 'feddan', ar) // → '\u2067٣ أفدنة\u2069'
formatQuantity(11, 'feddan', ar) // → '\u2067١١ فدانًا\u2069'
formatQuantity(100, 'feddan', ar) // → '\u2067١٠٠ فدان\u2069'
formatQuantity(11, 'm2', { locale: 'ar', unitDisplay: 'long' }) // → '\u2067١١ مترًا مربعًا\u2069'
formatQuantity(5, 'm2', ar) // → '\u2067٥ م²\u2069'
formatQuantity(300, 'kelvin', ar) // → '\u2067٣٠٠ كلفن\u2069'
```

In the short display `mg`, `m2`, `km2` and `ft2` use the symbols `ملغ`, `م²`, `كم²` and `قدم²`. The tonne, the feddan and the dunam have no symbol and use their names. The kelvin has one form, `كلفن`, and always keeps its number.

### Digits

Arabic locales get Arabic-Indic digits and every other locale Western digits, the rule `pageLabel()` follows. `numberingSystem` changes that, and a `-u-nu-` extension in the locale tag wins over both.

```ts
import { formatQuantity } from 'vue-rtl-kit'

formatQuantity(25, 'km', { locale: 'ar-EG' }) // → '\u2067٢٥ كم\u2069'
formatQuantity(25, 'km', { locale: 'ar-EG', numberingSystem: 'latn' }) // → '\u206725 كم\u2069'
formatQuantity(25, 'km', { locale: 'ar-u-nu-latn' }) // → '\u206725 كم\u2069'
formatQuantity(11, 'feddan', { locale: 'ar-EG', numberingSystem: 'latn' }) // → '\u206711 فدانًا\u2069'
```

### Direction and negative values

The result is wrapped in RLI ... PDI (`U+2067` / `U+2069`) when it contains Arabic or Hebrew letters and in LRI ... PDI (`U+2066` / `U+2069`) otherwise. Inside an Arabic sentence an isolated `5 km` keeps `5` on the left of `km`; without the isolate the browser draws `km 5`. Render the result as text; the isolates are characters, not markup.

A negative Arabic quantity keeps its sign beside its digits. `Intl` puts an Arabic letter mark (`U+061C`) in front of the minus sign for that. `Intl` also writes minus one and minus two as the bare nouns it uses for one and two, which loses the sign; `formatQuantity` writes the digit back.

```ts
import { formatQuantity } from 'vue-rtl-kit'

formatQuantity(-5, 'celsius', { locale: 'ar' }) // → '\u2067\u061C-٥°م\u2069'
formatQuantity(1, 'm', { locale: 'ar' }) // → '\u2067متر\u2069'
formatQuantity(-1, 'm', { locale: 'ar' }) // → '\u2067\u061C-١ متر\u2069'
formatQuantity(-2, 'feddan', { locale: 'ar' }) // → '\u2067\u061C-٢ فدان\u2069'
formatQuantity(-5, 'celsius') // → '\u2066-5°C\u2069'
```

`formatQuantity` returns `''` for a value that is not a finite number. It throws a `RangeError` for an unknown unit, and whatever `Intl.NumberFormat` throws for a malformed `locale`, `numberingSystem` or `unitDisplay`.

### Reading the result back

`parseQuantity` reads what `formatQuantity` writes, for every unit, in Arabic and English, short and long, with or without the isolate.

```ts
import { formatQuantity, parseQuantity } from 'vue-rtl-kit'

parseQuantity(formatQuantity(2, 'feddan', { locale: 'ar' })) // → { ok: true, value: 2, unit: 'feddan', dimension: 'area' }
parseQuantity(formatQuantity(-1, 'm', { locale: 'ar' })) // → { ok: true, value: -1, unit: 'm', dimension: 'length' }
parseQuantity(formatQuantity(1234.5, 'km/h', { unitDisplay: 'long' })) // → { ok: true, value: 1234.5, unit: 'km/h', dimension: 'speed' }
```

## useQuantity for a text field

`useQuantity(text, { to, dimension?, locale?, unitDisplay? })` follows a text, as a value, ref or getter, and returns four read-only computed refs. Every option may be a value, a ref or a getter.

| Ref | Value |
| --- | --- |
| `parsed` | `parseQuantity(text, { dimension })`: the quantity as typed, or the reason it was not read. |
| `converted` | The value in the `to` unit, rounded as `convertQuantity()` rounds, or `null`. |
| `formatted` | `formatQuantity(converted, to, { locale, unitDisplay })`, or `''`. |
| `error` | `null` when there is a result, otherwise `'empty'`, `'syntax'`, `'unit'` or `'range'`. |

`dimension` defaults to the dimension of `to`, so `3 kilo` in a field that converts to miles is three kilometres, and a weight typed into a distance field is `'unit'`. `locale` defaults to the locale of the nearest `<RtlProvider>` or `createRtl()`, then `'en'`, as in `usePagination()`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useQuantity } from 'vue-rtl-kit'

const text = ref('٥ كم')
const { converted, formatted, error } = useQuantity(text, { to: 'mi', locale: 'ar-EG' })
// converted.value === 3.10685596119, formatted.value === '\u2067٣٫١٠٧ ميل\u2069'

const messages = {
  empty: 'اكتب المسافة',
  syntax: 'اكتب رقمًا واحدًا ثم الوحدة، مثل ٥ كم',
  unit: 'اكتب وحدة طول، مثل كم أو ميل',
  range: 'القيمة خارج النطاق',
}
</script>

<template>
  <form dir="rtl" lang="ar">
    <label for="distance">المسافة</label>
    <input id="distance" v-model="text" inputmode="text" :aria-invalid="error !== null" aria-describedby="distance-result">
    <p id="distance-result" role="status">
      <template v-if="error">{{ messages[error] }}</template>
      <template v-else>تساوي {{ formatted }}</template>
    </p>
    <input type="hidden" name="miles" :value="converted ?? ''">
  </form>
</template>
```

The composable holds only computed refs: no watchers, no timers, no lifecycle hooks and no DOM access, so it is safe during SSR and outside `setup()`. It never throws: an unknown `to` unit, or a `dimension` that is not the dimension of `to`, is `error: 'unit'`. Import `useQuantity` explicitly in Nuxt.

## Limits

- One number and one unit. Compound quantities such as `1 m 80 cm` or `5 ft 11 in` are `'syntax'`; split them in the form.
- No exponents (`1e3`), fractions (`1/2`) or number words (`خمسة كيلو`). Read number words with `parseArabicNumberWords` first.
- The feddan is the Egyptian feddan of 4200.83 m² and the dunam is the metric dunam of 1000 m². Historical and regional sizes differ; convert those yourself.
- `t` is the metric tonne. US and imperial tons, gallons, ounces and yards are not in the table.
- `formatQuantity` uses the English names of `mg`, `t`, `m2`, `km2`, `ft2`, `kelvin`, `feddan` and `dunam` for every locale that is not Arabic.
- The result of `convertQuantity` has 12 significant digits. That is more than a display needs and less than exact decimal arithmetic.

See the [units API reference](/api#units) for the full TypeScript signatures.
