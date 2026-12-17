# Islamic occasions

An app for Arab users shows a Ramadan banner, an Eid greeting, a notice that the shop is closed on the Day of Arafat. Each of those needs a Gregorian date for a Hijri occasion, and most apps work it out by hand once a year. The [Hijri helpers](/guide/hijri) convert dates but do not know which dates matter.

`occasionsInYear`, `occasionOn`, `nextOccasion`, and `ramadanInfo` add that knowledge: one small table of ten occasions, with every date computed through `toHijri`, `fromHijri`, and `hijriMonthLength`. They are pure, Vue-free, DOM-free, and SSR-safe, and they never throw. `useOccasions` wraps them in computed refs that change at local midnight.

**The dates are calculated.** They come from the Umm al-Qura calendar by default and can differ by a day from the local moon sighting, which each country announces for itself shortly before the month starts. Use [`offsetDays`](#offset-days) to follow an announcement, and do not treat a calculated date as an official holiday.

## The occasions table

`ISLAMIC_OCCASIONS` is a frozen array in Hijri date order. Each row has a Hijri month, a first day, and a length in days.

| `id` | `hijriMonth` | `hijriDay` | `days` | `nameAr` | `nameEn` | `kind` |
| --- | --- | --- | --- | --- | --- | --- |
| `hijri-new-year` | 1 | 1 | 1 | رأس السنة الهجرية | Islamic New Year | `holiday` |
| `ashura` | 1 | 10 | 1 | عاشوراء | Ashura | `fasting` |
| `mawlid` | 3 | 12 | 1 | المولد النبوي | Mawlid | `holiday` |
| `isra-miraj` | 7 | 27 | 1 | الإسراء والمعراج | Isra and Miraj | `religious` |
| `mid-shaaban` | 8 | 15 | 1 | ليلة النصف من شعبان | Mid-Shaaban | `religious` |
| `ramadan` | 9 | 1 | 30 | رمضان | Ramadan | `fasting` |
| `laylat-al-qadr` | 9 | 27 | 1 | ليلة القدر | Laylat al-Qadr | `religious` |
| `eid-al-fitr` | 10 | 1 | 3 | عيد الفطر | Eid al-Fitr | `holiday` |
| `arafat` | 12 | 9 | 1 | يوم عرفة | Day of Arafat | `holiday` |
| `eid-al-adha` | 12 | 10 | 4 | عيد الأضحى | Eid al-Adha | `holiday` |

```ts
import { ISLAMIC_OCCASIONS } from 'vue-rtl-kit'

ISLAMIC_OCCASIONS.length // → 10
ISLAMIC_OCCASIONS.filter(row => row.kind === 'fasting').map(row => row.id) // → ['ashura', 'ramadan']
ISLAMIC_OCCASIONS.find(row => row.id === 'eid-al-adha')?.days // → 4
```

A range never leaves its Hijri month. Ramadan has `days: 30` and covers the whole month, which is 29 days in some years and 30 in others.

`kind` says how most Arab countries treat the day: a public `holiday`, a `fasting` day, or a `religious` observance with neither. It is a general label. Which days are legal holidays, and for how long, differs by country; Saudi Arabia, for example, has no public holiday for the Mawlid.

A Hijri day begins at sunset, so the night of an occasion is the evening before the date returned here. Laylat al-Qadr is listed on 27 Ramadan, the date most widely observed; its night begins at sunset on the 26th.

## Occasions in a Gregorian year

`occasionsInYear(gregorianYear, options?)` returns every occasion that has at least one day in the year, sorted by `start`.

```ts
import { occasionsInYear } from 'vue-rtl-kit'

const list = occasionsInYear(2025)
list.length // → 10
list.map(item => item.id).slice(0, 4) // → ['isra-miraj', 'mid-shaaban', 'ramadan', 'laylat-al-qadr']

const ramadan = list[2]
ramadan.names // → { ar: 'رمضان', en: 'Ramadan' }
ramadan.hijriYear // → 1446
ramadan.start.toDateString() // → 'Sat Mar 01 2025'
ramadan.end.toDateString() // → 'Sat Mar 29 2025'
ramadan.start.getHours() // → 12
```

Each item is `{ id, start, end, hijriYear, names }`. `start` and `end` are `Date`s at **local noon**, and `end` is the last day itself, so a one-day occasion has equal `start` and `end`. Noon is used because a DST change can remove midnight: in Beirut the first day of Eid al-Fitr 2025 began at 01:00. A date at noon keeps its calendar day in every time zone.

Pass `ids` to keep only some occasions. Unknown ids are ignored and an empty array gives `[]`. The item has no `kind`; filter the table to get the ids of one kind.

```ts
const holidays = ISLAMIC_OCCASIONS.filter(row => row.kind === 'holiday').map(row => row.id)
occasionsInYear(2025, { ids: holidays }).map(item => item.names.en) // → ['Eid al-Fitr', 'Day of Arafat', 'Eid al-Adha', 'Islamic New Year', 'Mawlid']
```

A Hijri year is about eleven days shorter than a Gregorian year, so a Gregorian year overlaps two or three Hijri years. All of them are searched:

```ts
// 2030 holds two Ramadans. The second one ends in January 2031 and is listed whole in both years.
occasionsInYear(2030, { ids: ['ramadan'] }).map(item => item.start.toDateString()) // → ['Sat Jan 05 2030', 'Thu Dec 26 2030']
occasionsInYear(2031, { ids: ['ramadan'] })[0].start.toDateString() // → 'Thu Dec 26 2030'

// 2008 holds two Hijri new years, in January and in December.
occasionsInYear(2008, { ids: ['hijri-new-year'] }).map(item => item.hijriYear) // → [1429, 1430]
```

## Moon sighting and offsetDays {#offset-days}

In 2025 Saudi Arabia observed Eid al-Fitr on 30 March, the Umm al-Qura date, and Egypt observed it on 31 March. Both were right for their country. No calculation can know an announcement in advance.

`offsetDays` moves every date by whole days: `1` when the month was announced a day later than calculated, `-1` when a day earlier. It is rounded and clamped to `-2` through `2`, and the default is `0`.

```ts
occasionsInYear(2025, { ids: ['eid-al-fitr'] })[0].start.toDateString() // → 'Sun Mar 30 2025'
occasionsInYear(2025, { ids: ['eid-al-fitr'], offsetDays: 1 })[0].start.toDateString() // → 'Mon Mar 31 2025'
occasionsInYear(2025, { ids: ['eid-al-fitr'], offsetDays: 7 })[0].start.toDateString() // → 'Tue Apr 01 2025'
```

The offset moves the calendar as a whole; it does not make a month longer or shorter. Sightings are announced one month at a time, so an offset that was right for Ramadan can be wrong for Shawwal. Keep the value in your own configuration and change it when an announcement differs from the calculation.

`calendar` selects `'islamic-umalqura'` (the default), `'islamic-civil'`, or `'islamic-tbla'`. Any other value falls back to the default instead of throwing.

```ts
occasionsInYear(2025, { ids: ['eid-al-fitr'], calendar: 'islamic-civil' })[0].start.toDateString() // → 'Mon Mar 31 2025'
occasionsInYear(2025, { ids: ['eid-al-fitr'], calendar: 'gregory' })[0].start.toDateString() // → 'Sun Mar 30 2025'
```

## What is on a day

`occasionOn(date, options?)` lists the occasions that cover a day, in table order. It reads the local calendar day of a `Date`, a timestamp, or an ISO string.

```ts
import { occasionOn } from 'vue-rtl-kit'

occasionOn(new Date(2025, 2, 27)).map(item => item.names.ar) // → ['رمضان', 'ليلة القدر']
occasionOn(new Date(2025, 2, 31)).map(item => item.id) // → ['eid-al-fitr']
occasionOn(new Date(2025, 2, 31), { offsetDays: 1 })[0].start.toDateString() // → 'Mon Mar 31 2025'
occasionOn(new Date(2025, 7, 15)) // → []
```

## The next occasion

`nextOccasion(date, options?)` returns `{ occasion, daysUntil }` for the next occasion to **start** on or after the day, or `null` when there is none. `daysUntil` counts whole days to `occasion.start`.

```ts
import { nextOccasion } from 'vue-rtl-kit'

const next = nextOccasion(new Date(2025, 2, 20))
next?.occasion.names.en // → 'Laylat al-Qadr'
next?.daysUntil // → 7

nextOccasion(new Date(2025, 2, 20), { ids: ['eid-al-fitr', 'eid-al-adha'] })?.daysUntil // → 10
```

An occasion that started earlier and is still running is not the next one. On 20 March 2025 Ramadan is under way, so the result is Laylat al-Qadr; read the running occasions from `occasionOn`.

An occasion that starts on the day itself counts, with `daysUntil: 0`. Set `includeToday: false` to skip it:

```ts
// 30 March 2025 is the first day of Eid al-Fitr.
nextOccasion(new Date(2025, 2, 30))?.occasion.id // → 'eid-al-fitr'
nextOccasion(new Date(2025, 2, 30))?.daysUntil // → 0
nextOccasion(new Date(2025, 2, 30), { includeToday: false })?.occasion.id // → 'arafat'
nextOccasion(new Date(2025, 2, 30), { includeToday: false })?.daysUntil // → 67
```

## Ramadan and Eid al-Fitr

`ramadanInfo(date, options?)` answers the questions a fasting banner asks. It takes `calendar` and `offsetDays`; `ids` is not used.

```ts
import { ramadanInfo } from 'vue-rtl-kit'

ramadanInfo(new Date(2025, 2, 1)) // → { isRamadan: true, day: 1, daysLeft: 28, isLastTen: false, isEidWindow: false }
ramadanInfo(new Date(2025, 2, 21)) // → { isRamadan: true, day: 21, daysLeft: 8, isLastTen: true, isEidWindow: false }
ramadanInfo(new Date(2025, 2, 30)) // → { isRamadan: false, day: null, daysLeft: null, isLastTen: false, isEidWindow: true }
ramadanInfo(new Date(2025, 2, 30), { offsetDays: 1 })?.day // → 29
```

| Field | Meaning |
| --- | --- |
| `isRamadan` | The day is in Ramadan. |
| `day` | Day of Ramadan, `1` through `30`; `null` outside Ramadan. |
| `daysLeft` | Days of Ramadan after this one, read from the real month length: `0` on the last day, `null` outside Ramadan. |
| `isLastTen` | `true` from 21 Ramadan to the end of the month. In a 29-day month that is nine days. |
| `isEidWindow` | `true` on the three days of Eid al-Fitr, 1 to 3 Shawwal. |

## A live banner with useOccasions

`useOccasions(date, options?)` returns three computed refs: `today` (`occasionOn`), `next` (`nextOccasion`), and `ramadan` (`ramadanInfo`). `date` is a ref or a getter, and `options` may be a value, ref, or getter with `calendar`, `offsetDays`, `ids`, and `includeToday`.

```vue
<script setup lang="ts">
import { useOccasions } from 'vue-rtl-kit'

const { today, next, ramadan } = useOccasions(() => new Date(), { offsetDays: 0 })
</script>

<template>
  <p v-if="ramadan?.isEidWindow">عيد مبارك</p>
  <p v-else-if="ramadan?.isRamadan">رمضان كريم: {{ ramadan.day }}</p>
  <ul>
    <li v-for="item in today" :key="item.id">{{ item.names.ar }}</li>
  </ul>
  <p v-if="next">{{ next.occasion.names.ar }}: {{ next.daysUntil }}</p>
</template>
```

A getter such as `() => new Date()` is not reactive on its own. The composable sets a timer for the next local midnight, reads the getter again when it fires, and sets the next timer, so a page left open overnight shows the new day. Leave `date` out to follow the device clock.

- The timer starts only in a browser, inside a component's `setup()` or another effect scope (`effectScope`), and is cleared when that scope is disposed. Called outside any scope, the composable starts no timer.
- On the server no timer is created. The server's clock and time zone can differ from the visitor's, so pass the request's date on the server, or render the banner on the client only, to avoid a hydration mismatch around midnight.
- A `null`, `undefined`, or invalid date gives `[]`, `null`, and `null`.

To word a count such as "in 7 days" correctly in Arabic, see [plural counts](/guide/plural).

## Invalid input and limits

No function in this module throws.

| Input | Result |
| --- | --- |
| A year that is not an integer | `occasionsInYear` returns `[]` |
| An invalid date, `null`, or `undefined` | `occasionOn` returns `[]`; `nextOccasion` and `ramadanInfo` return `null` |
| A date or year the calendar cannot represent | `[]` or `null` |
| An unsupported `calendar` | Falls back to `'islamic-umalqura'` |
| `offsetDays` outside `-2` to `2`, or not a number | Clamped; not a number means `0` |

```ts
occasionsInYear(2025.5) // → []
occasionsInYear(2175) // → []
occasionOn('not a date') // → []
nextOccasion('not a date') // → null
ramadanInfo(null) // → null
```

The default `islamic-umalqura` calendar covers **1300 to 1600 AH**, which is November 1882 to November 2174. The first year of that range is covered only in part: `occasionsInYear(1882)` returns the Hijri new year and Ashura of 1300 AH and no Ramadan. The tabular `islamic-civil` and `islamic-tbla` calendars have no such limit.

A Hijri year is computed once and kept for the next call, so calling these helpers on every render is cheap.

The [business-day helpers](/guide/workweek) do not read this table. To close on an Eid, confirm the dates against the official announcement and pass them in `options.holidays`.

See the [Islamic occasions API reference](/api#occasions) for the full signatures and types.
