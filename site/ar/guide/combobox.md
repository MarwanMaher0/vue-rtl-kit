# الإكمال التلقائي بالعربية

حقل الإكمال التلقائي المكتوب للإنجليزية ينكسر في العربية مرتين: `label.includes(query)` لا يطابق أبدًا `أَحْمَد` عندما يكتب المستخدم `احمد`، ولا `فَاطِمَة` عندما يكتب `فاطمه`، ولا `١٢٣` عندما يكتب `123`. ومعالج لوحة المفاتيح الذي يعترض كل الأسهم يسرق ArrowLeft وArrowRight — فهذان المفتاحان داخل حقل نصي يحرّكان مؤشر الكتابة، في RTL كما في LTR تمامًا، فلا يعود المستخدم قادرًا على تعديل الاستعلام.

توفّر `vue-rtl-kit` إكمالًا تلقائيًا مبنيًا على الطيّ نفسه المستخدم في [دوال البحث](/ar/guide/fuzzy): أربع دوال مستقلة عن Vue (`comboboxFilter` و`comboboxKeyboard` و`comboboxAria` و`comboboxAnnounce`)، والدالة التركيبية الآمنة مع SSR `useCombobox`، والمكوّن الجاهز `ComboBox`.

## البداية السريعة

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ComboBox } from 'vue-rtl-kit'

const cities = ['أَحْمَد آباد', 'الإسكندرية', 'خالد سيتي', 'فَاطِمَة بور']
const city = ref<string | null>(null)
</script>

<template>
  <ComboBox
    v-model="city"
    :items="cities"
    dir="rtl"
    label="المدينة"
    placeholder="اكتب اسم المدينة"
  >
    <template #option="{ label, active }">
      <strong :data-active="active">{{ label }}</strong>
    </template>
  </ComboBox>
</template>
```

تصفّي الكتابة القائمة بالطيّ العربي، ويتنقّل ArrowDown/ArrowUp بين الخيارات، ويثبّت Enter الخيار النشط، وتُكتب تسمية الخيار المختار في الحقل. يستقبل `v-model` العنصر الأصلي، ويحمل الحدث `select` القيمة `(item, index)` حيث الفهرس في مصفوفة المصدر. يستقبل المنفذ `#option` القيم `{ item, index, label, active, selected }`. وتتموضع القائمة المنبثقة بخصائص منطقية (`inset-inline-start` و`inset-block-start`) فتفتح في الجهة الصحيحة في الاتجاهين، ويُعرض محتوى الخيارات نصًا — دون `v-html` أبدًا.

## التصفية دون Vue

تعيد `comboboxFilter(items, query, options)` أزواج `{ item, index }` بترتيب المصدر. يُطوى الطرفان أولًا عبر `foldSearchText`، فلا تمنع الحركات ولا التطويل ولا أشكال الألف والهمزة ولا التاء المربوطة ولا الألف المقصورة ولا الحروف الفارسية ولا الأرقام العربية الهندية / الفارسية المطابقةَ أبدًا.

```ts
import { comboboxFilter } from 'vue-rtl-kit'

comboboxFilter(['أَحْمَد', 'خالد', 'فَاطِمَة'], 'احمد') // → [{ item: 'أَحْمَد', index: 0 }]
comboboxFilter(['١٢٣ شارع', '٤٥٦ طريق'], '123', { mode: 'prefix' }) // → [{ item: '١٢٣ شارع', index: 0 }]
comboboxFilter(['محمود', 'خالد', 'محمد'], 'محمود', { mode: 'fuzzy' }) // → [{ item: 'محمود', index: 0 }, { item: 'محمد', index: 2 }]
comboboxFilter(['أحمد', 'خالد'], '') // → [{ item: 'أحمد', index: 0 }, { item: 'خالد', index: 1 }]
comboboxFilter(['أحمد', 'خالد'], '\u064B\u064C\u064D') // → [{ item: 'أحمد', index: 0 }, { item: 'خالد', index: 1 }]
```

| الخيار | النوع | الافتراضي | الوصف |
| --- | --- | --- | --- |
| `getLabel` | `(item, index) => string \| null \| undefined` | العنصر نفسه، وإلا خاصيته النصية `label` أو `name` أو `text` | قراءة النص القابل للبحث من العنصر. |
| `mode` | `'contains' \| 'prefix' \| 'fuzzy'` | `'contains'` | مقطع مطوي في أي موضع، أو بداية مطويّة، أو ترتيب متسامح مع الأخطاء عبر `fuzzyMatch` (عتبة `0.6` وحد أدنى لطول الاستعلام المطوي `2`) يُعاد ترتيبه وفق المصدر. |
| `limit` | `number` | `50` | الحد الأقصى لعدد النتائج؛ وما دون `1` يعيد `[]`. |

