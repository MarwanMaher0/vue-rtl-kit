# شبكة التقويم

يواجه منتقي التاريخ في المنتجات العربية ثلاث مشكلات لا يعرفها منتقي التاريخ الميلادي المكتوب من اليسار إلى اليمين. قد يكون الشهر هجريًا من 29 أو 30 يومًا ويبدأ في أي يوم من الأسبوع. ويبدأ الأسبوع يوم الأحد في السعودية، والسبت في مصر، والإثنين في الإمارات والمغرب، ولكل بلد عطلته الأسبوعية. وفي الشبكة المكتوبة من اليمين إلى اليسار يقع اليوم التالي إلى **اليسار**، فيجب أن يتقدّم السهم الأيسر إلى الأمام.

ترتّب `buildMonthGrid` شهرًا واحدًا من أي التقويمين في أسابيع من سبع خلايا تحمل التاريخين معًا. وتجيب `moveFocus` عن السؤال «إلى أي يوم ينقل هذا المفتاح؟» في أي الاتجاهين. وتحفظ `useCalendarGrid` اليوم الذي عليه التركيز واليوم المحدّد وسمات ARIA لجدول `<table role="grid">`، وتترك لك كل عنصر وكل تنسيق.

لا تحتوي الوحدة على أي بيانات تقويم. تأتي التواريخ الهجرية وأطوال الأشهر من [`toHijri` و`fromHijri` و`hijriMonthLength`](/ar/guide/hijri)، ويأتي أول أيام الأسبوع والعطلة الأسبوعية من [`getFirstDayOfWeek` و`getWeekend`](/ar/guide/workweek). ولا تستورد `buildMonthGrid` و`moveFocus` شيئًا من Vue ولا تمسّان DOM.

## بناء شهر

قيمة `month` من `1` إلى `12` في التقويمين. بدأ رمضان 1446 يوم السبت 1 مارس 2025 وكان 29 يومًا، فمع الأسبوع السعودي الذي يبدأ يوم الأحد يقع أول أيامه في العمود الأخير من الصف الأول:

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

لكل خلية الحقول الستة نفسها:

| الحقل | النوع | المعنى |
| --- | --- | --- |
| `date` | `Date` | اليوم عند منتصف الليل بالتوقيت المحلي. |
| `inMonth` | `boolean` | `false` لأيام الشهرين المجاورين التي تكمل الأسبوع الأول والأخير. |
| `isToday` | `boolean` | `true` لليوم المحلي الحالي، أو لليوم المعطى في الخيار `today`. |
| `isWeekend` | `boolean` | `true` في أيام العطلة الأسبوعية للبلد، أو في أيام الخيار `weekend`. |
| `gregorian` | `{ y, m, d }` | السنة والشهر (`1` إلى `12`) واليوم بالتقويم الميلادي. |
| `hijri` | `{ y, m, d } \| null` | السنة والشهر واليوم بالتقويم الهجري، أو `null` إذا تعذّر على التقويم الهجري تمثيل اليوم. |

تحمل الشبكة الميلادية التاريخ الهجري لكل يوم أيضًا، فتستطيع شبكة واحدة أن تطبع الرقمين في الخلية:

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

## بداية الأسبوع والعطلة الأسبوعية

يقبل `country` رمزًا مثل `'SA'` أو وسم لغة مثل `'ar-EG'`، ويُمرَّر إلى دوال أيام العمل كما هو. من دون بلد يبدأ الأسبوع يوم الإثنين وتكون العطلة السبت والأحد، وهي القيمة الاحتياطية في وحدة أيام العمل.

| البلد | العمود الأول | العطلة الأسبوعية |
| --- | --- | --- |
| `SA` | الأحد | الجمعة، السبت |
| `AE` | الإثنين | السبت، الأحد |
| `EG` | السبت | الجمعة، السبت |
| `MA` | الإثنين | السبت، الأحد |
| `US` | الأحد | السبت، الأحد |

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

يتجاوز `firstDayOfWeek` (من `0` للأحد إلى `6` للسبت) العمود الأول للبلد ويترك عطلته كما هي. ويستبدل `weekend` أيام العطلة.

## عدد ثابت من الأسابيع

يحتاج الشهر إلى أربعة صفوف أو خمسة أو ستة. يبدأ فبراير 2026 يوم الأحد ويملأ أربعة أسابيع سعودية بالضبط، ويحتاج أغسطس 2025 إلى ستة. مرّر `fixedWeeks: true` لتحصل دائمًا على ستة صفوف، فتحتفظ النافذة المنبثقة بارتفاعها والزائر يتنقّل بين الأشهر:

