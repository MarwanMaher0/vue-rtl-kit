# إدخال الوقت

حقل الوقت الذي لا يقبل إلا `15:30` يرفض معظم ما يكتبه الناس فعلًا. على لوحة المفاتيح العربية تُكتب الثالثة والنصف عصرًا `٣:٣٠ م`: أرقام عربية هندية، و`م` اختصارًا لـ«مساءً». وعلى لوحة أرقام الهاتف تُكتب `330` أو `3.30`. وبالإنجليزية `3:30 p.m.`، وفي النماذج ذات الطابع الحواري `٣ عصرًا`. تقرأ `parseTimeInput` هذه الصيغ كلها، وتكتب `formatTimeOfDay` الوقت كما تعرضه اللغة، وتربط `useTimeInput` الاثنتين بحقل `<input>`.

## قراءة ما يكتبه المستخدم

```ts
import { parseTimeInput } from 'vue-rtl-kit'

parseTimeInput('٣:٣٠ م') // → { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('330') // → { ok: true, hour: 3, minute: 30, second: 0, text24: '03:30' }
parseTimeInput('3.30 p.m.') // → { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('٣ عصرًا') // → { ok: true, hour: 15, minute: 0, second: 0, text24: '15:00' }
parseTimeInput('١٢ ليلًا') // → { ok: true, hour: 0, minute: 0, second: 0, text24: '00:00' }
parseTimeInput('١٠:٦٠') // → { ok: false, reason: 'range' }
```

لا ترمي الدالة استثناءً أبدًا. والفشل يعود بالشكل `{ ok: false, reason }` حيث `reason` إحدى القيم التالية:

| السبب | متى |
| --- | --- |
| `'empty'` | لا شيء سوى المسافات ومحارف التحكم بالاتجاه. |
| `'syntax'` | ليس وقتًا: فاصل وحده (`:`)، أو دقائق ناقصة أو من رقم واحد (`3:` و`3:5`)، أو ثوانٍ دون `allowSeconds`، أو علامة وحدها، أو نص آخر. |
| `'range'` | دقائق أو ثوانٍ فوق 59، أو ساعة فوق 23، أو `24:00` دون `allowEndOfDay`، أو AM/PM مع ساعة فوق 12 (`13 PM`). |
| `'ambiguous'` | مع `hour12: true`: ساعة من 1 إلى 12 دون AM/PM أو كلمة لوقت اليوم أو `defaultMeridiem`. |

قبل القراءة تحذف الدالة محارف التحكم بالاتجاه (فيعمل النص المنسوخ من تسمية منسّقة)، وتقرأ الأرقام العربية الهندية (`٠–٩`) والفارسية (`۰–۹`) أرقامًا ولو اختلطت المجموعات، وتعامل المسافة غير القابلة للكسر وضيّقتها معاملة المسافة. ويُفصل بين الساعات والدقائق بـ`:` أو بالفاصل العشري العربي `٫` (U+066B) أو بـ`.`. والأرقام الثلاثة أو الأربعة دون فاصل صيغة مختصرة لـ`H:mm` أو `HH:mm`: فـ`330` هي `03:30` و`1530` هي `15:30`.

## الصباح والمساء وأوقات اليوم

تحدّد العلامة في آخر النص نصف اليوم، ويمكن أن تلتصق بالوقت (`3pm` و`٣م`) أو تأتي بعد مسافة:

| المكتوب | يُقرأ |
| --- | --- |
| `am` و`a.m.` و`a.m` و`AM` و`ص` | قبل الظهر. و`12 AM` هي `00:00`. |
| `pm` و`p.m.` و`PM` و`م` | بعد الظهر. و`12 PM` هي `12:00`. |
| `morning` و`صباحًا` و`الصبح` و`فجرًا` | قبل الظهر. |
| `noon` و`ظهرًا` | `12` هي الظهر، و`1`–`9` بعد الظهر، و`10` و`11` قبله. |
| `afternoon` و`عصرًا` و`بعد الظهر` و`evening` و`مساءً` | بعد الظهر. |
| `night` و`midnight` و`ليلًا` و`بالليل` | `12` و`1`–`5` في أول الصباح، و`6`–`11` في المساء. |

