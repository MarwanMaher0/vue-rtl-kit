---
"vue-rtl-kit": minor
---

Add resizable split panes that follow the reading direction: Vue-free `splitSize`, `splitKeyboard`, `snapSize`, and `separatorAria`, the SSR-safe `useSplitter` composable, and the locally imported `SplitPane` component with `v-model:size` and `start`/`end` slots. The start pane sits at the inline start, so pointer drags and arrow keys mirror in RTL, vertical splits ignore direction, sizes clamp to swapped `min`/`max`, Enter toggles collapse, double-click resets, and the separator is a focusable `role="separator"` with ARIA values, pointer capture for mouse/touch/pen, snapping, and mid-drag direction re-anchoring.
