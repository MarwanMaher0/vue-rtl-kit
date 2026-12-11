# الكميات والوحدات

يستقبل حقل المسافة أو الوزن أو مساحة الأرض في تطبيق عربي ما يكتبه الناس، ولا تقرأ `Number()` شيئًا منه:

```ts
Number('٥ كم') // NaN
Number('3 kilo') // NaN
Number('2.5 feddan') // NaN
```

وطريق العودة معطّل كذلك. فالصفحة التي تطبع `5 km` أو `2 feddan` داخل جملة عربية تعرض أسماء وحدات لاتينية وأرقامًا غربية، وتستعمل صيغة واحدة للاسم مع كل عدد، والعربية تحتاج `فدانان` و`٣ أفدنة` و`١١ فدانًا` و`١٠٠ فدان`، ثم تُرسم بالشكل `km 5` لأن الرقم يتبع الكلمة العربية التي قبله. وليس في `Intl.NumberFormat` فدان ولا دونم ولا متر مربع، وهو يكتب سالب متر واحد بالعربية `متر`: تضيع الإشارة مع الرقم.

يضم الملف `src/units.ts` ثلاث أدوات لذلك. الدوال `parseQuantity` و`convertQuantity` و`formatQuantity` نقية (دون Vue ودون DOM)، و`useQuantity` دالة تركيبية آمنة مع SSR للحقول النصية.

```ts
import { convertQuantity, formatQuantity, parseQuantity } from 'vue-rtl-kit'

parseQuantity('٥ كم') // → { ok: true, value: 5, unit: 'km', dimension: 'length' }
convertQuantity(5, 'km', 'mi') // → 3.10685596119
formatQuantity(5, 'km', { locale: 'ar' }) // → '\u2067٥ كم\u2069'
formatQuantity(3, 'feddan', { locale: 'ar-EG' }) // → '\u2067٣ أفدنة\u2069'
```

## الوحدات

هناك 26 معرّف وحدة في ستة أبعاد. ولا تُحوَّل الوحدة إلا إلى وحدة من البعد نفسه. و`UNIT_DIMENSIONS` جدول مجمّد فيه بُعد كل معرّف.

| البعد | معرّفات الوحدات |
| --- | --- |
| `length` (الطول) | `mm`, `cm`, `m`, `km`, `in`, `ft`, `mi` |
| `mass` (الكتلة) | `mg`, `g`, `kg`, `t`, `lb` |
| `volume` (الحجم) | `ml`, `l` |
| `area` (المساحة) | `m2`, `km2`, `ha`, `ft2`, `feddan`, `dunam` |
| `speed` (السرعة) | `km/h`, `m/s`, `mph` |
| `temperature` (درجة الحرارة) | `celsius`, `fahrenheit`, `kelvin` |

```ts
import { UNIT_DIMENSIONS } from 'vue-rtl-kit'

UNIT_DIMENSIONS.feddan // → 'area'
UNIT_DIMENSIONS['km/h'] // → 'speed'
Object.keys(UNIT_DIMENSIONS).length // → 26
```

## قراءة ما يكتبه الناس

