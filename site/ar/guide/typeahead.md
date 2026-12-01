# البحث بالكتابة في القوائم والأشجار

من المفترض أن تنقل الكتابة داخل قائمة اختيار أو قائمة أو شجرة التركيز إلى العنصر التالي الذي يبدأ عنوانه بالنص المكتوب. وتتعطل هذه القاعدة البسيطة في العربية من الاتجاهين: فقد يكون العنوان المخزّن مشكولًا أو مكتوبًا بشكل مختلف للألف أو التاء المربوطة أو الألف المقصورة، بينما يكتب المستخدم حروفًا مجرّدة وقد يستخدم الأرقام العربية الهندية أو الفارسية. توفّر `vue-rtl-kit` بحثًا بالكتابة واعيًا بالعربية مبنيًا على الطيّ نفسه المستخدم في دوال البحث عبر `foldSearchText`.

تشترك ثلاث واجهات في المحرك نفسه:

- `createTypeahead(root, options)` — دالة DOM نقية بلا أي استيراد من Vue وآمنة عند الاستيراد أثناء العرض على الخادم.
- `useTypeahead(containerRef, options)` — دالة تركيبية لـ Vue تُفعّل عند تركيب الحاوي وتتبع الخيارات التفاعلية وتنظّف نفسها عند إلغاء التركيب.
- `typeahead-match` — حدث `CustomEvent` صاعد يُطلق كلما طابق عنصر.

## بداية سريعة

```ts
import { createTypeahead } from 'vue-rtl-kit'

const list = document.querySelector<HTMLElement>('[role="listbox"]')!
const typeahead = createTypeahead(list, {
  onMatch: ({ index, element, query }) => {
    console.log(index, element.textContent, query)
  },
})

typeahead.refresh()
typeahead.reset()
typeahead.destroy()
```

مع Vue اربط مرجع الحاوي ودع الدالة التركيبية تتولى التركيب وإلغاء التركيب:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTypeahead } from 'vue-rtl-kit'
import type { TypeaheadMatchDetail } from 'vue-rtl-kit'

const users = ['خالد', 'أَحْمَد', 'فَاطِمَة', 'مُصْطَفَى', '١٢٣ رَقْم']
const list = ref<HTMLElement | null>(null)

function onMatch(detail: TypeaheadMatchDetail) {
  console.log(detail.index, detail.query)
}

useTypeahead(list, { onMatch })
</script>

<template>
  <div ref="list" role="listbox" aria-label="المستخدمون">
    <button v-for="user in users" :key="user" role="option" type="button">
      {{ user }}
    </button>
  </div>
