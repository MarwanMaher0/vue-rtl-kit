# مواقيت الصلاة والقبلة

إذا فتح زائر في لندن جدول مسجد في الرياض، فينبغي أن يرى **تاريخ الرياض وتوقيتها**. مرّر إحداثيات المسجد ومنطقته الزمنية `timeZone` بصيغة IANA إلى `computePrayerTimes`، واستخدم المنطقة نفسها عند عرض المواقيت. الناتج هو وقت دخول كل صلاة بالحساب الفلكي، لا موعد الإقامة الذي يعلنه المسجد.

```ts
import { computePrayerTimes, nextPrayer, qiblaBearing, qiblaDistanceKm } from 'vue-rtl-kit'

const mosque = { latitude: 24.7136, longitude: 46.6753, timeZone: 'Asia/Riyadh' }
const now = new Date('2026-06-01T22:30:00Z') // 2 June in Riyadh
const times = computePrayerTimes(now, mosque)
const next = nextPrayer(now, times)
const bearing = qiblaBearing(mosque)
const km = qiblaDistanceKm(mosque)
```

تحدّد اللحظة `date` اليوم الميلادي الذي تقع فيه بحسب `timeZone`، لا بحسب توقيت الجهاز أو التوقيت العالمي. كل قيمة من القيم الست كائن `Date` يمثّل لحظة غير مقرّبة إلى الدقيقة. اعرض المواقيت الصالحة باستخدام `Intl.DateTimeFormat` دون إضافة فرق التوقيت يدويًا. إذا تعذّر حساب أحد المواقيت، يبقى مفتاحه موجودًا وتكون قيمته `Invalid Date`؛ يمكنك اكتشافه عبر `Number.isNaN(date.getTime())`.

## اختيار طريقة الحساب المعتمدة في المسجد

| طريقة الحساب `method` | زاوية الفجر تحت الأفق | زاوية العشاء تحت الأفق أو مدته بعد الغروب |
| --- | ---: | --- |
| `mwl` (رابطة العالم الإسلامي، وهي الافتراضية) | ١٨° | ١٧° |
| `egyptian` (الهيئة المصرية العامة للمساحة) | ١٩٫٥° | ١٧٫٥° |
| `isna` (الجمعية الإسلامية لأمريكا الشمالية) | ١٥° | ١٥° |
| `karachi` (جامعة العلوم الإسلامية بكراتشي) | ١٨° | ١٨° |
| `ummAlQura` (أم القرى) | ١٨٫٥° | ٩٠ دقيقة، أو ١٢٠ دقيقة عند ضبط `ramadan: true` |

لا يؤثّر خيار `ramadan` إلا في طريقة أم القرى؛ يضبطه التطبيق وفق ثبوت الشهر محليًا. يضيف `dhuhrOffsetMinutes` عددًا من الدقائق إلى وقت الظهر وحده (القيمة الافتراضية `0`). وفي حساب العصر، تعني `asr: 'standard'` (الافتراضية) أن يبلغ ظلّ الشيء مِثله مضافًا إليه ظلّه وقت الزوال، بينما تعني `'hanafi'` أن يبلغ مِثليه مضافًا إليهما ظلّ الزوال.

**حين يقصر الليل:** يترك الخيار الافتراضي `highLatitude: 'none'` أوقات الشفق دون تعديل. أمّا `'middleOfTheNight'` فيحدّ مدة الشفق بنصف الليل، و`'oneSeventh'` بسُبعه، و`'angleBased'` بجزء من الليل يساوي زاوية الشفق مقسومة على ٦٠. فمثلًا، تعطي زاوية ١٥° حدًّا أقصاه ربع الليل. يُحسب ليل الفجر من **غروب اليوم السابق إلى شروق هذا اليوم**، وليل العشاء من **غروب هذا اليوم إلى شروق اليوم التالي**. إذا تجاوز الشفق ذلك الحد أو تعذّر حسابه، يُستخدم الحد بشرط توافر طرفَي الليل. ولا تفترض هذه القاعدة شروقًا أو غروبًا لا يحدث في المناطق القطبية. تبقى مدة العشاء الثابتة في طريقة أم القرى كما هي ما دام الغروب معلومًا.

## مثال: لوحة مواقيت المسجد

