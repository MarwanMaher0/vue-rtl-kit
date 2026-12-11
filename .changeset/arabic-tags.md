---
"vue-rtl-kit": minor
---

Add `findTags`, `normalizeTag`, `countTags`, `tagSegments`, and the SSR-safe `useTags` composable for hashtags and mentions in Arabic and mixed-script social text. A tag keeps Arabic letters, tashkeel, underscores and ZWNJ, ends before the Arabic comma, semicolon, question mark and full stop, never starts inside a word, an email address or a URL fragment, is skipped whole above `maxLength` code points and inside `ignore` ranges, folds to a shared key with `foldSearchText`, and renders inside a first-strong isolate so its `#` or `@` stays at the start of the tag in left-to-right and right-to-left paragraphs.
