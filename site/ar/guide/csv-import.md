# استيراد CSV من جداول البيانات العربية

شاشة الاستيراد التي تستدعي `file.text()` ثم تقسم النص عند الفواصل تنجح مع ملف المطوّر وتفشل مع ملف العميل. يحفظ Excel العربي صيغة «CSV (Comma delimited)» بترميز Windows-1256، فتظهر الأسماء هكذا: `ÇáÇÓã`. والفاصل بين الخلايا فاصلة منقوطة حيثما كان فاصل القوائم في Windows كذلك، وعلامة جدولة في صيغة «Unicode Text»، وفاصلة عربية (`،`) في القوائم المكتوبة باليد. وتأتي العناوين على صورة `الإســم` أو `الاسم` أو `Name`، ومعها تشكيل وتطويل ومحارف اتجاه منسوخة. وتُكتب المبالغ هكذا: `١٬٢٥٠٫٥٠`. تعالج الدوال `decodeCsvBytes` و`parseArabicCsv` و`matchHeaders` و`toNumber` كلٌّ منها واحدة من هذه المشكلات. وهي دوال نقية لا تعتمد على Vue ولا على أي حزمة أخرى، ولا تلمس DOM ولا تتصل بالشبكة، وتشغّلها `useCsvImport` على كائن `File` في نموذج Vue.

## فك ترميز بايتات الملف

تقبل `decodeCsvBytes(bytes, options?)` كائن `ArrayBuffer` أو `Uint8Array` (ومنه `Buffer` في Node.js) أو مصفوفة من قيم البايتات، وتعيد `{ text, encoding }`. والنص المُعاد خالٍ من علامة ترتيب البايتات.

```ts
import { decodeCsvBytes } from 'vue-rtl-kit'

const utf8 = new TextEncoder().encode('الاسم,المبلغ')
const excel = [0xC7, 0xE1, 0xC7, 0xD3, 0xE3, 0x3B, 0xC7, 0xE1, 0xE3, 0xC8, 0xE1, 0xDB]

decodeCsvBytes(utf8) // → { text: 'الاسم,المبلغ', encoding: 'utf-8' }
decodeCsvBytes([0xEF, 0xBB, 0xBF, ...utf8]) // → { text: 'الاسم,المبلغ', encoding: 'utf-8' }
decodeCsvBytes(excel) // → { text: 'الاسم;المبلغ', encoding: 'windows-1256' }
decodeCsvBytes([0xFF, 0xFE, 0x27, 0x06, 0x09, 0x00, 0x28, 0x06]) // → { text: 'ا\tب', encoding: 'utf-16le' }
decodeCsvBytes([0xFE, 0xFF, 0x06, 0x27, 0x00, 0x09, 0x06, 0x28]) // → { text: 'ا\tب', encoding: 'utf-16be' }
decodeCsvBytes([0xC8, 0xA1], { encoding: 'windows-1256' }) // → { text: 'ب،', encoding: 'windows-1256' }
decodeCsvBytes([0xC7, 0xE4, 0xC7, 0xD3, 0xE5], { fallback: 'iso-8859-6' }) // → { text: 'الاسم', encoding: 'iso-8859-6' }
```

يُختار الترميز بهذا الترتيب، والخطوة الأولى التي تنطبق هي المعتمدة:

| الخطوة | البايتات | `encoding` | مصدر هذا الملف |
| --- | --- | --- | --- |
| 1 | الخيار `options.encoding` مُعطى | الاسم الذي يعيده `TextDecoder` لتلك التسمية | التطبيق يعرف الترميز مسبقًا، أو اختاره المستخدم |
| 2 | تبدأ بـ `EF BB BF` | `'utf-8'` | صيغة «CSV UTF-8 (Comma delimited)» في Excel، والمفكرة |
| 2 | تبدأ بـ `FF FE` | `'utf-16le'` | صيغة «Unicode Text (*.txt)» في Excel |
| 2 | تبدأ بـ `FE FF` | `'utf-16be'` | الأدوات التي تكتب UTF-16 بترتيب البايت الأعلى أولًا |
| 3 | كل تسلسل بايتات فيها UTF-8 صحيح | `'utf-8'` | Google Sheets و Numbers و LibreOffice ومعظم تصديرات الويب |
| 4 | أي شيء آخر | `'windows-1256'` أو `options.fallback` | صيغة «CSV (Comma delimited)» في Excel على Windows العربي |

