---
"vue-rtl-kit": minor
---

Add direction-aware nested menus: Vue-free `menuKeyboard`, `submenuSide`, `menuTypeahead`, and `menuAria`, the `useMenu` composable for custom markup, and the `MenuList` component. Submenus open on the inline-end side of their entry (the left in RTL), flip to the other side at the viewport edge, and the arrow keys that open and close them follow `dir`. Keyboard navigation wraps and skips disabled entries and separators, focus follows the open levels and returns to the trigger, and an entry removed while its submenu is open shrinks the path. All exports work with SSR.
