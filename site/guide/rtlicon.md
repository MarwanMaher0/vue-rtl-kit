# RtlIcon

A back arrow points left in English and right in Arabic. A clock, a logo, and a checkmark look the same in both. Mirror every icon in RTL and the clock runs backwards; mirror none and the back button points forward. `RtlIcon` flips an icon only when its name says it points along the reading direction, so you make that decision once per icon name and not once per place the icon is used.

## Wrap an icon

Import `RtlIcon` locally and put the icon in its default slot. The component is not registered globally by `createRtl()`, and it works without the plugin.

```vue
<script setup lang="ts">
import { RtlIcon } from 'vue-rtl-kit'
</script>

<template>
  <button type="button">
    <RtlIcon name="arrow-left">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M19 12H5m7-7-7 7 7 7" />
      </svg>
    </RtlIcon>
    رجوع
  </button>
</template>
```

In an RTL scope the component renders `<span aria-hidden="true" style="display:inline-flex;transform:scaleX(-1);">` around the slot. In an LTR scope the span has no transform. The span is always `inline-flex`, because `transform` has no effect on a plain inline box. Attributes you add, such as `class`, go on the span.

| Prop | Type | Default |
| --- | --- | --- |
| `name` | `string` | None. An icon without a name is not mirrored. |
| `dir` | `'rtl' \| 'ltr'` | Direction of the nearest `<RtlProvider>`, then the `createRtl()` store, then `'ltr'` |
| `mirror` | `boolean` | None. `true` mirrors the icon in RTL whatever its name is; `false` never mirrors it. |

The span is hidden from assistive technology, so give the control its own text or `aria-label`. The slot is rendered as Vue content. The component never uses `v-html` and never inserts the name into the page.

## Which icons flip

The name is split into words, and the words are compared with a built-in table.

| Mirrored in RTL | Names |
| --- | --- |
| Arrows and chevrons | `arrow-left`, `arrow-right`, `angle-left`, `angle-right`, `chevron-*`, `caret-*` |
| Navigation | `back`, `forward`, `next`, `previous`, `prev`, `navigate-before`, `first-page`, `last-page` |
| Editing | `undo`, `redo`, `reply`, `send`, `backspace`, `indent`, `outdent`, `align-left`, `align-right` |
| Lists and links | `list-bullet`, `list-bulleted`, `list-ul`, `external-link`, `open-in-new`, `launch` |
| Sessions | `sign-in`, `sign-out`, `log-in`, `log-out`, `login`, `logout` |
| Text | `quote`, `blockquote`, `text-direction`, `paragraph`, `pilcrow` |

| Never mirrored | Names |
| --- | --- |
| Media | `play`, `pause`, `stop`, `record`, `rewind`, `replay`, `skip`, `fast`, `step`, `shuffle`, `repeat`, `forward-5`, `forward-10`, `forward-30`, `music-*`, `volume` |
| Time and rotation | `clock`, `time`, `timer`, `alarm`, `watch`, `stopwatch`, `hourglass`, `history`, `refresh`, `reload`, `sync`, `rotate` |
| Marks | `check`, `checkmark`, `plus`, `minus`, `close`, `search` |
| Brands and numbers | `logo-*`, `brand`, `number-*`, `numeric`, `numbered`, `ordered`, `ol` |
| Fixed direction | `copyright`, `bright`, `brightness`, `upright`, `ltr`, `rtl` |

A never-mirrored word wins over a mirrored one, so `play-forward`, `logo-arrow-right`, and `list-numbered` stay as drawn. A name that matches neither table is not mirrored.

Names are read the same way in every common style:

- Case and separators do not matter: `arrow-left`, `arrow_left`, `arrowLeft`, and `ArrowLeft` are one icon.
- Icon set prefixes are ignored: `mdi:arrow-left`, `i-lucide-chevron-right`, `fa-solid fa-chevron-right`.
- Extra words and size suffixes are ignored: `arrow-left-circle`, `ArrowLeft24`, `chevron-right-16`.
- Plurals match: `chevrons-right` is a chevron.
- Only whole words count: `copyright`, `bright`, and `upright-text` contain the letters of "right" and are not mirrored.

`align-left`, `align-right`, and `text-direction` are mirrored because most toolbars use them for "start" and "end". If a button sets a physical alignment that must not follow the page direction, pass `:mirror="false"`. Names that state a direction, such as `text-direction-ltr`, are never mirrored.

Characters that the browser already mirrors in RTL, such as `‹ ›`, `( )`, and `« »`, must not be wrapped: a second flip turns them back to their LTR shape. Wrap SVGs, icon fonts, and characters with no mirrored form, such as `→`.

## Add your own rules

Use the `mirror` prop for one icon in one place. For a name that should always behave the same way, register a rule once when the app starts:

```ts
import { registerMirrorRule } from 'vue-rtl-kit'

// Mirror every icon whose name has the words "app" and "bike".
const dispose = registerMirrorRule('app-bike', true)
// Never mirror icons of this set, whatever the rest of the name says.
registerMirrorRule(/^flags-/, false)
```