تقرأ `parseQuantity(text, options?)` عددًا واحدًا تليه وحدة واحدة. لا ترمي استثناءً أبدًا: فالنتيجة `{ ok: true, value, unit, dimension }` أو `{ ok: false, reason }`. والقيمة هي العدد كما كُتب، بالوحدة كما كُتبت؛ فلا تحويل ولا تقريب.

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('3 kilo') // → { ok: true, value: 3, unit: 'kg', dimension: 'mass' }
parseQuantity('2.5 feddan') // → { ok: true, value: 2.5, unit: 'feddan', dimension: 'area' }
parseQuantity('70 F') // → { ok: true, value: 70, unit: 'fahrenheit', dimension: 'temperature' }
parseQuantity('١٬٢٥٠٫٥ كجم') // → { ok: true, value: 1250.5, unit: 'kg', dimension: 'mass' }
parseQuantity('\u2212٥ °م') // → { ok: true, value: -5, unit: 'celsius', dimension: 'temperature' }
parseQuantity('120 كم/س') // → { ok: true, value: 120, unit: 'km/h', dimension: 'speed' }
parseQuantity('٥ أمتار مربعة') // → { ok: true, value: 5, unit: 'm2', dimension: 'area' }
```

يجوز أن يُكتب العدد بما يلي:

- الأرقام الغربية أو الأرقام العربية الهندية (`٠`–`٩`) أو الأرقام الفارسية (`۰`–`۹`)؛
- `.` أو الفاصلة العشرية العربية `٫` (`U+066B`)؛
- `,` أو فاصل الآلاف العربي `٬` (`U+066C`)، بين مجموعات من ثلاثة أرقام فقط، فالنص `1,250` هو 1250 والنص `2,5` يُرفض ولا يُقرأ 25؛
- `-` أو علامة الطرح `−` (`U+2212`) أو `+` في أوله.

تُهمَل علامات الاتجاه ومحارف العزل (ALM وLRM وRLM وLRI وRLI وFSI وPDI)، فيُقرأ كذلك النص المنسوخ من صفحة منسّقة. ويجوز أن تسبق وحدةَ الحرارة علامةُ الدرجة (`U+00B0`) أو الكلمة `درجة` أو `degrees`.

## صيغ الكتابة

يُبحث عن الوحدة في جدول مجمّد من الرموز اللاتينية والأسماء الإنجليزية والاختصارات العربية والأسماء العربية والصيغ العامية. وقبل البحث يُطوى النص بالدالة `foldSearchText` (حالة الأحرف والتشكيل والهمزة والتاء المربوطة) وتُحذف أداة التعريف `ال`، فتُعرف `KM` و`أمتار` و`امتار` و`الكيلو` جميعًا.

| معرّف الوحدة | صيغ الكتابة في الجدول |
| --- | --- |
| `mm` | `mm`, `millimeter`, `مم`, `ملم`, `مليمتر`, `مللي` |
| `cm` | `cm`, `centimeter`, `سم`, `سنتيمتر`, `سنتي` |
| `m` | `m`, `meter`, `م`, `متر`, `أمتار` |
| `km` | `km`, `kilometer`, `kilo`, `كم`, `كلم`, `كيلومتر`, `كيلو` |
| `in` | `in`, `inch`, `inches`, `بوصة`, `إنش` |
| `ft` | `ft`, `foot`, `feet`, `قدم`, `أقدام` |
| `mi` | `mi`, `mile`, `ميل`, `أميال` |
| `mg` | `mg`, `milligram`, `ملغ`, `ملغم`, `ملجم`, `مجم`, `مليغرام` |
| `g` | `g`, `gram`, `غ`, `غم`, `جم`, `غرام` |
| `kg` | `kg`, `kilogram`, `kilo`, `كغ`, `كغم`, `كجم`, `كلغ`, `كيلوغرام`, `كيلو` |
| `t` | `t`, `tonne`, `ton`, `طن`, `أطنان` |
| `lb` | `lb`, `pound`, `رطل`, `أرطال`, `باوند` |
| `ml` | `ml`, `milliliter`, `مل`, `ملتر`, `مليلتر`, `مللي` |
| `l` | `l`, `liter`, `ل`, `لتر` |
| `ha` | `ha`, `hectare`, `هكتار` |
| `feddan` | `feddan`, `faddan`, `فدان`, `أفدنة`, `فدادين` |
| `dunam` | `dunam`, `dunum`, `دونم`, `دوانم` |
| `km/h` | `kph`, `kmh` |
| `m/s` | `mps` |
| `mph` | `mph` |
| `celsius` | `C`, `°C`, `celsius`, `°م`, `م`, `مئوية`, `سلسيوس`, `سيلزيوس` |
| `fahrenheit` | `F`, `°F`, `fahrenheit`, `°ف`, `ف`, `فهرنهايت`, `فهرنهيت` |
| `kelvin` | `K`, `kelvin`, `كلفن`, `كيلفن` |

ويُقرأ بالقواعد أكثر مما في الجدول:

| القاعدة | تُقرأ |
| --- | --- |
| `s` الجمع الإنجليزية: `meters` و`lbs` و`feddans` | المفرد |
| `metre` و`litre`: `kilometres` و`millilitre` | `meter` و`liter` |
| `جرام` و`قرام`: `كيلوجرام` و`٥ قرام` | `غرام` |
| `ملليمتر` و`ميليمتر` و`ليتر` | `مليمتر` و`لتر` |
| الجمع العربي بـ`ات` والتنوين: `كيلومترات` و`مترًا` | الاسم المفرد |
| المثنى العربي `ان` / `ين`: `متران` و`كيلومترين` | الاسم المفرد، والقيمة 2 إن لم يكن هناك عدد |
| طول مع `²` أو `2` أو `^2` أو `sq` أو `square` أو `squared` أو `مربع` | `m2` و`km2` و`ft2` |
| طول وزمن يربط بينهما `/` أو `per` أو `في` أو `بال` أو `لكل` | `km/h` و`m/s` و`mph` |

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('5 kilometres') // → { ok: true, value: 5, unit: 'km', dimension: 'length' }
parseQuantity('٣ كيلو جرام') // → { ok: true, value: 3, unit: 'kg', dimension: 'mass' }
parseQuantity('5 sq. ft.') // → { ok: true, value: 5, unit: 'ft2', dimension: 'area' }
parseQuantity('5 كم مربع') // → { ok: true, value: 5, unit: 'km2', dimension: 'area' }
parseQuantity('60 miles per hour') // → { ok: true, value: 60, unit: 'mph', dimension: 'speed' }
parseQuantity('120 كيلومتر في الساعة') // → { ok: true, value: 120, unit: 'km/h', dimension: 'speed' }
```

