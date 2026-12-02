# تخطيط لوحة المفاتيح الخاطئ

يكتب قارئ ما نصّ `;jhf` في مربع بحث مُعدّ للعربية. الكلمة التي في ذهنها كانت `كتاب`، وكان نظام التشغيل يعمل على التخطيط الأمريكي، فاستلم الحقل المحارف التي تحت أصابعه بدلًا منها. لا شيء يطابقها في الفهرس، وتبقى صفحة النتائج فارغة، ولا أحد يشرح السبب.

تُغلق هذه الدوال الثلاثة الفجوة:

- `convertLayout(text, { from, to })` يحوّل نصًا بين التخطيط الأمريكي QWERTY والتخطيط العربي (101) مفتاحًا بمفتاح.
- `guessLayoutMistake(text, options?)` يقرّر ما إذا بدا النص أحد هذه الأخطاء وما كان المقصود به.
- `useLayoutFix(source, options?)` هو النسخة التفاعلية: ‏`mistaken` و`suggestion` و`apply()` لتلميح «هل تقصد …؟».

## convertLayout

```ts
import { convertLayout } from 'vue-rtl-kit'

convertLayout(';jhf', { from: 'us', to: 'ar' }) // → 'كتاب'
convertLayout(';jhf') // → 'كتاب'
convertLayout('كتاب', { from: 'ar', to: 'us' }) // → ';jhf'
convertLayout('hello 2024!', { from: 'us', to: 'ar' }) // → 'اثممخ 2024!'
convertLayout('Q', { from: 'us', to: 'ar' }) // → 'َ'
convertLayout('b', { from: 'us', to: 'ar' }) // → 'لا'
```

الجدول المستخدم هو التخطيط العربي (101) من مايكروسوفت — التخطيط الذي يثبّته ويندوز للسعودية ومصر والشام والعراق ودول الخليج — مقروءًا مفتاحًا بمفتاح مقابل لوحة المفاتيح الأمريكية:

- **الطبقتان.** ‏`q` تعطي `ض` و`Q` تعطي الفتحة `َ`. وتحمل طبقة Shift بقية الحركات والتطويل `ـ` وعلامات الترقيم العربية `،` `؛` `؟`.
- **مفتاح لام ألف.** يطبع `b` محرفين معًا هما `لا`، وتجلس بقية أشكال لام ألف على Shift ‏(`لآ`، `لأ`، `آ`).
- **الأرقام لا تتحرك.** يبقى `2024` كما هو في الاتجاهين، وكذلك الرمز التعبيري 👋 والرقم العربي الهندي `٢٠٢٤`: كل محرف لا يشترك فيه التخطيطان يمرّ كما هو، مع المسافة وسطر جديد والحرف العبري.
- **ليست لوحة الحروف فقط.** ‏Shift+9 يطبع `)` على التخطيط العربي (101) و`(` على الأمريكي، والنقطة تُطبع بـ Shift+`.` حيث يجلس `<` و`>` بجوار `[` و`]` — فيصبح `(` هو `)` عند التحويل ويعود `(` في الاتجاه المعاكس.

```ts
convertLayout('42', { from: 'us', to: 'ar' }) // → '42'
convertLayout('👋', { from: 'us', to: 'ar' }) // → '👋'
convertLayout('(', { from: 'us', to: 'ar' }) // → ')'
convertLayout('؟', { from: 'ar', to: 'us' }) // → '?'
```

كلتا الاتجاهين تقابلان تمامًا، فالتحويل العائد يعيد النص الأصلي، مع استثناء واحد موثّق: التسلسل الأمريكي `gh` يصبح `لا`، و`لا` تعود بالمفتاح الواحد `b`.

```ts
convertLayout('gh', { from: 'us', to: 'ar' }) // → 'لا'
convertLayout('لا', { from: 'ar', to: 'us' }) // → 'b'
convertLayout('مرحبا بالعالم', { from: 'ar', to: 'us' }) // → 'lvpfh fhguhgl'
```

## guessLayoutMistake

```ts
import { guessLayoutMistake } from 'vue-rtl-kit'

guessLayoutMistake(';jhf') // → { mistaken: true, from: 'us', to: 'ar', converted: 'كتاب', score: 0.75 }
guessLayoutMistake('lvpfh') // → { mistaken: true, from: 'us', to: 'ar', converted: 'مرحبا', score: 1 }
guessLayoutMistake('اثممخ') // → { mistaken: true, from: 'ar', to: 'us', converted: 'hello', score: 0.75 }
guessLayoutMistake('hello world') // → { mistaken: false, from: 'us', to: 'ar', converted: 'hello world', score: 0.05 }
```

