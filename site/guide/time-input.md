# Time input

A time field that only accepts `15:30` rejects most of what people actually type. On an Arabic keyboard, three-thirty in the afternoon is `٣:٣٠ م`: Arabic-Indic digits, and `م` (short for مساءً) for PM. On a phone keypad it is `330` or `3.30`. In English it is `3:30 p.m.`, and in a chat-style form it is `٣ عصرًا`. `parseTimeInput` reads all of these, `formatTimeOfDay` writes the time back the way the locale shows it, and `useTimeInput` connects both to an `<input>`.

## Read what people type

```ts
import { parseTimeInput } from 'vue-rtl-kit'

parseTimeInput('٣:٣٠ م') // → { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('330') // → { ok: true, hour: 3, minute: 30, second: 0, text24: '03:30' }
parseTimeInput('3.30 p.m.') // → { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('٣ عصرًا') // → { ok: true, hour: 15, minute: 0, second: 0, text24: '15:00' }
parseTimeInput('١٢ ليلًا') // → { ok: true, hour: 0, minute: 0, second: 0, text24: '00:00' }
parseTimeInput('١٠:٦٠') // → { ok: false, reason: 'range' }
```

The parser never throws. A failure is `{ ok: false, reason }`, where `reason` is one of:

| Reason | When |
| --- | --- |
| `'empty'` | Nothing but spaces and bidi controls. |
| `'syntax'` | Not a time: a lone separator (`:`), a missing or one-digit minute (`3:`, `3:5`), seconds without `allowSeconds`, a marker on its own, or other text. |
| `'range'` | Minutes or seconds above 59, an hour above 23, `24:00` without `allowEndOfDay`, or AM/PM on an hour above 12 (`13 PM`). |
| `'ambiguous'` | With `hour12: true`, an hour from 1 to 12 without AM/PM, a period word, or `defaultMeridiem`. |

Before reading, the parser removes bidi controls (so text copied from a formatted label works), reads Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits as digits, mixed sets included, and treats NBSP and narrow NBSP as spaces. Hours and minutes may be separated by `:`, the Arabic decimal separator `٫` (U+066B), or `.`. Three or four digits with no separator are compact `H:mm` or `HH:mm`: `330` is `03:30` and `1530` is `15:30`.

## AM, PM and the time of day

A marker at the end sets the half of the day. It can follow the time directly (`3pm`, `٣م`) or after a space:

| Written | Read as |
| --- | --- |
| `am`, `a.m.`, `a.m`, `AM`, `ص` | Before noon. `12 AM` is `00:00`. |
| `pm`, `p.m.`, `PM`, `م` | After noon. `12 PM` is `12:00`. |
| `morning`, `صباحًا`, `الصبح`, `فجرًا` | Before noon. |
| `noon`, `ظهرًا` | `12` is noon, `1`–`9` are after noon, `10` and `11` are before. |
| `afternoon`, `عصرًا`, `بعد الظهر`, `evening`, `مساءً` | After noon. |
| `night`, `midnight`, `ليلًا`, `بالليل` | `12` and `1`–`5` are early morning, `6`–`11` are evening. |

Tashkeel and tatweel do not matter: `مساءً`, `مساءاً` and `مسـاء` are the same word. A marker on an hour above 12 is a contradiction and reports `'range'`.

```ts
import { parseTimeInput } from 'vue-rtl-kit'

parseTimeInput('12 a.m.') // → { ok: true, hour: 0, minute: 0, second: 0, text24: '00:00' }
parseTimeInput('١ ظهرًا') // → { ok: true, hour: 13, minute: 0, second: 0, text24: '13:00' }
parseTimeInput('٣ ليلًا') // → { ok: true, hour: 3, minute: 0, second: 0, text24: '03:00' }
parseTimeInput('13 PM') // → { ok: false, reason: 'range' }
```

## 12-hour fields

By default a time without a marker is a 24-hour time, so `3:30` is `03:30`. In a field that uses a 12-hour clock, `3:30` could mean either half of the day. Pass `hour12: true` to report it as `'ambiguous'`, or give a `defaultMeridiem` for fields where one half is the obvious answer, such as office hours. Hours 0 and 13–23 are never ambiguous and ignore `hour12`.

```ts
import { parseTimeInput } from 'vue-rtl-kit'

parseTimeInput('3:30', { hour12: true }) // → { ok: false, reason: 'ambiguous' }
parseTimeInput('3:30', { hour12: true, defaultMeridiem: 'pm' }) // → { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('15:30', { hour12: true }) // → { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('24:00', { allowEndOfDay: true }) // → { ok: true, hour: 24, minute: 0, second: 0, text24: '24:00' }
parseTimeInput('153045', { allowSeconds: true }) // → { ok: true, hour: 15, minute: 30, second: 45, text24: '15:30:45' }
```

