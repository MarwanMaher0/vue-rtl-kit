# لوحات المركبات

تستقبل نماذج الأساطيل ومواقف السيارات والتأمين والتوصيل في السعودية (`SA`) ومصر (`EG`) أرقام لوحات المركبات بكل تهجئة ممكنة: حروف عربية أو لاتينية، وأرقام غربية أو عربية هندية (`٠–٩`) أو فارسية (`۰–۹`)، والحروف قبل الأرقام أو العكس، مع مسافات وشرطات وتطويل (`هـ`) ومحارف اتجاه منسوخة. كما أن عرض لوحة مثل `1234 ABJ` داخل جملة عربية باتجاه RTL دون عزل ثنائي الاتجاه يقلب موضع الأرقام والحروف على الشاشة. توفّر الدوال النقية `normalizePlate` و`formatPlate` و`isSamePlate` حلًا خاليًا من Vue ومن أي اعتماديات إضافية، وتُربط بنماذج Vue عبر الدالة التركيبية `usePlateInput` من دون تحريك مؤشر الكتابة.

## التطبيع والتحقق

تعتمد `normalizePlate(input, options?)` القيمة `'SA'` افتراضيًا في `options.country` ولا ترمي استثناءً أبدًا. وتعيد إمّا `{ ok: true, country, letters, latinLetters, digits, text }` أو `{ ok: false, error }` مع رمز خطأ ثابت.

```ts
import { normalizePlate } from 'vue-rtl-kit'

normalizePlate('ا ب ح ١٢٣٤') // → { ok: true, country: 'SA', letters: 'ابح', latinLetters: 'ABJ', digits: '1234', text: 'ا ب ح 1234' }
normalizePlate('1234-abj') // → { ok: true, country: 'SA', letters: 'ابح', latinLetters: 'ABJ', digits: '1234', text: 'ا ب ح 1234' }
normalizePlate('هـ و ي ۴۲') // → { ok: true, country: 'SA', letters: 'هوى', latinLetters: 'HUV', digits: '42', text: 'ه و ى 42' }
normalizePlate('أ ب ج ١٢٣', { country: 'EG' }) // → { ok: true, country: 'EG', letters: 'ابج', latinLetters: 'ABG', digits: '123', text: 'ا ب ج 123' }
normalizePlate('٤٥٦٧ س ن', { country: 'EG' }) // → { ok: true, country: 'EG', letters: 'سن', latinLetters: 'SN', digits: '4567', text: 'س ن 4567' }
normalizePlate('C 1234') // → { ok: false, error: 'invalid-letter' }
normalizePlate('ا ب ح 12345') // → { ok: false, error: 'digits-length' }
```

قواعد تطبيع المدخلات:

- إزالة محارف التحكم في الاتجاه (`U+061C` و`U+200E` و`U+200F` و`U+202A–U+202E` و`U+2066–U+2069`) والتطويل (`ـ`، `U+0640` بحيث تصبح `هـ` هي `ه`) والفاصل عديم العرض (`ZWNJ`، `U+200C`).
- قبول المسافات والشرطات القياسية والطباعية (`-` و`–` و`—` و`−`) كفواصل.
- تحويل الأرقام العربية الهندية (`٠–٩`) والفارسية (`۰–۹`) إلى أرقام ASCII (`0–9`) مع الإبقاء على الأصفار البادئة.
- توحيد أشكال الألف (`أ` و`إ` و`آ` و`ٱ`) إلى `ا`، والياء (`ي` و`ی`) إلى `ى`، ورفع الحروف اللاتينية الصغيرة `a–z` إلى كبيرة `A–Z`.
- قبول أي ترتيب للمجموعتين (`'ا ب ح 1234'` أو `'1234 ABJ'`) من رقم واحد إلى 4 أرقام ومن حرف واحد إلى 3 حروف. أما تداخل الحروف والأرقام مثل `'12 AB 34'` فيعيد `'invalid-format'`.

## جداول الحروف الرسمية

تعتمد الدولتان 17 حرفًا عربيًا مميَّز الشكل لتفادي الالتباس بين الحروف المتشابهة نقطيًا لدى السائقين والكاميرات. وتشترك الدولتان في 15 حرفًا، بينما تنفرد السعودية بحرفي `ح` و`ك` وتنفرد مصر بحرفي `ج` و`ف`.

### المملكة العربية السعودية (`SA`)

من رقم واحد إلى 4 أرقام ومن حرف واحد إلى 3 حروف من جدول الـ 17 حرفًا الرسمي ومقابله اللاتيني الصادر عن الإدارة العامة للمرور السعودي، والموثّق في [Vehicle registration plates of Saudi Arabia (Wikipedia)](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Saudi_Arabia). أي حرف عربي أو لاتيني خارج هذا الجدول يعيد `{ ok: false, error: 'invalid-letter' }`.

