---
"vue-rtl-kit": minor
---

Add `buildSnippet`, `segmentsToHtml`, the SSR-safe `useSnippet` composable, and the `HighlightText` component for search result lists in Arabic apps. They cut a short excerpt around each match with the same folding as the search helpers, never split a letter from its harakat, tatweel or joiner or an emoji sequence, widen each window to word boundaries, merge windows that meet, add an ellipsis only where text was left out and keep it on the correct side in RTL with direction marks, remove bidi controls from the input, accept several queries, and render matches as `<mark>` elements or as escaped HTML.
