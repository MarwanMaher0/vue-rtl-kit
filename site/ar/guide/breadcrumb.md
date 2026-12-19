# مسار التنقّل (Breadcrumbs) في واجهات RTL

مسار التنقّل صفّ من التسميات يفصل بينها فاصل محايد، وفي RTL تسوء ثلاثة أمور في آن واحد. يظلّ السهم chevron يشير إلى اليمين، فيُقرأ المسار بالمقلوب. ويجلس الفاصل بين تسمية عربية وأخرى إنجليزية، أو بجانب تسمية إنجليزية فيها أقواس مثل `Account (2)`، فيحلّه خوارزمية يونيكود ثنائية الاتجاه وفق الفقرة كلها لا وفق جيرانه. ويُقصّ المسار الطويل بـ`slice()`، فيختفي صفحته الحالية وقد يُقطع حرف في منتصف عنصر كتابي (grapheme) واحد.

يعالج `BreadcrumbNav` و`useBreadcrumbs` الثلاثة معًا: يشير الفاصل نحو نهاية السطر، وكل تسمية معزولة، ويُطوى وسط المسار الطويل خلف زر مع بقاء الصفحة الحالية ظاهرة.

## إضافة مسار

استورد `BreadcrumbNav` محليًا؛ فهو لا يُسجَّل عبر `createRtl()`. مرّر المسار بالترتيب المنطقي: العنصر الأول هو الصفحة الرئيسية والأخير هو الصفحة الحالية. أعطِ كل عنصر `href` ما عدا العنصر الحالي.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { BreadcrumbNav } from 'vue-rtl-kit'

const trail = ref([
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'Gaming', href: '/products/laptops/gaming' },
  { label: 'X15' },
])
</script>

<template>
  <BreadcrumbNav :items="trail" dir="rtl" max-visible="4" />
</template>
```

يعرض المكوّن عنصر `nav` دلاليًّا (landmark) يحتوي على `ol`. مع خمسة عناصر وقيمة `maxVisible` الافتراضية `4`، يظهر المسار بصورة `Home … Gaming X15`: العنصر الأول، وزر يكشف العنصرين المخفيين، وآخر عنصرين. الزر عنصر `<button>` حقيقي يحمل `aria-expanded` وتسمية مثل `Show 2 hidden items`؛ والضغط عليه مرة أخرى يطوي المسار. يُحتسب الزر ضمن `maxVisible`.

يُحدَّد الاتجاه بالترتيب: خاصية `dir`، ثم أقرب `<RtlProvider>` أو نطاق `createRtl()`، ثم `'ltr'`. لا يُستنتج أبدًا من التسميات، لذا مرّر `dir="rtl"` لمسار ليس داخل نطاق RTL. تغيير `dir` أثناء التشغيل يعكس الفواصل في مكانها؛ وتبقى التسميات بترتيبها المنطقي ولا تُعكس أبدًا، فتقرأها التقنيات المساعدة من الصفحة الرئيسية إلى الصفحة الحالية في الاتجاهين.

## الفواصل والتسميات

| `separator` | LTR | RTL |
| --- | --- | --- |
| `chevron` (الافتراضي) | `›` | `‹` |
| `arrow` | `→` | `←` |
| `slash` | `/` | `/` |
| `dot` | `•` | `•` |

يشير chevron والسهم نحو نهاية السطر: يمينًا في LTR ويسارًا في RTL. ولا يتغيّر الشرطة المائلة والنقطة. كل فاصل عنصر `span` يحمل `aria-hidden`، فتتخطّاه قارئات الشاشة، ويُغلَّف الفاصل المعكوس بعزل LTR (`dir="ltr"` مع `unicode-bidi: isolate`) لأن `‹` علامة تنصيص مقترنة كان خوارزمية الاتجاه ستعكسها من جديد داخل نص RTL.

تمرّ كل تسمية عبر `breadcrumbLabel`: تُحذف محارف التحكم ثنائية الاتجاه المضمّنة، وتُقصّ التسمية إلى `maxChars` عنصرًا كتابيًا (`32` افتراضيًا) مع علامة حذف، وتُغلَّف بـ`FSI … PDI`. يتبع العزل أول حرف قوي في التسمية، فيحتفظ `Account (2)` بأقواسه في مكانها بين العناصر العربية، وتحتفظ التسمية العربية بعلامة الحذف عند نهايتها المنطقية داخل مسار إنجليزي، ولا يُفصل حرف عن علاماته أبدًا. غيّر الحد عبر `max-chars`.

يستبدل منفذ `#item` رابط العنصر أو نصه، ويستبدل منفذ `#separator` محرف الفاصل. تستبدل المنافذ المحتوى فقط: يحتفظ المكوّن بعنصر القائمة و`aria-current="page"` على العنصر الحالي وغلاف `aria-hidden` للفاصل وزر الكشف.