تكتب العربية الواحد والاثنين دون رقم، وكذلك يفعل `Intl.NumberFormat`. فالاسم العربي المفرد وحده يساوي 1 والمثنى يساوي 2. أما الرموز والاختصارات والأسماء اللاتينية فلا بد لها من عدد.

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('متر') // → { ok: true, value: 1, unit: 'm', dimension: 'length' }
parseQuantity('كيلومترين') // → { ok: true, value: 2, unit: 'km', dimension: 'length' }
parseQuantity('فدانان') // → { ok: true, value: 2, unit: 'feddan', dimension: 'area' }
parseQuantity('km') // → { ok: false, reason: 'syntax' }
```

## كيلو وخيار dimension

ثلاث صيغ تسمّي كلٌّ منها وحدتين. يختار `dimension` بينهما، وهو يقيّد النتيجة أيضًا: فكل وحدة من بُعد آخر تُرفض بالسبب `reason: 'unit'`.

| الصيغة | دون `dimension` | مع `dimension` |
| --- | --- | --- |
| `kilo` و`كيلو` | `kg` | `km` مع `'length'` |
| `مللي` | `mm` | `ml` مع `'volume'` |
| `م` | `m` | `celsius` مع `'temperature'` |

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('3 kilo') // → { ok: true, value: 3, unit: 'kg', dimension: 'mass' }
parseQuantity('3 kilo', { dimension: 'length' }) // → { ok: true, value: 3, unit: 'km', dimension: 'length' }
parseQuantity('٢٥ م', { dimension: 'temperature' }) // → { ok: true, value: 25, unit: 'celsius', dimension: 'temperature' }
parseQuantity('5 kg', { dimension: 'length' }) // → { ok: false, reason: 'unit' }
```

والكلمة `كيلو` وحدها قبل زمنٍ سرعةٌ، فالنص `120 كيلو في الساعة` هو 120 كم/س دون أي خيار.

## حين لا يكون النص كمية

| السبب | متى | أمثلة |
| --- | --- | --- |
| `'empty'` | لا شيء سوى مسافات وعلامات اتجاه، أو `null` أو `undefined`. | `''` و`'   '` |
| `'syntax'` | ليس عددًا واحدًا تليه وحدة واحدة: لا عدد، أو كميتان، أو عدد مشوّه، أو نص يخفي تضمينًا أو تجاوزًا للاتجاه (`U+202A`–`U+202E`). | `'km'` و`'1 m 80 cm'` و`'2,5 km'` |
| `'unit'` | هناك عدد، والوحدة مفقودة أو مجهولة أو ليست من البعد المطلوب في `dimension`. | `'5'` و`'5 parsecs'` |
| `'range'` | درجة حرارة دون الصفر المطلق، أو عدد أكبر مما يسعه النوع `number`. | `'-300 celsius'` و`'-1 K'` |

