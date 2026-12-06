# Arabic date phrases

Use `parseArabicDatePhrase` to find the date in a delivery note, message, or booking request written in Modern Standard Arabic, Egyptian Arabic, or Gulf Arabic. `useArabicDatePhrase` adds a reactive preview for a Vue form. This is a parser for supported phrases, not a general-purpose Arabic date interpreter.

## Extract a date from a message {#extract}

```ts
import { parseArabicDatePhrase } from 'vue-rtl-kit'

const result = parseArabicDatePhrase('موعدنا بكرة الساعة ٥ مساءً في المكتب', {
  now: new Date('2025-01-15T10:00:00.000Z'),
  timeZone: 'UTC',
})

if (result.ok) {
  result.date.toISOString() // '2025-01-16T17:00:00.000Z'
  result.precision // 'time'
  result.end // null
  result.matched // 'بكرة الساعة ٥ مساءً'
  result.rest // 'موعدنا في المكتب'
}
```

The first supported phrase at word boundaries wins, in the order it appears in the string. If two matches start at the same place, the longest wins. A day can include a following clock time. `matched` preserves the original spelling and digits; `rest` trims the remaining text on each side and joins the sides with one space if both remain. If nothing matches, the result is `{ ok: false }`.

Pass `now` and an IANA `timeZone` for repeatable results, including across server and client. By default the reference is the current instant in the runtime time zone. `weekStart` defaults to Monday (`1`); set it to `0` for Sunday. `dialects` defaults to `['msa', 'eg', 'gulf']`. Pass a readonly subset to limit dialect-specific vocabulary; shared phrases remain available.

## Supported phrases {#supported-phrases}

All rows use `now = 2025-01-15T10:00:00.000Z` (a Wednesday), `timeZone = UTC`, `weekStart = 1`, and the default dialects. Each row gives the exact input, `precision`, `date.toISOString()`, and `end?.toISOString()` (or `null`). Only the Hijri table additionally sets `hijri: true`.

### Relative days {#relative-days}

Standard Arabic includes `غدا` (tomorrow); Egyptian includes `النهارده` and `امبارح`; Gulf Arabic includes `باكر`, `باجر`, and the `عقب` forms. Both dialects accept `بكرة` and `بكرا` for tomorrow. `البارحة` means yesterday. Matching tolerates common spelling differences such as tashkeel and variants of alef without changing `matched`.

| Input | Precision | Start (ISO) | End (ISO) |
| --- | --- | --- | --- |
| `اليوم` | `day` | `2025-01-15T00:00:00.000Z` | `null` |
| `غدا` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `بعد غد` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `أمس` | `day` | `2025-01-14T00:00:00.000Z` | `null` |
| `البارحة` | `day` | `2025-01-14T00:00:00.000Z` | `null` |
| `أول أمس` | `day` | `2025-01-13T00:00:00.000Z` | `null` |
| `النهارده` | `day` | `2025-01-15T00:00:00.000Z` | `null` |
| `بكرة` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `بعد بكرة` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `امبارح` | `day` | `2025-01-14T00:00:00.000Z` | `null` |
| `أول امبارح` | `day` | `2025-01-13T00:00:00.000Z` | `null` |
| `قبل امبارح` | `day` | `2025-01-13T00:00:00.000Z` | `null` |
| `باكر` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `باجر` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `بكرا` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `بعد باكر` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `بعد باجر` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `عقب باكر` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `عقب باجر` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `قبل أمس` | `day` | `2025-01-13T00:00:00.000Z` | `null` |

### Weekdays {#weekdays}

A bare weekday resolves on or after the reference day. This, next, and last refer to the current, following, and preceding calendar weeks, respectively, not to the first future or past occurrence of that weekday.

