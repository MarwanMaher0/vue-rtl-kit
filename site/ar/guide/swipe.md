# إيماءات السحب في RTL

السحبة إيماءة مادية: يتحرك الإصبع يسارًا أو يمينًا أو أعلى أو أسفل على الشاشة. أما معناها فهو منطقي: «التالي» أو «السابق» أو الحافة التي ينتمي إليها الدرج. معظم تطبيقات السحب تدمج القراءة المادية مباشرة، فيعامل شريط العرض العربي السحبة إلى اليسار على أنها «التالي» بينما محتواه يسير في الاتجاه الآخر، ويُفتح الدرج من الحافة الخاطئة، ويضيع التمرير العمودي لأن شريط العرض يريد حركات أفقية فقط.

توفّر `vue-rtl-kit` ثلاث واجهات تفصل بين الأمرين:

- `classifySwipe(points, options)` — دالة نقية بلا Vue وبلا DOM: تمرّر إليها عيّنات المؤشر فتعيد سحبة مصنّفة أو `null`.
- `edgeSwipe(points, options)` — القواعد نفسها مقصورة على إيماءات الدرج التي تبدأ عند حافة منطقية.
- `useSwipe(target, options)` — دالة تركيبية لـ Vue تجمع العيّنات من أحداث المؤشر (مع التقاط المؤشر) أو من أحداث اللمس، ولا تحجب أبدًا التمرير الذي لا تملكه.

## بداية سريعة

```ts
import { classifySwipe, edgeSwipe } from 'vue-rtl-kit'

classifySwipe([{ x: 200, y: 10, t: 0 }, { x: 120, y: 14, t: 100 }], { dir: 'ltr' })
// → { axis: 'x', physical: 'left', logical: 'next', distance: 80, velocity: 0.8 }

classifySwipe([{ x: 200, y: 10, t: 0 }, { x: 120, y: 14, t: 100 }], { dir: 'rtl' })
// → { axis: 'x', physical: 'left', logical: 'prev', distance: 80, velocity: 0.8 }

edgeSwipe([{ x: 8, y: 40, t: 0 }, { x: 158, y: 44, t: 100 }], { dir: 'ltr', edge: 'start', width: 400 })
// → { axis: 'x', edge: 'start', physical: 'right', logical: 'start', distance: 150, velocity: 1.5 }
```

في مكوّن Vue اربط السطح ودع الدالة التركيبية تجمع العيّنات:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSwipe } from 'vue-rtl-kit'

const track = ref<HTMLElement | null>(null)
const page = ref(0)

useSwipe(track, {
  axis: 'x',
  onSwipe: ({ logical }) => {
    page.value += logical === 'next' ? 1 : -1
  },
})
</script>

<template>
  <div ref="track" class="carousel">
    <p>الصفحة {{ page + 1 }}</p>
  </div>
