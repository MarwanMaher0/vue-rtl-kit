# Calendar grid

A date picker for an Arabic product has three problems a Gregorian, left-to-right one never meets. The month may be a Hijri month of 29 or 30 days that starts on any weekday. The week starts on Sunday in Saudi Arabia, Saturday in Egypt and Monday in the Emirates and Morocco, with a different weekend in each. And in a right-to-left grid the next day is to the **left**, so ArrowLeft must move forward.

`buildMonthGrid` lays out one month of either calendar as weeks of seven cells that carry both dates. `moveFocus` answers "which day does this key move to" for either direction. `useCalendarGrid` holds the focused day, the selection and the ARIA attributes of a `<table role="grid">`, and leaves every element and every style to you.

The module contains no calendar data. Hijri dates and month lengths come from [`toHijri`, `fromHijri` and `hijriMonthLength`](/guide/hijri); the first day of the week and the weekend come from [`getFirstDayOfWeek` and `getWeekend`](/guide/workweek). `buildMonthGrid` and `moveFocus` import nothing from Vue and touch no DOM.

## Building a month

`month` is `1` to `12` in both calendars. Ramadan 1446 began on Saturday 1 March 2025 and had 29 days, so with Saudi weeks, which start on Sunday, its first day sits in the last column of the first row:

```ts
import { buildMonthGrid } from 'vue-rtl-kit'

const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA' })

weeks.length // → 5
weeks[0].length // → 7
weeks[0][6].inMonth // → true
weeks[0][6].hijri // → { y: 1446, m: 9, d: 1 }
weeks[0][6].gregorian // → { y: 2025, m: 3, d: 1 }
weeks[0][6].date.toDateString() // → 'Sat Mar 01 2025'
weeks[0][6].isWeekend // → true
weeks[0][0].inMonth // → false
weeks[0][0].hijri // → { y: 1446, m: 8, d: 24 }
weeks.flat().filter(cell => cell.inMonth).length // → 29
```

Every cell has the same six fields:

| Field | Type | Meaning |
| --- | --- | --- |
| `date` | `Date` | The day at local midnight. |
| `inMonth` | `boolean` | `false` for the days of the neighbouring months that fill the first and last week. |
| `isToday` | `boolean` | `true` for the current local day, or for the `today` option. |
| `isWeekend` | `boolean` | `true` on the country's weekend days, or on the `weekend` option's. |
| `gregorian` | `{ y, m, d }` | The Gregorian year, month (`1` to `12`) and day. |
| `hijri` | `{ y, m, d } \| null` | The Hijri year, month and day, or `null` when the Hijri calendar cannot represent the day. |

A Gregorian grid carries the Hijri date of every day too, so one grid can print both numbers in a cell:

```ts
import { buildMonthGrid } from 'vue-rtl-kit'

const march = buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'SA' })
const days = march.flat().filter(cell => cell.inMonth)

days.length // → 31
days[0].hijri // → { y: 1446, m: 9, d: 1 }
days[29].hijri // → { y: 1446, m: 10, d: 1 }

// February in a leap year and in a common year.
buildMonthGrid({ year: 2024, month: 2, calendar: 'gregory' }).flat().filter(cell => cell.inMonth).length // → 29
buildMonthGrid({ year: 2025, month: 2, calendar: 'gregory' }).flat().filter(cell => cell.inMonth).length // → 28
```

## Week start and weekend

`country` takes a code such as `'SA'` or a locale tag such as `'ar-EG'` and is passed to the workweek helpers unchanged. Without a country the week starts on Monday with a Saturday and Sunday weekend, the workweek module's fallback.

| Country | First column | Weekend |
| --- | --- | --- |
| `SA` | Sunday | Friday, Saturday |
| `AE` | Monday | Saturday, Sunday |
| `EG` | Saturday | Friday, Saturday |
| `MA` | Monday | Saturday, Sunday |
| `US` | Sunday | Saturday, Sunday |

