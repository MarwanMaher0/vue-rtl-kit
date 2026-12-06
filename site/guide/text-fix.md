# Cleaning up pasted Arabic text

A pasted title can look right but contain a Persian `ک` instead of Arabic `ك`, a Latin letter inside an Arabic word, or invisible direction controls. Use `findTextIssues` to review the proposed edits before saving, or `fixArabicText` to return the corrected string. Unlike a [search key](/guide/text-helpers#search-helpers), the corrected text keeps tashkeel, letters such as `أ` and `إ`, and digit shapes.

```ts
import { findTextIssues, fixArabicText } from 'vue-rtl-kit'

findTextIssues('📚کِتاب') // → [{ code: 'letter-variant', start: 2, end: 3, found: 'ک', suggested: 'ك' }]
fixArabicText('کِــتابـ \u00A0سارة ١') // → 'كِـتاب سارة ١'
fixArabicText('مoندس Vue') // → 'مهندس Vue'
fixArabicText('oند وجo') // → 'هند وجه'
fixArabicText('Pythonبالعربية helloبكم') // → 'Pythonبالعربية helloبكم'
fixArabicText('می\u200Cروم', { locale: 'fa-IR' }) // → 'می\u200Cروم'
```

`start` and `end` are UTF-16 offsets in the **original** string: `text.slice(start, end)` is `found`, even after an emoji. Issues are sorted and never overlap. An empty `suggested` means deletion. For `null` or any other non-string input, the helpers return `[]` and `''` respectively. No network is used, including during SSR.

## Choose the rules {#rules}

`TextFixOptions.locale` defaults to `'ar'`. The primary language subtag of a BCP 47 tag selects the Persian (`fa`) or Urdu (`ur`) exceptions. All seven flags default to `true`; set a flag to `false` to preserve that category.

| Option | Stable issue code | Edit |
| --- | --- | --- |
| `letters` | `letter-variant` | Replace `ک` with `ك`, `ی` with `ي`, and both `ہ` and `ۀ` (U+06C0) with `ه`. Keep all four for `fa` and `ur`. |
| `lookalikes` | `lookalike` | Latin `I`, `l` and Cyrillic `І`, `Ӏ` become `ا`; Latin `o` and Cyrillic `о` become `ه`. Between Arabic letters, replace a Latin/Cyrillic run only if every letter maps. At the start or end of an Arabic word, replace only a single mapped letter, never part of a longer run. |
| `presentationForms` | `presentation-form` | Apply NFKC only to decomposable Arabic presentation forms in U+FB50–FDFF and U+FE70–FEFC. For example, `ﻻ` becomes two letters, `لا`. |
| `tatweel` | `tatweel` | Keep one `ـ` (U+0640) between Arabic letters, ignoring combining marks when checking its neighbours. Reduce repeated medial tatweels to one; remove stray tatweels, including at the start or end of the text or next to whitespace. |
| `spaces` | `extra-space` | Replace each run of ASCII spaces (U+0020) and nonbreaking spaces (NBSP, U+00A0) with one ASCII space, even for a single NBSP. Do not trim or change tabs or line breaks. Set `spaces: false` to keep the original spacing. |
| `bidiControls` | `bidi-control` | Remove bidi control characters. Turn this off if the text contains intentional direction isolates. |
| `zeroWidth` | `zero-width` | Remove U+200B–200D, U+2060 and U+FEFF, except U+200C (ZWNJ) in Persian and U+200D (ZWJ) in emoji sequences. |

Each suggestion includes the effect of all enabled rules: for example, a shaped keheh becomes Arabic `ك` in one edit. Running the fixer again with the same options leaves the result unchanged. To decide if a lookalike is inside a word, the fixer uses the cleaned neighbours and ignores combining marks.

## Review or apply edits in Vue {#vue}

Pass a writable text ref to `useArabicTextFix`. Its `issues`, `fixed` and `hasIssues` are computed refs; reading them does not change the field. `apply()` writes the preview back to the ref. Options can be an object, a ref or a getter.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useArabicTextFix } from 'vue-rtl-kit'

const title = ref('کِتاب  سارة')
const { issues, fixed, hasIssues, apply } = useArabicTextFix(title)
</script>

<template>
  <label>العنوان <input v-model="title" dir="rtl" lang="ar"></label>
  <p v-if="hasIssues">العنوان المقترح: <bdi>{{ fixed }}</bdi></p>
  <button v-if="hasIssues" type="button" @click="apply">تطبيق التعديلات ({{ issues.length }})</button>
</template>
```

For automatic cleanup on a text input or textarea, import `vArabicClean` locally in `<script setup>`; the plugin does **not** register it. `v-arabic-clean` runs on blur. `v-arabic-clean.input` cleans while typing, without interrupting IME composition, and adjusts the caret or selection for the edits. Either accepts `TextFixOptions` as its binding value.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { vArabicClean } from 'vue-rtl-kit'

const title = ref('')
</script>

<template>
  <label>العنوان بالفارسية <input v-model="title" v-arabic-clean="{ locale: 'fa' }" dir="rtl" lang="fa"></label>
</template>
```

See the [text cleanup API](/api#text-fix) for signatures.
