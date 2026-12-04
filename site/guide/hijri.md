# Hijri dates

Arabic products often print two dates side by side: the Gregorian date the rest of the world reads, and the Hijri date a Saudi contract, an Egyptian receipt, or a Gulf hotel booking expects. `vue-rtl-kit` does not carry a Hijri month table. `toHijri`, `fromHijri`, `hijriMonthLength`, and `formatHijri` ask the runtime's `Intl.DateTimeFormat` for the calendar data, so Umm al-Qura, civil, and tabular dates stay exactly as accurate as the JavaScript engine the application already ships.

The three conversion helpers are pure, Vue-free, DOM-free, and SSR-safe. `useHijriDate` wraps them in computed refs that follow a date, the active locale, and the calendar options.

## Calendars and the supported range

- `islamic-umalqura` is the default. It is the calendar Saudi Arabia uses for official dates, including Ramadan and Dhu al-Hijjah.
- `islamic-civil` is the tabular calendar with a fixed leap cycle. It differs from Umm al-Qura by a day or two around month boundaries; use it only when a source explicitly asks for it.
- `islamic-tbla` is the tabular calendar with the astronomical epoch, another day-level variant.

`toHijri` uses the **local calendar day**, just like `formatDate`, and returns `null` for an invalid date or a date before year 1 AH. The default `islamic-umalqura` calendar is limited to **1300 to 1600 AH**, the range with curated ICU data. Outside that range `toHijri` returns `null` and `formatHijri` returns `''` instead of presenting ICU's arithmetic estimate, while `fromHijri` and `hijriMonthLength` throw a `RangeError` naming the supported range. The tabular `islamic-civil` and `islamic-tbla` calendars have no such data limit and work from year 1 AH to the ECMAScript `Date` maximum.

`fromHijri` returns a `Date` at **local midnight** and searches the representable `Date` range with a bounded binary search over `Intl` output: at most 28 `formatToParts` calls, no hand-written month table. Years whose first day falls outside the `Date` range throw `RangeError`. In a zone that skips midnight on a DST transition, local midnight does not exist; JavaScript returns the first representable instant after the transition.

## Gregorian to Hijri

```ts
import { toHijri } from 'vue-rtl-kit'

toHijri(new Date(2024, 2, 11))
// { year: 1445, month: 9, day: 1, monthName: 'Ramadan', weekday: 'Monday' }

toHijri(new Date(2024, 6, 7), { calendar: 'islamic-civil' })
// { year: 1445, month: 12, day: 30, monthName: 'Dhuʻl-Hijjah', weekday: 'Sunday' }

toHijri('not a date')
// null
```

`monthName` and `weekday` are English names so the returned data is stable. Use `formatHijri` for the user's language.

## Hijri to Gregorian

```ts
import { fromHijri } from 'vue-rtl-kit'

fromHijri(1445, 9, 1) // 11 March 2024, 00:00 local time
fromHijri(1446, 1, 1) // 7 July 2024
fromHijri(1446, 10, 1) // 30 March 2025 (Eid al-Fitr 1446)

// A 29-day month rejects day 30 with a message that names its real length.
fromHijri(1445, 8, 30)
// RangeError: Day 30 does not exist in Hijri month 8 of year 1445
// (islamic-umalqura): that month has 29 days.
```

The same date in the tabular civil calendar can fall one day later:

```ts
fromHijri(1446, 1, 1, { calendar: 'islamic-civil' }) // 8 July 2024
```

## Month lengths

```ts
import { hijriMonthLength } from 'vue-rtl-kit'

hijriMonthLength(1445, 9) // 30 (Ramadan 1445)
hijriMonthLength(1445, 8) // 29 (Sha'ban 1445)
hijriMonthLength(1446, 10) // 30 (Shawwal 1446)
hijriMonthLength(1446, 10, { calendar: 'islamic-civil' }) // 29
```

A Hijri month has 29 or 30 days depending on the calendar and the year. Never compute it with a fixed 30-day rule: read it with `hijriMonthLength` or let `fromHijri` throw.

## Formatting a Hijri date

`formatHijri` reuses `Intl`'s `dateStyle`, so the month name, order, comma, and era suffix are the locale's own. `short`, `medium`, `long` (the default), and `full` match the familiar `Intl` styles:

| Style | Arabic (`ar`) | English (`en`) |
| --- | --- | --- |
| `short` | `١/٩/١٤٤٥ هـ` | `9/1/1445 AH` |
| `medium` | `١ رمضان ١٤٤٥ هـ` | `Ram. 1, 1445 AH` |
| `long` | `١ رمضان ١٤٤٥ هـ` | `Ramadan 1, 1445 AH` |
| `full` | `الاثنين، ١ رمضان ١٤٤٥ هـ` | `Monday, Ramadan 1, 1445 AH` |

```ts
import { formatHijri } from 'vue-rtl-kit'

const date = new Date(2024, 2, 11)

formatHijri(date, { locale: 'ar', style: 'long' })
// '١ رمضان ١٤٤٥ هـ'

formatHijri(date, { locale: 'ar', numberingSystem: 'latn', style: 'full' })
// 'الاثنين، 1 رمضان 1445 هـ'

formatHijri(date, { locale: 'en', numberingSystem: 'arab', style: 'full' })
// 'Monday, Ramadan ١, ١٤٤٥ AH'
```

Pass `numberingSystem: 'latn'` for Western digits or `'arab'` for Arabic-Indic digits. The era suffix (`هـ` or `AH`) is always present because the calendar is not Gregorian. An invalid date and an Umm al-Qura date outside 1300–1600 AH return `''`.

## Reactive dual dates with useHijriDate

`useHijriDate(date, options)` reads the locale from the nearest `<RtlProvider>` or the app-level `createRtl()` store, exactly like `useFormat()`. It also uses the numbering system configured in `createRtl()` (a single value or a per-locale map) as its default, and an explicit `numberingSystem` option wins. The date and every option may be a value, ref, or getter. It returns `parts` and `formatted` computed refs; an empty, invalid, or out-of-range date gives `null` parts and `''` instead of throwing.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useFormat, useHijriDate } from 'vue-rtl-kit'

const fmt = useFormat()
const date = ref(new Date(2024, 2, 11))

const { parts, formatted } = useHijriDate(date, { style: 'long' })

const gregorian = computed(() => fmt.value.formatDate(date.value, { dateStyle: 'long' }))
</script>

<template>
  <p class="dual-date">
    <span>{{ gregorian }}</span>
    <span aria-hidden="true"> · </span>
    <time :datetime="date.toISOString()">{{ formatted }}</time>
  </p>
  <p v-if="parts">{{ parts.day }}/{{ parts.month }}/{{ parts.year }} AH</p>
</template>
```

The same markup in Arabic reads `١١ مارس ٢٠٢٤ · ١ رمضان ١٤٤٥ هـ`, and switching `setLocale('en')` changes both halves to `March 11, 2024 · Ramadan 1, 1445 AH`. The composable adds no timer and touches no DOM, so the server and the browser render the same text.

See the [Hijri API reference](/api#hijri) for the full signatures and types.
