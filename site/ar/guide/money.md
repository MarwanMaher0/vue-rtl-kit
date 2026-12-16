# المبالغ بالعملات العربية

تعرف `Intl.NumberFormat` الرموز وعدد الخانات العشرية وفق ISO، لكنها تجهل ما تحتاجه صفحة الدفع العربية: أسماء العملات بالعربية في صيغة العدد الصحيحة، وأسماء الأجزاء مثل الهللة والفلس والقرش والبيسة، والتقريب النقدي. وتعتمد خانات ISO حتى حين يختلف الاستخدام اليومي، فالدينار العراقي والليرة اللبنانية لا يُدفعان بالكسور. تضيف `vue-rtl-kit` جدول عملات وخمس دوال لا تعتمد على Vue في `src/money.ts`، مع الدالة التركيبية `useMoney`، دون أي اعتمادية جديدة.

## معلومات العملات

```ts
import { ARAB_CURRENCIES, currencyInfo } from 'vue-rtl-kit'

Object.keys(ARAB_CURRENCIES).length // → 20
currencyInfo('kwd').digits // → 3
currencyInfo('IQD').digits // → 0
currencyInfo('SAR').subunit.one // → 'هللة'
currencyInfo('OMR').subunit.one // → 'بيسة'
currencyInfo('MRU').subunitPerUnit // → 5
currencyInfo('AED').cashStep // → 0.25
currencyInfo('XAF') // → null
```

يغطي `ARAB_CURRENCIES` العملات SAR وAED وEGP وKWD وBHD وOMR وQAR وJOD وIQD وLBP وMAD وDZD وTND وLYD وSDG وYER وSYP وMRU، إضافة إلى USD وEUR. لكل عملة مدخل مجمّد فيه `code` و`digits` و`symbolAr` و`name` و`subunit` (أربع صيغ لكل اسم) و`subunitPerUnit` و`cashStep`. تستخدم KWD وBHD وOMR وJOD وTND وLYD ثلاث خانات، وIQD وLBP صفرًا. وتُنسَّق أي عملة أخرى بخانتين.

## تنسيق المبلغ

```ts
import { formatMoney } from 'vue-rtl-kit'

formatMoney(1234.5, 'KWD', { numerals: 'arab' }) // → '\u200F١٬٢٣٤٫٥٠٠\u00A0د.ك.\u200F'
formatMoney(1234.5, 'IQD', { locale: 'en', style: 'code' }) // → 'IQD\u00A01,235'
formatMoney(1.005, 'SAR', { style: 'name', numerals: 'latn' }) // → '1.01 ريال'
formatMoney(11, 'SAR', { style: 'name', numerals: 'arab' }) // → '١١ ريالًا'
formatMoney(12.5, 'SAR', { style: 'words', numerals: 'arab' }) // → '١٢ ريالًا و٥٠ هللةً'
formatMoney(10.13, 'SAR', { style: 'name', numerals: 'latn', cash: true }) // → '10.15 ريال'
```

الخيارات هي `locale` (الافتراضي `'ar'`) و`style` و`numerals` و`cash`:

| `style` | الناتج |
| --- | --- |
| `'symbol'` (الافتراضي) | رمز العملة من `Intl.NumberFormat` بخانات الجدول |
| `'code'` | رمز ISO بدل الرمز |
| `'name'` | المبلغ واسم العملة بالعربية في صيغة العدد المناسبة |
| `'words'` | الوحدات والأجزاء يجمعها حرف العطف `و` |

مع `numerals: 'auto'` تبقى أرقام اللغة كما هي، أما `'latn'` و`'arab'` فتفرضان نوع الأرقام حتى لو حدّد الوسم `-u-nu-`. ومع `cash: true` يُقرَّب المبلغ أولًا إلى `cashStep`. المبلغ رقم أو نص عشري، ويُقرَّب نصف الخانة بعيدًا عن الصفر انطلاقًا من كتابته العشرية، فتعطي `1.005` القيمة `1.01` لا `1.00`. وتحفظ النصوص كل خاناتها: `'1000000000000000.0005'` بالدينار الكويتي تصبح `…000.001`.

## صيغ العدد في العربية

تتبع صيغة الاسم بعد العدد آخر خانتين منه. ولا نكتب الرقم مع المفرد والمثنى.

| المبلغ | الصيغة | بأسلوب `name` |
| --- | --- | --- |
| 1 | المفرد مع «واحد» | ريال واحد |
| 2 | المثنى | ريالان |
| 3–10 | الجمع | ٣ ريالات |
| 11–99 | المفرد المنصوب | ١١ ريالًا |
| 100 و101 و102 | المفرد | ١٠٠ ريال |
| 12.5 | العدد العشري مع المفرد | ١٢٫٥٠ ريال |

```ts
formatMoney(2, 'LBP', { style: 'name' }) // → 'ليرتان'
formatMoney(1, 'SYP', { style: 'name' }) // → 'ليرة واحدة'
formatMoney(5, 'KWD', { style: 'name', numerals: 'arab' }) // → '٥ دنانير'
formatMoney(2.02, 'SAR', { style: 'words' }) // → 'ريالان وهللتان'
formatMoney(7.25, 'OMR', { style: 'words', numerals: 'arab' }) // → '٧ ريالات و٢٥٠ بيسةً'
formatMoney(-3.05, 'EGP', { style: 'words', numerals: 'arab' }) // → 'سالب ٣ جنيهات و٥ قروش'
```

يبدأ المبلغ السالب بكلمة `سالب` في أسلوبي `name` و`words`. وإذا لم تكن الأجزاء عددًا صحيحًا من الجزء المسمّى، كما في ١٫٣٠ أوقية (الأوقية خمسة أخماس)، يكتب `words` العدد العشري كما يفعل `name`. وتستخدم العملات غير الموجودة في الجدول أسلوب `code` بدل `name` و`words`.