```ts
import { buildMonthGrid } from 'vue-rtl-kit'

// The weekday of the first column: 0 is Sunday, 6 is Saturday.
buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'SA' })[0][0].date.getDay() // → 0
buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'AE' })[0][0].date.getDay() // → 1
buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'EG' })[0][0].date.getDay() // → 6
buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'MA' })[0][0].date.getDay() // → 1
buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'US' })[0][0].date.getDay() // → 0
buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'ar-EG' })[0][0].date.getDay() // → 6
buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory' })[0][0].date.getDay() // → 1
buildMonthGrid({ year: 2025, month: 3, calendar: 'gregory', country: 'SA', firstDayOfWeek: 6 })[0][0].date.getDay() // → 6
```

`firstDayOfWeek` (`0` for Sunday to `6` for Saturday) overrides the country's first column and leaves its weekend alone. `weekend` replaces the weekend days.

## A fixed number of weeks

A month needs four, five or six rows. February 2026 starts on a Sunday and fills exactly four Saudi weeks; August 2025 needs six. Pass `fixedWeeks: true` to always get six rows, so a popover keeps its height while the visitor pages through months:

```ts
import { buildMonthGrid } from 'vue-rtl-kit'

buildMonthGrid({ year: 2026, month: 2, calendar: 'gregory', country: 'SA' }).length // → 4
buildMonthGrid({ year: 2025, month: 8, calendar: 'gregory', country: 'SA' }).length // → 6
buildMonthGrid({ year: 2026, month: 2, calendar: 'gregory', country: 'SA', fixedWeeks: true }).length // → 6
buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA', fixedWeeks: true })[5][0].hijri // → { y: 1446, m: 10, d: 1 }
```

## Hijri calendars and their range

`hijriCalendar` selects `'islamic-umalqura'` (the default), `'islamic-civil'` or `'islamic-tbla'` for the month being laid out and for every cell's `hijri` date. Lengths are whatever `hijriMonthLength` reports, never a fixed 30:

```ts
import { buildMonthGrid } from 'vue-rtl-kit'

// Ramadan 1446, Shawwal 1446 and Ramadan 1447.
buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri' }).flat().filter(cell => cell.inMonth).length // → 29
buildMonthGrid({ year: 1446, month: 10, calendar: 'hijri' }).flat().filter(cell => cell.inMonth).length // → 30
buildMonthGrid({ year: 1447, month: 9, calendar: 'hijri' }).flat().filter(cell => cell.inMonth).length // → 30
buildMonthGrid({ year: 1447, month: 9, calendar: 'hijri' }).flat().filter(cell => cell.inMonth)[0].date.toDateString() // → 'Wed Feb 18 2026'
buildMonthGrid({ year: 1850, month: 1, calendar: 'gregory' })[0][0].hijri // → null
```

Umm al-Qura covers 1300 to 1600 AH. A Hijri grid outside that range throws the `RangeError` of `fromHijri`; a Gregorian grid outside it is still built, with `hijri: null` in its cells. `buildMonthGrid` also throws a `RangeError` for a month outside `1` to `12`, a year that is not an integer, a `firstDayOfWeek` outside `0` to `6` or an unknown `calendar`.

## Moving focus with the keyboard

`moveFocus(date, key, options)` returns the day a key moves to, as a new `Date` at local midnight. `dir` is required, because Left and Right depend on it and nothing else does:

| Key | In LTR | In RTL |
| --- | --- | --- |
| `ArrowLeft` | Previous day | Next day |
| `ArrowRight` | Next day | Previous day |
| `ArrowUp` | Same weekday, previous week | Same weekday, previous week |
| `ArrowDown` | Same weekday, next week | Same weekday, next week |
| `Home` | First day of the week | First day of the week |
| `End` | Last day of the week | Last day of the week |
| `PageUp` | Same day, previous month | Same day, previous month |
| `PageDown` | Same day, next month | Same day, next month |
| `Shift+PageUp` | Same day, previous year | Same day, previous year |
| `Shift+PageDown` | Same day, next year | Same day, next year |

