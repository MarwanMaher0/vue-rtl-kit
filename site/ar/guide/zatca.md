# رمز QR للفاتورة الضريبية السعودية

يجب أن تحمل الفاتورة الضريبية المبسطة في السعودية رمز استجابة سريعة (QR)، وتحدّد هيئة الزكاة والضريبة والجمارك (ZATCA) محتواه ضمن منظومة الفوترة الإلكترونية «فاتورة»: نص بترميز Base64 ينتج عن فكّه خمسة سجلات بصيغة TLV (وسم، طول، قيمة). يذكر كل سجل طول قيمته بعدد بايتات UTF-8. والحرف العربي يشغل بايتين، فالشيفرة التي تكتب طول السلسلة في JavaScript تنتج رمزًا لا يمكن قراءة سجلاته متى كان اسم البائع عربيًا.

الدوال `encodeZatcaQr` و`decodeZatcaQr` و`validateVatNumber` و`checkVatConsistency` نقية، لا تستورد شيئًا من Vue، وتعمل في SSR من دون DOM أو شبكة، وتتابع الدالة التركيبية `useZatcaQr` فاتورة تفاعلية. تبني هذه الدوال نص الرمز وتقرؤه، ولا ترسم الصورة ولا تضيف أي مكتبة QR: يشرح قسم [رسم رمز QR](#draw-the-qr-code) كيف تمرّر النص إلى أي مكوّن QR.

تغطي هذه الصفحة المرحلة الأولى من «فاتورة» (مرحلة الإصدار)، أي الوسوم من 1 إلى 5. تضيف المرحلة الثانية ختمًا تشفيريًا في الوسوم من 6 إلى 9، وهذه المكتبة لا تنتجه.

## ماذا يحمل الرمز

كل سجل بايت واحد للوسم، ثم بايت واحد للطول، ثم القيمة بترميز UTF-8. تتوالى السجلات من دون أي فاصل بينها، ثم يُكتب تسلسل البايتات كله بترميز Base64.

| الوسم | القيمة | صيغة الكتابة |
| --- | --- | --- |
| 1 | اسم البائع | الاسم بعد حذف المسافات من طرفيه |
| 2 | رقم تسجيل البائع في ضريبة القيمة المضافة | 15 رقمًا بأرقام ASCII |
| 3 | تاريخ الفاتورة ووقتها | `YYYY-MM-DDTHH:mm:ssZ` بالتوقيت العالمي المنسّق (UTC) |
| 4 | إجمالي الفاتورة شاملًا ضريبة القيمة المضافة | أرقام ASCII بخانتين عشريتين |
| 5 | إجمالي ضريبة القيمة المضافة | أرقام ASCII بخانتين عشريتين |

يورد دليل الهيئة لرمز QR مثالًا محلولًا، وتقرؤه `decodeZatcaQr` حقلًا حقلًا:

```ts
import { decodeZatcaQr } from 'vue-rtl-kit'

const reference = 'AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA=='
const decoded = decodeZatcaQr(reference)

decoded.sellerName // → 'Bobs Records'
decoded.vatNumber // → '310122393500003'
decoded.timestamp // → '2022-04-25T15:30:00Z'
decoded.total // → '1000.00'
decoded.vat // → '150.00'
decoded.problems // → []
```

هذه المحارف الستة والتسعون تمثّل 70 بايتًا:

| بايت الوسم | بايت الطول | بايتات القيمة مكتوبةً نصًا |
| --- | --- | --- |
| `01` | `0C` (12) | `Bobs Records` |
| `02` | `0F` (15) | `310122393500003` |
| `03` | `14` (20) | `2022-04-25T15:30:00Z` |
| `04` | `07` (7) | `1000.00` |
| `05` | `06` (6) | `150.00` |

## إنشاء نص الرمز

تعيد `encodeZatcaQr(invoice)` نص Base64 للقيم الخمس:

```ts
import { encodeZatcaQr } from 'vue-rtl-kit'

const payload = encodeZatcaQr({
  sellerName: 'مؤسسة الرياض للتجارة',
  vatNumber: '310122393500003',
  timestamp: '2024-03-10T14:45:30+03:00',
  total: 115,
  vat: 15,
})

payload // → 'ASbZhdik2LPYs9ipINin2YTYsdmK2KfYtiDZhNmE2KrYrNin2LHYqQIPMzEwMTIyMzkzNTAwMDAzAxQyMDI0LTAzLTEwVDExOjQ1OjMwWgQGMTE1LjAwBQUxNS4wMA=='
```

| الحقل | ما يقبله | ما يُكتب |
| --- | --- | --- |
| `sellerName` | سلسلة لا تتجاوز 255 بايتًا بترميز UTF-8 | السلسلة بعد حذف المسافات من طرفيها، من دون أي تغيير آخر |
| `vatNumber` | سلسلة من 15 رقمًا أولها وآخرها `3`، وتُقبل الأرقام العربية الهندية والفارسية والمسافات | 15 رقمًا بأرقام ASCII |
| `timestamp` | كائن `Date`، أو عدد المللي ثانية منذ بداية العدّ (epoch)، أو سلسلة تاريخ ووقت بصيغة ISO 8601 | `YYYY-MM-DDTHH:mm:ssZ` بتوقيت UTC |
| `total` | عدد أو سلسلة عشرية | خانتان عشريتان بأرقام ASCII |
| `vat` | عدد أو سلسلة عشرية | خانتان عشريتان بأرقام ASCII |

### أسماء البائعين العربية

اسم البائع في المثال السابق، `مؤسسة الرياض للتجارة`، مكوّن من 20 محرفًا و38 بايتًا بترميز UTF-8، ولذلك يبدأ سجلّه بالبايتين `01 26`. ويبيّن المثال التالي ما يحدث عند كتابة عدد المحارف بدل عدد البايتات:

```ts
import { decodeZatcaQr, encodeZatcaQr } from 'vue-rtl-kit'

const receipt = { vatNumber: '310122393500003', timestamp: '2022-04-25T15:30:00Z', total: 115, vat: 15 }

// "متجر" is 4 letters and 8 UTF-8 bytes, so the record starts 01 08.
encodeZatcaQr({ ...receipt, sellerName: 'متجر' }) // → 'AQjZhdiq2KzYsQIPMzEwMTIyMzkzNTAwMDAzAxQyMDIyLTA0LTI1VDE1OjMwOjAwWgQGMTE1LjAwBQUxNS4wMA=='

// The same receipt from code that wrote the string length, 4. A reader takes "مت" as
// the name, then reads the first byte of "ج" as a tag and the second as a length.
const broken = 'AQTZhdiq2KzYsQIPMzEwMTIyMzkzNTAwMDAzAxQyMDIyLTA0LTI1VDE1OjMwOjAwWgQGMTE1LjAwBQUxNS4wMA=='
decodeZatcaQr(broken).sellerName // → 'مت'
decodeZatcaQr(broken).vatNumber // → ''
decodeZatcaQr(broken).problems[0] // → { code: 'unknown-tag', tag: 216, offset: 6 }
decodeZatcaQr(broken).problems[1] // → { code: 'truncated', tag: 216, offset: 6 }
```

لا يستطيع بايت الطول الواحد أن يذكر أكثر من 255، فأقصى طول لاسم البائع 255 بايتًا بترميز UTF-8، أي 127 حرفًا عربيًا. تُحذف المسافات من طرفي الاسم ويُكتب الباقي كما هو تمامًا. وقد يحمل الاسم المنسوخ من نص منسّق محارف اتجاه غير مرئية فتُطبع داخل الرمز، فاحذفها أولًا بالدالة [`stripBidiControls`](/ar/guide/text-helpers).

### المبالغ

`total` هو إجمالي الفاتورة شاملًا ضريبة القيمة المضافة، و`vat` هو إجمالي الضريبة. يُكتب كلاهما بخانتين عشريتين تمامًا وبأرقام ASCII. ويُقرَّب النصف بعيدًا عن الصفر اعتمادًا على الخانات العشرية للقيمة لا على تمثيلها الثنائي، فتصير `1.005` القيمة `1.01`، بينما تعيد `(1.005).toFixed(2)` القيمة `1.00`:

```ts
import { decodeZatcaQr, encodeZatcaQr } from 'vue-rtl-kit'

const invoice = { sellerName: 'متجر النور', vatNumber: '310122393500003', timestamp: 0, vat: 0 }

decodeZatcaQr(encodeZatcaQr({ ...invoice, total: 1000 })).total // → '1000.00'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: 57.5 })).total // → '57.50'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: 1.005 })).total // → '1.01'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: 0.1 + 0.2 })).total // → '0.30'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: '99.995' })).total // → '100.00'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: '١١٥٫٥' })).total // → '115.50'
decodeZatcaQr(encodeZatcaQr({ ...invoice, total: '١٬٢٣٤٫٥٦' })).total // → '1234.56'
```

يجوز أن تحتوي السلسلة على أرقام عربية هندية أو فارسية، وعلى الفاصلة العشرية العربية `٫` وفاصل الآلاف العربي `٬`. أما الفاصلة اللاتينية فلا تُقبل، لأن `1,000` تعني ألفًا في لغة وواحدًا في لغة أخرى: حلّل مثل هذا الإدخال أولًا بالدالة [`parseNumber`](/ar/guide/use-format). وتُرفض القيمتان `NaN` و`Infinity` وكل نص ليس عددًا عشريًا.

### الطابع الزمني

يُكتب `timestamp` بتوقيت UTC بالصيغة `YYYY-MM-DDTHH:mm:ssZ`، وهي صيغة مثال الهيئة. اللحظة الواحدة تعطي نصًا واحدًا أيًّا كانت المنطقة الزمنية التي كُتبت بها:

```ts
import { decodeZatcaQr, encodeZatcaQr } from 'vue-rtl-kit'

const invoice = { sellerName: 'متجر النور', vatNumber: '310122393500003', total: 115, vat: 15 }

decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: new Date(Date.UTC(2022, 3, 25, 15, 30)) })).timestamp // → '2022-04-25T15:30:00Z'
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: 1650900600000 })).timestamp // → '2022-04-25T15:30:00Z'
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T15:30:00Z' })).timestamp // → '2022-04-25T15:30:00Z'
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T18:30:00+03:00' })).timestamp // → '2022-04-25T15:30:00Z'
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T11:30:00-04:00' })).timestamp // → '2022-04-25T15:30:00Z'

// No zone: read as Saudi time. This is what <input type="datetime-local"> gives.
decodeZatcaQr(encodeZatcaQr({ ...invoice, timestamp: '2022-04-25T18:30' })).timestamp // → '2022-04-25T15:30:00Z'
```

| الإدخال | كيف يُقرأ |
| --- | --- |
| `Date` | اللحظة التي يمثّلها. |
| عدد | مللي ثانية منذ بداية العدّ، كما تعيدها `Date.now()`، وليس ثواني. |
| سلسلة تنتهي بـ `Z` أو `±HH:mm` | تلك اللحظة. وتُقبل أيضًا الصيغتان `±HHmm` و`±HH`. |
| سلسلة بلا منطقة زمنية | توقيت السعودية، UTC+03:00. ولا يُعمل بالتوقيت الصيفي في السعودية. |

يجب أن تحتوي السلسلة على تاريخ ووقت: `YYYY-MM-DD` ثم `T` أو مسافة ثم `HH:mm` أو `HH:mm:ss`. تُهمل كسور الثانية. ويُرفض التاريخ بلا وقت، والتاريخ غير الموجود (`2022-02-30`)، وأي صيغة أخرى.

لا تُقرأ السلسلة الخالية من المنطقة الزمنية بتوقيت الجهاز أبدًا. لذلك يطبع الخادم العامل بتوقيت UTC والمتصفح الموجود في الرياض الرمز نفسه، ويطابق HTML المولَّد على الخادم ما ينتج بعد الترطيب (hydration).

### الفواتير التي يتعذّر ترميزها

ترمي `encodeZatcaQr` استثناء `RangeError` بدل أن تعيد نصًا ينقصه حقل أو بُتر منه حقل، فالنص المُعاد كامل دائمًا. وتذكر الرسالة كل حقل فيه مشكلة، مثل `[vue-rtl-kit] encodeZatcaQr: vatNumber is invalid, total is empty`.

| الرمز | الدلالة |
| --- | --- |
| `'empty'` | الحقل غير موجود، أو قيمته `null`، أو فارغ. |
| `'invalid'` | الرقم الضريبي ليس 15 رقمًا أولها وآخرها `3`، أو تعذّرت قراءة الطابع الزمني أو المبلغ. |
| `'too-long'` | القيمة أطول من 255 بايتًا بترميز UTF-8. |

في النماذج التي لم يكتمل ملؤها بعد استخدم [`useZatcaQr`](#receipt): فهي تعيد الرموز نفسها في قائمة ولا ترمي استثناء.

## قراءة نص الرمز

تعيد `decodeZatcaQr(base64)` القيم الخمس كما هي مكتوبة في النص تمامًا، وسلسلة فارغة `''` للقيمة غير الموجودة، وقائمة بالمشكلات. وهي لا ترمي استثناء أبدًا، فيمكن أن تستقبل النص من الماسح مباشرة:

```ts
import { decodeZatcaQr } from 'vue-rtl-kit'

decodeZatcaQr('https://example.com/invoice/1').problems // → [{ code: 'base64' }]

// 01 0C "Bobs": the record states 12 bytes and 4 are left.
decodeZatcaQr('AQxCb2Jz').sellerName // → 'Bobs'
decodeZatcaQr('AQxCb2Jz').problems[0] // → { code: 'truncated', tag: 1, field: 'sellerName', offset: 0 }
decodeZatcaQr('AQxCb2Jz').problems[1] // → { code: 'missing-tag', tag: 2, field: 'vatNumber' }

// 01 02 FF 41: the two bytes of the name are not UTF-8.
decodeZatcaQr('AQL/QQ==').sellerName // → '\uFFFDA'
decodeZatcaQr('AQL/QQ==').problems[0] // → { code: 'invalid-utf8', tag: 1, field: 'sellerName', offset: 0 }
```

لكل مشكلة رمز `code`، والوسم `tag` الذي تخصّه، والحقل `field` إذا كان الوسم من 1 إلى 5، وموضع السجل `offset` بالبايت داخل النص بعد فكّ ترميزه:

| `code` | الدلالة |
| --- | --- |
| `'base64'` | النص ليس بترميز Base64، ولم يُقرأ منه شيء. |
| `'truncated'` | يذكر السجل عدد بايتات أكبر مما بقي في النص. تُعاد البايتات الموجودة وتتوقف القراءة. |
| `'unknown-tag'` | وسم ليس من الوسوم 1 إلى 5. يُتخطّى السجل وتستمر القراءة. |
| `'duplicate-tag'` | تكرّر الوسم. تبقى القيمة الأولى. |
| `'missing-tag'` | أحد الوسوم من 1 إلى 5 غير موجود. |
| `'invalid-utf8'` | القيمة ليست بترميز UTF-8. تُعاد البايتات الخاطئة على هيئة `U+FFFD`. |

القائمة الفارغة تعني أن النص يحمل الوسوم من 1 إلى 5، كل وسم مرة واحدة، ولا شيء غيرها. وتُقبل المسافات البيضاء، وغياب علامات الحشو `=`، والأبجدية الآمنة للروابط (`-` و`_`).

لا تُفحص القيم نفسها: النص الذي رقمه الضريبي `123` يُقرأ بلا مشكلات. استدعِ `validateVatNumber` و`checkVatConsistency` على الناتج عند الحاجة. ويُقرأ رمز المرحلة الثانية أيضًا: تُعاد الوسوم من 1 إلى 5، ويُبلَّغ عن الوسوم من 6 إلى 9 بالرمز `'unknown-tag'`.

## التحقق من الرقم الضريبي

تتحقق `validateVatNumber(value)` من الصيغة الموثّقة لرقم التسجيل في ضريبة القيمة المضافة في السعودية: 15 رقمًا، أولها وآخرها `3`.

```ts
import { validateVatNumber } from 'vue-rtl-kit'

validateVatNumber('310122393500003') // → { valid: true, normalized: '310122393500003' }
validateVatNumber('٣١٠ ١٢٢ ٣٩٣ ٥٠٠ ٠٠٣') // → { valid: true, normalized: '310122393500003' }
validateVatNumber('31012239350000') // → { valid: false, normalized: '31012239350000', reason: 'length' }
validateVatNumber('110122393500003') // → { valid: false, normalized: '110122393500003', reason: 'prefix' }
validateVatNumber('310122393500004') // → { valid: false, normalized: '310122393500004', reason: 'suffix' }
validateVatNumber('3101-2239-3500-003') // → { valid: false, normalized: '3101-2239-3500-003', reason: 'characters' }
validateVatNumber('') // → { valid: false, normalized: '', reason: 'empty' }
```

تُحذف المسافات (ومنها المسافة غير القابلة للكسر) والمحارف عديمة العرض ومحارف الاتجاه، وتتحوّل الأرقام العربية الهندية (`٠–٩`) والفارسية (`۰–۹`) إلى أرقام ASCII، فتكون `normalized` هي القيمة التي تُخزَّن وتُطبع. ويبقى أي محرف آخر في مكانه ويُبلَّغ عنه.

| `reason` | الدلالة |
| --- | --- |
| `'empty'` | لم يبقَ شيء بعد حذف المسافات. |
| `'characters'` | يوجد محرف غير رقمي. |
| `'length'` | عدد الأرقام ليس 15. |
| `'prefix'` | الرقم الأول ليس `3`. |
| `'suffix'` | الرقم الأخير ليس `3`. |

هذا تحقق من الصيغة فقط، ولا يثبت أن الرقم مسجّل لدى الهيئة.

## مطابقة الضريبة للإجمالي

تتحقق `checkVatConsistency(total, vat, options?)` من أن إجمالي الضريبة يطابق إجماليًا شاملًا للضريبة. الضريبة التي يتضمنها `total` هي `total × rate ÷ (1 + rate)`:

```ts
import { checkVatConsistency } from 'vue-rtl-kit'

checkVatConsistency(115, 15) // → { consistent: true, expectedVat: 15, difference: 0 }
checkVatConsistency('230.00', '30.00') // → { consistent: true, expectedVat: 30, difference: 0 }
checkVatConsistency(115, 15.01) // → { consistent: true, expectedVat: 15, difference: 0.01 }
checkVatConsistency(115, 15.02) // → { consistent: false, expectedVat: 15, difference: 0.02 }
checkVatConsistency(105, 5, { rate: 0.05 }) // → { consistent: true, expectedVat: 5, difference: 0 }
checkVatConsistency(115, 15.03, { tolerance: 0.05 }) // → { consistent: true, expectedVat: 15, difference: 0.03 }

// ZATCA's example shows the layout only: 1000.00 including 15 percent VAT holds 130.43.
checkVatConsistency('1000.00', '150.00') // → { consistent: false, expectedVat: 130.43, difference: 19.57 }
```

| الخيار | القيمة الافتراضية | الوصف |
| --- | --- | --- |
| `rate` | `0.15` | نسبة الضريبة مكتوبةً كسرًا: `0.15` تعني 15 بالمئة، وهي النسبة الأساسية في السعودية. |
| `tolerance` | `0.01` | أكبر فرق مقبول بين `vat` والضريبة المتوقعة، والفرق المساوي له مقبول. `0.01` تساوي هللة واحدة. |

تُحسب الضريبة المتوقعة بالهللات وتُقرَّب إلى خانتين عشريتين. إذا قُرّبت الضريبة مرة واحدة للفاتورة كلها طابقت تمامًا دائمًا، ويقبل هامش الهللة الواحدة الافتراضي كذلك إجماليًا قُرّب على حدة. أما الفاتورة التي تقرّب الضريبة في كل بند فقد ينحرف مجموعها بما يصل إلى نصف هللة لكل بند، فمرّر لها `tolerance` أكبر، مثل `0.005 * lines.length`.

استخدم هذا الفحص للفواتير الخاضعة لنسبة واحدة فقط. فالفاتورة التي فيها بنود خاضعة لنسبة الصفر أو معفاة صحيحة ومع ذلك لا تجتاز الفحص، ولهذا لا تطبّقه `encodeZatcaQr` ولا `useZatcaQr`. والمبلغ الذي تتعذّر قراءته والنسبة `rate` السالبة يعطيان `consistent: false`، والدالة لا ترمي استثناء أبدًا.

## إيصال باستخدام `useZatcaQr` {#receipt}

تستقبل `useZatcaQr(source)` كائن فاتورة تفاعليًا أو مرجعًا (ref) أو دالة جالبة (getter)، وتعيد ثلاثة مراجع محسوبة: `payload` و`valid` و`problems`. يجوز أن تكون الحقول ناقصة أو `null` أثناء ملء النموذج. وتبقى `payload` سلسلة فارغة `''` إلى أن تصير كل الحقول قابلة للكتابة، فلا يُطبع رمز ناقص أبدًا:

```ts
import { reactive } from 'vue'
import { useZatcaQr } from 'vue-rtl-kit'

const invoice = reactive({
  sellerName: 'متجر النور',
  vatNumber: '',
  timestamp: '2022-04-25T18:30',
  total: 115,
  vat: 15,
})
const { payload, valid, problems } = useZatcaQr(invoice)

valid.value // → false
payload.value // → ''
problems.value // → [{ code: 'empty', tag: 2, field: 'vatNumber' }]

invoice.vatNumber = '٣١٠١٢٢٣٩٣٥٠٠٠٠٣'
valid.value // → true
problems.value // → []
payload.value // → 'ARPZhdiq2KzYsSDYp9mE2YbZiNixAg8zMTAxMjIzOTM1MDAwMDMDFDIwMjItMDQtMjVUMTU6MzA6MDBaBAYxMTUuMDAFBTE1LjAw'
```

هذا إيصال لنقطة بيع بالتسميات العربية التي تُطبع على الإيصال السعودي. مكوّن QR المستخدم هنا هو [`qrcode.vue`](https://github.com/scopewu/qrcode.vue)، وأي مكوّن آخر يعمل بالطريقة نفسها.

```vue
<script setup lang="ts">
import { computed, reactive } from 'vue'
import QrcodeVue from 'qrcode.vue'
import { checkVatConsistency, formatCurrency, formatDate, useZatcaQr } from 'vue-rtl-kit'
import type { ZatcaQrField, ZatcaQrProblem, ZatcaQrProblemCode } from 'vue-rtl-kit'

const invoice = reactive({
  sellerName: 'مؤسسة الرياض للتجارة',
  vatNumber: '310122393500003',
  timestamp: new Date(),
  total: 115,
  vat: 15,
})

const { payload, valid, problems } = useZatcaQr(invoice)
const vatCheck = computed(() => checkVatConsistency(invoice.total, invoice.vat))

const fieldNames: Record<ZatcaQrField, string> = {
  sellerName: 'اسم البائع',
  vatNumber: 'الرقم الضريبي',
  timestamp: 'تاريخ الفاتورة ووقتها',
  total: 'الإجمالي شامل الضريبة',
  vat: 'ضريبة القيمة المضافة',
}
const problemNames: Partial<Record<ZatcaQrProblemCode, string>> = {
  empty: 'مطلوب',
  invalid: 'غير صحيح',
  'too-long': 'أطول من 255 بايتًا',
}

function describe(problem: ZatcaQrProblem): string {
  return `${problem.field ? fieldNames[problem.field] : ''}: ${problemNames[problem.code] ?? problem.code}`
}

const money = (value: number): string => formatCurrency(value, 'SAR', { locale: 'ar-SA' })
</script>

<template>
  <article dir="rtl" lang="ar" class="receipt">
    <h2>{{ invoice.sellerName }}</h2>
    <p>فاتورة ضريبية مبسطة</p>

    <dl>
      <dt>الرقم الضريبي</dt>
      <dd><bdi dir="ltr">{{ invoice.vatNumber }}</bdi></dd>

      <dt>التاريخ والوقت</dt>
      <dd>
        {{ formatDate(invoice.timestamp, { locale: 'ar-SA', dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh' }) }}
      </dd>

      <dt>الإجمالي قبل الضريبة</dt>
      <dd>{{ money(invoice.total - invoice.vat) }}</dd>

      <dt>ضريبة القيمة المضافة (15%)</dt>
      <dd>{{ money(invoice.vat) }}</dd>

      <dt>الإجمالي شامل الضريبة</dt>
      <dd>{{ money(invoice.total) }}</dd>
    </dl>

    <p v-if="!vatCheck.consistent" role="alert">
      ضريبة القيمة المضافة لا تطابق الإجمالي: المتوقع {{ money(vatCheck.expectedVat) }}
    </p>

    <figure v-if="valid">
      <QrcodeVue :value="payload" :size="160" level="M" render-as="svg" />
      <figcaption>امسح الرمز للتحقق من الفاتورة</figcaption>
    </figure>
    <ul v-else role="alert">
      <li v-for="problem in problems" :key="problem.tag">{{ describe(problem) }}</li>
    </ul>
  </article>
</template>
```

لا تحتفظ `useZatcaQr` إلا بمراجع محسوبة: بلا إضافة ولا DOM ولا خطافات دورة حياة، فتعمل كذلك أثناء SSR وخارج `setup()`. وفي Nuxt استوردها صراحةً من `vue-rtl-kit`.

## رسم رمز QR {#draw-the-qr-code}

تتوقف vue-rtl-kit عند النص. مرّر السلسلة إلى مكتبة QR التي تستخدمها أصلًا على أنها النص أو القيمة. السلسلة محارف ASCII فقط، فكل مكتبات QR تستطيع ترميزها:

```vue
<script setup lang="ts">
import QrcodeVue from 'qrcode.vue'

defineProps<{ payload: string }>()
</script>

<template>
  <QrcodeVue :value="payload" :size="160" level="M" render-as="svg" />
</template>
```

ومن دون مكوّن، كالطباعة من الخادم مثلًا، باستخدام مكتبة [`qrcode`](https://github.com/soldair/node-qrcode):

```ts
import QRCode from 'qrcode'

const svg = await QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: 'M' })
const dataUrl = await QRCode.toDataURL(payload, { errorCorrectionLevel: 'M' })
```

- مرّر السلسلة كما هي. لا تفكّ ترميزها، ولا تضعها داخل رابط أو JSON، ولا تضف إليها بادئة: يجب أن يقرأ الماسح نص Base64 نفسه تمامًا.
- لا تضع قيم الفاتورة في الرمز نصًا عاديًا ولا رابطًا إلى الفاتورة. نص TLV بترميز Base64 وحده يُقرأ على أنه رمز الهيئة.
- ارسم الرمز فقط حين تكون قيمة `valid` هي `true`، أو بعد أن تعيد `encodeZatcaQr` ناتجها.
- أبقِ المنطقة الهادئة (الهامش الفارغ) التي ترسمها المكتبة، واطبع الرمز بحجم يكفي ليمسحه الهاتف من الورق الحراري.

للتأكد من ناتجك امسح الرمز المطبوع ومرّر النص إلى `decodeZatcaQr`: قائمة `problems` الفارغة مع القيم الخمس التي تتوقعها تعني أن البايتات صحيحة. راجع [مرجع API لرمز ZATCA](/ar/api#zatca) للتواقيع الكاملة وأنواع TypeScript.
