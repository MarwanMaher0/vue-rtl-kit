# التنقّل داخل الشبكات

تحتاج جداول البيانات والتقاويم وشبكات الصور إلى تنقّل ثنائي الأبعاد بلوحة المفاتيح: تنقل مفاتيح الأسهم بين الصفوف والأعمدة، ويتبع السهمان الأيسر والأيمن اتجاه القراءة. في واجهات RTL تُقرأ الأعمدة من اليمين إلى اليسار، لذا ينتقل `ArrowLeft` إلى العمود التالي ويعود `ArrowRight` إلى العمود السابق.

توفّر `vue-rtl-kit` ثلاث واجهات مبنية على المحرك نفسه:

- `v-grid-focus` (`vGridFocus` / `gridFocusDirective`) — توجيه Vue لجدول أو عنصر شبكة.
- `useGridFocus(containerRef, options)` — دالة تركيبية لـ Vue تتابع الخيارات التفاعلية، وتستعلم عن الخلايا عبر `data-row` و`data-col`، وتركّز على الخلية النشطة، وتعيد المزامنة عند تغيّر الصفوف.
- `nextGridCell(cell, key, options)` و`createGridFocus(options)` — دوال مستقلة عن Vue وآمنة عند الاستيراد أثناء SSR.

## بداية سريعة مع `v-grid-focus`

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { vGridFocus } from 'vue-rtl-kit'

const rows = ref([
  ['الاسم', 'المدينة', 'الحالة'],
  ['سارة', 'الرياض', 'نشط'],
  ['خالد', 'جدة', 'موقوف'],
])
</script>

