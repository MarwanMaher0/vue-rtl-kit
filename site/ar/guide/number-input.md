# إدخال الأرقام الموطّنة

يكتب المستخدم العربي الأسعار والكميات بالأرقام العربية الهندية (`٠–٩`) أو الفارسية (`۰–۹`)، مع الفاصلة العشرية العربية (`٫`، `U+066B`) وفاصلة الآلاف العربية (`٬`، `U+066C`)، أو بمزيج منها ومن أرقام ASCII. غير أن حقول `<input type="number">` القياسية ترفض هذه المحارف أو تفسد القيمة، كما يفشل لصق مبلغ منسّق بالعملة مثل `١٬٢٣٤٫٥٠ ر.س`.

توفر الوحدة `src/numberinput.ts` دالتين خالصتين مستقلتين عن Vue هما `normalizeNumericInput` و`formatWhileTyping`، بينما تربط الدالة التركيبية `useNumberInput` هذا السلوك بحقل `<input>` في Vue مع إدراج فواصل الآلاف أثناء الكتابة، والحفاظ على موضع المؤشر، وتنظيف النص الملصق، وحصر القيمة بين `min` و`max` عند فقدان التركيز، وعزل العدد من اليسار إلى اليمين داخل نماذج RTL.

## تطبيع الإدخال الرقمي المختلط

تُبقي `normalizeNumericInput(text, options?)` على المحارف التي تصلح لتكوين عدد فقط، وتحوّل أي نظام أرقام (غربي أو عربي هندي أو فارسي أو كامل العرض أو أرقام اللغة المحددة) إلى أرقام ASCII (`0–9`)، وتحوّل الفاصلتين العربيتين (`٫` و`٬`) وفواصل اللغة إلى الصيغة المعيارية، وتعيد `{ value, text, valid }` من دون إطلاق أي استثناء.

```ts
import { normalizeNumericInput } from 'vue-rtl-kit'

normalizeNumericInput('١٬٢٣٤٫٥٠ ر.س', { locale: 'ar-SA' })
// { value: 1234.5, text: '1234.50', valid: true }

normalizeNumericInput('1٬٢۳4.5٦', { locale: 'ar-EG' })
// { value: 1234.56, text: '1234.56', valid: true }

normalizeNumericInput('−۱٬۲۳۴٫۵۶۷', { locale: 'fa-IR', maxFractionDigits: 2 })
// { value: -1234.56, text: '-1234.56', valid: true }

normalizeNumericInput('-50', { allowNegative: false })
// { value: 50, text: '50', valid: true }

normalizeNumericInput('١٬٢٣٤٫٥٠', { locale: 'ar-EG', maxFractionDigits: 0 })
// { value: 1234, text: '1234', valid: true }
```

تُتجاهل النقاط الملاصقة للحروف — مثل اختصارات العملات `ر.س` و`ج.م.` و`S.R.` — فلا تُحسب فاصلة عشرية. أما حالات الكتابة غير المكتملة مثل `'-'` أو `'.'` أو `'12.'` فتحتفظ بنصها المعياري في `text` مع إرجاع `valid: false` حتى يتوفر عدد منتهٍ (بينما تُقرأ `'12.'` بقيمة `12`).

| الخيار | النوع | القيمة الافتراضية | السلوك |
| --- | --- | --- | --- |
| `locale` | `string` | `'en'` | وسم اللغة وفق BCP-47 الذي تُقرأ منه الفاصلة العشرية وفاصلة الآلاف وعلامة السالب عبر `Intl.NumberFormat`. |
| `numberingSystem` | `NumberingSystem` | افتراضي اللغة | نظام أرقام إضافي (`'latn'` أو `'arab'` أو `'arabext'` أو `'deva'` أو `'beng'` …) تُعرَف أرقامه وفواصله أيضًا. |
| `allowNegative` | `boolean` | `true` | السماح بعلامة سالب في البداية (`-` أو `−` `U+2212` أو علامة السالب في اللغة). اضبطه على `false` لحذف كل علامات السالب. |
| `maxFractionDigits` | `number` | غير محدود | اقتطاع الخانات العشرية عند هذا الحد دون تقريب. القيمة `0` تمنع الكسور العشرية تمامًا. |

## التنسيق أثناء الكتابة دون قفز المؤشر

تُدرج `formatWhileTyping(text, caret, options?)` فواصل الآلاف للعرض بنظام الأرقام المختار، وتعيد موضع المؤشر الجديد `caret` بوحدات UTF-16 حتى لا يقفز المؤشر إلى نهاية الحقل عند الإدراج أو الحذف في منتصف العدد.

```ts
import { formatWhileTyping } from 'vue-rtl-kit'

// كتابة '٤' في نهاية '١٢٣' بالأرقام العربية الهندية
formatWhileTyping('١٢٣٤', 4, { locale: 'ar-EG', numberingSystem: 'arab' })
// { text: '١٬٢٣٤', caret: 5, value: 1234, valid: true }

// إدراج '9' في منتصف '1|23' -> '1,9|23'
formatWhileTyping('1923', 2, { locale: 'en' })
// { text: '1,923', caret: 3, value: 1923, valid: true }

// حذف '3' من '12,3|45' -> '1,2|45'
formatWhileTyping('12,45', 3, { locale: 'en' })
// { text: '1,245', caret: 3, value: 1245, valid: true }
```

