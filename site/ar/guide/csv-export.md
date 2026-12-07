# تصدير CSV إلى Excel العربي

جدول إدارة يربط الخلايا بفواصل ويكتب الناتج في ملف `.csv` يعمل مع بيانات اختبار المطوّر ويفشل مع بيانات العميل. يفتح Excel العربي ملف الفاصلة عمودًا واحد مدمجًا حيثما كان فاصل القائمة في Windows فاصلة منقوطة، ويقرأ UTF-8 بلا علامة ترتيب بايتات على أنه ترميز Windows-1256 مشوّه (`ÇáÇÓã`)، ويحوّل `0551234567` إلى `551234567`، ويقرأ `1-2` تاريخًا، ويشغّل خلية تبدأ بـ `=` صيغةً. تتولى `toCsv` و`csvDelimiterFor` و`downloadCsv` واحدةً من هذه كلٌّ على حدة. وهي دوال نقية بلا Vue وبلا اعتماديات وبلا استدعاء شبكة؛ ولا تلمس `downloadCsv` DOM إلا عند استدعائها في متصفح، وتكون لا شيء على الخادم. وتغلّفها `useCsvExport` لزر تصدير في Vue. ويعود النص عبر [`parseArabicCsv`](/ar/guide/csv-import) بالخلايا نفسها.

## كتابة الصفوف بصيغة CSV

تأخذ `toCsv(rows, options?)` مصفوفة صفوف — كل صف كائن مفاتيحه الأعمدة أو مصفوفة خلايا — وتعيد نص CSV. وتُسبق علامة ترتيب بايتات UTF-8 افتراضيًا ليقرأ Excel العربية؛ ومرّر `bom: false` لحذفها.

```ts
import { toCsv } from 'vue-rtl-kit'

toCsv([{ name: 'قلم', qty: 12 }], { bom: false }) // → 'name,qty\r\nقلم,12\r\n'
toCsv([{ name: 'قلم' }], { bom: false, columns: [{ key: 'name', header: 'الاسم' }] }) // → 'الاسم\r\nقلم\r\n'
toCsv([{ a: 1, b: 2 }], { bom: false, columns: ['b', 'a'] }) // → 'b,a\r\n2,1\r\n'
toCsv([['قلم', 12], ['دفتر', 3]], { bom: false }) // → 'قلم,12\r\nدفتر,3\r\n'
toCsv([{ d: new Date('2026-12-07T10:30:00Z') }], { bom: false }) // → 'd\r\n2026-12-07T10:30:00.000Z\r\n'
toCsv([{ a: null, b: undefined }], { bom: false }) // → 'a,b\r\n,\r\n'
```

- تختار `columns` المفاتيح وترتّبها وتعطي كلًّا منها `header` بالعربية أو الإنجليزية. والعمود مفتاح (أو فهرس صفري لصف المصفوفة) أو `{ key, header?, numeric?, text? }`. وافتراضي العنوان هو المفتاح.
- من دون `columns` تكتب صفوف الكائنات كل مفتاح بترتيب أول ظهور عبر الصفوف، وتكتب صفوف المصفوفات كل خلية بلا صف عناوين.
- يُكتب `Date` بصيغة ISO 8601 ‏(`toISOString()`). ويُكتب `null` و`undefined` و`Date` غير الصالح والعدد غير المنتهي خليةً فارغة.
- نهاية الصف هي `options.eol` (افتراضيًا `'\r\n'`، سطر RFC 4180)، وتُكتب بعد كل صف حتى الأخير. ومن دون صفوف ولا أعمدة تكون النتيجة `''`، وهو ما يبلغ عنه `parseArabicCsv` بـ `'empty'`.

علامة ترتيب البايتات هي البايتات الثلاثة `EF BB BF`. يستخدمها Excel ليميز UTF-8 عن صفحة الترميز المحلية، فتسلم العربية عند الفتح بنقرة مزدوجة:

```ts
toCsv([{ name: 'قلم' }], { columns: [{ key: 'name', header: 'الاسم' }] }).charCodeAt(0) // → 0xFEFF
toCsv([{ name: 'قلم' }], { bom: false, columns: [{ key: 'name', header: 'الاسم' }] }).charCodeAt(0) // → 0x627
```

## اختيار الفاصل حسب اللغة

تعيد `csvDelimiterFor(locale?)` فاصل الحقول الذي يتوقعه Excel بتلك اللغة: `';'` حيثما كان الفاصل العشري فاصلةً، و`','` خلاف ذلك. ويُقرأ الفاصل العشري من `Intl.NumberFormat`.

