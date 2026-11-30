# إدارة التركيز المتنقل

تتبع المكوّنات المركّبة — مثل أشرطة الأدوات وقوائم علامات التبويب والقوائم ومجموعات أزرار الاختيار — نمط `tabindex` المتنقل وفق معيار WAI-ARIA: يحمل عنصر واحد فقط داخل المجموعة `tabindex="0"` بينما تحمل بقية العناصر `tabindex="-1"`، بحيث يدخل مفتاح `Tab` إلى المجموعة ويغادرها في خطوة واحدة، وتتنقّل مفاتيح الأسهم بين العناصر. وفي الواجهات العربية من اليمين إلى اليسار ينعكس محور القراءة: ينقل مفتاح `ArrowLeft` التركيز إلى العنصر التالي، وينقله `ArrowRight` إلى العنصر السابق.

توفّر `vue-rtl-kit` ثلاث واجهات مبنية على المحرك نفسه:

- `v-roving` (`vRoving` / `rovingDirective`) — توجيه Vue تسجّله `createRtl()` على مستوى التطبيق تلقائيًا.
- `useRovingFocus(containerRef, options)` — دالة تركيبية لـ Vue تتفاعل مع تغيّر الخيارات وتُنظّف المستمعين عند إلغاء التركيب.
- `createRovingFocus(root, options)` — دالة DOM نقية دون أي استيراد من Vue وآمنة عند العرض على الخادم (SSR).

## بداية سريعة مع `v-roving`

```vue
<script setup lang="ts">
import { ref } from 'vue'
import type { RovingChangeDetail } from 'vue-rtl-kit'

const tabs = ['نظرة عامة', 'التفاصيل', 'المراجعات']
const activeTab = ref(tabs[0])

function onRovingChange(event: CustomEvent<RovingChangeDetail>) {
  activeTab.value = tabs[event.detail.index] ?? activeTab.value
}
</script>

<template>
  <div
    role="tablist"
    aria-label="أقسام المنتج"
    v-roving="{ activateOnFocus: true }"
    @roving-change="onRovingChange"
  >
    <button
      v-for="tab in tabs"
      :key="tab"
      role="tab"
      type="button"
      :aria-selected="activeTab === tab"
      @click="activeTab = tab"
    >
      {{ tab }}
    </button>
  </div>
</template>
```

بما أن الأزرار تحمل `role="tab"` فلا حاجة لإضافة أي سمة إضافية. وإذا احتوى الحاوي على عناصر تحمل `data-roving` (مثل شريط أدوات تنسيق) فتُعتمد هذه العناصر تلقائيًا، وإلا يرجع التوجيه إلى `[role="tab"], [role="menuitem"], [role="radio"]`.

تسجّل إضافة `createRtl()` التوجيه `v-roving` تلقائيًا ما لم تُضبط `registerGlobals: false`. وللاستخدام المحلي أو دون تثبيت الإضافة استورد `vRoving` (أو اسمه البديل `rovingDirective`) من `vue-rtl-kit`.

## استخدام الدالة التركيبية

استخدم `useRovingFocus(containerRef, options?)` عندما تحتاج إلى تحكّم برمجي (`focus(index)` و`refresh()` و`destroy()`) أو خيارات تفاعلية:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useRovingFocus } from 'vue-rtl-kit'

const toolbar = ref<HTMLElement | null>(null)
const vertical = ref(false)

const { focus } = useRovingFocus(toolbar, () => ({
  orientation: vertical.value ? 'vertical' : 'horizontal',
  loop: true,
}))
</script>

<template>
  <div ref="toolbar" role="toolbar" aria-label="أدوات التنسيق">
    <button data-roving type="button">غامق</button>
    <button data-roving type="button">مائل</button>
    <button data-roving type="button" disabled>معطّل</button>
    <button data-roving type="button">تسطير</button>
  </div>
  <button type="button" @click="focus(0)">التركيز على الأداة الأولى</button>
