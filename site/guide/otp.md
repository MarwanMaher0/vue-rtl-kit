# One-time codes and PINs

One-time code (OTP) and PIN fields break in three predictable ways for Arab users:

1. **Non-ASCII keyboards**: mobile keyboards in Egypt, Saudi Arabia, Iraq, and Iran type Arabic-Indic (`٠–٩`) or Persian (`۰–۹`) digits, which strict ASCII digit checks silently drop.
2. **Pasted Arabic SMS messages**: users copy an entire verification message — complete with Arabic prose, dashes, spaces, invisible bidi marks, phone numbers, and expiry minutes — and paste it into any box.
3. **Reversed split boxes in `dir="rtl"` forms**: placing `N` split `<input>` boxes inside a `dir="rtl"` flex row puts box 1 on the right and fills the code backwards (`019284` instead of `482910`).

`extractCode`, `normalizeCodeInput`, and `OTP_BOX_DIRECTION` in `src/otp.ts` are pure, Vue-free, SSR-safe helpers, and `useOtpInput` manages `N` split inputs with focus progression, Backspace back-stepping, visual arrow navigation, SMS paste extraction, and translated `aria-label`s.

## Visual order rule: split boxes are always LTR

Codes and PINs are digit sequences read left to right even on Arabic, Persian, and Hebrew pages. Always lay split code boxes out left to right (`dir="ltr"` on the group container and on each `<input>`, exported as `OTP_BOX_DIRECTION = 'ltr'`), so digit 1 is always on the left and typing, pasting, and `ArrowLeft` / `ArrowRight` move in visual left-to-right order regardless of the surrounding page direction.

## Extract codes from SMS text

`extractCode(text, { length })` scans pasted text for the first run of **exactly `length` digits** (default `6`) in any Unicode decimal digit system (`\p{Nd}`: Western `0–9`, Arabic-Indic `٠–٩`, Persian `۰–۹`, fullwidth `０–９`, Devanagari, Bengali, Thai, and more) and returns ASCII digits or `null` without throwing.

Horizontal spaces (space, NBSP, thin space, narrow NBSP, tab), dashes (`-`, en/em dash, Unicode minus), and Unicode bidi control marks (`LRM`, `RLM`, `ALM`, `LRI`…`PDI`) may sit between digits of a code.

When the first digit group in a horizontal run already has `length` digits (including dash-joined codes like `٤٨٢-٩١٠`) and is followed after a plain space by a differently sized number — such as expiry minutes, a date, an amount, or a phone number (`"Your code 482910 5 minutes"`, `"رمز التحقق ٤٨٢٩١٠ ١٢ دقيقة"`) — `extractCode` returns that leading code. Runs whose groups all share the same length (such as card numbers like `4111 1111 1111 1111`), phone numbers (`050 123 4567`), dashed longer references (`123-456-789`), or single runs with fewer or more than `length` digits are skipped rather than sliced.

```ts
import { extractCode } from 'vue-rtl-kit'

// Real Arabic SMS samples
extractCode('رمز التحقق الخاص بك هو ٤٨٢٩١٠. لا تشاركه مع أحد.', { length: 6 })
// → '482910'

extractCode('كود التفعيل: ٤٨٢-٩١٠ صالح لمدة 5 دقائق', { length: 6 })
// → '482910'

// Leading full-length code followed directly after a space by minutes, dates, or amounts
extractCode('رمز التحقق ٤٨٢٩١٠ ١٢ دقيقة', { length: 6 })
// → '482910'

extractCode('Your code 482910 5 minutes', { length: 6 })
// → '482910'

extractCode('رقم الطلب 98765432، رمز التحقق ٤٨٢٩١٠ لإتمام العملية', { length: 6 })
// → '482910'

extractCode('للدعم اتصل على 050 123 4567. رمز التأكيد هو ٧٣٩١٠٤', { length: 6 })
// → '739104'

extractCode('کد تایید شما: ۰۱۲-۳۴۵ (اعتبار ۵ دقیقه)', { length: 6 })
// → '012345'

// Bidi marks sitting between digits
extractCode('رمز التفعيل \u200E٤٨٢\u200F-\u200E٩١٠\u200F', { length: 6 })
// → '482910'

// English SMS samples
extractCode('G-482910 is your Google verification code.', { length: 6 })
// → '482910'

// Wrong-length or uniform grouped runs return null instead of slicing
extractCode('اتصل على 050 123 4567 للدعم', { length: 6 })
// → null

extractCode('4111 1111 1111 1111', { length: 4 })
// → null
```

| Option | Type | Default | Behavior |
| --- | --- | --- | --- |
| `length` | `number` | `6` | Exact number of digits required for a matching run. Invalid or non-positive values return `null`. |

## Normalize typed or pasted code input

