---
"vue-rtl-kit": minor
---

Add RTL virtual lists: Vue-free `virtualRange`, `virtualItemStyle`, `scrollOffsetFor` and `virtualKeyboard`, the `useVirtualList` composable for custom markup, and the `VirtualList` component with a default slot and a `scrollToIndex` template ref. Offsets are measured from the inline start with `getScrollInline` and written with `scrollToInline`, so RTL lists start at the right edge and never read a negative `scrollLeft`. Items use logical insets only, arrow keys mirror in RTL, the focused item stays rendered, and the logical offset survives a runtime direction change. All six exports work with SSR. `itemSize` is a number, an array or a function `(index) => size`, `viewportSize` gives server rendering a window, `axis` defaults to `'block'`, and an empty size array gives the empty range.

The `check:size` budgets of the main bundle are raised for this feature and the toggle switch together: ESM raw 504817 → 522517 B and gzip 160985 → 165857 B, CJS raw 376603 → 389440 B and gzip 140947 → 145100 B.
