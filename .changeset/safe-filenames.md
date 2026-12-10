---
"vue-rtl-kit": minor
---

Add `inspectFilename`, `sanitizeFilename`, `displayFilename`, and the SSR-safe `useFileName` composable for upload and download names in Arabic apps. They detect right-to-left override and mixed-script extension spoofing, keep Arabic and other letters, remove bidi and control characters, avoid Windows reserved device names, trim trailing dots and spaces, normalize to NFC, cut by UTF-8 bytes without splitting a letter from its marks while keeping the extension, and render names so the real extension is always shown last.
