# القوائم والقوائم الفرعية

القائمة المكتوبة لـ LTR تفتح كل قائمة فرعية إلى يمين عنصرها وتربط السهم الأيمن بـ«فتح». كلاهما خطأ في واجهة عربية. تنتمي القائمة الفرعية إلى الجهة التي تنتهي عليها الأسطر (inline-end)، وهي اليسار، والسهم الأيسر هو المفتاح الذي يشير إلى هناك. وعكس المفاتيح وحده لا يكفي أيضًا: قرب حافة نافذة العرض يجب أن تنتقل القائمة الفرعية إلى الجهة الأخرى، أيًّا كان اتجاه الصفحة.

تستنتج `vue-rtl-kit` المفاتيح والجهة من `dir`، فتعمل شجرة عناصر واحدة في الاتجاهين.

## إضافة قائمة

استورد `MenuList` محليًا. مرّر شجرة العناصر و، ما لم يكن `<RtlProvider>` أو `createRtl()` المحيط يضبط الاتجاه أصلًا، مرّر `dir`. العنصر الذي يحمل مصفوفة `items` هو زر قائمة فرعية؛ وعناصر `disabled` و`separator: true` يتخطّاها التنقّل بلوحة المفاتيح.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { MenuList } from 'vue-rtl-kit'
import type { MenuItem } from 'vue-rtl-kit'

const items: MenuItem[] = [
  { label: 'ملف', items: [
    { label: 'جديد' },
    { label: 'فتح', items: [{ label: 'الأخيرة' }, { label: 'مجلد', disabled: true }] },
    { separator: true },
    { label: 'حفظ' },
  ] },
  { label: 'تحرير', items: [{ label: 'تراجع' }, { label: 'إعادة' }] },
  { label: 'مساعدة' },
]
const last = ref('')
</script>

<template>
  <MenuList :items="items" dir="rtl" label="خيارات" @select="last = $event.label" />
</template>
```

يعرض زر الفتح نص `label` ويكون الاسم المتاح للقائمة (`Menu` أو `القائمة` افتراضيًا). اختيار عنصر ورقي يُطلق `select` مع العنصر ومساره، ثم يغلق القائمة ويعيد التركيز إلى زر الفتح. منفذ `item` يستبدل نص كل عنصر، ودالة `activate` فيه تختار العنصر، فيبقى المحتوى المخصّص قابلًا للنقر:

```vue
<MenuList :items="items" dir="rtl">
  <template #item="{ item, active, hasPopup, expanded, activate }">
    <span :class="{ 'is-current': active }" @click="activate">{{ item.label }}</span>
    <small v-if="hasPopup">{{ expanded ? 'مفتوح' : '' }}</small>
  </template>
</MenuList>
```

تُعرض العناوين كنص. مرّر عناصر حقيقية عبر المنفذ بدلًا من سلاسل HTML. تظهر القوائم الفرعية بتلاشٍ خلال 120 ملّي ثانية؛ ومع `prefers-reduced-motion` تظهر فورًا.

## التنقّل بلوحة المفاتيح والتركيز

- **Tab** يصل إلى زر الفتح، ثم إلى العنصر في جذر المسار المفتوح. وعناصر القوائم الفرعية تُقابل بأسهم التنقّل.
- **ArrowDown / ArrowUp** ينقّلان إلى العنصر التالي أو السابق مع الالتفاف، ويتخطّيان العناصر المعطّلة والفواصل. على زر الفتح يفتحان القائمة عند العنصر الأول أو الأخير.
- **ArrowRight** يفتح القائمة الفرعية للعنصر الحالي في LTR و**ArrowLeft** يغلقها. في RTL يتبادل المفتاحان: **ArrowLeft** يفتح و**ArrowRight** يعود.
- **Home / End** يقفزان إلى أول أو آخر عنصر متاح في المستوى الحالي.
- **Escape** يغلق مستوى واحدًا. في المستوى الجذري يغلق القائمة ويعيد التركيز إلى زر الفتح.
- **Enter / Space** يختار عنصرًا ورقيًا. وعلى زر قائمة فرعية يفتح قائمته.

يتبع التركيز المسار المفتوح: فتح قائمة فرعية يركّز على أول عنصر فيها، وإغلاق مستوى يعيد التركيز إلى العنصر الذي يملكه، واختيار عنصر أو الضغط على Escape في الجذر يعيد التركيز إلى زر الفتح. ضغطة مؤشّر خارج القائمة تغلقها دون تحريك التركيز. إذا تغيّر الاتجاه بينما تكون قائمة فرعية مفتوحة، تنتقل القائمة نفسها إلى الجهة الأخرى ويتبادل المفتاحان فورًا.

## وسوم مخصّصة مع useMenu

يحتفظ `useMenu` بالمسار المفتوح ويعطيك خصائص تنشرها على عناصرك. `path` هو فهرس العنصر الحالي في كل مستوى مفتوح من الخارج إلى الداخل؛ و`[]` تعني مغلقة.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useMenu } from 'vue-rtl-kit'
import type { MenuItem } from 'vue-rtl-kit'

const items: MenuItem[] = [{ label: 'جديد' }, { label: 'فتح', items: [{ label: 'الأخيرة' }] }]
const trigger = ref<HTMLElement | null>(null)
const { path, isOpen, dir, open, close, onKeydown, itemProps, menuProps, side } = useMenu({
  items,
  dir: 'rtl',
  trigger,
  onSelect: (item) => console.log(item.label, path.value),
})
function entries(at: number[]): MenuItem[] {
  let siblings = items
  for (const index of at.slice(0, -1)) siblings = siblings[index]?.items ?? []
  return siblings
}
function openAt(at: number[]): boolean {
  return path.value.length > at.length && at.every((index, i) => path.value[i] === index)
}
</script>

<template>
  <button ref="trigger" type="button" :aria-expanded="isOpen" @click="isOpen ? close() : open()">ملف</button>
  <ul v-if="isOpen" v-bind="menuProps(0)" :style="{ position: 'absolute' }">
    <li v-for="(item, index) in items" :key="index" role="none" style="position: relative">
      <button v-bind="itemProps([index])" type="button">{{ item.label }}</button>
      <ul
        v-if="item.items?.length && openAt([index])"
        v-bind="menuProps(1)"
        :style="{ position: 'absolute', insetBlockStart: 0, insetInlineStart: side(1) === 'end' ? '100%' : 'auto', insetInlineEnd: side(1) === 'start' ? '100%' : 'auto' }"
      >
        <li v-for="(child, i) in entries([index])" :key="i" role="none">
          <button v-bind="itemProps([index, i])" type="button">{{ child.label }}</button>
        </li>
      </ul>
    </li>
  </ul>
</template>
```

