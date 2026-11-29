---
description: Spell out Arabic ordinals for ranks, steps, and floors, or use localized digits with formatOrdinal.
---

# Formatting ordinals

Use `formatOrdinal` for a position in a sequence, such as `الطابق الثاني` (the second floor) or `الخطوة الحادية والعشرون` (the twenty-first step). Unlike `formatPlural` with `type: 'ordinal'`, which selects from messages you provide, `formatOrdinal` supplies the ordinal label itself. It is a standalone helper and does not read Vue state.

## Arabic words

Pass `locale: 'ar'` or any regional Arabic tag. The default `style: 'words'` returns Modern Standard Arabic forms from 1 to 100. Choose the grammatical gender of the noun (`masculine` by default) and set `definite: false` if the noun is indefinite. The forms are nominative labels, not a sentence inflector. They omit vowel marks except for kasratan (`U+064D`), which replaces the final `ي` in indefinite masculine forms such as `ثانٍ`, `حادٍ وعشرون`, and `ثانٍ وعشرون`. The `ي` stays in the teens, as in `ثاني عشر`. In a definite teen only the first part takes `ال`; in a definite compound such as `الحادي والعشرون`, both parts take it. Exact tens and `المئة` do not change with gender. See [الوصف بالعدد: الأعداد الترتيبية](https://library.tebyan.net/fa/Viewer/Text/114217/198) and [Ordinal Numbers in Arabic](https://blogs.transparent.com/arabic/ordinal-numbers-in-arabic/).

```ts
import { formatOrdinal } from 'vue-rtl-kit'

formatOrdinal(2, { locale: 'ar-EG' }) // → 'الثاني'
formatOrdinal(2, { locale: 'ar-EG', definite: false }) // → 'ثانٍ'
formatOrdinal(11, { locale: 'ar-SA', gender: 'feminine' }) // → 'الحادية عشرة'
formatOrdinal(21, { locale: 'ar', definite: false }) // → 'حادٍ وعشرون'
formatOrdinal(21, { locale: 'ar', gender: 'feminine', definite: false }) // → 'حادية وعشرون'
formatOrdinal(100, { locale: 'ar' }) // → 'المئة'
```

## Numeric labels

Request `style: 'numeric'` for compact labels. Arabic values above 100 use it automatically. The digits and grouping come from `Intl.NumberFormat`; pass `numberingSystem: 'arab'` for Arabic-Indic digits or `'latn'` for Western digits regardless of the region's default. `gender` and `definite` affect only Arabic words.

- **Arabic (`ar`):** The formatter returns `الـ`, a space, then the digits in logical string order (`الـ ١٥`). This follows the [CLDR Arabic ordinal example](https://www.unicode.org/cldr/charts/49/verify/numbers/ar.html#ar): `الـ` is a definite article that precedes what it modifies, not an English-style suffix. In RTL display the marker appears to the right of the digits. Do not reverse the string.
- **English (`en`):** Ordinal `Intl.PluralRules` categories select `st`, `nd`, `rd`, or `th` (`21st` but `11th`).
- **Persian (`fa`):** The ordinal category is always `other`; append `ام` directly to the digits, following the [CLDR Persian example](https://www.unicode.org/cldr/charts/49/verify/numbers/fa.html#fa) (`۱۵ام`).
- **Hebrew (`he`):** The ordinal category is always `other`. Hebrew uses an article, not a suffix: `ה־` precedes the digits in string order. The [CLDR Hebrew example](https://www.unicode.org/cldr/charts/49/verify/numbers/he.html#he) shows the article; the [Academy of the Hebrew Language](https://hebrew-academy.org.il/%d7%a2%d7%9c-%d7%9e%d7%a7%d7%a3-%d7%95%d7%a7%d7%95-%d7%9e%d7%a4%d7%a8%d7%99%d7%93/) shows the maqaf (`־`) without spaces in `ה־15`.
- **Other locales:** Use `Intl.NumberFormat` alone. Outside Arabic, `words` and `numeric` give the same result.

```ts
formatOrdinal(101, { locale: 'ar-EG', numberingSystem: 'arab' }) // → 'الـ ١٠١'
formatOrdinal(15, { locale: 'ar-SA', style: 'numeric', numberingSystem: 'latn' }) // → 'الـ 15'
formatOrdinal(21, { locale: 'en' }) // → '21st'
formatOrdinal(15, { locale: 'fa', numberingSystem: 'arabext' }) // → '۱۵ام'
formatOrdinal(15, { locale: 'he' }) // → 'ה־15'
```

The default locale is `'en'`. If a supplied tag is empty or malformed, the formatter tries its base language if usable (for example, `fa` for `fa--IR`), then falls back to English number formatting without adding an English suffix. The helper works in SSR; use the same locale and numbering system on the server and client. The result is plain text: render it in the appropriate `lang` and `dir`, or use `<bdi dir="rtl">` for a standalone Arabic ordinal inside LTR text. Zero, negatives, fractions, `NaN`, and infinities throw `TypeError` in development and return `''` in production.

See the [ordinal API reference](/api#format-ordinal) for the options.
