# الحركات والتشكيل العربي

كثيرًا ما يختلط في النص العربي التشكيل الكامل والتشكيل الجزئي والكلمات غير المشكولة. وتكسر التعابير النمطية العشوائية ترتيب الشدّة (`\u0651\u0650` مقابل `\u0650\u0651`)، أو تحذف التطويل والعلامات القرآنية بالخطأ، أو تغيّر الحروف الأصلية. استخدم `stripHarakat` و`inspectHarakat` و`normalizeHarakat` و`hasHarakat` دوالًا نقية مستقلة عن Vue، أو اربط نصًا تفاعليًا عبر `useHarakat`.

```ts
import { hasHarakat, inspectHarakat, normalizeHarakat, stripHarakat } from 'vue-rtl-kit'

hasHarakat('مُحَمَّد') // → true
hasHarakat('محمد') // → false
stripHarakat('مُـحَمَّدٌ قَالَ\u06D6') // → 'مـحمد قال\u06D6'
stripHarakat('مُحَمَّدٌ', { keep: ['\u0651'] }) // → 'محمّد'
stripHarakat('مُـحَمَّدٌ قَالَ\u06D6', { quranic: true, tatweel: true }) // → 'محمد قال'
normalizeHarakat('رَب\u0650\u0651') === normalizeHarakat('رَب\u0651\u0650') // → true
```

الدوال الأربع نقية ولا تعتمد على DOM وتعمل بأمان عند العرض على الخادم (SSR). لا تتغيّر أبدًا الحروف الأصلية (`أ` و`إ` و`آ` و`ة` و`ى`) ولا محارف التحكم بالاتجاه ولا محرفا الوصل والمنع (ZWJ/ZWNJ) ولا النص اللاتيني ولا الرموز التعبيرية.

## إزالة التشكيل {#strip}

تحذف `stripHarakat(text, options?)` الفتحة والضمة والكسرة والسكون والشدّة والتنوين (`U+064B–U+0652`) والألف الخنجرية (`U+0670`).

| الخيار | الافتراضي | الأثر |
| --- | --- | --- |
| `keep` | `[]` | محارف يُحتفظ بها حتى لو كانت ضمن الفئات المحذوفة (مثل `['\u0651']` للإبقاء على الشدّة). |
| `quranic` | `false` | عند ضبطه على `true`، يحذف أيضًا علامات الضبط القرآني (`U+0610–U+061A` و`U+0653` و`U+0656–U+065F` و`U+06D6–U+06ED`). |
| `tatweel` | `false` | عند ضبطه على `true`، يحذف أيضًا التطويل (`U+0640`). |
| `daggerAlef` | `true` | يحذف الألف الخنجرية (`U+0670`) ما لم يُضبط على `false`. |

## فحص التغطية والمشكلات {#inspect}

تعيد `inspectHarakat(text)` الكائن `{ letters, marked, coverage, words, issues }` بإزاحات بوحدات UTF-16 في النص الأصلي، لذا يعيد `text.slice(start, end)` الكلمة أو مقطع الحركات نفسه بدقة حتى بعد الرموز التعبيرية أو محارف الاتجاه.

```ts
import { inspectHarakat } from 'vue-rtl-kit'

const report = inspectHarakat('الشَمسُ رَب\u0650\u0651 5\u064E')
report.letters // → 7
report.marked // → 4
report.words[0]?.missingShadda // → true
report.issues // → [{ code: 'order', start: 11, end: 13 }, { code: 'mark-on-non-letter', start: 15, end: 16 }]
```

كل عنصر في `words` هو `{ text, start, end, marked, missingShadda }`: يحسب `marked` عدد الحروف العربية المشكولة في الكلمة، وتكون `missingShadda` مساوية لـ`true` عندما تبدأ كلمة مشكولة بـ`ال` الشمسية (أو مع السابقة `و`/`ب`/`ف`/`ك` أو `لِل`) قبل حرف شمسي (`ت ث د ذ ر ز س ش ص ض ط ظ ل ن`) ينقصه تشديد. لا تُعلَّم الكلمات غير المشكولة أبدًا بـ`missingShadda`.

| رمز المشكلة | المعنى |
| --- | --- |
| `orphan-mark` | حركة في بداية النص أو بعد مسافة أو محرف تحكم بالاتجاه أو ZWJ أو ZWNJ. |
| `mark-on-non-letter` | حركة متصلة برقم أو علامة ترقيم أو رمز تعبيري أو تطويل أو حرف غير عربي. |
| `double-vowel` | أكثر من حركة أو تنوين أو سكون، أو شدّتان، أو ألفان خنجريتان على الحرف نفسه. |
| `order` | ترتيب غير قياسي للحركات على الحرف (مثل حركة قبل الشدّة). |

## توحيد ترتيب الحركات {#normalize}

تعيد `normalizeHarakat(text, options?)` ترتيب الحركات على كل حرف عربي إلى ترتيب قياسي واحد فتتطابق الكلمات المتساوية بالمقارنة `===` وبالعرض، مع الحفاظ على الحروف الأصلية ومحارف الاتجاه ومحرفَي الوصل والتطويل والعلامات القرآنية. ولكل نص `x` يتحقق دائمًا: `stripHarakat(normalizeHarakat(x)) === stripHarakat(x)`.

| العلم | الافتراضي | الأثر |
| --- | --- | --- |
| `order` | `'shadda-first'` | يضع `'shadda-first'` الشدّة قبل الحركة/التنوين/السكون، ويعكس `'vowel-first'` الترتيب. وتأتي الألف الخنجرية بعدهما. |
| `dedupe` | `true` | يحتفظ بأول علامة في كل خانة (الشدّة، الحركة/التنوين/السكون، الألف الخنجرية) ويحذف التكرار. |
| `dropOrphans` | `true` | يحذف الحركات اليتيمة والحركات الواقعة بعد مسافات أو أرقام أو ترقيم أو رموز تعبيرية. |

## الدالة التركيبية التفاعلية في Vue {#vue}

تقبل `useHarakat(text, options?)` مرجعًا أو دالة جالبة أو نصًا عاديًا (مع خيارات تفاعلية اختيارية) وتعيد المراجع المحسوبة للقراءة فقط `stripped` و`normalized` و`coverage` و`issues`. لا تستخدم أي واجهة DOM وتعمل بأمان مع SSR.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useHarakat } from 'vue-rtl-kit'

const text = ref('رَب\u0650\u0651 الْعَالَمِينَ')
const { stripped, normalized, coverage, issues } = useHarakat(text)
</script>

<template>
  <textarea v-model="text" dir="rtl" lang="ar" />
  <p dir="rtl" lang="ar">{{ normalized }}</p>
  <p>Coverage: {{ Math.round(coverage * 100) }}% · Issues: {{ issues.length }} · Plain: {{ stripped }}</p>
</template>
```

راجع [مرجع التشكيل والحركات العربية](/ar/api#harakat) لتواقيع TypeScript الكاملة.
