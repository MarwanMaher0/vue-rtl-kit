---
"vue-rtl-kit": minor
---

Add RTL icon mirroring: the `RtlIcon` component, the SSR-safe `useIconMirror` composable, and the Vue-free `shouldMirrorIcon`, `iconMirrorStyle`, `iconMirrorClass` and `registerMirrorRule`. Directional icons such as back arrows, chevrons, undo and reply flip in RTL, while clocks, logos, checkmarks and media controls stay as drawn. `strict: true` throws `UnknownIconError` for an icon name without a rule.
