# الألواح القابلة لتغيير الحجم

الشريط الجانبي الذي يكبر عندما تسحب فاصله إلى اليمين معطوب لنصف مستخدميك: في الواجهة العربية يقع الشريط الجانبي على اليمين، وسحبه إلى اليسار هو ما يجب أن يجعله يكبر. يحافظ `SplitPane` و`useSplitter` ودوال التقسيم المساعدة الخالية من Vue على اللوح الأول عند بداية السطر، ويحسبان كل سحب وكل سهم وفق اتجاه القراءة، فيعمل الكود نفسه في RTL وLTR.

## إضافة لوح مقسّم

استورد `SplitPane` محليًا واربط `v-model:size` بحجم لوح البداية بالبكسل. يُعرض منفذ `start` عند بداية السطر — يسارًا في LTR ويمينًا في RTL وفي الأعلى عند التقسيم الرأسي — ويملأ منفذ `end` بقية المساحة. لا حاجة إلى أي إضافة.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { SplitPane } from 'vue-rtl-kit'

const sidebar = ref(240)
</script>

<template>
  <SplitPane v-model:size="sidebar" :min="160" :max="480" label="التنقل" style="block-size: 420px">
    <template #start>
      <nav aria-label="التنقل">قائمة التنقل</nav>
    </template>
    <template #end>
      <main>محتوى الصفحة</main>
    </template>
  </SplitPane>
</template>
```

يرصّ المكوّن الألواح بشبكة CSS يتبع مسارها الأول سمة `dir` في الحاوي، فالموضع منطقي: لا تدخل أنماط `left`/`right` في الأمر، وتغيير الاتجاه ينقل لوح البداية إلى الجهة الأخرى دون إعادة عرض محتواك. حدّد للحاوي حجمًا كتليًا (ارتفاعًا) بنفسك؛ وتتجوّل الألواح كل على حدة مع `overflow: auto`.

الفاصل عنصر `role="separator"` قابل للتركيز مع `tabindex="0"` و`aria-valuenow` و`aria-valuemin` و`aria-valuemax` و`aria-orientation`، ويصبح ما تمرّره في `label` هو `aria-label`. نسّقه عبر `.rtl-split-separator`، واستخدم سمة `data-dragging` على الحاوي لتحييد الألواح أثناء السحب:

```css
.rtl-split-separator {
  background: #d0d7de;
  border-radius: 4px;
}
.rtl-split[data-dragging] .rtl-split-start,
.rtl-split[data-dragging] .rtl-split-end {
  pointer-events: none;
}
```

احذف `size` ليدير المكوّن حجمه داخليًا بدءًا من `200`. النموذج الخارج عن `min..max` يُعرض محصورًا عند التركيب دون إطلاق أي حدث؛ وأول تفاعل يكتب قيمة داخل الحدود. تقلب `orientation="vertical"` الألواح فوق بعضها وتحوّل الشبكة إلى صفوف؛ وعندها لا يؤثر اتجاه الكتابة في السحب.

## سلوك لوحة المفاتيح والمؤشر

يتعامل الفاصل مع السحب بالمؤشر (الفأرة واللمس والقلم، عبر التقاط المؤشر)، ومع لوحة المفاتيح، ومع النقر المزدوج لإعادة الضبط. يُؤخذ `dir` من الخاصية، ثم من أقرب `<RtlProvider>` أو نطاق `createRtl()`، ثم `'ltr'`.

| الإدخال | الإجراء |
| --- | --- |
| السحب | يحرّك الفاصل مع المؤشر فعليًا: اليمين يكبّر لوح البداية في LTR، واليسار يكبّره في RTL، والأسفل يكبّر اللوح العلوي في التقسيم الرأسي. يُحصر بين `min` و`max`. |
| `ArrowLeft` / `ArrowRight` | خطوة واحدة `step` (`16` بكسل) على اتجاه السطر. اليسار يكبّر لوح البداية في RTL واليمين يكبّره في LTR. يُتجاهلان في التقسيم الرأسي. |
| `ArrowUp` / `ArrowDown` | خطوة واحدة في التقسيم الرأسي فقط: الأسفل يكبّر اللوح العلوي والأعلى يصغّره. |
| `PageUp` / `PageDown` | خطوة كبيرة `bigStep` (`64` بكسل) نحو بداية النطاق أو نهايته، في أي من الاتجاهين، دون انعكاس. |
| `Home` / `End` | القفز إلى `min` / `max`. لا يفعل `End` شيئًا عندما لا يكون `max` منتهيًا. |
| `Enter` | يبدّل `collapsedSize` عند ضبطه: يطوي إلى تلك القيمة، ثم يعود إلى `min` (أو `max` عندما يساوي `min` حجم الطي). |
| النقر المزدوج | يعيد الحجم الذي أُنشئ به الفاصل، محصورًا في الحدود الحالية. |

تغيير الاتجاه أثناء السحب لا يعيد تفسير الحركة السابقة: يعيد السحب تثبيت نقطة البداية عند الحجم الحالي، وتتحرك الحركة اللاحقة وفق الاتجاه الجديد. يعمل السحب باللمس لأن الفاصل يضبط `touch-action: none`؛ والمؤشر الملغى ينهي السحب دون اعتماد.

## بناء فاصل خاص بك

استخدم `useSplitter` عندما تملك الوسوم بنفسك. مرّر مرجع `size` قابلًا للكتابة واربط `separatorProps` بعنصر الفاصل؛ فهو يحمل الدور وtabindex وقيم ARIA وأنماط السحب وكل مستمعات المؤشر ولوحة المفاتيح. تُربط المستمعات عبر Vue، فتُزال كلها عند فك التركيب، وينتهي السحب النشط عند التخلص من نطاق التأثير الخاص بالمكوّن. لا يلمس الإعداد أي DOM، فهو آمن مع SSR.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSplitter } from 'vue-rtl-kit'

const size = ref(240)
const { separatorProps, dragging } = useSplitter({
  size,
  min: 160,
  max: 480,
  snap: [240, 320],
  collapsedSize: 0,
  label: 'التنقل',
})
</script>

<template>
  <div dir="rtl" lang="ar" class="layout" :style="{ gridTemplateColumns: `${size}px 8px 1fr` }">
    <nav aria-label="التنقل">قائمة التنقل</nav>
    <div v-bind="separatorProps" :data-dragging="dragging || undefined" />
    <main>محتوى الصفحة</main>
  </div>
</template>
```