```ts
import { buildMonthGrid } from 'vue-rtl-kit'

buildMonthGrid({ year: 2026, month: 2, calendar: 'gregory', country: 'SA' }).length // → 4
buildMonthGrid({ year: 2025, month: 8, calendar: 'gregory', country: 'SA' }).length // → 6
buildMonthGrid({ year: 2026, month: 2, calendar: 'gregory', country: 'SA', fixedWeeks: true }).length // → 6
buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA', fixedWeeks: true })[5][0].hijri // → { y: 1446, m: 10, d: 1 }
```

## التقاويم الهجرية ونطاقها

يختار `hijriCalendar` أحد التقاويم `'islamic-umalqura'` (الافتراضي) أو `'islamic-civil'` أو `'islamic-tbla'` للشهر المعروض وللتاريخ `hijri` في كل خلية. والأطوال هي ما تعيده `hijriMonthLength`، وليست 30 ثابتة أبدًا:

```ts
import { buildMonthGrid } from 'vue-rtl-kit'

// Ramadan 1446, Shawwal 1446 and Ramadan 1447.
buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri' }).flat().filter(cell => cell.inMonth).length // → 29
buildMonthGrid({ year: 1446, month: 10, calendar: 'hijri' }).flat().filter(cell => cell.inMonth).length // → 30
buildMonthGrid({ year: 1447, month: 9, calendar: 'hijri' }).flat().filter(cell => cell.inMonth).length // → 30
buildMonthGrid({ year: 1447, month: 9, calendar: 'hijri' }).flat().filter(cell => cell.inMonth)[0].date.toDateString() // → 'Wed Feb 18 2026'
buildMonthGrid({ year: 1850, month: 1, calendar: 'gregory' })[0][0].hijri // → null
```

يغطّي تقويم أم القرى السنوات من 1300 إلى 1600 هـ. الشبكة الهجرية خارج هذا النطاق ترمي الخطأ `RangeError` الذي ترميه `fromHijri`، والشبكة الميلادية خارجه تُبنى مع `hijri: null` في خلاياها. وترمي `buildMonthGrid` الخطأ `RangeError` أيضًا لشهر خارج `1` إلى `12`، ولسنة ليست عددًا صحيحًا، ولقيمة `firstDayOfWeek` خارج `0` إلى `6`، ولقيمة `calendar` غير معروفة.

## تحريك التركيز بلوحة المفاتيح

تعيد `moveFocus(date, key, options)` اليوم الذي ينقل إليه المفتاح، في كائن `Date` جديد عند منتصف الليل بالتوقيت المحلي. الخيار `dir` مطلوب لأن السهمين الأيسر والأيمن يعتمدان عليه، ولا يعتمد عليه مفتاح غيرهما:

| المفتاح | في LTR | في RTL |
| --- | --- | --- |
| `ArrowLeft` | اليوم السابق | اليوم التالي |
| `ArrowRight` | اليوم التالي | اليوم السابق |
| `ArrowUp` | اليوم نفسه من الأسبوع السابق | اليوم نفسه من الأسبوع السابق |
| `ArrowDown` | اليوم نفسه من الأسبوع التالي | اليوم نفسه من الأسبوع التالي |
| `Home` | أول أيام الأسبوع | أول أيام الأسبوع |
| `End` | آخر أيام الأسبوع | آخر أيام الأسبوع |
| `PageUp` | اليوم نفسه من الشهر السابق | اليوم نفسه من الشهر السابق |
| `PageDown` | اليوم نفسه من الشهر التالي | اليوم نفسه من الشهر التالي |
| `Shift+PageUp` | اليوم نفسه من السنة السابقة | اليوم نفسه من السنة السابقة |
| `Shift+PageDown` | اليوم نفسه من السنة التالية | اليوم نفسه من السنة التالية |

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

ينقل `PageUp` و`PageDown` شهرًا من التقويم `calendar`، ومع `Shift` سنة. يبقى يوم الشهر كما هو إذا وُجد في الشهر المقصود، ويُضبط على آخر أيام الشهر إذا لم يوجد:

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

`min` و`max` يومان لا يتجاوزهما التركيز. تُضبط نتيجة كل مفتاح عليهما:

```ts
import { moveFocus } from 'vue-rtl-kit'

moveFocus(new Date(2025, 2, 20), 'ArrowLeft', { dir: 'rtl', calendar: 'hijri', max: new Date(2025, 2, 20) }).toDateString() // → 'Thu Mar 20 2025'
moveFocus(new Date(2025, 2, 12), 'PageUp', { dir: 'rtl', calendar: 'hijri', min: '2025-03-05' }).toDateString() // → 'Wed Mar 05 2025'
```

المفتاح اسم من الجدول أو كائن `KeyboardEvent` تُقرأ منه الخاصية `shiftKey` لحركات السنة. تعيد `moveFocus` القيمة `null` لمفتاح لا تعالجه، ولمفتاح `Shift` مع أي مفتاح غير `PageUp` و`PageDown`، وعند الضغط على `Ctrl` أو `Alt` أو `Meta`، فتبقى اختصارات المتصفح تعمل:

```ts
import { moveFocus } from 'vue-rtl-kit'

const from = new Date(2025, 2, 12)

moveFocus(from, 'Enter', { dir: 'rtl', calendar: 'hijri' }) // → null
moveFocus(from, { key: 'ArrowLeft', ctrlKey: true }, { dir: 'rtl', calendar: 'hijri' }) // → null
moveFocus(from, { key: 'PageDown', shiftKey: true }, { dir: 'rtl', calendar: 'hijri' }).toDateString() // → 'Sun Mar 01 2026'
```

إذا كانت حركة الشهر أو السنة الهجرية ستخرج عن نطاق التقويم، أو لم يكن لليوم تاريخ هجري أصلًا، تُنفَّذ الحركة بالأشهر الميلادية، فلا يرمي المفتاح خطأ ولا يعلق في مكانه. وإذا لم تكن قيمة `date` تاريخًا رُمي الخطأ `RangeError`.

## جدول منتقي التاريخ

تعرض `useCalendarGrid` شهر اليوم الذي عليه التركيز. اربط `gridAttrs` و`onKeydown` بالعنصر `<table>`، و`cell.attrs` بكل عنصر `<td>`، واستدعِ `select` عند النقر:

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

إذا كان اليوم 10 مارس 2025 فالعنوان `رمضان ١٤٤٦ هـ`، وعناوين الأعمدة `ح ن ث ر خ ج س`، ويُعلَن عن خلية اليوم بالنص `الاثنين، ١٠ رمضان ١٤٤٦ هـ`. أرقام الأيام في الخلايا أعداد عادية؛ اطبعها عبر [`useFormat().value.formatNumber`](/ar/guide/use-format) أو [`v-digits`](/ar/guide/v-digits) لتظهر بالأرقام العربية الهندية.

الخياران `calendar` و`modelValue` مطلوبان، وكل خيار عدا `onSelect` يقبل قيمة أو مرجعًا أو دالة جالبة.

| الخيار | القيمة الافتراضية | المعنى |
| --- | --- | --- |
| `calendar` | مطلوب | `'gregory'` أو `'hijri'`: التقويم الذي تعرض الشبكة أشهره. |
| `modelValue` | مطلوب | اليوم المحدّد. المرجع القابل للكتابة تحدّثه `select()`، والدالة الجالبة أو المرجع للقراءة فقط يُقرآن فحسب. |
| `locale` | أقرب `<RtlProvider>` ثم `createRtl()` ثم `'en'` | لغة العنوان وأسماء أيام الأسبوع والتسميات. وعند غياب `dir` ونطاق الاتجاه تحدّد الاتجاه أيضًا. |
| `country` | منطقة اللغة | بداية الأسبوع والعطلة الأسبوعية، كما في `buildMonthGrid`. |
| `min`، `max` | لا شيء | أول يوم وآخر يوم يمكن التركيز عليهما أو تحديدهما. |
| `hijriCalendar` | `'islamic-umalqura'` | التقويم الهجري. |
| `firstDayOfWeek`، `weekend`، `fixedWeeks` | قيمة البلد، قيمة البلد، `false` | كما في `buildMonthGrid`. |
| `dir` | أقرب نطاق اتجاه، ثم اتجاه `locale`، ثم الاتجاه المعروض | اتجاه السهمين الأيسر والأيمن، وقيمة `dir` على الجدول. |
| `numberingSystem` | النظام المهيّأ في `createRtl()` | أرقام `'latn'` أو `'arab'` في العنوان والتسميات. |
| `today` | ساعة الجهاز | اليوم المعلَّم على أنه اليوم الحالي، وأول يوم عليه التركيز إذا لم يُحدَّد يوم. |
| `onSelect` | لا شيء | تُستدعى باليوم في كل مرة تقبل فيها `select()` يومًا. |

