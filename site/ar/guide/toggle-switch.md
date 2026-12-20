# مفاتيح التبديل في واجهات RTL

يستقرّ مقبض مفتاح التبديل عند بداية السطر وينزلق نحو نهاية السطر عند التفعيل. لذلك يجلس المقبض المفعّل على اليمين في الصفحة الإنجليزية وعلى اليسار في الصفحة العربية. يضع `ToggleSwitch` مقبضه بحسب الاتجاه المعطى، فيبقى `v-model` نفسه صحيحًا في التخطيطين، بما في ذلك عند تغيّر الاتجاه أثناء التشغيل.

## إضافة مفتاح تبديل

استورد `ToggleSwitch` محليًا واربط قيمة منطقية بـ`v-model`. التسمية هي الاسم الميسّر لزر `role="switch"`؛ أبقِ أي تسمية ظاهرة خارج المكوّن وأعطها النص نفسه.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ToggleSwitch } from 'vue-rtl-kit'

const darkMode = ref(false)
</script>

<template>
  <ToggleSwitch v-model="darkMode" label="الوضع الليلي" dir="rtl" :travel="24" />
</template>
```

الخصائص هي:

| الخاصية | القيمة الافتراضية | المعنى |
| --- | --- | --- |
| `modelValue` | `false` عند غيابها | هل المفتاح مفعّل. احذفها ليدير المكوّن حالته الداخلية مع إطلاق `update:modelValue` رغم ذلك. |
| `dir` | أقرب نطاق، ثم `'ltr'` | الاتجاه الذي يحدّد جهة انتقال المقبض. |
| `disabled` | `false` | تعطيل النقر والسحب ولوحة المفاتيح، ووسم المفتاح بأنه غير متاح. |
| `label` | — | الاسم الميسّر، يُعرض في `aria-label`؛ يُحذف عند غيابه. |
| `travel` | `20` | المسافة بالبكسل التي يقطعها المقبض بين الإيقاف والتفعيل. تعود القيم السالبة وغير المنتهية إلى `20`، وتبقي القيمة صفر المقبض في مكانه. |

لا يأتي المكوّن بورقة أنماط. يعرض `<button type="button" role="switch" class="rtl-switch">` بتنسيق أساسي وألوان مضمّنة، وبداخله عنصر `<span class="rtl-switch-thumb" aria-hidden="true">`. أعد تنسيق هذين الصنفين كما تشاء؛ يبقى تحويل المقبض مضمّنًا ليتابع الاتجاه. وللجذر والمقبض حدّ شفاف بعرض بكسل واحد، فيحتفظ كلاهما بحافة ظاهرة في وضع الألوان القسرية (التباين العالي في Windows) دون أي CSS. ويضبط الجذر أيضًا `touch-action: pan-y`، فيحرّك السحب الأفقي باللمس المقبض بينما يبقى التمرير الرأسي للصفحة. ولتنسيق وضع الألوان القسرية بنفسك، تجاوز الألوان المضمّنة بـ`!important`:

```css
@media (forced-colors: active) {
  .rtl-switch { border-color: ButtonText !important; background: ButtonFace !important; }
  .rtl-switch-thumb { border-color: ButtonText !important; background: ButtonText !important; }
  .rtl-switch[aria-checked='true'] { border-color: Highlight !important; }
  .rtl-switch[aria-checked='true'] .rtl-switch-thumb { border-color: Highlight !important; background: Highlight !important; }
}
```


## الاتجاه وحركة المقبض

يوضع المقبض عند `inset-inline-start: 0`، وهي الحافة اليسرى في LTR والحافة اليمنى في RTL. في حالة الإيقاف تكون إزاحته دائمًا `0`. وعند التفعيل يكون التحويل `+travel` في LTR و`-travel` في RTL، فيصل المقبض المفعّل إلى الحافة اليسرى الفعلية في تخطيط RTL.

دون `dir`، يستخدم المفتاح اتجاه أقرب `<RtlProvider>` أو مخزن `createRtl()`، ثم `'ltr'`. لا يقرأ السمة `dir` من الصفحة، فمرّر `dir` بنفسك إذا استخدمت المكوّن دون أيٍّ منهما.

## لوحة المفاتيح والسحب والتعطيل

- **المسافة** (`' '` و`'Space'` و`'Spacebar'`) و**Enter** تبدّلان المفتاح.
- يشير **ArrowRight** و**ArrowLeft** إلى طرفيه: السهم المتجه نحو نهاية السطر يفعّل المفتاح والسهم المقابل يوقفه. في LTR يفعّل اليمين ويوقف اليسار، وفي RTL يفعّل اليسار ويوقف اليمين.
- **الضغط والسحب بالمؤشر** يتبع المقبض نحو أيٍّ من الطرفين. الإفلات بعد قطع نصف المسافة نحو طرف يختار ذلك الطرف، والسحب الأقصر يعيده إلى حالته الأولى، والنقر دون حركة يبدّل الحالة. إلغاء ضغطة المؤشر أو إزالة النطاق يعيد المقبض دون تغيير النموذج.
- المفاتيح **المعطّلة** تحمل `aria-disabled="true"` وتخرج من ترتيب Tab وتتجاهل كل تفاعل. تُتجاهل المفاتيح المعدّلة بالضغطات المرافقة وتركيب IME والأحداث الملغاة مسبقًا.

المقبض موسوم بـ`aria-hidden` وتُعرض حالة التبديل عبر `aria-checked="true"` أو `"false"`. لا يقرأ المكوّن DOM ولا يكتب فيه على الخادم.

## عرض وسومك الخاصة

تعطيك `useSwitch` السلوك نفسه لعنصرك الخاص. اربط `rootProps` بجذر المفتاح والنمط من `thumbStyle` بالمقبض.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useSwitch } from 'vue-rtl-kit'

const notifications = ref(true)
const { rootProps, thumbStyle } = useSwitch({
  modelValue: notifications,
  label: 'الإشعارات',
  travel: 24,
})
</script>

<template>
  <button v-bind="rootProps" type="button" class="switch">
    <span :style="thumbStyle" class="thumb" />
  </button>
</template>
```

