# عرض الشجرة

تحتاج شجرة المجلدات إلى أكثر من [التركيز المتنقّل](/ar/guide/roving-focus). فقد يفتح السهم الأفقي مجلدًا أو ينقلك إلى داخله أو يطويه أو يعيدك إلى المجلد الأب. في الواجهة العربية تفتح المجلد بالسهم **ArrowLeft** وفي الإنجليزية بالسهم **ArrowRight**. أبقِ ترتيب البيانات كما هو في الاتجاهين.

## عرض شجرة {#component}

استورد `TreeView` محليًا. أعطِ كل عقدة معرّفًا `id` ثابتًا، نصًا أو رقمًا، لا يتكرّر في الشجرة كلها. إذا غابت مصفوفة `children` أو كانت فارغة فالعقدة ورقة بلا أبناء. سمِّ الشجرة باستخدام `aria-label` أو `aria-labelledby`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TreeView } from 'vue-rtl-kit'

const nodes = [
  { id: 'ملفات', children: [{ id: 'تقرير' }, { id: 'فاتورة' }] },
  { id: 'صور', children: [{ id: 'شعار' }] },
]
const expanded = ref<string[]>([])
const active = ref<string | null>('ملفات')
</script>

<template>
  <TreeView :nodes="nodes" v-model:expanded="expanded" v-model:active="active"
    dir="rtl" aria-label="المستندات">
    <template #label="{ row }">
      <span v-if="row.hasChildren" aria-hidden="true">{{ row.expanded ? '−' : '+' }}</span>
      {{ row.id }}
    </template>
  </TreeView>
</template>
```

تستقبل فتحة `label` القيمة `{ row }`. يظهر المعرّف افتراضيًا كنص لا كشيفرة HTML. تجنّب العناصر التفاعلية داخل التسمية ليكون للمفتاح Tab موضع توقّف واحد في الشجرة. تعتمد إزاحة الصفوف على `padding-inline-start`. حدّد `dir` صراحةً أو اترك المكوّن يرث الاتجاه من أقرب `RtlProvider` أو سياق `createRtl()`. عند غيابهما يكون الاتجاه LTR.

يحتفظ `expanded` بمعرّفات الفروع المفتوحة في مصفوفة أو مجموعة Set. أمّا `active` فهو معرّف الصف الذي عليه التركيز، وليس الاختيار. يمكنك إغفال أيّ من النموذجين ليديره المكوّن. النقر على صف يختاره ويفتح فرعه أو يطويه إن كان له أبناء. استمع إلى `@select` لتلقّي المعرّف المختار.

## لوحة المفاتيح والتركيز {#keyboard}

| LTR | RTL | الإجراء |
| --- | --- | --- |
| `ArrowRight` | `ArrowLeft` | فتح فرع مطوي أو الانتقال إلى أول أبناء الفرع المفتوح. لا حركة عند الورقة. |
| `ArrowLeft` | `ArrowRight` | طيّ الفرع المفتوح وإلا فالانتقال إلى الأب إن وُجد. |
| `ArrowDown` / `ArrowUp` | نفسه | الانتقال صفًا ظاهرًا واحدًا دون الالتفاف عند الطرفين. |
| `Home` / `End` | نفسه | نقل التركيز إلى أول صف ظاهر أو آخره. |
| `*` | نفسه | فتح الفروع المطويّة التي لها الأب نفسه، بما فيها الفرع النشط. |
| `Enter` / `Space` | نفسه | اختيار الصف النشط. |

للصف النشط وحده `tabindex="0"`. عند طيّ فرع يحتوي على الصف النشط ينتقل التركيز إلى ذلك الفرع. عند حذف الصف النشط ينتقل إلى أول صف ظاهر. ليس للشجرة الفارغة موضع توقّف وتكون قيمة المعرّف النشط `null`.

## عناصر مخصّصة {#composable}

مرّر ثلاثة مراجع إلى `useTreeFocus`. يقبل `dir` مرجعًا أو دالّة قراءة. اربط `containerProps` مرة واحدة، فهي تتضمّن `role="tree"` و`dir` ومعالج `onKeydown` المُعاد. اربط `itemProps(id)` بما فيها دالّة المرجع بالعنصر الذي يتلقّى التركيز فعليًا.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTreeFocus } from 'vue-rtl-kit'

const nodes = ref([{ id: 'صور', children: [{ id: 'شعار' }] }])
const expanded = ref(new Set<string>())
const active = ref<string | null>(null)
const selected = ref<string>()
const { rows, containerProps, itemProps } = useTreeFocus({
  nodes, expanded, active, dir: () => 'rtl',
  onSelect: id => { selected.value = id },
})
</script>

<template>
  <div v-bind="containerProps" aria-label="المجلدات">
    <div v-for="row in rows" :key="row.id" v-bind="itemProps(row.id)"
      :style="{ paddingInlineStart: `${row.level - 1}em` }">
      {{ row.id }}
    </div>
  </div>
  <output>{{ selected }}</output>
</template>
```

يتبع التركيز تغييرات `active` بعد أن تحدّث Vue عناصر الصفحة. انتظر `nextTick()` قبل قراءته. تتولّى Vue ربط الأحداث وتنظيفها عند إلغاء التركيب. يعمل المكوّن والدالّة عند العرض على الخادم أيضًا.

## من دون Vue {#helpers}

```ts
import { treeAria, treeFlatten, treeKeyboard } from 'vue-rtl-kit'

const nodes = [{ id: 'docs', children: [{ id: 'notes' }] }]
const rows = treeFlatten(nodes, ['docs'])
treeKeyboard('ArrowLeft', { rows, activeId: 'docs', dir: 'rtl' })?.activeId // → 'notes'
treeKeyboard(' ', { rows, activeId: 'notes', selectionMode: 'multiple' })?.toggle // → 'notes'
treeAria(rows[1]!, { selected: false, label: 'Notes' })['aria-level'] // → 2
```

- تمرّ `treeFlatten` على العقد الظاهرة بترتيب العمق أولًا وتتخطّى المعرّفات المتكرّرة لتفادي الدوران. لكل صف `id` و`parentId` (قيمته `null` للجذور) و`level` (من 1) و`index` (من 0) و`hasChildren` و`expanded` و`setSize` و`posInSet` (من 1 بين الإخوة).
- تعيد `treeKeyboard` القيمة `null` للشجرة الفارغة أو المفتاح غير المدعوم. وإلا فطبّق `activeId` وأضف المعرّفات في `expand` واحذف ما في `collapse`. يحمل كلّ من `select` و`toggle` معرّفًا أو `null`. في وضع `multiple` يبدّل مفتاح المسافة حالة الاختيار. تكون `none` صحيحة لمفتاح مدعوم لا يغيّر شيئًا، كالسهم للأعلى عند أول صف.
- تعيد `treeAria` السمات `role="treeitem"` و`aria-level` و`aria-setsize` و`aria-posinset` و`aria-selected` واختياريًا `aria-label`. تُضاف `aria-expanded` إلى الفروع فقط كي لا يصف قارئ الشاشة الأوراق بأنها مجلدات مطويّة.