الاستعلام الفارغ — أو ما يتلاشى بالطيّ إلى لا شيء، مثل الحركات وحدها `ًٌٍ` — يسرد كل العناصر حتى `limit`. وتُتجاوز عناصر `null` و`undefined`، ولا ترمي الدالة أخطاءً أبدًا.

## لوحة المفاتيح

`comboboxKeyboard(key, state)` آلة حالة نقية: تقرأ `{ open, active, count, disabled, autoSelect, composing }` وتعيد `{ open, active, commit, close }` الواجب تطبيقها. والمفاتيح غير المعالَجة تعيد الحالة كما هي، فتقرّر أنت استدعاء `preventDefault()` من عدمه. مرّر `'Alt+ArrowDown'` لاختصار Alt.

```ts
import { comboboxKeyboard } from 'vue-rtl-kit'

comboboxKeyboard('ArrowDown', { open: false, active: null, count: 3 }) // → { open: true, active: null, commit: false, close: false }
comboboxKeyboard('ArrowDown', { open: true, active: 2, count: 3 }) // → { open: true, active: 0, commit: false, close: false }
comboboxKeyboard('ArrowLeft', { open: true, active: 1, count: 3 }) // → { open: true, active: 1, commit: false, close: false }
comboboxKeyboard('Enter', { open: true, active: 1, count: 3 }) // → { open: false, active: 1, commit: true, close: true }
comboboxKeyboard('Escape', { open: true, active: 1, count: 3 }) // → { open: false, active: 1, commit: false, close: true }
```

| المفتاح | السلوك |
| --- | --- |
| `ArrowDown` | يفتح القائمة، أو ينتقل إلى الخيار المتاح التالي مع الالتفاف. |
| `ArrowUp` | يفتح القائمة، أو ينتقل إلى الخيار المتاح السابق مع الالتفاف. |
| `Alt+ArrowDown` | يفتح القائمة دون تحريك. |
| `Home` / `End` | أول / آخر خيار متاح، أثناء الفتح فقط. |
| `Enter` | يثبّت (`commit: true` و`close: true`) فقط أثناء الفتح مع خيار نشط غير معطّل؛ وإلا يُترك للنموذج. |
| `Escape` | يغلق أولًا مع إبقاء `active`، ثم يمسح `active` في الضغطة التالية. ومع عدم وجود قائمة مفتوحة أو خيار نشط لا يُعالَج. |
| `ArrowLeft` / `ArrowRight` | لا يُعترضان أبدًا في أي اتجاه: يحرّكان مؤشر الكتابة، في RTL كما في LTR. |
| تركيب IME | `composing: true` لا يعالج شيئًا. |

تتجاوز كل حركة فهارس `disabled`؛ وقائمة بلا خيارات متاحة تُبقي `active` كما هو، وفهرس `active` الخارج عن `0..count - 1` (تغيّرت العناصر أثناء الفتح) يُعامَل كغير مضبوط. ومع `autoSelect: true` يفعّل الفتح بـArrowDown أو Alt+ArrowDown أول خيار متاح، وبـArrowUp آخره.

## ربط ARIA

تعيد `comboboxAria({ id, open, active, label, multiple })` نمط combobox في ARIA 1.2 على ثلاث مجموعات. يبقى التركيز على الحقل؛ ويُعلن الخيار النشط عبر `aria-activedescendant`، لا عبر تركيز DOM.

```ts
import { comboboxAria } from 'vue-rtl-kit'

const { inputProps, listboxProps, optionProps } = comboboxAria({ id: 'city', open: true, active: 0, label: 'المدينة' })
inputProps['aria-controls'] // → 'city-listbox'
inputProps['aria-activedescendant'] // → 'city-option-0'
listboxProps.role // → 'listbox'
optionProps(0, true).id // → 'city-option-0'
optionProps(1, false, true)['aria-disabled'] // → 'true'
```

يحمل الحقل `role="combobox"` و`aria-expanded` و`aria-controls` و`aria-autocomplete="list"` و`aria-activedescendant` فقط أثناء الفتح مع خيار نشط. وتحمل القائمة المعرّف المطابق و`role="listbox"`، إضافة إلى `aria-multiselectable="true"` عند `multiple`. وتعيد `optionProps(index, selected, disabled)` معرّف الخيار و`role="option"` و`aria-selected` و`aria-disabled="true"` عند التعطيل. وتصبح `label` تسمية `aria-label` على الحقل والقائمة معًا.

## الإعلانات

