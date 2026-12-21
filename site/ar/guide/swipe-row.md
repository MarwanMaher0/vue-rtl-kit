# صفوف السحب في واجهات RTL

يخفي صفّ السحب إجراءات في البداية والنهاية خلف المحتوى. في الإنجليزية يكشف السحب يمينًا إجراء `start` على اليسار، وفي العربية يكشف السحب يسارًا إجراء `start` على اليمين. يضع `SwipeRow` لوحَي الإجراءات بإزاحات منطقية (`inset-inline-start` و`inset-inline-end`) ويشتق حسابات السحب والاستقرار ولوحة المفاتيح والتحويل من اتجاه القراءة، فتصحّ الوسوم نفسها في الاتجاهين.

## استخدام `SwipeRow`

استورد `SwipeRow` محليًا ومرّر محتوى الصف في المنفذ الافتراضي مع منفذَي `start` و`end` الاختياريَين. اربط `v-model` للتحكم في حالة الفتح (`'closed'` أو `'start'` أو `'end'`)، أو احذفها ليدير المكوّن حالته داخليًا.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { SwipeRow } from 'vue-rtl-kit'
import type { SwipeRowState } from 'vue-rtl-kit'

const state = ref<SwipeRowState>('closed')
</script>

<template>
  <SwipeRow v-model="state" dir="rtl" :max-reveal="100">
    <template #start="{ close }">
      <button type="button" @click="close">أرشفة</button>
    </template>
    <div class="row-body">رسالة جديدة</div>
    <template #end="{ close }">
      <button type="button" @click="close">حذف</button>
    </template>
  </SwipeRow>
</template>
```

| الخاصية | النوع | القيمة الافتراضية | الوصف |
| --- | --- | --- | --- |
| `dir` | `'ltr' \| 'rtl'` | أقرب نطاق، ثم `'ltr'` | اتجاه القراءة المستخدم لإشارة السحب ومفاتيح الأسهم وموضع الإجراءات. |
| `maxReveal` | `number` | `120` | أقصى مسافة بالبكسل يمكن للصفّ أن ينزلقها. |
| `modelValue` | `'closed' \| 'start' \| 'end'` | `'closed'` | الحالة المتحكَّم بها؛ يطلق `update:modelValue` عند تغيّرها. |

| المنفذ | الخصائص | الوصف |
| --- | --- | --- |
| `default` | `{ state, open, close }` | محتوى الصفّ الأمامي المنزلق. |
| `start` | `{ state, close }` | لوح الإجراءات المثبّت عند `inset-inline-start` (اليسار في LTR واليمين في RTL). |
| `end` | `{ state, close }` | لوح الإجراءات المثبّت عند `inset-inline-end` (اليمين في LTR واليسار في RTL). |

لا يلزم ملف أنماط. يوضع لوحا الإجراءات خلف الصفّ الأمامي بإزاحات منطقية؛ ويستخدم الصفّ الأمامي `background: Canvas` و`z-index: 1` و`touch-action: pan-y` كي يستمر التمرير العمودي على شاشات اللمس. تحمل الألواح المخفية `aria-hidden="true"` و`inert` كي يتجاوزها التركيز بلوحة المفاتيح أثناء الإغلاق.

## سلوك لوحة المفاتيح والمؤشر

- **السحب نحو نهاية السطر** (يمينًا في LTR ويسارًا في RTL) يكشف إجراء `start` محصورًا عند `maxReveal`.
- **السحب نحو بداية السطر** (يسارًا في LTR ويمينًا في RTL) يكشف إجراء `end` محصورًا عند `maxReveal`.
- **الاستقرار عند الإفلات** يفتح الجهة المكشوفة إذا بلغ السحب `threshold` (افتراضيًا `0.5` من `maxReveal`) أو بلغت السرعة `0.5` بكسل/مللي ثانية في الاتجاه نفسه. الدفعة السريعة في الاتجاه المعاكس تعيد الصفّ إلى `'closed'`.
- **`ArrowRight`** يفتح `'start'` في LTR و`'end'` في RTL (ويعود عبر `'closed'` عند فتح الجهة المقابلة).
- **`ArrowLeft`** يفتح `'end'` في LTR و`'start'` في RTL.
- **`Escape`** يغلق الصفّ المفتوح ويترك المفتاح دون اعتراض عند إغلاقه.
- **الروابط والأزرار داخل الصف** تستطيع بدء السحب. لا يتولّى الصف الحركة إلا بعد نحو 4 بكسل من الحركة الأفقية، ثم يمنع النقرة التي تنهي السحب، فتبقى النقرة العادية تعمل على الرابط أو الزر. أما `input` و`select` و`textarea` فتحتفظ بسحبها الخاص ولا تبدأ سحب الصف. ويعيد `pointercancel` أو إزالة النطاق الحالة المستقرّة.
- **الاستقرار** يحرّك التحويل مدة 200 مللي ثانية، ولا يستخدم أي انتقال عند `prefers-reduced-motion: reduce`.
- **عدّة صفوف** لا يُغلق بعضها بعضًا. لإبقاء صف واحد مفتوحًا، احتفظ بالصف المفتوح في حالتك أنت واضبط الباقي على `'closed'` عبر `v-model`.

## عرض وسومك الخاصة

استخدم `useSwipeRow` عند التحكم الكامل في بنية DOM:

```vue
<script setup lang="ts">
import { useSwipeRow } from 'vue-rtl-kit'

const { state, rowStyle, onPointerdown, onKeydown, open, close } = useSwipeRow({
  maxReveal: 120,
})
</script>

<template>
  <div class="swipe-row">
    <div
      class="swipe-row-content"
      tabindex="0"
      :style="rowStyle"
      @pointerdown="onPointerdown"
      @keydown="onKeydown"
    >
      <span>{{ state }}</span>
      <button type="button" @click="open('start')">Open</button>
      <button type="button" @click="close">Close</button>
    </div>
  </div>
</template>
```

عند غياب خيار `dir` تقرأ `useSwipeRow` اتجاه أقرب `<RtlProvider>` أو `createRtl()` ثم تعود إلى `'ltr'`.

## استخدام القواعد خارج Vue

الدوال `swipeProgress` و`swipeSettle` و`swipeKeyboard` و`swipeStyle` دوال خالصة لا تعتمد على Vue ولا على DOM وتستورد الأنواع المشتركة فقط:

```ts
import { swipeKeyboard, swipeProgress, swipeSettle, swipeStyle } from 'vue-rtl-kit'

swipeProgress({ startX: 200, currentX: 120, dir: 'rtl', width: 320, maxReveal: 120 })
// { reveal: 80, side: 'start' }

swipeSettle(80, 0, { maxReveal: 120, threshold: 0.5 })
// 'start'

swipeKeyboard('ArrowRight', { state: 'closed', dir: 'rtl' })
// 'end'

swipeStyle(80, 'start', 'rtl')
// { transform: 'translateX(-80px)' }
```

تستقبل `swipeSettle` قيمة `reveal` موقّعة منطقيًا (موجبة نحو `'start'` وسالبة نحو `'end'`) وسرعة `velocity` موقّعة بالبكسل/مللي ثانية. وفق الترتيب `'end' < 'closed' < 'start'` تكون النتيجة رتيبة غير متناقصة في `reveal` لأي سرعة وخيارات ثابتة.

راجع [مرجع صفّ السحب](/ar/api#swipe-row) لكل الخيارات والقيم المعادة والأنواع.
