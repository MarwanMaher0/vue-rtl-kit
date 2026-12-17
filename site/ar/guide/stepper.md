# أدوات الخطوات وشريط التقدم المتكيفة مع الاتجاه

في المعالج العربي تقع الخطوة الأولى على اليمين وينمو شريط التقدم من الحافة اليمنى. أما التعبئة المرسومة بـ`width: 40%` فتنمو دائمًا من اليسار، والأداة التي تقرأ `ArrowRight` بمعنى «التالي» تتراجع في العربية. القيمتان تُحسبان في JavaScript، لذا لا تستطيع الخصائص المنطقية في CSS إصلاح أيٍّ منهما.

توفّر `vue-rtl-kit` دوال مساعدة خالية من Vue (`progressInline` و`stepStates` و`stepKeyboard` و`stepperAria`، إضافةً إلى `stepProgressLabel` للاسم الميسّر)، والدالة التركيبية الآمنة مع SSR ‏`useStepper` لوسومك الخاصة، والمكوّن `StepperNav` للحالة الشائعة. لا شيء هنا يلمس DOM أثناء الإعداد.

## إضافة أداة خطوات

استورد `StepperNav` محليًا؛ فهو غير مسجّل عالميًا. اربط `v-model:current` بالخطوة التي وصل إليها المسار، ومرّر معرّفات الخطوات المنجزة.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { StepperNav } from 'vue-rtl-kit'

const steps = ['account', 'shipping', 'payment', 'review']
const current = ref('shipping')
const completed = ref(['account'])
</script>

<template>
  <StepperNav
    v-model:current="current"
    :steps="steps"
    :completed="completed"
    locale="ar-EG"
  >
    <template #step="{ state }">{{ state.id }}</template>
    <template #content="{ state }">
      <p v-if="state">{{ state.id }}</p>
    </template>
  </StepperNav>
</template>
```

يرسم المكوّن حاوية `role="list"` فيها عنصر `role="listitem"` لكل خطوة، وزر لكل خطوة، ورابطًا بين كل خطوتين متجاورتين. كل الأنماط التي يضبطها خصائص منطقية (`inline-size` و`block-size` و`margin-inline`)، فتُرتَّب الوسوم نفسها من اليمين إلى اليسار في `dir="rtl"`. ومن دون منفذ `#step` تعرض الخطوة رقمها الموطّن (`٢` بالعربية).

يظهر تحت القائمة مسار `role="progressbar"` تُحسب تعبئته عبر `progressInline`: تُقاس بـ`transform: scaleX()` انطلاقًا من `transform-origin: right` في RTL و`left` في LTR، فيمتلئ الشريط من بداية السطر. تحسب `aria-valuenow` عدد الخطوات المنجزة و`aria-valuemax` عدد الخطوات. ويعرض منفذ `#content` لوحة الخطوة الحالية أسفله.

| الخاصية | النوع | الافتراضي |
| --- | --- | --- |
| `steps` | `readonly StepInput[]` | مطلوبة |
| `current` | `string \| null` | غير مضبوطة: يحتفظ المكوّن باختياره |
| `linear` | `boolean` | `true` |
| `completed`، `errors`، `optional` | `readonly string[]` | `[]` |
| `locale` | `string` | لغة النطاق، ثم `'en'` |
| `dir` | `Direction` | اتجاه النطاق، ثم استنتاج اللغة |
| `label` | `string` | `Steps` / `الخطوات` |

يُحدَّد الاتجاه من الخاصية `dir` الصريحة، ثم من أقرب `<RtlProvider>` أو `createRtl()`، ثم من اللغة المحلولة. ويحمل العنصر الجذر قيمتَي `dir` و`lang` المحلولتين.

## حالات الخطوات

تُعيد `stepStates(steps, { current, completed, errors, optional, linear })` عنصرًا `{ id, index, status, reachable }` لكل خطوة، بالترتيب الذي مرّرته. أولوية الحالة هي `current` ثم `error` ثم `done` ثم `skipped` ثم `upcoming`: الخطوة النشطة دائمًا `'current'` حتى لا تضيع `aria-current` بسبب خطأ، والخطوة التي هي الحالية والمنجزة معًا تبقى `'current'` ولا تُحتسب منجزة في تعبئة التقدم.

