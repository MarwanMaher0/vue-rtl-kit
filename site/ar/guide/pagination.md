# التنقّل بين الصفحات في واجهات RTL

في قائمة نتائج عربية، يكون الانتقال إلى الصفحة التالية باتجاه اليسار، لكن أرقام الصفحات تظلّ تصاعدية في البيانات. أبقِ الأزرار بالترتيب المنطقي التصاعدي ودع `dir` يحدّد مواضعها. عكس المصفوفة يعكس أيضًا ترتيب القراءة لدى التقنيات المساعدة.

## إضافة أداة التنقّل

استورد `PaginationNav` محليًا، أو استخدم المكوّن العام الذي تسجّله `createRtl()` ما لم يكن `registerGlobals` يساوي `false`. اربط `v-model:page` بالصفحة الحالية ومرّر عدد الصفحات، لا عدد النتائج. لا يتطلّب الاستيراد المحلي تثبيت الإضافة. إذا لم تمرّر `page`، يدير المكوّن اختياره داخليًا بدءًا من الصفحة `1`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { PaginationNav } from 'vue-rtl-kit'

const page = ref(3)
const pageCount = ref(10)
</script>

<template>
  <PaginationNav
    v-model:page="page"
    :page-count="pageCount"
    locale="ar-EG"
    aria-label="صفحات نتائج البحث"
  >
    <template #next="{ label }">{{ label }}</template>
  </PaginationNav>
</template>
```

استخدم `page` لعرض نتائج الصفحة أو جلبها. تغيّر أزرار المكوّن حالة الصفحة دون جلب البيانات أو تعديل عنوان URL. تتيح منافذ `item` و`prev` و`next` تخصيص المحتوى مع إبقاء الأزرار وتسمياتها وسلوك لوحة المفاتيح. ضع فيها نصًا أو أيقونات زخرفية، لا روابط أو أزرارًا أخرى.

إذا لم تمرّر `locale`، تستخدم الأداة لغة أقرب `<RtlProvider>` أو `createRtl()`، ثم الإنجليزية عند غياب النطاق. يُحدّد الاتجاه بشكل مستقل: لقيمة `dir` الصريحة الأولوية، ثم لاتجاه أقرب نطاق في المكتبة، ثم لما تستنتجه [`directionOfLocale`](/ar/guide/text-helpers) من وسم اللغة. داخل نطاق LTR، مرّر `dir="rtl"` إذا أردت تنقّلًا من اليمين إلى اليسار بغضّ النظر عن اتجاه الواجهة المحيطة.

## التنقّل بلوحة المفاتيح والتركيز

- **Tab** ينقل التركيز إلى زر الصفحة الحالية، وهو نقطة التركيز الوحيدة عند التنقّل بـTab داخل الأداة. ويحمل الزر `aria-current="page"`.
- **السهمان الأيسر والأيمن** ينقلان صفحة واحدة: السهم الأيمن يتقدّم في LTR، والأيسر يتقدّم في RTL.
- **Home وEnd** ينقلان إلى الصفحة الأولى والأخيرة على الترتيب. يتوقّف التنقّل عند الأطراف ولا يلتفّ.
- إذا كان التركيز داخل الأداة عند تغيير الصفحة، ينتقل إلى زر الصفحة الحالية الجديد بعد العرض. لا يسحب التغيير من خارج الأداة التركيز من عنصر آخر.

## عرض أزرارك الخاصة

استخدم `usePagination` للتحكّم في الوسوم بنفسك. مرّر مرجع `ref` قابلًا للكتابة أو مرجعًا محسوبًا بدالة ضبط إلى `page`، فتحدّثه دوال التنقّل. وإذا كانت الحالة في مكوّن أب أو في موجّه المسارات، فمرّر دالة جالبة للصفحة مع `onPageChange` لاعتماد القيمة الجديدة. تتبع الواجهة بعد ذلك القيمة الخارجية.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { usePagination } from 'vue-rtl-kit'

const model = ref(3)
const pageCount = ref(10)
const { items, page, dir, locale, navRef, onKeydown, tabIndex, goTo, ariaLabel } = usePagination({
  page: model, pageCount, locale: 'ar-EG-u-nu-arab',
})
const digits = new Intl.NumberFormat(locale.value, { useGrouping: false })
</script>

<template>
  <nav ref="navRef" :dir="dir" :lang="locale" aria-label="صفحات نتائج البحث" @keydown="onKeydown">
    <template v-for="item in items" :key="item.key">
      <button
        v-if="item.type === 'page'"
        type="button"
        :data-page="item.page"
        :tabindex="tabIndex(item)"
        :aria-current="item.page === page ? 'page' : undefined"
        :aria-label="ariaLabel(item)"
        @click="goTo(item.page)"
      >
        {{ digits.format(item.page) }}
      </button>
      <span v-else aria-hidden="true">…</span>
    </template>
  </nav>
</template>
```

مرّر رقم `data-page` دون توطين (`3` لا `٣`)، لأن الدالة التركيبية تستخدمه للعثور على الزر الذي ستنقل التركيز إليه. اربط `navRef` و`@keydown` بالعنصر الحاوي نفسه. إذا أضفت زرّي السابق والتالي، فأخرجهما من ترتيب Tab بإضافة `tabindex="-1"` للحفاظ على نقطة تركيز واحدة، واربط حالة تعطيلهما بـ`!canPrev` و`!canNext`.

## بناء نطاق أو تنسيق تسمية دون Vue

```ts
import { pageLabel, paginationRange } from 'vue-rtl-kit'

paginationRange({ page: 8, pageCount: 20 })
// 1, …, 7, 8, 9, …, 20

pageLabel(3, { kind: 'of', total: 10 }) // 'Page 3 of 10'
pageLabel(3, { locale: 'ar-MA' }) // 'الصفحة ٣'
pageLabel(3, { locale: 'ar-MA-u-nu-latn' }) // 'الصفحة 3'
pageLabel(3, { locale: 'en-u-nu-arab' }) // 'Page ٣'
```

بالخيارات الافتراضية، يحتوي النطاق على سبعة عناصر إذا بلغ عدد الصفحات سبعًا فأكثر. يتحكّم `siblings` في عدد الصفحات القريبة على جانبي الصفحة الحالية، ويحدّد `boundaries` عدد الصفحات التي تظهر عند كل طرف. عند الاقتراب من أحد الطرفين، يتحرّك النطاق دون أن يتغيّر عدد عناصره. تشير علامة الحذف إلى صفحات غير معروضة ولا تعمل كزر. استخدم `item.key` مفتاحًا للعرض بدل فهرس المصفوفة.

تعمل الدوال المساعدة والدالة التركيبية والمكوّن عند العرض على الخادم. راجع [مرجع التنقّل بين الصفحات](/ar/api#pagination) للخيارات والقيم المُعادة وخصائص المنافذ.