لا أثر للتشكيل والتطويل: `مساءً` و`مساءاً` و`مسـاء` كلمة واحدة. والعلامة مع ساعة فوق 12 تناقض، فتعيد `'range'`.

```ts
import { parseTimeInput } from 'vue-rtl-kit'

parseTimeInput('12 a.m.') // → { ok: true, hour: 0, minute: 0, second: 0, text24: '00:00' }
parseTimeInput('١ ظهرًا') // → { ok: true, hour: 13, minute: 0, second: 0, text24: '13:00' }
parseTimeInput('٣ ليلًا') // → { ok: true, hour: 3, minute: 0, second: 0, text24: '03:00' }
parseTimeInput('13 PM') // → { ok: false, reason: 'range' }
```

## حقول نظام 12 ساعة

الوقت الخالي من العلامة يُقرأ افتراضيًا بنظام 24 ساعة، فـ`3:30` هي `03:30`. أما في حقل يستخدم نظام 12 ساعة فقد تعني `3:30` أيّ نصفي اليوم. مرّر `hour12: true` لتعيد الدالة `'ambiguous'`، أو حدّد `defaultMeridiem` في الحقول التي يكون فيها أحد النصفين هو الجواب البديهي، مثل ساعات الدوام. والساعة 0 والساعات 13–23 لا لبس فيها، فلا تتأثر بـ`hour12`.

```ts
import { parseTimeInput } from 'vue-rtl-kit'

parseTimeInput('3:30', { hour12: true }) // → { ok: false, reason: 'ambiguous' }
parseTimeInput('3:30', { hour12: true, defaultMeridiem: 'pm' }) // → { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('15:30', { hour12: true }) // → { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('24:00', { allowEndOfDay: true }) // → { ok: true, hour: 24, minute: 0, second: 0, text24: '24:00' }
parseTimeInput('153045', { allowSeconds: true }) // → { ok: true, hour: 15, minute: 30, second: 45, text24: '15:30:45' }
```

يقبل `allowSeconds` الصيغة `15:30:45` والمختصرة `153045`، ويقبل `allowEndOfDay` الوقت `24:00` نهايةً لليوم، لمواعيد الإغلاق والفترات.

## كتابة الوقت مرة أخرى

تنسّق `formatTimeOfDay` عبر `Intl.DateTimeFormat` بتوقيت UTC، فلا تُزيح المنطقة الزمنية للجهاز الوقت أبدًا. ويأتي نظام الساعات من اللغة: العربية المصرية والسعودية بنظام 12 ساعة مع `ص` و`م`، والعربية المغربية بنظام 24 ساعة. ومثل [`pageLabel`](/ar/guide/pagination) تأخذ اللغات العربية الأرقام العربية الهندية ما لم يطلب الوسم غيرها عبر `-u-nu-`. ويُحاط الناتج بـFSI … PDI ليحافظ على ترتيبه داخل الجملة؛ مرّر `isolate: false` لقيمة حقل الإدخال.

```ts
import { formatTimeOfDay } from 'vue-rtl-kit'

formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: false }) // → '٣:٣٠ م'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-MA', isolate: false }) // → '١٥:٣٠'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-MA-u-nu-latn', isolate: false }) // → '15:30'
formatTimeOfDay({ hour: 0, minute: 5 }, { locale: 'ar-MA', hour12: true, isolate: false }) // → '١٢:٠٥ ص'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-EG' }) // → '\u2068٣:٣٠ م\u2069'
```

يفرض `hour12` نظام 12 ساعة أو 24 ساعة. ولا تظهر الثواني إلا عند تمرير `time.second`، ويُكتب `{ hour: 24, minute: 0 }` بالشكل `24:00` بنظام 24 ساعة. والوقت غير الصالح يعيد `''`. وكل ما تكتبه `formatTimeOfDay` تقرؤه `parseTimeInput` من جديد: كل دقيقة في اليوم تعود كما هي في `ar` و`ar-MA` و`en`.

## التنقّل بلوحة المفاتيح