```ts
import { parseQuantity } from 'vue-rtl-kit'

parseQuantity('') // → { ok: false, reason: 'empty' }
parseQuantity('km') // → { ok: false, reason: 'syntax' }
parseQuantity('1 m 80 cm') // → { ok: false, reason: 'syntax' }
parseQuantity('2,5 km') // → { ok: false, reason: 'syntax' }
parseQuantity('5') // → { ok: false, reason: 'unit' }
parseQuantity('5 parsecs') // → { ok: false, reason: 'unit' }
parseQuantity('-300 celsius') // → { ok: false, reason: 'range' }
parseQuantity('0 km') // → { ok: true, value: 0, unit: 'km', dimension: 'length' }
parseQuantity('-12.5 m') // → { ok: true, value: -12.5, unit: 'm', dimension: 'length' }
```

الصفر والقيم السالبة كميات. ولدرجات الحرارة وحدها حدّ أدنى: `-273.15 °C` و`-459.67 °F` و`0 K`.

## التحويل

تحوّل `convertQuantity(value, from, to)` بين وحدتين من بُعد واحد وتقرّب الناتج إلى 12 رقمًا معنويًا، فيزول ما تتركه المعاملات من ضجيج التمثيل الثنائي.

```ts
import { convertQuantity } from 'vue-rtl-kit'

convertQuantity(5, 'km', 'mi') // → 3.10685596119
convertQuantity(2.5, 'feddan', 'm2') // → 10502.075
convertQuantity(1, 'ha', 'feddan') // → 2.38048195238
convertQuantity(10, 'dunam', 'ha') // → 1
convertQuantity(3.6, 'km/h', 'm/s') // → 1
convertQuantity(70, 'fahrenheit', 'celsius') // → 21.1111111111
convertQuantity(100, 'celsius', 'fahrenheit') // → 212
convertQuantity(-459.67, 'fahrenheit', 'kelvin') // → 0
```

| الوحدة | المقدار |
| --- | --- |
| `in` و`ft` و`mi` | 0.0254 متر و0.3048 متر و1609.344 مترًا |
| `lb` | 0.45359237 كيلوغرام |
| `t` | 1000 كيلوغرام (الطن المتري) |
| `ha` | 10 000 متر مربع |
| `ft2` | 0.09290304 متر مربع |
| `feddan` | 4200.83 مترًا مربعًا (الفدان المصري) |
| `dunam` | 1000 متر مربع (الدونم المتري) |
| `mph` | 0.44704 متر في الثانية |

تُحوَّل درجات الحرارة بإزاحاتها لا بمعامل فقط: `°C = (°F − 32) × 5 / 9` و`K = °C + 273.15`.

ترمي `convertQuantity` الخطأ `RangeError` عند وحدة مجهولة، أو وحدتين من بُعدين مختلفين، أو قيمة ليست عددًا منتهيًا، أو درجة حرارة دون الصفر المطلق، أو ناتج أكبر مما يسعه النوع `number`.

```ts
import { convertQuantity } from 'vue-rtl-kit'

let message = ''
try {
  convertQuantity(5, 'km', 'kg')
}
catch (error) {
  message = String(error)
}
message // → 'RangeError: convertQuantity: cannot convert 5 km to kg'
```

## التنسيق

تكتب `formatQuantity(value, unit, options?)` القيمة مع وحدتها بحسب اللغة وتحيط الناتج بعزل يونيكود.

