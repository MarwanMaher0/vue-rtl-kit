---
"vue-rtl-kit": minor
---

Add RTL drawers and sheets: Vue-free `drawerPlacement`, `drawerGesture`, `drawerEdgeZone`, `focusTrapStep`, and `scrollLockInfo` in `src/drawer.ts`, the SSR-safe `useDrawer` composable, and the `DrawerPanel` component positioned with logical CSS properties. `start` resolves to the right edge in RTL and the left edge in LTR, swipe gestures and edge zones mirror with direction, modal drawers trap focus and lock scroll on the correct scrollbar side, and entrance animations respect `prefers-reduced-motion`.