### خوارزمية الحفاظ على موضع المؤشر

1. يُمسح النص `text` من اليسار إلى اليمين في تمريرة واحدة مع عدّ **الرموز الدالة الباقية** (علامة السالب في البداية إن وُجدت، والأرقام، والفاصلة العشرية الأولى) التي تسبق `caret` تمامًا. لا تدخل المحارف المرفوضة ولا فواصل الآلاف ولا الخانات العشرية الزائدة عن `maxFractionDigits` في العدّ.
2. يُبنى النص المنسّق بنظام الأرقام المختار مع إدراج فواصل الآلاف (`٬` أو `,` أو `.` أو المسافة غير القابلة للكسر) في الجزء الصحيح، من دون حقن محارف اتجاه خفية داخل الحقل.
3. أثناء بناء الناتج، تُعدّ الرموز الدالة الصادرة (مع تخطي فواصل الآلاف)، وعندما يبلغ العدّ عدد الرموز التي كانت يسار المؤشر يُسجَّل موضع UTF-16 الحالي بوصفه `caret` الجديد.

## مثال حقل سعر باستخدام `useNumberInput`

تربط `useNumberInput(model, options?)` مرجعًا رقميًا من النوع `Ref<number | null>` (بما فيه `defineModel<number | null>()`) بعنصر `<input>`. وزّع `inputProps` على الحقل لربط `type="text"` و`inputmode` و`dir="ltr"` والنمط `direction: ltr; unicode-bidi: isolate` (كي لا تنقلب علامة السالب أو الفاصلة العشرية داخل نماذج RTL أو حقول `dir="rtl"`) والقيمة `value` ومعالجات `input` و`paste` و`blur` (مع تجاهل أحداث التركيب اللغوي الوسطية أثناء الكتابة بـ IME).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { formatCurrency, useNumberInput } from 'vue-rtl-kit'

const price = ref<number | null>(1250.5)

const { inputRef, inputProps, valid } = useNumberInput(price, {
  locale: 'ar-SA',
  numberingSystem: 'arab',
  min: 0,
  max: 1_000_000,
  maxFractionDigits: 2,
})
</script>

<template>
  <form dir="rtl" lang="ar">
    <label for="price">السعر (ريال سعودي)</label>
    <input id="price" ref="inputRef" v-bind="inputProps" placeholder="٠٫٠٠">
    <p v-if="valid && price !== null">
      الإجمالي: {{ formatCurrency(price, 'SAR', { locale: 'ar-SA', numberingSystem: 'arab' }) }}
    </p>
  </form>
</template>
```

أبرز الخصائص:

- **مزامنة ثنائية مع النموذج**: الكتابة أو اللصق يحدّثان `price.value` بعدد JavaScript منتهٍ (أو `null` عند التفريغ أو عدم الاكتمال)، وتغيير `price.value` برمجيًا يعيد تنسيق الحقل فورًا.
- **لصق النصوص المختلطة**: لصق `'١٬٢٣٤٫٥٠ ر.س'` أو `'SAR 1,234.50'` يحذف رمز العملة ويحوّل الأرقام والفواصل ويضبط `price.value` على `1234.5` ويعرض `'١٬٢٣٤٫٥٠'`.
- **الحصر بين `min` و`max` عند فقدان التركيز**: يُسمح بالقيم خارج النطاق أثناء الكتابة (حتى لا تنقطع كتابة `50` عندما يكون `min: 10` عند الرقم `5`) ثم تُحصر القيمة بدقة عند `blur`. وتُفرَّغ القيم غير المكتملة مثل `'-'` أو `'.'` وتُضبط على `null` عند `blur`.
- **عزل الاتجاه والأمان مع SSR**: يعزل `inputProps` العدد من اليسار إلى اليمين عبر `dir="ltr"` والنمط المضمن `direction: ltr; unicode-bidi: isolate`، ولا تلمس `useNumberInput` واجهات DOM على الخادم، فيخرج الحقل في HTML بقيمته الموطّنة وسماته جاهزًا.
- **وراثة السياق**: عند عدم تحديد `locale` أو `numberingSystem`، ترثهما الدالة من أقرب `<RtlProvider>` أو من مخزن `createRtl()`، وتعود إلى `'en'` عند غياب الإضافة.

إذا كنت تريد تحويل شكل الأرقام فقط دون فواصل آلاف أو تحويل إلى نموذج رقمي، فراجع [دليل التوجيه `v-digits`](/ar/guide/v-digits). وللتنسيق والقراءة فقط، راجع [`useFormat`](/ar/guide/use-format) و[مرجع واجهة إدخال الأرقام](/ar/api#number-input).
