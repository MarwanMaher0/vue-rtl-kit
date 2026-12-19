# الإشعارات المنبثقة في واجهات RTL

الإشعار الموضوع في `bottom-end` مكانه الزاوية السفلية اليمنى في صفحة إنجليزية، والزاوية السفلية اليسرى في صفحة عربية. ينبغي أن ينزلق من تلك الحافة، وأن يُغلق بسحبه نحوها. يحدّد `ToastRegion` موضعه بالخصائص المنطقية ويستنتج الجهة الفعلية من الاتجاه، فتصحّ الوسوم نفسها في الحالتين.

## إضافة منطقة الإشعارات

استورد `ToastRegion` واحتفظ بمرجع قالب إليه. المنطقة هي العنصر الظاهر في الصفحة، و`push` هي طريقة إضافة الإشعارات إليها.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ToastRegion } from 'vue-rtl-kit'

const region = ref<InstanceType<typeof ToastRegion> | null>(null)

function save() {
  region.value?.push({ text: 'تم حفظ التغييرات', kind: 'success' })
}
</script>

<template>
  <button type="button" @click="save">حفظ</button>

  <ToastRegion ref="region" position="bottom-end" class="toasts">
    <template #toast="{ toast, dismiss }">
      <span dir="auto">{{ toast.text }}</span>
      <span v-if="toast.count > 1">×{{ toast.count }}</span>
      <button type="button" aria-label="إغلاق" @click="dismiss">×</button>
    </template>
  </ToastRegion>
</template>

<style>
.toasts {
  z-index: 50;
  gap: 0.5rem;
  padding: 1rem;
}

.rtl-toast {
  display: flex;
  gap: 0.75rem;
  max-inline-size: 22rem;
  padding: 0.75rem 1rem;
  background: Canvas;
  border-inline-start: 0.25rem solid;
  transition: transform 150ms ease-out;
}