| Input | Precision | Start (ISO) | End (ISO) |
| --- | --- | --- | --- |
| `الأحد` | `day` | `2025-01-19T00:00:00.000Z` | `null` |
| `الاثنين` | `day` | `2025-01-20T00:00:00.000Z` | `null` |
| `الثلاثاء` | `day` | `2025-01-21T00:00:00.000Z` | `null` |
| `الأربعاء` | `day` | `2025-01-15T00:00:00.000Z` | `null` |
| `الخميس` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `الجمعة` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `السبت` | `day` | `2025-01-18T00:00:00.000Z` | `null` |
| `هذا الخميس` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `الخميس القادم` | `day` | `2025-01-23T00:00:00.000Z` | `null` |
| `الخميس الماضي` | `day` | `2025-01-09T00:00:00.000Z` | `null` |
| `الخميس الجاي` | `day` | `2025-01-23T00:00:00.000Z` | `null` |
| `الخميس اللي فات` | `day` | `2025-01-09T00:00:00.000Z` | `null` |
| `الخميس الياي` | `day` | `2025-01-23T00:00:00.000Z` | `null` |
| `الخميس اللي طاف` | `day` | `2025-01-09T00:00:00.000Z` | `null` |
| `يوم الخميس` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `الخميس هذا الأسبوع` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `الخميس الحالي` | `day` | `2025-01-16T00:00:00.000Z` | `null` |
| `الخميس المقبل` | `day` | `2025-01-23T00:00:00.000Z` | `null` |
| `الخميس السابق` | `day` | `2025-01-09T00:00:00.000Z` | `null` |

### Calendar offsets and edges {#calendar-offsets}

Offsets count calendar days, weeks, or months in the selected time zone. Month offsets clamp to the last day if the target month is shorter (January 31 plus one month becomes February 28 in 2025). The beginning or end of a week or month is a single day at midnight, not a range. The parser accepts Western, Arabic-Indic, and Persian digits, cardinal words from zero to ninety-nine, and dual forms. Egyptian forms include `تلات` and `اتنين`; Gulf forms include `ثنتين` and the prefix `عقب`.

| Input | Precision | Start (ISO) | End (ISO) |
| --- | --- | --- | --- |
| `خلال ثلاثة أيام` | `day` | `2025-01-18T00:00:00.000Z` | `null` |
| `في ٣ أيام` | `day` | `2025-01-18T00:00:00.000Z` | `null` |
| `بعد أسبوع` | `day` | `2025-01-22T00:00:00.000Z` | `null` |
| `بعد أسبوعين` | `day` | `2025-01-29T00:00:00.000Z` | `null` |
| `بعد أسبوعان` | `day` | `2025-01-29T00:00:00.000Z` | `null` |
| `بعد يومين` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `بعد يومان` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `بعد شهرين` | `day` | `2025-03-15T00:00:00.000Z` | `null` |
| `بعد شهران` | `day` | `2025-03-15T00:00:00.000Z` | `null` |
| `بعد ۲ شهر` | `day` | `2025-03-15T00:00:00.000Z` | `null` |
| `بعد تلات أيام` | `day` | `2025-01-18T00:00:00.000Z` | `null` |
| `بعد ثلاث أيام` | `day` | `2025-01-18T00:00:00.000Z` | `null` |
| `بعد أسبوع واحد` | `day` | `2025-01-22T00:00:00.000Z` | `null` |
| `عقب 3 أيام` | `day` | `2025-01-18T00:00:00.000Z` | `null` |
| `بعد صفر أيام` | `day` | `2025-01-15T00:00:00.000Z` | `null` |
| `بعد اتنين أيام` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `بعد ثنتين أيام` | `day` | `2025-01-17T00:00:00.000Z` | `null` |
| `بعد أحد عشر يومًا` | `day` | `2025-01-26T00:00:00.000Z` | `null` |
| `بعد واحد وعشرين يومًا` | `day` | `2025-02-05T00:00:00.000Z` | `null` |
| `بعد ٣ أسابيع` | `day` | `2025-02-05T00:00:00.000Z` | `null` |
| `بعد ٣ أشهر` | `day` | `2025-04-15T00:00:00.000Z` | `null` |
| `بعد ٣ شهور` | `day` | `2025-04-15T00:00:00.000Z` | `null` |
| `أول الأسبوع` | `day` | `2025-01-13T00:00:00.000Z` | `null` |
| `بداية الأسبوع` | `day` | `2025-01-13T00:00:00.000Z` | `null` |
| `آخر الأسبوع` | `day` | `2025-01-19T00:00:00.000Z` | `null` |
| `نهاية الأسبوع` | `day` | `2025-01-19T00:00:00.000Z` | `null` |
| `أول الشهر` | `day` | `2025-01-01T00:00:00.000Z` | `null` |
| `بداية الشهر` | `day` | `2025-01-01T00:00:00.000Z` | `null` |
| `آخر الشهر` | `day` | `2025-01-31T00:00:00.000Z` | `null` |
| `نهاية الشهر` | `day` | `2025-01-31T00:00:00.000Z` | `null` |

### Time of day {#time-of-day}