```vue
<BreadcrumbNav :items="trail" dir="rtl">
  <template #item="{ item, current, label }">
    <router-link v-if="item.href && !current" :to="item.href">{{ label }}</router-link>
    <span v-else>{{ label }}</span>
  </template>
  <template #separator="{ char, mirrored }">
    <span :data-mirrored="mirrored">{{ char }}</span>
  </template>
</BreadcrumbNav>
```

ضع في المنافذ نصًا أو أيقونات زخرفية، لا أزرارًا. لا يحمل العنصر الحالي رابطًا، فلا ينبغي أن يكون محتوى منفذه رابطًا أيضًا.

## ترجمة زر الإظهار

الاسم المتاح لزر الإظهار إنجليزي افتراضيًا (`Show 3 hidden items` و`Hide 3 items`). مرّر `toggle-label` لترجمته: يُستخدم النص كما هو، أو دالة تتلقى عدد العناصر المخفية وهل هي ظاهرة الآن.

```vue
<BreadcrumbNav :items="trail" dir="rtl" toggle-label="إظهار العناصر المخفية" />
<BreadcrumbNav :items="trail" dir="rtl" :toggle-label="(count, expanded) => (expanded ? 'إخفاء العناصر' : `إظهار ${count} من العناصر المخفية`)" />
```

مع `useBreadcrumbs` أنت من يكتب الوسوم، فاضبط `aria-label` على زرّك من `hiddenCount` و`isExpanded`.

## البيانات المنظّمة

فعّل `json-ld` ومرّر العنوان المطلق `base-url` لموقعك لتعرض عنصر `<script type="application/ld+json">` يحمل `BreadcrumbList` من schema.org. تبدأ المواضع من `1` وتتبع الترتيب المنطقي، وهو ما تتوقّعه محرّكات البحث في صفحات RTL أيضًا. يكون `name` التسمية كاملة دون اقتطاع، و`item` عنوانًا مطلقًا: يُبقى `href` الذي يحمل مخططًا (scheme)، ويُحلّ النسبي وفق `base-url` كما يحلّ المتصفّح الروابط، ولا يحصل العنصر بلا `href` (الصفحة الحالية) على `item`.

```vue
<BreadcrumbNav :items="trail" dir="rtl" json-ld base-url="https://example.com/docs/" />
```

يُهرَّب الـJSON ليناسب عنصر script: تتحوّل `<` و`>` و`&` وU+2028 وU+2029 إلى تهريبات `\\uXXXX`، فلا تستطيع تسمية إغلاق العنصر أبدًا. يضعه المكوّن عبر `innerHTML` على عنصر `<script>` من النوع `application/ld+json` لا ينفّذه المتصفّح أبدًا، ولا يستخدم `v-html`.

## عرض وسومك الخاصة

استخدم `useBreadcrumbs` عندما تريد التحكّم في الوسوم بنفسك. يعيد العناصر الظاهرة `visible` والمخفية `hidden`، و`hiddenAt` (الموضع في `visible` الذي تنتمي إليه العناصر المخفية والزر)، و`hiddenCount`، و`separator`، و`toggleLabel`، و`expand`، و`collapse`، و`isExpanded`، و`label`، و`schema`، و`aria` (`navProps` لعنصر `nav` و`itemProps(isCurrent)` لعنصر واحد).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useBreadcrumbs } from 'vue-rtl-kit'

const trail = ref([
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'Gaming', href: '/products/laptops/gaming' },
  { label: 'X15' },
])
const container = ref<HTMLElement | null>(null)
const { visible, hiddenAt, hiddenCount, separator, toggleLabel, expand, collapse, isExpanded, label, aria } = useBreadcrumbs({
  items: trail,
  dir: 'rtl',
  container,
})
</script>

