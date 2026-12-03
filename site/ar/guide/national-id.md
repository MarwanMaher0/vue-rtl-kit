# أرقام الهوية الوطنية

تستقبل نماذج التسجيل والتحقق للمستخدمين العرب أرقام هوية مكتوبة بالأرقام العربية الهندية (`٠–٩`) أو الفارسية (`۰–۹`)، ومعها مسافات وشرطات — وعند عرض رقم هوية إماراتية مثل `784-1990-0000000-2` داخل جملة عربية من دون عزل من اليسار إلى اليمين، تنقلب مجموعات الأرقام إلى الترتيب العكسي. توفّر الدوال النقية `normalizeNationalId` و`validateNationalId` و`parseNationalId` و`formatNationalId` دعمًا كاملًا لكلٍّ من السعودية (`SA`) والإمارات (`AE`) ومصر (`EG`) والكويت (`KW`) من دون استيراد Vue أو لمس DOM، وتوفّر الدالة التركيبية `useNationalId` حالة تفاعلية جاهزة لنماذج Vue.

## التطبيع والتحقق

```ts
import { normalizeNationalId, validateNationalId } from 'vue-rtl-kit'

normalizeNationalId('١٠٠٠ ٠٠٠ ٠٠٨', 'SA')         // '1000000008'
normalizeNationalId('٧٨٤-١٩٩٠-٠٠٠٠٠٠٠-٢', 'AE')    // '784199000000002'

validateNationalId('١٠٠٠ ٠٠٠ ٠٠٨', 'SA')
// { valid: true, normalized: '1000000008' }

validateNationalId('29002300100010', 'EG')
// { valid: false, normalized: '29002300100010', reason: 'date' }

validateNationalId('29001159900010', 'EG')
// { valid: false, normalized: '29001159900010', reason: 'region' }
```

تزيل `normalizeNationalId` المسافات (بما فيها المسافة غير القابلة للكسر) والشرطات القياسية ومحارف التحكم في الاتجاه والوصلات عديمة العرض، وتحوّل الأرقام العربية الهندية (`٠–٩`) والفارسية (`۰–۹`) إلى أرقام ASCII (`0–9`). وتُبقي المحارف غير الرقمية الأخرى حتى تتمكّن `validateNationalId` من إرجاع السبب `'characters'` بدل حذفها بصمت.

عند الإخفاق، تعيد `validateNationalId` واحدًا من ستة رموز نصية ثابتة لتترجمها في تطبيقك إلى رسائل مناسبة للمستخدم:

| `reason` | الدلالة |
| --- | --- |
| `'length'` | المدخل بعد التطبيع فارغ أو لا يطابق عدد الخانات المطلوب للدولة. |
| `'characters'` | ما زال في النص محرف غير رقمي بعد إزالة المسافات والشرطات ومحارف التحكم. |
| `'prefix'` | الخانات الأولى لا تطابق بادئة الدولة (`1` أو `2` للسعودية، `784` للإمارات، رقم القرن `2` أو `3` لمصر والكويت). |
| `'date'` | تاريخ الميلاد المضمّن ليس تاريخًا ميلاديًا حقيقيًا (مثل 30 فبراير أو الشهر 13 أو 29 فبراير في سنة غير كبيسة)، أو سنة الميلاد في الهوية الإماراتية خارج النطاق `1900–2099`. |
| `'region'` | رمز المحافظة المصرية المكوّن من خانتين غير وارد في القائمة الرسمية، أو تم تمرير رمز دولة غير مدعوم. |
| `'checksum'` | خانة التحقق لا تطابق خوارزمية Luhn (`SA` و`AE`) أو المجموع الموزون الموثّق للهيئة العامة للمعلومات المدنية (`KW`). |

## الدول المدعومة والقواعد

| الدولة | عدد الخانات | البادئة والبنية | خانة التحقق وملاحظات |
| --- | --- | --- | --- |
| `SA` — المملكة العربية السعودية | 10 | الخانة الأولى `1` (مواطن) أو `2` (مقيم / إقامة) | خوارزمية Luhn (باقي القسمة على 10) على الخانات العشر. |
| `AE` — الإمارات العربية المتحدة | 15 | `784-YYYY-NNNNNNN-C` (`784` ثم سنة الميلاد `1900–2099`) | خوارزمية Luhn (باقي القسمة على 10) على الخانات الخمس عشرة. |
| `EG` — مصر | 14 | القرن `2`/`3` ثم `YYMMDD` ثم رمز المحافظة (خانتان) ثم رقم تسلسلي (الخانة 13 فردية للذكر وزوجية للأنثى) ثم خانة تحقق | يتحقق من صحة التاريخ الميلادي ومن رموز المحافظات الرسمية الـ 28 (`01–04` و`11–19` و`21–29` و`31–35` و`88` لمواليد خارج الجمهورية). خوارزمية الخانة الرابعة عشرة غير منشورة رسميًا، لذا لا يُتحقّق منها عن قصد. |
| `KW` — الكويت | 12 | القرن `2`/`3` ثم `YYMMDD` ثم 4 خانات تسلسلية ثم خانة التحقق | المجموع الموزون الرسمي (PACI): الأوزان `[2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2]`، ويجب أن تساوي خانة التحقق `11 - (sum % 11)` (من `1` إلى `9`؛ والباقي `0` أو `1` غير صالح). |

يكشف هذا التحقق أخطاء النقل والتواريخ المستحيلة قبل إرسال النموذج، لكنه لا يثبت أن الرقم صادر فعليًا أو يخص شخصًا بعينه.

