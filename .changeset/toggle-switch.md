---
"vue-rtl-kit": minor
---

Add RTL-aware toggle switches with `switchThumbOffset`, `switchDragEnd`, `switchKeyboard`, `switchAria`, `SWITCH_TRAVEL`, the `useSwitch` composable, and the locally imported `ToggleSwitch` component:

- The thumb rests at the inline start and translates by `+travel` in LTR and `-travel` in RTL when checked, so a checked switch sits at the physical left edge in `dir="rtl"` and at the right edge in LTR. Direction defaults to the nearest `<RtlProvider>` / `createRtl()` scope, then `'ltr'`; `travel` defaults to `20`.
- Space (`' '`, `'Space'`, `'Spacebar'`) and Enter toggle, ArrowRight turns it on in LTR and off in RTL, and ArrowLeft turns it on in RTL and off in LTR. A primary-button pointer drag follows the thumb: releasing past half the travel selects an end, a shorter drag keeps the starting state, a plain tap toggles, and `pointercancel` or disposal restores it. `disabled` removes the switch from the tab order and ignores input; `readOnly` marks it `aria-readonly` and ignores input too.
- `useSwitch` returns computed `checked`, `thumbStyle` and `rootProps` plus `toggle`, `onKeydown` and `onPointerdown`, binds all listeners through Vue so unmount removes them, and is SSR-safe. `ToggleSwitch` supports controlled and uncontrolled `v-model`, renders a `role="switch"` button with a `span.rtl-switch-thumb`, emits `update:modelValue`, and needs no stylesheet.
- A `<label for>` click toggles once, the root sets `touch-action: pan-y` for touch drags, a read-only switch stays focusable, and the root and thumb keep a visible edge in forced-colors mode.
- The `check:size` budgets of the main bundle are raised together with the virtual list: ESM raw 504817 → 522517 B and gzip 160985 → 165857 B, CJS raw 376603 → 389440 B and gzip 140947 → 145100 B.
- `{ switchThumbOffset }` tree-shakes in 0.17 kB gzip (no Vue), `{ useSwitch }` in 1.67 kB, and `{ ToggleSwitch }` in 2.25 kB, each budgeted under 4 kB gzip. Covered by unit and seeded property tests, composable, component, SSR, type (ESM and CJS), and real-Chromium geometry tests, plus English/Arabic guide and API documentation. No existing API changes.