- علامة ترتيب البايتات تسبق فحص UTF-8، فالملف المعلَّم الذي فيه بايت واحد تالف يبقى UTF-8 (ويظهر `U+FFFD` مكان ذلك البايت) ولا ينقلب إلى حروف Windows-1256.
- فحص UTF-8 صارم. الحرفان العربيان المتتاليان في Windows-1256 بايتان أعلى من `0xBF`، وهذا لا يكون UTF-8 صحيحًا أبدًا، فلا يُقرأ نص عربي حقيقي بترميز Windows-1256 على أنه UTF-8. أما نص ASCII الخالص فهو UTF-8 صحيح ويُقرأ بالنتيجة نفسها في الحالتين.
- الخيار `encoding` يتخطى الكشف. استخدمه حين يختار المستخدم الترميز من قائمة بعد أن يرى معاينة خاطئة. والتسمية التي لا تعرفها بيئة التشغيل تُهمل ويجري الكشف.
- الخيار `fallback` يحلّ محل Windows-1256 في الخطوة 4، مثل `'iso-8859-6'` لتصديرات أنظمة Unix القديمة أو `'windows-1252'` للملفات الفرنسية من المغرب العربي.
- يجري فك الترميز عبر `TextDecoder` في بيئة التشغيل. المتصفحات وإصدارات Node.js الرسمية تعرف Windows-1256، أما إصدار Node.js المبني دون ICU الكامل فلا يعرفه، وعندها تُقرأ البايتات على أنها UTF-8 ويظهر `U+FFFD` مكان ما تتعذر قراءته.

## تحليل الصفوف والخلايا

تعيد `parseArabicCsv(text, options?)` الكائن `{ headers, rows, delimiter, errors, rowNumbers }` ولا ترمي استثناءً أبدًا. `headers` هو أول صف غير فارغ، و`rows` تحمل خلايا كل صف بعده، و`rowNumbers[i]` هو رقم صف الملف الذي جاء منه `rows[i]`، ويبدأ العدّ من 1 كما يرقّم جدول البيانات صفوفه.

```ts
import { parseArabicCsv } from 'vue-rtl-kit'

parseArabicCsv('الاسم;المبلغ\r\nقلم رصاص;٣٫٥٠\r\n') // → { headers: ['الاسم', 'المبلغ'], rows: [['قلم رصاص', '٣٫٥٠']], delimiter: ';', errors: [], rowNumbers: [2] }
parseArabicCsv('الاسم,المدينة\nسارة,القاهرة').delimiter // → ','
parseArabicCsv('الاسم\tالمدينة\nسارة\tالقاهرة').delimiter // → '\t'
parseArabicCsv('الاسم، المدينة\nسارة، القاهرة').rows // → [['سارة', 'القاهرة']]
parseArabicCsv('الاسم;السعر, بالريال;الكمية\nقلم;3,5;12').headers // → ['الاسم', 'السعر, بالريال', 'الكمية']
parseArabicCsv('الاسم|المبلغ\nقلم|3,5', { delimiter: '|' }).rows // → [['قلم', '3,5']]
```

الفاصل هو `options.delimiter`، وإلا يُستنتج من صف العناوين: يقسم كل مرشح من المرشحين الأربعة أدناه ذلك الصف، ويفوز الذي يعطي أكبر عدد من الخلايا. والفاصل داخل عنوان بين علامتي تنصيص لا يُحتسب. وعند التعادل يحسم ترتيبُ الجدول، فالملف ذو العمود الواحد يعيد `','`. ولا يُقرأ لهذا الغرض إلا صف العناوين: الفواصل العشرية في صفوف البيانات لا تغيّر النتيجة، لكن الفاصلة داخل عنوان غير محاط بعلامتي تنصيص تُحتسب فاصلة، فمرّر `delimiter` حين يعرفه التطبيق.