```ts
import { formatQuantity } from 'vue-rtl-kit'

formatQuantity(5, 'km') // → '\u20665 km\u2069'
formatQuantity(5, 'km', { unitDisplay: 'long' }) // → '\u20665 kilometers\u2069'
formatQuantity(5, 'km', { locale: 'ar' }) // → '\u2067٥ كم\u2069'
formatQuantity(1234.5, 'km', { locale: 'ar-EG' }) // → '\u2067١٬٢٣٤٫٥ كم\u2069'
formatQuantity(21.5, 'celsius') // → '\u206621.5°C\u2069'
formatQuantity(2.5, 'm2') // → '\u20662.5 m²\u2069'
formatQuantity(2.5, 'feddan') // → '\u20662.5 feddans\u2069'
```

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `locale` | `'en'` | وسم لغة BCP-47. تحصل اللغات العربية على أسماء الوحدات وصيغ الجمع العربية. |
| `unitDisplay` | `'short'` | `'short'` تكتب `5 km` و`'long'` تكتب `5 kilometers`. أما `'narrow'` فتُمرَّر إلى `Intl`، والوحدات التي ليست في `Intl` تعاملها معاملة `'short'`. |
| `numberingSystem` | `'arab'` للغات العربية و`'latn'` لغيرها | الأرقام التي تُكتب، كما في `pageLabel()`. وامتداد `-u-nu-` في وسم اللغة يغلب الخيار. |

الوحدات التي يعتمدها `Intl.NumberFormat` (`mm` و`cm` و`m` و`km` و`in` و`ft` و`mi` و`g` و`kg` و`lb` و`ml` و`l` و`ha` و`km/h` و`m/s` و`mph` و`celsius` و`fahrenheit`) ينسّقها `Intl` بالنمط `style: 'unit'`، فأسماؤها وصيغ جمعها هي ما تقرّه اللغة نفسها. أما `mg` و`t` و`m2` و`km2` و`ft2` و`kelvin` و`feddan` و`dunam` فتأتي من الجدولين العربي والإنجليزي في هذا الملف، وكل لغة غير العربية تحصل على الأسماء الإنجليزية. ويُقرَّب العدد وتُفصل آلافه كما يفعل `Intl.NumberFormat` افتراضيًا، إلى ثلاث خانات عشرية على الأكثر.

### صيغ الجمع العربية

للأسماء العربية للوحدات الثماني التي ينسّقها هذا الملف بنفسه صيغ الجمع الست في CLDR كلها، وتُختار بالدالة `pickForm()`. ويُكتب الواحد والاثنان دون رقم، كما يكتب `Intl` الكلمتين `متر` و`متران`.

| العدد | الصيغة | `feddan` | `m2` بالعرض الطويل |
| --- | --- | --- | --- |
| 0 | zero | `٠ فدان` | `٠ متر مربع` |
| 1 | one | `فدان` | `متر مربع` |
| 2 | two | `فدانان` | `متران مربعان` |
| 3–10 | few | `٣ أفدنة` | `٣ أمتار مربعة` |
| 11–99 | many | `١١ فدانًا` | `١١ مترًا مربعًا` |
| 100 و1.5 | other | `١٠٠ فدان` | `١٠٠ متر مربع` |

```ts
import { formatQuantity } from 'vue-rtl-kit'

const ar = { locale: 'ar' }
formatQuantity(1, 'feddan', ar) // → '\u2067فدان\u2069'
formatQuantity(2, 'feddan', ar) // → '\u2067فدانان\u2069'
formatQuantity(3, 'feddan', ar) // → '\u2067٣ أفدنة\u2069'
formatQuantity(11, 'feddan', ar) // → '\u2067١١ فدانًا\u2069'
formatQuantity(100, 'feddan', ar) // → '\u2067١٠٠ فدان\u2069'
formatQuantity(11, 'm2', { locale: 'ar', unitDisplay: 'long' }) // → '\u2067١١ مترًا مربعًا\u2069'
formatQuantity(5, 'm2', ar) // → '\u2067٥ م²\u2069'
formatQuantity(300, 'kelvin', ar) // → '\u2067٣٠٠ كلفن\u2069'
```

