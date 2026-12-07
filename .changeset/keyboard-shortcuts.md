---
"vue-rtl-kit": minor
---

Add `parseShortcut`, `matchShortcut`, and `formatShortcut`, the Vue composable `useShortcut`, and the `ShortcutHint` component. Define a shortcut once for matching and display, use `Mod` for Command on Apple platforms or Ctrl elsewhere, and match physical letter and digit keys across keyboard layouts when their codes are available. `Control` is an alias for `Ctrl` and counts as the same modifier when checking for duplicates.

`formatShortcut` uses the locale's direction unless `dir` is set explicitly. RTL formatting mirrors horizontal arrows without changing what matches. `ShortcutHint` displays platform-specific key labels using verified Arabic terminology and shows `Esc` with the accessible name `Escape`.
