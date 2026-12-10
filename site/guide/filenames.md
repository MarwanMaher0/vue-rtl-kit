# Safe file names for uploads and downloads

Upload lists and download buttons in Arabic apps usually trust `file.name`, or run it through a sanitizer written for English:

```ts
const unsafe = file.name.replace(/[^a-z0-9.]/gi, '_')
// 'تقرير المبيعات.pdf' becomes '______________.pdf'
```

That breaks four ways at once. A RIGHT-TO-LEFT OVERRIDE (`U+202E`) in `invoice_\u202Efdp.exe` makes the name display as `invoice_exe.pdf`, so an executable passes for a PDF. The ASCII filter turns every Arabic letter into `_`. Windows refuses `CON`, `NUL.txt` and `LPT1.tar.gz`, and a name that ends in a dot or a space. A 255-byte limit cut without looking at the characters splits an Arabic letter, which takes two bytes in UTF-8, or separates a letter from its tashkeel.

`src/filename.ts` has four helpers for this. `inspectFilename`, `sanitizeFilename` and `displayFilename` are pure (no Vue, no DOM). `useFileName` is the SSR-safe composable for file inputs and drop zones.

```ts
import { displayFilename, inspectFilename, sanitizeFilename } from 'vue-rtl-kit'

inspectFilename('invoice_\u202Efdp.exe').ext // → 'exe'
inspectFilename('invoice_\u202Efdp.exe').spoofRisk // → true
sanitizeFilename('invoice_\u202Efdp.exe') // → 'invoice_fdp.exe'
sanitizeFilename('تقرير: الربع الأول؟.pdf') // → 'تقرير_ الربع الأول؟.pdf'
displayFilename('invoice_\u202Efdp.exe') // → '\u2066\u2068invoice_fdp\u2069.exe\u2069'
```

## Inspecting a name

`inspectFilename(name)` reports what a name really is before you trust it. It never throws and never changes the name.

```ts
import { inspectFilename } from 'vue-rtl-kit'

inspectFilename('تقرير المبيعات.pdf').spoofRisk // → false
inspectFilename('pdf.تقرير.exe').spoofRisk // → true
inspectFilename('NUL.tar.gz').reservedOnWindows // → true
inspectFilename('evil.exe. .').ext // → 'exe'
inspectFilename('.env').ext // → ''
inspectFilename('تقرير.pdf').byteLength // → 14
```

| Field | Meaning |
| --- | --- |
| `base` | The name before the extension, as given, bidi and control characters included. |
| `ext` | The real extension without its dot, or `''`. It follows the last dot once trailing dots and spaces are dropped, because Windows drops them when it saves the file. A dot with only dots or spaces before it (`.env`) does not start an extension. |
| `hasBidiOverride` | The name contains a bidi control: an override (`U+202D`, `U+202E`), an embedding (`U+202A`–`U+202C`), an isolate (`U+2066`–`U+2069`) or a mark (LRM, RLM, ALM). |
| `hasControlChars` | The name contains a C0 or C1 control character, or an invisible format character such as the zero-width space or the byte order mark. ZWNJ and ZWJ do not count: Persian words and emoji need them. |
| `reservedOnWindows` | The part before the first dot, without trailing spaces, is a Windows device name in any letter case. |
| `byteLength` | The length in UTF-8 bytes, the unit file system limits use. |
| `spoofRisk` | The extension a person sees could differ from `ext`. |

`spoofRisk` is `true` when the name has any bidi control, when its base mixes left-to-right and right-to-left letters (in an RTL list `pdf.تقرير.exe` is drawn with `pdf` on the left edge), when its extension has right-to-left letters and the rest of the name has left-to-right ones, or when the extension mixes Latin letters with another script (a Cyrillic `р` in `рdf`). An Arabic base with a Latin extension, the usual case, is not a risk. Arabic-Indic digits are not letters and do not count.

## Sanitizing a name

`sanitizeFilename(name, options?)` returns a name that Windows, macOS and Linux all accept and that keeps its Arabic, Persian and other letters, tashkeel, Arabic-Indic digits, ZWNJ and emoji.

```ts
import { sanitizeFilename } from 'vue-rtl-kit'

sanitizeFilename('CON.txt') // → '_CON.txt'
sanitizeFilename('report.pdf. . ') // → 'report.pdf'
sanitizeFilename('../../etc/passwd') // → '_.._etc_passwd'
sanitizeFilename('..') // → 'file'
sanitizeFilename('..', { fallback: 'ملف' }) // → 'ملف'
sanitizeFilename('a/b.txt', { replacement: '-' }) // → 'a-b.txt'
sanitizeFilename('فاتورة ٢٠٢٤.pdf', { keepArabic: false }) // → '_ 2024.pdf'
sanitizeFilename('Résumé.pdf'.normalize('NFD')) === 'Résumé.pdf' // → true
```

In order, it:

