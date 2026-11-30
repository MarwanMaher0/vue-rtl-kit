---
"vue-rtl-kit": minor
---

Add direction-aware roving tabindex focus management with pure `createRovingFocus`, composable `useRovingFocus`, and directive `v-roving` (registered globally by `createRtl()`). Maps `ArrowLeft`/`ArrowRight` through `logicalArrow` against the container's live direction, supports `horizontal`/`vertical`/`both` orientations, looping, `Home`/`End`, skipping disabled and hidden items, optional `activateOnFocus`, automatic `MutationObserver` refresh with nearest-neighbour focus recovery, and bubbling `roving-change` events while leaving `Tab`, modifier keys, IME composition, and nested inputs untouched.
