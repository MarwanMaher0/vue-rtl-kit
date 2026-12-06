# SMS segment counter

A draft that fits in one SMS can become two after someone pastes a curly quote, an emoji, or Arabic text. `smsInfo` estimates the number of segments for the exact text you plan to send, and `SmsCounter` shows that estimate in a Vue composer. Use these helpers for standard SMS, not for push notification payload sizes. Carrier and messaging-provider rules can vary.

## Count the text you will send

| Encoding | Counting unit | One segment | Each multipart segment |
| --- | --- | --- | --- |
| `gsm7` | GSM-7 septet | 160 | 153 |
| `ucs2` | UTF-16 code unit | 70 | 67 |

GSM-7 uses the default and extension alphabets. An extension character such as `^`, `{`, or `€` uses two septets (an escape plus the character code). A literal escape (`U+001B`) is reserved, not a GSM-7 text character. If any character is outside the two alphabets, the **whole message** is counted as `ucs2`. An Arabic letter usually takes one UTF-16 code unit; an emoji such as `🙂` takes two.

```ts
import { smsInfo } from 'vue-rtl-kit'

smsInfo('Hi €')
// { encoding: 'gsm7', units: 5, segments: 1, perSegment: 160, remaining: 155, forcing: [] }

smsInfo('A🙂عع').forcing
// [{ char: '🙂', offset: 1 }, { char: 'ع', offset: 3 }, { char: 'ع', offset: 4 }]

smsInfo('A'.repeat(152) + '^' + 'A'.repeat(152)).segments
// 3: the two-septet '^' cannot start in the one spare slot of the first segment.
```

`forcing` lists every occurrence that prevents GSM-7, in text order. Each `offset` is a zero-based UTF-16 index into the original string, suitable for `slice(offset, offset + char.length)`. Segment packing never splits a GSM-7 escape pair or a UTF-16 surrogate pair. It counts encoding units, not grapheme clusters: two code points in the same visible symbol may still land in different segments. `remaining` is unused capacity in the last segment, not across all segments. Empty text has zero segments and 160 units available in the first segment.

## Offer a punctuation-only suggestion

`suggestGsm7` returns a new string with known typographic replacements: curly quotes become straight quotes, typographic dashes and the Unicode minus become `-`, `…` becomes `...`, and nonbreaking space, figure space, and narrow nonbreaking space become ordinary spaces. It does not normalize the whole string, transliterate Arabic, or strip unsupported characters such as emoji. Offer the result as an optional edit and run `smsInfo` again to see whether it helps.

```ts
import { smsInfo, suggestGsm7 } from 'vue-rtl-kit'

const suggestion = suggestGsm7('It’s ready — pick it up.')
// "It's ready - pick it up."
smsInfo(suggestion).encoding // 'gsm7'

smsInfo(suggestGsm7('مرحبًا — طلبك جاهز.')).encoding // 'ucs2'
```

## Show the counter in a Vue composer

Import `SmsCounter` locally. Pass the draft as `text` and optionally set `maxSegments` to flag a limit or `locale` to override the current UI locale. The default slot exposes unwrapped `info`, `overLimit`, and `label` values. Omit the slot to display the built-in label.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { SmsCounter } from 'vue-rtl-kit'

const message = ref('مرحبًا، طلبك جاهز للاستلام.')
</script>

<template>
  <div dir="rtl" lang="ar">
    <label for="sms-message">نص الرسالة</label>
    <textarea id="sms-message" v-model="message" dir="auto" aria-describedby="sms-count"></textarea>
    <SmsCounter :text="message" :max-segments="2" locale="ar-u-nu-arab" v-slot="{ label, overLimit }">
      <p id="sms-count">
        {{ label }}
        <span v-if="overLimit"> — الحد الأقصى جزآن.</span>
      </p>
    </SmsCounter>
  </div>
</template>
```

The visible label updates as you type. Leave it non-live: `SmsCounter` already includes a separate, visually hidden polite status, even with a custom slot. That status starts empty and updates only when the number of segments changes, not on every keystroke.

## Use the composable directly

Use `useSmsCounter` when you want computed state without rendering the component. `text`, `maxSegments`, and `locale` can each be a value, ref, or getter. `overLimit` is `true` only when the count exceeds the configured limit; without a limit it is `false`. The label is available in Arabic and English and formats numbers using the resolved locale and the numbering system configured in `createRtl()`. An explicit `locale` takes precedence over the nearest `<RtlProvider>` and then the app's `createRtl()` locale; without either, it defaults to `en`. The label locale doesn't change the SMS encoding or count.

```ts
import { ref } from 'vue'
import { useSmsCounter } from 'vue-rtl-kit'

const message = ref('Hello')
const limit = ref(2)
const locale = ref('en')
const { info, overLimit, label } = useSmsCounter(message, { maxSegments: limit, locale })
```

See the [SMS counter API reference](/api#sms-counter) for signatures and types.
