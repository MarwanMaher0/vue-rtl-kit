# علامات التبويب في واجهات RTL

تتعطّل أشرطة التبويب الأفقية في الصفحات العربية والفارسية والعبرية في ثلاثة مواضع: ينتقل `ArrowRight` بصريًا إلى الخلف بدلًا من التقدّم إلى التبويب التالي، ويقفز خطّ المؤشر السفلي المبني على `left` أو `translateX()` إلى الجهة الخاطئة، وتأخذ `scrollLeft` قيمًا سالبة عند تمرير التبويبات الفائضة نحو نهاية السطر. يعالج المكوّن `TabList` والدالة التركيبية `useTabs` والدوال المجرّدة في `vue-rtl-kit` هذه الحالات الثلاث مع توافق كامل مع العرض على الخادم (SSR).

## عرض التبويبات باستخدام `TabList`

استورد `TabList` محليًا ومرّر مصفوفة `items` (سلاسل نصية أو كائنات `{ label, key?, disabled?, content? }`) مع `v-model` لفهرس التبويب النشط يبدأ من `0`. عند عدم تمرير `dir`، يرث `TabList` الاتجاه من أقرب `<RtlProvider>` أو مخزن `createRtl()`.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TabList } from 'vue-rtl-kit'

const active = ref(0)
const sections = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'billing', label: 'الفواتير' },
  { key: 'security', label: 'الأمان', disabled: true },
  { key: 'team', label: 'الفريق' },
]
</script>

<template>
  <TabList
    v-model="active"
    :items="sections"
    label="أقسام الحساب"
  >
    <template #tab="{ item, selected }">
      <span>{{ typeof item === 'string' ? item : item.label }}</span>
      <strong v-if="selected" aria-hidden="true"> •</strong>
    </template>
    <template #panel="{ item, index }">
      <p>القسم {{ index + 1 }}: {{ typeof item === 'string' ? item : item.label }}</p>
    </template>
  </TabList>
</template>
```

يُوضَع المؤشر حصريًا بخصائص CSS المنطقية (`inset-inline-start` و`inline-size` و`inset-block-end` و`block-size`)، ويتابع تغيّر أحجام التبويبات والحاوي عبر `ResizeObserver`، ويعطّل الحركة الانتقالية تلقائيًا عند تفعيل `prefers-reduced-motion: reduce`، ولا يستخدم `v-html` إطلاقًا.

## بناء هيكل مخصّص عبر `useTabs`

عند الحاجة إلى تحكّم كامل بعناصر DOM والفئات، استدعِ `useTabs` مباشرةً. وزّع `tabProps(i)` على كل زر تبويب `<button>`، و`panelProps(i)` على كل لوحة، و`@keydown="onKeydown"` على الحاوي `[role="tablist"]`، و`:style="indicatorStyle"` على عنصر المؤشر.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTabs } from 'vue-rtl-kit'

const tabs = ref(['الملف الشخصي', 'الإشعارات', 'التكاملات'])
const selected = ref(0)

const { active, onKeydown, tabProps, panelProps, indicatorStyle, scrollIntoView } = useTabs({
  count: () => tabs.value.length,
  modelValue: selected,
  activation: 'auto',
})
</script>

<template>
  <div role="tablist" aria-label="الإعدادات" style="position: relative; display: flex" @keydown="onKeydown">
    <button
      v-for="(title, i) in tabs"
      :key="title"
      type="button"
      v-bind="tabProps(i)"
    >
      {{ title }}
    </button>
    <span
      aria-hidden="true"
      style="position: absolute; inset-block-end: 0; block-size: 2px; background: currentColor"
      :style="indicatorStyle"
    />
  </div>

  <section v-for="(title, i) in tabs" :key="title" v-bind="panelProps(i)">
    {{ title }} ({{ active === i ? 'نشط' : 'مخفي' }})
  </section>
</template>
```

على الخادم تكون قيمة `indicatorStyle` كائنًا فارغًا `{}` ولا يُنشأ أي `ResizeObserver`. وإذا تغيّر `dir` أثناء التشغيل أو حُذف التبويب المحدّد حاليًا من القائمة، تحصر `useTabs` الفهرس النشط `active` (ومعه `modelValue`) في أقرب تبويب مفعّل صالح، وتحافظ على تركيز لوحة المفاتيح داخل قائمة التبويب، وتعيد قياس المؤشر. استدعِ `scrollIntoView(i)` لإظهار أي تبويب فائض بالكامل بإحداثيات تمرير منطقية.

## قواعد التنقّل بلوحة المفاتيح

| المفتاح | أفقي (`dir="ltr"`) | أفقي (`dir="rtl"`) | عمودي (`ltr` أو `rtl`) |
| --- | --- | --- | --- |
| `ArrowRight` | التبويب المفعّل التالي (مع التفاف) | التبويب المفعّل السابق (مع التفاف) | يُتجاهل |
| `ArrowLeft` | التبويب المفعّل السابق (مع التفاف) | التبويب المفعّل التالي (مع التفاف) | يُتجاهل |
| `ArrowDown` | يُتجاهل | يُتجاهل | التبويب المفعّل التالي (مع التفاف) |
| `ArrowUp` | يُتجاهل | يُتجاهل | التبويب المفعّل السابق (مع التفاف) |
| `Home` / `End` | أول / آخر تبويب مفعّل | أول / آخر تبويب مفعّل | أول / آخر تبويب مفعّل |
| `Enter` / `Space` | تفعيل التبويب المركّز | تفعيل التبويب المركّز | تفعيل التبويب المركّز |

في الوضع `activation: 'auto'` (الافتراضي)، تفعّل مفاتيح الأسهم و`Home` و`End` التبويب فور انتقال التركيز إليه. أمّا في الوضع `activation: 'manual'`، فتنقل الأسهم التركيز (`tabindex`) دون تغيير التبويب النشط حتى يضغط المستخدم `Enter` أو `Space` (أو ينقر).

## الدوال المجرّدة المستقلة عن Vue

تُصدَّر الحسابات الأربع الأساسية كدوال صافية دون أي استيراد من Vue أو DOM، بحيث يمكن فصلها عند التحزيم واستخدامها في مكوّنات أخرى:

```ts
import { tabAria, tabIndicator, tabKeyboard, tabScrollTarget } from 'vue-rtl-kit'

// 1. حساب التنقّل بلوحة المفاتيح بحسب الاتجاه
tabKeyboard('ArrowLeft', { index: 0, count: 4, dir: 'rtl', disabled: [1] })
// → { index: 2, activate: true }

// 2. إحداثيات المؤشر المنطقية من صناديق getBoundingClientRect()
tabIndicator(
  [{ left: 320, width: 80 }, { left: 220, width: 100 }],
  1,
  { dir: 'rtl', container: { left: 100, width: 300 } },
)
// → { insetInlineStart: 80, inlineSize: 100 }

// 3. مسافة التمرير المنطقية مع هامش 16 بكسل
tabScrollTarget(
  [{ left: 20, width: 100 }],
  0,
  { dir: 'rtl', viewport: { left: 100, width: 300 }, scrollStart: 0, padding: 16 },
)
// → 96

// 4. سمات WAI-ARIA المترابطة للتبويب ولوحته
tabAria({ id: 'account', index: 0, selected: true })
```

راجع [قسم التبويبات في مرجع API](/ar/api#tabs) للاطلاع على جميع الخيارات والأنواع.
