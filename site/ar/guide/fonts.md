# خطوط الويب العربية

قد ينتقل جزء من العنوان إلى سطر ثانٍ عندما يحلّ خط الويب محلّ خط النظام. اختر خطًا محليًا مناسبًا منذ العرض الأول ثم اضبط مقاييسه لتقارب مقاييس خط الويب. ولتقليل حجم التنزيل، جهّز ملفًا أصغر للمحارف التي تستخدمها الصفحة فعلًا.

## ابدأ بقائمة الخطوط {#stack}

```ts
import { arabicFontStack } from 'vue-rtl-kit'

arabicFontStack('Cairo')
// "Cairo", "Segoe UI", "Tahoma", "Noto Naskh Arabic", "Noto Sans Arabic", "Geeza Pro", "Droid Arabic Naskh", sans-serif
arabicFontStack('serif', { system: false, generic: 'serif' }) // → '"serif", serif'
```

مرّر اسمًا واحدًا أو قائمة أسماء مرتبة حسب الأفضلية، لا تعبير CSS مفصولًا بفواصل. يتخطّى `system: false` خطوط النظام الستة. يُبقي `quoteNames: false` الأسماء البسيطة دون اقتباس، لكنه يضع الاسم بين علامتَي اقتباس إذا أمكن تفسيره كفئة خطوط عامة أو كلمة محجوزة في CSS أو عدة أسماء. تأتي الفئة `generic` في النهاية دائمًا وقيمتها الافتراضية `sans-serif`.

## قدّم ملفات أصغر {#subsets}

جهّز عند البناء ملف WOFF2 للمحارف العربية مع الحفاظ على قواعد اتصال الحروف ومواضع علامات التشكيل. في الصفحة المختلطة، استخدم عائلة خطوط مستقلة للنص الإنجليزي بدل وضع ملفين كبيرين تحت تعريف الخط نفسه.

```ts
import { arabicFontFaceCss, arabicFontStack } from 'vue-rtl-kit'

const css = arabicFontFaceCss({
  family: 'Cairo',
  files: [
    { src: '/fonts/cairo-ar.woff2', weight: 400 },
    { src: '/fonts/cairo-ar (bold).woff2', weight: 700 },
  ],
})
const stack = arabicFontStack(['Cairo', 'My Latin'])
```

ضع `css` في ورقة الأنماط واستخدم `stack` قيمةً للخاصية `font-family`. يُبقي الإعداد الافتراضي `font-display: swap` النص ظاهرًا أثناء التحميل. يستخدم المتصفح `unicode-range` ليقرّر **هل يحتاج إلى الملف**، لكنه ينزّل الملف بأكمله. لا تقصّ المكتبة ملفات الخطوط ولا تأتي بخطوط مضمّنة.

- `arabic` (الافتراضي): `U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F`. يشمل محارف التحكّم في الوصل والاتجاه.
- `arabic-latin`: يضيف `U+0000-00FF`. اختره لملف واحد يدعم الكتابتين.
- `none`: لا يقيّد الخط عبر `unicode-range`.

الملفات ذات الوزن والنمط نفسيهما بدائل ضمن قائمة `src` واحدة. ضع الصيغة المفضّلة أولًا. الوزن الافتراضي `400` والنمط `normal`، وللخط المتغيّر يمكنك كتابة `weight: '200 900'`. تُستنتج الصيغة من الامتدادات المعروفة، فحدّد `format` للروابط دون امتداد. مرّر أسماء مجرّدة وروابط موثوقة لا تعبيرات `url(...)`. تتولّى الدالة التعامل مع علامات الاقتباس والشرطات المائلة العكسية والمسافات والأقواس المستديرة. يُرمى `TypeError` إذا خلا الاسم أو الرابط أو احتوى على قوس معقوف أو فاصلة منقوطة إنجليزية أو فاصل سطر.

## اضبط مقاييس الخط البديل {#metrics}

استخرج المقاييس من الملفات الفعلية بوحدات كل خط. الأعداد التالية لتوضيح الحساب وليست قياسات فعلية لخطَّي Cairo وTahoma.