يعيد `itemProps(path)` الخاصية `role` وقيمة `id` فريدة و`tabindex` المتنقّل و`aria-disabled` و`aria-haspopup` و`aria-expanded` و`aria-controls` لأزرار القوائم الفرعية وسمة `data-menu-path` ومعالجات النقر والمؤشّر، إضافة إلى `ref` الذي يستخدمه الدالّة للتركيز على العناصر وقياسها. تعيد `menuProps(level)` الخاصية `role="menu"` و`aria-orientation` و`aria-labelledby` للقوائم الفرعية، وفي المستوى `0` فقط `ref` و`onKeydown` اللذين يتعرّفان على الضغطات الخارجية ويوجّهان المفاتيح. أبقِ `dir` على عنصر يحتوي القوائم: تُحلّ `inset-inline-start` و`inset-inline-end` بناءً عليه، فتضع نفس النمط القائمة الفرعية في الجهة الفعلية الصحيحة.

تكون `side(level)` هي `'end'` (الجهة التي تنتهي عليها الأسطر: يمين في LTR ويسار في RTL) أو `'start'` عندما تتجاوز القائمة الفرعية نافذة العرض. مرّر العرض كوسيط ثانٍ إذا كنت تعرفه؛ وإلا يُستخدم عرض العنصر الأب. مرّر المؤشّر فوق عنصر عبر `hover(path)` لفتح قائمته الفرعية بعد `hoverDelay` ملّي ثانية (الافتراضي `100`)، واستدعِ `cancelHover()` عندما يغادر المؤشّر. يُمسح المؤقّت عند إزالة المكوّن. إذا حُذف عنصر بينما مستواه مفتوح، يتقلّص المسار إلى العناصر الموجودة ويتبعه التركيز.

تُترك المفاتيح القابلة للطباعة دون معالجة. أضف البحث بالكتابة عبر `menuTypeahead`، الذي يطوي العناوين بـ[`foldSearchText`](/ar/guide/text-helpers) فيجد `احمد` العنوان `أَحْمَد`:

```ts
import { menuTypeahead } from 'vue-rtl-kit'

function onTypeahead(event: KeyboardEvent, entries: MenuItem[], current: number): number {
  const index = event.key.length === 1 && event.key !== ' ' ? menuTypeahead(entries, event.key, current) : -1
  if (index >= 0) event.preventDefault()
  return index
}
menuTypeahead([{ label: 'أَحْمَد' }, { label: 'زياد' }], 'احمد', -1) // 0
```

## دوال خارج Vue

```ts
import { menuAria, menuKeyboard, submenuSide } from 'vue-rtl-kit'

const items = [{ label: 'Open', items: [{ label: 'Recent' }] }, { label: 'Export' }]
menuKeyboard('ArrowLeft', { path: [0], items, dir: 'rtl' }) // { path: [0, 0], action: 'open' }
menuKeyboard('ArrowRight', { path: [0, 0], items, dir: 'rtl' }) // { path: [0], action: 'close' }
menuKeyboard('ArrowUp', { path: [], items, dir: 'rtl' }) // { path: [1], action: 'open' }

submenuSide({ left: 700, right: 800 }, 300, 1024, 'ltr') // 'start': no room on the right
submenuSide({ left: 700, right: 800 }, 300, 1024, 'rtl') // 'end': 700 px on the left

menuAria({ id: 'file-menu', hasPopup: true, expanded: false }).menuitem
// { role: 'menuitem', tabindex: 0, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': 'file-menu' }
```

تطبّق `menuKeyboard(key, { path, items, dir, orientation? })` مفتاحًا واحدًا على مسار مفتوح وتعيد `{ path, action }`. الإجراء إمّا `'move'` أو `'open'` أو `'close'` أو `'activate'` عند Enter وSpace على عنصر ورقي، أو `'none'` لمفتاح لا تستخدمه القائمة، فتترك ذلك الحدث كما هو. القائمة الأفقية (`orientation: 'horizontal'`) تتحرك بـ ArrowLeft وArrowRight وتفتح القوائم الفرعية بـ ArrowDown. تعيد `menuAria` خصائص `menu` و`menuitem` و`group` لشجرة `role="menu"`. كل الدوال لا تعتمد على Vue وآمنة عند العرض على الخادم. راجع [مرجع القوائم](/ar/api#menu) لكل الخيارات.
