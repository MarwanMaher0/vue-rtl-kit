# العناوين البريدية

تختلف العناوين البريدية في الدول العربية من حيث ترتيب الأسطر وصيغة الرمز البريدي والكتابة. تعتمد السعودية رمزًا بريديًا من خمسة أرقام (مع رقم إضافي اختياري من أربعة أرقام) وعنوانًا وطنيًا مختصرًا من ثمانية محارف (`RRRD2929`)، وتضع مصر الرمز البريدي في سطر مستقل بعد المدينة، ولا تعتمد الإمارات وقطر رموزًا بريدية، بينما تمزج نماذج الشحن الفعلية بين أسماء أحياء عربية وأسماء شوارع لاتينية وأرقام عربية هندية.

تُعد `formatAddress` و`formatAddressText` و`parseSaudiShortAddress` و`validatePostalCode` دوال نقية خالية من Vue وآمنة مع SSR. وتوفّر `useAddress` المرجعين المحسوبين `lines` و`text` لمتابعة تغيّر العنوان ولغة التطبيق تلقائيًا.

## الدول المدعومة وترتيب الأسطر

تُهمَل الحقول الاختيارية الفارغة تلقائيًا، فلا تظهر أسطر فارغة ولا فواصل زائدة.

| الدولة | ترتيب الأسطر المعتمد | الرمز البريدي |
| --- | --- | --- |
| `SA` | العنوان المختصر ← رقم المبنى والشارع، الوحدة ← الحي ← ص.ب. ← المدينة والرمز البريدي (`12214-2345`) ← المنطقة | 5 أرقام أو 5+4 (`12214`، `12214-2345`) |
| `AE` | الوحدة، رقم المبنى والشارع ← الحي ← ص.ب. ← المدينة، الإمارة | غير مطلوب |
| `EG` | رقم المبنى والشارع ← الوحدة ← الحي ← ص.ب. ← المدينة، المحافظة ← سطر الرمز البريدي | 5 أرقام (`11511`) |
| `JO` | رقم المبنى والشارع، الوحدة ← الحي ← ص.ب. ← المدينة والرمز البريدي ← المحافظة | 5 أرقام (`11118`) |
| `KW` | المنطقة، القطعة (`قطعة`) ← الشارع، المبنى، الوحدة ← ص.ب. ← الرمز البريدي والمدينة ← المحافظة | 5 أرقام (`20010`) |
| `QA` | المنطقة (`منطقة`)، الشارع، المبنى، الوحدة ← الحي ← ص.ب. ← المدينة | غير مطلوب |
| `BH` | الوحدة، المبنى، الطريق ← الحي، المجمع (`مجمع`) ← ص.ب. ← المدينة والرمز البريدي ← المحافظة | 3 أو 4 أرقام (`428`، `1014`) |
| `OM` | رقم المبنى والشارع، الوحدة ← الحي ← ص.ب. ← سطر الرمز البريدي ← المدينة، المحافظة | 3 أرقام (`112`) |
| `MA` | رقم المبنى والشارع، الوحدة ← الحي ← ص.ب. ← الرمز البريدي والمدينة ← الجهة | 5 أرقام (`20000`) |
| غير ذلك | رقم المبنى والشارع، الوحدة ← الحي، القطعة ← ص.ب. ← المدينة والرمز البريدي | ترتيب دولي عام |

يظهر اسما المستلم (`recipient`) والجهة (`organization`) في أعلى العنوان عند توفرهما، ويظهر اسم الدولة (`countryName`) في السطر الأخير.

## تنسيق العنوان

```ts
import { formatAddress, formatAddressText } from 'vue-rtl-kit'

const lines = formatAddress(
  {
    recipient: 'عبدالله العتيبي',
    shortAddress: 'rrrd ٢٩٢٩',
    buildingNumber: '8228',
    street: 'طريق الملك فهد',
    district: 'العليا',
    city: 'الرياض',
    postalCode: '12214',
    secondaryNumber: '2345',
  },
  { country: 'SA', locale: 'ar-SA' },
)

const text = formatAddressText(
  {
    recipient: 'أحمد محمود',
    buildingNumber: '15',
    street: 'شارع التحرير',
    district: 'الدقي',
    city: 'الجيزة',
    postalCode: '12311',
  },
  { country: 'EG', locale: 'ar-EG', isolate: false },
)
// أحمد محمود
// ١٥ شارع التحرير
// الدقي
// الجيزة
// الرمز البريدي ١٢٣١١
```

- **التسميات** تتبع اللغة: تستخدم اللغات العربية «ص.ب.» و«الرمز البريدي» و«مبنى» و«قطعة» / «مجمع» / «منطقة»، وتستخدم اللغات اللاتينية التسميات الإنجليزية. وتوافقًا مع القواعد البريدية الوطنية، تظهر تسمية الرمز البريدي («الرمز البريدي» / `Postal Code`) عندما يرد الرمز في سطر مستقل (`EG` و`OM`)، بينما يُكتب الرمز مجردًا من دون تسمية في الدول التي تضعه في سطر المدينة نفسه (`SA` و`JO` و`KW` و`BH` و`MA` والترتيب الدولي العام).
- **الأرقام** تتبع نظام الأرقام في اللغة (مثل الأرقام العربية الهندية `٠–٩` مع `ar-EG` و`ar-SA`، والأرقام الغربية `0–9` مع `en` و`ar-MA`) ويمكن فرضها عبر `numberingSystem: 'latn' | 'arab' | 'arabext'`. ويحتفظ العنوان الوطني السعودي المختصر الصحيح بحروفه اللاتينية الكبيرة وأرقامه الغربية.
- **العزل الآمن لاتجاه النص** مفعّل افتراضيًا (`isolate: true`): يُحاط كل سطر بمحرفي `RLI ... PDI` في اللغات من اليمين إلى اليسار أو `LRI ... PDI` في اللغات من اليسار إلى اليمين، وتُعزل المقاطع المخالفة للاتجاه داخل السطر — مثل اسم شارع لاتيني داخل عنوان عربي أو العنوان الوطني المختصر — فلا تختلط الأجزاء عند العرض.
- **حدّ الأسطر**: مرّر `lines: 2` (أو أي عدد صحيح موجب) لدمج الأسطر الزائدة بفاصلة اللغة (`، ` بالعربية، و`, ` باللاتينية).

