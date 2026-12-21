# لوحات كانبان في RTL

تنكسر لوحة الكانبان في RTL حين تُرتَّب الأعمدة بإزاحات مادية، أو حين تُقرأ الأسهم من اليسار إلى اليمين. يحافظ `KanbanBoard` على ترتيب منطقي للبيانات — العمود الأول هو بداية السطر، يضعه المتصفح على اليمين في RTL وعلى اليسار في LTR — ويعكس الأسهم الأفقية مع الاتجاه. أما ترتيب البطاقات داخل العمود فلا يتغيّر مع الاتجاه.

## عرض لوحة {#component}

استورد `KanbanBoard` محليًا. القيمة `columns` مصفوفة من مصفوفات البطاقات بترتيب منطقي، وتمنح `names` كل عمود اسمه الميسّر. يرسم المكوّن عنصر `div.rtl-board` فيه `div.rtl-board-column` لكل عمود، و`div.rtl-board-column-header`، وقائمة `div.rtl-board-cards`، و`div.rtl-board-card` لكل بطاقة قابلًا للتركيز.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { KanbanBoard } from 'vue-rtl-kit'

const columns = ref([
  ['تصميم الواجهة', 'مراجعة الكود'],
  ['كتابة الاختبارات'],
  [],
])
const names = ['قائمة الانتظار', 'قيد التنفيذ', 'مكتمل']
</script>

<template>
  <KanbanBoard v-model:columns="columns" :names="names" dir="rtl" aria-label="المهام">
    <template #column="{ name, cards }">
      <h2>{{ name }} <small>({{ cards.length }})</small></h2>
    </template>
    <template #card="{ card, grabbed }">
      <span dir="auto">{{ card }}</span>
      <span v-if="grabbed" aria-hidden="true">✋</span>
    </template>
  </KanbanBoard>
</template>

<style>
.rtl-board {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}

.rtl-board-column {
  inline-size: 16rem;
}

.rtl-board-card[data-grabbed='true'] {
  outline: 2px dashed currentColor;
}
</style>
```

تستقبل فتحة `column` القيمة `{ index, name, cards }` وتملأ الترويسة؛ ومن دونها تعرض الترويسة اسم العمود. وتستقبل فتحة `card` القيمة `{ card, col, row, grabbed }`؛ ومن دونها تُعرض البطاقة نصًا لا شيفرة HTML. تسمّي `getLabel` البطاقة في الإعلانات، وتختار `locale` لغتها. أما السمات مثل `aria-label` فتنتقل إلى عنصر اللوحة.

لا يشحن المكوّن أي ورقة أنماط، لكن جذر اللوحة يحمل تخطيطًا مضمنًا `display: flex; align-items: flex-start`، فتقف الأعمدة جنبًا إلى جنب ويكون العمود الأول عند بداية السطر (يمينًا في RTL) من دون أي CSS. يمكنك تجاوزه بـ`style` أو `class` على اللوحة (مثل `display: grid`) واترك سمة `dir` تعكس الاتجاه. حدّد `dir` صراحةً أو اترك المكوّن يرث الاتجاه من أقرب `RtlProvider` أو سياق `createRtl()`؛ وعند غيابهما تكون اللوحة LTR.

يُصدر التثبيت الحدث `move` بالقيمة `{ from, to, card, board }`، حيث `from` و`to` خليتان `{ col, row }` و`board` هي اللوحة كلها بعد النقل. ويُصدر التثبيت نفسه الحدث `update:columns` باللوحة الجديدة، فيكفي `v-model:columns="columns"` لإبقاء مصفوفتك متزامنة من دون معالج `onMove` (ولا يُصدر Escape أيًّا منهما). يحتفظ المكوّن بتلك اللوحة أيضًا، فيعمل من دون تحكم خارجي؛ وتمرير مصفوفة `columns` جديدة يستبدلها.

## لوحة المفاتيح والتركيز {#keyboard}

| المفتاح | الإجراء |
| --- | --- |
| الأسهم | تحريك التركيز. يتبع اليمين واليسار الاتجاه: في RTL ينتقل ArrowLeft إلى العمود التالي وArrowRight إلى السابق. |
| `Space` أو `Enter` | التقاط البطاقة التي عليها التركيز، أو تثبيت البطاقة الملتقطة في موضعها. |
| الأسهم أثناء التقاط بطاقة | تحريك تلك البطاقة عبر معاينة للوحة، والتركيز يتبعها. |
| `Escape` | إعادة البطاقة الملتقطة إلى موضع التقاطها وإعلان ذلك. |

يُحصر الصف في البطاقات التي يملكها العمود المقصود فعلًا، فالانتقال إلى عمود أقصر ينتهي عند آخر بطاقته، والعمود الفارغ عند الصف `0`. أما الأعلى والأسفل فيبقيان داخل العمود ويتوقفان عند أول بطاقته وآخرها.

للخلية التي عليها التركيز وحدها `tabindex="0"`، ولبقية البطاقات `-1`، فلللوحة موضع توقّف واحد. والعمود الفارغ لا بطاقة فيه للتركيز، فيأخذ عنصر العمود نفسه موضع التوقّف. النقر على بطاقة أو التركيز عليها ينقل خلية التركيز إليها، والنقر على بطاقة أخرى أثناء التقاط واحدة يعيد البطاقة الملتقطة أولًا.

يُكتب كل التقاط ونقل وتثبيت وإلغاء في منطقة إعلان مهذّبة داخل اللوحة هي `div.rtl-board-announcement`، بالإنجليزية أو العربية. يُعزل اسم البطاقة واسم العمود بعزل Unicode، فيحتفظ عنوان البطاقة اللاتيني باتجاهه داخل جملة عربية، وتستخدم المواضع أرقام اللغة: العربية الهندية للعربية ما لم تسمِ الوسم نظام أرقام آخر.

## عناصر مخصّصة {#composable}

تحمل `useBoard` الحالة نفسها من دون المكوّن. مرّر `columns` مرجعًا أو دالّة قراءة أو مصفوفة عادية؛ ويُحدَّث المرجع القابل للكتابة باللوحة الجديدة عند التثبيت. اربط `onKeydown` بالعنصر الذي يحتوي البطاقات، واعرض `board.value` أي الأعمدة بعد تطبيق المعاينة.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useBoard } from 'vue-rtl-kit'

const columns = ref([['a', 'b'], ['c'], []])
const { board, focus, grabbed, announcement, onKeydown } = useBoard({
  columns,
  names: ['Backlog', 'Doing', 'Done'],
  dir: () => 'rtl',
  onMove: ({ from, to, board }) => console.log(from, to, board),
})
</script>

<template>
  <div class="board" dir="rtl" @keydown="onKeydown">
    <section v-for="(cards, col) in board" :key="col">
      <div
        v-for="(card, row) in cards"
        :key="card"
        :tabindex="focus.col === col && focus.row === row ? 0 : -1"
        :data-grabbed="grabbed && grabbed.col === col && grabbed.row === row ? 'true' : undefined"
      >
        {{ card }}
      </div>
    </section>
    <p role="status" aria-live="polite">{{ announcement }}</p>
  </div>
</template>
```