.rtl-toast[data-kind='error'] {
  border-color: crimson;
}
</style>
```

تقبل `push` نصًا أو كائنًا وتعيد معرّف الإشعار:

| الحقل | القيمة الافتراضية | المعنى |
| --- | --- | --- |
| `text` | مطلوب | نص الرسالة. يُعرض نصًا دائمًا، لا HTML. |
| `kind` | `'info'` | `'info'` أو `'success'` أو `'warning'` أو `'error'`. يحدّد الدور والسمة `data-kind`. |
| `duration` | تُحسب من النص | مدة الظهور بالمللي ثانية. |
| `sticky` | `false` | يبقى حتى يُغلق، ولا تزيحه الإشعارات الأحدث. |
| `id` | `toast-1` ثم `toast-2` وهكذا | أضف المعرّف نفسه مرة أخرى لاستبدال الإشعار في مكانه، مثل تحويل «جارٍ الرفع» إلى «تم الرفع». لا تستخدم الصيغة `toast-N` لمعرّفاتك. |
| `data` | `undefined` | أي بيانات يحتاج إليها المنفذ، مثل عنوان أو دالة تراجع. |

لا يأتي المكوّن بورقة أنماط. يعرض عنصر `div.rtl-toast-region` وبداخله عنصر `div.rtl-toast` لكل إشعار، ولا يضبط من الأنماط إلا ما يحدّد موضع المنطقة. الألوان والمسافات والعرض وترتيب الطبقات متروكة لك: أعطِ المنطقة قيمة `z-index` أعلى من صفحتك، وحشوة تمنع الإشعارات من ملامسة حافة الشاشة.

دون المنفذ `toast` يعرض كل إشعار نصّه، متبوعًا بـ`×2` إذا أُضيفت الرسالة نفسها مرتين. لا يتضمن هذا العرض الافتراضي زر إغلاق، فاستخدم المنفذ إذا أردت زرًّا. يملأ المنفذ محتوى الإشعار، ويبقى العنصر الحاوي بدوره ومعالجته للوحة المفاتيح والمؤشر.

## موضع المنطقة

تسمّي `position` الزاوية تسمية منطقية. تحمل المنطقة الاتجاه في السمة `dir` على عنصرها، فيحدّد المتصفّح جهة `end` ويرث محتوى الإشعارات الاتجاه.

| `position` | في LTR | في RTL |
| --- | --- | --- |
| `top-start` | أعلى اليسار | أعلى اليمين |
| `top-end` (الافتراضي) | أعلى اليمين | أعلى اليسار |
| `top-center` | أعلى الوسط | أعلى الوسط |
| `bottom-start` | أسفل اليسار | أسفل اليمين |
| `bottom-end` | أسفل اليمين | أسفل اليسار |
| `bottom-center` | أسفل الوسط | أسفل الوسط |

إذا لم تمرّر `dir`، تستخدم المنطقة اتجاه أقرب `<RtlProvider>` أو مخزن `createRtl()`، ثم `'ltr'`. لا تقرأ المنطقة السمة `dir` من الصفحة، فمرّر `dir` بنفسك إذا استخدمت المكوّن دون أيٍّ منهما.

إذا تغيّر الاتجاه والإشعارات ظاهرة، تنتقل المنطقة إلى الجهة الأخرى وتنتقل الإشعارات معها دون إعادة حركة الدخول. تدخل الإشعارات المضافة بعد ذلك من الحافة الجديدة، ويُحكم على السحب بالاتجاه الساري لحظة رفع المؤشر.

## التوقيت والإيقاف المؤقت والإغلاق

- **المدة** تُحسب من طول الرسالة: ٣ ثوانٍ مع ٢٥٠ مللي ثانية لكل كلمة، وبحدّ أقصى ١٠ ثوانٍ. مرّر `duration` لتحديدها بنفسك.
- **التحويم والتركيز** يوقفان الإشعار مؤقتًا. يكمل بما تبقّى من وقته بعد ابتعاد المؤشر والتركيز معًا.
- **إخفاء التبويب** يوقف كل الإشعارات، فلا ينتهي إشعار دون أن يراه أحد. تفعل `pauseAll()` و`resumeAll()` الشيء نفسه عند الطلب، كما في أثناء فتح نافذة حوار.
- **Escape** يغلق الإشعار الذي عليه التركيز. كل إشعار محطة في ترتيب Tab.
- **السحب** مسافة ٦٠ بكسل نحو حافة الإشعار يغلقه: إلى اليمين لإشعار على اليمين، وإلى اليسار لإشعار على اليسار، وفي أي من الجهتين لإشعار في الوسط. السحب الأقصر يعيد الإشعار إلى مكانه، ويحرّك انتقال `transform` في الأنماط أعلاه هذه العودة. يبقى التمرير العمودي فوق الإشعار ممكنًا على شاشات اللمس.
- **الحدّ الأقصى** ثلاثة إشعارات. الرابع يزيل أقدم إشعار غير ثابت.
- **الرسالة المكرّرة** بالنوع والنص نفسيهما لا تتراكم. يزيد `count` في الإشعار الظاهر ويبدأ مؤقّته من جديد.

تنزلق الإشعارات الجديدة خلال ٢٠٠ مللي ثانية من الحافة التي تقع عندها المنطقة، وتنزلق إشعارات الوسط من الأعلى أو الأسفل. مع `prefers-reduced-motion: reduce` تظهر في مكانها.

تُعلن إشعارات المعلومات والنجاح بهدوء بالدور `role="status"`. تستخدم التحذيرات والأخطاء الدور `role="alert"` الذي يقاطع القراءة، فاقصره على الرسائل التي تستحق ذلك. المنطقة نفسها معلَم باسم `الإشعارات` في لغة عربية أو `Notifications` في غيرها، وتغيّره الخاصية `label`.

## عرض وسومك الخاصة

تعطيك `useToasts` الحالة نفسها دون المكوّن. اربط `regionProps` بالحاوي و`itemProps(id)` بكل إشعار.

```vue
<script setup lang="ts">
import { useToasts } from 'vue-rtl-kit'

