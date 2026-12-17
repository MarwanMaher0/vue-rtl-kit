# التقييم بالنجوم في واجهات RTL

عند اختيار `3.5` في واجهة عربية، تمتلئ ثلاث نجوم بدءًا من اليمين ثم النصف الأيمن من النجمة الرابعة. أبقِ النجوم بالترتيب المنطقي نفسه في الاتجاهين. تحدّد السمة `dir` على صفّ `inline-flex` موضع النجمة الأولى، لذا فإن عكس القائمة يضعها في الطرف الخطأ.

## تقييم منتج

استورد `RatingStars` محليًا واربط `v-model` بقيمة عددية. يتيح المكوّن افتراضيًا الاختيار من خمس نجوم كاملة. مرّر `:step="0.5"` للسماح بأنصاف النجوم.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RatingStars, RtlProvider } from 'vue-rtl-kit'

const score = ref(3.5)
</script>

<template>
  <RtlProvider locale="ar">
    <RatingStars v-model="score" :step="0.5" label="تقييم المنتج" />
  </RtlProvider>
</template>
```

يحدّد `RtlProvider` هنا الاتجاه من اليمين إلى اليسار ونصّ القيمة بالعربية (`٣٫٥ من ٥ نجوم`). عند غياب نطاق `RtlProvider` أو `createRtl()`، يكون الاتجاه من اليسار إلى اليمين واللغة الإنجليزية. يغيّر `dir="rtl"` وحده ترتيب العرض واتجاه التحكّم، لا اللغة.

استخدم `readonly` لعرض التقييم كصورة بدلًا من شريط تمرير تفاعلي. لاستبدال محتوى النجمة، استخدم المنفذ `#star="{ index, fill }"`. يبدأ الفهرس `index` من `0`، وتكون قيمة `fill` إما `0` أو `0.5` أو `1`.

## اختيار القيمة

- مرّر المؤشر لمعاينة التقييم دون تغيير `score`. انقر لاختيار النجمة أو نصف النجمة تحت المؤشر.
- يزيد **السهم لأعلى** التقييم خطوة واحدة وينقصه **السهم لأسفل**. يزيده **السهم الأيسر** في RTL و**السهم الأيمن** في LTR، وينقصه السهم المعاكس.
- يعيد **Home** التقييم إلى الصفر ويختار **End** الحد الأقصى. يمكنك إدخال رقم مباشرةً: تختار المفاتيح `4` و`٤` و`۴` أربع نجوم.

## عرض نجوم بتصميمك الخاص

مرّر مرجعًا قابلًا للكتابة إلى `useRating`. اربط `rootProps` بالصف و`starProps(index)` بطبقة التعبئة فقط لتبقى النجمة الفارغة ظاهرة تحتها. يبدأ العدّ في `v-for` مع الأعداد من واحد، لذا اطرح واحدًا للحصول على فهرس النجمة.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useRating } from 'vue-rtl-kit'

const score = ref(3.5)
const { rootProps, starProps, preview } = useRating({
  value: score, step: 0.5, label: 'تقييم المنتج',
})
</script>

<template>
  <span v-bind="rootProps" style="display: inline-flex">
    <span v-for="n in 5" :key="n" style="display: grid">
      <span aria-hidden="true" style="grid-area: 1 / 1; color: silver">★</span>
      <span v-bind="starProps(n - 1)" style="grid-area: 1 / 1; color: darkorange">★</span>
    </span>
  </span>
  {{ preview }} / 5
</template>
```

أبقِ نص المعاينة خارج الصف حتى لا يؤثّر عرضه في حساب موضع المؤشر. تتبع `preview` المؤشر وتعود إلى قيمة `score` عند خروجه. استخدم `onChange(value)` لتنفيذ إجراء عند تغيّر الاختيار، لا عند المعاينة.

## حساب التقييم دون Vue

إذا امتدّ الصف من الموضع `100` إلى الموضع `200` بالبكسل، فقد يختار المؤشر نجمتين مختلفتين من الموضع نفسه بحسب الاتجاه. يبدأ قياس المسافة من الحافة اليمنى في RTL.

```ts
import { formatRatingText, ratingFromPointer, ratingKeyboard } from 'vue-rtl-kit'

const row = { left: 100, width: 100 }
ratingFromPointer(135, row, { step: 0.5 }) // 2
ratingFromPointer(135, row, { step: 0.5, dir: 'rtl' }) // 3.5
ratingKeyboard('ArrowLeft', { value: 3.5, step: 0.5, dir: 'rtl' }) // 4
formatRatingText(3.5, 5, 'ar') // '٣٫٥ من ٥ نجوم'
formatRatingText(3.5, 5, 'ar-u-nu-latn') // '3.5 من 5 نجوم'
```

راجع [مرجع التقييم بالنجوم](/ar/api#rating) للخيارات وأنماط تعبئة النجوم وسمات ARIA.
