# Prayer times and Qibla

A visitor in London opening a Riyadh mosque’s timetable should see **Riyadh’s day and clock**. Pass the mosque’s coordinates and IANA `timeZone` to `computePrayerTimes`, then use the same zone for display. These are calculated prayer start times, not the mosque’s announced iqama times.

```ts
import { computePrayerTimes, nextPrayer, qiblaBearing, qiblaDistanceKm } from 'vue-rtl-kit'

const mosque = { latitude: 24.7136, longitude: 46.6753, timeZone: 'Asia/Riyadh' }
const now = new Date('2026-06-01T22:30:00Z') // 2 June in Riyadh
const times = computePrayerTimes(now, mosque)
const next = nextPrayer(now, times)
const bearing = qiblaBearing(mosque)
const km = qiblaDistanceKm(mosque)
```

`date` selects the Gregorian day containing that instant in `timeZone`, not the day shown by the device or UTC. The six `Date` values are unrounded instants. Format a valid event with `Intl.DateTimeFormat`; do not add the zone offset yourself. If an event cannot be calculated, its key is still present with an `Invalid Date` (check `Number.isNaN(date.getTime())`).

## Choose the mosque’s calculation rules

| `method` | Fajr: degrees below horizon | Isha: degrees below horizon or time after sunset |
| --- | ---: | --- |
| `mwl` (Muslim World League, default) | 18° | 17° |
| `egyptian` | 19.5° | 17.5° |
| `isna` | 15° | 15° |
| `karachi` | 18° | 18° |
| `ummAlQura` | 18.5° | 90 minutes; 120 with `ramadan: true` |

Only Umm al-Qura uses `ramadan`; the caller chooses it based on local observance. `dhuhrOffsetMinutes` adds a margin to Dhuhr alone (default `0`). For `asr: 'standard'` (default), an object’s afternoon shadow equals its noon shadow plus its height; `'hanafi'` uses twice its height plus the noon shadow.

**Short nights.** `highLatitude: 'none'` (default) leaves twilight unadjusted. `'middleOfTheNight'`, `'oneSeventh'`, and `'angleBased'` cap the twilight interval at a fraction of the night: ½, ⅐, or `angle / 60` respectively. For example, with a 15° angle the limit is one quarter of the night. Fajr uses the interval from the **previous sunset to this sunrise**; Isha uses **this sunset to the next sunrise**. A missing or overlong twilight takes the cap when both endpoints exist. This does not invent a sunrise or sunset during polar day or night. The fixed Umm al-Qura Isha interval is unchanged whenever sunset exists.

## Mosque widget

This Vue component displays all six events, including sunrise. The next-prayer lookup, by contrast, skips sunrise and invalid events. It takes the original timetable from `computePrayerTimes` and selects the first prayer **strictly after** `now`, even across midnight. Tomorrow’s timetable is calculated for the next civil day, not by adding 24 hours (important at DST changes). `next` is `{ name, remainingMinutes }` with minutes rounded up, or `null` if there is no candidate.

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { qiblaBearing, qiblaDistanceKm, usePrayerTimes } from 'vue-rtl-kit'

const mosque = { latitude: 24.7136, longitude: 46.6753, timeZone: 'Asia/Riyadh' }
const ramadan = ref(false)
const { times, next, countdown } = usePrayerTimes(() => ({ ...mosque, method: 'ummAlQura', ramadan: ramadan.value }))
const labels = { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' }
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: mosque.timeZone, timeStyle: 'short' })
const display = (date: Date) => Number.isNaN(date.getTime()) ? '—' : clock.format(date)
const bearing = Math.round(qiblaBearing(mosque))
const km = Math.round(qiblaDistanceKm(mosque))
const ready = ref(false)
onMounted(() => { ready.value = true })
</script>

<template>
  <section>
    <h2>Riyadh mosque · local prayer times</h2>
    <label><input v-model="ramadan" type="checkbox"> Use the Ramadan Isha interval</label>
    <p>Qibla: {{ bearing }}° from true north · {{ km }} km to the Kaaba</p>
    <template v-if="ready">
      <ul><li v-for="(label, key) in labels" :key="key">{{ label }}: {{ display(times[key]) }}</li></ul>
      <p v-if="next && countdown !== null">Next: {{ labels[next.name] }} · {{ countdown }} s remaining</p>
      <p v-else>No upcoming prayer time available.</p>
    </template>
  </section>
</template>
```

`usePrayerTimes` accepts plain options, a reactive object, a ref, or a getter. `times`, `next`, and `countdown` are computed refs; `countdown` counts seconds, not minutes, and is `null` when `next` is `null`. Its timer starts in `onMounted` and stops on unmount; no timer runs during SSR. The example also waits until mount to **display** the clock so a cached server page never shows a stale countdown during hydration.

## Where the numbers come from

- [USNO: Computing Approximate Solar Coordinates](https://aa.usno.navy.mil/faq/sun_approx) gives solar declination `δ` and the equation of time `E`. With east-positive longitude `λ` in degrees and `E` in minutes, solar noon in UTC minutes is `720 − 4λ − E`.
- [PrayTimes: Prayer Times Calculation](https://praytimes.org/docs/calculation) relates altitude `h` to hour angle `H`: `cos H = (sin h − sin φ sin δ) / (cos φ cos δ)`, where `φ` is latitude. Each degree of `H` is four minutes before or after solar noon. Sunrise and Maghrib use `h = −0.833°` at sea level; Fajr and angle-based Isha use the method’s twilight angles. For Asr, `cot h = factor + tan |φ − δ|`.
- Qibla is the **initial great-circle bearing** to the Kaaba (21.4225° N, 39.8262° E), measured clockwise from **true** north, not magnetic north. Distance is the great-circle arc: the central angle in radians times Earth’s mean radius, **6371.0088 km**, not a driving distance.

See the [prayer API reference](/api#prayer) for signatures and option types.