| الفاصل | رمز Unicode | مصدر هذا الملف |
| --- | --- | --- |
| `,` | `U+002C` | Excel حين يكون فاصل القوائم فاصلة، و Google Sheets ومعظم تصديرات الويب |
| `;` | `U+003B` | Excel على Windows حين يكون فاصل القوائم الإقليمي فاصلة منقوطة، كما في التنسيقات العربية ومعظم الأوروبية |
| علامة الجدولة | `U+0009` | صيغة «Unicode Text (*.txt)» في Excel، وملفات TSV |
| `،` | `U+060C` | القوائم المكتوبة باليد على لوحة مفاتيح عربية |

الحقل المحاط بعلامتي تنصيص مزدوجتين قد يحوي الفاصل وفواصل الأسطر وعلامة تنصيص مكتوبة مرتين:

```ts
parseArabicCsv('الاسم,العنوان\n"العتيبي, سلطان","حي النرجس\nشارع ١٥"').rows // → [['العتيبي, سلطان', 'حي النرجس\nشارع ١٥']]
parseArabicCsv('الاسم,الشركة\nسعد,"مؤسسة ""النور"" للتجارة"').rows // → [['سعد', 'مؤسسة "النور" للتجارة']]
parseArabicCsv('المنتج,المقاس\nشاشة 32",32"').rows // → [['شاشة 32"', '32"']]
parseArabicCsv('الاسم,العنوان\n"نورة","سطر أول\r\nسطر ثان"\nسعد,جدة').rowNumbers // → [2, 3]
```

- علامة التنصيص تفتح الحقل في أوله فقط، بعد أي مسافات أو محارف اتجاه. وفي أي موضع آخر هي نص، فتبقى `32"` كما هي.
- ينتهي الصف عند `\r\n` أو `\n` أو `\r`. وفاصل السطر داخل خلية بين علامتي تنصيص يُعاد على صورة `\n`، ويُحتسب الصف صفًّا واحدًا كما في جدول البيانات.

تُنظَّف كل خلية بالطريقة نفسها، أكانت بين علامتي تنصيص أم لا:

```ts
parseArabicCsv('\u200Fالاسم\u200F, المبلغ \n\u200Eقلم\u200E,  5 ').headers // → ['الاسم', 'المبلغ']
parseArabicCsv('\u200Fالاسم\u200F, المبلغ \n\u200Eقلم\u200E,  5 ').rows // → [['قلم', '5']]
parseArabicCsv('\uFEFFالاسم,المبلغ\nقلم,5').headers // → ['الاسم', 'المبلغ']
parseArabicCsv('الاسم,المدينة,الهاتف\nسارة\n\n,,\nعلي,جدة,055,,').rows // → [['سارة', '', ''], ['علي', 'جدة', '055']]
parseArabicCsv('الاسم,المدينة,الهاتف\nسارة\n\n,,\nعلي,جدة,055,,').rowNumbers // → [2, 5]
```

- تُزال محارف الاتجاه (`U+061C` و`U+200E` و`U+200F` و`U+202A–U+202E` و`U+2066–U+2069`) من الخلية كلها، ثم المسافات والمسافات غير المنقسمة وعلامة ترتيب البايتات من حولها. وتبقى المسافات داخل الخلية. ويبقى كذلك الفاصل عديم العرض (`U+200C`) لأن الإملاء الفارسي يحتاج إليه.
- تُحذف الصفوف التي كل خلاياها فارغة. وتحفظ `rowNumbers` رقم صف الملف للصفوف الباقية، فتستطيع رسالة الخطأ أن تذكر الصف الذي يراه المستخدم في Excel.
- تُحذف الخلايا الفارغة في آخر الصف، ويُكمَّل الصف القصير بـ `''` إلى عرض صف العناوين. يُسقط Excel فواصل الخلايا الفارغة في آخر الصف، فالصف القصير ليس خطأ.

## مشكلات الملف

تسرد `errors` ما في الملف من مشكلات بترتيب الصفوف على صورة `{ row, code }`. ويُقرأ باقي الملف مع ذلك.