</template>
```

تُفعّل الدالة التركيبية تلقائيًا عند تركيب عنصر `containerRef`، وتحدّث سلوكها عند تغيّر الخيارات التفاعلية، وتزيل مستمعي الأحداث ومراقب `MutationObserver` عند إلغاء التركيب. وأثناء العرض على الخادم (SSR) لا تلمس DOM وتُعيد دوال فارغة آمنة.

## استخدام دالة DOM النقية

للكود غير المعتمد على Vue أو التكاملات المخصّصة، استورد `createRovingFocus` مباشرةً؛ فهي لا تستورد Vue أبدًا وتُختصر بالشجرة إلى أقل من 1.5 كيلوبايت مضغوطة:

```ts
import { createRovingFocus } from 'vue-rtl-kit'

const controller = createRovingFocus(toolbarElement, {
  orientation: 'horizontal',
  loop: true,
})

controller.focus(2)
controller.refresh()
controller.destroy()
```

## الخيارات

| الخيار | النوع | القيمة الافتراضية | الوصف |
| --- | --- | --- | --- |
| `selector` | `string` | `[data-roving]` وإلا `[role="tab"], [role="menuitem"], [role="radio"]` | محدّد CSS لاختيار عناصر التنقل داخل الحاوي. |
| `orientation` | `'horizontal' \| 'vertical' \| 'both'` | `'horizontal'` | محور مفاتيح الأسهم المُعالَجة؛ ولا يُمنع السلوك الافتراضي للأسهم خارج هذا المحور. |
| `loop` | `boolean` | `true` | التفاف التركيز من آخر عنصر متاح إلى الأول وبالعكس. |
| `direction` | `'ltr' \| 'rtl'` | اتجاه الحاوي المحسوب | تحديد صريح للاتجاه. عند تركه فارغًا يُعاد قراءة اتجاه الحاوي مع كل ضغطة مفتاح ليتكيّف فورًا مع تبديل `dir` أثناء التشغيل. |
| `skipDisabled` | `boolean` | `true` | تجاوز العناصر المعطّلة (`disabled` و`aria-disabled="true"`) أو المخفية (`hidden` و`aria-hidden="true"` و`display: none` و`visibility: hidden`). |
| `activateOnFocus` | `boolean` | `false` | استدعاء `.click()` على العنصر فور انتقال التركيز إليه عبر التنقل بالأسهم أو `focus(index)`. |

## سلوك لوحة المفاتيح وDOM

| الإدخال أو الحدث | السلوك |
| --- | --- |
| `ArrowRight` / `ArrowLeft` | يمرّان عبر `logicalArrow` وفق اتجاه الحاوي الحالي (`ArrowLeft` يتقدّم للأمام في RTL ويعود للخلف في LTR) عندما تكون `orientation` هي `'horizontal'` أو `'both'`. |
| `ArrowDown` / `ArrowUp` | ينقلان التركيز إلى التالي والسابق عندما تكون `orientation` هي `'vertical'` أو `'both'`، ويُتركان دون اعتراض في الوضع `'horizontal'`. |
| `Home` / `End` | ينقلان التركيز فورًا إلى أول وآخر عنصر متاح في أي اتجاه أو محور. |
| `Tab` | يغادر المجموعة بصورة طبيعية دون `preventDefault()` مع الإبقاء على `tabindex="0"` على آخر عنصر نشط لتذكّره عند العودة. |
| `Ctrl` و`Alt` و`Meta` ومفاتيح IME | تُتجاهل اختصارات مفاتيح التعديل ومفاتيح التركيب (`isComposing` و`'Process'` و`keyCode === 229`) دون منع سلوكها. |
| حقول الإدخال داخل العناصر | لا تُعترَض الكتابة أو الأسهم داخل `<input>` أو `<textarea>` أو `<select>` أو `contenteditable` المضمّنة داخل عنصر؛ بينما تبقى أزرار `<input type="radio">` القابلة للتنقل نفسها قابلة للتوجيه بالأسهم. |
| العناصر الديناميكية | يُحدّث `MutationObserver` قيم `tabindex` تلقائيًا عند إضافة عناصر أو حذفها أو تعطيلها أو إخفائها، وينقل التركيز إلى أقرب عنصر مجاور إذا حُذف العنصر المركّز أو عُطّل. |
| الحدث `roving-change` | يُطلق حدث `CustomEvent<{ index: number; element: HTMLElement }>` صاعدًا (`bubbles: true`) على الحاوي كلما تغيّر العنصر النشط. |

راجع [مرجع واجهة التركيز المتنقل](/ar/api#roving-focus) للاطلاع على تواقيع TypeScript الكاملة.