```ts
import { stepStates } from 'vue-rtl-kit'

const states = stepStates(['account', 'shipping', 'payment'], {
  current: 'shipping',
  completed: ['account'],
})

states.map(state => state.status) // → ['done', 'current', 'upcoming']
states.map(state => state.reachable) // → [true, true, false]
```

في الوضع الخطي (الافتراضي) لا تُتاح خطوة إلا حتى أول خطوة مطلوبة لم يُنجزها أحد — وتلك الخطوة مشمولة، حتى يمكن دائمًا فتح الخطوة التي ما زال على المسار إنجازها. والخطوة الاختيارية (إدخال `{ id, optional: true }` أو معرّف في `optional`) لا تحجب ما بعدها، والخطوة الاختيارية التي تجاوزتها دون إنجاز تُقرأ `'skipped'`. ومع `linear: false` تُتاح كل الخطوات.

## التنقّل بلوحة المفاتيح

تُعيد `stepKeyboard(key, { states, current, dir })` معرّف الخطوة التي ينتقل إليها المفتاح، أو `null` إذا لم يُعالَج المفتاح أو لم تكن هناك خطوة متاحة في ذلك الاتجاه. سهم نهاية السطر يتقدّم وسهم بداية السطر يعود، فتتبع المفاتيح الاتجاه الذي تنمو فيه التعبئة.

```ts
import { stepKeyboard, stepStates } from 'vue-rtl-kit'

const states = stepStates(['account', 'shipping', 'payment'], {
  current: 'account',
  completed: ['account'],
})

stepKeyboard('ArrowRight', { states, current: 'account', dir: 'ltr' }) // → 'shipping'
stepKeyboard('ArrowLeft', { states, current: 'account', dir: 'rtl' }) // → 'shipping'
stepKeyboard('ArrowRight', { states, current: 'account', dir: 'rtl' }) // → null
stepKeyboard('End', { states, current: 'account', dir: 'rtl' }) // → 'shipping'
```

ينتقل `Home` و`End` إلى أول وآخر خطوة متاحة. وتُتخطّى الخطوات غير المتاحة بدل التركيز عليها، فيتوقف `End` عند الحاجز لا عند آخر خطوة في القائمة.

في `StepperNav` الخطوة الحالية هي نقطة التركيز الوحيدة عند التنقّل بـTab (`tabindex="0"`)، ولكل خطوة أخرى `tabindex="-1"`. تحتفظ الخطوة غير المتاحة بـ`aria-disabled="true"` وترفض النقر، ويتبع التركيز الخطوة الحالية الجديدة بعد عرضها.

## عرض خطواتك الخاصة

استخدم `useStepper` عندما تملك الوسوم. مرّر مرجعًا قابلًا للكتابة إلى `current` فتكتب دوال التنقّل فيه، أو مرّر دالة جالبة مع `onChange(id)` للاحتفاظ بالحالة في مخزن أو موجّه مسارات. يرفض التنقّل المعرّفات المجهولة وغير المتاحة ويُعيد `false` بدل أن يرمي خطأً.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useStepper } from 'vue-rtl-kit'

const steps = ref(['account', 'shipping', 'payment'])
const current = ref<string | null>('account')
const completed = ref(['account'])
const stepper = useStepper({ steps, current, completed, locale: 'ar-EG' })
</script>

<template>
  <div :dir="stepper.dir.value" :lang="stepper.locale.value">
    <div v-bind="stepper.listProps">
      <button
        v-for="state in stepper.states.value"
        :key="state.id"
        v-bind="stepper.itemProps(state.id)"
      >
        {{ state.index + 1 }}
      </button>
    </div>
    <div
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="stepper.progress.value.percent"
    >
      <div
        :style="{
          inlineSize: '100%',
          blockSize: '100%',
          transform: `scaleX(${stepper.progress.value.scaleX})`,
          transformOrigin: stepper.progress.value.transformOrigin,
        }"
      />
    </div>
    <button type="button" :disabled="!stepper.canPrev.value" @click="stepper.prev()">السابق</button>
    <button type="button" :disabled="!stepper.canNext.value" @click="stepper.next()">التالي</button>
  </div>
