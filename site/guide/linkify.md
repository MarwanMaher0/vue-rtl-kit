# Links and URLs in Arabic text

Generic linkifiers fail in Arabic paragraphs in four ways: they include a trailing Arabic comma (`،`) or question mark (`؟`) inside the link, they leave Arabic domain names as `xn--` punycode and Arabic paths as `%D8%A7%D9%84%D9%82...`, they let embedded bidi control characters disguise a URL, and they return raw HTML strings that must be rendered with `v-html`.

`findUrls`, `displayUrl`, `isMixedScriptHost`, `linkifyArabic`, and `useLinkify` handle URL detection, safe display formatting, spoof checks, and structured linkification in linear time with zero extra dependencies.

```ts
import { displayUrl, findUrls, isMixedScriptHost, linkifyArabic } from 'vue-rtl-kit'

findUrls('راجع https://example.com/docs، أو راسل info@example.com؟') // → [{ start: 5, end: 29, url: 'https://example.com/docs', kind: 'url' }, { start: 39, end: 55, url: 'info@example.com', kind: 'email' }]
displayUrl('https://xn--mgbh0fb.xn--mgberp4a5d4ar/%D9%85%D9%82%D8%A7%D9%84') // → '\u2066https://مثال.السعودية/مقال\u2069'
isMixedScriptHost('аpple.com') // → true
linkifyArabic('زر www.example.com، ولا تقبل javascript:alert(1)') // → [{ type: 'text', text: 'زر ' }, { type: 'link', text: '\u2066www.example.com\u2069', href: 'https://www.example.com' }, { type: 'text', text: '، ولا تقبل javascript:alert(1)' }]
```

## Detection rules {#detection}

`findUrls(text)` returns `{ start, end, url, kind: 'url' | 'www' | 'email' }[]` with UTF-16 offsets where `text.slice(start, end) === url`.

| Boundary | Behavior |
| --- | --- |
| Arabic punctuation (`،`, `؛`, `؟`, `۔`) | Stops before the punctuation so the link stays clean. |
| Parentheses, brackets, and quotes | Keeps balanced pairs inside a path such as Wikipedia URLs (`Arabic_(language)`), and trims unbalanced outer closers (`(https://example.com)`). |
| Whitespace and zero-width characters | Stops at any space, line break, or zero-width character (`U+200B`–`U+200D`, `U+2060`, `U+FEFF`, `U+00AD`). |
| Arabic letters after a Latin-only host | Treats Arabic letters glued directly onto a Latin host (`https://example.comاليوم` or `info@example.comأو`) as the end of the URL, while keeping Arabic IDN hosts (`https://مثال.السعودية`) and Arabic IRI paths after `/` (`https://ar.wikipedia.org/wiki/القاهرة`). |
| Embedded bidi controls | Rejects any URL containing bidi controls (such as RLO `U+202E` or RLM `U+200F`) inside its host, userinfo, or path, while still matching a clean URL wrapped in an outer `LRI ... PDI` isolate. |
| Disallowed schemes | Ignores `javascript:`, `data:`, `vbscript:`, `file:`, and `ftp:` — only `http`, `https`, and `mailto` are ever matched. |

## Safe display and spoof checks {#display-and-security}

`displayUrl(url, { decode = true, maxLength? })` makes URLs readable inside RTL paragraphs without opening spoof vectors:

- **Bidi control stripping**: strips every raw bidi control (`U+200E`, `U+200F`, `U+061C`, `U+202A`–`U+202E`, `U+2066`–`U+2069`) from the input before formatting, even when `decode: false`.
- **RFC 3492 punycode decoding**: decodes `xn--` host labels in pure TypeScript with no external dependency. Malformed labels or decoded values containing bidi controls, control or format characters, whitespace, or URL delimiters stay in their raw `xn--` form.
- **Percent-encoded UTF-8 paths**: decodes Arabic paths, queries, and fragments when the decoded result has no bidi controls, no control or format characters (`U+200B`–`U+200D`, `U+2060`, `U+FEFF`, `U+00AD`), and no whitespace. An encoded slash (`%2F` / `%2f`), encoded percent sign (`%25`), or encoded space (`%20`) is always kept raw, and query delimiters (`%26`, `%3D`, `%23`) are kept raw inside query strings.
- **Bidi isolation**: wraps every non-empty result in `LRI ... PDI` (`U+2066` … `U+2069`, reused from `src/bidi.ts`) so punctuation and slashes inside the URL never reorder against the surrounding Arabic sentence.
- **Truncation**: when `maxLength` is `1` or greater, caps the visible length in Unicode code points (excluding `LRI`/`PDI`) with `…` without splitting combining marks. Values below `1` (such as `0` or negative numbers) are treated as no limit so links never collapse to an empty anchor.

Use `isMixedScriptHost(host)` to warn users about IDN homograph lookalikes. It decodes `xn--` punycode labels first and returns `true` when letters come from more than one Unicode script (such as Cyrillic `а` mixed with Latin `pple.com`, or Arabic mixed with Latin), while allowing standard single-language combinations (Japanese Han + Hiragana/Katakana, Korean Han + Hangul).

```ts
import { displayUrl, isMixedScriptHost } from 'vue-rtl-kit'

displayUrl('https://\u202eexample.com', { decode: false }) // → '\u2066https://example.com\u2069'
displayUrl('https://example.com/a%2Fb') // → '\u2066https://example.com/a%2Fb\u2069'
displayUrl('https://example.com/%2541') // → '\u2066https://example.com/%2541\u2069'
displayUrl('https://example.com/%E2%80%8B') // → '\u2066https://example.com/%E2%80%8B\u2069'
displayUrl('https://example.com/a%E2%80%AEb') // → '\u2066https://example.com/a%E2%80%AEb\u2069'
displayUrl('https://example.com', { maxLength: 0 }) // → '\u2066https://example.com\u2069'
isMixedScriptHost('xn--pple-43d.com') // → true
isMixedScriptHost('مثال.السعودية') // → false
```

## Render structured segments in Vue {#vue}

`linkifyArabic(text, options?)` never builds an HTML string — it returns `{ type: 'text' | 'link', text, href? }[]`, so you render links with ordinary Vue templates and never touch `v-html`. `useLinkify(textRef, options?)` wraps `linkifyArabic` in a `computed` ref and is safe during SSR.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { isMixedScriptHost, useLinkify } from 'vue-rtl-kit'

const message = ref('راجع https://xn--mgbh0fb.xn--mgberp4a5d4ar/%D9%85%D9%82%D8%A7%D9%84، أو راسل info@example.com؟')
const segments = useLinkify(message, { protocols: ['https', 'http', 'mailto'] })

function hostWarning(href: string): boolean {
  try {
    return isMixedScriptHost(new URL(href).hostname)
  }
  catch {
    return false
  }
}
</script>

<template>
  <p dir="rtl" lang="ar">
    <template v-for="(seg, i) in segments" :key="i">
      <a
        v-if="seg.type === 'link'"
        :href="seg.href"
        rel="noopener noreferrer"
        :data-mixed-script="hostWarning(seg.href) || undefined"
      >{{ seg.text }}</a>
      <template v-else>{{ seg.text }}</template>
    </template>
  </p>
</template>
```

See the [Links and URLs API](/api#linkify) for full signatures and option types.