في العرض القصير تستعمل `mg` و`m2` و`km2` و`ft2` الرموز `ملغ` و`م²` و`كم²` و`قدم²`. وليس للطن والفدان والدونم رمز فتُستعمل أسماؤها. وللكلفن صيغة واحدة، `كلفن`، ويحتفظ بعدده دائمًا.

### الأرقام

تحصل اللغات العربية على الأرقام العربية الهندية وسائر اللغات على الأرقام الغربية، وهي القاعدة التي تتبعها `pageLabel()`. ويغيّر `numberingSystem` ذلك، وامتداد `-u-nu-` في وسم اللغة يغلب الاثنين.

```ts
import { formatQuantity } from 'vue-rtl-kit'

formatQuantity(25, 'km', { locale: 'ar-EG' }) // → '\u2067٢٥ كم\u2069'
formatQuantity(25, 'km', { locale: 'ar-EG', numberingSystem: 'latn' }) // → '\u206725 كم\u2069'
formatQuantity(25, 'km', { locale: 'ar-u-nu-latn' }) // → '\u206725 كم\u2069'
formatQuantity(11, 'feddan', { locale: 'ar-EG', numberingSystem: 'latn' }) // → '\u206711 فدانًا\u2069'
```

### الاتجاه والقيم السالبة

يُحاط الناتج بالمحرفين RLI ... PDI (`U+2067` / `U+2069`) إذا احتوى على حروف عربية أو عبرية، وبالمحرفين LRI ... PDI (`U+2066` / `U+2069`) في غير ذلك. وداخل جملة عربية تبقى `5` على يسار `km` في الكمية `5 km` المعزولة؛ ودون العزل يرسمها المتصفح `km 5`. اعرض الناتج نصًّا؛ فمحارف العزل محارف لا وسوم.

تحتفظ الكمية العربية السالبة بإشارتها بجوار أرقامها. ولذلك يضع `Intl` علامة الحرف العربي (`U+061C`) قبل علامة الطرح. ويكتب `Intl` كذلك سالب واحد وسالب اثنين بالاسمين المجرّدين اللذين يكتب بهما الواحد والاثنين، فتضيع الإشارة؛ و`formatQuantity` تعيد كتابة الرقم.

```ts
import { formatQuantity } from 'vue-rtl-kit'

formatQuantity(-5, 'celsius', { locale: 'ar' }) // → '\u2067\u061C-٥°م\u2069'
formatQuantity(1, 'm', { locale: 'ar' }) // → '\u2067متر\u2069'
formatQuantity(-1, 'm', { locale: 'ar' }) // → '\u2067\u061C-١ متر\u2069'
formatQuantity(-2, 'feddan', { locale: 'ar' }) // → '\u2067\u061C-٢ فدان\u2069'
formatQuantity(-5, 'celsius') // → '\u2066-5°C\u2069'
```

تعيد `formatQuantity` القيمة `''` إذا لم تكن القيمة عددًا منتهيًا. وترمي `RangeError` عند وحدة مجهولة، وما يرميه `Intl.NumberFormat` عند `locale` أو `numberingSystem` أو `unitDisplay` غير صالح.

### قراءة الناتج من جديد

تقرأ `parseQuantity` ما تكتبه `formatQuantity`، لكل وحدة، بالعربية والإنجليزية، بالعرض القصير والطويل، مع العزل أو دونه.

```ts
import { formatQuantity, parseQuantity } from 'vue-rtl-kit'

parseQuantity(formatQuantity(2, 'feddan', { locale: 'ar' })) // → { ok: true, value: 2, unit: 'feddan', dimension: 'area' }
parseQuantity(formatQuantity(-1, 'm', { locale: 'ar' })) // → { ok: true, value: -1, unit: 'm', dimension: 'length' }
parseQuantity(formatQuantity(1234.5, 'km/h', { unitDisplay: 'long' })) // → { ok: true, value: 1234.5, unit: 'km/h', dimension: 'speed' }
```

## useQuantity لحقل نصي

تتابع `useQuantity(text, { to, dimension?, locale?, unitDisplay? })` نصًّا، قيمةً أو مرجعًا أو دالة جلب، وتعيد أربعة مراجع محسوبة للقراءة فقط. ويجوز أن يكون كل خيار قيمةً أو مرجعًا أو دالة جلب.