Without an hour, a day period is a half-open range in local time: `date` is included and `end` is excluded. Night ends the following morning. With a clock, the period can come before or after the hour and supplies its AM/PM meaning; night hours 1–5 are early morning. The suffixes `ص` and `م` mean AM and PM. Give minutes after a colon, as `ونصف`, `ونص`, or `و نص` (30 minutes), as `وربع` or `و ربع` (15 minutes), or with a number of minutes, such as `و٣٠ دقيقة` or `و ٢٠ دقيقة`. Use `إلا ربع` for a quarter to the stated hour. Without a day phrase, the clock uses the reference day. To use an hour without minutes or a period, prefix it with `الساعة`.

| Input | Precision | Start (ISO) | End (ISO) |
| --- | --- | --- | --- |
| `الصباح` | `range` | `2025-01-15T06:00:00.000Z` | `2025-01-15T12:00:00.000Z` |
| `الظهر` | `range` | `2025-01-15T12:00:00.000Z` | `2025-01-15T15:00:00.000Z` |
| `بعد الظهر` | `range` | `2025-01-15T15:00:00.000Z` | `2025-01-15T18:00:00.000Z` |
| `العصر` | `range` | `2025-01-15T15:00:00.000Z` | `2025-01-15T18:00:00.000Z` |
| `هذا المساء` | `range` | `2025-01-15T18:00:00.000Z` | `2025-01-15T21:00:00.000Z` |
| `الليل` | `range` | `2025-01-15T21:00:00.000Z` | `2025-01-16T06:00:00.000Z` |
| `الساعة ٥ بعد الظهر` | `time` | `2025-01-15T17:00:00.000Z` | `null` |
| `الساعة ٥:٣٠ مساءً` | `time` | `2025-01-15T17:30:00.000Z` | `null` |
| `۵:۰۵ صباحًا` | `time` | `2025-01-15T05:05:00.000Z` | `null` |
| `الساعة الخامسة مساءً` | `time` | `2025-01-15T17:00:00.000Z` | `null` |
| `بكرة الساعة ٥ مساءً` | `time` | `2025-01-16T17:00:00.000Z` | `null` |
| `بكرة الليل` | `range` | `2025-01-16T21:00:00.000Z` | `2025-01-17T06:00:00.000Z` |
| `الصباح الساعة ٥` | `time` | `2025-01-15T05:00:00.000Z` | `null` |
| `٥ ص` | `time` | `2025-01-15T05:00:00.000Z` | `null` |
| `٥ م` | `time` | `2025-01-15T17:00:00.000Z` | `null` |
| `١٧:٤٥` | `time` | `2025-01-15T17:45:00.000Z` | `null` |
| `الساعة ٥` | `time` | `2025-01-15T05:00:00.000Z` | `null` |
| `الساعة الخامسة ونصف` | `time` | `2025-01-15T05:30:00.000Z` | `null` |
| `الساعة الخامسة وربع` | `time` | `2025-01-15T05:15:00.000Z` | `null` |
| `الساعة ٥ و٣٠ دقيقة` | `time` | `2025-01-15T05:30:00.000Z` | `null` |
| `الساعة ٥ و٣٠ دقايق` | `time` | `2025-01-15T05:30:00.000Z` | `null` |
| `الساعة ٩ ونص الصبح` | `time` | `2025-01-15T09:30:00.000Z` | `null` |
| `الساعة ٩ و نص صباحًا` | `time` | `2025-01-15T09:30:00.000Z` | `null` |
| `الساعة ٩ و ربع صباحًا` | `time` | `2025-01-15T09:15:00.000Z` | `null` |
| `الساعة ٩ إلا ربع صباحًا` | `time` | `2025-01-15T08:45:00.000Z` | `null` |
| `الساعة ٩ و ٢٠ دقيقة صباحًا` | `time` | `2025-01-15T09:20:00.000Z` | `null` |
| `عند الساعة ٥` | `time` | `2025-01-15T05:00:00.000Z` | `null` |
| `الساعة ٢ ليلًا` | `time` | `2025-01-15T02:00:00.000Z` | `null` |
| `الصبح` | `range` | `2025-01-15T06:00:00.000Z` | `2025-01-15T12:00:00.000Z` |
| `ظهرًا` | `range` | `2025-01-15T12:00:00.000Z` | `2025-01-15T15:00:00.000Z` |
| `عصرًا` | `range` | `2025-01-15T15:00:00.000Z` | `2025-01-15T18:00:00.000Z` |
| `عصر` | `range` | `2025-01-15T15:00:00.000Z` | `2025-01-15T18:00:00.000Z` |
| `بالليل` | `range` | `2025-01-15T21:00:00.000Z` | `2025-01-16T06:00:00.000Z` |
| `الليلة` | `range` | `2025-01-15T21:00:00.000Z` | `2025-01-16T06:00:00.000Z` |

