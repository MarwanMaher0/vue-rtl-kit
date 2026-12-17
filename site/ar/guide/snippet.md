# مقتطفات نتائج البحث مع إبراز المطابقات

تعرض قائمة النتائج مقتطفًا قصيرًا من كل نتيجة تُبرَز فيه الكلمات التي بحث عنها المستخدم. والكود المعتاد يجد الاستعلام عبر `indexOf` ثم يقصّ عددًا ثابتًا من المحارف حوله:

```ts
const index = text.indexOf(query)
const excerpt = `…${text.slice(index - 60, index + 60)}…`
```

وهذا يفشل في النص العربي من أربعة أوجه معًا. فالاستعلام `محمد` لا يوجد في الكتابة المخزّنة `مُحَمَّدٌ`، فلا يُبرَز شيء. وتعدّ `slice` وحدات UTF-16، فتفصل الحرف عن حركاته، وتشطر الإيموجي أو العلَم نصفين، وتتوقف في منتصف الكلمة. وتُضاف علامة الحذف حتى لو بدأ المقتطف بأول كلمة في النص. ثم إن `…` محرف محايد: بجوار كلمة لاتينية، أو داخل حاوية اتجاهها معاكس، يرسمه المتصفح في الطرف الخطأ من السطر.

يضم الملف `src/snippet.ts` دالتين نقيتين لذلك (دون Vue ودون DOM ودون `Intl`): `buildSnippet` تقصّ المقتطف، و`segmentsToHtml` تحوّله إلى نص HTML. و`useSnippet` دالة تركيبية آمنة مع SSR، و`<HighlightText>` هو المكوّن.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const snippet = buildSnippet('ذهب مُحَمَّدٌ إلى المدرسة صباحًا', 'محمد', { radius: 6 })

snippet.segments.map(segment => segment.text) // → ['ذهب ', 'مُحَمَّدٌ', ' إلى المدرسة', '\u200F…\u200F']
snippet.segments.map(segment => segment.match) // → [false, true, false, false]
snippet.truncatedStart // → false
snippet.truncatedEnd // → true
snippet.matchCount // → 1
snippet.dir // → 'rtl'
segmentsToHtml(snippet.segments) // → 'ذهب <mark>مُحَمَّدٌ</mark> إلى المدرسة\u200F…\u200F'
```

## ما تعيده buildSnippet

لا ترمي `buildSnippet(text, query, options?)` استثناءً أبدًا. وتُحذف محارف التحكم بالاتجاه من `text` (`U+202E` وأخواته) قبل أي شيء آخر، فلا يستطيع محرف تجاوز في البيانات أن يعيد ترتيب قائمة النتائج.

| الحقل | المعنى |
| --- | --- |
| `segments` | المقتطف بترتيب القراءة، قطعًا من الشكل `{ text, match }`: سياق ومطابقات وعلامات حذف. وصلُ قيم `text` كلها يعطي المقتطف. |
| `truncatedStart` | حُذف نص قبل المقتطف. المسافات وحدها لا تُحتسب. |
| `truncatedEnd` | حُذف نص بعد المقتطف. |
| `matchCount` | عدد المطابقات في النص كله. قد يزيد على عدد القطع المُبرَزة، وهو ما يحدّه `maxMatches`. |
| `dir` | `'rtl'` أو `'ltr'`، بحسب أول محرف قوي الاتجاه في النص كله (`detectDirection`). كل مقتطفات النص الواحد لها الاتجاه نفسه أينما بدأت نافذتها. |

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `radius` | `60` | عدد محارف السياق على كل جانب من المطابقة. الحرف مع حركاته أو تطويله أو رابطه يُعدّ واحدًا، وكذلك تسلسل الإيموجي والعلَم. القيمة `0` تُبقي الكلمة المطابقة وحدها، و`Infinity` تُبقي النص كله. والعدد السالب و`NaN` يعودان إلى `60`. |
| `maxMatches` | `3` | أقصى عدد من المطابقات المُبرَزة، عدًّا من بداية النص. ما دون `1` يعود إلى `3`، و`Infinity` تُبرز الجميع. |
| `ellipsis` | `'…'` | علامة النص المحذوف. القيمة `''` لا تكتب شيئًا. |
| `wordBoundary` | `true` | توسيع كل قطع إلى أقرب مسافة حتى لا تظهر كلمة ناقصة. |
| `search` | `{}` | مفاتيح `taMarbuta` و`alefMaqsura` و`digits` الخاصة بـ[دوال البحث](./text-helpers#search-helpers). |

## المطابقة تتبع دوال البحث

تأتي المطابقات من `findSearchMatches`، فيُبرز المقتطف ما تقبله `matchesSearch` تمامًا: تُتجاهل الحركات والتطويل وأشكال الألف والهمزة، والفرق بين `ى` و`ي` وبين `ة` و`ه`، وأشكال الأرقام وحالة الحروف. وتحتفظ القطعة المُبرَزة بكتابة النص لا بكتابة الاستعلام.

```ts
import { buildSnippet } from 'vue-rtl-kit'