</template>
```

تحمل `listProps` القيمة `role="list"` ومعالج `keydown`، وتحمل `itemProps(id)` القيم `type` و`data-step` و`data-status` و`aria-current` و`aria-disabled` و`tabindex` ومعالج النقر. وهي لا تسمّي الزر: سمّه بنصك، أو انشر `stepperAria(state, { total, locale })` للحصول على `aria-label` مولَّد.

## تعبئة شريط التقدم

تُعيد `progressInline(value, { min, max, dir })` كل ما تحتاجه التعبئة. اربط `scaleX` بـ`transform` و`transformOrigin` بـ`transform-origin`، فينعكس الشريط دون أي CSS إضافي.

```ts
import { progressInline } from 'vue-rtl-kit'

progressInline(40, { dir: 'rtl' }) // → { ratio: 0.4, percent: 40, scaleX: 0.4, transformOrigin: 'right' }
progressInline(40, { dir: 'ltr' }) // → { ratio: 0.4, percent: 40, scaleX: 0.4, transformOrigin: 'left' }
progressInline(5, { min: 10, max: 0 }) // → { ratio: 0.5, percent: 50, scaleX: 0.5, transformOrigin: 'left' }
progressInline(Number.NaN).ratio // → 0
```

قيمة `NaN` وأي قيمة ليست رقمًا تعطي نسبة `0`، والحدود غير المنتهية ترجع إلى `0` و`100`، ويُبدَّل `min` الأكبر من `max`، وتُحصر القيمة داخل المدى، والحدّان المتساويان يعطيان `0`.

## التسميات

تسمّي `stepProgressLabel(index, total, locale)` الخطوة بموقعها — حيث `index` هو `StepState.index` الصفري ويُحصر داخل الأداة — وتحوّل `stepperAria(state, { total, label, locale })` ذلك إلى `aria-current` و`aria-disabled` و`aria-label`.

```ts
import { stepperAria, stepProgressLabel, stepStates } from 'vue-rtl-kit'

stepProgressLabel(1, 5) // → 'Step 2 of 5'
stepProgressLabel(1, 5, 'ar') // → 'الخطوة ٢ من ٥ خطوات'
stepProgressLabel(0, 2, 'ar') // → 'الخطوة ١ من ٢ خطوتان'
stepProgressLabel(2, 11, 'ar') // → 'الخطوة ٣ من ١١ خطوة'
stepProgressLabel(1, 5, 'ar-EG-u-nu-latn') // → 'الخطوة 2 من 5 خطوات'

const [first] = stepStates(['account', 'shipping'], { current: 'account' })
stepperAria(first, { total: 2 }) // → { 'aria-current': 'step', 'aria-disabled': undefined, 'aria-label': 'Step 1 of 2' }
```

تطابق العربية الاسم مع العدد الإجمالي (`خطوة واحدة`، `خطوتان`، `خطوات` من ٣ إلى ١٠، و`خطوة` في غير ذلك) وتكتب الأرقام العربية الهندية ما لم يطلب الوسم نظام أرقام آخر. والأداة التي بلا خطوات تُعيد `''`، فتترك `stepperAria` القيمة `aria-label` غير معرّفة.

## الحالات الحدية

- **لا خطوات.** تُعيد `stepStates` مصفوفة فارغة، وتكون `useStepper().current` بقيمة `null`، وتكون `canNext` و`canPrev` بقيمة `false`، ويرسم `StepperNav` قائمة فارغة بلا شريط تقدم.
- **اختفاء معرّف الخطوة الحالية.** ترجع الدالة التركيبية إلى أبعد خطوة متاحة بدل ترك المسار بلا خطوة، ولا تكتب في نموذجك خلف ظهرك.
- **إضافة خطوات وأنت على الأخيرة.** تكبر القائمة، ويُعاد حساب الإتاحة مقابل الخطوات الجديدة، ويبقى المعرّف النشط هو الذي مرّرته ما دام موجودًا.
- **تغيّر الاتجاه أثناء المسار.** تُقرأ `dir` عند كل ضغطة مفتاح وعند كل عرض، فتنعكس الأسهم والتعبئة دون إعادة تركيب.

## العرض على الخادم

الدوال المساعدة خالصة، والدالة التركيبية لا تحتفظ إلا بمراجع محسوبة ولا تضبط أي مستمع، والمكوّن يُعرض على الخادم بقيمتَي `dir` و`lang` المحلولتين. راجع [مرجع أداة الخطوات](/ar/api#stepper) لكل خيار وقيمة مُعادة وخاصية منفذ.
