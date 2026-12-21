# مرجع واجهة برمجة التطبيقات

فيما يلي قائمة بجميع العناصر المُصدَّرة من `src/index.ts`. استورد هذه الأسماء من `vue-rtl-kit`، إلا إذا أوضح أحد الأدلة نقطة الدخول المنفصلة `vue-rtl-kit/nuxt` أو `vue-rtl-kit/styles.css`.

```ts
import { createRtl } from 'vue-rtl-kit'
import type { Direction } from 'vue-rtl-kit'
```

## المخزن والدوال التركيبية

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `createRtl` | `(options?: RtlOptions) => RtlInstance` | إنشاء مخزن الاتجاه الجذري وإضافة Vue. |
| `createDirectionState` | `(options: DirectionStateOptions) => DirectionState` | إنشاء حالة اتجاه تفاعلية مستقلة. |
| `useDirection` | `() => DirectionContext` | الحصول على أقرب نطاق، أو المخزن الجذري، أو القيمة الاحتياطية المنفصلة. |
| `useRtl` | `() => RtlInstance` | الحصول على المخزن الجذري؛ ويُطلق خطأً عند عدم وجود الإضافة. |
| `useAutoDir` | `(textRef: MaybeRefOrGetter<string \| null \| undefined>, fallback?: MaybeRefOrGetter<Direction \| undefined>) => ComputedRef<Direction>` | تحسب اتجاه النص من أول محرف قوي. إذا كان النص فارغًا أو خلا من محرف قوي، تستخدم `fallback` (افتراضيًا `'ltr'`). لا تحتاج إلى DOM أو إلى تثبيت الإضافة. راجع [دليل الدالة التركيبية](/ar/guide/v-auto-dir#use-auto-dir). |
| `useKashidaJustify` | `(elRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, textRef: MaybeRefOrGetter<string>, options?: KashidaJustifyOptions) => ComputedRef<string>` | تضبط عرض [عنوان عربي من سطر واحد](#kashida) بعد التركيب وتُبقي النص الأصلي عند العرض على الخادم. |
| `useLogicalStyles` | `() => UseLogicalStylesReturn` | أدوات مساعدة للأنماط المنطقية المرتبطة بالاتجاه. |
| `useFormat` | `() => ComputedRef<BoundFormatters>` | أدوات تنسيق الأرقام والعملات والتواريخ والقوائم والأزمنة النسبية وصيغ الجمع المرتبطة باللغة، ومنسّقا النطاقات `formatDateRange` و`formatNumberRange`، ومعها `formatDisplayName` و`parseNumber` و`compareText` و`sortByLocale`. |
| `useInlineScroll` | `(target: MaybeRefOrGetter<Element \| null \| undefined>, options?: UseInlineScrollOptions) => UseInlineScrollReturn` | حالة التمرير السطري المنطقي وأوامر التحكم فيه في LTR وRTL، وآمنة مع SSR. |
| `useLogicalPlacement` | `(placement: MaybeRefOrGetter<LogicalPlacement>, target?: Ref<HTMLElement \| null>) => ComputedRef<PhysicalPlacement>` | تحويل [موضع منطقي](#logical-placement) تفاعلي بحسب اتجاه العنصر المحسوب، أو بحسب نطاق الاتجاه الحالي عند غياب العنصر أو أثناء العرض على الخادم. |
| `useRovingFocus` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options?: MaybeRefOrGetter<RovingFocusOptions \| undefined>) => RovingFocusController` | ربط [التركيز المتنقل](#roving-focus) المتكيّف مع الاتجاه بمرجع حاوٍ في Vue مع خيارات تفاعلية وتنظيف تلقائي عند إلغاء التركيب، وآمنة مع SSR. |
| `useBreadcrumbs` | `<T>(options: UseBreadcrumbsOptions<T>) => UseBreadcrumbsReturn<T>` | [مسار تنقّل تفاعلي](#breadcrumbs) مع طيّ للوسط وفواصل تتكيّف مع الاتجاه وتسميات معزولة وقائمة schema.org وملاءمة اختيارية للعرض؛ آمنة مع SSR. |
| `useTabs` | `(options: UseTabsOptions) => UseTabsReturn` | [علامات تبويب مجردة لواجهات RTL](#tabs) مع تنقّل بالأسهم ينعكس حسب الاتجاه وسمات ARIA مترابطة ومؤشر منطقي يحدّثه `ResizeObserver` وتمرير `scrollIntoView`؛ آمنة مع SSR. |
| `usePagination` | `(options: UsePaginationOptions) => UsePaginationReturn` | [تنقّل تفاعلي بين الصفحات](#pagination) مع تسميات موطّنة وإجراءات للصفحات وسلوك للوحة المفاتيح والتركيز يتكيّف مع RTL؛ آمنة مع SSR. |
| `useMenu` | `(options: UseMenuOptions) => UseMenuReturn` | حالة [قائمة متداخلة](#menu): المسار المفتوح ومفاتيح تتبع الاتجاه وإدارة التركيز وخصائص ARIA وموضع القوائم الفرعية. آمنة مع SSR. |
| `useReorderList` | `<T, K extends ReorderItemKey>(model: Ref<T[]>, options: UseReorderListOptions<T, K>) => UseReorderListReturn<T, K>` | [إعادة ترتيب القوائم والشبكات بلوحة المفاتيح](#reorder) مع تركيز يتكيّف مع RTL ومعاينة قابلة للإلغاء وإعلانات موطّنة؛ آمنة مع SSR. |
| `useCarousel` | `(options: UseCarouselOptions) => UseCarouselReturn` | [عرض دوّار](#carousel) تفاعلي بحساب الخطوات ومفاتيح تنعكس في RTL وإزاحة موقّعة وتشغيل تلقائي يحترم تقليل الحركة وخصائص إتاحة لوسومك الخاصة؛ آمن مع SSR. |
| `useMarquee` | `(options?: UseMarqueeOptions) => UseMarqueeReturn` | [شريط متحرّك](#marquee) تفاعلي يتبع الاتجاه مع قياس عبر `ResizeObserver` وإيقاف مؤقت عند التمرير والتركيز وإخفاء التبويب وإيقاف كامل عند تقليل الحركة؛ آمن مع SSR. |
| `useStepper` | `(options: UseStepperOptions) => UseStepperReturn` | [أداة خطوات](#stepper) تفاعلية بحالات الخطوات وتنقّل متكيّف مع الاتجاه وخصائص جاهزة للربط للعناصر والقائمة وتقدّم؛ آمنة مع SSR. |
| `useRating` | `useRating({ value, max?, step?, readonly?, dir?, label?, onChange? })` | تربط مرجعًا عدديًا قابلًا للكتابة بأداة [تقييم بالنجوم](#rating) تراعي الاتجاه وتعرض معاينة عند تمرير المؤشر. |
| `useTypeahead` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options?: MaybeRefOrGetter<TypeaheadOptions \| undefined>) => TypeaheadController` | ربط [البحث بالكتابة](#typeahead) الواعي بالعربية بمرجع حاوٍ في Vue مع خيارات تفاعلية وتنظيف تلقائي عند إلغاء التركيب، وآمنة مع SSR. |
| `useCombobox` | `<T>(options: UseComboboxOptions<T>) => UseComboboxReturn<T>` | حالة [الإكمال التلقائي](#combobox) التفاعلية: خيارات `filtered` مطويّة، ومراجع `open`/`active`، وخصائص `inputProps`/`listboxProps`/`optionProps` جاهزة للربط، و`announcement` موطّن؛ آمنة مع SSR. |
| `useVirtualList` | `(options: UseVirtualListOptions) => UseVirtualListReturn` | [قائمة افتراضية](#virtual-list) مقيسة من بداية السطر: العناصر المعروضة `items` بأنماط منطقية، و`totalSize`، و`scrollToIndex`، وأسهم تنعكس في RTL؛ آمنة مع SSR. |
| `useSwitch` | `(options: UseSwitchOptions) => UseSwitchReturn` | حالة [مفتاح التبديل](#switch) التفاعلية: `checked` و`toggle` و`thumbStyle` و`rootProps` جاهزة للربط مع معالجة لوحة المفاتيح وسحب المؤشر حسب الاتجاه؛ آمنة مع SSR. |
| `useSwipeRow` | `(options?: UseSwipeRowOptions) => UseSwipeRowReturn` | حالة [صفّ السحب](#swipe-row) التفاعلية: `state` و`rowStyle` و`onPointerdown` و`onKeydown` و`open` و`close` و`dir`؛ آمنة مع SSR. |
| `useShortcut` | `(shortcut: MaybeRefOrGetter<Shortcut>, handler: (event: KeyboardEvent) => void, options?: UseShortcutOptions) => void` | تربط [اختصار لوحة مفاتيح](#keyboard-shortcuts) بهدف وحالة تفعيل تفاعليين؛ تستمع بعد التركيب وتزيل المستمع عند إلغاء التركيب. |
| `useIconMirror` | `(name: MaybeRefOrGetter<string \| null \| undefined>, options?: UseIconMirrorOptions) => UseIconMirrorReturn` | مراجع محسوبة `mirrored` و`style` و`class` لاسم أيقونة، تتبع نطاق الاتجاه الحالي أو الخيار `dir`. راجع [عكس الأيقونات](#rtl-icon). آمنة مع SSR. |
| `useAlphabetIndex` | `<T>(items: MaybeRefOrGetter<readonly T[]>, options?: UseAlphabetIndexOptions<T>) => UseAlphabetIndexReturn<T>` | [فهرس هجائي](#alphabet-index) تفاعلي يعيد المرجعين المحسوبين `sections` و`letters`، ودالة `scrollTo(letter)` للتمرير عند تهيئته. يعمل عند العرض على الخادم. |
| `useIban` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseIbanOptions \| undefined>) => UseIbanReturn` | [حالة حقل الآيبان](#iban) للقراءة فقط، وتتبع تغيّر المصدر والخيارات وتعمل عند العرض على الخادم. |
| `useAddress` | `(source: MaybeRefOrGetter<PostalAddress \| null \| undefined>, options?: MaybeRefOrGetter<UseAddressOptions \| undefined>) => UseAddressReturn` | مرجعان محسوبان للقراءة فقط (`lines` و`text`) لتنسيق [عنوان بريدي حسب الدولة](#addresses) مع متابعة تغيّر العنوان والخيارات واللغة النشطة؛ آمنة مع SSR. |
| `useNationalId` | `(source: MaybeRefOrGetter<string \| null \| undefined>, country: MaybeRefOrGetter<C>, options?: MaybeRefOrGetter<FormatNationalIdOptions \| undefined>) => UseNationalIdReturn<C>` | [حالة حقل الهوية الوطنية](#national-id) للقراءة فقط (`valid` و`normalized` و`formatted` و`info` و`reason`)، وتتبع تغيّر المصدر والدولة وتعمل عند العرض على الخادم. |
| `usePrayerTimes` | `(options: MaybeRefOrGetter<PrayerOptions>)` | مراجع محسوبة تعرض [مواقيت اليوم](#prayer) والصلاة التالية وعدد الثواني المتبقية. لا يبدأ المؤقّت عند العرض على الخادم. |
| `useBusinessDays` | `(options?: MaybeRefOrGetter<UseBusinessDaysOptions \| undefined>) => UseBusinessDaysReturn` | مرجعان محسوبان (`weekend` و`firstDayOfWeek`) مع دوال [أيام العمل والعطلات الأسبوعية](#workweek) المربوطة تفاعليًا بـ `country` و`weekend` و`holidays` و`timeZone`؛ آمنة مع SSR. |
| `useHijriDate` | `(date: MaybeRefOrGetter<HijriDateInput \| null \| undefined>, options?: MaybeRefOrGetter<UseHijriDateOptions \| undefined>) => UseHijriDateReturn` | أجزاء [التاريخ الهجري والنص المنسّق](#hijri) تفاعليًا مع التاريخ واللغة النشطة ونظام الأرقام المهيّأ في `createRtl()` (ويفوز الخيار الصريح) وخيارات التقويم والنمط؛ تعيد أجزاء `null` للتاريخ غير الصالح أو خارج النطاق؛ آمنة مع SSR. |
| `useOccasions` | `(date?: MaybeRefOrGetter<HijriDateInput \| null \| undefined>, options?: MaybeRefOrGetter<UseOccasionsOptions \| null \| undefined>) => UseOccasionsReturn` | [المناسبات الإسلامية](#occasions) ليوم معيّن تفاعليًا: المراجع المحسوبة `today` و`next` و`ramadan`، تُقرأ من جديد عند منتصف الليل المحلي؛ يُلغى المؤقّت مع النطاق ولا يبدأ على الخادم أبدًا. |
| `useArabicDatePhrase` | `(text: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<UseArabicDatePhraseOptions \| undefined>) => UseArabicDatePhraseReturn` | مراجع محسوبة للقراءة فقط تعرض نتيجة [عبارة التاريخ](#date-phrases) وتاريخ بدايتها ومعاينتها باللغة المطلوبة؛ آمنة مع SSR. |
| `useZatcaQr` | `(source: MaybeRefOrGetter<ZatcaInvoiceInput \| null \| undefined>) => UseZatcaQrReturn` | [حالة رمز QR للفاتورة الضريبية](#zatca) للقراءة فقط (`payload` و`valid` و`problems`)، وتتابع كائن فاتورة تفاعليًا أو مرجعًا أو دالة جالبة. تبقى `payload` سلسلة فارغة `''` إلى أن تصير كل الحقول قابلة للكتابة، وهي آمنة مع SSR. |
| `useCsvImport` | `<S extends CsvSchema>(schema: MaybeRefOrGetter<S>, options?: MaybeRefOrGetter<UseCsvImportOptions \| undefined>) => UseCsvImportReturn<S>` | تقرأ ملف CSV من جدول بيانات عربي على صورة `File` أو `Blob` وتعرض [حالة الاستيراد](#csv-import) للقراءة فقط (`status` و`encoding` و`delimiter` و`headers` و`mapping` و`preview` و`rows` و`errors`) إضافة إلى `load(file)` و`reset()`؛ آمنة مع SSR. |
| `useCsvExport` | `(rows: MaybeRefOrGetter<readonly CsvExportRow[] \| null \| undefined>, options?: MaybeRefOrGetter<CsvExportOptions \| undefined>) => UseCsvExportReturn` | تصدّر صفوفًا تفاعلية بصيغة [CSV إلى Excel العربي](#csv-export): مرجع محسوب `csv` للقراءة فقط مع `download(filename?)` التي تكون لا شيء على الخادم؛ آمنة مع SSR. |
| `useSlug` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<SlugOptions \| undefined>) => UseSlugReturn` | [اسم لطيف](#slugify) يتابع العنوان إلى أن تُستدعى `setManual(value)`، ويعود إلى متابعته بعد `reset()`، وهي آمنة مع SSR. |
| `useLayoutFix` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<GuessLayoutMistakeOptions \| undefined>) => UseLayoutFixReturn` | تلميح [تخطيط لوحة المفاتيح](#layout) تفاعلي لمربع بحث استلم نصًا مكتوبًا بتخطيط خاطئ: مرجعان من نوع computed هما `mistaken` و`suggestion` مع `apply()`؛ وآمن مع SSR. |
| `useArabicWords` | `(value: MaybeRefOrGetter<ArabicWordsInput>, options?: MaybeRefOrGetter<UseArabicWordsOptions \| undefined>) => ComputedRef<string>` | تفقيط تفاعلي للأرقام والمبالغ عبر [تفقيط الأرقام والمبالغ](#arabic-words)؛ تعيد `''` عند فراغ المدخل أو عدم صلاحيته، وهي آمنة مع SSR. |
| `useFileName` | `(source: MaybeRefOrGetter<FileNameSource>, options?: MaybeRefOrGetter<SanitizeFilenameOptions \| undefined>) => UseFileNameReturn` | تتابع كائن `File` من حقل اختيار ملف أو منطقة إفلات، أو اسمًا نصيًا، بمراجع [أسماء الملفات](#filenames) للقراءة فقط `name` و`safeName` و`display` و`risk` و`info`؛ آمنة مع SSR. |
| `useValidationMessages` | `(options?: UseValidationMessagesOptions) => UseValidationMessagesReturn` | تربط [رسائل التحقق](#validation) باللغة وتسميات الحقول التفاعلية، وهي آمنة مع SSR. |
| `useTags` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<TagSegmentsOptions \| null \| undefined>) => UseTagsReturn` | تتابع منشورًا أو مسودة بمراجع [الوسوم والإشارات](#tags) للقراءة فقط `tags` و`segments` (كل وسم معزول لتبقى علامته في بدايته) و`keys` (المفتاح إلى العدد)؛ آمنة مع SSR. |
| `useQuantity` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options: UseQuantityOptions) => UseQuantityReturn` | تتابع حقلًا نصيًا فيه [كمية](#units) مثل `٥ كم` أو `2.5 feddan` بمراجع للقراءة فقط `parsed` و`converted` (بالوحدة `to`) و`formatted` و`error`؛ آمنة مع SSR. |
| `useArabicFont` | `(options: UseArabicFontOptions) => UseArabicFontReturn` | تهيّئ [خطوط الويب العربية](#fonts) وتُعيد التنسيقات وروابط التحميل المسبق الاختيارية للعرض على الخادم. |
| `useMoney` | `(currency: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<FormatMoneyOptions \| undefined>) => UseMoneyReturn` | تربط `format` و`parse` و`info` من [المبالغ](#money) بعملة وبلغة سياق الاتجاه ونظام أرقامه، وهي آمنة مع SSR. |
| `useArabicSpeech` | `(options?: UseArabicSpeechOptions) => UseArabicSpeechReturn` | [تقرأ النص العربي بصوت مسموع](#speech) باستخدام صوت من الجهاز، وتتيح متابعة توفّر الصوت وحالة القراءة في المكوّن أو في نطاق Vue مستقلّ. |
| `useArabicNumberWords` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseArabicNumberWordsOptions \| undefined>) => UseArabicNumberWordsReturn` | تحليل تفاعلي لـ[كلمات الأعداد العربية](#arabic-words) بمراجع محسوبة `value` و`amount` و`error`؛ آمنة مع SSR. راجع [دليل التحليل](/ar/guide/number-words-parse). |
| `useTimeInput` | `(text: TimeInputModel, options?: UseTimeInputOptions) => UseTimeInputReturn` | ربط مرجع `v-model` نصي بحقل [وقت من اليوم](#time-input) يقرأ الأوقات العربية والمختصرة وصيغ AM/PM، ويعيد كتابة الوقت الصحيح بتنسيق اللغة عند `blur`، ويغيّره بالأسهم وPageUp/PageDown، ويملأ إعلانًا لمنطقة `aria-live`؛ آمنة مع SSR. |
| `useNumberInput` | `(model: NumberInputModel, options?: MaybeRefOrGetter<UseNumberInputOptions \| undefined>) => UseNumberInputReturn` | ربط مرجع `v-model` رقمي بحقل [إدخال أرقام موطّن](#number-input) مع تجميع الآلاف، وحفظ المؤشر، وتنظيف اللصق، والحصر عند `blur`، وعزل الاتجاه؛ آمنة مع SSR. |
| `useRangeSlider` | `<T extends RangeSliderValue>(options: UseRangeSliderOptions<T>) => UseRangeSliderReturn` | خصائص [شريط تمرير بقيمة أو نطاق](#range-slider) مع معالجات المؤشر ولوحة المفاتيح وسمات ARIA وأنماط منطقية؛ آمنة مع SSR. |
| `useOtpInput` | `(model: OtpInputModel, options?: MaybeRefOrGetter<UseOtpInputOptions \| undefined>) => UseOtpInputReturn` | إدارة `N` من خانات [رموز التحقق وPIN](#otp) مرتبة من اليسار إلى اليمين حتى داخل نماذج `dir="rtl"` مع تقديم التركيز، والرجوع بـ `Backspace`، والتنقل البصري بالأسهم، واللصق عبر `extractCode`، وتسميات `aria-label` مترجمة، واستدعاء `onComplete` مرة واحدة؛ آمنة مع SSR. |
| `useSmsCounter` | `(text: MaybeRefOrGetter<string>, options?: UseSmsCounterOptions) => UseSmsCounterReturn` | تقدّر [عدد أجزاء رسالة SMS](#sms-counter) لمسودّة تفاعلية، وتبيّن تجاوز حدّ اختياري، وتنسّق التسمية حسب لغة الواجهة. |
| `usePluralize` | `(forms: MaybeRefOrGetter<PluralForms \| null \| undefined>) => UsePluralizeReturn` | نسخة مربوطة من [`formatCount`](#plural-counts) و`pickForm` مع مساعد `form` محسوب و`numberingSystem` المربوط، تتبع لغة أقرب نطاق ونظام الأرقام في `createRtl()`، وآمنة مع SSR. |
| `useInitials(name, options?)` | `UseInitialsReturn` (`initials` و`dir` و`color` مراجع محسوبة) | [الحروف الأولى](#initials) للقراءة فقط تتبع حقلًا وخياراته: `initials` هي نتيجة `getInitials()`، و`dir` هو اتجاهها، و`color` هي `initialsColor()` للاسم المطبّع نفسه؛ آمنة مع SSR. |
| `useArabicName` | `(full: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseArabicNameOptions \| undefined>) => UseArabicNameReturn` | مراجع محسوبة للقراءة فقط `parsed` و`formatted` و`sortKey` [لحقل اسم عربي كامل](#personname)؛ آمنة مع SSR. |
| `useTextDiff` | `(before: MaybeRefOrGetter<string>, after: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<TextDiffOptions \| undefined>) => UseTextDiffReturn` | مرجعان محسوبان للقراءة فقط (`segments` و`stats`) لـ[فروق نص](#text-diff) مقروءة يتابعان النصين والخيارات؛ آمنة مع SSR. |
| `useSnippet` | `(text: MaybeRefOrGetter<string \| null \| undefined>, query: MaybeRefOrGetter<string \| readonly string[] \| null \| undefined>, options?: MaybeRefOrGetter<SnippetOptions \| undefined>) => ComputedRef<SnippetResult>` | [مقتطف نتيجة بحث](#snippet) محسوب للقراءة فقط يتابع النص والاستعلام والخيارات: `segments` و`truncatedStart` و`truncatedEnd` و`matchCount` و`dir`؛ آمنة مع SSR. |
| `useHarakat` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseHarakatOptions \| undefined>) => UseHarakatReturn` | مراجع محسوبة للقراءة فقط (`stripped` و`normalized` و`coverage` و`issues`) لـ[التشكيل والحركات العربية](#harakat)؛ آمنة مع SSR. |
| `useFuzzyMatch` | `<T>(items: MaybeRefOrGetter<readonly T[] \| null \| undefined>, query: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<FuzzyMatchOptions<T> \| null \| undefined>) => ComputedRef<FuzzyMatchResult<T>[]>` | [ترتيب تقريبي](#fuzzy) للقراءة فقط لقائمة مقابل استعلام؛ تقبل العناصر والاستعلام والخيارات قيمة أو ref أو getter، ولا تحمل سوى مرجع computed، لذا فهي آمنة مع SSR. لا تُستورد تلقائيًا في Nuxt. |

راجع [createRtl](/ar/guide/create-rtl) و[useDirection](/ar/guide/use-direction) و[useLogicalStyles](/ar/guide/use-logical-styles) (بما في ذلك [التمرير السطري](/ar/guide/use-logical-styles#inline-scrolling)) و[useFormat](/ar/guide/use-format) للاطلاع على أمثلة.

## المكونات والتوجيهات

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `BidiText` | `const BidiText: DefineComponent` | مكوّن يعزل مقاطع النص القابلة لإعادة الترتيب. |
| `RtlProvider` | `const RtlProvider: DefineComponent` | مكوّن يوفّر نطاق اتجاه متداخلًا. |
| `SmsCounter` | `<SmsCounter :text="message" />` | [عدّاد أجزاء رسائل SMS](#sms-counter) في Vue يُستورد محليًا وله منفذ بنطاق ومنطقة حالة منفصلة بإعلان غير مقاطع. |
| `TextDiff` | `<TextDiff :before="before" :after="after" />` | [فروق نص](#text-diff) في Vue يُستورد محليًا ويعرض `<ins>` و`<del>` معزولين بالترتيب المنطقي مع بديل لقارئ الشاشة بلغتين. |
| `HighlightText` | `<HighlightText :text="body" :query="query" />` | [مقتطف نتيجة بحث](#snippet) في Vue يُستورد محليًا ويعرض المطابقات عناصر `<mark>` والباقي عُقدًا نصية، مع `dir` النص على العنصر الجذر، دون `v-html`. |
| `ShortcutHint` | `<ShortcutHint :shortcut="shortcut" />` | [تلميح اختصار لوحة مفاتيح](#keyboard-shortcuts) في Vue يُستورد محليًا، مع تسميات للمفاتيح بحسب اللغة وتسمية `aria-label` مقروءة. |
| `BreadcrumbNav` | `<BreadcrumbNav :items="trail" dir="rtl" />` | [مسار تنقّل](#breadcrumbs) على شكل قائمة مرتّبة مع زر للكشف وفواصل معكوسة وتسميات معزولة ومنافذ ذات نطاق وJSON-LD اختياري. يُستورد محليًا. |
| `TabList` | `<TabList v-model="active" :items="items" />` | [قائمة علامات تبويب RTL](#tabs) في Vue تُستورد محليًا مع منفذَي `tab` و`panel` ومؤشر بخصائص CSS المنطقية ودعم `prefers-reduced-motion`. |
| `PaginationNav` | `<PaginationNav v-model:page="page" :page-count="20" />` | [أداة تنقّل بين الصفحات](#pagination) مع نص موطّن ومنافذ ذات نطاق لمحتوى الأزرار. استوردها محليًا أو سجّلها عمومًا باستخدام `createRtl()`. |
| `RtlIcon` | `<RtlIcon name="arrow-left">…</RtlIcon>` | مكوّن محيط يُستورد محليًا، [يعكس الأيقونة الاتجاهية](#rtl-icon) في RTL ويُبقي الأيقونات المحايدة كما رُسمت. |
| `CarouselTrack` | `<CarouselTrack v-model:index="index" :per-view="2" loop />` | [عرض دوّار](#carousel) يُستورد محليًا ويتقدّم نحو نهاية السطر بتحويل واحد، بأزرار صحيحة الاتجاه ومنافذ للشرائح ومحتوى الأزرار. |
| `MarqueeTrack` | `<MarqueeTrack :speed="60" flow="end" label="آخر الأخبار" />` | [شريط متحرّك](#marquee) يُستورد محليًا يتحرّك نحو نهاية السطر ويكرّر المنفذ الافتراضي دون فراغات ويسم النسخ المكرّرة بـ`aria-hidden` ويتوقّف عند تقليل الحركة. |
| `StepperNav` | `<StepperNav v-model:current="current" :steps="steps" />` | [أداة خطوات](#stepper) مع روابط بين الخطوات وشريط تقدّم متكيّف مع الاتجاه. استوردها محليًا؛ فهي غير مسجّلة عمومًا. |
| `RatingStars` | `<RatingStars v-model="score" :step="0.5" />` | مكوّن [تقييم بالنجوم](#rating) يُستورد محليًا ويدعم أنصاف النجوم ومنفذ `#star` ذا النطاق. |
| `MenuList` | `<MenuList :items="items" dir="rtl" />` | [قائمة متداخلة](#menu) خلف زر فتح. تُفتح القوائم الفرعية في جهة نهاية السطر وتنتقل عند حافة نافذة العرض؛ وتتبع أسهم التنقّل `dir`. استورد المكوّن محليًا. |
| `ComboBox` | `<ComboBox v-model="city" :items="cities" dir="rtl" />` | مكوّن [إكمال تلقائي](#combobox) واعٍ بالعربية يُستورد محليًا، بقائمة منبثقة ومطابقة مطويّة وأسهم لا تسرق مؤشر الكتابة ومنفذ `#option` ذي نطاق. |
| `VirtualList` | `<VirtualList :count="5000" :item-size="160" axis="inline" />` | مكوّن [قائمة افتراضية](#virtual-list) يُستورد محليًا، يعرض العناصر الظاهرة فقط، ويمرّر من الحافة اليمنى في RTL، ويتيح `scrollToIndex`. |
| `ToggleSwitch` | `<ToggleSwitch v-model="darkMode" dir="rtl" label="الوضع الليلي" />` | [مفتاح تبديل](#switch) يُستورد محليًا بدور `role="switch"` ومقبض ينزلق نحو نهاية السطر ودعم للسحب ولوحة المفاتيح وحدث `update:modelValue`. |
| `SwipeRow` | `<SwipeRow v-model="state" dir="rtl" :max-reveal="100" />` | [صفّ سحب](#swipe-row) يُستورد محليًا بمنافذ `default` و`start` و`end` وإزاحات منطقية وسحب ولوحة مفاتيح معكوسة في RTL. |
| `vRtl` | `const vRtl: ObjectDirective<HTMLElement, RtlDirectiveValue>` | تنفيذ `v-rtl` متوافق مع العرض من جهة الخادم. |
| `rtlDirective` | `const rtlDirective: ObjectDirective<HTMLElement, RtlDirectiveValue>` | اسم بديل لـ `vRtl`. |
| `vDigits` | `v-digits` أو `v-digits="{ to, decimal }"` | يحوّل الأرقام عند الكتابة واللصق قبل أن يقرأ `v-model` قيمة الحقل. راجع [دليل توحيد الأرقام](/ar/guide/v-digits). |
| `digitsDirective` | `typeof vDigits` | اسم بديل لـ `vDigits`. |
| `vAutoDir` | `v-auto-dir` أو `v-auto-dir="'rtl'"` أو `v-auto-dir.lazy.align` | يضبط اتجاه العنصر القابل للتحرير بحسب نصّه. راجع [قيمة التوجيه والمعدّلات والعرض على الخادم](#v-auto-dir). |

تعرض قيم `DefineComponent` الخصائص الموثقة في [BidiText](/ar/guide/bidi-text) و[RtlProvider](/ar/guide/rtl-provider).

### التوجيه v-auto-dir {#v-auto-dir}

استورد `vAutoDir` من `vue-rtl-kit` لاستخدامه محليًا. تسجّل إضافة `createRtl()` التوجيه `v-auto-dir` على مستوى التطبيق ما لم تكن قيمة `registerGlobals` هي `false`.

استخدمه على `<input>` أو `<textarea>` قابل للتحرير، أو على عنصر يحمل صراحةً سمة `contenteditable` بقيمة `true` أو سلسلة فارغة أو `plaintext-only`. يتجاهل التوجيه سائر العناصر في المتصفّح. يحدّد أول محرف قوي سمة `dir`؛ أمّا إذا كان النص فارغًا أو خلا من محرف قوي، فيستخدم التوجيه القيمة الاختيارية الممرّرة إليه (`'rtl'` أو `'ltr'`)، ثم أقرب سلف يحمل قيمة صالحة لسمة `dir`، ثم `'ltr'`.

يُحدَّث الاتجاه افتراضيًا عند `input` و`compositionend` واللصق وعند تحديث القيمة برمجيًا عبر Vue. يحصر `.lazy` تحديثات المستخدم في الحدث `change`؛ اجمع بينه وبين `v-model.lazy` عند استخدام `v-model`. ويضبط `.align` محاذاة النص على `text-align: start` في المتصفّح وعند العرض على الخادم.

على الخادم، يستخدم `getSSRProps` الدالة `detectDirection` لتحديد اتجاه النص الأولي إذا مرّرت Vue عقدة افتراضية (`vnode`). يأخذ النص من الخاصية `value`، ثم من `modelValue` إذا غابت الأولى. وإذا غابت الخاصيتان، يأخذه من محتوى `<textarea>` أو عنصر يحمل سمة `contenteditable`، بشرط أن يكون المحتوى سلسلة نصية. لا يستطيع الخادم قراءة اتجاه أسلاف العنصر في DOM، لذا إذا لم يتوفّر نص أو خلا من محرف قوي، يستخدم قيمة `'ltr'` أو `'rtl'` الممرّرة إلى التوجيه، وإلّا يستخدم `'ltr'`. غالبًا ما تمرّر قوالب Vue المُترجَمة للعرض على الخادم `null` بدلًا من العقدة، فلا يتاح للتوجيه إلا الاتجاه الاحتياطي. إذا كان النص الأولي معلومًا، فاستخدم `useAutoDir()` واربط الناتج مباشرةً بـ`:dir`. راجع [دليل تحديد اتجاه الكتابة](/ar/guide/v-auto-dir) للاطلاع على الأمثلة.

| `vCopy` | `v-copy` أو `v-copy="text"` | ينسخ النص عند النقر. راجع [أوضاع النسخ وإشعاراته](#clipboard). |
| `copyDirective` | `typeof vCopy` | اسم بديل لـ `vCopy`. |
| `vRoving` | `v-roving` أو `v-roving="options"` | يربط التنقل المتكيّف مع الاتجاه عبر `tabindex` المتنقل بحاوٍ. يُسجَّل عامًا باسم `roving` عبر `createRtl()`. راجع [التركيز المتنقل](#roving-focus). |
| `rovingDirective` | `typeof vRoving` | اسم بديل لـ `vRoving`. |
| `vArabicList` | `v-arabic-list` أو `v-arabic-list="'hijai'"` أو `v-arabic-list="{ style, suffix }"` | يرقّم عنصر `<ol>` بالأعداد الأبجدية أو الحروف الهجائية أو الأرقام العربية الهندية أو اللاتينية. يُسجَّل عامًا باسم `arabic-list` عبر `createRtl()`. راجع [علامات القوائم العربية](#list-markers). |
| `arabicListDirective` | `typeof vArabicList` | اسم بديل لـ `vArabicList`. |

تعرض قيم `DefineComponent` الخصائص الموثقة في [BidiText](/ar/guide/bidi-text) و[RtlProvider](/ar/guide/rtl-provider).

## النسخ إلى الحافظة {#clipboard}

| التصدير | التوقيع | السلوك |
| --- | --- | --- |
| `copyText` | `(text: string, options?: CopyTextOptions) => Promise<boolean>` | تكون النتيجة `true` عند نجاح النسخ و`false` عند إخفاقه. يطلب `html: true` الصيغتين `text/plain` و`text/html` معًا؛ في الثانية يُرمَّز النص ويوضع داخل عنصر `span` يحمل سمة الاتجاه. |
| `sanitizeOnCopy` | `(el: HTMLElement, mode?: CopyMode) => () => void` | تُطبّق الوضع المختار على النص العادي عندما ينسخ المستخدم ما حدّده داخل `el`. استدعِ الدالة التي تُعيدها لإزالة مستمع الحدث. |

يأخذ النوع `CopyTextOptions` الشكل `{ mode?: CopyMode; html?: boolean }`. ويقبل `CopyMode` إحدى ثلاث قيم: `'strip'` (الافتراضية) لحذف محارف التحكم في اتجاه النص، أو `'keep'` لنسخ النص كما هو، أو `'isolate'` لإحاطة النص الأصلي بزوج إضافي واحد من محرفَي FSI وPDI دون حذف أي محارف من داخله.

يقبل التوجيه `v-copy` قيمة نصية اختيارية؛ وإذا لم تمرّر قيمة، ينسخ محتوى العنصر النصي (`textContent`). تختار المعدّلات `.strip` و`.keep` و`.isolate` الأوضاع نفسها. يُطلق العنصر حدث `copy-success` عند النجاح أو `copy-error` عند الإخفاق (كلاهما من نوع `CustomEvent`)، ويحمل السمة `data-copied="true"` لمدة ثانيتين عند النجاح. لتخصيص رسائل `aria-live` التي يعلنها قارئ الشاشة، اضبط `data-copy-success` و`data-copy-error` على العنصر نفسه. تجد أمثلة في [دليل النسخ إلى الحافظة](/ar/guide/clipboard).

## عرض الشجرة {#tree}

راجع [دليل الشجرة](/ar/guide/tree) لأمثلة على المكوّن والعناصر المخصّصة. لا تتطلّب الدوال الثلاث الأولى Vue ولا DOM.

| التصدير | التوقيع أو الربط | السلوك |
| --- | --- | --- |
| `treeFlatten` | `(nodes: readonly TreeNode[], expanded: TreeExpanded) => TreeRow[]` | الصفوف الظاهرة بترتيب العمق أولًا. المعرّفات نصوص أو أرقام فريدة. للجذور `parentId: null` و`level: 1` ويبدأ `index` من الصفر. تُتخطّى المعرّفات المتكرّرة. |
| `treeKeyboard` | `(key: string, options: TreeKeyboardOptions) => TreeKeyboardResult \| null` | مرّر `rows` و`activeId` واختياريًا `dir` (افتراضيًا LTR) و`selectionMode` بقيمة `single` أو `multiple`. تعيد `activeId` ومصفوفتَي المعرّفات `expand` و`collapse` ومعرّفي `select` و`toggle` أو null والعَلَم `none`. تعيد null للشجرة الفارغة والمفاتيح غير المدعومة. |
| `treeAria` | `(row: TreeRow, options: TreeAriaOptions) => TreeAriaAttrs` | يحدّد `selected` حالة الاختيار و`label` الاختياري الاسم المقروء. تظهر `aria-expanded` للفروع فقط. |
| `useTreeFocus` | `(options: UseTreeFocusOptions) => UseTreeFocusReturn` | تقبل المراجع `nodes` و`expanded` (مصفوفة أو Set) و`active` (معرّف أو null)، واختياريًا مرجعًا أو دالّة قراءة لـ`dir` و`onSelect(id)`. تعيد `rows` المحسوبة و`onKeydown` و`itemProps(id)` و`containerProps`. |
| `TreeView` | `nodes`، `v-model:expanded`، `v-model:active`، `dir` | مكوّن تستورده محليًا بفتحة `label` تستقبل `{ row }` وحدث `select` يمرّر المعرّف. يتبع الاتجاه أقرب نطاق ثم LTR افتراضيًا. |

## لوحات كانبان {#kanban-board}

راجع [دليل لوحة الكانبان](/ar/guide/kanban-board) لأمثلة على المكوّن والعناصر المخصّصة. لا تتطلّب الدوال الأربع Vue ولا DOM.

| التصدير | التوقيع أو الربط | السلوك |
| --- | --- | --- |
| `boardMove` | `(key: string, options: BoardMoveOptions) => BoardCell \| null` | مرّر `col` و`row` و`counts` (عدد البطاقات في كل عمود) واختياريًا `dir`. ينتقل ArrowRight إلى العمود التالي في LTR وإلى السابق في RTL، ويُحصر الصف في العمود المقصود، ويبقى ArrowUp وArrowDown داخل العمود. تعيد null للمفاتيح الأخرى وللوحة بلا أعمدة، والخلية نفسها عند الحافة. |
| `boardMoveCard` | `(board: T[][], from: BoardCell, to: BoardCell) => T[][]` | تعيد لوحة جديدة دون تغيير المدخل: تغادر البطاقة `from` وتحل في الموضع `to.row` من العمود `to.col`، وكلاهما محصور. والعمود المصدر الفارغ أو اللوحة الفارغة يعطيان نسخة مساوية. |
| `boardDropTarget` | `(point: BoardPoint, columns: readonly BoardColumnRect[], dir?: Direction) => BoardDropTarget \| null` | تحلّ المستطيلات المادية للأعمدة، المرتبة منطقيًا، موضع المؤشر إلى `{ col, index }`، حيث `index` هو عدد البطاقات التي يقع منتصفها الرأسي فوق النقطة. تذهب الفجوة إلى العمود الأقرب، والتعادل إلى الأبعد في اتجاه القراءة، والنقطة خارج الأعمدة تعيد `null`. |
| `boardAnnounce` | `(move: BoardMove, options: BoardAnnounceOptions) => string` | نص منطقة الإعلان لالتقاط أو نقل أو تثبيت أو إلغاء، بالإنجليزية أو العربية، مع عزل اسم البطاقة واسم العمود وأرقام محلية. تعطي `names` أسماء الأعمدة وتختار `locale` اللغة. |
| `boardColumnName` | `(names: readonly string[] \| undefined, col: number, locale?: string) => string` | القيمة `names[col]`، أو اسم مرقّم بديل بلغة `locale`. |
| `boardLanguage` | `(locale?: string) => 'ar' \| 'en'` | اللغة التي تُكتب بها الإعلانات. |
| `useBoard` | `(options: UseBoardOptions) => UseBoardReturn` | تقبل `columns` (مرجعًا أو دالّة قراءة أو مصفوفة) واختياريًا `dir` و`names` و`locale` و`getLabel` و`onMove`. تعيد `board` و`focus` و`grabbed` و`announcement` و`onKeydown` و`grab` و`drop` و`cancel` و`columnName` و`dir`. |
| `KanbanBoard` | `columns` و`dir` و`names` و`locale` و`getLabel`؛ فتحتا `column` و`card`؛ الحدثان `move` و`update:columns` | مكوّن تستورده محليًا يقع عموده الأول عند بداية السطر (اليمين في RTL)، بموضع توقّف متنقّل واحد ونقل للبطاقات بلوحة المفاتيح ومنطقة إعلان مهذّبة. |

## التركيز المتنقل {#roving-focus}

تنقّل متكيّف مع الاتجاه بنمط `tabindex` المتنقل للمكوّنات المركّبة (أشرطة الأدوات وعلامات التبويب والقوائم ومجموعات أزرار الاختيار). لا تعتمد `createRovingFocus` ولا `vRoving` على Vue وقت التشغيل وهما آمنتان مع SSR. راجع [دليل التركيز المتنقل](/ar/guide/roving-focus) للاطلاع على الأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `createRovingFocus` | `(root: HTMLElement \| null \| undefined, options?: RovingFocusOptions) => RovingFocusController` | ربط مستمعي التركيز المتنقل ومراقب `MutationObserver` بالعنصر `root`. تعيد `{ destroy, refresh, focus(index) }`. |
| `useRovingFocus` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options?: MaybeRefOrGetter<RovingFocusOptions \| undefined>) => RovingFocusController` | دالة تركيبية لـ Vue تتبع تركيب العنصر والخيارات التفاعلية وتعيد دوال فارغة أثناء SSR. |
| `vRoving` | `ObjectDirective<HTMLElement, RovingDirectiveValue>` | توجيه Vue يُسجَّل عامًا باسم `roving` عبر `createRtl()`؛ والاسم البديل `rovingDirective`. |

```ts
export type RovingOrientation = 'horizontal' | 'vertical' | 'both'

export interface RovingFocusOptions {
  selector?: string
  orientation?: RovingOrientation
  loop?: boolean
  direction?: Direction
  skipDisabled?: boolean
  activateOnFocus?: boolean
}

export interface RovingChangeDetail {
  index: number
  element: HTMLElement
}

export interface RovingFocusController {
  destroy: () => void
  refresh: () => void
  focus: (index: number) => void
}
```

تُختار العناصر افتراضيًا عبر `[data-roving]`، وإذا لم توجد فعبر `[role="tab"], [role="menuitem"], [role="radio"]`. يمرّ مفتاحا `ArrowLeft` و`ArrowRight` عبر `logicalArrow` وفق اتجاه الحاوي المحسوب لحظة الضغط ما لم يُحدَّد `direction` صراحةً. ويتحرك `ArrowUp` و`ArrowDown` حين تكون `orientation` هي `'vertical'` أو `'both'`، بينما يقفز `Home` و`End` إلى أول وآخر عنصر متاح، وتُتجاهل مفاتيح `Tab` واختصارات `Ctrl`/`Alt`/`Meta` وتركيب IME وحقول الإدخال داخل العناصر. ويُطلق الحدث الصاعد `roving-change` من نوع `CustomEvent<RovingChangeDetail>` كلما تغيّر العنصر النشط.

## محاور الرسوم البيانية {#chart-axis}

استورد الدوال من `vue-rtl-kit`. وحدها `useChartAxis` تحتاج إلى Vue. راجع [محاور الرسوم البيانية](/ar/guide/chart-axis) لمثال باستخدام SVG.

| التصدير | السلوك |
| --- | --- |
| `niceTicks(min, max, options?)` | تعيد `NiceTicksResult` وفيها تدريجات `ticks` تصاعدية وخطوة موجبة `step` وحدّان `min` و`max`. تقبل `NiceTicksOptions` عددًا تقريبيًا `count` (افتراضيًا `5`) و`includeZero` (افتراضيًا `false`) وخطوة موجبة ثابتة `step`. ترفض القيم غير المنتهية بخطأ `TypeError`، والعدد أو الخطوة غير الموجبين أو تجاوز ١٠٠٬٠٠٠ تدريجة بخطأ `RangeError`. |
| `formatTick(value, options?)` | تعزل العدد وتُلحق به مرتبة العدد والوحدة عند الحاجة. خيارات `FormatTickOptions`: اللغة `locale` (`'ar'`) ونظام الأرقام `numberingSystem` والاختصار `compact` (`true`) والوحدة `unit` والعملة `currency`. تُعطى النسبة بالنقاط المئوية. |
| `formatTicks(ticks, options?)` | تعيد مصفوفة `string[]` بنظام أرقام واحد وعدد موحّد من المنازل العشرية. |
| `mirrorScale([a, b], { dir })` | تعيد زوج إحداثيات جديدًا، وهو `[b, a]` في RTL. |
| `mirrorBand(index, count, dir)` | تعكس فهرس الفئة الذي يبدأ من الصفر. أما `mirrorBand(x, bandwidth, width, dir)` فتعكس موضع الحافة اليسرى للمستطيل. |
| `mirrorAnchor(anchor, dir)` | تبدّل `start` و`end` في RTL وتُبقي `middle`. تقبل مثل `mirrorBand` نص الاتجاه أو كائن `MirrorOptions` بالشكل `{ dir }`. |
| `legendOrder(items, dir)` | تعيد نسخة بترتيب الرسم من اليسار إلى اليمين، معكوسة في RTL. |
| `axisSide(side, dir)` | تحوّل `start` و`end` إلى `left` و`right` في LTR وإلى `right` و`left` في RTL. |
| `useChartAxis({ domain, width, dir?, locale? })` | تقبل `UseChartAxisOptions` قيمًا أو مراجع أو دوال قراءة، و`domain` زوج من الأعداد. تضمّ `UseChartAxisReturn` مرجعين محسوبين `ticks` و`labels` ودالتَي `scale(value)` و`invert(pixel)` بين طرفي التدريج. تعمل عند العرض على الخادم. |

## التركيز داخل الشبكات {#grid-focus}

تنقّل ثنائي الأبعاد متكيّف مع الاتجاه بنمط `tabindex` المتنقل لجداول البيانات والتقاويم وشبكات الصور. لا تعتمد `nextGridCell` ولا `createGridFocus` على Vue وآمنتان مع SSR؛ وتستعلم `useGridFocus` عن الخلايا عبر `data-row` و`data-col`؛ ويتعامل `v-grid-focus` مع جدول أو عنصر شبكة. راجع [دليل التنقّل داخل الشبكات](/ar/guide/gridfocus) للأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `nextGridCell` | `(cell: GridCell, key: GridKey, options: GridNavigationOptions) => GridCell` | تعيد الخلية التالية أو الخلية نفسها عند الطرف. يتبادل `ArrowLeft` و`ArrowRight` في `'rtl'`، وينقل `ArrowUp` و`ArrowDown` بين الصفوف، ويقفز `Home` و`End` إلى بداية الصف ونهايته وفق ترتيب القراءة، وينقل `Ctrl+Home` و`Ctrl+End` إلى أول وآخر خلية، ويقفز `PageUp` و`PageDown` بمقدار `pageSize` صفًا. |
| `createGridFocus` | `(options: GridFocusOptions) => GridFocusController` | متحكّم بلا واجهة يعيد `{ active, move(key, event?), set(cell), onKeydown(event), tabIndexFor(cell), attrs(cell), update(options) }` مع محطة Tab واحدة متنقلة. |
| `useGridFocus` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options: MaybeRefOrGetter<UseGridFocusOptions \| undefined>) => UseGridFocusReturn` | دالة تركيبية لـ Vue ذات `dir` وخيارات تفاعلية؛ تستعلم عبر `[data-row][data-col]` وتركّز على العنصر النشط وتعيد المزامنة عند تقلّص الصفوف وتعيد دوال فارغة أثناء SSR. |
| `vGridFocus` | `ObjectDirective<HTMLElement, GridFocusDirectiveValue>` | توجيه Vue لجدول أو عنصر شبكة بخيارات `{ dir?, wrap? }`. والاسم البديل `gridFocusDirective`. يزيل المستمعات والمراقب عند إلغاء التركيب. |

```ts
export type GridWrap = 'none' | 'row' | 'grid'
export interface GridCell { row: number; col: number }
export interface GridSpan { rowSpan?: number; colSpan?: number; rows?: number; cols?: number }
export interface GridNavigationOptions {
  rows: number
  cols: number
  dir?: Direction
  wrap?: GridWrap
  skip?: (cell: GridCell) => boolean
  rowLengths?: readonly number[] | ((row: number) => number)
  pageSize?: number
  spans?: ((cell: GridCell) => GridSpan | null | undefined) | Record<string, GridSpan | null | undefined>
}
export interface GridFocusOptions extends GridNavigationOptions {
  initial?: GridCell
  onChange?: (cell: GridCell) => void
}
export interface GridFocusAttrs { tabindex: 0 | -1; 'data-row': number; 'data-col': number }
export interface GridFocusController {
  readonly active: GridCell
  move: (key: GridKey, event?: GridKeyEventLike) => GridCell
  set: (cell: GridCell) => GridCell
  onKeydown: (event: GridKeyEventLike) => boolean
  tabIndexFor: (cell: GridCell) => 0 | -1
  attrs: (cell: GridCell) => GridFocusAttrs
  update: (options: GridFocusOptions) => GridCell
}
```

القيمة الافتراضية لـ`dir` هي `'ltr'` في `nextGridCell` و`createGridFocus`، بينما تقرأ الدالة التركيبية والتوجيه أقرب سمة `dir` عند عدم تمرير اتجاه. تحدد `skip` الخلايا المعطّلة وتُتخطّى الصفوف المعطّلة كاملة، وتدعم `rowLengths` الصفوف غير المتساوية، وتُتخطّى الخلايا المغطّاة بـ`spans` مثل الخلايا المعطّلة. وتُتجاهل تركيبات `Ctrl`/`Meta`/`Alt`/`Shift` الأخرى وتركيب IME (`isComposing` و`'Process'` و`keyCode === 229`). وتُعالج الحالات `0` صفوف وشبكة `1x1` وتقلّص الصفوف أثناء التركيز بأمان.

## التنقّل بين الصفحات {#pagination}

استورد `paginationRange` و`pageLabel` و`usePagination` و`PaginationNav` من `vue-rtl-kit`. كلها تعمل عند العرض على الخادم. راجع [دليل التنقّل بين الصفحات](/ar/guide/pagination) لأمثلة على المكوّن والوسوم المخصّصة.

### دوال النطاق والتسمية

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `paginationRange` | `(options: PaginationRangeOptions) => PaginationItem[]` | تعيد أرقام الصفحات وعلامات الحذف بالترتيب المنطقي التصاعدي. لا تعكس النتيجة في RTL. |
| `pageLabel` | `(n: number, options?: PageLabelOptions) => string` | تنسّق تسمية صفحة أو إجراء تنقّل بالإنجليزية أو العربية. |

يتضمن `PaginationRangeOptions` الخيارين `page: number` و`pageCount: number`، والخيارين الاختياريين `siblings?: number` (افتراضيًا `1`؛ الصفحات المحيطة بالحالية) و`boundaries?: number` (افتراضيًا `1`؛ الصفحات عند كل طرف). تُقتطع الأجزاء الكسرية من القيم المنتهية وتُحَدّ عند `Number.MAX_SAFE_INTEGER`. تستبدل القيم غير المنتهية بـ`1` للصفحة والجوار والأطراف، وبـ`0` لعدد الصفحات. لا يقلّ عدد الصفحات أو الجوار أو الأطراف عن الصفر. تُحصر الصفحة الحالية بين `1` و`pageCount`، أو تصبح `0` إذا كان العدد صفرًا.

النوع `PaginationItem` اتحاد يميّز بين `{ type: 'page', page: number, key: string }` و`{ type: 'ellipsis', key: string }`. يثبت مفتاح الصفحة برقمها، ومفتاح علامة الحذف بطرفها المنطقي. إذا كانت الفجوة صفحة واحدة فقط، تظهر الصفحة بدل علامة الحذف. بعد تطبيع الخيارات، يكون طول النطاق دائمًا `min(pageCount, 2 * boundaries + 2 * siblings + 3)`، بما في ذلك علامات الحذف. إذا كان العدد صفرًا فالناتج مصفوفة فارغة.

يتضمن `PageLabelOptions` الحقول `locale?: string` (افتراضيًا `'en'`) و`kind?: PaginationLabelKind` (افتراضيًا `'page'`) و`total?: number`. يقبل `PaginationLabelKind` القيم `'page'` و`'of'` و`'prev'` و`'next'` و`'first'` و`'last'`. استخدم `'of'` مع `total` لعرض `الصفحة ٣ من ١٠` أو `Page 3 of 10`؛ وعند غياب `total` تظهر `الصفحة ٣` أو `Page 3`. تتجاهل تسميات الإجراءات (مثل `الصفحة السابقة`) القيمتين `n` و`total`. تستخدم اللغات العربية الأرقام العربية الهندية افتراضيًا، وتستخدم غيرها الأرقام الغربية. يمكن تجاوز الافتراضي بإضافة نظام الأرقام إلى وسم اللغة: يستخدم `ar-MA-u-nu-latn` الأرقام الغربية، ويستخدم `en-u-nu-arab` الأرقام العربية الهندية.

### `usePagination`

يتلقى `UsePaginationOptions` الحقلين `page` و`pageCount` من نوع `MaybeRefOrGetter<number>`، والحقلين الاختياريين `siblings` و`boundaries` من نوع `MaybeRefOrGetter<number | undefined>`، والحقلين الاختياريين `locale` و`dir` من نوع `MaybeRefOrGetter<string | undefined>` و`MaybeRefOrGetter<Direction | undefined>` على الترتيب. مرّر مرجعًا قابلًا للكتابة أو مرجعًا محسوبًا بدالة ضبط إلى `page`، أو مرّر `onPageChange?: (page: number) => void` لمعالجة طلبات التغيير بدل الكتابة إلى المصدر. إذا كان المصدر للقراءة فقط، أعد تمرير القيمة المطلوبة إلى `page` بعد اعتمادها. يعمل رقم الصفحة العادي دون رد نداء كحالة ابتدائية داخلية. لا تحدث الكتابة ولا يُستدعى رد النداء إلا عند طلب تنقّل يغيّر الصفحة المطبّعة. إذا تغيّر عدد الصفحات، تُحصر الصفحة المعروضة دون تعديل النموذج.

تُختار اللغة بالترتيب: `locale` الصريحة، ثم لغة أقرب `<RtlProvider>` أو `createRtl()`، ثم `'en'`. ويُختار الاتجاه بالترتيب: `dir` الصريح، ثم اتجاه أقرب نطاق، ثم ما تستنتجه [`directionOfLocale`](/ar/guide/text-helpers) من اللغة المختارة.

| العضو في `UsePaginationReturn` | النوع | الوصف |
| --- | --- | --- |
| `items` | `ComputedRef<PaginationItem[]>` | عناصر الصفحات وعلامات الحذف بالترتيب المنطقي. |
| `page` | `WritableComputedRef<number>` | الصفحة الحالية المطبّعة؛ إسناد قيمة إليه يكافئ استدعاء `goTo`. |
| `canPrev` و`canNext` | `ComputedRef<boolean>` | إمكان التنقّل في كل اتجاه. كلاهما `false` عند انعدام الصفحات. |
| `locale` و`dir` | `ComputedRef<string>` و`ComputedRef<Direction>` | اللغة والاتجاه بعد تحديدهما. |
| `prev` و`next` و`first` و`last` | `() => void` | التنقّل إلى صفحة مجاورة أو إلى أحد الطرفين دون التفاف. |
| `goTo` | `(page: number) => void` | طلب صفحة مع حصرها في النطاق المتاح. |
| `onKeydown` | `(event: PaginationKeyEvent) => void` | اربطها بحدث `keydown` على الحاوي. تعالج السهمين الأيسر والأيمن (معكوسين في RTL) وHome وEnd. يقبل `PaginationKeyEvent` حدث `KeyboardEvent` أو كائنًا متوافقًا فيه `key` و`preventDefault()`. |
| `ariaLabel` | `(item: PaginationItem \| PaginationLabelKind) => string \| undefined` | تسمية عنصر صفحة أو إجراء مثل `ariaLabel('prev')`. تعطي `'page'` و`'of'` تسمية الصفحة الحالية، وتشمل `'of'` الإجمالي المطبّع. تعيد `undefined` لعلامة الحذف. |
| `navRef` | `Ref<HTMLElement \| null>` | اربطه بحاوي التنقّل. مرّر `:data-page="item.page"` إلى كل زر صفحة لتتمكّن الدالة من توجيه التركيز إليه. |
| `tabIndex` | `(item: PaginationItem) => 0 \| -1` | يعيد `0` للصفحة الحالية فقط. اربطه بـ`tabindex` على أزرار الصفحات. |

في المتصفّح يتبع التركيز الصفحة الحالية الجديدة بعد أن يعرضها Vue إذا كان داخل الحاوي أصلًا. أمّا إذا كان خارجه، فيظل في موضعه.

### `PaginationNav`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `page` | `number` | `1` |
| `pageCount` | `number` | مطلوبة |
| `siblings` و`boundaries` | `number` | `1` لكل منهما |
| `locale` | `string` | لغة النطاق، ثم `'en'` |
| `dir` | `Direction` | اتجاه النطاق، ثم الاتجاه المستنتج من اللغة |

يطلق المكوّن الحدث `update:page` برقم الصفحة الجديدة. إذا مرّرت `page`، فاستخدم `v-model:page` (أو عالج الحدث بنفسك) لإعادة القيمة إليه. وإذا لم تمرّرها، يدير المكوّن اختياره داخليًا بدءًا من الصفحة `1`. تسجّل `createRtl()` المكوّن عمومًا ما لم يكن `registerGlobals` يساوي `false`، ويمكن أيضًا استيراده محليًا. يمكن استبدال اسم عنصر `<nav>` الجذري الافتراضي (`ترقيم الصفحات` أو `Pagination`) بالسمة `aria-label`. زر الصفحة الحالية هو الوحيد في ترتيب Tab ويحمل `aria-current="page"`. يُعطّل زرّا السابق والتالي عند الطرف المقابل لكل منهما. علامات الحذف غير تفاعلية ومخفية عن التقنيات المساعدة.

| المنفذ | خصائص المنفذ | ما يستبدله |
| --- | --- | --- |
| `#item` | `PaginationItemSlotProps`: `{ item: PaginationItem, label: string \| undefined, text: string, current: boolean }` | محتوى زر الصفحة أو علامة الحذف. قيمة `text` هي رقم الصفحة الموطّن أو `…`، وتكون `label` غير معرّفة لعلامة الحذف. |
| `#prev` و`#next` | `PaginationArrowSlotProps`: `{ label: string, disabled: boolean, dir: Direction }` | أيقونة السهم في الزر المعني. |

تستبدل المنافذ المحتوى فقط، مع الإبقاء على الزر أو عنصر `span` الحاوي وتسميات الإتاحة ومعالجة النقر وإدارة التركيز.

## صفّ السحب {#swipe-row}

استورد `swipeProgress` و`swipeSettle` و`swipeKeyboard` و`swipeStyle` و`SWIPE_ROW_MIN_VELOCITY` و`useSwipeRow` و`SwipeRow` من `vue-rtl-kit`. لا تعتمد الدوال المساعدة على Vue ولا على DOM وتستورد الأنواع المشتركة فقط. راجع [دليل صفوف السحب](/ar/guide/swipe-row) للأمثلة.

### دوال صفّ السحب

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `swipeProgress` | `(options: SwipeProgressOptions) => SwipeProgressResult` | تعيد `{ reveal, side }` (`side` هي `'start'` أو `'end'` أو `null`). السحب نحو نهاية السطر (`+X` في LTR و`-X` في RTL) يكشف `'start'` محصورًا عند `maxReveal` (أو `width` كبديل). |
| `swipeSettle` | `(reveal: number, velocity: number, options: SwipeSettleOptions) => SwipeRowState` | تحسم `'closed'` أو `'start'` أو `'end'` من `reveal` و`velocity` الموقّعتَين منطقيًا. رتيبة غير متناقصة في `reveal` وفق الترتيب `'end' < 'closed' < 'start'`. |
| `swipeKeyboard` | `(key: string, options: SwipeKeyboardOptions) => SwipeRowState \| null` | الحالة التالية أو `null`: يفتح `ArrowRight` الجهة `'start'` في LTR و`'end'` في RTL، ويعكسه `ArrowLeft`، ويغلق `Escape` عند الفتح. |
| `swipeStyle` | `(reveal: number, side: SwipeRowSide \| null, dir?: Direction) => SwipeRowStyle` | تعيد `{ transform: 'translateX(...px)' }` بالبكسل الفعلي. |

### `useSwipeRow`

تأخذ `useSwipeRow({ dir?, maxReveal?, disabled?, threshold?, modelValue? })` اتجاهها من أقرب نطاق `<RtlProvider>` / `createRtl()` ثم `'ltr'`، وتعيد `{ state, rowStyle, onPointerdown, onKeydown, open, close, dir }`.

### `SwipeRow`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `dir` | `Direction` | أقرب نطاق اتجاه، ثم `'ltr'` |
| `maxReveal` | `number` | `120` |
| `modelValue` | `SwipeRowState` | `'closed'` |

المنافذ: `default` (`{ state, open, close }`) و`start` (`{ state, close }`) و`end` (`{ state, close }`). استورد `SwipeRow` محليًا.

## مفتاح التبديل {#switch}

استورد `switchThumbOffset` و`switchDragEnd` و`switchKeyboard` و`switchAria` و`SWITCH_TRAVEL` و`useSwitch` و`ToggleSwitch` من `vue-rtl-kit`. لا تعتمد الدوال المساعدة على Vue ولا على DOM، وكل الصادرات تعمل عند العرض على الخادم. راجع [دليل مفاتيح التبديل](/ar/guide/toggle-switch) للأمثلة.

### دوال مفتاح التبديل

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `switchThumbOffset` | `(checked: boolean, dir?: Direction, options?: SwitchOffsetOptions) => number` | الإزاحة بالبكسل الفعلي: `0` عند الإيقاف، و`+travel` في LTR و`-travel` في RTL عند التفعيل. الافتراضيان `'ltr'` و`20`؛ تعود المسافة السالبة أو غير المنتهية إلى `20`، وتبقى `0` صفرًا. |
| `switchDragEnd` | `({ startX, currentX, dir, travel, checked }: SwitchDragEndOptions) => boolean` | حالة التفعيل الجديدة بعد إفلات السحب. السحب بنصف المسافة على الأقل نحو نهاية السطر يفعّل المفتاح، والعكس يوقفه، والسحب الأقصر أو غير المنتهي يبقي `checked`. |
| `switchKeyboard` | `(key: string, options: SwitchKeyboardOptions) => boolean \| null` | الحالة الجديدة لضغطة مفتاح، أو `null` إن لم يُعالج. تبدّل المسافة (`' '` و`'Space'` و`'Spacebar'`) وEnter؛ ويفعّل ArrowRight في LTR ويوقف في RTL، ويفعّل ArrowLeft في RTL ويوقف في LTR. |
| `switchAria` | `(checked: boolean, options?: SwitchAriaOptions) => SwitchAria` | `{ role: 'switch', 'aria-checked': 'true' \| 'false' }`، مع `aria-label` أو `aria-disabled` أو `aria-readonly` فقط عند تمريرها أو كونها `true`. |

القيمة `SWITCH_TRAVEL` هي `20`. النوع `SwitchOffsetOptions` (واسمه البديل `SwitchThumbOffsetOptions`) هو `{ travel?: number }`. والنوع `SwitchDragEndOptions` (واسمه البديل `SwitchDragOptions`) هو `{ startX: number, currentX: number, dir?: Direction, travel?: number, checked: boolean }`. والنوع `SwitchKeyboardOptions` هو `{ checked: boolean, dir?: Direction }`. والنوع `SwitchAriaOptions` هو `{ label?: string, disabled?: boolean, readOnly?: boolean }`. والنوع `SwitchAria` هو كائن السمات الذي تعيده `switchAria`.

### `useSwitch`

تدير `useSwitch(options: UseSwitchOptions): UseSwitchReturn` مفتاح تبديل لوسمك الخاص. تعمل داخل مكوّن أو نطاق تأثيرات أو منفردة؛ وداخل المكوّن أو النطاق تلغي السحب النشط وتزيل كل مستمع عند الإزالة.

| حقل `UseSwitchOptions` | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `modelValue` | `Ref<boolean>` | مطلوب؛ مرجع قابل للكتابة يحمل هل المفتاح مفعّل |
| `dir` | `MaybeRefOrGetter<Direction \| undefined>` | أقرب نطاق اتجاه، ثم `'ltr'` |
| `travel` | `MaybeRefOrGetter<number \| undefined>` | `20`؛ تصير القيم السالبة أو غير المنتهية `20`، وتبقي `0` المقبض ثابتًا |
| `disabled` | `MaybeRefOrGetter<boolean \| undefined>` | `false` |
| `readOnly` | `MaybeRefOrGetter<boolean \| undefined>` | `false` |
| `label` | `MaybeRefOrGetter<string \| undefined>` | يُحذف من ARIA عند غيابه |

| العضو في `UseSwitchReturn` | النوع | الوصف |
| --- | --- | --- |
| `checked` | `ComputedRef<boolean>` | الحالة الحالية متتبّعةً للنموذج. |
| `toggle` | `() => boolean` | تقلب المفتاح ما لم يكن معطّلًا أو للقراءة فقط، وتعيد الحالة الناتجة. |
| `thumbStyle` | `ComputedRef<CSSProperties>` | `{ transform: 'translateX(offsetpx)' }` بالبكسل الفعلي الموقّع: `0` عند الإيقاف، و`+travel` في LTR و`-travel` في RTL عند التفعيل، مع معاينة محصورة أثناء السحب. |
| `rootProps` | `ComputedRef<SwitchRootProps>` | `role="switch"` و`aria-checked` و`aria-label`/`aria-disabled`/`aria-readonly` عند الحاجة و`dir` و`tabindex` (`-1` أثناء التعطيل فقط، فيبقى مفتاح القراءة فقط قابلًا للتركيز) و`disabled` الأصلي أثناء التعطيل ونمط `touch-action: pan-y` ليحرّك السحب الأفقي باللمس المقبض، ومستمعي لوحة المفاتيح والمؤشر والنقر. يبدّل مستمع النقر الحالة عند نقر `<label for>` ويتجاوز فقط النقرة التي تلي ضغطة مؤشر عالجها المفتاح. |
| `onKeydown` و`onPointerdown` | معالجتا أحداث | المستمعان نفسهما المضمّنان في `rootProps`، للربط اليدوي. |

تبدّل المسافة وEnter، ويفعّل السهم الأفقي المتجه نحو نهاية السطر المفتاح (ArrowRight في LTR وArrowLeft في RTL) ويوقفه السهم المقابل. تُتجاهل المفاتيح المعدّلة وتركيب IME والأحداث الملغاة مسبقًا عبر `preventDefault()`. يبدأ الزر الأساسي السحب ويحتجز المؤشر حيث يُدعم: يتبع المقبض المؤشر حتى الإفلات، والإفلات بعد نصف المسافة يختار الطرف المتجه إليه عبر `switchDragEnd`، والسحب الأقصر يعود، والضغط دون حركة يبدّل الحالة. يعيد `pointercancel` وإزالة النطاق المقبض دون تغيير النموذج. تربط `rootProps` كل المستمعات عبر Vue فتُزال عند إلغاء التركيب، والتهيئة لا تقرأ DOM.

### `ToggleSwitch`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `modelValue` | `boolean` | `false`؛ احذفها ليدير الحالة داخليًا |
| `dir` | `Direction` | أقرب نطاق اتجاه، ثم `'ltr'` |
| `disabled` | `boolean` | `false` |
| `label` | `string` | — |
| `travel` | `number` | `20` |

استورد المكوّن محليًا؛ لا تسجّله `createRtl()`. يطلق `update:modelValue` بالقيمة المنطقية الجديدة، ويعرض `<button type="button" role="switch" class="rtl-switch">` بسمات ARIA والاتجاه ومحطة Tab والمستمعات، ويضع بداخله `<span class="rtl-switch-thumb" aria-hidden="true">` بنمط التحويل. يستخدم `<button>` تخطيطًا وألوانًا أساسية مضمّنة، فلا يلزم ملف أنماط؛ وأعد تنسيق الصنفين حسب الحاجة. يستخدم التخطيط الأساسي خصائص منطقية (`inlineSize` و`blockSize` و`insetInlineStart`) ويحمل تحويل المقبض الاتجاه، فيجلس المقبض المفعّل عند الحافة اليسرى الفعلية في `dir="rtl"` وعند الحافة اليمنى في `dir="ltr"`. إذا حُذفت `modelValue`، يحتفظ المكوّن بقيمة منطقية محلية ويتابع نقرات المؤشر الحقيقية مرة واحدة ويطلق كل تغيير. وتمرير `modelValue` يجعله متحكَّمًا به. تتحول `label` إلى `aria-label`، والمفاتيح المعطّلة تحمل `aria-disabled="true"` والسمة الأصلية `disabled`، ولا يضيف المكوّن مستمعات عامة ولا مؤقّتات.

## الإشعارات المنبثقة {#toasts}

استورد `toastPlacement` و`toastDuration` و`createToastQueue` و`swipeDismiss` و`toastAria` و`useToasts` و`ToastRegion` من `vue-rtl-kit`. الخمس الأولى لا تعتمد على Vue ولا على DOM، والسبع كلها تعمل عند العرض على الخادم. راجع [دليل الإشعارات](/ar/guide/toast) للأمثلة.

### دوال الموضع والمدة والسحب والدور

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `toastPlacement` | `(position?: ToastPosition, dir?: Direction) => ToastPlacement` | تحوّل موضعًا منطقيًا إلى إزاحات منطقية وإلى الجهة التي يدخل منها الإشعار. الافتراضيان: `'top-end'` و`'ltr'`. |
| `toastDuration` | `(text: string, options?: ToastDurationOptions) => number` | المدة التي تحتاج إليها الرسالة على الشاشة بالمللي ثانية، بحسب عدد كلماتها. |
| `swipeDismiss` | `(delta: number, options?: SwipeDismissOptions) => SwipeDismissResult` | تحدّد هل يغلق السحب الأفقي الإشعار، أم يعيده إلى مكانه، أم لا يُعدّ سحبًا. |
| `toastAria` | `(toast: { kind?: ToastKind }) => ToastAria` | قيمة `role` و`aria-live` لإشعار من ذلك النوع. |

قيم `ToastPosition` هي `'top-start'` و`'top-end'` و`'top-center'` و`'bottom-start'` و`'bottom-end'` و`'bottom-center'`. يُعامل أي موضع خارج هذه القائمة على أنه `'top-end'`، وأي اتجاه غير `'rtl'` على أنه `'ltr'`.

النوع `ToastPlacement` هو `{ block, inline, insets, enter }`. قيمة `block` هي `'start'` أو `'end'`، وقيمة `inline` هي `'start'` أو `'center'` أو `'end'`. `insets` كائن من النوع `ToastInsets` يُنشر في النمط: `insetBlock` قيمتها `'0 auto'` أو `'auto 0'`، و`insetInline` قيمتها `'0 auto'` أو `'auto 0'`، أو `'0'` لمنطقة في الوسط تمتدّ على المحور السطري كله. تتوقف الإزاحات على الموضع وحده، ويحلّها المتصفّح بحسب اتجاه العنصر. `enter` هو `{ x, y }`، وكل منهما `-1` أو `0` أو `1` بوحدة حجم الإشعار نفسه على المحورين الفعليين. الموضع عند البداية أو النهاية يدخل من حافته السطرية، فتكون `x` مساوية `1` إذا كانت المنطقة على اليمين و`-1` إذا كانت على اليسار. الموضع في الوسط يدخل من حافته الكتلية: `y` تساوي `-1` في الأعلى و`1` في الأسفل.

يتضمن `ToastDurationOptions` الحقول `base` (افتراضيًا `3000`) و`perWord` (`250`) و`min` (`3000`) و`max` (`10000`)، وكلها بالمللي ثانية. الناتج هو `base + words * perWord` مقرّبًا ومحصورًا بين `min` و`max`. الكلمة هي تتابع محارف بين مسافات يحتوي حرفًا أو رقمًا، فتُعدّ العربية المشكولة عدًّا عاديًا ولا تُعدّ علامات الترقيم المنفردة. إذا لم يكن التقدير عددًا، فالناتج `min`.

يتضمن `SwipeDismissOptions` الحقول `dir` (افتراضيًا `'ltr'`) و`position` (`'top-end'`) و`threshold` (`60`). `delta` هي المسافة الأفقية بالبكسل، موجبة نحو اليمين. يغادر الإشعار نحو الحافة السطرية التي يقع عندها: الناتج `'dismiss'` إذا قطع السحب `threshold` بكسل على الأقل نحو تلك الحافة، و`'snap-back'` إذا قطع أقل، و`'none'` إذا اتجه إلى الجهة الأخرى أو كان صفرًا أو لم يكن عددًا. يقبل إشعار الوسط الجهتين.

تعيد `toastAria` القيمة `{ role: 'alert', 'aria-live': 'assertive' }` للنوعين `'warning'` و`'error'`، والقيمة `{ role: 'status', 'aria-live': 'polite' }` للنوعين `'info'` و`'success'` وعند غياب النوع.

### `createToastQueue`

تتلقى `createToastQueue(options?: ToastQueueOptions): ToastQueue` الخيار `limit` (افتراضيًا `3`؛ القيم الأقل من `1` تصبح `1` وتُقتطع الكسور) والخيار `dedupe` (افتراضيًا `true`). القائمة غير قابلة للتعديل: تعيد كل دالة القائمة التالية وتترك الحالية دون تغيير. لا تقرأ القائمة ساعة ولا تضبط مؤقّتًا؛ مرّر كل وقت عددًا منتهيًا بالمللي ثانية.

| العضو في `ToastQueue` | النوع | الوصف |
| --- | --- | --- |
| `toasts` | `readonly Toast[]` | الإشعارات في القائمة، الأقدم أولًا. |
| `nextExpiry` | `number \| null` | أقرب وقت انتهاء بين الإشعارات الجارية، أو `null` إذا لم يكن هناك عدّ تنازلي. |
| `add` | `(toast: ToastInput, now: number) => ToastAddResult` | تضيف إشعارًا أو تستبدله أو تدمجه. تعيد `{ queue, id, evicted, deduped }`. |
| `dismiss` | `(id: string) => ToastQueueStep` | تزيل إشعارًا. |
| `pause` | `(id: string, t: number) => ToastQueueStep` | توقف العدّ التنازلي لإشعار وتحفظ ما تبقّى من وقته. |
| `resume` | `(id: string, t: number) => ToastQueueStep` | تستأنف العدّ من الوقت المحفوظ. |
| `tick` | `(t: number) => ToastQueueStep` | تزيل كل إشعار حلّ وقت انتهائه عند `t` أو قبله. |
| `setLimit` | `(limit: number) => { queue: ToastQueue, evicted: string[] }` | تغيّر الحدّ وتزيل ما يزيد عليه. |

النوع `ToastQueueStep` هو `{ queue, expired }`، ولا تتضمن `expired` معرّفات إلا مع `tick`. تعيد `dismiss` و`pause` و`resume` و`tick` كائن القائمة نفسه إذا لم تغيّر شيئًا، كما في معرّف غير موجود أو إشعار موقوف أصلًا.

النوع `ToastInput` هو `{ text: string, id?: string, kind?: ToastKind, duration?: number, sticky?: boolean, data?: unknown }`. قيم `ToastKind` هي `'info'` (الافتراضي) و`'success'` و`'warning'` و`'error'`. القيمة الافتراضية لـ`duration` هي `toastDuration(text)`، وتُستخدم أيضًا للقيم الصفرية والسالبة وغير العددية. الإشعار ذو `sticky` لا ينتهي ولا يُزاح. تُولَّد المعرّفات بالصيغة `toast-1` ثم `toast-2` وهكذا؛ تجنّب هذه الصيغة في معرّفاتك.

تتبع `add` هذه القواعد:

- مع `id` موجود في القائمة، يحلّ الإشعار الجديد محلّ القديم في مكانه، بعدد `1` ومؤقّت جديد.
- دون `id` ومع تفعيل `dedupe`، يُدمج الإشعار الذي يطابق `kind` و`text` لإشعار في القائمة: يزيد `count` واحدًا، ويبدأ المؤقّت من جديد بالمدة الجديدة، وتُستبدل `data`، وتكون `deduped` مساوية `true`.
- في غير ذلك يُضاف الإشعار إلى آخر القائمة. إذا تجاوزت القائمة حدّها، تُزال أقدم الإشعارات غير الثابتة وتُذكر في `evicted`. لا يُزاح الإشعار المضاف للتوّ ولا الإشعارات الثابتة، فقد تتجاوز قائمة من الإشعارات الثابتة حدّها.
- الإشعار الذي يستبدل إشعارًا موقوفًا أو يُدمج فيه يبقى موقوفًا.

يتضمن `Toast` الحقول `id` و`text` و`kind` و`duration` و`sticky` و`count` و`expiresAt` و`paused` و`remaining` و`data`، وكلها للقراءة فقط. قيمة `expiresAt` هي `Infinity` ما دام الإشعار موقوفًا أو ثابتًا. `remaining` هو الوقت المتبقّي عند آخر بدء أو توقف للعدّ.

### `useToasts`

تغلّف `useToasts(options?: UseToastsOptions): UseToastsReturn` قائمة انتظار في حالة تفاعلية لوسومك الخاصة. تعمل داخل مكوّن أو نطاق تأثيرات أو منفردة، وتوقف مؤقّتها ومستمعها عند التخلّص من المكوّن أو النطاق.

| الحقل في `UseToastsOptions` | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `limit` | `MaybeRefOrGetter<number \| undefined>` | `3` |
| `dir` | `MaybeRefOrGetter<Direction \| undefined>` | اتجاه أقرب `<RtlProvider>` أو مخزن `createRtl()`، ثم `'ltr'` |
| `position` | `MaybeRefOrGetter<ToastPosition \| undefined>` | `'top-end'` |
| `label` | `MaybeRefOrGetter<string \| undefined>` | `الإشعارات` إذا كانت لغة النطاق عربية، وإلا `Notifications` |
| `dedupe` | `boolean` | `true` |
| `threshold` | `number` | `60` |

| العضو في `UseToastsReturn` | النوع | الوصف |
| --- | --- | --- |
| `toasts` | `ComputedRef<readonly Toast[]>` | الإشعارات الظاهرة، الأقدم أولًا. |
| `push` | `(toast: ToastInput \| string) => string` | تعرض إشعارًا وتعيد معرّفه. النص اختصار لـ`{ text }`. |
| `dismiss` | `(id: string) => void` | تزيل إشعارًا واحدًا. |
| `clear` | `() => void` | تزيل كل الإشعارات. |
| `pauseAll` و`resumeAll` | `() => void` | توقفان كل العدّ التنازلي وتستأنفانه. الإشعارات المضافة أثناء التوقف تنتظر بوقتها كاملًا. |
| `placement` | `ComputedRef<ToastPlacement>` | الموضع بحسب الموضع المنطقي والاتجاه الحاليين. |
| `regionProps` | `ComputedRef<ToastRegionProps>` | اربطه بالحاوي: `role="region"` و`aria-label` و`dir`، ونمط `style` فيه `position: fixed` والإزاحات المنطقية وشبكة من عمود واحد محاذية للموضع و`pointer-events: none`. |
| `itemProps` | `(id: string) => ToastItemProps` | اربطه بكل إشعار: `role` و`aria-live` و`data-toast-id` و`data-kind` و`tabindex="0"` ونمط `style` ومستمعات المؤشر والتركيز ولوحة المفاتيح. |

تحتفظ الدالة بمؤقّت واحد مضبوط على أقرب انتهاء ويُعاد ضبطه بعد كل تغيير. لا تضبط مؤقّتًا على الخادم. يتوقف العدّ ما دامت `document.hidden` صحيحة، ويُستأنف بالوقت المتبقّي عند ظهور التبويب. تقليل قيمة `limit` التفاعلية يزيل أقدم الإشعارات غير الثابتة.

توقف مستمعات `itemProps` الإشعار ما دام المؤشر فوقه أو التركيز داخله أو السحب جاريًا، ويُستأنف إذا انتفت الثلاثة. يغلق Escape الإشعار ويستدعي `preventDefault()`، إلا إذا كان الحدث ملغى من قبل. الضغط بالزر الأساسي خارج الروابط والأزرار وحقول النماذج يبدأ سحبًا: يحصل `style` على قيمة `transform` تتبع المؤشر نحو حافة الإشعار وعلى `transition: none`، وتُزالان عند الإفلات. يُمرَّر الإفلات إلى `swipeDismiss` بالاتجاه والموضع الساريين لحظتها. أضف انتقالًا على `transform` في CSS لتحريك العودة.

### `ToastRegion`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `limit` | `number` | `3` |
| `position` | `ToastPosition` | `'top-end'` |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `label` | `string` | `الإشعارات` أو `Notifications` |

استورد المكوّن محليًا؛ لا تسجّله `createRtl()`. يعرض `<div class="rtl-toast-region">` بسمات `regionProps`، وبداخله `<div class="rtl-toast">` لكل إشعار بسمات `itemProps`. السمات الأخرى التي تمرّرها، ومنها `class` و`style`، تُضاف إلى المنطقة. لا يضيف المكوّن ألوانًا ولا مسافات ولا `z-index`.

مرجع القالب إلى المكوّن من النوع `ToastRegionExposed`: فيه `push` و`dismiss` و`clear` و`pauseAll` و`resumeAll` كما في `useToasts`، ومعها `toasts` مصفوفة تفاعلية من النوع `readonly Toast[]`.

| المنفذ | خصائص المنفذ | ما يستبدله |
| --- | --- | --- |
| `#toast` | `ToastSlotProps`: `{ toast: Toast, dismiss: () => void }` | محتوى إشعار واحد. الافتراضي عنصر `<span dir="auto">` فيه النص، متبوعًا بـ`×N` إذا زاد `count` على `1`. |

تدخل الإشعارات الجديدة بحركة من Web Animations API مدتها ٢٠٠ مللي ثانية: تلاشٍ مع انزلاق من `placement.enter`. لا تُحرَّك الإشعارات إذا تحقّق `prefers-reduced-motion: reduce` أو غابت الواجهة. الإشعارات الظاهرة لا تُحرَّك مرة أخرى عند تغيّر الموضع أو الاتجاه.

## الأدراج والألواح المنزلقة {#drawer}

استورد `drawerPlacement` و`drawerGesture` و`drawerEdgeZone` و`focusTrapStep` و`scrollLockInfo` و`useDrawer` و`DrawerPanel` من `vue-rtl-kit`. الخمس الأولى نقية وخالية من Vue ومن DOM، والسبع كلها تعمل عند العرض على الخادم. راجع [دليل الدرج](/ar/guide/drawer) للأمثلة.

### دوال الموضع والإيماءة ومنطقة الحافة وحصر التركيز وقفل التمرير

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `drawerPlacement` | `(side?: DrawerSide, dir?: Direction) => DrawerPlacement` | تحوّل جهة منطقية (`'start'` أو `'end'` أو `'top'` أو `'bottom'`) واتجاهًا إلى `{ physical, insets, enterSign }`. الافتراضيان: `'start'` و`'ltr'`. |
| `drawerGesture` | `(input: DrawerGestureInput, options?: DrawerGestureOptions) => DrawerGestureResult` | تقرّر هل يعيد إفلات السحب `'close'` أم `'stay'`. الافتراضيان: `threshold = 0.4` و`minVelocity = 0.5`. |
| `drawerEdgeZone` | `(clientX: number, viewportWidth: number, side?: DrawerSide, dir?: Direction, options?: DrawerEdgeZoneOptions) => boolean` | تعيد `true` إذا وقع `clientX` داخل منطقة الحافة (افتراضيًا `size = 24`) التي يبدأ منها سحب الفتح. |
| `focusTrapStep` | `(key: string, shiftKey: boolean, state: FocusTrapState) => number` | تعيد الفهرس التالي مع الالتفاف لمفتاح `Tab` و`Shift+Tab`، أو `-1` عندما يكون `count <= 0`. |
| `scrollLockInfo` | `(input: ScrollLockInput) => ScrollLockInfo` | تعيد `{ gutter, side }` لقفل تمرير الصفحة: `gutter` هي `Math.max(0, innerWidth - clientWidth)` و`side` هي `'left'` في RTL و`'right'` في LTR. |

قيم `DrawerSide` هي `'start' | 'end' | 'top' | 'bottom'`، والجهات غير المعروفة ترجع إلى `'start'`. النوع `DrawerPlacement` هو `{ physical, insets, enterSign }`: جهة `'start'` تعطي `physical: 'right'` و`enterSign: 1` في RTL (`'left'` و`-1` في LTR)، وتعكس `'end'` كليهما، بينما تبقى `'top'` (`-1`) و`'bottom'` (`1`) ثابتتين. يحوي `insets` الخاصيتين المنطقيتين `insetBlock` و`insetInline` فحسب.

النوع `DrawerGestureInput` هو `{ dx, dy, velocity, size, side?, dir? }`. تُقاس الإزاحة نحو حافة الإغلاق (`primary * enterSign > 0`)؛ والسحب العمودي (`|cross| > |primary|`) والصفر والسحب في الجهة المعاكسة وقيم `NaN` تعيد `'stay'`. في غير ذلك يُغلق الدرج إذا تحقّق `size > 0 && travel / size >= threshold` أو `Math.abs(velocity) >= minVelocity`.

### `useDrawer`

تدير `useDrawer(options: UseDrawerOptions): UseDrawerReturn` حالة درج تفاعلية لوسومك الخاصة.

| الحقل في `UseDrawerOptions` | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `open` | `Ref<boolean>` | مطلوب |
| `side` | `MaybeRefOrGetter<DrawerSide \| undefined>` | `'start'` |
| `dir` | `MaybeRefOrGetter<Direction \| undefined>` | اتجاه أقرب `<RtlProvider>` أو مخزن `createRtl()`، ثم `'ltr'` |
| `modal` | `MaybeRefOrGetter<boolean \| undefined>` | `true` |
| `closeOnEscape` | `MaybeRefOrGetter<boolean \| undefined>` | `true` |
| `closeOnBackdrop` | `MaybeRefOrGetter<boolean \| undefined>` | `true` |
| `label` | `MaybeRefOrGetter<string \| undefined>` | `undefined` |
| `threshold` | `number` | `0.4` |
| `minVelocity` | `number` | `0.5` |

| العضو في `UseDrawerReturn` | النوع | الوصف |
| --- | --- | --- |
| `placement` | `ComputedRef<DrawerPlacement>` | `{ physical, insets, enterSign }` المحلولة للجهة والاتجاه الحاليين. |
| `dir` | `ComputedRef<Direction>` | اتجاه القراءة المحلول. |
| `dragging` | `ComputedRef<boolean>` | `true` أثناء السحب بالمؤشر. |
| `panelProps` | `ComputedRef<DrawerPanelProps>` | اربطه بلوحة الدرج: `role="dialog"` و`aria-modal` (في الوضع المشروط) و`dir` و`tabindex="-1"` و`data-side` و`data-physical-side` و`data-state` والنمط المنطقي و`ref` و`onKeydown` ومعالجات السحب. |
| `backdropProps` | `ComputedRef<DrawerBackdropProps>` | اربطه بالخلفية: `aria-hidden="true"` و`data-state` والنمط المنطقي (`insetBlock: '0'` و`insetInline: '0'`) و`onClick`. |
| `onKeydown` | `(event: DrawerKeyEvent) => void` | يعالج `Escape` (مع `closeOnEscape`) ودوران التركيز بمفتاح `Tab` و`Shift+Tab` في الوضع المشروط. |
| `swipeHandlers` | `DrawerSwipeHandlers` | `{ onPointerdown, onPointermove, onPointerup, onPointercancel }` (وتُعاد أيضًا مباشرةً على الكائن الأعلى). |

### `DrawerPanel`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `modelValue` | `boolean` | `false` |
| `side` | `DrawerSide` | `'start'` |
| `modal` | `boolean` | `true` |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `closeOnEscape` | `boolean` | `true` |
| `closeOnBackdrop` | `boolean` | `true` |
| `label` | `string` | `undefined` |

استورد المكوّن محليًا؛ لا تسجّله `createRtl()`. يُطلق الحدث `update:modelValue`. عند الفتح يعرض `<div class="rtl-drawer-panel">` (و`<div class="rtl-drawer-backdrop">` عندما تكون `modal` صحيحة) بخصائص CSS منطقية فقط، وينزلق خلال ٢٠٠ مللي ثانية ما لم يتحقق `prefers-reduced-motion: reduce`.

| المنفذ | خصائص المنفذ | المحتوى |
| --- | --- | --- |
| `#default` | `DrawerPanelSlotProps`: `{ close, side, physical, dir }` | محتوى لوحة الدرج. |

## القوائم والقوائم الفرعية {#menu}

استورد `menuKeyboard` و`submenuSide` و`menuTypeahead` و`menuAria` من `vue-rtl-kit`. كلها لا تعتمد على Vue وآمنة عند العرض على الخادم، ويُبنى عليها `useMenu` و`MenuList`. راجع [دليل القوائم](/ar/guide/menu) لأمثلة المكوّن والوسوم المخصّصة.

يصف `MenuItem` عنصرًا واحدًا: `label?: string` و`separator?: true` (يُرسم فاصلًا ويتخطّاه التنقّل) و`disabled?: true` و`items?: MenuItem[]`. العنصر الذي يحمل مصفوفة `items` غير الفارغة هو زر قائمة فرعية. وسّع العنصر ببياناتك عبر النوع العام: `MenuItem<{ value: string }>`. تُمرَّر الخصائص الإضافية كما هي، بما فيها إلى `onSelect` ومنفذ `#item`.

### دوال لوحة المفاتيح والموضع

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `menuKeyboard` | `(key: string, options: MenuKeyOptions) => MenuKeyResult` | تطبّق مفتاحًا واحدًا على مسار مفتوح وتعيد `{ path, action }` الجديدة. المفتاح الذي يفتح قائمة فرعية يتبع `dir`: السهم الأيسر في RTL والأيمن في LTR. |
| `submenuSide` | `(rect: MenuRect, submenuWidth: number, viewport?: number \| MenuViewport, dir: Direction) => MenuSide` | تعيد `'end'` (الجهة التي تنتهي عليها الأسطر: يمين في LTR ويسار في RTL) أو `'start'` عندما تتجاوز القائمة الفرعية نافذة العرض. |
| `menuTypeahead` | `<Extra>(items: readonly MenuItem<Extra>[], buffer: string, current?: number) => number` | فهرس العنصر التالي الذي يبدأ عنوانه المطوي بـ`buffer` المطوي، بحثًا من `current + 1` مع الالتفاف. `-1` عندما لا يجد شيئًا. |
| `menuAria` | `(options?: MenuAriaOptions) => { menu, menuitem, group }` | خصائص أدوار `menu` و`menuitem` و`group` في شجرة قائمة. |

يحمل `MenuKeyOptions` الحقل `path: readonly number[]` (فهرس العنصر الحالي في كل مستوى مفتوح من الخارج إلى الداخل؛ و`[]` عند الإغلاق) والحقل `items: readonly MenuItem[]` والحقل `dir: Direction` والحقل الاختياري `orientation?: 'vertical' | 'horizontal'` (الافتراضي `'vertical'`). ويحمل `MenuKeyResult` المسار الجديد `path` وإجراءً `action`:

| الإجراء | المفاتيح | المعنى |
| --- | --- | --- |
| `'move'` | ArrowDown وArrowUp وHome وEnd | تغيّر آخر فهرس في المسار. يلتفّ ويتخطّى العناصر المعطّلة والفواصل. |
| `'open'` | سهم نهاية السطر على زر قائمة فرعية، أو ArrowDown / ArrowUp / Enter / Space على قائمة مغلقة | فُتح مستوى؛ وينتهي المسار عند العنصر الذي يجب التركيز عليه (أول عنصر متاح فيه، أو أول أو آخر عنصر في القائمة الجذرية). |
| `'close'` | سهم بداية السطر داخل قائمة فرعية، أو Escape | أُغلق مستوى واحد. المسار الفارغ يعني إغلاق القائمة كلها. |
| `'activate'` | Enter وSpace على عنصر ورقي | اختير العنصر الذي يشير إليه المسار. |
| `'none'` | أي شيء آخر، أو مفتاح لا يؤدي شيئًا هنا | ترك حدث لوحة المفاتيح كما هو. |

في القائمة الأفقية (`orientation: 'horizontal'`) يتحرك ArrowLeft وArrowRight ويفتح ArrowDown القائمة الفرعية، ويغلقها ArrowUp. وEnter وSpace على زر قائمة فرعية يفتحانه بدل اختياره. المسار الذي لم يعد يطابق الشجرة (حُذف عنصر أو صار فاصلًا أو فقد قائمته الفرعية) يُعامَل كأطول بادئة صالحة منه، فلا ترمي `menuKeyboard` أي خطأ.

تأخذ `submenuSide` الحقلين `left` و`right` للعنصر الأب كما يعيدهما `getBoundingClientRect()`، وعرض القائمة الفرعية، ونافذة العرض إمّا كعرض (`number` يبدأ من `0`) أو بالصيغة `{ left?: number; width: number }`. تجرّب جهة نهاية السطر أولًا وتعيد `'start'` عندما تكون المساحة فيها أقل من حاجة القائمة الفرعية؛ وإذا لم تتّسع أي من الجهتين تفوز الجهة الأوسع. العرض أو عرض النافذة غير المحدود (الافتراضي) لا يقلب الجهة أبدًا، فتكون النتيجة `'end'`.

يطوي `menuTypeahead` العناوين بـ[`foldSearchText`](/ar/guide/text-helpers)، فيجد `احمد` العنوان `أَحْمَد`. تُتخطّى العناصر المعطّلة والفواصل والعناصر بلا عنوان. مرّر فهرس العنصر الحالي في `current` ليبدأ البحث بعده ويلتفّ؛ ومرّر `-1` للبدء من العنصر الأول.

يقبل `menuAria` الحقول `id?: string` (معرّف DOM لعنصر `role="menu"`) و`level?: number` (عمق العنصر؛ الافتراضي `0`) و`expanded?: boolean` و`hasPopup?: boolean` و`orientation?: MenuOrientation`. يحصل `menuitem` على `tabindex="0"` في المستوى `0` و`tabindex="-1"` في المستويات الأعمق، وعلى `aria-haspopup="menu"` و`aria-expanded` و`aria-controls` عند ضبط `hasPopup`. لا تضبط `menuAria` الخاصية `aria-disabled`؛ أضفها بنفسك للعناصر المعطّلة. يحمل `menu` الخاصية `id` و`aria-orientation` (`'vertical'` لكل قائمة فرعية)، و`group` هي `role="group"`.

### `useMenu`

يأخذ `UseMenuOptions<Extra>` الخيارات:

| الخيار | النوع | الافتراضي | الوصف |
| --- | --- | --- | --- |
| `items` | `MaybeRefOrGetter<MenuItem<Extra>[]>` | مطلوب | شجرة العناصر: مرجع أو دالة جالب أو مصفوفة عادية. |
| `dir` | `MaybeRefOrGetter<Direction \| undefined>` | اتجاه النطاق، ثم `'ltr'` | الاتجاه الذي يتبعه المفاتيح ومواضع القوائم الفرعية. |
| `onSelect` | `(item: MenuItem<Extra>, path: number[]) => void` | | يُستدعى مع العنصر الورقي المختار ومساره. تُغلق القائمة بعده. |
| `trigger` | `MaybeRefOrGetter<HTMLElement \| null \| undefined>` | العنصر المركّز عليه عند `open()` | العنصر الذي يعود إليه التركيز عند إغلاق القائمة. |
| `hoverDelay` | `number` | `100` | الملّي ثانية التي يبقى فيها المؤشّر فوق عنصر قبل أن تُفتح قائمته الفرعية أو تُغلق قائمة أخيه. |
| `id` | `string` | `rtl-menu-N` | أساس معرّفات DOM المولّدة. |

| عضو `UseMenuReturn` | النوع | الوصف |
| --- | --- | --- |
| `path` | `Ref<number[]>` | فهرس العنصر الحالي في كل مستوى مفتوح من الخارج إلى الداخل. `[]` عند الإغلاق. |
| `isOpen` | `ComputedRef<boolean>` | `true` ما دام مستوى واحد على الأقل مفتوحًا. |
| `dir` | `ComputedRef<Direction>` | الاتجاه المحلول. |
| `open` | `(path?: number[]) => void` | يفتح عند `path`، أو عند أول عنصر متاح، ويركّز على ذلك العنصر. |
| `close` | `(restoreFocus?: boolean) => void` | يغلق كل المستويات. يعود التركيز إلى زر الفتح ما لم يكن `restoreFocus` بالقيمة `false`. |
| `activate` | `(path: number[]) => void` | يمرّر عنصرًا ورقيًا إلى `onSelect`، أو يبدّل القائمة الفرعية لزر قائمة فرعية. |
| `onKeydown` | `(event: MenuKeyEvent) => void` | اربطه بحدث `keydown` في القائمة الجذرية. يطبّق `menuKeyboard`؛ ويغلق Tab دون تحريك التركيز. تُترك المفاتيح القابلة للطباعة إلى `menuTypeahead`. |
| `itemProps` | `(path: number[]) => MenuItemProps` | خصائص العنصر عند `path`: `id` و`role` و`tabindex` المتنقّل و`aria-disabled` و`aria-haspopup` و`aria-expanded` و`aria-controls` و`data-menu-path` ومعالجات النقر والمؤشّر، و`ref` الذي يُستخدم للتركيز على العناصر وقياسها. |
| `menuProps` | `(level?: number) => MenuProps` | خصائص عنصر القائمة في المستوى `level`: `id` و`role="menu"` و`aria-orientation` و`aria-labelledby` للقوائم الفرعية. يضيف المستوى `0` الخاصية `ref` و`onKeydown` اللذين يتعرّفان على الضغطات الخارجية ويوجّهان المفاتيح. |
| `side` | `(level?: number, submenuWidth?: number) => MenuSide` | جهة القائمة الفرعية في المستوى `level` (`1` هو أول مستوى فرعي؛ الافتراضي أعمق مستوى مفتوح). يستخدم عرض العنصر الأب ما لم تمرّر عرضًا. |
| `hover`، `cancelHover` | `(path: number[]) => void`، `() => void` | فتح القائمة الفرعية لزر قائمة فرعية، أو جعل عنصر ورقي هو الحالي، بعد `hoverDelay`. يلغي `cancelHover` المؤقّت المعلّق؛ ويُمسح أيضًا عند إزالة المكوّن. |

يقبل `MenuKeyEvent` حدث `KeyboardEvent` أو أي كائن يحمل `key` و`preventDefault()`. تُهمَل مفاتيح التعديل والأحداث التي تكون `defaultPrevented` ومرحلة تكوين الكتابة (IME).

ضغطة مؤشّر خارج القائمة وزر فتحها تغلق القائمة دون تحريك التركيز. وإذا تغيّرت شجرة العناصر بينما القائمة مفتوحة، يتقلّص المسار إلى العناصر الموجودة ويتبعه التركيز. على الخادم لا يُقاس أي شيء ولا يُركّز عليه ولا تُربط مستمعات، وتعيد `side()` القيمة `'end'`.

### `MenuList`

| الخاصية | النوع | الافتراضي |
| --- | --- | --- |
| `items` | `MenuItem[]` | مطلوب |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `label` | `string` | `Menu`، أو `القائمة` في RTL |

يُطلق المكوّن `select` مع العنصر المختار ومساره. زر الفتح هو `<button>` يحمل `aria-haspopup="menu"` و`aria-expanded`؛ وتنزل القائمة الجذرية تحته، ويوضع كل قائمة فرعية بـ`inset-inline-start` أو `inset-inline-end` بحسب `dir` على الغلاف، فيضع النمط نفسه القائمة يسارًا في RTL ويمينًا في LTR، وتنتقل إلى الجهة الأخرى عندما لا تتّسع نافذة العرض. النقر على زر الفتح يبدّل القائمة؛ وArrowDown وArrowUp على الزر يفتحانها عند العنصر الأول أو الأخير، وEscape على الزر يغلقها. استورد المكوّن محليًا.

| المنفذ | خصائص المنفذ | يستبدل |
| --- | --- | --- |
| `#item` | `MenuItemSlotProps`: `{ item, path, index, active, disabled, hasPopup, expanded, activate }` | عنوان كل عنصر. `active` يعني العنصر الحالي في أعمق مستوى مفتوح؛ و`activate()` تختار العنصر. |

تُعرض العناوين كنص وليس كـ HTML أبدًا. تظهر القوائم الفرعية بتلاشٍ خلال 120 ملّي ثانية وتظهر فورًا مع `prefers-reduced-motion`.

## مسار التنقّل {#breadcrumbs}

استورد `breadcrumbSeparator` و`collapseBreadcrumbs` و`fitBreadcrumbs` و`breadcrumbLabel` و`breadcrumbSchema` و`schemaToJsonLd` و`breadcrumbAria` و`breadcrumbToggleLabel` و`useBreadcrumbs` و`BreadcrumbNav` من `vue-rtl-kit`. كلها تعمل عند العرض على الخادم، ولا تستورد الدوال المساعدة أي شيفرة من Vue. راجع [دليل مسار التنقّل](/ar/guide/breadcrumb) لأمثلة على المكوّن والوسوم المخصّصة.

### دوال الطيّ والفواصل

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `breadcrumbSeparator` | `(kind?: BreadcrumbSeparatorKind, dir?: Direction) => BreadcrumbSeparator` | اختيار محرف الفاصل بحسب الاتجاه. يشير `chevron` (الافتراضي) و`arrow` نحو نهاية السطر؛ ولا يتغيّر `slash` و`dot`. |
| `breadcrumbRange` | `(total: number, options?: CollapseBreadcrumbsOptions) => BreadcrumbRange` | يحدّد كم عنصرًا أوليًا (`keepFirst`) وأخيريًا (`keepLast`) يُبقي مسار من `total` عنصرًا، وهل يُطوى شيء (`collapsed`). |
| `collapseBreadcrumbs` | `<T>(items: readonly T[], options?: CollapseBreadcrumbsOptions) => CollapsedBreadcrumbs<T>` | تقسيم المسار إلى `visible` و`hidden` بالترتيب المنطقي. العنصر الأخير ظاهر دائمًا. |
| `fitBreadcrumbs` | `(widths: readonly number[], options: FitBreadcrumbsOptions) => number` | حساب عدد العناصر الوسطى التي تتّسع في عرض متاح. |
| `breadcrumbLabel` | `(text: string, options?: BreadcrumbLabelOptions) => string` | حذف محارف التحكم ثنائية الاتجاه، والاقتطاع إلى `maxChars` عنصرًا كتابيًا مع علامة حذف، وتغليف التسمية بعزل يونيكود. |
| `breadcrumbToggleLabel` | `(count: number, options?: BreadcrumbToggleLabelOptions) => string` | تسمية زر الكشف: `Show 3 hidden items`، أو `Hide 3 items` مع `expanded: true`. تُقتطع كسور العدد ويُحَدّ أدنى بـ`0`. |

النوع `BreadcrumbItem` هو `{ label: string; href?: string }`. العنصر الأخير في المسار هو الصفحة الحالية ولا يحمل `href`. والنوع `BreadcrumbSeparatorKind` يقبل `'chevron'` أو `'slash'` أو `'dot'` أو `'arrow'`؛ والنوع غير المعروف يعود إلى `chevron`. والنوع `BreadcrumbSeparator` هو `{ char: string, mirrored: boolean }`، حيث يكون `mirrored` بالقيمة `true` للـchevron والسهم في RTL فقط. اعرض `char` في عنصر مستقل؛ ويجب أن يوضع المحرف المعكوس داخل عزل LTR (`dir="ltr"` مع `unicode-bidi: isolate`) لأن خوارزمية الاتجاه تعكس `‹` و`›` من جديد داخل نص RTL. يقوم `BreadcrumbNav` بذلك نيابةً عنك.

يتضمن `CollapseBreadcrumbsOptions` الخيار `maxVisible?: number` (افتراضيًا `4`؛ أقصى عدد من المدخلات المرسومة مع زر الكشف)، والخيارين `keepFirst?: number` (افتراضيًا `1`) و`keepLast?: number` (افتراضيًا `2`؛ ولا يقلّ عن `1`). تُقتطع الكسور من القيم المنتهية، وتُستبدل القيم غير المنتهية بقيمها الافتراضية، ولا يقلّ `maxVisible` عن `1`. يُعاد المسار الذي يتّسع لـ`maxVisible` كاملًا مع `hidden` فارغة. وإلا يذهب مدخل واحد لزر الكشف ويُقسَّم الباقي بين الطرفين: لا يأخذ `keepLast` العنصر الأخير أبدًا، ويتقلّص `keepFirst` أولًا عندما لا تتّسع الحدود معًا. بالخيارات الافتراضية، يعطي مسار من ستة عناصر `visible: [A, E, F]` و`hidden: [B, C, D]`؛ والمسار الخالي يعطي ثلاث نتائج فارغة.

يتضمن `FitBreadcrumbsOptions` الحقول `available: number` و`separatorWidth?: number` (افتراضيًا `0`) و`ellipsisWidth?: number` (افتراضيًا `0`)، وكلها بالبكسل. يحمل `widths` عرضًا واحدًا لكل عنصر بالترتيب المنطقي. يُعرض العنصران الأول والأخير دائمًا، فتكون النتيجة بين `0` و`widths.length - 2`. إذا اتّسع المسار كله، تكون النتيجة `widths.length - 2`؛ وإلا يُختبر التخطيط `[first] [gap] [k middle items] [last]` بدءًا من أوسع العناصر الوسطى، فتصحّ النتيجة أيًّا كانت العناصر التي يُبقيها `collapseBreadcrumbs`. إذا قلّ عدد العناصر عن ثلاثة، تكون النتيجة `0`.

يتضمن `BreadcrumbLabelOptions` الخيار `dir?: DirectionOrAuto` (افتراضيًا `'auto'`) والخيار `maxChars?: number` (افتراضيًا `32`، مع علامة الحذف). يفرض `'ltr'` و`'rtl'` اتجاه العزل؛ أمّا `'auto'` فيغلّف التسمية بـ`FSI … PDI` ليقرّر أول حرف قوي فيها. تُحذف محارف التحكم ثنائية الاتجاه المضمّنة أولًا؛ والتسمية التي تصبح فارغة بعدها تعطي `''`. يجري الاقتطاع على حدود العناصر الكتابية (`Intl.Segmenter`، مع العودة إلى نقاط الشيفرة حيث لا يتوفّر)، ويُقلَّم ما في نهاية التسمية من مسافات، وتُضاف `\u2026` داخل الحد. قيمة `maxChars` لا تكون عددًا صحيحًا لا يقلّ عن `1` تثير `TypeError`.

يتضمن `BreadcrumbToggleLabelOptions` الخيار `expanded?: boolean`. التسميات بالإنجليزية: `Show 1 hidden item` و`Show 3 hidden items` و`Hide 3 items`.

### دوال المخطط والإتاحة

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `breadcrumbSchema` | `(items: readonly BreadcrumbItem[], options?: BreadcrumbSchemaOptions) => BreadcrumbSchema` | بناء `BreadcrumbList` من schema.org بمواضع تبدأ من `1` بالترتيب المنطقي. |
| `schemaToJsonLd` | `(schema: unknown) => string` | تسلسل مخطط لعنصر `<script type="application/ld+json">` مع تهريب `<` و`>` و`&` وU+2028 وU+2029. تعطي القيمة `undefined` السلسلة `''`. |
| `breadcrumbAria` | `(options?: BreadcrumbAriaOptions) => BreadcrumbAria` | تعيد `navProps` لعنصر التنقّل الدلالي و`itemProps(isCurrent)` لعنصر واحد. |

النوع `BreadcrumbSchema` هو `{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: BreadcrumbSchemaItem[] }`، والنوع `BreadcrumbSchemaItem` هو `{ '@type': 'ListItem', position: number, name: string, item?: string }`. يتضمن `BreadcrumbSchemaOptions` الخيار `baseUrl?: string` (افتراضيًا `'/'`)، وهو عنوان مطلق يُستخدم لحلّ قيم `href` النسبية كما يحلّها المتصفّح؛ أمّا `href` الذي يحمل مخططًا فيُبقى كما هو. يكون `name` التسمية كاملة دون اقتطاع. ولا يحصل العنصر بلا `href` على `item`، وهذا صحيح للصفحة الحالية. لا تعكس القائمة في RTL أبدًا. تثير الدالة `TypeError` عندما يخلو عنصر من `label` نصية، أو عندما يُحَلّ `href` نسبي دون `baseUrl` مطلق. تعيد `schemaToJsonLd` JSON صالحًا تتحوّل فيه `<` و`>` و`&` إلى `\u003c` و`\u003e` و`\u0026`، فلا تستطيع تسمية إغلاق عنصر script أو الخروج من سلسلة JavaScript.

يتضمن `BreadcrumbAriaOptions` الخيار `label?: string` (افتراضيًا `'Breadcrumb'`). والنوع `BreadcrumbAria` هو `{ navProps: BreadcrumbNavProps, itemProps: (isCurrent: boolean) => BreadcrumbItemProps }`: تكون `navProps` هي `{ 'aria-label': label }` لعنصر `nav`، و`itemProps(true)` هي `{ 'aria-current': 'page' }` و`itemProps(false)` هي `{}`.

### `useBreadcrumbs`

يتلقى `UseBreadcrumbsOptions<T extends BreadcrumbItem>` الحقل `items` من نوع `MaybeRefOrGetter<readonly T[]>` (المسار بالترتيب المنطقي)، والحقول الاختيارية `dir` و`separator` و`maxVisible` و`keepFirst` و`keepLast` و`maxChars` و`baseUrl` و`container` من نوع `MaybeRefOrGetter`. يُختار الاتجاه بالترتيب: `dir` الصريح، ثم اتجاه أقرب `<RtlProvider>` أو `createRtl()`، ثم `'ltr'`؛ ولا يُستنتج أبدًا من التسميات أو اللغة. يطوي مسار جديد أو تغيّر في `maxVisible` أو `keepFirst` أو `keepLast` المسار من جديد.

| العضو في `UseBreadcrumbsReturn<T>` | النوع | الوصف |
| --- | --- | --- |
| `visible` | `ComputedRef<T[]>` | العناصر التي تُعرض: العناصر الأولية المُبقاة ثم العناصر الأخيرة المُبقاة، أو كل العناصر عند التوسيع. |
| `hidden` | `ComputedRef<T[]>` | العناصر التي يمثّلها زر الكشف. فارغة عند التوسيع. |
| `hiddenCount` | `ComputedRef<number>` | عدد العناصر التي يخفيها الطيّ، وكذلك عند التوسيع. |
| `hiddenAt` | `ComputedRef<number>` | الموضع في `visible` الذي تنتمي إليه العناصر المخفية وزر الكشف. |
| `separator` | `ComputedRef<BreadcrumbSeparator>` | الفاصل للاتجاه المحدَّد. |
| `expand` و`collapse` | `() => void` | عرض كل العناصر، أو العودة إلى المسار المطوي. لا تفعل `expand()` شيئًا ما دام المسار كله ظاهرًا. |
| `isExpanded` | `Ref<boolean>` | تصبح `true` بعد `expand()` حتى `collapse()` أو مسار جديد أو حدّ جديد. |
| `toggleLabel` | `ComputedRef<string>` | التسمية المتاحة لزر الكشف (`breadcrumbToggleLabel` مطبَّقة على `hiddenCount`). |
| `label` | `(item: T) => string` | `breadcrumbLabel` لعنصر واحد مع `maxChars`. |
| `schema` | `ComputedRef<BreadcrumbSchema>` | `breadcrumbSchema` للمسار كاملًا مع `baseUrl`. |
| `aria` | `BreadcrumbAria` | `navProps` لعنصر `nav` و`itemProps(isCurrent)` لعنصر واحد. |
| `dir` | `ComputedRef<Direction>` | الاتجاه بعد تحديده. |

مع `container`، تراقب الدالة التركيبية العنصر عبر `ResizeObserver` وتقيس العناصر المرسومة داخله عبر الخصائص `data-crumb` و`data-crumb-separator` و`data-crumb-toggle`. تمرّر العروض إلى `fitBreadcrumbs` وتقلّل `visible` كلما لم تتّسع العناصر لعرض الحاوي؛ وتُقدَّر العناصر غير المرسومة بعرض أوسع عنصر قِيس حتى الآن، فلا تتجاوز النتيجة العرض ولا تتذبذب. لا يُقاس أي شيء على الخادم أو عندما لا يكون للعنصر عرض، ويُفصل المراقب عند إزالة المكوّن.

### `BreadcrumbNav`

| الخاصية | النوع | الافتراضي |
| --- | --- | --- |
| `items` | `BreadcrumbItem[]` | مطلوبة |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `separator` | `BreadcrumbSeparatorKind` | `'chevron'` |
| `maxVisible` | `number` | `4` |
| `maxChars` | `number` | `32` |
| `toggleLabel` | `string \| ((count: number, expanded: boolean) => string)` | `'Show 3 hidden items'` / `'Hide 3 items'` |
| `baseUrl` | `string` | `'/'` |
| `jsonLd` | `boolean` | `false` |

استورد `BreadcrumbNav` محليًا؛ فلا يسجّله `createRtl()`. الجذر عنصر `nav` يحمل `dir` و`aria-label="Breadcrumb"`؛ وتتجاوز خاصية `aria-label` صريحة الاسم الافتراضي. المسار قائمة مرتّبة ويحمل عنصرها الأخير `aria-current="page"`. يُعرض العنصر الذي يحمل `href` كعنصر `<a>`، والصفحة الحالية كعنصر `<span>`. يُستبدل الوسط المطوي بعنصر `<button>` يحمل `aria-expanded` وتسمية من `breadcrumbToggleLabel`، تستبدل بها الخاصية `toggleLabel` نصًّا أو دالة تتلقى عدد العناصر المخفية وحالة الإظهار (لواجهة عربية)؛ ويُحتسب الزر ضمن `maxVisible`. تغيير `dir` أثناء التشغيل يعكس الفواصل في مكانها، وتبقى التسميات بترتيبها المنطقي. يستخدم المكوّن خصائص CSS منطقية فقط، ولا يقيس عرضه، وآمن عند العرض على الخادم.

مع `json-ld`، يعرض المكوّن عنصر `<script type="application/ld+json">` بعد القائمة. مرّر `baseUrl` مطلقًا عندما يحتوي المسار على قيم `href` نسبية.

| المنفذ | خصائص المنفذ | ما يستبدله |
| --- | --- | --- |
| `#item` | `BreadcrumbItemSlotProps`: `{ item: BreadcrumbItem, index: number, current: boolean, label: string }` | رابط العنصر أو نصه. `index` هو الموضع المنطقي في المسار كاملًا؛ و`label` هي التسمية المعزولة والمقتطعة. |
| `#separator` | `BreadcrumbSeparatorSlotProps`: `{ char: string, mirrored: boolean, dir: Direction, index: number }` | محرف الفاصل قبل العنصر في الموضع `index`. |

تستبدل المنافذ المحتوى فقط: يحتفظ المكوّن بعناصر القائمة و`aria-current` على العنصر الحالي وغلاف `aria-hidden` للفاصل وزر الكشف. ضع في المنافذ نصًا أو أيقونات زخرفية، لا أزرارًا أو روابط إضافية.

## علامات التبويب {#tabs}

قوائم تبويب وفق WAI-ARIA تتكيّف مع الاتجاه وتستخدم خصائص CSS المنطقية لمؤشر التبويب النشط وتمريرًا منطقيًا متوافقًا مع RTL. لا تعتمد `tabKeyboard` و`tabIndicator` و`tabScrollTarget` و`tabAria` على Vue أو DOM؛ وتعمل `useTabs` و`TabList` بأمان أثناء العرض على الخادم. راجع [دليل علامات التبويب](/ar/guide/tabs) للاطلاع على الأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `tabKeyboard` | `(key: string, options: TabKeyboardOptions) => TabKeyboardResult` | حساب `{ index, activate }` لمفاتيح الأسهم (`ArrowLeft` يتقدّم في RTL و`ArrowRight` يتقدّم في LTR)، و`ArrowUp`/`ArrowDown` في الوضع العمودي `'vertical'`، و`Home`/`End`، و`Enter`/Space مع تجاوز التبويبات المعطّلة والالتفاف (`-1` عند الفراغ أو تعطيل الجميع). |
| `tabIndicator` | `(rects: readonly TabRect[], activeIndex: number, options: TabIndicatorOptions) => TabIndicatorPosition` | حساب `{ insetInlineStart, inlineSize }` بالبكسل من صناديق `getBoundingClientRect()` مقيسةً من حافة البداية للحاوي (`left` في LTR والحافة اليمنى في RTL). |
| `tabScrollTarget` | `(rects: readonly TabRect[], activeIndex: number, options: TabScrollTargetOptions) => number` | حساب مسافة التمرير السطري المنطقي (`>= 0`) التي تُظهر `activeIndex` بالكامل مع هامش `padding` (افتراضيًا `16`). |
| `tabAria` | `(options: TabAriaOptions) => TabAriaResult` | إرجاع خصائص `tabProps` (`role` و`id` و`aria-selected` و`aria-controls` و`tabindex`) و`panelProps` (`role: 'tabpanel'` و`id` و`aria-labelledby` و`hidden`) المترابطة. |
| `useTabs` | `(options: UseTabsOptions) => UseTabsReturn` | حالة تبويب تفاعلية تعيد `active` و`dir` و`listRef` و`onKeydown` و`tabProps(i)` و`panelProps(i)` و`indicatorStyle` و`scrollIntoView(i)` و`select(i)`. |
| `TabList` | `<TabList v-model="active" :items="items" />` | مكوّن Vue يُستورد محليًا مع منفذَي `tab` و`panel` ومؤشر بخصائص CSS المنطقية وتعطيل الحركة مع `prefers-reduced-motion` ودون `v-html`. |

```ts
export type TabOrientation = 'horizontal' | 'vertical'
export type TabActivation = 'auto' | 'manual'
export type TabDisabled = readonly number[] | readonly boolean[] | ReadonlySet<number>

export interface TabKeyboardOptions {
  index: number
  count: number
  dir: Direction
  orientation?: TabOrientation
  activation?: TabActivation
  disabled?: TabDisabled
}

export interface TabKeyboardResult {
  index: number
  activate: boolean
}

export interface TabRect {
  readonly left: number
  readonly width: number
}

export interface TabIndicatorOptions {
  dir: Direction
  container: TabRect
}

export interface TabIndicatorPosition {
  insetInlineStart: number
  inlineSize: number
}

export interface TabScrollTargetOptions {
  dir: Direction
  viewport: TabRect | number
  scrollStart: number
  padding?: number
}

export interface TabAriaOptions {
  id?: string
  index: number
  selected: boolean
  panelId?: string
}

export interface TabAriaTabProps {
  role: 'tab'
  id: string
  'aria-selected': 'true' | 'false'
  'aria-controls': string
  tabindex: 0 | -1
}

export interface TabAriaPanelProps {
  role: 'tabpanel'
  id: string
  'aria-labelledby': string
  hidden: boolean
}

export interface TabAriaResult {
  tabProps: TabAriaTabProps
  panelProps: TabAriaPanelProps
}

export interface TabIndicatorStyle {
  insetInlineStart?: string
  inlineSize?: string
  insetBlockStart?: string
  blockSize?: string
}

export interface UseTabsOptions {
  count: MaybeRefOrGetter<number>
  modelValue?: Ref<number> | MaybeRefOrGetter<number | undefined>
  dir?: MaybeRefOrGetter<Direction | undefined>
  orientation?: MaybeRefOrGetter<TabOrientation | undefined>
  activation?: MaybeRefOrGetter<TabActivation | undefined>
  disabled?: MaybeRefOrGetter<TabDisabled | undefined>
  id?: MaybeRefOrGetter<string | undefined>
  onChange?: (index: number) => void
}
```

### `TabList`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `modelValue` | `number` | أول تبويب مفعّل (`0`) |
| `items` | `readonly TabListItem[]` | مطلوبة (`string` أو `{ label?, key?, disabled?, content? }`) |
| `dir` | `Direction` | أقرب سياق اتجاه (`useDirection().dir`) |
| `orientation` | `TabOrientation` | `'horizontal'` |
| `label` | `string` | `undefined` (تضبط `aria-label` على `[role="tablist"]`) |

المنفذان ذوا النطاق: `#tab="{ item, index, selected, disabled }"` (`TabSlotProps`) و`#panel="{ item, index, selected }"` (`TabPanelSlotProps`). يطلق المكوّن الحدث `update:modelValue` بفهرس التبويب النشط الجديد.

## إعادة الترتيب بلوحة المفاتيح {#reorder}

استورد `moveItem` و`reorderKey` و`reorderAnnouncement` و`useReorderList` من `vue-rtl-kit`. تدعم الدوال الأربع العرض على الخادم، والدوال الثلاث الأولى مستقلة عن Vue. يوضّح [دليل إعادة الترتيب بلوحة المفاتيح](/ar/guide/reorder) كيفية ربط الدالة التركيبية بوسومك الخاصة.

### دوال مساعدة مستقلة عن Vue

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `moveItem` | `<T>(list: readonly T[], from: number, to: number) => readonly T[]` | تنقل عنصرًا إلى فهرسه النهائي الذي يبدأ من الصفر دون تعديل المصدر. تحذف الأجزاء الكسرية باتجاه الصفر وتحصر الفهارس داخل القائمة. تعيد المصفوفة الأصلية إذا لم ينتقل أي عنصر، بما في ذلك عند فراغ القائمة أو وجود فهرس `NaN`؛ وإلا فتعيد مصفوفة جديدة. إذا كان نوع المصدر قابلًا للتعديل، يكون نوع الناتج قابلًا للتعديل أيضًا. |
| `reorderKey` | `(key: string, options: ReorderKeyOptions) => ReorderKeyAction \| null` | تحوّل المفتاح الفعلي إلى `{ type: 'move', offset: number }` أو `{ type: 'edge', to: 'first' \| 'last' }`. تعيد `null` للمفاتيح غير المدعومة. |
| `reorderAnnouncement` | `(event: ReorderAnnouncement, options?: ReorderAnnouncementOptions) => string` | تنسّق رسالة لمنطقة الإعلان مع عزل اتجاه تسمية العنصر. |

يتلقّى `ReorderKeyOptions` الحقول `dir: Direction` و`orientation?: ReorderOrientation` (القيم `'vertical'` أو `'horizontal'` أو `'grid'`؛ افتراضيًا `'vertical'`) و`columns?: number` (افتراضيًا `1`). يقابل السهمان لأعلى ولأسفل `-1` و`+1` في القائمة الرأسية و`-columns` و`+columns` في الشبكة. يُحذف الجزء الكسري من عدد أعمدة الشبكة المنتهي ويُحصر عند `1` على الأقل؛ وتُستبدل القيمة غير المنتهية بـ`1`. يعمل السهمان الأيسر والأيمن في القوائم الأفقية والشبكات؛ السهم الأيمن يتقدّم في LTR، والأيسر في RTL. يعيد Home وEnd الطرف المنطقي الأول والأخير على الترتيب في كل التخطيطات. لا تحتاج الدالة إلى معرفة الفهرس الحالي أو طول القائمة؛ الدالة التركيبية هي التي تحصر الحركة دون التفاف.

يتلقّى `ReorderAnnouncement` الحقول `{ type, label, position, total }`. قيمة `type` هي `'grab'` أو `'move'` أو `'drop'` أو `'abort'` أو `'boundary'`، و`label` نص، و`position` و`total` رقمان. يذكر كل إعلان موضعًا يبدأ عدّه من الواحد، وتعلن الدالة التركيبية الموضع الأصلي عند إلغاء المعاينة. يتلقّى `ReorderAnnouncementOptions` حقل `locale` اختياريًا (افتراضيًا `'en'`). تستخدم الإعدادات المحلية العربية نصًا عربيًا وأرقامًا عربية هندية افتراضيًا. وتستخدم الإعدادات الأخرى نصًا إنجليزيًا وأرقام الإعداد المحلي. يتقدّم نظام الأرقام المحدّد في وسم اللغة على الافتراضي؛ مثلًا، يستخدم `ar-u-nu-latn` أرقامًا غربية مع نص عربي.

### `useReorderList`

مرّر مرجع Vue من نوع `Ref<T[]>` للنموذج. تتلقّى الدالة التركيبية الخيارات التالية:

| الخيار | الوصف |
| --- | --- |
| `getKey` | مطلوب من النوع `(item: T) => ReorderItemKey`. يجب أن تبقى المفاتيح ثابتة عند نقل العناصر وأن تكون فريدة ومن النوع `string` أو `number` أو `symbol`. تؤدّي المفاتيح المكرّرة إلى `RangeError`. |
| `getLabel` | اختياري من النوع `(item: T) => string`. افتراضيًا تُستخدم سمة `aria-label` للزر المربوط، ثم نصّه بعد إزالة الفراغات من طرفيه، ثم `String(key)`. |
| `orientation` و`columns` | يقبلان قيمًا أو مراجع أو دوال جالبة للتخطيط وعدد أعمدة الشبكة، بالقيم الافتراضية نفسها في `reorderKey`. |
| `dir` و`locale` | يقبلان قيمًا أو مراجع أو دوال جالبة. تُختار اللغة من الخيار الصريح، ثم أقرب نطاق في المكتبة، ثم `'en'`. ويُحدّد الاتجاه من الخيار الصريح، ثم أقرب نطاق في المكتبة، ثم اللغة المختارة. لا تستنتج الدالة التركيبية الاتجاه من DOM. |
| `onReorder` | رد نداء اختياري من النوع `(change: ReorderChange<T>) => void`. يتلقّى `{ from: number, to: number, items: T[] }` عند الإفلات في موضع مختلف، بدل إسناد المصفوفة إلى النموذج. يبدأ الفهرسان `from` و`to` من الصفر. |

| العضو المعاد | الوصف |
| --- | --- |
| `items` | مرجع محسوب للقراءة فقط من النوع `ComputedRef<readonly T[]>`، يحدّد ترتيب العرض المنطقي: المعاينة عند التقاط عنصر، والنموذج في غير ذلك. |
| `grabbedKey` | مرجع محسوب من النوع `ComputedRef<K \| null>` لمفتاح العنصر الملتقط، أو `null` في الوضع العادي. |
| `announcement` | مرجع محسوب من النوع `ComputedRef<string>` لمنطقة `aria-live="polite"` تبقى موجودة في الصفحة. اضبط `lang` على لغة الإعلان، ويُفضّل استخدام `aria-atomic="true"`. |
| `itemProps(key)` | تعيد `ReorderItemProps`. اربطها بزر HTML من نوع `<button type="button">` بواسطة `v-bind`. تتضمّن `ref` خاصًّا بـ Vue و`onFocus` و`onKeydown` و`tabindex` للتنقّل بين الأزرار (`0` أو `-1`) و`aria-roledescription` مترجمة، و`data-grabbed` على زر العنصر الملتقط فقط. استخدم المفتاح نفسه مع `:key` الخاص بـ Vue. |
| `grab(key)` و`drop()` و`abort()` | تلتقط عنصرًا أو تعتمد نقله أو تلغي النقل. لا يكتب الإفلات في الموضع الأصلي إلى النموذج ولا يستدعي رد النداء. |
| `moveBy(offset)` و`moveTo(index)` | تعرضان حركة مؤقتة بمقدار موجب أو سالب أو إلى فهرس يبدأ من الصفر عند التقاط عنصر. يُعلن عن بلوغ الطرف عند حصر الحركة. |

تنقل الأسهم ومفتاحا Home وEnd التركيز في الوضع العادي، وتغيّر المعاينة عند التقاط عنصر. يلتقط مفتاح المسافة أو Enter العنصر أو يُفلته. يُلغي Escape المعاينة ويعيد التركيز؛ ويُلغيها Tab أو Shift+Tab ويسمح للتركيز بالخروج طبيعيًا. تُتجاهل ضغطات المفاتيح أثناء تركيب النص عبر IME والاختصارات الأخرى مع مفاتيح التعديل. يؤدي تغيير مرجع المصفوفة المصدر أو عناصرها أو ترتيبها أو مفاتيحها إلى إلغاء المعاينة. طابق اتجاه القائمة في CSS أو سمة `dir` مع اتجاه الدالة التركيبية بدلًا من عكس المصفوفة أو استخدام `row-reverse`.

## الألواح المقسّمة {#splitter}

استورد `splitSize` و`splitKeyboard` و`snapSize` و`separatorAria` و`useSplitter` و`SplitPane` من `vue-rtl-kit`. الدوال الأربع الأولى خالية من Vue ومن DOM؛ والدالة التركيبية والمكوّن آمنان مع SSR. راجع [دليل المقسّم](/ar/guide/splitter) لأمثلة على المكوّن والوسوم المخصّصة.

### دوال الحجم ولوحة المفاتيح والالتقاط وARIA

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `splitSize` | `(options: SplitSizeOptions) => number` | تطبّق إزاحة مؤشر فعلية على حجم لوح البداية وتحصره بين `min` و`max`. |
| `splitKeyboard` | `(key: string, options: SplitKeyboardOptions) => number \| null` | تحلّل ضغطة مفتاح على الفاصل إلى الحجم الجديد، أو `null` عندما لا يُعالَج المفتاح. |
| `snapSize` | `(size: number, points: readonly number[], threshold?: number) => number` | تلتقط إلى أقرب نقطة ضمن `threshold` بكسل (افتراضيًا `8`). |
| `separatorAria` | `(size: number, options?: SeparatorAriaOptions) => SeparatorAria` | تبني سمات عنصر `role="separator"` قابل للتركيز. |

يتضمن `SplitSizeOptions` الحقلين `size: number` و`delta: number`، و`dir?: Direction` (افتراضيًا `'ltr'`)، و`orientation?: SplitOrientation` (`'horizontal' | 'vertical'`، افتراضيًا `'horizontal'`)، و`min?: number` (افتراضيًا `0`)، و`max?: number` (افتراضيًا `Infinity`). يقع لوح البداية عند بداية السطر، فالإزاحة الموجبة (نحو اليمين) تكبّره في LTR والسالبة (نحو اليسار) تكبّره في RTL؛ والتقسيم الرأسي يتجاهل `dir` ويكبّر اللوح العلوي بإزاحة موجبة (نحو الأسفل). و`min` الأعلى من `max` يبدّل الاثنين، والحدود `NaN` تعود إلى الافتراضيات، والحجم أو الإزاحة `NaN` يبقيان الحجم كما هو.

يتضمن `SplitKeyboardOptions` الحقل `size: number` مع الحقول الاختيارية `step` (افتراضيًا `16`) و`bigStep` (افتراضيًا `64`) و`dir` و`orientation` و`min` و`max` و`collapsedSize`. يحرّك `ArrowLeft`/`ArrowRight` خطوة `step` على اتجاه السطر (اليسار يكبّر لوح البداية في RTL واليمين في LTR) ويُتجاهلان في التقسيم الرأسي؛ ويحرّك `ArrowUp`/`ArrowDown` خطوة واحدة في التقسيم الرأسي فقط (الأسفل يكبّر اللوح العلوي). ويحرّك `PageUp`/`PageDown` خطوة `bigStep` نحو بداية النطاق أو نهايته في أي من الاتجاهين دون انعكاس. ويقفز `Home`/`End` إلى `min`/`max`؛ ويعيد `End` القيمة `null` عندما لا يكون `max` منتهيًا. ويبدّل `Enter` القيمة `collapsedSize` عند تمريرها: يطوي إلى ذلك الحجم (وقد يقع تحت `min`) ثم يعود إلى `min`، أو إلى `max` عندما يساوي `min` حجم الطي. تُحصر حركات الأسهم والصفحات بين الحدود؛ ولا يُحصر الطي. وتعيد المفاتيح غير المعروفة `null`.

تتجاهل `snapSize` النقاط الأبعد من العتبة، وتتخطى النقاط غير المنتهية، وتُبقي النقطة الأسبق عند التعادل، وتعيد الحجم `NaN` كما هو. وتُعامَل العتبة غير المنتهية أو السالبة على أنها `0`.

يتلقى `SeparatorAriaOptions` الحقول `min` و`max` و`orientation` و`label`. وتعيد `separatorAria` الدور `role: 'separator'`، و`aria-valuenow` محصورًا بين الحدود (ويُحذف عند الحجم `NaN`)، و`aria-valuemin`، و`aria-valuemax` (عندما يكون منتهيًا فقط)، و`aria-orientation` مبلغًا عن محور التخطيط، و`aria-label` عند تمرير تسمية.

### `useSplitter`

يتلقى `UseSplitOptions` مرجعًا قابلًا للكتابة `size: Ref<number>` مع `min` و`max` و`dir` و`orientation` و`step` و`bigStep` و`collapsedSize` و`snap` (قائمة نقاط الالتقاط) و`snapThreshold` (افتراضيًا `8`) و`label` كقيم أو مراجع أو دوال، و`onCommit?: (size: number) => void`. يُختار الاتجاه من `dir` الصريح، ثم من أقرب `<RtlProvider>` أو نطاق `createRtl()`، ثم `'ltr'`.

| العضو في `UseSplitterReturn` | النوع | الوصف |
| --- | --- | --- |
| `separatorProps` | `ComputedRef<SplitSeparatorProps>` | الدور و`tabindex: 0` وقيم ARIA ونمط `touch-action: none` مع مؤشر المحور، وكل مستمعات المؤشر ولوحة المفاتيح والنقر المزدوج. اربطها بـ`v-bind="separatorProps"`. |
| `dragging` | `Readonly<Ref<boolean>>` | `true` أثناء سحب بالمؤشر. |

تستخدم عمليات السحب بالمؤشر (الفأرة واللمس والقلم) الدالة `setPointerCapture`، وتطبّق الحركة الفعلية من نقطة تثبيت السحب عبر `splitSize`، وتلتقط إلى نقاط `snap` أثناء السحب. وتغيير الاتجاه أو المحور أثناء السحب يعيد التثبيت عند الحجم الحالي بدل إعادة تفسير الحركة المتراكمة. يعتمد `pointerup` وفقدان الالتقاط عبر `onCommit`؛ وينهي `pointercancel` السحب دون اعتماد. تمر حركات لوحة المفاتيح عبر `splitKeyboard` (دون التقاط)، وتتجاهل `Ctrl`/`Alt`/`Meta` وتركيب IME، وتستدعي `preventDefault()` للمفاتيح المعالجة فقط. يعيد النقر المزدوج الحجم الذي أُنشئت به الدالة، محصورًا في الحدود الحالية. لا يلمس الإعداد أي DOM؛ وتُربط كل المستمعات عبر Vue فيزيلها فك التركيب كلها، وينتهي السحب النشط عند التخلص من نطاق التأثير المحيط.

### `SplitPane`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `size` | `number` | حالة داخلية من `200` عند حذفها |
| `min` و`max` | `number` | `0` و`Infinity` |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `label` | `string` | بلا |

يطلق المكوّن الحدث `update:size` (`v-model:size`) مع كل حجم جديد. يُعرض منفذ `start` عند بداية السطر ويملأ منفذ `end` البقية؛ والتخطيط شبكة CSS (مسارات `<size>px 8px 1fr` على محور التقسيم) يتبع مسارها الأول سمة `dir` في الحاوي، فالموضع منطقي بالكامل. تحمل الحاوي `dir` و`data-orientation` و`data-dragging` أثناء السحب؛ وتصل السمات الممرّرة إليها. الفاصل عنصر `role="separator"` قابل للتركيز يُنسّق عبر `.rtl-split-separator`. النموذج الخارج عن `min..max` يُعرض محصورًا عند التركيب دون إطلاق حدث؛ وأول تفاعل يكتب قيمة داخل الحدود. استورده محليًا — لا تسجّله `createRtl()` عمومًا.

## العرض الدوّار {#carousel}

استورد `carouselBounds` و`carouselNext` و`carouselKeyboard` و`slidePosition` و`carouselAria` و`useCarousel` و`CarouselTrack` من `vue-rtl-kit`. الدوال الخمس لا تعتمد على Vue، وتعمل الدالة التركيبية والمكوّن عند العرض على الخادم. راجع [دليل العرض الدوّار](/ar/guide/carousel) لأمثلة على المكوّن والوسوم المخصّصة.

### دوال الخطوة والمفتاح والإزاحة

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `carouselBounds` | `(options: CarouselBoundsOptions) => CarouselBounds` | أكبر فهرس متاح وعدد الصفحات لزوج `count` و`perView`. |
| `carouselNext` | `(options: CarouselNextOptions) => CarouselNextResult` | تطبّق خطوة واحدة وتعيد الفهرس الجديد وعدد الصفحات. |
| `carouselKeyboard` | `(key: string, options: CarouselKeyboardOptions) => number \| null` | تربط مفتاحًا بالفهرس الذي ينتقل إليه، أو `null` إذا لم يكن مفتاح عرض دوّار. |
| `slidePosition` | `(index: number, options?: SlidePositionOptions) => number` | إزاحة سطرية موقّعة بالبكسل: موجبة في LTR وسالبة في RTL. |
| `carouselAria` | `(options: CarouselAriaOptions) => CarouselAria` | خصائص المنطقة مع دالة تبني خصائص كل شريحة. |

يتضمن `CarouselBoundsOptions` الحقلين `count: number` و`perView?: number` (افتراضيًا `1`)، والنوع `CarouselBounds` هو `{ maxIndex: number, pageCount: number }`. قيمة `maxIndex` هي أكبر فهرس يعرض صفحة كاملة من الشرائح، و`pageCount` هي `ceil(count / perView)` أو `0` للعرض الفارغ.

يتضمن `CarouselNextOptions` الحقول `index: number` و`count: number` و`perView?: number` (افتراضيًا `1`) و`loop?: boolean` (افتراضيًا `false`) و`step?: CarouselStep` (افتراضيًا `'next'`). النوع `CarouselStep` هو `'next' | 'prev' | 'first' | 'last' | number`: تنقل `'next'` و`'prev'` شريحة واحدة، وينقل الرقم هذا العدد من الشرائح. النوع `CarouselNextResult` هو `{ index: number, pageCount: number }`. يقع الفهرس المُعاد دائمًا داخل `0..maxIndex`؛ ومع `loop` تلتفّ الخطوة حول ذلك النطاق، فالتقدّم ثم التراجع يعيد الفهرس الابتدائي، وبدونها يُحصر الناتج. العدد الصفري و`perView` المساوي للعدد أو الأكبر منه والقيم غير المنتهية تُفضي كلها إلى فهرس صالح.

يتلقى `CarouselKeyboardOptions` الحقول نفسها `index` و`count` و`perView` و`loop`، إضافةً إلى `dir?: Direction` (افتراضيًا `'ltr'`). سهم نهاية السطر يعني التالي وسهم بداية السطر يعني السابق، فينعكس `ArrowRight` و`ArrowLeft` في RTL؛ ويقفز `Home` و`End` إلى أول وآخر موضع؛ ويعيد أي مفتاح آخر القيمة `null`.

يتضمن `SlidePositionOptions` الحقول `dir?: Direction` (افتراضيًا `'ltr'`) و`slideSize?: number` (افتراضيًا `0`) و`gap?: number` (افتراضيًا `0`). تستخدم الإزاحة اتفاقية الإشارات نفسها التي يستخدمها `scrollLeft`، فيخدم تحويل واحد الاتجاهين: `translateX(-offset)`.

يتضمن `CarouselAriaOptions` الحقول `index` و`count` و`perView?` و`label?`. قيمة `region` هي `{ role: 'group', 'aria-roledescription': 'carousel', 'aria-label'?: string }`، وتعيد `slide(slideIndex, label?)` الكائن `{ role: 'group', 'aria-roledescription': 'slide', 'aria-label'?: string, 'aria-hidden'?: true }` مع وسم الشرائح خارج النافذة الظاهرة بـ`aria-hidden`.

### `useCarousel`

يتلقى `UseCarouselOptions` مرجعًا قابلًا للكتابة `index: Ref<number>` و`count: MaybeRefOrGetter<number>`، والحقول الاختيارية `perView` و`loop` و`dir` و`slideSize` و`gap` و`label` و`autoplay` و`prefersReducedMotion` و`onIndexChange`. يُحدَّد الاتجاه من `dir`، ثم من أقرب نطاق اتجاه، ثم `'ltr'`. قيمة `autoplay` هي `CarouselAutoplayOptions | boolean`، ويتضمن `CarouselAutoplayOptions` الحقول `interval?: number` (افتراضيًا `5000`) و`pauseOnHover?: boolean` (افتراضيًا `true`) و`pauseOnFocus?: boolean` (افتراضيًا `true`). لا يبدأ التشغيل التلقائي على الخادم ولا مع تفضيل تقليل الحركة، ويتوقّف مؤقتًا أثناء وجود المؤشر فوق العرض الدوّار وأثناء وجود التركيز داخله وأثناء إخفاء التبويب، ويحرّر مؤقّته ومستمع `visibilitychange` عند انتهاء النطاق. استخدم `onIndexChange` لمعالجة التحديثات بدل الكتابة إلى `index`.

| العضو في `UseCarouselReturn` | النوع | الوصف |
| --- | --- | --- |
| `index` | `ComputedRef<number>` | الفهرس الحالي بعد حصره في النطاق المتاح. |
| `dir` | `ComputedRef<Direction>` | الاتجاه بعد تحديده. |
| `canPrev` و`canNext` | `ComputedRef<boolean>` | ما إذا كانت الخطوة في ذلك الاتجاه ستنقل العرض. كلاهما `false` عند عدم وجود موضع للانتقال إليه. |
| `next` و`prev` | `() => void` | خطوة واحدة نحو نهاية السطر أو بدايته. |
| `goTo` | `(index: number) => void` | الانتقال إلى فهرس مطلق مع حصره في النطاق المتاح. |
| `offset` | `ComputedRef<number>` | إزاحة تحويل موقّعة بالبكسل، من `slideSize` و`gap`. |
| `aria` | `ComputedRef<CarouselAria>` | خصائص المنطقة ودالة خصائص الشرائح للفهرس الحالي. |
| `rootProps` | `CarouselRootProps` | `onKeydown` و`onFocusin` و`onFocusout` و`onPointerenter` و`onPointerleave` وخصائص إتاحة المنطقة، للعنصر الذي يغلّف العرض الدوّار. |
| `isPlaying` | `Readonly<Ref<boolean>>` | `true` أثناء عمل مؤقّت التشغيل التلقائي. |

تقلّص `count` أو تزايد `perView` يعيد النموذج إلى النطاق المتاح بدل عرض نافذة فارغة.

### `CarouselTrack`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `index` | `number` | غير مضبوط، يبدأ من `0` |
| `perView` | `number` | `1` |
| `loop` | `boolean` | `false` |
| `autoplay` | `CarouselAutoplayOptions \| boolean` | متوقّف |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `prevLabel` و`nextLabel` | `string` | `'Previous slide'` و`'Next slide'` |
| `slideSize` و`gap` | `number` | يُقاسان من أول شريحة ومن `column-gap` المحسوب للمسار |

يطلق المكوّن الحدث `update:index` بالفهرس الجديد؛ استخدم `v-model:index`، أو أغفل `index` ودع المكوّن يدير فهرسه. تأتي الشرائح من المنفذ الافتراضي، وعددها هو ما يعرضه ذلك المنفذ. تمرّ السمات مثل `aria-label` إلى عنصر المنطقة، وهو `group` يحمل `aria-roledescription="carousel"`. يُزاح المسار عبر `translateX(-offset)`، فيخدم التحويل نفسه LTR وRTL. يبقى `prev` و`next` بالترتيب المنطقي ويشير سهمهما إلى بداية السطر ونهايته.

| المنفذ | خصائص المنفذ | ما يستبدله |
| --- | --- | --- |
| `#default` | `CarouselSlideSlotProps`: `{ dir: Direction }` | الشرائح. تُغلَّف كل شريحة في عنصر يحمل خصائص إتاحة الشريحة. |
| `#prev` و`#next` | `CarouselControlSlotProps`: `{ disabled: boolean, dir: Direction, label: string }` | أيقونة السهم في الزر المعني. |

## الشريط المتحرّك {#marquee}

استورد `marqueeDirection` و`marqueeLoop` و`marqueeDuration` و`marqueeKeyframes` و`marqueeStyle` و`marqueeAria` و`useMarquee` و`MarqueeTrack` من `vue-rtl-kit`. الدوال الست موجودة في `src/marquee.ts` ولا تستورد إلا الأنواع ولا تلمس DOM؛ وتعمل الدالة التركيبية والمكوّن عند العرض على الخادم. راجع [دليل الشريط المتحرّك](/ar/guide/marquee) لأمثلة على المكوّن والوسوم المخصّصة.

### دوال الاتجاه والتكرار والتنسيق

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `marqueeDirection` | `(flow?: MarqueeFlow, dir?: Direction) => MarqueeDirection` | الاتجاه الفيزيائي الأفقي (`'left'` أو `'right'`). قيمة `flow` الافتراضية هي `'end'`، فيتحرّك RTL نحو `'left'`. |
| `marqueeLoop` | `(options: MarqueeLoopOptions) => MarqueeLoopResult` | تحسب `{ copies, distance, shift }` لملء الحاوية مع نسخة إضافية؛ العروض الصفرية أو `NaN` تعيد `{ copies: 1, distance: 0, shift: 0 }`. |
| `marqueeDuration` | `(options: MarqueeDurationOptions) => number` | تحوّل المسافة `distance` والسرعة `speed` (افتراضيًا `60` بكسل/ثانية) إلى ثوانٍ محصورة بين `5` و`240`. |
| `marqueeKeyframes` | `(name: string, options: MarqueeKeyframesOptions) => string` | تبني قاعدة CSS `@keyframes` باستخدام `translate3d`. |
| `marqueeStyle` | `(options: MarqueeStyleOptions) => MarqueeStyleObject` | كائن التنسيق السطري للمسار، أو `{ animation: 'none' }` عند تفعيل `reducedMotion`. |
| `marqueeAria` | `(options?: MarqueeAriaOptions) => MarqueeAria` | تعيد `region` (`role="marquee"` و`aria-live` و`aria-label` اختياريًا) و`copy(index)` التي تسم النسخ المكرّرة بـ`aria-hidden`. |

### `useMarquee`

يتلقى `UseMarqueeOptions` الخيارات الاختيارية `speed` (افتراضيًا `60`) و`flow` (`'end' | 'start'`، افتراضيًا `'end'`) و`dir` (مرجع `ref` أو دالة قراءة أو قيمة؛ يرث أقرب نطاق اتجاه ثم `'ltr'`) و`gap` (افتراضيًا `24`) و`minCopies` (افتراضيًا `2`) و`pauseOnHover` (افتراضيًا `true`) و`pauseOnFocus` (افتراضيًا `true`) و`reducedMotion` (افتراضيًا من `window.matchMedia('(prefers-reduced-motion: reduce)')`) و`name`.

| العضو في `UseMarqueeReturn` | النوع | الوصف |
| --- | --- | --- |
| `copies` | `ComputedRef<number>` | عدد النسخ المعروضة (`1` على الخادم أو عند تقليل الحركة أو قبل القياس). |
| `style` | `ComputedRef<MarqueeStyleObject>` | كائن تنسيق المسار التفاعلي (`{ animation: 'none' }` على الخادم أو عند تقليل الحركة). |
| `paused` | `ComputedRef<boolean>` | `true` عند الإيقاف اليدوي أو التمرير أو التركيز أو إخفاء التبويب أو تقليل الحركة أو على الخادم. |
| `pause` و`resume` و`toggle` | `() => void` | التحكم اليدوي في الإيقاف المؤقت. |
| `measure` | `(content, container) => void` | قياس عرض النسخة الأولى والحاوية ومراقبتهما عبر `ResizeObserver`. |
| `dir` و`direction` و`distance` و`duration` و`reducedMotion` | `ComputedRef<...>` | الاتجاه الكتابي والاتجاه الفيزيائي ومسافة الدورة بالبكسل والمدة بالثواني وحالة تقليل الحركة. |
| `rootProps` | `MarqueeRootProps` | معالجات المؤشر والتركيز للإيقاف المؤقت عند التمرير والتركيز. |

### `MarqueeTrack`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `speed` | `number` | `60` |
| `flow` | `MarqueeFlow` | `'end'` |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `label` | `string` | `undefined` |
| `pauseOnHover` | `boolean` | `true` |
| `pauseOnFocus` | `boolean` | `true` |
| `gap` | `number` | `24` |
| `live` | `MarqueeLive` | `'off'` |

يكرّر المكوّن المنفذ الافتراضي بعدد `copies`، ويسم النسخ من `1` فأعلى بـ`aria-hidden="true"`، ويحقن ورقة أنماط `@keyframes` مرة واحدة لكل مستند دون `v-html`، ويستخدم خصائص CSS المنطقية فقط.

| المنفذ | خصائص المنفذ | ما يستبدله |
| --- | --- | --- |
| `#default` | `MarqueeSlotProps`: `{ dir: Direction, paused: boolean, copy: number }` | نسخة واحدة من محتوى الشريط، تُكرَّر تلقائيًا لملء الحاوية. |

## أعمدة الجداول {#table-columns}

استورد `pinOffsets` و`resizeColumn` و`resizeKeyboard` و`fitColumns` و`useTableColumns` و`ColumnResizer` من `vue-rtl-kit`. الدوال الأربع الأولى في `src/tablecolumns.ts`، تستورد الأنواع المشتركة فقط ولا تلمس DOM؛ والدالة التركيبية والمكوّن آمنان مع SSR. راجع [دليل أعمدة الجداول](/ar/guide/table-columns) لأمثلة على المكوّن والوسوم المخصّصة.

### دوال التثبيت وتغيير الحجم والملاءمة

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `pinOffsets` | `(widths: readonly number[], pinned?: PinnedColumns, dir?: Direction) => ColumnPinStyle[]` | جزء نمط لكل عمود: إزاحة `sticky` المتراكمة لعمود مثبّت، أو `static`. |
| `resizeColumn` | `(width: number, options: ResizeColumnOptions) => number` | تطبّق حركة مؤشر أفقية على عرض وتحصره بين `min` و`max`. |
| `resizeKeyboard` | `(key: string, options: ResizeKeyboardOptions) => number \| null` | تحلّل ضغطة مفتاح على المقبض إلى العرض الجديد، أو `null` عندما لا يُعالَج المفتاح. |
| `fitColumns` | `(widths: readonly number[], container: number, options?: FitColumnsOptions) => number[]` | تصغّر الأعمدة الأعرض أولًا حتى تتسع العروض في `container`، دون النزول تحت `min`. |

يتضمن `PinnedColumns` الحقلين `start?: readonly number[]` و`end?: readonly number[]`، وهما مؤشرات الأعمدة المثبّتة عند حافة بداية السطر وحافة نهايته. و`ColumnPinStyle` هو `{ position: 'static' | 'sticky', insetInlineStart?: string, insetInlineEnd?: string }`: يحصل العمود المثبّت عند البداية على `insetInlineStart`، مجموع عروض الأعمدة المثبّتة عند البداية قبله، ويحصل المثبّت عند النهاية على `insetInlineEnd`، مجموع عروض الأعمدة المثبّتة عند النهاية بعده، وكلاهما سلسلة بكسل. الإزاحات منطقية، فتثبّت القيم نفسها على اليسار في LTR وعلى اليمين في RTL؛ و`dir` (افتراضيًا `'ltr'`) يسمّي تلك الجهة للمستدعي ولا يغيّر القيم. تُتجاهل المؤشرات خارج `widths` والمكرّرة وغير الصحيحة، والعمود المذكور في المجموعتين يُثبّت عند البداية، والعرض غير الصالح يُحسب `0`.

يتضمن `ResizeColumnOptions` الحقلين `startX: number` و`currentX: number` (قيمتا `clientX`)، و`dir?: Direction` (افتراضيًا `'ltr'`)، و`min?: number` (افتراضيًا `48`)، و`max?: number` (افتراضيًا `600`). السحب نحو نهاية السطر يكبّر العمود: الحركة نحو اليمين تكبّر في LTR والحركة نحو اليسار تكبّر في RTL. و`min` الأعلى من `max` يبدّل الاثنين، والحدود `NaN` تعود إلى الافتراضيات، والعرض أو موضع المؤشر `NaN` يبقيان العرض.

يتضمن `ResizeKeyboardOptions` الحقل `width: number` مع الحقول الاختيارية `dir` و`step` (افتراضيًا `8`) و`bigStep` (افتراضيًا `32`) و`min` و`max`. يحرّك `ArrowLeft`/`ArrowRight` خطوة `step` على اتجاه السطر (اليمين يكبّر العمود في LTR ويصغّره في RTL)، ويحرّك `PageUp`/`PageDown` خطوة `bigStep` نحو `min`/`max` دون انعكاس، ويقفز `Home`/`End` إلى `min`/`max`؛ ويعيد `End` القيمة `null` عندما لا يكون `max` منتهيًا، كما تفعل بقية المفاتيح. تُحصر الحركات بين الحدود ويبقى العرض `NaN` كما هو.

يتضمن `FitColumnsOptions` الحقل `min?: number` (افتراضيًا `48`). تعيد `fitColumns` مصفوفة جديدة: يتنازل العمود الأعرض عن عرضه أولًا، وتتقلص الأعمدة المتساوية معًا، والعمود الأضيق أصلًا من `min` يُترك كما هو، والحاوي الذي لا يتّسع لكل الأعمدة عند `min` يحصل عليها كلها عند `min`. تعود العروض المتسعة أصلًا كنسخة؛ وتُحفظ العروض غير المنتهية وتُحسب `0`، والحاوي غير المنتهي يتّسع لأي شيء.

### `useTableColumns`

يتلقى `UseTableColumnsOptions` مرجعًا قابلًا للكتابة `widths: Ref<number[]>` بترتيب DOM، مع `pinned` (قيمة `PinnedColumns` أو مرجعًا أو دالة؛ بلا تثبيت افتراضيًا) و`dir` و`min` (افتراضيًا `48`) و`max` (افتراضيًا `600`) و`step` (افتراضيًا `8`) و`bigStep` (افتراضيًا `32`) و`label` (`(index: number) => string`، افتراضيًا `Column ${index + 1}`)، و`onCommit?: (width: number, index: number) => void`. يُختار الاتجاه من `dir` الصريح، ثم من أقرب `<RtlProvider>` أو نطاق `createRtl()`، ثم `'ltr'`.

| العضو في `UseTableColumnsReturn` | النوع | الوصف |
| --- | --- | --- |
| `styles` | `(index: number, part?: ColumnPart) => ColumnStyle` | قيمة `inline-size` للعمود، ولكل عمود مثبّت `z-index` (`2` لـ`'header'` و`1` لـ`'body'` وهو الافتراضي) و`position: sticky` مع إزاحته المنطقية. انسخها على كل خلية في العمود. |
| `handleProps` | `(index: number) => ColumnHandleProps` | الدور `role="separator"` و`tabindex: 0` و`aria-orientation="vertical"` وسمات قيم ARIA و`aria-label` و`data-column` ونمط `touch-action: none` مع مؤشر تغيير الحجم، وكل مستمعات المؤشر ولوحة المفاتيح والنقر المزدوج. اربطها بـ`v-bind="handleProps(i)"`. |
| `reset` | `(index?: number) => void` | يعيد العروض التي أُنشئت بها الدالة التركيبية، محصورة في الحدود: عمودًا واحدًا، أو كل الأعمدة عند حذف `index`. |
| `fit` | `(container: number, options?: FitColumnsOptions) => number[]` | يشغّل `fitColumns` على العروض، ويكتب الناتج، ويعيده. |
| `dragging` | `Readonly<Ref<number \| null>>` | مؤشر العمود الذي يُسحب، أو `null`. |
| `dir` | `ComputedRef<Direction>` | الاتجاه المحلول. |

تستخدم عمليات السحب بالمؤشر (الفأرة واللمس والقلم) الدالة `setPointerCapture`، وتطبّق الحركة من نقطة تثبيت السحب عبر `resizeColumn`. وتغيير الاتجاه أثناء السحب يعيد التثبيت عند العرض الحالي بدل إعادة تفسير الحركة المتراكمة. يعتمد `pointerup` وفقدان الالتقاط عبر `onCommit`؛ وينهي `pointercancel` السحب دون اعتماد. تمر حركات لوحة المفاتيح عبر `resizeKeyboard`، وتتجاهل `Ctrl`/`Alt`/`Meta` وتركيب IME، وتستدعي `preventDefault()` للمفاتيح المعالجة فقط. يعيد النقر المزدوج عرض ذلك العمود. تستبدل كل حركة `widths.value` بمصفوفة جديدة؛ والنموذج الخارج عن `min..max` يُعرض محصورًا دون كتابته. لا يلمس الإعداد أي DOM؛ وتُربط كل المستمعات عبر Vue فيزيلها فك التركيب كلها، وينتهي السحب النشط عند التخلص من نطاق التأثير المحيط.

### `ColumnResizer`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `modelValue` | `number` | حالة داخلية من `120` عند حذفها |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `min` و`max` | `number` | `48` و`600` |
| `step` و`bigStep` | `number` | `8` و`32` |
| `label` | `string` | `'Resize column'` |

يطلق المكوّن الحدث `update:modelValue` (`v-model`) مع كل عرض جديد، ويعرض مقبض عمود واحد: `span.rtl-col-resizer` بـ`role="separator"` و`tabindex="0"` و`aria-orientation="vertical"`، والعرض المحصور في `aria-valuenow`، والحدود في `aria-valuemin`/`aria-valuemax`، و`label` في `aria-label`. يُوضع بموضع مطلق عند حافة نهاية السطر في خلية العنوان، فضعه داخل خلية عنوان بـ`position: relative` (أو `sticky` لعمود مثبّت). يحمل المقبض `data-dragging` أثناء السحب؛ وتصل السمات الممرّرة إليه. استورده محليًا — لا تسجّله `createRtl()` عمومًا.

## مقارنة الصور {#image-compare}

استورد `comparePosition` و`compareClip` و`compareKeyboard` و`compareAria` و`useImageCompare` و`ImageCompare` من `vue-rtl-kit`. الدوال الأربع موجودة في `src/compare.ts`، ولا تستورد سوى الأنواع المشتركة دون لمس DOM؛ وتعمل الدالة التركيبية والمكوّن عند العرض على الخادم. راجع [دليل منزلق مقارنة الصور](/ar/guide/image-compare) للأمثلة.

### الدوال المساعدة

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `comparePosition` | `({ clientX, rect: { left, width }, dir? }) => number` | نسبة `0`–`100` من حافة بداية السطر (اليسار في LTR واليمين في RTL)، محصورة. تعيد `0` عند أبعاد غير صالحة أو قيم غير محدودة. |
| `compareClip` | `(position: number, dir?: Direction) => CompareClip` | نصوص CSS الفيزيائية `clip-path: inset(...)` بالشكل `{ before, after }` مع بقاء `before` مثبتة عند بداية السطر. |
| `compareKeyboard` | `(key: string, { position, dir?, step?, bigStep? }) => number \| null` | النسبة التالية المحصورة أو `null` للمفاتيح غير المعالجة. `ArrowRight` يزيد في LTR وينقص في RTL؛ و`PageUp`/`PageDown` يستخدمان `bigStep` (`20`)؛ و`Home`/`End` يقفزان إلى `0`/`100`. الخطوة الافتراضية `5`. |
| `compareAria` | `(position: number, { label?, locale? }) => CompareAria` | سمات ARIA للمنزلق (`role: 'slider'` و`aria-orientation: 'horizontal'` و`aria-valuemin: 0` و`aria-valuemax: 100` و`aria-valuenow` و`aria-valuetext`). تستخدم اللغات `ar` الأرقام العربية الهندية ما لم يُحدّد `-u-nu-`. |

### `useImageCompare`

تأخذ `useImageCompare({ position, dir?, step?, bigStep?, label?, locale?, container? })` مرجع `position` قابلًا للكتابة وتعيد `{ handleStyle, clipStyles, handleProps }`. تعتمد `dir` و`locale` افتراضيًا على أقرب `<RtlProvider>` أو نطاق `createRtl()` ثم `'ltr'` و`'en'`.

- `handleStyle`: نمط تموضع منطقي (`position: 'absolute'` و`insetBlock: '0'` و`insetInlineStart: '<p>%'` و`touchAction: 'none'` و`userSelect: 'none'` و`cursor: 'ew-resize'`).
- `clipStyles`: `{ before: { clipPath }, after: { clipPath } }` من `compareClip`.
- `handleProps`: سمات `compareAria` مع `tabindex: 0` ومستمعات السحب بالمؤشر عبر `setPointerCapture` ومستمعات لوحة المفاتيح.

### `ImageCompare`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `modelValue` | `number` | حالة داخلية من `50` عند حذفها |
| `dir` | `Direction` | اتجاه النطاق، ثم `'ltr'` |
| `step` | `number` | `5` |
| `label` | `string` | `'Image comparison'` (`'مقارنة الصور'` في العربية) |

الشرائح (Slots): `before` (مثبّتة عند بداية السطر) و`after` (تملأ الباقي من نهاية السطر). يطلق الحدث `update:modelValue` (`v-model`). استورده محليًا — لا تسجّله `createRtl()` عمومًا.

## أداة الخطوات {#stepper}

استورد `progressInline` و`stepStates` و`stepKeyboard` و`stepperAria` و`stepProgressLabel` و`useStepper` و`StepperNav` من `vue-rtl-kit`. الدوال الخمس موجودة في `src/stepper.ts`، ولا تستورد من بقية الحزمة إلا الأنواع، ولا تلمس DOM؛ وتعمل الدالة التركيبية والمكوّن عند العرض على الخادم. راجع [دليل أداة الخطوات](/ar/guide/stepper) للاطلاع على الأمثلة.

### دوال التقدم والخطوات

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `progressInline` | `(value: number, options?: ProgressInlineOptions) => ProgressInlineResult` | تحسب تعبئة تقدّم سطرية: تنمو التعبئة من بداية السطر، فتكون `transformOrigin` بقيمة `'right'` في RTL و`'left'` في LTR. |
| `stepStates` | `(steps: readonly StepInput[], options: StepStatesOptions) => StepState[]` | تحلّ حالة كل خطوة وإتاحتها بالترتيب المُمرَّر. |
| `stepKeyboard` | `(key: string, options: StepKeyboardOptions) => string \| null` | تحلّ الخطوة التي ينتقل إليها المفتاح، مع تخطّي الخطوات غير المتاحة. |
| `stepperAria` | `(state: StepState, options: StepperAriaOptions) => StepperAriaAttrs` | تبني `aria-current` و`aria-disabled` و`aria-label` لعنصر تحكم واحد. |
| `stepProgressLabel` | `(index: number, total: number, locale?: string) => string` | تسمّي خطوة بموقعها، بصيغة جمع عربية وأرقام حسب اللغة. |

النوع `ProgressInlineOptions` هو `{ min?: number; max?: number; dir?: Direction }` بقيم افتراضية `0` و`100` و`'ltr'`. والنوع `ProgressInlineResult` هو `{ ratio: number; percent: number; scaleX: number; transformOrigin: 'left' | 'right' }`، و`scaleX` مساوية لـ`ratio`. تعطي `NaN` وأي قيمة ليست رقمًا نسبة `0`، وترجع الحدود غير المنتهية إلى القيم الافتراضية، ويُبدَّل `min` الأكبر من `max`، وتُحصر القيمة داخل المدى، ويعطي الحدّان المتساويان `0`.

النوع `StepInput` هو `string | { id: string; optional?: boolean }`، والنوع `StepStatus` هو `'done' | 'current' | 'upcoming' | 'error' | 'skipped'`، والنوع `StepState` هو `{ id: string; index: number; status: StepStatus; reachable: boolean }`. يتلقى `StepStatesOptions` الحقل `current: string | null | undefined` مع الحقول الاختيارية `completed` و`errors` و`optional` (من نوع `StepIdList`، مصفوفة أو `ReadonlySet`) و`linear?: boolean` (افتراضيًا `true`). أولوية الحالة هي `current` ثم `error` ثم `done` ثم `skipped` ثم `upcoming`، فالخطوة التي هي الحالية والمنجزة معًا تبقى `'current'` ولا تُحتسب منجزة. في الوضع الخطي لا تُتاح خطوة إلا حتى أول خطوة مطلوبة غير منجزة، وتلك الخطوة مشمولة؛ ومع `linear: false` تُتاح كل الخطوات. والمعرّف المجهول في `current` لا يطابق أي خطوة.

النوع `StepKeyboardOptions` هو `{ states: readonly StepState[]; current: string | null | undefined; dir: Direction }`. يتقدّم `ArrowRight` في LTR ويتراجع في RTL، ويقوم `ArrowLeft` بالعكس، وينتقل `Home` و`End` إلى أول وآخر خطوة متاحة، ويعيد أي مفتاح آخر `null`.

النوع `StepperAriaOptions` هو `{ total: number; label?: string; locale?: string }`، والنوع `StepperAriaAttrs` هو `{ 'aria-current': 'step' | undefined; 'aria-disabled': 'true' | undefined; 'aria-label': string | undefined }`. تتلقى `stepProgressLabel` فهرسًا صفريًا وتحصره بين `1` و`total`، وتعيد `''` إذا كان `total` يساوي `0`. تقرأ الإنجليزية `Step 2 of 5`، وتطابق العربية الاسم مع العدد الإجمالي (`الخطوة ٢ من ٥ خطوات`، `الخطوة ١ من ٢ خطوتان`، `الخطوة ٣ من ١١ خطوة`) وتكتب الأرقام العربية الهندية ما لم يسمِّ الوسم نظام أرقام آخر (`ar-EG-u-nu-latn` يعطي `الخطوة 2 من 5 خطوات`).

### `useStepper`

يتلقى `UseStepperOptions` الحقلين `steps` و`current` من نوع `MaybeRefOrGetter`، والحقول الاختيارية `linear` و`dir` و`locale` و`completed` و`errors` و`optional` (كل منها `MaybeRefOrGetter`)، و`onChange?: (id: string) => void`. يُكتب إلى مرجع `current` القابل للكتابة عند التنقّل، بينما تحفظ الدالة الجالبة مع `onChange` الحالة في مكان آخر. تُحلّ اللغة من `locale` الصريحة ثم لغة أقرب `<RtlProvider>` أو `createRtl()` ثم `'en'`، ويُحلّ الاتجاه من `dir` الصريحة ثم اتجاه أقرب نطاق ثم من اللغة المحلولة.

| عنصر `UseStepperReturn` | النوع | الوصف |
| --- | --- | --- |
| `states` | `ComputedRef<StepState[]>` | الحالة المحلولة لكل خطوة بالترتيب المنطقي. |
| `current` | `ComputedRef<string \| null>` | المعرّف النشط: المعرّف المُمرَّر، أو الخطوة الأولى عند غياب أي معرّف، أو أبعد خطوة متاحة إذا لم يعد المعرّف موجودًا. |
| `dir` و`locale` | `ComputedRef<Direction>` و`ComputedRef<string>` | الاتجاه واللغة المحلولان. |
| `next` و`prev` | `() => boolean` | تطلب الخطوة المتاحة التالية أو السابقة، وتعيد كل منهما ما إذا كان الطلب مقبولًا. |
| `goTo` | `(id: string) => boolean` | تطلب خطوة بمعرّفها، وترفض المعرّفات المجهولة وغير المتاحة، وتعيد ما إذا كان الطلب مقبولًا. |
| `canNext` و`canPrev` | `ComputedRef<boolean>` | ما إذا كان هناك مكان للانتقال في ذلك الاتجاه. كلاهما `false` عند غياب الخطوات. |
| `itemProps` | `(id: string) => StepperItemProps` | خصائص ومعالجات لعنصر تحكم واحد. |
| `listProps` | `StepperListProps` | `role: 'list'` ومعالج `keydown` للحاوية. |
| `progress` | `ComputedRef<ProgressInlineResult>` | تقدّم الخطوات المنجزة متكيّفًا مع الاتجاه، على المدى `0..steps.length`. |

النوع `StepperItemProps` هو `{ type: 'button'; 'data-step': string; 'data-status': StepStatus; 'aria-current': 'step' | undefined; 'aria-disabled': 'true' | undefined; tabindex: 0 | -1; onClick: () => void }`. وهو لا يحمل اسمًا ميسّرًا: استخدم نصك أو `stepperAria`. والنوع `StepperListProps` هو `{ role: 'list'; onKeydown: (event: StepperKeyEvent) => void }`، ويقبل `StepperKeyEvent` حدث `KeyboardEvent` أو كائنًا متوافقًا يحمل `key` و`preventDefault()`. يتجاهل المعالج الأحداث الممنوعة افتراضيًا وتركيب IME ومجموعات Alt وCtrl وMeta وShift. لا تلمس الدالة التركيبية أي واجهة DOM ولا تضبط أي مستمع.

### `StepperNav`

| الخاصية | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `steps` | `readonly StepInput[]` | مطلوبة |
| `current` | `string \| null` | غير مضبوطة: يحتفظ المكوّن باختياره |
| `linear` | `boolean` | `true` |
| `completed` و`errors` و`optional` | `readonly string[]` | `[]` |
| `locale` | `string` | لغة النطاق، ثم `'en'` |
| `dir` | `Direction` | اتجاه النطاق، ثم الاتجاه المستنتج من اللغة |
| `label` | `string` | `Steps` / `الخطوات` |

يطلق المكوّن الحدث `update:current` بالمعرّف الجديد، فيعمل `v-model:current`؛ ومن دون `current` يدير اختياره داخليًا. يرسم حاوية `role="list"` من عناصر `role="listitem"`، وزرًا لكل خطوة، وروابط بين الخطوات بخصائص منطقية فقط، ومسار `role="progressbar"` تُحسب تعبئته عبر `progressInline`. ويحمل العنصر الجذر قيمتَي `dir` و`lang` المحلولتين. الخطوة الحالية هي نقطة التركيز الوحيدة عند التنقّل بـTab، وتحمل الخطوة غير المتاحة `aria-disabled="true"` وترفض النقر، ويتبع التركيز الخطوة الحالية الجديدة بعد عرضها. استورد المكوّن محليًا؛ فهو غير مسجّل عمومًا.

| المنفذ | خصائص المنفذ | ما يستبدله |
| --- | --- | --- |
| `#step` | `StepperStepSlotProps`: `{ state: StepState, dir: Direction }` | محتوى زر الخطوة، الذي يعرض رقمها الموطّن بغير ذلك. |
| `#content` | `StepperContentSlotProps`: `{ state: StepState \| null, dir: Direction }` | اللوحة التي تُعرض بعد شريط التقدم؛ وتكون `state` بقيمة `null` عندما لا تحتوي الأداة على خطوات. |

## التقييم بالنجوم {#rating}

استورد الدوال المساعدة و`useRating` و`RatingStars` من `vue-rtl-kit`. راجع [دليل التقييم بالنجوم](/ar/guide/rating) لأمثلة على المكوّن والوسوم المخصّصة.

### دوال التقييم المساعدة

| الدالة | الاستدعاء | النتيجة |
| --- | --- | --- |
| `ratingFromPointer` | `ratingFromPointer(clientX, { left, width, right? }, { max = 5, step = 1, dir = 'ltr' } = {})` | تحسب التقييم من حدود الصف بدءًا من اليسار في LTR أو اليمين في RTL. تقرّب القيمة إلى أعلى حتى نهاية الخطوة التي يقع فيها المؤشر. تعيد `0` عند حافة البداية تمامًا أو إذا كانت الأبعاد غير صالحة أو كانت القيمة `NaN`. |
| `ratingKeyboard` | `ratingKeyboard(key, { value, max = 5, step = 1, dir = 'ltr', min = 0 })` | القيمة التالية أو `null` لمفتاح غير مدعوم أو رقم خارج النطاق. يزيد السهم لأعلى القيمة وينقصها السهم لأسفل. يزيدها السهم الأيمن في LTR والأيسر في RTL، وينقصها السهم المعاكس. يختار Home الحد `min` وEnd الحد `max`. تختار الأرقام اللاتينية والعربية الهندية والفارسية القيمة مباشرةً. |
| `starFill` | `starFill(index, value)` | `0 \| 0.5 \| 1` لنجمة يبدأ فهرسها من الصفر. مثلًا تعيد `starFill(3, 3.5)` القيمة `0.5`. |
| `starFillStyle` | `starFillStyle(index, value, dir = 'ltr')` | كائن `{ clipPath: string }` يستخدم `inset()` في CSS لإظهار الجزء الممتلئ من جهة البداية بحسب الاتجاه. |
| `formatRatingText` | `formatRatingText(value, max, locale = 'en')` | نص موطّن مثل `3.5 of 5` أو `٣٫٥ من ٥ نجوم`. تتبع صيغة كلمة «نجمة» الحد الأقصى `max`. تستخدم العربية الأرقام العربية الهندية افتراضيًا؛ استخدم `ar-u-nu-latn` للأرقام اللاتينية. |
| `ratingAria` | `ratingAria({ value, max = 5, label?, readonly = false, locale = 'en' })` | الدور `role` بقيمة `slider` أو `img` عند القراءة فقط، والسمات `aria-label` و`aria-valuemin` و`aria-valuemax` و`aria-valuenow` و`aria-valuetext` و`aria-readonly`. |

قيمة `step` عدد موجب لا يتجاوز `max`. استخدم `1` للنجوم الكاملة أو `0.5` لأنصاف النجوم. مرّر إحداثي المؤشر `clientX` ونتيجة `getBoundingClientRect()` **للصف بأكمله** لا لنجمة واحدة.

### `useRating`

مرّر `value: Ref<number>` قابلًا للكتابة. عند تغيّر الاختيار، تحدّث الدالة التركيبية المرجع وتستدعي `onChange(value: number)` إن مرّرتها. تقبل الخيارات `max` (افتراضيًا `5`) و`step` (`1`) و`readonly` (`false`) و`dir` (`'ltr'` أو `'rtl'`) و`label` (نص) قيمة عادية أو مرجعًا أو دالة جالبة لكل منها.

يرث المكوّن والدالة التركيبية الاتجاه واللغة من أقرب نطاق `RtlProvider` أو `createRtl()`، ويستخدمان `'ltr'` و`'en'` عند غيابه. يغيّر `dir` الصريح الاتجاه فقط، لا اللغة.

| العضو المُعاد | الاستخدام |
| --- | --- |
| `hover` | مرجع `Ref<number \| null>` يحمل التقييم تحت المؤشر أو `null` عند غياب المؤشر. |
| `preview` | قيمة محسوبة `ComputedRef<number>` تعرض التقييم تحت المؤشر أو القيمة المعتمدة عند غيابه. |
| `rootProps` | خصائص محسوبة تُربط بالصف عبر `v-bind="rootProps"` وتشمل `dir` و`tabindex` والدور وسمات ARIA ومعالجات الأحداث. |
| `starProps(index)` | اربط الناتج بطبقة التعبئة للنجمة للحصول على `aria-hidden` و`data-fill` و`style`. يبدأ الفهرس من الصفر. |

### `RatingStars`

يُستورد محليًا فقط. اربط `v-model` بقيمة عددية (`modelValue` و`update:modelValue`). الخصائص الاختيارية هي `max` و`step` و`readonly` و`dir` و`label`، وقيمها الافتراضية مثل نظيراتها في `useRating`. يستبدل المنفذ `#star="{ index, fill }"` محتوى النجمة. يبدأ `index` من `0` وتساوي `fill` نتيجة `starFill`. يحدّد `dir` مواضع النجوم في صفّ `inline-flex` دون عكس القائمة.

## البحث بالكتابة {#typeahead}

بحث بالبداية واعٍ بالعربية لقوائم الاختيار والقوائم والأشجار. لا تعتمد `createTypeahead` على Vue وهي آمنة مع SSR، بينما تكون `useTypeahead` غلافها التركيبي لـ Vue. تطوي كلتاهما المخزن المكتوب وكل عنوان عبر `foldSearchText`، فتطابق الحروف المجرّدة العناوين المشكولة وأشكال الألف والتاء المربوطة والألف المقصورة والأرقام المختلفة. راجع [دليل البحث بالكتابة](/ar/guide/typeahead) للاطلاع على الأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `createTypeahead` | `(root: HTMLElement \| null \| undefined, options?: TypeaheadOptions) => TypeaheadController` | ربط مستمعي البحث بالكتابة ومراقب `MutationObserver` بالعنصر `root`. تعيد `{ destroy, refresh, reset }`. |
| `useTypeahead` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options?: MaybeRefOrGetter<TypeaheadOptions \| undefined>) => TypeaheadController` | دالة تركيبية لـ Vue تتبع تركيب العنصر والخيارات التفاعلية وتعيد دوال فارغة أثناء SSR. |

```ts
export interface TypeaheadOptions {
  selector?: string
  label?: (element: HTMLElement) => string | null | undefined
  timeout?: number
  skipDisabled?: boolean
  wrap?: boolean
  onMatch?: (detail: TypeaheadMatchDetail) => void
}

export interface TypeaheadMatchDetail {
  index: number
  element: HTMLElement
  query: string
}

export interface TypeaheadController {
  destroy: () => void
  refresh: () => void
  reset: () => void
}
```

تُختار العناصر افتراضيًا عبر `[data-typeahead]`، وإذا لم توجد فعبر `[role="option"], [role="menuitem"], [role="treeitem"], [role="tab"]`. يأتي العنوان من `aria-label` ثم `textContent`. يبدأ البحث بعد العنصر المركّز حاليًا ويلتف افتراضيًا، وتكرار الحرف نفسه يتنقّل بين العناصر التي تبدأ به. ويُصفَّر المخزن بعد `timeout` بالمللي ثانية (افتراضيًا `500`). ويتجاوز `skipDisabled` (افتراضيًا `true`) عناصر `disabled` و`aria-disabled="true"` و`hidden` و`aria-hidden="true"` و`display: none` و`visibility: hidden`. تنقل المحارف المطبوعة التركيز وتستدعي `preventDefault()` فقط عندما ينتقل التركيز فعليًا؛ وتُتجاهل المسافة مع مخزن فارغ والأحداث الملغاة (`defaultPrevented`) واختصارات `Ctrl`/`Alt`/`Meta` وتركيب IME (`isComposing` و`keyCode === 229`) والكتابة داخل حقول الإدخال والنص والاختيار والمحتوى القابل للتحرير المتداخلة. وتضبط المطابقة `tabindex="0"` على العنصر و`-1` على البقية، وتُطلق الحدث الصاعد `typeahead-match` من نوع `CustomEvent<TypeaheadMatchDetail>`.

## الإكمال التلقائي {#combobox}

إكمال تلقائي واعٍ بالعربية لحقل `<input>` مع قائمة منبثقة. الدوال الأربع في `src/combobox.ts` مستقلة عن Vue وعن DOM وآمنة مع SSR؛ و`useCombobox` تربطها بحالة تفاعلية، و`ComboBox` هو المكوّن الجاهز. تطوي التصفية الطرفين عبر `foldSearchText`، ويعيد الوضع التقريبي استخدام `fuzzyMatch`، ويعيد الإعلان استخدام `formatCount`، فيجد `احمد` العنوان `أَحْمَد`، ويجد `فاطمه` العنوان `فَاطِمَة`، ويجد `123` الرقم `١٢٣`، ويُعلن عدد النتائج بصيغ المثنى والجمع العربية. راجع [دليل الإكمال التلقائي](/ar/guide/combobox) للاطلاع على الأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `comboboxFilter` | `<T>(items: readonly T[] \| null \| undefined, query: string \| null \| undefined, options?: ComboboxFilterOptions<T>) => ComboboxOption<T>[]` | تصفية مطويّة بترتيب المصدر؛ الاستعلام الفارغ أو المكوّن من حركات فقط يسرد كل العناصر حتى `limit`. |
| `comboboxKeyboard` | `(key: string, state: ComboboxKeyboardState) => ComboboxKeyboardResult` | آلة حالة نقية للوحة المفاتيح؛ لا تعترض ArrowLeft/ArrowRight أبدًا. |
| `comboboxAria` | `(options: ComboboxAriaOptions) => ComboboxAria` | سمات ARIA 1.2: `inputProps` و`listboxProps` و`optionProps(index, selected, disabled)`. |
| `comboboxAnnounce` | `(count: number, locale?: string) => string` | نص منطقة حيّة لعدد النتائج؛ `'لا توجد نتائج'` / `'No results'` للعدد صفر، و`''` للعدد السالب أو غير المنتهي. |
| `useCombobox` | `<T>(options: UseComboboxOptions<T>) => UseComboboxReturn<T>` | حالة إكمال تلقائي تفاعلية وخصائص جاهزة للربط؛ آمنة مع SSR وتنظّف عند إيقاف النطاق. |
| `ComboBox` | `<ComboBox v-model="value" :items="items" />` | مكوّن يُستورد محليًا بمنفذ `#option` ومنطقة حيّة مهذّبة. |

```ts
export type ComboboxMode = 'contains' | 'prefix' | 'fuzzy'

export interface ComboboxOption<T> {
  item: T
  index: number
}

export interface ComboboxFilterOptions<T> {
  getLabel?: (item: T, index: number) => string | null | undefined
  mode?: ComboboxMode // default 'contains'
  limit?: number // default 50
}

export interface ComboboxKeyboardState {
  open: boolean
  active: number | null
  count: number
  disabled?: readonly number[]
  autoSelect?: boolean // default false
  composing?: boolean // default false
}

export interface ComboboxKeyboardResult {
  open: boolean
  active: number | null
  commit: boolean
  close: boolean
}

export interface ComboboxAriaOptions {
  id: string
  open: boolean
  active: number | null
  label?: string
  multiple?: boolean
}

export interface UseComboboxOptions<T> {
  items: MaybeRefOrGetter<readonly T[] | null | undefined>
  getLabel?: (item: T, index: number) => string
  value?: MaybeRefOrGetter<T | null | undefined>
  query?: MaybeRefOrGetter<string | null | undefined>
  mode?: MaybeRefOrGetter<ComboboxMode | undefined>
  dir?: MaybeRefOrGetter<Direction | undefined>
  label?: MaybeRefOrGetter<string | null | undefined>
  locale?: MaybeRefOrGetter<string | undefined>
  id?: string
  onSelect?: (item: T, index: number) => void
}
```

تتجاوز `comboboxFilter` عناصر `null`/`undefined`، وتقرأ التسميات من `getLabel` أو من العنصر نفسه (نص، أو خاصية نصية `label` أو `name` أو `text`)، ولا ترمي أخطاءً أبدًا. يطابق `'contains'` مقطعًا مطويًا في أي موضع (`matchesSearch`)، و`'prefix'` بداية مطويّة فقط، ويرتّب `'fuzzy'` عبر `fuzzyMatch` (عتبة افتراضية `0.6` وحد أدنى لطول الاستعلام المطوي `2`) ثم يعيد ترتيب المصدر؛ و`limit` الأقل من `1` يعيد `[]`.

تأخذ `comboboxKeyboard` قيمة `KeyboardEvent.key` (مرّر `'Alt+ArrowDown'` لاختصار Alt) وتعيد الحالة الواجب تطبيقها. يفتح ArrowDown القائمة أو يتحرك نزولًا مع الالتفاف، وكذلك ArrowUp صعودًا، وكلاهما يتجاوز فهارس `disabled`؛ ومع `autoSelect` يفعّل الفتح أول خيار متاح (نزولًا) أو آخره (صعودًا). ويفتح Alt+ArrowDown دون تحريك. وينتقل Home/End إلى أول/آخر خيار متاح أثناء الفتح فقط. ويضبط Enter العلمين `commit` و`close` فقط أثناء الفتح مع خيار نشط غير معطّل. ويغلق Escape أولًا مع إبقاء `active`، ثم يمسح `active` في الضغطة التالية؛ ومع عدم وجود قائمة مفتوحة أو خيار نشط لا يُعالَج المفتاح. ولا يُعترض ArrowLeft وArrowRight أبدًا في أي اتجاه — فهما يحرّكان مؤشر الكتابة. و`composing: true` لا يعالج شيئًا، والمفاتيح غير المعالَجة تعيد الحالة كما هي ليقرّر المستدعي استدعاء `preventDefault()` من عدمه.

تربط `comboboxAria` المعرّفات `${id}-listbox` و`${id}-option-${index}`: يحصل الحقل على `role="combobox"` و`aria-expanded` و`aria-controls` و`aria-autocomplete="list"` و`aria-activedescendant` فقط أثناء الفتح مع خيار نشط؛ وتحصل القائمة على `role="listbox"` و`aria-multiselectable="true"` عند `multiple`؛ وتحصل الخيارات على `role="option"` و`aria-selected` و`aria-disabled="true"` عند التعطيل. وتصبح `label` تسمية `aria-label` على الحقل والقائمة.

تكتب `comboboxAnnounce` الصيغ `نتيجة واحدة` (1) و`نتيجتان` (2) و`{n} نتائج` (3–10) و`{n} نتيجة` (11+) للغات العربية بأرقام عربية هندية (ما لم يسمّ الوسم نظام أرقام آخر) وعزل Unicode، و`1 result` / `{n} results` لغيرها. وتعيد `useCombobox` المراجع `filtered` و`open` و`active` و`inputProps` و`listboxProps` و`optionProps(index)` و`announcement`؛ ويُحدَّث مرجع `query` القابل للكتابة عند الإدخال، ويُمرَّر الخيار النشط إلى العرض في جهة العميل، ويتبع التمييز العنصر نفسه عند تغيّر العناصر أثناء الفتح (ويُمسح إن اختفى)، ويغلق فقدُ التركيز و`Tab` والضغطُ خارجًا القائمةَ، وتُرقَّم المعرّفات لكل تطبيق، ويأتي `dir`/`locale` افتراضيًا من أقرب نطاق `<RtlProvider>` / `createRtl()`. يأخذ `ComboBox` الخصائص `items` و`modelValue` و`label` و`mode` و`dir` و`placeholder` و`locale`، ويطلق الحدثين `update:modelValue` و`select`، ويكتب تسمية الخيار المختار في الحقل، ويتيح المنفذ `#option="{ item, index, label, active, selected }"`؛ وتستخدم قائمته المنبثقة خصائص منطقية ويعرض محتوى الخيارات نصًا، دون `v-html` أبدًا.

## القوائم الافتراضية {#virtual-list}

اعرض العناصر الظاهرة فقط من قائمة طويلة، في الاتجاهين. الدوال الأربع في `src/virtuallist.ts` مستقلة عن Vue وعن DOM وآمنة مع SSR؛ و`useVirtualList` تربطها بحاوية تمرير، و`VirtualList` هو المكوّن الجاهز. تُقاس كل إزاحة من بداية السطر عبر `getScrollInline` وتُكتب عبر `scrollToInline`، فلا تصل قيمة `scrollLeft` السالبة في RTL إلى الحسابات أبدًا، وتوضع العناصر بإزاحات منطقية. راجع [دليل القوائم الافتراضية](/ar/guide/virtual-list) للاطلاع على الأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `virtualRange` | `(options: VirtualRangeOptions) => VirtualRange` | نافذة العناصر المطلوب عرضها لإزاحة من حافة البداية، مع المسافة قبلها وبعدها والحجم الكلي. القيمة `count: 0` تعطي النطاق الفارغ. |
| `virtualItemStyle` | `(index: number, sizes: VirtualItemSize, options?: VirtualItemStyleOptions) => VirtualItemStyle` | تموضع مطلق لعنصر واحد بإزاحات منطقية فقط. |
| `scrollOffsetFor` | `(index: number, sizes: VirtualItemSize, options?: VirtualScrollOffsetOptions) => number` | الإزاحة من حافة البداية التي تُظهر عنصرًا، جاهزة لـ`scrollToInline`. |
| `virtualKeyboard` | `(key: string, options: VirtualKeyboardOptions) => number \| null` | الفهرس الذي ينقل إليه المفتاح: ArrowRight هو التالي في LTR والسابق في RTL. و`null` لمفتاح لا تعالجه القائمة. |
| `useVirtualList` | `(options: UseVirtualListOptions) => UseVirtualListReturn` | نافذة تفاعلية وأنماط العناصر والتمرير ولوحة المفاتيح لوسومك الخاصة؛ آمنة مع SSR وتفصل `ResizeObserver` عند إيقاف النطاق. |
| `VirtualList` | `<VirtualList :count="1000" :item-size="40" axis="inline" />` | مكوّن يُستورد محليًا بمنفذ افتراضي ومحطة تبويب متنقّلة و`scrollToIndex` عبر مرجع القالب. |

```ts
export type VirtualAxis = 'inline' | 'block'
export type VirtualItemSize = number | readonly number[] | ((index: number) => number)
export type VirtualAlign = 'start' | 'center' | 'end' | 'nearest'

export interface VirtualRangeOptions {
  offset: number // from the inline (or block) start, never negative
  viewport: number
  count: number
  itemSize: VirtualItemSize
  overscan?: number // default 3
  gap?: number // default 0
}

export interface VirtualRange {
  start: number
  end: number // exclusive
  before: number
  after: number
  total: number
}

export interface VirtualItemStyleOptions {
  axis?: VirtualAxis // default 'block'
  dir?: Direction
  gap?: number // default 0
}

export type VirtualItemStyle = {
  position: 'absolute'
  insetInlineStart: string
  insetBlockStart: string
  inlineSize: string
  blockSize: string
  direction?: Direction
}

export interface VirtualScrollOffsetOptions {
  align?: VirtualAlign // default 'start'
  viewport?: number // default 0
  gap?: number // default 0
  count?: number // default: the length of a sizes array
  offset?: number // default 0, read by 'nearest'
}

export interface VirtualKeyboardOptions {
  index: number
  count: number
  dir?: Direction // default 'ltr'
  pageSize?: number // default 10
  axis?: VirtualAxis // default: both
}

export interface UseVirtualListOptions {
  count: MaybeRefOrGetter<number>
  itemSize: MaybeRefOrGetter<VirtualItemSize>
  overscan?: MaybeRefOrGetter<number | undefined>
  gap?: MaybeRefOrGetter<number | undefined>
  axis?: MaybeRefOrGetter<VirtualAxis | undefined> // default 'block'
  dir?: MaybeRefOrGetter<Direction | undefined>
  viewportSize?: MaybeRefOrGetter<number | undefined> // first render and server, default 0
  container?: MaybeRefOrGetter<HTMLElement | null | undefined>
}

export interface VirtualListItem {
  index: number
  offset: number
  size: number
  active: boolean
  style: VirtualItemStyle
}

export interface VirtualScrollToIndexOptions {
  align?: VirtualAlign // default 'start'
  behavior?: ScrollBehavior
}

export type VirtualListExposed = Pick<UseVirtualListReturn, 'scrollToIndex'>

export interface VirtualListSlotProps {
  index: number
  active: boolean
  offset: number
  size: number
}
```

تحصر `virtualRange` قيمة `offset` في المجال `0..total - viewport`، وتضمّ دائمًا العنصر عند الإزاحة (حتى مع `viewport` بقيمة `0` كما على الخادم)، وتضيف `overscan` عنصرًا على كل جانب. `total` هو مجموع الأحجام مع `gap` بين العناصر، دون مسافة بعد الأخير؛ و`before` بداية أول عنصر معروض، و`after` المسافة بعد آخر عنصر. ويعطي `itemSize` ثابت ليس عددًا موجبًا النطاقَ الفارغ، وكذلك `count` بقيمة `0`. وتُعدّ قيم المصفوفة المفقودة أو السالبة أو غير العددية `0`.

تعيد `virtualItemStyle` القيمتين `insetInlineStart` و`inlineSize` من الأحجام على المحور السطري، أو `insetBlockStart` و`blockSize` على المحور الكتلي، وتملأ المحور الآخر بالقيمتين `0px` و`100%`. القيم نفسها في الاتجاهين، ويحلّها المتصفح. ولا تُضبط `direction` إلا عند تمرير `dir`.

تحصر `scrollOffsetFor` الفهرس في القائمة عند معرفة `count` (مصفوفة الأحجام تعرف طولها)، والناتج في المجال `0..total - viewport`. وتعيد `'nearest'` قيمة `offset` إذا كان العنصر ظاهرًا كله، وبداية العنصر إذا كان أكبر من منطقة العرض.

تعالج `virtualKeyboard` المفاتيح ArrowLeft وArrowRight وArrowUp وArrowDown وHome وEnd وPageUp وPageDown وتتوقف عند الطرفين. مع `axis: 'inline'` تتجاهل ArrowUp وArrowDown، ومع `axis: 'block'` تتجاهل ArrowLeft وArrowRight. والفهرس `index` خارج القائمة ينتقل إلى أقرب طرف؛ ومن دون عنصر نشط (`-1`) تصل كل حركة إلى العنصر `0`.

| العضو في `UseVirtualListReturn` | النوع | الوصف |
| --- | --- | --- |
| `items` | `ComputedRef<VirtualListItem[]>` | العناصر المعروضة بترتيب الفهارس، ويُضمّ العنصر النشط دائمًا. |
| `totalSize` | `ComputedRef<number>` | حجم القائمة كلها، لعنصر المسافة داخل الحاوية. |
| `range` | `ComputedRef<VirtualRange>` | النافذة نفسها. |
| `dir` | `ComputedRef<Direction>` | الخيار `dir`، وإلا فاتجاه أقرب `<RtlProvider>` أو `createRtl()`، وإلا `'ltr'`. |
| `offset` | `Readonly<Ref<number>>` | المسافة المقطوعة من حافة البداية، ولا تكون سالبة أبدًا. |
| `activeIndex` | `Ref<number>` | العنصر الذي تنطلق منه لوحة المفاتيح. الافتراضي `0`. |
| `onScroll` | `() => void` | اربطها بحدث `scroll` في الحاوية. |
| `scrollToIndex` | `(index: number, options?: VirtualScrollToIndexOptions) => void` | تُظهر عنصرًا بالتمرير. قبل وجود الحاوية تُحفظ الإزاحة وتُطبَّق عند التركيب. |
| `onKeydown` | `(event: KeyboardEvent) => void` | اربطها بحدث `keydown` في الحاوية. تتجاهل المفاتيح مع Alt أو Control أو Meta والمفاتيح المكتوبة في حقول النماذج، وتنقل التركيز إلى عنصر `[data-index]` الجديد إذا كان التركيز على عنصر من القائمة. |
| `onFocusin` | `(event: FocusEvent) => void` | اربطها بحدث `focusin` في الحاوية، فيصبح عنصر `[data-index]` الذي تلقّى التركيز هو العنصر النشط. |

تقيس الدالة `clientWidth` أو `clientHeight` والإزاحة المنطقية عند تركيب الحاوية، وعند كل `onScroll`، وعبر `ResizeObserver`. وعند تغيّر `dir` تمرّر إلى الإزاحة المنطقية نفسها، التي تضيع في المتصفحات لولا ذلك.

يأخذ `VirtualList` الخصائص `count` و`itemSize` و`axis` (`'block'`) و`dir` و`overscan` (`3`) و`gap` (`0`) و`viewportSize` (`0`، للعرض الأول والخادم) و`label`. ويعرض `div.rtl-virtual-list` (`role="list"` و`dir` و`overflow: auto`)، وعنصر `div.rtl-virtual-list-spacer` (`role="none"`) بطول القائمة، وعنصر `div.rtl-virtual-list-item` لكل عنصر معروض مع `role="listitem"` و`aria-setsize` و`aria-posinset` و`data-index`، و`data-active` على العنصر النشط، و`tabindex` متنقّل. يتلقى المنفذ الافتراضي `{ index, active, offset, size }`، ومن دونه يعرض العنصر فهرسه. ويتيح مرجع القالب `scrollToIndex`.

## اختصارات لوحة المفاتيح {#keyboard-shortcuts}

اربط مجموعة مفاتيح تعمل عبر تخطيطات مختلفة واعرض تلميحًا معزول الاتجاه وملائمًا للمنصّة. راجع [دليل الاختصارات](/ar/guide/shortcuts) للأمثلة والمفاتيح المدعومة وقواعد المطابقة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `parseShortcut` | `(input: string) => ParsedShortcut` | تحلّل اختصارًا واحدًا دون تمييز حالة الأحرف. تُطبّع الحروف إلى الحالة الصغيرة، و`Control` إلى `Ctrl`، وأسماء المفاتيح إلى أسماء DOM (مثلًا `Esc` إلى `Escape`). ترمي `SyntaxError` عند وجود خطأ في الصيغة. |
| `matchShortcut` | `(event: KeyboardEvent, shortcut: Shortcut) => boolean` | تطابق الاختصار وتفسّر `Mod` على أنه Command على منصّات Apple وCtrl على غيرها. تتجاهل أحداث تركيب IME وتعطي أولوية لرمز المفتاح مع الحروف وأرقام الصف العلوي. |
| `formatShortcut` | `(shortcut: Shortcut, options?: FormatShortcutOptions) => string` | تنسّق تسمية للعرض. تستخدم افتراضيًا الإنجليزية والمنصّة المكتشفة (Windows عند غياب المتصفّح). تحدّد اللغة اتجاه الكتابة ما لم تُمرّر قيمة `dir` صراحةً. تستخدم تسميات المفاتيح العربية للغات العربية، ويعكس اتجاه RTL عرض الأسهم الأفقية فقط. |
| `useShortcut` | `(shortcut: MaybeRefOrGetter<Shortcut>, handler: (event: KeyboardEvent) => void, options?: UseShortcutOptions) => void` | تستمع إلى حدث `keydown` المطابق بعد التركيب، وتتابع تغيّر الاختصار والهدف وحالة التفعيل، وتزيل المستمع عند إلغاء التركيب. |
| `ShortcutHint` | `<ShortcutHint shortcut="mod+k" />` | مكوّن Vue يُستورد محليًا، يعرض الاختصار بعناصر `<kbd>` معزولة الاتجاه مع تسمية `aria-label` مقروءة؛ ولا يضيف مستمعًا. |

```ts
export interface ParsedShortcut {
  readonly key: string
  readonly mod: boolean
  readonly ctrl: boolean
  readonly alt: boolean
  readonly shift: boolean
  readonly meta: boolean
}

export type Shortcut = string | ParsedShortcut
export type ShortcutPlatform = 'mac' | 'ios' | 'windows' | 'linux'

export interface FormatShortcutOptions {
  locale?: string
  platform?: ShortcutPlatform
  dir?: Direction
}

export interface UseShortcutOptions {
  target?: MaybeRefOrGetter<EventTarget | null | undefined>
  enabled?: MaybeRefOrGetter<boolean>
  preventDefault?: boolean
  ignoreInputs?: boolean
}
```

تستمع `useShortcut` على `window` عند عدم تمرير `target`. إذا كان الهدف `null` صراحةً، أو كان مرجعًا أو دالة جالبة تُعيد `null` أو `undefined`، فلا يُضاف مستمع حتى يتوفّر الهدف. القيمة الافتراضية لكل من `enabled` و`ignoreInputs` هي `true`. عند `ignoreInputs: true` تُتجاهل ضغطات المفاتيح داخل `input` و`textarea` و`select` والمحتوى القابل للتحرير. وعند `preventDefault: true` (الافتراضي `false`) تستدعي الدالة التركيبية `event.preventDefault()` عند المطابقة وقبل استدعاء المعالج.

| خاصية `ShortcutHint` | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `shortcut` | `Shortcut` | مطلوبة |
| `locale` | `string` | لغة أقرب نطاق في المكتبة، أو `'en'` |
| `platform` | `ShortcutPlatform` | `'windows'` حتى التركيب، ثم منصّة المتصفّح المكتشفة |
| `dir` | `Direction` | اتجاه أقرب نطاق في المكتبة، أو `'ltr'`. يؤثر في عرض الأسهم فقط؛ ويظل عنصر الاختصار معزولًا من اليسار إلى اليمين. |

## عكس الأيقونات {#rtl-icon}

حدّد الأيقونات التي تُعكس في RTL اعتمادًا على أسمائها. لا تحتاج `shouldMirrorIcon` و`iconMirrorStyle` و`iconMirrorClass` و`registerMirrorRule` إلى Vue ولا إلى DOM، واستيرادها لا يسجّل شيئًا. راجع [دليل RtlIcon](/ar/guide/rtlicon) لجدول الأسماء المضمّن والأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `shouldMirrorIcon` | `(name: string \| null \| undefined, options?: ShouldMirrorIconOptions) => boolean` | تعيد `true` إذا كانت الأيقونة تُعكس في `options.dir` (الافتراضي `'rtl'`). تُطابق الأسماء كلمةً كلمة عبر صيغ kebab وsnake وcamel وبادئات المجموعات ولواحق المقاس. الاسم غير المعروف أو الفارغ يعطي `false`، أو يرمي `UnknownIconError` مع `strict: true`. |
| `registerMirrorRule` | `(pattern: string \| RegExp, mirror: boolean) => () => void` | تضيف قاعدة للاستدعاءات اللاحقة وتعيد الدالة التي تزيلها. تُفحص القواعد المسجّلة قبل الجدول المضمّن، من الأحدث إلى الأقدم. ترمي `TypeError` إذا كان النمط فارغًا أو لم تكن `mirror` قيمة منطقية. |
| `iconMirrorStyle` | `(name: string \| null \| undefined, dir?: Direction \| ShouldMirrorIconOptions) => IconMirrorStyle` | تعيد `{ transform: 'scaleX(-1)' }` إذا كانت الأيقونة معكوسة، وإلا `{}`. |
| `iconMirrorClass` | `(name: string \| null \| undefined, dir?: Direction \| ShouldMirrorIconOptions) => IconMirrorClass` | تعيد `'rtl-flip'` إذا كانت الأيقونة معكوسة، وإلا `''`. يحتاج الصنف إلى `vue-rtl-kit/styles.css` ويتبع اتجاه CSS للعنصر نفسه. |
| `UnknownIconError` | `class UnknownIconError extends Error { readonly icon: string }` | يُرمى في الوضع الصارم. تحمل `icon` الاسم كما مُرّر، أو `''` عند غياب الاسم. |
| `useIconMirror` | `(name: MaybeRefOrGetter<string \| null \| undefined>, options?: UseIconMirrorOptions) => UseIconMirrorReturn` | تتابع اسمًا تفاعليًا والاتجاه المحيط به. |
| `RtlIcon` | `<RtlIcon name="arrow-left">…</RtlIcon>` | يحيط المنفذ الافتراضي بعنصر `span` يحمل العكس. |

```ts
export interface IconMirrorRule {
  pattern: string | RegExp
  mirror: boolean
}

export type IconMirrorRules = readonly IconMirrorRule[] | Readonly<Record<string, boolean>>

export interface ShouldMirrorIconOptions {
  dir?: Direction
  rules?: IconMirrorRules
  strict?: boolean
  mirror?: boolean
}

export interface IconMirrorStyle {
  transform?: 'scaleX(-1)'
}

export type IconMirrorClass = 'rtl-flip' | ''

export interface UseIconMirrorOptions {
  dir?: MaybeRefOrGetter<Direction | null | undefined>
  mirror?: MaybeRefOrGetter<boolean | null | undefined>
  rules?: MaybeRefOrGetter<IconMirrorRules | undefined>
  strict?: MaybeRefOrGetter<boolean | undefined>
}

export interface UseIconMirrorReturn {
  mirrored: ComputedRef<boolean>
  style: ComputedRef<IconMirrorStyle>
  class: ComputedRef<IconMirrorClass>
}
```

يُتّخذ القرار بهذا الترتيب: `mirror` (القيمة `true` تعدّ الأيقونة اتجاهية و`false` تعدّها محايدة، ويبقى الاتجاه مؤثرًا، فلا تعكس `true` في LTR)، ثم `rules` (يغلب المدخل اللاحق)، ثم القواعد المسجّلة، ثم الجدول المضمّن الذي تغلب فيه الكلمة التي لا تُعكس الكلمة التي تُعكس. يطابق النمط النصي إذا وُجدت كل كلماته في الاسم بأي ترتيب، ولا تضيف `*` شرطًا. يُختبر `RegExp` على صيغة kebab بأحرف صغيرة من الاسم، فيُختبر `ArrowLeft24` بصيغة `arrow-left-24`. تُطابق الكلمات الكاملة فقط: `copyright` و`bright` و`upright-text` لا تُعكس.

سجلّ القواعد محلي في الوحدة وغير تفاعلي. على الخادم تشترك فيه كل الطلبات، لذلك سجّل القواعد عند بدء التشغيل ومرّر `rules` للقرار الذي يخصّ استدعاءً واحدًا.

تحدّد `useIconMirror` الاتجاه من `options.dir` إن كانت له قيمة، ثم من أقرب `<RtlProvider>`، ثم من مخزن `createRtl()`، ثم `'ltr'`. اربط `style` أو `class`، لا كليهما: العكس مرتين يلغي نفسه. لا يؤثر `transform` في الصندوق السطري العادي، فأي عنصر غير `<svg>` أو `<img>` يحتاج إلى `display: inline-block` أو `inline-flex`.

| خاصية `RtlIcon` | النوع | القيمة الافتراضية |
| --- | --- | --- |
| `name` | `string` | لا توجد؛ الأيقونة التي بلا اسم لا تُعكس |
| `dir` | `Direction` | اتجاه أقرب نطاق في المكتبة، أو `'ltr'` |
| `mirror` | `boolean` | لا توجد؛ `true` تعكس في RTL أيًّا كان الاسم، و`false` تمنع العكس دائمًا |

يعرض `RtlIcon` العنصر `<span aria-hidden="true" style="display:inline-flex;">` حول منفذه الافتراضي ويضيف `transform:scaleX(-1)` إذا كانت الأيقونة معكوسة. تنتقل السمات الأخرى إلى عنصر `span`. لا يستخدم المكوّن `v-html`. لا تسجّله `createRtl()` عمومًا، ولا تستورده وحدة Nuxt تلقائيًا.

## مفاتيح الحقن

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `rtlInstanceKey` | `InjectionKey<RtlInstance>` | مفتاح التوفير/الحقن للمخزن الجذري. |
| `directionScopeKey` | `InjectionKey<DirectionContext>` | مفتاح التوفير/الحقن لأقرب نطاق. |

## النص ثنائي الاتجاه

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `classifyChar` | `(char: string) => 'L' \| 'R' \| 'EN' \| 'AN' \| 'N'` | تصنيف محرف واحد باستخدام فئات الاتجاه الثنائي المبسّطة في المكتبة. |
| `detectDirection` | `(text: string, fallback?: Direction) => Direction` | اكتشاف الاتجاه وفق أول محرف قوي؛ وتكون القيمة الاحتياطية الافتراضية `'ltr'`. |
| `hasRtlCharacters` | `(text: string) => boolean` | التحقق من وجود محرف قوي من اليمين إلى اليسار. |
| `isMixedDirection` | `(text: string) => boolean` | التحقق من وجود محارف قوية من اليسار إلى اليمين ومن اليمين إلى اليسار معًا. |
| `stripBidiControls` | `(text: string) => string` | إزالة محارف التحكم في الاتجاه الثنائي في Unicode. |
| `splitBidiRuns` | `(text: string, baseDir?: Direction) => BidiRun[]` | تقسيم النص وتمييز المقاطع التي تتطلب العزل. |
| `isolate` | `(text: string, dir?: DirectionOrAuto) => string` | تغليف السلسلة النصية كاملة داخل عازل واحد؛ والقيمة الافتراضية هي `'auto'`. |
| `isolateRuns` | `(text: string, baseDir?: Direction) => string` | عزل المقاطع التي سيُعاد ترتيبها فقط. |
| `LRI` | `'\u2066'` | عازل من اليسار إلى اليمين. |
| `RLI` | `'\u2067'` | عازل من اليمين إلى اليسار. |
| `FSI` | `'\u2068'` | عازل وفق أول محرف قوي. |
| `PDI` | `'\u2069'` | إنهاء عازل الاتجاه. |
| `LRM` | `'\u200e'` | علامة من اليسار إلى اليمين. |
| `RLM` | `'\u200f'` | علامة من اليمين إلى اليسار. |

```ts
import { isolate, isolateRuns, splitBidiRuns } from 'vue-rtl-kit'

isolate('feature/rtl')
isolateRuns('الإصدار v1.2.3 متاح الآن', 'rtl')
splitBidiRuns('آخر تحديث 12-05-2024', 'rtl')
```

## الأنماط المنطقية

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `logicalProperty` | `(property: string, options?: LogicalStyleOptions) => string` | تحويل اسم خاصية فيزيائية واحدة مع الحفاظ على حالة الأحرف. |
| `toLogicalStyle` | `<T extends StyleObject>(style: T, options?: LogicalStyleOptions) => StyleObject` | تحويل كائن أنماط فيزيائية إلى خصائص منطقية. |
| `toPhysicalStyle` | `<T extends StyleObject>(style: T, dir: Direction) => StyleObject` | تحويل الخصائص المنطقية إلى ما يناسب اتجاهًا محددًا. |
| `logicalArrow` | `(key: string, dir: Direction) => LogicalArrow \| null` | تحويل مفتاح سهم أو `Home` أو `End` إلى خطوة تنقل منطقية وفق WAI-ARIA. |

```ts
import { logicalArrow, logicalProperty, toLogicalStyle, toPhysicalStyle } from 'vue-rtl-kit'

logicalProperty('marginLeft') // marginInlineStart
toLogicalStyle({ textAlign: 'left' }) // { textAlign: 'start' }
toPhysicalStyle({ marginInlineStart: '8px' }, 'rtl')
logicalArrow('ArrowRight', 'rtl') // 'previous'
```

## تحديد الموضع المنطقي {#logical-placement}

استخدم هذه الدوال لتحديد مواضع التلميحات والقوائم والنوافذ المنبثقة في أوضاع الكتابة الأفقية. دالتا التحويل نقيّتان ولا تستوردان Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `resolvePlacement` | `(placement: LogicalPlacement \| PhysicalPlacement, dir: Direction) => PhysicalPlacement` | تحويل كل من `inline-start` و`inline-end` إلى الجانب الفعلي المناسب، وتفسير لواحق `top` و`bottom` بوصفها محاذاة منطقية. |
| `toLogicalPlacement` | `(physical: PhysicalPlacement, dir: Direction) => LogicalPlacement` | تحويل موضع فعلي إلى موضع منطقي يعود إلى الموضع الفعلي نفسه عند التحويل في الاتجاه ذاته. |

تعني `inline-start` اليسار في LTR واليمين في RTL، بينما تعني `inline-end` العكس. على هذين الجانبين، تحدد اللاحقتان `-start` و`-end` المحاذاة الرأسية من دون أن تتأثّرا باتجاه الكتابة. وتبقى المواضع المحددة صراحةً بـ`left` أو `right` كما هي. أما `top` و`bottom` فيبقيان في الأعلى والأسفل، لكن اللاحقتين `-start` و`-end` تتبادلان دوريهما في RTL. ورغم أن الاسمين مشتركان بين النوعين، تتعامل `resolvePlacement` مع لاحقتيهما على أنهما منطقيتان. إذا كانت سلسلة الموضع غير صالحة، ترمي الدالة خطأ `TypeError` في وضع التطوير وتعيد `'bottom'` في وضع الإنتاج.

```ts
import { resolvePlacement, toLogicalPlacement } from 'vue-rtl-kit'

resolvePlacement('inline-end-start', 'rtl') // 'left-start'
resolvePlacement('right-start', 'rtl') // 'right-start'
resolvePlacement('bottom-start', 'rtl') // 'bottom-end'
toLogicalPlacement('left-start', 'rtl') // 'inline-end-start'
toLogicalPlacement('bottom-end', 'rtl') // 'bottom-start'
```

تقبل `useLogicalPlacement(placement, target?)` قيمةً أو مرجعًا تفاعليًا (`ref`) أو دالةً تُرجع القيمة. مرّر مرجع عنصر الارتكاز في القالب إلى `target` لقراءة قيمة `direction` المحسوبة من CSS. تستجيب الدالة لتغيّر `dir` أو `class` أو `style` على العنصر أو أحد أسلافه. لا تراقب الدالة أوراق الأنماط: لا تؤدي إضافة قاعدة CSS أو تعديلها أو تفعيلها أو تعطيلها إلى تحديث الموضع ما لم تتغيّر إحدى هذه السمات. لتغيير الاتجاه مباشرةً عبر CSS، بدّل صنفًا (`class`) على العنصر أو أحد أسلافه. قبل تركيب العنصر أو عند غيابه، بما في ذلك أثناء العرض على الخادم، تستخدم الاتجاه الذي تعيده `useDirection()` (أقرب مزوّد للاتجاه، ثم مخزن التطبيق أو القيمة الاحتياطية المستقلة).

**Floating UI:** إذا كان اتجاه العنصر العائم هو المطلوب، فمرّر محاذاة `top` أو `bottom` المنطقية مباشرةً، مثل `'bottom-start'`؛ إذ تفسّر Floating UI اللاحقة بحسب اتجاه ذلك العنصر. إذا مرّرت لاحقة محوّلة مسبقًا، فاضبط `direction: ltr` على العنصر الحاوي الذي يحدّد الموضع، واضبط الاتجاه المطلوب على عنصر المحتوى الداخلي حتى لا تنعكس المحاذاة مرتين. راجع [مثال Floating UI بالإنجليزية](https://github.com/MarwanMaher0/vue-rtl-kit#floating-ui-example).

```ts
type Placement<Side extends string> = Side | `${Side}-${'start' | 'end'}`
type LogicalPlacement = Placement<'top' | 'bottom' | 'inline-start' | 'inline-end'>
type PhysicalPlacement = Placement<'top' | 'bottom' | 'left' | 'right'>
```

## التمرير السطري
دوال نقية دون أي استيراد من Vue توحّد `scrollLeft` الأفقي ضمن مقياس واحد من `0` إلى `max` من بداية السطر إلى نهايته في LTR وRTL. يُقرأ الاتجاه من `getComputedStyle(el).direction` بحيث تعمل جزر `dir` والتوجيه `v-rtl` ومكوّن `<RtlProvider>` تلقائيًا. لأوضاع الكتابة الأفقية (`writing-mode: horizontal-tb`) فقط. عند غياب الفيض تُعيد `0` و`{ atStart: true, atEnd: true }`؛ كما أن `null` وSSR و`NaN` و`Infinity` تُعيد `0` أو لا تنفّذ شيئًا دون رمي استثناء أبدًا.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `getScrollInline` | `(el: Element \| null \| undefined) => number` | المسافة المقطوعة من بداية السطر بالبكسل، محصورة بين `0` و`max`. |
| `getScrollInlineMax` | `(el: Element \| null \| undefined) => number` | أقصى مسافة تمرير سطرية: `max(0, scrollWidth - clientWidth)`. |
| `scrollToInline` | `(el: Element \| null \| undefined, offset: number, options?: ScrollInlineOptions) => void` | تحصر `offset` وتستدعي `el.scrollTo` بإحداثي `left` المادي. |
| `scrollByInline` | `(el: Element \| null \| undefined, delta: number, options?: ScrollInlineOptions) => void` | تمرّر بمقدار نسبي `delta` (القيمة الموجبة تتجه نحو نهاية السطر). |
| `scrollInlineEdges` | `(el: Element \| null \| undefined, tolerance?: number) => ScrollInlineEdges` | تُعيد `{ atStart, atEnd }` ضمن هامش `tolerance` بالبكسل (الافتراضي `1`). |

```ts
import {
  getScrollInline,
  getScrollInlineMax,
  scrollByInline,
  scrollInlineEdges,
  scrollToInline,
} from 'vue-rtl-kit'

getScrollInline(el)
getScrollInlineMax(el)
scrollToInline(el, 240, { behavior: 'smooth' })
scrollByInline(el, 240, { behavior: 'smooth' })
scrollInlineEdges(el, 1)
```

## أدوات اللغة المساعدة

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `directionOfLocale` | `(locale: string \| undefined \| null, fallback?: Direction) => Direction` | استنتاج الاتجاه من وسم لغة وفق BCP-47؛ لا تُستخدم القيمة الاحتياطية إلا للوسوم الفارغة أو غير الصالحة. |
| `normaliseLocales` | `(locales: string[] \| LocaleMap \| undefined) => LocaleMap` | تسوية قائمة لغات أو خريطة لغات وتحويلها إلى خريطة صريحة. |
| `resolveDirection` | `(locale: string, locales: LocaleMap, fallback?: Direction) => Direction` | اعتماد اتجاه الخريطة المطابق للوسم كاملًا، ثم المطابق للغة، ثم الاستنتاج المضمّن. |
| `oppositeDirection` | `(dir: Direction) => Direction` | إرجاع الاتجاه المعاكس. |
| `RTL_LANGUAGES` | `ReadonlySet<string>` | الوسوم الفرعية للغات التي يكون اتجاهها الافتراضي من اليمين إلى اليسار. |

في الاستنتاج المضمّن، يتقدّم الخط المحدّد صراحةً في جزء اللغة على اتجاه اللغة الافتراضي. يُعتدّ بالخط فقط إذا ورد قبل أول وسم فرعي من محرف واحد، مثل `u` أو `x`. ولا تُستنتج الخطوط من الامتدادات مثل `-u-` أو من الوسوم الفرعية للاستخدام الخاص بعد `-x-`. تتقدّم الاتجاهات الصريحة في خريطة اللغات على هذا الاستنتاج، حتى عند تحديد الخط صراحةً.

| قيمة اللغة | الاتجاه المستنتج | القاعدة |
| --- | --- | --- |
| `az-Arab`، `ha-Arab`، `ku-Arab` | `rtl` | تكون الأولوية للخط الصريح المكتوب من اليمين إلى اليسار. |
| `ar-Latn`، `ku-Latn` | `ltr` | تكون الأولوية للخط الصريح غير المكتوب من اليمين إلى اليسار. |
| `ar-u-nu-latn`، `he-x-abcd` | `rtl` | لا تغيّر وسوم الامتدادات والاستخدام الخاص اتجاه اللغة الافتراضي. |
| `ha`، `ku` | `ltr` | الخط الافتراضي للهوسا والكردية هو اللاتيني. |
| `pnb`، `mzn`، `lrc`، `glk`، `bal`، `sdh` | `rtl` | لهذه اللغات اتجاه افتراضي من اليمين إلى اليسار. |
| `fr`، `qaa` | `ltr` | تعيد اللغات غير المعروفة أو غير المكتوبة من اليمين إلى اليسار `ltr` إذا كان الوسم صحيح البنية، حتى مع قيمة احتياطية `rtl`. |
| `''`، `null`، `undefined`، `en--US` | `fallback` | تستخدم الوسوم الفارغة أو غير الصالحة القيمة الاحتياطية، وقيمتها الافتراضية `ltr`. |

تستنتج المخازن غير المثبّتة الاتجاه حتى للغات غير المدرجة في الخريطة. وبالمثل، يكون اتجاه `RtlProvider` غير المثبّت ذي الخاصية `locale="fr"` هو `ltr` داخل نطاق أب باتجاه RTL، ما لم تحدّد الخريطة اتجاهًا آخر. ولا يؤثر تغيير اللغة في الاتجاه المثبّت. راجع [createRtl](/ar/guide/create-rtl#قواعد-اتجاه-اللغة) لسلوك المخزن.

```ts
import { directionOfLocale, oppositeDirection, resolveDirection } from 'vue-rtl-kit'

directionOfLocale('az-Arab') // rtl
directionOfLocale('ku-Latn') // ltr
oppositeDirection('rtl') // ltr
resolveDirection('ar-EG', { ar: 'rtl' }) // rtl
```

## تنظيف النص العربي {#text-fix}

استخدم هذه الدوال للنص المراد عرضه أو حفظه، لا لإنشاء [مفتاح بحث](#search-helpers). يبقى التشكيل وشكل الأرقام كما كُتِبا، ولا تتحول `أ` و`إ` إلى `ا` كما في طيّ النص للبحث. لا يتطلب التنظيف اتصالًا بالشبكة، ويعمل عند العرض على الخادم (SSR).

| التصدير | التوقيع أو الربط | النتيجة |
| --- | --- | --- |
| `findTextIssues` | `(text, options?: TextFixOptions) => TextIssue[]` | تسرد التعديلات المقترحة بترتيب مواضعها دون تغيير النص. تعيد `[]` لأي مدخل غير نصي، بما فيه `null`. |
| `fixArabicText` | `(text, options?: TextFixOptions) => string` | تعيد النص بعد تطبيق التعديلات، أو `''` لمدخل غير نصي. |
| `useArabicTextFix` | `(text: Ref<string>, options?: MaybeRefOrGetter<TextFixOptions \| undefined>) => UseArabicTextFixReturn` | تعيد المراجع المحسوبة `issues` و`fixed` و`hasIssues`؛ وتكتب `apply(): void` قيمة `fixed.value` في المرجع القابل للكتابة. |
| `vArabicClean` | `v-arabic-clean="options"` أو `v-arabic-clean.input="options"` | ينظّف الحقل عند مغادرته افتراضيًا، أو أثناء الكتابة مع `.input`. استورده محليًا في `<script setup>`؛ لا يُسجَّل تلقائيًا. قيمة الربط اختيارية من نوع `TextFixOptions`. |

بنية `TextIssue` هي `{ code: TextIssueCode; start: number; end: number; found: string; suggested: string }`. لا تتداخل النطاقات `[start, end)` وتُقاس بوحدات UTF-16 في **النص الأصلي**، لذا فإن `text.slice(start, end) === found`. إذا كانت `suggested` فارغة فالتعديل المقترح هو الحذف.

يقبل `TextFixOptions` وسم لغة اختياريًا `locale` من النوع `string` (افتراضيًا `'ar'`)، وسبعة خيارات منطقية اختيارية قيمتها الافتراضية `true`:

| الخيار | `TextIssueCode` | القاعدة |
| --- | --- | --- |
| `letters` | `letter-variant` | يستبدل `ک` بـ`ك` و`ی` بـ`ي`، ويحوّل كلًّا من `ہ` و`ۀ` (U+06C0) إلى `ه`، إلا إذا كانت اللغة الأساسية في وسم BCP 47 هي `fa` أو `ur`. |
| `lookalikes` | `lookalike` | تصبح `I` و`l` اللاتينيتان و`І` و`Ӏ` السيرِيليتان ألفًا `ا`، وتصبح `o` اللاتينية و`о` السيرِيلية هاءً `ه`. تُفحص الحروف اللاتينية والسيريلية المتتالية كمقطع كامل: بين حرفين عربيين يجب أن تكون كل حروفه من هذه القائمة، وفي أول الكلمة العربية أو آخرها يجب أن يتكوّن المقطع من حرف واحد من القائمة. لا يُستبدل جزء من مقطع مثل `hello`. |
| `presentationForms` | `presentation-form` | يطبّق NFKC على أشكال العرض العربية القابلة للتفكيك فقط ضمن النطاقين U+FB50–FDFF وU+FE70–FEFC. |
| `tatweel` | `tatweel` | يُبقي محرف تطويل واحدًا (U+0640) بين حرفين عربيين ولو فصل التشكيل بينه وبين أحد الحرفين. يختصر التطويل المتكرّر في هذا الموضع ويحذفه في غيره، بما في ذلك التطويل المجاور لمسافة. |
| `spaces` | `extra-space` | يحوّل مسافات ASCII (U+0020) والمسافات غير القابلة للكسر (NBSP، U+00A0) المتتابعة إلى مسافة ASCII واحدة دون حذف المسافة الطرفية. ينطبق ذلك حتى على مسافة NBSP منفردة. يحفظ `spaces: false` المسافات كما كُتبت. |
| `bidiControls` | `bidi-control` | يحذف محارف التحكم باتجاه النص. |
| `zeroWidth` | `zero-width` | يحذف U+200B–200D وU+2060 وU+FEFF، مع إبقاء U+200C للفارسية ومحرف الوصل U+200D في سلاسل الرموز التعبيرية. |

راجع [دليل تنظيف النص العربي](/ar/guide/text-fix) لأمثلة على تحديد موضع التعديل ومعاينة التصحيح وتنظيف الحقل تلقائيًا.

## التشكيل والحركات العربية {#harakat}

إزالة التشكيل العربي وفحصه وتوحيد ترتيبه دون تغيير الحروف الأصلية أو محارف التحكم بالاتجاه أو محرفَي الوصل والمنع أو التطويل (إلا بطلب) أو علامات الضبط القرآني (إلا بطلب). دوال نقية ومستقلة عن Vue وآمنة مع SSR.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `hasHarakat` | `(text: string) => boolean` | تعيد `true` عند احتواء النص على حركة أساسية واحدة على الأقل (`U+064B–U+0652`) أو ألف خنجرية (`U+0670`). |
| `stripHarakat` | `(text: string, options?: StripHarakatOptions) => string` | تزيل الفتحة والضمة والكسرة والسكون والشدّة والتنوين والألف الخنجرية (ما لم يكن `daggerAlef: false`)، وتزيل العلامات القرآنية عند `quranic: true` والتطويل عند `tatweel: true`، مع الإبقاء على محارف `keep`. |
| `inspectHarakat` | `(text: string) => HarakatInspection` | تعيد `{ letters, marked, coverage, words, issues }` بإزاحات بوحدات UTF-16 في النص الأصلي. |
| `normalizeHarakat` | `(text: string, options?: NormalizeHarakatOptions) => string` | توحّد ترتيب الحركات وفق `'shadda-first'` (افتراضيًا) أو `'vowel-first'`، وتحذف الحركات المكررة عند `dedupe: true` والحركات اليتيمة أو الواقعة على غير الحروف عند `dropOrphans: true` دون المساس بالحروف الأصلية. |
| `useHarakat` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseHarakatOptions \| undefined>) => UseHarakatReturn` | مراجع محسوبة للقراءة فقط `stripped` و`normalized` و`coverage` و`issues`؛ آمنة مع SSR. |

بنية `HarakatWordInfo` هي `{ text, start, end, marked, missingShadda }` حيث `start` و`end` إزاحتان بوحدات UTF-16 (`text === input.slice(start, end)`)، و`marked` عدد الحروف العربية المشكولة في الكلمة، و`missingShadda` تساوي `true` في الكلمات المشكولة التي تبدأ بـ`ال` الشمسية قبل حرف شمسي ينقصه تشديد. وبنية `HarakatIssue` هي `{ code: HarakatIssueCode, start, end }` حيث `HarakatIssueCode = 'orphan-mark' | 'double-vowel' | 'order' | 'mark-on-non-letter'`. راجع [دليل الحركات والتشكيل العربي](/ar/guide/harakat).

## علامات الترقيم العربية {#punctuation}

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `localizePunctuation` | `(text: string \| null \| undefined, options?: PunctuationOptions) => string` | تطبّق التعديلات دون الاعتماد على Vue. لا يتغيّر الناتج عند التكرار، وتعيد `''` للمدخل غير النصي. |
| `findPunctuationIssues` | `(text: string \| null \| undefined, options?: PunctuationOptions) => PunctuationIssue[]` | تعيد التعديلات نفسها مرتبة دون تداخل، أو `[]` للمدخل غير النصي. |
| `useArabicPunctuation` | `(text: Ref<string \| null \| undefined>, options?: MaybeRefOrGetter<PunctuationOptions \| undefined>) => UseArabicPunctuationReturn` | تعيد المراجع المحسوبة `fixed` و`issues` و`hasIssues`، وتكتب `apply(): void` المعاينة في المرجع الأصلي. آمنة مع SSR. |

خيارات `PunctuationOptions`: القيمة الافتراضية لـ`to` هي `'arabic'` ويعكس `'latin'` التحويل. يحدّد الحرف القوي السابق علامات ترقيم الجملة، وتحدّد الأرقام العربية الهندية فواصل الأعداد وعلامة النسبة المئوية. القيمة الافتراضية لـ`quotes` هي `'keep'`، وتحوّل `'guillemets'` و`'curly'` و`'straight'` أزواج الاقتباس المتطابقة. القيمة الافتراضية لـ`ellipsis` هي `false` ولـ`spacing` هي `true` حول `،؛؟`. تبقى الروابط والبريد الإلكتروني والشيفرة بين علامات الاقتباس الخلفية والمقاطع اللاتينية كما هي.

بنية `PunctuationIssue` هي `{ code, index, length, found, suggestion }`. قيم `PunctuationIssueCode` هي `'comma' | 'semicolon' | 'question' | 'quote' | 'ellipsis' | 'percent' | 'decimal' | 'spacing'` (تشمل `decimal` فاصل الآلاف). يُقاس الموضع `index` والطول `length` بوحدات UTF-16 في النص الأصلي. الطول صفر يعني الإدراج، والاقتراح الفارغ يعني الحذف. راجع [دليل علامات الترقيم](/ar/guide/punctuation).

## فروق النص {#text-diff}

فروق نص عادي مقروءة لمراجعات أنظمة إدارة المحتوى وتدقيق الترجمة وتعديلات العقود. تنفّذ `diffText` خوارزمية Myers خطية المساحة فوق رموز آمنة على مستوى العناقيد: تقارن دقة الكلمات الكلمات ومقاطع المسافات ومقاطع الترقيم كرموز منفصلة، وتقارن دقة المحارف العناقيد الممتدة، ولا تقطع أي منهما حرفًا أساسيًا عن تشكيله ولا متتالية إيموجي ZWJ. خيارات التجاهل تطوي مفاتيح المقارنة فقط؛ والرمز الذي يطوى كليًا (تطويل أو علامة تشكيل وحيدة) لا يُحدث تغييرًا أبدًا. تحتفظ مقاطع `equal` و`insert` بنص `after` الأصلي ومقاطع `delete` بنص `before` الأصلي. لا DOM ولا شبكة؛ آمنة مع SSR. راجع [مراجعة التعديلات على النص العربي](/ar/guide/text-diff) للدليل الكامل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `diffText` | `(before: string \| null \| undefined, after: string \| null \| undefined, options?: TextDiffOptions) => DiffSegment[]` | مقاطع `equal` / `insert` / `delete` مرتبة مع دمج المتجاور من النوع نفسه. المدخلان المتطابقان يعطيان مقطع `equal` واحدًا؛ والفارغان يعطيان `[]`؛ وتُعامل المدخلات غير النصية كـ`''`. لا تطلق خطأً أبدًا. |
| `diffStats` | `(segments: readonly DiffSegment[] \| null \| undefined) => DiffStats` | أعداد الكلمات `{ inserted, deleted, unchanged }` على نص المقاطع المُخرَج. الكلمة مقطع محدود بالمسافات فيه حرف أو رقم يونيكودي واحد على الأقل؛ علامات الترقيم والرموز والإيموجي وحدها لا تُعد. |
| `useTextDiff` | `(before: MaybeRefOrGetter<string>, after: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<TextDiffOptions \| undefined>) => UseTextDiffReturn` | مرجعان محسوبان للقراءة فقط (`segments` و`stats`) يتابعان النصين والخيارات؛ آمنة مع SSR. |
| `TextDiff` | `<TextDiff :before="before" :after="after" />` | مكوّن يُستورد محليًا ويعرض `<ins>` و`<del>` داخل حاوية `dir="auto"`؛ وكل مقطع، بما فيه نص التسوية في `<span>`، معزول بـ`unicode-bidi: isolate`. الفروق المرئية `aria-hidden`؛ وبديل مخفي بصريًا يقرأ النص المنقّح ثم الكلمات المضافة والمحذوفة بالعربية والإنجليزية. الخصائص: `as` (افتراضيًا `'span'`) و`granularity` ورايات التجاهل الأربع. |

خيارات `TextDiffOptions`:

| الخيار | النوع | الافتراضي | الأثر |
| --- | --- | --- | --- |
| `granularity` | `'word' \| 'char'` | `'word'` | مقارنة الكلمات ومقاطع المسافات ومقاطع الترقيم، أو عناقيد المحارف الممتدة. |
| `ignoreTashkeel` | `boolean` | `false` | يُعتبر التشكيل المضاف أو المحذوف (U+064B–U+065F وU+0670 وU+06D6–U+06ED) تسويةً. |
| `ignoreTatweel` | `boolean` | `false` | يُعتبر التطويل المضاف أو المحذوف (U+0640) تسويةً. |
| `normalizeDigits` | `boolean` | `false` | تُقارن الأرقام العربية الهندية (`٠`–`٩`) والفارسية (`۰`–`۹`) بمكافئاتها ASCII. |
| `normalizeAlef` | `boolean` | `false` | تُقارن `آ` و`أ` و`إ` و`ٱ` بالألف المجردة `ا`. |

```ts
type TextDiffGranularity = 'word' | 'char'
type DiffSegmentType = 'equal' | 'insert' | 'delete'

interface DiffSegment {
  type: DiffSegmentType
  text: string
}

interface TextDiffOptions {
  granularity?: TextDiffGranularity
  ignoreTashkeel?: boolean
  ignoreTatweel?: boolean
  normalizeDigits?: boolean
  normalizeAlef?: boolean
}

interface DiffStats {
  inserted: number
  deleted: number
  unchanged: number
}

interface UseTextDiffReturn {
  segments: ComputedRef<DiffSegment[]>
  stats: ComputedRef<DiffStats>
}
```

```ts
import { diffStats, diffText } from 'vue-rtl-kit'

diffText('مرحبا بالعالم', 'مرحبا يا بالعالم') // [{ type: 'equal', text: 'مرحبا ' }, { type: 'insert', text: 'يا ' }, { type: 'equal', text: 'بالعالم' }]
diffText('محمد', 'مُحَمَّد', { ignoreTashkeel: true }) // [{ type: 'equal', text: 'مُحَمَّد' }]
diffStats(diffText('تم حذف هذا النص', 'تم إضافة هذا النص الجديد')) // { inserted: 2, deleted: 1, unchanged: 3 }
```

## دوال البحث {#search-helpers}

دوال نقية دون أي استيراد من Vue للبحث النصي من جهة العميل في النصوص العربية والفارسية والعبرية والمختلطة. تطابق النصوص المخزّنة بأشكال الهمزة أو الحركات أو التطويل أو نقاط التشكيل العبرية أو وصلات العرض أو الأرقام المحلية استعلامات البحث المكتوبة بحروف مجرّدة وأرقام ASCII. لا ترمي أيٌّ من هذه الدوال استثناءً أبدًا، **ولا تُجري اشتقاقًا صرفيًا أو استخراجًا للجذور أو مطابقة ضبابية**. راجع [دوال النص](/ar/guide/text-helpers#search-helpers) للاطلاع على قواعد الطيّ كاملة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `foldSearchText` | `(text: string \| null \| undefined, options?: SearchOptions) => string` | إرجاع مفتاح البحث الموحّد (`NFKC`، وحذف الحركات والتطويل ونقاط التشكيل العبرية ومحارف التحكم ثنائية الاتجاه، وطيّ المتغيرات الإملائية والأرقام، وتصغير الحروف اللاتينية، ودمج المسافات البيضاء في `' '`). |
| `matchesSearch` | `(text: string \| null \| undefined, query: string \| null \| undefined, options?: SearchOptions) => boolean` | إرجاع `true` عند احتواء `text` المطوي على `query` المطوي. يعيد الاستعلام الفارغ أو المكوّن من علامات فقط `true`؛ ويعيد `null` أو `undefined` لـ `text` القيمة `false`. |
| `findSearchMatches` | `(text: string \| null \| undefined, query: string \| null \| undefined, options?: SearchOptions) => SearchMatch[]` | نطاقات `{ start, end }` مرتّبة وغير متداخلة بوحدات UTF-16 في النص الأصلي `text`، مع مدّ `end` عبر علامات التشكيل اللاحقة حتى لا يفصل `<mark>` الحرف عن حركته. |

```ts
import { findSearchMatches, foldSearchText, matchesSearch } from 'vue-rtl-kit'

foldSearchText('أَحْمَد عـبـدالله ١٢٣') // 'احمد عبدالله 123'
matchesSearch('فاطمة مصطفى', 'فاطمه مصطفي') // true
matchesSearch('فاطمة', 'فاطمه', { taMarbuta: false }) // false
findSearchMatches('مرحبا مُحَمَّدٌ!', 'محمد') // [{ start: 6, end: 15 }]
```

## الوسوم والإشارات {#tags}

أدوات نقية دون Vue لوسوم المنشورات وإشاراتها في النصوص العربية والمختلطة، ومعها دالة تركيبية آمنة مع SSR. يحتفظ الوسم بحروفه العربية وتشكيله وشرطته السفلية ومحرف عدم الوصل، وينتهي قبل الفاصلة العربية والنقطة، ولا يبدأ داخل كلمة أو بريد إلكتروني أو رابط، ويُعرض بعلامته في بدايته أيًّا كان اتجاه الفقرة. راجع [الوسوم والإشارات](/ar/guide/tags) للاطلاع على الدليل الكامل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `findTags` | `(text: string \| null \| undefined, options?: TagOptions \| null) => TagMatch[]` | كل وسم (`#`) وإشارة (`@`) بالترتيب، بصيغة `{ start, end, kind, value, raw }` بإزاحات UTF-16، حيث `start` عند العلامة و`end` قبل ما يلي الوسم. الوسم حروف وعلامات مركّبة وأرقام (`0`–`9` و`٠`–`٩` و`۰`–`۹`) وشرطات سفلية ومحرف عدم الوصل؛ ويبدأ بحرف أو رقم أو شرطة سفلية، ولا يكون أرقامًا فقط، ولا يأتي بعد حرف أو رقم أو شرطة سفلية أو شرطة مائلة أو `#` أو `@`، وينتهي قبل المسافات البيضاء والرموز التعبيرية وعلامات ترقيم ASCII و`،` و`؛` و`؟` و`۔`، ويُتخطّى كاملًا إذا تجاوز `maxLength` نقطة ترميز. ويجوز للإشارة أن تحمل نقاطًا وشرطات بين محرفين من الوسم فقط. والنطاقات في `ignore` تتخطّى الوسوم التي تتقاطع معها. لا ترمي استثناءً وتعمل بزمن خطي. |
| `normalizeTag` | `(value: string \| null \| undefined) => string` | المفتاح الذي يُعَدّ تحته الوسم: تُحذف العلامة وكل محرف عدم الوصل ثم يُطبَّق `foldSearchText` (تصغير اللاتينية، وحذف التشكيل والتطويل، وطيّ الألف والياء والتاء المربوطة، وأرقام ASCII). فتتشارك `#Vue` و`#vue` و`@VUE` المفتاح `'vue'`، ويتشارك `#فاطمة` و`#فاطمه` مفتاحًا أيضًا. تعيد `''` للمدخل الفارغ أو غير النصي. |
| `countTags` | `(text: string \| null \| undefined, options?: TagOptions \| null) => Map<string, number>` | عدد الوسوم التي تتشارك كل مفتاح بترتيب أول ظهور، تبعًا لـ`kinds` و`maxLength`. خريطة فارغة إن لم توجد وسوم. |
| `tagSegments` | `(text: string \| null \| undefined, options?: TagSegmentsOptions \| null) => TagSegment[]` | النص مقسّمًا إلى مقاطع `{ type: 'text', text }` و`{ type: 'tag', text, kind, key, dir }`. كل وسم مغلَّف بـ`isolate(raw, 'auto')` (`FSI` ... `PDI`) لتبقى علامته في بدايته في الفقرة LTR أو RTL؛ والخيار `isolate: false` يعيد الوسم كما هو. نص عادي فقط وليس HTML أبدًا. |
| `useTags` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<TagSegmentsOptions \| null \| undefined>) => UseTagsReturn` | مراجع محسوبة للقراءة فقط `tags` (نتيجة `findTags`) و`segments` (نتيجة `tagSegments`) و`keys` (نتيجة `countTags`) لمنشور أو محرر. يقبل المعاملان قيمة أو مرجعًا أو دالة جالبة. لا وصول إلى DOM، فهي آمنة مع SSR. |

```ts
import { countTags, findTags, normalizeTag, tagSegments } from 'vue-rtl-kit'

findTags('#تقدير_جيد، @vue.core')
// [{ start: 0, end: 10, kind: 'hashtag', value: 'تقدير_جيد', raw: '#تقدير_جيد' },
//  { start: 12, end: 21, kind: 'mention', value: 'vue.core', raw: '@vue.core' }]
normalizeTag('#Vue') // 'vue'
normalizeTag('#نیم‌شه') // 'نيمشه'
countTags('#Vue #vue #nuxt') // Map { 'vue' => 2, 'nuxt' => 1 }
tagSegments('مرحبا #vue')
// [{ type: 'text', text: 'مرحبا ' },
//  { type: 'tag', text: '\u2068#vue\u2069', kind: 'hashtag', key: 'vue', dir: 'ltr' }]
```

## مقتطفات نتائج البحث {#snippet}

دوال نقية دون أي استيراد من Vue تقصّ مقتطفًا قصيرًا حول مطابقات استعلام البحث وتُبرزها، مع دالة تركيبية آمنة مع SSR ومكوّن. تأتي المطابقات من [`findSearchMatches`](#search-helpers)، فتُتجاهل الحركات والتطويل وأشكال الألف والهمزة و`ى`/`ي` و`ة`/`ه` وأشكال الأرقام وحالة الحروف. لا تستورد الوحدة سوى دوال البحث و[دوال النص](/ar/guide/text-helpers) ولا تستخدم `Intl`، فيقصّ الخادم والمتصفح عند المواضع نفسها. راجع دليل [مقتطفات نتائج البحث](/ar/guide/snippet).

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `buildSnippet` | `(text: string \| null \| undefined, query: string \| readonly string[] \| null \| undefined, options?: SnippetOptions) => SnippetResult` | مقتطف حول أول `maxMatches` مطابقة على شكل قطع `{ text, match }`، مع `truncatedStart` و`truncatedEnd` و`matchCount` (كل المطابقات في النص) و`dir` (ناتج `detectDirection` للنص كله). تُحذف محارف التحكم بالاتجاه من `text` أولًا. وعند غياب المطابقة أو مع استعلام فارغ أو أطول من النص تعيد بداية النص. لا ترمي استثناءً أبدًا. |
| `segmentsToHtml` | `(segments: readonly SnippetSegment[] \| null \| undefined, options?: SegmentsToHtmlOptions) => string` | نص HTML تكون فيه المطابقات داخل `<mark>` (أو `tag` مع `className` اختياري). تهرّب `&` و`<` و`>` و`"` و`'` في كل قطعة وفي الصنف، والقيمة `tag` التي ليست اسم عنصر بسيطًا أو التي لا يكون محتوى عنصرها نصًّا مهرَّبًا (`script` و`style` وغيرهما) تعود إلى `mark`. |
| `useSnippet` | `(text: MaybeRefOrGetter<string \| null \| undefined>, query: MaybeRefOrGetter<string \| readonly string[] \| null \| undefined>, options?: MaybeRefOrGetter<SnippetOptions \| undefined>) => ComputedRef<SnippetResult>` | مقتطف محسوب للقراءة فقط يتابع النص والاستعلام والخيارات؛ آمنة مع SSR. |
| `HighlightText` | `<HighlightText :text="body" :query="query" />` | مكوّن يُستورد محليًا ويعرض القطع العادية عُقدًا نصية والمطابقات عناصر `<mark>` داخل عنصر جذر يحمل `dir` النص، دون `v-html`. الخصائص: `text` و`query` (نص أو مصفوفة) و`as` (الافتراضي `'span'`) و`radius` و`maxMatches` و`ellipsis` و`wordBoundary` و`search` و`markClass`. |

```ts
import { buildSnippet, segmentsToHtml } from 'vue-rtl-kit'

const snippet = buildSnippet('ذهب مُحَمَّدٌ إلى المدرسة صباحًا', 'محمد', { radius: 6 })
snippet.segments.map(segment => segment.text) // ['ذهب ', 'مُحَمَّدٌ', ' إلى المدرسة', '\u200F…\u200F']
snippet.truncatedEnd // true
snippet.matchCount // 1
snippet.dir // 'rtl'
segmentsToHtml(snippet.segments) // 'ذهب <mark>مُحَمَّدٌ</mark> إلى المدرسة\u200F…\u200F'
buildSnippet('زارت فاطمة المكتبة', ['فاطمه', 'مكتبه']).matchCount // 2
segmentsToHtml(buildSnippet('<b>سعر</b> & "خصم"', 'خصم').segments) // '&lt;b&gt;سعر&lt;/b&gt; &amp; &quot;<mark>خصم</mark>&quot;'
```

```ts
interface SnippetOptions {
  radius?: number // 60
  maxMatches?: number // 3
  ellipsis?: string // '…'
  wordBoundary?: boolean // true
  search?: SearchOptions
}

interface SnippetSegment {
  text: string
  match: boolean
}

interface SnippetResult {
  segments: SnippetSegment[]
  truncatedStart: boolean
  truncatedEnd: boolean
  matchCount: number
  dir: 'ltr' | 'rtl'
}

interface SegmentsToHtmlOptions {
  tag?: string // 'mark'
  className?: string
}
```

### سلوك المقتطفات

| الحالة | النتيجة |
| --- | --- |
| نصف القطر | عدد محارف السياق على كل جانب من المطابقة، ويُعدّ بالعناقيد: الحرف مع علاماته المركّبة أو تطويله أو ZWNJ أو ZWJ، والإيموجي مع معدِّلاته وتسلسل ZWJ كاملًا، والعلَم، وCRLF. القيمة `0` تُبقي الكلمة المطابقة وحدها و`Infinity` النص كله. |
| حدود الكلمات | مع `wordBoundary` ينتقل كل قطع إلى الخارج حتى أقرب مسافة. والكلمة التي تمتد أكثر من 32 محرفًا بعد النافذة تُقطع بين عنقودين. وتُحذف المسافات عند طرفي النافذة. |
| الإبراز | يُوسَّع إلى عناقيد كاملة، فلا يفصل `<mark>` الحرف عن علاماته أو تطويله أو رابطه ولا يشطر تسلسل إيموجي. المطابقات المتداخلة من عدة استعلامات تصير إبرازًا واحدًا، والمتلامسة فقط تبقى منفصلة. |
| عدة مطابقات | لكل واحدة من أول `maxMatches` مطابقة بترتيب النص نافذة. النوافذ التي تلتقي تُدمج، فتشترك المطابقات الأقرب من نصف القطر في نافذة واحدة ولا يتكرر نص، والبقية تفصل بينها علامة حذف واحدة حولها مسافتان. ويتوقف المقتطف قبل أول مطابقة غير معروضة. |
| علامة الحذف | لا تُكتب إلا حيث حُذف نص: عند بداية مقطوعة ونهاية مقطوعة وبين النوافذ. كل واحدة قطعة مستقلة بين علامتي اتجاه: RLM (`U+200F`) حين يكون `dir` هو `'rtl'` وLRM (`U+200E`) في غير ذلك، فتبقى في جهة القطع ولا تلتحم بالمقاطع المجاورة. و`ellipsis: ''` لا تكتب شيئًا. |
| غياب المطابقة | بداية النص بطول `2 × radius` محرفًا مع `matchCount: 0`. والنص الفارغ أو غير النصي يعطي نتيجة بلا قطع مع `dir: 'ltr'`. |
| خيارات غير صالحة | قيمة `radius` السالبة أو غير العددية تعود إلى `60`، و`maxMatches` دون `1` إلى `3`، و`ellipsis` غير النصية إلى `'…'`، وتُقرَّب الكسور إلى الأسفل. |

## الفرز حسب اللغة {#locale-aware-sorting}

دوال نقية لمقارنة النص المعروض أو فرزه، تستخدم ذاكرة مؤقتة محدودة لنسخ `Intl.Collator`. تحافظ على ترتيب الحروف بحسب اللغة بدلًا من [طيّها كما في البحث](#search-helpers). في Nuxt، استورد الدالتين المستقلتين صراحةً.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `compareText` | `(a: string, b: string, options?: CompareOptions) => number` | قيمة سالبة إذا سبق `a` القيمة `b`، وصفر إذا تساويا في الترتيب، وقيمة موجبة خلاف ذلك. الإشارة وحدها مضمونة، لا القيمتان `-1` و`1` بعينهما. |
| `sortByLocale` | `<T>(items: readonly T[], options?: CompareOptions & { key?: (item: T) => string }) => T[]` | تعيد مصفوفة جديدة دون تعديل المدخلات. وتحافظ العناصر ذات المفاتيح المتساوية على ترتيبها الأصلي. السلسلة النصية هي مفتاحها، وللكائنات مرّر دالة `key`. |

### CompareOptions

| الخيار | النوع | الافتراضي | الأثر |
| --- | --- | --- | --- |
| `locale` | `string \| string[]` | `'en'` للدالتين المستقلتين | وسم لغة وفق BCP-47 أو مصفوفة وسوم مرتّبة حسب الأولوية. يتبع التابعان في `useFormat().value` لغة النطاق الحالي افتراضيًا؛ مرّر وسمًا أو مصفوفة لتجاوزها في استدعاء واحد. |
| `numeric` | `boolean` | `true` | يقارن تتابعات الأرقام بقيمتها العددية، فتتساوى الأرقام الغربية (`0`–`9`) والعربية الهندية (`٠`–`٩`) والفارسية (`۰`–`۹`) إذا تساوت قيمتها. استخدم `false` للترتيب النصي بدلًا من العددي. |
| `ignoreDiacritics` | `boolean` | `true` | يحذف قبل المقارنة التشكيل العربي (`U+064B`–`U+0652`، `U+0670`) والتطويل (`U+0640`) فقط. استخدم `false` لتخطّي الحذف. في الحالتين، تتبع الألف المجرّدة وأشكال الهمزة والمدّة وعلامات النبر اللاتينية وحالة الحروف قواعد الفرز في اللغة المحدّدة. |
| `caseFirst` | `'upper' \| 'lower' \| 'false'` | `'false'` | يعطي الحروف الكبيرة أو الصغيرة الأولوية عند تساوي الحروف في ما عدا حالتها. لا تعطي `'false'` الأولوية لأيٍّ منهما، لكن حالة الحروف تظلّ مؤثّرة في المقارنة. |
| `direction` | `'asc' \| 'desc'` | `'asc'` | مقارنة تصاعدية أو تنازلية. تأتي السلسلة الفارغة فعليًا (`''`) أولًا دائمًا. ترمي المفاتيح `null` أو `undefined` خطأ `TypeError` في التطوير، وتأتي دائمًا في النهاية في الإنتاج حتى عند الفرز التنازلي. |

```ts
import { compareText, sortByLocale } from 'vue-rtl-kit'

compareText('مُحَمَّد', 'مـحمد', { locale: 'ar' }) // 0
compareText('احمد', 'أحمد', { locale: 'ar' }) !== 0 // true
compareText('طلب 2', 'طلب ۲', { locale: 'ar' }) // 0
sortByLocale(['طلب ٢', '', 'طلب ١٠'], { locale: ['ar-EG', 'ar', 'en'], direction: 'desc' })
// ['', 'طلب ١٠', 'طلب ٢']
```

راجع [دوال النص](/ar/guide/text-helpers#locale-aware-sorting) لأمثلة على مفاتيح الكائنات، و[useFormat](/ar/guide/use-format#locale-aware-sorting) لإعادة الفرز عند تغيير اللغة.

## الفهرس الهجائي {#alphabet-index}

أنشئ دليل جهات اتصال أو مسردًا بأقسام ثابتة للحروف العربية واللاتينية. تعمل الدوال المستقلة الثلاث دون Vue. في Nuxt، استورد الدوال الأربع صراحةً. راجع [دليل الفهرس الهجائي](/ar/guide/alphabet-index) للاطلاع على مثال كامل في Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `alphabetLetters` | `(order?: AlphabetOrder) => string[]` | تعيد الحروف العربية الثمانية والعشرين بالترتيب الهجائي افتراضيًا أو بالترتيب الأبجدي المشرقي، ثم الحروف من `A` إلى `Z`، ثم `#`، أيًّا كانت البيانات. |
| `getInitial` | `(text: string, options?: InitialOptions) => string` | تعيد حرف القسم بعد التطبيع. وتُصنّف النصوص الفارغة أو التي تبدأ برقم أو رمز أو حرف غير مدعوم تحت `#`. |
| `groupByInitial` | `<T>(items: readonly T[], options?: AlphabetIndexOptions<T>) => AlphabetSection<T>[]` | تعيد الأقسام غير الفارغة فقط دون تعديل المصفوفة الأصلية. وتطبّق [الفرز حسب اللغة](#locale-aware-sorting) على النصوص الأصلية داخل كل قسم، مع إبقاء العناصر ذات المفاتيح المتساوية بترتيبها الأصلي. مرّر السلاسل مباشرةً أو استخدم `key` لاختيار النص من كل كائن. |
| `useAlphabetIndex` | `<T>(items: MaybeRefOrGetter<readonly T[]>, options?: UseAlphabetIndexOptions<T>) => UseAlphabetIndexReturn<T>` | تقبل مصفوفةً أو مرجعًا أو دالة تعيد المصفوفة، وتقبل الخيارات في كائن يمكن أن يكون تفاعليًا. يسرد المرجع المحسوب `sections` الأقسام غير الفارغة، ويسرد `letters` جميع رموز التنقّل مع تفعيل `enabled` لكل قسم غير فارغ. |

تطبّع `getInitial` صور Unicode المفكّكة وأشكال التوافق، وتتجاهل التشكيل والتطويل والمسافات البيضاء في أول النص. وتُوحِّد `آ` و`أ` و`إ` و`ٱ` و`ٲ` و`ٳ` و`ٵ` و`ء` في `ا`، وتردّ `ؤ` إلى `و`، و`ئ` و`ى` إلى `ي`، و`ة` إلى `ه`. كما تردّ الحرف اللاتيني إلى ما يقابله من الحروف الكبيرة `A`–`Z` متى أمكن (`É` مثلًا تصبح `E`). ويُصنَّف النص الذي يبدأ برقم غربي أو عربي هندي أو فارسي تحت `#`.

الخيار `stripArticle` معطّل افتراضيًا حتى يُصنَّف الاسم كما كُتب. فعّله لتجاوز `ال` أو `ٱل` مرة واحدة في أول النص إذا تلاها حرف عربي، شمسيًا كان أم قمريًا. يتغيّر القسم وحده، لا النص المعروض ولا مفتاح الفرز. ولا تميّز الدالة أسماء الأعلام أو تستخرج الجذور. يحدّد `order` ترتيب الأقسام، ويحدّد `locale` (افتراضيًا `'en'`) ترتيب العناصر داخل كل قسم.

لا يحدث أي تمرير عند استدعاء `scrollTo(letter)` إلا إذا مرّرت دالة `sectionElement` ضمن الخيارات وأعادت الدالة العنصر المطلوب.

لا تُستدعى دالة البحث إلا في المتصفّح وعند طلب الانتقال، ويظهر العنصر في نطاق العرض وفق إعدادات التمرير الافتراضية للمتصفّح (`block: 'start'` و`inline: 'nearest'`). ولا تُقرأ عناصر DOM أثناء الإعداد أو عند العرض على الخادم.

```ts
export type AlphabetOrder = 'hijai' | 'abjadi'

export interface InitialOptions {
  stripArticle?: boolean
}

export interface AlphabetIndexOptions<T> extends InitialOptions {
  key?: (item: T) => string
  locale?: string | string[]
  order?: AlphabetOrder
}

export interface AlphabetSection<T> {
  letter: string
  items: T[]
}

export interface UseAlphabetIndexOptions<T> extends AlphabetIndexOptions<T> {
  sectionElement?: (letter: string) => Element | null | undefined
}

export interface AlphabetJumpLetter {
  letter: string
  enabled: boolean
}

export interface UseAlphabetIndexReturn<T> {
  sections: ComputedRef<AlphabetSection<T>[]>
  letters: ComputedRef<AlphabetJumpLetter[]>
  scrollTo: (letter: string) => void
}
```

## علامات القوائم العربية {#list-markers}

رقّم بنود المستندات العربية بالأعداد الأبجدية أو الحروف الهجائية. الدوال `toAbjad` و`fromAbjad` و`listMarker` و`counterStyleCss` مستقلة عن Vue ولا تحتاج إلى DOM ولا إلى الشبكة، و`vArabicList` هو توجيه Vue. استوردها جميعًا صراحةً، بما في ذلك في Nuxt. راجع [علامات القوائم العربية](/ar/guide/list-markers) لمثال كامل وسلوك المتصفح في كل وضع.

| العنصر المُصدَّر | التوقيع | الوصف |
| --- | --- | --- |
| `toAbjad` | `(value: number, options?: ToAbjadOptions) => string` | يكتب عددًا صحيحًا من 1 إلى 1999 بالقيم الأبجدية المعيارية، من الأكبر قيمةً إلى الأصغر، فلا يكرّر أي حرف. يطرح خطأ `RangeError` لأي قيمة أخرى. |
| `fromAbjad` | `(text: string) => number \| null` | يقرأ عددًا كتبته `toAbjad`. يتجاهل المسافات والتشكيل والتطويل والفواصل `.` و`,` و`،` و`٬` و`·`، ويقبل صور الألف `أ` و`إ` و`آ` و`ٱ` والياء `ى`. يعيد `null` للنص الفارغ، وللمحارف الأخرى، وللحروف المكرّرة أو الخارجة عن الترتيب، وللقيم الأعلى من 1999. |
| `listMarker` | `(value: number, style: ListMarkerStyle, suffix?: ListMarkerSuffix) => string` | نص علامة واحدة متبوعًا بعلامات الترقيم، محاطًا بعزل من اليمين إلى اليسار (`U+2067` … `U+2069`) ليظهر بشكل صحيح في RTL. |
| `counterStyleCss` | `(name: string, style: ListMarkerStyle, suffix?: ListMarkerSuffix) => string` | قاعدة CSS من نوع `@counter-style` لعنصر `<ol>` عادي. يطرح خطأ `RangeError` لاسم ليس معرّف CSS صالحًا. |
| `ABJAD_MIN` | `1` | أصغر قيمة يكتبها العدد الأبجدي. |
| `ABJAD_MAX` | `1999` | أكبر قيمة يكتبها العدد الأبجدي. |
| `vArabicList` | `ObjectDirective<HTMLElement, ArabicListDirectiveValue>` | التوجيه `v-arabic-list` على عنصر `<ol>`: يحتفظ بالعلامات الأصلية عبر قاعدة `@counter-style` حيث يدعمها المتصفح، ويرسم علاماته بنفسه حيث لا يدعمها. يُسجَّل عامًا باسم `arabic-list` عبر `createRtl()`. |
| `arabicListDirective` | `typeof vArabicList` | اسم بديل لـ `vArabicList`. |

القيم هي: `ا` 1، `ب` 2، `ج` 3، `د` 4، `ه` 5، `و` 6، `ز` 7، `ح` 8، `ط` 9، `ي` 10، ثم `ك` 20، `ل` 30، `م` 40، `ن` 50، `س` 60، `ع` 70، `ف` 80، `ص` 90، ثم من `ق` 100 إلى `غ` 1000 بالترتيب `ابجدهوزحطيكلمنسعفصقرشتثخذضظغ`.

```ts
import { counterStyleCss, fromAbjad, listMarker, toAbjad } from 'vue-rtl-kit'

toAbjad(1) // 'ا'
toAbjad(111) // 'قيا'
toAbjad(1446) // 'غتمو'
toAbjad(1999) // 'غظصط'
toAbjad(1446, { separator: ' ' }) // 'غ ت م و'
fromAbjad('سو') // 66
fromAbjad('غ. ت. م. و') // 1446
fromAbjad('اب') // null
fromAbjad('') // null
listMarker(1, 'abjad') // '\u2067ا-\u2069'
listMarker(3, 'hijai', ')') // '\u2067ت)\u2069'
listMarker(29, 'hijai') // '\u2067اا-\u2069'
listMarker(5, 'arabic-indic') // '\u2067٥-\u2069'
listMarker(5, 'latin', 'none') // '\u20675\u2069'
listMarker(2000, 'abjad') // '\u2067٢٠٠٠-\u2069'
counterStyleCss('contract-clauses', 'abjad') // '@counter-style contract-clauses {\n  system: additive; ...'
```

| `style` | 1 | 28 | 29 | 111 | خارج نطاقه |
| --- | --- | --- | --- | --- | --- |
| `'abjad'` | `ا` | `كح` | `كط` | `قيا` | القيم الأقل من 1 أو الأعلى من 1999 تُكتب بالأرقام العربية الهندية. |
| `'hijai'` | `ا` | `ي` | `اا` | `تو` | حروف `alphabetLetters('hijai')`؛ بعد الحرف الثامن والعشرين يتابع بحرفين (`اا` و`اب`) كما في أعمدة جداول البيانات. القيم الأقل من 1 تُكتب بالأرقام العربية الهندية. |
| `'arabic-indic'` | `١` | `٢٨` | `٢٩` | `١١١` | تحتفظ القيم السالبة بإشارة سالبة قبلها. |
| `'latin'` | `1` | `28` | `29` | `111` | تحتفظ القيم السالبة بإشارة سالبة قبلها. |

`suffix` هو ترقيم يلي العلامة: `'-'` افتراضيًا، أو `')'` أو `'.'` أو `'none'`. تطرح `listMarker` خطأ `RangeError` لقيمة ليست عددًا صحيحًا، ولنمط أو لاحقة خارج هذه القوائم. النص المعاد بترتيب منطقي، العدد أولًا ثم الترقيم بعده، داخل العزل. لذلك يقع العدد في القائمة العربية على اليمين بجوار النص، ويقع ترقيمه على يساره؛ ويمنع العزلُ أيضًا علامةً رقمية من الالتصاق بأرقام في أول البند، كما في `2024 تقرير`. ويظل نص العلامة نفسه يُقرأ من اليمين إلى اليسار، حتى لو كانت القائمة من اليسار إلى اليمين ووضع المتصفح العلامة على اليسار. محارف العزل `U+2067` و`U+2069` جزء من النص: قارن العلامات بنتائج أخرى لـ`listMarker`، أو احذفها قبل مقارنة بنص عادي.

تبني `counterStyleCss` القاعدة التي يحتاجها المتصفح ليرسم العلامات نفسها بنفسه:

```ts
import { counterStyleCss } from 'vue-rtl-kit'

const style = document.createElement('style')
style.textContent = counterStyleCss('contract-clauses', 'abjad')
document.head.appendChild(style)
// <ol dir="rtl" style="list-style-type: contract-clauses">
```

- يستخدم `'abjad'` النظام `system: additive` برمز واحد لكل قيمة مع `range: 1 1999`؛ وتستخدم القيم الأخرى الخاصية `fallback: arabic-indic`.
- يستخدم `'hijai'` النظام `system: alphabetic` بالحروف الثمانية والعشرين لـ `alphabetLetters('hijai')`، وهو يتابع بحرفين بعد الحرف الثامن والعشرين.
- يوسّع كل من `'arabic-indic'` و`'latin'` نمطي المتصفح الجاهزين `arabic-indic` و`decimal`؛ وتسبق قاعدة الأرقام العربية الهندية ترقيمَها بعلامة من اليمين إلى اليسار (`\00200F`) ليبقى الترقيم في جهته أيًّا كان نص البند.

تنتهي اللاحقة دائمًا بمسافة، كما في أنماط المتصفح نفسه. يجب أن يكون الاسم معرّف CSS صالحًا: حروفًا وأرقامًا و`-` و`_`، ولا يبدأ برقم، وليس أحد الأسماء `none` أو `inherit` أو `initial` أو `unset` أو `revert`.

يقبل `vArabicList` اسم نمط، أو الخيارات `{ style, suffix }`، أو لا شيء بمعنى `abjad` مع شرطة. لا يفعل شيئًا على العناصر التي ليست `<ol>`. يحترم الخاصية `start`، ومع `reversed` دون `start` يعدّ تنازليًا من عدد البنود.

```vue
<script setup>
import { vArabicList } from 'vue-rtl-kit'

const clauses = ['البند الأول', 'البند الثاني', 'البند الثالث']
</script>

<template>
  <ol v-arabic-list dir="rtl">
    <li v-for="clause in clauses" :key="clause">{{ clause }}</li>
  </ol>

  <ol v-arabic-list="{ style: 'hijai', suffix: ')' }" dir="rtl" reversed :start="clauses.length">
    <li v-for="clause in clauses" :key="clause">{{ clause }}</li>
  </ol>
</template>
```

- **مع `@counter-style`** (Chrome 91 وFirefox 33 وSafari 17) يضيف التوجيه عنصر `<style data-vue-rtl-kit-list-markers>` واحدًا لكل مستند، ويكتب اسم قاعدته في `list-style-type` ويحتفظ بالعلامات الأصلية. ويضبط `padding-inline-start: 2.5em` إذا لم تكن للقائمة حشوة من جهة بداية السطر، لأن العلامات الأصلية تُرسم في تلك الحشوة، وتهيئة مثل `ol { padding: 0 }` تدفعها خارج القائمة.
- **دون `@counter-style`** يضبط التوجيه `list-style-type: none`، ويكتب نص `listMarker` في خاصية `data-arabic-list-marker` على كل `<li>`، ويعرضه بقاعدة `::before` في ورقة أنماطه. يبقى محتوى البند دون تغيير، فلا يشمل `textContent` والنسخ واللصق والبحث في الصفحة العلامة. يحصل البند على حشوة `2.5em` من جهة بداية السطر وإزاحة سطر سالبة مقابلة، فتتدلّى العلامة من جهة بداية السطر، أي على اليمين في RTL. ويُعاد وسم البنود التي يضيفها Vue أو يعيد ترتيبها عند التحديث.
- **عند إزالة القائمة** يعيد التوجيه `list-style-type` وحشوة القائمة وحشوة وإزاحة كل بند إلى ما كانت عليه، ويزيل خصائص العلامات. تبقى ورقة الأنماط المشتركة بين قوائم المستند.
- **على الخادم (SSR)** يضبط `list-style-type` فقط. أضف `counterStyleCss('vue-rtl-kit-abjad', 'abjad')` إلى أنماطك العامة لتظهر العلامات الأبجدية في HTML الخادم؛ ومن دون القاعدة تعرض القائمة أرقامها الافتراضية إلى أن يُنفَّذ التوجيه بعد الترطيب (hydration).

أسماء القواعد هي `vue-rtl-kit-<style>` لللاحقة الشرطة، و`vue-rtl-kit-<style>-paren` و`vue-rtl-kit-<style>-period` و`vue-rtl-kit-<style>-none` لللواحق الأخرى. اترك هذه الأسماء للتوجيه.

```ts
export type ListMarkerStyle = 'abjad' | 'hijai' | 'arabic-indic' | 'latin'

export type ListMarkerSuffix = '-' | ')' | '.' | 'none'

export interface ToAbjadOptions {
  /** Text placed between the letters, such as a space. Default: ''. */
  separator?: string
}

export interface ListMarkerOptions {
  /** Numbering style. Default: 'abjad'. */
  style?: ListMarkerStyle
  /** Punctuation after the marker. Default: '-'. */
  suffix?: ListMarkerSuffix
}

/** A style name, { style, suffix } options, or nothing for abjad with a hyphen. */
export type ArabicListDirectiveValue = ListMarkerStyle | ListMarkerOptions | undefined
```

## ضبط العناوين بالكشيدة {#kashida}

تعمل الدوال الثلاث الأولى على السلاسل النصية فقط، ولا تحتاج إلى Vue أو DOM. استخدم الدالة التركيبية لعنوان نصي من سطر واحد يتغيّر عرضه. يتضمن [دليل الكشيدة](/ar/guide/kashida) مثالًا في Vue وعناوين عربية قبل التطويل وبعده.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `kashidaPoints` | `(word: string) => number[]` | مواضع الإدراج بوحدات UTF-16 في الكلمة **بعد حذف التطويل**. الأولوية للوصلات بعد `س` أو `ش`، ثم `ص` أو `ض`، ثم البقية؛ وعند التعادل يُتّبع ترتيب النص. |
| `stretchWord` | `(word: string, count: number) => string` | تستبدل التطويل السابق (`ـ`، U+0640) بالعدد `count` موزّعًا دوريًا حسب قائمة الأولويات. إذا لم توجد وصلة صالحة تعيد الكلمة الأصلية. |
| `justifyLine` | `(text: string, targetUnits: number, measure: (line: string) => number) => { text: string, added: number }` | تقيس كل سطر مرشّح كاملًا، وتوزّع ثلاثة محارف تطويل على الأكثر لكل كلمة، بالتناوب وفق ترتيب الكلمات مع إبقاء المسافات كما هي. تتوقف **قبل** تجاوز العرض المستهدف. |
| `useKashidaJustify` | `(elRef, textRef, options?: KashidaJustifyOptions)` | تعيد مرجعًا نصّيًا للقراءة فقط. تعرض النص الأصلي عند SSR؛ وبعد تركيب العنصر تقيس النص على `canvas` منفصل وتحدّث `textContent` عند تغيّر عرض المحتوى أو النص الأصلي. |

يُشترط أن يكون الحرفان متجاورين ومتصلين ومن حروف الهجاء العربية المدعومة. يمكن أن يكون الحرف المتصل بما قبله فقط ثاني الحرفين، لا أولهما. لا تُمدّ اللام ألف بفروعها، ولا يُدرج التطويل بملاصقة علامات التشكيل.

تحسب `justifyLine` قيمة `added` قياسًا إلى النص المنزوع التطويل. إذا وُجدت وصلة صالحة ولم يحتج السطر النظيف إلى مدّ، عاد ذلك السطر مع `0`. أمّا إذا غابت الوصلات الصالحة أو رمت دالة القياس خطأً أو لم يزد العرض بعد الإضافة، فيعود النص الأصلي بلا تعديل مع `0`.

يتضمن النوع `KashidaJustifyOptions` خيارًا واحدًا: `targetUnits?: number`، وهو حدّ أقصى بالبكسل لعرض صندوق المحتوى المقاس. احذفه لاستخدام عرض المحتوى دون حدّ إضافي.

## اختصار النص {#truncate-text}

اختصار نصي نقي دون أي استيراد من Vue يعدّ ويقصّ بعناقيد المحارف عبر `Intl.Segmenter`، فلا يفصل القصّ حرفًا أساسيًا عن تشكيله أو نقاط التشكيل العبرية، ولا متتالية ZWJ في رمز تعبيري، ولا علمًا. تُحسب علامة الحذف ضمن `maxLength`؛ وتُزال المسافات البيضاء والتطويل (`U+0640`) من النهاية قبلها. راجع [اختصار النص](/ar/guide/truncate-text) للاطلاع على الدليل الكامل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `truncateText` | `(text: string, maxLength: number, options?: TruncateOptions) => string` | اختصار `text` إلى `maxLength` عنقود محارف على الأكثر، بما فيها علامة الحذف. النص الذي يسع الحد يُعاد كما هو. يقصّ `unit: 'word'` عند آخر حدّ كلمة يسع الحد مع العودة إلى العناقيد عند الحاجة؛ ويغلف `isolate: true` كل النتائج — النص الذي يسع الحد والنص المقطوع ونتيجة علامة الحذف وحدها — بـ `FSI ... PDI`. ويعود وسم `locale` غير الصالح إلى اللغة الافتراضية لبيئة التشغيل. وعند غياب `Intl.Segmenter` يعود إلى نقاط الترميز (دون فصل أزواج الوكلاء)، مع قصّ وضع الكلمات عند آخر حدّ مسافة بيضاء يسع الحد. ترمي `maxLength` الأقل من 1 أو غير الصحيحة `TypeError` في التطوير وتعيد علامة الحذف في الإنتاج (معزولة عند الطلب). |

```ts
import { truncateText } from 'vue-rtl-kit'

truncateText('مُحَمَّدٌ عَبْدُ اللَّهِ', 5) // 'مُحَمَّدٌ…'
truncateText('مرحبا بالعالم يا أصدقاء', 14, { unit: 'word' }) // 'مرحبا بالعالم…'
truncateText('الإصدار v1.2.3 متاح الآن', 12, { unit: 'word', isolate: true }) // '\u2068الإصدار\u2026\u2069'
truncateText('👨‍👩‍👧‍👦🇪🇬🎉🎉', 3) // '👨‍👩‍👧‍👦🇪🇬…'
```

## وقت القراءة {#reading-time}

عدّ الكلمات وتقدير وقت القراءة حسب نظام الكتابة للنصوص العربية والفارسية والأردية والعبرية واللاتينية. الدوال المستقلة لا تستورد Vue ولا تلمس DOM ولا تستخدم الشبكة. راجع [دليل وقت القراءة](/ar/guide/reading-time) لقواعد العدّ ومصادر السرعات وتجريد HTML وأمثلة Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `countWords` | `(text: string \| null \| undefined, options?: CountWordsOptions) => number` | عدّ الكلمات العربية والفارسية والأردية والعبرية واللاتينية. لا يقسّم التشكيل ولا النقاط العبرية ولا التطويل (`ـ`) ولا مانع الوصل الفارسي/الأردي (`U+200C`) الكلمات ولا يضيف إليها؛ وتفصل الفاصلة العربية (`،`) والفاصلة المنقوطة (`؛`) وعلامة الاستفهام (`؟`) والنقطة الأردية (`۔`) الكلمات؛ وتُحسب الأرقام الغربية والعربية الهندية (`٠–٩`) والفارسية (`۰–۹`) والروابط وعناوين البريد الإلكتروني كلمةً واحدة لكل منها؛ وتُتجاهل الرموز التعبيرية. |
| `readingTime` | `(textOrHtml: string \| null \| undefined, options?: ReadingTimeOptions) => ReadingTimeResult` | تعيد `{ words, minutes, seconds, text }`. توزّن كل خط بسرعته الافتراضية للقراءة الصامتة (`DEFAULT_WORDS_PER_MINUTE`: `arab: 180` و`hebr: 195` و`latn: 238` كلمة/دقيقة) ما لم يُمرَّر `wordsPerMinute`. ومع `html: true` تجرّد وسوم HTML والتعليقات وكتل `<script>` و`<style>` و`<code>` و`<pre>` بأمان دون DOM وتفك ترميز الكيانات بعد إزالة الوسوم. |
| `formatReadingTime` | `(minutes: number, locale?: string) => string` | تنسّق الدقائق الصحيحة بالعربية (فئات الجمع الست وفق CLDR عبر `pickForm`) أو بالإنجليزية (`'< 1 min read'` و`'1 min read'` و`'5 min read'`)، مع مراعاة نظام الأرقام للغات الإقليمية مثل `ar-EG`. |
| `DEFAULT_WORDS_PER_MINUTE` | `Readonly<Record<ReadingTimeScript, number>>` | سرعات القراءة الصامتة الافتراضية حسب الخط: `{ arab: 180, hebr: 195, latn: 238 }`. |
| `useReadingTime` | `(source: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<ReadingTimeOptions \| undefined>) => UseReadingTimeReturn` | تعيد المراجع المحسوبة للقراءة فقط `{ result, words, minutes, seconds, text }`. ترث لغة أقرب نطاق `createRtl()` أو `<RtlProvider>` ونظام أرقامه عند غياب `options.locale`. آمنة مع SSR ولا تُستورد تلقائيًا في Nuxt. |

```ts
type ReadingTimeScript = 'arab' | 'hebr' | 'latn'

interface CountWordsOptions {
  locale?: string
}

interface ReadingTimeOptions {
  wordsPerMinute?: number
  locale?: string
  html?: boolean
}

interface ReadingTimeResult {
  words: number
  minutes: number
  seconds: number
  text: string
}

interface UseReadingTimeReturn {
  result: ComputedRef<ReadingTimeResult>
  words: ComputedRef<number>
  minutes: ComputedRef<number>
  seconds: ComputedRef<number>
  text: ComputedRef<string>
}
```

## الكلمات المفتاحية {#keywords}

التقسيم إلى كلمات وقوائم كلمات التوقّف والتجذير الخفيف واستخراج الكلمات المفتاحية للمحتوى العربي (والمحتوى المختلط عربي/لاتيني). الدوال المستقلة لا تستورد Vue ولا تلمس DOM ولا تستخدم الشبكة؛ وهي لا تستورد سوى `foldSearchText` و`stripBidiControls`. هذا مجذّر خفيف ومرّتِب تكرارات، وليس محلّلًا صرفيًا. راجع [دليل الكلمات المفتاحية](/ar/guide/keywords) لقواعد التقسيم وجدول اللواصق والتسجيل والثنائيات وأمثلة Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `tokenizeArabic` | `(text: string \| null \| undefined, options?: TokenizeArabicOptions) => ArabicToken[]` | تعيد رموز كلمات `{ text, folded, start, end }` حيث `start` / `end` إزاحات UTF-16 داخل المدخل **الأصلي**. تستخدم `Intl.Segmenter` بدقة الكلمات مع بديل تعبير نمطي لمقاطع الخط؛ وتزيل محارف التحكم ثنائية الاتجاه والتطويل (`U+0640`) من `text` مع إبقاء الحركات؛ و`folded` هو `foldSearchText(text)`. وتفصل الفاصلة العربية (`،`) والفاصلة المنقوطة (`؛`) وعلامة الاستفهام (`؟`) الكلمات حتى دون مسافات. تحذف الرموز المكوّنة من أرقام فقط إلا مع `keepNumbers`، والكلمات اللاتينية إلا مع `includeLatin`، والرموز الأقصر من `minLength` من محارف الطيّ. تعيد `[]` للمدخل الفارغ أو غير النصي ولا ترمي خطأ أبدًا. |
| `lightStem` | `(word: string \| null \| undefined, options?: LightStemOptions) => string` | جذر خفيف على الشكل المطويّ: يزيل بادئة واحدة على الأكثر (`ال`، `وال`، `بال`، `كال`، `فال`، `لل`، `و`) ولاحقتين على الأكثر (`ه`، `هم`، `هن`، `كم`، `نا`، `ي`، `ان`، `ين`، `ون`، `ات`، التاء المربوطة، `ية`) من جدول مجمّد واحد مكتوب بنقاط الترميز، ولا يترك أبدًا أقل من ثلاثة أحرف. تُعاد الكلمات اللاتينية بأحرف صغيرة؛ و`level: 'none'` يطوي فقط. إجراء تقريبي وليس مستخرجًا للجذور. |
| `stopwordsFor` | `(locale: string) => ReadonlySet<string>` | مجموعة كلمات توقّف مجمّدة وغير قابلة للتغيير (`add` / `delete` / `clear` ترمي خطأ). و`'ar'` وأي وسم `ar-*` تعيد ما لا يقل عن 120 مدخلًا مطويًا من الأدوات والضمائر وحروف الجر والروابط وأدوات الاستفهام؛ و`'en'` قائمة إنجليزية مطوية؛ وأي لغة أخرى مجموعة فارغة. المجموعات مخبّأة، لذا `stopwordsFor('ar-EG') === stopwordsFor('ar')`. |
| `extractKeywords` | `(text: string \| null \| undefined, options?: ExtractKeywordsOptions) => Keyword[]` | كلمات مفتاحية مرتّبة `{ term, stem, count, score, positions }`. تزيل كلمات التوقّف وتجمّع البواقي حسب الجذر الخفيف (فيتقاسم `المعلم` و`المعلمون` و`المعلمين` مدخلًا واحدًا) وتعيد أكثر شكل ظاهر تكرارًا في `term`. و`score = count * (1 + 1 / (1 + firstTokenIndex))` مقربًا إلى أربع خانات عشرية؛ وتُرتّب النتائج حسب score تنازليًا ثم أول ظهور ثم مقارنة واعية للغة بين المصطلحات. و`ngrams: 2` تستخرج فقط ثنائيات رموز متجاورة غير كلمات توقّف داخل الجملة نفسها. تعيد `[]` للمدخل الفارغ أو المكوّن من كلمات توقّف فقط. |
| `useKeywords` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<ExtractKeywordsOptions \| undefined>) => UseKeywordsReturn` | تعيد المراجع المحسوبة للقراءة فقط `{ tokens, keywords }` التي تتبع المصدر والخيارات (قيمة أو ref أو getter). لا تحمل سوى مراجع computed، لذا فهي آمنة مع SSR. لا تُستورد تلقائيًا في Nuxt. |

```ts
interface ArabicToken {
  text: string
  folded: string
  start: number
  end: number
}

interface TokenizeArabicOptions {
  keepNumbers?: boolean   // default false
  minLength?: number      // default 2 (folded characters)
  includeLatin?: boolean  // default true
}

type StemLevel = 'none' | 'light'

interface LightStemOptions {
  level?: StemLevel       // default 'light'
}

interface Keyword {
  term: string
  stem: string
  count: number
  score: number
  positions: number[]
}

interface ExtractKeywordsOptions {
  limit?: number              // default 10
  minCount?: number           // default 1
  locale?: string             // default 'ar'
  stopwords?: Iterable<string>
  ngrams?: 1 | 2              // default 1
}

interface UseKeywordsReturn {
  tokens: ComputedRef<ArabicToken[]>
  keywords: ComputedRef<Keyword[]>
}
```

```ts
import { extractKeywords, lightStem, stopwordsFor, tokenizeArabic } from 'vue-rtl-kit'

tokenizeArabic('الْكِتَابُ، كِتَابٌ').length // 2
lightStem('وَالْمُعَلِّمُونَ') // 'معلم'
lightStem('الْمُعَلِّمِينَ') // 'معلم'
lightStem('Hello') // 'hello'
stopwordsFor('ar').has('في') // true
extractKeywords('الكتاب كتاب الكتاب', { limit: 1 })[0].term // 'الكتاب'
extractKeywords('الكتاب الجميل كتاب جميل', { ngrams: 2 })[0].stem // 'كتاب جميل'
```

## المطابقة التقريبية {#fuzzy}

مطابقة متسامحة مع الأخطاء الإملائية لصناديق البحث العربية (والمختلطة عربي/لاتيني) وعمليات البحث عن الأسماء وتلميحات «هل تقصد». الدوال المستقلة لا تستورد Vue ولا تلمس DOM ولا تستخدم الشبكة، ولا تستورد شيئًا من بقية المكتبة؛ وقواعد الطيّ في `foldSearchText` منسوخة داخل `src/fuzzy.ts`. هذا تسامح مع الأخطاء على مستوى المحارف، وليس تجذيرًا ولا استخراج جذور ولا مطابقة صوتية. راجع [المطابقة التقريبية](/ar/guide/fuzzy) لجدول التكاليف ومعادلة التسجيل وأمثلة Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `arabicDistance` | `(a: string \| null \| undefined, b: string \| null \| undefined, options?: ArabicDistanceOptions \| null) => number` | مسافة Damerau-Levenshtein موزونة على نقاط الترميز بعد `NFKC` وتوحيد حالة الحروف اللاتينية. الاستبدال داخل مجموعة متشابهة (أشكال الألف `آ` `أ` `إ` `ا`، و`ي` مقابل `ى`، و`ة` مقابل `ه`) يكلّف `0.2`؛ وإدراج حركة أو تطويل أو حذفهما أو استبدالهما يكلّف `0`؛ وتبديل نقطتين متجاورتين يكلّف `1`؛ وأي شيء آخر يكلّف `1`. يوقف `maxDistance` الحساب مبكرًا ويعيد `Infinity` فوق الحد، وتتيح `costs` تعديل أي تكلفة. يُقرأ المدخل غير النصي سلسلة فارغة؛ لا ترمي استثناءً أبدًا. |
| `fuzzyScore` | `(query: string \| null \| undefined, text: string \| null \| undefined) => number` | قيمة صلة بين `0` و`1`. تطوي الطرفين، وتأخذ المسافة مقابل أفضل مرشّح (النص كله أو أي كلمة مفردة)، وتطبّعها على الطرف الأطول، وتضربها في مقدار تغطية الاستعلام للنص، ثم تضيف مكافأة بداية `0.15` ومكافأة بداية كلمة `0.10` قبل الحصر. تعيد `0` للاستعلام أو النص الفارغ؛ لا ترمي استثناءً أبدًا. |
| `fuzzyMatch` | `<T>(query: string \| null \| undefined, items: readonly T[] \| null \| undefined, options?: FuzzyMatchOptions<T> \| null) => FuzzyMatchResult<T>[]` | ترتّب العناصر مقابل استعلام: `[{ item, score, index, ranges }]` مرتّبة حسب الدرجة تنازليًا ثم حسب الترتيب الأصلي، مع نطاقات تمييز بإزاحات UTF-16 داخل النص الأصلي لكل عنصر. تقرأ `getText` النص القابل للبحث (الافتراضي: العنصر نفسه، ثم `text` أو `name` أو `label`)، و`threshold` افتراضيًا `0.6` و`limit` `10` و`minLength` `2`. تُقتطع الاستعلامات الأطول من 64 محرفًا، وتُتخطى العناصر `null`، ويعيد الاستعلام الفارغ أو القصير `[]`؛ لا ترمي استثناءً أبدًا. |
| `suggestClosest` | `(word: string \| null \| undefined, dictionary: Iterable<string> \| null \| undefined, options?: SuggestClosestOptions \| null) => string \| null` | أقرب مدخل في القاموس ضمن `maxDistance` (الافتراضي `2`) بعد طيّ الطرفين، أو `null`. عند التعادل يُحتفظ بأول مرشّح بترتيب القاموس؛ لا ترمي استثناءً أبدًا. |
| `useFuzzyMatch` | `<T>(items: MaybeRefOrGetter<readonly T[] \| null \| undefined>, query: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<FuzzyMatchOptions<T> \| null \| undefined>) => ComputedRef<FuzzyMatchResult<T>[]>` | تعيد ترتيبًا محسوبًا للقراءة فقط يتبع العناصر والاستعلام والخيارات (قيمة أو ref أو getter). لا تحمل سوى مرجع computed، لذا فهي آمنة مع SSR. لا تُستورد تلقائيًا في Nuxt. |

```ts
interface ArabicDistanceCosts {
  insert?: number      // default 1
  delete?: number      // default 1
  substitute?: number  // default 1
  swap?: number        // default 1
  confusable?: number  // default 0.2
  ignorable?: number   // default 0
}

interface ArabicDistanceOptions {
  maxDistance?: number
  costs?: ArabicDistanceCosts
}

interface FuzzyRange {
  start: number
  end: number
}

interface FuzzyMatchResult<T> {
  item: T
  score: number
  index: number
  ranges: FuzzyRange[]
}

interface FuzzyMatchOptions<T> {
  getText?: (item: T, index: number) => string | null | undefined
  threshold?: number   // default 0.6
  limit?: number       // default 10
  minLength?: number   // default 2
}

interface SuggestClosestOptions {
  maxDistance?: number // default 2
}
```

```ts
import { arabicDistance, fuzzyMatch, fuzzyScore, suggestClosest } from 'vue-rtl-kit'

arabicDistance('محمد', 'محمود') // 1
arabicDistance('احمد', 'أحمد') // 0.2
fuzzyScore('محمد', 'مُحَمَّدٌ') // 1
fuzzyMatch('محمد', ['مرحبا مُحَمَّدٌ!'])[0].ranges // [{ start: 6, end: 15 }]
suggestClosest('محمود', ['خالد', 'محمد']) // 'محمد'
```

## الأسماء اللطيفة {#slugify}

أسماء لطيفة للروابط تحتفظ بالحروف العربية. `slugify` دالة نقية دون أي استيراد من Vue: تطبّق تطبيع NFKC، وتحذف التشكيل (ومنه أشكال العرض الخاصة به مثل `U+FC5E`) والتطويل (`U+0640`) ومحارف التحكم في الاتجاه والمحارف عديمة العرض (أما ZWNJ وZWJ فيفصلان بين الكلمات)، وتوحّد `آ` و`أ` و`إ` و`ٱ` في `ا` و`ى` في `ي`، وتُبقي `ة`، وتحوّل المسافات البيضاء وعلامات الترقيم العربية واللاتينية والرموز التعبيرية وحروف الكتابات الأخرى إلى فاصل واحد. لا تحتوي النتيجة إلا على الحروف والأرقام المسموح بها والفاصل بعد تنقيته، و`slugify(slugify(x))` تساوي `slugify(x)`. راجع [الأسماء اللطيفة للعناوين العربية](/ar/guide/slugify) للاطلاع على كل قاعدة وعلى جداول `ascii`.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `slugify` | `(text: string, options?: SlugOptions) => string` | بناء اسم لطيف من عنوان. الوضع `mode: 'unicode'` (الافتراضي) يُبقي حروف الكتابتين العربية واللاتينية والأرقام؛ والوضع `mode: 'ascii'` يكتب حروف الكتابة العربية (ومنها الحروف الفارسية والأردية) بجداول موثّقة خاصة بالمكتبة لا تتبع أي معيار منشور لكتابة العربية بالحروف اللاتينية، ويحذف علامات الحروف اللاتينية، ويكتب الحروف اللاتينية التي لا حرف مجرّدًا تحتها بحروفها (`ß` تعطي `ss`، و`æ` تعطي `ae`، و`ø` تعطي `o`، و`þ` تعطي `th`). يقصّ `maxLength` (الافتراضي `80` بوحدات ترميز UTF-16) عند فاصل، ولا يقصّ أبدًا داخل زوج وكلاء. تعيد `fallback` (الافتراضي `''`) إذا كانت النتيجة فارغة أو لم يكن `text` سلسلة نصية. لا ترمي استثناءً أبدًا. |
| `useSlug` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<SlugOptions \| undefined>) => UseSlugReturn` | يتابع `slug` القيمة `slugify(source, options)` إلى أن تُستدعى `setManual(value)`، فيصير `slugify(value, options)` ولا يقرأ المصدر بعدها؛ وتعيد `reset()` المتابعة؛ ويبيّن `isManual` أي الحالتين قائمة. لا تحمل إلا مراجع تفاعلية، فهي آمنة مع SSR. ولا تُستورد تلقائيًا في Nuxt. |

```ts
import { ref } from 'vue'
import { slugify, useSlug } from 'vue-rtl-kit'

slugify('مَرْحَبًا بِالْعَالَم') // 'مرحبا-بالعالم'
slugify('إصدار Vue 3.5 الجديد') // 'اصدار-vue-3-5-الجديد'
slugify('أخبار ٢٠٢٤', { digits: 'native' }) // 'اخبار-٢٠٢٤'
slugify('القاهرة الجديدة', { mode: 'ascii' }) // 'alqahra-aljdyda'
slugify('مرحبا بالعالم يا أصدقاء', { maxLength: 13 }) // 'مرحبا-بالعالم'
slugify('؟؟؟', { fallback: 'untitled' }) // 'untitled'

const title = ref('مرحبا بالعالم')
const { slug, setManual, reset, isManual } = useSlug(title)
slug.value // 'مرحبا-بالعالم'
setManual('ما الجديد في Vue')
slug.value // 'ما-الجديد-في-vue'
isManual.value // true
reset()
slug.value // 'مرحبا-بالعالم'
```

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `mode` | `'unicode'` | `'unicode'` أو `'ascii'`. |
| `separator` | `'-'` | السلسلة التي توضع بين الكلمات. تُنقّى: لا يبقى منها إلا `-` و`.` و`_` و`~` (علامات الترقيم التي يعدّها RFC 3986 غير محجوزة). والفاصل الذي يخلو منها تبقى حروفه وأرقامه التي تعيدها `slugify` دون تغيير بالخيارات نفسها، فيبقى `é` في `mode: 'unicode'` ويُحذف في `mode: 'ascii'`. ويُحذف كل ما عدا ذلك (المسافة و`%` و`/` وفاصل الأسطر والرمز التعبيري)، وإذا لم يبقَ شيء صار الفاصل `-`. والسلسلة الفارغة تصل الكلمات مباشرة. راجع [الفاصل وحالة الأحرف](/ar/guide/slugify#separator-and-case). |
| `maxLength` | `80` | أطول نتيجة بوحدات ترميز UTF-16؛ و`Infinity` تلغي الحد، والقيمة غير الصالحة تعود إلى `80`. |
| `lowercase` | `true` | تحويل الحروف إلى حالتها الصغيرة. |
| `digits` | `'latin'` | `'latin'` يكتب `0`–`9`؛ و`'native'` يُبقي الأرقام العربية الهندية والفارسية كما أُدخلت. والوضع `mode: 'ascii'` يكتب `0`–`9` دائمًا. |
| `fallback` | `''` | تُعاد كما هي إذا كانت النتيجة فارغة أو لم يكن `text` سلسلة نصية. |

## تخطيط لوحة المفاتيح {#layout}

الكشف عن النص المكتوب بتخطيط لوحة مفاتيح خاطئ وإصلاحه: كان القارئ يقصد `كتاب` بينما كان نظام التشغيل يعمل على التخطيط الأمريكي، فاستلم الحقل `;jhf` بدلًا منها. كل من `convertLayout` و`guessLayoutMistake` دالات نقبيات بلا اعتماد على Vue، و`useLayoutFix` يغلّفهما في تلميح تفاعلي، ولا شيء في هذه الصفحة يمسّ الشبكة أو القاموس أو DOM. راجع [تخطيط لوحة المفاتيح الخاطئ](/ar/guide/layout) لمعرفة قواعد الحدس ومثال صندوق البحث.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `convertLayout` | `(text: string, options?: ConvertLayoutOptions) => string` | يحوّل كل محرف بين التخطيط الأمريكي QWERTY والتخطيط العربي (101) شاملاً الطبقتين: ‏`q` تعطي `ض`، و`Q` تعطي الفتحة `َ`، و`b` تعطي المحرفين `لا`، وتبقى الأرقام كما هي، ويمرّ المحرف الذي لا يشترك فيه التخطيطان (مسافة أو رمز تعبيري أو رقم عربي هندي) دون تغيير. كلتا الاتجاهين تقابلان تمامًا، فالتحويل العائد يعيد النص الأصلي — والتسلسل الأمريكي `gh` هو الاستثناء الوحيد الموثّق، إذ تعود `لا` بالمفتاح `b`. ويمكن إغفال `options` كاملة، فتُخدَم حينها القيم الافتراضية للخطأ الأساسي `{ from: 'us', to: 'ar' }`. |
| `guessLayoutMistake` | `(text: string \| null \| undefined, options?: GuessLayoutMistakeOptions) => LayoutMistake` | يخمّن ما إذا كان `text` مكتوبًا بتخطيط خاطئ وما كان المقصود به. يعيد `{ mistaken, from, to, converted, score }`؛ و`converted` هي التحويل عندما يكون `mistaken` بقيمة `true` والنص الأصلي عندما تكون `false`، فيمكن تطبيقها دون شرط. والخطأ يحتاج `0.6` فأكثر. أمّا `text` الذي ليس حرفًا (`null` أو `undefined`) فيُعامَل كنص فارغ وتُعاد إجابة محايدة: `mistaken: false` و`converted: ''` و`score: 0`. |
| `useLayoutFix` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<GuessLayoutMistakeOptions \| undefined>) => UseLayoutFixReturn` | النسخة التفاعلية من `guessLayoutMistake`: مرجعان من نوع computed هما `mistaken` و`suggestion` مع `apply()` لتلميح «هل تقصد …؟» في مربع البحث. لا تحمل إلا مراجع تفاعلية، فهي آمنة مع SSR وتُستعمل خارج `setup()`. |

```ts
import { convertLayout, guessLayoutMistake } from 'vue-rtl-kit'

convertLayout(';jhf', { from: 'us', to: 'ar' }) // 'كتاب'
convertLayout(';jhf') // 'كتاب'
convertLayout('كتاب', { from: 'ar', to: 'us' }) // ';jhf'
convertLayout('hello 2024!', { from: 'us', to: 'ar' }) // 'اثممخ 2024!'
convertLayout('(', { from: 'us', to: 'ar' }) // ')'
guessLayoutMistake(';jhf') // { mistaken: true, from: 'us', to: 'ar', converted: 'كتاب', score: 0.75 }
guessLayoutMistake('اثممخ') // { mistaken: true, from: 'ar', to: 'us', converted: 'hello', score: 0.75 }
guessLayoutMistake('hello world') // { mistaken: false, from: 'us', to: 'ar', converted: 'hello world', score: 0.05 }
guessLayoutMistake('oqhv', { words: ['خضار'] }) // { mistaken: true, from: 'us', to: 'ar', converted: 'خضار', score: 0.75 }
```

| الخيار | يخصّ | الافتراضي | الوصف |
| --- | --- | --- | --- |
| `from` | `convertLayout` | `'us'` | التخطيط الذي كُتب به النص: ‏`'us'` (الأمريكي QWERTY) أو `'ar'` (العربية 101). يلزم داخل كائن الخيارات؛ ومع غياب وسيلة `options` كاملة تكون القيمة الافتراضية للخطأ الأساسي: ‏`'us'` لـ `from` و`'ar'` لـ `to`. |
| `to` | `convertLayout` | `'ar'` | التخطيط المقصود للنص: ‏`'us'` أو `'ar'`. الافتراضي نفسه كـ `from`. |
| `minLength` | `guessLayoutMistake`, `useLayoutFix` | `3` | أقل عدد من الحروف قبل فحص النص أصلًا؛ ودونه تكون النتيجة دائمًا `mistaken: false` بدرجة `score: 0`. |
| `words` | `guessLayoutMistake`, `useLayoutFix` | `[]` | مفردات التطبيق — أسماء المنتجات أو التصنيفات أو فهرس البحث. تُطابَق ككلمات كاملة دون تمييز بين الحروف الكبيرة والصغيرة، مع النص المحوَّل ومع النص كما كُتب، وكلمة مركّبة تُسهم بكل كلمة منها. |

## كتابة الأسماء بالحروف اللاتينية {#romanize}

تهجئة لاتينية للأسماء العربية لاسم جواز السفر والحوالة المصرفية وملصق الشحن. الدالة `romanizeArabic` نقية بلا اعتماد على Vue، و`useRomanize` يغلّفها في ref محسوب، ولا شيء هنا يمسّ الشبكة أو DOM. وقائمة الكلمات الوحيدة قائمة استثناءات ثابتة من تسع عشرة كلمة شائعة في النظام المبسّط، موثّقة في الدليل. يبدأ النظامان بردّ أشكال العرض (`ﷲ` و`ﻻ` والحروف المُشكَّلة) إلى حروفها الأساسية، وكتابة الأرقام العربية الهندية والفارسية على صورة `0`–`9`، وتمرير النص اللاتيني وعلامات الترقيم والأرقام كما هي. راجع [كتابة الأسماء العربية بالحروف اللاتينية](/ar/guide/romanize) لكل القواعد ولنموذج اسم جواز السفر.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `romanizeArabic` | `(text: string, options?: RomanizeOptions) => string` | تكتب النص العربي بحروف لاتينية. يتبع `scheme: 'icao'` نقحرة الملحق B من الجزء الثالث لوثيقة ICAO رقم 9303 المستخدمة في المنطقة المقروءة آليًا في جوازات السفر: حروف `A`–`Z` الكبيرة فقط، ورمز واحد لكل حرف (`ح` `XH`، `ش` `XSH`، `ع` `E`، `ى` `XAY`)، والتاء المربوطة `XAH` في آخر جزء الاسم و`XTA` في غيره، ومضاعفة الحرف المشدّد، وأداة التعريف `AL` بلا إدغام في الحروف الشمسية، وبلا حروف علة. ويكتب `scheme: 'simple'` (الافتراضي) التهجئة المقروءة الخاصة بهذه المكتبة بحروف كبيرة وصغيرة (`Abd al-Aziz`، `Marwan`، `Salwa`)، فيستخدم الحركات المكتوبة، ويخمّن غير المكتوبة بقاعدة مقطعية موثّقة (`زياد` Ziyad، `هويدا` Huwayda، `دعاء` Du'a'، `الشمس` al-Shams)، ويكتب كلمات قائمة الاستثناءات الثابتة التسع عشرة (`محمد` Muhammad، `حياة` Hayat، `بن` bin) بتهجئتها المعتادة إذا لم تحمل تشكيلًا. والمُدخل الذي ليس نصًا يعيد `''`. لا ترمي استثناءً أبدًا. |
| `useRomanize` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<RomanizeOptions \| undefined>) => ComputedRef<string>` | النسخة التفاعلية من `romanizeArabic`: تتبع النص والنظام، وتعطي `''` مع `null` و`undefined`، ولا تحمل إلا ref محسوبًا، فهي آمنة مع SSR وتُستعمل خارج `setup()`. |

```ts
import { ref } from 'vue'
import { romanizeArabic, useRomanize } from 'vue-rtl-kit'

romanizeArabic('عبد العزيز', { scheme: 'icao' }) // 'EBD ALEZYZ'
romanizeArabic('عبد العزيز') // 'Abd al-Aziz'
romanizeArabic('مروان') // 'Marwan'
romanizeArabic('زياد') // 'Ziyad'
romanizeArabic('هويدا') // 'Huwayda'
romanizeArabic('سلوى', { scheme: 'icao' }) // 'SLWXAY'
romanizeArabic('فاطمة الزهراء', { scheme: 'icao' }) // 'FAXTTMXAH ALZHRAXE'
romanizeArabic('\uFDF2') // 'Allah'
romanizeArabic('Dr. علي ٢٠٢٤') // 'Dr. Ali 2024'

const name = ref('خالد بن الوليد')
const latin = useRomanize(name, { scheme: 'icao' })
latin.value // 'XKHALD BN ALWLYD'
```

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `scheme` | `'simple'` | ‏`'icao'` لنقحرة جوازات السفر وفق وثيقة ICAO رقم 9303، و`'simple'` للتهجئة المقروءة بحروف كبيرة وصغيرة. وأي قيمة أخرى تُعامل معاملة `'simple'`. |

## الحروف الأولى {#initials}

الحرفان الأولان لصورة رمزية أو ملصق قصير، من أسماء عربية ولاتينية ومختلطة. الدالة `getInitials` نقية بلا اعتماد على Vue: تُطبّع الاسم أولًا — بحذف التشكيل والتطويل ومحارف الاتجاه — ثم تُسقط أداة التعريف من كل كلمة — العربية `ال` واللاتينية `al-` و`ad-` و`el-` مع الشطبة أو بدونها، فحكم `el-Sayed` على القاعدة نفسها التي يخضع لها `al-Rahman` بينما `Elena` و`Elias` اسمان — وترفع كل حرف لاتيني مختار إلى حرف كبير أثناء اختياره (تعطي `john smith` قيمة `JS`)، وتتخطّى الأدوات `bin` و`ibn` و`bint`، وتُطوي `عبد` مع الكلمة التالية و`أبو` مع الكلمة التالية واسمًا مع `ad-Din` في وحدة واحدة، ثم تأخذ على الأكثر حروفًا عددها `max` من أول وحدة وآخر وحدة متبقية. وتحوّل `initialsColor` الاسم المطبّع نفسه إلى لون ثابت، و`useInitials` تتبع حقل الاسم بمراجع محسوبة. ولا شيء هنا يمسّ الشبكة أو DOM. راجع [الحروف الأولى للصور الرمزية](/ar/guide/initials) لكل القواعد والأمثلة المحلولة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `getInitials` | `(name: string, options?: InitialsOptions) => InitialsResult` | `{ text, letters, dir }`: الحروف المختارة، والحرفان المجمّعان للعرض، والاتجاه الذي تُعرض به هذان الحرفان — `'rtl'` إذا كان الحرف المختار الأول حرفًا من الخط العربي، وإلا `'ltr'` (تكون `محمد Ali` ذات `rtl` و`Ali محمد` ذات `ltr`). لا ترمي استثناءً أبدًا: قيمة `name` ليست نصًا، أو خلا من الحروف، فتعطي `{ text: '', letters: [], dir: 'ltr' }`. |
| `initialsColor` | `(name: string) => number` و`<T>(name: string, palette: readonly T[]) => T` | تجزئة FNV-1a للاسم كما يُطبّعه `getInitials` بالضبط: فهرس من `0` إلى `INITIALS_COLOR_BUCKETS - 1` بدون لوحة، و`palette[hash % palette.length]` معها (اللوحة الفارغة ترجع إلى الفهرس). الاسم المطبّع نفسه يعطي اللون نفسه دائمًا، فيتفق العرض على الخادم مع عرض المتصفح. |
| `INITIALS_SKIP_WORDS` | `ReadonlySet<string>` | الأدوات المُتخطّاة افتراضيًا: `bin` و`ibn` و`bint` و`بن` و`ابن` و`بنت`. اقرأها، أو انسخها في مجموعة أكبر، أو استبدلها عبر `options.skipWords`. |
| `INITIALS_COLOR_BUCKETS` | `8` | عدد خانات اللون التي يعيد `initialsColor` فهرسًا داخلها. |
| `useInitials` | `(name: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseInitialsOptions<never> \| undefined>) => UseInitialsReturn<never>` | مراجع محسوبة للقراءة فقط: `initials` و`dir` و`color` تتبع حقلًا وخياراته. لا تحمل إلا مراجع محسوبة — بلا مراقبات ولا دوال دورة حياة ولا وصول إلى DOM — فهي آمنة مع SSR وتُستعمل خارج `setup()`. |

```ts
import { ref } from 'vue'
import { getInitials, initialsColor, useInitials } from 'vue-rtl-kit'

getInitials('عبد الرحمن') // { text: 'ع‌ر', letters: ['ع', 'ر'], dir: 'rtl' }
getInitials('محمد بن سلمان').text // 'م‌س'
getInitials('الرضا').text // 'ر'
getInitials('مُحَمَّدٌ عَبْدُ الرَّحْمَنِ').text // 'م‌ع'
getInitials('أحمد علي محمود', { max: 3 }).text // 'أ‌ع‌م'
getInitials('Jane Doe').text // 'JD'
getInitials('john smith').text // 'JS'
getInitials('el-Sayed Ahmed').text // 'SA'
getInitials('محمد Ali').dir // 'rtl'
getInitials('Ali محمد').dir // 'ltr'
getInitials('😀🎉').text // ''
initialsColor('محمد') // 3
initialsColor('محمد', ['#e', '#d', '#c', '#b']) // '#b'

const name = ref('فاطمة الزهراء')
const { initials, dir, color } = useInitials(name)
initials.value.text // 'ف‌ز'
dir.value // 'rtl'
typeof color.value // 'number'
```

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `max` | `2` | العدد الأقصى للحروف المعادة: `1` أول وحدة، `2` أول وحدة وآخر وحدة، `3` فأكثر تملأ الوحدات الوسطى أيضًا. القيمة غير المحدودة أو الأقل من `1` ترجع إلى `2`، والكسر يُقرَّب للأسفل. |
| `separator` | `'\u200C'` بين الحروف العربية، و`''` فيما عدا ذلك | يوضع بين الحروف: `'\u2009'` مسافة رفيعة، و`' '` مسافة، و`''` جمع الحروف مباشرة. |
| `skipWords` | `INITIALS_SKIP_WORDS` | الكلمات التي تتخطّى بدل المجموعة الافتراضية. تُطابق على مستوى الكلمة بعد التطبيع وبعد تقليل الحروف. |
| `palette` (`useInitials` فقط) | — | الألوان التي يجيب عنها `color`: القيمة `color.value` هي `palette[hash % palette.length]`، أو فهرس الخانات عند فقدان اللوحة أو خلوّها. |

## الأسماء العربية الكاملة {#personname}

قسّم اسمًا كاملًا عربيًا أو لاتينيًا أو مختلطًا إلى الاسم الأول والأب والجد واسم العائلة، وأعد بناءه بالترتيب الذي تحتاجه الشاشة، ورتّب القوائم باسم العائلة. الملف `src/personname.ts` نقي بلا اعتماد على Vue ولا يستورد شيئًا وقت التشغيل، ولا يرمي استثناءً أبدًا. راجع [الأسماء العربية الكاملة](/ar/guide/personname) لكل القواعد والأنماط الإقليمية.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `parseArabicName` | `(full: string, options?: ParseArabicNameOptions) => ParsedArabicName` | `{ given, middle, family, particles, kunya, confidence, parts }`. يبقى `عبد` أو `Abd` أو `Abdul` أو `Abdel` مع الكلمة التالية، والاسم مع `الدين` أو `ad-Din`، اسمًا واحدًا؛ وتربط `بن` و`ابن` و`بنت` و`bin` و`ibn` و`bint` الاسم التالي نسبًا؛ وتبدأ `أبو` و`أم` و`Abu` و`Umm` كنية تصبح اسم العائلة إذا ختمت الاسم؛ وتلتصق `ال` و`آل` و`al` و`el` و`Ait` المفصولة بالكلمة التالية. يُحذف النص بين الأقواس والتطويل ومحارف الاتجاه ومحرف ZWNJ في أطراف الكلمات، وتجمع الشرطة اسم العائلة المزدوج. الكلمة المفردة اسم أول فقط، والإدخال الفارغ أو غير النصي يعطي `confidence: 0`. |
| `formatArabicName` | `(parsed: ParsedArabicName, options?: FormatArabicNameOptions) => string` | يعيد البناء بترتيب `'given-family'` (الافتراضي) أو `'family-given'` (مع `،` أو `,`) أو `'full'`؛ يُبقي `short` الاسم الأول والعائلة، ويختصر `initials` الاسم الأول والأسماء الوسطى. يُحاط كل جزء بـ FSI … PDI فقط حين تختلط أجزاء عربية ولاتينية. |
| `nameSortKey` | `(parsed: ParsedArabicName, options?: NameSortKeyOptions) => string` | مفتاح يُرتَّب بـ `<` باسم العائلة ثم الاسم الأول ثم الأسماء الوسطى. تُطوى حالة الأحرف والتشكيل والتطويل وصور الألف والهمزة و`ى` و`ی` و`ک` الفارسيتان والتاء المربوطة والمسافات و`بن` في البداية وأداة التعريف، فتتساوى مفاتيح الكتابات المختلفة للاسم. تأتي أسماء العائلات العربية أولًا مع لغات `ar*` (الافتراضي `'ar'`) وأخيرًا مع غيرها. |
| `useArabicName` | `(full: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseArabicNameOptions \| undefined>) => UseArabicNameReturn` | `parsed` و`formatted` و`sortKey` محسوبة لحقل الاسم. لا تحمل إلا مراجع محسوبة، فهي آمنة مع SSR وتُستعمل خارج `setup()`. |

```ts
import { formatArabicName, nameSortKey, parseArabicName } from 'vue-rtl-kit'

const name = parseArabicName('أبو فهد محمد بن سلمان آل سعود')
name.given // 'محمد'
name.middle // ['بن سلمان']
name.family // 'آل سعود'
name.kunya // 'أبو فهد'
parseArabicName('عبد الرحمن خالد العتيبي').given // 'عبد الرحمن'
parseArabicName('يوسف بن علي', { style: 'maghreb' }).family // 'بن علي'
formatArabicName(name, { order: 'family-given' }) // 'آل سعود، محمد بن سلمان'
formatArabicName(name, { initials: true }) // 'م. س. آل سعود'
formatArabicName(parseArabicName('Ali Hassan الحربي')) // '\u2068Ali\u2069 \u2068Hassan\u2069 \u2068الحربي\u2069'
nameSortKey(parseArabicName('أَحْمَد الْحَرْبِيّ')) // '0حربي احمد'
```

| الخيار | الافتراضي | الوصف |
| --- | --- | --- |
| `style` | `'auto'` | يضيف `'gulf'` كنية `بو` و`Bu`؛ ويجعل `'maghreb'` كلمات `بن` و`ben` و`ould` و`ولد` قبل الكلمة الأخيرة جزءًا من اسم العائلة؛ ويرفع `'levant'` و`'egypt'` الثقة لثلاثة وأربعة أجزاء بلا أدوات. ويعامل `'auto'` الكلمتين اللاتينيتين `Ben` و`Ould` كما في المغرب. |
| `order` | `'given-family'` | `'given-family'` أو `'family-given'` أو `'full'` (كل الأجزاء كما كُتبت مع الكنية). |
| `short` | `false` | الاسم الأول واسم العائلة فقط. |
| `initials` | `false` | الاسم الأول والأسماء الوسطى حروفًا أولى (`م.` و`A.`)، وتُحذف الكنية. |
| `locale` | `'ar'` | لـ `nameSortKey`: أي الخطّين يُرتَّب أولًا وقواعد تصغير الحروف اللاتينية. الوسم غير الصالح يرجع إلى `'ar'`. |

## المدد الزمنية {#format-duration}

تنسيق نقي للمدد الزمنية دون أي استيراد من Vue، مبني على `Intl.DurationFormat`، فتأتي صيغ الجمع وواو العطف والأرقام من CLDR لا من سلسلة مضمومة يدويًا: تكتب العربية المثنى دون رقم (`ساعتان`)، وتستخدم الجمع من 3 إلى 10 (`3 ساعات`) والمفرد من 11 فما فوق (`11 ساعة`). راجع [تنسيق المدد الزمنية](/ar/guide/format-duration) للاطلاع على الدليل الكامل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `formatDuration` | `(duration: DurationInput \| number, options?: FormatDurationOptions) => string` | تنسيق كائن من الوحدات، أو عدد من الميلي ثانية، بكلمات اللغة `locale` وصيغ جمعها وأرقامها (الافتراضي `'en'`). قيمة `style` هي `'long'` (الافتراضي) أو `'short'` أو `'narrow'`، أو `'digital'` لصيغة `h:mm:ss`. يُكتب كائن الأعداد الصحيحة كما هو؛ أما العدد، والكائن ذو الحقول الكسرية أو المختلفة الإشارة، وكل استدعاء فيه `largestUnit` أو `smallestUnit` أو `maxUnits` فيُوازَن أولًا. وعند غياب `Intl.DurationFormat` تُنسَّق كل وحدة بنمط الوحدات في `Intl.NumberFormat` ثم تُربط عبر `Intl.ListFormat`. ترمي المدخلات غير الصالحة `TypeError` في التطوير وتعيد `''` في الإنتاج. |

```ts
import { formatDuration } from 'vue-rtl-kit'

formatDuration({ hours: 2, minutes: 3 }, { locale: 'ar', numberingSystem: 'latn' }) // 'ساعتان و3 دقائق'
formatDuration({ hours: 11, minutes: 2 }, { locale: 'ar-EG', numberingSystem: 'arab' }) // '١١ ساعة ودقيقتان'
formatDuration(3_723_000, { locale: 'ar-EG', numberingSystem: 'arab', style: 'digital' }) // '١:٠٢:٠٣'
formatDuration(5_531_000, { locale: 'ar', numberingSystem: 'latn', maxUnits: 1 }) // 'ساعتان'
formatDuration({ minutes: 90 }, { locale: 'ar', numberingSystem: 'latn', largestUnit: 'hours' }) // 'ساعة و30 دقيقة'
formatDuration(0, { locale: 'ar-EG', numberingSystem: 'arab' }) // '٠ ثانية'
```

### سلوك المدد الزمنية

| الحالة | النتيجة |
| --- | --- |
| الموازنة | يُقسَّم المجموع من `largestUnit` (الافتراضي `'days'` مع العدد، وأكبر حقل غير صفري مع الكائن) نزولًا إلى `smallestUnit` (الافتراضي `'milliseconds'`). ولا تدخل الأسابيع إلا إذا تضمّن الكائن `weeks` أو سمّاها أحد الخيارات. ويُحسب الشهر 30.4375 يومًا والسنة 365.25 يومًا. |
| القيم الكسرية | تُرحَّل إلى الوحدات الأصغر؛ وما يتبقى دون `smallestUnit` يُقرَّب إلى الأقرب والنصف بعيدًا عن الصفر، والوحدة التي يبلغ تقريبها وحدة كاملة مما فوقها تُرحَّل إليها. |
| القيم السالبة | إشارة واحدة في بداية المدة كلها، تُكتب بعلامة السالب الخاصة باللغة مع محرف الاتجاه المصاحب لها؛ والحقول المختلفة الإشارة تُجمع أولًا. |
| الصفر | تُحذف الوحدات الصفرية. والمدة التي تساوي صفرًا أو تُقرَّب إليه تُكتب صفرًا من `smallestUnit`؛ وإلا فمن أصغر حقل في الكائن، أو صفرًا من الثواني مع العدد ومع `{}`. ولا يحمل الصفر إشارة أبدًا. |
| `maxUnits` | يُبقي هذا العدد من الوحدات، محسوبًا من أول وحدة غير صفرية، ويقرّب الأخيرة؛ وتتبع صيغة الجمع العدد بعد التقريب. |
| `style: 'digital'` | صيغة `h:mm:ss` بأرقام اللغة: تظهر الساعات دائمًا، وتُضم الوحدات الأكبر إلى الساعات، وتُقرَّب الميلي ثانية إلى الثانية. ولا تُستخدم `largestUnit` و`smallestUnit` و`maxUnits`. |
| البديل | عند غياب `Intl.DurationFormat` (Node.js قبل 23، وChrome قبل 129، وFirefox قبل 136، وSafari قبل 16.4) تعيد الأنماط `'long'` و`'short'` و`'narrow'` السلاسل نفسها؛ أما `'digital'` فيفصل دائمًا بالنقطتين `:`، في حين يستخدم `Intl.DurationFormat` فاصل اللغة. |
| المدخلات غير الصالحة | مدة ليست عددًا منتهيًا ولا كائنًا عاديًا من أعداد منتهية، أو قيمة غير معروفة لوحدة أو لـ `style` أو `largestUnit` أو `smallestUnit`، أو `largestUnit` أصغر من `smallestUnit`، أو `maxUnits` ليس عددًا صحيحًا لا يقل عن 1، أو `locale` ليس سلسلة نصية: `TypeError` في التطوير و`''` في الإنتاج. أما وسم اللغة غير السليم فيعود إلى رمز اللغة فيه ثم إلى `'en'`. |

## أرقام الهاتف {#phone}

دوال نقية بلا أي استيراد من Vue وبلا اعتماديات خارجية لتطبيع أرقام الهاتف والتحقق منها وتنسيقها بعزل ثنائي الاتجاه لثماني مناطق عربية (`SA` و`AE` و`KW` و`QA` و`BH` و`OM` و`EG` و`JO`). راجع [أرقام الهاتف](/ar/guide/phone-numbers) للاطلاع على الدليل الكامل ومراجع خطط الترقيم الوطنية.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `normalizePhone` | `(value: string, options?: NormalizePhoneOptions) => string` | تحويل الأرقام العربية الهندية والفارسية، وإزالة محارف الاتجاه والمسافات والشرطات والنقاط والأقواس، وقبول `+` و`00` وصفر الاتصال المحلي، ورفض الحروف، وإرجاع صيغة E.164 القياسية (مثل `'+966501234567'`) أو `''`. |
| `validatePhone` | `(value: string, options?: ValidatePhoneOptions) => PhoneValidationResult` | التحقق من الرقم وفق خطة الترقيم لكل هيئة تنظيمية (CST وTDRA وCITRA وCRA وTRA البحرين وTRA عُمان وNTRA وTRC). تعيد `{ valid, e164, region?, type?, reason? }` وتدعم `regions` و`mobileOnly` و`defaultRegion`. |
| `formatPhone` | `(e164: string, options?: FormatPhoneOptions) => string` | تجميع الأرقام وفق اصطلاح كل منطقة، وتطبيق أرقام `locale` أو `numberingSystem`، وتغليف الناتج بـ `U+2066 LRI` ... `U+2069 PDI` عندما يكون `isolate` بقيمة `true` (الافتراضي) فتبقى علامة `+` على اليسار داخل النص العربي. تعيد `''` للمدخلات غير الصالحة. |

```ts
import { formatPhone, normalizePhone, validatePhone } from 'vue-rtl-kit'

normalizePhone('٠٥٠ ١٢٣ ٤٥٦٧', { defaultRegion: 'SA' }) // '+966501234567'
validatePhone('0020 (0)10-1234-5678', { mobileOnly: true })
// { valid: true, e164: '+201012345678', region: 'EG', type: 'mobile' }
formatPhone('+966501234567', { locale: 'ar-EG', numberingSystem: 'arab' })
// '\u2066+٩٦٦ ٥٠ ١٢٣ ٤٥٦٧\u2069'
```

## أرقام الآيبان {#iban}

استورد الدوال من `vue-rtl-kit`. لا تستورد الدوال الأربع المستقلة أي شيء من Vue، وتعمل الدوال الخمس كلها دون DOM. تجد في [دليل الآيبان](/ar/guide/iban) الدول المدعومة وطول الرقم في كل دولة ومثالًا على نموذج في Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `normalizeIban` | `(raw: string) => string` | تحوّل حروف ASCII إلى حروف كبيرة والأرقام العربية الهندية والفارسية إلى أرقام ASCII، وتحذف ما عدا الحروف والأرقام. تعيد النص الموحَّد حتى قبل اكتمال الرقم. |
| `validateIban` | `(raw: string, options?: ValidateIbanOptions) => IbanValidationResult` | تتحقق من **النص الأصلي**: ترفض المحارف غير المقبولة، وتشترط رمز دولة مدعومة ومسموح بها يليه رقما تحقق عشريان، ثم تفحص الطول المعتمد للدولة ورقمي التحقق وفق ISO 13616 باستخدام باقي القسمة على 97. |
| `formatIban` | `(raw: string, options?: FormatIbanOptions) => string` | تقسّم النص الموحَّد إلى مجموعات من أربع خانات حتى لو لم يكتمل الرقم. تفصل بينها بمسافة افتراضيًا وتحيط الناتج بمحرفَي العزل `LRI` (`U+2066`) و`PDI` (`U+2069`). إن لم يبقَ نصّ بعد توحيده، تعيد `''` دون محارف عزل. |
| `getIbanCountries` | `() => IbanCountry[]` | تعيد رموز الدول الإحدى والعشرين المدعومة. يمكن تقييد هذه المجموعة بخيار `countries`، ولا يمكن توسيعها. |
| `useIban` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseIbanOptions \| undefined>) => UseIbanReturn` | تتيح النص الموحَّد والمنسّق ونتيجة التحقق من النص الأصلي في مراجع محسوبة للقراءة فقط. يقبل كل وسيط قيمة عادية أو مرجعًا تفاعليًا أو دالة تعيد قيمته. |

```ts
type IbanCountry = 'SA' | 'AE' | 'EG' | 'QA' | 'KW' | 'BH' | 'OM' | 'JO' | 'LB' | 'PS'
  | 'IQ' | 'TN' | 'MR' | 'LY' | 'SD' | 'DE' | 'FR' | 'GB' | 'NL' | 'TR' | 'PK'
type IbanInvalidReason = 'empty' | 'chars' | 'country' | 'length' | 'checksum'
interface ValidateIbanOptions { countries?: readonly IbanCountry[] }
interface FormatIbanOptions { separator?: string; isolate?: boolean }
type UseIbanOptions = ValidateIbanOptions & FormatIbanOptions

interface IbanValidationResult {
  valid: boolean
  iban: string // الصيغة الإلكترونية عند النجاح، وسلسلة فارغة عند الإخفاق
  country?: IbanCountry // رمز الدولة إذا طابقت الدالة بادئة مدعومة
  reason?: IbanInvalidReason // تكون قيمته undefined عند النجاح
}
interface UseIbanReturn {
  normalized: ComputedRef<string>
  formatted: ComputedRef<string>
  valid: ComputedRef<boolean>
  reason: ComputedRef<IbanInvalidReason | undefined>
  country: ComputedRef<IbanCountry | undefined>
}
```

تعيد `normalizeIban('sa٠٣ ۸')` النص `'SA038'`، بينما تعيد `validateIban('sa٠٣ ۸')` النتيجة `{ valid: false, iban: '', country: 'SA', reason: 'length' }`. اعتمد على الثانية لتقرير ما إذا كنت ستقبل إرسال النموذج.

## العناوين البريدية {#addresses}

تنسيق العناوين البريدية العربية حسب قواعد الدولة، وتحليل العنوان الوطني السعودي المختصر، والتحقق من الرموز البريدية للدول `SA` و`AE` و`EG` و`JO` و`KW` و`QA` و`BH` و`OM` و`MA` (مع ترتيب دولي عام لما سواها). لا تستورد الدوال الأربع المستقلة أي شيء من Vue ولا تمس DOM، وتعمل `useAddress` بأمان في SSR وتتابع العنوان والخيارات ولغة `<RtlProvider>` أو `createRtl()`. راجع [دليل العناوين البريدية](/ar/guide/address) لترتيب الأسطر في كل دولة ومثال نموذج إتمام الطلب.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `formatAddress` | `(address: PostalAddress \| null \| undefined, options: FormatAddressOptions) => string[]` | تنسيق العنوان في مصفوفة أسطر وفق الترتيب المعتمد للدولة (أو الترتيب الدولي العام)، بتسميات عربية أو لاتينية حسب اللغة (مع تسمية الرمز البريدي في الأسطر المستقلة في `EG` و`OM` وتركه مجردًا بجانب المدينة في بقية الدول) وأرقام اللغة أو `numberingSystem` وحدّ اختياري لعدد الأسطر `lines` وعزل آمن للاتجاه (`isolate: true` افتراضيًا). |
| `formatAddressText` | `(address: PostalAddress \| null \| undefined, options: FormatAddressTextOptions) => string` | تضم أسطر `formatAddress()` باستخدام الفاصل `separator` (افتراضيًا `'\n'`). |
| `parseSaudiShortAddress` | `(text: string) => SaudiShortAddressResult` | تحلّل وتطبّع العنوان الوطني السعودي المختصر (4 أحرف لاتينية + 4 أرقام مثل `'RRRD2929'`)، وتقبل الحروف الصغيرة والمسافات ومحارف الاتجاه والأرقام العربية الهندية والفارسية. |
| `validatePostalCode` | `(code: string, country: AddressCountry \| (string & {})) => PostalCodeValidationResult` | تُزيل كل المسافات ومحارف الاتجاه وتطبّع الأرقام العربية الهندية والفارسية إلى ASCII وتتحقق من صيغة كل دولة مدعومة (5 أرقام أو 5+4 مثل `13337-1234` لـ `SA`؛ 5 أرقام لـ `EG` و`JO` و`KW` و`MA`؛ 3–4 أرقام لـ `BH`؛ 3 أرقام لـ `OM`) وتبلّغ عن `AE` و`QA` بأنها `required: false` مع `reason: 'not-required'`. |
| `useAddress` | `(source: MaybeRefOrGetter<PostalAddress \| null \| undefined>, options?: MaybeRefOrGetter<UseAddressOptions \| undefined>) => UseAddressReturn` | تعيد المرجعين المحسوبين `lines` و`text` للقراءة فقط، ويتحدّثان تلقائيًا عند تغيّر العنوان أو الخيارات أو اللغة النشطة. |

```ts
type AddressCountry = 'SA' | 'AE' | 'EG' | 'JO' | 'KW' | 'QA' | 'BH' | 'OM' | 'MA'
type PostalCodeReason = 'empty' | 'format' | 'not-required' | 'unknown-country'

interface PostalAddress {
  recipient?: string
  organization?: string
  shortAddress?: string
  buildingNumber?: string
  street?: string
  unit?: string
  block?: string
  district?: string
  poBox?: string
  city?: string
  region?: string
  postalCode?: string
  secondaryNumber?: string
  countryName?: string
}

interface FormatAddressOptions {
  country: AddressCountry | (string & {})
  locale?: string
  lines?: number
  numberingSystem?: NumberingSystem
  isolate?: boolean
}

interface FormatAddressTextOptions extends FormatAddressOptions {
  separator?: string
}

interface SaudiShortAddressResult {
  valid: boolean
  normalized: string
  region: string
  digits: string
}

interface PostalCodeValidationResult {
  valid: boolean
  required: boolean
  normalized: string
  country: string
  reason?: PostalCodeReason
}

interface UseAddressOptions extends Omit<FormatAddressTextOptions, 'country'> {
  country?: AddressCountry | (string & {})
}

interface UseAddressReturn {
  lines: ComputedRef<string[]>
  text: ComputedRef<string>
}
```

## أرقام الهوية الوطنية {#national-id}

استورد هذه الدوال من `vue-rtl-kit`. لا تستورد الدوال الأربع المستقلة أي شيء من Vue، وتعمل الصادرات الخمسة كلها دون DOM أو شبكة. راجع [دليل أرقام الهوية الوطنية](/ar/guide/national-id) لقواعد الدول ورموز المحافظات المصرية ومثال نموذج التسجيل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `normalizeNationalId` | `(value: string, country: NationalIdCountry) => string` | تزيل المسافات والشرطات ومحارف التحكم في الاتجاه وتحوّل الأرقام العربية الهندية (`٠–٩`) والفارسية (`۰–۹`) إلى أرقام ASCII (`0–9`). |
| `validateNationalId` | `(value: string, country: NationalIdCountry) => NationalIdValidationResult` | تتحقق من رقم الهوية لدول `SA` و`AE` و`EG` و`KW` وتعيد `{ valid, normalized, reason? }` مع رموز أسباب ثابتة (`'length'` و`'characters'` و`'checksum'` و`'date'` و`'region'` و`'prefix'`). |
| `parseNationalId` | `<C extends NationalIdCountry>(value: string, country: C) => NationalIdInfoMap[C] \| null` | تتحقق من الرقم وتستخرج المعلومات المضمّنة فيه (`holderType` للسعودية، `birthYear` للإمارات، `birthDate` و`birthYear` و`governorateCode` و`governorate` و`gender` لمصر، و`birthDate` و`birthYear` للكويت)، أو تعيد `null` عند عدم الصلاحية. |
| `formatNationalId` | `(value: string, country: NationalIdCountry, options?: FormatNationalIdOptions) => string` | تجمّع الخانات بحسب التنسيق المعتاد لكل دولة (`XXXX XXX XXX` و`784-YYYY-NNNNNNN-C` و`X XXXXXX XX XXXXX` و`X XXXXXX XXXXX`) وتغلّف الناتج غير الفارغ بـ `LRI` (`U+2066`) … `PDI` (`U+2069`) افتراضيًا. |
| `useNationalId` | `<C extends NationalIdCountry = NationalIdCountry>(source: MaybeRefOrGetter<string \| null \| undefined>, country: MaybeRefOrGetter<C>, options?: MaybeRefOrGetter<FormatNationalIdOptions \| undefined>) => UseNationalIdReturn<C>` | تتيح مراجع محسوبة للقراءة فقط (`valid` و`normalized` و`formatted` و`info` و`reason`) تستجيب لتغيّر المصدر والدولة وخيارات التنسيق. |

```ts
type NationalIdCountry = 'SA' | 'AE' | 'EG' | 'KW'
type NationalIdInvalidReason = 'length' | 'characters' | 'checksum' | 'date' | 'region' | 'prefix'
type NationalIdHolderType = 'citizen' | 'resident'
type NationalIdGender = 'male' | 'female'

interface NationalIdValidationResult {
  valid: boolean
  normalized: string
  reason?: NationalIdInvalidReason
}

interface SaudiNationalIdInfo { country: 'SA'; holderType: NationalIdHolderType }
interface EmiratesNationalIdInfo { country: 'AE'; birthYear: number }
interface EgyptianNationalIdInfo {
  country: 'EG'
  birthDate: string
  birthYear: number
  governorateCode: string
  governorate: string
  gender: NationalIdGender
}
interface KuwaitiNationalIdInfo { country: 'KW'; birthDate: string; birthYear: number }
interface NationalIdInfoMap {
  SA: SaudiNationalIdInfo
  AE: EmiratesNationalIdInfo
  EG: EgyptianNationalIdInfo
  KW: KuwaitiNationalIdInfo
}
type NationalIdInfo = NationalIdInfoMap[NationalIdCountry]

interface FormatNationalIdOptions { isolate?: boolean }
interface UseNationalIdReturn<C extends NationalIdCountry = NationalIdCountry> {
  valid: ComputedRef<boolean>
  normalized: ComputedRef<string>
  formatted: ComputedRef<string>
  info: ComputedRef<NationalIdInfoMap[C] | null>
  reason: ComputedRef<NationalIdInvalidReason | undefined>
}
```

## لوحات المركبات {#plates}

استورد هذه الدوال من `vue-rtl-kit`. الدوال الثلاث المستقلة نقية وخالية من Vue، وتعمل الصادرات الأربع كلها دون DOM أو شبكة. راجع [دليل لوحات المركبات](/ar/guide/plates) للاطلاع على جداول الـ 17 حرفًا الرسمية للسعودية ومصر ورموز الأخطاء وتفاصيل العزل ومثال نموذج Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `normalizePlate` | `(input: string, options?: NormalizePlateOptions) => NormalizePlateResult` | تطبّع وتتحقق من لوحة مركبة سعودية (`'SA'`، الافتراضي) أو مصرية (`'EG'`) عبر الحروف العربية واللاتينية والأرقام الغربية والعربية الهندية والفارسية وأي ترتيب للمجموعتين مع المسافات والشرطات والتطويل ومحارف الاتجاه. تعيد `{ ok: true, country, letters, latinLetters, digits, text }` أو `{ ok: false, error }` برمز خطأ ثابت، ولا ترمي استثناءً أبدًا. |
| `formatPlate` | `(plate: NormalizedPlate \| NormalizePlateResult \| string, style?: PlateFormatStyle, options?: NormalizePlateOptions) => string` | تنسّق اللوحة بنمط `'arabic'` (الافتراضي) أو `'latin'` أو `'both'` مغلّفةً بمحارف العزل (`RLI`/`LRI` … `PDI`) حتى لا ينقلب ترتيب الحروف والأرقام داخل النص العربي. تعيد `''` للمدخل غير الصالح ولا ترمي استثناءً. |
| `isSamePlate` | `(a: string \| NormalizePlateResult, b: string \| NormalizePlateResult, options?: NormalizePlateOptions) => boolean` | تقارن بين لوحتين عبر الخطين العربي واللاتيني وأنظمة الأرقام والمسافات والشرطات ومحارف الاتجاه وترتيب المجموعتين. تعيد `false` عند عدم صلاحية أي لوحة ولا ترمي استثناءً. |
| `usePlateInput` | `(modelRef: Ref<string>, options?: MaybeRefOrGetter<UsePlateInputOptions \| undefined>) => UsePlateInputReturn` | دالة تركيبية لحقول لوحات المركبات في Vue تعيد المراجع المحسوبة للقراءة فقط `normalized` و`error` و`displayText` إضافة إلى معالج `onInput` يطوي الأرقام والحروف أثناء الكتابة دون تحريك المؤشر. آمنة مع SSR بلا أي وصول إلى DOM على الخادم. |

```ts
type PlateCountry = 'SA' | 'EG'
type PlateFormatStyle = 'arabic' | 'latin' | 'both'
type PlateInputScript = 'preserve' | 'arabic' | 'latin'
type PlateErrorCode =
  | 'empty'
  | 'unsupported-country'
  | 'invalid-character'
  | 'invalid-letter'
  | 'invalid-format'
  | 'missing-digits'
  | 'missing-letters'
  | 'digits-length'
  | 'letters-length'

interface NormalizePlateOptions { country?: PlateCountry }

interface NormalizedPlate {
  ok: true
  country: PlateCountry
  letters: string
  latinLetters: string
  digits: string
  text: string
}

interface PlateError {
  ok: false
  error: PlateErrorCode
}

type NormalizePlateResult = NormalizedPlate | PlateError

interface UsePlateInputOptions extends NormalizePlateOptions {
  style?: PlateFormatStyle
  script?: PlateInputScript
}

interface UsePlateInputReturn {
  normalized: ComputedRef<NormalizedPlate | null>
  error: ComputedRef<PlateErrorCode | null>
  displayText: ComputedRef<string>
  onInput: (event: Event) => void
}
```

## مواقيت الصلاة والقبلة {#prayer}

| الدالة | التوقيع | النتيجة |
| --- | --- | --- |
| `computePrayerTimes` | `(date: Date, options: PrayerOptions) => PrayerTimes` | كائنات `Date` غير مقرّبة لمواقيت `fajr` و`sunrise` و`dhuhr` و`asr` و`maghrib` و`isha` في الجدول المطلوب. إذا تعذّر حساب وقت كانت قيمته `Invalid Date` وليست `null`. |
| `nextPrayer` | `(now: Date, times: PrayerTimes) => NextPrayer \| null` | مرّر الجدول الأصلي المحسوب. تختار أول صلاة بعد `now` حصرًا، وتشمل الأيام المحلية المجاورة وتتجاهل الشروق والمواقيت غير الصالحة. تعيد `{ name, remainingMinutes }` مع تقريب الدقائق إلى الأعلى، أو `null` عند غياب موعد تالٍ. |
| `qiblaBearing` | `(location: Coordinates) => number` | زاوية الانطلاق نحو الكعبة على دائرة عظمى، بالدرجات مع عقارب الساعة من الشمال الحقيقي، ضمن `[0, 360)`. |
| `qiblaDistanceKm` | `(location: Coordinates) => number` | طول أقصر قوس على سطح الأرض إلى الكعبة بالكيلومتر، بافتراض أن الأرض كرة متوسط نصف قطرها ٦٣٧١٫٠٠٨٨ كم. |
| `usePrayerTimes` | `(options: MaybeRefOrGetter<PrayerOptions>) => UsePrayerTimesReturn` | ثلاثة مراجع محسوبة: `times: ComputedRef<PrayerTimes>` و`next: ComputedRef<NextPrayer \| null>` و`countdown: ComputedRef<number \| null>` (الثواني المتبقية مقرّبة إلى الأعلى). لا يعمل المؤقّت إلا بعد تركيب المكوّن وحتى إزالته. |

يتطلب النوع `Coordinates` خط العرض `latitude` (من ‎−٩٠° إلى ٩٠°، موجب شمالًا) وخط الطول `longitude` (من ‎−١٨٠° إلى ١٨٠°، موجب شرقًا). يتطلب `PrayerOptions` كذلك منطقة زمنية `timeZone` بصيغة IANA. تُحسب مواقيت اليوم الميلادي الذي تقع فيه اللحظة `date` **بتوقيت تلك المنطقة**. لعرضها استخدم `Intl.DateTimeFormat` مع المنطقة نفسها. يمثّل `PrayerName` اسم إحدى الصلوات الخمس دون الشروق.

| الحقل الاختياري | القيم وما يُستخدم افتراضيًا |
| --- | --- |
| `method: PrayerMethod` | `'mwl'` (الافتراضية)، أو `'egyptian'` أو `'isna'` أو `'karachi'` أو `'ummAlQura'`. |
| `asr: AsrRule` | `'standard'` (الافتراضية) أو `'hanafi'`: عندما يبلغ الظلّ مِثل طول الشيء أو مِثليه، على الترتيب، مضافًا إليه ظلّ الزوال. |
| `highLatitude: HighLatitudeRule` | `'none'` (الافتراضية)، أو `'middleOfTheNight'` أو `'oneSeventh'` أو `'angleBased'`. تحدّ الخيارات الثلاثة الأخيرة مدة الشفق بنصف الليل أو سُبعه أو جزء منه يساوي الزاوية مقسومة على ٦٠. ويُقاس الليل بين غروبه وشروقه الفعليين إن أمكن. |
| `ramadan: boolean` | لطريقة أم القرى وحدها: عند ضبط `true` يحلّ العشاء بعد ١٢٠ دقيقة من الغروب بدلًا من ٩٠. يختار التطبيق القيمة؛ ولا تقصّر قواعد خطوط العرض العليا هذه المدة. |
| `dhuhrOffsetMinutes: number` | عدد دقائق محدود غير سالب يُضاف إلى وقت الزوال لتحديد وقت الظهر (الافتراضي `0`). |

إذا كان التاريخ غير صالح، أو كانت المنطقة الزمنية غير معروفة، أو خرجت الإحداثيات عن مجالها، أو كانت إزاحة الظهر غير صالحة، تطلق الدالة `RangeError`. أمّا إذا كانت المدخلات صحيحة ولم تحدث الظاهرة الشمسية المطلوبة فتعيد `Invalid Date` لذلك الموعد.

راجع [مثال لوحة المسجد ومعادلات الحساب](/ar/guide/prayer) لمعرفة زوايا الشفق لكل طريقة وكيفية عرض المواقيت عند غياب بعض الظواهر الشمسية في المناطق القطبية.

## أيام العمل والعطلات الأسبوعية {#workweek}

جداول العطلات الأسبوعية وبداية الأسبوع وحسابات أيام العمل الآمنة عبر المناطق الزمنية للدول `SA` و`AE` و`EG` و`JO` و`KW` و`QA` و`BH` و`OM` و`MA` (مع قيمة احتياطية `[6, 0]` ويوم الإثنين لبداية الأسبوع). لا تستورد الدوال الثماني المستقلة أي شيء من Vue ولا تمس DOM أو الشبكة؛ وتعمل `useBusinessDays` بأمان مع SSR وتتابع تغيّر `country` و`weekend` و`holidays` و`timeZone`. لا تُضمَّن جداول هجرية أو قمرية ثابتة في دوال أيام العمل (جدول [المناسبات الإسلامية](#occasions) يعطي تواريخ محسوبة للّافتات لا إجازات مؤكَّدة) لأن مواعيد الأعياد وفترات الإجازات الرسمية تتحدد بإعلانات رؤية الهلال والقرارات الحكومية سنويًا؛ مرّر التواريخ أو النطاقات المعتمدة عبر `options.holidays`. راجع [دليل أيام العمل والعطلات الأسبوعية](/ar/guide/workweek) للاطلاع على جداول الدول ومثال تقدير موعد التسليم.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `getWeekend` | `(country?: (WorkweekCountry \| (string & {})) \| null, options?: WeekendOptions) => Weekday[]` | تعيد أرقام أيام العطلة الأسبوعية (`0` = الأحد … `6` = السبت): `[5, 6]` للدول `SA` و`EG` و`JO` و`KW` و`QA` و`BH` و`OM`؛ و`[6, 0]` لـ `AE` (منذ 2022) و`MA` والدول غير المدرجة أو عند الإغفال؛ أو نسخة جديدة من `options.weekend`. |
| `getFirstDayOfWeek` | `(country?: (WorkweekCountry \| (string & {})) \| null) => Weekday` | تعيد `0` (الأحد) أو `1` (الإثنين) أو `6` (السبت)، مع تفضيل `Intl.Locale` (`getWeekInfo()` أو `weekInfo`) للوسم `und-${country}` والرجوع إلى جدول CLDR المدمج (`0` لـ `SA`؛ و`6` لـ `EG` و`JO` و`KW` و`QA` و`BH` و`OM`؛ و`1` لـ `AE` و`MA` والقيمة الاحتياطية). |
| `isWeekend` | `(date: DateInput, countryOrOptions?: (WorkweekCountry \| (string & {})) \| WeekendCheckOptions \| null, options?: Omit<WeekendCheckOptions, 'country'>) => boolean` | تتحقق مما إذا كان `date` يقع في عطلة نهاية الأسبوع ضمن `options.timeZone` (الافتراضي المنطقة الزمنية لبيئة التشغيل). |
| `isBusinessDay` | `(date: DateInput, options?: BusinessDayOptions) => boolean` | تعيد `true` عندما لا يكون `date` عطلة أسبوعية ولا إجازة رسمية ضمن `options.holidays` (سلاسل `'YYYY-MM-DD'` أو نطاقات شاملة `{ start, end }`). |
| `addBusinessDays` | `(date: DateInput, n: number, options?: BusinessDayOptions) => Date` | تضيف `n` من أيام العمل (`> 0` أو `< 0` أو `0`) في `options.timeZone` مع الحفاظ على التوقيت المحلي عبر تغييرات التوقيت الصيفي ودون تعديل الكائن الأصلي. |
| `businessDaysBetween` | `(start: DateInput, end: DateInput, options?: BusinessDaysBetweenOptions) => number` | تحسب عدد أيام العمل ضمن الفترة نصف المفتوحة `[start, end)` افتراضيًا (`0` عند التساوي، وسالبة عندما يسبق `end` التاريخ `start`)، أو الفترة المغلقة `[start, end]` عند ضبط `options.inclusive: true`. |
| `nextBusinessDay` | `(date: DateInput, options?: BusinessDayOptions) => Date` | تعيد كائن `Date` جديدًا لأول يوم عمل يلي `date` مباشرةً (`addBusinessDays(date, 1, options)`). |
| `previousBusinessDay` | `(date: DateInput, options?: BusinessDayOptions) => Date` | تعيد كائن `Date` جديدًا لآخر يوم عمل يسبق `date` مباشرةً (`addBusinessDays(date, -1, options)`). |
| `useBusinessDays` | `(options?: MaybeRefOrGetter<UseBusinessDaysOptions \| undefined>) => UseBusinessDaysReturn` | تعيد المرجعين المحسوبين `weekend` و`firstDayOfWeek` مع دوال حساب أيام العمل المربوطة بالخيارات التفاعلية. |

```ts
type WorkweekCountry = 'SA' | 'AE' | 'EG' | 'JO' | 'KW' | 'QA' | 'BH' | 'OM' | 'MA'
type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
type DateInput = Date | number | string

interface HolidayRange {
  start: string // 'YYYY-MM-DD' (شامل)
  end: string   // 'YYYY-MM-DD' (شامل)
}

type HolidayInput = string | HolidayRange

interface WeekendOptions {
  weekend?: readonly Weekday[]
}

interface WeekendCheckOptions extends WeekendOptions {
  country?: WorkweekCountry | (string & {})
  timeZone?: string // منطقة IANA الزمنية؛ الافتراضي منطقة بيئة التشغيل
}

interface BusinessDayOptions extends WeekendCheckOptions {
  holidays?: readonly HolidayInput[]
}

interface BusinessDaysBetweenOptions extends BusinessDayOptions {
  inclusive?: boolean // الافتراضي false ([start, end))؛ وعند true تُحتسب [start, end]
}

interface UseBusinessDaysOptions {
  country?: MaybeRefOrGetter<(WorkweekCountry | (string & {})) | undefined>
  weekend?: MaybeRefOrGetter<readonly Weekday[] | undefined>
  holidays?: MaybeRefOrGetter<readonly HolidayInput[] | undefined>
  timeZone?: MaybeRefOrGetter<string | undefined>
}

interface UseBusinessDaysReturn {
  weekend: ComputedRef<Weekday[]>
  firstDayOfWeek: ComputedRef<Weekday>
  isWeekend: (date: DateInput, overrides?: WeekendCheckOptions) => boolean
  isBusinessDay: (date: DateInput, overrides?: BusinessDayOptions) => boolean
  addBusinessDays: (date: DateInput, n: number, overrides?: BusinessDayOptions) => Date
  businessDaysBetween: (start: DateInput, end: DateInput, overrides?: BusinessDaysBetweenOptions) => number
  nextBusinessDay: (date: DateInput, overrides?: BusinessDayOptions) => Date
  previousBusinessDay: (date: DateInput, overrides?: BusinessDayOptions) => Date
}
```

## رمز QR للفاتورة الضريبية (ZATCA) {#zatca}

استورد هذه الدوال من `vue-rtl-kit`. لا تستورد الدوال الأربع المستقلة أي شيء من Vue، وتعمل الصادرات الخمسة كلها دون DOM أو شبكة ولا تضيف أي مكتبة QR. تبني هذه الدوال نص رمز QR في الفاتورة الضريبية السعودية وتقرؤه وفق المرحلة الأولى من «فاتورة» (وسوم TLV من 1 إلى 5)، ولا ترسم الصورة. راجع [دليل رمز QR للفاتورة الضريبية](/ar/guide/zatca) لترتيب البايتات وكل صيغ الإدخال المقبولة ومثال إيصال عربي.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `encodeZatcaQr` | `(invoice: ZatcaInvoice) => string` | تعيد نص Base64 لوسوم TLV من 1 إلى 5. كل طول هو عدد بايتات القيمة بترميز UTF-8. ترمي `RangeError` يذكر كل حقل رمزه `empty` أو `invalid` أو `too-long`، فالنص المُعاد كامل دائمًا. |
| `decodeZatcaQr` | `(base64: string) => DecodedZatcaQr` | تعيد القيم الخمس كما هي مكتوبة تمامًا، وسلسلة فارغة `''` للقيمة غير الموجودة، وقائمة `problems`. لا ترمي استثناء أبدًا. تقبل المسافات البيضاء وغياب علامات الحشو `=` والأبجدية الآمنة للروابط. ولا تُفحص القيم نفسها. |
| `validateVatNumber` | `(value: string) => VatNumberValidationResult` | تتحقق من صيغة رقم التسجيل في ضريبة القيمة المضافة في السعودية (15 رقمًا أولها وآخرها `3`) وتعيد `{ valid, normalized, reason? }`. تُقبل الأرقام العربية الهندية والفارسية والمسافات. ولا تثبت أن الرقم مسجّل. |
| `checkVatConsistency` | `(total: number \| string, vat: number \| string, options?: VatConsistencyOptions) => VatConsistencyResult` | تقارن `vat` بالضريبة التي يتضمنها إجمالي شامل للضريبة، أي `total × rate ÷ (1 + rate)`، وتعيد `{ consistent, expectedVat, difference }`. القيمة الافتراضية لـ `rate` هي `0.15` ولـ `tolerance` هي `0.01` (هللة واحدة، والفرق المساوي لها مقبول). لا ترمي استثناء أبدًا. |
| `useZatcaQr` | `(source: MaybeRefOrGetter<ZatcaInvoiceInput \| null \| undefined>) => UseZatcaQrReturn` | مراجع محسوبة للقراءة فقط (`payload` و`valid` و`problems`) تتابع كائن فاتورة تفاعليًا أو مرجعًا أو دالة جالبة. يجوز أن تكون الحقول ناقصة أو `null`، وتكون `payload` سلسلة فارغة `''` متى كانت `valid` تساوي `false`. لا ترمي استثناء أبدًا. |

```ts
import { checkVatConsistency, decodeZatcaQr, encodeZatcaQr, validateVatNumber } from 'vue-rtl-kit'

const payload = encodeZatcaQr({
  sellerName: 'متجر النور',
  vatNumber: '310122393500003',
  timestamp: '2022-04-25T18:30:00+03:00',
  total: 115,
  vat: 15,
})
decodeZatcaQr(payload).sellerName // 'متجر النور'
decodeZatcaQr(payload).timestamp  // '2022-04-25T15:30:00Z'
decodeZatcaQr(payload).total      // '115.00'

const decoded = decodeZatcaQr('AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA==')
decoded.sellerName // 'Bobs Records'
decoded.vatNumber  // '310122393500003'
decoded.timestamp  // '2022-04-25T15:30:00Z'
decoded.total      // '1000.00'
decoded.vat        // '150.00'
decoded.problems   // []

decodeZatcaQr('AQxCb2Jz').problems[0]       // { code: 'truncated', tag: 1, field: 'sellerName', offset: 0 }
validateVatNumber('٣١٠١٢٢٣٩٣٥٠٠٠٠٣')        // { valid: true, normalized: '310122393500003' }
validateVatNumber('31012239350000')         // { valid: false, normalized: '31012239350000', reason: 'length' }
checkVatConsistency('115.00', '15.00')      // { consistent: true, expectedVat: 15, difference: 0 }
checkVatConsistency(105, 5, { rate: 0.05 }) // { consistent: true, expectedVat: 5, difference: 0 }
```

تكتب `encodeZatcaQr` كل حقل كما يلي، وتطبّق `useZatcaQr` القواعد نفسها.

| الحقل | الوسم | ما يقبله | صيغة الكتابة |
| --- | --- | --- | --- |
| `sellerName` | 1 | سلسلة لا تتجاوز 255 بايتًا بترميز UTF-8 | السلسلة بعد حذف المسافات من طرفيها، من دون أي تغيير آخر |
| `vatNumber` | 2 | سلسلة تقبلها `validateVatNumber` | 15 رقمًا بأرقام ASCII |
| `timestamp` | 3 | كائن `Date`، أو عدد المللي ثانية منذ بداية العدّ (epoch)، أو سلسلة تاريخ ووقت بصيغة ISO 8601. السلسلة الخالية من المنطقة الزمنية تُقرأ بتوقيت السعودية، UTC+03:00 | `YYYY-MM-DDTHH:mm:ssZ` بتوقيت UTC |
| `total` | 4 | عدد أو سلسلة عشرية بأرقام ASCII أو عربية هندية أو فارسية، مع `.` أو `٫` | خانتان عشريتان بأرقام ASCII، مع تقريب النصف بعيدًا عن الصفر |
| `vat` | 5 | مثل `total` | مثل `total` |

لكل مشكلة رمز `code`، والوسم `tag` الذي تخصّه، والحقل `field` للوسوم من 1 إلى 5، وموضع السجل `offset` بالبايت في ما تعيده `decodeZatcaQr`.

| الرمز | مصدر البلاغ | الدلالة |
| --- | --- | --- |
| `'empty'` | `useZatcaQr` و`encodeZatcaQr` | الحقل غير موجود، أو قيمته `null`، أو فارغ. |
| `'invalid'` | `useZatcaQr` و`encodeZatcaQr` | تعذّرت قراءة الرقم الضريبي أو الطابع الزمني أو المبلغ. |
| `'too-long'` | `useZatcaQr` و`encodeZatcaQr` | القيمة أطول من 255 بايتًا بترميز UTF-8، وهو أقصى ما يذكره بايت الطول الواحد. |
| `'base64'` | `decodeZatcaQr` | النص ليس بترميز Base64، ولم يُقرأ منه شيء. |
| `'truncated'` | `decodeZatcaQr` | يذكر السجل عدد بايتات أكبر مما بقي في النص. تتوقف القراءة. |
| `'unknown-tag'` | `decodeZatcaQr` | وسم ليس من الوسوم 1 إلى 5، ومنه وسوم المرحلة الثانية من 6 إلى 9. يُتخطّى السجل. |
| `'duplicate-tag'` | `decodeZatcaQr` | تكرّر الوسم. تبقى القيمة الأولى. |
| `'missing-tag'` | `decodeZatcaQr` | أحد الوسوم من 1 إلى 5 غير موجود. |
| `'invalid-utf8'` | `decodeZatcaQr` | القيمة ليست بترميز UTF-8. تُعاد البايتات الخاطئة على هيئة `U+FFFD`. |

```ts
interface ZatcaInvoice {
  sellerName: string
  vatNumber: string
  timestamp: Date | number | string
  total: number | string
  vat: number | string
}
type ZatcaInvoiceInput = { [Field in keyof ZatcaInvoice]?: ZatcaInvoice[Field] | null }
type ZatcaQrField = keyof ZatcaInvoice

type ZatcaQrProblemCode =
  | 'empty' | 'invalid' | 'too-long'
  | 'base64' | 'truncated' | 'unknown-tag' | 'duplicate-tag' | 'missing-tag' | 'invalid-utf8'
interface ZatcaQrProblem {
  code: ZatcaQrProblemCode
  tag?: number
  field?: ZatcaQrField
  offset?: number
}
interface DecodedZatcaQr {
  sellerName: string
  vatNumber: string
  timestamp: string
  total: string
  vat: string
  problems: ZatcaQrProblem[]
}

type VatNumberInvalidReason = 'empty' | 'characters' | 'length' | 'prefix' | 'suffix'
interface VatNumberValidationResult {
  valid: boolean
  normalized: string
  reason?: VatNumberInvalidReason
}

interface VatConsistencyOptions { rate?: number; tolerance?: number }
interface VatConsistencyResult {
  consistent: boolean
  expectedVat: number
  difference: number
}

interface UseZatcaQrReturn {
  payload: ComputedRef<string>
  valid: ComputedRef<boolean>
  problems: ComputedRef<ZatcaQrProblem[]>
}
```

## أحجام الملفات {#format-file-size}

تنسيق نقي لأحجام الملفات دون أي استيراد من Vue، مبني على `Intl.NumberFormat`، فتأتي أسماء الوحدات وصيغ جمعها وأرقامها من CLDR لا من سلسلة مضمومة يدويًا مثل `(bytes / 1e6).toFixed(1) + ' MB'`. يُحجم عدد البايتات إلى أكبر وحدة تبلغ قيمتها 1 على الأقل؛ يستخدم `si` (الافتراضي) قوى 1000 مع الوحدات المعتمدة من `byte` إلى `petabyte`، ويستخدم `iec` قوى 1024 مع رموز IEC لاتينية محفوظة من اليسار إلى اليمين داخل عزل. راجع [تنسيق أحجام الملفات](/ar/guide/file-sizes) للاطلاع على الدليل الكامل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `formatFileSize` | `(bytes: number \| bigint, options?: FormatFileSizeOptions) => string` | تنسيق عدد بايتات بأسماء وحدات اللغة `locale` وصيغ جمعها وأرقامها (الافتراضي `'en'`). قيمة `standard` هي `'si'` (الافتراضي، قوى 1000، نمط الوحدات في `Intl.NumberFormat`) أو `'iec'` (قوى 1024، رموز لاتينية `B`/`KiB`/`MiB`/`GiB`/`TiB`/`PiB` تُلحق داخل LRI ... PDI). وينطبق `unitDisplay` (`'long'` أو `'short'` أو `'narrow'`) على `si` فقط. والقيمة الافتراضية لـ `maximumFractionDigits` هي 1، وصفر للبايت. ويحتفظ `bigint` بقيمته الدقيقة فوق `Number.MAX_SAFE_INTEGER`. ترمي المدخلات غير الصالحة `TypeError` في التطوير وتعيد `''` في الإنتاج. |

```ts
import { formatFileSize } from 'vue-rtl-kit'

formatFileSize(1_500_000, { locale: 'ar', numberingSystem: 'latn' }) // '1.5 ميغابايت'
formatFileSize(1_500_000, { locale: 'ar-EG', numberingSystem: 'arab' }) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'en', unitDisplay: 'short' }) // '1.5 MB'
formatFileSize(1_572_864, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' }) // '١٫٥ \u2066MiB\u2069'
formatFileSize(BigInt(2) ** BigInt(60), { locale: 'en' }) // '1,152.9 petabytes'
formatFileSize(0, { locale: 'ar-EG', numberingSystem: 'arab' }) // '٠ بايت'
```

### سلوك أحجام الملفات

| الحالة | النتيجة |
| --- | --- |
| اختيار الوحدة | أكبر وحدة تبلغ قيمتها 1 على الأقل: تبقى 999 بايت بالبايت، و1000 هي `1 kilobyte`، و1024 مع `standard: 'iec'` هي `1 KiB`. والبيتابايت (`PiB`) هو السقف؛ فما فوقه يبقى فيه. |
| si | قوى 1000؛ تمرّ القيمة المحجمة عبر `Intl.NumberFormat` بنمط `style: 'unit'` مع الوحدات المعتمدة `byte` و`kilobyte` و`megabyte` و`gigabyte` و`terabyte` و`petabyte`، وهو الذي يختار صيغة الجمع والأرقام. |
| iec | قوى 1024؛ يُنسَّق العدد عبر `Intl.NumberFormat` ويُلحق رمز IEC الموثّق بالأبجدية اللاتينية، مغلفًا بـ LRI ... PDI (`U+2066` / `U+2069`) ليبقى من اليسار إلى اليمين داخل النص العربي. ولا يُستخدم `unitDisplay`. |
| التقريب | القيمة الافتراضية لـ `maximumFractionDigits` (من 0 إلى 20) هي 1، وصفر للبايت. والتقريب نصف بعيدًا عن الصفر؛ والقيمة المقرّبة التي تبلغ حجم الوحدة التالية تُنقل إليها ويُعاد حسابها: فـ999,999 بايت هي `1 megabyte` لا `1,000 kilobytes` أبدًا، و1,048,575 بايت مع `standard: 'iec'` هي `1 MiB`. وعند البيتابايت (`PiB`) تُبقى القيمة كما هي. وتتبع صيغة الجمع العدد بعد التقريب. |
| القيم الصفرية والسالبة | يُكتب الصفر بالبايت (`0 bytes`، `٠ بايت`، `0 B`) ولا يحمل إشارة أبدًا، حتى `-0`. وتحتفظ القيمة السالبة بعلامة السالب الخاصة باللغة مع محرف الاتجاه المصاحب لها، في بداية الرقم. |
| bigint | يُحجم بحساب bigint، فتبقى القيمة الدقيقة فوق `Number.MAX_SAFE_INTEGER`؛ ولا تُحوَّل إلى عدد إلا القيمة المحجمة. |
| المدخلات غير الصالحة | عدد بايتات ليس `number` منتهيًا ولا `bigint`، أو قيمة غير معروفة لـ `standard` أو `unitDisplay`، أو `maximumFractionDigits` ليس عددًا صحيحًا بين 0 و20، أو `locale` ليس سلسلة نصية: `TypeError` في التطوير و`''` في الإنتاج. أما وسم اللغة غير السليم فيعود إلى رمز اللغة فيه ثم إلى `'en'`. |

## رسائل التحقق من صحة النماذج {#validation}

تعرض `validationMessage(code: ValidationCode, params?: ValidationParams, options?: ValidationMessageOptions): string` سبب فشل القاعدة كنص. يربط الجدولان المجمّدان `ENGLISH_MESSAGES` و`ARABIC_MESSAGES` كل رمز بقالب رسالته. لا تحتاج إلى استيراد Vue أو أي مكتبة تحقق. راجع [رسائل التحقق](/ar/guide/validation).

| الرمز | المعاملات |
| --- | --- |
| `required` و`email` و`url` و`pattern` و`integer` و`mismatch` | لا شيء |
| `minLength` و`minItems` و`min` | `{ min: number }` |
| `maxLength` و`maxItems` و`max` | `{ max: number }` |
| `exactLength` | `{ length: number }` |
| `between` | `{ min: number, max: number }` |
| `oneOf` | `{ values: readonly (string \| number)[] }`، قائمة غير فارغة |
| `fileTooLarge` | `{ maxBytes: number }` أو `{ max: number }` بالبايت |

الخيارات هي `locale` (الافتراضي `'en'`) و`numberingSystem` و`field`. تستخدم اللغات العربية نصًا عربيًا وست صيغ للعدد وأرقامًا عربية هندية افتراضيًا، وتستخدم بقية اللغات نصًا إنجليزيًا وأرقامًا غربية. وللامتداد `-u-nu-` الأولوية. تُحذف محارف التحكم بالاتجاه من اسم الحقل والخيارات ثم يُعزل كل منها على حدة. يُرمى `RangeError` للرمز المجهول أو لعدد حروف أو عناصر سالب أو كسري، و`TypeError` للمعامل المفقود أو العدد غير المنتهي. يجوز أن تكون الحدود العددية سالبة.

- تُعيد `createZodErrorMap(options?: ValidationAdapterOptions)` دالة بتوقيع `(issue: ZodIssueLike, ctx: { defaultError: string }) => { message: string }`. تستخدم مسارات مفصولة بنقاط لتحديد التسميات وتعود إلى `ctx.defaultError` للأخطاء غير المدعومة.
- تُعيد `generateVeeMessage(options?: ValidationAdapterOptions)` دالة بتوقيع `(context: VeeMessageContext) => string`. تقرأ `field` و`rule` بمعاملات مرتبة أو مسمّاة. تقبل الدالتان `{ locale?, labels? }` حيث تربط `labels` مفاتيح الحقول بتسمياتها.
- تقبل `useValidationMessages({ locale?, labels? })` قيمًا أو مراجع أو دوال قراءة وتعيد `t(code, params?, field?)` و`errorMap` و`generateMessage`. تقرأ الدوال الثلاث الخيارات عند كل استدعاء، وهي آمنة مع SSR.

## المبالغ {#money}

معلومات العملات ودوالها في `src/money.ts` دون Vue، ولا ترمي أي دالة منها خطأ. راجع [المبالغ بالعملات العربية](/ar/guide/money).

| التصدير | التوقيع | ملاحظات |
| --- | --- | --- |
| `ARAB_CURRENCIES` | `Readonly<Record<string, CurrencyInfo>>` | جدول مجمّد للعملات SAR وAED وEGP وKWD وBHD وOMR وQAR وJOD وIQD وLBP وMAD وDZD وTND وLYD وSDG وYER وSYP وMRU وUSD وEUR. |
| `currencyInfo` | `(code: string) => CurrencyInfo \| null` | بحث لا يميّز حالة الأحرف. |
| `splitMoney` | `(amount: number \| string, code: string) => SplitMoney \| null` | `{ negative, units, subunits }` بأعداد صحيحة من أصغر وحدة، مع تقريب النصف بعيدًا عن الصفر. |
| `roundCash` | `(amount: number \| string, code: string) => number \| null` | تقريب إلى `cashStep` مع تقريب النصف بعيدًا عن الصفر. |
| `formatMoney` | `(amount: number \| string, code: string, options?: FormatMoneyOptions) => string` | تعيد `''` للمبلغ غير الصالح. |
| `parseMoney` | `(text: string, options?: ParseMoneyOptions) => ParsedMoney \| null` | `{ amount, currency, minor, ambiguous }`، و`minor` من النوع `bigint`. |

- `CurrencyInfo`: `{ code, digits, symbolAr, name, subunit, subunitPerUnit, cashStep }`. و`name` و`subunit` من النوع `MoneyNameForms` `{ one, two, few, many }`: المفرد والمثنى والجمع (3–10) والمفرد المنصوب (11–99). تحدد آخر خانتين من العدد الصيغة، وتأخذ المئات المفرد.
- `FormatMoneyOptions`: `locale` (الافتراضي `'ar'`) و`style` (`'symbol'` أو `'code'` أو `'name'` أو `'words'`، والافتراضي `'symbol'`) و`numerals` (`'auto'` أو `'latn'` أو `'arab'`، والافتراضي `'auto'`) و`cash` (الافتراضي `false`). يستخدم `symbol` و`code` الدالة `Intl.NumberFormat` بخانات الجدول. وتُنسَّق العملات المجهولة بخانتين ويعود `name` و`words` فيها إلى `code`.
- `ParseMoneyOptions`: `currency` (تُفترض حين لا يذكر النص عملة أو يذكر اسمًا مشتركًا) و`locale` (الافتراضي `'ar'`، ويحدد معنى `.` أو `,` المنفردة قبل ثلاث خانات). تكون `ambiguous` مساوية `true` حين يخفي اسم مشترك كالريال أو الدينار أو الجنيه أو الليرة أو الدرهم، أو علامة ﷼، البلد؛ ويفضّل التخمين `currency` ثم منطقة اللغة.
- تعيد `useMoney(currency, options?)` الكائن `{ format(amount, options?), parse(text, options?), info, locale }`، و`info` و`locale` قيم computed. تأتي اللغة من `options.locale` أو أقرب `<RtlProvider>` أو `createRtl()` أو `'ar'`، ويُطبَّق نظام الأرقام `latn` أو `arab` المضبوط حين لا تحدد `numerals`. آمنة مع SSR.

## أسماء الملفات {#filenames}

أدوات نقية دون Vue لأسماء الملفات المرفوعة والمنزّلة، ومعها دالة تركيبية آمنة مع SSR. تمنع التضليل بمحرف تجاوز الاتجاه، وتحتفظ بالحروف العربية وغيرها، وتتجنّب أسماء Windows المحجوزة، وتقصّ بالبايتات في UTF-8. وتأتي ثوابت الاتجاه وحذف محارفه من [دوال النص](/ar/guide/text-helpers). راجع [أسماء ملفات آمنة](/ar/guide/filenames) للاطلاع على الدليل الكامل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `inspectFilename` | `(name: string) => FilenameInfo` | تُبلغ عن `base` و`ext` (الامتداد الحقيقي دون النقطة، بعد حذف النقاط والمسافات في النهاية) و`hasBidiOverride` و`hasControlChars` و`reservedOnWindows` و`byteLength` (بايتات UTF-8) و`spoofRisk`. لا ترمي استثناءً ولا تغيّر الاسم. |
| `sanitizeFilename` | `(name: string, options?: SanitizeFilenameOptions) => string` | تحذف محارف الاتجاه ومحارف التحكم ومحارف التنسيق غير المرئية، وتطوي المسافات البيضاء، وتوحّد إلى NFC، وتستبدل `replacement` (الافتراضي `'_'`) بفواصل المسارات (`/` و`\`) والمحارف التي يمنعها Windows أو macOS، وتحذف النقاط والمسافات في البداية والنهاية، وتستخدم `fallback` (الافتراضي `'file'`) إذا لم يبقَ شيء، وتقصّ إلى `maxBytes` (الافتراضي `255`) من بايتات UTF-8 مع الإبقاء على الامتداد، وتضع `replacement` قبل اسم الجهاز المحجوز. والخيار `keepArabic: false` يكتب الأرقام العربية الهندية بأرقام ASCII ويستبدل سلاسل الكتابة العربية الأخرى. لا تعيد `''` أبدًا. |
| `displayFilename` | `(name: string) => string` | النص الذي يُعرض: تُحذف محارف الاتجاه والتحكم، ويُغلَّف الأساس بـ FSI ... PDI والاسم كله بـ LRI ... PDI، فيظهر الامتداد الحقيقي دائمًا في النهاية، على الحافة اليمنى، في قوائم RTL وLTR. تعيد `''` للاسم الفارغ أو المكوّن من نقاط فقط؛ والاسم دون امتداد يصير `FSI base PDI` فقط. |
| `useFileName` | `(source: MaybeRefOrGetter<FileNameSource>, options?: MaybeRefOrGetter<SanitizeFilenameOptions \| undefined>) => UseFileNameReturn` | مراجع محسوبة للقراءة فقط `name` و`safeName` و`display` و`risk` (قيمة `spoofRisk`) و`info` لكائن `File` أو كائن له `name` نصي أو نص أو `null` أو `undefined`. وإذا لم يوجد ملف تكون `safeName` و`display` بالقيمة `''` و`risk` بالقيمة `false`. لا وصول إلى DOM ولا استخدام للكائن العام `File`. |

```ts
import { displayFilename, inspectFilename, sanitizeFilename } from 'vue-rtl-kit'

inspectFilename('invoice_\u202Efdp.exe').spoofRisk // true
sanitizeFilename('invoice_\u202Efdp.exe') // 'invoice_fdp.exe'
sanitizeFilename('تقرير: الربع الأول؟.pdf') // 'تقرير_ الربع الأول؟.pdf'
sanitizeFilename('CON.txt') // '_CON.txt'
displayFilename('invoice_\u202Efdp.exe') // '\u2066\u2068invoice_fdp\u2069.exe\u2069'
```

### سلوك أسماء الملفات

| الحالة | النتيجة |
| --- | --- |
| خطر التضليل | `true` لأي محرف تحكم بالاتجاه (`U+202A`–`U+202E` و`U+2066`–`U+2069` وLRM وRLM وALM)، أو لأساس يخلط بين حروف من اليسار إلى اليمين وحروف من اليمين إلى اليسار، أو لامتداد من اليمين إلى اليسار بجوار حروف من اليسار إلى اليمين، أو لامتداد يخلط اللاتينية بنظام كتابة آخر. أما الأساس العربي مع امتداد لاتيني فليس خطرًا. |
| الأسماء المحجوزة | `CON` و`PRN` و`AUX` و`NUL` و`COM0`–`COM9` و`COM¹`–`COM³` و`LPT0`–`LPT9` و`LPT¹`–`LPT³` و`CONIN$` و`CONOUT$`، بأي حالة أحرف، منفردة أو قبل أي امتداد، مع مسافات قبل أول نقطة أو دونها. |
| حدّ البايتات | لا يقصّ إلا بين وحدات كاملة: نقطة ترميز مع علاماتها المركّبة ومعدّلات الرموز التعبيرية ووسومها، أو تسلسل رموز تعبيرية موصول بـZWJ، أو علم. يُقصَّر الأساس ويبقى الامتداد؛ وإذا لم تتسع ولو وحدة واحدة من الأساس، يُحذف الامتداد كاملًا بدلًا من قصّه. ولا ينتهي القصّ بنقطة أو مسافة ولا ينتج اسمًا محجوزًا. |
| الأسماء الفارغة والمكوّنة من نقاط | تصير `''` و`.` و`..` والأسماء التي تفرغ بعد التنقية `fallback` (`'file'`)؛ وتعيد `displayFilename` القيمة `''`. |
| التوحيد | NFC، بعد حذف محارف التحكم، فتطابق أسماء NFD القادمة من macOS الاسم نفسه مكتوبًا في مكان آخر. |

## الكميات والوحدات {#units}

أدوات نقية دون Vue تقرأ الكمية التي يكتبها الناس وتحوّلها وتكتبها بحسب اللغة، ومعها دالة تركيبية آمنة مع SSR. تغطي 26 معرّف وحدة في ستة أبعاد، منها الفدان المصري والدونم. ويعتمد الملف على `pickForm` من [صيغ الجمع](#plural-counts) و`isolate` من [دوال النص](/ar/guide/text-helpers) و`foldSearchText` من [دوال البحث](#search-helpers)، ولا يضيف أي اعتمادية. راجع [الكميات والوحدات](/ar/guide/units) للاطلاع على الدليل الكامل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `parseQuantity` | `(text: string \| null \| undefined, options?: ParseQuantityOptions \| null) => ParseQuantityResult` | تقرأ عددًا واحدًا تليه وحدة واحدة: `{ ok: true, value, unit, dimension }` أو `{ ok: false, reason }`. تقبل الأرقام الغربية والعربية الهندية والفارسية و`٫` (`U+066B`) و`٬` (`U+066C`) و`−` (`U+2212`) و`°` (`U+00B0`) وعلامات الاتجاه، وتبحث عن الوحدة في جدول مجمّد من الأسماء العربية والاختصارات والصيغ العامية والرموز اللاتينية. لا ترمي استثناءً أبدًا. |
| `convertQuantity` | `(value: number, from: UnitId, to: UnitId) => number` | تحوّل بين وحدتين من بُعد واحد، بالإزاحات في درجات الحرارة، وتقرّب إلى 12 رقمًا معنويًا. ترمي `RangeError` عند وحدة مجهولة أو بُعدين مختلفين أو قيمة ليست عددًا منتهيًا أو درجة حرارة دون الصفر المطلق. |
| `formatQuantity` | `(value: number, unit: UnitId, options?: FormatQuantityOptions) => string` | تكتب القيمة مع وحدتها بحسب `locale` (الافتراضي `'en'`) داخل عزل يونيكود. الوحدات التي يعتمدها `Intl.NumberFormat` تُكتب بنمط الوحدات فيه؛ أما `mg` و`t` و`m2` و`km2` و`ft2` و`kelvin` و`feddan` و`dunam` فتُكتب من الجدولين العربي والإنجليزي في الملف، بصيغ الجمع العربية الست كلها. تعيد `''` إذا لم تكن القيمة عددًا منتهيًا. |
| `useQuantity` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options: UseQuantityOptions) => UseQuantityReturn` | مراجع محسوبة للقراءة فقط `parsed` و`converted` و`formatted` و`error` لنص يُعطى قيمةً أو مرجعًا أو دالة جلب. القيمة الافتراضية للخيار `dimension` هي بُعد `to`، وللخيار `locale` لغة أقرب `<RtlProvider>` أو `createRtl()` ثم `'en'`. لا ترمي استثناءً ولا تلمس DOM. |
| `UNIT_DIMENSIONS` | `Readonly<Record<UnitId, UnitDimension>>` | جدول مجمّد فيه بُعد كل معرّف وحدة. |

```ts
import { convertQuantity, formatQuantity, parseQuantity } from 'vue-rtl-kit'

parseQuantity('٥ كم') // { ok: true, value: 5, unit: 'km', dimension: 'length' }
parseQuantity('3 kilo') // { ok: true, value: 3, unit: 'kg', dimension: 'mass' }
parseQuantity('3 kilo', { dimension: 'length' }) // { ok: true, value: 3, unit: 'km', dimension: 'length' }
parseQuantity('1 m 80 cm') // { ok: false, reason: 'syntax' }
convertQuantity(5, 'km', 'mi') // 3.10685596119
convertQuantity(2.5, 'feddan', 'm2') // 10502.075
convertQuantity(70, 'fahrenheit', 'celsius') // 21.1111111111
formatQuantity(5, 'km') // '\u20665 km\u2069'
formatQuantity(3, 'feddan', { locale: 'ar-EG' }) // '\u2067٣ أفدنة\u2069'
formatQuantity(-5, 'celsius', { locale: 'ar' }) // '\u2067\u061C-٥°م\u2069'
```

### معرّفات الوحدات

| البعد | معرّفات الوحدات | ملاحظات |
| --- | --- | --- |
| `length` | `mm`, `cm`, `m`, `km`, `in`, `ft`, `mi` | `in` تساوي 0.0254 متر و`ft` تساوي 0.3048 متر و`mi` تساوي 1609.344 مترًا. |
| `mass` | `mg`, `g`, `kg`, `t`, `lb` | `t` هو الطن المتري؛ و`lb` يساوي 0.45359237 كيلوغرام. |
| `volume` | `ml`, `l` | |
| `area` | `m2`, `km2`, `ha`, `ft2`, `feddan`, `dunam` | `feddan` يساوي 4200.83 مترًا مربعًا (مصر)؛ و`dunam` يساوي 1000 متر مربع. |
| `speed` | `km/h`, `m/s`, `mph` | |
| `temperature` | `celsius`, `fahrenheit`, `kelvin` | تُحوَّل بالإزاحات؛ ولا شيء دون الصفر المطلق. |

### سلوك الكميات

| الحالة | النتيجة |
| --- | --- |
| الأسباب | `'empty'`: مسافات وعلامات اتجاه فقط، أو `null` أو `undefined`. `'syntax'`: ليس عددًا واحدًا تليه وحدة واحدة (`km` و`1 m 80 cm` و`2,5 km`)، أو فيه تضمين أو تجاوز للاتجاه. `'unit'`: عدد وحدته مفقودة أو مجهولة أو من بُعد آخر (`5` و`5 parsecs`). `'range'`: درجة حرارة دون الصفر المطلق (`-300 celsius`) أو عدد أكبر مما يسعه النوع `number`. |
| الأعداد | `.` أو `٫` للكسور العشرية؛ و`,` أو `٬` بين مجموعات من ثلاثة أرقام فقط؛ و`-` أو `−` أو `+` اختياريًا. لا أُسس ولا كسور. والصفر والقيم السالبة كميات. |
| `dimension` | يختار بين الصيغ التي تسمّي وحدتين ويقيّد النتيجة. `kilo` و`كيلو` هما `kg`، و`km` مع `'length'`؛ و`مللي` هي `mm`، و`ml` مع `'volume'`؛ و`م` هي `m`، و`celsius` مع `'temperature'`. |
| الأسماء العربية دون عدد | الاسم العربي المفرد وحده يساوي 1 (`متر`) والمثنى يساوي 2 (`فدانان`)، كما يكتبهما `Intl`. أما الرموز والاختصارات والأسماء اللاتينية فلا بد لها من عدد. |
| صيغ الجمع العربية | تختار الوحدات التي يكتبها الملف بنفسه واحدة من ست صيغ بالدالة `pickForm()`: `٠ فدان` و`فدان` و`فدانان` و`٣ أفدنة` و`١١ فدانًا` و`١٠٠ فدان`. |
| الأرقام | عربية هندية للغات العربية وغربية لغيرها، كما في `pageLabel()`؛ ويغيّر `numberingSystem` ذلك، وامتداد `-u-nu-` في وسم اللغة يغلب الاثنين. |
| الاتجاه | RLI ... PDI إذا احتوى الناتج على حروف عربية أو عبرية، وLRI ... PDI في غير ذلك، فتبقى `5` على يسار `km` في `5 km` داخل فقرة RTL. وتحتفظ الكمية العربية السالبة بإشارتها ورقمها: `-1 m` تُكتب `\u061C-١ متر`. |
| رحلة العودة | تقرأ `parseQuantity` ما تكتبه `formatQuantity` لكل وحدة، بالعربية والإنجليزية، بالعرض القصير والطويل. |
| الخيارات غير الصالحة | ترمي `formatQuantity` الخطأ `RangeError` عند وحدة مجهولة، وما يرميه `Intl.NumberFormat` عند `locale` أو `numberingSystem` أو `unitDisplay` غير صالح. وتبلغ `useQuantity` عن `to` المجهولة بالقيمة `error: 'unit'` وتبقى `formatted` بالقيمة `''`. |

## استيراد CSV {#csv-import}

استورد هذه الدوال من `vue-rtl-kit`. الدوال الأربع المستقلة نقية وخالية من Vue، وتعمل الصادرات الخمس كلها دون DOM أو شبكة ودون أي اعتمادية إضافية، ولا ترمي استثناءً عند المدخل غير الصالح. راجع [دليل استيراد CSV](/ar/guide/csv-import) للاطلاع على ترتيب كشف الترميز وجدولَي الفواصل وتطبيع العناوين وكل رموز الأخطاء ونموذج استيراد في Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `decodeCsvBytes` | `(bytes: CsvBytes, options?: DecodeCsvOptions) => DecodedCsv` | تفكّ ترميز بايتات ملف CSV وتذكر الترميز المستخدم. الترتيب: `options.encoding` إن أُعطي، ثم علامة ترتيب البايتات (`'utf-8'` أو `'utf-16le'` أو `'utf-16be'`)، ثم `'utf-8'` إن كانت البايتات UTF-8 صحيحًا، ثم `options.fallback` (الافتراضي `'windows-1256'`، وهو ترميز Excel العربي). تستخدم `TextDecoder` في بيئة التشغيل، والنص المُعاد في `text` خالٍ من علامة ترتيب البايتات. |
| `parseArabicCsv` | `(text: string, options?: ParseCsvOptions) => ParsedCsv` | تحلّل نص CSV إلى `{ headers, rows, delimiter, errors, rowNumbers }`. تستنتج الفاصل من صف العناوين بين `,` و`;` وعلامة الجدولة والفاصلة العربية `،` ما لم يُعطَ `options.delimiter`، وتقرأ الحقول بين علامتي تنصيص بما فيها من فواصل أسطر وعلامات تنصيص مكررة، وتزيل محارف الاتجاه والمسافات الخارجية من كل خلية، وتحذف الصفوف الفارغة، وتكمّل الصفوف القصيرة. وتُجمع المشكلات في `errors` مع رقم صف الملف بدءًا من 1. |
| `matchHeaders` | `<S extends CsvSchema>(headers: readonly string[], schema: S) => HeaderMatch<keyof S & string>` | تربط مفاتيح المخطط بالأعمدة عبر أسمائها العربية أو الإنجليزية بعد حذف التشكيل والتطويل ومحارف الاتجاه والمسافات و`_` و`-`، وتوحيد أشكال الألف والياء والتاء المربوطة، وتصغير الحروف اللاتينية. تعيد رقم العمود (يبدأ من الصفر) لكل مفتاح (`-1` عند غيابه)، والمفاتيح المطلوبة الناقصة في `missing`، والعناوين غير المعروفة كما كُتبت في `unknown`. |
| `toNumber` | `(cell: string \| number \| null \| undefined) => number \| null` | تقرأ الخلية عددًا: تحوّل الأرقام العربية الهندية والفارسية، والفاصل العشري العربي (`٫`) وفاصل الآلاف (`٬`)، والتجميع الغربي والأوروبي، وعلامة السالب في أول العدد أو آخره، والقوسين المحاسبيين. تعيد `null` لكل ما ليس عددًا. |
| `useCsvImport` | `<S extends CsvSchema>(schema: MaybeRefOrGetter<S>, options?: MaybeRefOrGetter<UseCsvImportOptions \| undefined>) => UseCsvImportReturn<S>` | تقرأ كائن `File` أو `Blob` عبر `load(file)` وتعرض المراجع المحسوبة للقراءة فقط `status` و`error` و`encoding` و`delimiter` و`headers` و`mapping` و`preview` (أول `previewRows` صفًّا، والافتراضي `10`) و`rows` و`errors`، إضافة إلى `reset()`. لا يُرفض وعد `load` أبدًا، وتُهمل القراءة الأقدم إذا انتهت متأخرة. آمنة مع SSR بلا أي وصول إلى DOM على الخادم. |

```ts
type CsvBytes = ArrayBuffer | Uint8Array | ArrayLike<number>
type CsvEncoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'windows-1256' | (string & {})

interface DecodeCsvOptions {
  encoding?: string
  fallback?: string
}

interface DecodedCsv {
  text: string
  encoding: CsvEncoding
}

interface ParseCsvOptions { delimiter?: string }

type CsvParseErrorCode = 'empty' | 'unclosed-quote' | 'invalid-quote' | 'too-many-fields'

interface CsvParseError {
  row: number
  code: CsvParseErrorCode
}

interface ParsedCsv {
  headers: string[]
  rows: string[][]
  delimiter: string
  errors: CsvParseError[]
  rowNumbers: number[]
}

interface CsvColumn<T = unknown> {
  names?: string | readonly string[]
  required?: boolean
  parse?: (cell: string) => T
}

type CsvColumnSpec = string | readonly string[] | CsvColumn
type CsvSchema = Readonly<Record<string, CsvColumnSpec>>

interface HeaderMatch<K extends string = string> {
  columns: Record<K, number>
  missing: K[]
  unknown: string[]
}

type CsvValue<C> = C extends string | readonly string[]
  ? string
  : C extends { readonly parse: (cell: string) => infer T }
    ? T
    : 'parse' extends keyof C ? unknown : string

type CsvRecord<S extends CsvSchema = CsvSchema> = {
  -readonly [K in keyof S]: CsvValue<S[K]>
}

type CsvRowErrorCode = CsvParseErrorCode | 'required' | 'invalid'

interface CsvRowError<K extends string = string> {
  row: number
  code: CsvRowErrorCode
  key?: K
}

interface CsvRow<S extends CsvSchema = CsvSchema> {
  row: number
  values: CsvRecord<S>
}

type CsvImportStatus = 'idle' | 'reading' | 'ready' | 'error'

interface UseCsvImportOptions extends DecodeCsvOptions, ParseCsvOptions {
  previewRows?: number
}

interface UseCsvImportReturn<S extends CsvSchema = CsvSchema> {
  status: ComputedRef<CsvImportStatus>
  error: ComputedRef<unknown>
  encoding: ComputedRef<CsvEncoding | undefined>
  delimiter: ComputedRef<string | undefined>
  headers: ComputedRef<string[]>
  mapping: ComputedRef<HeaderMatch<keyof S & string>>
  preview: ComputedRef<CsvRow<S>[]>
  rows: ComputedRef<CsvRow<S>[]>
  errors: ComputedRef<CsvRowError<keyof S & string>[]>
  load: (file: Blob | null | undefined) => Promise<void>
  reset: () => void
}
```

## تصدير CSV {#csv-export}

استورد هذه الدوال من `vue-rtl-kit`. الدالتان `toCsv` و`csvDelimiterFor` نقيتان وخالية من Vue؛ ولا تلمس `downloadCsv` DOM إلا عند استدعائها في متصفح وتكون لا شيء على الخادم. ولا تضيف أيٌّ منها اعتمادية أو استدعاء شبكة، ويعود النص عبر [`parseArabicCsv`](#csv-import) بالخلايا نفسها. راجع [دليل تصدير CSV](/ar/guide/csv-export) للاطلاع على جدول فواصل اللغات وحماية الصيغ والأصفار البادئة المحفوظة نصًا وزر تصدير في Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `toCsv` | `(rows: readonly CsvExportRow[], options?: CsvExportOptions) => string` | تكتب الصفوف (كائنات أو مصفوفات) بصيغة RFC 4180 CSV مع علامة ترتيب بايتات UTF-8 افتراضيًا ليقرأ Excel العربية. وتختار `columns` المفاتيح وترتّبها بعناوين عربية أو إنجليزية؛ وافتراضي `delimiter` هو `csvDelimiterFor(locale)` عند إعطاء `locale` وإلا `','`؛ وافتراضي `eol` هو `'\r\n'`. وتنصّص الخلية التي تحوي الفاصل أو علامة تنصيص أو CR أو LF؛ وتحمي بادئات الصيغ `=` و`+` و`-` و`@` والجدولة وCR بعلامة اقتباس بادئة ما لم تكن القيمة عددًا أو عمودًا `numeric` أو نصًا عشريًا بسيطًا؛ وتُبقي مفاتيح `keepAsText` نصًا مسبوقًا بجدولة ومنصّصًا لتسلم الأصفار البادئة؛ وتكتب `Date` بصيغة ISO 8601 و`null`/`undefined` خليةً فارغة. |
| `csvDelimiterFor` | `(locale?: string) => string` | فاصل الحقول الذي يتوقعه Excel بتلك اللغة: `';'` حيثما كان الفاصل العشري فاصلةً (بما فيها الفاصل العشري العربي `٫`، U+066B)، وإلا `','`. والوسم غير الصالح أو بيئة تشغيل بلا تلك اللغة يرجعان إلى `','`؛ ومن دون معامل تُستخدم لغة بيئة التشغيل الافتراضية. |
| `downloadCsv` | `(filename: string, csv: string) => boolean` | تحفظ النص عبر `Blob` ‏(`text/csv;charset=utf-8`) وعنوان مؤقت باسم ملف مُنقّى يحتفظ بالحروف العربية ويحذف فواصل المسار والمحارف غير المسموحة ومحارف التحكم والاتجاه، ويضمن `.csv`. وتعيد `true` عند الإطلاق و`false` على الخادم حيث تكون لا شيء. |
| `useCsvExport` | `(rows: MaybeRefOrGetter<readonly CsvExportRow[] \| null \| undefined>, options?: MaybeRefOrGetter<CsvExportOptions \| undefined>) => UseCsvExportReturn` | مرجع محسوب `csv` للقراءة فقط لنص التصدير مع `download(filename?)` (الافتراضي `'export.csv'`) التي تكون لا شيء على الخادم. ويقبل الصفوف والخيارات قيمةً أو مرجعًا أو دالة جلب ويُعاد حساب `csv` عند التغيّر؛ آمنة مع SSR بلا وصول إلى DOM أثناء الإعداد. |

```ts
type CsvExportRow = Record<string, unknown> | readonly unknown[]

interface CsvExportColumn {
  key: string | number
  header?: string
  numeric?: boolean
  text?: boolean
}

type CsvExportColumnSpec = string | number | CsvExportColumn

interface CsvExportOptions {
  columns?: readonly CsvExportColumnSpec[]
  delimiter?: string
  bom?: boolean
  eol?: string
  locale?: string
  guardFormulas?: boolean
  keepAsText?: readonly (string | number)[]
}

interface UseCsvExportReturn {
  csv: ComputedRef<string>
  download: (filename?: string) => boolean
}
```

## إدخال الأرقام {#number-input}

دوال مساعدة خالصة لإدخال الأرقام في `src/numberinput.ts` مع الدالة التركيبية `useNumberInput`. راجع [دليل إدخال الأرقام الموطّنة](/ar/guide/number-input) لأنظمة الأرقام والفواصل العربية وخوارزمية المؤشر ومثال حقل السعر.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `normalizeNumericInput` | `(text: string, options?: NormalizeNumericInputOptions) => NormalizedNumericInput` | توحيد الأرقام الغربية والعربية الهندية والفارسية وأرقام اللغة والفاصلتين (`٫` و`٬`) إلى صيغة ASCII معيارية `{ value, text, valid }` دون إطلاق استثناء. |
| `formatWhileTyping` | `(text: string, caret: number, options?: FormatWhileTypingOptions) => FormattedTypingResult` | إدراج فواصل الآلاف للغة بنظام الأرقام المختار وإعادة `{ text, caret, value, valid }` دون قفز المؤشر. |
| `useNumberInput` | `(model: NumberInputModel, options?: MaybeRefOrGetter<UseNumberInputOptions \| undefined>) => UseNumberInputReturn` | ربط مرجع `Ref<number \| null>` عبر `v-bind="inputProps"` مع التنسيق الحي، وتنظيف اللصق المختلط، وحصر `min`/`max` عند `blur`، وعزل الاتجاه، والأمان مع SSR. |

```ts
type NumberInputModel = Ref<number | null> | Ref<number | null | undefined>

interface NormalizeNumericInputOptions {
  locale?: string
  numberingSystem?: NumberingSystem
  allowNegative?: boolean
  maxFractionDigits?: number
}

interface NormalizedNumericInput {
  value: number | null
  text: string
  valid: boolean
}

interface FormatWhileTypingOptions extends NormalizeNumericInputOptions {
  useGrouping?: boolean
}

interface FormattedTypingResult extends NormalizedNumericInput {
  caret: number
}

interface UseNumberInputOptions extends FormatWhileTypingOptions {
  min?: number
  max?: number
}

interface NumberInputProps {
  type: 'text'
  inputmode: 'decimal' | 'numeric'
  dir: 'ltr'
  style: { direction: 'ltr', unicodeBidi: 'isolate' }
  value: string
  onInput: (event: Event) => void
  onPaste: (event: ClipboardEvent) => void
  onBlur: (event?: FocusEvent) => void
}

interface UseNumberInputReturn {
  inputRef: Ref<HTMLInputElement | null>
  displayValue: Ref<string>
  valid: ComputedRef<boolean>
  inputProps: ComputedRef<NumberInputProps>
}
```

## شريط تمرير القيم {#range-slider}

توفّر `useRangeSlider` خصائص ربط لشريط تمرير مخصّص بمقبض واحد أو مقبضين. يمكنها حساب الخصائص والأنماط الأولية أثناء العرض على الخادم، بينما تُقرأ أبعاد المسار ويُدار التركيز في المتصفّح. راجع [دليل شريط تمرير القيم](/ar/guide/range-slider) لمعرفة الوسوم وأنماط CSS.

### خيارات `useRangeSlider`

| الخيار | النوع | الافتراضي | الوصف |
| --- | --- | --- | --- |
| `modelValue` | `Ref<T> \| (() => T)` | مطلوب | `T` عدد أو زوج `[low, high]` يمكن أن يكون للقراءة فقط. ينتج عن العدد مقبض واحد وعن الزوج مقبضان. أبقِ القيم مرتّبة عدديًا في RTL وLTR. |
| `onUpdate` | `(value) => void` | — | تُستدعى عند التغيير بعدد أو زوج جديد حسب شكل النموذج. في غيابها تحدّث الدالة التركيبية المرجع القابل للكتابة مباشرةً؛ مرّرها لتحديث نموذج للقراءة فقط أو نموذج يُقرأ بدالة جالبة. |
| `min` و`max` | `number` | مطلوبان | حدّان منتهيان ومرتّبان بفارق منتهٍ (`max - min`). عند تساويهما تعرض الدالة الحد المشترك ولا يمكن تغيير القيمة. |
| `step` | `number` | `1` | مقدار موجب ومنتهٍ للخطوات بدءًا من `min`. يظلّ `max` قيمة متاحة حتى لو وقع بين خطوتين. |
| `largeStep` | `number` | `10 * step` | مقدار التغيير بمفتاحَي Page Up وPage Down قبل التقريب إلى إحدى خطوات المسار. |
| `minGap` | `number` | `0` | أصغر فرق بين المقبضين بوحدات القيمة نفسها؛ يُحصر بين `0` و`max - min`. |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` | تزداد القيم الأفقية من بداية السطر، والرأسية من الأسفل في كلا الاتجاهين. |
| `dir` | `Direction` | اتجاه النطاق ثم اتجاه اللغة | يتقدّم الاتجاه الصريح على أقرب اتجاه محقون، ويُستنتج الاتجاه من اللغة عند غيابهما. |
| `locale` | `string` | لغة النطاق ثم `'en'` | لغة نص القيمة والمرجع الاحتياطي للاتجاه. |
| `disabled` | `boolean` | `false` | يمنع تفاعل المؤشر ولوحة المفاتيح ويخرج المقابض من ترتيب Tab. |

تقبل الخيارات مراجع أو دوال جالبة باستثناء `onUpdate`، ويلزم استخدام أحدهما لـ`modelValue`. يقيّد النوع `UseRangeSliderOptions<T>` شكل النموذج بالنوع `RangeSliderValue = number | readonly [low: number, high: number]`.

### القيمة المُعادة

| العضو | النوع | طريقة الربط |
| --- | --- | --- |
| `trackRef` | `Ref<HTMLElement \| null>` | استخدمه مرجع قالب على عنصر المسار. |
| `trackProps` | `ComputedRef<SliderTrackProps>` | اربطه عبر `v-bind` بالعنصر نفسه. يوفّر `dir` و`onPointerdown`، وتكون قيمة `style` هي `{ touchAction: 'none' }` ما دام مفعّلًا. الضغط على المسار يحرّك أقرب مقبض. |
| `thumbs` | `ComputedRef<SliderThumbProps[]>` | اربط كل عنصر كاملًا عبر `v-bind`: ‏`role="slider"` و`tabindex` و`aria-valuemin` و`aria-valuemax` و`aria-valuenow` و`aria-valuetext` الموطّنة و`aria-orientation` و`aria-disabled`، إلى جانب `onKeydown` و`onPointerdown`. أضف تسمية ميسّرة لكل مقبض. |
| `fillStyle` | `ComputedRef<SliderStyle>` | اربطه بالتعبئة الزخرفية. تمتدّ من الحد الأدنى إلى القيمة في حالة المقبض الواحد، وبين القيمتين في حالة المقبضين. |
| `thumbStyle(index)` | `SliderStyle` | يعيد كائن أنماط عاديًا يحدّد موضع المقبض على المحور الرئيسي. |

اضبط المسار على `position: relative`، والتعبئة والمقابض على `position: absolute`. يستخدم `SliderStyle` مفاتيح CSS بصيغة camelCase: ‏`insetInlineStart` و`inlineSize` (للتعبئة فقط) أفقيًا، أو `insetBlockEnd` و`blockSize` (للتعبئة فقط) رأسيًا. حدّد الحجم والمحاذاة على المحور العرضي بنفسك. في حالة المقبضين، تراعي حدود ARIA قيمة المقبض الآخر والفاصل بينهما، لا حدَّي المسار وحدهما.

### الدوال المستقلة عن Vue

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `valueToRatio` | `(value: number, options: SliderOptions) => number` | تحصر القيمة وتقرّبها إلى خطوة عند طلب ذلك، ثم تحوّلها إلى نسبة بين `0` و`1`. |
| `ratioToValue` | `(ratio: number, options: SliderOptions) => number` | تحصر النسبة بين `0` و`1`، وتحسب القيمة بين الحدَّين، وتقرّبها إلى خطوة عند طلب ذلك. تصل النسبة `1` إلى `max` حتى لو وقع بين خطوتين. |
| `pointerToRatio` | `(point: SliderPointer, rect: SliderRect, options: PointerToRatioOptions) => number` | تحوّل إحداثيات المؤشر (`clientX` و`clientY`) وأبعاد المسار (`left` و`top` و`width` و`height`) إلى نسبة محصورة، بدءًا من بداية السطر أفقيًا أو من الأسفل رأسيًا. |
| `sliderKey` | `(key: string, value: number, options: SliderKeyOptions) => number \| null` | تحسب القيمة الجديدة حسب المفتاح، أو تعيد `null` لمفتاح غير معنيّ. يتبع السهمان الأيمن والأيسر `dir`، ويزيد السهم الأعلى القيمة ويقلّلها الأسفل. ينقل Home وEnd إلى الحدَّين، ويغيّر Page Up وPage Down القيمة بمقدار `largeStep`. |
| `formatSliderValue` | `(value: number, options?: FormatSliderValueOptions) => string` | تنسّق نص القيمة حسب اللغة، والافتراضي الإنجليزية. تستخدم اللغات العربية الأرقام العربية الهندية افتراضيًا. تقبل الخيارات `locale` وخيارات `Intl.NumberFormatOptions`. |

يأخذ `SliderOptions` الشكل `{ min: number; max: number; step?: number }`. تستعمل دالتا التحويل قيمًا متّصلة عند حذف `step`. عند `min === max`، تعيد `valueToRatio` القيمة `0` وتعيد `ratioToValue` القيمة `min`. ترمي الدالتان `RangeError` عند تمرير حدّ غير صالح، أو خطوة غير موجبة أو غير منتهية، أو `NaN` للقيمة أو النسبة. يضيف `SliderKeyOptions` خيار `dir` المطلوب و`largeStep` الاختياري؛ وعلى خلاف دالتَي التحويل، تستخدم `sliderKey` خطوة افتراضية تساوي `1`. يأخذ `PointerToRatioOptions` الشكل `{ dir: Direction; orientation: SliderOrientation }`.

## إدخال الوقت {#time-input}

دوال مساعدة خالصة لا تعتمد على Vue لوقت اليوم في `src/timeinput.ts` (لا تستورد إلا دوال `Intl` ودوال الاتجاه) مع الدالة التركيبية `useTimeInput`. راجع [دليل إدخال الوقت](/ar/guide/time-input) لكل الصيغ المقبولة وكلمات أوقات اليوم ومثال حقل موعد بالعربية.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `parseTimeInput` | `(text: string, options?: ParseTimeInputOptions) => ParseTimeInputResult` | تقرأ الوقت المكتوب إلى `{ ok: true, hour, minute, second, text24 }` أو `{ ok: false, reason }` حيث `reason` إحدى `'empty'` أو `'syntax'` أو `'range'` أو `'ambiguous'`. تحذف محارف التحكم بالاتجاه، وتقرأ الأرقام العربية الهندية والفارسية والمختلطة، والمسافة غير القابلة للكسر وضيّقتها، والفواصل `:` و`٫` (U+066B) و`.`، والصيغة المختصرة `330` و`1530`، وAM/PM بالنقاط أو دونها، و`ص`/`م`، وكلمات أوقات اليوم من الصباح إلى الليل. لا ترمي استثناءً أبدًا. |
| `formatTimeOfDay` | `(time: TimeOfDay, options?: FormatTimeOfDayOptions) => string` | تكتب الوقت عبر `Intl.DateTimeFormat` بتوقيت UTC: بنظام الساعات الخاص باللغة ما لم يفرض `hour12` غيره، وبالأرقام العربية الهندية للغات العربية ما لم يحمل الوسم `-u-nu-` (مثل `pageLabel`)، ومع الثواني فقط عند تمرير `time.second`، و`24:00` بنظام 24 ساعة، داخل FSI … PDI ما لم تمرّر `isolate: false`. تعيد `''` للوقت غير الصالح. |
| `stepTime` | `(time: TimeOfDay, options: StepTimeOptions) => Required<TimeOfDay>` | تنقل الوقت `delta` خطوة طول كل منها `step` (افتراضيًا `1`) دقيقة أو ساعة على شبكة تبدأ من منتصف الليل. تنتقل الدقائق إلى الساعة، ويلتقط الوقت الواقع خارج الشبكة أقرب نقطة في اتجاه الحركة. مع `wrap` (افتراضيًا `true`) يلتف حول منتصف الليل، ومع `wrap: false` يتوقف عند أول نقطة أو آخرها. |
| `useTimeInput` | `(text: TimeInputModel, options?: UseTimeInputOptions) => UseTimeInputReturn` | مراجع محسوبة `value` و`isValid` و`error` و`inputAttrs` (`dir="auto"` و`aria-invalid`)، ومرجع `announcement` لمنطقة `aria-live`، ومعالجا `onBlur`/`onKeydown`. تأتي اللغة من `options.locale` ثم من لغة أقرب `<RtlProvider>` أو `createRtl()` ثم `'en'`. لا تصل إلى DOM، فهي آمنة مع SSR. |

```ts
import { formatTimeOfDay, parseTimeInput, stepTime } from 'vue-rtl-kit'

parseTimeInput('٣:٣٠ م') // { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('3.30') // { ok: true, hour: 3, minute: 30, second: 0, text24: '03:30' }
parseTimeInput('10:60') // { ok: false, reason: 'range' }
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: false }) // '٣:٣٠ م'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-MA' }) // '\u2068١٥:٣٠\u2069'
stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15, wrap: false }) // { hour: 23, minute: 45, second: 0 }
```

### سلوك إدخال الوقت

| الحالة | النتيجة |
| --- | --- |
| العلامات | `am` و`a.m.` و`a.m` و`AM` و`ص` للصباح، و`pm` و`p.m.` و`م` للمساء، ملتصقة (`3pm` و`٣م`) أو بعد مسافة. `12 AM` هي `00:00` و`12 PM` هي `12:00`، و`0` مع علامة تُقرأ مثل `12` (نظام h11). والعلامة مع ساعة أكبر من 12 خطأ `'range'`. |
| كلمات أوقات اليوم | الصباح (`morning` و`صباحًا` و`الصبح` و`فجرًا`) قبل الظهر؛ والظهر (`noon` و`ظهرًا`) بعد الظهر إلا 10 و11؛ والعصر (`afternoon` و`عصرًا` و`بعد الظهر`) والمساء (`evening` و`مساءً`) بعد الظهر؛ والليل (`night` و`midnight` و`ليلًا` و`بالليل`) مع 12 أو 1–5 فجرًا ومع 6–11 بعد الظهر. يُتجاهل التشكيل والتطويل. |
| دون علامة | الساعات 0–23 بنظام 24 ساعة. ومع `hour12` تبقى الساعات 13–23 و0 كذلك، أما الساعة 1–12 فتأخذ `defaultMeridiem` أو تكون `'ambiguous'`. |
| الصيغة المختصرة | ثلاثة أرقام أو أربعة تعني `H:mm` أو `HH:mm` (`330` و`0930` و`1530`)، وخمسة أو ستة تضيف الثواني وتحتاج إلى `allowSeconds`. |
| خارج النطاق | الدقائق والثواني فوق 59، والساعات فوق 23، و`24:00` دون `allowEndOfDay` (أو `24:01` معه) خطأ `'range'`. ويُبلَّغ عن النطاق قبل الالتباس. |
| خطأ الصيغة | الفاصل وحده، والدقائق الناقصة أو ذات الرقم الواحد (`3:` و`3:5`)، والثواني دون `allowSeconds`، والعلامة وحدها، وأي نص آخر: `'syntax'`. |
| لوحة المفاتيح | السهمان للأعلى وللأسفل يغيّران `step` دقيقة، وPageUp/PageDown ساعة، ويلتفّان حول منتصف الليل. تُتجاهل المفاتيح ما دام النص ليس وقتًا، وأثناء التركيب بمحرر IME (`isComposing` أو `keyCode` 229)، ومع Alt أو Ctrl أو Meta أو Shift، وللأحداث المعالجة مسبقًا. |

## رموز التحقق وأرقام PIN {#otp}

دوال خالصة مستقلة عن Vue لرموز التحقق وأرقام PIN في `src/otp.ts` مع الدالة التركيبية `useOtpInput`. تسير خانات الرمز المقسّمة دائمًا من اليسار إلى اليمين (`OTP_BOX_DIRECTION = 'ltr'`، و`dir="ltr"` على الحاوية وكل خانة) حتى في الصفحات العربية. راجع [دليل رموز التحقق وأرقام PIN](/ar/guide/otp) لأمثلة رسائل SMS العربية ونموذج الخانات المقسّمة في Vue.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `OTP_BOX_DIRECTION` | `'ltr'` | قاعدة الاتجاه البصري الموثّقة لخانات رموز التحقق وPIN المقسّمة: `'ltr'` دائمًا حتى داخل صفحات ونماذج RTL. |
| `extractCode` | `(text: string, options?: ExtractCodeOptions) => string \| null` | استخراج أول تتابع من `length` أرقام بالضبط (الافتراضي `6`) بأي نظام أرقام عشري في Unicode (`\p{Nd}`) مع السماح بالمسافات والشرطات ومحارف الاتجاه بين الأرقام؛ تعيد أرقام ASCII أو `null` دون إطلاق استثناء. |
| `normalizeCodeInput` | `(value: string, options?: NormalizeCodeInputOptions) => string` | الإبقاء على المحارف المسموح بها فقط (الأرقام، إضافةً إلى `A–Z`/`a–z` عند `allowLetters: true`)، وتحويل كل أنظمة الأرقام إلى ASCII، والاقتطاع إلى `length` عند تحديده؛ لا تطلق استثناء. |
| `useOtpInput` | `(model: OtpInputModel, options?: MaybeRefOrGetter<UseOtpInputOptions \| undefined>) => UseOtpInputReturn` | إدارة `N` خانات مقسّمة عبر `containerProps` و`boxes`: تقديم التركيز عند الكتابة، والرجوع عند `Backspace` في خانة فارغة، وحركة الأسهم بالترتيب البصري بغض النظر عن اتجاه الصفحة، واللصق في أي خانة عبر `extractCode`، وضبط `inputmode="numeric"` و`autocomplete="one-time-code"` على الخانة الأولى و`dir="ltr"` وتسمية `aria-label` مترجمة، واستدعاء `onComplete` مرة واحدة، مع الأمان مع SSR. |

```ts
type OtpInputModel = Ref<string> | Ref<string | undefined>

interface ExtractCodeOptions {
  length?: number
}

interface NormalizeCodeInputOptions {
  length?: number
  allowLetters?: boolean
}

interface UseOtpInputOptions {
  length?: number
  autoSubmit?: boolean
  onComplete?: (code: string) => void
  allowLetters?: boolean
  locale?: string
  ariaLabel?: (position: number, length: number) => string
}

interface OtpBoxProps {
  ref: (el: Element | ComponentPublicInstance | null) => void
  type: 'text'
  inputmode: 'numeric' | 'text'
  autocomplete?: 'one-time-code'
  dir: 'ltr'
  'aria-label': string
  value: string
  onInput: (event: Event) => void
  onKeydown: (event: KeyboardEvent) => void
  onPaste: (event: ClipboardEvent) => void
  onFocus: (event: FocusEvent) => void
}

interface OtpContainerProps {
  role: 'group'
  dir: 'ltr'
}

interface UseOtpInputReturn {
  values: ComputedRef<string[]>
  boxes: ComputedRef<OtpBoxProps[]>
  containerProps: OtpContainerProps
  complete: ComputedRef<boolean>
  focus: (index?: number) => void
  clear: (focusFirst?: boolean) => void
}
```

## عدّاد أجزاء رسائل SMS {#sms-counter}

استورد الدوال والدالة التركيبية والمكوّن والأنواع من `vue-rtl-kit`. تعمل الدوال المستقلة دون استيراد Vue. راجع [دليل عدّاد أجزاء رسائل SMS](/ar/guide/sms-counter) لأمثلة Vue وبدائل علامات الترقيم المدعومة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `smsInfo` | `(text: string) => SmsInfo` | تقدّر ترميز رسالة SMS قياسية وعدد وحداتها وأجزائها وسعتها. |
| `suggestGsm7` | `(text: string) => string` | تعيد نسخةً من النص مع بدائل محدّدة لعلامات الترقيم والمسافات، دون تطبيع النص كاملًا أو حذف العربية والمحارف غير المدعومة. استخدم `smsInfo` مجددًا للتحقّق من الترميز والعدد. |
| `useSmsCounter` | `(text: MaybeRefOrGetter<string>, options?: UseSmsCounterOptions) => UseSmsCounterReturn` | تعيد مراجع محسوبة للمسودّة هي `info` و`overLimit` و`label`. تكون `overLimit` مساوية لـ `false` دون حدّ، وتبيّن عند تحديده ما إذا كان `info.segments` يتجاوز `maxSegments`. |

```ts
type SmsEncoding = 'gsm7' | 'ucs2'

interface SmsForcingCharacter {
  char: string
  offset: number
}

interface SmsInfo {
  encoding: SmsEncoding
  units: number
  segments: number
  perSegment: number
  remaining: number
  forcing: SmsForcingCharacter[]
}

interface UseSmsCounterOptions {
  maxSegments?: MaybeRefOrGetter<number | undefined>
  locale?: MaybeRefOrGetter<string | undefined>
}

interface UseSmsCounterReturn {
  info: ComputedRef<SmsInfo>
  overLimit: ComputedRef<boolean>
  label: ComputedRef<string>
}

interface SmsCounterSlotProps {
  info: SmsInfo
  overLimit: boolean
  label: string
}
```

- يحسب `units` عدد الوحدات ذات السبعة بتات في GSM-7 (وحدتان لكل محرف إضافي)، أو عدد وحدات الترميز UTF-16 في `ucs2`. محرف الإفلات الحرفي (`U+001B`) محجوز، فلا يُعدّ من نص GSM-7. تسرد `forcing` كل ظهور لمحرف يستلزم `ucs2` بترتيب ظهوره في النص الأصلي، مع فهرس `offset` يبدأ من الصفر بوحدات UTF-16.
- سعة الجزء `perSegment` هي 160 للرسالة ذات الجزء الواحد أو 153 لكل جزء عند تعدّد الأجزاء بترميز `gsm7`، و70 أو 67 بترميز `ucs2`. لا يفصل التقسيم زوج الإفلات في GSM-7 ولا الزوج البديل في UTF-16. تحسب `remaining` السعة المتبقية في الجزء الأخير وحده. النص الفارغ بترميز `gsm7` له صفر من الوحدات والأجزاء، وقيمة كل من `perSegment` و`remaining` هي 160.
- تعرض التسمية عدد الأجزاء والوحدات المتبقية. تتقدّم `locale` الصريحة على لغة أقرب `<RtlProvider>`، ثم لغة `createRtl()`، ثم `'en'` عند غيابهما. تظهر التسمية بالعربية عند اختيار لغة عربية، وبالإنجليزية لسائر اللغات. تُنسّق الأعداد بحسب اللغة الفعلية ونظام الأرقام المضبوط في `createRtl()`.

استورد `SmsCounter` محليًا ومرّر الخاصية الإلزامية `text: string`. الخاصيتان `maxSegments?: number` و`locale?: string` اختياريتان. يتلقّى المنفذ الافتراضي قيم `SmsCounterSlotProps` مباشرة بلا مراجع، ويعرض المكوّن التسمية نصًّا إذا لم تخصّص المنفذ. تبدأ منطقة حالة منفصلة ومخفية بصريًا بإعلان غير مقاطع فارغةً، ولا تتحدّث إلا عند تغيّر `segments`، حتى عند تخصيص المنفذ. لا تضف `aria-live` إلى التسمية المرئية.

هذا تقدير لرسائل SMS القياسية فقط. قد تختلف قواعد شركات الاتصالات ومزوّدي خدمة الرسائل، ولا ينطبق التقدير على حجم بيانات الإشعارات الفورية.

## التنسيق

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `formatNumber` | `(value: number, options?: NumberFormatOptions) => string` | التنسيق باستخدام `Intl.NumberFormat`. |
| `formatCurrency` | `(value: number, currency: string, options?: NumberFormatOptions) => string` | تنسيق مبلغ بعملة وفق ISO 4217. |
| `formatNumberRange` | `(start: number \| bigint, end: number \| bigint, options?: NumberFormatOptions) => string` | تنسيق نطاق عددي عبر `formatRange` في `Intl.NumberFormat`؛ يدمج الأجزاء المشتركة مثل رمز العملة. وعند غياب `formatRange` يضم الطرفين معزولين. |
| `formatDate` | `(value: Date \| number \| string, options?: DateFormatOptions) => string` | التنسيق باستخدام `Intl.DateTimeFormat`. |
| `formatDateRange` | `(start: Date \| number \| string, end: Date \| number \| string, options?: DateFormatOptions) => string` | تنسيق نطاق زمني عبر `formatRange` في `Intl.DateTimeFormat`؛ لا تتكرر أجزاء الشهر والسنة المشتركة. وعند غياب `formatRange` يضم الطرفين معزولين. |
| `formatDisplayName` | `(code: string, options: FormatDisplayNameOptions) => string` | تسمية رمز لغة أو منطقة أو عملة أو خط كتابة أو تقويم أو حقل تاريخ ووقت عبر `Intl.DisplayNames`. يعيد الرمز نفسه للرموز غير المعروفة أو غير الصالحة، أو `''` مع `fallback: 'none'`؛ ولا يرمي استثناء أبدًا. |
| `formatList` | `(items: Iterable<string>, options?: ListFormatOptions) => string` | ضم العناصر باستخدام `Intl.ListFormat`؛ ويعزل `isolate` كل عنصر ثم النتيجة كاملة. |
| `formatRelativeTime` | `(value: number, unit: Intl.RelativeTimeFormatUnit, options?: RelativeTimeFormatOptions) => string` | التنسيق باستخدام `Intl.RelativeTimeFormat`؛ ويعيد `''` للقيم غير المنتهية. |
| `formatPlural` | `(count: number, forms: PluralForms, options?: FormatPluralOptions) => string` | اختيار صيغة الجمع وفق CLDR عبر `Intl.PluralRules` واستبدال كل `{count}` بقيمة `formatNumber(count, options)`؛ وتعود الفئات غير المزوّدة بصيغة إلى `forms.other`. يعيد `''` حين تكون `forms.other` فارغة أو حين لا تتوفر `Intl.PluralRules`. |
| `parseNumber` | `(text: string, options?: ParseNumberOptions) => number` | معكوس `formatNumber`: قراءة عدد مكتوب بأرقام اللغة وفواصلها. يعيد `NaN` للنص الفارغ أو غير الصالح ولا يرمي استثناء. |
| `transliterateDigits` | `(text: string, to: 'latn' \| 'arab' \| 'arabext') => string` | تحويل الأرقام فقط في سلسلة نصية موجودة. |
| `withNumberingSystem` | `(locale: string, numberingSystem?: NumberingSystem) => string` | إضافة امتداد اللغة `-u-nu-` في Unicode. |

```ts
import {
  formatCurrency,
  formatDateRange,
  formatDisplayName,
  formatList,
  formatNumber,
  formatNumberRange,
  formatPlural,
  formatRelativeTime,
  parseNumber,
  transliterateDigits,
} from 'vue-rtl-kit'

formatNumber(1234.5, { locale: 'ar-EG', numberingSystem: 'latn' })
formatCurrency(2500, 'EGP', { locale: 'ar-EG', isolate: true })
formatDateRange('2024-03-03', '2024-03-05', { locale: 'ar-EG', dateStyle: 'long', timeZone: 'UTC' }) // '٣–٥ مارس ٢٠٢٤'
formatNumberRange(100, 250, { locale: 'ar-EG', numberingSystem: 'latn', style: 'currency', currency: 'EGP' })
formatList(['Ahmed', 'Sara', 'Omar'], { locale: 'ar', isolate: true })
formatRelativeTime(-3, 'day', { locale: 'ar-EG', numberingSystem: 'latn' })
formatPlural(11, { many: '{count} ملفًا', other: '{count} ملف' }, { locale: 'ar' }) // '11 ملفًا'
formatPlural(3, { few: '{count}rd', other: '{count}th' }, { type: 'ordinal' }) // '3rd'
formatDisplayName('ar', { type: 'language', locale: 'ar' }) // 'العربية'
formatDisplayName('EG', { type: 'region', locale: 'ar' }) // 'مصر'
parseNumber('١٬٢٣٤٫٥', { locale: 'ar-EG' }) // 1234.5
parseNumber('12abc') // NaN
transliterateDigits('طلب رقم 4821', 'arab')
```

تختار `formatPlural` الفئة عبر `Intl.PluralRules` بحسب اللغة — وتستخدم العربية الفئات الست جميعها (`zero` و`one` و`two` و`few` و`many` و`other`)، فالعدد `11` فئته `many` لا `few` — ويحوّل `type: 'ordinal'` إلى قواعد الترتيب (الإنجليزية `1st` و`2nd` و`3rd`). وتختار القيم `NaN` و`Infinity` والسالبة والكسرية الفئة التي تعلنها القواعد دون رمي استثناء. راجع [صيغ الجمع](/ar/guide/use-format#plural-forms).

تستدعي `formatDateRange` و`formatNumberRange` الدالتين `Intl.DateTimeFormat.prototype.formatRange` و`Intl.NumberFormat.prototype.formatRange`، فتستخدم النطاقات فاصل النطاقات الخاص باللغة وتدمج الأجزاء المشتركة (`٣–٥ مارس ٢٠٢٤`، ورمز `ج.م.` واحد لنطاق أسعار عربي كامل) بدل ضم قيمتين منسّقتين بشرطة. وتقبلان الخيارات نفسها الخاصة بـ`formatDate` / `formatNumber`، وتتشاركان ذاكرتي المنسّقات نفسهما، وهما مرتبطتان على `useFormat()`. ويُنسَّق النطاق المعكوس (حين تكون `start` أكبر من `end`) كما هو، مثل `Intl`. أما التاريخ غير الصالح أو العدد غير المنتهي فيرمي `TypeError` في التطوير ويعيد `''` في الإنتاج. وعند غياب `formatRange` في بيئة التشغيل، يُنسَّق الطرفان ويضمان بفاصل النطاقات الخاص باللغة، مع لف كل طرف في معزل يعتمد أول حرف قوي (FSI ... PDI). راجع [نطاقات التواريخ والأرقام](/ar/guide/use-format#ranges).

تسمّي `formatDisplayName` الرموز بكلمات اللغة نفسها — `العربية` بدل `Arabic` و`مصر` بدل `Egypt` — فتبقى قوائم اختيار اللغات والبلدان مترجمة. الخيار `type` مطلوب؛ ويمرَّر `style` (`'long' | 'short' | 'narrow'`) و`languageDisplay` (`'dialect' | 'standard'`) إلى `Intl.DisplayNames`. تعيد الرموز غير المعروفة الرمز نفسه (`fallback: 'code'`، وهو الافتراضي) أو `''` (`fallback: 'none'`)؛ والرموز غير الصالحة وبيئات التشغيل بلا `Intl.DisplayNames` تعيد البديل نفسه بدل رمي استثناء. وفي بيئات التشغيل الأقدم التي يتجاهل فيها `Intl.DisplayNames` الخيار `fallback: 'none'`، لا يمكن تمييز اسم يساوي رمزه (مثل `second` بالإنجليزية أو `US` مع `style: 'narrow'`) عن رمز غير معروف، فيعيد هو أيضًا `''`. راجع [أسماء العرض](/ar/guide/use-format#display-names).

تقرأ `parseNumber` فاصل المجموعات والفاصلة العشرية وإشارة السالب من `formatToParts()` في `Intl.NumberFormat` بحسب `locale` و`numberingSystem` (الافتراضي `'en'`)، وتخزّنها مؤقتًا لكل وسم لغة. تقبل الأرقام الغربية والعربية الهندية والفارسية، وتتجاهل علامات الاتجاه ومحارف العزل والمسافات، وتقبل `-` أو U+2212 إشارةً للسالب وعلامة `+` في أول النص، وتقسم على 100 عند وجود `%` أو `٪` في آخره. تُقبل فواصل المجموعات بين أرقام الجزء الصحيح فقط. راجع [تحليل الأرقام](/ar/guide/use-format#parsing-numbers) لمعرفة القواعد كاملة.

## التواريخ الهجرية {#hijri}

`toHijri` و`fromHijri` و`hijriMonthLength` و`formatHijri` تحويلات نقية خالية من Vue تعتمد على `Intl.DateTimeFormat`، وتضيف `useHijriDate` مراجع محسوبة تفاعلية. ولا تُضمّن الحزمة أي جدول أشهر هجرية. ويقتصر التقويم الافتراضي `islamic-umalqura` على نطاق 1300 إلى 1600 هـ الذي تتوفر له بيانات ICU منسّقة؛ أما `islamic-civil` و`islamic-tbla` فيعملان من السنة 1 هـ حتى حد `Date` في ECMAScript. راجع [دليل التواريخ الهجرية](/ar/guide/hijri) لمثال التاريخين المتجاورين ونطاق التقاويم.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `toHijri` | `(value: HijriDateInput, options?: HijriOptions) => HijriParts \| null` | تحويل تاريخ ميلادي (`Date` أو طابع زمني أو سلسلة ISO) إلى `{ year, month, day, monthName, weekday }` بالتقويم المطلوب وفق اليوم التقويمي المحلي. تعيد `null` للتاريخ غير الصالح أو السابق للسنة 1 هـ، أو - في `islamic-umalqura` - لسنة هجرية خارج النطاق 1300 إلى 1600 هـ. |
| `fromHijri` | `(year: number, month: number, day: number, options?: HijriOptions) => Date` | إعادة كائن `Date` الميلادي عند منتصف الليل المحلي. ويجد البحث الثنائي المحدود فوق ناتج `Intl` اليوم المطلوب دون أي جدول. ترمي `RangeError` لليوم 30 في شهر من 29 يومًا، أو لسنة أم القرى خارج النطاق 1300 إلى 1600 هـ، أو لسنة خارج نطاق `Date`. |
| `hijriMonthLength` | `(year: number, month: number, options?: HijriOptions) => number` | إعادة `29` أو `30` من بيانات التقويم نفسها في `Intl`. وللسنة خارج النطاق 1300 إلى 1600 هـ في `islamic-umalqura` ترمي `RangeError`. |
| `formatHijri` | `(value: HijriDateInput, options?: HijriFormatOptions) => string` | تنسيق التاريخ بنمط `dateStyle: 'short' \| 'medium' \| 'long' \| 'full'` مع اسم الشهر ولاحقة الحقبة حسب اللغة وأرقام `'latn'` أو `'arab'`. تعيد `''` للتاريخ غير الصالح أو لتاريخ أم القرى خارج النطاق 1300 إلى 1600 هـ. |
| `useHijriDate` | `(date: MaybeRefOrGetter<HijriDateInput \| null \| undefined>, options?: MaybeRefOrGetter<UseHijriDateOptions \| undefined>) => UseHijriDateReturn` | إعادة المرجعين المحسوبين `parts` و`formatted` تبعًا للتاريخ، ولغة أقرب `<RtlProvider>` أو `createRtl()`، ونظام الأرقام المهيّأ في `createRtl()` (قيمة واحدة أو خريطة لكل لغة؛ ويفوز الخيار الصريح `numberingSystem`)، مع خيارات التقويم والنمط التفاعلية. التاريخ غير الصالح أو خارج النطاق يعطي أجزاء `null` وسلسلة `''`؛ وآمنة مع SSR. |
| `DEFAULT_HIJRI_CALENDAR` | `'islamic-umalqura'` | التقويم الافتراضي. |
| `HIJRI_CALENDARS` | `readonly HijriCalendar[]` | `['islamic-umalqura', 'islamic-civil', 'islamic-tbla']`. |

```ts
export type HijriCalendar = 'islamic-umalqura' | 'islamic-civil' | 'islamic-tbla'
export type HijriDateInput = Date | number | string
export type HijriStyle = 'short' | 'medium' | 'long' | 'full'

export interface HijriOptions {
  calendar?: HijriCalendar // الافتراضي: 'islamic-umalqura'
}

export interface HijriParts {
  year: number
  month: number   // من 1 (محرم) إلى 12 (ذو الحجة)
  day: number     // من 1 إلى 30
  monthName: string // بالإنجليزية، مثل 'Ramadan'
  weekday: string   // بالإنجليزية، مثل 'Monday'
}

export interface HijriFormatOptions {
  locale?: string
  style?: HijriStyle // الافتراضي: 'long'
  numberingSystem?: NumberingSystem
  calendar?: HijriCalendar // الافتراضي: 'islamic-umalqura'
}

export interface UseHijriDateOptions {
  calendar?: MaybeRefOrGetter<HijriCalendar | undefined>
  style?: MaybeRefOrGetter<HijriStyle | undefined>
  numberingSystem?: MaybeRefOrGetter<NumberingSystem | undefined>
  locale?: MaybeRefOrGetter<string | undefined>
}

export interface UseHijriDateReturn {
  parts: ComputedRef<HijriParts | null>
  formatted: ComputedRef<string>
}
```

```ts
import { formatHijri, fromHijri, hijriMonthLength, toHijri } from 'vue-rtl-kit'

toHijri(new Date(2024, 2, 11)) // 1445-09-01، رمضان
fromHijri(1445, 9, 1) // 11 مارس 2024 عند منتصف الليل المحلي
fromHijri(1446, 1, 1) // 7 يوليو 2024
hijriMonthLength(1445, 8) // 29
formatHijri(new Date(2024, 2, 11), { locale: 'ar', style: 'long' }) // '١ رمضان ١٤٤٥ هـ'
```

## المناسبات الإسلامية {#occasions}

تعطي `occasionsInYear` و`occasionOn` و`nextOccasion` و`ramadanInfo` التواريخ الميلادية لرمضان والعيدين وسبع مناسبات أخرى من جدول مجمّد واحد، وتضيف `useOccasions` مراجع محسوبة تتغيّر عند منتصف الليل المحلي. كل تاريخ محسوب عبر `toHijri` و`fromHijri` و`hijriMonthLength`. الدوال الأربع نقية وخالية من Vue ولا تمس DOM ولا ترمي خطأً أبدًا. التواريخ محسوبة وقد تختلف بيوم عن رؤية الهلال المحلية؛ ويتابع `offsetDays` الإعلان الرسمي. راجع [دليل المناسبات الإسلامية](/ar/guide/occasions).

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `ISLAMIC_OCCASIONS` | `readonly IslamicOccasion[]` | الجدول المجمّد للمناسبات العشر، مرتّبًا بحسب التاريخ الهجري. |
| `occasionsInYear` | `(gregorianYear: number, options?: OccasionOptions \| null) => OccasionRange[]` | كل مناسبة يقع يوم واحد منها على الأقل في السنة الميلادية، مرتّبة بحسب `start`، من كل السنوات الهجرية المتقاطعة معها. قد تحمل السنة المناسبة نفسها مرتين، والنطاق الذي يعبر 1 يناير يُعاد كاملًا في السنتين. تعيد `[]` لسنة ليست عددًا صحيحًا أو لا يمثّلها التقويم. |
| `occasionOn` | `(date: HijriDateInput \| null \| undefined, options?: OccasionOptions \| null) => OccasionRange[]` | المناسبات التي تشمل اليوم المحلي، بترتيب الجدول. تعيد `[]` للتاريخ غير الصالح. |
| `nextOccasion` | `(date: HijriDateInput \| null \| undefined, options?: NextOccasionOptions \| null) => NextOccasion \| null` | أقرب مناسبة تبدأ في اليوم نفسه أو بعده، مع عدد الأيام الكاملة حتى `start`. تُتخطّى المناسبة الجارية؛ ويتخطّى `includeToday: false` المناسبة التي تبدأ في اليوم نفسه أيضًا. تعيد `null` للتاريخ غير الصالح أو إذا لم يبقَ ما يُعاد. |
| `ramadanInfo` | `(date: HijriDateInput \| null \| undefined, options?: OccasionOptions \| null) => RamadanInfo \| null` | يوم رمضان والأيام الباقية والعشر الأواخر وأيام عيد الفطر الثلاثة. لا تستخدم `ids`. تعيد `null` للتاريخ غير الصالح. |
| `useOccasions` | `(date?: MaybeRefOrGetter<HijriDateInput \| null \| undefined>, options?: MaybeRefOrGetter<UseOccasionsOptions \| null \| undefined>) => UseOccasionsReturn` | المراجع المحسوبة `today` و`next` و`ramadan` لتاريخ يأتي من مرجع أو دالة جالبة. تُقرأ الدالة الجالبة من جديد عند منتصف الليل المحلي بمؤقّت لا يبدأ إلا في المتصفح داخل نطاق تأثيرات ويُلغى عند التخلص من النطاق. ومن دون `date` تتابع ساعة الجهاز. |

| `id` | `hijriMonth` | `hijriDay` | `days` | `nameAr` | `nameEn` | `kind` |
| --- | --- | --- | --- | --- | --- | --- |
| `hijri-new-year` | 1 | 1 | 1 | رأس السنة الهجرية | Islamic New Year | `holiday` |
| `ashura` | 1 | 10 | 1 | عاشوراء | Ashura | `fasting` |
| `mawlid` | 3 | 12 | 1 | المولد النبوي | Mawlid | `holiday` |
| `isra-miraj` | 7 | 27 | 1 | الإسراء والمعراج | Isra and Miraj | `religious` |
| `mid-shaaban` | 8 | 15 | 1 | ليلة النصف من شعبان | Mid-Shaaban | `religious` |
| `ramadan` | 9 | 1 | 30 | رمضان | Ramadan | `fasting` |
| `laylat-al-qadr` | 9 | 27 | 1 | ليلة القدر | Laylat al-Qadr | `religious` |
| `eid-al-fitr` | 10 | 1 | 3 | عيد الفطر | Eid al-Fitr | `holiday` |
| `arafat` | 12 | 9 | 1 | يوم عرفة | Day of Arafat | `holiday` |
| `eid-al-adha` | 12 | 10 | 4 | عيد الأضحى | Eid al-Adha | `holiday` |

```ts
export type OccasionId =
  | 'hijri-new-year' | 'ashura' | 'mawlid' | 'isra-miraj' | 'mid-shaaban'
  | 'ramadan' | 'laylat-al-qadr' | 'eid-al-fitr' | 'arafat' | 'eid-al-adha'
export type OccasionKind = 'religious' | 'holiday' | 'fasting'

export interface IslamicOccasion {
  readonly id: OccasionId
  readonly hijriMonth: number // 1 to 12
  readonly hijriDay: number // First day in that month
  readonly days: number // Length in days; a range never leaves its Hijri month
  readonly nameAr: string
  readonly nameEn: string
  readonly kind: OccasionKind
}

export interface OccasionOptions {
  calendar?: HijriCalendar // Default: 'islamic-umalqura'; any other value falls back to it
  offsetDays?: number // Default: 0; rounded and clamped to -2 through 2
  ids?: readonly OccasionId[] // Default: every occasion
}

export interface NextOccasionOptions extends OccasionOptions {
  includeToday?: boolean // Default: true
}

export interface OccasionNames {
  ar: string
  en: string
}

export interface OccasionRange {
  id: OccasionId
  start: Date // First day, at local noon
  end: Date // Last day, at local noon
  hijriYear: number
  names: OccasionNames
}

export interface NextOccasion {
  occasion: OccasionRange
  daysUntil: number // 0 when the occasion starts on the given day
}

export interface RamadanInfo {
  isRamadan: boolean
  day: number | null // 1 to 30; null outside Ramadan
  daysLeft: number | null // 0 on the last day; null outside Ramadan
  isLastTen: boolean // From 21 Ramadan to the end of the month
  isEidWindow: boolean // 1 to 3 Shawwal
}

export type UseOccasionsOptions = NextOccasionOptions

export interface UseOccasionsReturn {
  today: ComputedRef<OccasionRange[]>
  next: ComputedRef<NextOccasion | null>
  ramadan: ComputedRef<RamadanInfo | null>
}
```

القيمتان `start` و`end` عند الظهر المحلي، فلا يغيّر التوقيت الصيفي اليوم، و`end` هو اليوم الأخير نفسه. يحرّك `offsetDays` التقويم كله ولا يغيّر طول الشهر. يغطي التقويم الافتراضي `islamic-umalqura` السنوات 1300 إلى 1600 هـ (نوفمبر 1882 إلى نوفمبر 2174)، وخارجها تعيد الدوال `[]` أو `null`.

```ts
import { nextOccasion, occasionOn, occasionsInYear, ramadanInfo } from 'vue-rtl-kit'

const [ramadan, eid] = occasionsInYear(2025, { ids: ['ramadan', 'eid-al-fitr'] })
ramadan.start.toDateString() // 'Sat Mar 01 2025'
ramadan.end.toDateString() // 'Sat Mar 29 2025'
eid.start.toDateString() // 'Sun Mar 30 2025'
occasionsInYear(2025, { ids: ['eid-al-fitr'], offsetDays: 1 })[0].start.toDateString() // 'Mon Mar 31 2025'
occasionsInYear(2030, { ids: ['ramadan'] }).length // 2

occasionOn(new Date(2025, 2, 27)).map(item => item.names.ar) // ['رمضان', 'ليلة القدر']
nextOccasion(new Date(2025, 2, 20))?.daysUntil // 7
ramadanInfo(new Date(2025, 2, 21))
// { isRamadan: true, day: 21, daysLeft: 8, isLastTen: true, isEidWindow: false }
ramadanInfo(new Date(2025, 2, 30))?.isEidWindow // true
```

## اختيار نطاق التاريخ {#date-range}

دوال نقية في `src/daterange.ts` والدالة التركيبية الآمنة مع SSR `useDateRange` التي تعيد استخدام `buildMonthGrid` و`moveFocus` والمكوّن `RangeCalendar` مع المنفذ `cell` وخصائص CSS المنطقية ودون `v-html`. راجع [دليل اختيار نطاق التاريخ](/ar/guide/date-range).

| العنصر المُصدَّر | التوقيع | الوصف |
| --- | --- | --- |
| `rangeSelect` | `(state: DateRangeInput \| null \| undefined, clicked: CalendarDateInput, opts?: RangeSelectOptions) => RangeSelectResult` | تقدّم الاختيار: النقرة الأولى تحدّد `start`، والثانية تحدّد `end` وتبدّل إذا سبقت، والثالثة تبدأ من جديد. ترفض `invalid` و`before-min` و`after-max` و`disabled` و`crosses-disabled` و`max-days` ولا تعيد `end` قبل `start`. |
| `rangeCellState` | `(date: CalendarDateInput, range: RangeCellStateInput \| null \| undefined) => RangeCellState` | تعيد `'start' \| 'end' \| 'single' \| 'between' \| 'preview' \| 'none'` مع تطبيع التواريخ المعكوسة. |
| `rangeEdges` | `(cellState: RangeCellState, dir?: Direction, radius?: string) => RangeEdges` | تعيد `{ roundInlineStart, roundInlineEnd, dir, style }` بخصائص `border-radius` منطقية. |
| `rangePresets` | `(opts?: RangePresetsOptions) => RangePresetsMap` | تعيد `today` و`yesterday` و`last7` و`thisWeek` و`lastWeek` (وفق بداية الأسبوع للبلد) و`thisMonth` و`lastMonth` للتقويمين الميلادي والهجري (بما في ذلك أشهر 29 يومًا). |
| `rangePresetLabel` | `(id: RangePresetId, locale?: string) => string` | تعيد تسميات الاختصارات بالعربية والإنجليزية. |
| `rangeAnnouncement` | `(range: DateRangeInput \| null \| undefined, opts?: RangeAnnouncementOptions) => string` | عبارة لقارئ الشاشة تتضمن عدد الأيام عبر `Intl` وصيغ الجمع العربية. |
| `useDateRange` | `(options: UseDateRangeOptions) => UseDateRangeReturn` | تعيد `weeks` و`cellProps(cell)` و`onKeydown` (`moveFocus` وإلغاء الاختيار النصفي بـ`Escape`) و`onHover` و`onPointerLeave` و`applyPreset` و`announcement` و`prevMonth` و`nextMonth`. |
| `RangeCalendar` | مكوّن | الخصائص `modelValue` و`calendar` و`country` و`dir` و`min` و`max`؛ منفذ `cell`؛ خصائص منطقية فقط؛ دون `v-html`. |

## شبكة التقويم {#calendar-grid}

ترتّب `buildMonthGrid` شهرًا ميلاديًا أو هجريًا واحدًا في أسابيع من سبع خلايا تحمل التاريخين معًا، وتعيد `moveFocus` اليوم الذي ينقل إليه المفتاح في شبكة LTR أو RTL، وتحفظ `useCalendarGrid` اليوم الذي عليه التركيز واليوم المحدّد وسمات ARIA لجدول `<table role="grid">`. لا تحتوي الوحدة على أي بيانات تقويم: تأتي التواريخ الهجرية وأطوال الأشهر من [`toHijri` و`fromHijri` و`hijriMonthLength`](#hijri)، ويأتي أول أيام الأسبوع والعطلة الأسبوعية من [`getFirstDayOfWeek` و`getWeekend`](#workweek). ولا تستورد `buildMonthGrid` و`moveFocus` شيئًا من Vue. راجع [دليل شبكة التقويم](/ar/guide/calendar-grid) للاطلاع على جدول منتقي تاريخ كامل.

| العنصر المُصدَّر | التوقيع | الوصف |
| --- | --- | --- |
| `buildMonthGrid` | `(options: MonthGridOptions) => CalendarCell[][]` | تعيد أسابيع شهر واحد، في كل أسبوع سبع خلايا تبدأ من أول أيام الأسبوع في البلد. قيمة `month` من `1` إلى `12` في التقويمين. يأخذ الشهر من أربعة أسابيع إلى ستة، ويعيد `fixedWeeks` ستة دائمًا. أيام الشهرين المجاورين في أول الشبكة وآخرها تحمل `inMonth: false`. ترمي `RangeError` لشهر خارج `1` إلى `12`، ولسنة ليست عددًا صحيحًا، ولقيمة `firstDayOfWeek` خارج `0` إلى `6`، ولتقويم غير معروف، ولشهر هجري لا يستطيع التقويم الهجري المختار تمثيله. |
| `moveFocus` | `(date: CalendarDateInput, key: CalendarGridKey \| string \| CalendarKeyEventLike, options: MoveFocusOptions) => Date \| null` | تعيد اليوم الذي ينقل إليه المفتاح عند منتصف الليل بالتوقيت المحلي، مضبوطًا على `min` و`max`. نوع النتيجة `Date` إذا كان `key` من النوع `CalendarGridKey`. ينقل السهمان الأيسر والأيمن يومًا ويتبادلان في `dir: 'rtl'`؛ وينقل السهمان الأعلى والأسفل أسبوعًا؛ ويذهب `Home` و`End` إلى أول أيام الأسبوع وآخرها؛ وينقل `PageUp` و`PageDown` شهرًا من التقويم `calendar`، ومع `Shift` سنة، مع ضبط اليوم على طول الشهر المقصود. تعيد `null` لأي مفتاح آخر، ولمفتاح `Shift` مع مفتاح غير `PageUp` و`PageDown`، وعند الضغط على `Ctrl` أو `Alt` أو `Meta`. ترمي `RangeError` إذا لم تكن قيمة `date` تاريخًا. |
| `useCalendarGrid` | `(options: UseCalendarGridOptions) => UseCalendarGridReturn` | حالة تفاعلية لشبكة شهر في منتقي التاريخ: `weeks` و`title` و`weekdayNames` و`focused` و`selected` و`gridAttrs` و`select(date)` و`onKeydown(event)` و`nextMonth()` و`prevMonth()`. تحمل خلية واحدة فقط `tabindex="0"` (نمط `tabindex` المتنقل). تتبع لغة واتجاه ونظام أرقام أقرب `<RtlProvider>` أو `createRtl()`، وعند غيابهما تأخذ اتجاه `locale`؛ ولا تضبط مؤقّتات ولا مستمعين ولا تقرأ DOM إلا عند الضغط على مفتاح أو تحديد يوم أو تغيير الشهر، فهي آمنة مع SSR. |

```ts
export type CalendarGridCalendar = 'gregory' | 'hijri'
export type CalendarDateInput = Date | number | string // 'YYYY-MM-DD' is read as that local day
export type CalendarGridCountry = WorkweekCountry | (string & {}) // 'SA' or 'ar-SA'

export interface CalendarDateParts {
  y: number
  m: number // 1 to 12
  d: number
}

export interface CalendarCell {
  date: Date // Local midnight
  inMonth: boolean
  isToday: boolean
  isWeekend: boolean
  gregorian: CalendarDateParts
  hijri: CalendarDateParts | null // null when the Hijri calendar cannot represent the day
}

export interface MonthGridOptions {
  year: number
  month: number // 1 to 12 in `calendar`
  calendar: CalendarGridCalendar
  hijriCalendar?: HijriCalendar // Default: 'islamic-umalqura'
  firstDayOfWeek?: Weekday // Overrides the country's
  country?: CalendarGridCountry | null
  weekend?: readonly Weekday[] // Overrides the country's
  fixedWeeks?: boolean // Always six weeks
  today?: CalendarDateInput // Default: the current local day
}

export type CalendarGridKey =
  | 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'
  | 'Home' | 'End' | 'PageUp' | 'PageDown'
  | 'Shift+PageUp' | 'Shift+PageDown'

export interface CalendarKeyEventLike {
  key: string
  shiftKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  metaKey?: boolean
}

export interface MoveFocusOptions {
  dir: Direction
  calendar: CalendarGridCalendar
  hijriCalendar?: HijriCalendar
  firstDayOfWeek?: Weekday // For Home and End
  country?: CalendarGridCountry | null
  min?: CalendarDateInput | null
  max?: CalendarDateInput | null
}

export interface UseCalendarGridOptions {
  calendar: MaybeRefOrGetter<CalendarGridCalendar>
  modelValue: Ref<Date | null> | Ref<Date | null | undefined> | MaybeRefOrGetter<CalendarDateInput | null | undefined>
  hijriCalendar?: MaybeRefOrGetter<HijriCalendar | undefined>
  locale?: MaybeRefOrGetter<string | undefined> // Default: the direction scope's locale, then 'en'
  country?: MaybeRefOrGetter<CalendarGridCountry | null | undefined> // Default: the region of the locale
  firstDayOfWeek?: MaybeRefOrGetter<Weekday | undefined>
  weekend?: MaybeRefOrGetter<readonly Weekday[] | undefined>
  dir?: MaybeRefOrGetter<Direction | undefined> // Default: the direction scope, then the locale's direction, then the rendered direction
  numberingSystem?: MaybeRefOrGetter<NumberingSystem | undefined>
  fixedWeeks?: MaybeRefOrGetter<boolean | undefined>
  min?: MaybeRefOrGetter<CalendarDateInput | null | undefined>
  max?: MaybeRefOrGetter<CalendarDateInput | null | undefined>
  today?: MaybeRefOrGetter<CalendarDateInput | undefined> // Default: the device clock
  onSelect?: (date: Date) => void
}

export interface CalendarWeekdayName {
  day: Weekday
  long: string // 'السبت'
  short: string
  narrow: string // 'س'
}

export interface CalendarGridAttrs {
  role: 'grid'
  dir: Direction | undefined // Set when an option, a scope or the locale gives a direction
  lang: string
  'aria-label': string // The title
}

export interface CalendarCellAttrs {
  tabindex: 0 | -1
  'data-date': string // 'YYYY-MM-DD', Gregorian
  'aria-label': string // The full date in the grid's calendar and locale
  'aria-selected': 'true' | 'false' | undefined
  'aria-current': 'date' | undefined
  'aria-disabled': 'true' | undefined
}

export interface CalendarGridCell extends CalendarCell {
  key: string // 'YYYY-MM-DD'
  label: string
  isFocused: boolean
  isSelected: boolean
  isDisabled: boolean // Outside min and max
  attrs: CalendarCellAttrs
}

export interface UseCalendarGridReturn {
  weeks: ComputedRef<CalendarGridCell[][]>
  title: ComputedRef<string>
  weekdayNames: ComputedRef<CalendarWeekdayName[]>
  focused: WritableComputedRef<Date>
  selected: ComputedRef<Date | null>
  gridAttrs: ComputedRef<CalendarGridAttrs>
  select: (date: CalendarDateInput) => boolean
  onKeydown: (event: KeyboardEvent) => void
  nextMonth: () => void
  prevMonth: () => void
}
```

```ts
import { buildMonthGrid, moveFocus } from 'vue-rtl-kit'

// Ramadan 1446 starts on Saturday 1 March 2025 and has 29 days.
const weeks = buildMonthGrid({ year: 1446, month: 9, calendar: 'hijri', country: 'SA' })
weeks.length // 5
weeks[0][6].hijri // { y: 1446, m: 9, d: 1 }
weeks[0][6].gregorian // { y: 2025, m: 3, d: 1 }
weeks[0][0].inMonth // false

const from = new Date(2025, 2, 12) // 12 Ramadan 1446
moveFocus(from, 'ArrowLeft', { dir: 'rtl', calendar: 'hijri' }).toDateString() // 'Thu Mar 13 2025'
moveFocus(from, 'ArrowLeft', { dir: 'ltr', calendar: 'hijri' }).toDateString() // 'Tue Mar 11 2025'
moveFocus(from, 'PageDown', { dir: 'rtl', calendar: 'hijri' }).toDateString() // 'Thu Apr 10 2025'
moveFocus(from, 'Shift+PageDown', { dir: 'rtl', calendar: 'hijri' }).toDateString() // 'Sun Mar 01 2026'
moveFocus(new Date(2025, 0, 31), 'PageDown', { dir: 'ltr', calendar: 'gregory' }).toDateString() // 'Fri Feb 28 2025'
moveFocus(from, 'Enter', { dir: 'rtl', calendar: 'hijri' }) // null
```

اربط `gridAttrs` و`onKeydown` بالعنصر `<table>` و`cell.attrs` بكل عنصر `<td>`. تكتب `select()` كائن `Date` عند منتصف الليل بالتوقيت المحلي في `modelValue` القابل للكتابة وتستدعي `onSelect`؛ ويحدّد `Enter` والمسافة اليوم الذي عليه التركيز. يتبع السهمان الأيسر والأيمن الخيار `dir`، ثم أقرب نطاق اتجاه، ثم اتجاه الخيار `locale` (اللغة `'ar-SA'` من اليمين إلى اليسار، من دون DOM يُقاس)، وعند غياب الثلاثة فقط الاتجاه الذي يُعرض به الجدول. وتحمل `gridAttrs.dir` الاتجاه نفسه، فيحمل HTML الصادر عن الخادم السمة `dir="rtl"` للشبكة العربية. وتُبقي `nextMonth()` و`prevMonth()` و`select()` تركيز DOM على اليوم الذي عليه التركيز إذا كانت خليته تحمله. وإذا كانت حركة الشهر أو السنة الهجرية ستخرج عن نطاق التقويم نُفِّذت بالأشهر الميلادية.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useCalendarGrid } from 'vue-rtl-kit'

const date = ref<Date | null>(null)
const { weeks, title, weekdayNames, gridAttrs, select, onKeydown } = useCalendarGrid({
  calendar: 'hijri',
  locale: 'ar-SA',
  modelValue: date,
})
</script>

<template>
  <table v-bind="gridAttrs" @keydown="onKeydown">
    <caption>{{ title }}</caption>
    <thead>
      <tr>
        <th v-for="name in weekdayNames" :key="name.day" scope="col" :abbr="name.long">{{ name.narrow }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(week, index) in weeks" :key="index">
        <td v-for="cell in week" :key="cell.key" v-bind="cell.attrs" @click="select(cell.date)">
          {{ cell.hijri ? cell.hijri.d : cell.gregorian.d }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
```

## عبارات التاريخ بالعربية {#date-phrases}

تستخرج `parseArabicDatePhrase(text: string, options?: ArabicDatePhraseOptions): ArabicDatePhraseResult` تاريخًا أو وقتًا أو نطاقًا مدعومًا من نص عربي، دون الاعتماد على Vue. تختار أول تطابق في ترتيب النص عند حدود الكلمات، وتفضّل أطول عبارة عندما تتطابق عدة عبارات بدءًا من الموضع نفسه. ويمكن أن يتبع اليومَ وقتٌ ضمن العبارة نفسها. راجع [دليل عبارات التاريخ بالعربية](/ar/guide/date-phrases) للصيغ المدعومة، ومنها `بكرا` بمعنى `غدا` في اللهجة الخليجية، وأوقات مثل `الساعة ٩ إلا ربع صباحًا`، ونطاقات مثل `الليلة`.

```ts
type ArabicDateDialect = 'msa' | 'eg' | 'gulf'
type ArabicDatePhrasePrecision = 'day' | 'time' | 'range'

type ArabicDatePhraseResult =
  | { ok: false }
  | {
      ok: true
      date: Date
      end: Date | null
      precision: ArabicDatePhrasePrecision
      matched: string
      rest: string
    }

interface ArabicDatePhraseOptions {
  now?: Date
  timeZone?: string
  weekStart?: Weekday
  dialects?: readonly ArabicDateDialect[]
  hijri?: boolean
}

interface UseArabicDatePhraseOptions extends ArabicDatePhraseOptions {
  locale?: string
}

interface UseArabicDatePhraseReturn {
  result: ComputedRef<ArabicDatePhraseResult>
  date: ComputedRef<Date | null>
  preview: ComputedRef<string>
}
```

`matched` هو الجزء المطابق من النص الأصلي دون تغيير. و`rest` هو ما تبقّى من النص الأصلي على جانبي العبارة بعد حذف الفراغات من طرفي كل جزء، مع ضمّ الجزأين بمسافة واحدة إن وجدا. يعيد `date` لحظة البداية، بينما يكون `end` هو الحدّ النهائي غير المشمول في النطاق، أو `null` ليوم أو وقت مفرد. ويبدأ اليوم المفرد عند منتصف الليل في المنطقة الزمنية المحددة.

| الخيار | النوع | القيمة الافتراضية والسلوك |
| --- | --- | --- |
| `now` | `Date` | اللحظة الحالية؛ تُقرأ في `timeZone`. |
| `timeZone` | `string` | المنطقة الزمنية لبيئة التشغيل. مرّر اسم منطقة IANA للحصول على التواريخ نفسها عبر البيئات. |
| `weekStart` | `Weekday` | `1` (الاثنين)؛ يبدأ الترقيم من `0` للأحد إلى `6` للسبت. ينطبق على أيام الأسبوع الحالي والقادم والماضي وعلى بدايته ونهايته. |
| `dialects` | `readonly ('msa' \| 'eg' \| 'gulf')[]` | الخيارات الثلاثة مفعّلة افتراضيًا. المفردات المشتركة متاحة في جميعها. |
| `hijri` | `boolean` | `false`. اضبطه على `true` لتحليل أسماء شهور أم القرى، مع رقم يوم اختياري قبل الاسم ورقم سنة اختياري بعده. |

تقبل `useArabicDatePhrase(text, options?)` النص وكائن الخيارات كلًا منهما كقيمة مباشرة أو مرجع أو دالة جالبة. يمكن أن تكون حقول الخيارات قيمًا مباشرة، ويحدّد `locale` لغة المعاينة (الافتراضي `'ar'`). تعيد المراجع المحسوبة `result` و`date` و`preview`. عند الفشل تكون `result.value` هي `{ ok: false }`، و`date.value` هي `null`، و`preview.value` هي `''`.

## صيغ الجمع {#plural-counts}

رسائل أعداد نقية دون أي استيراد من Vue مبنية على `Intl.PluralRules`. تختار الصيغة وفق فئة CLDR وتملأ العنصر `{n}` بناتج `formatNumber()` وتعزل ذلك العدد كي يحتفظ بموضعه داخل النص العربي. راجع [دليل صيغ الجمع](/ar/guide/plural) لمثال سلة كامل.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `pluralCategory` | `(n: number, locale?: string) => PluralCategory` | فئة CLDR. تستخدم `Math.abs(n)`، فالعدد `-3` من فئة `few` في العربية مثل `3`؛ وتعيد `NaN` و`Infinity` وغير الأعداد `'other'` دون رمي استثناء. |
| `pickForm` | `(n: number, forms: PluralForms, locale?: string) => string` | الصيغة المختارة مع بقاء `{n}`. وتعود الفئة الناقصة إلى `forms.other`؛ وتعيد `forms.other` الفارغة `''`. |
| `formatCount` | `(n: number, forms: PluralForms, options?: FormatCountOptions) => string` | الصيغة المختارة مع استبدال كل `{n}` بناتج `formatNumber(n, options)`. العزل مفعّل افتراضيًا؛ ويحوّل `type: 'ordinal'` القواعد إلى الترتيبية. وتستخدم الأعداد غير الصالحة `other` والقيمة الخام دون رمي استثناء. |
| `usePluralize` | `(forms: MaybeRefOrGetter<PluralForms \| null \| undefined>) => UsePluralizeReturn` | نسخة قابلة للاستدعاء من `formatCount` المربوط مع `pickForm` ومساعد `form` محسوب و`numberingSystem` المربوط. ويقبل `forms` قيمة أو مرجعًا أو دالة جالبة. تتبع لغة أقرب نطاق ونظام أرقام الجذر، وآمنة مع SSR. |

```ts
import { formatCount, pickForm, pluralCategory } from 'vue-rtl-kit'

const files = {
  zero: 'لا ملفات',
  one: 'ملف واحد',
  two: 'ملفان',
  few: '{n} ملفات',
  many: '{n} ملفًا',
  other: '{n} ملف',
}

pluralCategory(0, 'ar') // 'zero'
pluralCategory(3, 'ar') // 'few'
pluralCategory(11, 'ar') // 'many'
pluralCategory(100, 'ar') // 'other'
pickForm(2, files, 'ar') // 'ملفان'
formatCount(11, files, { locale: 'ar-EG' }) // '\u2068١١\u2069 ملفًا'
formatCount(3, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '3 ملفات'
formatCount(1, { one: '{n} day', other: '{n} days' }, { locale: 'en' }) // '\u20681\u2069 day'
formatCount(NaN, { other: '{n} items' }) // 'NaN items'
```

كائن `forms` مفهرس بالفئات `zero` و`one` و`two` و`few` و`many` و`other`، والصيغة الوحيدة المطلوبة هي `other`. وتستخدم العربية الفئات الست جميعها: `0` فئتها `zero`، و`1` فئتها `one`، و`2` فئتها `two`، و`3`–`10` (و`103`–`110`) فئتها `few`، و`11`–`99` (و`111`–`199`) فئتها `many`، و`100` و`101` و`102` والكسور وبقية الأعداد فئتها `other`. وأي فئة بلا صيغة تعود إلى `other`. وتقبل `formatCount` الخيارات المشتركة `locale` و`numberingSystem` و`isolate` وخيارات `Intl.NumberFormatOptions`، مع `type: 'cardinal' | 'ordinal'`؛ ويدعم `numberingSystem` القيم `'latn'` و`'arab'` و`'arabext'` وسائر معرّفات CLDR. ويُعزل العدد الموضوع افتراضيًا (FSI ... PDI)؛ مرّر `isolate: false` لإلغاء ذلك أو اتجاهًا لاختيار LRI/RLI.

## تنسيق الأعداد الترتيبية {#format-ordinal}

`formatOrdinal(value: number, options?: FormatOrdinalOptions): string` دالة مستقلة لا تعتمد على Vue وليست جزءًا من `useFormat()`.

```ts
export type OrdinalGender = 'masculine' | 'feminine'
export type OrdinalStyle = 'words' | 'numeric'

export interface FormatOrdinalOptions {
  locale?: string          // الافتراضي: 'en'
  gender?: OrdinalGender   // الافتراضي: 'masculine'
  style?: OrdinalStyle     // الافتراضي: 'words'
  definite?: boolean       // الافتراضي: true
  numberingSystem?: string // الافتراضي: نظام الأرقام الذي يختاره Intl للغة
}
```

تُكتب الأعداد من ١ إلى ١٠٠ بالحروف في العربية (`ar` وأي وسم إقليمي مثل `ar-EG`)، مثل «الثاني» أو «الحادية والعشرون». عند تنكير المذكّر يحلّ تنوين الكسر (`U+064D`) محلّ الياء الأخيرة في «ثانٍ» وفي الأعداد المعطوفة مثل «حادٍ وعشرون» و«ثانٍ وعشرون»، لكن الياء تبقى في الأعداد المركّبة من ١١ إلى ١٩ مثل «ثاني عشر». لما فوق ١٠٠، أو مع `style: 'numeric'`، تسبق علامة «الـ» الأرقام المحلية، مثل «الـ ١٠١». يؤثّر `gender` و`definite` في الصيغة العربية المكتوبة بالحروف فقط. للإنجليزية والفارسية والعبرية صيغ رقمية مثل `21st` و«۱۵ام» و«ה־15»؛ وتستخدم بقية اللغات `Intl.NumberFormat` وحده. إذا كان وسم اللغة فارغًا أو غير صالح، تحاول الدالة استخدام اللغة الأساسية إن أمكن، ثم تنسّق الأرقام وفق الإنجليزية. يجب أن تكون القيمة عددًا صحيحًا موجبًا. ترمي الدالة `TypeError` في التطوير وتعيد `''` في الإنتاج عند تمرير قيمة غير صالحة. راجع [دليل تنسيق الأعداد الترتيبية](/ar/guide/format-ordinal) للأمثلة والمصادر.

## خطوط الويب العربية {#fonts}

استورد الدوال من `vue-rtl-kit` في Vue أو Nuxt. لا تحتاج أيٌّ منها إلى Vue باستثناء `useArabicFont`. راجع [دليل الخطوط](/ar/guide/fonts) لتحضير الملفات والاطّلاع على الأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `arabicFontStack` | `(primary: string \| readonly string[], options?: ArabicFontStackOptions) => string` | قائمة خطوط CSS. القيم الافتراضية `system: true` و`quoteNames: true` و`generic: 'sans-serif'`. يبقى اسم الخط الفعلي مثل `serif` بين علامتَي اقتباس. |
| `arabicFontFaceCss` | `(options: ArabicFontFaceOptions) => string` | تقبل `family` و`files: readonly ArabicFontFile[]` و`display` (افتراضيًا `swap`) و`subset` (افتراضيًا `arabic`، أو `arabic-latin` أو `none`) و`fallback` اختياريًا. |
| `fontFallbackMetrics` | `(metrics: FontMetrics, fallbackMetrics: FontMetrics) => FontFallbackMetrics` | نسب مئوية عددية `sizeAdjust` و`ascentOverride` و`descentOverride` و`lineGapOverride`. مرّرها هكذا: `fallback: { family: 'Tahoma', ...metricsResult }`. |
| `detectFontSupport` | `(family: string, options?: DetectFontSupportOptions) => Promise<FontSupportResult>` | تُعيد `{ loaded, via }`. تستخدم `document.fonts.load` (`fontfaces`) إن توفّرت، وإلا `check`، ثم `none` عند غيابهما. القيم الافتراضية `text: 'مرحبا بالعالم'` و`timeout: 3000` بالملّي ثانية. |
| `useArabicFont` | `(options: UseArabicFontOptions) => UseArabicFontReturn` | خيارات الخط والقائمة والفحص مع `preload?: boolean` (افتراضيًا `false`). تُعيد `stack` و`css` والمرجع `ready` للقراءة فقط و`head` لتمريره إلى `useHead(head)` وقائمة الوسوم `headTags: FontHeadTag[]`. |

لكل ملف `src` وخيارات `weight` (افتراضيًا `400`، ويمكن تحديد نطاق مثل `'100 900'`) و`style` (`normal` أو `italic` أو `oblique`) و`format` (`woff2` أو `woff` أو `truetype` أو `opentype`). تُجمع مصادر الوزن والنمط نفسيهما في قاعدة واحدة. يُرمى `TypeError` عند فراغ الاسم أو الرابط أو احتوائهما على أقواس معقوفة أو فاصلة منقوطة إنجليزية أو فاصل سطر. يستخدم `FontMetrics` الحقول `unitsPerEm` و`ascent` و`descent` و`lineGap` و`xWidthAvg` بوحدات الخط. يُعيد الخادم الوسوم نفسها التي يُعيدها العميل وتبدأ `ready` بالقيمة `false`، ولا تُدرج الدالة الوسوم تلقائيًا.

## قراءة النص العربي بصوت مسموع {#speech}

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `pickArabicVoice` | `<T extends ArabicVoiceLike>(voices: readonly T[] \| undefined, options?: PickArabicVoiceOptions) => T \| null` | صوت من القائمة المعطاة، أو `null` إذا كانت القائمة `undefined` أو خلت من الأصوات العربية. الحقل `lang: string` وحده مطلوب، أما `name` و`localService` فاختياريان. |
| `prepareForSpeech` | `(text: string, options?: PrepareForSpeechOptions) => string[]` | تُعيد مقاطع غير فارغة، أو `[]` إذا لم يبقَ نص للنطق. لا تبدأ القراءة. |
| `MAX_SPEECH_CHUNK_LENGTH` | `120` | الحدّ الأقصى لطول مقطع النطق، بوحدات ترميز UTF-16 بحسب `chunk.length`. |
| `useArabicSpeech` | `(options?: UseArabicSpeechOptions) => UseArabicSpeechReturn` | تقبل `locale` و`rate` و`pitch` (القيمة الافتراضية لكليهما `1`) وصوتًا اختياريًا `voice: SpeechSynthesisVoice`. تُعيد المراجع `supported` و`voices` و`missingArabicVoice` و`speaking` و`paused` للقراءة فقط، والدوال `speak(text: string)` و`pause()` و`resume()` و`stop()`. |

**اختيار الصوت.** تقتصر `pickArabicVoice` على الأصوات ذات الوسم `ar` أو التي يبدأ وسمها بـ`ar-`. لا يسبق الخيارَ `prefer` إلا تطابق تام مع `locale` مُحدَّد صراحةً. لا تميّز المطابقة بين الحروف الكبيرة والصغيرة وتَعُدّ `_` مكافئة لـ`-`. إذا لم تحدّد وسمًا أو لم يوجد تطابق تام، تتساوى كلّ الوسوم العربية. يرجّح `prefer` (`'female'` أو `'male'` أو `'local'` أو `'remote'`) أحد الأصوات المتساوية بناءً على الاسم أو بيانات الخدمة. إذا بقي التعادل، يُختار الأسبق في القائمة. يجب أن يكون الصوت المحدّد عبر `voice` في `useArabicSpeech` عربيًا ومتاحًا؛ وإلا اختار المتحكّم أفضل صوت عربي مطابق إن وُجد.

**تهيئة النص.** تزيل `prepareForSpeech` الرموز التعبيرية والتطويل ومحارف التحكم بالاتجاه وتُبقي التشكيل ما لم تضبط `keepTashkeel: false`. في كلا وضعي الأعداد تفكّ الدالة الاختصارات المستقلة `د.` و`أ.د.` و`ص.ب.`، وتضع اسم العملة بالعربية مكان الرمز المكتوب بأحرف كبيرة مثل `SAR` إذا وفّرت `Intl.DisplayNames` اسمًا له.

- يستخدم `numbers: 'words'` (الافتراضي) الدالة `numberToArabicWords` للأعداد الموقّعة أو المكتوبة بفواصل الآلاف. يُقرأ الجزء الكسري رقمًا رقمًا، وكذلك العدد الصحيح الذي يبدأ بصفر أو يتجاوز 15 خانة. لا تُكتب الأعداد الملاصقة لحرف لاتيني بالحروف (مثل `A42`). وتصبح كلٌّ من العلامتين `%` و`٪` كلمة `بالمئة`. يُقرأ التاريخ الميلادي (`YYYY-MM-DD` أو `DD/MM/YYYY`) بترتيب اليوم ثم اسم الشهر ثم السنة؛ يأتي اسم الشهر من `Intl.DateTimeFormat` بحسب `locale` المستخدم للتنسيق (`'ar-SA'` افتراضيًا).
- يحوّل `numbers: 'digits'` الأرقام العربية الهندية والفارسية إلى أرقام ASCII دون كتابتها بالحروف، وتبقى صيغة التاريخ والفواصل العددية كما كُتبت.

تبقى العبارات والجمل والأسطر القصيرة المتجاورة في مقطع واحد إذا اتّسع لها. عند تجاوز الحدّ، تفضّل الدالة الفصل عند علامة ترقيم أو نهاية سطر، ثم بين الكلمات. ولا تقسّم الكلمة نفسها إلا إذا تجاوز طولها الحدّ.

**حالة القراءة.** تكون `supported` بقيمة `false` أثناء العرض على الخادم. يتحقّق المكوّن بعد التركيب من توفّر `speechSynthesis` و`SpeechSynthesisUtterance` معًا. أمّا في نطاق Vue مستقلّ (`effectScope()`)، كما في مخزن الحالة، فتتمّ التهيئة فورًا على العميل. يعكس `voices` كامل قائمة `getVoices()`. يحلّ طلب `speak` الجديد محلّ الطلب السابق. إذا كانت القائمة فارغة، ينتظر الطلب الحدث `voiceschanged` حتى عند تمرير `voice` صراحةً. لا تصبح قيمة المرجع المنطقي `missingArabicVoice` (للقراءة فقط) `true` إلا إذا كان النطق مدعومًا وكانت القائمة غير فارغة وخلت من صوت عربي. عندئذ لا يُشغَّل الطلب، ويمكن إعادة المحاولة بعد تثبيت صوت عربي وظهوره في القائمة. عند إلغاء تركيب المكوّن أو إيقاف النطاق يُزال المستمع وتتوقف قراءته. تؤثّر أوامر الإلغاء والإيقاف المؤقت والاستئناف الأصلية في محرّك النطق المشترك. راجع [دليل القراءة الصوتية](/ar/guide/speech) لمثال عملي وحدود دعم الأجهزة.

## تفقيط الأرقام والمبالغ {#arabic-words}

دالتان نقيتان دون أي استيراد من Vue لتحويل الأرقام والمبالغ إلى كلمات عربية فصيحة، مع دالة تركيبية تفاعلية لـ Vue. راجع [دليل تفقيط الأرقام والمبالغ](/ar/guide/words) لتفاصيل القواعد والأمثلة.

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `numberToArabicWords` | `(value: number \| bigint, options?: NumberToArabicWordsOptions) => string` | تفقيط عدد صحيح ضمن النطاق `±999_999_999_999_999` بالعربية الفصحى في حالة الرفع. ترمي `RangeError` عند تمرير قيمة غير منتهية أو كسرية أو خارج النطاق. |
| `amountToArabicWords` | `(value: number \| bigint \| string, options: AmountToArabicWordsOptions) => string` | تفقيط مبلغ مالي بوحدتيه الرئيسية والفرعية مع تقريب دقيق للنصف بعيدًا عن الصفر دون أخطاء الفاصلة العائمة. تدعم `SAR` و`AED` و`EGP` و`KWD` و`BHD` و`OMR` و`QAR` و`JOD` و`USD` و`EUR`. ترمي `RangeError` للمدخلات غير الصالحة أو خارج النطاق أو العملات غير المدعومة. |
| `useArabicWords` | `(value: MaybeRefOrGetter<ArabicWordsInput>, options?: MaybeRefOrGetter<UseArabicWordsOptions \| undefined>) => ComputedRef<string>` | دالة تركيبية تفاعلية تغلّف `numberToArabicWords` و`amountToArabicWords`. تعيد `''` مع `null` أو `undefined` أو النص الفارغ أو غير الصالح، وهي آمنة مع SSR. |
| `parseArabicNumberWords` | `(text: string, options?: ParseArabicNumberWordsOptions) => ParseArabicNumberWordsResult` | تحليل عبارة عددية عربية في بداية النص (الفصحى إضافة إلى الصيغ المصرية والخليجية المنطوقة افتراضيًا) إلى `{ ok, value, matched, rest }` أو `{ ok: false, reason }`. لا ترمي أبدًا. راجع [دليل التحليل](/ar/guide/number-words-parse). |
| `parseArabicAmount` | `(text: string, options?: ParseArabicAmountOptions) => ParseArabicAmountResult` | تحليل مبلغ مالي عربي بأسماء عملات `amountToArabicWords` إلى `{ ok: true, value, currency, minor, matched, rest }` أو `{ ok: false, reason }`. تُحسم الوحدة المجردة إلى أول عملة مدمجة تستخدمها. لا ترمي أبدًا. |
| `useArabicNumberWords` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseArabicNumberWordsOptions \| undefined>) => UseArabicNumberWordsReturn` | دالة تركيبية تفاعلية تغلّف المحلّلين: مراجع محسوبة `value` و`amount` و`error`؛ آمنة مع SSR. |

```ts
export type ArabicNumberWordsDialect = 'egyptian' | 'gulf'
export type ArabicNumberWordsParseReason = 'empty' | 'no-match' | 'invalid-sequence' | 'out-of-range' | 'unknown-currency'
export interface ParseArabicNumberWordsOptions { dialects?: readonly ArabicNumberWordsDialect[] }
export type ParseArabicNumberWordsResult =
  | { ok: true, value: number, matched: string, rest: string }
  | { ok: false, reason: ArabicNumberWordsParseReason }
export interface ParseArabicAmountOptions extends ParseArabicNumberWordsOptions { currency?: ArabicCurrencyCode }
export type ParseArabicAmountResult =
  | { ok: true, value: number, currency: ArabicCurrencyCode, minor: number, matched: string, rest: string }
  | { ok: false, reason: ArabicNumberWordsParseReason }
export interface UseArabicNumberWordsReturn {
  value: ComputedRef<number | null>
  amount: ComputedRef<{ ok: true, value: number, currency: ArabicCurrencyCode, minor: number, matched: string, rest: string } | null>
  error: ComputedRef<ArabicNumberWordsParseReason | null>
}
```

```ts
export type ArabicWordsGender = 'masculine' | 'feminine'
export type ArabicCurrencyCode =
  | 'SAR' | 'AED' | 'EGP' | 'KWD' | 'BHD'
  | 'OMR' | 'QAR' | 'JOD' | 'USD' | 'EUR'

export interface NumberToArabicWordsOptions {
  gender?: ArabicWordsGender // الافتراضي: 'masculine'
  negativePrefix?: string    // الافتراضي: 'سالب'
  hundredAlef?: boolean      // الافتراضي: false ('مئة' مقابل 'مائة')
}

export interface AmountToArabicWordsOptions {
  currency: ArabicCurrencyCode
  only?: boolean             // الافتراضي: true ('فقط ... لا غير')
  negativePrefix?: string    // الافتراضي: 'سالب'
  hundredAlef?: boolean      // الافتراضي: false
}

export type ArabicWordsInput = number | bigint | string | null | undefined
export type UseArabicWordsOptions = NumberToArabicWordsOptions | AmountToArabicWordsOptions
```

## البيئة

| التصدير | التوقيع | الوصف |
| --- | --- | --- |
| `isClient` | `boolean` | تكون `true` عند وجود كل من `window` و`document`. |
| `isServer` | `boolean` | القيمة المعاكسة لـ `isClient`. |

## الأنواع الأساسية

### الاتجاه واللغة

```ts
type Direction = 'rtl' | 'ltr'
type DirectionOrAuto = Direction | 'auto'
type LocaleMap = Record<string, Direction>

type NumberingSystem =
  | 'latn'
  | 'arab'
  | 'arabext'
  | 'hanidec'
  | 'deva'
  | 'beng'
  | (string & {})
```

### RtlOptions

```ts
interface RtlOptions {
  locales?: string[] | LocaleMap
  defaultLocale?: string
  dir?: Direction
  syncDocument?: boolean
  htmlClass?: boolean | { rtl: string, ltr: string }
  numberingSystem?: NumberingSystem | Record<string, NumberingSystem>
  registerGlobals?: boolean
  persist?: false | 'localStorage' | 'cookie'
  persistKey?: string
}
```

يحفظ `persist` (افتراضيًا `false`) اللغة في المتصفح عند كل استدعاء لـ`setLocale()` ويستعيدها عند إنشاء `createRtl()` التالي، تحت مفتاح التخزين `persistKey` (افتراضيًا `'rtl-locale'`). ولا تُستعاد إلا لغة مهيّأة — ومع عدم تحديد `locales`، أي وسم يقبله `Intl.getCanonicalLocales` — ويبقى `dir` المثبّت مثبّتًا. تُتجاهل أخطاء التخزين، ولا يعمل شيء وقت الاستيراد أو على الخادم، ويوقف `dispose()` الكتابة. يستخدم وضع ملف تعريف الارتباط `path=/` و`SameSite=Lax` و`max-age` لمدة سنة واسمًا وقيمة مرمّزين. وتستبعد وحدة Nuxt كلا الخيارين وتحفظ عبر خيار `cookie` الخاص بها بدلًا منهما.

### ResolvedRtlOptions

```ts
interface ResolvedRtlOptions
  extends Required<Omit<RtlOptions, 'numberingSystem' | 'dir' | 'locales'>> {
  locales: LocaleMap
  dir: Direction
  numberingSystem?: NumberingSystem | Record<string, NumberingSystem>
}
```

### DirectionContext

```ts
interface DirectionContext {
  readonly dir: Ref<Direction>
  readonly isRtl: ComputedRef<boolean>
  readonly isLtr: ComputedRef<boolean>
  readonly locale: Ref<string>
  readonly startSide: ComputedRef<'left' | 'right'>
  readonly endSide: ComputedRef<'left' | 'right'>
  readonly sign: ComputedRef<1 | -1>
  setDirection: (dir: Direction) => void
  toggleDirection: () => Direction
  setLocale: (locale: string) => void
  htmlAttrs: () => { dir: Direction, lang: string }
  readonly isRoot: boolean
}
```

### RtlInstance

```ts
interface RtlInstance extends DirectionContext {
  readonly isRoot: true
  readonly options: ResolvedRtlOptions
  install: (app: App) => void
  dispose: () => void
}
```

### DirectionState وDirectionStateOptions

```ts
type DirectionState = Omit<DirectionContext, 'isRoot'>

interface DirectionStateOptions {
  dir: Direction
  locale: string
  locales?: LocaleMap
  pinned?: boolean
}
```

## أنواع الدوال التركيبية

### UseLogicalStylesReturn

```ts
interface UseLogicalStylesReturn {
  dir: ComputedRef<Direction>
  isRtl: ComputedRef<boolean>
  startSide: ComputedRef<'left' | 'right'>
  endSide: ComputedRef<'left' | 'right'>
  sign: ComputedRef<1 | -1>
  toLogical: (style: StyleObject, options?: LogicalStyleOptions) => StyleObject
  toPhysical: (style: StyleObject, dir?: Direction) => StyleObject
  property: (name: string, options?: LogicalStyleOptions) => string
  mirror: (value: number) => number
  arrow: (event: KeyboardEvent) => LogicalArrow | null
}
```

### UseInlineScrollOptions وUseInlineScrollReturn

```ts
interface UseInlineScrollOptions {
  tolerance?: number
}

interface UseInlineScrollReturn {
  readonly offset: Readonly<Ref<number>>
  readonly max: Readonly<Ref<number>>
  readonly atStart: Readonly<Ref<boolean>>
  readonly atEnd: Readonly<Ref<boolean>>
  scrollTo: (offset: number, options?: ScrollInlineOptions) => void
  scrollBy: (delta: number, options?: ScrollInlineOptions) => void
  scrollToStart: (options?: ScrollInlineOptions) => void
  scrollToEnd: (options?: ScrollInlineOptions) => void
}
```

### BoundFormatters

```ts
interface BoundFormatters {
  locale: string
  dir: Direction
  formatNumber: (value: number, options?: NumberFormatOptions) => string
  formatCurrency: (
    value: number,
    currency: string,
    options?: NumberFormatOptions,
  ) => string
  formatNumberRange: (
    start: number | bigint,
    end: number | bigint,
    options?: NumberFormatOptions,
  ) => string
  formatDate: (
    value: Date | number | string,
    options?: DateFormatOptions,
  ) => string
  formatDateRange: (
    start: Date | number | string,
    end: Date | number | string,
    options?: DateFormatOptions,
  ) => string
  formatList: (items: Iterable<string>, options?: ListFormatOptions) => string
  formatRelativeTime: (
    value: number,
    unit: Intl.RelativeTimeFormatUnit,
    options?: RelativeTimeFormatOptions,
  ) => string
  formatPlural: (count: number, forms: PluralForms, options?: FormatPluralOptions) => string
  formatDisplayName: (code: string, options: FormatDisplayNameOptions) => string
  parseNumber: (text: string, options?: ParseNumberOptions) => number
  compareText: typeof compareText
  sortByLocale: typeof sortByLocale
}
```

### أنواع خيارات التنسيق

```ts
interface FormatOptionsBase {
  locale?: string
  numberingSystem?: NumberingSystem
  isolate?: boolean | DirectionOrAuto
}

type NumberFormatOptions = FormatOptionsBase & Intl.NumberFormatOptions
type DateFormatOptions = FormatOptionsBase & Intl.DateTimeFormatOptions
type ListFormatOptions = FormatOptionsBase & Intl.ListFormatOptions
type RelativeTimeFormatOptions = FormatOptionsBase & Intl.RelativeTimeFormatOptions
type FormatPluralOptions = FormatOptionsBase & { type?: 'cardinal' | 'ordinal' }

interface PluralForms extends Partial<Record<'zero' | 'one' | 'two' | 'few' | 'many' | 'other', string>> {
  other: string
}

interface FormatDisplayNameOptions {
  type: 'language' | 'region' | 'currency' | 'script' | 'calendar' | 'dateTimeField'
  locale?: string
  style?: 'long' | 'short' | 'narrow'
  languageDisplay?: 'dialect' | 'standard'
  fallback?: 'code' | 'none'
}

interface ParseNumberOptions {
  locale?: string
  numberingSystem?: NumberingSystem
}
```

## نوع النص ثنائي الاتجاه

```ts
interface BidiRun {
  text: string
  dir: Direction
  isolated: boolean
  hasStrong: boolean
}
```

## أنواع الأنماط المنطقية

```ts
type LogicalArrow = 'next' | 'previous' | 'first' | 'last' | 'up' | 'down'

interface LogicalStyleOptions {
  size?: boolean
  values?: boolean
  shorthands?: boolean
}

type StyleObject = Record<string, string | number | undefined>
```

## أنواع التمرير السطري

```ts
interface ScrollInlineOptions {
  behavior?: ScrollBehavior
}

interface ScrollInlineEdges {
  atStart: boolean
  atEnd: boolean
}
```

## أنواع البحث

```ts
interface SearchOptions {
  taMarbuta?: boolean
  alefMaqsura?: boolean
  digits?: boolean
}

interface SearchMatch {
  start: number
  end: number
}
```

## أنواع الوسوم

```ts
type TagKind = 'hashtag' | 'mention'

interface TagMatch {
  start: number // إزاحة UTF-16 عند العلامة
  end: number // إزاحة UTF-16 بعد آخر محرف في الوسم
  kind: TagKind
  value: string // الوسم دون علامته
  raw: string // الوسم مع علامته
}

interface TagRange {
  start: number
  end: number
}

interface TagOptions {
  kinds?: readonly TagKind[] | null // الافتراضي ['hashtag', 'mention']
  maxLength?: number | null // الافتراضي 100؛ والقيمة Infinity تلغي الحد
  ignore?: readonly TagRange[] | null // نطاقات متخطّاة مثل نطاقات الروابط
}

interface TagSegmentsOptions extends TagOptions {
  isolate?: boolean | null // الافتراضي true
}

interface TagSegment {
  type: 'text' | 'tag'
  text: string // نص عادي؛ ويحمل الوسم علامته وزوج العزل
  kind?: TagKind // للوسوم فقط
  key?: string // للوسوم فقط: مفتاح normalizeTag
  dir?: Direction // للوسوم فقط: من أول حرف قوي في القيمة
}

interface UseTagsReturn {
  tags: ComputedRef<TagMatch[]>
  segments: ComputedRef<TagSegment[]>
  keys: ComputedRef<Map<string, number>>
}
```

## أنواع التوجيهات {#نوع-التوجيه}

## أنواع الاختصار

```ts
interface TruncateOptions {
  ellipsis?: string // الافتراضي '…' (U+2026)؛ تُحسب ضمن maxLength
  unit?: 'grapheme' | 'word' // الافتراضي 'grapheme'
  locale?: string // لغة BCP 47 تُمرَّر إلى Intl.Segmenter؛ يعود الوسم غير الصالح إلى الافتراضي لبيئة التشغيل
  isolate?: boolean // الافتراضي false؛ تغليف النتيجة بـ FSI ... PDI
}
```

## أنواع الأسماء اللطيفة

```ts
type SlugMode = 'unicode' | 'ascii'
type SlugDigits = 'latin' | 'native'

interface SlugOptions {
  mode?: SlugMode
  separator?: string
  maxLength?: number
  lowercase?: boolean
  digits?: SlugDigits
  fallback?: string
}

interface UseSlugReturn {
  slug: ComputedRef<string>
  setManual: (value: string) => void
  reset: () => void
  isManual: ComputedRef<boolean>
}
```

## أنواع تخطيط لوحة المفاتيح

```ts
type KeyboardLayout = 'us' | 'ar'

interface ConvertLayoutOptions {
  from: KeyboardLayout // مطلوب: التخطيط الذي كُتب به النص
  to: KeyboardLayout // مطلوب: التخطيط المقصود للنص
}

interface GuessLayoutMistakeOptions {
  minLength?: number // الافتراضي 3؛ ودونه لا يُفحص النص أصلًا
  words?: readonly string[] // مفردات التطبيق، تُطابَق ككلمات كاملة
}

interface LayoutMistake {
  mistaken: boolean
  from: KeyboardLayout
  to: KeyboardLayout
  converted: string // التحويل عند الخطأ، والنص الأصلي وإلا
  score: number // الثقة ضمن [0, 1]؛ والخطأ يحتاج 0.6 فأكثر
}

interface UseLayoutFixReturn {
  mistaken: ComputedRef<boolean>
  suggestion: ComputedRef<string> // '' ما دام لا يوجد خطأ
  apply: () => string
}
```

## أنواع الكتابة بالحروف اللاتينية

```ts
type RomanizeScheme = 'icao' | 'simple'

interface RomanizeOptions {
  scheme?: RomanizeScheme // default 'simple'
}
```

## أنواع الحروف الأولى

```ts
interface InitialsResult {
  text: string // الحروف المختارة مجمّعة بفاصلها، جاهزة للعرض
  letters: string[] // الحروف الأولية المختارة بترتيب القراءة، وكل حرف لاتيني منها مرفوع إلى حرف كبير
  dir: 'rtl' | 'ltr' // 'rtl' إذا كان أول حرف مختار حرفًا من الخط العربي
}

interface InitialsOptions {
  max?: number // الافتراضي 2؛ القيمة غير المحدودة أو الأقل من 1 ترجع إلى 2
  separator?: string // الافتراضي الصفر ذو العرض غير الوصل بين الحروف العربية، و'' فيما عدا ذلك
  skipWords?: ReadonlySet<string> // الافتراضي INITIALS_SKIP_WORDS، تُطابق على مستوى الكلمة وبعد تقليل الحروف
}

interface UseInitialsOptions<T> extends InitialsOptions {
  palette?: readonly T[] // الألوان التي يجيب عنها color؛ الفقدان أو الخلو يرجع إلى فهرس الخانات
}

interface UseInitialsReturn<T> {
  initials: ComputedRef<InitialsResult>
  dir: ComputedRef<InitialsResult['dir']>
  color: ComputedRef<T | number>
}
```

## أنواع الأسماء العربية

```ts
type ArabicNameStyle = 'auto' | 'gulf' | 'levant' | 'egypt' | 'maghreb'
type ArabicNameParticleKind = 'nasab' | 'kunya' | 'prefix' | 'compound'
type ArabicNameOrder = 'given-family' | 'family-given' | 'full'

interface ArabicNameParticle {
  text: string // as written: 'بن', 'Abu', 'آل', 'عبد'
  kind: ArabicNameParticleKind
}

interface ParseArabicNameOptions {
  style?: ArabicNameStyle // default 'auto'
}

interface ParsedArabicName {
  given: string
  middle: string[] // father, grandfather, ... with their بن when written
  family: string // '' when none can be told apart
  particles: ArabicNameParticle[]
  kunya: string // a leading kunya, or ''
  confidence: number // 0 to 1
  parts: string[] // every unit in the order written
}

interface FormatArabicNameOptions {
  order?: ArabicNameOrder // default 'given-family'
  short?: boolean // default false
  initials?: boolean // default false
}

interface NameSortKeyOptions {
  locale?: string // default 'ar'
}

interface UseArabicNameOptions extends ParseArabicNameOptions, FormatArabicNameOptions, NameSortKeyOptions {}

interface UseArabicNameReturn {
  parsed: ComputedRef<ParsedArabicName>
  formatted: ComputedRef<string>
  sortKey: ComputedRef<string>
}
```

## أنواع المدد الزمنية

```ts
type DurationUnit = 'years' | 'months' | 'weeks' | 'days' | 'hours' | 'minutes' | 'seconds' | 'milliseconds'
type DurationInput = Partial<Record<DurationUnit, number>>
type DurationStyle = 'long' | 'short' | 'narrow' | 'digital'

interface FormatDurationOptions {
  locale?: string // الافتراضي 'en'؛ يعود الوسم غير السليم إلى رمز اللغة فيه ثم إلى 'en'
  style?: DurationStyle // الافتراضي 'long'
  numberingSystem?: string // الافتراضي: أرقام اللغة نفسها؛ والنظام غير المعروف يعود إلى 'latn'
  largestUnit?: DurationUnit // الافتراضي 'days' مع العدد، وأكبر حقل غير صفري مع الكائن
  smallestUnit?: DurationUnit // الافتراضي 'milliseconds'؛ وهي أيضًا الوحدة التي تُكتب بها المدة الصفرية
  maxUnits?: number // عدد صحيح لا يقل عن 1
}
```

## أنواع أرقام الهاتف

```ts
type PhoneRegion = 'SA' | 'AE' | 'KW' | 'QA' | 'BH' | 'OM' | 'EG' | 'JO'
type PhoneType = 'mobile' | 'fixed'
type PhoneInvalidReason = 'empty' | 'letters' | 'length' | 'prefix' | 'region'

interface NormalizePhoneOptions {
  defaultRegion?: PhoneRegion // المنطقة المفترضة عند غياب + أو 00
}

interface ValidatePhoneOptions {
  regions?: readonly PhoneRegion[] // تقييد المناطق المقبولة؛ وتعمل القائمة ذات العنصر الواحد كـ defaultRegion أيضًا
  mobileOnly?: boolean // الافتراضي false؛ رفض أرقام الهاتف الثابت عند true
  defaultRegion?: PhoneRegion
}

interface PhoneValidationResult {
  valid: boolean
  e164: string // صيغة E.164 القياسية عند الصلاحية (مثل '+966501234567') أو ''
  region?: PhoneRegion
  type?: PhoneType
  reason?: PhoneInvalidReason
}

interface FormatPhoneOptions {
  locale?: string // الافتراضي 'en'
  numberingSystem?: string // 'latn' أو 'arab' أو 'arabext' أو أي نظام أرقام في CLDR
  isolate?: boolean // الافتراضي true؛ تغليف الناتج بـ U+2066 LRI ... U+2069 PDI
}
```

## أنواع أحجام الملفات

```ts
type FileSizeStandard = 'si' | 'iec'

interface FormatFileSizeOptions {
  locale?: string // الافتراضي 'en'؛ يعود الوسم غير السليم إلى رمز اللغة فيه ثم إلى 'en'
  standard?: FileSizeStandard // الافتراضي 'si'
  maximumFractionDigits?: number // الافتراضي 1، وصفر للبايت؛ عدد صحيح من 0 إلى 20
  unitDisplay?: 'short' | 'long' | 'narrow' // الافتراضي 'long'؛ لـ si فقط
  numberingSystem?: string // الافتراضي: أرقام اللغة نفسها؛ والنظام غير المعروف يعود إلى 'latn'
}
```

## أنواع إدخال الوقت

```ts
type TimeInputError = 'empty' | 'syntax' | 'range' | 'ambiguous'
type Meridiem = 'am' | 'pm'

interface ParseTimeInputOptions {
  hour12?: boolean // افتراضيًا false
  defaultMeridiem?: Meridiem
  allowSeconds?: boolean // افتراضيًا false
  allowEndOfDay?: boolean // افتراضيًا false
}

interface TimeOfDay {
  hour: number // 0–23، أو 24 للوقت 24:00
  minute: number
  second?: number
}

interface ParsedTime {
  hour: number
  minute: number
  second: number
  text24: string // HH:mm، أو HH:mm:ss إذا كُتبت الثواني
}

type ParseTimeInputResult = ({ ok: true } & ParsedTime) | { ok: false, reason: TimeInputError }

interface FormatTimeOfDayOptions {
  locale?: string // افتراضيًا 'en'
  hour12?: boolean // افتراضيًا نظام الساعات الخاص باللغة
  numberingSystem?: NumberingSystem // افتراضيًا 'arab' للغات العربية وإلا 'latn'؛ والأولوية لـ -u-nu-
  isolate?: boolean | DirectionOrAuto // افتراضيًا true ‏(FSI … PDI)
}

type TimeStepUnit = 'hour' | 'minute'

interface StepTimeOptions {
  unit: TimeStepUnit
  delta: number
  step?: number // افتراضيًا 1
  wrap?: boolean // افتراضيًا true
}

type TimeInputModel = Ref<string> | Ref<string | undefined> | Ref<string | null> | Ref<string | null | undefined>

interface UseTimeInputOptions {
  locale?: MaybeRefOrGetter<string | undefined>
  hour12?: MaybeRefOrGetter<boolean | undefined>
  step?: MaybeRefOrGetter<number | undefined> // دقائق السهمين، افتراضيًا 1
  defaultMeridiem?: MaybeRefOrGetter<Meridiem | undefined>
  allowSeconds?: MaybeRefOrGetter<boolean | undefined>
  allowEndOfDay?: MaybeRefOrGetter<boolean | undefined>
  onCommit?: (value: ParsedTime | null) => void
}

interface TimeInputAttrs {
  'dir': 'auto'
  'aria-invalid': 'true' | 'false'
}

type TimeInputKeyEvent = Pick<KeyboardEvent, 'key' | 'preventDefault'>
  & Partial<Pick<KeyboardEvent, 'defaultPrevented' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing' | 'keyCode'>>

interface UseTimeInputReturn {
  value: ComputedRef<ParsedTime | null>
  isValid: ComputedRef<boolean>
  error: ComputedRef<TimeInputError | null>
  inputAttrs: ComputedRef<TimeInputAttrs>
  announcement: Readonly<Ref<string>>
  onBlur: () => void
  onKeydown: (event: TimeInputKeyEvent) => void
}
```

## أنواع أسماء الملفات

```ts
interface FilenameInfo {
  base: string // كما ورد؛ لا تدخل فيه النقاط والمسافات في النهاية
  ext: string // الامتداد الحقيقي دون النقطة، أو ''
  hasBidiOverride: boolean
  hasControlChars: boolean // محارف C0 أو C1 أو محارف تنسيق غير مرئية؛ لا يُحتسب ZWNJ وZWJ
  reservedOnWindows: boolean
  byteLength: number // بايتات UTF-8
  spoofRisk: boolean
}

interface SanitizeFilenameOptions {
  maxBytes?: number // الافتراضي 255؛ القيمة Infinity تلغي الحد
  replacement?: string // الافتراضي '_'؛ ويُنقّى هو نفسه
  keepArabic?: boolean // الافتراضي true
  fallback?: string // الافتراضي 'file'
}

type FileNameSource = string | { readonly name: string } | null | undefined

interface UseFileNameReturn {
  name: ComputedRef<string>
  safeName: ComputedRef<string>
  display: ComputedRef<string>
  risk: ComputedRef<boolean>
  info: ComputedRef<FilenameInfo>
}
```

## أنواع الكميات والوحدات

```ts
type UnitId =
  | 'mm' | 'cm' | 'm' | 'km' | 'in' | 'ft' | 'mi'
  | 'mg' | 'g' | 'kg' | 't' | 'lb'
  | 'ml' | 'l'
  | 'm2' | 'km2' | 'ha' | 'ft2' | 'feddan' | 'dunam'
  | 'km/h' | 'm/s' | 'mph'
  | 'celsius' | 'fahrenheit' | 'kelvin'

type UnitDimension = 'length' | 'mass' | 'volume' | 'area' | 'speed' | 'temperature'

type ParseQuantityReason = 'empty' | 'syntax' | 'unit' | 'range'

interface ParseQuantityOptions {
  dimension?: UnitDimension
}

interface ParsedQuantity {
  ok: true
  value: number // as written, in `unit`; not converted and not rounded
  unit: UnitId
  dimension: UnitDimension
}

interface ParseQuantityFailure {
  ok: false
  reason: ParseQuantityReason
}

type ParseQuantityResult = ParsedQuantity | ParseQuantityFailure

interface FormatQuantityOptions {
  locale?: string // default 'en'
  unitDisplay?: 'short' | 'long' | 'narrow' // default 'short'
  numberingSystem?: NumberingSystem // default 'arab' for Arabic locales, 'latn' otherwise
}

interface UseQuantityOptions {
  to: MaybeRefOrGetter<UnitId>
  dimension?: MaybeRefOrGetter<UnitDimension | undefined> // default: the dimension of `to`
  locale?: MaybeRefOrGetter<string | undefined>
  unitDisplay?: MaybeRefOrGetter<'short' | 'long' | 'narrow' | undefined>
}

interface UseQuantityReturn {
  parsed: ComputedRef<ParseQuantityResult>
  converted: ComputedRef<number | null>
  formatted: ComputedRef<string>
  error: ComputedRef<ParseQuantityReason | null>
}
```

## نوع التوجيه

```ts
type RtlDirectiveValue =
  | DirectionOrAuto
  | boolean
  | undefined
  | null
  | { dir?: DirectionOrAuto, isolate?: boolean }

type DigitsDirectiveValue = { to?: 'latn' | 'arab' | 'arabext'; decimal?: boolean } | undefined
type ArabicListDirectiveValue = ListMarkerStyle | ListMarkerOptions | undefined
```

الإعدادان الافتراضيان للتوجيه `v-digits` هما `to: 'latn'` و`decimal: false`. إذا فعّلت `decimal: true` مع الإبقاء على الأرقام الغربية، تحوّلت `١٬٢٣٤٫٥` إلى النص `'1234.5'`. يحافظ التوجيه على الأصفار في بداية النص؛ لا تستخدم `v-model.number` إلا إذا أردت أن تحوّل Vue الناتج إلى عدد.

## الخاصية العامة في Vue

يؤدي تثبيت `createRtl()` أيضًا إلى توسيع `ComponentCustomProperties` في Vue بإضافة:

```ts
$rtl: RtlInstance
```

يتيح ذلك استخدام `this.$rtl` في مكونات Options API. أما في `<script setup>`، فيُفضّل استخدام `useRtl()` أو `useDirection()`.
