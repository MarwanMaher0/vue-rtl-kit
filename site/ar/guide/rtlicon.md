# RtlIcon

سهم الرجوع يشير إلى اليسار في الإنجليزية وإلى اليمين في العربية. أما الساعة والشعار وعلامة الصح فتبقى كما هي في اللغتين. إذا عكست كل الأيقونات في RTL دارت عقارب الساعة بالعكس، وإذا لم تعكس شيئًا أشار زر الرجوع إلى الأمام. يعكس `RtlIcon` الأيقونة فقط إذا دلّ اسمها على أنها تتبع اتجاه القراءة، فتتّخذ القرار مرة واحدة لكل اسم أيقونة لا مرة في كل موضع تُستخدم فيه.

## إحاطة أيقونة

استورد `RtlIcon` محليًا وضع الأيقونة في المنفذ الافتراضي. لا تسجّل `createRtl()` هذا المكوّن عمومًا، وهو يعمل دون تثبيت الإضافة.

```vue
<script setup lang="ts">
import { RtlIcon } from 'vue-rtl-kit'
</script>

<template>
  <button type="button">
    <RtlIcon name="arrow-left">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M19 12H5m7-7-7 7 7 7" />
      </svg>
    </RtlIcon>
    رجوع
  </button>
</template>
```

في نطاق RTL يعرض المكوّن `<span aria-hidden="true" style="display:inline-flex;transform:scaleX(-1);">` حول محتوى المنفذ. وفي نطاق LTR لا يحمل العنصر أي تحويل. يكون العنصر `inline-flex` دائمًا، لأن `transform` لا يؤثر في الصندوق السطري العادي. السمات التي تضيفها، مثل `class`، توضع على عنصر `span`.

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `name` | `string` | لا توجد. الأيقونة التي بلا اسم لا تُعكس. |
| `dir` | `'rtl' \| 'ltr'` | اتجاه أقرب `<RtlProvider>`، ثم مخزن `createRtl()`، ثم `'ltr'` |
| `mirror` | `boolean` | لا توجد. القيمة `true` تعكس الأيقونة في RTL أيًّا كان اسمها، والقيمة `false` تمنع عكسها دائمًا. |

العنصر مخفي عن التقنيات المساعدة، لذلك أعطِ عنصر التحكّم نصًا ظاهرًا أو `aria-label`. يُعرض محتوى المنفذ بوصفه محتوى Vue. لا يستخدم المكوّن `v-html` ولا يُدرج الاسم في الصفحة.

## الأيقونات التي تُعكس

يُقسَّم الاسم إلى كلمات، ثم تُقارن الكلمات بجدول مضمّن.

| تُعكس في RTL | الأسماء |
| --- | --- |
| الأسهم والشيفرونات | `arrow-left` و`arrow-right` و`angle-left` و`angle-right` و`chevron-*` و`caret-*` |
| التنقّل | `back` و`forward` و`next` و`previous` و`prev` و`navigate-before` و`first-page` و`last-page` |
| التحرير | `undo` و`redo` و`reply` و`send` و`backspace` و`indent` و`outdent` و`align-left` و`align-right` |
| القوائم والروابط | `list-bullet` و`list-bulleted` و`list-ul` و`external-link` و`open-in-new` و`launch` |
| الجلسات | `sign-in` و`sign-out` و`log-in` و`log-out` و`login` و`logout` |
| النص | `quote` و`blockquote` و`text-direction` و`paragraph` و`pilcrow` |

| لا تُعكس أبدًا | الأسماء |
| --- | --- |
| الوسائط | `play` و`pause` و`stop` و`record` و`rewind` و`replay` و`skip` و`fast` و`step` و`shuffle` و`repeat` و`forward-5` و`forward-10` و`forward-30` و`music-*` و`volume` |
| الوقت والدوران | `clock` و`time` و`timer` و`alarm` و`watch` و`stopwatch` و`hourglass` و`history` و`refresh` و`reload` و`sync` و`rotate` |
| العلامات | `check` و`checkmark` و`plus` و`minus` و`close` و`search` |
| الشعارات والأرقام | `logo-*` و`brand` و`number-*` و`numeric` و`numbered` و`ordered` و`ol` |
| اتجاه ثابت | `copyright` و`bright` و`brightness` و`upright` و`ltr` و`rtl` |

الكلمة التي لا تُعكس تغلب الكلمة التي تُعكس، فتبقى `play-forward` و`logo-arrow-right` و`list-numbered` كما رُسمت. والاسم الذي لا يطابق أيًّا من الجدولين لا يُعكس.

