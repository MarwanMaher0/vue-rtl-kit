# تنسيق أحجام الملفات

تبنى تسميات الأحجام في أدوات الرفع وقوائم التنزيل عادةً بضمّ الأرقام إلى الوحدات يدويًا:

```ts
const label = (bytes / 1e6).toFixed(1) + ' MB'
// '1.5 MB' — في كل صفحة وبكل لغة
```

وهذه التسمية خاطئة في الصفحة العربية من ثلاثة أوجه معًا: تبقى الوحدة لاتينية (`MB`) حيث يتوقع القارئ `ميغابايت`، وتبقى الأرقام غربية حيث قد تحتاج صفحة مصرية أو سعودية إلى `١٫٥`، ولا تتغيّر الوحدة بتغيّر الحجم أبدًا، فيظهر ملف من 999 بايت على أنه `0.0 MB`. كما أن `toFixed` يقرّب على العدد العشري الثنائي لا العدد العشري الذي يراه القارئ، ويتحوّل عدد البايتات من نوع `bigint` القادم من واجهة File System Access إلى `NaN`. وبيانات CLDR تتضمن أسماء الوحدات وصيغ جمعها وأرقامها لكل لغة.

`formatFileSize` دالة نقية (دون أي استيراد من Vue ودون أي وصول إلى DOM) تحجم عدد البايتات إلى أكبر وحدة تبلغ قيمتها 1 على الأقل، وتطلب البقية من `Intl.NumberFormat`.

```ts
import { formatFileSize } from 'vue-rtl-kit'

const ar = { locale: 'ar', numberingSystem: 'latn' }
const eg = { locale: 'ar-EG', numberingSystem: 'arab' }

formatFileSize(1_500_000, ar) // '1.5 ميغابايت'
formatFileSize(1_500_000, eg) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'en', unitDisplay: 'short' }) // '1.5 MB'
formatFileSize(1_572_864, { ...eg, standard: 'iec' }) // '١٫٥ \u2066MiB\u2069'
```

المعامل الأول عدد بايتات من نوع `number` أو `bigint`. والمعامل الثاني اختياري؛ القيمة الافتراضية لـ `locale` هي `'en'`، ولـ `standard` هي `'si'`، ولـ `unitDisplay` هي `'long'`.

## الوحدات والمعياران

يتقاسم معياران الدرجات الست نفسها. فالمعيار `si` (وهو الافتراضي) يحجم بقوى العدد 1000 ويكتب أسماء الوحدات الخاصة باللغة عبر `Intl.NumberFormat` بنمط `style: 'unit'`، مستخدمًا الوحدات المعتمدة `byte` و`kilobyte` و`megabyte` و`gigabyte` و`terabyte` و`petabyte`. أما المعيار `iec` فيحجم بقوى العدد 1024 ويكتب رموز IEC الموثّقة، وهي نفسها في كل لغة.

| الدرجة | اسم si (×1000) | رمز iec (×1024) |
| --- | --- | --- |
| 0 | byte | B |
| 1 | kilobyte | KiB |
| 2 | megabyte | MiB |
| 3 | gigabyte | GiB |
| 4 | terabyte | TiB |
| 5 | petabyte | PiB |

```ts
const ar = { locale: 'ar', numberingSystem: 'latn' }

formatFileSize(999, ar) // '999 بايت'
formatFileSize(1000, ar) // '1 كيلوبايت'
formatFileSize(1_500_000, ar) // '1.5 ميغابايت'
formatFileSize(3_000_000_000, ar) // '3 غيغابايت'
formatFileSize(1024, { ...ar, standard: 'iec' }) // '1 \u2066KiB\u2069'
formatFileSize(1_048_576, { ...ar, standard: 'iec' }) // '1 \u2066MiB\u2069'
formatFileSize(1_073_741_824, { ...ar, standard: 'iec' }) // '1 \u2066GiB\u2069'
formatFileSize(1e15, ar) // '1 بيتابايت'
```

تفوز أكبر وحدة تبلغ قيمتها 1 على الأقل: تبقى 999 بايت بالبايت، و1000 كيلوبايت واحد، و1024 مع `standard: 'iec'` هي KiB واحد. والبيتابايت (PiB) هو السقف؛ فما فوقه يبقى فيه، لذا يظهر الإكسابايت على أنه `1,000 petabytes`. والقيمة المقرّبة التي تبلغ حجم الوحدة التالية تُنقل إليها؛ راجع قسم التقريب أدناه.

