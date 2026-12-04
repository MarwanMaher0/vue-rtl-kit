# Plural counts that agree with the number

A cart label written once and reused for every count is wrong as soon as the count changes:

```ts
const label = `${items} عناصر`
// '1 عناصر' … '2 عناصر' … '11 عناصر'
```

Arabic does not have a singular and a plural. CLDR defines six cardinal categories, and the noun changes with each one: `عنصر واحد` for one, `عنصران` for two, `3 عناصر` for three to ten, `11 عنصرًا` for eleven to ninety-nine, and `100 عنصر` from one hundred. `Intl.PluralRules` knows the rule, but it only returns the category (`'few'`, `'many'`, …), not the sentence.

`vue-rtl-kit` ships three pure helpers and one composable for the missing step: `pluralCategory()`, `pickForm()`, `formatCount()` and `usePluralize()`. They reuse the library's `formatNumber()`, so the digits, separators and bidi isolation match every other formatter.

## The six Arabic categories

| Count | Category | Form |
| --- | --- | --- |
| 0 | `zero` | `لا عناصر` |
| 1 | `one` | `عنصر واحد` |
| 2 | `two` | `عنصران` |
| 3–10 | `few` | `3 عناصر` |
| 11–99 | `many` | `11 عنصرًا` |
| 100, 101, 102 | `other` | `100 عنصر` |

`pluralCategory(n, locale)` wraps `Intl.PluralRules` and returns the category. The sign is ignored when choosing it, so `-3` is `few` like `3`; the number itself keeps its sign when it is formatted.

```ts
import { pluralCategory } from 'vue-rtl-kit'

pluralCategory(0, 'ar') // 'zero'
pluralCategory(1, 'ar') // 'one'
pluralCategory(2, 'ar') // 'two'
pluralCategory(3, 'ar') // 'few'
pluralCategory(11, 'ar') // 'many'
pluralCategory(100, 'ar') // 'other'
pluralCategory(-3, 'ar') // 'few'
pluralCategory(1, 'en') // 'one'
pluralCategory(2, 'en') // 'other'
```

`103` is `few`, `111` is `many`, and `1000` is `other`, because the rule looks at the last two digits, not at the size of the number.

## Formatting a count

`formatCount(n, forms, options)` selects the form, replaces every `{n}` with the formatted number, and isolates that number so it cannot be reordered by the surrounding paragraph.

```ts
import { formatCount } from 'vue-rtl-kit'

const files = {
  zero: 'لا ملفات',
  one: 'ملف واحد',
  two: 'ملفان',
  few: '{n} ملفات',
  many: '{n} ملفًا',
  other: '{n} ملف',
}

formatCount(0, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // 'لا ملفات'
formatCount(1, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // 'ملف واحد'
formatCount(2, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // 'ملفان'
formatCount(3, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '3 ملفات'
formatCount(11, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '11 ملفًا'
formatCount(100, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '100 ملف'
formatCount(11, files, { locale: 'ar-EG' }) // '\u2068١١\u2069 ملفًا'
formatCount(1, { one: '{n} day', other: '{n} days' }, { locale: 'en' }) // '\u20681\u2069 day'
formatCount(2, { one: '{n} day', other: '{n} days' }, { locale: 'en', isolate: false }) // '2 days'
```

The options are the same as `formatNumber()`: `locale`, `numberingSystem`, `isolate`, and the `Intl.NumberFormatOptions` such as `maximumFractionDigits`, `style` or `compactDisplay`. `type: 'ordinal'` switches the rules to ordinals (`1st`, `2nd`, `3rd`).

## Choosing the form only

Use `pickForm(n, forms, locale)` when another layer formats the number. It returns the selected form unchanged, `{n}` included.

```ts
import { pickForm } from 'vue-rtl-kit'

pickForm(2, files, 'ar') // 'ملفان'
pickForm(11, files, 'ar') // '{n} ملفًا'
pickForm(3, { other: '{n} items' }, 'ar') // '{n} items'
```