`allowSeconds` accepts `15:30:45` and compact `153045`; `allowEndOfDay` accepts `24:00` as the end of a day, for closing times and ranges.

## Write a time back

`formatTimeOfDay` formats with `Intl.DateTimeFormat` in UTC, so the device time zone never shifts the time. The hour cycle comes from the locale: Egyptian and Saudi Arabic use a 12-hour clock with `ص` and `م`, Moroccan Arabic a 24-hour clock. Like [`pageLabel`](/guide/pagination), Arabic locales get Arabic-Indic digits unless the tag asks for others with `-u-nu-`. The result is wrapped in FSI … PDI so it keeps its order inside a sentence; pass `isolate: false` for an input value.

```ts
import { formatTimeOfDay } from 'vue-rtl-kit'

formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: false }) // → '٣:٣٠ م'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-MA', isolate: false }) // → '١٥:٣٠'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-MA-u-nu-latn', isolate: false }) // → '15:30'
formatTimeOfDay({ hour: 0, minute: 5 }, { locale: 'ar-MA', hour12: true, isolate: false }) // → '١٢:٠٥ ص'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-EG' }) // → '\u2068٣:٣٠ م\u2069'
```

`hour12` forces a 12-hour or 24-hour clock. Seconds appear only when `time.second` is given, and `{ hour: 24, minute: 0 }` is written as `24:00` on a 24-hour clock. An invalid time returns `''`. Everything `formatTimeOfDay` writes, `parseTimeInput` reads back: every minute of the day round-trips in `ar`, `ar-MA` and `en`.

## Step with the keyboard

`stepTime` moves a time on a grid that starts at midnight. Minutes carry into the hour. A time that is not on the grid first snaps to the next grid point in the direction of travel, the way a native time input behaves with a `step`. By default the time wraps around midnight; `wrap: false` stops at the first or last grid point of the day. The `'hour'` unit keeps the minutes.

```ts
import { stepTime } from 'vue-rtl-kit'

stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: 1, step: 15 }) // → { hour: 10, minute: 15, second: 0 }
stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: -1, step: 15 }) // → { hour: 10, minute: 0, second: 0 }
stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15 }) // → { hour: 0, minute: 0, second: 0 }
stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15, wrap: false }) // → { hour: 23, minute: 45, second: 0 }
stepTime({ hour: 23, minute: 30 }, { unit: 'hour', delta: 1 }) // → { hour: 0, minute: 30, second: 0 }
```

## A time field in Vue

`useTimeInput` takes the text ref of your input. It does not change the text while the user types; on blur, a valid time is rewritten in the locale format without isolates (so `٣٣٠` becomes `٣:٣٠ ص`) and passed to `onCommit`. ArrowUp and ArrowDown step by `step` minutes, PageUp and PageDown by one hour, both wrapping at midnight.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTimeInput } from 'vue-rtl-kit'

const text = ref('')
const startsAt = ref<string | null>(null)
const { inputAttrs, onBlur, onKeydown, announcement, error } = useTimeInput(text, {
  locale: 'ar-EG',
  step: 15,
  onCommit: (time) => { startsAt.value = time?.text24 ?? null },
})
</script>

<template>
  <label for="starts-at">وقت الموعد</label>
  <input id="starts-at" v-model="text" v-bind="inputAttrs" autocomplete="off" @blur="onBlur" @keydown="onKeydown">
  <p v-if="error && error !== 'empty'" role="alert">{{ announcement }}</p>
  <span class="sr-only" aria-live="polite">{{ announcement }}</span>
</template>
```

Send `startsAt` (`'15:30'`) to the server, not the displayed text. The composable returns:

| Return | Description |
| --- | --- |
| `value` | The parsed time `{ hour, minute, second, text24 }`, or `null`. |
| `isValid` | `true` when the text is a time. |
| `error` | The reason the text is not a time, `'empty'` included, or `null`. |
| `inputAttrs` | `dir="auto"`, so `٣:٣٠ م` and `3:30 PM` each read in their own direction, and `aria-invalid`, which is `'true'` only for text that is not empty and not a time. |
| `announcement` | Text for an `aria-live` region: the new time after a key step, or the problem after an invalid blur, in Arabic for Arabic locales. |
| `onBlur`, `onKeydown` | Event handlers for the input. An empty field commits `null` on blur; invalid text is left as typed. |

Without `locale`, the composable uses the nearest `<RtlProvider>` or `createRtl()` locale, then English, like `usePagination`. Keys are ignored during IME composition, with Alt, Ctrl, Meta or Shift held, for events another handler already prevented, and while the text is not a time, so the caret keeps moving normally. The composable holds only refs and never touches the DOM, so it renders on the server.

See the [time input API](/api#time-input) for the full option and return types.
