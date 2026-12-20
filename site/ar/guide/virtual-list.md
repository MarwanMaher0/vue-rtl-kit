# القوائم الافتراضية في واجهات RTL

القائمة الافتراضية تعرض العناصر الظاهرة فقط، وتستنتج أيّها ظاهر من موضع التمرير. وفي قائمة أفقية داخل صفحة عربية، هذا الموضع أول ما ينكسر: تبدأ القائمة من حافتها اليمنى، وتُبلغ المتصفحات عن المسافة المقطوعة منها بقيمة `scrollLeft` سالبة. النافذة المحسوبة من `scrollLeft` تطلب العنصر `-10`، والعناصر الموضوعة بالخاصية `left` تتكدّس في الجهة الخطأ، والاستدعاء `scrollTo({ left: 400 })` لا يذهب إلى أي مكان.

يقيس `VirtualList` و`useVirtualList` كل شيء من بداية السطر بدلًا من ذلك. تأتي الإزاحة من `getScrollInline` فلا تكون سالبة أبدًا، وتوضع العناصر بإزاحات منطقية، وتكتب `scrollToIndex` عبر `scrollToInline`. فيقع العنصر 0 عند الحافة اليمنى في RTL وعند الحافة اليسرى في LTR، وتصف الأرقامُ نفسها الحالتين.

## عرض قائمة افتراضية

استورد `VirtualList`، وحدّد حجمها على محورها، واعرض كل عنصر عبر المنفذ الافتراضي:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VirtualList } from 'vue-rtl-kit'

const photos = Array.from({ length: 5000 }, (_, i) => ({ id: i, title: `صورة ${i + 1}` }))
const list = ref<InstanceType<typeof VirtualList> | null>(null)
</script>

<template>
  <button type="button" @click="list?.scrollToIndex(99, { behavior: 'smooth' })">الصورة ١٠٠</button>

  <VirtualList ref="list" class="strip" :count="photos.length" :item-size="160" :gap="8" axis="inline" label="الصور">
    <template #default="{ index, active }">
      <figure :class="{ active }">
        <span dir="auto">{{ photos[index].title }}</span>
      </figure>
    </template>
  </VirtualList>
</template>

<style>
.strip {
  inline-size: 100%;
  block-size: 180px;
}