const { toasts, push, dismiss, regionProps, itemProps } = useToasts({
  position: 'top-center',
  limit: 4,
})
</script>

<template>
  <button type="button" @click="push({ text: 'تعذّر الاتصال بالخادم', kind: 'error' })">
    إعادة المحاولة
  </button>

  <div v-bind="regionProps" class="toasts">
    <div v-for="toast in toasts" :key="toast.id" v-bind="itemProps(toast.id)" class="toast">
      <span dir="auto">{{ toast.text }}</span>
      <button type="button" aria-label="إغلاق" @click="dismiss(toast.id)">×</button>
    </div>
  </div>
</template>
```

تحمل `itemProps` الدور ومحطة Tab ومعالجات الإيقاف المؤقت وEscape والسحب، ومعها قيمة `transform` التي تحرّك الإشعار تحت المؤشر. الضغط الذي يبدأ على رابط أو زر أو حقل داخل الإشعار يُترك لذلك العنصر. لا تحرّك الدالة دخول الإشعار؛ تخبرك `placement.value.enter` بالجهة التي يبدأ منها إذا أضفت حركتك.

لكل استدعاء لـ`useToasts` قائمة انتظار خاصة به. استدعِها مرة واحدة في المكوّن الذي يعرض المنطقة، ومرّر `push` إلى بقية التطبيق عبر `provide` أو مخزن. تحتفظ بمؤقّت واحد لأقرب إشعار ينتهي وتلغيه عند إزالة المكوّن. على الخادم تعرض الإشعارات المضافة ولا تجدول شيئًا.

## استخدام القواعد خارج Vue

قواعد الموضع والتوقيت وقائمة الانتظار والسحب دوال عادية لا تعتمد على Vue ولا على DOM.

```ts
import { createToastQueue, swipeDismiss, toastAria, toastDuration, toastPlacement } from 'vue-rtl-kit'

toastPlacement('bottom-end', 'rtl')
// { block: 'end', inline: 'end',
//   insets: { insetBlock: 'auto 0', insetInline: 'auto 0' },
//   enter: { x: -1, y: 0 } }

toastDuration('تم حفظ التغييرات') // 3750

let queue = createToastQueue({ limit: 3 })
const added = queue.add({ text: 'Saved', kind: 'success' }, Date.now())
queue = added.queue
queue = queue.pause(added.id, Date.now()).queue
queue = queue.resume(added.id, Date.now()).queue
const { expired } = queue.tick(Date.now())

swipeDismiss(-80, { dir: 'rtl', position: 'bottom-end' }) // 'dismiss'
swipeDismiss(-20, { dir: 'rtl', position: 'bottom-end' }) // 'snap-back'
swipeDismiss(80, { dir: 'rtl', position: 'bottom-end' }) // 'none'

toastAria({ kind: 'error' }) // { role: 'alert', 'aria-live': 'assertive' }
```

قائمة الانتظار قيمة. تعيد كل دالة فيها القائمة التالية وتترك القائمة التي استدعيتها عليها دون تغيير، وأنت من يمرّر الوقت، فتعطي الاستدعاءات نفسها النتيجة نفسها في اختبار أو على خادم أو في عامل. `queue.nextExpiry` هو الوقت الذي ينبغي الاستيقاظ عنده، أو `null` إذا لم يكن هناك عدّ تنازلي.

في `swipeDismiss`، `delta` هي المسافة الأفقية التي قطعها المؤشر بالبكسل، موجبة نحو اليمين. يستخدم `enter.x` في الموضع المحور نفسه: `1` تعني أن المنطقة على اليمين، و`-1` أنها على اليسار.

راجع [مرجع الإشعارات](/ar/api#toasts) لكل الخيارات والقيم المعادة والأنواع.
