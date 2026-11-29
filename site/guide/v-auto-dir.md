# v-auto-dir directive

Use `v-auto-dir` when a field can contain text in either direction. A reply on an Arabic page can start with `Hello` and read left to right, or start with `مرحبًا` and read right to left, without changing the page direction or the text itself.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { vAutoDir } from 'vue-rtl-kit'

const reply = ref('')
</script>

<template>
  <section dir="rtl" lang="ar">
    <label>الرد <textarea v-model="reply" v-auto-dir.align></textarea></label>
  </section>
</template>
```

Import `vAutoDir` in `<script setup>` to use the directive without a plugin. [`createRtl()`](/guide/create-rtl) registers `v-auto-dir` globally by default, including through the Nuxt runtime plugin. If `registerGlobals` is `false`, import it where you use it.

## Direction and fallback {#direction-and-fallback}

The first strong character sets the element's `dir`. For example, `123 مرحبًا` is RTL and `123 Hello` is LTR. If the field is empty or contains no strong character (for example, `123 …`), the directive uses the first available fallback:

1. The binding value, `'rtl'` or `'ltr'`, if supplied.
2. The nearest ancestor with a usable `dir`: `rtl`, `ltr`, or `auto` when the browser resolves it to one of those directions.
3. `'ltr'`.

The binding is a fallback, not a forced direction: `<input v-auto-dir="'rtl'">` still becomes LTR when the text starts with `Hello`. Add `.align` to set `text-align: start` so the text follows the detected direction (right for RTL, left for LTR in horizontal writing). Without `.align`, the directive does not set text alignment.

## Supported elements and editing {#editing}

- Use an editable `<input>` or `<textarea>`, or an element with its own `contenteditable` attribute set to `"true"`, `""` (including bare `contenteditable`), or `"plaintext-only"`. In the browser, other elements are ignored; editable status inherited from a parent is not enough.
- By default, direction updates on `input`, `compositionend`, and paste, as well as after programmatic Vue updates such as assigning a new value to `reply.value`. With an input method editor (IME), direction waits until composition ends.
- With `.lazy`, user edits update direction only on the `change` event. For a native text field with `v-model`, pair it with `v-model.lazy` so that Vue also commits edits on `change`. Programmatic Vue updates still refresh direction.

```vue
<label>Reply <textarea v-model.lazy="reply" v-auto-dir.lazy.align></textarea></label>
```

## Server rendering {#ssr}

When Vue passes a real vnode to `getSSRProps` (for example, with a render function), the directive takes the initial text from the first available source:

1. The vnode's `value` prop, unless it is `null` or `undefined`.
2. The vnode's `modelValue` prop, unless it is `null` or `undefined`.
3. String children of a `<textarea>` or an element with an explicit, supported `contenteditable` value.

The directive applies `detectDirection` to that text. If there is no text or it has no strong character, the server emits the explicit `'ltr'` or `'rtl'` binding, defaulting to `'ltr'`. Unlike the browser, the server cannot use the direction of a DOM ancestor. With `.align`, it also emits `text-align: start`.

Compiled Vue SSR templates often pass `null` instead of a vnode, so the directive can only use the fallback and cannot validate the target element. Only attach it to supported elements. If you know the initial text and want the server to emit its direction, use [`useAutoDir()`](#use-auto-dir) and bind the result to `:dir` directly instead of using the directive on that element.

## Reactive direction without the DOM {#use-auto-dir}

Use `useAutoDir()` when the text is already reactive and you need a direction for your own markup or logic. It reads no DOM and needs no plugin. Both arguments accept plain values, refs, or getters; it returns a `ComputedRef<Direction>`. If the text is `null`, `undefined`, empty, or has no strong character, it uses the supplied fallback or `'ltr'`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useAutoDir } from 'vue-rtl-kit'

const props = defineProps<{ draft?: string }>()
const fallback = ref<'rtl' | 'ltr'>('rtl')
const previewDir = useAutoDir(() => props.draft, fallback)
</script>

<template>
  <p :dir="previewDir">{{ props.draft }}</p>
</template>
```

Because the composable takes its text as an argument, it can compute a content-based direction during SSR. See the [API reference](/api#store-and-composables) for the full signature.