يعرض المكوّن المواقيت الستة، ومنها الشروق. أمّا `nextPrayer` فتستبعد الشروق والمواقيت غير الصالحة. مرّر إليها الجدول الأصلي الناتج عن `computePrayerTimes` لتجد أول صلاة **بعد** `now`، لا الصلاة التي دخل وقتها في تلك اللحظة. عند عبور منتصف الليل يُحسب جدول اليوم التالي بحسب التاريخ المحلي، ولا تُضاف ٢٤ ساعة إلى مواقيت اليوم؛ فقد يتغيّر التوقيت الصيفي. النتيجة `{ name, remainingMinutes }` بعد تقريب الدقائق المتبقية إلى الأعلى، أو `null` إذا لم يوجد موعد تالٍ.

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { qiblaBearing, qiblaDistanceKm, usePrayerTimes } from 'vue-rtl-kit'

const mosque = { latitude: 24.7136, longitude: 46.6753, timeZone: 'Asia/Riyadh' }
const ramadan = ref(false)
const { times, next, countdown } = usePrayerTimes(() => ({ ...mosque, method: 'ummAlQura', ramadan: ramadan.value }))
const labels = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }
const clock = new Intl.DateTimeFormat('ar-SA', { timeZone: mosque.timeZone, timeStyle: 'short' })
const display = (date: Date) => Number.isNaN(date.getTime()) ? '—' : clock.format(date)
const number = new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 0 })
const bearing = number.format(qiblaBearing(mosque))
const km = number.format(qiblaDistanceKm(mosque))
const ready = ref(false)
onMounted(() => { ready.value = true })
</script>

<template>
  <section lang="ar" dir="rtl">
    <h2>مواقيت الصلاة بتوقيت الرياض</h2>
    <label><input v-model="ramadan" type="checkbox"> اعتماد وقت العشاء في رمضان</label>
    <p>اتجاه القبلة: <bdi>{{ bearing }}°</bdi> من الشمال الحقيقي، والمسافة إلى الكعبة {{ km }} كم.</p>
    <template v-if="ready">
      <ul><li v-for="(label, key) in labels" :key="key">{{ label }}: <bdi>{{ display(times[key]) }}</bdi></li></ul>
      <p v-if="next && countdown !== null">الصلاة التالية: {{ labels[next.name] }}. المتبقي بالثواني: {{ number.format(countdown) }}</p>
      <p v-else>لا يتوفر موعد للصلاة التالية.</p>
    </template>
  </section>
</template>
```

تقبل `usePrayerTimes` كائن خيارات عاديًا أو تفاعليًا، أو مرجعًا، أو دالة تُعيد الخيارات. القيم `times` و`next` و`countdown` مراجع محسوبة. يقيس `countdown` المدة بالثواني لا بالدقائق، ويأخذ القيمة `null` إذا كانت `next` تساوي `null`. يبدأ المؤقّت في `onMounted` ويتوقف عند إزالة المكوّن؛ فلا يعمل أي مؤقّت على الخادم. ويؤخّر المثال **عرض** الساعة أيضًا إلى ما بعد التركيب كي لا تظهر للزائر قراءة قديمة من نسخة الصفحة المخزّنة على الخادم.

## الأساس الفلكي للحساب

- يبيّن [المرصد البحري الأمريكي (USNO): الإحداثيات التقريبية للشمس](https://aa.usno.navy.mil/faq/sun_approx) كيفية حساب ميل الشمس `δ` ومعادلة الزمن `E`. إذا كان خط الطول `λ` بالدرجات موجبًا شرقًا، وكانت `E` بالدقائق، فوقت الزوال بالدقائق وفق التوقيت العالمي هو `720 − 4λ − E`.
- يربط [شرح PrayTimes لحساب مواقيت الصلاة](https://praytimes.org/docs/calculation) ارتفاع الشمس `h` بزاوية الساعة `H` وفق العلاقة `cos H = (sin h − sin φ sin δ) / (cos φ cos δ)`، حيث `φ` خط العرض. تقابل كل درجة من `H` أربع دقائق قبل الزوال أو بعده. للشروق والمغرب يُستخدم الارتفاع `h = −0.833°` عند مستوى سطح البحر، وللفجر والعشاء المحسوب بالزاوية تُستخدم زاوية الشفق المعتمدة. وللعصر تكون العلاقة `cot h = factor + tan |φ − δ|`، حيث `factor` معامل الظل.
- اتجاه القبلة هو **زاوية الانطلاق على أقصر قوس من دائرة عظمى** نحو الكعبة (٢١٫٤٢٢٥° شمالًا، ٣٩٫٨٢٦٢° شرقًا)، وتُقاس مع عقارب الساعة من **الشمال الحقيقي** لا المغناطيسي. والمسافة هي طول هذا القوس، لا طول طريق السفر: تُضرب الزاوية المركزية بالراديان في متوسط نصف قطر الأرض، **٦٣٧١٫٠٠٨٨ كم**.

تجد تواقيع الدوال وأنواع الخيارات في [مرجع مواقيت الصلاة والقبلة](/ar/api#prayer).
