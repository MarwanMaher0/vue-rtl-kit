---
"vue-rtl-kit": minor
---

Add RTL toasts: Vue-free `toastPlacement`, `toastDuration`, `createToastQueue`, `swipeDismiss` and `toastAria`, the `useToasts` composable for custom markup, and the `ToastRegion` component with a `toast` slot. Positions are logical and move with the direction, including when it changes at runtime. Toasts enter from their edge and leave with a swipe toward it, pause on hover, focus and hidden tabs, merge when repeated, and do not slide under reduced motion. All seven exports work with SSR.
