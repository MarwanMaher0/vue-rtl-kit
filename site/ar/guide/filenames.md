# أسماء ملفات آمنة للرفع والتنزيل

تثق قوائم الرفع وأزرار التنزيل في التطبيقات العربية عادةً بقيمة `file.name` كما هي، أو تمرّرها عبر منقٍّ كُتب للإنجليزية:

```ts
const unsafe = file.name.replace(/[^a-z0-9.]/gi, '_')
// 'تقرير المبيعات.pdf' becomes '______________.pdf'
```

وهذا يفشل من أربعة أوجه معًا. فمحرف تجاوز الاتجاه من اليمين إلى اليسار (`U+202E`) في الاسم `invoice_\u202Efdp.exe` يجعله يظهر بالشكل `invoice_exe.pdf`، فيمرّ ملف تنفيذي على أنه PDF. ويحوّل مرشّح ASCII كل حرف عربي إلى `_`. ويرفض Windows الأسماء `CON` و`NUL.txt` و`LPT1.tar.gz`، وكل اسم ينتهي بنقطة أو مسافة. أما حدّ 255 بايتًا حين يُقصّ الاسم دون النظر إلى محارفه فيشطر الحرف العربي، الذي يشغل بايتين في UTF-8، أو يفصل الحرف عن تشكيله.

يضم الملف `src/filename.ts` أربع أدوات لذلك. الدوال `inspectFilename` و`sanitizeFilename` و`displayFilename` نقية (دون Vue ودون DOM)، و`useFileName` دالة تركيبية آمنة مع SSR لحقول اختيار الملفات ومناطق الإفلات.

```ts
import { displayFilename, inspectFilename, sanitizeFilename } from 'vue-rtl-kit'

inspectFilename('invoice_\u202Efdp.exe').ext // → 'exe'
inspectFilename('invoice_\u202Efdp.exe').spoofRisk // → true
sanitizeFilename('invoice_\u202Efdp.exe') // → 'invoice_fdp.exe'
sanitizeFilename('تقرير: الربع الأول؟.pdf') // → 'تقرير_ الربع الأول؟.pdf'
displayFilename('invoice_\u202Efdp.exe') // → '\u2066\u2068invoice_fdp\u2069.exe\u2069'
```

## فحص الاسم

تخبرك `inspectFilename(name)` بحقيقة الاسم قبل أن تثق به. لا ترمي استثناءً أبدًا ولا تغيّر الاسم.

```ts
import { inspectFilename } from 'vue-rtl-kit'

inspectFilename('تقرير المبيعات.pdf').spoofRisk // → false
inspectFilename('pdf.تقرير.exe').spoofRisk // → true
inspectFilename('NUL.tar.gz').reservedOnWindows // → true
inspectFilename('evil.exe. .').ext // → 'exe'
inspectFilename('.env').ext // → ''
inspectFilename('تقرير.pdf').byteLength // → 14
```

| الحقل | المعنى |
| --- | --- |
| `base` | الاسم قبل الامتداد كما ورد، بما فيه محارف الاتجاه ومحارف التحكم. |
| `ext` | الامتداد الحقيقي دون النقطة، أو `''`. يأتي بعد آخر نقطة بعد حذف النقاط والمسافات في نهاية الاسم، لأن Windows يحذفها عند حفظ الملف. والنقطة التي لا يسبقها إلا نقاط أو مسافات (`.env`) لا تبدأ امتدادًا. |
| `hasBidiOverride` | يحتوي الاسم على محرف تحكم بالاتجاه: تجاوز (`U+202D` و`U+202E`) أو تضمين (`U+202A`–`U+202C`) أو عزل (`U+2066`–`U+2069`) أو علامة (LRM وRLM وALM). |
| `hasControlChars` | يحتوي الاسم على محرف تحكم من C0 أو C1، أو على محرف تنسيق غير مرئي مثل المسافة صفرية العرض أو علامة ترتيب البايتات. ولا يُحتسب ZWNJ وZWJ، لأن الكلمات الفارسية والرموز التعبيرية تحتاجهما. |
| `reservedOnWindows` | الجزء الذي يسبق أول نقطة، دون المسافات في نهايته، اسم جهاز محجوز في Windows بأي حالة أحرف. |
| `byteLength` | الطول ببايتات UTF-8، وهي الوحدة التي تقيس بها أنظمة الملفات حدودها. |
| `spoofRisk` | قد يختلف الامتداد الذي يراه الشخص عن `ext`. |

