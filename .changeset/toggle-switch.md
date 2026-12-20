---
"vue-rtl-kit": minor
---

Add RTL-aware toggle switches with `switchThumbOffset`, `switchDragEnd`, `switchKeyboard`, `switchAria`, `SWITCH_TRAVEL`, the `useSwitch` composable, and the locally imported `ToggleSwitch` component:

- The thumb rests at the inline start and translates by `+travel` in LTR and `-travel` in RTL when checked, so a checked switch sits at the physical left edge in `dir="rtl"` and at the right edge in LTR. Direction defaults to the nearest `<RtlProvider>` / `createRtl()` scope, then `'ltr'`; `travel` defaults to `20`.
- Space (`' '`, `'Space'`, `'Spacebar'`) and Enter toggle, ArrowRight turns it on in LTR and off in RTL, and ArrowLeft turns it on in RTL and off in LTR. A primary-button pointer drag follows the thumb: releasing past half the travel selects an end, a shorter drag keeps the starting state, a plain tap toggles, and `pointercancel` or disposal restores it. `disabled` removes the switch from the tab order and ignores input; `readOnly` marks it `aria-readonly` and ignores input too.
- `useSwitch` returns computed `checked`, `thumbStyle` and `rootProps` plus `toggle`, `onKeydown` and `onPointerdown`, binds all listeners through Vue so unmount removes them, and is SSR-safe. `ToggleSwitch` supports controlled and uncontrolled `v-model`, renders a `role="switch"` button with a `span.rtl-switch-thumb`, emits `update:modelValue`, and needs no stylesheet.
- `{ switchThumbOffset }` tree-shakes in 0.17 kB gzip (no Vue), `{ useSwitch }` in 1.58 kB, and `{ ToggleSwitch }` in 2.18 kB, each budgeted under 4 kB gzip. Covered by unit and seeded property tests, composable, component, SSR, type (ESM and CJS), and real-Chromium geometry tests, plus English/Arabic guide and API documentation. No existing API changes.