تنقل `stepTime` الوقت على شبكة تبدأ من منتصف الليل، وتنتقل الدقائق الزائدة إلى الساعة. والوقت الواقع خارج الشبكة يلتقط أولًا أقرب نقطة في اتجاه الحركة، كما يفعل حقل الوقت الأصلي في المتصفح مع `step`. ويلتفّ الوقت افتراضيًا حول منتصف الليل، ومع `wrap: false` يتوقف عند أول نقطة في اليوم أو آخرها. وتحافظ الوحدة `'hour'` على الدقائق.

```ts
import { stepTime } from 'vue-rtl-kit'

stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: 1, step: 15 }) // → { hour: 10, minute: 15, second: 0 }
stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: -1, step: 15 }) // → { hour: 10, minute: 0, second: 0 }
stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15 }) // → { hour: 0, minute: 0, second: 0 }
stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15, wrap: false }) // → { hour: 23, minute: 45, second: 0 }
stepTime({ hour: 23, minute: 30 }, { unit: 'hour', delta: 1 }) // → { hour: 0, minute: 30, second: 0 }
```

## حقل وقت في Vue

تأخذ `useTimeInput` مرجع نص الحقل. ولا تغيّر النص أثناء الكتابة؛ وعند `blur` يُعاد كتابة الوقت الصحيح بتنسيق اللغة دون محارف العزل (فتصبح `٣٣٠` هي `٣:٣٠ ص`) ويُمرَّر إلى `onCommit`. ويغيّر السهمان للأعلى وللأسفل الوقت `step` دقيقة، وPageUp وPageDown ساعة كاملة، ويلتفّان حول منتصف الليل.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTimeInput } from 'vue-rtl-kit'

const text = ref('')
const startsAt = ref<string | null>(null)
const { inputAttrs, onBlur, onKeydown, announcement, error } = useTimeInput(text, {
  locale: 'ar-EG',
  step: 15,
  onCommit: (time) => { startsAt.value = time?.text24 ?? null },
})
</script>

<template>
  <label for="starts-at">وقت الموعد</label>
  <input id="starts-at" v-model="text" v-bind="inputAttrs" autocomplete="off" @blur="onBlur" @keydown="onKeydown">
  <p v-if="error && error !== 'empty'" role="alert">{{ announcement }}</p>
  <span class="sr-only" aria-live="polite">{{ announcement }}</span>
</template>
```

أرسل `startsAt` (`'15:30'`) إلى الخادم، لا النص المعروض. وتعيد الدالة التركيبية:

| القيمة | الوصف |
| --- | --- |
| `value` | الوقت المقروء `{ hour, minute, second, text24 }`، أو `null`. |
| `isValid` | `true` إذا كان النص وقتًا. |
| `error` | سبب كون النص ليس وقتًا، بما فيه `'empty'`، أو `null`. |
| `inputAttrs` | `dir="auto"` لتُقرأ `٣:٣٠ م` و`3:30 PM` كلٌّ باتجاهها، و`aria-invalid` الذي يساوي `'true'` فقط للنص غير الفارغ الذي ليس وقتًا. |
| `announcement` | نص لمنطقة `aria-live`: الوقت الجديد بعد كل خطوة بالمفاتيح، أو المشكلة بعد `blur` على نص غير صالح، وبالعربية للغات العربية. |
| `onBlur` و`onKeydown` | معالجا أحداث الحقل. والحقل الفارغ يعتمد `null` عند `blur`، والنص غير الصالح يبقى كما كُتب. |

إذا لم تمرّر `locale` تستخدم الدالة لغة أقرب `<RtlProvider>` أو `createRtl()` ثم الإنجليزية، مثل `usePagination`. وتُتجاهل المفاتيح أثناء التركيب بمحرر IME، ومع الضغط على Alt أو Ctrl أو Meta أو Shift، وللأحداث التي منعها معالج آخر، وما دام النص ليس وقتًا، فيتحرك المؤشر كالمعتاد. ولا تحمل الدالة إلا مراجع ولا تلمس DOM، فتعمل على الخادم.

راجع [واجهة إدخال الوقت](/ar/api#time-input) لأنواع الخيارات والقيم المعادة كاملة.