| القيمة المعادة | النوع | المعنى |
| --- | --- | --- |
| `weeks` | `ComputedRef<CalendarGridCell[][]>` | خلايا `buildMonthGrid` مع `key` و`label` و`isFocused` و`isSelected` و`isDisabled` و`attrs`. |
| `title` | `ComputedRef<string>` | شهر وسنة الشهر المعروض، مثل `رمضان ١٤٤٦ هـ`. |
| `weekdayNames` | `ComputedRef<CalendarWeekdayName[]>` | الأعمدة السبعة بالترتيب، وكل منها `{ day, long, short, narrow }`. |
| `focused` | `WritableComputedRef<Date>` | اليوم الذي يحمل موضع التنقل بمفتاح `Tab`. أسند إليه تاريخًا لعرض شهره. |
| `selected` | `ComputedRef<Date \| null>` | اليوم المحدّد عند منتصف الليل بالتوقيت المحلي، أو `null`. |
| `gridAttrs` | `ComputedRef<CalendarGridAttrs>` | السمات `role="grid"` و`dir` و`lang` و`aria-label` للجدول. |
| `select(date)` | `(date) => boolean` | تحدّد يومًا وتنقل موضع التنقل إليه. تعيد `false` ليوم خارج `min` و`max`. |
| `onKeydown(event)` | `(event: KeyboardEvent) => void` | تنفّذ `moveFocus` وتغيّر الشهر عند الحاجة وتركّز على الخلية الجديدة؛ ويحدّد `Enter` والمسافة اليوم. |
| `nextMonth()`، `prevMonth()` | `() => void` | تعرضان الشهر التالي أو السابق من تقويم الشبكة. يتبع التركيز اليوم الذي عليه التركيز إذا كانت خليته تحمله. |

تكتب `select()` كائن `Date` عند منتصف الليل بالتوقيت المحلي في `modelValue` القابل للكتابة وتستدعي `onSelect`. وإذا تغيّر `modelValue` من الخارج عرضت الشبكة شهره. في المكوّن مرّر مرجع `defineModel<Date | null>()`؛ ومع خاصية وحدث مرّر `() => props.modelValue` وأطلق الحدث من `onSelect`.

## إمكانية الوصول

تتبع الشبكة [نمط الشبكة في ARIA](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) لمنتقي التاريخ مع `tabindex` متنقل: تحمل خلية واحدة فقط `tabindex="0"`، فيدخل مفتاح `Tab` الشبكة عند اليوم الذي عليه التركيز ويغادرها في الضغطة التالية. وتحمل بقية الخلايا `tabindex="-1"` ويُوصل إليها بمفاتيح الأسهم.

| السمة | على العنصر | القيمة |
| --- | --- | --- |
| `role` | `<table>` | `grid`. تحتفظ الصفوف والخلايا بأدوار الجدول الأصلية. |
| `aria-label` | `<table>` | عنوان الشهر المعروض. |
| `dir`, `lang` | `<table>` | الاتجاه المحسوم إذا حدّده خيار أو نطاق أو اللغة، واللغة. |
| `tabindex` | `<td>` | `0` على اليوم الذي عليه التركيز، و`-1` على كل يوم آخر. |
| `aria-label` | `<td>` | التاريخ كاملًا بتقويم الشبكة ولغتها. |
| `aria-selected` | `<td>` | `true` على اليوم المحدّد، و`false` على بقية الأيام التي يمكن تحديدها. |
| `aria-current` | `<td>` | `date` على اليوم الحالي. |
| `aria-disabled` | `<td>` | `true` خارج `min` و`max`. |
| `data-date` | `<td>` | التاريخ الميلادي بالصيغة `YYYY-MM-DD`. تعثر الدالة التركيبية به على الخلية التي تركّز عليها. |