### Hijri months and dates {#hijri}

Set `hijri: true` to parse month names using the library's [Umm al-Qura helpers](/guide/hijri). A month name alone refers to the full named month in the reference Hijri year, even if it has already passed. You can provide a numeric year after the name and a numeric day before it. A named month without a day is a half-open range ending at midnight on the first day of the following month. With a day, the result is a single date at midnight. The fixture's reference year is 1446 AH.

| Input | Precision | Start (ISO) | End (ISO) |
| --- | --- | --- | --- |
| `محرم` | `range` | `2024-07-07T00:00:00.000Z` | `2024-08-05T00:00:00.000Z` |
| `صفر` | `range` | `2024-08-05T00:00:00.000Z` | `2024-09-04T00:00:00.000Z` |
| `ربيع الأول` | `range` | `2024-09-04T00:00:00.000Z` | `2024-10-04T00:00:00.000Z` |
| `ربيع الآخر` | `range` | `2024-10-04T00:00:00.000Z` | `2024-11-03T00:00:00.000Z` |
| `جمادى الأولى` | `range` | `2024-11-03T00:00:00.000Z` | `2024-12-02T00:00:00.000Z` |
| `جمادى الآخرة` | `range` | `2024-12-02T00:00:00.000Z` | `2025-01-01T00:00:00.000Z` |
| `رجب` | `range` | `2025-01-01T00:00:00.000Z` | `2025-01-31T00:00:00.000Z` |
| `شعبان` | `range` | `2025-01-31T00:00:00.000Z` | `2025-03-01T00:00:00.000Z` |
| `رمضان` | `range` | `2025-03-01T00:00:00.000Z` | `2025-03-30T00:00:00.000Z` |
| `شوال` | `range` | `2025-03-30T00:00:00.000Z` | `2025-04-29T00:00:00.000Z` |
| `ذو القعدة` | `range` | `2025-04-29T00:00:00.000Z` | `2025-05-28T00:00:00.000Z` |
| `ذو الحجة` | `range` | `2025-05-28T00:00:00.000Z` | `2025-06-26T00:00:00.000Z` |
| `ذي الحجة` | `range` | `2025-05-28T00:00:00.000Z` | `2025-06-26T00:00:00.000Z` |
| `ذي القعدة` | `range` | `2025-04-29T00:00:00.000Z` | `2025-05-28T00:00:00.000Z` |
| `ربيع الثاني` | `range` | `2024-10-04T00:00:00.000Z` | `2024-11-03T00:00:00.000Z` |
| `جمادى الثانية` | `range` | `2024-12-02T00:00:00.000Z` | `2025-01-01T00:00:00.000Z` |
| `شهر رمضان` | `range` | `2025-03-01T00:00:00.000Z` | `2025-03-30T00:00:00.000Z` |
| `رمضان ١٤٤٥` | `range` | `2024-03-11T00:00:00.000Z` | `2024-04-10T00:00:00.000Z` |
| `١ رمضان` | `day` | `2025-03-01T00:00:00.000Z` | `null` |
| `١ رمضان ١٤٤٥` | `day` | `2024-03-11T00:00:00.000Z` | `null` |

## Preview a Vue form field {#vue}

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useArabicDatePhrase } from 'vue-rtl-kit'

const text = ref('')
const { result, date, preview } = useArabicDatePhrase(text, {
  timeZone: 'Africa/Cairo',
  locale: 'ar',
})
</script>

<template>
  <div lang="ar" dir="rtl">
    <label for="appointment">موعد الزيارة</label>
    <input id="appointment" v-model="text" aria-describedby="appointment-preview" />
    <p id="appointment-preview" aria-live="polite">
      {{ preview || 'اكتب اليوم أو الوقت' }}
    </p>
    <p v-if="result.ok && result.rest">ملاحظات: {{ result.rest }}</p>
  </div>
</template>
```

Both `text` and the options object can be plain values, refs, or getters. The composable returns computed `result`, `date`, and `preview`. On failure `date` is `null` and `preview` is `''`; the preview locale defaults to `'ar'`. Before saving an appointment, let the user confirm the preview and check `result.end`: for a range, `date` alone is only its start.

See the [API reference](/api#date-phrases) for the options and result shape.