buildSnippet('زارت فاطمة المكتبة', 'فاطمه').segments[1] // → { text: 'فاطمة', match: true }
buildSnippet('جاء أحمد ومصطفى', ['احمد', 'مصطفي']).matchCount // → 2
buildSnippet('قال عـبـدالله كلمته', 'عبدالله').segments[1].text // → 'عـبـدالله'
buildSnippet('نستخدم مكتبة Vue Router في كل مشروع', 'router').segments[1].text // → 'Router'
buildSnippet('زارت فاطمة المكتبة', 'فاطمه', { search: { taMarbuta: false } }).matchCount // → 0
```

وكما في دوال البحث، لا تجذيع هنا ولا مطابقة تقريبية.

## النوافذ ونصف القطر وحدود الكلمات

لكل مطابقة نافذة من `radius` محرفًا على الجانبين. ومع `wordBoundary` تتسع النافذة بعد ذلك إلى نهاية الكلمة في كل جانب، فقد يزيد طول المقتطف قليلًا على `2 × radius` لكنه لا يعرض نصف كلمة أبدًا. وتُحذف المسافات عند طرفي النافذة.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const article = 'تأسست المكتبة العامة عام ١٩٥٠، وتضم المكتبة اليوم آلاف الكتب والمخطوطات النادرة، ويزور المكتبة كل يوم مئات الطلاب والباحثين.'

segmentsToHtml(buildSnippet(article, 'مخطوطات', { radius: 12 }).segments) // → '\u200F…\u200Fآلاف الكتب وال<mark>مخطوطات</mark> النادرة، ويزور\u200F…\u200F'
segmentsToHtml(buildSnippet(article, 'مخطوطات', { radius: 0 }).segments) // → '\u200F…\u200Fوال<mark>مخطوطات</mark>\u200F…\u200F'
segmentsToHtml(buildSnippet(article, 'مخطوطات', { radius: 4, wordBoundary: false }).segments) // → '\u200F…\u200Fوال<mark>مخطوطات</mark> الن\u200F…\u200F'
buildSnippet(article, 'مخطوطات', { radius: Infinity }).segments.length // → 3
```

حدّ الكلمة هو المسافة. تبقى علامات الترقيم مع كلمتها، ولا يكون ZWNJ ولا ZWJ ولا التطويل حدًّا أبدًا. والكلمة التي تمتد أكثر من 32 محرفًا بعد النافذة (رابط أو رمز تجزئة) لا تُتبع إلى نهايتها، بل يقع القطع بين محرفين.

## محارف لا تُفصل أبدًا

يُعدّ نصف القطر، ويقع كل قطع، بعناقيد كاملة:

- الحرف مع علاماته المركّبة: الحركات والشدّة وعلامات المصحف والنقاط العبرية؛
- الحرف مع ما يليه من تطويل أو ZWNJ أو ZWJ؛
- الإيموجي مع لون البشرة أو محدِّد الشكل، وتسلسل ZWJ كاملًا مثل العائلة؛
- مؤشّرا المنطقة اللذان يكوّنان العلَم، وكذلك CRLF.

ويُوسَّع الإبراز بالطريقة نفسها، فلا ينتهي `<mark>` بين الحرف وتطويله أو رابطه، والاستعلام عن فرد واحد من إيموجي العائلة يُبرز الإيموجي كله.

```ts
import { buildSnippet } from 'vue-rtl-kit'

buildSnippet('قَرَأَ الطَّالِبُ كِتَابًا', 'الطالب', { radius: 2, wordBoundary: false }).segments.map(segment => segment.text) // → ['\u200F…\u200F', 'أَ ', 'الطَّالِبُ', ' كِ', '\u200F…\u200F']
buildSnippet('فرحة 👨‍👩‍👧 كبيرة بالفوز', 'كبيره', { radius: 2, wordBoundary: false }).segments.map(segment => segment.text) // → ['\u200F…\u200F', '👨‍👩‍👧 ', 'كبيرة', ' ب', '\u200F…\u200F']
buildSnippet('فاز الفريق 🇸🇦 بالكأس', 'الفريق', { radius: 2, wordBoundary: false }).segments.map(segment => segment.text) // → ['\u200F…\u200F', 'ز ', 'الفريق', ' 🇸🇦', '\u200F…\u200F']
buildSnippet('کتاب\u200Cهای تازه را خواندم', 'تازه', { radius: 5, wordBoundary: false }).segments.map(segment => segment.text) // → ['\u200F…\u200F', 'ب\u200Cهای ', 'تازه', ' را خ', '\u200F…\u200F']
buildSnippet('قال عـبـدالله كلمته', 'عبد').segments[1].text // → 'عـبـد'
```

