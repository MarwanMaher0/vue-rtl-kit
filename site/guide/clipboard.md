# Copying bidirectional text

An order reference can look like `INV-42` but paste as `\u2066INV-42\u2069`. Those invisible characters help the reference display in an Arabic sentence; they are not part of the ID a customer needs to enter in a search field. Choose the copy mode for the **destination** without changing how the source is displayed.

## Choose a mode

For the input string `'\u2066INV-42\u2069'`, the clipboard text is shown below as a JavaScript string so you can see the controls:

| Mode | Copied text | When to use it |
| --- | --- | --- |
| `'strip'` (default) | `'INV-42'` | Remove Unicode bidi controls when copying an ID for lookup. Letters, punctuation and digits are unchanged. |
| `'keep'` | `'\u2066INV-42\u2069'` | Preserve the original string exactly, including its existing controls. |
| `'isolate'` | `'\u2068\u2066INV-42\u2069\u2069'` | Paste into another sentence. Add one FSI (`U+2068`) before the entire original string and one PDI (`U+2069`) after it, preserving any controls inside. |

## Add a copy button

```vue
<script setup lang="ts">
import { vCopy } from 'vue-rtl-kit'

const reference = '\u2066INV-42\u2069'
</script>

<template>
  <button type="button" v-copy.strip="reference"
    data-copy-success="Order reference copied."
    data-copy-error="Could not copy the order reference.">
    Copy order reference
  </button>
</template>
```

Bind a string when the value to copy differs from the button label. With no binding, `<button type="button" v-copy>INV-42</button>` copies its own `textContent`. Use one modifier: `.strip` (also the default), `.keep`, or `.isolate`.

`createRtl()` registers `v-copy` globally by default. The `vCopy` import above works without the plugin or with `registerGlobals: false`; `copyDirective` is its alias. Prefer a native button for keyboard access. If you use a non-button host, the directive also handles Enter and Space.

Listen for the bubbling `copy-success` and `copy-error` `CustomEvent`s on the host (e.g. `@copy-error="showManualCopyHint"`). On success it has `data-copied="true"` for two seconds; use `[data-copied="true"]` to style that state. Set `data-copy-success` and `data-copy-error` **on the button** to localize its polite `aria-live` announcements (defaults: `Copied` and `Copy failed`).

## Copy a string or copy a selection?

Use `copyText` inside a user action when your code supplies the string. By default it requests `text/plain`. With `html: true`, the clipboard also gets a `text/html` representation: a `<span>` with the detected `dir` and the copied text escaped, not interpreted as markup.

```ts
import { copyText } from 'vue-rtl-kit'

async function copyReceipt() {
  const ok = await copyText('طلب <INV-42>', { html: true })
  // text/plain: طلب <INV-42>
  // text/html: <span dir="rtl">طلب &lt;INV-42&gt;</span>
  return ok
}
```

The promise resolves to `true` on success and `false` if copying fails. Call it from a click or another user action in a secure context (HTTPS or localhost). If the Clipboard API is unavailable or denies the write, the helper tries `document.execCommand('copy')`; check the result before telling the user the text was copied.

Use `sanitizeOnCopy` when the reader selects text and invokes the browser’s Copy command. Attach it to the element containing the selectable text, not to the copy button. It applies the mode to the selection rather than copying the whole element. Call the returned cleanup function when the element is no longer in use:

```vue
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { sanitizeOnCopy } from 'vue-rtl-kit'

const receipt = ref<HTMLElement | null>(null)
let cleanup: (() => void) | undefined
onMounted(() => {
  if (receipt.value) cleanup = sanitizeOnCopy(receipt.value, 'strip')
})
onUnmounted(() => cleanup?.())
</script>

<template>
  <p ref="receipt" dir="rtl" lang="ar">{{ 'رقم الطلب: \u2066INV-42\u2069' }}</p>
</template>
```

See the [clipboard API](/api#clipboard) for the helper signatures.