| الحرف العربي | Unicode | المقابل اللاتيني | الأشكال المطوية عند الإدخال |
| --- | --- | --- | --- |
| `ا` | `U+0627` | `A` | `أ`، `إ`، `آ`، `ٱ` |
| `ب` | `U+0628` | `B` | — |
| `ح` | `U+062D` | `J` | — |
| `د` | `U+062F` | `D` | — |
| `ر` | `U+0631` | `R` | — |
| `س` | `U+0633` | `S` | — |
| `ص` | `U+0635` | `X` | — |
| `ط` | `U+0637` | `T` | — |
| `ع` | `U+0639` | `E` | — |
| `ق` | `U+0642` | `G` | — |
| `ك` | `U+0643` | `K` | — |
| `ل` | `U+0644` | `L` | — |
| `م` | `U+0645` | `Z` | — |
| `ن` | `U+0646` | `N` | — |
| `ه` | `U+0647` | `H` | `هـ` (يُحذف التطويل) |
| `و` | `U+0648` | `U` | — |
| `ى` | `U+0649` | `V` | `ي`، `ی` |

### جمهورية مصر العربية (`EG`)

من رقم واحد إلى 4 أرقام ومن حرف واحد إلى 3 حروف من جدول الـ 17 حرفًا المعتمد بموجب قانون المرور المصري رقم 121 لسنة 2008، والمنشور على بوابة وزارة الداخلية المصرية للوحات ([lo7tak.com.eg](https://lo7tak.com.eg/)) والموثّق مع مقابله اللاتيني المعتمد عام 2008 في [Vehicle registration plates of Egypt (Wikipedia)](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Egypt). تطبع اللوحات المصرية الحديثة الحروف العربية فقط (3 حروف و3 أرقام للقاهرة، وحرفان و4 أرقام للجيزة، و3 حروف و4 أرقام لباقي المحافظات)، مع دعم المقابل اللاتيني الموثّق للمطابقة عبر الخطوط وتنسيق `'latin'` و`'both'`.

| الحرف العربي | Unicode | المقابل اللاتيني | الأشكال المطوية عند الإدخال |
| --- | --- | --- | --- |
| `ا` | `U+0627` | `A` | `أ`، `إ`، `آ`، `ٱ` |
| `ب` | `U+0628` | `B` | — |
| `ج` | `U+062C` | `G` | — |
| `د` | `U+062F` | `D` | — |
| `ر` | `U+0631` | `R` | — |
| `س` | `U+0633` | `S` | — |
| `ص` | `U+0635` | `C` | — |
| `ط` | `U+0637` | `T` | — |
| `ع` | `U+0639` | `E` | — |
| `ف` | `U+0641` | `F` | — |
| `ق` | `U+0642` | `K` | — |
| `ل` | `U+0644` | `L` | — |
| `م` | `U+0645` | `M` | — |
| `ن` | `U+0646` | `N` | — |
| `ه` | `U+0647` | `H` | `هـ` (يُحذف التطويل) |
| `و` | `U+0648` | `W` | — |
| `ى` | `U+0649` | `Y` | `ي`، `ی` |

## رموز الأخطاء

عند الإخفاق تعيد `normalizePlate` الكائن `{ ok: false, error }` بأحد تسعة رموز ثابتة لتعرضها بالرسالة المناسبة في تطبيقك:

| `error` | الدلالة |
| --- | --- |
| `'empty'` | المدخل فارغ أو لا يحتوي إلا على مسافات أو شرطات أو محارف تحكم غير مرئية. |
| `'unsupported-country'` | قيمة `options.country` ليست `'SA'` ولا `'EG'`. |
| `'invalid-character'` | يحتوي المدخل على رمز أو علامة ترقيم غير الحروف والأرقام والمسافات والشرطات ومحارف الاتجاه. |
| `'invalid-letter'` | أحد الحروف خارج جدول الـ 17 حرفًا المعتمد للدولة (مثل `C` أو `ج` في `SA`، أو `ح` أو `ك` أو `X` في `EG`). |
| `'invalid-format'` | الأرقام والحروف متداخلة في أكثر من مجموعتين (مثل `'12 AB 34'`). |
| `'missing-digits'` | وُجدت حروف من دون أي أرقام. |
| `'missing-letters'` | وُجدت أرقام من دون أي حروف. |
| `'digits-length'` | تجاوز عدد الأرقام 4 خانات. |
| `'letters-length'` | تجاوز عدد الحروف 3 حروف. |

## التنسيق الآمن داخل النص العربي

عند وضع `'1234 ABJ'` داخل فقرة عربية باتجاه `dir="rtl"` من دون عزل، تضع خوارزمية Unicode ثنائية الاتجاه الرقم `1234` يمين الحروف `ABJ` فينقلب ترتيب اللوحة. تغلّف `formatPlate(plate, style?)` الناتج بمحارف العزل (`U+2067 RLI` و`U+2066 LRI` و`U+2069 PDI`) ليحافظ كل نمط على ترتيبه البصري الصحيح داخل الجمل العربية واللاتينية:

```ts
import { formatPlate, normalizePlate } from 'vue-rtl-kit'

const plate = normalizePlate('1234 ABJ')

formatPlate(plate, 'arabic') // → '\u2067ا ب ح ١٢٣٤\u2069'
formatPlate(plate, 'latin') // → '\u20661234 ABJ\u2069'
formatPlate(plate, 'both') // → '\u2067ا ب ح ١٢٣٤\u2069 / \u20661234 ABJ\u2069'
formatPlate('أ ب ج ١٢٣', 'arabic', { country: 'EG' }) // → '\u2067ا ب ج ١٢٣\u2069'
```

- النمط `'arabic'` (الافتراضي) يغلّف الحروف العربية المفصولة بمسافات والأرقام العربية الهندية بين `RLI … PDI`.
- النمط `'latin'` يغلّف أرقام ASCII والحروف اللاتينية الكبيرة بين `LRI … PDI`.
- النمط `'both'` ينسّق الصيغتين معًا، كل صيغة داخل عزلها الخاص، وبينهما ` / `.
- المدخلات غير الصالحة تعيد `''` من دون رمي استثناء.

## مقارنة اللوحات عبر الخطوط

تقارن `isSamePlate(a, b, options?)` بين سلسلتين نصيتين أو نتيجتين من `normalizePlate` بعد التطبيع الكامل، وتعيد `false` دائمًا إذا كانت أي من اللوحتين غير صالحة.

```ts
import { isSamePlate } from 'vue-rtl-kit'

isSamePlate('ا ب ح ١٢٣٤', '1234 ABJ')                        // → true
isSamePlate('أ ب ح - ١٢٣٤', 'abj 1234')                      // → true
isSamePlate('۱۲۳۴ ا ب ی', 'ABV 1234')                        // → true
isSamePlate('أ ب ج ١٢٣', '123 ABG', { country: 'EG' })       // → true
isSamePlate('ا ب ح 1234', 'ح ب ا 1234')                      // → false
isSamePlate('invalid', 'invalid')                             // → false
```

## نموذج Vue باستخدام `usePlateInput`

ترتبط `usePlateInput(modelRef, options?)` بمرجع `Ref<string>` وتعيد المراجع المحسوبة `normalized` و`error` و`displayText` إضافة إلى معالج `onInput` الذي يطوي الأرقام العربية الهندية والفارسية وأشكال الحروف وحالة الحروف اللاتينية أثناء الكتابة من دون تحريك مؤشر الكتابة. مرّر `script: 'arabic'` أو `script: 'latin'` لطيّ الحروف الصالحة تلقائيًا إلى الخط المطلوب أثناء الكتابة. ولا تمس الدالة DOM على الخادم، فهي آمنة تمامًا مع SSR.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { usePlateInput } from 'vue-rtl-kit'
import type { PlateCountry, PlateErrorCode } from 'vue-rtl-kit'

const country = ref<PlateCountry>('SA')
const rawPlate = ref('ا ب ح ١٢٣٤')

const { normalized, error, displayText, onInput } = usePlateInput(rawPlate, () => ({
  country: country.value,
  style: 'both',
}))

const messages: Record<PlateErrorCode, string> = {
  'empty': 'أدخل رقم اللوحة.',
  'unsupported-country': 'الدولة غير مدعومة.',
  'invalid-character': 'يُسمح بالحروف والأرقام والمسافات والشرطات فقط.',
  'invalid-letter': 'أحد الحروف غير معتمد في لوحات هذه الدولة.',
  'invalid-format': 'اكتب الحروف في مجموعة واحدة والأرقام في مجموعة واحدة.',
  'missing-digits': 'أدخل من رقم واحد إلى أربعة أرقام.',
  'missing-letters': 'أدخل من حرف واحد إلى ثلاثة حروف.',
  'digits-length': 'الحد الأقصى للأرقام هو 4 أرقام.',
  'letters-length': 'الحد الأقصى للحروف هو 3 حروف.',
}
</script>

<template>
  <form dir="rtl" lang="ar">
    <select v-model="country">
      <option value="SA">السعودية</option>
      <option value="EG">مصر</option>
    </select>

    <input
      :value="rawPlate"
      placeholder="مثال: ا ب ح 1234 أو 1234 ABJ"
      @input="onInput"
    >

    <p v-if="normalized">رقم اللوحة: {{ displayText }} مسجّلة</p>
    <p v-else-if="error" role="alert">{{ messages[error] }}</p>
  </form>
</template>
```
