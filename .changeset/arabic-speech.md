---
"vue-rtl-kit": minor
---

Add `pickArabicVoice`, `prepareForSpeech`, and `MAX_SPEECH_CHUNK_LENGTH` for choosing an Arabic device voice and preparing utterances of up to 120 UTF-16 code units. The SSR-safe `useArabicSpeech` composable controls playback in a component or standalone Vue effect scope. Its `missingArabicVoice` ref lets apps prompt the user to install an Arabic voice and retry instead of reading in a different language.
