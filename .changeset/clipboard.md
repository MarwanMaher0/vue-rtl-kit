---
"vue-rtl-kit": minor
---

Add `copyText` for copying a string, `sanitizeOnCopy` for native copy selections, and `v-copy` for Vue copy buttons. Copying strips Unicode bidi controls by default; use `keep` to preserve the original or `isolate` to wrap it in one additional FSI/PDI pair. Copy buttons support localized success and error announcements.