رموز IEC لاتينية في كل لغة، لذا تُلحقها الدالة يدويًا وتغلف كل رمز بـ LRI ... PDI (`U+2066` / `U+2069`)، وهو العزل نفسه الذي تصدره [`isolate()`](/ar/guide/text-helpers). وداخل جملة عربية يُقرأ الرقم من اليمين إلى اليسار مع النص بينما يحافظ `MiB` على ترتيبه من اليسار إلى اليمين؛ ولا ينطبق `unitDisplay` على هذه الرموز الثابتة.

## أسماء الوحدات العربية

تأتي أسماء الوحدات من CLDR، وخلفها آلية الجمع في `Intl.NumberFormat`. فلوحدات البايت المستعارة تكتب العربية الرقم وتُبقي الاسم المعدود على الصورة نفسها مع كل الأعداد: `1 بايت`، و`2 بايت`، و`3 بايت`، و`11 بايت`، و`100 بايت`، بينما تتناوب الإنجليزية بين `byte` و`bytes`. وأيًا كانت الصيغ التي تملكها اللغة، تختارها الدالة؛ فلا تضمّ رقمًا إلى كلمة بنفسك أبدًا.

| العدد | ar (long) | en (long) |
| --- | --- | --- |
| 1 | `1 بايت` | `1 byte` |
| 2 | `2 بايت` | `2 bytes` |
| 3 | `3 بايت` | `3 bytes` |
| 11 | `11 بايت` | `11 bytes` |
| 100 | `100 بايت` | `100 bytes` |

```ts
const ar = { locale: 'ar', numberingSystem: 'latn' }

formatFileSize(1, ar) // '1 بايت'
formatFileSize(2, ar) // '2 بايت'
formatFileSize(3, ar) // '3 بايت'
formatFileSize(11, ar) // '11 بايت'
formatFileSize(100, ar) // '100 بايت'
formatFileSize(2, { locale: 'en' }) // '2 bytes'
```

والأمر نفسه يسري على كل وحدة: فـ`كيلوبايت` و`ميغابايت` و`غيغابايت` و`تيرابايت` و`بيتابايت` تحافظ على صورتها بعد الرقم، وتتبع الأرقام نظام الأرقام الذي تطلبه.

## أشكال الأرقام

يحدد `numberingSystem` شكل الأرقام: `'latn'` للأرقام `0123`، و`'arab'` للأرقام `٠١٢٣`، و`'arabext'` للأرقام الفارسية `۰۱۲۳`. وعند غيابه تُستخدم أرقام اللغة نفسها، وهي تتبع إصدار CLDR في بيئة التشغيل: تستخدم `ar-EG` و`ar-SA` الأرقام العربية الهندية، أما `ar` المجردة فتستخدم الأرقام الغربية في المحركات الحديثة والأرقام العربية الهندية في المحركات الأقدم. لذا مرّر `numberingSystem` كلما اشترط التصميم شكلًا بعينه، ودائمًا حين تُعرض الصفحة على الخادم ثم تُفعَّل في المتصفح.

```ts
formatFileSize(1_500_000, { locale: 'ar-EG' }) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'ar-EG', numberingSystem: 'latn' }) // '1.5 ميغابايت'
formatFileSize(1_500_000, { locale: 'ar-SA', numberingSystem: 'arab' }) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'fa' }) // '۱٫۵ مگابایت'
```

نظام الأرقام غير المعروف يعود إلى `'latn'`. وإذا تضمّن وسم اللغة امتداد `-u-nu-` فله الأولوية على هذا الخيار. وفاصلتا الكسور والآلاف هما الخاصتان باللغة أيضًا: `١٫٥` بفاصل الكسور العربي `٫`، و`١٬٠٠٠` بفاصل الآلاف العربي `٬`.

## أنماط عرض الوحدة

يختار `unitDisplay` بين الاسم الطويل والرمز المختصر والصيغة الأضيق التي تملكها اللغة. وهو ينطبق على `si` فقط؛ فرموز IEC ثابتة.

| unitDisplay | ar مع latn (1.5 MB) | en (1.5 MB) |
| --- | --- | --- |
| `'long'` (الافتراضي) | `1.5 ميغابايت` | `1.5 megabytes` |
| `'short'` | `1.5 م.ب` | `1.5 MB` |
| `'narrow'` | `1.5 م.ب` | `1.5MB` |

```ts
const ar = { locale: 'ar', numberingSystem: 'latn' }

formatFileSize(1_500_000, { ...ar, unitDisplay: 'short' }) // '1.5 م.ب'
formatFileSize(1_500_000, { ...ar, unitDisplay: 'narrow' }) // '1.5 م.ب'
formatFileSize(512, { ...ar, unitDisplay: 'narrow' }) // '512 ب'
formatFileSize(1_500_000, { locale: 'en', unitDisplay: 'narrow' }) // '1.5MB'
```