تكون `spoofRisk` بالقيمة `true` إذا احتوى الاسم على أي محرف تحكم بالاتجاه، أو إذا خلط أساسه بين حروف من اليسار إلى اليمين وحروف من اليمين إلى اليسار (في قائمة RTL يُرسم `pdf.تقرير.exe` و`pdf` على الحافة اليسرى)، أو إذا احتوى امتداده على حروف من اليمين إلى اليسار وفي بقية الاسم حروف من اليسار إلى اليمين، أو إذا خلط الامتداد بين حروف لاتينية وحروف من نظام كتابة آخر (حرف `р` السيريلي في `рdf`). أما الأساس العربي مع امتداد لاتيني، وهو الحالة المعتادة، فليس خطرًا. والأرقام العربية الهندية ليست حروفًا فلا تُحتسب.

## تنقية الاسم

تعيد `sanitizeFilename(name, options?)` اسمًا يقبله Windows وmacOS وLinux جميعًا ويحتفظ بحروفه العربية والفارسية وغيرها، وبالتشكيل والأرقام العربية الهندية وZWNJ والرموز التعبيرية.

```ts
import { sanitizeFilename } from 'vue-rtl-kit'

sanitizeFilename('CON.txt') // → '_CON.txt'
sanitizeFilename('report.pdf. . ') // → 'report.pdf'
sanitizeFilename('../../etc/passwd') // → '_.._etc_passwd'
sanitizeFilename('..') // → 'file'
sanitizeFilename('..', { fallback: 'ملف' }) // → 'ملف'
sanitizeFilename('a/b.txt', { replacement: '-' }) // → 'a-b.txt'
sanitizeFilename('فاتورة ٢٠٢٤.pdf', { keepArabic: false }) // → '_ 2024.pdf'
sanitizeFilename('Résumé.pdf'.normalize('NFD')) === 'Résumé.pdf' // → true
```

وتعمل بهذا الترتيب:

