import { existsSync } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { URL } from 'node:url'
import type { HeadConfig, UserConfig } from 'vitepress'
import { faqs } from './faq'

export const siteBase = '/vue-rtl-kit/'
export const defaultSiteUrl = 'https://marwanmaher0.github.io/vue-rtl-kit/'
const deployment = new URL(process.env.SITE_URL || defaultSiteUrl)
if (!['http:', 'https:'].includes(deployment.protocol) || deployment.username || deployment.password) {
  throw new Error('SITE_URL must be an HTTP(S) deployment URL without credentials')
}
if (deployment.pathname === '/') deployment.pathname = siteBase
if (!deployment.pathname.endsWith('/')) deployment.pathname += '/'
if (deployment.pathname !== siteBase || deployment.search || deployment.hash) {
  throw new Error(`SITE_URL must use the ${siteBase} base without a query or fragment`)
}
export const siteUrl = deployment.href

const metadata: Record<string, { en: [string, string], ar: [string, string] }> = {
  index: {
    en: ['RTL tools for Vue and Nuxt', 'Build bidirectional Vue and Nuxt interfaces with reactive direction, scoped layouts, logical styles, locale formatting, and plain-text isolation.'],
    ar: ['أدوات RTL لتطبيقات Vue وNuxt', 'ابنِ واجهات Vue وNuxt ثنائية الاتجاه بحالة تفاعلية ونطاقات مستقلة وأنماط منطقية وتنسيق حسب اللغة وعزل للنص العادي.'],
  },
  'getting-started': {
    en: ['Getting started with Vue and Nuxt', 'Install vue-rtl-kit from npm, configure the Vue plugin or Nuxt module, and start switching locale and direction.'],
    ar: ['ابدأ مع Vue وNuxt', 'ثبّت حزمة vue-rtl-kit من npm، وأعدّ إضافة Vue أو وحدة Nuxt، وابدأ بتغيير اللغة واتجاه الواجهة.'],
  },
  api: {
    en: ['API reference', 'Explore vue-rtl-kit exports and TypeScript signatures for direction stores, composables, components, bidi utilities, logical styles, and formatting.'],
    ar: ['مرجع الواجهات البرمجية API', 'تعرّف على صادرات vue-rtl-kit وتواقيع TypeScript لمخازن الاتجاه والدوال والمكوّنات وعزل النص والأنماط المنطقية والتنسيق.'],
  },
  'guide/direction-store': {
    en: ['Direction store and pinning', 'Understand reactive RTL/LTR state, locale resolution, direction pinning, document synchronization, SSR attributes, and standalone direction stores.'],
    ar: ['مخزن الاتجاه وتثبيته', 'افهم حالة RTL وLTR التفاعلية وحلّ اللغة وتثبيت الاتجاه ومزامنة المستند وسمات SSR وإنشاء مخزن اتجاه مستقل.'],
  },
  'guide/create-rtl': {
    en: ['createRtl: configure the Vue plugin', 'Configure createRtl options, locale maps, initial direction, document classes, numbering systems, global registration, and store cleanup.'],
    ar: ['إعداد إضافة Vue باستخدام createRtl', 'اضبط خيارات createRtl وخرائط اللغات والاتجاه الأولي وفئات المستند وأنظمة الأرقام والتسجيل العام وتنظيف مخزن الاتجاه.'],
  },
  'guide/use-direction': {
    en: ['useDirection: read and control a scope', 'Read the nearest direction scope with useDirection, update locale or direction, and understand the root store and detached fallback resolution.'],
    ar: ['قراءة نطاق الاتجاه والتحكم به عبر useDirection', 'اقرأ أقرب نطاق اتجاه باستخدام useDirection وغيّر اللغة أو الاتجاه وافهم الرجوع إلى مخزن الجذر أو الحالة المستقلة الافتراضية.'],
  },
  'guide/use-rtl': {
    en: ['useRtl: access the root direction store', 'Access the installed app-level direction store with useRtl, even inside an RtlProvider, and learn when a missing plugin causes an error.'],
    ar: ['الوصول إلى مخزن اتجاه الجذر عبر useRtl', 'استخدم useRtl للوصول إلى مخزن اتجاه التطبيق حتى داخل RtlProvider، وتعرّف على الفرق عن النطاق المحلي والخطأ عند غياب الإضافة.'],
  },
  'guide/use-logical-styles': {
    en: ['useLogicalStyles: direction-aware JavaScript styles', 'Convert logical and physical styles, resolve inline sides, and mirror JavaScript offsets with useLogicalStyles bound to the current direction scope.'],
    ar: ['أنماط JavaScript المتكيفة مع الاتجاه عبر useLogicalStyles', 'حوّل الأنماط المنطقية والمادية وحدّد جانبي البداية والنهاية واعكس إزاحات JavaScript باستخدام useLogicalStyles المرتبطة بالنطاق الحالي.'],
  },
  'guide/use-format': {
    en: ['useFormat: locale-aware numbers, currency, and dates', 'Format numbers, currencies, and dates with scope-aware Intl helpers, numbering-system overrides, optional isolation, and standalone format functions.'],
    ar: ['تنسيق الأرقام والعملات والتواريخ عبر useFormat', 'نسّق الأرقام والعملات والتواريخ بأدوات Intl المرتبطة بلغة النطاق مع تخصيص نظام الأرقام والعزل الاختياري ودوال التنسيق المستقلة.'],
  },
  'guide/number-input': {
    en: ['Localized number input: Arabic digits, separators, and useNumberInput', 'Accept Western, Arabic-Indic, and Persian digits with Arabic decimal and thousands separators, format while typing without caret jumps, clamp min/max on blur, and isolate LTR numbers inside RTL inputs.'],
    ar: ['إدخال الأرقام الموطّنة: الأرقام العربية والفواصل وuseNumberInput', 'اقبل الأرقام الغربية والعربية الهندية والفارسية والفاصلتين العربيتين، ونسّق أثناء الكتابة دون قفز المؤشر، واحصر القيمة بين الحدين عند فقدان التركيز مع عزل العدد داخل حقول RTL.'],
  },
  'guide/range-slider': {
    en: ['RTL range slider: one or two thumbs with useRangeSlider', 'Build custom horizontal and vertical sliders in Vue with accessible thumb props, pointer drag, mirrored horizontal arrow keys, and an optional minimum gap between values.'],
    ar: ['شريط تمرير القيم في RTL: مقبض واحد أو مقبضان عبر useRangeSlider', 'أنشئ أشرطة تمرير أفقية ورأسية في Vue مع سمات ميسّرة للمقابض، والسحب بالمؤشر، وأسهم أفقية تنعكس في RTL، وفاصل أدنى اختياري بين القيم.'],
  },
  'guide/time-input': {
    en: ['Time input for Arabic and RTL forms: parseTimeInput and useTimeInput', 'Read ٣:٣٠ م, 330, 3.30 p.m. and period words like عصرًا as times, format them back with the locale hour cycle and Arabic-Indic digits, and step them with arrow keys in an SSR-safe time field.'],
    ar: ['إدخال الوقت في النماذج العربية عبر parseTimeInput وuseTimeInput', 'اقرأ ٣:٣٠ م و330 و3.30 p.m. وكلمات مثل عصرًا أوقاتًا، وأعد تنسيقها بنظام ساعات اللغة والأرقام العربية الهندية، وغيّرها بالأسهم في حقل وقت آمن مع SSR.'],
  },
  'guide/otp': {
    en: ['One-time codes and PINs: SMS extraction and useOtpInput', 'Extract exact-length OTP codes from Arabic and English SMS messages in any digit system, normalize code input, and build visual left-to-right split code boxes inside RTL forms with useOtpInput.'],
    ar: ['رموز التحقق وأرقام PIN: الاستخراج من SMS وuseOtpInput', 'استخرج رموز التحقق بالطول الدقيق من رسائل SMS العربية والإنجليزية بأي نظام أرقام، وطبّع الإدخال، وابنِ خانات مقسّمة من اليسار إلى اليمين داخل نماذج RTL عبر useOtpInput.'],
  },
  'guide/sms-counter': {
    en: ['SMS segment counter: GSM-7, Unicode, and SmsCounter', 'Estimate SMS segments for Arabic and English drafts, see which characters force Unicode, and show a localized counter in a Vue composer.'],
    ar: ['عدّاد أجزاء رسائل SMS: ترميز GSM-7 وUnicode', 'قدّر عدد أجزاء رسائل SMS العربية والإنجليزية، وحدّد المحارف التي تستلزم Unicode، واعرض عدّادًا بلغة الواجهة في محرّر رسائل Vue.'],
  },
  'guide/plural': {
    en: ['Plural counts: Arabic nouns that agree with the number', 'Pick the six CLDR Arabic plural categories, fill {n} with isolated locale-formatted digits, and keep cart labels grammatical with formatCount and usePluralize.'],
    ar: ['صيغ الجمع: أسماء عربية تطابق العدد', 'اختر فئات الجمع الست وفق CLDR، واملأ {n} بأرقام محلية معزولة، وأبقِ تسميات السلة سليمة عبر formatCount وusePluralize.'],
  },
  'guide/format-ordinal': {
    en: ['formatOrdinal: Arabic ranks, steps, and floors', 'Spell out Arabic ordinals for ranks, steps, and floors, or use localized digits with formatOrdinal.'],
    ar: ['تنسيق الأعداد الترتيبية عبر formatOrdinal', 'نسّق الأعداد الترتيبية للمراتب والخطوات والطوابق بالحروف العربية أو بالأرقام المحلية باستخدام formatOrdinal.'],
  },
  'guide/words': {
    en: ['Arabic words (tafqit): numbers and currency amounts', 'Spell integers and monetary amounts in Modern Standard Arabic words with gender agreement, exact decimal rounding, 10 built-in currencies, and useArabicWords.'],
    ar: ['تفقيط الأرقام والمبالغ بالعربية الفصحى', 'حوّل الأعداد الصحيحة والمبالغ المالية إلى كلمات عربية فصيحة مع مطابقة الجنس والتقريب الدقيق وعشر عملات مدمجة عبر numberToArabicWords وamountToArabicWords وuseArabicWords.'],
  },
  'guide/number-words-parse': {
    en: ['Parsing Arabic number words: voice, OCR and chat text', 'Parse Arabic number words back into numbers and currency amounts with parseArabicNumberWords, parseArabicAmount and useArabicNumberWords: MSA and spoken dialects, fractions, decimals, negatives and mixed digits.'],
    ar: ['تحليل كلمات الأعداد العربية: الصوت وOCR والمحادثة', 'حلّل كلمات الأعداد العربية إلى أرقام ومبالغ عبر parseArabicNumberWords وparseArabicAmount وuseArabicNumberWords: الفصحى واللهجات المنطوقة والكسور والعشريات والسالب والأرقام المختلطة.'],
  },
  'guide/fonts': {
    en: ['Arabic web fonts in Vue and Nuxt', 'Build an Arabic font stack, serve WOFF2 subsets with unicode-range and reduce layout shifts with a metric-adjusted fallback and SSR head tags.'],
    ar: ['خطوط الويب العربية في Vue وNuxt', 'اختر خطوطًا بديلة للنص العربي، وحمّل ملفات WOFF2 حسب نطاق المحارف، واضبط مقاييس الخط المحلي لتقليل تغيّر التخطيط عند تحميل خط الويب.'],
  },
  'guide/speech': {
    en: ['Arabic text to speech in Vue with the Web Speech API', 'Add a read-aloud button with useArabicSpeech. Select an Arabic voice, prepare numbers and dates for playback, and handle devices without an Arabic voice.'],
    ar: ['قراءة النص العربي بصوت مسموع في Vue', 'أضف زر قراءة باستخدام useArabicSpeech وواجهة Web Speech API. اختر صوتًا عربيًا وهيّئ الأعداد والتواريخ للنطق وتعامل مع الأجهزة التي لا توفّر صوتًا عربيًا.'],
  },
  'guide/bidi-text': {
    en: ['BidiText: isolate mixed-direction plain text', 'Use BidiText for simplified plain-text bidi run isolation with bdi elements or Unicode characters; learn its props, strategies, and rich-markup limits.'],
    ar: ['عزل النص العادي مختلط الاتجاهات عبر BidiText', 'استخدم BidiText لعزل مبسط لمقاطع النص العادي بعناصر bdi أو محارف Unicode، وتعرّف على خصائصه واستراتيجياته وحدوده مع الوسوم الغنية.'],
  },
  'guide/text-helpers': {
    en: ['Plain-text bidi and locale helpers', 'Use standalone string helpers to isolate text, split bidi runs, detect direction, strip controls, and resolve locale direction.'],
    ar: ['دوال النص ثنائي الاتجاه واللغة', 'استخدم دوال نص مستقلة لعزل النص وتقسيم مقاطع الاتجاه وكشف الاتجاه وإزالة محارف التحكم واستنتاج اتجاه اللغة.'],
  },
  'guide/punctuation': {
    en: ['Arabic punctuation in pasted text and Vue forms', 'Localize Arabic sentence marks, numeric separators and paired quotes without changing URLs or English phrases. Review edits before applying them in Vue.'],
    ar: ['علامات الترقيم العربية في النص المنسوخ ونماذج Vue', 'صحّح علامات الترقيم وفواصل الأعداد وأزواج الاقتباس دون تغيير الروابط والعبارات الإنجليزية. عاين التعديلات قبل تطبيقها في Vue.'],
  },
  'guide/text-fix': {
    en: ['Arabic text cleanup: review and fix pasted text', 'Find letter variants, lookalikes and invisible controls in pasted text. Review edits in Vue or clean on blur while preserving Persian and Urdu spelling.'],
    ar: ['مراجعة النص العربي المنسوخ وتنظيفه', 'اكتشف أشكال الحروف البديلة والمحارف المتشابهة وعلامات الاتجاه الخفية في النص المنسوخ. راجع التعديلات في Vue أو طبّقها عند مغادرة الحقل مع مراعاة الفارسية والأردية.'],
  },
  'guide/harakat': {
    en: ['Arabic harakat: strip, inspect and normalize tashkeel', 'Strip harakat while keeping selected marks, tatweel or Quranic annotations; inspect vowelling coverage, missing sun-letter shadda and UTF-16 issue offsets; normalize shadda order with useHarakat.'],
    ar: ['الحركات والتشكيل العربي: الإزالة والفحص والتوحيد', 'أزل التشكيل مع إبقاء علامات مختارة أو التطويل أو الضبط القرآني، وافحص نسبة التشكيل والشدّة الشمسية الناقصة ومواضع الأخطاء بوحدات UTF-16، ووحّد ترتيب الشدّة عبر useHarakat.'],
  },
  'guide/list-markers': {
    en: ['Arabic list markers: abjad numerals and hijai letters', 'Number Arabic clauses with abjad numerals or hijai letters using toAbjad, fromAbjad, listMarker, and counterStyleCss, and apply them to a Vue list with the v-arabic-list directive so each marker and its punctuation sit on the correct side in RTL.'],
    ar: ['علامات القوائم العربية: الأعداد الأبجدية والحروف الهجائية', 'رقّم بنود المستندات العربية بالأعداد الأبجدية أو الحروف الهجائية عبر toAbjad وfromAbjad وlistMarker وcounterStyleCss، وطبّقها على قائمة Vue بالتوجيه v-arabic-list لتقع كل علامة وترقيمها في الجهة الصحيحة في RTL.'],
  },
  'guide/text-diff': {
    en: ['Text diffs: review edits to Arabic text', 'Compare Arabic revisions word by word with diffText and diffStats: ignore tashkeel, tatweel, alef variants and local digits, keep graphemes and ZWJ emoji intact, and render isolated ins and del in logical RTL order with TextDiff and useTextDiff.'],
    ar: ['فروق النص: مراجعة التعديلات على النص العربي', 'قارن المراجعات العربية كلمة بكلمة عبر diffText وdiffStats: تجاهل التشكيل والتطويل وأشكال الألف والأرقام المحلية، وأبقِ العناقيد ومتتاليات ZWJ سليمة، واعرض ins وdel معزولة بالترتيب المنطقي في RTL عبر TextDiff وuseTextDiff.'],
  },
  'guide/snippet': {
    en: ['Search result snippets with highlighted Arabic matches', 'Cut a short excerpt around search matches with buildSnippet, useSnippet and HighlightText: folded Arabic matching, cuts that never split a letter from its harakat, word boundaries, and ellipses that stay on the correct side in RTL.'],
    ar: ['مقتطفات نتائج البحث مع إبراز المطابقات العربية', 'اقصص مقتطفًا قصيرًا حول مطابقات البحث عبر buildSnippet وuseSnippet وHighlightText: مطابقة عربية موحَّدة، وقصّ لا يفصل الحرف عن حركاته، وحدود كلمات، وعلامات حذف تبقى في الجهة الصحيحة في RTL.'],
  },
  'guide/kashida': {
    en: ['Kashida justification for Arabic headings', 'Fit a single-line Arabic heading to its width with useKashidaJustify. Learn where tatweel can extend a join without breaking lam-alef or separating a diacritic.'],
    ar: ['ضبط عرض العناوين العربية بالكشيدة', 'اضبط عرض عنوان عربي من سطر واحد باستخدام useKashidaJustify، وتعرّف على مواضع التطويل التي تحافظ على اتصال الحروف واللام ألف والتشكيل.'],
  },
  'guide/truncate-text': {
    en: ['truncateText: grapheme-safe truncation', 'Shorten Arabic, Persian, Hebrew, and emoji text by grapheme clusters or words without splitting tashkeel, ZWJ sequences, or flags, and keep the ellipsis at the logical end.'],
    ar: ['الاختصار الآمن للنص عبر truncateText', 'اختصر النصوص العربية والفارسية والعبرية والرموز التعبيرية بعناقيد المحارف أو الكلمات دون فصل التشكيل أو متتاليات ZWJ أو الأعلام، وأبقِ علامة الحذف في النهاية المنطقية.'],
  },
  'guide/reading-time': {
    en: ['Reading time for Arabic and mixed-script content', 'Count Arabic, Persian, Urdu, Hebrew, and Latin words across tashkeel, tatweel, clitics, Arabic punctuation, numbers, URLs, and emails; strip HTML without a DOM; use script-based reading speeds and Arabic plural badges with useReadingTime.'],
    ar: ['وقت القراءة للنصوص العربية والمختلطة', 'عدّ الكلمات العربية والفارسية والأردية والعبرية واللاتينية مع التشكيل والتطويل واللواصق والترقيم العربي والأرقام والروابط، وجرّد HTML دون DOM، وقدّر وقت القراءة حسب الخط مع صيغ الجمع العربية عبر useReadingTime.'],
  },
  'guide/keywords': {
    en: ['Keywords for Arabic content', 'Tokenize Arabic text with offsets, strip clitics with a light stemmer, filter 120+ Arabic stopwords, and rank keywords by frequency and early occurrence with extractKeywords and the SSR-safe useKeywords.'],
    ar: ['الكلمات المفتاحية للمحتوى العربي', 'قسّم النص العربي إلى كلمات بإزاحات داخل النص الأصلي، وأزل اللواصق بمجذّر خفيف، واستبعد أكثر من 120 كلمة توقّف عربية، ورتّب الكلمات المفتاحية حسب التكرار وبكارة الظهور عبر extractKeywords والدالة الآمنة مع SSR useKeywords.'],
  },
  'guide/fuzzy': {
    en: ['Fuzzy matching for Arabic search boxes', 'Tolerate Arabic typos with a weighted Damerau-Levenshtein distance: cheap alef, ya and ta marbuta variants, free harakat and tatweel, 0..1 scores, ranked lists with highlight ranges, did-you-mean, and the SSR-safe useFuzzyMatch.'],
    ar: ['المطابقة التقريبية لصناديق البحث العربية', 'تسامح مع الأخطاء الإملائية العربية بمسافة Damerau-Levenshtein موزونة: أشكال الألف والياء والتاء المربوطة بتكلفة منخفضة، والتشكيل والتطويل مجانًا، ودرجات بين 0 و1، وقوائم مرتّبة بنطاقات تمييز، وتلميح «هل تقصد»، والدالة الآمنة مع SSR useFuzzyMatch.'],
  },
  'guide/slugify': {
    en: ['slugify and useSlug: URL slugs for Arabic titles', 'Build URL slugs that keep Arabic letters: strip tashkeel, tatweel, and bidi controls, fold alef forms, unify digits, or write ASCII with a documented table.'],
    ar: ['أسماء لطيفة للعناوين العربية عبر slugify وuseSlug', 'أنشئ أسماء لطيفة للروابط تحتفظ بالحروف العربية: احذف التشكيل والتطويل ومحارف الاتجاه، ووحّد أشكال الألف والأرقام، أو اكتبها بحروف ASCII وفق جدول موثّق.'],
  },
  'guide/layout': {
    en: ['Wrong keyboard layout: convertLayout and useLayoutFix', 'Detect search text typed on the wrong keyboard layout, convert it between US QWERTY and Arabic (101) key by key, and show a did-you-mean hint with useLayoutFix.'],
    ar: ['تخطيط لوحة المفاتيح الخاطئ: convertLayout وuseLayoutFix', 'اكتشف النص المكتوب بتخطيط لوحة مفاتيح خاطئ، وحوّل بين الأمريكي QWERTY والعربية (101) مفتاحًا بمفتاح، واعرض تلميح «هل تقصد» عبر useLayoutFix.'],
  },
  'guide/romanize': {
    en: ['romanizeArabic and useRomanize: Arabic names in Latin letters', 'Write Arabic names in Latin letters for passports, bank transfers and shipping labels: the ICAO Doc 9303 passport table or a readable Abd al-Aziz spelling.'],
    ar: ['كتابة الأسماء العربية بالحروف اللاتينية عبر romanizeArabic', 'اكتب الأسماء العربية بحروف لاتينية لجواز السفر والحوالة المصرفية وملصق الشحن: جدول ICAO 9303 لجوازات السفر أو تهجئة مقروءة مثل Abd al-Aziz.'],
  },
  'guide/initials': {
    en: ['Initials for avatars: Arabic names, the definite article, and useInitials', 'Pick the initials of an avatar from Arabic, Latin and mixed names with getInitials: drop the definite article, keep Abd and Abu compounds in one unit, remove tashkeel, tatweel and bidi marks, and follow a name field with useInitials.'],
    ar: ['الحروف الأولى للصور الرمزية: الأسماء العربية وأداة التعريف وuseInitials', 'اختر الحرفين الأولين لصورة رمزية من أسماء عربية ولاتينية ومختلطة عبر getInitials: أسقط أداة التعريف، وأبقِ تركيبَي عبد وأبو وحدةً واحدة، واحذف التشكيل والتطويل ومحارف الاتجاه، وتابع حقل الاسم بـuseInitials.'],
  },
  'guide/personname': {
    en: ['Arabic full names: split, rebuild and sort with parseArabicName', 'Split Arabic full names into given name, father, grandfather and family name with bin, ibn, abu, umm, abd and al- rules for Gulf, Levant, Egypt and Maghreb styles, rebuild them with bidi isolates and sort by family name.'],
    ar: ['الأسماء العربية الكاملة: التقسيم وإعادة البناء والترتيب عبر parseArabicName', 'قسّم الاسم العربي الكامل إلى الاسم والأب والجد والعائلة بقواعد بن وأبو وأم وعبد وال لأنماط الخليج والشام ومصر والمغرب، وأعد بناءه بعزل الاتجاه، ورتّب الأسماء باسم العائلة.'],
  },
  'guide/format-duration': {
    en: ['formatDuration: Arabic plural forms and digits', 'Format video lengths, delivery estimates, and timers with the dual, 3-10, and 11+ plural forms and Arabic-Indic or Western digits, with a fallback when Intl.DurationFormat is missing.'],
    ar: ['تنسيق المدد الزمنية عبر formatDuration', 'نسّق مدة الفيديو وموعد التوصيل والمؤقّت بصيغ المثنى والجمع الصحيحة وبالأرقام العربية الهندية أو الغربية، مع بديل يعمل عند غياب Intl.DurationFormat.'],
  },
  'guide/phone-numbers': {
    en: ['Phone numbers: normalize, validate, and isolate', 'Normalize Arabic-Indic and Persian digits, validate mobile and fixed numbers across SA, AE, KW, QA, BH, OM, EG, and JO, and keep the plus sign on the left with LRI...PDI.'],
    ar: ['أرقام الهاتف: التطبيع والتحقق وعزل الاتجاه', 'طبّع الأرقام العربية الهندية والفارسية وتحقق من أرقام الجوال والثابت في SA وAE وKW وQA وBH وOM وEG وJO مع إبقاء علامة + على اليسار عبر LRI...PDI.'],
  },
  'guide/iban': {
    en: ['IBANs: validation and display in RTL forms', 'Accept Arabic-Indic and Persian digits, check IBAN lengths and MOD-97 checksums for 21 countries, and display grouped IBANs left to right with useIban.'],
    ar: ['التحقق من الآيبان وعرضه في النماذج العربية', 'اقبل الأرقام العربية الهندية والفارسية، وتحقق من طول الآيبان وباقي القسمة على 97 في 21 دولة، واعرض مجموعاته من اليسار إلى اليمين باستخدام useIban.'],
  },
  'guide/address': {
    en: ['Postal addresses: Arab line orders, Saudi short codes, and validation', 'Format country-aware Arab postal addresses for SA, AE, EG, JO, KW, QA, BH, OM, and MA, parse Saudi short addresses, validate postal codes, and build checkout forms with useAddress.'],
    ar: ['العناوين البريدية: تنسيق عربي وتحليل العنوان المختصر والتحقق من الرمز البريدي', 'نسّق العناوين البريدية حسب قواعد السعودية والإمارات ومصر والأردن والكويت وقطر والبحرين وعُمان والمغرب، وحلّل العنوان الوطني المختصر وتحقق من الرموز البريدية مع useAddress.'],
  },
  'guide/national-id': {
    en: ['National IDs: validate, parse, and isolate in RTL forms', 'Normalize Arabic-Indic and Persian digits, validate Saudi, Emirati, Egyptian, and Kuwaiti national IDs, extract encoded fields, and display grouped numbers left to right with useNationalId.'],
    ar: ['أرقام الهوية الوطنية: التحقق والاستخراج والعرض في النماذج العربية', 'طبّع الأرقام العربية الهندية والفارسية، وتحقق من أرقام الهوية السعودية والإماراتية والمصرية والكويتية، واستخرج الحقول المضمّنة واعرضها معزولة الاتجاه عبر useNationalId.'],
  },
  'guide/plates': {
    en: ['Vehicle plates: Saudi and Egyptian normalization, bidi display, and usePlateInput', 'Normalize Saudi and Egyptian vehicle plates across Arabic and Latin letters, Arabic-Indic and Persian digits, and either group order, format with bidi isolates, compare across scripts, and bind Vue inputs with usePlateInput without moving the caret.'],
    ar: ['لوحات المركبات: تطبيع اللوحات السعودية والمصرية وعرضها المعزول عبر usePlateInput', 'طبّع لوحات المركبات السعودية والمصرية عبر الحروف العربية واللاتينية والأرقام الهندية والفارسية بأي ترتيب، ونسّقها معزولة الاتجاه، وقارنها عبر الخطوط، واربطها بحقول Vue عبر usePlateInput دون تحريك المؤشر.'],
  },
  'guide/csv-import': {
    en: ['CSV import from Arabic spreadsheets: Windows-1256, delimiters, headers, and useCsvImport', 'Import CSV files saved by Arabic Excel: decode Windows-1256, UTF-8 and UTF-16, sniff the comma, semicolon, tab or Arabic comma, match Arabic and English headers through tashkeel and alef forms, read Arabic-Indic numbers, and preview rows with useCsvImport.'],
    ar: ['استيراد CSV من جداول البيانات العربية: Windows-1256 والفواصل والعناوين وuseCsvImport', 'استورد ملفات CSV التي يحفظها Excel العربي: فك ترميز Windows-1256 و UTF-8 و UTF-16، واستنتج الفاصل بين الفاصلة والفاصلة المنقوطة وعلامة الجدولة والفاصلة العربية، وطابق العناوين العربية والإنجليزية مع اختلاف التشكيل وأشكال الألف، واقرأ الأرقام العربية الهندية، وعاين الصفوف عبر useCsvImport.'],
  },
  'guide/csv-export': {
    en: ['CSV export for Arabic Excel: UTF-8 BOM, delimiters, formula guard, and useCsvExport', 'Export admin tables to CSV that Arabic Excel opens cleanly: a UTF-8 byte order mark, the comma or semicolon a locale expects, RFC 4180 quoting, OWASP formula-injection guarding that keeps negative numbers, leading zeros kept as text, ISO dates, a safe Arabic download filename, and useCsvExport.'],
    ar: ['تصدير CSV إلى Excel العربي: علامة UTF-8 والفواصل وحماية الصيغ وuseCsvExport', 'صدّر جداول الإدارة إلى CSV يفتحه Excel العربي سليمًا: علامة ترتيب بايتات UTF-8، والفاصلة أو الفاصلة المنقوطة التي تتوقعها اللغة، وتنصيص RFC 4180، وحماية من حقن الصيغ وفق OWASP تُبقي الأعداد السالبة، وأصفار بادئة محفوظة نصًا، وتواريخ ISO، واسم تنزيل عربي آمن، وuseCsvExport.'],
  },
  'guide/prayer': {
    en: ['Prayer times and Qibla for a mosque timetable', 'Calculate the five prayer times and sunrise, choose twilight and Asr rules, and show the next prayer with a live Vue countdown in the mosque’s time zone.'],
    ar: ['مواقيت الصلاة واتجاه القبلة للمسجد', 'احسب مواقيت الصلوات الخمس والشروق، واختر طريقة حساب الشفق والعصر، واعرض الوقت المتبقي للصلاة التالية بتوقيت المسجد في مكوّن Vue.'],
  },
  'guide/workweek': {
    en: ['Workweek and business days: Arab weekends, holidays, and useBusinessDays', 'Compute Arab-region weekends, first day of week, observed holidays, and DST-safe business days across SA, AE, EG, JO, KW, QA, BH, OM, and MA with addBusinessDays and useBusinessDays.'],
    ar: ['أيام العمل والعطلات الأسبوعية: جداول الدول العربية والإجازات وuseBusinessDays', 'احسب العطلة الأسبوعية وبداية الأسبوع وأيام العمل عبر المناطق الزمنية والإجازات المعتمدة للسعودية والإمارات ومصر والأردن والكويت وقطر والبحرين وعُمان والمغرب مع addBusinessDays وuseBusinessDays.'],
  },
  'guide/hijri': {
    en: ['Hijri dates: Umm al-Qura conversion and dual Gregorian dates', 'Convert Gregorian dates to Umm al-Qura, civil, or tabular Hijri dates with toHijri, fromHijri, hijriMonthLength, formatHijri, and the reactive useHijriDate composable.'],
    ar: ['التواريخ الهجرية: تحويل أم القرى والتاريخان المتجاوران', 'حوّل التواريخ الميلادية إلى الهجرية بتقويم أم القرى أو المدني أو الفلكي عبر toHijri وfromHijri وhijriMonthLength وformatHijri، واعرض التاريخين مع useHijriDate.'],
  },
  'guide/occasions': {
    en: ['Islamic occasions: Ramadan, Eid and Hijri holiday dates', 'Get the Gregorian dates of Ramadan, Eid al-Fitr, Eid al-Adha, Arafat, Ashura and the Hijri new year with occasionsInYear, nextOccasion, ramadanInfo and useOccasions, with an offset for the local moon sighting.'],
    ar: ['المناسبات الإسلامية: تواريخ رمضان والعيدين والمناسبات الهجرية', 'احصل على التواريخ الميلادية لرمضان وعيد الفطر وعيد الأضحى ويوم عرفة وعاشوراء ورأس السنة الهجرية عبر occasionsInYear وnextOccasion وramadanInfo وuseOccasions، مع إزاحة تتابع رؤية الهلال المحلية.'],
  },
  'guide/calendar-grid': {
    en: ['Calendar grid: Hijri and Gregorian date picker months in RTL', 'Build a date picker month grid for Umm al-Qura or Gregorian months with buildMonthGrid, move focus with arrow keys that swap in RTL using moveFocus, and render an accessible grid table with a roving tabindex using the useCalendarGrid composable.'],
    ar: ['شبكة التقويم: أشهر منتقي التاريخ الهجري والميلادي في RTL', 'ابنِ شبكة شهر لمنتقي التاريخ بتقويم أم القرى أو الميلادي عبر buildMonthGrid، وحرّك التركيز بأسهم تتبادل في RTL عبر moveFocus، واعرض جدول شبكة ميسّرًا مع tabindex متنقل عبر الدالة التركيبية useCalendarGrid.'],
  },
  'guide/date-range': {
    en: ['Date range selection in RTL: RangeCalendar and useDateRange', 'Select Gregorian and Hijri date ranges with logical border-radius edges, country week-start presets, Arabic plural announcements via Intl, RTL arrow keys, and the RangeCalendar component.'],
    ar: ['اختيار نطاق التاريخ في RTL: RangeCalendar وuseDateRange', 'اختر نطاقات التاريخ الميلادية والهجرية بحواف دائرية منطقية واختصارات بداية الأسبوع للبلد وإعلانات بصيغ الجمع العربية عبر Intl وأسهم تتبع RTL ومكوّن RangeCalendar.'],
  },
  'guide/date-phrases': {
    en: ['Arabic date phrases: relative days, times, and Hijri months', 'Parse dates and colloquial times like الساعة ٩ ونص الصبح in Standard, Egyptian, and Gulf Arabic, and show a live Vue preview.'],
    ar: ['عبارات التاريخ بالعربية: الأيام النسبية والأوقات والأشهر الهجرية', 'استخرج التواريخ والأوقات مثل الساعة ٩ ونص الصبح بالفصحى واللهجتين المصرية والخليجية، واعرض معاينة تفاعلية في Vue.'],
  },
  'guide/zatca': {
    en: ['ZATCA QR codes: Fatoora phase 1 TLV payloads for Saudi invoices', 'Build and read the Base64 TLV text of a Saudi simplified tax invoice QR code with UTF-8 byte lengths for Arabic seller names, validate the VAT number, check VAT against the total, and follow a reactive invoice with useZatcaQr.'],
    ar: ['رمز QR للفاتورة الضريبية السعودية: نص TLV للمرحلة الأولى من «فاتورة»', 'أنشئ نص Base64 بصيغة TLV لرمز QR في الفاتورة الضريبية المبسطة واقرأه، بأطوال محسوبة ببايتات UTF-8 لأسماء البائعين العربية، وتحقق من الرقم الضريبي وطابق الضريبة مع الإجمالي، وتابع فاتورة تفاعلية عبر useZatcaQr.'],
  },
  'guide/tags': {
    en: ['Hashtags and mentions in Arabic social text', 'Find, count and render Arabic hashtags and mentions with findTags, normalizeTag, countTags, tagSegments, and useTags: tashkeel, underscores and ZWNJ kept inside a tag, the Arabic comma left out, emails and URL fragments skipped, and the sign kept at the start of each tag in RTL and LTR paragraphs.'],
    ar: ['الوسوم والإشارات في النصوص العربية', 'ابحث عن وسوم المنشورات العربية وإشاراتها وعدّها واعرضها عبر findTags وnormalizeTag وcountTags وtagSegments وuseTags: مع الاحتفاظ بالتشكيل والشرطة السفلية ومحرف عدم الوصل داخل الوسم، وترك الفاصلة العربية خارجه، وتخطي البريد الإلكتروني وأجزاء الروابط، وإبقاء العلامة في بداية كل وسم في فقرات RTL وLTR.'],
  },
  'guide/file-sizes': {
    en: ['formatFileSize: Arabic file size units and digits', 'Format upload and download sizes with si and iec units, Arabic unit names and plural forms, Arabic-Indic or Western digits, and Latin IEC symbols that stay left to right inside RTL text.'],
    ar: ['تنسيق أحجام الملفات عبر formatFileSize', 'نسّق أحجام الرفع والتنزيل بوحدات si وiec وأسماء الوحدات العربية وصيغ جمعها وبالأرقام العربية الهندية أو الغربية، مع رموز IEC لاتينية تبقى من اليسار إلى اليمين داخل النص العربي.'],
  },
  'guide/validation': {
    en: ['Arabic and English form validation messages', 'Format form errors with the right Arabic plurals and digits, isolate Latin field labels, and connect Vue forms to Zod and vee-validate without extra dependencies.'],
    ar: ['رسائل التحقق من صحة النماذج بالعربية والإنجليزية', 'اعرض أخطاء الحقول بصيغ الجمع والأرقام المناسبة واعزل أسماء الحقول اللاتينية، واربط نماذج Vue بمكتبتي Zod وvee-validate دون اعتماديات إضافية.'],
  },
  'guide/money': {
    en: ['Money in Arab currencies: Arabic names, minor digits and cash rounding', 'Format and parse SAR, KWD, EGP, IQD and 16 more currencies with Arabic unit and subunit names in the right number form, 3-digit dinars, cash rounding and exact minor units with formatMoney, parseMoney and useMoney.'],
    ar: ['المبالغ بالعملات العربية: الأسماء والخانات العشرية والتقريب النقدي', 'نسّق المبالغ واقرأها بالريال والدينار والجنيه وست عشرة عملة أخرى، بأسماء الوحدات والأجزاء في صيغة العدد الصحيحة وخانات الدينار الثلاث والتقريب النقدي ووحدات صغرى دقيقة عبر formatMoney وparseMoney وuseMoney.'],
  },
  'guide/filenames': {
    en: ['Safe file names for Arabic uploads and downloads', 'Stop right-to-left override spoofing, keep Arabic letters, avoid Windows reserved names and cut names by UTF-8 bytes with inspectFilename, sanitizeFilename, displayFilename and useFileName.'],
    ar: ['أسماء ملفات آمنة للرفع والتنزيل بالعربية', 'امنع تضليل الامتداد بمحارف تجاوز الاتجاه، واحتفظ بالحروف العربية، وتجنّب أسماء Windows المحجوزة، واقصص الأسماء ببايتات UTF-8 عبر inspectFilename وsanitizeFilename وdisplayFilename وuseFileName.'],
  },
  'guide/units': {
    en: ['Quantities and units: parse, convert and format in Arabic', 'Read quantities such as ٥ كم, 3 kilo and 2.5 feddan, convert between 26 units including the feddan and the dunam, and write them with Arabic plural forms and digits using parseQuantity, convertQuantity, formatQuantity and useQuantity.'],
    ar: ['الكميات والوحدات: قراءتها وتحويلها وتنسيقها بالعربية', 'اقرأ كميات مثل ٥ كم و3 kilo و2.5 feddan، وحوّل بين 26 وحدة منها الفدان والدونم، واكتبها بصيغ الجمع والأرقام العربية عبر parseQuantity وconvertQuantity وformatQuantity وuseQuantity.'],
  },
  'guide/rtl-provider': {
    en: ['RtlProvider: nested direction and locale scopes', 'Create independent RTL or LTR subtrees with RtlProvider, local direction controls, locale inheritance, DOM isolation, and renderless scope options.'],
    ar: ['نطاقات اتجاه ولغة متداخلة عبر RtlProvider', 'أنشئ أجزاء RTL أو LTR مستقلة باستخدام RtlProvider مع تحكم محلي بالاتجاه ووراثة اللغة وعزل DOM وخيار العمل دون عنصر حاوٍ.'],
  },
  'guide/v-rtl': {
    en: ['v-rtl: element direction directive', 'Set element direction with v-rtl arguments, modifiers, or reactive bindings, add Unicode isolation, and preserve SSR attributes and unmount cleanup.'],
    ar: ['تحديد اتجاه العناصر بالتوجيه v-rtl', 'حدّد اتجاه العناصر بمعاملات v-rtl أو معدّلاته أو قيمه التفاعلية، وأضف عزل Unicode مع دعم سمات SSR واستعادة القيم عند الإزالة.'],
  },
  'guide/v-digits': {
    en: ['v-digits: normalize digits in form fields', 'Accept Western, Arabic-Indic, and Persian digits in Vue form fields. Choose the digits v-model receives and preserve the caret during editing.'],
    ar: ['توحيد الأرقام في حقول الإدخال باستخدام v-digits', 'اقبل الأرقام الغربية والهندية والفارسية في حقول Vue. اختر شكل الأرقام التي تصل إلى v-model مع الحفاظ على موضع المؤشر أثناء الكتابة.'],
  },
  'guide/v-auto-dir': {
    en: ['v-auto-dir: automatic direction for editable text', 'Set the direction of Vue text fields from the first strong character. Choose a fallback, update on change, or opt into start alignment.'],
    ar: ['تحديد اتجاه حقول النص باستخدام v-auto-dir', 'اضبط اتجاه حقول النص في Vue بحسب أول محرف قوي، واختر اتجاهًا احتياطيًا أو التحديث عند اعتماد التعديل أو المحاذاة إلى بداية السطر.'],
  },
  'guide/clipboard': {
    en: ['Copying bidirectional text to the clipboard', 'Choose which direction controls to copy with v-copy, copyText, or sanitizeOnCopy, and announce the result of a copy button in the language of your interface.'],
    ar: ['نسخ النص ثنائي الاتجاه إلى الحافظة', 'اختر محارف الاتجاه التي تبقى عند نسخ النص باستخدام v-copy أو copyText أو sanitizeOnCopy، وخصّص رسالة قارئ الشاشة بلغة الواجهة.'],
  },
  'guide/roving-focus': {
    en: ['Direction-aware roving tabindex focus', 'Add RTL-aware keyboard navigation to toolbars, tab lists, menus, and radio groups with createRovingFocus, useRovingFocus, and v-roving.'],
    ar: ['إدارة التركيز المتنقل المتكيف مع الاتجاه', 'أضف تنقلًا بلوحة المفاتيح متكيفًا مع RTL وLTR لأشرطة الأدوات وعلامات التبويب والقوائم ومجموعات الاختيار عبر createRovingFocus وuseRovingFocus وv-roving.'],
  },
  'guide/tabs': {
    en: ['RTL tabs for Vue: TabList, useTabs, and logical tab indicators', 'Build WAI-ARIA tab lists that mirror ArrowLeft and ArrowRight in RTL, measure indicators from the inline-start edge with logical CSS, scroll active tabs into view, and respect prefers-reduced-motion.'],
    ar: ['علامات التبويب في Vue لواجهات RTL مع TabList وuseTabs', 'أنشئ قوائم تبويب وفق WAI-ARIA تعكس السهمين الأيسر والأيمن في RTL، وتقيس مؤشر التبويب النشط من الحافة البادئة بخصائص CSS المنطقية، وتمرّر التبويب النشط إلى مجال الرؤية، وتحترم تقليل الحركة.'],
  },
  'guide/chart-axis': {
    en: ['RTL chart axes in Vue with useChartAxis', 'Place the first tick on the right, format compact Arabic labels with consistent digits, and convert tooltip coordinates back to values in SVG or canvas charts.'],
    ar: ['محاور الرسوم البيانية في Vue مع useChartAxis', 'ضع أول تدريجة على اليمين، واختصر التسميات العربية بنظام أرقام موحّد، وحوّل إحداثيات المؤشر إلى قيم في رسوم SVG أو Canvas.'],
  },
  'guide/rtlicon': {
    en: ['RtlIcon: mirror directional icons in RTL', 'Flip back arrows, chevrons, undo and reply icons in right-to-left layouts while clocks, logos, checkmarks and media controls stay as drawn, with RtlIcon, useIconMirror and shouldMirrorIcon.'],
    ar: ['RtlIcon: عكس الأيقونات الاتجاهية في RTL', 'اعكس أسهم الرجوع والشيفرونات وأيقونات التراجع والرد في الواجهات من اليمين إلى اليسار، وأبقِ الساعات والشعارات وعلامات الصح وأزرار الوسائط كما رُسمت، عبر RtlIcon وuseIconMirror وshouldMirrorIcon.'],
  },
  'guide/gridfocus': {
    en: ['Two-dimensional RTL grid focus navigation', 'Navigate data tables, calendars, and image grids with nextGridCell, createGridFocus, useGridFocus, and v-grid-focus: arrow keys follow the reading direction, Home/End, PageUp/PageDown, spans, ragged rows, and disabled cells are supported.'],
    ar: ['التنقّل ثنائي الأبعاد داخل الشبكات مع RTL', 'تنقّل داخل جداول البيانات والتقاويم وشبكات الصور عبر nextGridCell وcreateGridFocus وuseGridFocus وv-grid-focus: تتبع مفاتيح الأسهم اتجاه القراءة وتُدعم Home/End وPageUp/PageDown والخلايا المدموجة والصفوف غير المتساوية والخلايا المعطّلة.'],
  },
  'guide/kanban-board': {
    en: ['RTL kanban boards: mirrored columns, keyboard moves and announcements', 'Build a kanban board whose first column sits on the right in RTL, with mirrored arrow keys, keyboard card moves, drop targets, and English or Arabic live announcements via KanbanBoard, useBoard, boardMove, boardMoveCard, boardDropTarget and boardAnnounce.'],
    ar: ['لوحات كانبان في RTL: أعمدة معكوسة ونقل بلوحة المفاتيح وإعلانات', 'ابنِ لوحة كانبان يقع عمودها الأول على اليمين في RTL، بأسهم تنعكس مع الاتجاه ونقل للبطاقات بلوحة المفاتيح وأهداف تثبيت وإعلانات حية بالعربية أو الإنجليزية عبر KanbanBoard وuseBoard وboardMove وboardMoveCard وboardDropTarget وboardAnnounce.'],
  },
  'guide/tree': {
    en: ['Accessible RTL tree views in Vue', 'Use TreeView or useTreeFocus to navigate nested folders with mirrored arrow keys, a single tab stop, and explicit ARIA levels and sibling counts.'],
    ar: ['عرض الشجرة في Vue بلوحة المفاتيح', 'استخدم TreeView أو useTreeFocus للتنقل بين المجلدات المتداخلة بأسهم تراعي اتجاه الصفحة، مع نقطة توقّف واحدة وسمات ARIA توضّح المستوى وعدد العناصر.'],
  },
  'guide/pagination': {
    en: ['RTL pagination for Vue: PaginationNav and usePagination', 'Build accessible page controls with Arabic-Indic digits, stable page ranges and ellipses, mirrored arrow keys, and SSR-safe focus management.'],
    ar: ['التنقّل بين الصفحات في Vue مع PaginationNav وusePagination', 'أنشئ أزرار تنقّل ميسّرة بالأرقام العربية الهندية ونطاق ثابت الطول مع علامات حذف، وأسهم تنعكس في RTL، وإدارة للتركيز تدعم العرض على الخادم.'],
  },
  'guide/toast': {
    en: ['RTL toasts for Vue: ToastRegion and useToasts', 'Show toasts at a logical corner that moves with the direction, with mirrored swipe dismissal, reading-time durations, pause on hover and focus, and no slide under reduced motion.'],
    ar: ['الإشعارات المنبثقة في Vue مع ToastRegion وuseToasts', 'اعرض الإشعارات في زاوية منطقية تنتقل مع الاتجاه، مع إغلاق بالسحب ينعكس في RTL، ومدة تناسب طول الرسالة، وإيقاف مؤقت عند التحويم والتركيز، ودون انزلاق عند تقليل الحركة.'],
  },
  'guide/drawer': {
    en: ['RTL drawers and sheets for Vue: DrawerPanel and useDrawer', 'Open start drawers on the right in RTL and the left in LTR using logical CSS insets, mirrored swipe gestures and edge zones, modal focus trapping, and direction-aware scrollbar-gutter scroll lock.'],
    ar: ['الأدراج والألواح المنزلقة في Vue مع DrawerPanel وuseDrawer', 'افتح أدراج البداية من اليمين في RTL ومن اليسار في LTR بإزاحات CSS منطقية، وإيماءات سحب ومناطق حافة تنعكس مع الاتجاه، وحصر تركيز مشروط، وقفل تمرير يعوّض جهة شريط التمرير.'],
  },
  'guide/toggle-switch': {
    en: ['RTL toggle switch for Vue: ToggleSwitch and useSwitch', 'Build an accessible switch control whose thumb rests at the inline start and slides toward the inline end, so checked sits on the left in RTL, with mirrored drag and arrow keys, Space and Enter toggling, and SSR-safe helpers.'],
    ar: ['مفتاح تبديل RTL في Vue مع ToggleSwitch وuseSwitch', 'ابنِ مفتاح تبديل ميسّرًا يستقرّ مقبضه عند بداية السطر وينزلق نحو نهايته، فيجلس على اليسار عند التفعيل في RTL، مع سحب وأسهم تنعكس مع الاتجاه، ومفتاحَي المسافة وEnter للتبديل، ودوال آمنة مع SSR.'],
  },
  'guide/swipe-row': {
    en: ['RTL swipe rows for Vue: SwipeRow and useSwipeRow', 'Build swipe-to-reveal list rows with logical start and end action panels, so swiping left in RTL reveals the start action, with monotonic velocity-aware settling, mirrored arrow keys, Escape close, and SSR-safe helpers.'],
    ar: ['صفوف السحب في RTL لـ Vue مع SwipeRow وuseSwipeRow', 'ابنِ صفوف قوائم قابلة للسحب بإزاحات منطقية لبداية الإجراء ونهايته، بحيث يكشف السحب يسارًا في RTL إجراء البداية، مع استقرار رتيب يراعي السرعة، وأسهم معكوسة، وإغلاق بـ Escape، ودوال آمنة مع SSR.'],
  },
  'guide/menu': {
    en: ['Direction-aware menus and submenus for Vue', 'Open nested menus on the inline-end side, flip them at the viewport edge, and bind ArrowLeft or ArrowRight from dir with menuKeyboard, useMenu, and MenuList.'],
    ar: ['قوائم وقوائم فرعية تتبع الاتجاه في Vue', 'افتح القوائم المتداخلة في جهة نهاية السطر وانقلها عند حافة نافذة العرض، واربط السهم الأيسر أو الأيمن بحسب dir عبر menuKeyboard وuseMenu وMenuList.'],
  },
  'guide/breadcrumb': {
    en: ['RTL breadcrumbs for Vue: BreadcrumbNav and useBreadcrumbs', 'Render breadcrumb trails whose separators point toward the inline end, with isolated mixed-direction labels, a collapsible middle that keeps the current page, schema.org JSON-LD, and width fitting.'],
    ar: ['مسار التنقّل في Vue مع BreadcrumbNav وuseBreadcrumbs', 'اعرض مسارات تنقّل تشير فواصلها نحو نهاية السطر، مع تسميات معزولة تجمع العربية والإنجليزية، ووسط قابل للطيّ يُبقي الصفحة الحالية، وبيانات JSON-LD من schema.org، وملاءمة للعرض.'],
  },
  'guide/reorder': {
    en: ['RTL keyboard reordering for lists and grids in Vue', 'Use useReorderList with native button handles, mirrored horizontal arrows, cancellable previews, and Arabic and English screen reader announcements.'],
    ar: ['إعادة ترتيب القوائم والشبكات بلوحة المفاتيح في Vue', 'استخدم useReorderList مع أزرار HTML وأسهم أفقية تنعكس في RTL ومعاينة قابلة للإلغاء وإعلانات لقارئ الشاشة بالعربية والإنجليزية.'],
  },
  'guide/splitter': {
    en: ['Resizable split panes that follow the reading direction', 'Build RTL-aware resizable layouts with SplitPane and useSplitter: pointer drags and arrow keys that mirror in RTL, snapping, collapse, separator ARIA, and Vue-free splitSize, splitKeyboard, snapSize, and separatorAria helpers.'],
    ar: ['ألواح مقسّمة قابلة لتغيير الحجم تتبع اتجاه القراءة', 'ابنِ تخطيطات قابلة لتغيير الحجم تراعي RTL عبر SplitPane وuseSplitter: سحب بالمؤشر وأسهم تنعكس في RTL، والتقاط وطي وسمات ARIA للفاصل، ودوال splitSize وsplitKeyboard وsnapSize وseparatorAria الخالية من Vue.'],
  },
  'guide/carousel': {
    en: ['RTL carousel for Vue: CarouselTrack and useCarousel', 'Build a carousel that advances toward the inline end, with mirrored arrow keys, a signed transform that serves both directions, autoplay that respects reduced motion, and SSR-safe rendering.'],
    ar: ['العرض الدوّار في Vue مع CarouselTrack وuseCarousel', 'أنشئ عرضًا دوّارًا يتقدّم نحو نهاية السطر، بأسهم تنعكس في RTL وتحويل واحد يخدم الاتجاهين وتشغيل تلقائي يحترم تقليل الحركة وعرض آمن على الخادم.'],
  },
  'guide/marquee': {
    en: ['RTL marquee and ticker for Vue: MarqueeTrack and useMarquee', 'Build seamless marquees and news tickers that scroll right to left in Arabic, fill narrow containers without gaps, mark repeated copies aria-hidden, and stop under prefers-reduced-motion.'],
    ar: ['الشريط المتحرّك في Vue مع MarqueeTrack وuseMarquee', 'أنشئ أشرطة أخبار متحرّكة تسير من اليمين إلى اليسار في العربية، وتملأ الحاويات الضيقة دون فراغات، وتسم النسخ المكرّرة بـaria-hidden، وتتوقّف عند تفعيل تقليل الحركة.'],
  },
  'guide/table-columns': {
    en: ['Table columns in RTL: pinning and resizing with useTableColumns', 'Pin table columns at the inline start or end with logical sticky offsets that stack from the right in Arabic, resize them with drags and arrow keys that grow toward the inline end, and fit wide tables into their container widest-first.'],
    ar: ['أعمدة الجداول في RTL: التثبيت وتغيير الحجم مع useTableColumns', 'ثبّت أعمدة الجدول عند بداية السطر أو نهايته بإزاحات لصق منطقية تتراكم من اليمين في العربية، وغيّر عرضها بالسحب والأسهم بحيث يكبّر الاتجاه نحو نهاية السطر، ولبّق الجداول العريضة في حاوياتها بدءًا من الأعرض.'],
  },
  'guide/image-compare': {
    en: ['RTL image compare slider: ImageCompare and useImageCompare', 'Build before/after comparison sliders that anchor the before layer at the inline start (right in RTL), mirror pointer dragging and arrow keys, and format Arabic-Indic ARIA value text.'],
    ar: ['منزلق مقارنة الصور في RTL: ImageCompare وuseImageCompare', 'أنشئ منزلقات مقارنة قبل/بعد تثبّت شريحة قبل عند بداية السطر (اليمين في RTL) وتعكس السحب والأسهم وتنسّق قيم ARIA بالأرقام العربية الهندية.'],
  },
  'guide/stepper': {
    en: ['Steppers and progress bars: StepperNav, useStepper, and progressInline', 'Build direction-aware wizards and progress bars: step states with linear reachability, arrow keys that swap in RTL, a fill that grows from the inline start, and localized step labels.'],
    ar: ['أدوات الخطوات وشريط التقدم: StepperNav وuseStepper وprogressInline', 'ابنِ معالجات وشريط تقدم متكيفة مع الاتجاه: حالات خطوات بإتاحة خطية، وأسهم تنعكس في RTL، وتعبئة تنمو من بداية السطر، وتسميات خطوات موطّنة.'],
  },
  'guide/rating': {
    en: ['RTL star ratings for Vue: RatingStars and useRating', 'Build a star rating with half-star previews, mirrored pointer and keyboard controls, and Arabic or English value text for screen readers.'],
    ar: ['التقييم بالنجوم في Vue مع RatingStars وuseRating', 'أضف تقييمًا بالنجوم يتيح معاينة أنصاف النجوم، ويراعي اتجاه الواجهة عند استخدام المؤشر والأسهم، ويعرض نص التقييم لقارئ الشاشة بالعربية أو الإنجليزية.'],
  },
  'guide/typeahead': {
    en: ['Arabic typeahead for listboxes, menus, and trees', 'Move focus in listboxes, menus, and trees as users type Arabic without tashkeel, across alef forms, ta marbuta, alef maqsura, and digit systems with createTypeahead and useTypeahead.'],
    ar: ['البحث بالكتابة في القوائم والأشجار', 'انقل التركيز داخل قوائم الاختيار والقوائم والأشجار أثناء كتابة العربية دون تشكيل، مع توحيد أشكال الألف والتاء المربوطة والألف المقصورة وأنظمة الأرقام عبر createTypeahead وuseTypeahead.'],
  },
  'guide/combobox': {
    en: ['Arabic combobox (autocomplete) for Vue', 'Filter Arabic options without tashkeel across alef forms, ta marbuta, and digit systems, keep ArrowLeft and ArrowRight for the caret in RTL, and announce result counts with the Arabic dual and plural via comboboxFilter, useCombobox, and ComboBox.'],
    ar: ['الإكمال التلقائي بالعربية في Vue', 'صفِّ الخيارات العربية دون تشكيل مع توحيد أشكال الألف والتاء المربوطة وأنظمة الأرقام، وأبقِ ArrowLeft وArrowRight لمؤشر الكتابة في RTL، وأعلن عدد النتائج بصيغ المثنى والجمع العربية عبر comboboxFilter وuseCombobox وComboBox.'],
  },
  'guide/virtual-list': {
    en: ['RTL virtual lists for Vue: VirtualList and useVirtualList', 'Render only the visible items of long horizontal and vertical lists, measured from the inline start so negative RTL scrollLeft never breaks the window, with logical insets, mirrored arrow keys, and scrollToIndex that lands at the right edge in Arabic.'],
    ar: ['القوائم الافتراضية في Vue مع VirtualList وuseVirtualList', 'اعرض العناصر الظاهرة فقط من القوائم الطويلة الأفقية والرأسية، مقيسة من بداية السطر فلا تكسر قيمة scrollLeft السالبة في RTL النافذة، مع إزاحات منطقية وأسهم تنعكس في RTL وscrollToIndex تصل إلى الحافة اليمنى في العربية.'],
  },
  'guide/shortcuts': {
    en: ['Keyboard shortcuts for Arabic layouts and RTL hints', 'Match keys across keyboard layouts with parseShortcut and matchShortcut, bind shortcuts in Vue with useShortcut, and display Arabic names and platform-specific labels with ShortcutHint.'],
    ar: ['اختصارات لوحة المفاتيح للتخطيطات العربية وواجهات RTL', 'طابق ضغطات المفاتيح عبر تخطيطات مختلفة باستخدام parseShortcut وmatchShortcut، واربط الاختصارات في Vue عبر useShortcut، واعرض أسماء المفاتيح بالعربية وفق المنصّة عبر ShortcutHint.'],
  },
  'guide/css-utilities': {
    en: ['CSS utilities for logical RTL and LTR layouts', 'Use optional logical spacing, alignment, border, position, bidi, and directional icon utilities without swapping stylesheets when direction changes.'],
    ar: ['أدوات CSS لتخطيطات RTL وLTR المنطقية', 'استخدم أدوات اختيارية للتباعد والمحاذاة والحدود والمواضع المنطقية وعزل النص والأيقونات الاتجاهية دون تبديل ملف CSS عند تغيير الاتجاه.'],
  },
  'guide/browser-support': {
    en: ['Browser support and fallbacks', 'Check native browser support for Unicode isolates, logical properties, :dir(), scale, and Intl, plus fallback limits and toPhysicalStyle targets.'],
    ar: ['دعم المتصفحات والبدائل', 'راجع دعم المتصفحات للعزل والخصائص المنطقية و:dir() وscale وIntl، مع حدود البدائل وأهداف toPhysicalStyle.'],
  },
  'guide/nuxt-module': {
    en: ['Nuxt module: setup, SSR, and options', 'Integrate vue-rtl-kit with Nuxt 3 or 4, configure SSR dir and lang, composable auto-imports, CSS, and component registration with documented caveats.'],
    ar: ['وحدة Nuxt: الإعداد وخيارات SSR', 'ادمج vue-rtl-kit مع Nuxt 3 أو 4 واضبط سمتَي dir وlang في SSR والاستيراد التلقائي وملف CSS وتسجيل المكوّنات مع توضيح حدود الخيارات.'],
  },
  'guide/ssr': {
    en: ['SSR without Nuxt', 'Build a manual Vue SSR shell with createSSRApp, renderToString, and rtl.htmlAttrs(), and know what stays off the DOM on the server.'],
    ar: ['SSR بدون Nuxt', 'أنشئ هيكل Vue SSR يدويًا باستخدام createSSRApp وrenderToString وrtl.htmlAttrs()، واعرف ما يبقى بعيدًا عن DOM على الخادم.'],
  },
}