</template>
```

## الخيارات

| الخيار | النوع | القيمة الافتراضية | الوصف |
| --- | --- | --- | --- |
| `selector` | `string` | `[data-typeahead]` وإلا `[role="option"]` و`[role="menuitem"]` و`[role="treeitem"]` و`[role="tab"]` | محدّد CSS لعناصر القائمة داخل الحاوي. |
| `label` | `(element: HTMLElement) => string \| null \| undefined` | `aria-label` وإلا `textContent` | دالة تعيد النص المطلوب مطابقته للعنصر. |
| `timeout` | `number` | `500` | المدة بالمللي ثانية بين ضغطتي مفتاح قبل تصفير المخزن. |
| `skipDisabled` | `boolean` | `true` | تجاوز عناصر `disabled` و`aria-disabled="true"` و`hidden` و`aria-hidden="true"` و`display: none` و`visibility: hidden`. |
| `wrap` | `boolean` | `true` | المتابعة من العنصر الأول بعد بلوغ النهاية. |
| `onMatch` | `(detail: TypeaheadMatchDetail) => void` | — | تُستدعى بـ `{ index, element, query }` كلما طابق عنصر. |

النوع `TypeaheadMatchDetail` هو `{ index: number; element: HTMLElement; query: string }`. يمثّل `index` الموضع بين كل عناصر البحث التي يطابقها المحدّد، لذا يتوافق مع تفاصيل `roving-change` عند استخدام الواجهتين على الحاوي نفسه.

## قواعد المطابقة

يمرّ النص المكتوب وكل عنوان عبر `foldSearchText` قبل مقارنة البداية. لذلك:

- يطابق `احمد` كلا من `أَحْمَد` و`إبراهيم` و`آدم` و`ٱلرحمن`.
- يطابق `فاطمه` العنوان `فَاطِمَة` لأن التاء المربوطة تُطوى إلى هاء.
- يطابق `مصطفي` العنوان `مُصْطَفَى` لأن الألف المقصورة تُطوى إلى ياء.
- يطابق `123` كلا من `١٢٣` و`۱۲۳` لأن الأرقام العربية الهندية والفارسية تُطوى إلى أرقام ASCII.
- يطابق `settings` العنوان `Settings` لأن الحروف اللاتينية تُحوّل إلى أحرف صغيرة.

يبدأ البحث بعد العنصر المركّز حاليًا. وتكرار الحرف نفسه يتنقّل بين العناصر التي تبدأ به بدل البحث عن بداية مكرّرة لا وجود لها. وإذا توقف الإدخال مدة `timeout` بالمللي ثانية يُصفَّر المخزن، وتصفّره `reset()` فورًا.

## سلوك لوحة المفاتيح وDOM

| الإدخال أو الحدث | السلوك |
| --- | --- |
| المحارف المطبوعة | تنقل التركيز إلى العنصر المطابق التالي. ولا يُستدعى `preventDefault()` إلا عندما ينتقل التركيز فعليًا. |
| المسافة | تُتجاهل عندما يكون المخزن فارغًا، وإلا فهي جزء من الاستعلام. |
| تكرار الحرف | يتنقّل بين العناصر التي تبدأ بذلك الحرف. |
| `Ctrl` و`Alt` و`Meta` | تُتجاهل تركيبات مفاتيح التعديل. |
| حدث ملغى | تُتجاهل أحداث `keydown` التي ضُبطت فيها `defaultPrevented`. |
| تركيب IME | يُتجاهل `isComposing` و`keyCode === 229`. |
| حقول الإدخال والنص والاختيار والمحتوى القابل للتحرير | لا تُعترض الكتابة داخل `<input>` أو `<textarea>` أو `<select>` أو عنصر `contenteditable` متداخل. |
| العناصر الديناميكية | يعيد `MutationObserver` الاستعلام عن العناصر بعد تغيّر العقد الفرعية. |
| الحدث `typeahead-match` | حدث `CustomEvent<TypeaheadMatchDetail>` صاعد يحمل فهرس العنصر المطابق وعنصره واستعلامه. |

## مع التركيز المتنقل

يكمّل البحث بالكتابة و[التركيز المتنقل](/ar/guide/roving-focus) كلٌّ منهما الآخر: يتولى التركيز المتنقل مفاتيح الأسهم ويُبقي موضع تبويب واحدًا، بينما يتولى البحث بالكتابة المحارف المطبوعة. وعندما يشتركان في حاوٍ واحد، تُحدّث المطابقة `tabindex` بالطريقة نفسها: يصبح العنصر المطابق `tabindex="0"` وتصبح بقية العناصر `-1`.

```ts
import { createRovingFocus, createTypeahead } from 'vue-rtl-kit'

const menu = document.querySelector<HTMLElement>('[role="menu"]')!
const roving = createRovingFocus(menu, { selector: '[data-typeahead]', orientation: 'vertical' })
const typeahead = createTypeahead(menu, { selector: '[data-typeahead]' })

// Later: typeahead.destroy(); roving.destroy()
```

استخدم `selector` نفسه للواجهتين لتتفق قائمتا العناصر وفهارس الأحداث. وتزيل كلتاهما مستمعيها ومراقبيها عند استدعاء `destroy()`، كما تُنظّف `useTypeahead` عند إلغاء التركيب.

راجع [مرجع البحث بالكتابة](/ar/api#typeahead) للاطلاع على تواقيع TypeScript الكاملة.