1. removes every bidi control, C0 and C1 control character and invisible format character (ZWNJ and ZWJ stay);
2. turns each run of whitespace into one space;
3. normalizes to NFC, so a name from a macOS disk (NFD) matches the same name typed on Windows;
4. replaces each run of path separators and forbidden characters (`<`, `>`, `:`, `"`, `/`, `\`, `|`, `?`, `*`) with `replacement`;
5. removes leading dots and spaces (no hidden files, no `..`) and trailing dots and spaces;
6. uses `fallback` when nothing is left;
7. cuts the name to `maxBytes` UTF-8 bytes, keeping the extension;
8. puts `replacement` in front of a reserved Windows device name.

| Option | Default | Description |
| --- | --- | --- |
| `maxBytes` | `255` | Longest result in UTF-8 bytes. `Infinity` removes the limit; zero, a negative number, `NaN` and a non-number fall back to `255`. |
| `replacement` | `'_'` | Written for each run of forbidden characters and in front of a reserved name. It is sanitized too; `''` removes the characters instead, and a reserved name then gets `_`. |
| `keepArabic` | `true` | `false` writes Arabic-Indic and Persian digits as `0`–`9` and replaces each run of other Arabic-script characters with `replacement`, for systems that only store ASCII. Other scripts are kept either way. |
| `fallback` | `'file'` | The name to use when nothing is left, sanitized the same way. |

The result is never empty, never ends in a dot or a space, and running it through `sanitizeFilename` again returns it unchanged.

## Cutting by bytes

ext4 and APFS limit a name to 255 bytes of UTF-8, not 255 characters. An Arabic letter takes two bytes, a tashkeel mark two more, and an emoji four or more. `sanitizeFilename` measures bytes and cuts only between whole units: a code point together with its combining marks, emoji modifiers and tags, a ZWJ emoji sequence, or a regional-indicator flag. The base is shortened and the extension kept.

```ts
import { sanitizeFilename } from 'vue-rtl-kit'

const name = 'مُحَمَّد'.repeat(30) + '.pdf'
sanitizeFilename(name, { maxBytes: 64 }) // → 'مُحَمَّدمُحَمَّدمُحَمَّدمُحَ.pdf'
sanitizeFilename('ب'.repeat(200) + '.docx', { maxBytes: 16 }) // → 'ببببب.docx'
sanitizeFilename('CONSOLE.txt', { maxBytes: 7 }) // → '_CO.txt'
```

A cut never leaves half a letter or a mark without its letter, never ends the base in a dot or a space, and never produces a reserved device name. When not even one unit of the base fits next to the extension, the extension is dropped whole rather than cut into a different one.

## Windows reserved names

Windows refuses these names in any letter case, alone or followed by any extension (`NUL.txt` and `NUL.tar.gz` are both `NUL`), and also with spaces before the first dot (`CON .txt`):

| Group | Names |
| --- | --- |
| Devices | `CON`, `PRN`, `AUX`, `NUL` |
| Serial ports | `COM0`–`COM9`, `COM¹`, `COM²`, `COM³` |
| Parallel ports | `LPT0`–`LPT9`, `LPT¹`, `LPT²`, `LPT³` |
| Console buffers | `CONIN$`, `CONOUT$` |

`sanitizeFilename` puts `replacement` in front (`_CON.txt`), so the name stays recognizable and a later cut cannot bring the device name back.

## Displaying a name

`displayFilename(name)` returns the text to render for a file name in an upload list, a chip or a download link. It removes the bidi and control characters, so no override survives, wraps the base in an FSI ... PDI isolate (`U+2068` / `U+2069`) so Arabic or Latin text keeps its own order without pulling the dot around, and places the whole name in an LRI ... PDI isolate (`U+2066` / `U+2069`) so `.ext` is laid out left to right after the base. The real extension is always the last thing shown, on the right edge, in an RTL list too.

```ts
import { displayFilename } from 'vue-rtl-kit'

displayFilename('تقرير.pdf') // → '\u2066\u2068تقرير\u2069.pdf\u2069'
displayFilename('README') // → '\u2068README\u2069'
displayFilename('..') // → ''
```

Render it as text (`{{ display }}`), never with `v-html`. It is not a replacement for `sanitizeFilename`: it keeps the slashes and colons of the original, and only describes what the name looks like.

## useFileName for file inputs and drop zones

`useFileName(source, options?)` follows a `File` (or anything with a string `name`), a string, `null` or `undefined`, as a value, ref or getter. It returns read-only computed refs: `name`, `safeName` (`sanitizeFilename` with `options`), `display` (`displayFilename`), `risk` (`spoofRisk`) and `info` (the whole `inspectFilename` report). With no file, `safeName` and `display` are `''` and `risk` is `false`.

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import { useFileName } from 'vue-rtl-kit'

const picked = shallowRef<File | null>(null)
const { safeName, display, risk } = useFileName(picked, { maxBytes: 200 })

function onChange(event: Event) {
  picked.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

function onDrop(event: DragEvent) {
  picked.value = event.dataTransfer?.files[0] ?? null
}

async function upload() {
  if (!picked.value) return
  const body = new FormData()
  body.append('file', picked.value, safeName.value)
  await fetch('/api/upload', { method: 'POST', body })
}
</script>

<template>
  <div dir="rtl" @dragover.prevent @drop.prevent="onDrop">
    <input type="file" @change="onChange">
    <p v-if="display">
      {{ display }}
      <strong v-if="risk">قد يكون امتداد هذا الملف مضلِّلًا</strong>
    </p>
    <button type="button" :disabled="!picked" @click="upload">رفع</button>
  </div>
</template>
```

The composable holds only computed refs: no watchers, no lifecycle hooks, no DOM access and no use of the `File` global, so it is safe during SSR and outside `setup()`. The safe name is what you pass to `FormData.append` or to the `download` attribute.

## Limits

- The server must still check uploads. A browser can be bypassed, and only the server knows which names already exist and which types it accepts.
- `spoofRisk` is a heuristic for display. It does not look at the file contents, a double extension such as `invoice.pdf.exe`, or look-alike letters outside the extension.
- `sanitizeFilename` limits UTF-8 bytes. NTFS counts 255 UTF-16 code units instead, which every name of 255 UTF-8 bytes or fewer already fits. Full paths have their own limits.
- Leading dots are removed, so `.env` becomes `env`. Keep the original name if your app stores dotfiles on purpose.
