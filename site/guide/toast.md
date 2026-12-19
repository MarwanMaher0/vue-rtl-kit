# RTL toasts

A toast at `bottom-end` belongs in the bottom right corner of an English page and in the bottom left corner of an Arabic one. It should slide in from that edge, and a swipe toward that edge should dismiss it. `ToastRegion` places itself with logical properties and resolves the physical side from the direction, so the same markup is correct in both.

## Add a toast region

Import `ToastRegion` and keep a template ref to it. The region is the element on the page; `push` is how toasts get into it.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ToastRegion } from 'vue-rtl-kit'

const region = ref<InstanceType<typeof ToastRegion> | null>(null)

function save() {
  region.value?.push({ text: 'تم حفظ التغييرات', kind: 'success' })
}
</script>

<template>
  <button type="button" @click="save">حفظ</button>

  <ToastRegion ref="region" position="bottom-end" class="toasts">
    <template #toast="{ toast, dismiss }">
      <span dir="auto">{{ toast.text }}</span>
      <span v-if="toast.count > 1">×{{ toast.count }}</span>
      <button type="button" aria-label="إغلاق" @click="dismiss">×</button>
    </template>
  </ToastRegion>
</template>

<style>
.toasts {
  z-index: 50;
  gap: 0.5rem;
  padding: 1rem;
}

.rtl-toast {
  display: flex;
  gap: 0.75rem;
  max-inline-size: 22rem;
  padding: 0.75rem 1rem;
  background: Canvas;
  border-inline-start: 0.25rem solid;
  transition: transform 150ms ease-out;
}

.rtl-toast[data-kind='error'] {
  border-color: crimson;
}
</style>
```

`push` takes a string or an object and returns the toast's id:

| Field | Default | Meaning |
| --- | --- | --- |
| `text` | Required | The message. It is rendered as text, never as HTML. |
| `kind` | `'info'` | `'info'`, `'success'`, `'warning'` or `'error'`. Sets the role and the `data-kind` attribute. |
| `duration` | From the text | Milliseconds on screen. |
| `sticky` | `false` | Stays until it is dismissed, and is never pushed out by newer toasts. |
| `id` | `toast-1`, `toast-2`, … | Push the same id again to replace that toast where it is, for example to turn "Uploading" into "Uploaded". Keep your own ids out of the `toast-N` form. |
| `data` | `undefined` | Anything your slot needs, such as a title or an undo callback. |

The component ships no stylesheet. It renders a `div.rtl-toast-region` containing one `div.rtl-toast` per toast, and sets only the styles that place the region. Colors, spacing, width and stacking order are yours: give the region a `z-index` above your page, and padding so that toasts do not touch the edge of the screen.

Without the `toast` slot, each toast shows its text, followed by `×2` once the same message has been pushed twice. That default has no close button, so use the slot when you want one. The slot fills the toast; the wrapper with its role, keyboard and pointer handling stays in place.

## Where the region sits

`position` names a corner logically. The region carries the direction as its own `dir` attribute, so the browser resolves `end` for you and toast content inherits the direction.

| `position` | In LTR | In RTL |
| --- | --- | --- |
| `top-start` | Top left | Top right |
| `top-end` (default) | Top right | Top left |
| `top-center` | Top, centered | Top, centered |
| `bottom-start` | Bottom left | Bottom right |
| `bottom-end` | Bottom right | Bottom left |
| `bottom-center` | Bottom, centered | Bottom, centered |

Without a `dir` prop, the region uses the direction of the nearest `<RtlProvider>` or `createRtl()` store, then `'ltr'`. It does not read the `dir` attribute of the page, so pass `dir` yourself when you use the component without either.

When the direction changes while toasts are showing, the region moves to the other side and the toasts move with it without replaying their entrance. Toasts pushed afterwards enter from the new edge, and a swipe is judged by the direction in effect when the pointer is released.

## Timing, pausing and dismissal

- **Duration** comes from the length of the message: 3 seconds plus 250 ms per word, up to 10 seconds. Pass `duration` to set it yourself.
- **Hover and focus** pause that toast. It resumes with the time it had left when the pointer and the focus have both gone.
- **A hidden tab** pauses every toast, so nothing expires while nobody is looking. `pauseAll()` and `resumeAll()` do the same on demand, for instance while a dialog is open.
- **Escape** dismisses the toast that has focus. Every toast is a tab stop.
- **A swipe** of 60 px toward the toast's edge dismisses it: to the right for a toast on the right, to the left for a toast on the left, either way for a centered one. A shorter drag returns the toast to its place; the `transform` transition in the styles above animates that return. Vertical scrolling over a toast still works on touch screens.
- **The limit** is three toasts. A fourth removes the oldest one that is not sticky.
- **A repeated message** with the same kind and text does not stack. The toast on screen gets a higher `count` and a fresh timer.

New toasts slide in over 200 ms from the edge the region sits on, and centered toasts from the top or bottom. With `prefers-reduced-motion: reduce` they appear in place.

Info and success toasts are announced politely as `role="status"`. Warnings and errors use `role="alert"`, which interrupts, so keep them for messages that need it. The region itself is a landmark named `Notifications`, or `الإشعارات` in an Arabic locale; the `label` prop renames it.

## Render your own markup

`useToasts` gives you the same state without the component. Spread `regionProps` on the container and `itemProps(id)` on each toast.

```vue
<script setup lang="ts">
import { useToasts } from 'vue-rtl-kit'

