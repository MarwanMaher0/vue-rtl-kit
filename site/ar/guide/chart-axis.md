# محاور الرسوم البيانية من اليمين إلى اليسار

يؤثّر `dir="rtl"` في ترتيب النص، لكن SVG يظلّ يقيس الإحداثي الأفقي من اليسار. اعكس **نطاق البكسلات** لا ترتيب البيانات. فقلب الرسم كله يقلب الحروف أيضًا.

## ارسم المحور في Vue

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useChartAxis } from 'vue-rtl-kit'

const width = ref(480)
const { ticks, labels, scale, invert } = useChartAxis({
  domain: [0, 4000], width, dir: 'rtl', locale: 'ar',
})
</script>

<template>
  <svg dir="rtl" :width="width + 120" height="64" role="img" aria-label="المبيعات">
    <g transform="translate(60 12)">
      <line :x2="width" stroke="currentColor" />
      <g v-for="(tick, i) in ticks" :key="tick" :transform="`translate(${scale(tick)} 0)`">
        <line y2="6" stroke="currentColor" />
        <text y="28" text-anchor="middle" fill="currentColor">{{ labels[i] }}</text>
      </g>
    </g>
  </svg>
</template>
```

تظهر `٠` عند الحافة اليمنى و`٤ آلاف` عند الحافة اليسرى. تعيد `scale(1000)` الإحداثي `360`. لعرض تلميح مرّر إلى `invert` إحداثي المؤشر **داخل مساحة الرسم**: تعيد `invert(360)` القيمة `1000`. في هذا المثال لا يوجد تكبير أو تصغير، فاطرح من `clientX` موضع الحافة اليسرى لعنصر SVG والهامش البالغ ٦٠ بكسلًا. لا تعكس إحداثي المؤشر مرة أخرى.

تقبل الخيارات الأربعة قيمًا أو مراجع أو دوال قراءة. احذف `dir` و`locale` لاتباع أقرب نطاق من `RtlProvider` أو `createRtl()`. إن لم يوجد نطاق فالقيمتان الافتراضيتان هما `'ltr'` و`'ar'`. تعمل المصفوفتان المحسوبتان والدالتان عند العرض على الخادم. إذا كان العرض صفرًا تلتقي الإحداثيات كلها وتعيد `invert` أصغر تدريجة.

## اختر التدريجات والتسميات دون Vue

```ts
import { formatTick, formatTicks, niceTicks } from 'vue-rtl-kit'

const { ticks, step, min, max } = niceTicks(9800, 100, { includeZero: true })
// ticks: [0, 2500, 5000, 7500, 10000], step: 2500, min: 0, max: 10000
const labels = formatTicks(ticks) // ٠٫٠, ٢٫٥ ألف, ٥٫٠ آلاف, ٧٫٥ ألف, ١٠٫٠ آلاف
formatTick(1500) // ١٫٥ ألف
formatTick(-12.5, { unit: '%' }) // -١٢٫٥٪
formatTick(1500000, { currency: 'SAR', numberingSystem: 'latn' }) // 1.5 مليون SAR
```

تستهدف `niceTicks` خمس تسميات لا خمس فواصل. ترتّب الحدّين وتوسّع المجال إذا تساويا وتختار خطوة من `1, 2, 2.5, 5` مضروبة في قوة للعدد عشرة. غيّر `count` لطلب عدد آخر أو حدّد `step` لفرض خطوة ثابتة. يمتد المجال إلى أقرب تدريجتين تحيطان به، وتضع الدالة التركيبية **هاتين التدريجتين** عند الحافتين. عند اختيار خطوة `0.1` تحصل على `0.3` لا `0.30000000000000004`. تؤدي القيم غير المنتهية إلى خطأ `TypeError`.

استدعِ `formatTicks` مرة للمحور كله بدلًا من تطبيق `formatTick` على كل قيمة. بذلك يتوحّد عدد المنازل العشرية حتى للصفر. تستخدم الإعدادات المحلية العربية، ومنها `ar-MA`، الأرقام العربية الهندية افتراضيًا. للأرقام الغربية اختر `numberingSystem: 'latn'` أو وسمًا مثل `ar-EG-u-nu-latn`. كما في `pageLabel`، تكون الأولوية لامتداد `nu` الصريح في الوسم. تختار الدالة الصيغة المناسبة للألف والمليون والمليار والتريليون بالعربية، وتستخدم K/M/B/T للغات الأخرى. لعرض الأعداد كاملة مرّر `compact: false`.

احتفظ بمحارف العزل غير المرئية في النص المعروض كي تبقى إشارة السالب والأرقام وعلامة النسبة المئوية بالترتيب الصحيح. مرّر النسب بالنقاط المئوية. تُضاف بقية نصوص `unit` ورموز العملة `currency` كما هي بعد القيمة.

## اضبط مواضع العناصر ومفتاح الرسم

```ts
import { axisSide, legendOrder, mirrorAnchor, mirrorBand, mirrorScale } from 'vue-rtl-kit'

const dir = 'rtl'
mirrorScale([20, 500], { dir }) // [500, 20]
mirrorBand(0, 4, dir) // فهرس الفئة 3
mirrorBand(20, 80, 480, dir) // الحافة اليسرى لتلميح عرضه 80 بكسلًا عند 380
mirrorAnchor('start', dir) // 'end'، ولا تتغيّر 'middle'
axisSide('start', dir) // 'right'
legendOrder(['A', 'B'], dir) // ['B', 'A']
```

استخدم `legendOrder` إذا كانت أداة الرسم تضع العناصر من اليسار إلى اليمين. لا تعكس الترتيب مرة أخرى إذا كان صفّ `flex` في HTML يتبع `dir` أصلًا. لا تعدّل هذه الدوال المصفوفة الأصلية ولا تستورد مكتبة رسوم بيانية.

راجع [مرجع محاور الرسوم البيانية](/ar/api#chart-axis).
