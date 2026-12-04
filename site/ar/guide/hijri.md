# التواريخ الهجرية

كثيرًا ما تعرض التطبيقات العربية تاريخين متجاورين: التاريخ الميلادي الذي يقرأه العالم، والتاريخ الهجري الذي يتوقعه عقد سعودي أو إيصال مصري أو حجز فندقي خليجي. لا تحمل `vue-rtl-kit` جدول أشهر هجرية مكتوبًا بخط اليد؛ بل تسأل `toHijri` و`fromHijri` و`hijriMonthLength` و`formatHijri` محرّك التشغيل نفسه عبر `Intl.DateTimeFormat`، فيبقى تقويم أم القرى والتقويم المدني والتقويم الفلكي بدقة بيانات ICU التي يأتي بها JavaScript أصلًا.

دوال التحويل الثلاث نقية وخالية من Vue ومن DOM وآمنة مع SSR، وتغلّفها `useHijriDate` بمرجعين محسوبين يتبعان التاريخ واللغة النشطة وخيارات التقويم.

## التقاويم ونطاق الدعم

- `islamic-umalqura` هو التقويم الافتراضي، وهو التقويم الذي تعتمده السعودية للتواريخ الرسمية بما فيها رمضان وذو الحجة.
- `islamic-civil` هو التقويم المدني الجدولي بدورة كبس ثابتة، وقد يختلف عن أم القرى بيوم أو يومين عند حدود الأشهر؛ استخدمه فقط عندما يطلبه المصدر صراحةً.
- `islamic-tbla` هو التقويم الجدولي ذو الحقبة الفلكية، وهو صيغة أخرى تختلف على مستوى اليوم.

تقرأ `toHijri` **اليوم التقويمي المحلي** تمامًا مثل `formatDate`، وتعيد `null` للتاريخ غير الصالح أو للتاريخ السابق للسنة 1 هـ. ويقتصر التقويم الافتراضي `islamic-umalqura` على **السنوات 1300 إلى 1600 هـ**، وهي نطاق بيانات ICU المنسّقة. وخارج هذا النطاق تعيد `toHijri` القيمة `null` وتعيد `formatHijri` سلسلة فارغة `''` بدل عرض تقدير ICU الحسابي، بينما ترمي `fromHijri` و`hijriMonthLength` استثناء `RangeError` يسمّي النطاق المدعوم. أما التقويمان الجدوليان `islamic-civil` و`islamic-tbla` فلا حدّ بيانات لهما، ويعملان من السنة 1 هـ حتى حد `Date` في ECMAScript.

وتعيد `fromHijri` كائن `Date` عند **منتصف الليل المحلي**، وتبحث في نطاق `Date` الممثّل بحثًا ثنائيًا محدودًا فوق ناتج `Intl`: ثمانية وعشرون استدعاء `formatToParts` على الأكثر، ومن دون جدول أشهر مكتوب. وترمي السنوات التي يقع أول يومها خارج نطاق `Date` استثناء `RangeError`. وفي المنطقة الزمنية التي تتخطى منتصف الليل عند تغيير التوقيت الصيفي لا يوجد منتصف ليل محلي أصلًا، فيعيد JavaScript أول لحظة ممثّلة بعد التغيير.

## من الميلادي إلى الهجري

```ts
import { toHijri } from 'vue-rtl-kit'

toHijri(new Date(2024, 2, 11))
// { year: 1445, month: 9, day: 1, monthName: 'Ramadan', weekday: 'Monday' }

toHijri(new Date(2024, 6, 7), { calendar: 'islamic-civil' })
// { year: 1445, month: 12, day: 30, monthName: 'Dhuʻl-Hijjah', weekday: 'Sunday' }

toHijri('not a date')
// null
```

يعيد الحقلان `monthName` و`weekday` اسمين إنجليزيين ليبقى الناتج ثابتًا، واستخدم `formatHijri` للحصول على لغة المستخدم.

## من الهجري إلى الميلادي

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

قد يقع التاريخ نفسه في التقويم المدني الجدولي بعد يوم واحد:

```ts
fromHijri(1446, 1, 1, { calendar: 'islamic-civil' }) // 8 July 2024
```

## أطوال الأشهر

```ts
import { hijriMonthLength } from 'vue-rtl-kit'

hijriMonthLength(1445, 9) // 30 (Ramadan 1445)
hijriMonthLength(1445, 8) // 29 (Sha'ban 1445)
hijriMonthLength(1446, 10) // 30 (Shawwal 1446)
hijriMonthLength(1446, 10, { calendar: 'islamic-civil' }) // 29
```

يكون الشهر الهجري 29 أو 30 يومًا بحسب التقويم والسنة. لا تحسبه بقاعدة ثابتة من ثلاثين يومًا؛ اقرأه من `hijriMonthLength` أو دع `fromHijri` يرمي الخطأ المناسب.

## تنسيق التاريخ الهجري

تستخدم `formatHijri` نمط `dateStyle` في `Intl`، فيأتي اسم الشهر وترتيبه والفاصلة ولاحقة الحقبة من اللغة نفسها. وتطابق الأنماط `short` و`medium` و`long` (الافتراضي) و`full` الأنماط المألوفة في `Intl`:

| النمط | العربية (`ar`) | الإنجليزية (`en`) |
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

مرّر `numberingSystem: 'latn'` للأرقام الغربية أو `'arab'` للأرقام العربية الهندية. وتبقى لاحقة الحقبة (`هـ` أو `AH`) حاضرة دائمًا لأن التقويم ليس ميلاديًا. ويعيد التاريخ غير الصالح، أو تاريخ أم القرى خارج النطاق 1300–1600 هـ، سلسلة فارغة `''`.

## التاريخان المتجاوران تفاعليًا مع useHijriDate

تقرأ `useHijriDate(date, options)` اللغة من أقرب `<RtlProvider>` أو من مخزن `createRtl()` على مستوى التطبيق، تمامًا مثل `useFormat()`. وتأخذ أيضًا نظام الأرقام المهيّأ في `createRtl()` (قيمة واحدة أو خريطة لكل لغة) كافتراضي، ويفوز الخيار الصريح `numberingSystem` عند تمريره. ويقبل التاريخ وكل خيار قيمةً أو مرجعًا أو دالة جالبة. وتعيد المرجعين المحسوبين `parts` و`formatted`؛ أما التاريخ الفارغ أو غير الصالح أو الخارج عن النطاق فيعطي أجزاء `null` وسلسلة `''` بدلًا من أن يرمي استثناءً.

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

يُقرأ الترميز نفسه في الواجهة العربية `١١ مارس ٢٠٢٤ · ١ رمضان ١٤٤٥ هـ`، ويحوّل `setLocale('en')` الشطرين معًا إلى `March 11, 2024 · Ramadan 1, 1445 AH`. ولا تضيف الدالة التركيبية مؤقّتًا ولا تمس DOM، فيعرض الخادم والمتصفح النص نفسه.

راجع [مرجع واجهات الهجري](/ar/api#hijri) للاطلاع على التواقيع والأنواع كاملة.
