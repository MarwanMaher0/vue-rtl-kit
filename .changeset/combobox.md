---
"vue-rtl-kit": minor
---

Add an Arabic-aware combobox (autocomplete) with `comboboxFilter`, `comboboxKeyboard`, `comboboxAria`, `comboboxAnnounce`, `useCombobox`, and `ComboBox`:

- Fold both sides of every comparison with `foldSearchText`, so `احمد` finds `أَحْمَد`, `فاطمه` finds `فَاطِمَة`, and `123` finds `١٢٣`; `'contains'` (default), `'prefix'`, and `'fuzzy'` modes (the fuzzy mode reuses `fuzzyMatch`), source-order `{ item, index }` results, and a `limit` of `50` that an empty or diacritics-only query lists in full.
- A pure keyboard state machine: ArrowDown/ArrowUp open or move with wrap-around skipping disabled options, Alt+ArrowDown opens without moving, Home/End while open, Enter commits only with an active enabled option, Escape closes first then clears, IME composition handles nothing — and ArrowLeft/ArrowRight are never intercepted in any direction, so they keep moving the caret in RTL as in LTR.
- ARIA 1.2 bindings (`inputProps`, `listboxProps`, `optionProps(index, selected, disabled)`) with `aria-activedescendant` focus, and a live-region announcement through `formatCount` with the Arabic singular, dual (`نتيجتان`) and plural forms, Arabic-Indic digits, and `''` for zero.
- `useCombobox` binds everything to reactive state, scrolls the active option into view client-side, resets an out-of-range active index when items change while open, and is SSR-safe with cleanup on scope dispose. `ComboBox` adds `v-model`, a `select` event, a scoped `#option` slot, logical-property popup layout, text-only option rendering (never `v-html`), and a visually hidden polite live region.
- `{ comboboxFilter }` tree-shakes under 4 kB gzip (2.91 kB measured, no Vue); `{ ComboBox }` is budgeted at 6.5 kB gzip (6.29 kB measured) because the mandated `fuzzyMatch` (2.34 kB) and `formatCount` (1.16 kB) reuse puts its floor above 4 kB. Covered by unit, seeded property, composable, component, SSR, type (ESM and CJS), documented-example, and real-Chromium caret/arrow tests plus English/Arabic guide and API documentation. No existing API changes.