## Missing forms and bad input

`forms` is keyed by category; `other` is the only required form. A category without a form falls back to `other`, which is what most languages need because they use fewer categories than Arabic.

`formatCount()` never throws on a bad count. `NaN`, `Infinity` and non-numbers still select `other`, and the raw value is written without number formatting or isolation. A runtime without `Intl.PluralRules` also uses `other`.

```ts
formatCount(3, { other: '{n} items' }, { locale: 'ar', isolate: false }) // '3 items'
formatCount(NaN, { other: '{n} items' }) // 'NaN items'
formatCount(Infinity, { other: '{n} items' }) // 'Infinity items'
formatCount('12' as unknown as number, { other: '{n} items' }) // '12 items'
```

An empty `forms.other` returns `''`, which leaves a gap instead of crashing a render.

## Digits and isolation

`numberingSystem` chooses the digits: `'latn'` for `0123`, `'arab'` for `٠١٢٣`, and `'arabext'` for the Persian `۰۱۲۳`. Without it, the locale's own default is used. The formatted number defaults to a first-strong isolate (FSI ... PDI); pass `isolate: false` to turn it off, or a direction to choose LRI/RLI explicitly.

```ts
formatCount(1000, files, { locale: 'ar-EG', numberingSystem: 'latn', isolate: false }) // '1,000 ملف'
formatCount(1000, files, { locale: 'ar-EG', numberingSystem: 'arab', isolate: false }) // '١٬٠٠٠ ملف'
formatCount(1000, files, { locale: 'ar-EG', numberingSystem: 'arabext', isolate: false }) // '۱٬۰۰۰ ملف'
formatCount(3, files, { locale: 'ar-EG', isolate: 'ltr' }) // '\u20663\u2069 ملفات'
```

Fractions follow the locale's CLDR rule. For Arabic every fraction is `other`, so `1.5` takes the `other` noun, not `one` or `few`.

```ts
formatCount(1.5, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '1.5 ملف'
formatCount(-3, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '\u200E-3 ملفات'
```

## A cart that follows the locale

`usePluralize(forms)` binds the same helpers to the nearest `<RtlProvider>` (or `createRtl()`) locale and to the root numbering system. It returns a callable function and a computed `form` picker; both update when `setLocale()` changes.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { usePluralize } from 'vue-rtl-kit'

const items = ref(11)
const itemForms = {
  zero: 'لا عناصر',
  one: 'عنصر واحد',
  two: 'عنصران',
  few: '{n} عناصر',
  many: '{n} عنصرًا',
  other: '{n} عنصر',
}
const pluralize = usePluralize(itemForms)
const cartLabel = computed(() => pluralize(items.value))
</script>

<template>
  <p dir="rtl" lang="ar">{{ cartLabel }} في السلة</p>
</template>
```

With `createRtl({ defaultLocale: 'ar-EG', numberingSystem: 'arab' })` the cart reads `١١ عنصرًا في السلة`; switching to `'en'` picks the English category and Western digits. The composable holds no DOM access, no watchers and no lifecycle hooks, so it is safe during SSR and outside `setup()`.

## API

| Export | Signature | Description |
| --- | --- | --- |
| `pluralCategory` | `(n: number, locale?: string) => PluralCategory` | The CLDR category, using the absolute value and `'other'` for bad input. |
| `pickForm` | `(n: number, forms: PluralForms, locale?: string) => string` | The selected form with `{n}` left in place. |
| `formatCount` | `(n: number, forms: PluralForms, options?: FormatCountOptions) => string` | The selected form with an isolated, locale-formatted number filled in. |
| `usePluralize` | `(forms: MaybeRefOrGetter<PluralForms>) => UsePluralizeReturn` | A bound `formatCount`, `pickForm`, computed `form` helper and bound `numberingSystem`. |

See the [API reference](/api#plural-counts) for the option list and the [Arabic guide](/ar/guide/plural) for the same page in Arabic.
