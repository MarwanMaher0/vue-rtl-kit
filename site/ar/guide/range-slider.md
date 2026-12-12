# شريط تمرير القيم في واجهات RTL

استخدم `useRangeSlider` لبناء شريط تمرير بوسومك الخاصة: مقبض واحد لقيمة مثل مستوى الصوت، أو مقبضان لنطاق مثل تصفية الأسعار. توفّر الدالة معالجات لوحة المفاتيح والمؤشر وسمات ARIA وأنماط التموضع، بينما تحدّد أنت العناصر ومظهرها وتسمياتها الميسّرة.

## بناء مرشّح أسعار بمقبضين

أبقِ القيم مرتّبة عدديًا (`[low, high]`) حتى في RTL. يقع الحد الأدنى عند بداية السطر: على اليسار في LTR وعلى اليمين في RTL. لا تعكس ترتيب القيم أو المقابض. إذا مرّرت القيم بترتيب عكسي، يعرضها الشريط بترتيب تصاعدي دون تعديل النموذج.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { formatSliderValue, useRangeSlider } from 'vue-rtl-kit'

const locale = 'ar-EG'
const price = ref<[number, number]>([100, 350])
const { trackRef, trackProps, fillStyle, thumbs, thumbStyle } = useRangeSlider({
  modelValue: price,
  onUpdate(value) { price.value = value },
  min: 0,
  max: 500,
  step: 5,
  minGap: 25,
  dir: 'rtl',
  locale,
})
const names = ['الحد الأدنى للسعر', 'الحد الأقصى للسعر']
const formatPrice = (value: number) => formatSliderValue(value, { locale })
</script>

<template>
  <div ref="trackRef" class="price-track" v-bind="trackProps">
    <span class="price-fill" :style="fillStyle" aria-hidden="true"></span>
    <div
      v-for="(thumb, index) in thumbs"
      :key="index"
      class="price-thumb"
      v-bind="thumb"
      :style="thumbStyle(index)"
      :aria-label="names[index]"
    ></div>
  </div>
  <p>السعر: من {{ formatPrice(price[0]) }} إلى {{ formatPrice(price[1]) }}</p>
</template>