```ts
parseArabicCsv('').errors // → [{ row: 0, code: 'empty' }]
parseArabicCsv('الاسم,المبلغ\nقلم,3\nحاسوب,1,250').errors // → [{ row: 3, code: 'too-many-fields' }]
parseArabicCsv('الاسم,المبلغ\nقلم,3\nحاسوب,1,250').rows // → [['قلم', '3'], ['حاسوب', '1', '250']]
parseArabicCsv('الاسم,المبلغ\n"دفتر,5\nممحاة,1').errors // → [{ row: 2, code: 'unclosed-quote' }]
parseArabicCsv('الاسم,المبلغ\n"دفتر" جديد,5').errors // → [{ row: 2, code: 'invalid-quote' }]
parseArabicCsv('الاسم,المبلغ\n"دفتر" جديد,5').rows // → [['دفتر جديد', '5']]
```

| `code` | `row` | المعنى |
| --- | --- | --- |
| `'empty'` | `0` | لا يوجد صف عناوين: الملف فارغ، أو ليس فيه إلا صفوف فارغة. |
| `'too-many-fields'` | رقم الصف | في الصف خلايا أكثر من صف العناوين. تبقى الخلايا الزائدة في آخر الصف. والسبب المعتاد فاصل آلاف غير محاط بعلامتي تنصيص، كما في `1,250`. |
| `'unclosed-quote'` | رقم الصف الذي فيه الحقل | حقل بين علامتي تنصيص يمتد إلى آخر الملف. ويبقى ما قُرئ منه خليةً. |
| `'invalid-quote'` | رقم الصف | نص بعد علامة التنصيص الختامية. يبقى النص في الخلية. وتُذكر المشكلة مرة واحدة لكل حقل. |

## مطابقة العناوين مع أعمدتك

تربط `matchHeaders(headers, schema)` المفاتيح التي يعمل بها برنامجك بأعمدة الملف. كل مدخل في المخطط اسم عنوان واحد، أو قائمة أسماء بالعربية أو الإنجليزية، أو كائن فيه `names` و`required` و`parse`. والمفتاح نفسه يُعدّ اسمًا دائمًا.

```ts
import { matchHeaders } from 'vue-rtl-kit'

const schema = {
  name: ['الاسم', 'اسم العميل'],
  phone: ['رقم الجوال', 'Mobile'],
  city: { names: 'المدينة', required: false },
}

matchHeaders(['الإســم', 'رَقْم الجوّال', 'المدينه'], schema) // → { columns: { name: 0, phone: 1, city: 2 }, missing: [], unknown: [] }
matchHeaders(['MOBILE', 'Name'], schema) // → { columns: { name: 1, phone: 0, city: -1 }, missing: [], unknown: [] }
matchHeaders(['اسم العميل', 'ملاحظات'], schema) // → { columns: { name: 0, phone: -1, city: -1 }, missing: ['phone'], unknown: ['ملاحظات'] }
matchHeaders(['الاسم', 'الأسم', 'رقم الجوال'], schema).unknown // → ['الأسم']
matchHeaders(parseArabicCsv('\u200Fالاسم\u200F;رقم_الجوال\n').headers, schema).missing // → []
```

- في `columns` رقم العمود (يبدأ من الصفر) لكل مفتاح، أو `-1` حيث لم يطابقه عنوان.
- تسرد `missing` المفاتيح المطلوبة التي ليس لها عمود. والمدخل مطلوب ما لم يُكتب فيه `required: false`.
- تسرد `unknown` العناوين التي لم يُربط بها مفتاح، كما كُتبت في الملف. ويدخل فيها العنوان المكرر الذي سبق أن أخذه عمود قبله. وتُهمل العناوين الفارغة.
- إذا طلب مفتاحان الاسم نفسه فهو للمفتاح المتأخر.

يطابق العنوان الاسم حين يتساويان بعد تطبيع كليهما. وهذه الفروق لا يُلتفت إليها:

| الفرق | العنوان في الملف | الاسم في المخطط |
| --- | --- | --- |
| التشكيل | `الاِسْمُ` | `الاسم` |
| التطويل | `الاســـم` | `الاسم` |
| الألف المهموزة | `الأسم` | `الاسم` |
| الألف المهموزة من تحت | `الاجمالي` | `الإجمالي` |
| ألف المد | `اخر تحديث` | `آخر تحديث` |
| الهمزة على الواو أو الياء | `قايمة الاسعار` | `قائمة الأسعار` |
| الألف المقصورة مكان الياء | `الإجمالى` | `الإجمالي` |
| الياء الفارسية | `الإجمالی` | `الإجمالي` |
| الهاء مكان التاء المربوطة | `المدينه` | `المدينة` |
| المسافات و`_` و`-` | `رقم_الجوال` | `رقم الجوال` |
| حالة الحروف اللاتينية | `MOBILE` | `Mobile` |
| علامات الحروف اللاتينية | `Prenom` | `Prénom` |
| أشكال العرض | `ﺍﻻﺳﻢ` | `الاسم` |

وتُهمل كذلك محارف الاتجاه وسائر محارف التنسيق غير المرئية. والمطابقة بعد ذلك تامة: `الاسم الأول` لا يطابق `الاسم`، فاذكر كل عنوان يستخدمه عملاؤك.

## قراءة الأرقام

تقرأ `toNumber(cell)` الخلية عددًا وتعيد `null` إن لم تكن عددًا. ولا تحتاج إلى لغة محلية، لأن خلية جدول البيانات لا تذكر اللغة التي كُتبت بها.

```ts
import { toNumber } from 'vue-rtl-kit'

toNumber('١٢٣') // → 123
toNumber('۱۲۳') // → 123
toNumber('١٬٢٣٤٫٥٦') // → 1234.56
toNumber('1,234.56') // → 1234.56
toNumber('1.234,56') // → 1234.56
toNumber('1 234,5') // → 1234.5
toNumber('1,234') // → 1234
toNumber('12,5') // → 12.5
toNumber('1.234') // → 1.234
toNumber('١٢٣-') // → -123
toNumber('(١٬٢٠٠)') // → -1200
toNumber('\u200F-٥\u200F') // → -5
toNumber('١٢ ريال') // → null
toNumber('2026-01-04') // → null
toNumber('') // → null
```

- تُحوَّل الأرقام العربية الهندية (`٠–٩`) والفارسية (`۰–۹`) إلى `0–9`. وتُحذف محارف الاتجاه والمسافات الخارجية.
- الرمز `٫` (`U+066B`) هو الفاصل العشري. والرمز `٬` (`U+066C`) والمسافات والفاصلة العليا فواصل آلاف، ويجب أن تسبق مجموعات من ثلاثة أرقام.
- النقطة `.` هي الفاصل العشري و`,` (أو `،`) فاصل الآلاف، إلا حيث لا تصحّ إلا القراءة الأخرى: تُقرأ `1.234,56` و`12,5` و`1.234.567` على أنها `1234.56` و`12.5` و`1234567`. و`1,234` ألف ومئتان وأربعة وثلاثون، و`1.234` واحد وكسر.
- علامة السالب (`-` أو `−`) قد تأتي أولًا أو آخرًا، والقوسان المحاسبيان يعنيان عددًا سالبًا. ويُقبل `+` في أول العدد.
- الحروف وأسماء العملات وعلامة النسبة المئوية والصيغة الأسية والتواريخ ومجموعات الآلاف التي ليست ثلاثة أرقام تعطي `null`. والعدد المحدود يُعاد كما هو.

`toNumber` لخلايا الملفات. أما العدد المكتوب في حقل نموذج بلغة محلية معروفة فاستخدم له [`useNumberInput`](/ar/guide/number-input) أو [`parseNumber`](/ar/guide/use-format).

## نموذج استيراد في Vue عبر `useCsvImport`

تأخذ `useCsvImport(schema, options?)` كائن `File` أو `Blob` عبر `load(file)` وتنفّذ الخطوات الأربع: فك الترميز، والتحليل، والمطابقة، وفحص كل صف وفق المخطط. أعطِ مدخل المخطط دالة `parse`، مثل `toNumber`، لتحويل نص الخلية إلى القيمة التي يحتاج إليها برنامجك.

