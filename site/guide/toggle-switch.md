# RTL toggle switches

A switch thumb rests at the inline start and slides toward the inline end when it is on. That puts a checked thumb on the right in English and on the left in Arabic. `ToggleSwitch` positions its thumb with the direction it is given, so the same `v-model` stays correct in both layouts, including when the direction changes at runtime.

## Add a switch

Import `ToggleSwitch` locally and bind a boolean with `v-model`. The label is the accessible name of the `role="switch"` button; keep any visible label outside the component and give it the same text.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ToggleSwitch } from 'vue-rtl-kit'

const darkMode = ref(false)
</script>

<template>
  <ToggleSwitch v-model="darkMode" label="الوضع الليلي" dir="rtl" :travel="24" />
</template>
```

The props are:

| Prop | Default | Meaning |
| --- | --- | --- |
| `modelValue` | `false` when omitted | Whether the switch is on. Omit it to let the component manage its own state and still emit `update:modelValue`. |
| `dir` | The nearest scope, then `'ltr'` | Direction that decides which way the thumb travels. |
| `disabled` | `false` | Disable clicks, drags and keyboard interaction, and mark the switch unavailable. |
| `label` | — | Accessible name, rendered as `aria-label`; omitted when absent. |
| `travel` | `20` | Pixels the thumb moves between off and on. Negative or non-finite values fall back to `20`; zero keeps the thumb still. |

The component ships no stylesheet. It renders a `<button type="button" role="switch" class="rtl-switch">` with inline base layout and colours, and one `<span class="rtl-switch-thumb" aria-hidden="true">` inside it. Restyle those classes freely; the thumb translation stays inline so it follows the direction. The root and the thumb carry a 1px transparent border, so both keep a visible edge in forced-colors mode (Windows high contrast) without any CSS. The root also sets `touch-action: pan-y`, so a horizontal touch drag moves the thumb while a vertical swipe still scrolls the page. To style forced-colors mode yourself, override the inline colours with `!important`:

```css
@media (forced-colors: active) {
  .rtl-switch { border-color: ButtonText !important; background: ButtonFace !important; }
  .rtl-switch-thumb { border-color: ButtonText !important; background: ButtonText !important; }
  .rtl-switch[aria-checked='true'] { border-color: Highlight !important; }
  .rtl-switch[aria-checked='true'] .rtl-switch-thumb { border-color: Highlight !important; background: Highlight !important; }
}
```


## Direction and thumb travel

The thumb is placed at `inset-inline-start: 0`, which is the left edge in LTR and the right edge in RTL. In the off state it is always at offset `0`. When on, the translation is `+travel` in LTR and `-travel` in RTL, so a checked thumb lands on the physical left edge in an RTL layout.

Without `dir`, the switch uses the direction of the nearest `<RtlProvider>` or `createRtl()` store, then `'ltr'`. It does not read the `dir` attribute of the page, so pass `dir` yourself when you use the component without either.

## Keyboard, pointer drags, and disabled state

- **Space** (`' '`, `'Space'`, `'Spacebar'`) and **Enter** toggle the switch.
- **ArrowRight** and **ArrowLeft** point at an end: the arrow toward the inline end turns the switch on and the opposite arrow turns it off. In LTR, Right is on and Left is off; in RTL, Left is on and Right is off.
- **Pointer press and drag** follows the thumb toward either end. Releasing past half the travel toward an end selects that end, a shorter drag snaps back to the starting state, and a plain tap toggles. Cancelling the pointer press or disposing the scope restores the thumb without changing the model.
- **Disabled** switches are marked `aria-disabled="true"`, leave the tab order and ignore every interaction. Modified keys, IME composition and already-cancelled events are ignored.

The thumb is marked `aria-hidden` and the switched state is exposed through `aria-checked="true"` or `"false"`. Nothing reads or writes the DOM on the server.

## Render your own markup

`useSwitch` gives you the same behaviour for your own element. Bind `rootProps` to the switch root and the style from `thumbStyle` to the thumb.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSwitch } from 'vue-rtl-kit'

const notifications = ref(true)
const { rootProps, thumbStyle } = useSwitch({
  modelValue: notifications,
  label: 'الإشعارات',
  travel: 24,
})
</script>

<template>
  <button v-bind="rootProps" type="button" class="switch">
    <span :style="thumbStyle" class="thumb" />
  </button>
</template>
```

`useSwitch({ modelValue, dir?, travel?, disabled?, label?, readOnly? })` expects a writable boolean ref as `modelValue`; the other options accept a value, ref or getter. `dir` defaults to the nearest direction scope, then `'ltr'`. It returns:

| Member | Type | Description |
| --- | --- | --- |
| `checked` | `ComputedRef<boolean>` | The current state, following the model. |
| `toggle()` | `() => boolean` | Flip the switch unless it is disabled or read-only, and return the resulting state. |
| `thumbStyle` | `ComputedRef<CSSProperties>` | `{ transform: 'translateX(offsetpx)' }` in signed physical pixels, including the preview while dragging. |
| `rootProps` | `ComputedRef<SwitchRootProps>` | `role="switch"`, `aria-checked`, optional `aria-label`/`aria-disabled`/`aria-readonly`, `dir`, `tabindex` (`-1` only while disabled; a read-only switch stays focusable), `disabled`, a `touch-action: pan-y` style and the keyboard, pointer and click listeners. The click listener makes a `<label for>` click toggle once and skips only the click that follows a pointer press the switch already handled. |
| `onKeydown`, `onPointerdown`, `onClick` | Event handlers | The same listeners also included in `rootProps`, for manual binding. |

The composable works in a component, in an effect scope, or detached. Listeners are bound through the returned props, so unmount removes them; an active drag is cancelled on scope disposal. It reads no DOM until a pointer event arrives and is SSR-safe.

## Use the rules outside Vue

The offset, drag release, keyboard and ARIA rules are plain functions with no Vue or DOM dependency.

```ts
import { switchAria, switchDragEnd, switchKeyboard, switchThumbOffset } from 'vue-rtl-kit'

switchThumbOffset(false, 'rtl', { travel: 24 }) // → 0
switchThumbOffset(true, 'rtl', { travel: 24 }) // → -24
switchThumbOffset(true, 'ltr', { travel: 24 }) // → 24

switchDragEnd({ startX: 100, currentX: 80, dir: 'rtl', travel: 20, checked: false }) // → true
switchDragEnd({ startX: 100, currentX: 110, dir: 'rtl', travel: 20, checked: true }) // → false
switchDragEnd({ startX: 100, currentX: 105, dir: 'ltr', travel: 20, checked: true }) // → true

switchKeyboard(' ', { checked: false, dir: 'ltr' }) // → true
switchKeyboard('ArrowLeft', { checked: false, dir: 'rtl' }) // → true
switchKeyboard('ArrowRight', { checked: false, dir: 'rtl' }) // → false
switchKeyboard('Escape', { checked: false, dir: 'ltr' }) // → null

switchAria(true, { label: 'Dark mode' })
// → { role: 'switch', 'aria-checked': 'true', 'aria-label': 'Dark mode' }
```