تأتي العناقيد من تعبير نمطي واحد لا من `Intl.Segmenter`، فيقصّ الخادم وكل متصفح عند المواضع نفسها، ولا يرى الترطيب (hydration) مقتطفًا مختلفًا.

## عدة مطابقات وعدة استعلامات

لكل واحدة من أول `maxMatches` مطابقة نافذة. والنوافذ التي تلتقي تُدمج في نافذة واحدة، فتشترك المطابقات الأقرب من نصف القطر في سياقها ولا يتكرر أي نص. أما النوافذ المتباعدة فتفصل بينها علامة حذف واحدة حولها مسافتان.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const article = 'تأسست المكتبة العامة عام ١٩٥٠، وتضم المكتبة اليوم آلاف الكتب والمخطوطات النادرة، ويزور المكتبة كل يوم مئات الطلاب والباحثين.'

segmentsToHtml(buildSnippet(article, 'المكتبه', { radius: 8 }).segments) // → 'تأسست <mark>المكتبة</mark> العامة \u200F…\u200F ١٩٥٠، وتضم <mark>المكتبة</mark> اليوم آلاف \u200F…\u200F النادرة، ويزور <mark>المكتبة</mark> كل يوم\u200F…\u200F'
segmentsToHtml(buildSnippet(article, 'المكتبه', { radius: 30, maxMatches: 2 }).segments) // → 'تأسست <mark>المكتبة</mark> العامة عام ١٩٥٠، وتضم <mark>المكتبة</mark> اليوم آلاف الكتب والمخطوطات النادرة،\u200F…\u200F'
buildSnippet(article, 'المكتبه', { radius: 30, maxMatches: 2 }).matchCount // → 3
segmentsToHtml(buildSnippet(article, ['1950', 'الباحثين'], { radius: 8 }).segments) // → '\u200F…\u200Fالعامة عام <mark>١٩٥٠</mark>، وتضم المكتبة \u200F…\u200F الطلاب و<mark>الباحثين</mark>.'
buildSnippet('زار عبدالرحمن المدينة', ['عبدال', 'الرحمن']).segments.map(segment => segment.text) // → ['زار ', 'عبدالرحمن', ' المدينة']
```

يتوقف المقتطف قبل أول مطابقة غير معروضة: ففي السطر الثاني تُترك `المكتبة` الثالثة خارج المقتطف بدل أن تظهر دون إبراز. ومع ذلك تحتسبها `matchCount`، لعرض تسمية مثل «2 من 3».

القيمة `query` نص أو مصفوفة نصوص. تُرتَّب المطابقات بحسب موضعها في النص أيًّا كان الاستعلام الذي وجدها. والمطابقات المتداخلة من استعلامات مختلفة تصير إبرازًا واحدًا وتُحتسب مرة واحدة، أما المتلامسة فقط فتبقى منفصلة.

## عند غياب المطابقة

إذا لم توجد مطابقة كانت النتيجة بداية النص بطول `2 × radius` محرفًا مع `matchCount: 0`. وكذلك مع الاستعلام الفارغ، والاستعلام المكوَّن من حركات فقط، والاستعلام الأطول من النص. فتستطيع قائمة النتائج أن تستدعي `buildSnippet` لكل صف دون فحص مسبق.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const article = 'تأسست المكتبة العامة عام ١٩٥٠، وتضم المكتبة اليوم آلاف الكتب والمخطوطات النادرة، ويزور المكتبة كل يوم مئات الطلاب والباحثين.'

segmentsToHtml(buildSnippet(article, 'غير موجود', { radius: 10 }).segments) // → 'تأسست المكتبة العامة\u200F…\u200F'
buildSnippet(article, '', { radius: 10 }).matchCount // → 0
buildSnippet('نص قصير', 'استعلام أطول من النص').segments // → [{ text: 'نص قصير', match: false }]
buildSnippet('', 'محمد').segments // → []
```