```ts
import { toNumber, useCsvImport } from 'vue-rtl-kit'

const csv = useCsvImport({
  name: ['الاسم', 'اسم العميل'],
  amount: { names: ['المبلغ'], parse: toNumber },
  notes: { names: ['ملاحظات'], required: false },
})

csv.status.value // → 'idle'
await csv.load(new Blob(['الإسم;المبلغ;المدينة\nسلطان;١٬٢٥٠٫٥٠;الرياض\n;مجاناً;جدة\n']))
csv.status.value // → 'ready'
csv.encoding.value // → 'utf-8'
csv.delimiter.value // → ';'
csv.headers.value // → ['الإسم', 'المبلغ', 'المدينة']
csv.mapping.value // → { columns: { name: 0, amount: 1, notes: -1 }, missing: [], unknown: ['المدينة'] }
csv.preview.value // → [{ row: 2, values: { name: 'سلطان', amount: 1250.5, notes: '' } }, { row: 3, values: { name: '', amount: null, notes: '' } }]
csv.errors.value // → [{ row: 3, code: 'required', key: 'name' }, { row: 3, code: 'invalid', key: 'amount' }]
csv.reset()
csv.status.value // → 'idle'
csv.rows.value // → []
```

| المُعاد | القيمة |
| --- | --- |
| `status` | `'idle'` قبل اختيار ملف، و`'reading'` أثناء تحميله، و`'ready'` بعد تحليله، و`'error'` إذا تعذرت قراءة الملف. |
| `error` | سبب فشل القراءة ما دامت `status` تساوي `'error'`، وإلا `undefined`. |
| `encoding` | الترميز الذي استخدمته `decodeCsvBytes`، أو `undefined` إلى أن تصير `status` مساوية `'ready'`. |
| `delimiter` | الفاصل الذي استخدمته `parseArabicCsv`، أو `undefined` إلى أن تصير `status` مساوية `'ready'`. |
| `headers` | خلايا صف العناوين كما كُتبت في الملف. |
| `mapping` | نتيجة `matchHeaders`: `columns` و`missing` و`unknown`. |
| `preview` | أول `previewRows` عنصرًا من `rows`. والقيمة الافتراضية لـ `previewRows` هي `10`. |
| `rows` | كل صف بيانات على صورة `{ row, values }`: رقم صف الملف، والخلايا بمفاتيح المخطط. |
| `errors` | كل مشكلة في كل صف بترتيب الصفوف، على صورة `{ row, code, key? }`. |
| `load(file)` | تقرأ كائن `File` أو `Blob`. يتحقق الوعد حين تغادر `status` القيمة `'reading'` ولا يُرفض أبدًا. وإذا استُدعيت دون ملف فهي تعيد الضبط. |
| `reset()` | تُسقط الملف وتعود إلى `'idle'`. |

كلها عدا `load` و`reset` مراجع محسوبة للقراءة فقط. وتحمل `errors` المشكلات التي وجدتها `parseArabicCsv` ومعها مشكلتان مصدرهما المخطط:

| `code` للصف | `key` | المعنى |
| --- | --- | --- |
| `'required'` | مفتاح المخطط | الخلية فارغة والعمود مطلوب. |
| `'invalid'` | مفتاح المخطط | في الخلية نص وأعادت له دالة `parse` الخاصة بالعمود `null` أو `undefined`. |