```ts
import { csvDelimiterFor, toCsv } from 'vue-rtl-kit'

csvDelimiterFor('en-US') // → ','
csvDelimiterFor('de-DE') // → ';'
csvDelimiterFor('fr-FR') // → ';'
csvDelimiterFor('ar-EG') // → ';'
csvDelimiterFor('ar-SA') // → ';'
csvDelimiterFor('fa-IR') // → ';'
csvDelimiterFor('ja-JP') // → ','
toCsv([{ name: 'قلم', price: 3.5 }], { bom: false, locale: 'de-DE' }) // → 'name;price\r\nقلم;3.5\r\n'
```

| الفاصل العشري | اللغات (أمثلة) | `csvDelimiterFor` |
| --- | --- | --- |
| الفاصلة `,` | `de`، `fr`، `es`، `it`، `pt-BR`، `ru`، `tr`، `nl`، `pl`، `sv`، `fi`، `da`، `nb`، `cs`، `uk`، `vi`، `id` | `';'` |
| الفاصل العشري العربي `٫` (U+066B) | `ar-SA`، `ar-EG`، `fa-IR` | `';'` |
| النقطة `.` | `en`، `ja`، `zh`، `he`، `hi` | `','` |

الفاصل العشري فاصلةٌ يعني أن Excel لا يستطيع استخدام الفاصلة أيضًا فاصلَ قائمة، فيستخدم الفاصلة المنقوطة. والفاصل العشري العربي `٫` هو فاصلة اللغات العربية والفارسية، فتحصل على فاصلة منقوطة أيضًا. والوسم غير الصالح، أو بيئة تشغيل بلا تلك اللغة، يرجعان إلى `','`؛ ومن دون معامل تُستخدم لغة بيئة التشغيل الافتراضية. وفي `toCsv` يتغلب `delimiter` على `locale`، ويتغلب `locale` على الفاصلة الافتراضية.

## تنصيص الخلايا والحفاظ على رحلة العودة

يتبع التنصيص RFC 4180: تُغلّف الخلية التي تحوي الفاصل أو علامة تنصيص مزدوجة أو CR أو LF بعلامتي تنصيص مزدوجتين، وتُضاعف كل علامة تنصيص داخلية.

```ts
import { parseArabicCsv, toCsv } from 'vue-rtl-kit'

toCsv([{ a: 'الشمري, خالد', b: 'شركة "النور"' }], { bom: false }) // → 'a,b\r\n"الشمري, خالد","شركة ""النور"""\r\n'
toCsv([{ a: 'سطر أول\nسطر ثان' }], { bom: false }) // → 'a\r\n"سطر أول\nسطر ثان"\r\n'
parseArabicCsv(toCsv([{ name: 'قلم رصاص', price: 3.5 }], { columns: [{ key: 'name', header: 'الاسم' }, { key: 'price', header: 'السعر' }] }), { delimiter: ',' }).rows // → [['قلم رصاص', '3.5']]
```

يعود النص عبر `parseArabicCsv` بالخلايا نفسها. وتوحيدان هما من المحلّل لا من الكاتب: يُقرأ سطر داخل الخلية على أنه `\n`، وتُقتطع المسافات الخارجية ومحارف الاتجاه من كل خلية كما هي من أي ملف. ومرّر `delimiter` نفسه إلى المحلّل حين تحوي عناوينك فاصلًا مرشحًا آخر، كي لا يُستنتج خطأً.

## الحماية من حقن الصيغ

خلية تبدأ بـ `=` أو `+` أو `-` أو `@` أو علامة جدولة أو CR قد تعمل صيغةً عند فتح Excel الملف — وهو خطر حقن CSV وفق OWASP. وتسبق `guardFormulas` (افتراضيًا `true`) الخليةَ بعلامة اقتباس مفردة لتُقرأ نصًا لا أن تُنفّذ.

```ts
import { toCsv } from 'vue-rtl-kit'

toCsv([{ x: '=SUM(A1)' }], { bom: false }) // → "x\r\n'=SUM(A1)\r\n"
toCsv([{ x: '+1+2' }], { bom: false }) // → "x\r\n'+1+2\r\n"
toCsv([{ x: '@SUM(A1)' }], { bom: false }) // → "x\r\n'@SUM(A1)\r\n"
toCsv([{ x: '=1' }], { bom: false, guardFormulas: false }) // → 'x\r\n=1\r\n'
```

ولا تُكسر الأعداد السالبة. فقيمة `number` أو `bigint`، وعمود موسوم `numeric: true`، ونص كله عدد عشري بسيط، كلها تحتفظ بإشارتها:

```ts
toCsv([{ n: -5, m: -3.5 }], { bom: false }) // → 'n,m\r\n-5,-3.5\r\n'
toCsv([{ n: '-٥' }], { bom: false, columns: [{ key: 'n', numeric: true }] }) // → 'n\r\n-٥\r\n'
toCsv([{ n: '-5' }], { bom: false }) // → 'n\r\n-5\r\n'
toCsv([{ x: '-2+3' }], { bom: false }) // → "x\r\n'-2+3\r\n"
```