‏`converted` هو النص المراد استخدامه: التحويل عندما يكون `mistaken` بقيمة `true`، والنص الأصلي عندما تكون `false`، فيمكن تطبيقه دون التحقق من العلم أولًا. ويخبر كل من `from` و`to` باتجاه التحويل، أمّا `score` فهو درجة الثقة ضمن `[0, 1]`.

### كيف يقرّر

بلا شبكة ولا قاموس ولا نموذج — ست قواعد:

1. **النصوص القصيرة لا تُفحص.** أقل من `minLength` حرفًا (الافتراضي `3`) يعيد `mistaken: false` بدرجة `score: 0`.
2. **الكتابة تحدّد الاتجاه.** حين تكون أغلب الحروف عربية يكون `from: 'ar', to: 'us'`، وخلاف ذلك الاتجاه المقابل. أمّا النص المختلط بين الحرفين فيُعاد كما هو بدرجة `0` — فالاستعلام الثنائي قصدٌ لا خطأ.
3. **التحويل ينبغي أن يهبط في كتابة الهدف.** حصّة الحروف التي تنتمي إليها تحمل `0.4`.
4. **كلمة مألوفة بعد التحويل تحمل `0.35`** — إمّا من القائمة الصغيرة المدمجة بالكلمات العربية والإنجليزية القصيرة الشائعة جدًا والرموز التقنية اليومية (`html` و`http` و`css`)، أو من `words` الخاصة بك. يتحوّل `;jhf` إلى `كتاب` وهي موجودة في القائمة العربية.
5. **كلمة مألوفة قبل التحويل تخصم `0.35`.** بهذا تبقى `hello world` و`السلام عليكم` ومفردات تطبيقك خارج التلميح.
6. **الحروف اللاتينية التي لا تُقرأ إنجليزية تحمل `0.25`**: أربعة حروف على الأقل، بلا حرف عَلَة إطلاقًا — والحرف `y` يُحسب عَلَة — وبلا كتابة كبيرة كلها، وبلا كلمة إنجليزية مألوفة داخلها (`hgjv`). حروف العَلَة هي ما يفصل `hello` و`crypt` و`rhythm` عن ضربات المفاتيح العشوائية، والرمز التقني مثل `html` يُحسب كلمة إنجليزية مألوفة لا ضربة مفاتيح، والحروف الكبيرة هي ما تفصل `HTTP` عنها، ولهذا تبقى الروابط والعناوين البريدية آمنة: فيها دائمًا حرف عَلَة.

يُقرَّب المجموع إلى منزلتين، وما بلغ `0.6` فخطأ. شاهدٌ إيجابي واحد يكفي وحده — كلمة مألوفة تعطي `0.4 + 0.35 = 0.75`، وضربات المفاتيح تعطي `0.4 + 0.25 = 0.65` — بينما النص الصحيح يكتفي بحصة الكتابة، أو أقل منها إذا كانت فيه كلمة مألوفة أصلًا.

```ts
guessLayoutMistake('hgjv') // → { mistaken: true, from: 'us', to: 'ar', converted: 'التر', score: 0.65 }
guessLayoutMistake('oqhv') // → { mistaken: false, from: 'us', to: 'ar', converted: 'oqhv', score: 0.4 }
guessLayoutMistake('oqhv', { words: ['خضار'] }) // → { mistaken: true, from: 'us', to: 'ar', converted: 'خضار', score: 0.75 }
```

القائمة المدمجة صغيرة عن قصد — تكفيها أن تقول «هذه كلمة حقيقية»، ولا تدّعي أبدًا أنها الكلمة الوحيدة المحتملة. مرّر فهرس بحثك الخاص عبر `words` فتنطبق الشاهد نفسه على مفردات تطبيقك.

### ما لا يُعلَّم أبدًا

النص الصحيح والعناوين والرموز التقنية والنصوص القصيرة تبقى كما هي، وفي `converted` نصها الأصلي:

```ts
guessLayoutMistake('السلام عليكم') // → { mistaken: false, from: 'ar', to: 'us', converted: 'السلام عليكم', score: 0.05 }
guessLayoutMistake('https://example.com/docs?q=1') // → { mistaken: false, from: 'us', to: 'ar', converted: 'https://example.com/docs?q=1', score: 0.05 }
guessLayoutMistake('name@example.org') // → { mistaken: false, from: 'us', to: 'ar', converted: 'name@example.org', score: 0.4 }
guessLayoutMistake('ab') // → { mistaken: false, from: 'us', to: 'ar', converted: 'ab', score: 0 }
guessLayoutMistake('كتاب book') // → { mistaken: false, from: 'us', to: 'ar', converted: 'كتاب book', score: 0 }
guessLayoutMistake('HTTP') // → { mistaken: false, from: 'us', to: 'ar', converted: 'HTTP', score: 0.05 }
guessLayoutMistake('html') // → { mistaken: false, from: 'us', to: 'ar', converted: 'html', score: 0.05 }
guessLayoutMistake('rhythm') // → { mistaken: false, from: 'us', to: 'ar', converted: 'rhythm', score: 0.4 }
```

## صندوق البحث

يغلّف `useLayoutFix` دالة `guessLayoutMistake` داخل computed، فيظهر التلميح ويختفي بينما يكتب القارئ:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useLayoutFix } from 'vue-rtl-kit'

const query = ref(';jhf')
const { mistaken, suggestion, apply } = useLayoutFix(query)
</script>

<template>
  <input v-model="query" placeholder="ابحث…" />
  <p v-if="mistaken">
    هل تقصد:
    <button type="button" @click="query = apply()">{{ suggestion }}</button>؟
  </p>
</template>
```

‏`suggestion` تساوي `''` ما دام لا يوجد خطأ، فيمكن للقالب عرضها دون التحقق من العلم، وتعيد `apply()` بالضبط ما أظهره التلميح:

```ts
import { ref } from 'vue'
import { useLayoutFix } from 'vue-rtl-kit'

const query = ref('hgjv')
const { mistaken, suggestion, apply } = useLayoutFix(query)

mistaken.value // → true
suggestion.value // → 'التر'
query.value = apply()
query.value // → 'التر'
mistaken.value // → false
```

يقبل كل من المعاملين قيمة أو ref أو دالة تُرجع قيمة، ولا يُعاد حساب النتيجة إلا عند تغيّر أحدهما. تحتفظ الدالة بـ computed refs فقط — بلا watchers ولا DOM ولا أحداث دورة حياة — فهي آمنة أثناء SSR وخارج `setup()`.

## الخيارات

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `minLength` | `3` | أقل عدد من الحروف يحتاجه النص قبل فحصه أصلًا. ودونه تكون النتيجة دائمًا `mistaken: false` بدرجة `score: 0`، فلا يُصحَّح اختصار من حرفين أبدًا. |
| `words` | `[]` | مفرداتك الخاصة — أسماء المنتجات أو التصنيفات أو فهرس البحث. تُطابَق المدخلات ككلمات كاملة دون تمييز بين الحروف الكبيرة والصغيرة، مع النص المحوَّل (دليل على خطأ) ومع النص كما كُتب (دليل على أنه صحيح). وكلمة مركّبة تُسهم بكل كلمة منها. |

تأخذ `convertLayout` مفتاحي `from` و`to` وهما التخطيطان: ‏`'us'` للتصميم الأمريكي QWERTY و`'ar'` للعربية (101). ويمكن إغفال الاثنين معاً، ف يكونان افتراضي الخطأ الأساسي `{ from: 'us', to: 'ar' }`. أمّا نص `guessLayoutMistake` الذي ليس حرفًا — `null` أو `undefined` أو قيمة لم يربطها الحقل بعد — فيُعامَل كنص فارغ وتُعاد إجابة محايدة: `mistaken: false` و`converted: ''` و`score: 0`. ولا ترمي أيّ من الدالتين استثناءً على ما قد يحمله مربع بث حيّ.

```ts
guessLayoutMistake('hgjvs', { minLength: 6 }) // → { mistaken: false, from: 'us', to: 'ar', converted: 'hgjvs', score: 0 }
guessLayoutMistake('oqhv', { words: ['خضار طازج'] }) // → { mistaken: true, from: 'us', to: 'ar', converted: 'خضار', score: 0.75 }
```

لا شيء هنا يلامس الشبكة أو قاموس، وملف `src/layout.ts` لا يفتح DOM ولا يستورد Vue، فكلتا الدالتين آمنتان بذاتهما أثناء SSR. راجع [مرجع الواجهات البرمجية](/ar/api#layout) للتوقيعات.