## استخراج البيانات المضمّنة

تتحقق `parseNationalId(value, country)` من المدخل ثم تستخرج المعلومات المشفّرة داخله، أو تعيد `null` إذا كان الرقم غير صالح. نوع الإرجاع اتحاد مميَّز بحسب `country`:

```ts
import { parseNationalId } from 'vue-rtl-kit'

parseNationalId('2000000006', 'SA')
// { country: 'SA', holderType: 'resident' }

parseNationalId('784-1990-0000000-2', 'AE')
// { country: 'AE', birthYear: 1990 }

parseNationalId('29001150100010', 'EG')
// {
//   country: 'EG',
//   birthDate: '1990-01-15',
//   birthYear: 1990,
//   governorateCode: '01',
//   governorate: 'Cairo',
//   gender: 'male',
// }

parseNationalId('290011500009', 'KW')
// { country: 'KW', birthDate: '1990-01-15', birthYear: 1990 }
```

## التنسيق للعرض داخل النص العربي

تنسّق `formatNationalId(value, country, options?)` الرقم المكتمل أو الجزئي بحسب التجميع المعتاد لكل دولة، وتغلّف الناتج غير الفارغ بمحرفَي العزل `U+2066 LRI` و`U+2069 PDI` افتراضيًا حتى تبقى المجموعات والشرطات بترتيبها الصحيح من اليسار إلى اليمين داخل النص العربي:

```ts
import { formatNationalId } from 'vue-rtl-kit'

formatNationalId('1000000008', 'SA')      // '\u20661000 000 008\u2069'
formatNationalId('784199000000002', 'AE') // '\u2066784-1990-0000000-2\u2069'
formatNationalId('29001150100010', 'EG')  // '\u20662 900115 01 00010\u2069'
formatNationalId('290011500009', 'KW')    // '\u20662 900115 00009\u2069'

// مرّر isolate: false إذا كان العنصر المحيط يعزل الاتجاه أصلًا مثل <bdi dir="ltr">
formatNationalId('784199000000002', 'AE', { isolate: false }) // '784-1990-0000000-2'
```

احفظ القيمة `normalized` عند الإرسال لا القيمة `formatted` التي تحتوي على الفواصل ومحارف العزل غير المرئية.

## مثال نموذج تسجيل باستخدام `useNationalId`

تقبل `useNationalId(source, country, options?)` قيمة عادية أو مرجعًا تفاعليًا أو دالة تعيد القيمة لكل وسيط، وتُرجع خمسة مراجع محسوبة للقراءة فقط: `valid` و`normalized` و`formatted` و`info` و`reason`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import {
  useNationalId,
  type NationalIdCountry,
  type NationalIdInvalidReason,
} from 'vue-rtl-kit'

const emit = defineEmits<{ submit: [payload: { country: NationalIdCountry; id: string }] }>()

const country = ref<NationalIdCountry>('SA')
const rawId = ref('')
const touched = ref(false)

const { valid, normalized, formatted, info, reason } = useNationalId(rawId, country)

const errorMessages: Record<NationalIdInvalidReason, string> = {
  length: 'يرجى إدخال رقم الهوية كاملًا.',
  characters: 'استخدم الأرقام فقط (يمكن كتابة مسافات أو شرطات).',
  prefix: 'الأرقام الأولى لا تطابق الدولة المختارة.',
  date: 'تاريخ الميلاد المضمّن في رقم الهوية غير صحيح.',
  region: 'رمز المحافظة أو المنطقة غير معروف.',
  checksum: 'رقم التحقق غير مطابق، يرجى مراجعة الرقم.',
}

function onSubmit() {
  touched.value = true
  if (!valid.value) return
  emit('submit', { country: country.value, id: normalized.value })
}
</script>

<template>
  <form dir="rtl" lang="ar" @submit.prevent="onSubmit">
    <label>
      الدولة
      <select v-model="country">
        <option value="SA">المملكة العربية السعودية</option>
        <option value="AE">الإمارات العربية المتحدة</option>
        <option value="EG">مصر</option>
        <option value="KW">الكويت</option>
      </select>
    </label>

    <label>
      رقم الهوية الوطنية
      <input
        v-model="rawId"
        dir="ltr"
        inputmode="numeric"
        autocomplete="off"
        @blur="touched = true"
      >
    </label>

    <p v-if="formatted">المعاينة: {{ formatted }}</p>

    <p v-if="touched && !valid && reason" role="alert">
      {{ errorMessages[reason] }}
    </p>

    <p v-else-if="info?.country === 'EG'">
      رمز المحافظة: {{ info.governorateCode }} ({{ info.governorate }}) — {{ info.birthDate }} ({{ info.gender === 'male' ? 'ذكر' : 'أنثى' }})
    </p>
    <p v-else-if="info?.country === 'SA'">
      {{ info.holderType === 'citizen' ? 'هوية وطنية (مواطن)' : 'إقامة (مقيم)' }}
    </p>

    <button type="submit" :disabled="!valid">إنشاء الحساب</button>
  </form>
</template>
```

لا تستورد الدوال الأربع المستقلة أي شيء من Vue، ولا تحتاج هي ولا `useNationalId` إلى DOM أو شبكة أو إضافة الاتجاه، لذا تعمل بأمان كامل أثناء التصيير على الخادم (SSR). راجع [مرجع دوال الهوية الوطنية](/ar/api#national-id) للاطلاع على التواقيع والأنواع الكاملة.