تسرد `snap` الأحجام التي يلتقط إليها السحب بالمؤشر ضمن `snapThreshold` بكسل (افتراضيًا `8`)؛ ولا تلتقط حركات لوحة المفاتيح. يُستدعى `onCommit(size)` بعد انتهاء السحب، وبعد كل حركة لوحة مفاتيح، وبعد إعادة الضبط بالنقر المزدوج — استخدمه لحفظ التخطيط. تقبل `step` و`bigStep` و`collapsedSize` و`min` و`max` و`dir` و`orientation` و`label` قيمة أو مرجعًا أو دالة.

## دوال مساعدة خالصة خارج Vue

الدوال `splitSize` و`splitKeyboard` و`snapSize` و`separatorAria` خالية من Vue ومن DOM، فيمكنك قيادة مقسّم مخصّص بـTypeScript عادي أو اختبار حسابات التخطيط على الخادم.

```ts
import { separatorAria, snapSize, splitKeyboard, splitSize } from 'vue-rtl-kit'

splitSize({ size: 200, delta: 30 }) // → 230
splitSize({ size: 200, delta: -30, dir: 'rtl' }) // → 230
splitSize({ size: 200, delta: 30, dir: 'rtl' }) // → 170
splitSize({ size: 200, delta: 40, orientation: 'vertical', dir: 'rtl' }) // → 240
splitSize({ size: 200, delta: -500, min: 120, max: 480 }) // → 120
splitSize({ size: 200, delta: 500, min: 480, max: 120 }) // → 480
splitKeyboard('ArrowLeft', { size: 200, dir: 'rtl' }) // → 216
splitKeyboard('ArrowRight', { size: 200, dir: 'rtl' }) // → 184
splitKeyboard('ArrowDown', { size: 200, orientation: 'vertical' }) // → 216
splitKeyboard('PageDown', { size: 200 }) // → 264
splitKeyboard('Home', { size: 200, min: 120, max: 480 }) // → 120
splitKeyboard('End', { size: 200, min: 120, max: 480 }) // → 480
splitKeyboard('Enter', { size: 300, min: 120, collapsedSize: 0 }) // → 0
splitKeyboard('Enter', { size: 0, min: 120, collapsedSize: 0 }) // → 120
snapSize(297, [200, 300, 400]) // → 300
snapSize(280, [200, 300, 400]) // → 280
separatorAria(240, { min: 120, max: 480, label: 'Sidebar' }) // → { role: 'separator', 'aria-valuemin': 120, 'aria-orientation': 'horizontal', 'aria-valuenow': 240, 'aria-valuemax': 480, 'aria-label': 'Sidebar' }
```

تطبّق `splitSize` إزاحة مؤشر فعلية على لوح البداية وتحصر الناتج؛ و`min` الأعلى من `max` يبدّل الاثنين، والحجم أو الإزاحة `NaN` يبقيان الحجم كما هو. تعيد `splitKeyboard` الحجم الجديد أو `null` للمفاتيح التي لا تعالجها. تختار `snapSize` أقرب نقطة ضمن العتبة، وتُبقي النقطة الأسبق عند التعادل. تحذف `separatorAria` السمة `aria-valuemax` عندما لا يكون الحد الأعلى منتهيًا، و`aria-valuenow` عندما يكون الحجم `NaN`.

## الإتاحة

يتبع الفاصل نمط مقسّم النوافذ في WAI-ARIA: فهو `separator` قابل للتركيز قيمته حجم لوح البداية، واسمه اسم ذلك اللوح. مرّر `label` لينطق قارئ الشاشة بشيء ذي معنى، مثل اسم معلم التنقّل. أبقِ ترتيب الألواح في DOM منطقيًا — البداية أولًا — ودع `dir` يتولّى الموضع المرئي؛ ولا تعكس DOM أبدًا لأجل RTL، فذلك يعكس أيضًا ترتيب القراءة على التقنيات المساعدة.

راجع [مرجع الألواح المقسّمة](/ar/api#splitter) لكل خيار وقيمة إعادة وأنواع.
