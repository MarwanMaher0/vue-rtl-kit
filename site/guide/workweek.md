# Workweek and business days

Weekend schedules and calendar week starts vary across the Arab world. Saudi Arabia, Egypt, Jordan, Kuwait, Qatar, Bahrain, and Oman work Sunday through Thursday (Friday–Saturday weekend), the United Arab Emirates shifted to a Monday–Friday workweek (Saturday–Sunday weekend) in January 2022, Morocco works Monday through Friday, and calendar pickers start on Sunday in Saudi Arabia, Saturday in Egypt and the Levant/Gulf, and Monday in the UAE and Morocco.

`getWeekend`, `getFirstDayOfWeek`, `isWeekend`, `isBusinessDay`, `addBusinessDays`, `businessDaysBetween`, `nextBusinessDay`, and `previousBusinessDay` are pure, Vue-free, DOM-free, and SSR-safe. `useBusinessDays` wraps them in a reactive Vue composable whose `weekend` and `firstDayOfWeek` computed refs — and every calculation helper — follow reactive `country`, `weekend`, `holidays`, and `timeZone` options.

## Country schedules

Weekday numbers match `Date.prototype.getDay()`: `0` = Sunday, `1` = Monday, `2` = Tuesday, `3` = Wednesday, `4` = Thursday, `5` = Friday, `6` = Saturday.

| Country | Workdays | Weekend (`getWeekend`) | First day of week (`getFirstDayOfWeek`) |
| --- | --- | --- | --- |
| `SA` (Saudi Arabia) | Sun–Thu | `[5, 6]` (Fri, Sat) | `0` (Sunday) |
| `AE` (United Arab Emirates, since 2022) | Mon–Fri | `[6, 0]` (Sat, Sun) | `1` (Monday) |
| `EG` (Egypt) | Sun–Thu | `[5, 6]` (Fri, Sat) | `6` (Saturday) |
| `JO` (Jordan) | Sun–Thu | `[5, 6]` (Fri, Sat) | `6` (Saturday) |
| `KW` (Kuwait) | Sun–Thu | `[5, 6]` (Fri, Sat) | `6` (Saturday) |
| `QA` (Qatar) | Sun–Thu | `[5, 6]` (Fri, Sat) | `6` (Saturday) |
| `BH` (Bahrain) | Sun–Thu | `[5, 6]` (Fri, Sat) | `6` (Saturday) |
| `OM` (Oman) | Sun–Thu | `[5, 6]` (Fri, Sat) | `6` (Saturday) |
| `MA` (Morocco) | Mon–Fri | `[6, 0]` (Sat, Sun) | `1` (Monday) |
| Fallback (any other or omitted code) | Mon–Fri | `[6, 0]` (Sat, Sun) | `1` (Monday) |

- **Country codes** are case-insensitive ISO 3166-1 alpha-2 codes (`'SA'`, `'ae'`) or BCP-47 locale tags carrying a region subtag (`'ar-SA'`, `'ar-EG'`).
- **First day of the week**: `getFirstDayOfWeek(country)` reads `Intl.Locale` (`getWeekInfo()` where implemented, else the `weekInfo` getter) on `und-${country}` so non-Arab countries such as `'US'` (`0`) also resolve accurately, and falls back to the table above when `weekInfo` is unavailable.
- **Custom weekends**: pass `options.weekend` to override any country schedule — for example `{ weekend: [5, 6, 0] }` for Sharjah's Friday–Sunday public-sector weekend. `getWeekend` always returns a fresh array copy.

```ts
import { getFirstDayOfWeek, getWeekend, isWeekend } from 'vue-rtl-kit'

getWeekend('SA') // [5, 6]
getWeekend('AE') // [6, 0]
getWeekend('AE', { weekend: [5, 6, 0] }) // [5, 6, 0]

getFirstDayOfWeek('SA') // 0 (Sunday)
getFirstDayOfWeek('EG') // 6 (Saturday)
getFirstDayOfWeek('AE') // 1 (Monday)

isWeekend('2026-04-10', 'SA') // true (Friday)
isWeekend('2026-04-10', 'AE') // false (Friday is a workday in AE)
```

