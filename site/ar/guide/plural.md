# صيغ الجمع التي تطابق العدد

تسمية سلة مكتوبة مرة واحدة وتُعاد لكل عدد تصبح خاطئة فور تغيّر العدد:

```ts
const label = `${items} عناصر`
// '1 عناصر' … '2 عناصر' … '11 عناصر'
```

لا تقتصر العربية على مفرد وجمع، بل تعرّف CLDR ست فئات للجمع، ويتغيّر الاسم مع كل فئة: «عنصر واحد» للواحد، و«عنصران» للاثنين، و«3 عناصر» من ثلاثة إلى عشرة، و«11 عنصرًا» من أحد عشر إلى تسعة وتسعين، و«100 عنصر» من مئة فصاعدًا. تعرف `Intl.PluralRules` القاعدة، لكنها تعيد الفئة فقط (`'few'` أو `'many'`…)، لا الجملة.

توفّر `vue-rtl-kit` ثلاث دوال نقية ودالة تركيبية واحدة لهذه الخطوة الناقصة: `pluralCategory()` و`pickForm()` و`formatCount()` و`usePluralize()`. وهي تعيد استخدام `formatNumber()` نفسها، فتتطابق الأرقام والفواصل وعزل الاتجاه مع سائر أدوات التنسيق في المكتبة.

## فئات العربية الست

| العدد | الفئة | الصيغة |
| --- | --- | --- |
| 0 | `zero` | `لا عناصر` |
| 1 | `one` | `عنصر واحد` |
| 2 | `two` | `عنصران` |
| 3–10 | `few` | `3 عناصر` |
| 11–99 | `many` | `11 عنصرًا` |
| 100 و101 و102 | `other` | `100 عنصر` |

تلتف `pluralCategory(n, locale)` حول `Intl.PluralRules` وتعيد الفئة. تُهمَل الإشارة عند اختيارها، فالعدد `-3` من فئة `few` مثل `3`؛ أما العدد نفسه فيحتفظ بإشارته عند تنسيقه.

```ts
import { pluralCategory } from 'vue-rtl-kit'

pluralCategory(0, 'ar') // 'zero'
pluralCategory(1, 'ar') // 'one'
pluralCategory(2, 'ar') // 'two'
pluralCategory(3, 'ar') // 'few'
pluralCategory(11, 'ar') // 'many'
pluralCategory(100, 'ar') // 'other'
pluralCategory(-3, 'ar') // 'few'
pluralCategory(1, 'en') // 'one'
pluralCategory(2, 'en') // 'other'
```

العدد `103` من فئة `few`، و`111` من فئة `many`، و`1000` من فئة `other`، لأن القاعدة تنظر إلى آخر رقمين لا إلى حجم العدد.

## تنسيق عدد

تختار `formatCount(n, forms, options)` الصيغة، وتستبدل كل `{n}` بالعدد المنسّق، وتعزل ذلك العدد كي لا تعيد الفقرة المحيطة ترتيبه.

```ts
import { formatCount } from 'vue-rtl-kit'

const files = {
  zero: 'لا ملفات',
  one: 'ملف واحد',
  two: 'ملفان',
  few: '{n} ملفات',
  many: '{n} ملفًا',
  other: '{n} ملف',
}

formatCount(0, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // 'لا ملفات'
formatCount(1, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // 'ملف واحد'
formatCount(2, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // 'ملفان'
formatCount(3, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '3 ملفات'
formatCount(11, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '11 ملفًا'
formatCount(100, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '100 ملف'
formatCount(11, files, { locale: 'ar-EG' }) // '\u2068١١\u2069 ملفًا'
formatCount(1, { one: '{n} day', other: '{n} days' }, { locale: 'en' }) // '\u20681\u2069 day'
formatCount(2, { one: '{n} day', other: '{n} days' }, { locale: 'en', isolate: false }) // '2 days'
```

الخيارات هي نفسها خيارات `formatNumber()`: `locale` و`numberingSystem` و`isolate` وخيارات `Intl.NumberFormatOptions` مثل `maximumFractionDigits` و`style` و`compactDisplay`. ويحوّل `type: 'ordinal'` القواعد إلى الترتيبية (`1st` و`2nd` و`3rd`).

## اختيار الصيغة وحدها

استخدم `pickForm(n, forms, locale)` حين تتولى طبقة أخرى تنسيق العدد. تعيد الصيغة المختارة كما هي، مع `{n}`.

```ts
import { pickForm } from 'vue-rtl-kit'

pickForm(2, files, 'ar') // 'ملفان'
pickForm(11, files, 'ar') // '{n} ملفًا'
pickForm(3, { other: '{n} items' }, 'ar') // '{n} items'
```

## الصيغ الناقصة والمدخلات غير الصالحة