النص الفارغ و`null` و`undefined` تعطي نتيجة بلا قطع مع `dir: 'ltr'`.

## علامة الحذف والاتجاه

لا تُكتب علامة الحذف إلا حيث حُذف نص: قبل المقتطف إذا كانت `truncatedStart` صحيحة، وبعده إذا كانت `truncatedEnd` صحيحة، وبين كل نافذتين. والمطابقة الواقعة في أول النص أو آخره لا علامة حذف في جهتها.

كل علامة حذف قطعة مستقلة، وتقع بين علامتي اتجاه: RLM (`U+200F`) حين يكون `dir` هو `'rtl'`، وLRM (`U+200E`) حين يكون `'ltr'`. العلامتان غير مرئيتين ولا عرض لهما، وتمنحان علامة الحذف اتجاه النص، وهذا يصلح أمرين:

- في نهاية مقتطف عربي داخل حاوية من اليسار إلى اليمين تُرسم `…` المجرّدة على اليمين بجوار الكلمة الأولى. ومع العلامتين تبقى على اليسار بعد الكلمة الأخيرة. والحالة المعاكسة، مقتطف إنجليزي في قائمة RTL، تُصلَح بالطريقة نفسها.
- بين نافذتين تنتهي أولاهما وتبدأ الثانية بكلمة لاتينية، تصل `…` المجرّدة بينهما في مقطع واحد من اليسار إلى اليمين، فتُرسم النافذة الثانية قبل الأولى. ومع العلامتين تحتفظ النافذتان بترتيب القراءة.

```ts
import { buildSnippet } from 'vue-rtl-kit'

const article = 'تأسست المكتبة العامة عام ١٩٥٠، وتضم المكتبة اليوم آلاف الكتب والمخطوطات النادرة، ويزور المكتبة كل يوم مئات الطلاب والباحثين.'

buildSnippet(article, 'الطلاب', { radius: 4 }).segments.map(segment => segment.text) // → ['\u200F…\u200F', 'مئات ', 'الطلاب', ' والباحثين.']
buildSnippet(article, ['1950', 'الطلاب'], { radius: 0 }).segments.map(segment => segment.text) // → ['\u200F…\u200F', '١٩٥٠', '،', ' \u200F…\u200F ', 'الطلاب', '\u200F…\u200F']
buildSnippet('The quick brown fox jumps over the lazy dog', 'fox', { radius: 6 }).segments.map(segment => segment.text) // → ['\u200E…\u200E', 'brown ', 'fox', ' jumps', '\u200E…\u200E']
buildSnippet(article, 'الطلاب', { radius: 4, ellipsis: '[...]' }).segments[0].text // → '\u200F[...]\u200F'
buildSnippet(article, 'الطلاب', { radius: 4, ellipsis: '' }).segments.map(segment => segment.text) // → ['مئات ', 'الطلاب', ' والباحثين.']
buildSnippet('الملف invoice_\u202Efdp.exe مرفق', 'fdp').segments.map(segment => segment.text) // → ['الملف invoice_', 'fdp', '.exe مرفق']
```

اضبط `dir` على العنصر الذي يعرض المقتطف كما يفعل `<HighlightText>`. فالمقتطف الذي يبدأ بكلمة لاتينية في وسط مقال عربي ما زال نصًّا من اليمين إلى اليسار، ولا يعبّر عن ذلك إلا اتجاه العنصر.

## المكوّن HighlightText

يبني `<HighlightText>` المقتطف من خصائصه ويعرضه: القطع العادية عُقد نصية، والمطابقات عناصر `<mark>`، داخل عنصر جذر يحمل `dir` النص. لا يستخدم `v-html` ولا `innerHTML` أبدًا، فيظهر نص المستخدمين واستعلامهم نصًّا مهما احتويا. استورده محليًا.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { HighlightText, matchesSearch } from 'vue-rtl-kit'

const props = defineProps<{ articles: { id: number, title: string, body: string }[] }>()
const query = ref('')
</script>

<template>
  <input v-model="query" type="search" dir="auto" aria-label="بحث">
  <ul dir="rtl">
    <li v-for="article in props.articles.filter(item => matchesSearch(item.body, query))" :key="article.id">
      <h3>{{ article.title }}</h3>
      <HighlightText as="p" :text="article.body" :query="query" :radius="40" mark-class="hit" />
    </li>
  </ul>