## Public holidays and why lunar tables are not built in

The business-day helpers intentionally apply **no built-in Hijri or lunar holiday calendar**. Across Arab markets, Eid al-Fitr, Eid al-Adha, Islamic New Year, and Mawlid depend on official local crescent-sighting announcements, and actual non-working days differ between public and private sectors and frequently include cabinet-decreed bridge days. Hard-coding tabular Hijri approximations produces silent off-by-one errors in contractual SLAs, payroll cutoffs, and checkout delivery promises. The [Islamic occasions](/guide/occasions) helpers return calculated dates for banners and greetings; they are not consulted here, so confirm a date against the official announcement before you pass it as a holiday.

Instead, supply observed holidays from your application configuration or API via `options.holidays` as `'YYYY-MM-DD'` ISO date strings or inclusive `{ start, end }` date ranges:

```ts
import { addBusinessDays, isBusinessDay } from 'vue-rtl-kit'
import type { HolidayInput } from 'vue-rtl-kit'

const saudiHolidays2026: HolidayInput[] = [
  '2026-02-22', // Founding Day
  { start: '2026-03-19', end: '2026-03-24' }, // Observed Eid al-Fitr leave window
  '2026-09-23', // Saudi National Day
]

isBusinessDay('2026-03-22', {
  country: 'SA',
  holidays: saudiHolidays2026,
  timeZone: 'Asia/Riyadh',
}) // false

// Order placed Wednesday 2026-03-18 + 2 business days:
// skips Thu Mar 19..Tue Mar 24 (Eid + Fri-Sat weekend), counts Wed Mar 25 (1) and Thu Mar 26 (2)
addBusinessDays('2026-03-18T14:00:00+03:00', 2, {
  country: 'SA',
  holidays: saudiHolidays2026,
  timeZone: 'Asia/Riyadh',
}) // 2026-03-26T14:00:00+03:00
```

## Time-zone-safe date arithmetic

