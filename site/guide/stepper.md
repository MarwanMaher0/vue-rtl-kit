# Direction-aware steppers and progress bars

In an Arabic wizard the first step sits on the right and the progress fill grows from the right edge. A fill drawn with `width: 40%` always grows from the left, and a stepper that reads `ArrowRight` as "next" walks backwards in Arabic. Both values are computed in JavaScript, so CSS logical properties cannot fix either one.

`vue-rtl-kit` ships four Vue-free helpers (`progressInline`, `stepStates`, `stepKeyboard`, `stepperAria`, plus `stepProgressLabel` for the accessible name), the SSR-safe `useStepper` composable for your own markup, and the `StepperNav` component for the common case. Nothing here touches the DOM during setup.

## Add a stepper

Import `StepperNav` locally; it is not registered globally. Bind `v-model:current` to the step your flow is on, and pass the ids of the steps that are done.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { StepperNav } from 'vue-rtl-kit'

const steps = ['account', 'shipping', 'payment', 'review']
const current = ref('shipping')
const completed = ref(['account'])
</script>

<template>
  <StepperNav
    v-model:current="current"
    :steps="steps"
    :completed="completed"
    locale="ar-EG"
  >
    <template #step="{ state }">{{ state.id }}</template>
    <template #content="{ state }">
      <p v-if="state">{{ state.id }}</p>
    </template>
  </StepperNav>
</template>
```

The component renders a `role="list"` container with one `role="listitem"` per step, a button per step, and a connector between neighbours. Every style it sets is a logical property (`inline-size`, `block-size`, `margin-inline`), so the same markup lays out right to left in `dir="rtl"`. Without the `#step` slot a step shows its localized number (`٢` in Arabic).

Under the list sits a `role="progressbar"` track whose fill uses `progressInline`: it is scaled with `transform: scaleX()` from `transform-origin: right` in RTL and `left` in LTR, so the bar fills from the inline start. `aria-valuenow` counts the completed steps and `aria-valuemax` is the number of steps. The `#content` slot renders the panel of the active step below it.

| Prop | Type | Default |
| --- | --- | --- |
| `steps` | `readonly StepInput[]` | Required |
| `current` | `string \| null` | Uncontrolled: the component keeps its own selection |
| `linear` | `boolean` | `true` |
| `completed`, `errors`, `optional` | `readonly string[]` | `[]` |
| `locale` | `string` | Scope locale, then `'en'` |
| `dir` | `Direction` | Scope direction, then locale inference |
| `label` | `string` | `Steps` / `الخطوات` |

Direction resolves from the explicit `dir` prop, then the nearest `<RtlProvider>` or `createRtl()` scope, then the resolved locale. The root element carries the resolved `dir` and `lang`.

## Step states

`stepStates(steps, { current, completed, errors, optional, linear })` returns one `{ id, index, status, reachable }` per step, in the order you gave them. Status precedence is `current` → `error` → `done` → `skipped` → `upcoming`: the active step is always `'current'`, so `aria-current` is never lost to an error, and a step that is both current and completed stays `'current'` and is not counted as done in the progress fill.

```ts
import { stepStates } from 'vue-rtl-kit'

const states = stepStates(['account', 'shipping', 'payment'], {
  current: 'shipping',
  completed: ['account'],
})

states.map(state => state.status) // → ['done', 'current', 'upcoming']
states.map(state => state.reachable) // → [true, true, false]
```

In linear mode (the default) a step is reachable only up to the first required step nobody completed — that step included, so the step a flow still has to do can always be opened. An optional step (a `{ id, optional: true }` entry or an id in `optional`) never blocks the ones after it, and an optional step you walked past without completing reads as `'skipped'`. With `linear: false` every step is reachable.

## Keyboard navigation

`stepKeyboard(key, { states, current, dir })` returns the id a key press moves to, or `null` when the key is not handled or nothing reachable lies that way. The inline-end arrow moves forward and the inline-start arrow moves back, so the keys follow the direction the fill grows in.

```ts
import { stepKeyboard, stepStates } from 'vue-rtl-kit'

const states = stepStates(['account', 'shipping', 'payment'], {
  current: 'account',
  completed: ['account'],
})

stepKeyboard('ArrowRight', { states, current: 'account', dir: 'ltr' }) // → 'shipping'
stepKeyboard('ArrowLeft', { states, current: 'account', dir: 'rtl' }) // → 'shipping'
stepKeyboard('ArrowRight', { states, current: 'account', dir: 'rtl' }) // → null
stepKeyboard('End', { states, current: 'account', dir: 'rtl' }) // → 'shipping'
```

`Home` and `End` jump to the first and last reachable step. Unreachable steps are skipped rather than focused, so `End` stops at the barrier instead of the last step of the list.

In `StepperNav` the current step is the only tab stop (`tabindex="0"`); every other step has `tabindex="-1"`. An unreachable step keeps `aria-disabled="true"` and refuses the click, and focus follows the new current step once it has rendered.