`focus` هي خلية التركيز `{ col, row }`، و`grabbed` خلية البطاقة الملتقطة أو `null`، و`announcement` نص منطقة الإعلان. وتفعل `grab()` و`drop()` و`cancel()` ما تفعله المفاتيح. استبدال `columns` أثناء التقاط بطاقة يلغي الالتقاط، وخلية التركيز التي لم تعد موجودة تعود إلى داخل اللوحة. لا شيء هنا يلمس DOM، فتُعرض الحالة نفسها على الخادم.

## التثبيت بالمؤشر {#drops}

تحوّل `boardDropTarget` موضع المؤشر إلى العمود والموضع اللذين تُثبَّت عندهما البطاقة. مرّر إليها مستطيلات الأعمدة المقيسة — `left` و`width` ماديان، فاللوحة العربية تبلّغ عن عمودها الأول على اليمين — ومستطيلات بطاقاتها.

```ts
import { boardDropTarget } from 'vue-rtl-kit'

const columns = [
  { left: 200, width: 100, cards: [{ top: 0, height: 20 }] },
  { left: 0, width: 100, cards: [] },
]

boardDropTarget({ x: 250, y: 15 }, columns, 'rtl') // → { col: 0, index: 1 }
boardDropTarget({ x: -40, y: 15 }, columns, 'rtl') // → null
```

| النتيجة | المعنى |
| --- | --- |
| `col` | العمود بترتيب منطقي بدءًا من الصفر، فأقصى عمود يمينًا في لوحة RTL هو `0`. |
| `index` | الموضع في ذلك العمود: عدد البطاقات التي يقع منتصفها الرأسي فوق النقطة، من `0` قبل أول بطاقة إلى `cards.length` بعد آخرها. |
| `null` | النقطة خارج الأعمدة، أو ليست عددًا محدودًا. |

النقطة التي تقع في الفجوة بين عمودين تذهب إلى الأقرب، والتعادل التام يذهب إلى العمود الأبعد في اتجاه القراءة — الأيمن في LTR والأيسر في RTL. والمستطيلات المتداخلة تعطي العمود الأول في ترتيب القراءة.

## من دون Vue {#helpers}

```ts
import { boardMove, boardMoveCard, boardAnnounce, boardColumnName } from 'vue-rtl-kit'

boardMove('ArrowLeft', { col: 0, row: 0, counts: [2, 1], dir: 'rtl' }) // → { col: 1, row: 0 }
boardMoveCard([['a', 'b'], ['c']], { col: 0, row: 1 }, { col: 1, row: 0 }) // → [['a'], ['b', 'c']]
boardColumnName(['Backlog', 'Doing'], 1) // → 'Doing'
boardAnnounce({ type: 'drop', card: 'Invoice', from: { col: 0, row: 0 }, to: { col: 1, row: 0 }, total: 2 }, { names: ['Backlog', 'Doing'], locale: 'en' })
```

- تعيد `boardMove(key, { col, row, counts, dir })` الخلية التي ينتقل إليها سهم، أو `null` لأي مفتاح آخر وللوحة بلا أعمدة. و`counts` هو عدد البطاقات في كل عمود. عند الحافة تعيد الخلية نفسها.
- تعيد `boardMoveCard(board, from, to)` لوحة جديدة ولا تغيّر المدخل أبدًا: تغادر البطاقة `from` وتحل في الموضع `to.row` من العمود `to.col`، وكلاهما محصور داخل اللوحة. والصف بعد نهاية العمود المقصود يصير آخر مواضعه؛ واللوحة الفارغة أو العمود المصدر الفارغ يعطيان نسخة مساوية.
- تكتب `boardAnnounce(move, { names, locale })` نص منطقة الإعلان لالتقاط أو نقل أو تثبيت أو إلغاء، بالإنجليزية أو العربية. وهي تصف دائمًا أين البطاقة الآن، أي `move.to`.
- `boardColumnName(names, col, locale)` هي `names[col]`، أو اسم مرقّم بديل (`Column 2`، `العمود ٢`) بلغة `locale`.
