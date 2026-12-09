---
title: علامات القوائم العربية
description: رقم بنود المستندات العربية بالأعداد الأبجدية أو الحروف الهجائية، وضع العلامة وعلامات الترقيم في الجهة الصحيحة في RTL عبر listMarker وcounterStyleCss والتوجيه v-arabic-list.
---

# علامات القوائم العربية

ترقّم العقود والأنظمة والطبعات الدينية العربية بنودها بطريقتين لا يوفّرهما المتصفح: الأعداد الأبجدية (حساب الجُمَّل)، حيث `ا` تساوي 1 و`ب` تساوي 2 و`قيا` تساوي 111، وتسلسل الحروف الهجائية `ا، ب، ت، …`. لا يقدّم المتصفح سوى `list-style-type: arabic-indic` والأنماط اللاتينية. وعند تركيب العلامة يدويًا يسهل أن تظهر بشكل خاطئ في RTL: ينزاح الشرطة أو القوس إلى الجهة الخطأ من العدد، أو تلتصق علامة رقمية ببند يبدأ بأرقام.

الدوال هنا مستقلة عن Vue. استوردها صراحةً من `vue-rtl-kit`، بما في ذلك في Nuxt. راجع [مرجع الواجهة](/ar/api#list-markers).

## الأعداد الأبجدية {#abjad-numerals}

تكتب `toAbjad(value, options?)` عددًا صحيحًا من 1 إلى 1999 بالقيم المعيارية، من الأكبر قيمةً إلى الأصغر. مرّر `{ separator }` لوضع مسافة أو نقطة بين الحروف.

```ts
import { fromAbjad, toAbjad } from 'vue-rtl-kit'

toAbjad(1) // → 'ا'
toAbjad(26) // → 'كو'
toAbjad(66) // → 'سو'
toAbjad(100) // → 'ق'
toAbjad(111) // → 'قيا'
toAbjad(999) // → 'ظصط'
toAbjad(1446) // → 'غتمو'
toAbjad(1999) // → 'غظصط'
toAbjad(1446, { separator: ' ' }) // → 'غ ت م و'
fromAbjad('سو') // → 66
fromAbjad('غ. ت. م. و') // → 1446
fromAbjad('اب') // → null
fromAbjad('') // → null
```

| الحرف | القيمة | الحرف | القيمة | الحرف | القيمة | الحرف | القيمة |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ا` | 1 | `ي` | 10 | `ق` | 100 | `خ` | 600 |
| `ب` | 2 | `ك` | 20 | `ر` | 200 | `ذ` | 700 |
| `ج` | 3 | `ل` | 30 | `ش` | 300 | `ض` | 800 |
| `د` | 4 | `م` | 40 | `ت` | 400 | `ظ` | 900 |
| `ه` | 5 | `ن` | 50 | `ث` | 500 | `غ` | 1000 |
| `و` | 6 | `س` | 60 |  |  |  |  |
| `ز` | 7 | `ع` | 70 |  |  |  |  |
| `ح` | 8 | `ف` | 80 |  |  |  |  |
| `ط` | 9 | `ص` | 90 |  |  |  |  |

تُكتب كل قيمة بحرف واحد، لذلك لا يكرّر العدد حرفًا وتتدرّج الحروف من القيمة الأكبر إلى الأصغر: 30 هي `ل`، و38 هي `لح`، و1999 هي `غظصط`. تطرح `toAbjad` خطأ `RangeError` لأي قيمة خارج 1 إلى 1999، بما فيها الكسور و`NaN`.

تقرأ `fromAbjad(text)` العدد مرة أخرى. تتجاهل المسافات والتشكيل والتطويل والفواصل `.` و`,` و`،` و`٬` و`·` بين الحروف، وتقبل صور الألف `أ` و`إ` و`آ` و`ٱ` والياء `ى`. وتعيد `null` للنص الفارغ، ولأي محارف أخرى، وللحروف المكرّرة أو الخارجة عن الترتيب الأبجدي، وللقيم الأعلى من 1999.

## نص العلامة {#marker-text}

تعيد `listMarker(value, style, suffix?)` نص علامة واحدة. الأنماط هي `'abjad'` و`'hijai'` و`'arabic-indic'` و`'latin'`. اللاحقة `'-'` افتراضيًا، ويمكن أن تكون `')'` أو `'.'` أو `'none'`.

| النمط | 1 | 5 | 28 | 29 | 111 |
| --- | --- | --- | --- | --- | --- |
| `'abjad'` | `ا` | `ه` | `كح` | `كط` | `قيا` |
| `'hijai'` | `ا` | `ج` | `ي` | `اا` | `تو` |
| `'arabic-indic'` | `١` | `٥` | `٢٨` | `٢٩` | `١١١` |
| `'latin'` | `1` | `5` | `28` | `29` | `111` |

يستخدم `'hijai'` حروف [الفهرس الهجائي](/ar/guide/alphabet-index). بعد الحرف الثامن والعشرين يتابع بحرفين، `اا` و`اب` و`ات`، كما في أعمدة جداول البيانات. القيم التي لا يستطيع `abjad` كتابتها، ومنها 0 و2000، تتحوّل إلى الأرقام العربية الهندية، تمامًا كما في قاعدة CSS أدناه.

النص المعاد بترتيب منطقي، العدد أولًا ثم علامات الترقيم بعده، ومحاط بعزل من اليمين إلى اليسار (`U+2067` … `U+2069`). لذلك يُقرأ العدد أولًا في العرض من اليمين إلى اليسار، في الجهة اليمنى، وتتبعه علاماته على يساره بجوار نص البند. يمنع العزلُ علاماتِ الترقيم من أخذ اتجاه نص البند أو الالتصاق برقم في أول البند، كما في `2024 تقرير`.

```ts
import { listMarker } from 'vue-rtl-kit'

listMarker(1, 'abjad') // → '\u2067ا-\u2069'
listMarker(3, 'hijai', ')') // → '\u2067ت)\u2069'
listMarker(29, 'hijai') // → '\u2067اا-\u2069'
listMarker(5, 'arabic-indic') // → '\u2067٥-\u2069'
listMarker(5, 'latin', 'none') // → '\u20675\u2069'
listMarker(2000, 'abjad') // → '\u2067٢٠٠٠-\u2069'
```

## أنماط عدّ CSS {#css-counter-styles}

تعيد `counterStyleCss(name, style, suffix?)` قاعدة CSS من نوع `@counter-style`. ضعها في ورقة أنماط واضبط `list-style-type` على الاسم نفسه في عنصر `<ol>` عادي، فيرسم المتصفح العلامات بنفسه.

```ts
import { counterStyleCss } from 'vue-rtl-kit'

const css = counterStyleCss('contract-clauses', 'abjad')
const style = document.createElement('style')
style.textContent = css
document.head.appendChild(style)
```

```css
@counter-style contract-clauses {
  system: additive;
  additive-symbols: 1000 "غ", 900 "ظ", …, 10 "ي", 9 "ط", …, 1 "ا";
  range: 1 1999;
  fallback: arabic-indic;
  suffix: "- ";
}
```

```html
<ol dir="rtl" style="list-style-type: contract-clauses" start="4">
  <li>تلتزم الأطراف…</li>
</ol>
```

قاعدة `abjad` تجميعية (additive) ومحصورة في 1–1999؛ وتستخدم القيم الأخرى الخاصية `fallback`، أي نمط المتصفح `arabic-indic`. وتستخدم قاعدة `hijai` النظام الأبجدي (alphabetic)، الذي يتابع بحرفين بعد الحرف الثامن والعشرين. أمّا قاعدتا `arabic-indic` و`latin` فتوسّعان نمطي المتصفح الجاهزين لإضافة اللاحقة. تنتهي اللاحقة دائمًا بمسافة، كما في أنماط المتصفح نفسه. تطرح `counterStyleCss` خطأ `RangeError` لاسم ليس معرّف CSS صالحًا.

## التوجيه v-arabic-list {#v-arabic-list}

يطبّق `vArabicList` نمطًا على عنصر `<ol>` ويحافظ على الخاصيتين `start` و`reversed`. التوجيه دون قيمة يعني `abjad` مع شرطة؛ مرّر اسم نمط أو `{ style, suffix }`.

```vue
<script setup>
import { vArabicList } from 'vue-rtl-kit'
</script>

<template>
  <ol v-arabic-list dir="rtl">
    <li>البند الأول</li>
    <li>البند الثاني</li>
  </ol>

  <ol v-arabic-list="{ style: 'hijai', suffix: ')' }" dir="rtl" reversed :start="clauses.length">
    <li v-for="clause in clauses" :key="clause.id">{{ clause.text }}</li>
  </ol>
</template>
```

تسجّل `createRtl()` التوجيه بالاسم `v-arabic-list` ما لم تكن `registerGlobals` تساوي `false`؛ وإلّا فسجّله بـ`app.directive('arabic-list', vArabicList)`. لا يفعل شيئًا على العناصر الأخرى.

- **المتصفحات التي تدعم `@counter-style`** (Chrome 91 وFirefox 33 وSafari 17) تحتفظ بالعلامات الأصلية. يضيف التوجيه ورقة أنماط واحدة لكل مستند بالقواعد التي يحتاجها، ويكتب اسم القاعدة في `list-style-type`، ويحجز `2.5em` من `padding-inline-start` إذا لم تكن للقائمة حشوة، لأن العلامات الأصلية تُرسم في تلك الحشوة، وتهيئة مثل `ol { padding: 0 }` تدفعها خارج القائمة.
- **المتصفحات الأقدم** تحصل على عنصر `<span data-arabic-list-marker>` صريح قبل نص كل بند، مبني بـ`listMarker`. يتدلّى داخل مسافة بادئة مقدارها `2.5em` من جهة بداية السطر، فيبقى على يمين النص في RTL. يُعاد وسم البنود التي يضيفها Vue أو يعيد ترتيبها.
- **على الخادم (SSR)** يكتب التوجيه اسم نمط العدّ في خاصية `style` فقط. أضف `counterStyleCss('vue-rtl-kit-abjad', 'abjad')` إلى أنماطك العامة لتظهر العلامات الأبجدية في HTML الخادم قبل الترطيب (hydration)؛ ومن دون القاعدة تعرض القائمة أرقامها الافتراضية إلى أن يعمل التوجيه.

أسماء قواعد التوجيه هي `vue-rtl-kit-<style>` للشرطة، و`vue-rtl-kit-<style>-paren` أو `-period` أو `-none` لللواحق الأخرى. اترك هذه الأسماء للتوجيه.

يضع الوضعان العلامات على جهة بداية السطر وفق `dir` القائمة. في قائمة من اليسار إلى اليمين تقع العلامة على اليسار؛ ويظل نصها يُقرأ من اليمين إلى اليسار.

## المراجع

- قيم الأبجدية: [حساب الجُمَّل (ويكيبيديا)](https://en.wikipedia.org/wiki/Abjad_numerals).
- أنظمة أنماط العدّ و`range` و`fallback`: [CSS Counter Styles Level 3](https://www.w3.org/TR/css-counter-styles-3/).
- صناديق العلامات ودعم `@counter-style`: [CSS Lists and Counters Module Level 3](https://www.w3.org/TR/css-lists-3/).

إصدارات المتصفحات مأخوذة من [caniuse لقاعدة `@counter-style`](https://caniuse.com/mdn-css_at-rules_at-counter-style).