```ts
import { moveFocus } from 'vue-rtl-kit'

// Wednesday 12 March 2025 is 12 Ramadan 1446.
const from = new Date(2025, 2, 12)

moveFocus(from, 'ArrowLeft', { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Thu Mar 13 2025'
moveFocus(from, 'ArrowLeft', { dir: 'ltr', calendar: 'hijri' }).toDateString() // → 'Tue Mar 11 2025'
moveFocus(from, 'ArrowRight', { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Tue Mar 11 2025'
moveFocus(from, 'ArrowUp', { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Wed Mar 05 2025'
moveFocus(from, 'ArrowDown', { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Wed Mar 19 2025'
moveFocus(from, 'Home', { dir: 'rtl', calendar: 'hijri', country: 'SA' }).toDateString() // → 'Sun Mar 09 2025'
moveFocus(from, 'End', { dir: 'rtl', calendar: 'hijri', country: 'SA' }).toDateString() // → 'Sat Mar 15 2025'
moveFocus(from, 'Home', { dir: 'rtl', calendar: 'hijri', country: 'EG' }).toDateString() // → 'Sat Mar 08 2025'
```

PageUp and PageDown move by a month of `calendar`, and with Shift by a year. The day of the month is kept when the target month has it and clamped to the month's last day when it does not:

```ts
import { fromHijri, moveFocus } from 'vue-rtl-kit'

const from = new Date(2025, 2, 12)

// 12 Ramadan 1446 to 12 Shawwal 1446, then to 12 Ramadan 1447.
moveFocus(from, 'PageDown', { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Thu Apr 10 2025'
moveFocus(from, 'Shift+PageDown', { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Sun Mar 01 2026'
// The same keys in a Gregorian grid.
moveFocus(from, 'PageDown', { dir: 'ltr', calendar: 'gregory' }).toDateString() // → 'Sat Apr 12 2025'
moveFocus(from, 'Shift+PageDown', { dir: 'ltr', calendar: 'gregory' }).toDateString() // → 'Thu Mar 12 2026'

// Shawwal 1446 has 30 days and Dhu al-Qadah has 29: the 30th becomes the 29th.
fromHijri(1446, 10, 30).toDateString() // → 'Mon Apr 28 2025'
moveFocus(fromHijri(1446, 10, 30), 'PageDown', { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Tue May 27 2025'
// 31 January has no 31 February, and 29 February has no twin next year.
moveFocus(new Date(2025, 0, 31), 'PageDown', { dir: 'ltr', calendar: 'gregory' }).toDateString() // → 'Fri Feb 28 2025'
moveFocus(new Date(2024, 1, 29), 'Shift+PageDown', { dir: 'ltr', calendar: 'gregory' }).toDateString() // → 'Fri Feb 28 2025'
```

`min` and `max` are days focus may not pass. The result of every key is clamped to them:

```ts
import { moveFocus } from 'vue-rtl-kit'

moveFocus(new Date(2025, 2, 20), 'ArrowLeft', { dir: 'rtl', calendar: 'hijri', max: new Date(2025, 2, 20) }).toDateString() // → 'Thu Mar 20 2025'
moveFocus(new Date(2025, 2, 12), 'PageUp', { dir: 'rtl', calendar: 'hijri', min: '2025-03-05' }).toDateString() // → 'Wed Mar 05 2025'
```

The key is a name from the table or a `KeyboardEvent`, whose `shiftKey` is read for the year moves. `moveFocus` returns `null` for a key it does not handle, for Shift with any key other than PageUp and PageDown, and while Ctrl, Alt or Meta is held, so the browser's own shortcuts keep working:

```ts
import { moveFocus } from 'vue-rtl-kit'

const from = new Date(2025, 2, 12)

moveFocus(from, 'Enter', { dir: 'rtl', calendar: 'hijri' }) // → null
moveFocus(from, { key: 'ArrowLeft', ctrlKey: true }, { dir: 'rtl', calendar: 'hijri' }) // → null
moveFocus(from, { key: 'PageDown', shiftKey: true }, { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Sun Mar 01 2026'
```

Where a Hijri month or year move would leave the calendar's range, or the day has no Hijri date at all, the move is made in Gregorian months instead, so the key never throws and never gets stuck. A `date` that is not a date throws a `RangeError`.

## A date picker table

`useCalendarGrid` shows the month of the focused day. Bind `gridAttrs` and `onKeydown` to the `<table>`, `cell.attrs` to each `<td>`, and call `select` on click:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useCalendarGrid } from 'vue-rtl-kit'

const date = ref<Date | null>(null)

