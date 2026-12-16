# أيام العمل والعطلات الأسبوعية

تختلف العطلة الأسبوعية وبداية الأسبوع في التقويم بين الدول العربية؛ إذ تعمل السعودية ومصر والأردن والكويت وقطر والبحرين وعُمان من الأحد إلى الخميس (عطلة الجمعة والسبت)، وانتقلت الإمارات منذ يناير 2022 إلى أسبوع عمل من الإثنين إلى الجمعة (عطلة السبت والأحد) مثل المغرب، بينما يبدأ التقويم الأسبوعي يوم الأحد في السعودية ويوم السبت في مصر والمشرق والخليج ويوم الإثنين في الإمارات والمغرب.

تُعد `getWeekend` و`getFirstDayOfWeek` و`isWeekend` و`isBusinessDay` و`addBusinessDays` و`businessDaysBetween` و`nextBusinessDay` و`previousBusinessDay` دوال نقية خالية من Vue ومن DOM وآمنة مع SSR. وتغلّفها `useBusinessDays` في دالة تركيبية تفاعلية توفّر المرجعين المحسوبين `weekend` و`firstDayOfWeek` ودوال الحساب المرتبطة تفاعليًا بخيارات `country` و`weekend` و`holidays` و`timeZone`.

## جداول الدول المدعومة

تطابق أرقام أيام الأسبوع ناتج `Date.prototype.getDay()`: `0` = الأحد، `1` = الإثنين، `2` = الثلاثاء، `3` = الأربعاء، `4` = الخميس، `5` = الجمعة، `6` = السبت.

| الدولة | أيام العمل | العطلة الأسبوعية (`getWeekend`) | أول أيام الأسبوع (`getFirstDayOfWeek`) |
| --- | --- | --- | --- |
| `SA` (السعودية) | الأحد–الخميس | `[5, 6]` (الجمعة، السبت) | `0` (الأحد) |
| `AE` (الإمارات منذ 2022) | الإثنين–الجمعة | `[6, 0]` (السبت، الأحد) | `1` (الإثنين) |
| `EG` (مصر) | الأحد–الخميس | `[5, 6]` (الجمعة، السبت) | `6` (السبت) |
| `JO` (الأردن) | الأحد–الخميس | `[5, 6]` (الجمعة، السبت) | `6` (السبت) |
| `KW` (الكويت) | الأحد–الخميس | `[5, 6]` (الجمعة، السبت) | `6` (السبت) |
| `QA` (قطر) | الأحد–الخميس | `[5, 6]` (الجمعة، السبت) | `6` (السبت) |
| `BH` (البحرين) | الأحد–الخميس | `[5, 6]` (الجمعة، السبت) | `6` (السبت) |
| `OM` (عُمان) | الأحد–الخميس | `[5, 6]` (الجمعة، السبت) | `6` (السبت) |
| `MA` (المغرب) | الإثنين–الجمعة | `[6, 0]` (السبت، الأحد) | `1` (الإثنين) |
| القيمة الاحتياطية (أي رمز آخر أو عند الإغفال) | الإثنين–الجمعة | `[6, 0]` (السبت، الأحد) | `1` (الإثنين) |

- **رموز الدول** تقبل رموز ISO 3166-1 alpha-2 دون حساسية لحالة الأحرف (`'SA'`، `'ae'`) أو وسوم اللغات وفق BCP-47 المتضمنة رمز منطقة (`'ar-SA'`، `'ar-EG'`).
- **أول أيام الأسبوع**: تقرأ `getFirstDayOfWeek(country)` بيانات `Intl.Locale` (عبر `getWeekInfo()` إن توفرت، وإلا الخاصية `weekInfo`) للوسم `und-${country}` فتدعم الدول غير العربية أيضًا مثل `'US'` (`0`)، وتعود إلى الجدول المدمج أعلاه عند غياب `weekInfo`.
- **تخصيص العطلة الأسبوعية**: مرّر `options.weekend` لتجاوز جدول الدولة — مثل `{ weekend: [5, 6, 0] }` لعطلة القطاع الحكومي في إمارة الشارقة (الجمعة والسبت والأحد). وتعيد `getWeekend` دائمًا مصفوفة جديدة مستقلة.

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

## الإجازات الرسمية وسبب عدم تضمين تقويم هجري ثابت

