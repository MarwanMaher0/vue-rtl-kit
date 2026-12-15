# رسائل التحقق من صحة النماذج

اترك التحقق لمكتبة النماذج وترجم رسالة الخطأ لا قيمة الحقل. فعندما يتغير الحد الأدنى لطول النص من واحد إلى اثنين، نكتب **حرفان** بدلًا من **حرف واحد**. لا يكفي تبديل الرقم في قالب ثابت.

## عرض سبب فشل القاعدة

```ts
import { validationMessage } from 'vue-rtl-kit'

const ar = { locale: 'ar-MA' }
validationMessage('minLength', { min: 1 }, ar) // 'الحد الأدنى حرف واحد'
validationMessage('minLength', { min: 2 }, ar) // 'الحد الأدنى حرفان'
validationMessage('minItems', { min: 11 }, ar) // 'الحد الأدنى ١١ عنصرًا'
validationMessage('maxLength', { max: 12 }, { ...ar, numberingSystem: 'latn' }) // 'الحد الأقصى 12 حرفًا'
validationMessage('fileTooLarge', { maxBytes: 1_500_000 }) // 'Maximum file size: 1.5 megabytes'
```

تستخدم `validationMessage` الجدول المجمّد `ARABIC_MESSAGES` للوسوم العربية و`ENGLISH_MESSAGES` فيما عداها. اللغة الافتراضية هي الإنجليزية. وكما في `pageLabel`، تظهر الأرقام العربية الهندية حتى مع `ar-MA`. إذا حدّدت نظام الأرقام في الوسم مثل `ar-u-nu-latn` فله الأولوية على الخيار. مرّر الحد الأقصى لحجم الملف بالبايت لتنسيقه عبر [formatFileSize](/ar/guide/file-sizes).

تختار [pickForm](/ar/guide/plural) العبارة المناسبة لعدد الحروف والعناصر. لا نضيف رقمًا إلى المفرد والمثنى.

| الحد | الفئة | الحروف | العناصر |
| --- | --- | --- | --- |
| 0 | zero | ٠ أحرف | ٠ عناصر |
| 1 | one | حرف واحد | عنصر واحد |
| 2 | two | حرفان | عنصران |
| 3 | few | ٣ أحرف | ٣ عناصر |
| 11 | many | ١١ حرفًا | ١١ عنصرًا |
| 100 | other | ١٠٠ حرف | ١٠٠ عنصر |

استخدم عددًا صحيحًا غير سالب لعدّ الحروف والعناصر. أما الحد العددي `min` فيمكن أن يكون سالبًا. راجع [جدول الرموز والمعاملات](/ar/api#validation) للقواعد الست عشرة. يُرمى `TypeError` إذا غاب معامل مطلوب أو كانت قيمته غير منتهية، و`RangeError` للرموز المجهولة أو الأعداد غير الصالحة للعدّ.

## الحفاظ على ترتيب التسميات المختلطة

```ts
const message = validationMessage('oneOf', { values: ['A-1', 'B-2'] }, {
  locale: 'ar', field: 'Order ID',
})
// 'حقل \u2068Order ID\u2069: اختر من \u2068A-1\u2069، \u2068B-2\u2069'
```

تُحذف محارف التحكم بالاتجاه أولًا، ثم يُعزل اسم الحقل وكل خيار على حدة بين FSI وPDI. إذا كان الاسم فارغًا تُحذف المقدمة. احتفظ بالمحارف غير المرئية واعرض `message` كنص في قالب Vue أو عبر `textContent`، لا عبر `v-html`.

## الربط بمكتبة النماذج

استخدم الدالة التي تناسب مكتبتك. تقرأ الأدوات بنية الخطأ أو القاعدة دون استيراد أي من المكتبتين.

```ts
import { createZodErrorMap, generateVeeMessage } from 'vue-rtl-kit'

const options = { locale: 'ar', labels: { 'profile.name': 'الاسم' } }
const errorMap = createZodErrorMap(options)
// Zod 3: schema.safeParse(data, { errorMap })
errorMap({ code: 'too_small', type: 'string', minimum: 2, path: ['profile', 'name'] },
  { defaultError: 'Invalid' }) // { message: 'حقل \u2068الاسم\u2069: الحد الأدنى حرفان' }

const generateMessage = generateVeeMessage(options)
// vee-validate: configure({ generateMessage })
generateMessage({ field: 'profile.name', rule: { name: 'min', params: ['2'] } })
```

- **Zod 3:** يشير `too_small` و`too_big` إلى عدد الحروف للنصوص والحدود العددية للأرقام وعدد العناصر للمصفوفات. وللطول المحدد للنص تُستخدم `exactLength`. يدعم `invalid_string` البريد والرابط والتعبير النمطي، ويعني `invalid_type` مع `received: 'undefined'` أن الحقل مطلوب. تعرض `invalid_enum_value` الخيارات. مع `custom` مرّر `params: { code: 'mismatch' }` أو رسالة خاصة. تحتفظ الأخطاء غير المدعومة برسالة `ctx.defaultError`.
- **vee-validate:** تتطابق `required` و`email` و`url` مع الرموز نفسها. وتشير `min` و`max` إلى طول النص لا إلى قيمته العددية. مرّر قائمة مرتبة أو معاملًا مسمّى مثل `{ length: 2 }`. تقابل `regex` و`confirmed` و`numeric` الرموز `pattern` و`mismatch` و`integer` على الترتيب.

## متابعة اللغة في Vue

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useValidationMessages } from 'vue-rtl-kit'

const locale = ref('ar')
const { t, errorMap, generateMessage } = useValidationMessages({
  locale, labels: { id: 'Order ID' },
})
</script>

<template>
  <form :dir="locale === 'ar' ? 'rtl' : 'ltr'">
    <p role="alert">{{ t('minLength', { min: 3 }, 'id') }}</p>
  </form>
</template>
```

يمكن تمرير اللغة والتسميات كقيم أو مراجع أو دوال قراءة. تقرأ الدوال الثلاث هذه الخيارات عند كل استدعاء، فإذا خزّنت الرسالة كنص فأعد توليدها عند تغيير اللغة. تعمل الدالة التركيبية أثناء التصيير على الخادم، فاستخدمها داخل النموذج بدلًا من تغيير الإعدادات العامة على خادم مشترك.
