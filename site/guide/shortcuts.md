# Keyboard shortcuts

Use one shortcut definition for both the keyboard listener and the label you show next to an action. `Mod` means Command on macOS and iOS, and Ctrl on Windows and Linux. Letter shortcuts match the physical key when the browser reports its code, so `Mod+K` keeps working when the user switches to an Arabic keyboard layout.

## Bind a shortcut and show its hint

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ShortcutHint, useShortcut } from 'vue-rtl-kit'

const shortcut = 'mod+enter'
const previewOpen = ref(false)

function togglePreview() {
  previewOpen.value = !previewOpen.value
}

useShortcut(shortcut, togglePreview, { preventDefault: true })
</script>

<template>
  <button type="button" :aria-expanded="previewOpen" @click="togglePreview">
    Toggle preview <ShortcutHint :shortcut="shortcut" />
  </button>
  <p v-if="previewOpen">Preview content</p>
</template>
```

`ShortcutHint` only displays the shortcut; `useShortcut` handles the key presses. Keep a clickable control so users don't have to know or use the shortcut. The composable listens for `keydown` after mount and removes its listener on unmount. It ignores IME composition and, by default, key presses in inputs, textareas, selects, and editable content.

## Scope the listener

Omit `target` to listen on `window`, or give it a particular `EventTarget`, such as a template ref. A ref or getter resolving to `null` or `undefined` waits for a target instead of listening on `window`. The shortcut and `enabled` can also be refs or getters. For example, a composer can opt into handling a send shortcut inside its own editable fields:

```ts
const composer = ref<HTMLElement | null>(null) // bind with ref="composer"

useShortcut('mod+enter', sendMessage, {
  target: composer,
  enabled: () => canSend.value,
  ignoreInputs: false,
  preventDefault: true,
})
```

`preventDefault` is `false` by default. Set it to `true` only when the matched handler should replace the browser's default action. The browser or operating system may reserve some shortcuts and never send those key events to your page. For unmodified single-character shortcuts such as `?`, limit them to a focused control or let users disable or remap them so speech input does not trigger them accidentally.

## Parse and match outside Vue

Shortcut strings are case-insensitive and describe one key press, not a sequence. Join any modifiers (`Mod`, `Ctrl`, `Alt`, `Shift`, `Meta`) with `+`, then put the main key last. Use a letter, digit, punctuation symbol, or a named key such as `ArrowLeft`, `Enter`, `Esc` (or `Escape`), `Tab`, `Space`, `Backspace`, `Delete`, `Home`, `End`, `PageUp`, `PageDown`, `Insert`, or `F1`–`F24`. For the literal plus key, write `plus` or `+`; for Ctrl with that key, write `Ctrl+plus` or `Ctrl++`.

```ts
import { matchShortcut, parseShortcut } from 'vue-rtl-kit'

const shortcut = parseShortcut('Ctrl+Shift+K')
// { key: 'k', mod: false, ctrl: true, alt: false, shift: true, meta: false }

function onKeydown(event: KeyboardEvent) {
  if (matchShortcut(event, shortcut)) openPreview()
}
```

`parseShortcut` accepts `Control` as an alias for `Ctrl`. It throws `SyntaxError` on invalid input, for example `Ctrl` (no main key), `Ctrl+K+M` (two main keys), or `Control+Ctrl+K` (a repeated modifier). It also accepts aliases such as `Return` for `Enter`, `Spacebar` for `Space`, `Del` for `Delete`, and `Left` / `Right` / `Up` / `Down` for the corresponding arrows. You can parse once and reuse the result or pass the original string to `matchShortcut`.

- For letters and digits, the matcher prefers `KeyboardEvent.code` (`KeyA`–`KeyZ` and `Digit0`–`Digit9`) and falls back to `event.key` when the code is unavailable or unidentified. For example, `KeyK` still matches `K` if `event.key` is `ن` on an Arabic layout.
- After resolving `Mod` (Ctrl without a browser), `Ctrl`, `Alt`, and `Meta` must match exactly. So must `Shift` for letters, digits, and named keys.
- Punctuation matches the character in `event.key`. `Ctrl+plus` allows Shift when the layout needs it to type `+`; `Ctrl+Shift+plus` explicitly requires Shift.

## Arabic labels, RTL arrows, and SSR

`formatShortcut` returns a display string without using Vue. It detects the browser platform unless you pass `'mac'`, `'ios'`, `'windows'`, or `'linux'` (without a browser it falls back to Windows). It defaults to English. If you omit `dir`, the formatter infers direction from the locale (for example, Arabic, Persian, Hebrew, and Urdu are RTL); without a locale it uses LTR. An explicit `dir` always takes precedence.

```ts
import { formatShortcut } from 'vue-rtl-kit'

formatShortcut('mod+alt+shift+k', { platform: 'mac' }) // '⌥⇧⌘K'
formatShortcut('mod+k', { platform: 'windows' }) // 'Ctrl+K'
formatShortcut('mod+enter', { locale: 'ar', platform: 'windows' }) // 'تحكم+إدخال'
formatShortcut('mod+enter', { locale: 'ar', platform: 'mac' }) // '⌘إدخال'
formatShortcut('Control+Esc', { platform: 'windows' }) // 'Ctrl+Esc'
formatShortcut('alt+backspace', { locale: 'ar', platform: 'windows' }) // 'Alt+مفتاح مسافة للخلف'
formatShortcut('alt+left', { locale: 'ar', platform: 'windows' }) // 'Alt+→'
formatShortcut('alt+left', { locale: 'ar', platform: 'windows', dir: 'ltr' }) // 'Alt+←'
```

Arabic locales (`ar` or `ar-*`) use key terms from [Apple's Arabic Mac keyboard shortcuts](https://support.apple.com/ar-sa/102650) and [Microsoft's Arabic Windows keyboard shortcuts](https://support.microsoft.com/ar-sa/windows/keyboard-shortcuts-in-windows-dcc61a57-8ff0-cffe-9796-cb9706c75eec#textediting), sometimes shortened (for example, `إدخال` for Enter). Backspace uses Microsoft's `مفتاح مسافة للخلف`; Delete uses Apple's `حذف للأمام` to distinguish the two keys. Both vendor pages keep `Alt`, `Shift`, and `Esc` in Latin script, so the labels do too. The hint shows `Esc` but exposes `Escape` as its accessible name. The generic `Meta` label follows [MDN's keyboard event key values](https://developer.mozilla.org/en-US/docs/Web/API/UI_Events/Keyboard_event_key_values#modifier_keys). Letters and digits keep their Latin key labels.

When the direction is RTL, inferred or explicit, only the **display** of `ArrowLeft` and `ArrowRight` is mirrored. `matchShortcut(event, 'alt+ArrowLeft')` still listens for `ArrowLeft`. If the hint must show the physical arrow to press, set `dir="ltr"` on `ShortcutHint` or pass `{ dir: 'ltr' }` to `formatShortcut`.

`ShortcutHint` uses the nearest RTL kit scope for `locale` and `dir` (English and LTR without one). Set either prop to override the scope. The component renders `<kbd>` keys inside a `<bdi dir="ltr" role="group">` with a readable `aria-label`. The formatter returns plain text; use `ShortcutHint` when rendering inside an RTL interface so the key order stays isolated. Without `platform`, the component renders a Windows-style label on the server and during hydration, then updates it for the browser platform after mount. Pass `platform` explicitly when you need the same platform label on the server and client. This prop affects display only, not how `useShortcut` resolves `Mod`.

See the [keyboard shortcuts API](/api#keyboard-shortcuts) for signatures, types, and defaults.