تتطابق بعض الصيغ العربية المختصرة والطويلة (`كيلوبايت` في كلتيهما)، وتحمل بعض الصيغ الضيقة مسافة (`1.5 م.ب`) حيث تضمّها الإنجليزية (`1.5MB`). وتعيد الدالة ما توفّره CLDR كما هو؛ فلا تحذف مسافة ولا تضيف أخرى من عندها.

## التقريب

يحدّ `maximumFractionDigits` (من 0 إلى 20) عدد الخانات بعد الفاصلة العشرية. وقيمته الافتراضية 1، وصفر للبايت، فيبقى عدد البايتات صحيحًا دائمًا. والتقريب هو تقريب `Intl.NumberFormat` نفسه: النصف بعيدًا عن الصفر على القيمة العشرية، لا تقريب `toFixed` على العدد الثنائي.

```ts
formatFileSize(1_234_567) // '1.2 megabytes'
formatFileSize(1_234_567, { maximumFractionDigits: 0 }) // '1 megabyte'
formatFileSize(1_234_567, { maximumFractionDigits: 2 }) // '1.23 megabytes'
formatFileSize(1_250_000) // '1.3 megabytes'
formatFileSize(512.6) // '513 bytes'
formatFileSize(999_949) // '999.9 kilobytes'
formatFileSize(999_950) // '1 megabyte'
formatFileSize(999_999) // '1 megabyte'
formatFileSize(1_048_575, { standard: 'iec' }) // '1 \u2066MiB\u2069'
```

تُختار الوحدة من القيمة الدقيقة، ثم يُقارَن العدد المقرّب بالدرجة: فإذا بلغ 1000 (أو 1024 مع `iec`) نُقلت القيمة إلى الوحدة التالية وأعيد حسابها، لذا تظهر 999,999 بايت على أنه `1 megabyte` لا `1,000 kilobytes` أبدًا، وتظهر 1,048,575 بايت مع `standard: 'iec'` على أنه `1 MiB`. وعند البيتابايت (`PiB`) لا توجد وحدة تالية، فتُبقى القيمة كما هي (`1,000 petabytes`). وتتبع صيغة الجمع العدد بعد التقريب، لذا تظهر `1_500_000` مع `maximumFractionDigits: 0` على أنه `2 megabytes`.

## القيم الصفرية والسالبة وقيم bigint

```ts
const ar = { locale: 'ar', numberingSystem: 'latn' }

formatFileSize(0, ar) // '0 بايت'
formatFileSize(0, { locale: 'ar-EG', numberingSystem: 'arab' }) // '٠ بايت'
formatFileSize(-0) // '0 bytes'
formatFileSize(-1_500_000, ar) // '\u200E-1.5 ميغابايت'
formatFileSize(-1_500_000, { locale: 'en' }) // '-1.5 megabytes'
formatFileSize(BigInt(2) ** BigInt(60)) // '1,152.9 petabytes'
formatFileSize(BigInt(2) ** BigInt(60), { standard: 'iec' }) // '1,024 \u2066PiB\u2069'
formatFileSize(BigInt(1024), { standard: 'iec' }) // '1 \u2066KiB\u2069'
```

- **الصفر.** يُكتب بالبايت (`0 bytes`، `٠ بايت`، `0 B`) ولا يحمل إشارة أبدًا، لذا تظهر `-0` على أنه `0 bytes`.
- **السالبة.** تحتفظ القيم السالبة بعلامة السالب الخاصة باللغة مع محرف الاتجاه المصاحب لها، في بداية الرقم (`U+200E` قبل `-` في العربية بالأرقام الغربية، و`U+061C` بالأرقام العربية الهندية). ففرق الأحجام أو مقدار المساحة المحرّرة يُقرأ صحيحًا؛ أما حجم الملف نفسه فلا ينبغي أن يكون سالبًا، لذا احصر المدخل إن كان المصدر قد ينتج قيمة سالبة.
- **bigint.** يحتفظ بقيمته الدقيقة فوق `Number.MAX_SAFE_INTEGER`: تحجمه الدالة بحساب bigint ولا تحوّل إلى العدد إلا القيمة المحجمة، لذا تظهر `2n ** 60n` بايت على أنه `1,152.9 petabytes`، لا عددًا عشريًا مقرّبًا من العدد الخام.

## داخل مكوّن

`formatFileSize` دالة مستقلة: لا تقرأ مخزن الاتجاه، فمرّر لها اللغة الحالية، ومرّر نظام الأرقام إذا كان التطبيق يثبّت نظامًا بعينه. وفي Nuxt لا تُستورد تلقائيًا؛ استوردها من `vue-rtl-kit`.

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { formatFileSize, useDirection } from 'vue-rtl-kit'

