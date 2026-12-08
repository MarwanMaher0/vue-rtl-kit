# Arabic text to speech

A browser can support the [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis) without offering a single Arabic voice. Setting an utterance's `lang` to `ar-SA` is not the same as selecting a voice. `useArabicSpeech` reads with an Arabic voice or stays silent. Keep the written message visible in either case.

## Add a read-aloud button

Call the composable in Vue setup, but start playback from the button click. Browsers may block autoplay, including speech started on page load.

```vue
<script setup lang="ts">
import { useArabicSpeech } from 'vue-rtl-kit'

const text = 'موعد التسليم: 2026-04-15. المبلغ المستحق: 120 SAR.'
const { supported, missingArabicVoice, speaking, paused, speak, pause, resume, stop } = useArabicSpeech()
</script>

<template>
  <p lang="ar" dir="rtl">{{ text }}</p>
  <button type="button" :disabled="!supported || missingArabicVoice" @click="speak(text)">Read aloud</button>
  <button v-if="paused" type="button" @click="resume()">Resume</button>
  <button v-else-if="speaking" type="button" @click="pause()">Pause</button>
  <button v-if="supported" type="button" @click="stop()">Stop</button>
  <p v-if="missingArabicVoice">Install an Arabic voice in your device’s speech settings, then try again.</p>
</template>
```

`supported` is `false` during SSR. A component checks for both `speechSynthesis` and `SpeechSynthesisUtterance` after mount. In a standalone Vue `effectScope()` (for example, in a store), the check runs immediately on the client. `voices` tracks **all** voices reported by `getVoices()`, not just Arabic ones.

- **Empty list:** Voices may still be loading. `missingArabicVoice` is `false`, and `speak(text)` waits for `voiceschanged`, even if you supplied a `voice`.
- **Nonempty list, no Arabic voice:** On a supported device, the read-only boolean ref `missingArabicVoice` becomes `true`. The request is not played or saved for later. Once the device lists an installed Arabic voice, the user can click Read aloud again. An unsupported browser does not set this flag.

A new `speak(text)` replaces the previous request. The controller sends one chunk at a time, starting the next on the previous utterance's `end` event. `speaking` remains `true` while paused; use `paused` to decide whether to offer Resume. An utterance error ends the sequence. Unmounting the component or stopping the standalone scope removes the listener and stops its pending or active speech. Native `cancel()`, `pause()` and `resume()` affect the shared browser synthesizer; if several components offer playback, give them one controller.

## Choose a voice

`pickArabicVoice` works on a list you supply; it does not start speech or access the browser. For example, to preview a voice for Egyptian Arabic, preferring a local voice when otherwise tied:

```ts
import { computed } from 'vue'
import { pickArabicVoice, useArabicSpeech } from 'vue-rtl-kit'

const { voices } = useArabicSpeech()
const chosen = computed(() => pickArabicVoice(voices.value, { locale: 'ar-EG', prefer: 'local' }))
```

1. Consider only Arabic voices (`ar` or `ar-*`). An undefined or empty list, or one without Arabic, returns `null`.
2. If you explicitly request a matching `locale`, its exact matches outrank all other Arabic voices. Tags are case-insensitive; `AR_eg` matches `ar-EG`. Without a requested locale or exact match, all Arabic locales rank equally.
3. Within the winning group, `prefer: 'local' | 'remote'` uses service metadata; `'female' | 'male'` uses best-effort name hints. The API has no standard gender field. Remaining ties keep the original voice-list order. In the example, a remote `ar-EG` voice beats a local `ar-SA` voice; with only `{ prefer: 'local' }`, the local voice wins.

Pass `{ locale, rate, pitch }` to `useArabicSpeech` to set the preferred locale, playback speed and pitch. To override automatic selection, pass an available Arabic `SpeechSynthesisVoice` from the list as `voice`. If that voice is unavailable or non-Arabic, the controller tries the ranked Arabic match instead. The library does not bundle or install voices. A remote voice may need a network connection; do not rely on `prefer: 'local'` alone if playback must be local.

## Preview the text that will be spoken

`speak` prepares the text for you. To inspect the spoken form without playing audio, call `prepareForSpeech`. Keep these strings separate from display text; for instance, a tracking number on screen may need its original digits.

```ts
import { prepareForSpeech } from 'vue-rtl-kit'

prepareForSpeech('رقم الطلب 42') // → ['رقم الطلب اثنان وأربعون']
prepareForSpeech('خصم ٥٪ على A42') // → ['خصم خمسة بالمئة على A42']
prepareForSpeech('١٥/۰۴/٢٠٢٦', { numbers: 'digits' }) // → ['15/04/2026']
prepareForSpeech('د. عَلِيّ، مرحبًا! 👋') // → ['دكتور عَلِيّ، مرحبًا!']
```

- **Numbers.** The default `numbers: 'words'` uses `numberToArabicWords` for Western, Arabic-Indic and Persian digits. It recognizes a negative sign, thousands separators (`,` or `٬`), and decimal separators (`.` or `٫`). The fractional part is read digit by digit, so `−١٢٫٠٥` becomes `سالب اثنا عشر فاصلة صفر خمسة`. Integers with leading zeros or more than 15 digits are also read digit by digit. Numbers touching Latin letters are not spelled out (e.g. `A42`, `5kg`). Both `%` and `٪` become `بالمئة`.
- **Dates.** In words mode, a valid Gregorian `YYYY-MM-DD` or day/month/year date (`2026-04-15`, `15/04/2026`) is read as day, month name and year. `Intl.DateTimeFormat` supplies the month name for the Arabic `locale`. Text formatting defaults to `ar-SA`; this does not give Saudi voices priority.
- **Digits mode.** `numbers: 'digits'` converts Arabic-Indic and Persian digits to ASCII (`0`–`9`) without spelling out numbers. Date notation and numeric separators stay as written; the voice decides how to read them.
- **Currency codes and abbreviations.** Uppercase codes such as `SAR` get an Arabic currency name from `Intl.DisplayNames` when available; unrecognized codes stay as written. Standalone abbreviations expand too: `د.` → `دكتور`, `أ.د.` → `أستاذ دكتور`, `ص.ب.` → `صندوق بريد`. These substitutions still happen with `'digits'`. To spell out an amount in inflected units and subunits, use [`amountToArabicWords`](/guide/words).
- **Pronunciation marks.** Emoji, tatweel (`ـ`) and invisible bidi controls are removed. Tashkeel is kept by default: vowel marks distinguish `عَلَم` (flag) from `عِلْم` (knowledge). Pass `keepTashkeel: false` to remove the marks.

The exported `MAX_SPEECH_CHUNK_LENGTH` is **120 UTF-16 code units**, measured by `chunk.length`. Short neighboring clauses, sentences and lines share one utterance if they fit. On overflow, `prepareForSpeech` prefers punctuation or a newline, then a word boundary; only a token longer than the limit must itself be split. Short utterances mitigate timeouts but do not guarantee uninterrupted playback on every device.

See the [Arabic speech API reference](/api#speech) for the inputs, state and controls.
