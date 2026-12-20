# أعمدة الجداول: التثبيت وتغيير الحجم

شبكة بيانات تثبّت عمودها الأول بـ`left: 0` وتكبّر العمود عند سحب مقبضه إلى اليمين تكون معطوبة في العربية: العمود الأول يقع على اليمين، و`left: 0` تتركه يخرج مع التمرير، والسحب إلى اليسار هو ما يجب أن يكبّره. تحافظ `useTableColumns` و`ColumnResizer` والدوال المساعدة الخالية من Vue على كل إزاحة وكل سحب في إحداثيات سطرية منطقية، فيعمل الجدول نفسه في RTL وLTR.

## تثبيت الأعمدة عند حافة

احفظ عروض الأعمدة في مرجع بترتيب DOM، ومرّر مؤشرات الأعمدة التي تريد تثبيتها عند بداية السطر أو نهايته. انسخ `styles(i)` على كل خلية في العمود `i` — خلية العنوان وخلايا المحتوى معًا — واجعل للجدول تخطيطًا ثابتًا لتقرّر هذه العروض الأعمدة:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTableColumns } from 'vue-rtl-kit'

const widths = ref([160, 120, 240, 100])
const { styles, handleProps } = useTableColumns({
  widths,
  pinned: { start: [0], end: [3] },
  dir: 'rtl',
})
</script>