`normalizeCodeInput(value, { length, allowLetters })` strips disallowed characters, converts every Unicode decimal digit system to ASCII `0–9`, and cuts the result to `length` when provided. Set `allowLetters: true` for alphanumeric verification or voucher codes (ASCII `A–Z`, `a–z`, case preserved).

```ts
import { normalizeCodeInput } from 'vue-rtl-kit'

normalizeCodeInput('٤٨٢-٩١٠', { length: 6 })
// → '482910'

normalizeCodeInput('۰۱۲۳۴۵۶۷۸۹', { length: 4 })
// → '0123'

normalizeCodeInput('AB-١٢cd٣٤', { allowLetters: true, length: 6 })
// → 'AB12cd'

normalizeCodeInput('رمز AB-١٢٣٤!', { allowLetters: true, length: 6 })
// → 'AB1234'
```

| Option | Type | Default | Behavior |
| --- | --- | --- | --- |
| `length` | `number` | unlimited | Maximum number of allowed characters to keep. `0` or negative returns `''`. |
| `allowLetters` | `boolean` | `false` | Keep ASCII Latin letters (`A–Z`, `a–z`) alongside digits with original case preserved. |

## Split OTP form with `useOtpInput`

`useOtpInput(modelRef, { length, autoSubmit, onComplete })` connects a `Ref<string>` to `N` split `<input>` elements. Spread `containerProps` onto the wrapper (`role="group"`, `dir="ltr"`) and `v-bind="box"` onto each input.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useOtpInput } from 'vue-rtl-kit'

const code = ref('')
const status = ref('')

const { boxes, containerProps, complete, clear } = useOtpInput(code, {
  length: 6,
  autoSubmit: false,
  onComplete(value) {
    status.value = `جارٍ التحقق من الرمز ${value}...`
  },
})

function verify() {
  if (complete.value) {
    status.value = `تم إرسال الرمز ${code.value}`
  }
}
</script>

<template>
  <form dir="rtl" lang="ar" @submit.prevent="verify">
    <p id="otp-label">أدخل رمز التحقق المكوّن من 6 أرقام</p>

    <!-- Always left to right even inside a dir="rtl" form -->
    <div v-bind="containerProps" aria-labelledby="otp-label" class="otp-row">
      <input
        v-for="(box, i) in boxes"
        :key="i"
        v-bind="box"
        class="otp-box"
      >
    </div>

    <p v-if="status">{{ status }}</p>
    <button type="submit" :disabled="!complete">تأكيد</button>
    <button type="button" @click="clear(true)">مسح</button>
  </form>
</template>
```

Key behaviors:

- **Automatic focus progression and Backspace**: typing a digit (Western, Arabic-Indic, Persian, or any other Unicode decimal digit) normalizes it to ASCII and advances focus to the next box. Pressing `Backspace` on a filled box clears it; pressing `Backspace` on an empty box moves back and clears the previous box.
- **Visual arrow navigation**: `ArrowLeft`, `ArrowRight`, `Home`, and `End` move in visual left-to-right order regardless of whether the page or form has `dir="rtl"`.
- **Paste anywhere**: pasting a full SMS message into any box — including a middle box — passes the clipboard text through `extractCode` and fills all boxes in left-to-right order. In numeric mode (`allowLetters: false`, the default), clipboard text with no exact-length code — including pasting a partial code such as two digits into a middle box — is ignored and leaves existing boxes untouched. When `allowLetters` is `true`, partial pasted characters are normalized and filled forward starting from the focused box.
- **Accessibility and mobile autofill**: every box gets `type="text"`, `inputmode="numeric"` (`"text"` when `allowLetters` is `true`), `dir="ltr"`, `autocomplete="one-time-code"` on the first box only, and a per-language `aria-label` (`"Digit 1 of 6"` in English and unmapped locales, `"الرقم 1 من 6"` in Arabic, `"رقم 1 از 6"` in Persian, `"ספרה 1 מתוך 6"` in Hebrew, `"ہندسہ 1 از 6"` in Urdu), inheriting `locale` from `<RtlProvider>` or `createRtl()`.
- **Single `onComplete` firing and optional `autoSubmit`**: `onComplete(code)` fires once when all boxes are filled (and does not re-fire on duplicate paste or invalid keys until the code becomes incomplete or changes). Set `autoSubmit: true` to also submit the enclosing `<form>` via `requestSubmit()`.
- **SSR safety**: touches no DOM APIs on the server; server-rendered HTML already carries `dir="ltr"`, `inputmode`, `autocomplete="one-time-code"` on box 0, translated `aria-label`s, and any initial value.

See the [One-time codes and PINs API reference](/api#otp) for every exported signature and type, or [`v-digits`](/guide/v-digits) and [Localized number input](/guide/number-input) for single-field numeric inputs.
