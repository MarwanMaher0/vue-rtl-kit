---
"vue-rtl-kit": minor
---

Add `findTextIssues` and `fixArabicText` for reviewing and repairing pasted Arabic text with locale-aware rules and original UTF-16 offsets. Cleanup keeps one medial tatweel, removes stray tatweels, maps `ۀ` to `ه` outside Persian and Urdu, and converts runs of ASCII spaces and NBSPs to one ASCII space. It repairs single-letter lookalikes at Arabic word edges and entirely mapped runs inside words, without rewriting fragments of Latin or Cyrillic words. In Vue, preview and apply edits with `useArabicTextFix` or clean a field on blur or input with the local `vArabicClean` directive.