`forms` كائن مفهرس بالفئة، والصيغة الوحيدة المطلوبة هي `other`. وأي فئة بلا صيغة تعود إلى `other`، وهو ما تحتاجه معظم اللغات لأنها تستخدم فئات أقل من العربية.

لا ترمي `formatCount()` استثناءً عند تمرير عدد غير صالح. تختار القيم `NaN` و`Infinity` وغير الأعداد الصيغة `other`، وتكتب القيمة الخام دون تنسيق عدد أو عزل. وبيئة التشغيل التي تخلو من `Intl.PluralRules` تستخدم `other` أيضًا.

```ts
formatCount(3, { other: '{n} items' }, { locale: 'ar', isolate: false }) // '3 items'
formatCount(NaN, { other: '{n} items' }) // 'NaN items'
formatCount(Infinity, { other: '{n} items' }) // 'Infinity items'
formatCount('12' as unknown as number, { other: '{n} items' }) // '12 items'
```

وإذا كانت `forms.other` فارغة تعيد الدالة `''`، فتترك فراغًا بدل إسقاط العرض.

## أشكال الأرقام والعزل

يحدّد `numberingSystem` شكل الأرقام: `'latn'` للأرقام `0123`، و`'arab'` للأرقام `٠١٢٣`، و`'arabext'` للأرقام الفارسية `۰۱۲۳`. وعند غيابه تُستخدم أرقام اللغة نفسها. ويُعزل العدد المنسّق افتراضيًا بمعزل يعتمد أول حرف قوي (FSI ... PDI)؛ مرّر `isolate: false` لإلغائه، أو اتجاهًا لاختيار LRI/RLI صراحةً.

```ts
formatCount(1000, files, { locale: 'ar-EG', numberingSystem: 'latn', isolate: false }) // '1,000 ملف'
formatCount(1000, files, { locale: 'ar-EG', numberingSystem: 'arab', isolate: false }) // '١٬٠٠٠ ملف'
formatCount(1000, files, { locale: 'ar-EG', numberingSystem: 'arabext', isolate: false }) // '۱٬۰۰۰ ملف'
formatCount(3, files, { locale: 'ar-EG', isolate: 'ltr' }) // '\u20663\u2069 ملفات'
```

تتبع الكسور قاعدة CLDR في اللغة. فكل كسر في العربية من فئة `other`، لذا يأخذ `1.5` اسم `other` لا `one` ولا `few`.

```ts
formatCount(1.5, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '1.5 ملف'
formatCount(-3, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '\u200E-3 ملفات'
```

## سلة تتبع اللغة

تربط `usePluralize(forms)` الدوال نفسها بلغة أقرب `<RtlProvider>` (أو `createRtl()`) وبنظام الأرقام في الجذر. وتعيد دالة قابلة للاستدعاء مع مساعد `form` محسوب؛ ويتحدّث كلاهما عند تغيير `setLocale()`.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { usePluralize } from 'vue-rtl-kit'

const items = ref(11)
const itemForms = {
  zero: 'لا عناصر',
  one: 'عنصر واحد',
  two: 'عنصران',
  few: '{n} عناصر',
  many: '{n} عنصرًا',
  other: '{n} عنصر',
}
const pluralize = usePluralize(itemForms)
const cartLabel = computed(() => pluralize(items.value))
</script>

<template>
  <p dir="rtl" lang="ar">{{ cartLabel }} في السلة</p>
</template>
```

مع `createRtl({ defaultLocale: 'ar-EG', numberingSystem: 'arab' })` تقرأ السلة «١١ عنصرًا في السلة»؛ ويختار التحويل إلى `'en'` فئة الإنجليزية والأرقام الغربية. ولا تلمس الدالة التركيبية DOM ولا تنشئ مراقبًا ولا خطاف دورة حياة، لذا فهي آمنة مع SSR وخارج `setup()`.

## مرجع API

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `pluralCategory` | `(n: number, locale?: string) => PluralCategory` | فئة CLDR بالقيمة المطلقة، و`'other'` للمدخلات غير الصالحة. |
| `pickForm` | `(n: number, forms: PluralForms, locale?: string) => string` | الصيغة المختارة مع بقاء `{n}`. |
| `formatCount` | `(n: number, forms: PluralForms, options?: FormatCountOptions) => string` | الصيغة المختارة مع عدد منسّق ومعزول مكان `{n}`. |
| `usePluralize` | `(forms: MaybeRefOrGetter<PluralForms>) => UsePluralizeReturn` | دوال `formatCount` و`pickForm` مرتبطة بالنطاق مع مساعد `form` محسوب و`numberingSystem` المربوط. |

راجع [مرجع API](/ar/api#plural-counts) لقائمة الخيارات، و[الدليل الإنجليزي](/guide/plural) لصفحة المكافئ نفسها بالإنجليزية.