Every date helper accepts a `Date` instance, a Unix millisecond `number`, or an ISO 8601 `string` (`'YYYY-MM-DD'` or full date-time), never mutates input `Date` objects, and resolves calendar days in `options.timeZone` (defaulting to the runtime's local time zone):

- **Midnight boundaries**: `'2026-04-09T22:30:00Z'` is Thursday night in `UTC`, so `isWeekend(d, { country: 'SA', timeZone: 'UTC' })` is `false`, whereas in `'Asia/Riyadh'` (`UTC+3`) it is `01:30` Friday morning and returns `true`.
- **DST transitions**: stepping business days steps integer calendar dates in `timeZone` and reconstructs the wall-clock time at the destination date, so spring-forward and fall-back transitions (such as `America/New_York` or `Africa/Cairo`) never shift `00:30` across midnight into the wrong calendar day.
- **Stepping and counting**:
  - `addBusinessDays(date, n, options)` supports positive `n`, negative `n`, and `0` (returning a fresh `Date` for the same instant).
  - `nextBusinessDay(date, options)` and `previousBusinessDay(date, options)` return the first business day strictly after or strictly before `date`.
  - `businessDaysBetween(start, end, options)` counts over the half-open interval `[start, end)` by default (`0` when on the same day, negative when `end < start`) so `businessDaysBetween(d, addBusinessDays(d, n, opts), opts) === n` on any business day `d`. Pass `{ inclusive: true }` to count both endpoints (`[start, end]`) for leave requests.

```ts
import {
  addBusinessDays,
  businessDaysBetween,
  nextBusinessDay,
  previousBusinessDay,
} from 'vue-rtl-kit'

const opts = { country: 'SA', timeZone: 'Asia/Riyadh' } as const

nextBusinessDay('2026-04-09', opts) // Sunday 2026-04-12 (skips Fri 10 & Sat 11)
previousBusinessDay('2026-04-12', opts) // Thursday 2026-04-09
addBusinessDays('2026-04-10', 0, opts) // Friday 2026-04-10 (new Date, unchanged)

// Sun Apr 5 .. Thu Apr 9:
businessDaysBetween('2026-04-05', '2026-04-09', opts) // 4 ([start, end))
businessDaysBetween('2026-04-05', '2026-04-09', { ...opts, inclusive: true }) // 5 ([start, end])
```

Invalid dates (including calendar rollovers like `'2026-02-30'`), non-integer `n`, unknown `timeZone` identifiers, out-of-range `weekend` entries, and reversed holiday ranges throw `RangeError`.

## Delivery-date estimator with `useBusinessDays`

`useBusinessDays(options?)` returns reactive `weekend` and `firstDayOfWeek` computed refs alongside pre-bound helpers that track reactive refs or getters inside Vue templates and `computed()` expressions:

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { useBusinessDays, useDirection, useFormat } from 'vue-rtl-kit'
import type { HolidayInput, WorkweekCountry } from 'vue-rtl-kit'

const { dir } = useDirection()
const fmt = useFormat()

const country = ref<WorkweekCountry>('SA')
const handlingDays = ref(3)
const dispatchDate = ref('2026-03-18')

const holidaysByCountry: Record<WorkweekCountry, HolidayInput[]> = {
  SA: [{ start: '2026-03-19', end: '2026-03-24' }, '2026-09-23'],
  AE: [{ start: '2026-03-20', end: '2026-03-22' }, '2026-12-02'],
  EG: [{ start: '2026-03-20', end: '2026-03-22' }],
  JO: [{ start: '2026-03-20', end: '2026-03-23' }],
  KW: [{ start: '2026-03-20', end: '2026-03-22' }],
  QA: [{ start: '2026-03-20', end: '2026-03-23' }],
  BH: [{ start: '2026-03-20', end: '2026-03-22' }],
  OM: [{ start: '2026-03-20', end: '2026-03-22' }],
  MA: [{ start: '2026-03-20', end: '2026-03-21' }],
}

const zoneByCountry: Record<WorkweekCountry, string> = {
  SA: 'Asia/Riyadh',
  AE: 'Asia/Dubai',
  EG: 'Africa/Cairo',
  JO: 'Asia/Amman',
  KW: 'Asia/Kuwait',
  QA: 'Asia/Qatar',
  BH: 'Asia/Bahrain',
  OM: 'Asia/Muscat',
  MA: 'Africa/Casablanca',
}

const { weekend, firstDayOfWeek, addBusinessDays } = useBusinessDays({
  country,
  holidays: () => holidaysByCountry[country.value],
  timeZone: () => zoneByCountry[country.value],
})

const estimatedDelivery = computed(() => {
  const eta = addBusinessDays(dispatchDate.value, handlingDays.value)
  return fmt.value.formatDate(eta, {
    dateStyle: 'long',
    timeZone: zoneByCountry[country.value],
    isolate: true,
  })
})
</script>

<template>
  <section :dir="dir">
    <label>
      Destination
      <select v-model="country">
        <option value="SA">Saudi Arabia (Sun–Thu)</option>
        <option value="AE">United Arab Emirates (Mon–Fri)</option>
        <option value="EG">Egypt (Sun–Thu)</option>
        <option value="MA">Morocco (Mon–Fri)</option>
      </select>
    </label>

    <p>Weekend days: {{ weekend.join(', ') }} · Week starts on: {{ firstDayOfWeek }}</p>
    <p>Estimated delivery: {{ estimatedDelivery }}</p>
  </section>
</template>
```

See the [Workweek API reference](/api#workweek) for full TypeScript signatures.