<style scoped>
.price-track {
  position: relative;
  block-size: 2rem;
  margin-inline: 1rem;
}
.price-track::before,
.price-fill {
  position: absolute;
  inset-block-start: 50%;
  block-size: 0.5rem;
  border-radius: 0.25rem;
  transform: translateY(-50%);
  pointer-events: none;
}
.price-track::before {
  content: '';
  inset-inline: 0;
  background: #d1d5db;
}
.price-fill { background: #1d4ed8; }
.price-thumb {
  position: absolute;
  inset-block-start: 50%;
  inline-size: 1.5rem;
  block-size: 1.5rem;
  box-sizing: border-box;
  margin-inline-start: -0.75rem;
  transform: translateY(-50%);
  border: 2px solid #1d4ed8;
  border-radius: 50%;
  background: white;
}
.price-thumb:focus-visible {
  outline: 2px solid #1e3a8a;
  outline-offset: 2px;
}
</style>
```

اربط `trackRef` و`trackProps` بالعنصر نفسه واضبط موضعه على `position: relative`. اجعل التعبئة والمقابض داخله بموضع مطلق (`position: absolute`). تحدّد الأنماط المرتبطة مواضعها على المحور الرئيسي، بينما توسّطها CSS على المحور العرضي وتضع مركز كل مقبض فوق قيمته. اربط خصائص كل مقبض كاملةً، فهي تتضمن `tabindex` وقيم ARIA ومعالجات الأحداث. سمِّ كل مقبض عبر `aria-label` أو `aria-labelledby`. توفّر الدالة `aria-valuetext` موطّنةً؛ استبدلها إذا احتاج الرقم إلى وحدة أو وصف أوضح عند قراءته. التعبئة عنصر زخرفي؛ أخفِها عن التقنيات المساعدة.

يحدّد `minGap` أصغر فرق بين قيمتي المقبضين بوحدات القيمة نفسها. يقرّب الشريط الحدّ المسموح لكل مقبض إلى خطوة تحافظ على هذا الفرق على الأقل. وإذا تجاوز الفاصل طول النطاق، يبقى المقبضان عند طرفيه. يتحرّك كل مقبض ضمن حدوده ولا يتجاوز الآخر، وتمتدّ التعبئة بينهما. لمتابعة اتجاه الواجهة بدل تثبيته، احذف `dir`: يُستخدم اتجاه أقرب `<RtlProvider>` أو `createRtl()` قبل استنتاج الاتجاه من اللغة. وتؤخذ اللغة من `locale` ثم من أقرب نطاق ثم من `'en'`.

## استخدام مقبض واحد أو مسار رأسي

مرّر مرجعًا لعدد بدلًا من زوج قيم. تعرض الارتباطات نفسها مقبضًا واحدًا، وتمتدّ التعبئة من `min` إلى القيمة المحدّدة. استخدم تسمية ميسّرة واحدة مثل `['مستوى الصوت']`.

```ts
const volume = ref(60)
const { trackRef, trackProps, fillStyle, thumbs, thumbStyle } = useRangeSlider({
  modelValue: volume,
  onUpdate(value) { volume.value = value },
  min: 0,
  max: 100,
  orientation: 'vertical',
})
```

في المسار الرأسي يقع الحد الأدنى في الأسفل في كلٍّ من LTR وRTL. حدّد ارتفاع المسار وعرضه. استبدل `inset-inline: 0` لخلفية المسار بـ`inset-block: 0`، و`block-size: 0.5rem` للخلفية والتعبئة بـ`inline-size: 0.5rem`. أزل `inset-block-start` و`transform`، ووسّط الخلفية والتعبئة والمقابض أفقيًا باستخدام `inset-inline: 0; margin-inline: auto`. أضف إلى المقبض `margin-block-end` سالبًا يساوي نصف ارتفاعه. اترك تحديد ارتفاع التعبئة وموضع `inset-block-end` للتعبئة والمقابض للأنماط المرتبطة.

إذا كانت القيمة في المكوّن الأب، فمرّر دالة جالبة مثل `modelValue: () => props.modelValue` واستخدم `onUpdate` لإطلاق `update:modelValue` بالعدد أو الزوج الجديد. مع مرجع قابل للكتابة، يمكنك حذف `onUpdate` لتحدّث الدالة المرجع مباشرةً.

## لوحة المفاتيح والمؤشر

- ينقل **Tab** التركيز إلى كل مقبض مفعّل حسب ترتيب DOM. أبقِ مؤشر التركيز مرئيًا.
- يحرّك **السهمان الأيسر والأيمن** المقبض بمقدار `step`؛ يزيد الأيمن القيمة في LTR والأيسر في RTL.
- يزيد **السهم الأعلى** القيمة ويقلّلها **السهم الأسفل** بمقدار `step` في المسارين الأفقي والرأسي، بغضّ النظر عن اتجاه الواجهة.
- ينقل **Home وEnd** المقبض الذي عليه التركيز إلى حدّه الأدنى والأقصى المسموحَين. ويحرّك **Page Up وPage Down** المقبض بخطوة أكبر (`largeStep`، وتساوي عشر خطوات عادية افتراضيًا).
- يخضع النقر أو اللمس على المسار وسحب المقبض لقواعد الحدود والخطوات نفسها. يمكن بلوغ الحد الأقصى حتى لو لم يفصله عن الحد الأدنى عدد صحيح من الخطوات. استخدم `disabled` لمنع التفاعل.

## تحويل القيم أو تنسيقها دون Vue

لا تحتاج هذه الدوال إلى مكوّن أو DOM. احذف `step` من دالتَي التحويل إذا أردت قيمًا متّصلة. تحسب `pointerToRatio` موضع نقطة على المستطيل المحدّد للمسار، وتحسب `sliderKey` القيمة الجديدة من المفتاح أو تعيد `null` لمفتاح غير معنيّ.

```ts
import { formatSliderValue, ratioToValue, valueToRatio } from 'vue-rtl-kit'

const bounds = { min: 0, max: 95, step: 10 }
valueToRatio(95, bounds) // 1
ratioToValue(1, bounds) // 95
ratioToValue(0.5, { min: 5, max: 5 }) // 5، القيمة الوحيدة الممكنة
formatSliderValue(25, { locale: 'ar-EG' }) // '٢٥'
```

راجع [مرجع شريط تمرير القيم](/ar/api#range-slider) لكلّ الخيارات والقيم المُعادة.
