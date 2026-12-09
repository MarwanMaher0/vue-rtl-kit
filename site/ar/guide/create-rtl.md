# createRtl

تنشئ `createRtl()` مخزن الاتجاه على مستوى التطبيق وإضافة Vue الخاصة به. أنشئ نسخة واحدة، ومرّرها إلى `app.use()`، واحتفظ بالمرجع نفسه عندما يحتاج إليه جزء من الشيفرة خارج المكوّنات.

```ts
function createRtl(options?: RtlOptions): RtlInstance
```

```ts
import { createApp } from 'vue'
import { createRtl } from 'vue-rtl-kit'
import App from './App.vue'

const rtl = createRtl({
  locales: { en: 'ltr', ar: 'rtl', he: 'rtl' },
  defaultLocale: 'ar',
  htmlClass: true,
  numberingSystem: { ar: 'latn' },
})

createApp(App).use(rtl).mount('#app')
```

## الخيارات

| الخيار | النوع | القيمة الافتراضية | الوصف |
| --- | --- | --- | --- |
| `locales` | `string[] \| LocaleMap` | `{}` | اتجاهات اللغات، وليست قائمة تحصر اللغات المسموح بها. تُستنتج اتجاهات عناصر المصفوفة، أما الخريطة فتحددها صراحةً. |
| `defaultLocale` | `string` | أول مفتاح لغة، وإلا `'en'` | اللغة الابتدائية. |
| `dir` | `Direction` | يُستنتج من `defaultLocale` | الاتجاه الابتدائي الصريح. يؤدي توفيره أيضًا إلى تثبيت الاتجاه. |
| `syncDocument` | `boolean` | `true` | يحافظ على تزامن `<html dir>` و`<html lang>` في المتصفح. |
| `htmlClass` | `boolean \| { rtl: string, ltr: string }` | `false` | يبدّل الصنفين `rtl` و`ltr`، أو أسماء الأصناف المقدّمة، على `<html>`. |
| `numberingSystem` | `NumberingSystem \| Record<string, NumberingSystem>` | `undefined` | نظام الأرقام الافتراضي لـ`useFormat()`، على مستوى عام أو لكل لغة. |
| `registerGlobals` | `boolean` | `true` | يسجّل `RtlProvider` و`BidiText` و`v-rtl` و[`v-digits`](/ar/guide/v-digits) و[`v-auto-dir`](/ar/guide/v-auto-dir) و[`v-copy`](/ar/guide/clipboard) عند التثبيت. |
| `persist` | `false \| 'localStorage' \| 'cookie'` | `false` | يحفظ اللغة في المتصفح ويستعيدها عند إنشاء `createRtl()` التالي. في المتصفح فقط؛ انظر قسم الحفظ أدناه. |
| `persistKey` | `string` | `'rtl-locale'` | مفتاح التخزين الذي يستخدمه `persist`: اسم عنصر localStorage أو اسم ملف تعريف الارتباط. |

## صيغ اللغات

تكون المصفوفة مناسبة عندما يكفي الاستنتاج المضمّن استنادًا إلى اللغة والخط:

```ts
const rtl = createRtl({ locales: ['en', 'ar-EG', 'ku-Latn'] })
```

أما الخريطة فهي صريحة ويمكنها تجاوز الاستنتاج المضمّن للغة والخط:

```ts
const rtl = createRtl({
  locales: {
    en: 'ltr',
    ar: 'rtl',
    'az-Arab': 'rtl',
  },
  defaultLocale: 'az-Arab',
})
```

## قواعد اتجاه اللغة

عندما لا يكون الاتجاه مثبّتًا، يُحدَّد اتجاه اللغة بالترتيب التالي:

1. الاتجاه المطابق للوسم كاملًا في خريطة اللغات.
2. الاتجاه المطابق للغة في الخريطة.
3. الاستنتاج المضمّن استنادًا إلى اللغة والخط.

تتقدّم اتجاهات الخريطة حتى على الخط المحدّد صراحةً. أما في الاستنتاج المضمّن، فيتقدّم الخط الصريح في جزء اللغة على اتجاه اللغة الافتراضي. يُعتدّ بالخط فقط إذا ورد قبل أول وسم فرعي من محرف واحد، مثل `u` أو `x`؛ ولا تُستنتج الخطوط من الامتدادات مثل `-u-` أو من الوسوم الفرعية للاستخدام الخاص بعد `-x-`.

| اللغة | الاتجاه المستنتج | السبب |
| --- | --- | --- |
| `ar-Latn` | `ltr` | يتقدّم الخط اللاتيني الصريح على اتجاه العربية الافتراضي. |
| `ar-u-nu-latn`، `he-x-abcd` | `rtl` | لا تغيّر وسوم الامتدادات والاستخدام الخاص الخط المعتمد. |
| `ha`، `ku` | `ltr` | الخط الافتراضي للهوسا والكردية هو اللاتيني. |
| `ha-Arab`، `ku-Arab` | `rtl` | يتقدّم الخط العربي الصريح على الخط اللاتيني الافتراضي. |
| `pnb`، `mzn`، `lrc`، `glk`، `bal`، `sdh` | `rtl` | لهذه اللغات اتجاه افتراضي من اليمين إلى اليسار. |
| `fr`، `qaa` | `ltr` | تستخدم اللغات غير المعروفة أو غير المكتوبة من اليمين إلى اليسار `ltr` إذا كان الوسم صحيح البنية، وليس القيمة الاحتياطية. |

لا تُستخدم القيمة الاحتياطية إلا للوسوم الفارغة أو غير الصالحة، وليس للغة ذات وسم صحيح البنية غير مدرجة في `locales`. مثلًا، يبدأ `createRtl({ locales: { ar: 'rtl' }, defaultLocale: 'ar' })` باتجاه `rtl`؛ ويغيّر استدعاء `setLocale('fr')` الاتجاه إلى `ltr` رغم أن `fr` غير مدرجة.

