# Validation messages

Keep the rule in your form library and translate the error, not the input. For example, the minimum length changes from **حرف واحد** to **حرفان** when the limit changes from one to two. Replacing `1` with `2` in a translated string cannot do that.

## Render a failed rule

```ts
import { validationMessage } from 'vue-rtl-kit'

const ar = { locale: 'ar-MA' }
validationMessage('minLength', { min: 1 }, ar) // 'الحد الأدنى حرف واحد'
validationMessage('minLength', { min: 2 }, ar) // 'الحد الأدنى حرفان'
validationMessage('minItems', { min: 11 }, ar) // 'الحد الأدنى ١١ عنصرًا'
validationMessage('maxLength', { max: 12 }, { ...ar, numberingSystem: 'latn' }) // 'الحد الأقصى 12 حرفًا'
validationMessage('fileTooLarge', { maxBytes: 1_500_000 }) // 'Maximum file size: 1.5 megabytes'
```

`validationMessage` uses the frozen `ARABIC_MESSAGES` for Arabic tags and `ENGLISH_MESSAGES` otherwise. English is the default. Like `pageLabel`, it uses Arabic-Indic digits even in `ar-MA`. A numbering system in the tag, such as `ar-u-nu-latn`, takes precedence over the option. Upload limits are bytes, formatted with [formatFileSize](/guide/file-sizes).

For character and item counts, [pickForm](/guide/plural) chooses the noun phrase. One and two need no extra digits.

| Limit | Category | Characters | Items |
| --- | --- | --- | --- |
| 0 | zero | ٠ أحرف | ٠ عناصر |
| 1 | one | حرف واحد | عنصر واحد |
| 2 | two | حرفان | عنصران |
| 3 | few | ٣ أحرف | ٣ عناصر |
| 11 | many | ١١ حرفًا | ١١ عنصرًا |
| 100 | other | ١٠٠ حرف | ١٠٠ عنصر |

Use nonnegative integers for counts. A numeric `min` can be negative. See the [code and parameter table](/api#validation) for all 16 rules. Missing parameters or non-finite numbers throw `TypeError`; unknown codes and invalid counts throw `RangeError`.

## Keep mixed labels readable

```ts
const message = validationMessage('oneOf', { values: ['A-1', 'B-2'] }, {
  locale: 'ar', field: 'Order ID',
})
// 'حقل \u2068Order ID\u2069: اختر من \u2068A-1\u2069، \u2068B-2\u2069'
```

Each label and choice gets its own first-strong isolate (FSI … PDI) after existing direction controls are removed. An empty label drops the prefix. Keep the invisible marks: render `message` with text interpolation or `textContent`, not `v-html`.

## Connect a form library

Only use the adapter you need. The toolkit reads the shape of the issue or rule; it imports neither library.

```ts
import { createZodErrorMap, generateVeeMessage } from 'vue-rtl-kit'

const options = { locale: 'ar', labels: { 'profile.name': 'الاسم' } }
const errorMap = createZodErrorMap(options)
// Zod 3: schema.safeParse(data, { errorMap })
errorMap({ code: 'too_small', type: 'string', minimum: 2, path: ['profile', 'name'] },
  { defaultError: 'Invalid' }) // { message: 'حقل \u2068الاسم\u2069: الحد الأدنى حرفان' }

const generateMessage = generateVeeMessage(options)
// vee-validate: configure({ generateMessage })
generateMessage({ field: 'profile.name', rule: { name: 'min', params: ['2'] } })
```

- **Zod 3:** `too_small` and `too_big` map to character counts for strings, numeric bounds for numbers and item counts for arrays. An exact string length uses `exactLength`. `invalid_string` supports email, URL and regex; `invalid_type` with `received: 'undefined'` means required. `invalid_enum_value` uses the options. For `custom`, pass `params: { code: 'mismatch' }` or supply a message. Unhandled issues keep `ctx.defaultError`.
- **vee-validate:** `required`, `email` and `url` map directly. `min` and `max` are string lengths, not numeric bounds. Pass a positional list or a named parameter such as `{ length: 2 }`. `regex`, `confirmed` and `numeric` map to `pattern`, `mismatch` and `integer`.

## Follow a Vue locale

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useValidationMessages } from 'vue-rtl-kit'

const locale = ref('ar')
const { t, errorMap, generateMessage } = useValidationMessages({
  locale, labels: { id: 'Order ID' },
})
</script>

<template>
  <form :dir="locale === 'ar' ? 'rtl' : 'ltr'">
    <p role="alert">{{ t('minLength', { min: 3 }, 'id') }}</p>
  </form>
</template>
```

Locale and labels can be values, refs or getters. The three callbacks read them on each call, so a stored string must be regenerated when the language changes. The composable works during SSR; keep it local to the form rather than changing global defaults on a shared server.