const props = defineProps<{ files: { name: string, bytes: number | bigint }[] }>()
const { locale } = useDirection()

const rows = computed(() =>
  props.files.map(file => ({
    name: file.name,
    size: formatFileSize(file.bytes, { locale: locale.value, numberingSystem: 'arab' }),
  })))
</script>

<template>
  <article class="card">
    <h3>الملفات المرفوعة</h3>
    <ul>
      <li v-for="row in rows" :key="row.name">
        <span class="name">{{ row.name }}</span>
        <span class="size">{{ row.size }}</span>
      </li>
    </ul>
  </article>
</template>
```

حين تكون قيمة `locale` هي `ar-EG`، يظهر تقرير بحجم 1.5 ميغابايت وصورة بحجم 240 كيلوبايت هكذا: `١٫٥ ميغابايت` و`٢٤٠ كيلوبايت`، وكل منهما يُقرأ من اليمين إلى اليسار داخل بطاقة RTL. ولا تلمس الدالة DOM أبدًا، فالاستدعاء نفسه يعمل في أي عرض SSR؛ والكلمات تأتي من بيانات `Intl` في بيئة التشغيل التي تنسّقها. أما رمز IEC لاتيني داخل جملة، فإن عزل LRI ... PDI المدمج يحفظ ترتيبه بالفعل، فلا حاجة إلى `<bdi>` إضافي حول الحجم.

## الخيارات

```ts
type FileSizeStandard = 'si' | 'iec'

interface FormatFileSizeOptions {
  locale?: string // الافتراضي 'en'
  standard?: FileSizeStandard // الافتراضي 'si'
  maximumFractionDigits?: number // الافتراضي 1، وصفر للبايت؛ عدد صحيح من 0 إلى 20
  unitDisplay?: 'short' | 'long' | 'narrow' // الافتراضي 'long'؛ لـ si فقط
  numberingSystem?: string // الافتراضي: أرقام اللغة نفسها
}

function formatFileSize(bytes: number | bigint, options?: FormatFileSizeOptions): string
```

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `locale` | `'en'` | لغة BCP 47. يُقرأ `ar_EG` على أنه `ar-EG`؛ والوسم غير السليم يعود إلى رمز اللغة فيه ثم إلى `'en'` بدل رمي خطأ. |
| `standard` | `'si'` | يحجم `'si'` بقوى 1000 مع أسماء وحدات اللغة؛ ويحجم `'iec'` بقوى 1024 مع رموز IEC لاتينية. |
| `maximumFractionDigits` | `1`، و`0` للبايت | الخانات بعد الفاصلة العشرية، عدد صحيح من 0 إلى 20. والتقريب نصف بعيدًا عن الصفر، والقيمة التي تبلغ الوحدة التالية تُنقل إليها. |
| `unitDisplay` | `'long'` | أسماء الوحدات `'long'` أو `'short'` أو `'narrow'` لـ `si`. لا يُستخدم مع `iec`. |
| `numberingSystem` | أرقام اللغة نفسها | `'latn'` أو `'arab'` أو `'arabext'` أو أي نظام أرقام آخر في CLDR؛ والنظام غير المعروف يعود إلى `'latn'`. |

## المدخلات غير الصالحة

في بيئة التطوير ترمي المدخلات غير الصالحة خطأ `TypeError` يسمّي موضع الخلل. أما في الإنتاج (`NODE_ENV === 'production'` أو بناء متصفح بلا كائن `process` عام) فتعيد الدالة سلسلة فارغة، فتترك القيمة الخاطئة فراغًا بدل إسقاط العرض.

```ts
formatFileSize(Number.NaN) // TypeError في التطوير؛ '' في الإنتاج
formatFileSize(Number.POSITIVE_INFINITY) // TypeError — كل عدد بايتات يجب أن يكون منتهيًا
formatFileSize('1024') // TypeError — السلسلة الرقمية ليست عددًا
formatFileSize(1024, { standard: 'binary' }) // TypeError — ليس معيارًا معروفًا
formatFileSize(1024, { maximumFractionDigits: 21 }) // TypeError — من 0 إلى 20
```

المدخل غير الصالح هو: عدد بايتات ليس `number` منتهيًا ولا `bigint`، أو قيمة غير معروفة لـ `standard` أو `unitDisplay`، أو `maximumFractionDigits` ليس عددًا صحيحًا بين 0 و20، أو `locale` ليس سلسلة نصية. أما وسم اللغة غير السليم فليس خطأ؛ بل يعود إلى البديل الموصوف أعلاه.

راجع [مرجع API](/ar/api#format-file-size) للاطلاع على التوقيع الكامل.