بعد المفتاح تنتظر `onKeydown` حتى يرسم Vue ثم تركّز على خلية اليوم الجديد، حتى إذا غيّر المفتاح الشهر. أبقِ `data-date` على العنصر الذي ينبغي أن يأخذ التركيز. والنقر على يوم من شهر مجاور يحدّده ويعرض شهره ويُبقي التركيز على ذلك اليوم. ولا تمسّ `nextMonth()` و`prevMonth()` تركيز DOM إذا كان خارج الأيام، فالزائر الذي يفعّل زر «الشهر التالي» يبقى عليه. أما إذا كان التركيز على اليوم نفسه، كما في اختصار لوحة مفاتيح يستدعيهما، فينتقل التركيز إلى خلية ذلك اليوم في الشهر الجديد بدل أن يضيع مع الخلية التي استبدلها Vue.

تبقى الأيام خارج `min` و`max` في الجدول مع `aria-disabled="true"`؛ تتوقف مفاتيح الأسهم عند حدّ النطاق وتعيد `select()` القيمة `false` لها. نسّقها اعتمادًا على `cell.isDisabled`.

## الاتجاه

يأخذ السهمان الأيسر والأيمن اتجاههما بالترتيب من:

1. الخيار `dir`.
2. أقرب `<RtlProvider>` أو مخزن `createRtl()`.
3. الخيار `locale`: اللغات `'ar-SA'` و`'fa'` و`'he'` من اليمين إلى اليسار، و`'en'` من اليسار إلى اليمين. تجيب معلومات النص في `Intl.Locale` حيث يوفّرها المحرّك، ويُفحص معها خط اللغة، لأن بعض المحرّكات لا توفّر معلومات النص والقديم منها يعدّ `dv` و`az-Arab` من اليسار إلى اليمين.
4. عند غياب الثلاثة، الاتجاه الذي يُعرض به الجدول، ويُقرأ عبر `getComputedStyle` لحظة الضغط على المفتاح.

المصادر الثلاثة الأولى لا تحتاج إلى DOM. فالشبكة التي تُعطى `locale: 'ar-SA'` وحده تكون من اليمين إلى اليسار على الخادم وفي اختبار الوحدة وقبل تركيب الجدول، فينقل السهم الأيسر إلى اليوم التالي. وتحمل `gridAttrs.dir` الاتجاه نفسه، فيحمل HTML الصادر عن الخادم السمة `dir="rtl"` على الجدول، حتى داخل صفحة من اليسار إلى اليمين.

الشبكة التي لا تُعطى `dir` ولا نطاقًا ولا `locale` هي وحدها التي لا تحمل `gridAttrs.dir`. ترث اتجاه الصفحة، فتعمل داخل `<div dir="rtl">` عادي من دون أي إعداد، وتتبع الصفحة إذا قُلب اتجاهها أثناء التشغيل.

## اليوم الحالي والمناطق الزمنية وSSR

كل يوم هو يوم تقويمي محلي. قيمة `date` هي منتصف الليل بالتوقيت المحلي، إلا في يوم ليس فيه منتصف ليل: تبدأ القاهرة وبيروت التوقيت الصيفي عند الساعة 00:00، فتحمل خلية ذلك اليوم أول لحظة فيه، وهي 01:00. تُجرى الحسابات على الأيام التقويمية لا على الطوابع الزمنية، فتبقى لتلك الأشهر خلية واحدة لكل يوم. والنص بالصيغة `'YYYY-MM-DD'` يُقرأ على أنه ذلك اليوم المحلي، لا منتصف الليل بتوقيت UTC، فيعني `min: '2025-03-05'` اليوم نفسه في الرياض وفي لوس أنجلوس.

يتبع `isToday` ساعة الجهاز. تقرأ `useCalendarGrid` الساعة عند الإعداد ثم عند كل ضغطة مفتاح وكل تحديد، فينتقل اليوم الحالي بعد منتصف الليل من دون مؤقّت. مرّر `today` للتحكم فيه.

الدالة التركيبية آمنة مع SSR: لا تقرأ DOM إلا عند الضغط على مفتاح أو تحديد يوم أو تغيير الشهر، ولا تضبط مؤقّتات ولا مستمعين. يعرض الخادم `tabindex="0"` واحدًا على اليوم المحدّد أو اليوم الحالي، واتجاه اللغة. وقد يكون الخادم والزائر في يومين مختلفين قرب منتصف الليل، فمرّر قيمة `today` الخاصة بالزائر إذا وجب أن يتطابق HTML.

راجع [مرجع واجهات شبكة التقويم](/ar/api#calendar-grid) للاطلاع على التواقيع والأنواع كاملة.
