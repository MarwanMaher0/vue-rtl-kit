---
"vue-rtl-kit": minor
---

Add the Vue-free `carouselBounds`, `carouselNext`, `carouselKeyboard`, `slidePosition`, and `carouselAria` helpers, the `useCarousel` composable for custom markup, and the `CarouselTrack` component with `v-model:index`. The carousel advances toward the inline end in both directions: the arrow keys swap in RTL and one signed transform serves LTR and RTL, including a direction change at runtime. Empty carousels, a `perView` above the count, shrinking slide counts, and `NaN` inputs resolve to a valid index. Autoplay never starts on the server or under reduced motion, pauses on hover, focus, and a hidden tab, and releases its timer and listener on unmount. All exports work with SSR.