</template>
```

| الخاصية | الافتراضي | الوصف |
| --- | --- | --- |
| `text` | `''` | النص الكامل الذي يؤخذ منه المقتطف. |
| `query` | `''` | استعلام واحد أو مصفوفة استعلامات. |
| `as` | `'span'` | العنصر المعروض. |
| `radius` و`maxMatches` و`ellipsis` و`wordBoundary` و`search` | كما في `buildSnippet` | خيارات المقتطف. |
| `markClass` | لا شيء | قيمة `class` لكل `<mark>`. |

تنتقل السمات الأخرى إلى العنصر الجذر، وقيمة `dir` الصريحة تحلّ محل المكتشَفة. ومع `:radius="Infinity"` و`:max-matches="Infinity"` يُبرز المكوّن المطابقات داخل النص كله دون قصّه. ويعرض الخادم والعميل الترميز نفسه.

## useSnippet لترميزك الخاص

تعيد `useSnippet(text, query, options?)` مرجعًا محسوبًا واحدًا للقراءة فقط يحمل نتيجة `buildSnippet`. كل وسيط قيمة أو مرجع أو دالة جالبة، ولا يُعاد بناء المقتطف إلا إذا تغيّر أحدها.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSnippet } from 'vue-rtl-kit'

const props = defineProps<{ body: string }>()
const query = ref('محمد')
const snippet = useSnippet(() => props.body, query, { radius: 40, maxMatches: 2 })
</script>

<template>
  <p :dir="snippet.dir">
    <template v-for="(segment, index) in snippet.segments" :key="index">
      <mark v-if="segment.match">{{ segment.text }}</mark>
      <template v-else>{{ segment.text }}</template>
    </template>
  </p>
  <small v-if="snippet.matchCount > 2">+{{ snippet.matchCount - 2 }}</small>
</template>
```

لا تحمل الدالة التركيبية سوى مرجع محسوب: دون مراقِبات ودون خطافات دورة حياة ودون وصول إلى DOM. وهي آمنة أثناء SSR وخارج `setup()`.

## segmentsToHtml لنص HTML

الدالة `segmentsToHtml(segments, { tag = 'mark', className? })` للمواضع التي تحتاج إلى نص: بريد إلكتروني، أو قالب يُعرض على الخادم، أو مكتبة تأخذ HTML. تهرّب `&` و`<` و`>` و`"` و`'` في كل قطعة وفي قيمة الصنف، فتكون النتيجة آمنة مع `v-html` و`innerHTML` حين يأتي النص والاستعلام من المستخدمين.

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

segmentsToHtml(buildSnippet('<b>سعر</b> المنتج & "الخصم"', 'الخصم').segments) // → '&lt;b&gt;سعر&lt;/b&gt; المنتج &amp; &quot;<mark>الخصم</mark>&quot;'
segmentsToHtml([{ text: 'قبل ', match: false }, { text: 'نص', match: true }], { tag: 'strong', className: 'hit' }) // → 'قبل <strong class="hit">نص</strong>'
segmentsToHtml([{ text: 'alert(1)', match: true }], { tag: 'script' }) // → '<mark>alert(1)</mark>'
segmentsToHtml(null) // → ''
```

يجب أن يكون `tag` اسم عنصر بسيطًا. والاسم الذي فيه مسافات أو سمات، والعنصر الذي لا يكون محتواه نصًّا مهرَّبًا (`script` و`style` و`iframe` و`textarea` و`template` و`svg` وما شابهها)، يعودان إلى `mark`. وفي قوالب Vue يُفضَّل `<HighlightText>` أو `useSnippet`، فلا حاجة معهما إلى نص HTML أصلًا.

## الحدود

- المطابقة تامة بعد التوحيد. لا تجذيع ولا مطابقة تقريبية ولا ترتيب للنتائج، ومحرك البحث الذي يعيد مواضع الإبراز بنفسه لا يحتاج إلى هذه الدالة.
- يأخذ `maxMatches` أول المطابقات في النص لا أفضلها.
- حدود الكلمات هي المسافات. والنص الذي لا مسافات بين كلماته (الصينية واليابانية والتايلندية) يُقصّ بين المحارف حين لا يجد البحث مسافة خلال 32 محرفًا.
- حروف الهانغل المكتوبة جامو منفصلة والحروف المركّبة في الكتابات الهندية لا تُجمع في عنقود واحد.
- يُمسح النص كله مرة في كل استدعاء. مع المقالات الطويلة في قائمة طويلة، ابنِ المقتطفات للصفوف الظاهرة فقط.
- بعض المتصفحات لا تصل الحروف العربية عبر حدود العناصر، فقد تظهر حروف الكلمة غير موصولة عند `<mark>` يغطي جزءًا منها. إبراز الكلمات الكاملة يتفادى ذلك.