تكتب `comboboxAnnounce(count, locale)` نص المنطقة الحيّة بالعدد العربي الصحيح عبر `formatCount`: المفرد للعدد 1، والمثنى للعدد 2، و`{n} نتائج` للأعداد 3–10 و`{n} نتيجة` للعدد 11 فما فوق، بأرقام عربية هندية (ما لم يسمّ وسم اللغة نظام أرقام آخر) وعزل Unicode حول الرقم. ويعلن الصفر `لا توجد نتائج` (و`No results` لغيرها) فلا تبقى القائمة الفارغة صامتة؛ وتعيد الأعداد السالبة وغير المنتهية `''` — فالمنطقة الحيّة الفارغة لا تعلن شيئًا.

```ts
import { comboboxAnnounce } from 'vue-rtl-kit'

comboboxAnnounce(1, 'ar') // → 'نتيجة واحدة'
comboboxAnnounce(2, 'ar') // → 'نتيجتان'
comboboxAnnounce(11, 'ar') // → '\u2068١١\u2069 نتيجة'
comboboxAnnounce(0, 'ar') // → 'لا توجد نتائج'
comboboxAnnounce(1, 'en') // → '\u20681\u2069 result'
```

## وسوم مخصّصة مع useCombobox

اربط الدالة التركيبية بحقلك وقائمتك عندما تحتاج تحكمًا كاملًا بالوسوم:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useCombobox } from 'vue-rtl-kit'

const users = ['أَحْمَد', 'إبراهيم', 'خالد', 'فَاطِمَة']
const query = ref('')
const picked = ref<string | null>(null)

const { filtered, open, inputProps, listboxProps, optionProps, announcement } = useCombobox({
  items: users,
  query,
  value: picked,
  dir: 'rtl',
  onSelect: (item) => {
    picked.value = item
    query.value = item
  },
})
</script>

<template>
  <div dir="rtl">
    <input v-bind="inputProps" aria-label="المستخدمون">
    <div v-if="open" v-bind="listboxProps">
      <div v-for="(entry, index) in filtered" :key="entry.index" v-bind="optionProps(index)">
        {{ entry.item }}
      </div>
    </div>
    <span role="status" aria-live="polite">{{ announcement }}</span>
  </div>
</template>
```

تتابع `filtered` القيم `items` و`query` و`mode` تفاعليًا. وتفتح الكتابة القائمة وتصفّر الخيار النشط؛ ويُحدَّث مرجع `query` القابل للكتابة عند الإدخال، بينما يبقىGetter للقراءة فقط. ويُمرَّر الخيار النشط إلى العرض عبر `scrollIntoView({ block: 'nearest' })` بعد كل تحديث للـDOM، في جهة العميل فقط. وعندما تتغيّر العناصر والخيار نشط، يتبع التمييز العنصر نفسه إلى موضعه الجديد ويُمسح إن اختفى العنصر؛ ولا ينتقل بصمت إلى عنصر آخر. ويغلق فقدُ التركيز ومفتاح `Tab` والضغطُ خارج الحقل والقائمة القائمةَ المنبثقة، أما النقر على خيار فلا يغلقها (يُمنع `mousedown` فيبقى التركيز في الحقل). ويُطبَّق إدخال IME عند `compositionend`، ويُعدّ `keyCode` 229 تركيبًا. و`announcement` هو `comboboxAnnounce` بلغة الخيار `locale` وإلا بلغة أقرب نطاق `<RtlProvider>` / `createRtl()` أثناء فتح القائمة؛ وتُرقَّم المعرّفات لكل تطبيق فتتطابق مخرجات العرض على الخادم. وكل المستمعات مربوطة عبر الخصائص المعادة، فتزيلها إلغاء التركيب، ولا يلمس شيء الـDOM على الخادم.

## الحالات الحدّية

- **تغيّر العناصر أثناء الفتح:** تُعاد حساب القائمة المصفّاة، ويُصفَّر الفهرس النشط الذي تجاوز النهاية الجديدة إلى `null` بدل أن يشير إلى خيار خاطئ.
- **استعلام من حركات فقط:** `ًٌٍ` يتلاشى بالطيّ إلى لا شيء فيسرد كل العناصر، تمامًا كالاستعلام الفارغ، في كل الأوضاع.
- **الأعداد 0 و1 و2 و11:** الإعلان هو `''` و`نتيجة واحدة` و`نتيجتان` و`'\u2068١١\u2069 نتيجة'` — وليس `{n} نتائج` مجرّدة لكل عدد.
- **تحرير المؤشر في RTL:** يصل ArrowLeft وArrowRight إلى الحقل دائمًا، فيستطيع المستخدم تصحيح خطأ إملائي دون إغلاق القائمة أو فقدان الخيار النشط.

راجع [واجهات الإكمال التلقائي](/ar/api#combobox) للاطلاع على تواقيع TypeScript الكاملة.