</template>
```

## classifySwipe

تأخذ `classifySwipe(points, { dir, threshold?, velocity?, maxAngle? })` مصفوفة من عيّنات المؤشر — `{ x, y, t }` بإحداثيات بالبكسل وطابع زمني بالمللي ثانية — وتعيد `null` أو `{ axis, physical, logical, distance, velocity }`.

تحدد العيّنة الأولى والأخيرة كل شيء: تعطي الفروق المحور (الأكبر حركة مطلقة) والاتجاه المادي والمسافة، ويعطي الزمن المنقضي السرعة. لا تُعد الإيماءة سحبة إلا إذا تحققت الشروط الثلاثة معًا:

- أن تقطع مسافة لا تقل عن `threshold` بكسل على ذلك المحور،
- وألا تبتعد عنه بأكثر من `maxAngle` درجة،
- وأن تتحرك بسرعة لا تقل عن `velocity` بكسل/مللي ثانية.

`distance` هي المسافة المقطوعة على المحور الغالب بالبكسل، و`velocity` هي تلك المسافة مقسومة على المللي ثانية المنقضية؛ وكلتاهما موجبة دائمًا. تُتجاهل العيّنات الوسطى، فلا يغيّر التمايل التصنيف. لا ترمي `classifySwipe` أي خطأ: تُسقط `null` و`undefined` والقيمة غير المصفوفية والعيّنات التي تحتوي `x` أو `y` أو `t` غير منتهية، وتعيد `null` إذا قلّت العيّنات الصالحة عن اثنتين.

### خيارات classifySwipe

| الخيار | النوع | القيمة الافتراضية | الوصف |
| --- | --- | --- | --- |
| `dir` | `'ltr' \| 'rtl'` | — | اتجاه الكتابة الذي تُفسَّر الإيماءة فيه. |
| `threshold` | `number` | `24` | أقل مسافة على المحور الغالب بالبكسل. |
| `velocity` | `number` | `0.3` | أقل سرعة على المحور الغالب بكسل/مللي ثانية (300 بكسل/ثانية). السحب البطيء ليس سحبة. |
| `maxAngle` | `number` | `30` | أقصى زاوية عن المحور الغالب بالدرجات. تُرفض الأقطار الأوسع لأنها ملتبسة. |

ولأن المحور الغالب هو صاحب الحركة الأكبر، فالزاوية عنه لا تتجاوز `45` درجة أبدًا: قيمة `maxAngle` تساوي `45` أو أكثر تقبل كل حركة، والقيمة الأضيق فقط (الافتراضية `30`) هي التي ترفض الأقطار. القيم غير المنتهية أو السالبة تعود إلى هذه القيم الافتراضية.

### التعيين المنطقي

| الإيماءة المادية | `logical` في LTR | `logical` في RTL |
| --- | --- | --- |
| `left` | `next` | `prev` |
| `right` | `prev` | `next` |
| `up` | `up` | `up` |
| `down` | `down` | `down` |

السحبة إلى اليسار تقدم شريط العرض الإنجليزي وتعيد في العربي، وهو ما يتوقعه القارئ: المحتوى الذي يبدأ من اليمين يتقدم بسحبه يسارًا.

## edgeSwipe

تجيب `edgeSwipe(points, { dir, edge, size?, width?, threshold?, velocity?, maxAngle? })` عن سؤال واحد: هل هذا درج يُسحب إلى الخارج؟

حافة `start` المنطقية هي الحافة اليسرى في LTR والحافة اليمنى في RTL، وحافة `end` المنطقية هي الجهة المقابلة. تتحقق الإيماءة عندما تقع عينتها الأولى ضمن `size` بكسل من الحافة المطلوبة، وتكون سحبة أفقية وفق قواعد `classifySwipe` نفسها، وتتحرك **بعيدًا** عن تلك الحافة — فالدرج يُسحب إلى الخارج ولا يُدفع إلى الداخل. وما عدا ذلك يعيد `null`.

### خيارات edgeSwipe

| الخيار | النوع | القيمة الافتراضية | الوصف |
| --- | --- | --- | --- |
| `edge` | `'start' \| 'end'` | — | الحافة المنطقية التي يجب أن تبدأ الإيماءة عندها. |
| `size` | `number` | `24` | المسافة القصوى من تلك الحافة بالبكسل التي يمكن أن تبدأ الإيماءة ضمنها. |
| `width` | `number` | عرض منفذ العرض | عرض السطح الذي تُقاس عليه العيّنات، وهو ضروري لتحديد حافة نهاية السطر. القيمة الافتراضية هي `document.documentElement.clientWidth` ثم `window.innerWidth`، وعند غياب أي عرض يمكن قراءته — على الخادم مثلًا — تعيد `edgeSwipe` القيمة `null`. |
| `threshold` و`velocity` و`maxAngle` | `number` | `24` و`0.3` و`30` | قواعد السحب نفسها في `classifySwipe`. |

النتيجة هي `{ axis: 'x', edge, physical, logical, distance, velocity }`، حيث `logical` هي الحافة المنطقية التي ينتمي إليها الدرج — القيمة نفسها في `edge` — و`physical` هي الاتجاه الذي تحرك فيه الإصبع فعليًا.

مرّر `width` كلما لم تكن العيّنات بإحداثيات منفذ العرض. وعند عدم تمريرها يُحدَّد موضع حافة نهاية السطر من عرض منفذ العرض، ولا تُستخدم العيّنات أبدًا لتخمين العرض: فالسحبة من حافة النهاية تبدأ عند أكبر قيمة `x` في `points`، ولو خُمِّن العرض منها لاجتازت سحبة تبدأ من وسط الشاشة فحص الحافة. وعند غياب أي عرض يمكن قراءته — على الخادم أو في بيئة DOM بلا تخطيط — تعيد `edgeSwipe` القيمة `null` بدل التخمين.

## useSwipe

تعيد `useSwipe(target, options?)` حالة تفاعلية للسطح: `swiping` و`direction` و`logical` و`deltaX` و`deltaY` و`lastSwipe`.

تُستخدم أحداث المؤشر عندما تتوفر في البيئة: يُلتقط المؤشر الذي يبدأ الإيماءة عبر `setPointerCapture`، فتستمر الإيماءة حتى بعد خروج الإصبع من العنصر. وعند غياب أحداث المؤشر تعتمد الدالة التركيبية على `touchstart` و`touchmove` و`touchend` و`touchcancel`. ويُتجاهل مؤشر الفأرة ما لم تُضبط `mouse: true`، ويلغي الإصبع الثاني الإيماءة — فاللمس المتعدد للقرص والتكبير لا لشريط العرض.

### خيارات useSwipe

| الخيار | النوع | القيمة الافتراضية | الوصف |
| --- | --- | --- | --- |
| `dir` | `Direction \| Ref \| Getter` | نطاق الاتجاه | الاتجاه الذي تُفسَّر الإيماءات فيه. يُقرأ من أقرب `<RtlProvider>` أو `createRtl()` — وهو النطاق نفسه الذي تحلّه `useDirection()` — عند عدم تحديده، ويكون `ltr` خارج أي نطاق. |
| `axis` | `'x' \| 'y' \| 'both'` | `'x'` | المحور الذي تُتعرَّف الإيماءات عليه. السحبات على المحور الآخر لا تُبلَّغ ولا تحجب التمرير. |
| `threshold` | `number` | `24` | أقل مسافة بالبكسل. |
| `velocity` | `number` | `0.3` | أقل سرعة بكسل/مللي ثانية. |
| `maxAngle` | `number` | `30` | أقصى زاوية عن المحور بالدرجات. |
| `onSwipe` | `(swipe: SwipeResult) => void` | — | تُستدعى بالسحبة المصنّفة عند اكتمال الإيماءة. |
| `preventScroll` | `boolean` | `true` | استدعاء `preventDefault()` للحركات على `axis` حتى لا يمرر المتصفح السطح. يُتخذ القرار لكل حركة على حدة، من حركة ذلك الحدث وحدها. |
| `mouse` | `boolean` | `false` | التعرّف أيضًا على سحب الفأرة. |

### القيمة المعادة من useSwipe

| المرجع | النوع | الوصف |
| --- | --- | --- |
| `swiping` | `boolean` | `true` أثناء الإيماءة. |
| `direction` | `'left' \| 'right' \| 'up' \| 'down' \| null` | الاتجاه المادي لآخر سحبة متعرَّف عليها، أو `null` قبل الأولى. يحتفظ بهذه القيمة: فالنقر أو الإيماءة الملغاة أو متعددة اللمس أو السحبة على المحور الآخر لا يمسحها. |
| `logical` | `'next' \| 'prev' \| 'start' \| 'end' \| 'up' \| 'down' \| null` | المعنى المنطقي لآخر سحبة متعرَّف عليها، أو `null` قبل الأولى. مثل `direction`، لا يستبدلها إلا سحبة متعرَّف عليها. |
| `deltaX` | `number` | الحركة الأفقية الحية من بداية الإيماءة بالبكسل؛ `0` عند السكون. |
| `deltaY` | `number` | الحركة العمودية الحية من بداية الإيماءة بالبكسل؛ `0` عند السكون. |
| `lastSwipe` | `SwipeResult \| null` | آخر سحبة متعرَّف عليها. |

### التمرير وtouch-action

يُتخذ القرار لكل حركة على حدة، من حركة الحدث الحالي وحدها (النقطة الحالية ناقص النقطة السابقة)، لا من الفروق التراكمية: فالحركة العمودية التي تأتي بعد تقدّم أفقي لا تُحجب مع `axis: 'x'`، والحركة الأفقية التي تأتي بعد تقدّم عمودي لا تُحجب مع `axis: 'y'`. أما التعادل القطري فيُترك للمتصفح.

| الحالة | السلوك |
| --- | --- |
| `axis: 'x'` مع حركة عمودية | لا يُستدعى `preventDefault()`، حتى بعد تقدّم أفقي، فيستمر تمرير الصفحة. |
| `axis: 'x'` مع حركة أفقية | يُستدعى `preventDefault()` ما لم تكن `preventScroll: false`. |
| `axis: 'y'` مع حركة أفقية | لا يُستدعى `preventDefault()`، حتى بعد تقدّم عمودي. |
| `axis: 'both'` | تُمنع كل حركة ما دامت `preventScroll` مفعّلة. |
| أثناء التركيب | تُضبط `touch-action` على الهدف: `pan-y` مع `axis: 'x'`، و`pan-x` مع `axis: 'y'`، و`none` مع `axis: 'both'`. |
| عند إلغاء التركيب | تُستعاد قيمة `touch-action` السطرية السابقة ويُزال كل مستمع. |
| `pointercancel` أو `touchcancel` | تُسقط الإيماءة: لا `onSwipe` ولا `lastSwipe`. |
| مؤشر أو إصبع ثانٍ | تُسقط الإيماءة وتُتجاهل حتى يُحرَّر كل المؤشرات. |

## درج يفتح من اليمين في العربية

`edgeSwipe` دالة نقية، لذا تعمل أيضًا على عيّنات تجمعها بنفسك — من معالجات المؤشر الخاصة بك أو من اختبار أو من إيماءة مسجّلة — دون DOM ودون Vue:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { edgeSwipe } from 'vue-rtl-kit'
import type { SwipePoint } from 'vue-rtl-kit'

const surface = ref<HTMLElement | null>(null)
const open = ref(false)
let points: SwipePoint[] = []

function down(event: PointerEvent) {
  points = [{ x: event.clientX, y: event.clientY, t: event.timeStamp }]
}

function move(event: PointerEvent) {
  points.push({ x: event.clientX, y: event.clientY, t: event.timeStamp })
}

function up(event: PointerEvent) {
  points.push({ x: event.clientX, y: event.clientY, t: event.timeStamp })
  const drawer = edgeSwipe(points, {
    dir: 'rtl',
    edge: 'start',
    width: surface.value?.clientWidth ?? 0,
  })
  if (drawer) open.value = true
  points = []
}
</script>

<template>
  <div
    ref="surface"
    class="page"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="points = []"
  >
    <aside v-if="open" class="drawer">القائمة</aside>
  </div>
</template>
```

في RTL تكون حافة `start` المنطقية هي الحافة اليمنى، فيُفتح الدرج من اليمين — الجهة التي يبدأ منها القارئ العربي. راجع [مرجع السحب](/ar/api#swipe) للاطلاع على تواقيع TypeScript الكاملة.