تتوقّع `useSwitch({ modelValue, dir?, travel?, disabled?, label?, readOnly? })` مرجعًا منطقيًا قابلًا للكتابة في `modelValue`؛ وتقبل بقية الخيارات قيمة أو مرجعًا أو دالة جالبة. يأتي `dir` افتراضيًا من أقرب نطاق اتجاه، ثم `'ltr'`. وتُعيد:

| العضو | النوع | الوصف |
| --- | --- | --- |
| `checked` | `ComputedRef<boolean>` | الحالة الحالية متتبّعةً للنموذج. |
| `toggle()` | `() => boolean` | تقلب المفتاح ما لم يكن معطّلًا أو للقراءة فقط، وتعيد الحالة الناتجة. |
| `thumbStyle` | `ComputedRef<CSSProperties>` | `{ transform: 'translateX(offsetpx)' }` بوحدات البكسل الفعلية الموقّعة، بما في ذلك المعاينة أثناء السحب. |
| `rootProps` | `ComputedRef<SwitchRootProps>` | `role="switch"` و`aria-checked` و`aria-label`/`aria-disabled`/`aria-readonly` عند الحاجة و`dir` و`tabindex` (`-1` أثناء التعطيل فقط، فيبقى مفتاح القراءة فقط قابلًا للتركيز) و`disabled` ونمط `touch-action: pan-y` ومستمعات لوحة المفاتيح والمؤشر والنقر. يبدّل مستمع النقر الحالة عند نقر `<label for>` ويتجاوز فقط النقرة التي تلي ضغطة مؤشر عالجها المفتاح. |
| `onKeydown` و`onPointerdown` و`onClick` | معالجتا أحداث | المستمعان نفسهما المضمّنان في `rootProps`، للربط اليدوي. |

تعمل الدالة التركيبية داخل مكوّن أو نطاق تأثيرات أو منفردة. تُربط المستمعات عبر الخصائص المعادة فتُزال عند إلغاء التركيب، ويُلغى السحب النشط عند إزالة النطاق. لا تقرأ DOM قبل وصول حدث مؤشر، وهي آمنة مع SSR.

## استخدام القواعد خارج Vue

قواعد الإزاحة والإفلات ولوحة المفاتيح وARIA دوال عادية لا تعتمد على Vue ولا على DOM.

```ts
import { switchAria, switchDragEnd, switchKeyboard, switchThumbOffset } from 'vue-rtl-kit'

switchThumbOffset(false, 'rtl', { travel: 24 }) // → 0
switchThumbOffset(true, 'rtl', { travel: 24 }) // → -24
switchThumbOffset(true, 'ltr', { travel: 24 }) // → 24

switchDragEnd({ startX: 100, currentX: 80, dir: 'rtl', travel: 20, checked: false }) // → true
switchDragEnd({ startX: 100, currentX: 110, dir: 'rtl', travel: 20, checked: true }) // → false
switchDragEnd({ startX: 100, currentX: 105, dir: 'ltr', travel: 20, checked: true }) // → true

switchKeyboard(' ', { checked: false, dir: 'ltr' }) // → true
switchKeyboard('ArrowLeft', { checked: false, dir: 'rtl' }) // → true
switchKeyboard('ArrowRight', { checked: false, dir: 'rtl' }) // → false
switchKeyboard('Escape', { checked: false, dir: 'ltr' }) // → null

switchAria(true, { label: 'Dark mode' })
// → { role: 'switch', 'aria-checked': 'true', 'aria-label': 'Dark mode' }
```
