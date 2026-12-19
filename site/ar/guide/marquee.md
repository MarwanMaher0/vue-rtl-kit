# الشريط المتحرّك في واجهات RTL

الأشرطة المتحرّكة المكتوبة لصفحات اليسار إلى اليمين تتحرّك في الاتجاه الخطأ بالعربية وتواصل الحركة حتى عندما يفضّل القارئ تقليل الحركة. يُمرّر `MarqueeTrack` المحتوى نحو نهاية السطر افتراضيًا (من اليمين إلى اليسار في RTL)، ويكرّر المنفذ بعدد يكفي لمنع الفراغات، ويسم النسخ المكرّرة بـ`aria-hidden`، ويتوقّف تمامًا عند تفعيل `prefers-reduced-motion: reduce`.

## إضافة شريط متحرّك

استورد `MarqueeTrack` محليًا. ضع عناصر الشريط في المنفذ الافتراضي، وسمِّ المنطقة عبر `label`، واضبط عند الحاجة `speed` (بكسل في الثانية) و`flow` (`'end'` أو `'start'`). لا يتطلّب ذلك تثبيت الإضافة.

```vue
<script setup lang="ts">
import { MarqueeTrack } from 'vue-rtl-kit'

const headlines = ['إطلاق الإصدار الجديد', 'دعم كامل للغة العربية', 'خصم خاص اليوم']
</script>

<template>
  <MarqueeTrack :speed="60" flow="end" label="آخر الأخبار">
    <span v-for="item in headlines" :key="item" style="margin-inline-end: 24px">
      {{ item }}
    </span>
  </MarqueeTrack>
</template>
```

يقيس المكوّن النسخة الأولى والحاوية بعد التركيب عبر `ResizeObserver`، ويكرّر المنفذ الافتراضي بما يملأ الحاوية مع نسخة إضافية، ويحقن ورقة أنماط `@keyframes` واحدة فقط لكل مستند. تبقى النسخة `0` وحدها ظاهرة للتقنيات المساعدة بينما تحمل النسخ المكرّرة `aria-hidden="true"` و`inert` فلا يصل إليها مستخدم لوحة المفاتيح (وحيث لا يُدعم `inert` تأخذ عناصرها القابلة للتركيز `tabindex="-1"`).

تعتمد جميع أنماط التخطيط على خصائص CSS المنطقية (`inline-size` و`margin-inline-start` و`column-gap`) دون أي استخدام لـ`v-html`.

## الاتجاه وتقليل الحركة

- **التدفّق الافتراضي (`flow="end"`)** يحرّك المحتوى نحو نهاية السطر: من اليمين إلى اليسار في `dir="rtl"` ومن اليسار إلى اليمين في `dir="ltr"`. مرّر `flow="start"` لعكس الحركة في الاتجاهين.
- **تبديل `dir` أثناء التشغيل** يحدّث اتجاه المسار والحركة فورًا دون إعادة تركيب المكوّن أو إعادة حقن أوراق الأنماط.
- **تقليل الحركة** يوقف الحركة (`animation: none`)، ويعرض نسخة واحدة، ولا يشغّل أي مراقِبات.
- **التمرير بالمؤشر والتركيز وإخفاء التبويب** توقف الحركة مؤقتًا في موضعها دون إعادة ضبطها.

## عرض مسارك الخاص

استخدم `useMarquee` إذا أردت امتلاك الوسوم. مرّر `dir` كمرجع `ref` أو دالة قراءة (أو أغفله ليرث أقرب نطاق اتجاه)، واربط `style` و`rootProps`، واستدعِ `measure(contentEl, containerEl)` عند التركيب.

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { marqueeAria, useMarquee } from 'vue-rtl-kit'

const rootEl = ref<HTMLElement | null>(null)
const contentEl = ref<HTMLElement | null>(null)
const aria = marqueeAria({ label: 'Headlines' })
const { copies, style, paused, toggle, measure, rootProps } = useMarquee({
  speed: 60,
  flow: 'end',
  pauseOnHover: true,
  pauseOnFocus: true,
})

onMounted(() => {
  measure(contentEl.value, rootEl.value)
})
</script>

<template>
  <div ref="rootEl" v-bind="{ ...aria.region, ...rootProps }" style="overflow: hidden; inline-size: 100%">
    <div style="display: flex; inline-size: max-content; column-gap: 24px" :style="style">
      <div
        v-for="index in copies"
        :key="index"
        :ref="(el) => { if (index === 1) contentEl = el as HTMLElement | null }"
        v-bind="aria.copy(index - 1)"
        style="flex-shrink: 0"
      >
        <span>Breaking news</span>
      </div>
    </div>
    <button type="button" @click="toggle">{{ paused ? 'Resume' : 'Pause' }}</button>
  </div>
</template>
```

يربط `useMarquee` مراقب `ResizeObserver` لإعادة القياس عند تغيّر حجم الحاوية أو المحتوى، ويوقف الحركة تلقائيًا عند إخفاء التبويب (`visibilitychange`)، ولا يشغّل شيئًا على الخادم أو مع تفضيل تقليل الحركة، ويفصل كل المراقِبات والمستمعات عند الإزالة.

## إجراء الحسابات دون Vue

```ts
import {
  marqueeAria,
  marqueeDirection,
  marqueeDuration,
  marqueeKeyframes,
  marqueeLoop,
  marqueeStyle,
} from 'vue-rtl-kit'

marqueeDirection('end', 'rtl') // 'left'
marqueeDirection('end', 'ltr') // 'right'
marqueeDirection('start', 'rtl') // 'right'
marqueeDirection('start', 'ltr') // 'left'
marqueeLoop({ contentWidth: 200, containerWidth: 400, gap: 24 }) // { copies: 3, distance: 224, shift: 33.333333333333336 }
marqueeLoop({ contentWidth: 0, containerWidth: 400 }) // { copies: 1, distance: 0, shift: 0 }
marqueeDuration({ distance: 600, speed: 60 }) // 10
marqueeDuration({ distance: 60, speed: 60 }) // 5
marqueeKeyframes('ticker', { direction: 'left', distance: 224 })
// '@keyframes ticker { from { transform: translate3d(0px, 0, 0); } to { transform: translate3d(-224px, 0, 0); } }'
marqueeStyle({ direction: 'left', duration: 10, paused: false, reducedMotion: true }) // { animation: 'none' }
const { region, copy } = marqueeAria({ label: 'News' })
region // { role: 'marquee', 'aria-live': 'off', 'aria-label': 'News' }
copy(1) // { 'aria-hidden': true, inert: '' }
```

العروض الصفرية والسالبة و`NaN` تعود بأمان إلى `{ copies: 1, distance: 0, shift: 0 }`، وتُحصر المدة دائمًا بين `5` و`240` ثانية.

تعمل الدوال المساعدة والدالة التركيبية والمكوّن عند العرض على الخادم. راجع [مرجع الشريط المتحرّك](/ar/api#marquee) للخيارات والقيم المُعادة وخصائص المنافذ.