لا تطبّق دوال أيام العمل عمدًا **جدولًا مدمجًا للإجازات الهجرية أو القمرية**. ففي الأسواق العربية تتحدد مواعيد عيد الفطر وعيد الأضحى ورأس السنة الهجرية والمولد النبوي وفق إعلانات تحرّي الهلال الرسمية في كل دولة، كما تختلف مدة الإجازة الفعلية بين القطاعين العام والخاص وكثيرًا ما تمتد بقرارات رسمية لأيام واقعة بين عطلتين. يؤدي الاعتماد على حساب تقويمي تقريبي مدمج إلى أخطاء صامتة بيوم أو يومين في اتفاقيات مستوى الخدمة (SLA) ومواعيد الرواتب وتقديرات التوصيل. تعيد دوال [المناسبات الإسلامية](/ar/guide/occasions) تواريخ محسوبة للّافتات والتهاني؛ وهي لا تُستشار هنا، فطابق التاريخ مع الإعلان الرسمي قبل تمريره إجازةً.

بدلًا من ذلك، مرّر الإجازات المعتمدة من إعدادات تطبيقك أو واجهتك الخلفية عبر `options.holidays` بصيغة تواريخ ISO (`'YYYY-MM-DD'`) أو نطاقات شاملة `{ start, end }`:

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

## حساب التواريخ بأمان عبر المناطق الزمنية

تقبل جميع دوال التواريخ كائن `Date` أو طابعًا زمنيًا بالمللي ثانية `number` أو سلسلة ISO 8601 (`'YYYY-MM-DD'` أو تاريخًا ووقتًا كاملين)، ولا تعدّل كائنات `Date` المُمرّرة إليها أبدًا، وتحسب اليوم التقويمي في المنطقة الزمنية `options.timeZone` (وتفتراض المنطقة الزمنية لبيئة التشغيل عند إغفالها):

- **حدود منتصف الليل**: يوافق `'2026-04-09T22:30:00Z'` مساء الخميس في `UTC` فتكون نتيجة `isWeekend(d, { country: 'SA', timeZone: 'UTC' })` هي `false`، بينما يوافق الساعة `01:30` فجر الجمعة في `'Asia/Riyadh'` (`UTC+3`) فتعيد `true`.
- **تغييرات التوقيت الصيفي (DST)**: تنتقل العمليات عبر أيام تقويمية صحيحة داخل `timeZone` وتعيد تركيب التوقيت المحلي لليوم الهدف، فلا يؤدي تقديم الساعة أو تأخيرها (كما في `America/New_York` أو `Africa/Cairo`) إلى انزلاق الساعة `00:30` عبر منتصف الليل إلى يوم خاطئ.
- **التنقل وحساب الفروق**:
  - تدعم `addBusinessDays(date, n, options)` القيم الموجبة والسالبة والقيمة `0` (فتعيد كائن `Date` جديدًا للحظة نفسها).
  - تعيد `nextBusinessDay(date, options)` و`previousBusinessDay(date, options)` أول يوم عمل يلي `date` مباشرةً أو يسبقه مباشرةً.
  - تحسب `businessDaysBetween(start, end, options)` افتراضيًا ضمن الفترة نصف المفتوحة `[start, end)` (فتعيد `0` لليوم نفسه، وعددًا سالبًا عندما يسبق `end` التاريخ `start`) بحيث يتحقق `businessDaysBetween(d, addBusinessDays(d, n, opts), opts) === n` لكل يوم عمل `d`. مرّر `{ inclusive: true }` لاحتساب طرفَي الفترة `[start, end]` كما في طلبات الإجازات.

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

ترمي المدخلات غير الصالحة — بما في ذلك التواريخ المستحيلة مثل `'2026-02-30'`، أو قيم `n` غير الصحيحة، أو المناطق الزمنية غير المعروفة، أو أرقام أيام الأسبوع خارج `0..6`، أو نطاقات الإجازات المعكوسة — استثناء `RangeError`.

## تقدير موعد التسليم باستخدام `useBusinessDays`

تعيد `useBusinessDays(options?)` المرجعين المحسوبين `weekend` و`firstDayOfWeek` مع دوال حساب مربوطة تتبع المراجع التفاعلية والدوال الإرجاعية تلقائيًا داخل قوالب Vue وتعبيرات `computed()`:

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
      وجهة الشحن
      <select v-model="country">
        <option value="SA">المملكة العربية السعودية (الأحد–الخميس)</option>
        <option value="AE">الإمارات العربية المتحدة (الإثنين–الجمعة)</option>
        <option value="EG">مصر (الأحد–الخميس)</option>
        <option value="MA">المغرب (الإثنين–الجمعة)</option>
      </select>
    </label>

    <p>أيام العطلة الأسبوعية: {{ weekend.join('، ') }} · بداية الأسبوع: {{ firstDayOfWeek }}</p>
    <p>موعد التسليم المتوقع: {{ estimatedDelivery }}</p>
  </section>
</template>
```

راجع [مرجع واجهة أيام العمل والعطلات الأسبوعية](/ar/api#workweek) للتواقيع الكاملة في TypeScript.