function routeFor(file: string) {
  return file.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
}

function absolute(route: string) {
  return new URL(route, siteUrl).href
}

function jsonLd(value: Record<string, unknown>): HeadConfig {
  return ['script', { type: 'application/ld+json' }, JSON.stringify(value).replace(/</g, '\\u003c')]
}

function socialHead(title: string, description: string, canonical: string | null, language: 'en' | 'ar', landing: boolean): HeadConfig[] {
  const image = absolute('og-image.png')
  const imageAlt = language === 'ar'
    ? 'vue-rtl-kit — أدوات RTL لتطبيقات Vue وNuxt'
    : 'vue-rtl-kit — RTL tools for Vue and Nuxt'
  const head: HeadConfig[] = []
  if (canonical) head.push(['link', { rel: 'canonical', href: canonical }])
  head.push(
    ['meta', { property: 'og:type', content: landing ? 'website' : 'article' }],
    ['meta', { property: 'og:site_name', content: 'vue-rtl-kit' }],
    ['meta', { property: 'og:title', content: title }],
    ['meta', { property: 'og:description', content: description }],
  )
  if (canonical) head.push(['meta', { property: 'og:url', content: canonical }])
  head.push(
    ['meta', { property: 'og:locale', content: language === 'ar' ? 'ar_AR' : 'en_US' }],
    ['meta', { property: 'og:image', content: image }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:type', content: 'image/png' }],
    ['meta', { property: 'og:image:alt', content: imageAlt }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:title', content: title }],
    ['meta', { name: 'twitter:description', content: description }],
    ['meta', { name: 'twitter:image', content: image }],
    ['meta', { name: 'twitter:image:alt', content: imageAlt }],
  )
  return head
}

export const seo: Pick<UserConfig, 'transformPageData' | 'transformHead' | 'sitemap' | 'buildEnd'> = {
  transformPageData(pageData, { siteConfig }) {
    const file = pageData.relativePath
    const language = file.startsWith('ar/') ? 'ar' : 'en'
    const key = file.replace(/^ar\//, '').replace(/\.md$/, '')
    const defaults = metadata[key]?.[language]
    const title = String(pageData.frontmatter.title || defaults?.[0] || '')
    const description = String(pageData.frontmatter.description || defaults?.[1] || '')
    if (!title || !description) throw new Error(`Missing SEO title or description for ${file}`)
    const fullTitle = title.includes('vue-rtl-kit') ? title : `${title} | vue-rtl-kit`
    pageData.title = fullTitle
    pageData.titleTemplate = false
    pageData.description = description
    pageData.frontmatter.title = title
    pageData.frontmatter.titleTemplate = false
    pageData.frontmatter.description = description
    const canonical = absolute(routeFor(file))
    const landing = key === 'index'
    const head = socialHead(fullTitle, description, canonical, language, landing)
    const englishFile = file.replace(/^ar\//, '')
    const arabicFile = `ar/${englishFile}`
    if (existsSync(resolve(siteConfig.srcDir, englishFile)) && existsSync(resolve(siteConfig.srcDir, arabicFile))) {
      head.push(
        ['link', { rel: 'alternate', hreflang: 'en', href: absolute(routeFor(englishFile)) }],
        ['link', { rel: 'alternate', hreflang: 'ar', href: absolute(routeFor(arabicFile)) }],
        ['link', { rel: 'alternate', hreflang: 'x-default', href: absolute(routeFor(englishFile)) }],
        ['meta', { property: 'og:locale:alternate', content: language === 'ar' ? 'en_US' : 'ar_AR' }],
      )
    }
    if (landing) {
      head.push(jsonLd({
        '@context': 'https://schema.org',
        '@type': 'SoftwareSourceCode',
        '@id': `${canonical}#software`,
        name: 'vue-rtl-kit',
        description,
        url: canonical,
        codeRepository: 'https://github.com/MarwanMaher0/vue-rtl-kit',
        license: 'https://opensource.org/licenses/MIT',
        version: '0.1.1',
        programmingLanguage: ['TypeScript', 'Vue'],
        runtimePlatform: ['Vue 3.3+', 'Nuxt 3', 'Nuxt 4'],
        inLanguage: language,
      }), jsonLd({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        url: canonical,
        inLanguage: language,
        mainEntity: faqs[language].map(({ question, answer }) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
      }))
    } else {
      const breadcrumbs = [
        { '@type': 'ListItem', position: 1, name: language === 'ar' ? 'الرئيسية' : 'Home', item: absolute(language === 'ar' ? 'ar/' : '') },
      ]
      if (key.startsWith('guide/') && key !== 'guide/direction-store') {
        breadcrumbs.push({
          '@type': 'ListItem',
          position: 2,
          name: language === 'ar' ? 'الدليل' : 'Guide',
          item: absolute(language === 'ar' ? 'ar/guide/direction-store' : 'guide/direction-store'),
        })
      }
      breadcrumbs.push({
        '@type': 'ListItem',
        position: breadcrumbs.length + 1,
        name: title,
        item: canonical,
      })
      head.push(jsonLd({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        '@id': `${canonical}#breadcrumbs`,
        itemListElement: breadcrumbs,
      }))
    }
    pageData.frontmatter.head = [...(pageData.frontmatter.head || []), ...head]
  },
  transformHead({ page, title, description }) {
    if (page !== '404.md') return
    return [
      ['meta', { name: 'robots', content: 'noindex, follow' }],
      ...socialHead(title, description, null, 'en', false),
    ]
  },
  sitemap: {
    hostname: siteUrl,
    transformItems: items => items.filter(item => !/^404(?:\.html)?$/.test(item.url)).map((item) => {
      const links = item.links?.filter(link => link.lang === 'en' || link.lang === 'ar').map(link => ({ ...link, url: absolute(link.url) }))
      const enLink = links?.find(link => link.lang === 'en')
      return {
        ...item,
        url: absolute(item.url),
        links: links && enLink ? [...links, { lang: 'x-default', url: enLink.url }] : links,
      }
    }),
  },
  async buildEnd({ outDir }) {
    for (const name of ['robots.txt', 'llms.txt', 'llms-full.txt']) {
      const file = resolve(outDir, name)
      const content = await readFile(file, 'utf8')
      await writeFile(file, content.replaceAll(defaultSiteUrl, siteUrl))
    }
    const chunksDir = resolve(outDir, 'assets/chunks')
    if (existsSync(chunksDir)) {
      const landingChunk = (await readdir(chunksDir)).find(name => /^LandingPage\..+\.js$/.test(name))
      if (landingChunk) {
        const tag = `<link rel="modulepreload" href="${siteBase}assets/chunks/${landingChunk}">`
        for (const relHtml of ['index.html', 'ar/index.html']) {
          const htmlPath = resolve(outDir, relHtml)
          if (existsSync(htmlPath)) {
            const html = await readFile(htmlPath, 'utf8')
            if (!html.includes(tag)) {
              await writeFile(htmlPath, html.replace(/(<link rel="modulepreload"[^>]+>)/, `$1\n    ${tag}`))
            }
          }
        }
      }
    }
  },
}