<template>
  <div class="scroll" dir="rtl">
    <table class="cols">
      <thead>
        <tr>
          <th v-for="(width, i) in widths" :key="i" :style="styles(i, 'header')" scope="col">
            العمود {{ i + 1 }}
            <span v-bind="handleProps(i)" class="col-handle" />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td v-for="(width, i) in widths" :key="i" :style="styles(i)">خانة {{ i + 1 }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
```

```css
.scroll {
  overflow: auto;
  inline-size: 360px;
}
.cols {
  table-layout: fixed;
  width: max-content;
  border-collapse: separate;
  border-spacing: 0;
}
.cols th,
.cols td {
  background: #fff;
}
```

تعيد `styles(i)` قيمة `inline-size` للعمود، ولكل عمود مثبّت `z-index` و`position: sticky` مع الإزاحة المنطقية التي تُبقيه عند حافته: `inset-inline-start` للتثبيت عند البداية و`inset-inline-end` للتثبيت عند النهاية. يُدفع العمود المثبّت عند البداية إلى الداخل بمقدار عروض الأعمدة المثبّتة قبله، فتتراكم عدة أعمدة دون أن تتراكب. ولأن الإزاحات منطقية، تثبّت القيم نفسها العمود الأول على اليسار في LTR وعلى اليمين في RTL دون أي تجاوز بـ`[dir="rtl"]`؛ وتغيير `dir` أثناء التشغيل ينقل الأعمدة المثبّتة معه. أبقِ الاتجاه على الجدول أو حاوي التمرير، لا على الخلايا اللاصقة نفسها.

مرّر `'header'` لخلايا العنوان، أي `styles(i, 'header')`، واترك الوسيط لخلايا الجسم. تحصل الخلية المثبّتة على `z-index: 2` في العنوان و`1` في الجسم، فيبقى العنوان المثبّت فوق خلايا الجسم المثبّتة، ولا تغطي خلية عنوان لاحقة بـ`position: relative` (التي تحمل مقبض تغيير الحجم) العمود المثبّت أثناء التمرير، في RTL وفي LTR. أما خلايا الجسم غير المثبّتة فليست مموضعة وتبقى تحتهما.

استخدم `border-collapse: separate` (الحدود المدمجة تمنع التصاق الخلايا)، وأعطِ الخلايا المثبّتة خلفية، وأبقِ ترتيب DOM منطقيًا — عمود البداية أولًا — ليكتفي `dir` بوضعه.

## تغيير الحجم بالمؤشر ولوحة المفاتيح

اربط `handleProps(i)` بعنصر داخل خلية عنوان العمود `i`. العنصر `role="separator"` قابل للتركيز مع `aria-orientation="vertical"`، والعرض في `aria-valuenow`، والحدود في `aria-valuemin` و`aria-valuemax`، واسم من `label` (افتراضيًا `Column ${i + 1}`). اجعل خلية العنوان في موضع خاص بها (`relative`، أو `sticky` لعمود مثبّت) وضع المقبض عند حافة نهاية السطر فيها:

```css
.col-handle {
  position: absolute;
  inset-block: 0;
  inset-inline-end: -5px;
  inline-size: 10px;
  cursor: col-resize;
}
```

يُؤخذ `dir` من الخيار، ثم من أقرب `<RtlProvider>` أو نطاق `createRtl()`، ثم `'ltr'`. تستخدم عمليات السحب بالمؤشر `setPointerCapture`، فتستمر حركات الفأرة واللمس والقلم في الوصول إلى المقبض خارج صندوقه.

| الإدخال | الإجراء |
| --- | --- |
| السحب | يتبع المؤشر فعليًا: السحب نحو نهاية السطر يكبّر العمود، فاليمين يكبّر في LTR واليسار يكبّر في RTL. يُحصر بين `min` و`max` (`48..600` افتراضيًا). |
| `ArrowLeft` / `ArrowRight` | خطوة واحدة `step` (`8` بكسل) على اتجاه السطر: اليمين يكبّر العمود في LTR ويصغّره في RTL. |
| `PageUp` / `PageDown` | خطوة كبيرة `bigStep` (`32` بكسل) نحو `min` أو `max`، في أي من الاتجاهين. لا يستخدم `Shift` مع الأسهم `bigStep`، بل يتحرك خطوة `step` واحدة كالسهم وحده. |
| `Home` / `End` | القفز إلى `min` / `max`. |
| النقر المزدوج | يعيد عرض ذلك العمود كما كان عند إنشاء الدالة التركيبية، محصورًا في الحدود الحالية. |

تغيير الاتجاه أثناء السحب لا يعيد تفسير الحركة السابقة: يعيد السحب تثبيت نقطة البداية عند العرض الحالي، وتتحرك الحركة اللاحقة وفق الاتجاه الجديد. تُكتب كل حركة في `widths`؛ ويُستدعى `onCommit(width, index)` بعد انتهاء السحب، وبعد كل حركة بلوحة المفاتيح، وبعد إعادة الضبط، وهو موضع حفظ التخطيط. تعيد `reset()` كل الأعمدة، و`reset(i)` عمودًا واحدًا. النموذج الخارج عن `min..max` يُعرض محصورًا عند التركيب دون كتابته.

## مكوّن ColumnResizer

استورد `ColumnResizer` محليًا عندما تفضّل عدم ربط الخصائص بنفسك. يغلّف مقبض عمود واحد ويطلق `update:modelValue` (`v-model`) مع كل عرض جديد؛ وقواعد الاتجاه والمفاتيح وإعادة الضبط بالنقر المزدوج هي نفسها:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ColumnResizer } from 'vue-rtl-kit'

const widths = ref([160, 120])
</script>

<template>
  <table dir="rtl" style="table-layout: fixed; border-collapse: separate">
    <thead>
      <tr>
        <th v-for="(width, i) in widths" :key="i" :style="{ position: 'relative', inlineSize: `${width}px` }">
          العمود {{ i + 1 }}
          <ColumnResizer v-model="widths[i]" :label="`العمود ${i + 1}`" />
        </th>
      </tr>
    </thead>
  </table>
</template>
```

الخصائص هي `modelValue` و`dir` و`min` (`48`) و`max` (`600`) و`step` (`8`) و`bigStep` (`32`) و`label` (افتراضيًا `Resize column`). يحمل المقبض `data-dragging` أثناء السحب، وتصل السمات الممرّرة إليه. وسمة `aria-label` التي تمرّرها تتقدّم على `label` وعلى القيمة الافتراضية. وإذا كانت `step` تساوي `NaN` فلا تفعل مفاتيح الأسهم شيئًا.

## دوال مساعدة خالصة خارج Vue

الدوال `pinOffsets` و`resizeColumn` و`resizeKeyboard` و`fitColumns` خالية من Vue ومن DOM، فيمكنك حساب تخطيط الأعمدة بـTypeScript عادي أو على الخادم.

```ts
import { fitColumns, pinOffsets, resizeColumn, resizeKeyboard } from 'vue-rtl-kit'

pinOffsets([160, 120, 240], { start: [0, 1] })[1] // → { position: 'sticky', insetInlineStart: '160px' }
pinOffsets([160, 120, 240], { end: [2] })[2] // → { position: 'sticky', insetInlineEnd: '0px' }
pinOffsets([160, 120, 240], { start: [0] }, 'rtl')[0] // → { position: 'sticky', insetInlineStart: '0px' }
resizeColumn(200, { startX: 320, currentX: 360 }) // → 240
resizeColumn(200, { startX: 320, currentX: 280, dir: 'rtl' }) // → 240
resizeColumn(200, { startX: 320, currentX: 1000 }) // → 600
resizeKeyboard('ArrowRight', { width: 200 }) // → 208
resizeKeyboard('ArrowRight', { width: 200, dir: 'rtl' }) // → 192
resizeKeyboard('PageDown', { width: 200 }) // → 232
resizeKeyboard('End', { width: 200, max: 400 }) // → 400
fitColumns([300, 200], 450) // → [250, 200]
fitColumns([300, 200], 150) // → [75, 75]
fitColumns([120, 80], 100) // → [50, 50]
fitColumns([120, 80], 40) // → [48, 48]
```

تعيد `pinOffsets(widths, pinned, dir)` كائن `{ position, insetInlineStart?, insetInlineEnd? }` لكل عمود: `'static'` للأعمدة غير المثبّتة، وإزاحة اللصق المتراكمة للمثبّتة. في RTL تقع حافة بداية السطر على اليمين، فتُبقي `insetInlineStart: '0px'` العمود الأول عند الحافة اليمنى. تطبّق `resizeColumn` حركة مؤشر أفقية وتحصر الناتج بين `min` و`max`؛ و`min` الأعلى من `max` يبدّل الاثنين، والعرض أو موضع المؤشر `NaN` يبقيان العرض. تعيد `resizeKeyboard` العرض الجديد أو `null` للمفاتيح التي لا تعالجها؛ ويعيد `End` القيمة `null` عندما لا يكون `max` منتهيًا.

## ملاءمة الأعمدة للحاوي

عندما يكون الجدول أعرض من حاويه، تصغّر `fitColumns(widths, container, { min })` الأعمدة الأعرض أولًا حتى يتسع المجموع، ولا تنزل بأي عمود تحت `min` (`48` افتراضيًا):

```ts
fitColumns([480, 120, 120], 600) // → [360, 120, 120]
fitColumns([480, 120, 120], 400) // → [160, 120, 120]
```

تتقلص الأعمدة المتساوية معًا، والعمود الأضيق أصلًا من `min` يُترك كما هو، والحاوي الذي لا يتّسع لكل الأعمدة عند `min` يحصل عليها كلها عند `min`. لا يُعدّل المدخل أبدًا. وتشغّل `fit(container)` في الدالة التركيبية القاعدة نفسها على `widths` وتكتب الناتج.

## الإتاحة

كل مقبض عنصر `separator` قابل للتركيز قيمته عرض العمود، فمرّر `label` (أو خاصية `label` في المكوّن) بنص عنوان العمود بلغة الواجهة. أعلِن عن تغيّر العرض المعتمد عبر `onCommit`، مثلًا بمنطقة حية مهذّبة. أبقِ ترتيب الأعمدة في DOM منطقيًا ودع `dir` يضعه؛ ولا تعكس الأعمدة لأجل RTL، فذلك يعكس أيضًا ترتيب القراءة على التقنيات المساعدة.

راجع [مرجع أعمدة الجداول](/ar/api#table-columns) لكل خيار وقيمة إعادة وأنواع.
