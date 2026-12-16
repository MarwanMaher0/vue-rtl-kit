# العرض الدوّار في واجهات RTL

في الصفحة العربية تظهر الشريحة التالية على اليسار، لكن ترتيب الشرائح في بياناتك لا يتغيّر. يحافظ `CarouselTrack` على الترتيب المنطقي، ويعكس المسار بتحويل واحد، ويبدّل سهمي لوحة المفاتيح مع الاتجاه، فيبقى «التالي» دائمًا «نحو نهاية السطر».

## إضافة عرض دوّار

استورد `CarouselTrack` محليًا. اربط `v-model:index` بفهرس أول شريحة ظاهرة، وضع شرائحك في المنفذ الافتراضي، وسمِّ المنطقة عبر `aria-label`. لا يتطلّب ذلك تثبيت الإضافة.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { CarouselTrack } from 'vue-rtl-kit'

const index = ref(0)
const slides = ['one', 'two', 'three', 'four']
</script>

<template>
  <CarouselTrack v-model:index="index" :per-view="2" loop aria-label="Featured photos">
    <figure v-for="slide in slides" :key="slide">
      <img :src="`/slides/${slide}.jpg`" alt="">
    </figure>
  </CarouselTrack>
</template>
```

تُغلَّف كل شريحة تعرضها في عنصر يحمل خصائص الإتاحة الخاصة بالشرائح، وتحصل الشرائح خارج النافذة الظاهرة على `aria-hidden`. يأتي عدد الشرائح من المنفذ، فيتبع المسار بياناتك: حذف شرائح يعيد الفهرس إلى النطاق المتاح، والمنفذ الفارغ يعرض منطقة فارغة مع تعطيل زري التحكم.

يُزاح المسار بالإزاحة الموقّعة القادمة من `slidePosition`، وهي موجبة في LTR وسالبة في RTL، فيخدم تحويل `translateX()` واحد الاتجاهين معًا، ولا يغيّر قلب `dir` أثناء التشغيل سوى الإشارة. يُقاس عرض الشريحة والفجوة من أول شريحة ومن `column-gap` المحسوب للمسار بعد التركيب؛ مرّر `slide-size` و`gap` لتحديدهما بنفسك.

## لوحة المفاتيح والاتجاه

- **السهمان الأيسر والأيمن** ينقلان شريحة واحدة: السهم الأيمن يتقدّم في LTR، والأيسر يتقدّم في RTL. يتبع المفتاحان نهاية السطر لا الشاشة.
- **Home وEnd** ينقلان إلى أول وآخر موضع. يتوقّف التنقّل عند الأطراف ما لم تمرّر `loop`.
- يبقى `prev` و`next` بالترتيب المنطقي في DOM. يشير سهمهما إلى بداية السطر ونهايته، فينعكس السهمان في RTL ويحتفظ الزران بمعناهما.
- اربط المنطقة بـ`tabindex="0"` إذا أردت أن تستقبل التركيز دون وجود زر داخلها.

## التشغيل التلقائي

يتلقّى `autoplay` فاصلًا زمنيًا بالميلي ثانية ومفتاحَي الإيقاف المؤقت. لا يبدأ على الخادم أبدًا، ولا يبدأ ما دام المستخدم يفضّل تقليل الحركة، ويتوقّف مؤقتًا أثناء وجود المؤشر فوق العرض الدوّار، وأثناء وجود التركيز داخله، وأثناء إخفاء التبويب. تُحرَّر المؤقتات والمستمعات عند إزالة المكوّن.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { CarouselTrack } from 'vue-rtl-kit'

const index = ref(0)
const autoplay = { interval: 4000, pauseOnHover: true, pauseOnFocus: true }
</script>

<template>
  <CarouselTrack v-model:index="index" loop :autoplay="autoplay">
    <img v-for="slide in ['one', 'two', 'three']" :key="slide" :src="`/slides/${slide}.jpg`" alt="">
  </CarouselTrack>
</template>
```

## عرض مسارك الخاص

استخدم `useCarousel` إذا أردت امتلاك الوسوم. مرّر مرجع `ref` قابلًا للكتابة إلى `index`، وانشر `rootProps` على العنصر الذي يغلّف العرض الدوّار: فهي تحمل معالجات لوحة المفاتيح والتركيز والمؤشر وخصائص إتاحة المنطقة.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useCarousel } from 'vue-rtl-kit'

const index = ref(0)
const { next, prev, offset, rootProps, isPlaying } = useCarousel({
  index,
  count: () => 4,
  perView: 2,
  loop: true,
  dir: () => 'rtl',
  slideSize: 200,
  gap: 16,
})
</script>

<template>
  <div v-bind="rootProps" tabindex="0" style="overflow: hidden">
    <div style="display: flex" :style="{ transform: `translateX(${-offset}px)` }">
      <div v-for="slide in 4" :key="slide" style="flex: 0 0 auto; width: 200px">{{ slide }}</div>
    </div>
    <button type="button" @click="prev">Prev</button>
    <button type="button" @click="next">Next</button>
    <span v-if="isPlaying">Playing</span>
  </div>
</template>
```

تحصر الدالة التركيبية الفهرس في النطاق المتاح، فلا يترك تقلّص `count` أو تزايد `perView` المسار على نافذة فارغة. ويخبرك `canPrev` و`canNext` بما إذا كانت الخطوة ستنقل العرض.

## إجراء الحسابات دون Vue

```ts
import { carouselAria, carouselBounds, carouselKeyboard, carouselNext, slidePosition } from 'vue-rtl-kit'

carouselBounds({ count: 5, perView: 2 }) // { maxIndex: 3, pageCount: 3 }
carouselNext({ index: 0, count: 5, perView: 2 }) // { index: 1, pageCount: 3 }
carouselNext({ index: 3, count: 5, perView: 2, loop: true }) // { index: 0, pageCount: 3 }
carouselKeyboard('ArrowLeft', { index: 0, count: 5, dir: 'rtl' }) // 1
carouselKeyboard('ArrowLeft', { index: 0, count: 5, dir: 'ltr' }) // 0
carouselKeyboard('Home', { index: 3, count: 5 }) // 0
carouselKeyboard('a', { index: 0, count: 5 }) // null
slidePosition(2, { dir: 'ltr', slideSize: 200, gap: 16 }) // 432
slidePosition(2, { dir: 'rtl', slideSize: 200, gap: 16 }) // -432
const { region, slide } = carouselAria({ index: 0, count: 3, label: 'Featured' })
region // { role: 'group', 'aria-roledescription': 'carousel', 'aria-label': 'Featured' }
slide(1, '2 of 3') // { role: 'group', 'aria-roledescription': 'slide', 'aria-label': '2 of 3', 'aria-hidden': true }
```

العرض الدوّار الفارغ (`count: 0`) و`perView` الأكبر من عدد الشرائح و`NaN` في أي حقل تُفضي كلها إلى فهرس صالح. تستخدم الإزاحة اتفاقية الإشارات نفسها التي يستخدمها `scrollLeft`: طبّق `translateX(-offset)`.

تعمل الدوال المساعدة والدالة التركيبية والمكوّن عند العرض على الخادم. راجع [مرجع العرض الدوّار](/ar/api#carousel) للخيارات والقيم المُعادة وخصائص المنافذ.