A string pattern is split into words like an icon name and matches when all of its words are in the name, in any order. `*` is accepted for readability and adds no condition, so `'chevron-*'` and `'chevron'` are the same rule. A regular expression is tested against the lower-cased kebab form of the name (`ArrowLeft24` is tested as `arrow-left-24`).

Rules are checked in this order, and the first match decides:

1. The `mirror` prop or option.
2. The `rules` option, where a later entry wins over an earlier one.
3. Registered rules, newest first.
4. The built-in table.

`registerMirrorRule` returns a function that removes the rule. Nothing is registered when the module is imported. The registry is shared by the whole process, including every request on a server, and Vue does not track it. Register before the first icon renders, and use the `rules` option for a decision that belongs to one call.

## Use your own element

`useIconMirror` gives you the decision without the wrapper span. Pass the name as a ref, a getter, or a plain string:

```vue
<script setup lang="ts">
import { useIconMirror } from 'vue-rtl-kit'

const props = defineProps<{ icon: string }>()
const { mirrored, style } = useIconMirror(() => props.icon)
</script>

<template>
  <svg :style="style" :data-mirrored="mirrored" aria-hidden="true" width="24" height="24">
    <use :href="`/icons.svg#${props.icon}`" />
  </svg>
</template>
```

The composable returns three computed refs:

| Member | Value |
| --- | --- |
| `mirrored` | `true` when the icon is flipped in the current direction |
| `style` | `{ transform: 'scaleX(-1)' }` or `{}`, for `:style` |
| `class` | `'rtl-flip'` or `''`, for `:class` with `vue-rtl-kit/styles.css` |

The direction is the `dir` option when it has a value, then the nearest `<RtlProvider>`, then the `createRtl()` store, then `'ltr'`. The second argument takes `dir`, `mirror`, `rules`, and `strict`, each as a value, a ref, or a getter.

Use `style` or `class`, not both: two mirrors cancel out. They also differ in what they follow. `style` follows the direction the composable resolved. The `rtl-flip` class follows the element's own CSS direction, so it does not mirror inside a `dir="ltr"` element even when the composable was given `dir: 'rtl'`. See [CSS utilities](/guide/css-utilities#directional-display-and-icons).

With `style`, a `<svg>` or `<img>` flips as it is. A `<span>` or `<i>` needs `display: inline-block` or `inline-flex` first.

## Decide outside Vue

`shouldMirrorIcon`, `iconMirrorStyle`, `iconMirrorClass`, and `registerMirrorRule` need neither Vue nor a DOM. The direction defaults to `'rtl'`, because the question is "does this icon flip in RTL?".

```ts
import { iconMirrorClass, iconMirrorStyle, shouldMirrorIcon } from 'vue-rtl-kit'

shouldMirrorIcon('arrow-left') // → true
shouldMirrorIcon('arrow-left', { dir: 'ltr' }) // → false
shouldMirrorIcon('mdi:arrow-left') // → true
shouldMirrorIcon('i-lucide-chevron-right') // → true
shouldMirrorIcon('ArrowLeft24') // → true
shouldMirrorIcon('arrow_back_ios') // → true

shouldMirrorIcon('clock') // → false
shouldMirrorIcon('play-forward') // → false
shouldMirrorIcon('copyright') // → false
shouldMirrorIcon('upright-text') // → false
shouldMirrorIcon('') // → false

shouldMirrorIcon('app-bike') // → false
shouldMirrorIcon('app-bike', { rules: { 'app-bike': true } }) // → true
shouldMirrorIcon('arrow-left', { rules: [{ pattern: /^arrow-/, mirror: false }] }) // → false
shouldMirrorIcon('app-bike', { mirror: true }) // → true
shouldMirrorIcon('app-bike', { mirror: true, dir: 'ltr' }) // → false

iconMirrorStyle('chevron-right', 'rtl') // → { transform: 'scaleX(-1)' }
iconMirrorStyle('chevron-right', 'ltr') // → {}
iconMirrorClass('chevron-right', 'rtl') // → 'rtl-flip'
iconMirrorClass('clock', 'rtl') // → ''
```

## Find icons without a rule

An unknown name is not mirrored, which is the safe default but can hide a missing rule. With `strict: true`, an unknown or empty name throws `UnknownIconError`, whose `icon` property holds the name. Run it over your icon list in a test:

```ts
import { shouldMirrorIcon, UnknownIconError } from 'vue-rtl-kit'

const missing = []
for (const name of ['arrow-left', 'clock', 'app-bike']) {
  try {
    shouldMirrorIcon(name, { strict: true })
  }
  catch (error) {
    if (!(error instanceof UnknownIconError)) throw error
    missing.push(error.icon)
  }
}
missing // → ['app-bike']
```

Strict mode checks the name in both directions, so the test does not depend on `dir`. An explicit `mirror` value skips the lookup and never throws.

## Server rendering

The helpers, the composable, and the component read no DOM. The server writes the flip into the HTML from the direction store, so the icon does not turn around after hydration. See the [icon mirroring API](/api#rtl-icon) for the full signatures and types.