وبالمثل، يستخدم `RtlProvider` غير المثبّت ذو الخاصية `locale="fr"` الاتجاه `ltr` داخل نطاق أب باتجاه RTL، ما لم تحدّد خريطة اللغات اتجاهًا آخر. يؤدي توفير `dir` إلى تثبيت الاتجاه، فلا يغيّره تغيير اللغة.

## أنواع العناصر العامة

تضيف تعريفات الأنواع في الحزمة `BidiText` و`RtlProvider` إلى `GlobalComponents` في Vue، و`vRtl` و`vDigits` و`vAutoDir` و`vCopy` و`vRoving` و`vArabicList` إلى `GlobalDirectives`. بمجرد أن يستورد أي ملف في المشروع `vue-rtl-kit` — ويكفي استيراد `createRtl` في `main.ts` — يتحقق `vue-tsc` وأدوات لغة Vue من العناصر العامة المسجّلة في كل القوالب، دون استيراد في كل ملف:

```vue
<template>
  <RtlProvider dir="ltr" v-slot="{ isRtl, toggleDirection }">
    <button @click="toggleDirection">{{ isRtl ? 'LTR' : 'RTL' }}</button>
  </RtlProvider>
  <BidiText text="الإصدار v1.2.3" strategy="chars" />
  <code v-rtl:ltr>feature/rtl</code>

  <!-- أخطاء في الأنواع: -->
  <BidiText text="v1.2.3" strategy="inline" />
  <RtlProvider dir="auto" />
  <p v-rtl="42" />
  <input v-digits="{ to: 'en' }"> <!-- المطلوب نظام أرقام مثل latn لا رمز لغة -->
</template>
```

يشمل التحقق الخصائص وخصائص الفتحات وقيمة `v-rtl`: فالخاصية `strategy` هي `'element' | 'chars'`، و`dir` في `RtlProvider` هي `'rtl' | 'ltr'`، وتقبل `v-rtl` اتجاهًا أو `'auto'` أو قيمة منطقية أو مرجعًا (ref) لأيٍّ منها أو `{ dir, isolate }`.

لا يتغيّر شيء وقت التشغيل، وتُرفق التعريفات نفسها مع مدخلَي ESM وCommonJS.

## إلغاء التسجيل العام

عند تعطيل التسجيل العام، استورد العناصر في المواضع التي تُستخدم فيها:

```ts
const rtl = createRtl({ registerGlobals: false })
```

```vue
<script setup lang="ts">
import { BidiText, vRtl } from 'vue-rtl-kit'
</script>

<template>
  <BidiText text="الإصدار v1.2.3" />
  <code v-rtl:ltr>feature/rtl</code>
</template>
```

تُعرَّف الأنواع العامة دون شرط، فلا يمكنها أن تتبع هذا الخيار. مع `registerGlobals: false` يبقى القالب الذي يستخدم مكوّنًا أو توجيهًا عامًا دون استيراد سليمًا من ناحية الأنواع، لكن Vue لا يستطيع إيجاد العنصر وقت التشغيل؛ لذا أبقِ الاستيراد المحلي.

## الحفظ

الحفظ اختياري ويعمل في المتصفح فقط. اضبط `persist` على `'localStorage'` أو `'cookie'` لحفظ اللغة عند كل استدعاء لـ`setLocale()` واستعادتها في المرة التالية التي تعمل فيها `createRtl()`:

```ts
const rtl = createRtl({
  locales: { en: 'ltr', ar: 'rtl' },
  defaultLocale: 'en',
  persist: 'localStorage',
  persistKey: 'rtl-locale',
})
```

- لا تُستعاد القيمة المحفوظة إلا إذا كانت لغة مهيّأة: وسمًا مدرجًا في `locales`، أو وسمًا جزؤه اللغوي مدرج فيها (تطابق `ar-EG` مدخل `ar` مثلًا). ومع عدم تحديد `locales`، يُستعاد أي وسم يقبله `Intl.getCanonicalLocales` بصيغته المعيارية (يصبح `AR-eg` هو `ar-EG`). وما عدا ذلك يعود إلى `defaultLocale`.
- يبقى خيار `dir` المثبّت مثبّتًا: تُستعاد اللغة المحفوظة، لكن الاتجاه يبقى ما حدّدته أنت.
- لا يرمي الوصول إلى التخزين استثناءات أبدًا: تُتجاهل أخطاء التصفح الخاص وملفات تعريف الارتباط المحجوبة وحدود التخزين بصمت.
- لا يُقرأ شيء ولا يُكتب وقت الاستيراد أو على الخادم. أثناء العرض على الخادم، اعرض `htmlAttrs()` كالمعتاد؛ وفي Nuxt استخدم خيار `cookie` في الوحدة، الذي يدعم العرض على الخادم، بدلًا من ذلك — فـ`persist` و`persistKey` مستبعدان من `ModuleOptions`.
- يُكتب ملف تعريف الارتباط بالسمات `path=/` و`SameSite=Lax` و`max-age` لمدة سنة، وباسم وقيمة مرمّزين. و`persistKey` (افتراضيًا `'rtl-locale'`) هو اسم عنصر localStorage أو اسم ملف تعريف الارتباط.
- يوقف `dispose()` مراقب الحفظ مع مراقب المستند.

## التنظيف

يوقف `dispose()` مراقبَي المستند والحفظ. وهو مفيد أساسًا في الاختبارات المعزولة أو عند إزالة تطبيق؛ ولا يلغي Vue provides أو المكوّنات العامة.

```ts
rtl.dispose()
```