وتُقرأ الخلية المحمية عبر `parseArabicCsv` بعلامة الاقتباس البادئة، لأن العلامة جزء من النص المُحيَّد.

## إبقاء الأصفار البادئة نصًا

يحذف Excel الصفر البادئ من رقم هاتف أو هوية وطنية أو آيبان، ويقرأ سلسلة الأرقام الطويلة عددًا أو تاريخًا. وتسبق `keepAsText` (و`text: true` في العمود) الخليةَ بعلامة جدولة وتنصّصها، فيقرأها Excel نصًا وتسلم الأصفار. ويقتطع `parseArabicCsv` علامة الجدولة، فتعيد رحلة العودة الخلية الأصلية.

```ts
import { parseArabicCsv, toCsv } from 'vue-rtl-kit'

toCsv([{ phone: '0551234567' }], { bom: false, keepAsText: ['phone'] }) // → 'phone\r\n"\t0551234567"\r\n'
parseArabicCsv(toCsv([{ phone: '0551234567', id: '007' }], { keepAsText: ['phone', 'id'] }), { delimiter: ',' }).rows // → [['0551234567', '007']]
```

يجب أن تقع علامة الجدولة داخل علامتي التنصيص. وتُترك الخلية الفارغة فارغة بلا سابقة.

## تنزيل الملف

تحفظ `downloadCsv(filename, csv)` النص عبر `Blob` ‏(`text/csv;charset=utf-8`) وعنوان مؤقت، وتعيد `true` عند إطلاق التنزيل. وعلى الخادم، أو في أي مكان بلا DOM، تكون لا شيء يعيد `false`، فهي آمنة أثناء SSR.

```ts
import { downloadCsv, toCsv } from 'vue-rtl-kit'

downloadCsv('العملاء.csv', toCsv([{ name: 'قلم' }])) // → false
```

النتيجة أعلاه هي نتيجة الخادم؛ وفي المتصفح تكون `true`. ويحتفظ اسم الملف بالحروف العربية ويفقد فواصل المسار والمحارف التي يمنعها Windows (`\ / : * ? " < > |`) ومحارف التحكم ومحارف الاتجاه (كي لا يخفي تجاوز RTL الامتداد). ويُقتطع، ويرجع إلى `export` حين لا يبقى شيء، ويكسب امتداد `.csv` حين لا ينتهي به أصلًا. ويحمل نص CSV نفسه علامة ترتيب البايتات حين كتبتها `toCsv`.

## زر تصدير في Vue مع useCsvExport

تعيد `useCsvExport(rows, options?)` القيمة `{ csv, download }`. و`csv` مرجع محسوب للقراءة فقط لنص CSV؛ و`download(filename?)` تحفظ النص الحالي (اسم الملف الافتراضي `'export.csv'`) وتعيد `false` على الخادم. ويقبل `rows` و`options` قيمةً أو مرجعًا أو دالة جلب، ويُعاد حساب `csv` عند تغيّرهما. ولا يلمس الإعداد أي واجهة DOM ولا يسجل خطاف دورة حياة، فالدالة التركيبية آمنة أثناء SSR وتعمل أيضًا خارج المكوّن.

```ts
import { useCsvExport } from 'vue-rtl-kit'
import { ref } from 'vue'

const rows = ref([{ name: 'قلم', qty: 12 }])
const { csv, download } = useCsvExport(rows, { bom: false, columns: [{ key: 'name', header: 'الاسم' }, { key: 'qty', header: 'الكمية' }] })
csv.value // → 'الاسم,الكمية\r\nقلم,12\r\n'
rows.value = [{ name: 'دفتر', qty: 3 }]
csv.value // → 'الاسم,الكمية\r\nدفتر,3\r\n'
download('العملاء.csv') // → false
```

```vue
<script setup lang="ts">
import { useCsvExport } from 'vue-rtl-kit'
import { ref } from 'vue'

const rows = ref([
  { name: 'قلم رصاص', phone: '0551234567', amount: 3.5 },
  { name: 'دفتر', phone: '0509876543', amount: 15 },
])

const { csv, download } = useCsvExport(rows, {
  columns: [
    { key: 'name', header: 'الاسم' },
    { key: 'phone', header: 'رقم الجوال', text: true },
    { key: 'amount', header: 'المبلغ', numeric: true },
  ],
})
</script>

<template>
  <section dir="rtl" lang="ar">
    <button type="button" @click="download('العملاء.csv')">تصدير CSV</button>
    <pre>{{ csv }}</pre>
  </section>
</template>
```

اطّلع على [مرجع API لتصدير CSV](/ar/api#csv-export) للتواقيع الكاملة بلغة TypeScript، وعلى [دليل استيراد CSV](/ar/guide/csv-import) لقراءة الملف من جديد.