1. تحذف كل محرف تحكم بالاتجاه وكل محرف تحكم من C0 وC1 وكل محرف تنسيق غير مرئي (ويبقى ZWNJ وZWJ)؛
2. تحوّل كل سلسلة من المسافات البيضاء إلى مسافة واحدة؛
3. توحّد الاسم إلى NFC، فيطابق الاسمُ القادم من قرص macOS (بصيغة NFD) الاسمَ نفسه مكتوبًا في Windows؛
4. تستبدل `replacement` بكل سلسلة من فواصل المسارات والمحارف الممنوعة (`<` و`>` و`:` و`"` و`/` و`\` و`|` و`?` و`*`)؛
5. تحذف النقاط والمسافات في بداية الاسم (فلا ملفات مخفية ولا `..`) والنقاط والمسافات في نهايته؛
6. تستخدم `fallback` إذا لم يبقَ شيء؛
7. تقصّ الاسم إلى `maxBytes` من بايتات UTF-8 مع الإبقاء على الامتداد؛
8. تضع `replacement` قبل اسم الجهاز المحجوز في Windows.

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `maxBytes` | `255` | أطول نتيجة ببايتات UTF-8. القيمة `Infinity` تلغي الحد؛ أما الصفر والعدد السالب و`NaN` والقيمة غير العددية فتعود إلى `255`. |
| `replacement` | `'_'` | يُكتب مكان كل سلسلة من المحارف الممنوعة وقبل الاسم المحجوز. وهو نفسه يُنقّى؛ والقيمة `''` تحذف تلك المحارف بدلًا من استبدالها، وعندها يأخذ الاسم المحجوز `_`. |
| `keepArabic` | `true` | القيمة `false` تكتب الأرقام العربية الهندية والفارسية بالشكل `0`–`9` وتستبدل `replacement` بكل سلسلة من محارف الكتابة العربية الأخرى، للأنظمة التي لا تخزّن إلا ASCII. وتبقى أنظمة الكتابة الأخرى في الحالتين. |
| `fallback` | `'file'` | الاسم المستخدم إذا لم يبقَ شيء، ويُنقّى بالطريقة نفسها. |

لا تكون النتيجة فارغة أبدًا، ولا تنتهي بنقطة أو مسافة، وتمريرها إلى `sanitizeFilename` مرة أخرى يعيدها دون تغيير.

## القصّ بالبايتات

يحدّ نظاما ext4 وAPFS طول الاسم بـ255 بايتًا من UTF-8، لا بـ255 محرفًا. فالحرف العربي يشغل بايتين، وعلامة التشكيل بايتين آخرين، والرمز التعبيري أربعة بايتات أو أكثر. تقيس `sanitizeFilename` البايتات ولا تقصّ إلا بين وحدات كاملة: نقطة ترميز مع علاماتها المركّبة ومعدّلات الرموز التعبيرية ووسومها، أو تسلسل رموز تعبيرية موصول بـZWJ، أو علم من محرفَي إشارة إقليمية. يُقصَّر الأساس ويبقى الامتداد.

```ts
import { sanitizeFilename } from 'vue-rtl-kit'

const name = 'مُحَمَّد'.repeat(30) + '.pdf'
sanitizeFilename(name, { maxBytes: 64 }) // → 'مُحَمَّدمُحَمَّدمُحَمَّدمُحَ.pdf'
sanitizeFilename('ب'.repeat(200) + '.docx', { maxBytes: 16 }) // → 'ببببب.docx'
sanitizeFilename('CONSOLE.txt', { maxBytes: 7 }) // → '_CO.txt'
```

لا يترك القصّ نصف حرف ولا علامة تشكيل دون حرفها، ولا ينهي الأساس بنقطة أو مسافة، ولا ينتج اسم جهاز محجوزًا أبدًا. وإذا لم تتسع ولو وحدة واحدة من الأساس بجوار الامتداد، يُحذف الامتداد كاملًا بدلًا من قصّه إلى امتداد مختلف.

## الأسماء المحجوزة في Windows

يرفض Windows هذه الأسماء بأي حالة أحرف، منفردة أو متبوعة بأي امتداد (فالاسمان `NUL.txt` و`NUL.tar.gz` كلاهما `NUL`)، وكذلك مع مسافات قبل أول نقطة (`CON .txt`):

| المجموعة | الأسماء |
| --- | --- |
| الأجهزة | `CON` و`PRN` و`AUX` و`NUL` |
| المنافذ التسلسلية | `COM0`–`COM9` و`COM¹` و`COM²` و`COM³` |
| المنافذ المتوازية | `LPT0`–`LPT9` و`LPT¹` و`LPT²` و`LPT³` |
| مخازن وحدة التحكم | `CONIN$` و`CONOUT$` |

تضع `sanitizeFilename` القيمة `replacement` في بداية الاسم (`_CON.txt`)، فيبقى الاسم معروفًا ولا يعيد أي قصّ لاحق اسم الجهاز.

## عرض الاسم

تعيد `displayFilename(name)` النص الذي يُعرض لاسم الملف في قائمة رفع أو شارة أو رابط تنزيل. تحذف محارف الاتجاه ومحارف التحكم فلا يبقى أي تجاوز، وتغلّف الأساس بعزل FSI ... PDI (`U+2068` / `U+2069`) فيحتفظ النص العربي أو اللاتيني بترتيبه دون أن يجرّ النقطة معه، وتضع الاسم كله داخل عزل LRI ... PDI (`U+2066` / `U+2069`) فيُرتَّب `.ext` من اليسار إلى اليمين بعد الأساس. ويكون الامتداد الحقيقي دائمًا آخر ما يظهر، على الحافة اليمنى، حتى في قائمة RTL.

```ts
import { displayFilename } from 'vue-rtl-kit'

displayFilename('تقرير.pdf') // → '\u2066\u2068تقرير\u2069.pdf\u2069'
displayFilename('README') // → '\u2068README\u2069'
displayFilename('..') // → ''
```

اعرضه نصًا (`{{ display }}`) ولا تستخدم `v-html` أبدًا. وهو ليس بديلًا عن `sanitizeFilename`: فهو يُبقي الشرطات المائلة والنقطتين الرأسيتين كما في الأصل، ويصف فقط شكل الاسم.

## useFileName لحقول اختيار الملفات ومناطق الإفلات

تتابع `useFileName(source, options?)` كائن `File` (أو أي كائن له `name` نصي) أو نصًا أو `null` أو `undefined`، قيمةً أو مرجعًا أو دالة جالبة. وتعيد مراجع محسوبة للقراءة فقط: `name` و`safeName` (ناتج `sanitizeFilename` مع `options`) و`display` (ناتج `displayFilename`) و`risk` (قيمة `spoofRisk`) و`info` (تقرير `inspectFilename` كاملًا). وإذا لم يوجد ملف تكون `safeName` و`display` بالقيمة `''` و`risk` بالقيمة `false`.

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import { useFileName } from 'vue-rtl-kit'

const picked = shallowRef<File | null>(null)
const { safeName, display, risk } = useFileName(picked, { maxBytes: 200 })

function onChange(event: Event) {
  picked.value = (event.target as HTMLInputElement).files?.[0] ?? null
}

function onDrop(event: DragEvent) {
  picked.value = event.dataTransfer?.files[0] ?? null
}

async function upload() {
  if (!picked.value) return
  const body = new FormData()
  body.append('file', picked.value, safeName.value)
  await fetch('/api/upload', { method: 'POST', body })
}
</script>

<template>
  <div dir="rtl" @dragover.prevent @drop.prevent="onDrop">
    <input type="file" @change="onChange">
    <p v-if="display">
      {{ display }}
      <strong v-if="risk">قد يكون امتداد هذا الملف مضلِّلًا</strong>
    </p>
    <button type="button" :disabled="!picked" @click="upload">رفع</button>
  </div>
</template>
```

لا تحمل الدالة التركيبية إلا مراجع محسوبة: لا مراقبين ولا خطافات دورة حياة ولا وصول إلى DOM ولا استخدام للكائن العام `File`، لذا فهي آمنة مع SSR وخارج `setup()`. والاسم الآمن هو ما تمرّره إلى `FormData.append` أو إلى السمة `download`.

## الحدود

- يجب أن يفحص الخادم الملفات المرفوعة أيضًا. فالمتصفح يمكن تجاوزه، والخادم وحده يعرف الأسماء الموجودة والأنواع المقبولة.
- القيمة `spoofRisk` تقدير تقريبي للعرض. لا تفحص محتوى الملف، ولا الامتداد المزدوج مثل `invoice.pdf.exe`، ولا الحروف المتشابهة خارج الامتداد.
- تحدّ `sanitizeFilename` بايتات UTF-8. أما NTFS فيعدّ 255 وحدة UTF-16، وكل اسم لا يتجاوز 255 بايتًا من UTF-8 يتسع لها. وللمسارات الكاملة حدودها الخاصة.
- تُحذف النقاط في بداية الاسم، فيصير `.env` بالشكل `env`. احتفظ بالاسم الأصلي إذا كان تطبيقك يخزّن ملفات تبدأ بنقطة عن قصد.
