---
"vue-rtl-kit": minor
---

Add Arabic-aware typeahead for listboxes, menus, and trees with `createTypeahead(root, options)` and `useTypeahead(containerRef, options)`:

- Fold the typed buffer and every label with `foldSearchText` before a prefix comparison, so `احمد` finds `أَحْمَد`, `فاطمه` finds `فَاطِمَة`, `مصطفي` finds `مُصْطَفَى`, and `123` finds `١٢٣` without changing `src/search.ts`.
- Options: `selector` (`[data-typeahead]`, else `role=option`, `menuitem`, `treeitem` or `tab`), `label` (`aria-label`, else `textContent`), `timeout` (`500` ms), `skipDisabled` (default `true`; disabled, aria-disabled and hidden items), `wrap` (default `true`) and `onMatch`.
- Search starts after the currently focused item, repeating one character cycles through the items that start with it, and a `MutationObserver` refreshes dynamic items.
- Printable keys only: already-cancelled (`defaultPrevented`) events, `Ctrl`, `Alt`, `Meta`, IME composition (`isComposing`, `keyCode === 229`), empty-buffer spaces, and typing inside nested inputs, textareas, selects or contenteditable elements are ignored. `preventDefault()` runs only when a match moves focus.
- Matches keep one `tabindex="0"` and set the rest to `-1`, so typeahead works alongside `createRovingFocus` on the same container, and dispatch a bubbling `typeahead-match` `CustomEvent<{ index, element, query }>`.
- Both entry points tree-shake under 1.5 kB gzip. Exports `TypeaheadOptions`, `TypeaheadMatchDetail`, and `TypeaheadController`; adds happy-dom and Chromium coverage plus English/Arabic guide and API documentation.
