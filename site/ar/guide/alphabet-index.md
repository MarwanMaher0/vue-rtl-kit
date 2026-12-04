---
title: الفهرس الهجائي
description: جمّع جهات الاتصال العربية واللاتينية بحسب الحرف الأول، وأنشئ شريط تنقّل في Vue بالترتيب الهجائي أو الأبجدي المشرقي.
---

# الفهرس الهجائي

في دليل جهات الاتصال، يظهر «أَحْمَد» و«إبراهيم» تحت `ا`، و«Élodie» تحت `E`، و«١٢ لخدمات التوصيل» تحت `#`. حرف القسم وسيلة للتنقّل، لا تهجئة بديلة؛ اعرض كل اسم كما أُدخل.

يمكنك استخدام `alphabetLetters` و`getInitial` و`groupByInitial` دون Vue، أو استخدام `useAlphabetIndex` لبناء قائمة تفاعلية. استورد الدوال الأربع صراحةً من `vue-rtl-kit`، بما في ذلك عند العمل في Nuxt. تجد التواقيع والأنواع في [مرجع واجهة البرمجة](/ar/api#alphabet-index).

## ترتيب الأقسام {#section-order}

تعيد `alphabetLetters(order?)` الحروف العربية الثمانية والعشرين كلّها، ثم الحروف اللاتينية الكبيرة من `A` إلى `Z`، ثم `#`. لا تتغيّر هذه القائمة بتغيّر البيانات أو لغة الفرز.

| `order` | ترتيب الحروف العربية |
| --- | --- |
| `'hijai'` (الهجائي، وهو الافتراضي) | `ابتثجحخدذرزسشصضطظعغفقكلمنهوي` |
| `'abjadi'` (الأبجدي المشرقي) | `ابجدهوزحطيكلمنسعفصقرشتثخذضظغ` |

تعيد `groupByInitial(items, options?)` الأقسام غير الفارغة فقط، على هيئة `{ letter, items }` ووفق الترتيب أعلاه. وتفرز العناصر داخل كل قسم بحسب نصوصها الأصلية، وفق [قواعد الفرز حسب اللغة](/ar/api#locale-aware-sorting) نفسها التي تستخدمها `sortByLocale`. وعند تساوي مفتاحَي فرز، يبقى العنصران على ترتيبهما الأصلي. يحدّد `locale` لغة الفرز داخل القسم، ويمكن أن يكون وسمًا وفق BCP 47 أو قائمة وسوم مرتّبة حسب الأولوية؛ وقيمته الافتراضية `'en'`. مرّر دالة `key` لاختيار الاسم من كل كائن، أو مرّر السلاسل النصية مباشرةً. لا تتغيّر المصفوفة الأصلية.

```ts
import { groupByInitial } from 'vue-rtl-kit'

const contacts = [
  { name: 'Élodie Samir' },
  { name: 'أحمد ١٠' },
  { name: '١٢ لخدمات التوصيل' },
  { name: 'أحمد ٢' },
]

const sections = groupByInitial(contacts, { locale: 'ar', key: contact => contact.name })
sections.map(({ letter }) => letter) // → ['ا', 'E', '#']
sections[0]?.items.map(({ name }) => name) // → ['أحمد ٢', 'أحمد ١٠']
```

## تحديد الحرف الأول {#initials}

تطبّع `getInitial` النص وفق Unicode، فتتعامل مع الحروف المُركَّبة من حرف وعلامات منفصلة، ومع أشكال العرض العربية. وتتجاهل التشكيل والتطويل والمسافات البيضاء في أول النص، ثم تردّ الحروف الأولى إلى حروف الفهرس الآتية:

| الحرف الأول في النص | حرف الفهرس |
| --- | --- |
| `آ` `أ` `إ` `ٱ` `ٲ` `ٳ` `ٵ` `ء` | `ا` |
| `ؤ` | `و` |
| `ئ` `ى` | `ي` |
| `ة` | `ه` |

ويُردّ الحرف اللاتيني إلى ما يقابله من الحروف الكبيرة `A`–`Z` متى أمكن، فيندرج `É` مثلًا تحت `E`. وتندرج النصوص الفارغة أو التي تبدأ برقم (غربي أو عربي هندي أو فارسي) أو برمز أو بحرف غير مدعوم تحت `#` في نهاية الفهرس بدلًا من استبعادها.

اترك `stripArticle` معطّلًا (وهو الوضع الافتراضي) لأسماء جهات الاتصال ولأي فهرس يتّبع الاسم كما كُتب. أمّا في مسرد المصطلحات مثلًا، فيمكنك ضبط `stripArticle: true` لتجاوز `ال` أو `ٱل` مرة واحدة في أول النص، بشرط أن يليها حرف عربي. ينطبق ذلك على الحروف الشمسية والقمرية. لا تميّز الدالة أسماء الأعلام ولا تستخرج الجذور؛ ويتغيّر القسم وحده، دون الاسم المعروض أو مفتاح الفرز.

```ts
import { getInitial } from 'vue-rtl-kit'

getInitial('  أَحْمَد') // → 'ا'
getInitial('Élodie') // → 'E'
getInitial('۱۲ لخدمات التوصيل') // → '#'
getInitial('الشَّمْس') // → 'ا'
getInitial('الشَّمْس', { stripArticle: true }) // → 'ش'
getInitial('ٱلْقَمَر', { stripArticle: true }) // → 'ق'
```

## شريط للتنقّل في دليل جهات الاتصال {#vue-example}

تقبل `useAlphabetIndex` مصفوفةً أو مرجعًا (`ref`) أو دالة تُرجع المصفوفة. تُمرَّر الخيارات على هيئة كائن عادي أو تفاعلي. يحتوي المرجع المحسوب `sections` على الأقسام غير الفارغة فقط، أما `letters` فيحتوي على جميع رموز التنقّل، ولا تكون `enabled` بقيمة `true` إلا إذا احتوى القسم على عناصر. أبقِ أزرار الأقسام الفارغة ظاهرة، وعطّلها بسمة `disabled` الأصلية. أحط الأسماء بعنصر `<bdi>` حتى تحتفظ الأسماء التي تجمع بين العربية واللاتينية بترتيب قراءتها داخل القائمة.

لا يحدث أي تمرير عند استدعاء `scrollTo(letter)` إلا إذا مرّرت دالة `sectionElement` ضمن الخيارات وأعادت الدالة العنصر المطلوب.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useAlphabetIndex } from 'vue-rtl-kit'

const indexRoot = ref<HTMLElement | null>(null)
const contacts = ref([
  { id: 1, name: 'أَحْمَد Salem' },
  { id: 2, name: 'بدر' },
  { id: 3, name: 'Élodie سمير' },
  { id: 4, name: '١٢ لخدمات التوصيل' },
])
const { sections, letters, scrollTo } = useAlphabetIndex(contacts, {
  key: contact => contact.name,
  locale: 'ar',
  sectionElement: letter => indexRoot.value?.querySelector(`[data-section="${CSS.escape(letter)}"]`),
})
</script>

<template>
  <div ref="indexRoot" dir="rtl" lang="ar">
    <nav aria-label="التنقّل حسب الحرف">
      <button
        v-for="{ letter, enabled } in letters"
        :key="letter"
        type="button"
        :disabled="!enabled"
        :aria-label="letter === '#' ? '# — أسماء أخرى' : undefined"
        @click="scrollTo(letter)"
      >
        {{ letter }}
      </button>
    </nav>

    <section v-for="{ letter, items } in sections" :key="letter" :data-section="letter">
      <h2>{{ letter }}</h2>
      <ul>
        <li v-for="contact in items" :key="contact.id"><bdi>{{ contact.name }}</bdi></li>
      </ul>
    </section>
  </div>
</template>
```

تبحث دالة `sectionElement` في هذا المثال داخل حاوية الفهرس وحدها. تستطيع Vue حساب الفهرس عند العرض على الخادم؛ فلا تُقرأ عناصر DOM أثناء الإعداد أو على الخادم. في المتصفّح، لا تستدعي `scrollTo(letter)` دالة البحث إلا عند طلب الانتقال، ثم تستخدم التمرير الأصلي للمتصفّح بمحاذاة منطقية افتراضية هي `block: 'start'` و`inline: 'nearest'`. ولا تنقل تركيز لوحة المفاتيح.