<template>
  <nav ref="container" v-bind="aria.navProps" dir="rtl">
    <ol>
      <template v-for="(item, position) in visible" :key="item.label">
        <li v-if="position === hiddenAt && hiddenCount">
          <button type="button" data-crumb-toggle :aria-expanded="isExpanded" :aria-label="toggleLabel" @click="isExpanded ? collapse() : expand()">…</button>
        </li>
        <li data-crumb :aria-current="position === visible.length - 1 ? 'page' : undefined">
          <span v-if="position" data-crumb-separator aria-hidden="true">{{ separator.char }}</span>
          <a v-if="item.href" :href="item.href">{{ label(item) }}</a>
          <span v-else>{{ label(item) }}</span>
        </li>
      </template>
    </ol>
  </nav>
</template>
```

يطوي مسار جديد أو قيمة `maxVisible` جديدة المسار من جديد. ولا تفعل `expand()` شيئًا ما دام المسار كله ظاهرًا.

## ملاءمة المسار لعرض حاويه

مرّر `container` ليطوى المسار أكثر عندما لا تتّسع العناصر. تراقب الدالة التركيبية العنصر عبر `ResizeObserver`، وتقيس العناصر المرسومة داخله عبر الخصائص `data-crumb` و`data-crumb-separator` و`data-crumb-toggle`، وتمرّر العروض إلى `fitBreadcrumbs`. تُقدَّر العناصر غير المرسومة بعرض أوسع عنصر قِيس حتى الآن، فلا تتجاوز النتيجة العرض ولا تتذبذب. لا يُقاس أي شيء على الخادم أو عندما يكون عرض العنصر صفرًا، ويُفصل المراقب عند إزالة المكوّن.

```ts
import { fitBreadcrumbs } from 'vue-rtl-kit'

fitBreadcrumbs([40, 300, 40, 60], { available: 450, separatorWidth: 8, ellipsisWidth: 20 })
// => 1: يتّسع للعنصرين الأول والأخير والفجوة وعنصر واحد من الوسط
```

تعيد `fitBreadcrumbs(widths, { available, separatorWidth, ellipsisWidth })` عدد العناصر الوسطى التي تتّسع بين العنصرين الأول والأخير. إذا اتّسع المسار كله، تكون النتيجة `widths.length - 2`؛ وإلا تُعَدّ العناصر الوسطى من الأعرض إلى الأضيق، فتصحّ النتيجة أيًّا كانت العناصر المُبقاة.

## بناء مسار دون Vue

```ts
import { breadcrumbAria, breadcrumbLabel, breadcrumbSchema, breadcrumbSeparator, collapseBreadcrumbs, schemaToJsonLd } from 'vue-rtl-kit'

collapseBreadcrumbs(['Home', 'Products', 'Laptops', 'Gaming', 'X15'])
// => { visible: ['Home', 'Gaming', 'X15'], hidden: ['Products', 'Laptops'], collapsed: true }

breadcrumbSeparator('chevron', 'rtl') // => { char: '‹', mirrored: true }
breadcrumbLabel('Account (2)', { maxChars: 9 }) // => '\u2068Account …\u2069'
breadcrumbAria() // => { navProps: { 'aria-label': 'Breadcrumb' }, itemProps: [Function] }
schemaToJsonLd(breadcrumbSchema([{ label: 'Home', href: '/' }], { baseUrl: 'https://example.com' }))
// => '{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Home","item":"https://example.com/"}]}'
```

يُبقي `collapseBreadcrumbs(items, { maxVisible = 4, keepFirst = 1, keepLast = 2 })` العنصر الأخير دائمًا: `keepLast` لا يقلّ عن `1`، وعندما لا تتّسع الحدود معًا يتقلّص `keepFirst` أولًا. تُقتطع الكسور من الحدود، وتعود كل قيمة غير منتهية إلى مبدئها الافتراضي. ويُعاد المسار الذي يتّسع لـ`maxVisible` كاملًا مع `hidden` فارغة.

الدوال المساعدة والدالة التركيبية والمكوّن آمنة عند العرض على الخادم. راجع [مرجع مسار التنقّل](/ar/api#breadcrumbs) للخيارات والقيم المُعادة وخصائص المنافذ.
