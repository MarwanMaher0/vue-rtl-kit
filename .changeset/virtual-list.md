---
"vue-rtl-kit": minor
---

Add RTL virtual lists: Vue-free `virtualRange`, `virtualItemStyle`, `scrollOffsetFor` and `virtualKeyboard`, the `useVirtualList` composable for custom markup, and the `VirtualList` component with a default slot and a `scrollToIndex` template ref. Offsets are measured from the inline start with `getScrollInline` and written with `scrollToInline`, so RTL lists start at the right edge and never read a negative `scrollLeft`. Items use logical insets only, arrow keys mirror in RTL, the focused item stays rendered, and the logical offset survives a runtime direction change. All six exports work with SSR.