```ts
import { arabicFontFaceCss, arabicFontStack, fontFallbackMetrics } from 'vue-rtl-kit'

const target = { unitsPerEm: 1000, ascent: 800, descent: -200, lineGap: 50, xWidthAvg: 500 }
const local = { unitsPerEm: 2000, ascent: 1400, descent: -450, lineGap: 150, xWidthAvg: 800 }
const metrics = fontFallbackMetrics(target, local)
// { sizeAdjust: 125, ascentOverride: 64, descentOverride: 16, lineGapOverride: 4 }
const css = arabicFontFaceCss({
  family: 'Cairo', files: [{ src: '/fonts/cairo-ar.woff2' }],
  fallback: { family: 'Tahoma', ...metrics },
})
const stack = arabicFontStack(['Cairo', 'Cairo Fallback'])
```

يقارن `sizeAdjust` متوسّطَي العرض بعد قسمة كلّ منهما على عدد وحدات `em` في خطّه. تُحسب بقية النسب بقسمة ارتفاع الصعود والقيمة المطلقة لعمق النزول والفاصل بين السطور في الخط المستهدف على `em` المعدّل. يستخدم التعريف `Cairo Fallback` المصدر `local("Tahoma")` فلا تتغيّر مقاييس Tahoma في المواضع الأخرى. إذا لم يكن مثبّتًا ينتقل المتصفح إلى الخط التالي. يقلّل تقارب متوسّط العرض من تغيّر التخطيط لكنه لا يضمن تطابق أشكال الحروف العربية.

## استخدم Vue أو Nuxt {#vue}

في Nuxt استورد الدالة صراحةً ومرّر `head` إلى `useHead`. وفي Vue استخدم الكائن نفسه مع أداة إدارة وسوم الرأس في تطبيقك. لا تُدرج الدالة العناصر بنفسها.

```vue
<script setup lang="ts">
import { useArabicFont } from 'vue-rtl-kit'

const { stack, ready, head } = useArabicFont({
  family: 'Cairo',
  files: [{ src: '/fonts/cairo-ar.woff2' }],
  preload: true,
})
useHead(head)
</script>

<template>
  <p dir="rtl" lang="ar" :style="{ fontFamily: stack }" :data-font-ready="ready">
    مرحبا بالعالم
  </p>
</template>
```

يتضمّن `head` مصفوفتَي `style` و`link`. إذا احتاج محرّك العرض إلى قائمة واحدة فاستخدم `headTags` بدلًا منه (وسم تنسيق مع `innerHTML` وروابط مع `href` و`as` و`rel` و`crossorigin` وحقل `type` اختياري). تحتوي `css` على نصّ التنسيق. مرّر `fallback` كما سبق لإضافة الاسم البديل إلى `stack` تلقائيًا. قيمة `preload` الافتراضية `false`؛ لا تفعّله إلا للخطوط الضرورية، فهو يحمّل المصدر الأول لكل وزن ونمط حتى مع غياب النص المطابق. يظهر كل رابط مرة واحدة.

## تحقّق من الجاهزية {#detection}

أبقِ النص ظاهرًا مهما كانت قيمة `ready`. تبدأ قيمة المرجع بـ`false` عند العرض على الخادم وفي بداية تفعيل الصفحة على العميل. بعد تركيب المكوّن تُفحص العائلة بالنص `مرحبا بالعالم`. لفحص عيّنة أخرى مباشرةً:

```ts
import { detectFontSupport } from 'vue-rtl-kit'

const { loaded, via } = await detectFontSupport('Cairo', { text: 'الرياض', timeout: 1500 })
```

عندما تكون `via: 'fontfaces'` تعني `loaded: true` أنّ `document.fonts.load` وجدت خطًا مطابقًا واحدًا على الأقل. عند غياب التطابق أو الفشل أو انتهاء المهلة (افتراضيًا 3000 ملّي ثانية) تكون القيمة `false`. إذا لم يتوفّر سوى `document.fonts.check` تُستخدم `via: 'check'` وهي لا تثبت تغطية المحارف. عند غياب الطريقتين، بما في ذلك على الخادم، تكون النتيجة `{ loaded: false, via: 'none' }`. راجع [مرجع الواجهة](/ar/api#fonts).