تُقرأ الأسماء بالطريقة نفسها في كل أساليب التسمية الشائعة:

- لا فرق بين حالات الأحرف ولا بين الفواصل: `arrow-left` و`arrow_left` و`arrowLeft` و`ArrowLeft` أيقونة واحدة.
- تُتجاهل بادئات مجموعات الأيقونات: `mdi:arrow-left` و`i-lucide-chevron-right` و`fa-solid fa-chevron-right`.
- تُتجاهل الكلمات الإضافية ولواحق المقاس: `arrow-left-circle` و`ArrowLeft24` و`chevron-right-16`.
- صيغة الجمع تطابق المفرد: `chevrons-right` من أيقونات `chevron`.
- تُحتسب الكلمات الكاملة فقط: `copyright` و`bright` و`upright-text` تحتوي على أحرف كلمة «right» ولا تُعكس.

تُعكس `align-left` و`align-right` و`text-direction` لأن معظم أشرطة الأدوات تستخدمها بمعنى «البداية» و«النهاية». إذا كان الزر يضبط محاذاة فعلية لا تتبع اتجاه الصفحة، فمرّر `:mirror="false"`. والأسماء التي تذكر اتجاهًا صريحًا، مثل `text-direction-ltr`، لا تُعكس أبدًا.

المحارف التي يعكسها المتصفّح نفسه في RTL، مثل `‹ ›` و`( )` و`« »`، لا تُحَط بالمكوّن: العكس الثاني يعيدها إلى شكلها في LTR. أحِط به صور SVG وخطوط الأيقونات والمحارف التي ليس لها شكل معكوس، مثل `→`.

## إضافة قواعدك

استخدم الخاصية `mirror` لأيقونة واحدة في موضع واحد. وإذا أردت أن يتصرّف اسمٌ بالطريقة نفسها دائمًا، فسجّل قاعدة مرة واحدة عند بدء التطبيق:

```ts
import { registerMirrorRule } from 'vue-rtl-kit'

// Mirror every icon whose name has the words "app" and "bike".
const dispose = registerMirrorRule('app-bike', true)
// Never mirror icons of this set, whatever the rest of the name says.
registerMirrorRule(/^flags-/, false)
```

يُقسَّم النمط النصي إلى كلمات كما يُقسَّم اسم الأيقونة، ويطابق إذا وُجدت كل كلماته في الاسم بأي ترتيب. تُقبل `*` لتسهيل القراءة ولا تضيف شرطًا، فالنمطان `'chevron-*'` و`'chevron'` قاعدة واحدة. أما التعبير النمطي فيُختبر على صيغة kebab بأحرف صغيرة من الاسم (يُختبر `ArrowLeft24` بصيغة `arrow-left-24`).

تُفحص القواعد بهذا الترتيب، وأول تطابق يحسم القرار:

1. الخاصية أو الخيار `mirror`.
2. الخيار `rules`، وفيه يغلب المدخل اللاحق المدخل السابق.
3. القواعد المسجّلة، من الأحدث إلى الأقدم.
4. الجدول المضمّن.

تعيد `registerMirrorRule` دالة تزيل القاعدة. لا تُسجَّل أي قاعدة عند استيراد الوحدة. السجلّ مشترك في العملية كلها، ومنها كل الطلبات على الخادم، ولا يتتبّعه Vue. سجّل القواعد قبل عرض أول أيقونة، واستخدم الخيار `rules` للقرار الذي يخصّ استدعاءً واحدًا.

## استخدام عنصرك الخاص

تعطيك `useIconMirror` القرار دون عنصر `span` المحيط. مرّر الاسم مرجعًا أو دالة جالبة أو سلسلة نصية:

```vue
<script setup lang="ts">
import { useIconMirror } from 'vue-rtl-kit'

const props = defineProps<{ icon: string }>()
const { mirrored, style } = useIconMirror(() => props.icon)
</script>

<template>
  <svg :style="style" :data-mirrored="mirrored" aria-hidden="true" width="24" height="24">
    <use :href="`/icons.svg#${props.icon}`" />
  </svg>
