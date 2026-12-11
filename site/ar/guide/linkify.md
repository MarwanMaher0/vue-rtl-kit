# الروابط وعناوين URL في النص العربي

تخفق أدوات تحويل الروابط العامة في الفقرات العربية بأربع طرق: تبتلع الفاصلة العربية (`،`) أو علامة الاستفهام (`؟`) داخل الرابط، وتترك أسماء النطاقات العربية بصيغة `xn--` والمسارات العربية بصيغة `%D8%A7%D9%84%D9%82...`، وتسمح لمحارف التحكم بالاتجاه بتمويه عنوان URL، وتُعيد سلاسل HTML خامًا تتطلب استخدام `v-html`.

تتولى `findUrls` و`displayUrl` و`isMixedScriptHost` و`linkifyArabic` و`useLinkify` اكتشاف الروابط وتنسيق عرضها بأمان وفحص التمويه وتقسيم النص إلى مقاطع مهيكلة بزمن خطي ودون أي اعتمادات إضافية.

```ts
import { displayUrl, findUrls, isMixedScriptHost, linkifyArabic } from 'vue-rtl-kit'

findUrls('راجع https://example.com/docs، أو راسل info@example.com؟') // → [{ start: 5, end: 29, url: 'https://example.com/docs', kind: 'url' }, { start: 39, end: 55, url: 'info@example.com', kind: 'email' }]
displayUrl('https://xn--mgbh0fb.xn--mgberp4a5d4ar/%D9%85%D9%82%D8%A7%D9%84') // → '\u2066https://مثال.السعودية/مقال\u2069'
isMixedScriptHost('аpple.com') // → true
linkifyArabic('زر www.example.com، ولا تقبل javascript:alert(1)') // → [{ type: 'text', text: 'زر ' }, { type: 'link', text: '\u2066www.example.com\u2069', href: 'https://www.example.com' }, { type: 'text', text: '، ولا تقبل javascript:alert(1)' }]
```

## قواعد الاكتشاف {#detection}

تعيد `findUrls(text)` مصفوفة `{ start, end, url, kind: 'url' | 'www' | 'email' }[]` بإزاحات UTF-16 حيث يطابق `text.slice(start, end)` قيمة `url`.

| الحد الفاصل | السلوك |
| --- | --- |
| علامات الترقيم العربية (`،`، `؛`، `؟`، `۔`) | يتوقف الرابط قبل علامة الترقيم ليبقى العنوان سليمًا. |
| الأقواس وعلامات التنصيص | يحتفظ بالأقواس المتوازنة داخل المسار مثل روابط ويكيبيديا (`Arabic_(language)`)، ويقصّ الأقواس الخارجية غير المتوازنة (`(https://example.com)`). |
| المسافات والمحارف عديمة العرض | يتوقف عند أي مسافة أو فاصل سطر أو محرف عديم العرض (`U+200B`–`U+200D`، `U+2060`، `U+FEFF`، `U+00AD`). |
| الحروف العربية بعد مضيف لاتيني خالص | يعدّ الحروف العربية الملتصقة بمضيف لاتيني (`https://example.comاليوم` أو `info@example.comأو`) نهايةً للرابط، بينما يُبقي النطاقات العربية الدولية (`https://مثال.السعودية`) والمسارات العربية بعد `/` (`https://ar.wikipedia.org/wiki/القاهرة`). |
| محارف التحكم بالاتجاه المضمّنة | يرفض أي رابط يحتوي على محارف تحكم بالاتجاه (مثل RLO `U+202E` أو RLM `U+200F`) داخل المضيف أو بيانات المستخدم أو المسار، بينما يقبل رابطًا سليمًا محاطًا بعازل خارجي `LRI ... PDI`. |
| البروتوكولات غير المسموح بها | يتجاهل `javascript:` و`data:` و`vbscript:` و`file:` و`ftp:` — ولا يطابق سوى `http` و`https` و`mailto`. |

## العرض الآمن وفحص التمويه {#display-and-security}

تجعل `displayUrl(url, { decode = true, maxLength? })` عناوين URL مقروءة داخل الفقرات العربية دون فتح ثغرات تمويه:

- **تجريد محارف التحكم بالاتجاه**: يحذف كل محارف التحكم بالاتجاه الخام (`U+200E` و`U+200F` و`U+061C` و`U+202A`–`U+202E` و`U+2066`–`U+2069`) من المدخل قبل التنسيق، حتى عند تمرير `decode: false`.
- **فك ترميز RFC 3492 punycode**: يفكّ تسميات `xn--` في TypeScript خالص دون أي اعتماد خارجي. تبقى التسميات المشوّهة أو القيم التي تحوي بعد فكها محارف تحكم بالاتجاه أو محارف تحكم أو تنسيق أو مسافات أو فواصل URL بصيغتها الخام `xn--`.
- **مسارات UTF-8 المرمّزة بالنسبة المئوية**: يفكّ المسارات والاستعلامات والأجزاء العربية عندما يخلو الناتج من محارف التحكم بالاتجاه ومحارف التحكم والتنسيق (`U+200B`–`U+200D`، `U+2060`، `U+FEFF`، `U+00AD`) والمسافات. تُبقَى الشرطة المائلة المرمّزة (`%2F` / `%2f`) وعلامة النسبة المئوية المرمّزة (`%25`) والمسافة المرمّزة (`%20`) خامًا دائمًا، وكذلك فواصل الاستعلام (`%26` و`%3D` و`%23`) داخل سلاسل الاستعلام.
- **عزل الاتجاه**: يغلّف كل ناتج غير فارغ بـ `LRI ... PDI` (`U+2066` … `U+2069` من وحدة `bidi`) حتى لا تنقلب علامات الترقيم والشرطات المائلة داخل الجملة العربية.
- **الاختصار**: عند تمرير `maxLength` بقيمة `1` أو أكثر، يحدّد الطول المرئي بنقاط ترميز Unicode (باستثناء `LRI`/`PDI`) مع `…` دون فصل علامات التشكيل عن حرفها. وتُعامل القيم الأصغر من `1` (مثل `0` أو الأعداد السالبة) كغياب للحدّ حتى لا يصبح الرابط فارغًا.

استخدم `isMixedScriptHost(host)` لتحذير المستخدمين من أسماء النطاقات المتشابهة (IDN homographs). تفكّ الدالة تسميات `xn--` أولًا ثم تعيد `true` إذا اختلطت الحروف من أكثر من خط كتابي واحد (مثل حرف `а` السيريلي مع الحروف اللاتينية في `pple.com`، أو العربي مع اللاتيني)، مع السماح بالتركيبات القياسية أحادية اللغة (اليابانية Han + Hiragana/Katakana والكورية Han + Hangul).

```ts
import { displayUrl, isMixedScriptHost } from 'vue-rtl-kit'

displayUrl('https://\u202eexample.com', { decode: false }) // → '\u2066https://example.com\u2069'
displayUrl('https://example.com/a%2Fb') // → '\u2066https://example.com/a%2Fb\u2069'
displayUrl('https://example.com/%2541') // → '\u2066https://example.com/%2541\u2069'
displayUrl('https://example.com/%E2%80%8B') // → '\u2066https://example.com/%E2%80%8B\u2069'
displayUrl('https://example.com/a%E2%80%AEb') // → '\u2066https://example.com/a%E2%80%AEb\u2069'
displayUrl('https://example.com', { maxLength: 0 }) // → '\u2066https://example.com\u2069'
isMixedScriptHost('xn--pple-43d.com') // → true
isMixedScriptHost('مثال.السعودية') // → false
```

## عرض المقاطع المهيكلة في Vue {#vue}

لا تبني `linkifyArabic(text, options?)` سلسلة HTML أبدًا — بل تعيد `{ type: 'text' | 'link', text, href? }[]` لتعرض الروابط بقوالب Vue العادية دون الحاجة إلى `v-html`. وتغلّف `useLinkify(textRef, options?)` الدالة داخل مرجع محسوب `computed` يعمل بأمان عند العرض على الخادم (SSR).

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { isMixedScriptHost, useLinkify } from 'vue-rtl-kit'

const message = ref('راجع https://xn--mgbh0fb.xn--mgberp4a5d4ar/%D9%85%D9%82%D8%A7%D9%84، أو راسل info@example.com؟')
const segments = useLinkify(message, { protocols: ['https', 'http', 'mailto'] })

function hostWarning(href: string): boolean {
  try {
    return isMixedScriptHost(new URL(href).hostname)
  }
  catch {
    return false
  }
}
</script>

<template>
  <p dir="rtl" lang="ar">
    <template v-for="(seg, i) in segments" :key="i">
      <a
        v-if="seg.type === 'link'"
        :href="seg.href"
        rel="noopener noreferrer"
        :data-mixed-script="hostWarning(seg.href) || undefined"
      >{{ seg.text }}</a>
      <template v-else>{{ seg.text }}</template>
    </template>
  </p>
</template>
```

راجع [مرجع الروابط وعناوين URL](/ar/api#linkify) للاطلاع على التواقيع الكاملة وأنواع الخيارات.