| المرجع | القيمة |
| --- | --- |
| `parsed` | `parseQuantity(text, { dimension })`: الكمية كما كُتبت، أو سبب عدم قراءتها. |
| `converted` | القيمة بالوحدة `to`، مقرّبة كما تقرّب `convertQuantity()`، أو `null`. |
| `formatted` | `formatQuantity(converted, to, { locale, unitDisplay })`، أو `''`. |
| `error` | `null` إذا كان هناك ناتج، وإلا `'empty'` أو `'syntax'` أو `'unit'` أو `'range'`. |

القيمة الافتراضية للخيار `dimension` هي بُعد `to`، فالنص `3 kilo` في حقل يحوّل إلى أميال ثلاثة كيلومترات، والوزن المكتوب في حقل مسافة خطأ `'unit'`. والقيمة الافتراضية للخيار `locale` هي لغة أقرب `<RtlProvider>` أو `createRtl()`، ثم `'en'`، كما في `usePagination()`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useQuantity } from 'vue-rtl-kit'

const text = ref('٥ كم')
const { converted, formatted, error } = useQuantity(text, { to: 'mi', locale: 'ar-EG' })
// converted.value === 3.10685596119, formatted.value === '\u2067٣٫١٠٧ ميل\u2069'

const messages = {
  empty: 'اكتب المسافة',
  syntax: 'اكتب رقمًا واحدًا ثم الوحدة، مثل ٥ كم',
  unit: 'اكتب وحدة طول، مثل كم أو ميل',
  range: 'القيمة خارج النطاق',
}
</script>

<template>
  <form dir="rtl" lang="ar">
    <label for="distance">المسافة</label>
    <input id="distance" v-model="text" inputmode="text" :aria-invalid="error !== null" aria-describedby="distance-result">
    <p id="distance-result" role="status">
      <template v-if="error">{{ messages[error] }}</template>
      <template v-else>تساوي {{ formatted }}</template>
    </p>
    <input type="hidden" name="miles" :value="converted ?? ''">
  </form>
</template>
```

لا تحمل الدالة التركيبية إلا مراجع محسوبة: لا مراقبين ولا مؤقتات ولا خطافات دورة حياة ولا وصول إلى DOM، لذا فهي آمنة أثناء SSR وخارج `setup()`. ولا ترمي استثناءً أبدًا: فالوحدة `to` المجهولة، أو `dimension` الذي ليس بُعد `to`، خطأ `error: 'unit'`. وفي Nuxt استورد `useQuantity` من `vue-rtl-kit` بنفسك، فهي لا تُستورد تلقائيًا.

## الحدود

- عدد واحد ووحدة واحدة. الكميات المركّبة مثل `1 m 80 cm` أو `5 ft 11 in` خطأ `'syntax'`؛ اقسمها إلى حقلين في النموذج.
- لا أُسس (`1e3`) ولا كسور (`1/2`) ولا أعداد مكتوبة بالكلمات (`خمسة كيلو`). اقرأ الأعداد المكتوبة بالكلمات بالدالة `parseArabicNumberWords` أولًا.
- الفدان هو الفدان المصري ومقداره 4200.83 مترًا مربعًا، والدونم هو الدونم المتري ومقداره 1000 متر مربع. والمقادير التاريخية والمحلية تختلف؛ فحوّلها بنفسك.
- `t` هو الطن المتري. وليس في الجدول الطن الأمريكي ولا الطن الإمبراطوري ولا الغالون ولا الأونصة ولا الياردة.
- تستعمل `formatQuantity` الأسماء الإنجليزية للوحدات `mg` و`t` و`m2` و`km2` و`ft2` و`kelvin` و`feddan` و`dunam` مع كل لغة غير العربية.
- في ناتج `convertQuantity` 12 رقمًا معنويًا. وهذا أكثر مما يحتاجه العرض وأقل من الحساب العشري الدقيق.

اطّلع على [مرجع API للكميات والوحدات](/ar/api#units) للتواقيع الكاملة بلغة TypeScript.
