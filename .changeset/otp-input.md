---
"vue-rtl-kit": minor
---

Add one-time code (OTP) and PIN input helpers (`extractCode`, `normalizeCodeInput`, `OTP_BOX_DIRECTION`) in `src/otp.ts` and the SSR-safe `useOtpInput` composable in `src/composables/useOtpInput.ts` supporting any Unicode decimal digit system, SMS paste extraction with separators and bidi marks, visual left-to-right split boxes inside `dir="rtl"` forms, Backspace/Arrow navigation, translated `aria-label`s, single-fire `onComplete`, and optional `autoSubmit`.
