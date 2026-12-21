# منزلق مقارنة الصور في RTL

يتعطّل منزلق مقارنة الصور (قبل/بعد) في واجهات RTL عندما يفترض أن صورة «قبل» تبدأ من اليسار وأن السحب يمينًا يُظهر المزيد منها. يثبّت `ImageCompare` شريحة `before` عند بداية السطر (اليسار في LTR واليمين في RTL)، ويحرّك الفاصل منطقيًا عبر `inset-inline-start`، ويعكس اتجاه السحب وأسهم لوحة المفاتيح.

## استخدام المكوّن

استورد `ImageCompare` محليًا ومرّر الشريحتين `before` و`after`. اربط `v-model` بنسبة مئوية بين `0` و`100`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ImageCompare } from 'vue-rtl-kit'

const position = ref(50)
</script>

<template>
  <ImageCompare v-model="position" dir="rtl" :step="5">
    <template #before>
      <img src="/before.jpg" alt="قبل" />
    </template>
    <template #after>
      <img src="/after.jpg" alt="بعد" />
    </template>
  </ImageCompare>
</template>
```

عند حذف خاصية `dir`، يقرأ المكوّن الاتجاه واللغة من أقرب `<RtlProvider>` أو نطاق `createRtl()` ثم يقع على `'ltr'`.

## بناء واجهة مخصّصة عبر `useImageCompare`

استخدم `useImageCompare` عندما تريد التحكّم الكامل في عناصر DOM. مرّر مرجع `position` قابلًا للكتابة ومرجع `container`، ثم وزّع `handleStyle` و`handleProps` على المقبض و`clipStyles.before` و`clipStyles.after` على الطبقتين.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useImageCompare } from 'vue-rtl-kit'

const container = ref<HTMLElement | null>(null)
const position = ref(50)
const { handleStyle, clipStyles, handleProps } = useImageCompare({
  position,
  container,
  step: 5,
})
</script>

<template>
  <div ref="container" class="compare">
    <div class="layer" :style="clipStyles.after">
      <img src="/after.jpg" alt="بعد" />
    </div>
    <div class="layer" :style="clipStyles.before">
      <img src="/before.jpg" alt="قبل" />
    </div>
    <div class="handle" :style="handleStyle" v-bind="handleProps" />
  </div>
</template>
```

تستخدم `handleStyle` خصائص CSS منطقية (`inset-block: 0` و`inset-inline-start`). وتحمل `handleProps` سمات `role="slider"` و`tabindex="0"` و`aria-valuemin` و`aria-valuemax` و`aria-valuenow` و`aria-valuetext` (بأرقام عربية هندية للغات `ar`) مع مستمعات المؤشر ولوحة المفاتيح. تُقرَّب `aria-valuenow` ونسب `clip-path` إلى 4 منازل عشرية، وتُحذف من `aria-valuetext` علامات الاتجاه التي يضيفها `Intl` حول علامة النسبة المئوية، فتصبح نصًّا عاديًّا يمكن مقارنته حرفيًّا.

## تنسيق المقبض

للمقبض منطقة لمس بعرض 20px لكنه لا يرسم شيئًا افتراضيًا، ولا تتراكب الطبقتان إلا إذا وضعتهما بنفسك. أضف خطًّا وحلقة تركيز وتخطيط العناصر المخصّصة بنفسك:

```css
.rtl-compare-handle, .handle {
  inline-size: 20px;
  margin-inline-start: -10px; /* centre the 20px hit area on the split */
  background: linear-gradient(#fff, #fff) center / 2px 100% no-repeat;
  filter: drop-shadow(0 0 2px rgb(0 0 0 / 0.6));
}
.rtl-compare-handle:focus-visible, .handle:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.compare { position: relative; overflow: hidden; aspect-ratio: 16 / 9; }
.layer { position: absolute; inset: 0; }
.layer img { inline-size: 100%; block-size: 100%; object-fit: cover; }
```

## اختصارات لوحة المفاتيح

| المفتاح | في LTR | في RTL |
| --- | --- | --- |
| `ArrowRight` | `+step` | `-step` |
| `ArrowLeft` | `-step` | `+step` |
| `ArrowUp` | `+step` | `+step` |
| `ArrowDown` | `-step` | `-step` |
| `PageUp` | `+bigStep` | `+bigStep` |
| `PageDown` | `-bigStep` | `-bigStep` |
| `Home` | `0` | `0` |
| `End` | `100` | `100` |

القيم الافتراضية للخطوات هي `step = 5` و`bigStep = 20`.

## استخدام الدوال المساعدة دون Vue

لا تعتمد دوال الحساب وسمات ARIA في `src/compare.ts` على Vue أو DOM:

```ts
import { compareAria, compareClip, compareKeyboard, comparePosition } from 'vue-rtl-kit'

comparePosition({ clientX: 250, rect: { left: 100, width: 200 }, dir: 'rtl' }) // 25
compareClip(25, 'rtl') // { before: 'inset(0 0 0 75%)', after: 'inset(0 25% 0 0)' }
compareKeyboard('ArrowRight', { position: 50, dir: 'rtl' }) // 45
compareAria(50, { label: 'مقارنة الصور', locale: 'ar' })
```

راجع [مرجع API لمقارنة الصور](/ar/api#image-compare) لجميع الخيارات والقيم المعادة والأنواع.