</template>
```

تعيد الدالة التركيبية ثلاثة مراجع محسوبة:

| العضو | القيمة |
| --- | --- |
| `mirrored` | `true` إذا كانت الأيقونة معكوسة في الاتجاه الحالي |
| `style` | `{ transform: 'scaleX(-1)' }` أو `{}`، للربط بـ`:style` |
| `class` | `'rtl-flip'` أو `''`، للربط بـ`:class` مع `vue-rtl-kit/styles.css` |

الاتجاه هو قيمة الخيار `dir` إن وُجدت، ثم أقرب `<RtlProvider>`، ثم مخزن `createRtl()`، ثم `'ltr'`. يقبل الوسيط الثاني `dir` و`mirror` و`rules` و`strict`، وكلٌّ منها قيمة أو مرجع أو دالة جالبة.

استخدم `style` أو `class`، لا كليهما: العكس مرتين يلغي نفسه. ويختلفان أيضًا في ما يتبعانه. يتبع `style` الاتجاه الذي حدّدته الدالة التركيبية. أما الصنف `rtl-flip` فيتبع اتجاه CSS للعنصر نفسه، فلا يعكس داخل عنصر `dir="ltr"` حتى لو مرّرت `dir: 'rtl'` إلى الدالة التركيبية. راجع [أدوات CSS](/ar/guide/css-utilities).

مع `style` ينعكس عنصر `<svg>` أو `<img>` كما هو. أما `<span>` أو `<i>` فيحتاج أولًا إلى `display: inline-block` أو `inline-flex`.

## اتخاذ القرار خارج Vue

لا تحتاج `shouldMirrorIcon` و`iconMirrorStyle` و`iconMirrorClass` و`registerMirrorRule` إلى Vue ولا إلى DOM. الاتجاه الافتراضي هو `'rtl'`، لأن السؤال هو: «هل تُعكس هذه الأيقونة في RTL؟».

```ts
import { iconMirrorClass, iconMirrorStyle, shouldMirrorIcon } from 'vue-rtl-kit'

shouldMirrorIcon('arrow-left') // → true
shouldMirrorIcon('arrow-left', { dir: 'ltr' }) // → false
shouldMirrorIcon('mdi:arrow-left') // → true
shouldMirrorIcon('i-lucide-chevron-right') // → true
shouldMirrorIcon('ArrowLeft24') // → true
shouldMirrorIcon('arrow_back_ios') // → true

shouldMirrorIcon('clock') // → false
shouldMirrorIcon('play-forward') // → false
shouldMirrorIcon('copyright') // → false
shouldMirrorIcon('upright-text') // → false
shouldMirrorIcon('') // → false

shouldMirrorIcon('app-bike') // → false
shouldMirrorIcon('app-bike', { rules: { 'app-bike': true } }) // → true
shouldMirrorIcon('arrow-left', { rules: [{ pattern: /^arrow-/, mirror: false }] }) // → false
shouldMirrorIcon('app-bike', { mirror: true }) // → true
shouldMirrorIcon('app-bike', { mirror: true, dir: 'ltr' }) // → false

iconMirrorStyle('chevron-right', 'rtl') // → { transform: 'scaleX(-1)' }
iconMirrorStyle('chevron-right', 'ltr') // → {}
iconMirrorClass('chevron-right', 'rtl') // → 'rtl-flip'
iconMirrorClass('clock', 'rtl') // → ''
```

## العثور على أيقونات بلا قاعدة

الاسم غير المعروف لا يُعكس، وهذا هو الخيار الآمن، لكنه قد يخفي قاعدة ناقصة. مع `strict: true` يرمي الاسم غير المعروف أو الفارغ الخطأ `UnknownIconError`، وتحمل خاصيته `icon` الاسم. شغّله على قائمة أيقوناتك في اختبار:

```ts
import { shouldMirrorIcon, UnknownIconError } from 'vue-rtl-kit'

const missing = []
for (const name of ['arrow-left', 'clock', 'app-bike']) {
  try {
    shouldMirrorIcon(name, { strict: true })
  }
  catch (error) {
    if (!(error instanceof UnknownIconError)) throw error
    missing.push(error.icon)
  }
}
missing // → ['app-bike']
```

يفحص الوضع الصارم الاسم في الاتجاهين، فلا يعتمد الاختبار على `dir`. والقيمة الصريحة لـ`mirror` تتجاوز البحث ولا ترمي خطأً.

## العرض على الخادم

لا تقرأ الدوال المساعدة ولا الدالة التركيبية ولا المكوّن شيئًا من DOM. يكتب الخادم العكس في HTML اعتمادًا على مخزن الاتجاه، فلا تنقلب الأيقونة بعد الترطيب (hydration). راجع [مرجع عكس الأيقونات](/ar/api#rtl-icon) للتواقيع والأنواع الكاملة.