## Render your own steps

Use `useStepper` when you own the markup. Pass a writable ref for `current` and the navigation methods write to it, or pass a getter plus `onChange(id)` to keep the state in a store or a router. Navigation refuses unknown and unreachable ids and returns `false` instead of throwing.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useStepper } from 'vue-rtl-kit'

const steps = ref(['account', 'shipping', 'payment'])
const current = ref<string | null>('account')
const completed = ref(['account'])
const stepper = useStepper({ steps, current, completed, locale: 'ar-EG' })
</script>

<template>
  <div :dir="stepper.dir.value" :lang="stepper.locale.value">
    <div v-bind="stepper.listProps">
      <button
        v-for="state in stepper.states.value"
        :key="state.id"
        v-bind="stepper.itemProps(state.id)"
      >
        {{ state.index + 1 }}
      </button>
    </div>
    <div
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="stepper.progress.value.percent"
    >
      <div
        :style="{
          inlineSize: '100%',
          blockSize: '100%',
          transform: `scaleX(${stepper.progress.value.scaleX})`,
          transformOrigin: stepper.progress.value.transformOrigin,
        }"
      />
    </div>
    <button type="button" :disabled="!stepper.canPrev.value" @click="stepper.prev()">السابق</button>
    <button type="button" :disabled="!stepper.canNext.value" @click="stepper.next()">التالي</button>
  </div>
</template>
```

`listProps` carries `role="list"` and the `keydown` handler; `itemProps(id)` carries `type`, `data-step`, `data-status`, `aria-current`, `aria-disabled`, `tabindex`, and the click handler. It does not name the button: label it with your own text, or spread `stepperAria(state, { total, locale })` for a generated `aria-label`.

## Progress fills

`progressInline(value, { min, max, dir })` returns everything a fill needs. Bind `scaleX` to `transform` and `transformOrigin` to `transform-origin`, and the bar mirrors with no extra CSS.

```ts
import { progressInline } from 'vue-rtl-kit'

progressInline(40, { dir: 'rtl' }) // → { ratio: 0.4, percent: 40, scaleX: 0.4, transformOrigin: 'right' }
progressInline(40, { dir: 'ltr' }) // → { ratio: 0.4, percent: 40, scaleX: 0.4, transformOrigin: 'left' }
progressInline(5, { min: 10, max: 0 }) // → { ratio: 0.5, percent: 50, scaleX: 0.5, transformOrigin: 'left' }
progressInline(Number.NaN).ratio // → 0
```

`NaN` and any non-number give a ratio of `0`, non-finite bounds fall back to `0` and `100`, a `min` above `max` is swapped, the value is clamped into the range, and equal bounds give `0`.

## Labels

`stepProgressLabel(index, total, locale)` names a step by its position — `index` is the zero-based `StepState.index`, clamped into the stepper — and `stepperAria(state, { total, label, locale })` turns that into `aria-current`, `aria-disabled`, and `aria-label`.

```ts
import { stepperAria, stepProgressLabel, stepStates } from 'vue-rtl-kit'

stepProgressLabel(1, 5) // → 'Step 2 of 5'
stepProgressLabel(1, 5, 'ar') // → 'الخطوة ٢ من ٥ خطوات'
stepProgressLabel(0, 2, 'ar') // → 'الخطوة ١ من ٢ خطوتان'
stepProgressLabel(2, 11, 'ar') // → 'الخطوة ٣ من ١١ خطوة'
stepProgressLabel(1, 5, 'ar-EG-u-nu-latn') // → 'الخطوة 2 من 5 خطوات'

const [first] = stepStates(['account', 'shipping'], { current: 'account' })
stepperAria(first, { total: 2 }) // → { 'aria-current': 'step', 'aria-disabled': undefined, 'aria-label': 'Step 1 of 2' }
```

Arabic agrees the noun with the total (`خطوة واحدة`, `خطوتان`, `خطوات` for 3–10, `خطوة` otherwise) and writes Arabic-Indic digits unless the tag asks for another numbering system. A stepper with no steps returns `''`, and `stepperAria` then leaves `aria-label` undefined.

## Edge cases

- **No steps.** `stepStates` returns `[]`, `useStepper().current` is `null`, `canNext` and `canPrev` are `false`, and `StepperNav` renders an empty list with no progress bar.
- **The current id disappears.** The composable falls back to the furthest reachable step instead of leaving the flow without one, and never writes to your model behind your back.
- **Steps are added while you are on the last one.** The list grows, reachability is recomputed against the new steps, and the active id stays the one you passed as long as it still exists.
- **The direction changes mid-flow.** `dir` is read on every key press and every render, so the arrows and the fill mirror without a re-mount.

## Server rendering

The helpers are pure, the composable holds only computed refs and sets no listener, and the component renders on the server with the resolved `dir` and `lang`. See the [stepper API](/api#stepper) for every option, return value, and slot prop.