## تحليل العنوان الوطني السعودي المختصر

يتكوّن العنوان الوطني السعودي المختصر من أربعة أحرف لاتينية للموقع تليها أربعة أرقام للمبنى (مثل `RRRD2929`). تقبل `parseSaudiShortAddress` الحروف الصغيرة والمسافات ومحارف الاتجاه والأرقام العربية الهندية والفارسية، وترفض الأطوال أو المحارف غير الصحيحة:

```ts
import { parseSaudiShortAddress } from 'vue-rtl-kit'

parseSaudiShortAddress('rrrd ٢٩٢٩')
// { valid: true, normalized: 'RRRD2929', region: 'RRRD', digits: '2929' }

parseSaudiShortAddress('RRRD-2929')
// { valid: false, normalized: '', region: '', digits: '' }
```

## التحقق من الرمز البريدي

تُزيل `validatePostalCode(code, country)` المسافات (بما فيها المسافات الداخلية عند لصق الرقم) ومحارف التحكم في الاتجاه، وتحوّل الأرقام العربية الهندية والفارسية إلى أرقام ASCII، ثم تتحقق من صيغة كل دولة مدعومة (بما في ذلك الصيغة السعودية 5+4 مثل `13337-1234`)، وتبلّغ عن الدول التي لا تعتمد رموزًا بريدية (`AE` و`QA`) بأنها غير مطلوبة:

```ts
import { validatePostalCode } from 'vue-rtl-kit'

validatePostalCode('١٢٢١٤', 'SA')
// { valid: true, required: true, normalized: '12214', country: 'SA' }

validatePostalCode(' 13 337 ', 'SA')
// { valid: true, required: true, normalized: '13337', country: 'SA' }

validatePostalCode('13337-1234', 'SA')
// { valid: true, required: true, normalized: '13337-1234', country: 'SA' }

validatePostalCode('', 'AE')
// { valid: true, required: false, normalized: '', country: 'AE', reason: 'not-required' }

validatePostalCode('12', 'OM')
// { valid: false, required: true, normalized: '', country: 'OM', reason: 'format' }
```

## نموذج إتمام الطلب باستخدام `useAddress`

تعيد `useAddress(source, options?)` المرجعين المحسوبين `lines` و`text` للقراءة فقط. وعند ترك `options.locale` دون تحديد، تتبع الدالة لغة أقرب `<RtlProvider>` أو لغة `createRtl()` ونظام الأرقام المضبوط فيها.

```vue
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  parseSaudiShortAddress,
  useAddress,
  useDirection,
  validatePostalCode,
} from 'vue-rtl-kit'
import type { AddressCountry, PostalAddress } from 'vue-rtl-kit'

const { dir, locale } = useDirection()
const country = ref<AddressCountry>('SA')

const form = reactive<PostalAddress>({
  recipient: '',
  shortAddress: '',
  buildingNumber: '',
  street: '',
  district: '',
  city: '',
  postalCode: '',
  secondaryNumber: '',
})

const shortCheck = computed(() =>
  country.value === 'SA' && form.shortAddress
    ? parseSaudiShortAddress(form.shortAddress)
    : null,
)

const postalCheck = computed(() =>
  validatePostalCode(form.postalCode ?? '', country.value),
)

const { lines } = useAddress(form, () => ({
  country: country.value,
  locale: locale.value,
}))
</script>

<template>
  <form :dir="dir">
    <label>
      الدولة
      <select v-model="country">
        <option value="SA">المملكة العربية السعودية</option>
        <option value="AE">الإمارات العربية المتحدة</option>
        <option value="EG">مصر</option>
        <option value="JO">الأردن</option>
        <option value="KW">الكويت</option>
        <option value="QA">قطر</option>
        <option value="BH">البحرين</option>
        <option value="OM">عُمان</option>
        <option value="MA">المغرب</option>
      </select>
    </label>

    <label v-if="country === 'SA'">
      العنوان الوطني المختصر
      <input v-model="form.shortAddress" placeholder="RRRD2929" />
      <small v-if="shortCheck && !shortCheck.valid">
        أدخل 4 أحرف لاتينية متبوعة بـ 4 أرقام.
      </small>
    </label>

    <label>
      الشارع
      <input v-model="form.street" />
    </label>

    <label>
      المدينة
      <input v-model="form.city" />
    </label>

    <label v-if="postalCheck.required">
      الرمز البريدي
      <input v-model="form.postalCode" inputmode="numeric" />
      <small v-if="form.postalCode && !postalCheck.valid">
        الرمز البريدي غير صالح لهذه الدولة.
      </small>
    </label>

    <address v-if="lines.length" :dir="dir">
      <div v-for="(line, index) in lines" :key="index">{{ line }}</div>
    </address>
  </form>
</template>
```

راجع [مرجع API للعناوين البريدية](/ar/api#addresses) للاطلاع على التواقيع الكاملة لأنواع TypeScript.