## التقسيم والتقريب النقدي

```ts
import { roundCash, splitMoney } from 'vue-rtl-kit'

splitMoney('12.345', 'KWD') // → { negative: false, units: 12, subunits: 345 }
splitMoney(-1.005, 'SAR') // → { negative: true, units: 1, subunits: 1 }
splitMoney(1e15, 'KWD') // → { negative: false, units: 1e15, subunits: 0 }
splitMoney(NaN, 'SAR') // → null
roundCash(10.125, 'SAR') // → 10.15
roundCash(374, 'IQD') // → 250
roundCash(375, 'IQD') // → 500
roundCash(Infinity, 'SAR') // → null
```

تعمل `splitMoney` بأعداد صحيحة من أصغر وحدة، فيكون `0.1 + 0.2` ثلاثين هللة بالضبط. وتعيد `null` مع NaN وInfinity والنصوص غير الصالحة والوحدات التي تتجاوز `Number.MAX_SAFE_INTEGER`. تعكس خطوات التقريب النقدي أصغر عملة معدنية أو ورقية متداولة، مثل ٥ فلوس في الكويت و٢٥٠ دينارًا في العراق. استخدمها في صناديق الدفع النقدي لا في الدفع بالبطاقة.

## قراءة المبالغ المكتوبة أو الملصقة

```ts
import { parseMoney } from 'vue-rtl-kit'

parseMoney('١٬٢٣٤٫٥٠ ر.س') // → { amount: 1234.5, currency: 'SAR', minor: 123450n, ambiguous: false }
parseMoney('-SAR 1,234.50').amount // → -1234.5
parseMoney('1.234,5', { currency: 'MAD', locale: 'ar-MA' }).amount // → 1234.5
parseMoney('١١ ريالًا و٥٠ بيسة').currency // → 'OMR'
parseMoney('١١ ريالًا') // → { amount: 11, currency: 'SAR', minor: 1100n, ambiguous: true }
parseMoney('١١ ريالًا', { currency: 'QAR' }).ambiguous // → false
parseMoney('12 دينار', { locale: 'ar-JO' }).currency // → 'JOD'
parseMoney('12 ر.س 13') // → null
```

تقرأ `parseMoney` الأرقام العربية الهندية والفارسية، والفاصلة العشرية `٫` وفاصل الآلاف `٬`، وعلامات الاتجاه، والرموز، ورموز ISO، وصيغ الأسماء التي يكتبها `name` و`words`. إذا جاءت `.` أو `,` مرة واحدة قبل ثلاث خانات بالضبط فاللغة هي التي تحدد معناها، وإلا فهي الفاصلة العشرية. القيمة `minor` عدد `bigint` دقيق، و`amount` مقرّبة إلى خانات العملة.

تستخدم عدة دول الريال والدينار والجنيه والليرة والدرهم. حين يخفي الاسم المشترك البلد تكون `ambiguous` مساوية `true` وتكون `currency` تخمينًا: خيار `currency` إن طابق، وإلا منطقة اللغة، وإلا أول عملة مطابقة في الجدول. وقد يحسم اسم الجزء الأمر، فالبيسة تعني الريال العماني. ويتقدم الرمز أو رمز ISO المكتوب في النص على `options.currency`. ويعيد النص الذي لا مبلغ فيه، أو فيه مبلغان، أو عملتان متعارضتان، القيمة `null`.

## اتباع لغة التطبيق

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useMoney } from 'vue-rtl-kit'

const currency = ref('SAR')
const { format, parse, info } = useMoney(currency, { style: 'words' })
const typed = ref('')
</script>

<template>
  <p>{{ format(1012.5) }}</p>
  <p>{{ info?.subunitPerUnit }}</p>
  <input v-model="typed" :placeholder="format(0, { style: 'symbol' })">
  <output>{{ parse(typed)?.amount }}</output>
</template>
```

تقبل `useMoney(currency, options?)` العملة والخيارات قيمًا أو refs أو دوال getter. تقرأ `format` و`parse` لغة أقرب `<RtlProvider>` أو `createRtl()` ما لم تحدد `options.locale`. وإذا لم تحدد `numerals` يُطبَّق نظام الأرقام `latn` أو `arab` المضبوط في `createRtl()`. تفترض `parse` العملة المربوطة. و`info` مدخل الجدول محسوبًا، و`locale` اللغة المستخدمة. لا تحتوي الدالة التركيبية إلا على قيم computed، فهي آمنة مع SSR وتعمل خارج المكوّنات باللغة `'ar'`.

## الحالات الخاصة

- **لا ترمي أخطاء:** تعيد `formatMoney` النص `''` للمبالغ غير الصالحة، وتعيد `splitMoney` و`roundCash` و`parseMoney` القيمة `null`. وتعود اللغة غير الصالحة إلى `ar`.
- **الصفر والصفر السالب:** يُقرَّب `-0.001` ريال إلى صفر غير سالب.
- **أنصاف الخانات:** `0.125` ريال تساوي ١٣ هللة و`-0.125` تساوي −١٣.
- **المبالغ الكبيرة:** يحفظ `1e15` كل خاناته في كل الأساليب وتقرؤه `parseMoney` كما هو.
- **اتجاه النص:** يتضمن رمز العملة من `Intl` علامات RLM للنص من اليمين إلى اليسار. ضع المبالغ داخل عنصر `dir="rtl"` أو اعزلها عبر [BidiText](/ar/guide/bidi-text) حين تقع في جملة إنجليزية.
