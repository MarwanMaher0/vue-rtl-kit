---
"vue-rtl-kit": minor
---

Add `v-auto-dir` for editable fields that can contain text in either direction. In the browser it sets `dir` from the first strong character, falling back to the binding, the nearest usable ancestor `dir`, then LTR. Use `.lazy` to update direction on `change` rather than as people type or paste, and `.align` to opt into `text-align: start`. The directive is available globally through `createRtl()` by default or locally as `vAutoDir`.

During SSR, `v-auto-dir` detects direction from initial text when Vue provides a vnode. If the text has no strong character or Vue passes no vnode (as is common with compiled SSR templates), the directive uses the explicit fallback or `'ltr'`; the server cannot resolve DOM ancestors. Use `useAutoDir(textRef, fallback?)` with `:dir` to compute direction directly from known text without reading the DOM.
