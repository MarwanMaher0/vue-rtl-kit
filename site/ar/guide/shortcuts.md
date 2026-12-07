# اختصارات لوحة المفاتيح

استخدم تعريفًا واحدًا للاختصار لالتقاط ضغطات المفاتيح وعرض التلميح بجانب الإجراء. يعني `Mod` مفتاح Command على macOS وiOS، ومفتاح Ctrl على Windows وLinux. تطابق اختصارات الحروف المفتاح الفعلي إذا أرسل المتصفّح رمزه، لذلك يظلّ `Mod+K` يعمل بعد التبديل إلى تخطيط لوحة مفاتيح عربي.

## ربط الاختصار وعرض التلميح

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ShortcutHint, useShortcut } from 'vue-rtl-kit'

const shortcut = 'mod+enter'
const previewOpen = ref(false)

function togglePreview() {
  previewOpen.value = !previewOpen.value
}

useShortcut(shortcut, togglePreview, { preventDefault: true })
</script>

<template>
  <button type="button" :aria-expanded="previewOpen" @click="togglePreview">
    تبديل المعاينة <ShortcutHint :shortcut="shortcut" locale="ar" />
  </button>
  <p v-if="previewOpen">محتوى المعاينة</p>
</template>
```

يعرض `ShortcutHint` الاختصار فقط، بينما تتولّى `useShortcut` معالجة ضغطات المفاتيح. أبقِ زرًا قابلًا للنقر حتى لا يضطر المستخدم إلى معرفة الاختصار أو استعماله. تستمع الدالة التركيبية إلى حدث `keydown` بعد التركيب وتزيل المستمع عند إلغاء تركيب المكوّن. وتتجاهل أحداث تركيب النص عبر محرّر أسلوب الإدخال (IME)، كما تتجاهل افتراضيًا ضغطات المفاتيح داخل حقول الإدخال والنص والاختيار والمحتوى القابل للتحرير.

## حصر الاستماع بعنصر معيّن

احذف `target` للاستماع على `window`، أو مرّر هدفًا من نوع `EventTarget`، مثل مرجع عنصر في القالب. إذا كانت قيمة المرجع أو الدالة الجالبة `null` أو `undefined`، تنتظر الدالة ظهور الهدف بدل الاستماع على `window`. ويمكن أيضًا تمرير الاختصار و`enabled` على هيئة مراجع أو دوال جالبة. مثلًا، يمكن لمحرّر الرسائل تفعيل اختصار الإرسال داخل حقوله القابلة للتحرير:

```ts
const composer = ref<HTMLElement | null>(null) // اربطه بسمة ref="composer"

useShortcut('mod+enter', sendMessage, {
  target: composer,
  enabled: () => canSend.value,
  ignoreInputs: false,
  preventDefault: true,
})
```

القيمة الافتراضية لـ`preventDefault` هي `false`. اضبطها على `true` فقط إذا كان معالج الاختصار سيحلّ محل إجراء المتصفّح الافتراضي عند المطابقة. قد يحتفظ المتصفّح أو نظام التشغيل ببعض الاختصارات فلا تصل أحداثها إلى الصفحة. احصر الاختصارات المكوّنة من محرف واحد بلا مفتاح تعديل، مثل `?`، في عنصر واجهة عليه التركيز، أو أتح للمستخدم تعطيلها أو إعادة تعيينها حتى لا يُفعّلها الإدخال الصوتي عن غير قصد.

## التحليل والمطابقة خارج Vue

لا تفرّق صيغة الاختصار بين الحروف اللاتينية الكبيرة والصغيرة، وتصف ضغطة واحدة لا سلسلة من الضغطات. افصل بين مفاتيح التعديل (`Mod` و`Ctrl` و`Alt` و`Shift` و`Meta`) بعلامة `+`، وضع المفتاح الرئيسي أخيرًا. يمكن أن يكون المفتاح حرفًا أو رقمًا أو رمز ترقيم أو اسمًا مثل `ArrowLeft` و`Enter` و`Esc` (أو `Escape`) و`Tab` و`Space` و`Backspace` و`Delete` و`Home` و`End` و`PageUp` و`PageDown` و`Insert`، أو أحد مفاتيح الوظائف من `F1` إلى `F24`. لكتابة مفتاح الجمع نفسه، استخدم `plus` أو `+`، ومع Ctrl استخدم `Ctrl+plus` أو `Ctrl++`.

```ts
import { matchShortcut, parseShortcut } from 'vue-rtl-kit'

const shortcut = parseShortcut('Ctrl+Shift+K')
// { key: 'k', mod: false, ctrl: true, alt: false, shift: true, meta: false }

