# المناسبات الإسلامية

يعرض التطبيق الموجّه للمستخدم العربي لافتة لرمضان وتهنئة بالعيد وإشعارًا بإغلاق المتجر يوم عرفة. يحتاج كل ذلك إلى التاريخ الميلادي لمناسبة هجرية، وأغلب التطبيقات تحسبه يدويًا مرة كل سنة. تحوّل [دوال التاريخ الهجري](/ar/guide/hijri) التواريخ، لكنها لا تعرف أيّ التواريخ مناسبة.

تضيف `occasionsInYear` و`occasionOn` و`nextOccasion` و`ramadanInfo` هذه المعرفة: جدول صغير من عشر مناسبات، وكل تاريخ فيه محسوب عبر `toHijri` و`fromHijri` و`hijriMonthLength`. هذه الدوال نقية وخالية من Vue ومن DOM وآمنة مع SSR، ولا ترمي خطأً أبدًا. وتغلّفها `useOccasions` بمراجع محسوبة تتغيّر عند منتصف الليل المحلي.

**التواريخ محسوبة.** مصدرها الافتراضي تقويم أم القرى، وقد تختلف بيوم عن رؤية الهلال المحلية التي تعلنها كل دولة لنفسها قبيل بداية الشهر. استخدم [`offsetDays`](#offset-days) لمتابعة الإعلان، ولا تعامل التاريخ المحسوب على أنه إجازة رسمية.

## جدول المناسبات

`ISLAMIC_OCCASIONS` مصفوفة مجمّدة مرتّبة بحسب التاريخ الهجري. في كل صف شهر هجري ويوم البداية والمدة بالأيام.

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

لا يخرج النطاق عن شهره الهجري. قيمة `days` لرمضان هي `30` وتغطي الشهر كله، وهو 29 يومًا في بعض السنوات و30 يومًا في غيرها.

يصف `kind` تعامل أغلب الدول العربية مع اليوم: إجازة رسمية `holiday`، أو يوم صيام `fasting`، أو مناسبة دينية `religious` ليست إجازة ولا صيامًا. وهو وصف عام؛ فالأيام التي تُعدّ إجازة رسمية ومدتها تختلف من دولة إلى أخرى، والسعودية مثلًا لا تمنح إجازة رسمية في المولد النبوي.

يبدأ اليوم الهجري عند غروب الشمس، فليلة المناسبة هي مساء اليوم السابق للتاريخ المعاد هنا. ليلة القدر مدرجة في 27 رمضان، وهو التاريخ الأكثر شيوعًا؛ وتبدأ ليلتها عند غروب شمس يوم 26.

## مناسبات السنة الميلادية

تعيد `occasionsInYear(gregorianYear, options?)` كل مناسبة يقع يوم واحد منها على الأقل في السنة، مرتّبة بحسب `start`.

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

كل عنصر على الشكل `{ id, start, end, hijriYear, names }`. القيمتان `start` و`end` كائنا `Date` عند **الظهر المحلي**، و`end` هو اليوم الأخير نفسه، فتتساوى القيمتان في مناسبة اليوم الواحد. اختير الظهر لأن تغيير التوقيت الصيفي قد يحذف منتصف الليل: في بيروت بدأ أول أيام عيد الفطر 2025 عند الساعة 01:00. والتاريخ عند الظهر يحتفظ بيومه في كل منطقة زمنية.

مرّر `ids` للإبقاء على بعض المناسبات فقط. تُهمل المعرّفات غير المعروفة، والمصفوفة الفارغة تعطي `[]`. لا يحمل العنصر الحقل `kind`؛ صفِّ الجدول للحصول على معرّفات نوع واحد.

```ts
const holidays = ISLAMIC_OCCASIONS.filter(row => row.kind === 'holiday').map(row => row.id)
occasionsInYear(2025, { ids: holidays }).map(item => item.names.en) // → ['Eid al-Fitr', 'Day of Arafat', 'Eid al-Adha', 'Islamic New Year', 'Mawlid']
```

السنة الهجرية أقصر من الميلادية بنحو أحد عشر يومًا، فتتقاطع السنة الميلادية مع سنتين هجريتين أو ثلاث. ويشمل البحث هذه السنوات كلها:

```ts
// 2030 holds two Ramadans. The second one ends in January 2031 and is listed whole in both years.
occasionsInYear(2030, { ids: ['ramadan'] }).map(item => item.start.toDateString()) // → ['Sat Jan 05 2030', 'Thu Dec 26 2030']
occasionsInYear(2031, { ids: ['ramadan'] })[0].start.toDateString() // → 'Thu Dec 26 2030'

// 2008 holds two Hijri new years, in January and in December.
occasionsInYear(2008, { ids: ['hijri-new-year'] }).map(item => item.hijriYear) // → [1429, 1430]
```

## رؤية الهلال والخيار offsetDays {#offset-days}

في عام 2025 كان عيد الفطر في السعودية يوم 30 مارس، وهو تاريخ أم القرى، وكان في مصر يوم 31 مارس. وكلا التاريخين صحيح في بلده. ولا يستطيع أي حساب أن يعرف الإعلان مسبقًا.

يحرّك `offsetDays` كل تاريخ بأيام كاملة: `1` إذا أُعلن الشهر متأخرًا يومًا عن الحساب، و`-1` إذا أُعلن متقدمًا يومًا. تُقرَّب القيمة إلى عدد صحيح وتُحصر بين `-2` و`2`، والقيمة الافتراضية `0`.

```ts
occasionsInYear(2025, { ids: ['eid-al-fitr'] })[0].start.toDateString() // → 'Sun Mar 30 2025'
occasionsInYear(2025, { ids: ['eid-al-fitr'], offsetDays: 1 })[0].start.toDateString() // → 'Mon Mar 31 2025'
occasionsInYear(2025, { ids: ['eid-al-fitr'], offsetDays: 7 })[0].start.toDateString() // → 'Tue Apr 01 2025'
```

يحرّك الخيار التقويم كله؛ فهو لا يطيل شهرًا ولا يقصّره. وتُعلن الرؤية لكل شهر على حدة، فالقيمة التي صحّت لرمضان قد لا تصحّ لشوال. احفظ القيمة في إعدادات تطبيقك وغيّرها عندما يخالف الإعلان الحساب.

يختار `calendar` أحد التقاويم `'islamic-umalqura'` (الافتراضي) أو `'islamic-civil'` أو `'islamic-tbla'`. وأي قيمة أخرى تعود إلى التقويم الافتراضي بدل رمي خطأ.

```ts
occasionsInYear(2025, { ids: ['eid-al-fitr'], calendar: 'islamic-civil' })[0].start.toDateString() // → 'Mon Mar 31 2025'
occasionsInYear(2025, { ids: ['eid-al-fitr'], calendar: 'gregory' })[0].start.toDateString() // → 'Sun Mar 30 2025'
```

## مناسبات يوم معيّن

تعيد `occasionOn(date, options?)` المناسبات التي تشمل اليوم، بترتيب الجدول. وتقرأ اليوم المحلي من كائن `Date` أو طابع زمني أو سلسلة ISO.

```ts
import { occasionOn } from 'vue-rtl-kit'

occasionOn(new Date(2025, 2, 27)).map(item => item.names.ar) // → ['رمضان', 'ليلة القدر']
occasionOn(new Date(2025, 2, 31)).map(item => item.id) // → ['eid-al-fitr']
occasionOn(new Date(2025, 2, 31), { offsetDays: 1 })[0].start.toDateString() // → 'Mon Mar 31 2025'
occasionOn(new Date(2025, 7, 15)) // → []
```

## المناسبة التالية

تعيد `nextOccasion(date, options?)` الكائن `{ occasion, daysUntil }` لأقرب مناسبة **تبدأ** في اليوم نفسه أو بعده، أو `null` إذا لم توجد. ويعدّ `daysUntil` الأيام الكاملة حتى `occasion.start`.

```ts
import { nextOccasion } from 'vue-rtl-kit'

const next = nextOccasion(new Date(2025, 2, 20))
next?.occasion.names.en // → 'Laylat al-Qadr'
next?.daysUntil // → 7

nextOccasion(new Date(2025, 2, 20), { ids: ['eid-al-fitr', 'eid-al-adha'] })?.daysUntil // → 10
```

المناسبة التي بدأت قبل اليوم وما زالت جارية ليست هي التالية. في 20 مارس 2025 كان رمضان جاريًا، فالنتيجة ليلة القدر؛ واقرأ المناسبات الجارية من `occasionOn`.

المناسبة التي تبدأ في اليوم نفسه تُحتسب، وقيمة `daysUntil` لها `0`. اضبط `includeToday: false` لتخطّيها:

```ts
// 30 March 2025 is the first day of Eid al-Fitr.
nextOccasion(new Date(2025, 2, 30))?.occasion.id // → 'eid-al-fitr'
nextOccasion(new Date(2025, 2, 30))?.daysUntil // → 0
nextOccasion(new Date(2025, 2, 30), { includeToday: false })?.occasion.id // → 'arafat'
nextOccasion(new Date(2025, 2, 30), { includeToday: false })?.daysUntil // → 67
```

## رمضان وعيد الفطر

تجيب `ramadanInfo(date, options?)` عن الأسئلة التي تطرحها لافتة الصيام. تقبل `calendar` و`offsetDays`، ولا تستخدم `ids`.

```ts
import { ramadanInfo } from 'vue-rtl-kit'

ramadanInfo(new Date(2025, 2, 1)) // → { isRamadan: true, day: 1, daysLeft: 28, isLastTen: false, isEidWindow: false }
ramadanInfo(new Date(2025, 2, 21)) // → { isRamadan: true, day: 21, daysLeft: 8, isLastTen: true, isEidWindow: false }
ramadanInfo(new Date(2025, 2, 30)) // → { isRamadan: false, day: null, daysLeft: null, isLastTen: false, isEidWindow: true }
ramadanInfo(new Date(2025, 2, 30), { offsetDays: 1 })?.day // → 29
```

| الحقل | المعنى |
| --- | --- |
| `isRamadan` | اليوم من رمضان. |
| `day` | يوم رمضان، من `1` إلى `30`؛ و`null` خارج رمضان. |
| `daysLeft` | أيام رمضان بعد هذا اليوم، محسوبة من طول الشهر الفعلي: `0` في اليوم الأخير، و`null` خارج رمضان. |
| `isLastTen` | `true` من 21 رمضان إلى نهاية الشهر. وهي تسعة أيام في الشهر ذي 29 يومًا. |
| `isEidWindow` | `true` في أيام عيد الفطر الثلاثة، من 1 إلى 3 شوال. |

## لافتة حيّة مع useOccasions

تعيد `useOccasions(date, options?)` ثلاثة مراجع محسوبة: `today` (نتيجة `occasionOn`) و`next` (نتيجة `nextOccasion`) و`ramadan` (نتيجة `ramadanInfo`). القيمة `date` مرجع أو دالة جالبة، و`options` قيمة أو مرجع أو دالة جالبة تحمل `calendar` و`offsetDays` و`ids` و`includeToday`.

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

الدالة الجالبة مثل `() => new Date()` ليست تفاعلية بذاتها. تضبط الدالة التركيبية مؤقّتًا لمنتصف الليل المحلي التالي، وتقرأ الدالة الجالبة من جديد عند انطلاقه، ثم تضبط المؤقّت التالي، فتعرض الصفحة المتروكة مفتوحة طوال الليل اليوم الجديد. واترك `date` لمتابعة ساعة الجهاز.

- لا يبدأ المؤقّت إلا في المتصفح، داخل `setup()` في مكوّن أو داخل نطاق تأثيرات آخر (`effectScope`)، ويُلغى عند التخلص من ذلك النطاق. وإذا استُدعيت الدالة خارج أي نطاق فلن تبدأ مؤقّتًا.
- لا يُنشأ أي مؤقّت على الخادم. وقد تختلف ساعة الخادم ومنطقته الزمنية عن ساعة الزائر ومنطقته، فمرّر تاريخ الطلب على الخادم، أو اعرض اللافتة في المتصفح فقط، لتجنّب اختلاف الترطيب قرب منتصف الليل.
- التاريخ `null` أو `undefined` أو غير الصالح يعطي `[]` و`null` و`null`.

لصياغة عدد مثل «بعد 7 أيام» صياغة صحيحة بالعربية، راجع [صيغ الجمع](/ar/guide/plural).

## المدخلات غير الصالحة والحدود

لا ترمي أي دالة في هذه الوحدة خطأً.

| المدخل | النتيجة |
| --- | --- |
| سنة ليست عددًا صحيحًا | تعيد `occasionsInYear` القيمة `[]` |
| تاريخ غير صالح أو `null` أو `undefined` | تعيد `occasionOn` القيمة `[]`، وتعيد `nextOccasion` و`ramadanInfo` القيمة `null` |
| تاريخ أو سنة لا يمثّلها التقويم | `[]` أو `null` |
| قيمة `calendar` غير مدعومة | العودة إلى `'islamic-umalqura'` |
| قيمة `offsetDays` خارج `-2` إلى `2` أو ليست رقمًا | تُحصر القيمة؛ وما ليس رقمًا يعني `0` |

```ts
occasionsInYear(2025.5) // → []
occasionsInYear(2175) // → []
occasionOn('not a date') // → []
nextOccasion('not a date') // → null
ramadanInfo(null) // → null
```

يغطي التقويم الافتراضي `islamic-umalqura` السنوات **1300 إلى 1600 هـ**، أي من نوفمبر 1882 إلى نوفمبر 2174. والسنة الأولى من هذا النطاق مغطّاة جزئيًا فقط: تعيد `occasionsInYear(1882)` رأس السنة الهجرية وعاشوراء لعام 1300 هـ من دون رمضان. أما التقويمان الجدوليان `islamic-civil` و`islamic-tbla` فلا حدّ لهما من هذا النوع.

تُحسب السنة الهجرية مرة واحدة وتُحفظ للاستدعاء التالي، فاستدعاء هذه الدوال عند كل عرض قليل الكلفة.

لا تقرأ [دوال أيام العمل](/ar/guide/workweek) هذا الجدول. لإغلاق المتجر في العيد، طابق التواريخ مع الإعلان الرسمي ومرّرها في `options.holidays`.

راجع [مرجع واجهات المناسبات الإسلامية](/ar/api#occasions) للاطلاع على التواقيع والأنواع كاملة.