const { weeks, title, weekdayNames, gridAttrs, select, onKeydown, nextMonth, prevMonth } = useCalendarGrid({
  calendar: 'hijri',
  locale: 'ar-SA',
  modelValue: date,
})
</script>

<template>
  <div class="calendar" dir="rtl" lang="ar-SA">
    <div class="calendar-header">
      <button type="button" @click="prevMonth">الشهر السابق</button>
      <p aria-live="polite">{{ title }}</p>
      <button type="button" @click="nextMonth">الشهر التالي</button>
    </div>
    <table v-bind="gridAttrs" @keydown="onKeydown">
      <thead>
        <tr>
          <th v-for="name in weekdayNames" :key="name.day" scope="col" :abbr="name.long">{{ name.narrow }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(week, index) in weeks" :key="index">
          <td
            v-for="cell in week"
            :key="cell.key"
            v-bind="cell.attrs"
            :class="{ outside: !cell.inMonth, today: cell.isToday, weekend: cell.isWeekend, selected: cell.isSelected }"
            @click="select(cell.date)"
          >
            {{ cell.hijri ? cell.hijri.d : cell.gregorian.d }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
```

With today on 10 March 2025 the caption reads `رمضان ١٤٤٦ هـ`, the column headers read `ح ن ث ر خ ج س`, and today's cell is announced as `الاثنين، ١٠ رمضان ١٤٤٦ هـ`. The day numbers in the cells are plain numbers; print them with [`useFormat().value.formatNumber`](/guide/use-format) or [`v-digits`](/guide/v-digits) for Arabic-Indic digits.

`calendar` and `modelValue` are required; every option except `onSelect` may be a value, a ref or a getter.

| Option | Default | Meaning |
| --- | --- | --- |
| `calendar` | required | `'gregory'` or `'hijri'`: the calendar whose months the grid shows. |
| `modelValue` | required | The selected day. A writable ref is updated by `select()`; a getter or a read-only ref is only read. |
| `locale` | Nearest `<RtlProvider>`, then `createRtl()`, then `'en'` | Language of the title, the weekday names and the labels. Without `dir` or a direction scope, the direction too. |
| `country` | The region of the locale | Week start and weekend, as in `buildMonthGrid`. |
| `min`, `max` | none | The first and last day that can be focused or selected. |
| `hijriCalendar` | `'islamic-umalqura'` | The Hijri calendar. |
| `firstDayOfWeek`, `weekend`, `fixedWeeks` | The country's, the country's, `false` | As in `buildMonthGrid`. |
| `dir` | Nearest direction scope, then the direction of `locale`, then the rendered direction | Direction for ArrowLeft and ArrowRight, and the `dir` of the table. |
| `numberingSystem` | The one configured in `createRtl()` | `'latn'` or `'arab'` digits in the title and the labels. |
| `today` | The device clock | The day marked as today, and the first focused day when nothing is selected. |
| `onSelect` | none | Called with the day each time `select()` accepts one. |

| Returned | Type | Meaning |
| --- | --- | --- |
| `weeks` | `ComputedRef<CalendarGridCell[][]>` | The cells of `buildMonthGrid` plus `key`, `label`, `isFocused`, `isSelected`, `isDisabled` and `attrs`. |
| `title` | `ComputedRef<string>` | Month and year of the visible month, e.g. `رمضان ١٤٤٦ هـ`. |
| `weekdayNames` | `ComputedRef<CalendarWeekdayName[]>` | The seven columns in order, each `{ day, long, short, narrow }`. |
| `focused` | `WritableComputedRef<Date>` | The day that holds the tab stop. Assign a date to show its month. |
| `selected` | `ComputedRef<Date \| null>` | The selected day at local midnight, or `null`. |
| `gridAttrs` | `ComputedRef<CalendarGridAttrs>` | `role="grid"`, `dir`, `lang` and `aria-label` for the table. |
| `select(date)` | `(date) => boolean` | Select a day and move the tab stop to it. Returns `false` for a day outside `min` and `max`. |
| `onKeydown(event)` | `(event: KeyboardEvent) => void` | Run `moveFocus`, change month when needed and focus the new cell; Enter and Space select. |
| `nextMonth()`, `prevMonth()` | `() => void` | Show the next or previous month of the grid's calendar. Focus follows the focused day when its cell had it. |

`select()` writes a `Date` at local midnight to a writable `modelValue` and calls `onSelect`. When `modelValue` changes from outside, the grid shows its month. In a component, pass the ref of `defineModel<Date | null>()`; with a prop and an emit, pass `() => props.modelValue` and emit from `onSelect`.

## Accessibility

The grid follows the [ARIA grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) for a date picker with a roving tabindex: exactly one cell has `tabindex="0"`, so Tab enters the grid on the focused day and the next Tab leaves it. The other cells have `tabindex="-1"` and are reached with the arrow keys.

| Attribute | On | Value |
| --- | --- | --- |
| `role` | `<table>` | `grid`. Rows and cells keep their native table roles. |
| `aria-label` | `<table>` | The title of the visible month. |
| `dir`, `lang` | `<table>` | The resolved direction, when an option, a scope or the locale gives one, and the locale. |
| `tabindex` | `<td>` | `0` on the focused day, `-1` on every other day. |
| `aria-label` | `<td>` | The full date in the grid's calendar and locale. |
| `aria-selected` | `<td>` | `true` on the selected day, `false` on the other days that can be selected. |
| `aria-current` | `<td>` | `date` on today. |
| `aria-disabled` | `<td>` | `true` outside `min` and `max`. |
| `data-date` | `<td>` | The Gregorian date as `YYYY-MM-DD`. The composable finds the cell to focus by it. |

After a key, `onKeydown` waits for Vue to render and focuses the cell of the new day, also when the key changed the month. Keep `data-date` on the element that should take focus. A click on a day of a neighbouring month selects it, shows its month and keeps focus on that day. `nextMonth()` and `prevMonth()` leave DOM focus alone when it is outside the days, so a visitor who activates the "next month" button stays on it. When the focused day itself holds focus, as with a keyboard shortcut that calls them, focus moves to that day's cell in the new month instead of being lost with the cell Vue replaced.

Days outside `min` and `max` stay in the table with `aria-disabled="true"`; arrow keys stop at the edge of the range and `select()` returns `false` for them. Style them from `cell.isDisabled`.

## Direction

ArrowLeft and ArrowRight take their direction from, in order:

1. The `dir` option.
2. The nearest `<RtlProvider>` or the `createRtl()` store.
3. The `locale` option: `'ar-SA'`, `'fa'` and `'he'` are right-to-left, `'en'` is left-to-right. `Intl.Locale` text info answers where the engine has it, and the script of the locale is checked as well, because some engines have no text info and older ones call `dv` and `az-Arab` left-to-right.
4. With none of the three, the direction the table is rendered in, read with `getComputedStyle` at the moment the key is pressed.

The first three need no DOM. A grid with `locale: 'ar-SA'` and nothing else is right-to-left on the server, in a unit test and before the table is mounted, so ArrowLeft goes to the next day. `gridAttrs.dir` carries the same direction, and the server HTML has `dir="rtl"` on the table, also inside a left-to-right page.

Only a grid given no `dir`, no scope and no `locale` has no `gridAttrs.dir`. It inherits the direction of the page, which makes it work inside a plain `<div dir="rtl">` with no configuration and follow the page when it is flipped at runtime.

## Today, time zones and SSR

Every day is a local calendar day. `date` is local midnight, except on a day that has no midnight: Cairo and Beirut start daylight saving time at 00:00, and the cell of that day holds its first instant, 01:00. Arithmetic is done on calendar days, not on timestamps, so those months still have one cell per day. A `'YYYY-MM-DD'` string is read as that local day, not as UTC midnight, so `min: '2025-03-05'` means the same day in Riyadh and in Los Angeles.

`isToday` follows the device clock. `useCalendarGrid` reads the clock when it is set up and again on every key press and selection, so today moves on after midnight without a timer. Pass `today` to control it.

The composable is safe during SSR: it reads no DOM until a key is pressed, a day is selected or the month is changed, and it sets no timers and no listeners. The server renders one `tabindex="0"`, on the selected day or today, and the direction of the locale. The server and the visitor may be on different days around midnight, so pass the visitor's `today` when the HTML must match.

See the [calendar grid API reference](/api#calendar-grid) for the full signatures and types.