function onKeydown(event: KeyboardEvent) {
  if (matchShortcut(event, shortcut)) openPreview()
}
```

تقبل `parseShortcut` الاسم `Control` بديلًا لـ`Ctrl`. ترمي الدالة خطأً من نوع `SyntaxError` إذا كانت الصيغة غير صالحة، مثل `Ctrl` بلا مفتاح رئيسي، أو `Ctrl+K+M` بمفتاحين رئيسيين، أو `Control+Ctrl+K` وفيه مفتاح تعديل مكرّر. وتقبل أيضًا `Return` لـ`Enter`، و`Spacebar` لـ`Space`، و`Del` لـ`Delete`، و`Left` و`Right` و`Up` و`Down` للأسهم المقابلة. يمكنك تحليل الاختصار مرة واحدة وإعادة استخدام الناتج، أو تمرير النص الأصلي إلى `matchShortcut` مباشرةً.

- للحروف والأرقام، تُعطى الأولوية لـ`KeyboardEvent.code` (من `KeyA` إلى `KeyZ` ومن `Digit0` إلى `Digit9`). تُستخدم `event.key` إذا غاب الرمز أو تعذّر تحديده. مثلًا، يظل الرمز `KeyK` مطابقًا لـ`K` حتى إذا كانت `event.key` تُرجع `ن` في التخطيط العربي.
- بعد تحديد معنى `Mod` (وهو Ctrl عند غياب المتصفّح)، يجب أن تطابق حالة مفاتيح `Ctrl` و`Alt` و`Meta` التعريف تمامًا. وينطبق ذلك على `Shift` أيضًا مع الحروف والأرقام والمفاتيح المسمّاة.
- تُطابق علامات الترقيم حرف `event.key` نفسه. يقبل `Ctrl+plus` الضغط على Shift إذا احتاج تخطيط لوحة المفاتيح إليه لكتابة `+`، بينما يشترط `Ctrl+Shift+plus` الضغط عليه صراحةً.

## التسميات العربية والأسهم في RTL والعرض على الخادم

تُعيد `formatShortcut` نصًا للعرض دون الاعتماد على Vue. وتكتشف منصّة المتصفّح ما لم تمرّر `'mac'` أو `'ios'` أو `'windows'` أو `'linux'` (تستخدم Windows عند غياب المتصفّح). اللغة الافتراضية هي الإنجليزية. إذا لم تمرّر `dir`، تستنتج الدالة اتجاه الكتابة من اللغة؛ فالعربية والفارسية والعبرية والأردية، مثلًا، تُكتب من اليمين إلى اليسار. وعند غياب اللغة تستخدم الاتجاه من اليسار إلى اليمين. تتقدّم قيمة `dir` الصريحة دائمًا على الاتجاه المستنتج.

```ts
import { formatShortcut } from 'vue-rtl-kit'

formatShortcut('mod+alt+shift+k', { platform: 'mac' }) // '⌥⇧⌘K'
formatShortcut('mod+k', { platform: 'windows' }) // 'Ctrl+K'
formatShortcut('mod+enter', { locale: 'ar', platform: 'windows' }) // 'تحكم+إدخال'
formatShortcut('mod+enter', { locale: 'ar', platform: 'mac' }) // '⌘إدخال'
formatShortcut('Control+Esc', { platform: 'windows' }) // 'Ctrl+Esc'
formatShortcut('alt+backspace', { locale: 'ar', platform: 'windows' }) // 'Alt+مفتاح مسافة للخلف'
formatShortcut('alt+left', { locale: 'ar', platform: 'windows' }) // 'Alt+→'
formatShortcut('alt+left', { locale: 'ar', platform: 'windows', dir: 'ltr' }) // 'Alt+←'
```

تستند تسميات المفاتيح في `ar` و`ar-*` إلى [اختصارات لوحة مفاتيح Mac من Apple](https://support.apple.com/ar-sa/102650) و[اختصارات لوحة المفاتيح في Windows من Microsoft](https://support.microsoft.com/ar-sa/windows/keyboard-shortcuts-in-windows-dcc61a57-8ff0-cffe-9796-cb9706c75eec#textediting)، وتُختصر بعض التسميات (مثل «إدخال» لمفتاح `Enter`). يُسمّى `Backspace` «مفتاح مسافة للخلف» كما في مرجع Microsoft، ويُسمّى `Delete` «حذف للأمام» كما في مرجع Apple للتمييز بينهما. يبقى `Alt` و`Shift` و`Esc` بالحروف اللاتينية كما في المرجعين. يعرض التلميح `Esc` لكن اسمه الميسّر هو `Escape`. وتتبع التسمية العامة `Meta` [مرجع قيم أحداث لوحة المفاتيح في MDN](https://developer.mozilla.org/en-US/docs/Web/API/UI_Events/Keyboard_event_key_values#modifier_keys). وتبقى تسميات الحروف والأرقام لاتينية.

إذا كان الاتجاه من اليمين إلى اليسار، سواء استُنتج أو حُدّد صراحةً، ينعكس **عرض** السهمين `ArrowLeft` و`ArrowRight` فقط. تظلّ `matchShortcut(event, 'alt+ArrowLeft')` تطابق حدث `ArrowLeft`. وإذا كان المطلوب عرض السهم الفعلي الذي ينبغي ضغطه، فاضبط `dir="ltr"` في `ShortcutHint` أو مرّر `{ dir: 'ltr' }` إلى `formatShortcut`.

يأخذ `ShortcutHint` اللغة `locale` والاتجاه `dir` من أقرب نطاق في المكتبة (الإنجليزية ومن اليسار إلى اليمين عند غيابه). يمكن تمرير أيٍّ منهما صراحةً لتجاوز قيمة النطاق. يعرض المكوّن المفاتيح بعناصر `<kbd>` داخل `<bdi dir="ltr" role="group">` مع تسمية مقروءة في `aria-label`. يُعيد المنسّق نصًا عاديًا؛ استخدم `ShortcutHint` عند العرض داخل واجهة RTL لعزل ترتيب المفاتيح عن النص المحيط. عند إغفال `platform`، يعرض المكوّن تسمية بأسلوب Windows على الخادم وعند ترطيب الصفحة، ثم يحدّثها وفق منصّة المتصفّح بعد التركيب. مرّر `platform` صراحةً إذا أردت تثبيت تسمية المنصّة على الخادم والعميل. تؤثر هذه الخاصية في العرض فقط، ولا تغيّر طريقة تفسير `Mod` في `useShortcut`.

راجع [مرجع اختصارات لوحة المفاتيح](/ar/api#keyboard-shortcuts) للتواقيع والأنواع والقيم الافتراضية.
