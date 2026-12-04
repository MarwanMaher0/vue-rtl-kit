---
"vue-rtl-kit": minor
---

Add initials for avatars: pure `getInitials(name, options?)` and `initialsColor(name, palette?)` plus the reactive `useInitials(name, options?)` composable. `getInitials` normalises the name (tashkeel, tatweel and bidi marks removed), drops the definite article from every word, skips `bin` / `ibn` / `bint`, keeps `عبد` and `أبو` with the next word and a name with `ad-Din` as one unit, and returns at most `max` letters from the first and the last unit as `{ text, letters, dir }`, upper-casing each chosen Latin letter as it is picked, joining Arabic initials with the zero width non-joiner so they render as separate letters, and taking `dir` from the first chosen letter. The Latin article `el-` is skipped exactly like `al-` and `ad-`, while `Elena` and `Elias` are names. `initialsColor` hashes the same normalised name to a stable colour bucket or palette entry, and `useInitials` follows a name field with read-only computed refs (SSR-safe, no DOM access).