.rtl-virtual-list-item:focus-visible {
  outline: 2px solid;
  outline-offset: -2px;
}
</style>
```

| الخاصية | الافتراضي | المعنى |
| --- | --- | --- |
| `count` | مطلوبة | عدد العناصر. |
| `itemSize` | مطلوبة | الحجم بالبكسل على المحور: رقم واحد لكل العناصر، أو مصفوفة فيها حجم لكل عنصر، أو دالة `(index) => size`. |
| `axis` | `'block'` | القيمة `'inline'` لقائمة أفقية، و`'block'` لقائمة رأسية. القيمة الافتراضية `'block'`، فمرّر `axis="inline"` لقائمة أفقية كما في المثال أعلاه. |
| `viewportSize` | `0` | الحجم المرئي على المحور بالبكسل، يُستعمل في العرض الأول وكلما كان الحجم المقيس `0`. مرّره عند العرض على الخادم. |
| `dir` | من السياق | اتجاه القائمة. إن غابت فاتجاه أقرب `<RtlProvider>` أو مخزن `createRtl()`، ثم `'ltr'`. |
| `overscan` | `3` | عناصر تُعرض خلف كل حافة من حافتي منطقة العرض، كي لا يظهر فراغ عند التمرير السريع. |
| `gap` | `0` | المسافة بالبكسل بين عنصرين. لا مسافة بعد العنصر الأخير. |
| `label` | لا شيء | قيمة `aria-label` للقائمة. |

يعرض المكوّن عنصر `div.rtl-virtual-list` بالدور `role="list"` وسمة `dir` خاصة به و`overflow: auto`. وفي داخله عنصر `div.rtl-virtual-list-spacer` بطول القائمة كلها، وكل عنصر معروض هو `div.rtl-virtual-list-item` بتموضع مطلق، مع `role="listitem"` و`aria-setsize` و`aria-posinset` و`data-index`، فيعرف قارئ الشاشة موضع العنصر مع أن معظم القائمة غير موجود. حدّد أنت حجم القائمة على محورها؛ فالمكوّن لا يأتي بورقة أنماط.

## أين تقع العناصر في كل اتجاه

موضع العنصر هو بعده عن بداية السطر، فهو الرقم نفسه في الاتجاهين، ويحوّله المتصفح إلى جهة:

| العنصر | `insetInlineStart` | في LTR | في RTL |
| --- | --- | --- | --- |
| 0 | `0px` | عند الحافة اليسرى | عند الحافة اليمنى |
| 1 | `160px` مع المسافة | يمين العنصر 0 | يسار العنصر 0 |
| الأخير | `total - size` | في أقصى اليمين | في أقصى اليسار |

تُظهر `scrollToIndex(index, { align, behavior })` عنصرًا في منطقة العرض. تضع `align: 'start'` (الافتراضية) العنصر عند حافة البداية من منطقة العرض، وهي الحافة اليمنى في RTL، و`'end'` عند حافة النهاية، و`'center'` في المنتصف، و`'nearest'` تمرّر بالقدر اللازم فقط. يكون موضع التمرير في المتصفح سالبًا أثناء ذلك في RTL، ولا تراه القائمة أبدًا.

عند تغيّر الاتجاه أثناء التشغيل، تحتفظ المتصفحات بقيمة `scrollLeft` الفعلية وتحصرها، فيعود القارئ إلى البداية. أما القائمة فتحتفظ بإزاحتها المنطقية وتعود إلى العناصر نفسها. والقائمة التي مُرِّرت إلى فهرس على الخادم، قبل أن تكون لها حاوية، تعرض النافذة حول ذلك الفهرس وتمرّر إليه عند تركيبها.

## لوحة المفاتيح والتركيز

العناصر المعروضة محطة تبويب متنقّلة: لعنصر واحد `tabindex="0"` وللبقية `-1`.

- **ArrowRight** ينتقل إلى العنصر التالي في LTR وإلى السابق في RTL، لأن القائمة تنمو نحو نهاية السطر. و**ArrowLeft** يفعل العكس.
- **ArrowDown** و**ArrowUp** ينتقلان إلى العنصر التالي والسابق في قائمة رأسية، أيًّا كان الاتجاه. وتتجاهلهما القائمة الأفقية، وتتجاهل القائمة الرأسية السهمين الأيمن والأيسر، فيبقى تمرير الصفحة ممكنًا.
- **Home** و**End** يقفزان إلى العنصر الأول والأخير. و**PageDown** و**PageUp** ينتقلان بعدد العناصر التي تتسع لها منطقة العرض.
- تتوقف الحركة عند الطرفين؛ لا التفاف.

يُمرَّر العنصر الجديد إلى منطقة العرض بالكاد ويتلقى التركيز. ويبقى العنصر الذي عليه التركيز معروضًا حتى بعد خروجه من النافذة، فلا يسقط التركيز على الصفحة أبدًا. وتُترك المفاتيح المكتوبة في `input` أو `textarea` أو `select` أو عنصر قابل للتحرير داخل عنصر القائمة، وكذلك المفاتيح مع Alt أو Control أو Meta.

## عرض وسومك الخاصة

يعطيك `useVirtualList` الحالة نفسها دون المكوّن. اربط `onScroll` و`onKeydown` و`onFocusin` بالحاوية، وأعط عنصر المسافة `totalSize`، وانشر `style` كل عنصر:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useVirtualList } from 'vue-rtl-kit'

const props = defineProps<{ rows: string[] }>()
const container = ref<HTMLElement | null>(null)

const { items, totalSize, dir, onScroll, onKeydown, onFocusin, scrollToIndex } = useVirtualList({
  count: () => props.rows.length,
  itemSize: 48,
  axis: 'block',
  container,
})
</script>

<template>
  <div ref="container" :dir="dir" class="rows" @scroll="onScroll" @keydown="onKeydown" @focusin="onFocusin">
    <div :style="{ position: 'relative', blockSize: `${totalSize}px` }">
      <div
        v-for="item in items"
        :key="item.index"
        :data-index="item.index"
        :tabindex="item.active ? 0 : -1"
        :style="item.style"
      >
        <span dir="auto">{{ props.rows[item.index] }}</span>
      </div>
    </div>
  </div>
  <button type="button" @click="scrollToIndex(0)">العودة إلى البداية</button>
</template>

<style>
.rows {
  position: relative;
  overflow: auto;
  block-size: 320px;
}
</style>
```

