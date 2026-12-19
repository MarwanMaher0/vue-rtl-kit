---
"vue-rtl-kit": minor
---

Add RTL marquee and ticker support: pure Vue-free `marqueeDirection`, `marqueeLoop`, `marqueeDuration`, `marqueeKeyframes`, `marqueeStyle`, and `marqueeAria` in `src/marquee.ts`, the SSR-safe `useMarquee` composable in `src/composables/useMarquee.ts`, and the locally imported `MarqueeTrack` component in `src/components/MarqueeTrack.ts`. Content flows toward the inline end by default (right to left in RTL), fills narrow containers seamlessly without gaps, marks repeated copies `aria-hidden`, injects keyframes once per document with logical CSS properties only, pauses on hover, focus, and hidden tabs, stops completely under `prefers-reduced-motion: reduce`, and disconnects all observers on unmount.