- تحمل `values` ما أعادته `parse`، أو نص الخلية للعمود الذي ليس له `parse`. والعمود غير الموجود في الملف يُقرأ خليةً فارغة. ويُذكر مرة واحدة في `mapping.missing`، لا في كل صف.
- يقبل `schema` و`options` قيمة أو مرجعًا أو دالة جالبة. وتغيير المخطط يحدّث `mapping` و`preview` و`rows` و`errors` دون قراءة الملف من جديد. وتُقرأ الخيارات `encoding` و`fallback` و`delimiter` عند كل استدعاء لـ `load`.
- إذا استُدعيت `load` مرة أخرى قبل انتهاء القراءة السابقة، أو استُدعيت `reset`، تُهمل القراءة الأقدم.
- يُقرأ الملف عبر `Blob.arrayBuffer()` داخل `load` فقط. والإعداد لا يلمس أي واجهة DOM ولا يسجّل أي خطاف لدورة الحياة، فالدالة التركيبية آمنة أثناء SSR وتصلح للاستخدام خارج المكوّنات أيضًا.
- يُحفظ الملف كله في الذاكرة. وهذا يناسب الجداول التي يرفعها الناس يدويًّا؛ أما الملف الذي حجمه مئات الميغابايتات فأرسله إلى الخادم.
- ليس في jsdom 25 الدالة `Blob.arrayBuffer()`، فتنتهي `load` فيه إلى `'error'` مع `TypeError`. اختبر المكوّن الذي يستخدم `useCsvImport` في بيئة `node` أو `happy-dom` في Vitest، أو في متصفح حقيقي.

```vue
<script setup lang="ts">
import { toNumber, useCsvImport } from 'vue-rtl-kit'
import type { CsvRowErrorCode } from 'vue-rtl-kit'

const columns = {
  name: { names: ['الاسم', 'اسم العميل', 'Name'] },
  phone: { names: ['رقم الجوال', 'الهاتف', 'Mobile'] },
  amount: { names: ['المبلغ', 'الإجمالي', 'Amount'], parse: toNumber },
  notes: { names: ['ملاحظات', 'Notes'], required: false },
}

const labels: Record<keyof typeof columns, string> = {
  name: 'الاسم',
  phone: 'رقم الجوال',
  amount: 'المبلغ',
  notes: 'ملاحظات',
}

const messages: Record<CsvRowErrorCode, string> = {
  'empty': 'الملف فارغ',
  'unclosed-quote': 'علامة تنصيص لم تُغلق',
  'invalid-quote': 'نص بعد علامة التنصيص الختامية',
  'too-many-fields': 'عدد الخلايا أكبر من عدد الأعمدة',
  'required': 'خلية مطلوبة فارغة',
  'invalid': 'قيمة غير صالحة',
}

const { status, encoding, mapping, preview, rows, errors, load, reset } = useCsvImport(columns, { previewRows: 5 })

function onChange(event: Event) {
  void load((event.target as HTMLInputElement).files?.[0])
}
</script>

<template>
  <form dir="rtl" lang="ar" @reset="reset()">
    <label>
      ملف العملاء (CSV)
      <input type="file" accept=".csv,.txt,text/csv" @change="onChange">
    </label>
    <button type="reset">إزالة الملف</button>

    <p v-if="status === 'reading'">جارٍ قراءة الملف…</p>
    <p v-else-if="status === 'error'" role="alert">تعذّرت قراءة الملف.</p>

    <template v-else-if="status === 'ready'">
      <p>عدد الصفوف: {{ rows.length }}، الترميز: <bdi>{{ encoding }}</bdi></p>
      <p v-if="mapping.missing.length" role="alert">
        أعمدة ناقصة: {{ mapping.missing.map(key => labels[key]).join('، ') }}
      </p>
      <p v-if="mapping.unknown.length">أعمدة لن تُستورد: {{ mapping.unknown.join('، ') }}</p>

      <table>
        <thead>
          <tr>
            <th scope="col">الصف</th>
            <th v-for="(label, key) in labels" :key="key" scope="col">{{ label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in preview" :key="row.row">
            <th scope="row">{{ row.row }}</th>
            <td v-for="(label, key) in labels" :key="key" dir="auto">{{ row.values[key] }}</td>
          </tr>
        </tbody>
      </table>

      <ul v-if="errors.length">
        <li v-for="(error, index) in errors" :key="index">
          الصف {{ error.row }}: {{ messages[error.code] }}<template v-if="error.key"> ({{ labels[error.key] }})</template>
        </li>
      </ul>
    </template>
  </form>
</template>
```

راجع [مرجع API لاستيراد CSV](/ar/api#csv-import) للاطلاع على التواقيع الكاملة لأنواع TypeScript.
