# الأدراج والألواح المنزلقة في واجهات RTL

درج التنقّل الموضوع عند `start` ينتمي إلى الحافة اليسرى في صفحة إنجليزية، وإلى الحافة اليمنى في صفحة عربية. ينبغي أن ينزلق من تلك الحافة، ويُغلق بالسحب نحوها، ويلتقط سحب الفتح من حافتها، ويُقفل تمرير الصفحة بإضافة حشوة في جهة شريط التمرير (اليسار في RTL واليمين في LTR). يحدّد `DrawerPanel` و`useDrawer` موضع اللوحة بالخصائص المنطقية ويستنتجان المحور الفعلي من الاتجاه النشط.

## إضافة لوحة درج

استورد `DrawerPanel` محليًا واربط حالة الفتح عبر `v-model`. لا يأتي المكوّن بورقة أنماط تتجاوز الموضع، فحدّد للوحة العرض أو الارتفاع والخلفية والحشوة وقيمة `z-index` الخاصة بك.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DrawerPanel } from 'vue-rtl-kit'

const open = ref(false)
</script>

<template>
  <button type="button" @click="open = true">القائمة</button>

  <DrawerPanel v-model="open" side="start" label="التنقّل الرئيسي" class="drawer">
    <template #default="{ close }">
      <header class="drawer-head">
        <h2>القائمة</h2>
        <button type="button" aria-label="إغلاق" @click="close">×</button>
      </header>
      <nav>
        <a href="/home">الرئيسية</a>
        <a href="/settings">الإعدادات</a>
      </nav>
    </template>
  </DrawerPanel>
</template>

<style>
.rtl-drawer-backdrop {
  z-index: 40;
  background: rgb(0 0 0 / 0.4);
}

.drawer {
  z-index: 50;
  inline-size: min(20rem, 85vw);
  padding: 1rem;
  background: Canvas;
  color: CanvasText;
  transition: transform 200ms ease-out;
}
</style>
```

عندما تكون `modal` مساوية `true` (القيمة الافتراضية)، يعرض `DrawerPanel` طبقة خلفية `div.rtl-drawer-backdrop` خلف `div.rtl-drawer-panel`، ويحصر `Tab` و`Shift+Tab` داخل اللوحة، ويعيد التركيز إلى الزر الفاتح عند الإغلاق، ويقفل تمرير الصفحة مع تعويض عرض شريط التمرير في الجهة الصحيحة، ويغلق عند النقر على الخلفية أو الضغط على `Escape`. مرّر `:modal="false"` للوحة جانبية غير مشروطة دون خلفية أو حصر تركيز أو قفل تمرير.

## الجهات المنطقية والحواف الفعلية

تسمّي `side` حافةً منطقية. تحمل اللوحة السمة `dir` المحلولة وتستخدم `inset-block` و`inset-inline` وحدهما، فينتقل الدرج فورًا إلى الحافة المقابلة إذا تغيّر الاتجاه أثناء التشغيل.

| `side` | الحافة الفعلية في LTR | الحافة الفعلية في RTL | إشارة `enterSign` في LTR / RTL |
| --- | --- | --- | --- |
| `start` (الافتراضي) | `left` | `right` | `-1` / `1` |
| `end` | `right` | `left` | `1` / `-1` |
| `top` | `top` | `top` | `-1` / `-1` |
| `bottom` | `bottom` | `bottom` | `1` / `1` |

دون خاصية `dir`، يقرأ الدرج اتجاه أقرب `<RtlProvider>` أو مخزن `createRtl()`، ثم يرجع إلى `'ltr'`.

## الإيماءات ولوحة المفاتيح وتقليل الحركة

- **السحب للإغلاق**: سحب اللوحة نحو حافتها يتبع المؤشر ويغلقها عند الإفلات بعد تجاوز `40%` من مقاس اللوحة (`threshold: 0.4`) أو بسحبة سريعة نحو الحافة لا تقل عن `0.5 px/ms` (`minVelocity: 0.5`، والقيمة `0` مقبولة). والسحبة السريعة عائدة نحو جهة الفتح لا تغلق الدرج أبدًا. التمرير العمودي على المحور الآخر والسحب بعيدًا عن الحافة يبقيان الدرج مفتوحًا، والضغط الذي يبدأ على رابط أو زر أو حقل يُترك لذلك العنصر.
- **Escape وحصر التركيز**: يغلق `Escape` الدرج ما لم تكن `closeOnEscape` مساوية `false`؛ وعند فتح عدة أدراج يستجيب الأعلى فقط (آخر ما فُتح). في الوضع المشروط `modal`، يدور `Tab` و`Shift+Tab` بين العناصر القابلة للتركيز داخل اللوحة، أو يبقيان التركيز على اللوحة نفسها عند خلوّها منها.
- **تقليل الحركة**: تنزلق اللوحة عند فتحها خلال ٢٠٠ مللي ثانية من حافتها عبر Web Animations API؛ ومع `prefers-reduced-motion: reduce` تظهر في مكانها دون حركة.

## عرض وسومك الخاصة

توفّر `useDrawer` منطق الموضع ولوحة المفاتيح وحصر التركيز وقفل التمرير والسحب نفسه دون فرض وسوم معيّنة. انشر `backdropProps` على الخلفية و`panelProps` على اللوحة، أو اربط `swipeHandlers` بمقبض سحب منفصل.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useDrawer } from 'vue-rtl-kit'

const open = ref(false)
const { panelProps, backdropProps, placement } = useDrawer({
  open,
  side: 'end',
  modal: true,
  closeOnEscape: true,
})
</script>

<template>
  <button type="button" @click="open = true">تصفية ({{ placement.physical }})</button>

  <div v-if="open" v-bind="backdropProps" class="backdrop" />
  <aside v-if="open" v-bind="panelProps" class="sheet">
    <button type="button" @click="open = false">إغلاق</button>
  </aside>
</template>
```

على الخادم لا تلمس `useDrawer` كائن `window` ولا `document` ولا تقفل التمرير ولا تسجّل مستمعات، وتعيد سمات `panelProps` و`backdropProps` المنطقية الكاملة جاهزة للعرض على الخادم.

## استخدام القواعد خارج Vue

جميع دوال الدرج الخمس في `src/drawer.ts` نقية وخالية من Vue ومن DOM.

```ts
import {
  drawerEdgeZone,
  drawerGesture,
  drawerPlacement,
  focusTrapStep,
  scrollLockInfo,
} from 'vue-rtl-kit'

drawerPlacement('start', 'rtl')
// { physical: 'right', insets: { insetBlock: '0', insetInline: '0 auto' }, enterSign: 1 }

drawerGesture({ dx: 140, dy: 0, velocity: 0.2, size: 300, side: 'start', dir: 'rtl' }) // 'close'
drawerGesture({ dx: -140, dy: 0, velocity: 0.2, size: 300, side: 'start', dir: 'rtl' }) // 'stay'

drawerEdgeZone(390, 400, 'start', 'rtl') // true
drawerEdgeZone(10, 400, 'start', 'rtl') // false

focusTrapStep('Tab', false, { index: 2, count: 3 }) // 0
focusTrapStep('Tab', true, { index: 0, count: 3 }) // 2
focusTrapStep('Tab', false, { index: 0, count: 0 }) // -1

scrollLockInfo({ innerWidth: 1280, clientWidth: 1265, dir: 'rtl' })
// { gutter: 15, side: 'left' }
```

راجع [مرجع الدرج](/ar/api#drawer) لكل الخيارات والقيم المعادة والأنواع.