<template>
  <table dir="rtl" v-grid-focus="{ wrap: 'row' }">
    <tbody>
      <tr v-for="(row, r) in rows" :key="r">
        <td v-for="(cell, c) in row" :key="c" :data-row="r" :data-col="c">
          {{ cell }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
```

تحصل جدول HTML العادي على السمتَين `data-row` و`data-col` من صفوفه وخلاياه، وتعمل الشبكات التي تستخدم `role="row"` و`role="gridcell"` بالطريقة نفسها. وعندما تحمل الخلايا أصلًا `data-row` و`data-col` تُستخدم تلك الإحداثيات. يُبقي التوجيه خلية واحدة فقط على `tabindex="0"` وبقية الخلايا على `tabindex="-1"`. ويقرأ `dir` من أقرب سمة `dir` عند عدم تمرير خيار `dir` صريح. وتُزال المستمعات ومراقب `MutationObserver` عند إلغاء التركيب.

## استخدام الدالة التركيبية

استخدم `useGridFocus(containerRef, options)` عندما تكون الصفوف أو الأعمدة أو الاتجاه تفاعلية، أو عندما تريد سمات خلايا جاهزة للربط:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useGridFocus } from 'vue-rtl-kit'

const grid = ref<HTMLElement | null>(null)
const rows = ref(3)
const cols = ref(4)
const dir = ref<'ltr' | 'rtl'>('rtl')

const focus = useGridFocus(grid, () => ({ rows: rows.value, cols: cols.value, dir: dir.value }))
</script>

<template>
  <div ref="grid" role="grid" :dir="dir">
    <template v-for="row in rows" :key="row">
      <button
        v-for="col in cols"
        :key="col"
        type="button"
        v-bind="focus.attrs({ row: row - 1, col: col - 1 })"
      >
        {{ row }},{{ col }}
      </button>
    </template>
  </div>
</template>
```

تجد الدالة التركيبية الخلايا عبر `[data-row][data-col]`، وتركّز على العنصر النشط بعد كل حركة، وتعيد مزامنة `tabindex` والتركيز عندما تتقلّص الصفوف أو تتغيّر. وعند غياب `dir` تقرأ أقرب سمة `dir` مع كل ضغطة مفتاح، فيعمل تبديل الاتجاه أثناء التشغيل فورًا. وأثناء SSR لا تربط أي شيء وتعيد دوال DOM فارغة آمنة.

## استخدام الدوال المستقلة

للكود غير المعتمد على Vue أو العرض المخصّص، استدعِ `nextGridCell` لحساب الحركة و`createGridFocus` للإبقاء على حالة `tabindex` المتنقل:

```ts
import { createGridFocus, nextGridCell } from 'vue-rtl-kit'

nextGridCell({ row: 1, col: 1 }, 'ArrowLeft', { rows: 3, cols: 3, dir: 'rtl' })
// → { row: 1, col: 2 }

const focus = createGridFocus({ rows: 3, cols: 3, dir: 'rtl' })
focus.move('ArrowLeft')
focus.active
// → { row: 0, col: 1 }
focus.attrs(focus.active)
// → { tabindex: 0, 'data-row': 0, 'data-col': 1 }
```

تعيد `nextGridCell` الخلية التالية أو الخلية نفسها عند الطرف. وتعيد `createGridFocus` الكائن `{ active, move(key, event?), set(cell), onKeydown(event), tabIndexFor(cell), attrs(cell) }` مع محطة Tab واحدة. ولا تستورد أي منهما Vue ولا تلمس DOM.

## خيارات التنقّل

| الخيار | النوع | القيمة الافتراضية | الوصف |
| --- | --- | --- | --- |
| `rows` | `number` | مطلوب | عدد الصفوف. القيمة `0` آمنة وتبقى الحركات في مكانها. |
| `cols` | `number` | مطلوب | عدد الأعمدة في الصف الكامل. |
| `dir` | `'ltr' \| 'rtl'` | `'ltr'` | اتجاه القراءة. يتبادل السهمان الأيسر والأيمن في `'rtl'`. |
| `wrap` | `'none' \| 'row' \| 'grid'` | `'none'` | التوقف عند الأطراف، أو الالتفاف داخل الصف، أو الالتفاف في الصفوف والأعمدة معًا. |
| `skip` | `(cell) => boolean` | — | يحدّد الخلايا المعطّلة؛ ويُتخطّى الصف المعطّل كاملًا. |
| `rowLengths` | `readonly number[]` | `cols` | أطوال مختلفة للصفوف غير المتساوية. |
| `pageSize` | `number` | `1` | عدد الصفوف التي ينتقلها `PageUp` و`PageDown`. |
| `spans` | `(cell) => { rowSpan?, colSpan? }` | — | الخلايا المدموجة؛ تُتخطّى الخلايا المغطّاة مثل المعطّلة. ويُقبل أيضًا كائن مفتاحه `"row,col"`. |

## سلوك لوحة المفاتيح وDOM

| المفتاح | السلوك |
| --- | --- |
| `ArrowLeft` / `ArrowRight` | الانتقال عمودًا واحدًا وفق ترتيب القراءة؛ ويتبادلان في `dir="rtl"`. |
| `ArrowUp` / `ArrowDown` | الانتقال صفًا واحدًا مع الإبقاء على العمود عندما يتوفر في الصف. |
| `Home` / `End` | الانتقال إلى بداية الصف ونهايته وفق ترتيب القراءة مع تخطّي الخلايا المعطّلة. |
| `Ctrl+Home` / `Ctrl+End` | الانتقال إلى أول خلية وآخر خلية في الشبكة. |
| `PageUp` / `PageDown` | القفز بمقدار `pageSize` صفًا. |
| `Tab` | مغادرة الشبكة طبيعيًا؛ وتبقى الخلية النشطة محطة Tab الوحيدة. |
| `Ctrl` / `Meta` / `Alt` / `Shift` | تُتجاهل تركيبات المفاتيح الأخرى عدا `Ctrl+Home` و`Ctrl+End` المذكورين. |
| تركيب IME | يُتجاهل (`isComposing` و`'Process'` و`keyCode === 229`). |

الشبكة `1x1` والصفوف `0` لا تُطلق أخطاء أبدًا: تعيد الحركات الخلية نفسها وتكون `tabIndexFor` مساوية `-1` عند غياب أي خلية. وعندما تتقلّص الصفوف أثناء التركيز على خلية تُحصر الخلية النشطة في أقرب خلية متبقية وينتقل التركيز معها. وتُزيل `skip` الخلايا المعطّلة من كل الحركات بما فيها `Home` و`End` والالتفاف، وتتخطّى الحركات الرأسية الصف المعطّل كاملًا.