كل خيار عدا `container` يمكن أن يكون مرجعًا أو دالة جلب. تحمل `items` القيم `{ index, offset, size, active, style }` لكل عنصر معروض بترتيب الفهارس؛ و`range` هي النافذة نفسها، و`offset` المسافة المقطوعة من حافة البداية. أبقِ `data-index` على العناصر، فبها يجد التركيز العنصر التالي. تعيد الدالة قياس منطقة العرض عبر `ResizeObserver` وتفصله عند إزالة المكوّن. ولا يُقاس شيء على الخادم، فيحمل العرض الأول العنصر عند الإزاحة مع عناصر `overscan`؛ مرّر `viewportSize` (مرجعًا أو دالة جلب) لتعرض النافذة التي تتسع لذلك الحجم، ويستبدل المتصفح به الحجم المقيس عند التركيب. وقيمة `axis` الافتراضية هنا أيضًا `'block'`.

## استخدام الحسابات خارج Vue

النافذة والتموضع وهدف التمرير والمفاتيح دوال عادية لا تعتمد على Vue ولا على DOM. تُقاس `offset` دائمًا من حافة البداية: مرّر `getScrollInline(el)` وليس `scrollLeft` أبدًا.

```ts
import { scrollOffsetFor, virtualItemStyle, virtualKeyboard, virtualRange } from 'vue-rtl-kit'

virtualRange({ offset: 400, viewport: 200, count: 1000, itemSize: 40 }) // → { start: 7, end: 18, before: 280, after: 39280, total: 40000 }
virtualRange({ offset: 0, viewport: 200, count: 0, itemSize: 40 }) // → { start: 0, end: 0, before: 0, after: 0, total: 0 }
virtualRange({ offset: 150, viewport: 50, count: 6, itemSize: [100, 20, 20, 20, 300, 20], overscan: 0 }) // → { start: 3, end: 5, before: 140, after: 20, total: 480 }

virtualItemStyle(3, 40, { axis: 'inline', dir: 'rtl', gap: 8 }) // → { position: 'absolute', insetInlineStart: '144px', insetBlockStart: '0px', inlineSize: '40px', blockSize: '100%', direction: 'rtl' }

scrollOffsetFor(10, 40, { align: 'start', viewport: 200 }) // → 400
scrollOffsetFor(10, 40, { align: 'end', viewport: 200 }) // → 240
scrollOffsetFor(99, 40, { align: 'start', viewport: 200, count: 100 }) // → 3800

virtualKeyboard('ArrowRight', { index: 4, count: 10, dir: 'ltr' }) // → 5
virtualKeyboard('ArrowRight', { index: 4, count: 10, dir: 'rtl' }) // → 3
virtualKeyboard('End', { index: 4, count: 10, dir: 'rtl' }) // → 9
virtualKeyboard('Enter', { index: 4, count: 10 }) // → null
```

تحصر `virtualRange` الإزاحة في المجال `0..total - viewport` وتضمّ دائمًا العنصر عند الإزاحة، فلا تعيد نافذة تفوّت منطقة العرض. و`before` و`after` هما المسافة قبل أول عنصر معروض وبعد آخر عنصر، للقوائم المرتّبة بالحشو بدل التموضع المطلق. ويعطي `count` بقيمة `0`، أو مصفوفة فارغة، أو `itemSize` ثابت ليس عددًا موجبًا، النطاقَ الفارغ. وفي مصفوفة الأحجام، أو في نتيجة دالة الأحجام، تُعدّ القيم المفقودة والسالبة وغير العددية `0`؛ وتُقرأ المصفوفة أو الدالة من أولها في كل استدعاء، فأبقِها في حدود عشرات الآلاف من العناصر وأبقِ الدالة خفيفة وخالية من الآثار الجانبية.

تضبط `virtualItemStyle` الخاصية `direction` عند تمرير `dir`، فلا تستطيع سمة `dir` على عنصر القائمة نفسه قلب إزاحته السطرية؛ ضع `dir="auto"` على عنصر داخل عنصر القائمة للنص المكتوب بالاتجاه الآخر، كما في الأمثلة.

## الحدود

- أنماط الكتابة الأفقية فقط. في `writing-mode: vertical-rl` يُمرَّر المحور السطري عبر `scrollTop`.
- أحجام العناصر تُعطى ولا تُقاس. للعناصر التي يتوقف حجمها على محتواها، قِسها بنفسك ومرّر الأحجام مصفوفة، أو دالة `(index) => size` تقرأ جدولك أنت.
- تحدّ المتصفحات حجم العنصر (نحو 33 مليون بكسل في Chromium)، وهذا يحدّ `count × itemSize`.

راجع [مرجع القوائم الافتراضية](/ar/api#virtual-list) لكل خيار وقيمة معادة ونوع.