const { toasts, push, dismiss, regionProps, itemProps } = useToasts({
  position: 'top-center',
  limit: 4,
})
</script>

<template>
  <button type="button" @click="push({ text: 'تعذّر الاتصال بالخادم', kind: 'error' })">
    إعادة المحاولة
  </button>

  <div v-bind="regionProps" class="toasts">
    <div v-for="toast in toasts" :key="toast.id" v-bind="itemProps(toast.id)" class="toast">
      <span dir="auto">{{ toast.text }}</span>
      <button type="button" aria-label="إغلاق" @click="dismiss(toast.id)">×</button>
    </div>
  </div>
</template>
```

`itemProps` carries the role, the tab stop, the pause and Escape handlers and the swipe, including the `transform` that moves the toast under the pointer. A press that starts on a link, button or form control inside the toast is left to that control. The composable does not animate the entrance; `placement.value.enter` tells you which side to start from if you add your own.

Each call to `useToasts` has its own queue. Call it once, in the component that renders the region, and hand `push` to the rest of the app through `provide` or a store. It keeps a single timer for the next toast due to expire and clears it when the component unmounts. On the server it renders the toasts it was given and schedules nothing.

## Use the rules outside Vue

The placement, timing, queue and swipe rules are plain functions with no Vue or DOM dependency.

```ts
import { createToastQueue, swipeDismiss, toastAria, toastDuration, toastPlacement } from 'vue-rtl-kit'

toastPlacement('bottom-end', 'rtl')
// { block: 'end', inline: 'end',
//   insets: { insetBlock: 'auto 0', insetInline: 'auto 0' },
//   enter: { x: -1, y: 0 } }

toastDuration('تم حفظ التغييرات') // 3750

let queue = createToastQueue({ limit: 3 })
const added = queue.add({ text: 'Saved', kind: 'success' }, Date.now())
queue = added.queue
queue = queue.pause(added.id, Date.now()).queue
queue = queue.resume(added.id, Date.now()).queue
const { expired } = queue.tick(Date.now())

swipeDismiss(-80, { dir: 'rtl', position: 'bottom-end' }) // 'dismiss'
swipeDismiss(-20, { dir: 'rtl', position: 'bottom-end' }) // 'snap-back'
swipeDismiss(80, { dir: 'rtl', position: 'bottom-end' }) // 'none'

toastAria({ kind: 'error' }) // { role: 'alert', 'aria-live': 'assertive' }
```

The queue is a value. Every method returns the next queue and leaves the one you called it on unchanged, and you pass the time in, so the same calls give the same result in a test, on a server or in a worker. `queue.nextExpiry` is the timestamp to wake up at, or `null` when nothing is counting down.

In `swipeDismiss`, `delta` is the horizontal distance the pointer moved in pixels, positive to the right. `enter.x` in a placement uses the same axis: `1` means the region is on the right, `-1` on the left.

See the [toast API](/api#toasts) for every option, return value and type.
