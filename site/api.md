# API reference

Every export from `src/index.ts` is listed below. Import these names from `vue-rtl-kit` unless a guide shows the separate `vue-rtl-kit/nuxt` or `vue-rtl-kit/styles.css` entry point.

```ts
import { createRtl } from 'vue-rtl-kit'
import type { Direction } from 'vue-rtl-kit'
```

## Store and composables

| Export | Signature | Description |
| --- | --- | --- |
| `createRtl` | `(options?: RtlOptions) => RtlInstance` | Create the root direction store and Vue plugin. |
| `createDirectionState` | `(options: DirectionStateOptions) => DirectionState` | Create standalone reactive direction state. |
| `useDirection` | `() => DirectionContext` | Resolve the nearest scope, root store, or detached fallback. |
| `useRtl` | `() => RtlInstance` | Resolve the root store; throws when the plugin is absent. |
| `useAutoDir` | `(textRef: MaybeRefOrGetter<string \| null \| undefined>, fallback?: MaybeRefOrGetter<Direction \| undefined>) => ComputedRef<Direction>` | Compute direction from the first strong character. Empty or directionless text uses `fallback` (default `'ltr'`). No DOM or plugin required. See the [composable guide](/guide/v-auto-dir#use-auto-dir). |
| `useKashidaJustify` | `(elRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, textRef: MaybeRefOrGetter<string>, options?: KashidaJustifyOptions) => ComputedRef<string>` | Fit a [single-line Arabic heading](#kashida) to the available width after mount; the original string is rendered during SSR. |
| `useLogicalStyles` | `() => UseLogicalStylesReturn` | Direction-bound logical style helpers. |
| `useFormat` | `() => ComputedRef<BoundFormatters>` | Locale-bound number, currency, date, list, relative-time, and plural formatters, the `formatDateRange` and `formatNumberRange` range formatters, plus `formatDisplayName`, `parseNumber`, `compareText`, and `sortByLocale`. |
| `useInlineScroll` | `(target: MaybeRefOrGetter<Element \| null \| undefined>, options?: UseInlineScrollOptions) => UseInlineScrollReturn` | Logical inline scroll state and controls for horizontal scrollers in LTR and RTL; SSR-safe. |
| `useLogicalPlacement` | `(placement: MaybeRefOrGetter<LogicalPlacement>, target?: Ref<HTMLElement \| null>) => ComputedRef<PhysicalPlacement>` | Resolve a reactive [logical placement](#logical-placement) against the target's computed direction, or the current direction scope when no target is mounted or during SSR. |
| `useRovingFocus` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options?: MaybeRefOrGetter<RovingFocusOptions \| undefined>) => RovingFocusController` | Attach direction-aware [roving tabindex focus](#roving-focus) to a Vue container ref with reactive options and automatic unmount cleanup; SSR-safe. |
| `useTabs` | `(options: UseTabsOptions) => UseTabsReturn` | Headless [RTL tabs](#tabs) with direction-mirrored keyboard navigation, linked ARIA attributes, `ResizeObserver`-driven logical `indicatorStyle`, and `scrollIntoView`; SSR-safe. |
| `usePagination` | `(options: UsePaginationOptions) => UsePaginationReturn` | Reactive [pagination](#pagination) with localized labels, page actions, and RTL-aware keyboard and focus behavior; SSR-safe. |
| `useMenu` | `(options: UseMenuOptions) => UseMenuReturn` | State for a nested [menu](#menu): the open path, direction-aware keys, focus handling, ARIA props, and submenu placement. SSR-safe. |
| `useBreadcrumbs` | `<T>(options: UseBreadcrumbsOptions<T>) => UseBreadcrumbsReturn<T>` | Reactive [breadcrumbs](#breadcrumbs) with a collapsible middle, direction-aware separators, isolated labels, a schema.org list, and optional width fitting; SSR-safe. |
| `useReorderList` | `<T, K extends ReorderItemKey>(model: Ref<T[]>, options: UseReorderListOptions<T, K>) => UseReorderListReturn<T, K>` | [Keyboard reordering](#reorder) for lists and grids with RTL-aware focus, a cancellable preview, and localized announcements; SSR-safe. |
| `useCarousel` | `(options: UseCarouselOptions) => UseCarouselReturn` | Reactive [carousel](#carousel) with step maths, mirrored keys, a signed offset, autoplay that respects reduced motion, and ARIA props for your own markup; SSR-safe. |
| `useMarquee` | `(options?: UseMarqueeOptions) => UseMarqueeReturn` | Reactive [marquee](#marquee) with direction-aware flow, ResizeObserver measurement, hover/focus/hidden-tab pausing, and reduced-motion shutdown; SSR-safe. |
| `useStepper` | `(options: UseStepperOptions) => UseStepperReturn` | Reactive [stepper](#stepper) with step states, direction-aware navigation, ready-to-bind item and list props, and progress; SSR-safe. |
| `useRating` | `useRating({ value, max?, step?, readonly?, dir?, label?, onChange? })` | Bind a writable number ref to a custom [star rating](#rating) with hover preview and RTL-aware controls. |
| `useTypeahead` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options?: MaybeRefOrGetter<TypeaheadOptions \| undefined>) => TypeaheadController` | Attach Arabic-aware [typeahead](#typeahead) to a Vue container ref with reactive options and automatic unmount cleanup; SSR-safe. |
| `useCombobox` | `<T>(options: UseComboboxOptions<T>) => UseComboboxReturn<T>` | Reactive [combobox (autocomplete)](#combobox) state: folded `filtered` options, `open`/`active` refs, ready-to-bind `inputProps`/`listboxProps`/`optionProps`, and a localized `announcement`; SSR-safe. |
| `useVirtualList` | `(options: UseVirtualListOptions) => UseVirtualListReturn` | A [virtual list](#virtual-list) measured from the inline start: the rendered `items` with logical styles, `totalSize`, `scrollToIndex`, and mirrored arrow keys; SSR-safe. |
| `useSwitch` | `(options: UseSwitchOptions) => UseSwitchReturn` | Reactive [toggle switch](#switch) state: `checked`, `toggle`, `thumbStyle`, and ready-to-bind `rootProps` with RTL-aware keyboard and pointer drag handling; SSR-safe. |
| `useSwipeRow` | `(options?: UseSwipeRowOptions) => UseSwipeRowReturn` | Reactive [swipe row](#swipe-row) state: `state`, `rowStyle`, `onPointerdown`, `onKeydown`, `open`, `close`, and `dir`; SSR-safe. |
| `useShortcut` | `(shortcut: MaybeRefOrGetter<Shortcut>, handler: (event: KeyboardEvent) => void, options?: UseShortcutOptions) => void` | Bind a [keyboard shortcut](#keyboard-shortcuts) with a reactive target and enabled state; listens after mount and cleans up on unmount. |
| `useIconMirror` | `(name: MaybeRefOrGetter<string \| null \| undefined>, options?: UseIconMirrorOptions) => UseIconMirrorReturn` | Computed `mirrored`, `style`, and `class` for an icon name, following the current direction scope or a `dir` option; see [icon mirroring](#rtl-icon). SSR-safe. |
| `useAlphabetIndex` | `<T>(items: MaybeRefOrGetter<readonly T[]>, options?: UseAlphabetIndexOptions<T>) => UseAlphabetIndexReturn<T>` | Reactive [alphabet index](#alphabet-index) with computed `sections` and `letters` and optional `scrollTo(letter)` behavior; SSR-safe. |
| `useIban` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseIbanOptions \| undefined>) => UseIbanReturn` | Read-only [IBAN field state](#iban) for a reactive source and options; SSR-safe. |
| `useAddress` | `(source: MaybeRefOrGetter<PostalAddress \| null \| undefined>, options?: MaybeRefOrGetter<UseAddressOptions \| undefined>) => UseAddressReturn` | Read-only `lines` and `text` computed refs for a [country-aware postal address](#addresses) following reactive address, options, and active locale; SSR-safe. |
| `useNationalId` | `(source: MaybeRefOrGetter<string \| null \| undefined>, country: MaybeRefOrGetter<C>, options?: MaybeRefOrGetter<FormatNationalIdOptions \| undefined>) => UseNationalIdReturn<C>` | Read-only [national ID field state](#national-id) (`valid`, `normalized`, `formatted`, `info`, `reason`) for a reactive source and country; SSR-safe. |
| `usePrayerTimes` | `(options: MaybeRefOrGetter<PrayerOptions>)` | Computed refs for the [prayer timetable](#prayer), next prayer and seconds remaining. No timer during SSR. |
| `useBusinessDays` | `(options?: MaybeRefOrGetter<UseBusinessDaysOptions \| undefined>) => UseBusinessDaysReturn` | Reactive `weekend` and `firstDayOfWeek` computed refs plus pre-bound [workweek and business-day helpers](#workweek) following reactive `country`, `weekend`, `holidays`, and `timeZone`; SSR-safe. |
| `useHijriDate` | `(date: MaybeRefOrGetter<HijriDateInput \| null \| undefined>, options?: MaybeRefOrGetter<UseHijriDateOptions \| undefined>) => UseHijriDateReturn` | Reactive [Hijri parts and localized text](#hijri) following the date, the active locale, the numbering system configured in `createRtl()` (explicit option wins), and the calendar/style options; `null` parts for an invalid or out-of-range date; SSR-safe. |
| `useOccasions` | `(date?: MaybeRefOrGetter<HijriDateInput \| null \| undefined>, options?: MaybeRefOrGetter<UseOccasionsOptions \| null \| undefined>) => UseOccasionsReturn` | Reactive [Islamic occasions](#occasions) of a day: computed `today`, `next`, and `ramadan`, read again at local midnight; the timer is cleared with the scope and never starts on the server. |
| `useArabicDatePhrase` | `(text: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<UseArabicDatePhraseOptions \| undefined>) => UseArabicDatePhraseReturn` | Read-only [date phrase](#date-phrases) result, start date, and localized preview as computed refs; SSR-safe. |
| `useZatcaQr` | `(source: MaybeRefOrGetter<ZatcaInvoiceInput \| null \| undefined>) => UseZatcaQrReturn` | Read-only [ZATCA QR state](#zatca) (`payload`, `valid`, `problems`) for a reactive invoice object, ref, or getter. `payload` is `''` until every field can be written; SSR-safe. |
| `useCsvImport` | `<S extends CsvSchema>(schema: MaybeRefOrGetter<S>, options?: MaybeRefOrGetter<UseCsvImportOptions \| undefined>) => UseCsvImportReturn<S>` | Read a CSV `File` or `Blob` from an Arabic spreadsheet and expose read-only [import state](#csv-import) (`status`, `encoding`, `delimiter`, `headers`, `mapping`, `preview`, `rows`, `errors`) plus `load(file)` and `reset()`; SSR-safe. |
| `useCsvExport` | `(rows: MaybeRefOrGetter<readonly CsvExportRow[] \| null \| undefined>, options?: MaybeRefOrGetter<CsvExportOptions \| undefined>) => UseCsvExportReturn` | Export reactive rows as [CSV for Arabic Excel](#csv-export): a read-only computed `csv` ref plus `download(filename?)`, a no-op on the server; SSR-safe. |
| `useSlug` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<SlugOptions \| undefined>) => UseSlugReturn` | A [slug](#slugify) that follows a title until `setManual(value)` and follows it again after `reset()`; SSR-safe. |
| `useLayoutFix` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<GuessLayoutMistakeOptions \| undefined>) => UseLayoutFixReturn` | A reactive [layout hint](#layout) for a search box that received text typed on the wrong keyboard layout: `mistaken` and `suggestion` computed refs plus `apply()`; SSR-safe. |
| `useArabicWords` | `(value: MaybeRefOrGetter<ArabicWordsInput>, options?: MaybeRefOrGetter<UseArabicWordsOptions \| undefined>) => ComputedRef<string>` | Reactively spell a number or monetary amount in [Arabic words (tafqit)](#arabic-words); returns `''` on empty or invalid input; SSR-safe. |
| `useFileName` | `(source: MaybeRefOrGetter<FileNameSource>, options?: MaybeRefOrGetter<SanitizeFilenameOptions \| undefined>) => UseFileNameReturn` | Follow a `File` from a file input or drop zone, or a name, with read-only [file name](#filenames) refs `name`, `safeName`, `display`, `risk` and `info`; SSR-safe. |
| `useValidationMessages` | `(options?: UseValidationMessagesOptions) => UseValidationMessagesReturn` | Bind [validation messages](#validation) to reactive locale and field labels; SSR-safe. |
| `useTags` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<TagSegmentsOptions \| null \| undefined>) => UseTagsReturn` | Follow a post or a draft with read-only [hashtag and mention](#tags) refs `tags`, `segments` (each tag isolated so its sign stays first) and `keys` (key to count); SSR-safe. |
| `useQuantity` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options: UseQuantityOptions) => UseQuantityReturn` | Follow a text field that holds a [quantity](#units) such as `٥ كم` or `2.5 feddan`: read-only `parsed`, `converted` (in the `to` unit), `formatted` and `error` refs; SSR-safe. |
| `useArabicFont` | `(options: UseArabicFontOptions) => UseArabicFontReturn` | Prepare [Arabic web fonts](#fonts), SSR styles and optional preload links. |
| `useMoney` | `(currency: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<FormatMoneyOptions \| undefined>) => UseMoneyReturn` | Bind [money](#money) `format`, `parse` and `info` to a currency and to the direction context's locale and numbering system; SSR-safe. |
| `useArabicSpeech` | `(options?: UseArabicSpeechOptions) => UseArabicSpeechReturn` | Read [Arabic text aloud](#speech) with a device voice; track voice availability and playback in a component or standalone Vue effect scope. |
| `useArabicNumberWords` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseArabicNumberWordsOptions \| undefined>) => UseArabicNumberWordsReturn` | Reactively parse [Arabic number words](#arabic-words) with computed `value`, `amount` and `error`; SSR-safe. See the [parsing guide](/guide/number-words-parse). |
| `useTimeInput` | `(text: TimeInputModel, options?: UseTimeInputOptions) => UseTimeInputReturn` | Bind a text `v-model` ref to a [time-of-day field](#time-input) that reads Arabic, compact and AM/PM times, rewrites a valid time in the locale format on blur, steps it with ArrowUp/ArrowDown and PageUp/PageDown, and fills an `aria-live` announcement; SSR-safe. |
| `useNumberInput` | `(model: NumberInputModel, options?: MaybeRefOrGetter<UseNumberInputOptions \| undefined>) => UseNumberInputReturn` | Bind a numeric `v-model` ref to a [localized number input](#number-input) with live grouping, caret preservation, paste sanitization, `min`/`max` clamping on blur, and LTR isolation; SSR-safe. |
| `useRangeSlider` | `<T extends RangeSliderValue>(options: UseRangeSliderOptions<T>) => UseRangeSliderReturn` | [One- or two-thumb slider](#range-slider) bindings with pointer and keyboard handlers, slider ARIA props, and logical styles; SSR-safe. |
| `useOtpInput` | `(model: OtpInputModel, options?: MaybeRefOrGetter<UseOtpInputOptions \| undefined>) => UseOtpInputReturn` | Manage `N` split [OTP / PIN inputs](#otp) laid out left to right even in `dir="rtl"` forms, with focus forwarding, Backspace back-stepping, visual arrow navigation, SMS paste extraction, translated `aria-label`s, single-fire `onComplete`, and SSR safety. |
| `useSmsCounter` | `(text: MaybeRefOrGetter<string>, options?: UseSmsCounterOptions) => UseSmsCounterReturn` | Estimate [SMS segments](#sms-counter) for a reactive draft, flag an optional segment limit, and format the label for the UI locale. |
| `usePluralize` | `(forms: MaybeRefOrGetter<PluralForms \| null \| undefined>) => UsePluralizeReturn` | A bound [`formatCount`](#plural-counts) and `pickForm` plus a computed `form` helper and the bound `numberingSystem`, following the nearest provider locale and the `createRtl()` numbering system; SSR-safe. |
| `useInitials(name, options?)` | `UseInitialsReturn` (`initials`, `dir`, `color` computed refs) | Read-only [initials](#initials) following a name field and its options: `initials` is the `getInitials()` result, `dir` is its direction, and `color` is `initialsColor()` for the same normalised name; SSR-safe. |
| `useArabicName` | `(full: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseArabicNameOptions \| undefined>) => UseArabicNameReturn` | Read-only `parsed`, `formatted` and `sortKey` computed refs for an [Arabic full-name field](#personname); SSR-safe. |
| `useTextDiff` | `(before: MaybeRefOrGetter<string>, after: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<TextDiffOptions \| undefined>) => UseTextDiffReturn` | Read-only computed `segments` and `stats` for a readable [text diff](#text-diff) following both texts and the options; SSR-safe. |
| `useSnippet` | `(text: MaybeRefOrGetter<string \| null \| undefined>, query: MaybeRefOrGetter<string \| readonly string[] \| null \| undefined>, options?: MaybeRefOrGetter<SnippetOptions \| undefined>) => ComputedRef<SnippetResult>` | Read-only computed [search result snippet](#snippet) following a text, a query and the options: `segments`, `truncatedStart`, `truncatedEnd`, `matchCount` and `dir`; SSR-safe. |
| `useHarakat` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseHarakatOptions \| undefined>) => UseHarakatReturn` | Read-only computed `stripped`, `normalized`, `coverage` and `issues` refs for [Arabic harakat](#harakat); SSR-safe. |
| `useFuzzyMatch` | `<T>(items: MaybeRefOrGetter<readonly T[] \| null \| undefined>, query: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<FuzzyMatchOptions<T> \| null \| undefined>) => ComputedRef<FuzzyMatchResult<T>[]>` | Read-only computed [fuzzy ranking](#fuzzy) of a list against a query; items, query and options accept a value, ref or getter, and it holds only a computed ref, so it is SSR-safe. Not auto-imported in Nuxt. |

See [createRtl](/guide/create-rtl), [useDirection](/guide/use-direction), [useLogicalStyles](/guide/use-logical-styles) (including [Inline scrolling](/guide/use-logical-styles#inline-scrolling)), and [useFormat](/guide/use-format) for examples.

## Components and directives

| Export | Signature | Description |
| --- | --- | --- |
| `BidiText` | `const BidiText: DefineComponent` | Component that isolates reorderable text runs. |
| `RtlProvider` | `const RtlProvider: DefineComponent` | Component that provides a nested direction scope. |
| `SmsCounter` | `<SmsCounter :text="message" />` | Locally imported Vue [SMS segment counter](#sms-counter) with a scoped slot and a separate polite status. |
| `TextDiff` | `<TextDiff :before="before" :after="after" />` | Locally imported Vue [text diff](#text-diff) rendering isolated `<ins>` and `<del>` in logical order with a bilingual screen-reader alternative. |
| `HighlightText` | `<HighlightText :text="body" :query="query" />` | Locally imported Vue [search result snippet](#snippet) rendering matches as `<mark>` elements and the rest as text nodes, with the `dir` of the text on its root. No `v-html`. |
| `ShortcutHint` | `<ShortcutHint :shortcut="shortcut" />` | Locally imported Vue [shortcut hint](#keyboard-shortcuts) with localized key labels and a readable `aria-label`. |
| `TabList` | `<TabList v-model="active" :items="items" />` | Locally imported Vue [RTL tab list](#tabs) with `tab` and `panel` scoped slots, logical-CSS indicator, and `prefers-reduced-motion` support. |
| `PaginationNav` | `<PaginationNav v-model:page="page" :page-count="20" />` | [Pagination control](#pagination) with localized text and scoped slots for button content. Import locally or register globally with `createRtl()`. |
| `RtlIcon` | `<RtlIcon name="arrow-left">…</RtlIcon>` | Locally imported wrapper that [mirrors a directional icon](#rtl-icon) in RTL and leaves neutral icons as drawn. |
| `CarouselTrack` | `<CarouselTrack v-model:index="index" :per-view="2" loop />` | Locally imported Vue [carousel](#carousel) that advances toward the inline end with one transform, direction-correct controls, and slots for slides and control content. |
| `MarqueeTrack` | `<MarqueeTrack :speed="60" flow="end" label="Headlines" />` | Locally imported Vue [marquee](#marquee) that flows toward the inline end, repeats its default slot seamlessly, marks repeated copies `aria-hidden`, and stops under reduced motion. |
| `StepperNav` | `<StepperNav v-model:current="current" :steps="steps" />` | [Stepper](#stepper) with connectors and a direction-aware progress bar. Import locally; it is not registered globally. |
| `RatingStars` | `<RatingStars v-model="score" :step="0.5" />` | Locally imported [star rating](#rating) with whole or half stars and a scoped `#star` slot. |
| `BreadcrumbNav` | `<BreadcrumbNav :items="trail" dir="rtl" />` | [Breadcrumb trail](#breadcrumbs) as an ordered list with a reveal button, mirrored separators, isolated labels, scoped slots, and optional JSON-LD. Import locally. |
| `MenuList` | `<MenuList :items="items" dir="rtl" />` | [Nested menu](#menu) behind a trigger button. Submenus open on the inline-end side and flip at the viewport edge; the arrow keys follow `dir`. Import locally. |
| `ComboBox` | `<ComboBox v-model="city" :items="cities" dir="rtl" />` | Locally imported [Arabic-aware autocomplete](#combobox) with a listbox popup, folded matching, caret-safe arrow keys, and a scoped `#option` slot. |
| `VirtualList` | `<VirtualList :count="5000" :item-size="160" axis="inline" />` | Locally imported [virtual list](#virtual-list) that renders only the visible items, scrolls from the right edge in RTL, and exposes `scrollToIndex`. |
| `vRtl` | `const vRtl: ObjectDirective<HTMLElement, RtlDirectiveValue>` | SSR-aware `v-rtl` implementation. |
| `rtlDirective` | `const rtlDirective: ObjectDirective<HTMLElement, RtlDirectiveValue>` | Alias of `vRtl`. |
| `vDigits` | `v-digits` or `v-digits="{ to, decimal }"` | Convert digits on input and paste before `v-model` reads the field. See the [v-digits guide](/guide/v-digits). |
| `digitsDirective` | `typeof vDigits` | Alias of `vDigits`. |
| `vAutoDir` | `v-auto-dir`, `v-auto-dir="'rtl'"`, `v-auto-dir.lazy.align` | Set an editable element's direction from its text. See [binding, modifiers, and SSR](#v-auto-dir). |

The `DefineComponent` values expose the props documented under [BidiText](/guide/bidi-text#props) and [RtlProvider](/guide/rtl-provider#props).

### v-auto-dir {#v-auto-dir}

Import `vAutoDir` from `vue-rtl-kit` for local use. The `createRtl()` plugin registers `v-auto-dir` globally unless `registerGlobals` is `false`.

Use it on an editable `<input>` or `<textarea>`, or on an element with an explicit `contenteditable` value of `true`, the empty string, or `plaintext-only`. Other elements are ignored in the browser. The first strong character sets `dir`; empty text or text with no strong character uses the optional binding (`'rtl'` or `'ltr'`), then the nearest usable ancestor `dir`, then `'ltr'`.

By default, the directive follows `input`, `compositionend`, paste, and programmatic Vue updates. `.lazy` limits user-driven updates to `change`; pair with `v-model.lazy` when using `v-model`. `.align` sets `text-align: start` in both the browser and SSR.

On the server, `getSSRProps` uses `detectDirection` on the initial text when Vue passes a vnode: it reads `value` if supplied, otherwise `modelValue`, otherwise string children of a `<textarea>` or `contenteditable` element. If there is no text or it has no strong character, it uses the explicit `'ltr'`/`'rtl'` binding or defaults to `'ltr'`; the server cannot resolve DOM ancestors. Compiled Vue SSR templates often pass a null vnode, so only the fallback is available to the directive. If the initial text is known, use `useAutoDir()` with `:dir` directly. See the [v-auto-dir guide](/guide/v-auto-dir) for examples.

| `vCopy` | `v-copy` or `v-copy="text"` | Copy a string on click. See [clipboard modes and feedback](#clipboard). |
| `copyDirective` | `typeof vCopy` | Alias of `vCopy`. |
| `vRoving` | `v-roving` or `v-roving="options"` | Attach direction-aware roving tabindex navigation to a container. Registered globally by `createRtl()` as `roving`. See [Roving focus](#roving-focus). |
| `rovingDirective` | `typeof vRoving` | Alias of `vRoving`. |
| `vArabicList` | `v-arabic-list`, `v-arabic-list="'hijai'"`, or `v-arabic-list="{ style, suffix }"` | Number an `<ol>` with abjad numerals, hijai letters, Arabic-Indic or Latin digits. Registered globally by `createRtl()` as `arabic-list`. See [List markers](#list-markers). |
| `arabicListDirective` | `typeof vArabicList` | Alias of `vArabicList`. |

The `DefineComponent` values expose the props documented under [BidiText](/guide/bidi-text#props) and [RtlProvider](/guide/rtl-provider#props).

## Clipboard {#clipboard}

| Export | Signature | Behavior |
| --- | --- | --- |
| `copyText` | `(text: string, options?: CopyTextOptions) => Promise<boolean>` | Resolves to `true` if copying succeeds, `false` otherwise. With `html: true`, requests both `text/plain` and `text/html` (escaped text in a direction-tagged span). |
| `sanitizeOnCopy` | `(el: HTMLElement, mode?: CopyMode) => () => void` | Apply the mode to the plain text of a native copy selection in `el`. Call the returned function to remove the listener. |

`CopyTextOptions` is `{ mode?: CopyMode; html?: boolean }`. `CopyMode` is `'strip'` (default: remove Unicode bidi controls), `'keep'` (copy the original unchanged), or `'isolate'` (wrap the original, including existing controls, in one additional FSI/PDI pair).

The `v-copy` directive takes an optional string, using the host’s `textContent` if omitted. Its `.strip`, `.keep`, and `.isolate` modifiers select the same modes. The host dispatches a bubbling `CustomEvent` named `copy-success` or `copy-error`; on success it carries `data-copied="true"` for two seconds. Customize the `aria-live` messages via `data-copy-success` and `data-copy-error` on the host. See the [clipboard guide](/guide/clipboard) for examples.

## Tree views {#tree}

Use the [tree guide](/guide/tree) for component and custom markup examples. The first three helpers need neither Vue nor a DOM.

| Export | Signature or binding | Behavior |
| --- | --- | --- |
| `treeFlatten` | `(nodes: readonly TreeNode[], expanded: TreeExpanded) => TreeRow[]` | Visible depth-first rows. IDs are unique strings or numbers. Roots have `parentId: null` and `level: 1`; `index` starts at zero. Repeated IDs are skipped. |
| `treeKeyboard` | `(key: string, options: TreeKeyboardOptions) => TreeKeyboardResult \| null` | Pass `rows`, `activeId`, optional `dir` (LTR by default) and `selectionMode` (`single` or `multiple`). Returns `activeId`, `expand` and `collapse` ID arrays, `select` and `toggle` IDs or null, and a `none` flag. Unhandled keys and empty trees return null. |
| `treeAria` | `(row: TreeRow, options: TreeAriaOptions) => TreeAriaAttrs` | `selected` and optional `label` supply the selection and accessible name. Only branches get `aria-expanded`. |
| `useTreeFocus` | `(options: UseTreeFocusOptions) => UseTreeFocusReturn` | Accepts refs `nodes`, `expanded` (array or Set), `active` (ID or null), optional `dir` ref or getter and `onSelect(id)`. Returns computed `rows`, `onKeydown`, `itemProps(id)` and `containerProps`. |
| `TreeView` | `nodes`, `v-model:expanded`, `v-model:active`, `dir` | Locally imported tree with a `label` slot receiving `{ row }` and a `select` event carrying the ID. Direction defaults to the nearest scope, then LTR. |

## Kanban boards {#kanban-board}

Use the [kanban board guide](/guide/kanban-board) for component and custom markup examples. The four helpers need neither Vue nor a DOM.

| Export | Signature or binding | Behavior |
| --- | --- | --- |
| `boardMove` | `(key: string, options: BoardMoveOptions) => BoardCell \| null` | Pass `col`, `row`, `counts` (cards per column) and optional `dir`. ArrowRight goes to the next column in LTR and to the previous one in RTL, the row is clamped to the destination column, and ArrowUp/ArrowDown stay in the column. Returns `null` for other keys and for a board without columns, and the same cell at an edge. |
| `boardMoveCard` | `(board: T[][], from: BoardCell, to: BoardCell) => T[][]` | Returns a new board without mutating the input: the card leaves `from` and lands at position `to.row` of column `to.col`, both clamped. An empty source column or board returns an equal copy. |
| `boardDropTarget` | `(point: BoardPoint, columns: readonly BoardColumnRect[], dir?: Direction) => BoardDropTarget \| null` | Physical column rectangles in logical order resolve a pointer position to `{ col, index }`, where `index` counts the cards whose vertical middle lies above the point. A gap goes to the nearer column, ties to the one further along the reading direction, and a point outside the columns returns `null`. |
| `boardAnnounce` | `(move: BoardMove, options: BoardAnnounceOptions) => string` | Live-region text for a `grab`, `move`, `drop` or `cancel` in English or Arabic, with isolated card and column labels and localized digits. `names` supplies the column names; `locale` picks the language. |
| `boardColumnName` | `(names: readonly string[] \| undefined, col: number, locale?: string) => string` | `names[col]`, or a numbered fallback in the language of `locale`. |
| `boardLanguage` | `(locale?: string) => 'ar' \| 'en'` | The language announcements are written in. |
| `useBoard` | `(options: UseBoardOptions) => UseBoardReturn` | Accepts `columns` (ref, getter or array), optional `dir`, `names`, `locale`, `getLabel` and `onMove`. Returns `board`, `focus`, `grabbed`, `announcement`, `onKeydown`, `grab`, `drop`, `cancel`, `columnName` and `dir`. |
| `KanbanBoard` | `columns`, `dir`, `names`, `locale`, `getLabel`; `column` and `card` slots; `move` and `update:columns` events | Locally imported board whose first column sits on the inline start (right in RTL), with one roving tab stop, keyboard card moves, and a polite live region. |

## Roving focus {#roving-focus}

Direction-aware roving `tabindex` navigation for composite widgets (toolbars, tab lists, menus, and radio groups). `createRovingFocus` and `vRoving` are Vue-free at runtime and SSR-safe. See the [roving focus guide](/guide/roving-focus) for examples.

| Export | Signature | Description |
| --- | --- | --- |
| `createRovingFocus` | `(root: HTMLElement \| null \| undefined, options?: RovingFocusOptions) => RovingFocusController` | Attach roving `tabindex` listeners and a `MutationObserver` to `root`. Returns `{ destroy, refresh, focus(index) }`. |
| `useRovingFocus` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options?: MaybeRefOrGetter<RovingFocusOptions \| undefined>) => RovingFocusController` | Vue composable wrapper that follows ref mount/unmount and reactive options; returns no-ops during SSR. |
| `vRoving` | `ObjectDirective<HTMLElement, RovingDirectiveValue>` | Vue directive registered globally as `roving` by `createRtl()`; alias `rovingDirective`. |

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

Items default to `[data-roving]`, falling back to `[role="tab"], [role="menuitem"], [role="radio"]` when no `[data-roving]` items exist. `ArrowLeft` and `ArrowRight` route through `logicalArrow` using the container's live computed direction (re-read on every key press unless `direction` is pinned). `ArrowUp` and `ArrowDown` move when `orientation` is `'vertical'` or `'both'`, `Home` and `End` jump to the first/last eligible item, and `Tab`, `Ctrl`/`Alt`/`Meta` combos, IME composition keys, and inputs nested inside items are ignored. A bubbling `roving-change` `CustomEvent<RovingChangeDetail>` is dispatched whenever the active item changes.

## Chart axes {#chart-axis}

Import from `vue-rtl-kit`. Only `useChartAxis` needs Vue. See [RTL chart axes](/guide/chart-axis) for an inline SVG example.

| Export | Contract |
| --- | --- |
| `niceTicks(min, max, options?)` | Returns `NiceTicksResult` with ascending `ticks`, positive `step` and outer `min` and `max`. `NiceTicksOptions`: `count` (target, default `5`), `includeZero` (default `false`), `step` (positive override). Non-finite inputs throw `TypeError`; non-positive count or step and grids over 100,000 ticks throw `RangeError`. |
| `formatTick(value, options?)` | Isolated numeric run with an optional magnitude and suffix. `FormatTickOptions`: `locale` (`'ar'`), `numberingSystem`, `compact` (`true`), `unit`, `currency`. Percent takes percentage points. |
| `formatTicks(ticks, options?)` | Returns a `string[]` with one digit system and shared decimal precision. |
| `mirrorScale([a, b], { dir })` | Returns a fresh pixel pair, `[b, a]` in RTL. |
| `mirrorBand(index, count, dir)` | Reflects a zero-based category index. `mirrorBand(x, bandwidth, width, dir)` reflects a box's left edge instead. |
| `mirrorAnchor(anchor, dir)` | Swaps `start` and `end` in RTL, preserving `middle`. Like `mirrorBand`, accepts a direction string or `MirrorOptions` (`{ dir }`). |
| `legendOrder(items, dir)` | Returns a copy in left-to-right drawing order, reversed in RTL. |
| `axisSide(side, dir)` | Maps `start` and `end` to `left` and `right` in LTR, `right` and `left` in RTL. |
| `useChartAxis({ domain, width, dir?, locale? })` | `UseChartAxisOptions` accepts values, refs or getters (`domain` is a pair). `UseChartAxisReturn` contains computed `ticks` and `labels`, plus `scale(value)` and `invert(pixel)` over the outer ticks. SSR-safe. |

## Grid focus {#grid-focus}

Two-dimensional direction-aware roving `tabindex` navigation for data tables, calendars, and image grids. `nextGridCell` and `createGridFocus` are Vue-free and SSR-safe; `useGridFocus` queries cells by `data-row` and `data-col`; `v-grid-focus` handles a table or grid element. See the [grid focus guide](/guide/gridfocus) for examples.

| Export | Signature | Description |
| --- | --- | --- |
| `nextGridCell` | `(cell: GridCell, key: GridKey, options: GridNavigationOptions) => GridCell` | Return the next cell or the same cell at an edge. ArrowLeft/ArrowRight swap in `'rtl'`, ArrowUp/ArrowDown move rows, Home/End go to the row start/end in reading order, Ctrl+Home/Ctrl+End go to the first/last cell, and PageUp/PageDown move by `pageSize` rows. |
| `createGridFocus` | `(options: GridFocusOptions) => GridFocusController` | Headless controller returning `{ active, move(key, event?), set(cell), onKeydown(event), tabIndexFor(cell), attrs(cell), update(options) }` with one roving tab stop. |
| `useGridFocus` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options: MaybeRefOrGetter<UseGridFocusOptions \| undefined>) => UseGridFocusReturn` | Vue composable with reactive `dir` and options; queries `[data-row][data-col]`, focuses the active element, re-syncs when rows shrink, and returns no-ops during SSR. |
| `vGridFocus` | `ObjectDirective<HTMLElement, GridFocusDirectiveValue>` | Vue directive for a table or grid element; options `{ dir?, wrap? }`. Alias `gridFocusDirective`. Removes listeners and its observer on unmount. |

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

`dir` defaults to `'ltr'` in `nextGridCell` and `createGridFocus`; the composable and directive read the closest `dir` attribute when no dir is given. `skip` marks disabled cells and disabled whole rows are passed over. Rows may be ragged with `rowLengths`, and merged cells via `spans` are skipped like disabled cells. Other `Ctrl`/`Meta`/`Alt`/`Shift` combinations and IME composition (`isComposing`, `'Process'`, `keyCode === 229`) are ignored. `0` rows, a `1x1` grid, and rows shrinking while focused are handled safely.

## Pagination {#pagination}

Import `paginationRange`, `pageLabel`, `usePagination`, and `PaginationNav` from `vue-rtl-kit`. All work during SSR. See the [pagination guide](/guide/pagination) for component and custom-markup examples.

### Range and label helpers

| Export | Signature | Description |
| --- | --- | --- |
| `paginationRange` | `(options: PaginationRangeOptions) => PaginationItem[]` | Return page numbers and ellipses in ascending logical order. Never reverse the result for RTL. |
| `pageLabel` | `(n: number, options?: PageLabelOptions) => string` | Format a page or navigation action in English or Arabic. |

`PaginationRangeOptions` has `page: number`, `pageCount: number`, `siblings?: number` (default `1`; pages around the current page), and `boundaries?: number` (default `1`; pages at each end). Finite values are truncated to integers and capped at `Number.MAX_SAFE_INTEGER`. Non-finite values fall back to `1` for page, siblings, and boundaries and to `0` for page count. Count, siblings, and boundaries cannot be negative. The selected page is clamped to `1..pageCount`, or `0` when the count is zero.

`PaginationItem` is a discriminated union: `{ type: 'page', page: number, key: string }` or `{ type: 'ellipsis', key: string }`. Page keys follow the page number; ellipsis keys follow their logical side. A one-page gap is shown as a page, not an ellipsis. With normalized options the range always has `min(pageCount, 2 * boundaries + 2 * siblings + 3)` items, including any ellipses. A count of zero gives an empty array.

`PageLabelOptions` has `locale?: string` (default `'en'`), `kind?: PaginationLabelKind` (default `'page'`), and `total?: number`. `PaginationLabelKind` accepts `'page'`, `'of'`, `'prev'`, `'next'`, `'first'`, and `'last'`. Use `'of'` with `total` for `Page 3 of 10` (Arabic: `الصفحة ٣ من ١٠`); without `total` it falls back to `Page 3` or `الصفحة ٣`. Action labels (for example, `Previous page`) ignore `n` and `total`. Arabic locales default to Arabic-Indic digits, other locales to Western digits. Explicit Unicode numbering systems in the locale tag override the default: `ar-MA-u-nu-latn` uses Western digits and `en-u-nu-arab` uses Arabic-Indic digits.

### `usePagination`

`UsePaginationOptions` takes `page` and `pageCount` as `MaybeRefOrGetter<number>`, `siblings` and `boundaries` as optional `MaybeRefOrGetter<number | undefined>`, and optional `locale` and `dir` as `MaybeRefOrGetter<string | undefined>` and `MaybeRefOrGetter<Direction | undefined>` respectively. Use a writable ref or computed setter for `page`, or supply `onPageChange?: (page: number) => void` to handle change requests instead of writing to the input. With a read-only ref or getter, reflect the requested value back through `page`. A plain page number without a callback acts as internal initial state. Only a navigation request that changes the normalized page writes or calls back; a page count change clamps the displayed page without changing the model.

Locale resolution is explicit `locale` → nearest `<RtlProvider>` or `createRtl()` locale → `'en'`. Direction resolution is explicit `dir` → nearest scope direction → [`directionOfLocale`](/guide/text-helpers) for the resolved locale.

| `UsePaginationReturn` member | Type | Description |
| --- | --- | --- |
| `items` | `ComputedRef<PaginationItem[]>` | Logical page and ellipsis items. |
| `page` | `WritableComputedRef<number>` | Normalized current page; assigning to it is equivalent to calling `goTo`. |
| `canPrev`, `canNext` | `ComputedRef<boolean>` | Whether navigation in that direction is possible. Both are false when empty. |
| `locale`, `dir` | `ComputedRef<string>`, `ComputedRef<Direction>` | Resolved locale and direction. |
| `prev`, `next`, `first`, `last` | `() => void` | Navigate to the adjacent or endpoint page without wrapping. |
| `goTo` | `(page: number) => void` | Request a page, clamped to the available range. |
| `onKeydown` | `(event: PaginationKeyEvent) => void` | Bind to the container's `keydown`. Handles Left/Right (mirrored in RTL) and Home/End. `PaginationKeyEvent` accepts a `KeyboardEvent` or a compatible object with `key` and `preventDefault()`. |
| `ariaLabel` | `(item: PaginationItem \| PaginationLabelKind) => string \| undefined` | Label a page item or action (`ariaLabel('prev')`). For `'page'` and `'of'`, label the current page; `'of'` includes the normalized total. Returns `undefined` for an ellipsis. |
| `navRef` | `Ref<HTMLElement \| null>` | Bind to the navigation container. Give every page button `:data-page="item.page"` so focus can find it. |
| `tabIndex` | `(item: PaginationItem) => 0 \| -1` | Returns `0` only for the current page. Bind to `tabindex` on page buttons. |

In the browser, focus follows the new current page after Vue renders if focus was already inside the container. If focus is elsewhere, navigation leaves it alone.

### `PaginationNav`

| Prop | Type | Default |
| --- | --- | --- |
| `page` | `number` | `1` |
| `pageCount` | `number` | Required |
| `siblings`, `boundaries` | `number` | `1` each |
| `locale` | `string` | Scope locale, then `'en'` |
| `dir` | `Direction` | Scope direction, then locale inference |

The component emits `update:page` with the new page number. If `page` is bound, use `v-model:page` (or handle the event yourself) to feed it back; if omitted, the component manages its own page starting at `1`. `createRtl()` registers the component globally unless `registerGlobals` is `false`; it is also available as a local import. An `aria-label` attribute overrides the default name of the root `<nav>` (`Pagination` or `ترقيم الصفحات`). The current page button is the only tab stop and has `aria-current="page"`; previous and next buttons are disabled at their respective ends. Ellipses are non-interactive and hidden from assistive technology.

| Slot | Slot props | Replaces |
| --- | --- | --- |
| `#item` | `PaginationItemSlotProps`: `{ item: PaginationItem, label: string \| undefined, text: string, current: boolean }` | Content of a page button or ellipsis. `text` is a localized page number or `…`; `label` is undefined for an ellipsis. |
| `#prev`, `#next` | `PaginationArrowSlotProps`: `{ label: string, disabled: boolean, dir: Direction }` | The respective button's arrow icon. |

Slots replace only content: the component retains the outer button or span, accessible labels, click handling, and focus management.

## Swipe row {#swipe-row}

Import `swipeProgress`, `swipeSettle`, `swipeKeyboard`, `swipeStyle`, `SWIPE_ROW_MIN_VELOCITY`, `useSwipeRow`, and `SwipeRow` from `vue-rtl-kit`. The helpers have no Vue or DOM dependency and import shared types only. See the [swipe row guide](/guide/swipe-row) for examples.

### Swipe row helpers

| Export | Signature | Description |
| --- | --- | --- |
| `swipeProgress` | `(options: SwipeProgressOptions) => SwipeProgressResult` | Returns `{ reveal, side }` (`side` is `'start'`, `'end'`, or `null`). Dragging toward the inline end (`+X` in LTR, `-X` in RTL) reveals `'start'`, clamped to `maxReveal` (or `width` fallback). |
| `swipeSettle` | `(reveal: number, velocity: number, options: SwipeSettleOptions) => SwipeRowState` | Resolves `'closed'`, `'start'`, or `'end'` from signed logical `reveal` and `velocity` (px/ms). Monotonically non-decreasing in `reveal` for `'end' < 'closed' < 'start'`. |
| `swipeKeyboard` | `(key: string, options: SwipeKeyboardOptions) => SwipeRowState \| null` | Next state or `null`: `ArrowRight` opens `'start'` in LTR and `'end'` in RTL; `ArrowLeft` mirrors; `Escape` closes when open. |
| `swipeStyle` | `(reveal: number, side: SwipeRowSide \| null, dir?: Direction) => SwipeRowStyle` | Returns `{ transform: 'translateX(...px)' }` in physical pixels. |

### `useSwipeRow`

`useSwipeRow({ dir?, maxReveal?, disabled?, threshold?, modelValue? })` defaults `dir` to the nearest `<RtlProvider>` / `createRtl()` scope then `'ltr'`, and returns `{ state, rowStyle, onPointerdown, onKeydown, open, close, dir }`.

### `SwipeRow`

| Prop | Type | Default |
| --- | --- | --- |
| `dir` | `Direction` | Nearest direction scope, then `'ltr'` |
| `maxReveal` | `number` | `120` |
| `modelValue` | `SwipeRowState` | `'closed'` |

Slots: `default` (`{ state, open, close }`), `start` (`{ state, close }`), `end` (`{ state, close }`). Import `SwipeRow` locally.

## Toggle switch {#switch}

Import `switchThumbOffset`, `switchDragEnd`, `switchKeyboard`, `switchAria`, `SWITCH_TRAVEL`, `useSwitch`, and `ToggleSwitch` from `vue-rtl-kit`. The helpers have no Vue or DOM dependency, and every export works during SSR. See the [toggle switch guide](/guide/toggle-switch) for examples.

### Switch helpers

| Export | Signature | Description |
| --- | --- | --- |
| `switchThumbOffset` | `(checked: boolean, dir?: Direction, options?: SwitchOffsetOptions) => number` | Offset in physical pixels: `0` when off, `+travel` in LTR and `-travel` in RTL when on. Defaults: `'ltr'`, travel `20`; negative or non-finite travel falls back to `20`, and `0` stays `0`. |
| `switchDragEnd` | `({ startX, currentX, dir, travel, checked }: SwitchDragEndOptions) => boolean` | New checked state after a drag release. Dragging at least half the travel toward the inline end turns it on, the other way turns it off, and a shorter or non-finite drag keeps `checked`. |
| `switchKeyboard` | `(key: string, options: SwitchKeyboardOptions) => boolean \| null` | New state for a key press, or `null` when unhandled. Space (`' '`, `'Space'`, `'Spacebar'`) and Enter toggle; ArrowRight turns it on in LTR and off in RTL; ArrowLeft turns it on in RTL and off in LTR. |
| `switchAria` | `(checked: boolean, options?: SwitchAriaOptions) => SwitchAria` | `{ role: 'switch', 'aria-checked': 'true' \| 'false' }`, plus `aria-label`, `aria-disabled`, or `aria-readonly` only when supplied or true. |

`SWITCH_TRAVEL` is `20`. `SwitchOffsetOptions` (alias `SwitchThumbOffsetOptions`) is `{ travel?: number }`. `SwitchDragEndOptions` (alias `SwitchDragOptions`) is `{ startX: number, currentX: number, dir?: Direction, travel?: number, checked: boolean }`. `SwitchKeyboardOptions` is `{ checked: boolean, dir?: Direction }`. `SwitchAriaOptions` is `{ label?: string, disabled?: boolean, readOnly?: boolean }`. `SwitchAria` is the attribute object returned by `switchAria`.

### `useSwitch`

`useSwitch(options: UseSwitchOptions): UseSwitchReturn` drives a switch for your own markup. It works in a component, in an effect scope, or detached; in a component or scope it cancels an active drag and removes every listener on disposal.

| `UseSwitchOptions` field | Type | Default |
| --- | --- | --- |
| `modelValue` | `Ref<boolean>` | Required; writable ref holding whether the switch is on |
| `dir` | `MaybeRefOrGetter<Direction \| undefined>` | Nearest direction scope, then `'ltr'` |
| `travel` | `MaybeRefOrGetter<number \| undefined>` | `20`; negative or non-finite values become `20`, `0` keeps the thumb still |
| `disabled` | `MaybeRefOrGetter<boolean \| undefined>` | `false` |
| `readOnly` | `MaybeRefOrGetter<boolean \| undefined>` | `false` |
| `label` | `MaybeRefOrGetter<string \| undefined>` | Omitted from ARIA when absent |

| `UseSwitchReturn` member | Type | Description |
| --- | --- | --- |
| `checked` | `ComputedRef<boolean>` | The current state, following the model. |
| `toggle` | `() => boolean` | Flip the switch unless disabled or read-only, and return the resulting state. |
| `thumbStyle` | `ComputedRef<CSSProperties>` | `{ transform: 'translateX(offsetpx)' }` in signed physical pixels: `0` when off, `+travel` in LTR and `-travel` in RTL when on, including the clamped preview while dragging. |
| `rootProps` | `ComputedRef<SwitchRootProps>` | `role="switch"`, `aria-checked`, optional `aria-label`/`aria-disabled`/`aria-readonly`, `dir`, `tabindex` (`-1` only while disabled, so a read-only switch stays focusable), native `disabled` while disabled, a `touch-action: pan-y` style so a horizontal touch drag moves the thumb, and the keyboard, pointer and click listeners. The click listener toggles for a `<label for>` click and skips only the click that follows a pointer press the switch already handled. |
| `onKeydown`, `onPointerdown` | Event handlers | The same listeners included in `rootProps`, for manual binding. |

Space and Enter toggle, and the horizontal arrow toward the inline end turns the switch on (ArrowRight in LTR, ArrowLeft in RTL) while the opposite arrow turns it off. Modified keys, IME composition, and events already cancelled with `preventDefault()` are ignored. A primary-button press starts a drag and captures the pointer where supported: the thumb follows the pointer until it is released, a release past half the travel selects the end it moved toward through `switchDragEnd`, a shorter drag snaps back, and a press without movement toggles. `pointercancel` and scope disposal restore the thumb without changing the model. `rootProps` binds all listeners through Vue, so unmount removes them, and setup reads no DOM.

### `ToggleSwitch`

| Prop | Type | Default |
| --- | --- | --- |
| `modelValue` | `boolean` | `false`; omit to manage state internally |
| `dir` | `Direction` | Nearest direction scope, then `'ltr'` |
| `disabled` | `boolean` | `false` |
| `label` | `string` | — |
| `travel` | `number` | `20` |

Import the component locally; `createRtl()` does not register it. It emits `update:modelValue` with the new boolean, renders `<button type="button" role="switch" class="rtl-switch">` with the ARIA attributes, direction, tab stop and listeners, and puts `<span class="rtl-switch-thumb" aria-hidden="true">` inside it with the translation style. The `<button>` uses inline base layout and colours, so no stylesheet is required; restyle the classes as needed. Base layout uses logical properties (`inlineSize`, `blockSize`, `insetInlineStart`) and the thumb translation carries the direction, putting a checked thumb at the physical left edge in `dir="rtl"` and at the right edge in `dir="ltr"`. If `modelValue` is omitted, the component keeps a local boolean, follows real pointer clicks once, and still emits every change. Passing `modelValue` makes it controlled. `label` becomes `aria-label`, disabled switches are marked `aria-disabled="true"` and carry the native `disabled` attribute, and the component adds no global listeners or timers.

## Toasts {#toasts}

Import `toastPlacement`, `toastDuration`, `createToastQueue`, `swipeDismiss`, `toastAria`, `useToasts`, and `ToastRegion` from `vue-rtl-kit`. The first five have no Vue or DOM dependency, and all seven work during SSR. See the [toast guide](/guide/toast) for examples.

### Placement, duration, swipe, and role helpers

| Export | Signature | Description |
| --- | --- | --- |
| `toastPlacement` | `(position?: ToastPosition, dir?: Direction) => ToastPlacement` | Resolve a logical position to logical insets and the side a toast enters from. Defaults: `'top-end'`, `'ltr'`. |
| `toastDuration` | `(text: string, options?: ToastDurationOptions) => number` | Milliseconds a message needs on screen, from its word count. |
| `swipeDismiss` | `(delta: number, options?: SwipeDismissOptions) => SwipeDismissResult` | Decide whether a horizontal drag dismisses a toast, returns it to its place, or is not a swipe. |
| `toastAria` | `(toast: { kind?: ToastKind }) => ToastAria` | The `role` and `aria-live` value for a toast of that kind. |

`ToastPosition` is `'top-start'`, `'top-end'`, `'top-center'`, `'bottom-start'`, `'bottom-end'`, or `'bottom-center'`. A position outside that list is treated as `'top-end'`, and any direction other than `'rtl'` as `'ltr'`.

`ToastPlacement` is `{ block, inline, insets, enter }`. `block` is `'start'` or `'end'`; `inline` is `'start'`, `'center'`, or `'end'`. `insets` is a `ToastInsets` object to spread into a style: `insetBlock` is `'0 auto'` or `'auto 0'`, and `insetInline` is `'0 auto'`, `'auto 0'`, or `'0'` for a centered region that spans the inline axis. The insets depend only on the position; the browser resolves them against the element's direction. `enter` is `{ x, y }`, each `-1`, `0`, or `1`, in units of the toast's own size on the physical axes. A start or end position enters from its inline edge, so `x` is `1` when the region is on the right and `-1` when it is on the left. A centered position enters from its block edge: `y` is `-1` at the top and `1` at the bottom.

`ToastDurationOptions` has `base` (default `3000`), `perWord` (`250`), `min` (`3000`), and `max` (`10000`), all in milliseconds. The result is `base + words * perWord`, rounded and kept between `min` and `max`. A word is a whitespace-separated run that contains a letter or digit, so Arabic with tashkeel counts normally and punctuation on its own does not count. When the estimate is not a number, the result is `min`.

`SwipeDismissOptions` has `dir` (default `'ltr'`), `position` (`'top-end'`), and `threshold` (`60`). `delta` is the horizontal distance in pixels, positive to the right. A toast leaves toward the inline edge it sits on: `'dismiss'` when the drag covers at least `threshold` pixels toward that edge, `'snap-back'` when it covers less, and `'none'` when it goes the other way, is zero, or is not a number. A centered toast accepts either side.

`toastAria` returns `{ role: 'alert', 'aria-live': 'assertive' }` for `'warning'` and `'error'`, and `{ role: 'status', 'aria-live': 'polite' }` for `'info'`, `'success'`, and a missing kind.

### `createToastQueue`

`createToastQueue(options?: ToastQueueOptions): ToastQueue` takes `limit` (default `3`; values below `1` become `1`, fractions are truncated) and `dedupe` (default `true`). The queue is immutable: each method returns the next queue and leaves the current one unchanged. It never reads a clock or sets a timer; pass every timestamp as a finite number of milliseconds.

| `ToastQueue` member | Type | Description |
| --- | --- | --- |
| `toasts` | `readonly Toast[]` | The toasts in the queue, oldest first. |
| `nextExpiry` | `number \| null` | Earliest expiry among running toasts; `null` when none is counting down. |
| `add` | `(toast: ToastInput, now: number) => ToastAddResult` | Add, replace, or merge a toast. Returns `{ queue, id, evicted, deduped }`. |
| `dismiss` | `(id: string) => ToastQueueStep` | Remove a toast. |
| `pause` | `(id: string, t: number) => ToastQueueStep` | Stop a toast's countdown and store the time it has left. |
| `resume` | `(id: string, t: number) => ToastQueueStep` | Restart the countdown from the stored time. |
| `tick` | `(t: number) => ToastQueueStep` | Remove every toast whose expiry is at or before `t`. |
| `setLimit` | `(limit: number) => { queue: ToastQueue, evicted: string[] }` | Change the limit and evict down to it. |

`ToastQueueStep` is `{ queue, expired }`; `expired` lists ids only for `tick`. `dismiss`, `pause`, `resume`, and `tick` return the same queue object when they change nothing, such as for an unknown id or a toast that is already paused.

`ToastInput` is `{ text: string, id?: string, kind?: ToastKind, duration?: number, sticky?: boolean, data?: unknown }`. `ToastKind` is `'info'` (default), `'success'`, `'warning'`, or `'error'`. `duration` defaults to `toastDuration(text)`; zero, negative, and non-numeric values use that default too. A `sticky` toast never expires and is never evicted. Ids are generated as `toast-1`, `toast-2`, and so on; avoid that form for ids of your own.

`add` follows these rules:

- With an `id` that is already in the queue, the new toast replaces the old one in place, with a count of `1` and a fresh timer.
- Without an `id`, and with `dedupe` on, a toast with the same `kind` and `text` as one in the queue merges into it: `count` goes up by one, the timer restarts with the new duration, `data` is replaced, and `deduped` is `true`.
- Otherwise the toast is appended. If the queue is then over its limit, the oldest non-sticky toasts are removed and reported in `evicted`. The toast just added is never evicted, and neither are sticky toasts, so a queue of sticky toasts can exceed its limit.
- A toast that replaces or merges into a paused one stays paused.

`Toast` has read-only `id`, `text`, `kind`, `duration`, `sticky`, `count`, `expiresAt`, `paused`, `remaining`, and `data`. `expiresAt` is `Infinity` while the toast is paused or sticky. `remaining` is the time left when the countdown last started or stopped.

### `useToasts`

`useToasts(options?: UseToastsOptions): UseToastsReturn` wraps a queue in reactive state for your own markup. It works in a component, in an effect scope, or detached; in a component or scope it stops its timer and listener on disposal.

| `UseToastsOptions` field | Type | Default |
| --- | --- | --- |
| `limit` | `MaybeRefOrGetter<number \| undefined>` | `3` |
| `dir` | `MaybeRefOrGetter<Direction \| undefined>` | Direction of the nearest `<RtlProvider>` or `createRtl()` store, then `'ltr'` |
| `position` | `MaybeRefOrGetter<ToastPosition \| undefined>` | `'top-end'` |
| `label` | `MaybeRefOrGetter<string \| undefined>` | `Notifications`, or `الإشعارات` when the scope locale is Arabic |
| `dedupe` | `boolean` | `true` |
| `threshold` | `number` | `60` |

| `UseToastsReturn` member | Type | Description |
| --- | --- | --- |
| `toasts` | `ComputedRef<readonly Toast[]>` | Toasts on screen, oldest first. |
| `push` | `(toast: ToastInput \| string) => string` | Show a toast and return its id. A string is shorthand for `{ text }`. |
| `dismiss` | `(id: string) => void` | Remove one toast. |
| `clear` | `() => void` | Remove every toast. |
| `pauseAll`, `resumeAll` | `() => void` | Hold and release every countdown. Toasts pushed while held wait with their full time. |
| `placement` | `ComputedRef<ToastPlacement>` | The placement for the current position and direction. |
| `regionProps` | `ComputedRef<ToastRegionProps>` | Bind to the container: `role="region"`, `aria-label`, `dir`, and a `style` with `position: fixed`, the logical insets, a one-column grid aligned to the position, and `pointer-events: none`. |
| `itemProps` | `(id: string) => ToastItemProps` | Bind to each toast: `role`, `aria-live`, `data-toast-id`, `data-kind`, `tabindex="0"`, a `style`, and pointer, focus, and keyboard listeners. |

The composable keeps one timer, set for the earliest expiry and re-armed after each change. It sets no timer on the server. Countdowns stop while `document.hidden` is true and continue with their remaining time when the tab is visible again. Lowering a reactive `limit` evicts the oldest non-sticky toasts.

The listeners from `itemProps` pause a toast while the pointer is over it, while focus is inside it, and while it is dragged; it resumes when none of the three applies. Escape dismisses the toast and calls `preventDefault()`, unless the event was already cancelled. A primary-button press outside links, buttons, and form controls starts a drag: the item's `style` gets a `transform` that follows the pointer toward the toast's edge and `transition: none`, both removed on release. The release is passed to `swipeDismiss` with the direction and position current at that moment. Add a `transform` transition in your CSS to animate the return.

### `ToastRegion`

| Prop | Type | Default |
| --- | --- | --- |
| `limit` | `number` | `3` |
| `position` | `ToastPosition` | `'top-end'` |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `label` | `string` | `Notifications` or `الإشعارات` |

Import the component locally; `createRtl()` does not register it. It renders `<div class="rtl-toast-region">` with the `regionProps` attributes, and inside it one `<div class="rtl-toast">` per toast with the `itemProps` attributes. Other attributes you pass, including `class` and `style`, land on the region. The component adds no colors, spacing, or `z-index`.

A template ref to the component is a `ToastRegionExposed`: `push`, `dismiss`, `clear`, `pauseAll`, and `resumeAll` as in `useToasts`, plus `toasts` as a reactive `readonly Toast[]`.

| Slot | Slot props | Replaces |
| --- | --- | --- |
| `#toast` | `ToastSlotProps`: `{ toast: Toast, dismiss: () => void }` | Content of one toast. The default is a `<span dir="auto">` with the text, followed by `×N` when `count` is above `1`. |

New toasts animate in with the Web Animations API over 200 ms: a fade combined with a slide from `placement.enter`. Nothing is animated when `prefers-reduced-motion: reduce` matches or the API is missing. Toasts that are already on screen are not animated again when the position or direction changes.

## Drawers and sheets {#drawer}

Import `drawerPlacement`, `drawerGesture`, `drawerEdgeZone`, `focusTrapStep`, `scrollLockInfo`, `useDrawer`, and `DrawerPanel` from `vue-rtl-kit`. The first five are pure, Vue-free, and DOM-free, and all seven work during SSR. See the [drawer guide](/guide/drawer) for examples.

### Placement, gesture, edge-zone, focus-trap, and scroll-lock helpers

| Export | Signature | Description |
| --- | --- | --- |
| `drawerPlacement` | `(side?: DrawerSide, dir?: Direction) => DrawerPlacement` | Resolve a logical side (`'start'`, `'end'`, `'top'`, `'bottom'`) and direction to `{ physical, insets, enterSign }`. Defaults: `'start'`, `'ltr'`. |
| `drawerGesture` | `(input: DrawerGestureInput, options?: DrawerGestureOptions) => DrawerGestureResult` | Decide whether a pointer release returns `'close'` or `'stay'`. Defaults: `threshold = 0.4`, `minVelocity = 0.5`. |
| `drawerEdgeZone` | `(clientX: number, viewportWidth: number, side?: DrawerSide, dir?: Direction, options?: DrawerEdgeZoneOptions) => boolean` | Return `true` when `clientX` falls inside the edge capture zone (default `size = 24`) where an open swipe may begin. |
| `focusTrapStep` | `(key: string, shiftKey: boolean, state: FocusTrapState) => number` | Return the next wrapped focusable index for `Tab` / `Shift+Tab`, or `-1` when `count <= 0`. |
| `scrollLockInfo` | `(input: ScrollLockInput) => ScrollLockInfo` | Return `{ gutter, side }` for modal scroll locking: `gutter` is `Math.max(0, innerWidth - clientWidth)` and `side` is `'left'` in RTL and `'right'` in LTR. |

`DrawerSide` is `'start' | 'end' | 'top' | 'bottom'`; unknown sides fall back to `'start'`. `DrawerPlacement` is `{ physical, insets, enterSign }`: `'start'` maps to `physical: 'right'` and `enterSign: 1` in RTL (`'left'` and `-1` in LTR); `'end'` mirrors both; `'top'` (`-1`) and `'bottom'` (`1`) are unchanged. `insets` is `{ insetBlock, insetInline }` with logical CSS values only.

`DrawerGestureInput` is `{ dx, dy, velocity, size, side?, dir? }`. Travel is measured toward the closing edge (`primary * enterSign > 0`); perpendicular drags (`|cross| > |primary|`), zero or wrong-way drags, and `NaN` values return `'stay'`. Otherwise the gesture closes when `size > 0 && travel / size >= threshold` or `Math.abs(velocity) >= minVelocity`.

### `useDrawer`

`useDrawer(options: UseDrawerOptions): UseDrawerReturn` manages reactive drawer state for your own markup.

| `UseDrawerOptions` field | Type | Default |
| --- | --- | --- |
| `open` | `Ref<boolean>` | Required |
| `side` | `MaybeRefOrGetter<DrawerSide \| undefined>` | `'start'` |
| `dir` | `MaybeRefOrGetter<Direction \| undefined>` | Direction of the nearest `<RtlProvider>` or `createRtl()` store, then `'ltr'` |
| `modal` | `MaybeRefOrGetter<boolean \| undefined>` | `true` |
| `closeOnEscape` | `MaybeRefOrGetter<boolean \| undefined>` | `true` |
| `closeOnBackdrop` | `MaybeRefOrGetter<boolean \| undefined>` | `true` |
| `label` | `MaybeRefOrGetter<string \| undefined>` | `undefined` |
| `threshold` | `number` | `0.4` |
| `minVelocity` | `number` | `0.5` |

| `UseDrawerReturn` member | Type | Description |
| --- | --- | --- |
| `placement` | `ComputedRef<DrawerPlacement>` | Resolved `{ physical, insets, enterSign }` for the current `side` and `dir`. |
| `dir` | `ComputedRef<Direction>` | Resolved reading direction. |
| `dragging` | `ComputedRef<boolean>` | `true` while a pointer drag is active. |
| `panelProps` | `ComputedRef<DrawerPanelProps>` | Bind to the drawer panel: `role="dialog"`, `aria-modal` (when modal), `dir`, `tabindex="-1"`, `data-side`, `data-physical-side`, `data-state`, logical `style`, `ref`, `onKeydown`, and pointer swipe handlers. |
| `backdropProps` | `ComputedRef<DrawerBackdropProps>` | Bind to the backdrop: `aria-hidden="true"`, `data-state`, logical `style` (`insetBlock: '0'`, `insetInline: '0'`), and `onClick`. |
| `onKeydown` | `(event: DrawerKeyEvent) => void` | Handles `Escape` (when `closeOnEscape`) and modal `Tab` / `Shift+Tab` focus wrapping. |
| `swipeHandlers` | `DrawerSwipeHandlers` | `{ onPointerdown, onPointermove, onPointerup, onPointercancel }` (also returned directly on the top-level object). |

### `DrawerPanel`

| Prop | Type | Default |
| --- | --- | --- |
| `modelValue` | `boolean` | `false` |
| `side` | `DrawerSide` | `'start'` |
| `modal` | `boolean` | `true` |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `closeOnEscape` | `boolean` | `true` |
| `closeOnBackdrop` | `boolean` | `true` |
| `label` | `string` | `undefined` |

Import locally; `createRtl()` does not register it. Emits `update:modelValue`. When open it renders `<div class="rtl-drawer-panel">` (and `<div class="rtl-drawer-backdrop">` when `modal` is `true`) using logical CSS properties only, and slides in over 200 ms unless `prefers-reduced-motion: reduce` matches.

| Slot | Slot props | Content |
| --- | --- | --- |
| `#default` | `DrawerPanelSlotProps`: `{ close, side, physical, dir }` | Drawer body content. |

## Menus {#menu}

Import `menuKeyboard`, `submenuSide`, `menuTypeahead`, and `menuAria` from `vue-rtl-kit`. They are Vue-free and safe during SSR. `useMenu` and `MenuList` build on them. See the [menu guide](/guide/menu) for component and custom-markup examples.

`MenuItem` describes one entry: `label?: string`, `separator?: true` (drawn as a divider and skipped by the keyboard), `disabled?: true`, and `items?: MenuItem[]`. An entry with a non-empty `items` array is a submenu trigger. Widen an entry with your own data through the generic type: `MenuItem<{ value: string }>`. Extra properties are passed through untouched, including to `onSelect` and the `#item` slot.

### Keyboard and placement helpers

| Export | Signature | Description |
| --- | --- | --- |
| `menuKeyboard` | `(key: string, options: MenuKeyOptions) => MenuKeyResult` | Apply one key to an open path and return the new `{ path, action }`. The key that opens a submenu follows `dir`: ArrowLeft in RTL, ArrowRight in LTR. |
| `submenuSide` | `(rect: MenuRect, submenuWidth: number, viewport?: number \| MenuViewport, dir: Direction) => MenuSide` | Return `'end'` (the inline-end side of the entry: right in LTR, left in RTL) or `'start'` when the submenu would overflow the viewport. |
| `menuTypeahead` | `<Extra>(items: readonly MenuItem<Extra>[], buffer: string, current?: number) => number` | Index of the next entry whose folded `label` starts with the folded `buffer`, searching from `current + 1` with wrap. `-1` when nothing matches. |
| `menuAria` | `(options?: MenuAriaOptions) => { menu, menuitem, group }` | Props for the `menu`, `menuitem`, and `group` roles of a menu tree. |

`MenuKeyOptions` has `path: readonly number[]` (index of the current entry at every open level, outermost first; `[]` when closed), `items: readonly MenuItem[]`, `dir: Direction`, and `orientation?: 'vertical' | 'horizontal'` (default `'vertical'`). `MenuKeyResult` has the new `path` and an `action`:

| Action | Keys | Meaning |
| --- | --- | --- |
| `'move'` | ArrowDown, ArrowUp, Home, End | The last index of the path changed. Wraps around and skips disabled entries and separators. |
| `'open'` | The inline-end arrow on a submenu trigger, or ArrowDown / ArrowUp / Enter / Space on a closed menu | A level opened; the path ends at the entry to focus (its first enabled child, or the first or last entry of the root menu). |
| `'close'` | The inline-start arrow inside a submenu, or Escape | One level closed. An empty path means the whole menu closed. |
| `'activate'` | Enter, Space on a leaf entry | The entry at the path was chosen. |
| `'none'` | Anything else, or a key that has no effect here | Leave the keyboard event alone. |

In a horizontal menu (`orientation: 'horizontal'`) ArrowLeft and ArrowRight move and ArrowDown opens a submenu; ArrowUp closes it. Enter and Space on a submenu trigger open it instead of activating. A path that no longer matches the tree (an entry was removed, became a separator, or lost its submenu) is treated as its longest valid prefix, so `menuKeyboard` never throws.

`submenuSide` takes the `left` and `right` of the parent entry as `getBoundingClientRect()` reports them, the width of the submenu, and the viewport either as a width (`number`, starting at `0`) or as `{ left?: number; width: number }`. It tries the inline-end side first and returns `'start'` when that side has less room than the submenu needs; when neither side fits, the side with more room wins. A non-finite width or viewport width (the default) never flips, so the answer is `'end'`.

`menuTypeahead` folds labels with [`foldSearchText`](/guide/text-helpers), so `احمد` finds `أَحْمَد`. Disabled entries, separators, and entries without a label are skipped. Pass the index of the current entry as `current` so the search starts after it and wraps around; pass `-1` to start at the first entry.

`menuAria` accepts `id?: string` (DOM id of the `role="menu"` element), `level?: number` (depth of the item; default `0`), `expanded?: boolean`, `hasPopup?: boolean`, and `orientation?: MenuOrientation`. `menuitem` gets `tabindex="0"` at level `0` and `tabindex="-1"` deeper, `aria-haspopup="menu"`, `aria-expanded`, and `aria-controls` when `hasPopup` is set. `menuAria` does not set `aria-disabled`; add it yourself for disabled entries. `menu` carries the `id` and `aria-orientation` (`'vertical'` for every submenu), and `group` is `role="group"`.

### `useMenu`

`UseMenuOptions<Extra>` takes:

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `MaybeRefOrGetter<MenuItem<Extra>[]>` | Required | The entry tree. A ref, a getter, or a plain array. |
| `dir` | `MaybeRefOrGetter<Direction \| undefined>` | Scope direction, then `'ltr'` | Direction the keys and submenu sides follow. |
| `onSelect` | `(item: MenuItem<Extra>, path: number[]) => void` | | Called with the chosen leaf entry and its path. The menu closes afterwards. |
| `trigger` | `MaybeRefOrGetter<HTMLElement \| null \| undefined>` | The focused element at `open()` | Element focus returns to when the menu closes. |
| `hoverDelay` | `number` | `100` | Milliseconds an entry must be hovered before its submenu opens or a sibling's closes. |
| `id` | `string` | `rtl-menu-N` | Base for the generated DOM ids. |

| `UseMenuReturn` member | Type | Description |
| --- | --- | --- |
| `path` | `Ref<number[]>` | Index of the current entry at every open level, outermost first. `[]` while closed. |
| `isOpen` | `ComputedRef<boolean>` | `true` while at least one level is open. |
| `dir` | `ComputedRef<Direction>` | Resolved direction. |
| `open` | `(path?: number[]) => void` | Open at `path`, or on the first enabled entry, and focus that entry. |
| `close` | `(restoreFocus?: boolean) => void` | Close every level. Focus returns to the trigger unless `restoreFocus` is `false`. |
| `activate` | `(path: number[]) => void` | Run a leaf entry through `onSelect`, or toggle the submenu of a trigger entry. |
| `onKeydown` | `(event: MenuKeyEvent) => void` | Bind to the root menu's `keydown`. Applies `menuKeyboard`; Tab closes without moving focus. Printable keys are left alone for `menuTypeahead`. |
| `itemProps` | `(path: number[]) => MenuItemProps` | Props for the entry at `path`: `id`, `role`, roving `tabindex`, `aria-disabled`, `aria-haspopup`, `aria-expanded`, `aria-controls`, `data-menu-path`, click and pointer handlers, and the `ref` used to focus and measure entries. |
| `menuProps` | `(level?: number) => MenuProps` | Props for the menu element at `level`: `id`, `role="menu"`, `aria-orientation`, and `aria-labelledby` for submenus. Level `0` adds the `ref` and `onKeydown` that recognise outside presses and route keys. |
| `side` | `(level?: number, submenuWidth?: number) => MenuSide` | Side for the submenu at `level` (`1` is the first submenu level; default: the deepest open level). Uses the parent entry's width unless you pass one. |
| `hover`, `cancelHover` | `(path: number[]) => void`, `() => void` | Open the submenu of a trigger entry, or make a leaf entry current, after `hoverDelay`. `cancelHover` drops the pending timer; it is also cleared on unmount. |

`MenuKeyEvent` accepts a `KeyboardEvent` or any object with `key` and `preventDefault()`. Modifier keys, `defaultPrevented` events, and IME composition are ignored.

A pointer press outside the menu and its trigger closes the menu without moving focus. When the item tree changes while the menu is open, the path shrinks to the entries that still exist and focus follows. On the server nothing is measured, focused, or listened for, and `side()` answers `'end'`.

### `MenuList`

| Prop | Type | Default |
| --- | --- | --- |
| `items` | `MenuItem[]` | Required |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `label` | `string` | `Menu`, or `القائمة` in RTL |

The component emits `select` with the chosen entry and its path. The trigger is a button with `aria-haspopup="menu"` and `aria-expanded`; the root menu drops below it and each submenu is placed with `inset-inline-start` or `inset-inline-end` against the `dir` of the wrapper, so the same style puts it on the left in RTL and the right in LTR, and flips to the other side when the viewport has no room. Clicking the trigger toggles the menu; ArrowDown and ArrowUp on the trigger open it on the first or last entry, and Escape on the trigger closes it. Import the component locally.

| Slot | Slot props | Replaces |
| --- | --- | --- |
| `#item` | `MenuItemSlotProps`: `{ item, path, index, active, disabled, hasPopup, expanded, activate }` | The label of every entry. `active` marks the current entry of the deepest open level; `activate()` chooses the entry. |

Labels are rendered as text, never as HTML. Submenus fade in over 120 ms and appear at once under `prefers-reduced-motion`.

## Breadcrumbs {#breadcrumbs}

Import `breadcrumbSeparator`, `collapseBreadcrumbs`, `fitBreadcrumbs`, `breadcrumbLabel`, `breadcrumbSchema`, `schemaToJsonLd`, `breadcrumbAria`, `breadcrumbToggleLabel`, `useBreadcrumbs`, and `BreadcrumbNav` from `vue-rtl-kit`. All work during SSR; the helpers import no Vue code. See the [breadcrumbs guide](/guide/breadcrumb) for component and custom-markup examples.

### Collapse and separator helpers

| Export | Signature | Description |
| --- | --- | --- |
| `breadcrumbSeparator` | `(kind?: BreadcrumbSeparatorKind, dir?: Direction) => BreadcrumbSeparator` | Pick the separator glyph for a direction. `chevron` (default) and `arrow` point toward the inline end; `slash` and `dot` do not change. |
| `breadcrumbRange` | `(total: number, options?: CollapseBreadcrumbsOptions) => BreadcrumbRange` | Resolve how many leading (`keepFirst`) and trailing (`keepLast`) items a trail of `total` items keeps, and whether anything is `collapsed`. |
| `collapseBreadcrumbs` | `<T>(items: readonly T[], options?: CollapseBreadcrumbsOptions) => CollapsedBreadcrumbs<T>` | Split a trail into `visible` and `hidden` items in logical order. The last item is always visible. |
| `fitBreadcrumbs` | `(widths: readonly number[], options: FitBreadcrumbsOptions) => number` | Count how many middle items fit in an available width. |
| `breadcrumbLabel` | `(text: string, options?: BreadcrumbLabelOptions) => string` | Strip bidi controls, truncate to `maxChars` grapheme clusters with an ellipsis, and wrap the label in a Unicode isolate. |
| `breadcrumbToggleLabel` | `(count: number, options?: BreadcrumbToggleLabelOptions) => string` | Name the reveal button: `Show 3 hidden items`, or `Hide 3 items` with `expanded: true`. Counts are truncated to integers and clamped at `0`. |

`BreadcrumbItem` is `{ label: string; href?: string }`. The last item of a trail is the current page and has no `href`. `BreadcrumbSeparatorKind` is `'chevron' | 'slash' | 'dot' | 'arrow'`. An unknown kind falls back to `chevron`. `BreadcrumbSeparator` is `{ char: string, mirrored: boolean }`, where `mirrored` is `true` only for a chevron or arrow in RTL. Render `char` in its own element; a mirrored character must sit in an LTR isolate (`dir="ltr"` with `unicode-bidi: isolate`) because the bidi algorithm mirrors `‹` and `›` back inside RTL text. `BreadcrumbNav` does this for you.

`CollapseBreadcrumbsOptions` has `maxVisible?: number` (default `4`; the maximum number of rendered entries, the reveal button included), `keepFirst?: number` (default `1`) and `keepLast?: number` (default `2`; always at least `1`). Finite values are truncated to integers, non-finite values use their defaults, and `maxVisible` is at least `1`. A trail that fits `maxVisible` is returned whole with an empty `hidden`. Otherwise one entry goes to the reveal button and the rest is split between the two ends: `keepLast` never takes the last item away and `keepFirst` shrinks first when the limits do not fit together. With the defaults a trail of six items gives `visible: [A, E, F]` and `hidden: [B, C, D]`; zero items give three empty results.

`FitBreadcrumbsOptions` has `available: number`, `separatorWidth?: number` (default `0`) and `ellipsisWidth?: number` (default `0`), all in pixels. `widths` holds one width per item in logical order. The first and last items always render, so the result is between `0` and `widths.length - 2`. When the whole trail fits, the result is `widths.length - 2`; otherwise the layout `[first] [gap] [k middle items] [last]` is checked with the widest middle items first, so the answer holds whichever items `collapseBreadcrumbs` keeps. Fewer than three items give `0`.

`BreadcrumbLabelOptions` has `dir?: DirectionOrAuto` (default `'auto'`) and `maxChars?: number` (default `32`, the ellipsis included). `'ltr'` and `'rtl'` force the isolate direction; `'auto'` wraps the label in `FSI … PDI` so its first strong character decides. Embedded bidi control characters are stripped first; a label that is empty afterwards gives `''`. Truncation happens on grapheme cluster boundaries (`Intl.Segmenter`, falling back to code points where it is unavailable), trailing whitespace is trimmed, and `\u2026` is appended inside the limit. A `maxChars` that is not an integer of at least `1` throws `TypeError`.

`BreadcrumbToggleLabelOptions` has `expanded?: boolean`. Labels are English: `Show 1 hidden item`, `Show 3 hidden items`, `Hide 3 items`.

### Schema and accessibility helpers

| Export | Signature | Description |
| --- | --- | --- |
| `breadcrumbSchema` | `(items: readonly BreadcrumbItem[], options?: BreadcrumbSchemaOptions) => BreadcrumbSchema` | Build a schema.org `BreadcrumbList` with 1-based positions in logical order. |
| `schemaToJsonLd` | `(schema: unknown) => string` | Serialise a schema for `<script type="application/ld+json">`, escaping `<`, `>`, `&`, U+2028 and U+2029. `undefined` gives `''`. |
| `breadcrumbAria` | `(options?: BreadcrumbAriaOptions) => BreadcrumbAria` | Return `navProps` for the landmark and `itemProps(isCurrent)` for a crumb. |

`BreadcrumbSchema` is `{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: BreadcrumbSchemaItem[] }` and `BreadcrumbSchemaItem` is `{ '@type': 'ListItem', position: number, name: string, item?: string }`. `BreadcrumbSchemaOptions` has `baseUrl?: string` (default `'/'`), an absolute URL used to resolve relative `href` values the way the browser resolves links; an `href` that already has a scheme is kept as it is. `name` is the full label, never truncated. An item without an `href` has no `item`, which is valid for the current page. Never reverse the list for RTL. The function throws `TypeError` when an item has no string `label`, or when a relative `href` is resolved without an absolute `baseUrl`. `schemaToJsonLd` returns valid JSON in which `<`, `>` and `&` become `\u003c`, `\u003e` and `\u0026`, so a label can never close the script element or break out of a JavaScript string.

`BreadcrumbAriaOptions` has `label?: string` (default `'Breadcrumb'`). `BreadcrumbAria` is `{ navProps: BreadcrumbNavProps, itemProps: (isCurrent: boolean) => BreadcrumbItemProps }`: `navProps` is `{ 'aria-label': label }` for the `<nav>`, `itemProps(true)` is `{ 'aria-current': 'page' }` and `itemProps(false)` is `{}`.

### `useBreadcrumbs`

`UseBreadcrumbsOptions<T extends BreadcrumbItem>` takes `items` as `MaybeRefOrGetter<readonly T[]>` (the trail in logical order) and optional `dir`, `separator`, `maxVisible`, `keepFirst`, `keepLast`, `maxChars`, `baseUrl` and `container` as `MaybeRefOrGetter` values. Direction resolves from `dir`, then the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`; it is never inferred from the labels or the locale. A new trail or a new `maxVisible`, `keepFirst` or `keepLast` collapses the trail again.

| `UseBreadcrumbsReturn<T>` member | Type | Description |
| --- | --- | --- |
| `visible` | `ComputedRef<T[]>` | Items to render: the kept leading items followed by the kept trailing items, or every item while expanded. |
| `hidden` | `ComputedRef<T[]>` | Items the reveal button stands for. Empty while expanded. |
| `hiddenCount` | `ComputedRef<number>` | Number of items the collapsed state hides, also while expanded. |
| `hiddenAt` | `ComputedRef<number>` | Position in `visible` where the hidden items and the reveal button belong. |
| `separator` | `ComputedRef<BreadcrumbSeparator>` | Separator for the resolved direction. |
| `expand`, `collapse` | `() => void` | Show every item, or return to the collapsed trail. `expand()` does nothing while the whole trail is visible. |
| `isExpanded` | `Ref<boolean>` | `true` after `expand()` until `collapse()`, a new trail or a new limit. |
| `toggleLabel` | `ComputedRef<string>` | Accessible name of the reveal button (`breadcrumbToggleLabel` for `hiddenCount`). |
| `label` | `(item: T) => string` | `breadcrumbLabel` for one item with `maxChars`. |
| `schema` | `ComputedRef<BreadcrumbSchema>` | `breadcrumbSchema` for the complete trail with `baseUrl`. |
| `aria` | `BreadcrumbAria` | `navProps` for the `<nav>` and `itemProps(isCurrent)` for a crumb. |
| `dir` | `ComputedRef<Direction>` | Resolved direction. |

With a `container`, the composable observes the element with a `ResizeObserver` and measures the crumbs rendered inside it through the `data-crumb`, `data-crumb-separator` and `data-crumb-toggle` attributes. It feeds the widths to `fitBreadcrumbs` and lowers `visible` whenever the crumbs do not fit the container's width; items that are not rendered are estimated at the width of the widest crumb measured so far, so the result never overflows and never oscillates. Nothing is measured on the server or when the element has no width, and the observer is disconnected on unmount.

### `BreadcrumbNav`

| Prop | Type | Default |
| --- | --- | --- |
| `items` | `BreadcrumbItem[]` | Required |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `separator` | `BreadcrumbSeparatorKind` | `'chevron'` |
| `maxVisible` | `number` | `4` |
| `maxChars` | `number` | `32` |
| `toggleLabel` | `string \| ((count: number, expanded: boolean) => string)` | `'Show 3 hidden items'` / `'Hide 3 items'` |
| `baseUrl` | `string` | `'/'` |
| `jsonLd` | `boolean` | `false` |

Import `BreadcrumbNav` locally; `createRtl()` does not register it. The root is a `<nav>` with `dir` and `aria-label="Breadcrumb"`; an `aria-label` attribute overrides the default name. The trail is an ordered list whose last item carries `aria-current="page"`. A crumb with an `href` renders an `<a>`, the current page a `<span>`. The collapsed middle is replaced by a `<button>` with `aria-expanded` and a label from `breadcrumbToggleLabel`, which `toggleLabel` replaces with a string or with a function of the hidden count and the expanded state (for an Arabic interface); `maxVisible` counts the button. Changing `dir` at runtime flips the separators in place; the labels keep their logical order. The component uses logical CSS properties only, does not measure its width, and is safe to render on the server.

With `json-ld`, the component renders a `<script type="application/ld+json">` after the list. Pass an absolute `baseUrl` when the trail has relative `href` values.

| Slot | Slot props | Replaces |
| --- | --- | --- |
| `#item` | `BreadcrumbItemSlotProps`: `{ item: BreadcrumbItem, index: number, current: boolean, label: string }` | The link or text of a crumb. `index` is the logical position in the complete trail; `label` is the isolated and shortened label. |
| `#separator` | `BreadcrumbSeparatorSlotProps`: `{ char: string, mirrored: boolean, dir: Direction, index: number }` | The separator glyph before the crumb at `index`. |

Slots replace only content: the component retains the list items, `aria-current` on the current crumb, the `aria-hidden` separator wrapper, and the reveal button. Put text or decorative icons in the slots, not buttons or extra links.

## Tabs {#tabs}

Direction-aware WAI-ARIA tab lists with logical-property active indicators and RTL-normalized scrolling. `tabKeyboard`, `tabIndicator`, `tabScrollTarget`, and `tabAria` are Vue-free and DOM-free; `useTabs` and `TabList` are SSR-safe. See the [tabs guide](/guide/tabs) for examples.

| Export | Signature | Description |
| --- | --- | --- |
| `tabKeyboard` | `(key: string, options: TabKeyboardOptions) => TabKeyboardResult` | Resolve `{ index, activate }` for arrow keys (`ArrowLeft` advances in RTL, `ArrowRight` advances in LTR), `ArrowUp`/`ArrowDown` in `'vertical'` orientation, `Home`/`End`, and `Enter`/Space, skipping disabled tabs with wrap-around (`-1` when empty or all disabled). |
| `tabIndicator` | `(rects: readonly TabRect[], activeIndex: number, options: TabIndicatorOptions) => TabIndicatorPosition` | Compute `{ insetInlineStart, inlineSize }` in pixels from `getBoundingClientRect()` boxes, measured from the container's inline-start edge (`left` in LTR, right edge in RTL). |
| `tabScrollTarget` | `(rects: readonly TabRect[], activeIndex: number, options: TabScrollTargetOptions) => number` | Compute the logical inline scroll offset (`>= 0`) that brings `activeIndex` fully into view with `padding` (default `16`). |
| `tabAria` | `(options: TabAriaOptions) => TabAriaResult` | Return linked `tabProps` (`role`, `id`, `aria-selected`, `aria-controls`, `tabindex`) and `panelProps` (`role: 'tabpanel'`, `id`, `aria-labelledby`, `hidden`). |
| `useTabs` | `(options: UseTabsOptions) => UseTabsReturn` | Reactive headless tabs state returning `active`, `dir`, `listRef`, `onKeydown`, `tabProps(i)`, `panelProps(i)`, `indicatorStyle`, `scrollIntoView(i)`, and `select(i)`. |
| `TabList` | `<TabList v-model="active" :items="items" />` | Locally imported Vue component with `tab` and `panel` scoped slots, logical-CSS indicator, `prefers-reduced-motion` transition disabling, and no `v-html`. |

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

| Prop | Type | Default |
| --- | --- | --- |
| `modelValue` | `number` | First enabled tab (`0`) |
| `items` | `readonly TabListItem[]` | Required (`string` or `{ label?, key?, disabled?, content? }`) |
| `dir` | `Direction` | Nearest direction context (`useDirection().dir`) |
| `orientation` | `TabOrientation` | `'horizontal'` |
| `label` | `string` | `undefined` (sets `aria-label` on `[role="tablist"]`) |

Scoped slots: `#tab="{ item, index, selected, disabled }"` (`TabSlotProps`) and `#panel="{ item, index, selected }"` (`TabPanelSlotProps`). Emits `update:modelValue` with the new active tab index.

## RTL keyboard reordering {#reorder}

Import `moveItem`, `reorderKey`, `reorderAnnouncement`, and `useReorderList` from `vue-rtl-kit`. All four are SSR-safe; the first three are Vue-free. The [keyboard reordering guide](/guide/reorder) shows how to bind the composable to your own markup.

### Vue-free helpers

| Export | Signature | Description |
| --- | --- | --- |
| `moveItem` | `<T>(list: readonly T[], from: number, to: number) => readonly T[]` | Move one item to its final zero-based index without mutating the input. Truncates fractions toward zero and clamps indexes to the list. Returns the input when no item moves (including an empty list or a `NaN` index); otherwise returns a new array. A mutable input has a mutable return type. |
| `reorderKey` | `(key: string, options: ReorderKeyOptions) => ReorderKeyAction \| null` | Map a physical key to `{ type: 'move', offset: number }` or `{ type: 'edge', to: 'first' \| 'last' }`. Returns `null` for unsupported keys. |
| `reorderAnnouncement` | `(event: ReorderAnnouncement, options?: ReorderAnnouncementOptions) => string` | Format a live-region message with a bidi-isolated label. |

`ReorderKeyOptions` takes `dir: Direction`, `orientation?: ReorderOrientation` (`'vertical'`, `'horizontal'`, or `'grid'`; default `'vertical'`), and `columns?: number` (default `1`). Up/Down map to `-1`/`+1` in a vertical list and `-columns`/`+columns` in a grid. For the grid stride, finite column counts are truncated and clamped to at least `1`; non-finite counts use `1`. Left/Right work in horizontal lists and grids; the forward key is Right in LTR and Left in RTL. Home/End return the logical first/last edge in all orientations. The helper maps keys without knowing the current index or list length; the composable clamps movement without wrapping.

`ReorderAnnouncement` takes `{ type, label, position, total }`. `type` is `'grab'`, `'move'`, `'drop'`, `'abort'`, or `'boundary'`; `label` is a string and `position` and `total` are numbers. Every announcement includes a one-based position; when cancelling a preview, the composable supplies the original position. `ReorderAnnouncementOptions` takes an optional `locale` (default `'en'`). Arabic locales use Arabic text and default to Arabic-Indic digits. Other locales use English text and their locale's digits. An explicit numbering system in the tag overrides the default: `ar-u-nu-latn` uses Western digits with Arabic text.

### `useReorderList`

Pass a Vue `Ref<T[]>` as the model. The composable uses the following options:

| Option | Description |
| --- | --- |
| `getKey` | Required `(item: T) => ReorderItemKey`. Keys must be unique strings, numbers, or symbols and must stay stable as items move. Duplicate keys throw `RangeError`. |
| `getLabel` | Optional `(item: T) => string`. By default the label is the bound button's `aria-label`, then its trimmed text, then `String(key)`. |
| `orientation`, `columns` | Values, refs, or getters for the orientation and grid stride, with the same defaults as `reorderKey`. |
| `dir`, `locale` | Values, refs, or getters. Locale resolves from the explicit option, then the nearest kit scope, then `'en'`. Direction resolves from the explicit option, then the nearest kit scope, then the direction of the resolved locale. The composable does not infer direction from the DOM. |
| `onReorder` | Optional `(change: ReorderChange<T>) => void`. Receives `{ from: number, to: number, items: T[] }` on a changed drop, instead of assigning the array to the model. `from` and `to` are zero-based. |

| Return member | Description |
| --- | --- |
| `items` | `ComputedRef<readonly T[]>` for the logical render order: the preview during a grab, the model otherwise. Treat it as read-only. |
| `grabbedKey` | `ComputedRef<K \| null>` for the grabbed item's key, or `null` when idle. |
| `announcement` | `ComputedRef<string>` for a mounted `aria-live="polite"` region. Set the region's `lang` to the announcement language; `aria-atomic="true"` is recommended. |
| `itemProps(key)` | Returns `ReorderItemProps`. Bind to a native `<button type="button">` with `v-bind`. Includes a Vue `ref`, `onFocus`, `onKeydown`, roving `tabindex` (`0` or `-1`), localized `aria-roledescription`, and `data-grabbed` only while that handle is grabbed. Use the same key for Vue's `:key`. |
| `grab(key)`, `drop()`, `abort()` | Start, commit, or cancel a grab. A drop at the starting position does not write or call back. |
| `moveBy(offset)`, `moveTo(index)` | Preview a move by a signed offset or to a zero-based index while grabbed. Clamped moves announce the boundary. |

Arrows and Home/End navigate focus while idle and change the preview while grabbed. Space/Enter grab or drop. Escape cancels and restores focus; Tab or Shift+Tab cancels and lets focus leave normally. Other modifier combinations and IME composition are ignored. Changes to the source array reference, entries, order, or keys cancel an active preview. Match the list's CSS or `dir` attribute to the composable's direction rather than reversing the array or using `row-reverse`.

## Split panes {#splitter}

Import `splitSize`, `splitKeyboard`, `snapSize`, `separatorAria`, `useSplitter`, and `SplitPane` from `vue-rtl-kit`. The four helpers are Vue-free and DOM-free; the composable and component are SSR-safe. See the [splitter guide](/guide/splitter) for component and custom-markup examples.

### Size, keyboard, snap, and ARIA helpers

| Export | Signature | Description |
| --- | --- | --- |
| `splitSize` | `(options: SplitSizeOptions) => number` | Apply a physical pointer delta to the start pane's size and clamp to `min..max`. |
| `splitKeyboard` | `(key: string, options: SplitKeyboardOptions) => number \| null` | Resolve a separator key press to the new size, or `null` when the key is not handled. |
| `snapSize` | `(size: number, points: readonly number[], threshold?: number) => number` | Snap to the nearest point within `threshold` pixels (default `8`). |
| `separatorAria` | `(size: number, options?: SeparatorAriaOptions) => SeparatorAria` | Build the attributes of a focusable `role="separator"` element. |

`SplitSizeOptions` has `size: number`, `delta: number`, `dir?: Direction` (default `'ltr'`), `orientation?: SplitOrientation` (`'horizontal' | 'vertical'`, default `'horizontal'`), `min?: number` (default `0`), and `max?: number` (default `Infinity`). The start pane sits at the inline start, so a positive (rightward) delta grows it in LTR and a negative (leftward) delta grows it in RTL; vertical splits ignore `dir` and grow the top pane with a positive (downward) delta. A `min` above `max` swaps the two, `NaN` bounds fall back to the defaults, and a `NaN` size or delta keeps the size unchanged.

`SplitKeyboardOptions` has `size: number` plus optional `step` (default `16`), `bigStep` (default `64`), `dir`, `orientation`, `min`, `max`, and `collapsedSize`. `ArrowLeft`/`ArrowRight` move one `step` along the inline direction (Left grows the start pane in RTL, Right in LTR) and are ignored for vertical splits; `ArrowUp`/`ArrowDown` move one `step` for vertical splits only (Down grows the top pane). `PageUp`/`PageDown` move one `bigStep` toward the start/end of the range in either orientation, unmirrored. `Home`/`End` jump to `min`/`max`; `End` returns `null` when `max` is not finite. `Enter` toggles `collapsedSize` when given: it collapses to that size (which may sit below `min`) and expands back to `min`, or to `max` when `min` equals the collapsed size. Arrow and page moves clamp to the bounds; collapsing does not. Unknown keys return `null`.

`snapSize` ignores points farther than the threshold, skips non-finite points, keeps the earlier point on ties, and returns a `NaN` size unchanged. A non-finite or negative threshold is treated as `0`.

`SeparatorAriaOptions` takes `min`, `max`, `orientation`, and `label`. `separatorAria` returns `role: 'separator'`, `aria-valuenow` clamped to the bounds (omitted for a `NaN` size), `aria-valuemin`, `aria-valuemax` (only when finite), `aria-orientation` reporting the layout axis, and `aria-label` when a label is given.

### `useSplitter`

`UseSplitOptions` takes a writable `size: Ref<number>` plus `min`, `max`, `dir`, `orientation`, `step`, `bigStep`, `collapsedSize`, `snap` (a list of snap points), `snapThreshold` (default `8`), and `label` as values, refs, or getters, and `onCommit?: (size: number) => void`. Direction resolves from explicit `dir`, then the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`.

| `UseSplitterReturn` member | Type | Description |
| --- | --- | --- |
| `separatorProps` | `ComputedRef<SplitSeparatorProps>` | `role`, `tabindex: 0`, the ARIA value attributes, a `touch-action: none` style with the axis cursor, and every pointer, keyboard, and double-click listener. Bind with `v-bind="separatorProps"`. |
| `dragging` | `Readonly<Ref<boolean>>` | `true` while a pointer drag is in progress. |

Pointer drags (mouse, touch, and pen) use `setPointerCapture`, apply the physical movement from the drag anchor through `splitSize`, and snap to `snap` points while dragging. A direction or orientation change mid-drag re-anchors at the current size instead of reinterpreting the accumulated movement. `pointerup` and lost capture commit through `onCommit`; `pointercancel` ends the drag without committing. Keyboard moves go through `splitKeyboard` (never snapped), ignore `Ctrl`/`Alt`/`Meta` and IME composition, and `preventDefault()` only handled keys. Double-click resets to the size the composable was created with, clamped to the current bounds. Setup touches no DOM; every listener is bound through Vue, so unmount removes all of them, and an active drag ends when the enclosing effect scope is disposed.

### `SplitPane`

| Prop | Type | Default |
| --- | --- | --- |
| `size` | `number` | Internal state from `200` when omitted |
| `min`, `max` | `number` | `0`, `Infinity` |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `label` | `string` | None |

The component emits `update:size` (`v-model:size`) with each new size. The `start` slot renders at the inline start and the `end` slot fills the rest; layout is a CSS grid (`<size>px 8px 1fr` tracks on the split axis) whose first track follows the container's `dir`, so placement is fully logical. The container carries `dir`, `data-orientation`, and `data-dragging` while a drag is active; fallthrough attrs land on it. The separator is a focusable `role="separator"` styled through `.rtl-split-separator`. A model outside `min..max` renders clamped on mount without emitting; the first interaction writes a value inside the bounds. Import locally — `createRtl()` does not register it globally.

## Carousel {#carousel}

Import `carouselBounds`, `carouselNext`, `carouselKeyboard`, `slidePosition`, `carouselAria`, `useCarousel`, and `CarouselTrack` from `vue-rtl-kit`. The five helpers are Vue-free; the composable and the component work during SSR. See the [carousel guide](/guide/carousel) for component and custom-markup examples.

### Step, key and offset helpers

| Export | Signature | Description |
| --- | --- | --- |
| `carouselBounds` | `(options: CarouselBoundsOptions) => CarouselBounds` | Largest reachable index and page count for a `count` / `perView` pair. |
| `carouselNext` | `(options: CarouselNextOptions) => CarouselNextResult` | Apply one step and return the new index plus the page count. |
| `carouselKeyboard` | `(key: string, options: CarouselKeyboardOptions) => number \| null` | Map a key to the index it moves to, or `null` when the key is not a carousel key. |
| `slidePosition` | `(index: number, options?: SlidePositionOptions) => number` | Signed inline offset in pixels: positive in LTR, negative in RTL. |
| `carouselAria` | `(options: CarouselAriaOptions) => CarouselAria` | Region props plus a per-slide props helper. |

`CarouselBoundsOptions` has `count: number` and `perView?: number` (default `1`); `CarouselBounds` is `{ maxIndex: number, pageCount: number }`. `maxIndex` is the largest index that still shows a full page of slides, and `pageCount` is `ceil(count / perView)`, or `0` for an empty carousel.

`CarouselNextOptions` has `index: number`, `count: number`, `perView?: number` (default `1`), `loop?: boolean` (default `false`), and `step?: CarouselStep` (default `'next'`). `CarouselStep` is `'next' | 'prev' | 'first' | 'last' | number`: `'next'` and `'prev'` move one slide, and a number moves that many slides. `CarouselNextResult` is `{ index: number, pageCount: number }`. The returned index is always inside `0..maxIndex`; with `loop` a step wraps around that range, so stepping forward and back returns the starting index, and without it the result is clamped. An empty count, a `perView` at or above the count, and non-finite inputs all resolve to a valid index.

`CarouselKeyboardOptions` takes the same `index`, `count`, `perView`, and `loop`, plus `dir?: Direction` (default `'ltr'`). The inline-end arrow means next and the inline-start arrow means previous, so `ArrowRight` and `ArrowLeft` swap in RTL; `Home` and `End` jump to the first and last position; every other key returns `null`.

`SlidePositionOptions` has `dir?: Direction` (default `'ltr'`), `slideSize?: number` (default `0`), and `gap?: number` (default `0`). The offset uses the same sign convention as `scrollLeft`, so one transform serves both directions: `translateX(-offset)`.

`CarouselAriaOptions` has `index`, `count`, `perView?`, and `label?`. `region` is `{ role: 'group', 'aria-roledescription': 'carousel', 'aria-label'?: string }`, and `slide(slideIndex, label?)` returns `{ role: 'group', 'aria-roledescription': 'slide', 'aria-label'?: string, 'aria-hidden'?: true }`, marking slides outside the visible window with `aria-hidden`.

### `useCarousel`

`UseCarouselOptions` takes a writable `index: Ref<number>`, `count: MaybeRefOrGetter<number>`, and the optional `perView`, `loop`, `dir`, `slideSize`, `gap`, `label`, `autoplay`, `prefersReducedMotion`, and `onIndexChange`. Direction resolves from `dir`, then the nearest direction scope, then `'ltr'`. `autoplay` is `CarouselAutoplayOptions | boolean`, where `CarouselAutoplayOptions` has `interval?: number` (default `5000`), `pauseOnHover?: boolean` (default `true`), and `pauseOnFocus?: boolean` (default `true`). Autoplay never starts on the server or under reduced motion, pauses while the pointer is over the carousel, while focus is inside it, and while the tab is hidden, and releases its timer and its `visibilitychange` listener when the scope is disposed. Use `onIndexChange` to handle updates instead of writing to `index`.

| `UseCarouselReturn` member | Type | Description |
| --- | --- | --- |
| `index` | `ComputedRef<number>` | Current index, clamped to the reachable range. |
| `dir` | `ComputedRef<Direction>` | Resolved direction. |
| `canPrev`, `canNext` | `ComputedRef<boolean>` | Whether a step in that direction would move. Both are `false` when there is nowhere to move. |
| `next`, `prev` | `() => void` | Step one slide toward the inline end or the inline start. |
| `goTo` | `(index: number) => void` | Jump to an absolute index, clamped to the reachable range. |
| `offset` | `ComputedRef<number>` | Signed translate offset in pixels, from `slideSize` and `gap`. |
| `aria` | `ComputedRef<CarouselAria>` | Region props and the per-slide helper for the current index. |
| `rootProps` | `CarouselRootProps` | `onKeydown`, `onFocusin`, `onFocusout`, `onPointerenter`, `onPointerleave`, and the region ARIA, for the element that wraps the carousel. |
| `isPlaying` | `Readonly<Ref<boolean>>` | `true` while the autoplay timer is running. |

A shrinking `count` or a growing `perView` pulls the model back into range instead of rendering an empty window.

### `CarouselTrack`

| Prop | Type | Default |
| --- | --- | --- |
| `index` | `number` | Uncontrolled, starts at `0` |
| `perView` | `number` | `1` |
| `loop` | `boolean` | `false` |
| `autoplay` | `CarouselAutoplayOptions \| boolean` | Off |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `prevLabel`, `nextLabel` | `string` | `'Previous slide'`, `'Next slide'` |
| `slideSize`, `gap` | `number` | Measured from the first slide and the track's computed `column-gap` |

The component emits `update:index` with the new index; use `v-model:index`, or omit `index` and let the component manage its own. Slides come from the default slot, and the slide count is whatever that slot renders. Attributes such as `aria-label` fall through to the region element, which is a `group` with `aria-roledescription="carousel"`. The track is translated with `translateX(-offset)`, so the same transform serves LTR and RTL. `prev` and `next` stay in logical order and their arrows point toward the inline start and the inline end.

| Slot | Slot props | Replaces |
| --- | --- | --- |
| `#default` | `CarouselSlideSlotProps`: `{ dir: Direction }` | The slides. Each one is wrapped in an element that carries the slide ARIA props. |
| `#prev`, `#next` | `CarouselControlSlotProps`: `{ disabled: boolean, dir: Direction, label: string }` | The respective button's arrow icon. |

## Marquee {#marquee}

Import `marqueeDirection`, `marqueeLoop`, `marqueeDuration`, `marqueeKeyframes`, `marqueeStyle`, `marqueeAria`, `useMarquee`, and `MarqueeTrack` from `vue-rtl-kit`. The six helpers live in `src/marquee.ts`, import shared types only, and touch no DOM; the composable and the component work during SSR. See the [marquee guide](/guide/marquee) for component and custom-markup examples.

### Direction, loop and style helpers

| Export | Signature | Description |
| --- | --- | --- |
| `marqueeDirection` | `(flow?: MarqueeFlow, dir?: Direction) => MarqueeDirection` | Physical horizontal scroll direction (`'left'` or `'right'`). Default `flow` is `'end'`, so RTL moves `'left'`. |
| `marqueeLoop` | `(options: MarqueeLoopOptions) => MarqueeLoopResult` | Computes `{ copies, distance, shift }` to fill the container plus one extra copy; zero or `NaN` widths return `{ copies: 1, distance: 0, shift: 0 }`. |
| `marqueeDuration` | `(options: MarqueeDurationOptions) => number` | Converts pixel `distance` and `speed` (default `60` px/s) to seconds, clamped to `5..240`. |
| `marqueeKeyframes` | `(name: string, options: MarqueeKeyframesOptions) => string` | Builds a CSS `@keyframes` rule using `translate3d`. |
| `marqueeStyle` | `(options: MarqueeStyleOptions) => MarqueeStyleObject` | Inline style object for a marquee track, or `{ animation: 'none' }` when `reducedMotion` is `true`. |
| `marqueeAria` | `(options?: MarqueeAriaOptions) => MarqueeAria` | Returns `region` (`role="marquee"`, `aria-live`, optional `aria-label`) and `copy(index)` marking repeated copies `aria-hidden`. |

### `useMarquee`

`UseMarqueeOptions` accepts optional `speed` (default `60`), `flow` (`'end' | 'start'`, default `'end'`), `dir` (ref, getter, or value; defaults to the nearest direction scope, then `'ltr'`), `gap` (default `24`), `minCopies` (default `2`), `pauseOnHover` (default `true`), `pauseOnFocus` (default `true`), `reducedMotion` (defaults to `window.matchMedia('(prefers-reduced-motion: reduce)')`), and `name`.

| `UseMarqueeReturn` member | Type | Description |
| --- | --- | --- |
| `copies` | `ComputedRef<number>` | Number of copies to render (`1` on the server, under reduced motion, or before measurement). |
| `style` | `ComputedRef<MarqueeStyleObject>` | Reactive track style object (`{ animation: 'none' }` on the server or under reduced motion). |
| `paused` | `ComputedRef<boolean>` | `true` when manually paused, hovered, focused, on a hidden tab, under reduced motion, or on the server. |
| `pause`, `resume`, `toggle` | `() => void` | Control manual pause state. |
| `measure` | `(content, container) => void` | Measure the primary copy and container widths and observe both with a `ResizeObserver`. |
| `dir`, `direction`, `distance`, `duration`, `reducedMotion` | `ComputedRef<...>` | Resolved writing direction, physical travel direction, loop distance in pixels, duration in seconds, and reduced-motion flag. |
| `rootProps` | `MarqueeRootProps` | Pointer and focus event handlers for hover and focus pausing. |

### `MarqueeTrack`

| Prop | Type | Default |
| --- | --- | --- |
| `speed` | `number` | `60` |
| `flow` | `MarqueeFlow` | `'end'` |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `label` | `string` | `undefined` |
| `pauseOnHover` | `boolean` | `true` |
| `pauseOnFocus` | `boolean` | `true` |
| `gap` | `number` | `24` |
| `live` | `MarqueeLive` | `'off'` |

The component repeats its default slot `copies` times, marks copies `1+` with `aria-hidden="true"`, injects its `@keyframes` stylesheet once per document without `v-html`, and uses CSS logical properties only.

| Slot | Slot props | Replaces |
| --- | --- | --- |
| `#default` | `MarqueeSlotProps`: `{ dir: Direction, paused: boolean, copy: number }` | One copy of the marquee content, repeated automatically to fill the container. |

## Table columns {#table-columns}

Import `pinOffsets`, `resizeColumn`, `resizeKeyboard`, `fitColumns`, `useTableColumns`, and `ColumnResizer` from `vue-rtl-kit`. The four helpers live in `src/tablecolumns.ts`, import shared types only, and touch no DOM; the composable and the component work during SSR. See the [table columns guide](/guide/table-columns) for component and custom-markup examples.

### Pin, resize, and fit helpers

| Export | Signature | Description |
| --- | --- | --- |
| `pinOffsets` | `(widths: readonly number[], pinned?: PinnedColumns, dir?: Direction) => ColumnPinStyle[]` | One style fragment per column: the stacked `sticky` offset of a pinned column, or `static`. |
| `resizeColumn` | `(width: number, options: ResizeColumnOptions) => number` | Apply a horizontal pointer movement to a width and clamp it to `min..max`. |
| `resizeKeyboard` | `(key: string, options: ResizeKeyboardOptions) => number \| null` | Resolve a handle key press to the new width, or `null` when the key is not handled. |
| `fitColumns` | `(widths: readonly number[], container: number, options?: FitColumnsOptions) => number[]` | Shrink the widest columns first until the widths fit `container`, never below `min`. |

`PinnedColumns` has `start?: readonly number[]` and `end?: readonly number[]`, the indices of the columns pinned at the inline start and inline end edges. `ColumnPinStyle` is `{ position: 'static' | 'sticky', insetInlineStart?: string, insetInlineEnd?: string }`: a start pin gets `insetInlineStart`, the sum of the widths of the start-pinned columns before it, and an end pin gets `insetInlineEnd`, the sum for the end-pinned columns after it, both as pixel strings. The insets are logical, so the same offsets pin to the left in LTR and to the right in RTL; `dir` (default `'ltr'`) names that side for the caller and does not change the values. Indices outside `widths`, duplicates, and non-integers are ignored, a column listed in both groups is a start pin, and an invalid width counts as `0`.

`ResizeColumnOptions` has `startX: number`, `currentX: number` (`clientX` values), `dir?: Direction` (default `'ltr'`), `min?: number` (default `48`), and `max?: number` (default `600`). Dragging toward the inline end grows the column: a rightward movement grows in LTR and a leftward one grows in RTL. A `min` above `max` swaps the two, `NaN` bounds fall back to the defaults, and a `NaN` width or pointer position keeps the width.

`ResizeKeyboardOptions` has `width: number` plus optional `dir`, `step` (default `8`), `bigStep` (default `32`), `min`, and `max`. `ArrowLeft`/`ArrowRight` move one `step` along the inline direction (Right grows the column in LTR and shrinks it in RTL), `PageUp`/`PageDown` move one `bigStep` toward `min`/`max` unmirrored, and `Home`/`End` jump to `min`/`max`; `End` returns `null` when `max` is not finite, as does every other key. Moves clamp to the bounds and a `NaN` width stays `NaN`.

`FitColumnsOptions` has `min?: number` (default `48`). `fitColumns` returns a new array: the widest column gives up width first, tied columns shrink together, a column already below `min` is left alone, and a container that cannot hold every column at `min` gets them all at `min`. Widths that already fit come back as a copy; non-finite widths are kept and count as `0`, and a non-finite container fits anything.

### `useTableColumns`

`UseTableColumnsOptions` takes a writable `widths: Ref<number[]>` in DOM order, plus `pinned` (a `PinnedColumns` value, ref, or getter; no pins by default), `dir`, `min` (default `48`), `max` (default `600`), `step` (default `8`), `bigStep` (default `32`), and `label` (`(index: number) => string`, default `Column ${index + 1}`), and `onCommit?: (width: number, index: number) => void`. Direction resolves from explicit `dir`, then the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`.

| `UseTableColumnsReturn` member | Type | Description |
| --- | --- | --- |
| `styles` | `(index: number, part?: ColumnPart) => ColumnStyle` | The column's `inline-size` and, for a pinned column, a `z-index` (`2` for `'header'`, `1` for `'body'`, the default) and `position: sticky` with its logical inset. Spread onto every cell of the column. |
| `handleProps` | `(index: number) => ColumnHandleProps` | `role="separator"`, `tabindex: 0`, `aria-orientation="vertical"`, the ARIA value attributes, `aria-label`, `data-column`, a `touch-action: none` style with the resize cursor, and every pointer, keyboard, and double-click listener. Bind with `v-bind="handleProps(i)"`. |
| `reset` | `(index?: number) => void` | Restore the widths the composable was created with, clamped to the bounds: one column, or every column when `index` is omitted. |
| `fit` | `(container: number, options?: FitColumnsOptions) => number[]` | Run `fitColumns` on the widths, write the result, and return it. |
| `dragging` | `Readonly<Ref<number \| null>>` | Index of the column being dragged, or `null`. |
| `dir` | `ComputedRef<Direction>` | Resolved direction. |

Pointer drags (mouse, touch, and pen) use `setPointerCapture` and apply the movement from the drag anchor through `resizeColumn`. A direction change mid-drag re-anchors at the current width instead of reinterpreting the accumulated movement. `pointerup` and lost capture commit through `onCommit`; `pointercancel` ends the drag without committing. Keyboard moves go through `resizeKeyboard`, ignore `Ctrl`/`Alt`/`Meta` and IME composition, and `preventDefault()` only handled keys. Double-click resets that column. Every move replaces `widths.value` with a new array; a model outside `min..max` renders clamped without being written back. Setup touches no DOM; every listener is bound through Vue, so unmount removes all of them, and an active drag ends when the enclosing effect scope is disposed.

### `ColumnResizer`

| Prop | Type | Default |
| --- | --- | --- |
| `modelValue` | `number` | Internal state from `120` when omitted |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `min`, `max` | `number` | `48`, `600` |
| `step`, `bigStep` | `number` | `8`, `32` |
| `label` | `string` | `'Resize column'` |

The component emits `update:modelValue` (`v-model`) with each new width and renders the handle of one column: a `span.rtl-col-resizer` with `role="separator"`, `tabindex="0"`, `aria-orientation="vertical"`, the clamped width as `aria-valuenow`, the bounds as `aria-valuemin`/`aria-valuemax`, and `label` as `aria-label`. It is absolutely positioned on the inline-end edge of its header cell, so place it inside a header cell that is `position: relative` (or `sticky` for a pinned column). The handle carries `data-dragging` while a drag is in progress; fallthrough attrs land on it. Import locally — `createRtl()` does not register it globally.

## Image compare {#image-compare}

Import `comparePosition`, `compareClip`, `compareKeyboard`, `compareAria`, `useImageCompare`, and `ImageCompare` from `vue-rtl-kit`. The four helpers live in `src/compare.ts`, import shared types only, and touch no DOM; the composable and component work during SSR. See the [image compare guide](/guide/image-compare) for examples.

### Helpers

| Export | Signature | Description |
| --- | --- | --- |
| `comparePosition` | `({ clientX, rect: { left, width }, dir? }) => number` | Percent `0`–`100` from the inline start edge (left in LTR, right in RTL), clamped. Returns `0` for invalid rects or non-finite inputs. |
| `compareClip` | `(position: number, dir?: Direction) => CompareClip` | Physical CSS `clip-path: inset(...)` strings `{ before, after }`; `before` stays anchored at the inline start edge. |
| `compareKeyboard` | `(key: string, { position, dir?, step?, bigStep? }) => number \| null` | Next clamped percent, or `null` for unrelated keys. `ArrowRight` adds in LTR and subtracts in RTL; `PageUp`/`PageDown` use `bigStep` (`20`); `Home`/`End` jump to `0`/`100`. Default `step` is `5`. |
| `compareAria` | `(position: number, { label?, locale? }) => CompareAria` | Slider ARIA attributes (`role: 'slider'`, `aria-orientation: 'horizontal'`, `aria-valuemin: 0`, `aria-valuemax: 100`, `aria-valuenow`, `aria-valuetext`). Arabic locales format `aria-valuetext` with Arabic-Indic digits unless `-u-nu-` overrides it. |

### `useImageCompare`

`useImageCompare({ position, dir?, step?, bigStep?, label?, locale?, container? })` takes a writable `position` ref and returns `{ handleStyle, clipStyles, handleProps }`. `dir` and `locale` default to the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'` and `'en'`.

- `handleStyle`: logical positioning style (`position: 'absolute'`, `insetBlock: '0'`, `insetInlineStart: '<p>%'`, `touchAction: 'none'`, `userSelect: 'none'`, `cursor: 'ew-resize'`).
- `clipStyles`: `{ before: { clipPath }, after: { clipPath } }` from `compareClip`.
- `handleProps`: `compareAria` attributes, `tabindex: 0`, pointer drag handlers using `setPointerCapture`, and keyboard handlers.

### `ImageCompare`

| Prop | Type | Default |
| --- | --- | --- |
| `modelValue` | `number` | Internal state from `50` when omitted |
| `dir` | `Direction` | Scope direction, then `'ltr'` |
| `step` | `number` | `5` |
| `label` | `string` | `'Image comparison'` (`'مقارنة الصور'` in Arabic) |

Slots: `before` (anchored at the inline start) and `after` (fills the remainder from the inline end). Emits `update:modelValue` (`v-model`). Import locally — `createRtl()` does not register it globally.

## Stepper {#stepper}

Import `progressInline`, `stepStates`, `stepKeyboard`, `stepperAria`, `stepProgressLabel`, `useStepper`, and `StepperNav` from `vue-rtl-kit`. The five helpers live in `src/stepper.ts`, import nothing but types from the rest of the package, and touch no DOM; the composable and the component work during SSR. See the [stepper guide](/guide/stepper) for examples.

### Progress and step helpers

| Export | Signature | Description |
| --- | --- | --- |
| `progressInline` | `(value: number, options?: ProgressInlineOptions) => ProgressInlineResult` | Compute an inline progress fill: the fill grows from the inline start, so `transformOrigin` is `'right'` in RTL and `'left'` in LTR. |
| `stepStates` | `(steps: readonly StepInput[], options: StepStatesOptions) => StepState[]` | Resolve the status and reachability of every step, in the given order. |
| `stepKeyboard` | `(key: string, options: StepKeyboardOptions) => string \| null` | Resolve the step a key press moves to, skipping unreachable steps. |
| `stepperAria` | `(state: StepState, options: StepperAriaOptions) => StepperAriaAttrs` | Build `aria-current`, `aria-disabled`, and `aria-label` for one step control. |
| `stepProgressLabel` | `(index: number, total: number, locale?: string) => string` | Label a step by its position, with Arabic plural wording and locale digits. |

`ProgressInlineOptions` is `{ min?: number; max?: number; dir?: Direction }` with defaults `0`, `100`, and `'ltr'`. `ProgressInlineResult` is `{ ratio: number; percent: number; scaleX: number; transformOrigin: 'left' | 'right' }`; `scaleX` equals `ratio`. `NaN` and any non-number give a ratio of `0`, non-finite bounds fall back to the defaults, a `min` above `max` is swapped, the value is clamped into the range, and equal bounds give `0`.

`StepInput` is `string | { id: string; optional?: boolean }`, `StepStatus` is `'done' | 'current' | 'upcoming' | 'error' | 'skipped'`, and `StepState` is `{ id: string; index: number; status: StepStatus; reachable: boolean }`. `StepStatesOptions` takes `current: string | null | undefined` plus optional `completed`, `errors`, and `optional` (`StepIdList`, an array or a `ReadonlySet`) and `linear?: boolean` (default `true`). Status precedence is `current` → `error` → `done` → `skipped` → `upcoming`, so a step that is both current and completed stays `'current'` and is not counted as done. In linear mode a step is reachable only up to the first required step that is not completed, that step included; with `linear: false` every step is reachable. An unknown `current` id matches no step.

`StepKeyboardOptions` is `{ states: readonly StepState[]; current: string | null | undefined; dir: Direction }`. `ArrowRight` moves forward in LTR and back in RTL, `ArrowLeft` does the opposite, `Home` and `End` go to the first and last reachable step, and any other key returns `null`.

`StepperAriaOptions` is `{ total: number; label?: string; locale?: string }` and `StepperAriaAttrs` is `{ 'aria-current': 'step' | undefined; 'aria-disabled': 'true' | undefined; 'aria-label': string | undefined }`. `stepProgressLabel` takes a zero-based index, clamps it into `1..total`, and returns `''` when `total` is `0`. English reads `Step 2 of 5`; Arabic agrees the noun with the total (`الخطوة ٢ من ٥ خطوات`, `الخطوة ١ من ٢ خطوتان`, `الخطوة ٣ من ١١ خطوة`) and writes Arabic-Indic digits unless the tag names another numbering system (`ar-EG-u-nu-latn` gives `الخطوة 2 من 5 خطوات`).

### `useStepper`

`UseStepperOptions` takes `steps` and `current` as `MaybeRefOrGetter`, plus optional `linear`, `dir`, `locale`, `completed`, `errors`, and `optional` (each `MaybeRefOrGetter`), and `onChange?: (id: string) => void`. A writable `current` ref is written on navigation; a getter plus `onChange` keeps the state elsewhere. Locale resolution is explicit `locale` → nearest `<RtlProvider>` or `createRtl()` locale → `'en'`; direction resolution is explicit `dir` → nearest scope direction → the resolved locale.

| `UseStepperReturn` member | Type | Description |
| --- | --- | --- |
| `states` | `ComputedRef<StepState[]>` | Resolved state of every step, in logical order. |
| `current` | `ComputedRef<string \| null>` | The active id: the given id, the first step when none is given, or the furthest reachable step when the given id is gone. |
| `dir`, `locale` | `ComputedRef<Direction>`, `ComputedRef<string>` | Resolved direction and locale. |
| `next`, `prev` | `() => boolean` | Request the next or previous reachable step. Each returns whether the request was accepted. |
| `goTo` | `(id: string) => boolean` | Request a step by id; refuses unknown and unreachable ids and returns whether it was accepted. |
| `canNext`, `canPrev` | `ComputedRef<boolean>` | Whether navigation in that direction has somewhere to go. Both are `false` with no steps. |
| `itemProps` | `(id: string) => StepperItemProps` | Attributes and handlers for one step control. |
| `listProps` | `StepperListProps` | `role: 'list'` and the `keydown` handler for the container. |
| `progress` | `ComputedRef<ProgressInlineResult>` | Direction-aware progress of the completed steps, over `0..steps.length`. |

`StepperItemProps` is `{ type: 'button'; 'data-step': string; 'data-status': StepStatus; 'aria-current': 'step' | undefined; 'aria-disabled': 'true' | undefined; tabindex: 0 | -1; onClick: () => void }`. It carries no accessible name: use your own text or `stepperAria`. `StepperListProps` is `{ role: 'list'; onKeydown: (event: StepperKeyEvent) => void }`, and `StepperKeyEvent` accepts a `KeyboardEvent` or a compatible object with `key` and `preventDefault()`. The handler ignores default-prevented events, IME composition, and Alt/Ctrl/Meta/Shift combinations. The composable touches no DOM API and sets no listener.

### `StepperNav`

| Prop | Type | Default |
| --- | --- | --- |
| `steps` | `readonly StepInput[]` | Required |
| `current` | `string \| null` | Uncontrolled: the component keeps its own selection |
| `linear` | `boolean` | `true` |
| `completed`, `errors`, `optional` | `readonly string[]` | `[]` |
| `locale` | `string` | Scope locale, then `'en'` |
| `dir` | `Direction` | Scope direction, then locale inference |
| `label` | `string` | `Steps` / `الخطوات` |

The component emits `update:current` with the new id, so `v-model:current` works; without `current` it manages its own selection. It renders a `role="list"` container of `role="listitem"` entries, a button per step, connectors styled with logical properties only, and a `role="progressbar"` track whose fill uses `progressInline`. The root element carries the resolved `dir` and `lang`. The current step is the only tab stop, an unreachable step carries `aria-disabled="true"` and refuses the click, and focus follows the new current step after it renders. Import it locally; it is not registered globally.

| Slot | Slot props | Replaces |
| --- | --- | --- |
| `#step` | `StepperStepSlotProps`: `{ state: StepState, dir: Direction }` | The content of a step button, which otherwise shows the localized step number. |
| `#content` | `StepperContentSlotProps`: `{ state: StepState \| null, dir: Direction }` | The panel rendered after the progress bar; `state` is `null` when the stepper has no steps. |

## Star ratings {#rating}

Import the helpers, `useRating`, and `RatingStars` from `vue-rtl-kit`. See the [star rating guide](/guide/rating) for component and custom-markup examples.

### Rating helpers

| Helper | Call | Result |
| --- | --- | --- |
| `ratingFromPointer` | `ratingFromPointer(clientX, { left, width, right? }, { max = 5, step = 1, dir = 'ltr' } = {})` | Rating from the row's bounding rectangle, measured from the left in LTR or the right in RTL. Rounds up to the containing step. The exact start, invalid geometry, or `NaN` gives `0`. |
| `ratingKeyboard` | `ratingKeyboard(key, { value, max = 5, step = 1, dir = 'ltr', min = 0 })` | Next value or `null` for an unhandled key or out-of-range digit. Up increases and Down decreases. Right increases in LTR, Left in RTL; the opposite arrow decreases. Home/End select `min`/`max`. Latin, Arabic-Indic and Persian digits select a value directly. |
| `starFill` | `starFill(index, value)` | `0 \| 0.5 \| 1` for a zero-based star. For example, `starFill(3, 3.5)` returns `0.5`. |
| `starFillStyle` | `starFillStyle(index, value, dir = 'ltr')` | `{ clipPath: string }` using CSS `inset()` to reveal the filled portion from the logical start. |
| `formatRatingText` | `formatRatingText(value, max, locale = 'en')` | Localized value text such as `3.5 of 5` or `٣٫٥ من ٥ نجوم`. The Arabic noun form agrees with `max`. Arabic defaults to Arabic-Indic digits; use `ar-u-nu-latn` for Latin digits. |
| `ratingAria` | `ratingAria({ value, max = 5, label?, readonly = false, locale = 'en' })` | `role` (`slider` or `img` when read-only), `aria-label`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext`, and `aria-readonly`. |

`step` is a positive number capped at `max`. Use `1` for whole stars or `0.5` for half stars. Pass the pointer's `clientX` and the **entire row's** `getBoundingClientRect()`, not the individual star's bounds.

### `useRating`

Pass `value: Ref<number>` (writable). On a changed selection, the composable updates the ref and calls the optional `onChange(value: number)` callback. The optional `max` (default `5`), `step` (`1`), `readonly` (`false`), `dir` (`'ltr'` or `'rtl'`), and `label` (string) each accept a plain value, ref, or getter.

Both the composable and component inherit direction and locale from the nearest `RtlProvider` or `createRtl()` scope, falling back to `'ltr'` and `'en'`. An explicit `dir` overrides direction only, not locale.

| Returned member | Usage |
| --- | --- |
| `hover` | `Ref<number \| null>` holding the pointer rating or `null` when not hovering. |
| `preview` | `ComputedRef<number>` showing the hovered rating, otherwise the committed value. |
| `rootProps` | Computed props for `v-bind="rootProps"` on the row: `dir`, `tabindex`, role, ARIA attributes, and event handlers. |
| `starProps(index)` | Bind to the filled layer of a zero-based star for `aria-hidden`, `data-fill`, and `style`. |

### `RatingStars`

Local import only. Bind a numeric `v-model` (`modelValue` and `update:modelValue`). Optional props are `max`, `step`, `readonly`, `dir`, and `label`, with the same defaults as `useRating`. The `#star="{ index, fill }"` slot replaces the star content. `index` starts at `0` and `fill` is the result of `starFill`. The `inline-flex` row uses `dir` to position stars without reversing the list.

## Typeahead {#typeahead}

Arabic-aware prefix typeahead for listboxes, menus, and trees. `createTypeahead` is Vue-free and SSR-safe; `useTypeahead` is its Vue composable wrapper. Both fold the typed buffer and every label with `foldSearchText`, so bare letters match vocalised labels and alef, ta marbuta, alef maqsura, and digit variants. See the [typeahead guide](/guide/typeahead) for examples.

| Export | Signature | Description |
| --- | --- | --- |
| `createTypeahead` | `(root: HTMLElement \| null \| undefined, options?: TypeaheadOptions) => TypeaheadController` | Attach prefix typeahead listeners and a `MutationObserver` to `root`. Returns `{ destroy, refresh, reset }`. |
| `useTypeahead` | `(containerRef: MaybeRefOrGetter<HTMLElement \| null \| undefined>, options?: MaybeRefOrGetter<TypeaheadOptions \| undefined>) => TypeaheadController` | Vue composable wrapper that follows ref mount/unmount and reactive options; returns no-ops during SSR. |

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

Items default to `[data-typeahead]`, falling back to `[role="option"], [role="menuitem"], [role="treeitem"], [role="tab"]` when no `[data-typeahead]` items exist. The label defaults to `aria-label`, then `textContent`. Search starts after the currently focused item and wraps by default; repeating one character cycles through the items that start with it. The buffer resets after `timeout` milliseconds (default `500`). `skipDisabled` (default `true`) skips `disabled`, `aria-disabled="true"`, `hidden`, `aria-hidden="true"`, `display: none`, and `visibility: hidden` items. Printable keys move focus and call `preventDefault()` only when a match moves it; spaces with an empty buffer, already-cancelled (`defaultPrevented`) keys, `Ctrl`/`Alt`/`Meta` combos, IME composition (`isComposing`, `keyCode === 229`), and keys typed inside nested inputs, textareas, selects, or contenteditable elements are ignored. A match sets `tabindex="0"` on the item and `-1` on the rest, and dispatches a bubbling `typeahead-match` `CustomEvent<TypeaheadMatchDetail>`.

## Combobox (autocomplete) {#combobox}

Arabic-aware autocomplete for an `<input>` with a listbox popup. The four helpers in `src/combobox.ts` are Vue-free, DOM-free and SSR-safe; `useCombobox` binds them to reactive state, and `ComboBox` is the ready-made component. Filtering folds both sides with `foldSearchText`, the fuzzy mode reuses `fuzzyMatch`, and the announcement reuses `formatCount`, so `احمد` finds `أَحْمَد`, `فاطمه` finds `فَاطِمَة`, `123` finds `١٢٣`, and the result count is announced with the Arabic dual and plural forms. See the [combobox guide](/guide/combobox) for examples.

| Export | Signature | Description |
| --- | --- | --- |
| `comboboxFilter` | `<T>(items: readonly T[] \| null \| undefined, query: string \| null \| undefined, options?: ComboboxFilterOptions<T>) => ComboboxOption<T>[]` | Folded filtering in source order; an empty or marks-only query lists everything up to `limit`. |
| `comboboxKeyboard` | `(key: string, state: ComboboxKeyboardState) => ComboboxKeyboardResult` | Pure keyboard state machine; never intercepts ArrowLeft/ArrowRight. |
| `comboboxAria` | `(options: ComboboxAriaOptions) => ComboboxAria` | ARIA 1.2 `inputProps`, `listboxProps` and `optionProps(index, selected, disabled)`. |
| `comboboxAnnounce` | `(count: number, locale?: string) => string` | Live-region result-count text; `'No results'` / `'لا توجد نتائج'` for zero; `''` for negative or non-finite counts. |
| `useCombobox` | `<T>(options: UseComboboxOptions<T>) => UseComboboxReturn<T>` | Reactive combobox state and bindings; SSR-safe, cleans up on scope dispose. |
| `ComboBox` | `<ComboBox v-model="value" :items="items" />` | Locally imported component with an `#option` slot and a polite live region. |
| `ToggleSwitch` | `<ToggleSwitch v-model="darkMode" dir="rtl" label="الوضع الليلي" />` | Locally imported [RTL toggle switch](#switch) with `role="switch"`, a thumb that slides toward the inline end, drag and keyboard support, and an `update:modelValue` event. |
| `SwipeRow` | `<SwipeRow v-model="state" dir="rtl" :max-reveal="100" />` | Locally imported [RTL swipe row](#swipe-row) with `default`, `start`, and `end` slots, logical insets, and mirrored pointer/keyboard handling. |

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

`comboboxFilter` skips `null`/`undefined` items, reads labels from `getLabel` or from the item itself (a string, or a string `label`, `name` or `text` property), and never throws. `'contains'` matches a folded substring (`matchesSearch`), `'prefix'` a folded prefix, and `'fuzzy'` ranks with `fuzzyMatch` (default threshold `0.6`, minimum folded query length `2`) before restoring source order; a `limit` below `1` returns `[]`.

`comboboxKeyboard` takes a `KeyboardEvent.key` (pass `'Alt+ArrowDown'` for the Alt combination) and returns the state to apply. ArrowDown opens or moves down with wrap-around, ArrowUp likewise upward, both skipping `disabled` indexes; with `autoSelect`, opening activates the first (down) or last (up) enabled option. Alt+ArrowDown opens without moving. Home/End jump to the first/last enabled option only while open. Enter sets `commit` and `close` only while open with an active, enabled option. Escape closes first keeping `active`, then clears `active` on the next press; with nothing open and nothing active it is not handled. ArrowLeft and ArrowRight are never intercepted in any direction — they move the caret. `composing: true` handles nothing, and unhandled keys return the input state unchanged so the caller can decide whether to `preventDefault()`.

`comboboxAria` wires `${id}-listbox` and `${id}-option-${index}` ids: the input gets `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"` and `aria-activedescendant` only while open with an active option; the listbox gets `role="listbox"` and `aria-multiselectable="true"` when `multiple`; options get `role="option"`, `aria-selected` and `aria-disabled="true"` when disabled. A `label` becomes `aria-label` on the input and the listbox.

`comboboxAnnounce` writes `نتيجة واحدة` (1), `نتيجتان` (2), `{n} نتائج` (3–10) and `{n} نتيجة` (11+) for Arabic locales with Arabic-Indic digits (unless the tag names another numbering system) and a Unicode isolate, and `1 result` / `{n} results` elsewhere. `useCombobox` returns `filtered`, `open`, `active`, `inputProps`, `listboxProps`, `optionProps(index)` and `announcement`; a writable `query` ref is updated on input, the active option scrolls into view client-side, the highlight follows the same item when items change while open (cleared if it is gone), blur, Tab and an outside press close the popup, ids are numbered per app, and `dir`/`locale` default to the nearest `<RtlProvider>` / `createRtl()` scope. `ComboBox` takes `items`, `modelValue`, `label`, `mode`, `dir`, `placeholder` and `locale`, emits `update:modelValue` and `select`, writes the chosen label back into the input, and exposes `#option="{ item, index, label, active, selected }"`; its popup uses logical properties and renders option content as text, never `v-html`.

## Virtual lists {#virtual-list}

Render only the visible items of a long list, in both directions. The four helpers in `src/virtuallist.ts` are Vue-free, DOM-free and SSR-safe; `useVirtualList` binds them to a scroll container, and `VirtualList` is the ready-made component. Every offset is measured from the inline start with `getScrollInline` and written with `scrollToInline`, so a negative RTL `scrollLeft` never reaches the maths, and items are placed with logical insets. See the [virtual list guide](/guide/virtual-list) for examples.

| Export | Signature | Description |
| --- | --- | --- |
| `virtualRange` | `(options: VirtualRangeOptions) => VirtualRange` | The window of items to render for an offset from the start edge, with the space before and after it and the total size. `count: 0` gives the empty range. |
| `virtualItemStyle` | `(index: number, sizes: VirtualItemSize, options?: VirtualItemStyleOptions) => VirtualItemStyle` | Absolute placement of one item with logical insets only. |
| `scrollOffsetFor` | `(index: number, sizes: VirtualItemSize, options?: VirtualScrollOffsetOptions) => number` | The offset from the start edge that brings an item into view, ready for `scrollToInline`. |
| `virtualKeyboard` | `(key: string, options: VirtualKeyboardOptions) => number \| null` | The index a key moves to: ArrowRight is next in LTR and previous in RTL. `null` for a key the list does not handle. |
| `useVirtualList` | `(options: UseVirtualListOptions) => UseVirtualListReturn` | Reactive window, item styles, scrolling and keyboard for your own markup; SSR-safe, disconnects its `ResizeObserver` on scope dispose. |
| `VirtualList` | `<VirtualList :count="1000" :item-size="40" axis="inline" />` | Locally imported component with a default slot, a roving tab stop and a `scrollToIndex` template ref. |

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

`virtualRange` keeps `offset` inside `0..total - viewport`, always includes the item at the offset (also with a `viewport` of `0`, as on the server), and adds `overscan` items on each side. `total` is the sum of the sizes plus a `gap` between items, with none after the last; `before` is the start of the first rendered item and `after` the space after the last one. A fixed `itemSize` that is not a positive number gives the empty range, as does a `count` of `0`. Array entries that are missing, negative or not numbers count as `0`.

`virtualItemStyle` returns `insetInlineStart` and `inlineSize` from the sizes along the inline axis, or `insetBlockStart` and `blockSize` along the block axis, and fills the other axis with `0px` and `100%`. The values are the same in both directions; the browser resolves them. `direction` is set only when `dir` is given.

`scrollOffsetFor` clamps the index to the list when `count` is known (an array of sizes knows its own length) and the result to `0..total - viewport`. `'nearest'` returns `offset` when the item is already fully in view, and the start of an item that is larger than the viewport.

`virtualKeyboard` handles ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Home, End, PageUp and PageDown and stops at the ends. With `axis: 'inline'` it ignores ArrowUp and ArrowDown, with `axis: 'block'` ArrowLeft and ArrowRight. An `index` outside the list moves to the nearest end; with nothing active (`-1`), every move lands on item `0`.

| `UseVirtualListReturn` member | Type | Description |
| --- | --- | --- |
| `items` | `ComputedRef<VirtualListItem[]>` | The rendered items in index order. The active item is always included. |
| `totalSize` | `ComputedRef<number>` | The size of the whole list, for the spacer inside the container. |
| `range` | `ComputedRef<VirtualRange>` | The window itself. |
| `dir` | `ComputedRef<Direction>` | The `dir` option, else the nearest `<RtlProvider>` or `createRtl()` direction, else `'ltr'`. |
| `offset` | `Readonly<Ref<number>>` | Distance scrolled from the start edge, never negative. |
| `activeIndex` | `Ref<number>` | The item the keyboard moves from. Default `0`. |
| `onScroll` | `() => void` | Bind to the container's `scroll` event. |
| `scrollToIndex` | `(index: number, options?: VirtualScrollToIndexOptions) => void` | Scroll an item into view. Before the container exists, the offset is stored and applied on mount. |
| `onKeydown` | `(event: KeyboardEvent) => void` | Bind to the container's `keydown`. Ignores keys with Alt, Control or Meta and keys typed into form fields; moves focus to the new item's `[data-index]` element when focus was on an item. |
| `onFocusin` | `(event: FocusEvent) => void` | Bind to the container's `focusin`, so a focused `[data-index]` element becomes the active item. |

The composable measures `clientWidth` or `clientHeight` and the logical offset when the container mounts, on every `onScroll`, and from a `ResizeObserver`. When `dir` changes it scrolls back to the same logical offset, which browsers otherwise lose.

`VirtualList` takes `count`, `itemSize`, `axis` (`'block'`), `dir`, `overscan` (`3`), `gap` (`0`), `viewportSize` (`0`, for the first render and the server) and `label`. It renders `div.rtl-virtual-list` (`role="list"`, `dir`, `overflow: auto`), a `div.rtl-virtual-list-spacer` (`role="none"`) as long as the list, and one `div.rtl-virtual-list-item` per rendered item with `role="listitem"`, `aria-setsize`, `aria-posinset`, `data-index`, `data-active` on the active one and a roving `tabindex`. The default slot receives `{ index, active, offset, size }`; without it the item shows its index. A template ref exposes `scrollToIndex`.

## Keyboard shortcuts {#keyboard-shortcuts}

Bind a physical key chord across keyboard layouts and show a platform-specific, bidi-isolated hint. See the [shortcuts guide](/guide/shortcuts) for examples, supported keys, and matching rules.

| Export | Signature | Description |
| --- | --- | --- |
| `parseShortcut` | `(input: string) => ParsedShortcut` | Parse a single case-insensitive chord. Letters normalize to lowercase, `Control` to `Ctrl`, and named keys to DOM names (for example, `Esc` becomes `Escape`). Throws `SyntaxError` on malformed input. |
| `matchShortcut` | `(event: KeyboardEvent, shortcut: Shortcut) => boolean` | Match the shortcut, resolving `Mod` to Command on Apple platforms and Ctrl otherwise. Ignores IME composition. Letter and top-row digit codes take precedence over the character. |
| `formatShortcut` | `(shortcut: Shortcut, options?: FormatShortcutOptions) => string` | Format a display label. Defaults to English and the detected platform (Windows without a browser). The locale determines the direction unless `dir` is set explicitly. Arabic locales use Arabic key terms; RTL mirrors horizontal arrow labels only. |
| `useShortcut` | `(shortcut: MaybeRefOrGetter<Shortcut>, handler: (event: KeyboardEvent) => void, options?: UseShortcutOptions) => void` | Listen for a matching `keydown` after mount. Follows changes to the shortcut, target, and enabled state and cleans up its listener on unmount. |
| `ShortcutHint` | `<ShortcutHint shortcut="mod+k" />` | Locally imported Vue component. Displays the shortcut as isolated `<kbd>` keys and supplies a readable `aria-label`; does not add a listener. |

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

`useShortcut` listens on `window` when `target` is omitted. An explicitly null target, or a target ref/getter resolving to null or undefined, means no listener until a target is available. `enabled` and `ignoreInputs` default to `true`. With `ignoreInputs: true`, key presses in `input`, `textarea`, `select`, and editable content are ignored. With `preventDefault: true` (default `false`), the composable calls `event.preventDefault()` on a match before calling the handler.

| `ShortcutHint` prop | Type | Default |
| --- | --- | --- |
| `shortcut` | `Shortcut` | Required |
| `locale` | `string` | Nearest RTL kit scope locale, or `'en'` |
| `platform` | `ShortcutPlatform` | `'windows'` until mount, then the detected browser platform |
| `dir` | `Direction` | Nearest RTL kit scope direction, or `'ltr'`. Controls arrow labels only; the element always isolates the chord left to right. |

## Icon mirroring {#rtl-icon}

Decide which icons flip in RTL from their names. `shouldMirrorIcon`, `iconMirrorStyle`, `iconMirrorClass`, and `registerMirrorRule` are Vue-free and DOM-free, and importing them registers nothing. See the [RtlIcon guide](/guide/rtlicon) for the built-in name table and examples.

| Export | Signature | Description |
| --- | --- | --- |
| `shouldMirrorIcon` | `(name: string \| null \| undefined, options?: ShouldMirrorIconOptions) => boolean` | `true` when the icon is mirrored in `options.dir` (default `'rtl'`). Names match word by word across kebab, snake, and camel case, set prefixes, and size suffixes. An unknown or empty name gives `false`, or throws `UnknownIconError` with `strict: true`. |
| `registerMirrorRule` | `(pattern: string \| RegExp, mirror: boolean) => () => void` | Add a rule for later calls and return the function that removes it. Registered rules are checked before the built-in table, newest first. Throws `TypeError` for an empty pattern or a non-boolean `mirror`. |
| `iconMirrorStyle` | `(name: string \| null \| undefined, dir?: Direction \| ShouldMirrorIconOptions) => IconMirrorStyle` | `{ transform: 'scaleX(-1)' }` when the icon is mirrored, otherwise `{}`. |
| `iconMirrorClass` | `(name: string \| null \| undefined, dir?: Direction \| ShouldMirrorIconOptions) => IconMirrorClass` | `'rtl-flip'` when the icon is mirrored, otherwise `''`. The class needs `vue-rtl-kit/styles.css` and follows the element's own CSS direction. |
| `UnknownIconError` | `class UnknownIconError extends Error { readonly icon: string }` | Thrown in strict mode. `icon` is the name as passed, or `''` for a missing name. |
| `useIconMirror` | `(name: MaybeRefOrGetter<string \| null \| undefined>, options?: UseIconMirrorOptions) => UseIconMirrorReturn` | Follow a reactive name and the direction around it. |
| `RtlIcon` | `<RtlIcon name="arrow-left">…</RtlIcon>` | Wrap the default slot in a span that carries the flip. |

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

The decision is taken in this order: `mirror` (`true` treats the icon as directional and `false` as neutral, and the direction still applies, so `true` does not flip in LTR), then `rules` (a later entry wins), then registered rules, then the built-in table, where a never-mirrored word wins over a mirrored one. A string pattern matches when all of its words are in the name, in any order, and `*` adds no condition. A `RegExp` is tested against the lower-cased kebab name, so `ArrowLeft24` is tested as `arrow-left-24`. Only whole words match: `copyright`, `bright`, and `upright-text` are not mirrored.

The rule registry is local to the module and is not reactive. On a server it is shared by every request, so register rules at startup and pass `rules` for a decision that belongs to one call.

`useIconMirror` resolves the direction from `options.dir` when it has a value, then the nearest `<RtlProvider>`, then the `createRtl()` store, then `'ltr'`. Bind `style` or `class`, not both: two mirrors cancel out. `transform` has no effect on a plain inline box, so an element other than `<svg>` or `<img>` needs `display: inline-block` or `inline-flex`.

| `RtlIcon` prop | Type | Default |
| --- | --- | --- |
| `name` | `string` | None; an icon without a name is not mirrored |
| `dir` | `Direction` | Nearest RTL kit scope direction, or `'ltr'` |
| `mirror` | `boolean` | None; `true` mirrors in RTL whatever the name is, `false` never mirrors |

`RtlIcon` renders `<span aria-hidden="true" style="display:inline-flex;">` around its default slot and adds `transform:scaleX(-1)` when the icon is mirrored. Other attributes fall through to the span. It does not use `v-html`. `createRtl()` does not register it globally, and the Nuxt module does not auto-import it.

## Injection keys

| Export | Signature | Description |
| --- | --- | --- |
| `rtlInstanceKey` | `InjectionKey<RtlInstance>` | Provide/inject key for the root store. |
| `directionScopeKey` | `InjectionKey<DirectionContext>` | Provide/inject key for the nearest scope. |

## Bidirectional text

| Export | Signature | Description |
| --- | --- | --- |
| `classifyChar` | `(char: string) => 'L' \| 'R' \| 'EN' \| 'AN' \| 'N'` | Classify one character using the library's simplified bidi classes. |
| `detectDirection` | `(text: string, fallback?: Direction) => Direction` | Detect first-strong direction; fallback defaults to `'ltr'`. |
| `hasRtlCharacters` | `(text: string) => boolean` | Test for a strong RTL character. |
| `isMixedDirection` | `(text: string) => boolean` | Test for both strong LTR and RTL characters. |
| `stripBidiControls` | `(text: string) => string` | Remove Unicode bidi control characters. |
| `splitBidiRuns` | `(text: string, baseDir?: Direction) => BidiRun[]` | Split text and mark runs requiring isolation. |
| `isolate` | `(text: string, dir?: DirectionOrAuto) => string` | Wrap a whole string in one isolate; default is `'auto'`. |
| `isolateRuns` | `(text: string, baseDir?: Direction) => string` | Isolate only runs that would be reordered. |
| `LRI` | `'\u2066'` | Left-to-right isolate. |
| `RLI` | `'\u2067'` | Right-to-left isolate. |
| `FSI` | `'\u2068'` | First-strong isolate. |
| `PDI` | `'\u2069'` | Pop directional isolate. |
| `LRM` | `'\u200e'` | Left-to-right mark. |
| `RLM` | `'\u200f'` | Right-to-left mark. |

```ts
import { isolate, isolateRuns, splitBidiRuns } from 'vue-rtl-kit'

isolate('feature/rtl')
isolateRuns('الإصدار v1.2.3 متاح الآن', 'rtl')
splitBidiRuns('آخر تحديث 12-05-2024', 'rtl')
```

## Logical styles

| Export | Signature | Description |
| --- | --- | --- |
| `logicalProperty` | `(property: string, options?: LogicalStyleOptions) => string` | Convert one physical property name while preserving casing. |
| `toLogicalStyle` | `<T extends StyleObject>(style: T, options?: LogicalStyleOptions) => StyleObject` | Convert a physical style object to logical properties. |
| `toPhysicalStyle` | `<T extends StyleObject>(style: T, dir: Direction) => StyleObject` | Resolve logical properties for a direction. |
| `logicalArrow` | `(key: string, dir: Direction) => LogicalArrow \| null` | Map an arrow, `Home`, or `End` key to a direction-aware WAI-ARIA navigation step. |

```ts
import { logicalArrow, logicalProperty, toLogicalStyle, toPhysicalStyle } from 'vue-rtl-kit'

logicalProperty('marginLeft') // marginInlineStart
toLogicalStyle({ textAlign: 'left' }) // { textAlign: 'start' }
toPhysicalStyle({ marginInlineStart: '8px' }, 'rtl')
logicalArrow('ArrowRight', 'rtl') // 'previous'
```

## Logical placement {#logical-placement}

Use these helpers for tooltips, menus, and popovers in horizontal writing modes. The two converters are pure and do not import Vue.

| Export | Signature | Description |
| --- | --- | --- |
| `resolvePlacement` | `(placement: LogicalPlacement \| PhysicalPlacement, dir: Direction) => PhysicalPlacement` | Map `inline-start`/`inline-end` to physical sides; interpret shared `top`/`bottom` suffixes as logical. |
| `toLogicalPlacement` | `(physical: PhysicalPlacement, dir: Direction) => LogicalPlacement` | Convert a physical placement to the logical placement that resolves back to it for the same direction. |

`inline-start` is left in LTR and right in RTL; `inline-end` is the opposite. On these sides, `-start`/`-end` align vertically and do not swap. Explicit `left`/`right` placements pass through unchanged. For `top` and `bottom`, the side does not change, but RTL swaps `-start` and `-end`; even though the names are shared between the two types, `resolvePlacement` treats their suffixes as logical. Invalid placement strings throw a `TypeError` in development and fall back to `'bottom'` in production.

```ts
import { resolvePlacement, toLogicalPlacement } from 'vue-rtl-kit'

resolvePlacement('inline-end-start', 'rtl') // 'left-start'
resolvePlacement('right-start', 'rtl') // 'right-start'
resolvePlacement('bottom-start', 'rtl') // 'bottom-end'
toLogicalPlacement('left-start', 'rtl') // 'inline-end-start'
toLogicalPlacement('bottom-end', 'rtl') // 'bottom-start'
```

`useLogicalPlacement(placement, target?)` accepts a value, ref, or getter. Pass the anchor's template ref as `target` to use its computed CSS `direction`. The composable reacts to `dir`, `class`, and `style` changes on the target or its ancestors. It does not watch stylesheets: adding, editing, or toggling a stylesheet rule without changing those attributes does not trigger a placement update. For a live CSS override, toggle a class on the target or an ancestor instead. Without a mounted target, including on the server, it uses the direction from `useDirection()` (the nearest provider, then the app store or detached fallback).

**Floating UI:** Pass a logical `top`/`bottom` suffix (such as `'bottom-start'`) directly when the floating element has the intended direction: Floating UI interprets the suffix using that element's direction. To pass an already resolved `top`/`bottom` suffix, set `direction: ltr` on the positioning wrapper and set the intended direction on an inner content element to avoid a second flip. See the [Floating UI example](https://github.com/MarwanMaher0/vue-rtl-kit#floating-ui-example).

```ts
type Placement<Side extends string> = Side | `${Side}-${'start' | 'end'}`
type LogicalPlacement = Placement<'top' | 'bottom' | 'inline-start' | 'inline-end'>
type PhysicalPlacement = Placement<'top' | 'bottom' | 'left' | 'right'>
```

## Inline scroll
Pure, Vue-free helpers that normalise horizontal `scrollLeft` into a single `0..max` scale from inline-start to inline-end in both LTR and RTL. Direction comes from `getComputedStyle(el).direction`, so `dir` islands, `v-rtl`, and `<RtlProvider>` work automatically. Horizontal writing modes (`writing-mode: horizontal-tb`) only. No overflow returns `0` and `{ atStart: true, atEnd: true }`; `null`, SSR, `NaN`, and `Infinity` return `0` or no-op and never throw.

| Export | Signature | Description |
| --- | --- | --- |
| `getScrollInline` | `(el: Element \| null \| undefined) => number` | Distance scrolled from inline-start in px, clamped to `0..max`. |
| `getScrollInlineMax` | `(el: Element \| null \| undefined) => number` | Maximum scrollable inline distance: `max(0, scrollWidth - clientWidth)`. |
| `scrollToInline` | `(el: Element \| null \| undefined, offset: number, options?: ScrollInlineOptions) => void` | Clamp `offset` and call `el.scrollTo` with physical `left`. |
| `scrollByInline` | `(el: Element \| null \| undefined, delta: number, options?: ScrollInlineOptions) => void` | Scroll by signed inline `delta` (positive moves toward inline-end). |
| `scrollInlineEdges` | `(el: Element \| null \| undefined, tolerance?: number) => ScrollInlineEdges` | Report `{ atStart, atEnd }` within `tolerance` px (default `1`). |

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

## Locale helpers

| Export | Signature | Description |
| --- | --- | --- |
| `directionOfLocale` | `(locale: string \| undefined \| null, fallback?: Direction) => Direction` | Infer direction from a BCP-47 language tag; use fallback only for empty or invalid tags. |
| `normaliseLocales` | `(locales: string[] \| LocaleMap \| undefined) => LocaleMap` | Normalize a locale list or map to an explicit map. |
| `resolveDirection` | `(locale: string, locales: LocaleMap, fallback?: Direction) => Direction` | Resolve an exact-tag map override, then a language override, then built-in inference. |
| `oppositeDirection` | `(dir: Direction) => Direction` | Return the opposite direction. |
| `RTL_LANGUAGES` | `ReadonlySet<string>` | Language subtags whose default direction is right-to-left. |

Built-in inference gives an explicit script in the language portion precedence over the language's default direction. Only scripts before the first singleton (a one-character subtag such as `u` or `x`) count. Extensions such as `-u-` and private-use subtags after `-x-` do not supply scripts. Explicit locale-map overrides take precedence over this inference, including explicit scripts.

| Locale input | Built-in direction | Rule |
| --- | --- | --- |
| `az-Arab`, `ha-Arab`, `ku-Arab` | `rtl` | An explicit RTL script wins. |
| `ar-Latn`, `ku-Latn` | `ltr` | An explicit non-RTL script wins. |
| `ar-u-nu-latn`, `he-x-abcd` | `rtl` | Extension and private-use subtags do not override the language's default. |
| `ha`, `ku` | `ltr` | Hausa and Kurdish default to Latin script. |
| `pnb`, `mzn`, `lrc`, `glk`, `bal`, `sdh` | `rtl` | These languages have RTL defaults. |
| `fr`, `qaa` | `ltr` | Well-formed non-RTL or unrecognized languages return `ltr`, even with an `rtl` fallback. |
| `''`, `null`, `undefined`, `en--US` | `fallback` | Empty or invalid tags use the fallback, which defaults to `ltr`. |

Unpinned stores infer direction even for locales absent from their map. An unpinned `RtlProvider` with `locale="fr"` likewise resolves to `ltr` inside an RTL parent unless a map override applies. Locale changes do not change a pinned direction. See [createRtl](/guide/create-rtl#locale-direction-rules) for store behavior.

```ts
import { directionOfLocale, oppositeDirection, resolveDirection } from 'vue-rtl-kit'

directionOfLocale('az-Arab') // rtl
directionOfLocale('ku-Latn') // ltr
oppositeDirection('rtl') // ltr
resolveDirection('ar-EG', { ar: 'rtl' }) // rtl
```

## Arabic text cleanup {#text-fix}

Use these helpers on text intended for display or storage, not as a [folded search key](#search-helpers). Cleanup preserves tashkeel and digit shapes and does not fold `أ` or `إ` to `ا`. No network is used; the API is SSR-safe.

| Export | Signature or binding | Result |
| --- | --- | --- |
| `findTextIssues` | `(text, options?: TextFixOptions) => TextIssue[]` | Proposed edits in source order, without modifying the text. Non-string input (including `null`) gives `[]`. |
| `fixArabicText` | `(text, options?: TextFixOptions) => string` | Apply the proposed edits and return the corrected text; non-string input gives `''`. |
| `useArabicTextFix` | `(text: Ref<string>, options?: MaybeRefOrGetter<TextFixOptions \| undefined>) => UseArabicTextFixReturn` | Preview the edits with computed `issues`, `fixed` and `hasIssues`; `apply(): void` writes the correction to the ref. |
| `vArabicClean` | `v-arabic-clean="options"` or `v-arabic-clean.input="options"` | Clean on blur (default) or on input. Import the directive in `<script setup>`; it is not registered globally. The optional binding is `TextFixOptions`. |

`TextIssue` is `{ code: TextIssueCode; start: number; end: number; found: string; suggested: string }`. Its non-overlapping `[start, end)` offsets index the **original** UTF-16 string; `text.slice(start, end) === found`. An empty `suggested` means deletion.

`TextFixOptions` accepts an optional `locale` string (default `'ar'`) and seven optional booleans, all defaulting to `true`:

| Flag | `TextIssueCode` | Rule |
| --- | --- | --- |
| `letters` | `letter-variant` | Map `ک` to `ك`, `ی` to `ي`, and both `ہ` and `ۀ` (U+06C0) to `ه`, except when the BCP 47 primary language is `fa` or `ur`. |
| `lookalikes` | `lookalike` | Latin `I`/`l` and Cyrillic `І`/`Ӏ` map to `ا`; Latin `o` and Cyrillic `о` map to `ه`. Check each whole Latin/Cyrillic run: between Arabic letters every character must map; at either edge of an Arabic word only a single mapped letter qualifies. Never replace part of a run such as `hello`. |
| `presentationForms` | `presentation-form` | Apply NFKC only to decomposable Arabic presentation forms in U+FB50–FDFF and U+FE70–FEFC. |
| `tatweel` | `tatweel` | Keep one tatweel (U+0640) between Arabic letters, ignoring intervening combining marks. Collapse repetitions there and remove tatweels elsewhere, including next to whitespace. |
| `spaces` | `extra-space` | Convert any run of ASCII spaces (U+0020) and/or NBSPs (U+00A0), including a single NBSP, to one ASCII space. No trimming. `spaces: false` preserves the run as written. |
| `bidiControls` | `bidi-control` | Remove bidi control characters. |
| `zeroWidth` | `zero-width` | Remove U+200B–200D, U+2060 and U+FEFF, preserving U+200C for `fa` and emoji-sequence ZWJs. |

See the [text cleanup guide](/guide/text-fix) for examples of inspecting a range, previewing corrections and cleaning a field automatically.

## Arabic harakat {#harakat}

Strip, inspect and canonically normalize Arabic diacritics without altering base letters, bidi controls, joiners, tatweel (unless requested) or Quranic annotation marks (unless requested). Pure, Vue-free, DOM-free and SSR-safe.

| Export | Signature | Description |
| --- | --- | --- |
| `hasHarakat` | `(text: string) => boolean` | Return `true` when `text` contains at least one core haraka (`U+064B–U+0652`) or dagger alef (`U+0670`). |
| `stripHarakat` | `(text: string, options?: StripHarakatOptions) => string` | Remove fatha, damma, kasra, sukun, shadda, tanwin and dagger alef (unless `daggerAlef: false`), plus Quranic annotation marks when `quranic: true` and tatweel when `tatweel: true`, preserving any character in `keep`. |
| `inspectHarakat` | `(text: string) => HarakatInspection` | Return `{ letters, marked, coverage, words, issues }` with UTF-16 code unit offsets into `text`. |
| `normalizeHarakat` | `(text: string, options?: NormalizeHarakatOptions) => string` | Reorder combining marks to `'shadda-first'` (default) or `'vowel-first'`, drop duplicate vowels when `dedupe: true` and drop orphan/non-letter marks when `dropOrphans: true`, never changing base letters. |
| `useHarakat` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseHarakatOptions \| undefined>) => UseHarakatReturn` | Reactive computed `stripped`, `normalized`, `coverage` and `issues` refs; SSR-safe. |

`HarakatWordInfo` is `{ text, start, end, marked, missingShadda }` where `start` and `end` are UTF-16 code unit offsets (`text === input.slice(start, end)`), `marked` is the count of marked Arabic letters in the word, and `missingShadda` is `true` for vowelled words with an assimilated definite article before a sun letter lacking shadda. `HarakatIssue` is `{ code: HarakatIssueCode, start, end }` with `HarakatIssueCode = 'orphan-mark' | 'double-vowel' | 'order' | 'mark-on-non-letter'`. See the [Arabic harakat guide](/guide/harakat).

## Arabic punctuation {#punctuation}

| Export | Signature | Description |
| --- | --- | --- |
| `localizePunctuation` | `(text: string \| null \| undefined, options?: PunctuationOptions) => string` | Apply the edits once. Idempotent, Vue-free; non-text gives `''`. |
| `findPunctuationIssues` | `(text: string \| null \| undefined, options?: PunctuationOptions) => PunctuationIssue[]` | The same edits, sorted and non-overlapping; non-text gives `[]`. |
| `useArabicPunctuation` | `(text: Ref<string \| null \| undefined>, options?: MaybeRefOrGetter<PunctuationOptions \| undefined>) => UseArabicPunctuationReturn` | SSR-safe computed `fixed`, `issues` and `hasIssues`; `apply(): void` writes the preview to the source ref. |

`PunctuationOptions`: `to` defaults to `'arabic'` (`'latin'` reverses it). The preceding strong letter selects Arabic sentence punctuation; Arabic-Indic digits select percent and numeric separators. `quotes` defaults to `'keep'`; `'guillemets'`, `'curly'` and `'straight'` convert balanced pairs. `ellipsis` defaults to `false`; `spacing` defaults to `true` for `،؛؟`. Links, email, backtick code spans and Latin runs are preserved.

A `PunctuationIssue` is `{ code, index, length, found, suggestion }`. `PunctuationIssueCode` is `'comma' | 'semicolon' | 'question' | 'quote' | 'ellipsis' | 'percent' | 'decimal' | 'spacing'` (`decimal` includes thousands separators). `index` and `length` are original UTF-16 offsets and lengths. Zero length inserts; an empty suggestion deletes. See the [punctuation guide](/guide/punctuation).

## Text diffs {#text-diff}

Readable plain-text diffs for CMS revisions, translation review and contract redlines. `diffText` runs a linear-space Myers diff over grapheme-safe tokens: word mode compares words, whitespace runs and punctuation runs as separate tokens, char mode compares extended grapheme clusters, and neither splits a base letter from its tashkeel or an emoji ZWJ sequence. The ignore options fold comparison keys only; a token that folds away completely (a lone tatweel or tashkeel mark) never produces a change. `equal` and `insert` segments keep the original `after` text and `delete` segments the original `before` text. No DOM, no network; SSR-safe. See [Reviewing edits to Arabic text](/guide/text-diff) for the full guide.

| Export | Signature | Description |
| --- | --- | --- |
| `diffText` | `(before: string \| null \| undefined, after: string \| null \| undefined, options?: TextDiffOptions) => DiffSegment[]` | Ordered `equal` / `insert` / `delete` segments with adjacent same-type segments merged. Identical inputs give one `equal` segment; two empty inputs give `[]`; non-string input is treated as `''`. Never throws. |
| `diffStats` | `(segments: readonly DiffSegment[] \| null \| undefined) => DiffStats` | `{ inserted, deleted, unchanged }` word counts over the emitted segment text. A word is a whitespace-delimited run with at least one Unicode letter or number; punctuation, symbols and emoji alone do not count. |
| `useTextDiff` | `(before: MaybeRefOrGetter<string>, after: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<TextDiffOptions \| undefined>) => UseTextDiffReturn` | Read-only computed `segments` and `stats` following both texts and the options; SSR-safe. |
| `TextDiff` | `<TextDiff :before="before" :after="after" />` | Locally imported component rendering `<ins>` and `<del>` inside a `dir="auto"` container; every segment, including equal text in a `<span>`, is isolated with `unicode-bidi: isolate`. The visual diff is `aria-hidden`; a visually hidden alternative reads the revised text plus the inserted and deleted words in Arabic and English. Props: `as` (default `'span'`), `granularity`, and the four ignore flags. |

`TextDiffOptions`:

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `granularity` | `'word' \| 'char'` | `'word'` | Compare words, whitespace runs and punctuation runs, or extended grapheme clusters. |
| `ignoreTashkeel` | `boolean` | `false` | Added or removed tashkeel (U+064B–U+065F, U+0670, U+06D6–U+06ED) counts as equal. |
| `ignoreTatweel` | `boolean` | `false` | Added or removed tatweel (U+0640) counts as equal. |
| `normalizeDigits` | `boolean` | `false` | Arabic-Indic (`٠`–`٩`) and Persian (`۰`–`۹`) digits compare as their ASCII equivalents. |
| `normalizeAlef` | `boolean` | `false` | `آ`, `أ`, `إ` and `ٱ` compare as plain `ا`. |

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

## Search helpers {#search-helpers}

Pure, Vue-free helpers for client-side search across Arabic, Persian, Hebrew, and mixed-script text. Stored strings with hamza variants, harakat, tatweel, Hebrew points, presentation ligatures, or local digits match queries typed with bare letters and ASCII digits. None of the functions ever throws, and **no stemming, root extraction, or fuzzy matching** is performed. See [Text helpers](/guide/text-helpers#search-helpers) for full mapping rules.

| Export | Signature | Description |
| --- | --- | --- |
| `foldSearchText` | `(text: string \| null \| undefined, options?: SearchOptions) => string` | Return the normalised search key (`NFKC`, strip harakat, tatweel, Hebrew points, and bidi controls, fold orthography variants and digits, lowercase Latin, collapse whitespace runs to `' '`). |
| `matchesSearch` | `(text: string \| null \| undefined, query: string \| null \| undefined, options?: SearchOptions) => boolean` | Return `true` when folded `text` contains folded `query`. An empty or marks-only `query` returns `true`; `null` or `undefined` `text` returns `false`. |
| `findSearchMatches` | `(text: string \| null \| undefined, query: string \| null \| undefined, options?: SearchOptions) => SearchMatch[]` | Sorted, non-overlapping UTF-16 `{ start, end }` ranges in the original `text`, with `end` extended over trailing combining marks so `<mark>` never splits a letter from its harakat or niqqud. |

```ts
import { findSearchMatches, foldSearchText, matchesSearch } from 'vue-rtl-kit'

foldSearchText('أَحْمَد عـبـدالله ١٢٣') // 'احمد عبدالله 123'
matchesSearch('فاطمة مصطفى', 'فاطمه مصطفي') // true
matchesSearch('فاطمة', 'فاطمه', { taMarbuta: false }) // false
findSearchMatches('مرحبا مُحَمَّدٌ!', 'محمد') // [{ start: 6, end: 15 }]
```

## Hashtags and mentions {#tags}

Pure, Vue-free helpers for the hashtags and mentions of Arabic and mixed-script social text, plus an SSR-safe composable. A tag keeps its Arabic letters, tashkeel, underscores and ZWNJ, ends before the Arabic comma and full stop, never starts inside a word, an email or a URL, and renders with its sign at its start in either paragraph direction. See [Hashtags and mentions](/guide/tags) for the full guide.

| Export | Signature | Description |
| --- | --- | --- |
| `findTags` | `(text: string \| null \| undefined, options?: TagOptions \| null) => TagMatch[]` | Every hashtag (`#`) and mention (`@`) in order, as `{ start, end, kind, value, raw }` with UTF-16 offsets, `start` at the sign and `end` before what follows. A tag is letters, combining marks, digits (`0`–`9`, `٠`–`٩`, `۰`–`۹`), underscores and ZWNJ; it starts with a letter, digit or underscore, is not all digits, does not follow a letter, digit, underscore, slash, `#` or `@`, ends before whitespace, emoji, ASCII punctuation and `،` `؛` `؟` `۔`, and is skipped whole above `maxLength` code points. A mention may also contain dots and hyphens, only between two tag characters. Ranges in `ignore` skip the tags they overlap. Never throws, and runs in linear time. |
| `normalizeTag` | `(value: string \| null \| undefined) => string` | The key a tag is counted under: the sign and every ZWNJ dropped, then `foldSearchText` (lowercase Latin, no tashkeel or tatweel, folded alef, yeh and ta marbuta, ASCII digits). `#Vue`, `#vue` and `@VUE` share the key `'vue'`; `#فاطمة` and `#فاطمه` share one too. `''` for empty or non-string input. |
| `countTags` | `(text: string \| null \| undefined, options?: TagOptions \| null) => Map<string, number>` | How many tags share each key, in order of first appearance, following `kinds` and `maxLength`. An empty `Map` for no tags. |
| `tagSegments` | `(text: string \| null \| undefined, options?: TagSegmentsOptions \| null) => TagSegment[]` | The text split into `{ type: 'text', text }` and `{ type: 'tag', text, kind, key, dir }` segments. Each tag is wrapped in `isolate(raw, 'auto')` (`FSI` ... `PDI`) so its sign stays at its start in an LTR or RTL paragraph; `isolate: false` returns the raw tag. Plain text only, never HTML. |
| `useTags` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<TagSegmentsOptions \| null \| undefined>) => UseTagsReturn` | Read-only computed `tags` (`findTags`), `segments` (`tagSegments`) and `keys` (`countTags`) for a post or a composer. Both arguments accept a value, ref or getter. No DOM access, so it is SSR-safe. |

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

## Search result snippets {#snippet}

Pure, Vue-free helpers that cut a short excerpt around the matches of a search query and mark the hits, plus an SSR-safe composable and a component. Matches come from [`findSearchMatches`](#search-helpers), so harakat, tatweel, alef and hamza forms, `ى`/`ي`, `ة`/`ه`, digit shapes and letter case are ignored. The module imports only the search and [bidi helpers](#bidirectional-text) and uses no `Intl`, so the server and the browser cut at the same offsets. See [Search result snippets](/guide/snippet) for the guide.

| Export | Signature | Description |
| --- | --- | --- |
| `buildSnippet` | `(text: string \| null \| undefined, query: string \| readonly string[] \| null \| undefined, options?: SnippetOptions) => SnippetResult` | Excerpt around the first `maxMatches` matches as `{ text, match }` segments, with `truncatedStart`, `truncatedEnd`, `matchCount` (every match in the text) and `dir` (`detectDirection` of the whole text). Bidi controls in `text` are removed first. With no match, an empty query or a query longer than the text, it returns the leading excerpt. Never throws. |
| `segmentsToHtml` | `(segments: readonly SnippetSegment[] \| null \| undefined, options?: SegmentsToHtmlOptions) => string` | HTML string with matches in `<mark>` (or `tag`, with an optional `className`). Escapes `&`, `<`, `>`, `"` and `'` in every segment and in the class; a `tag` that is not a plain element name, or whose content is not escaped text (`script`, `style`, ...), falls back to `mark`. |
| `useSnippet` | `(text: MaybeRefOrGetter<string \| null \| undefined>, query: MaybeRefOrGetter<string \| readonly string[] \| null \| undefined>, options?: MaybeRefOrGetter<SnippetOptions \| undefined>) => ComputedRef<SnippetResult>` | Read-only computed snippet following the text, the query and the options; SSR-safe. |
| `HighlightText` | `<HighlightText :text="body" :query="query" />` | Locally imported component rendering plain segments as text nodes and matches as `<mark>` inside a root element with the `dir` of the text. No `v-html`. Props: `text`, `query` (string or array), `as` (default `'span'`), `radius`, `maxMatches`, `ellipsis`, `wordBoundary`, `search` and `markClass`. |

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

### Snippet behavior

| Case | Result |
| --- | --- |
| Radius | Characters of context on each side of a match, counted in clusters: a letter with its combining marks, tatweel, ZWNJ or ZWJ; an emoji with its modifiers and a whole ZWJ sequence; a flag; CRLF. `0` keeps the matched word alone, `Infinity` the whole text. |
| Word boundaries | With `wordBoundary` each cut moves outwards to the nearest whitespace. A word that continues for more than 32 characters past the window is cut between two clusters instead. Whitespace at the edges of a window is dropped. |
| Highlights | Widened to whole clusters, so `<mark>` never splits a letter from its marks, tatweel or joiner, or an emoji sequence. Overlapping matches of several queries become one highlight; matches that only touch stay separate. |
| Several matches | The first `maxMatches` matches in text order each get a window. Windows that meet are merged, so matches closer than the radius share one window and no text repeats; the others are joined by one ellipsis with a space on each side. The excerpt stops before the first match that is not shown. |
| Ellipsis | Written only where text was left out: at a cut start, a cut end and between windows. Each is its own segment between two direction marks, RLM (`U+200F`) when `dir` is `'rtl'` and LRM (`U+200E`) otherwise, so it stays on the side of the cut and never joins the runs around it. `ellipsis: ''` writes none. |
| No match | The start of the text, `2 × radius` characters long, with `matchCount: 0`. Empty or non-string `text` gives no segments and `dir: 'ltr'`. |
| Invalid options | A negative or non-number `radius` falls back to `60`, a `maxMatches` below `1` to `3`, a non-string `ellipsis` to `'…'`; fractions are floored. |

## Locale-aware sorting {#locale-aware-sorting}

Pure helpers for comparing or sorting display text with a bounded cache of `Intl.Collator` instances. They preserve the locale's letter ordering instead of applying [search folding](#search-helpers). Import the standalone helpers explicitly in Nuxt.

| Export | Signature | Description |
| --- | --- | --- |
| `compareText` | `(a: string, b: string, options?: CompareOptions) => number` | Negative if `a` comes before `b`, zero if they compare equally, and positive otherwise. Only the sign is guaranteed, not exact values such as `-1` or `1`. |
| `sortByLocale` | `<T>(items: readonly T[], options?: CompareOptions & { key?: (item: T) => string }) => T[]` | Return a new array without modifying the input. Equal keys keep their input order. A string item is its own key; for objects pass a `key` callback. |

### CompareOptions

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `locale` | `string \| string[]` | `'en'` for standalone calls | A BCP-47 tag or an ordered list of preferred tags. The methods on `useFormat().value` default to the current scope locale; pass either form to override it for one call. |
| `numeric` | `boolean` | `true` | Compare digit runs by value, treating Western (`0`–`9`), Arabic-Indic (`٠`–`٩`), and Persian (`۰`–`۹`) digits with the same value as equal. Set `false` to use text ordering rather than numeric ordering. |
| `ignoreDiacritics` | `boolean` | `true` | Strip only Arabic tashkeel (`U+064B`–`U+0652`, `U+0670`) and tatweel (`U+0640`) before comparing. Set `false` to skip stripping. Plain alef, hamza forms, madda, Latin accents, and case all follow the locale's rules in either mode. |
| `caseFirst` | `'upper' \| 'lower' \| 'false'` | `'false'` | Give uppercase or lowercase priority when letters otherwise compare equally. `'false'` sets no case priority but still compares case. |
| `direction` | `'asc' \| 'desc'` | `'asc'` | Ascending or descending comparison. Actual empty strings (`''`) always come first. `null` or `undefined` keys throw `TypeError` in development and always come last in production, even when descending. |

```ts
import { compareText, sortByLocale } from 'vue-rtl-kit'

compareText('مُحَمَّد', 'مـحمد', { locale: 'ar' }) // 0
compareText('احمد', 'أحمد', { locale: 'ar' }) !== 0 // true
compareText('طلب 2', 'طلب ۲', { locale: 'ar' }) // 0
sortByLocale(['طلب ٢', '', 'طلب ١٠'], { locale: ['ar-EG', 'ar', 'en'], direction: 'desc' })
// ['', 'طلب ١٠', 'طلب ٢']
```

See [Text helpers](/guide/text-helpers#locale-aware-sorting) for examples with object keys and [useFormat](/guide/use-format#locale-aware-sorting) for reactive sorting.

## Alphabet index {#alphabet-index}

Build a contact list or glossary with fixed Arabic and Latin sections. The three standalone functions are Vue-free. Import all four explicitly in Nuxt. See [Alphabet indexes](/guide/alphabet-index) for a complete Vue example.

| Export | Signature | Description |
| --- | --- | --- |
| `alphabetLetters` | `(order?: AlphabetOrder) => string[]` | Always returns all 28 Arabic letters (hijai by default, or eastern abjadi), then `A`–`Z`, then `#`, independent of the data. |
| `getInitial` | `(text: string, options?: InitialOptions) => string` | Returns the normalized section label. Empty or unsupported initials, including digits and symbols, go to `#`. |
| `groupByInitial` | `<T>(items: readonly T[], options?: AlphabetIndexOptions<T>) => AlphabetSection<T>[]` | Returns only nonempty sections without mutating the input. Inside each section, original labels are stably sorted using [locale-aware sorting](#locale-aware-sorting). Strings can be passed as-is; use `key` for object labels. |
| `useAlphabetIndex` | `<T>(items: MaybeRefOrGetter<readonly T[]>, options?: UseAlphabetIndexOptions<T>) => UseAlphabetIndexReturn<T>` | Accepts an array, ref, or getter and an options object (which can be reactive). Computed `sections` lists the nonempty sections; computed `letters` lists every jump label and marks each nonempty section as `enabled`. |

`getInitial` normalizes decomposed Unicode and compatibility forms and ignores tashkeel, tatweel, and leading whitespace. It maps `آ`, `أ`, `إ`, `ٱ`, `ٲ`, `ٳ`, `ٵ`, and `ء` to `ا`; `ؤ` to `و`; `ئ` and `ى` to `ي`; and `ة` to `ه`. It maps Latin initials to uppercase `A`–`Z` where possible (`É` becomes `E`). Western, Arabic-Indic, and Persian digits all go to `#` when initial.

`stripArticle` defaults to `false` to preserve names and the written form. Set it to `true` to ignore a single leading `ال` or `ٱل` followed by an Arabic letter, whether sun or moon. This changes only the section assignment, not the label or collation key. It neither recognizes proper names nor infers roots. `order` changes the section sequence, while `locale` (default `'en'`) controls sorting within sections.

`scrollTo(letter)` does nothing unless you pass a `sectionElement` callback that returns the target element.

The callback runs only in the browser, when you call `scrollTo(letter)`. The target is scrolled into view using the native defaults (`block: 'start'`, `inline: 'nearest'`). There is no DOM access during setup or SSR.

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

## List markers {#list-markers}

Number the clauses of an Arabic document with abjad numerals or hijai letters. `toAbjad`, `fromAbjad`, `listMarker` and `counterStyleCss` are Vue-free and need neither the DOM nor the network. `vArabicList` is the Vue directive. Import all of them explicitly, including in Nuxt. See [Arabic list markers](/guide/list-markers) for a complete example and the browser behaviour of each mode.

| Export | Signature | Description |
| --- | --- | --- |
| `toAbjad` | `(value: number, options?: ToAbjadOptions) => string` | Writes an integer from 1 to 1999 with the standard abjad values, largest value first, so no letter repeats. Throws `RangeError` for anything else. |
| `fromAbjad` | `(text: string) => number \| null` | Reads a numeral written by `toAbjad`. Ignores whitespace, tashkeel, tatweel and the separators `.`, `,`, `،`, `٬` and `·`, and accepts the alef variants `أ`, `إ`, `آ`, `ٱ` and the ya `ى`. Returns `null` for empty text, other characters, repeated or out-of-order letters and values above 1999. |
| `listMarker` | `(value: number, style: ListMarkerStyle, suffix?: ListMarkerSuffix) => string` | The text of one marker followed by its punctuation, wrapped in a right-to-left isolate (`U+2067` … `U+2069`) so it displays correctly in RTL. |
| `counterStyleCss` | `(name: string, style: ListMarkerStyle, suffix?: ListMarkerSuffix) => string` | A CSS `@counter-style` rule for a plain `<ol>`. Throws `RangeError` for a name that is not a CSS identifier. |
| `ABJAD_MIN` | `1` | Smallest value an abjad numeral can write. |
| `ABJAD_MAX` | `1999` | Largest value an abjad numeral can write. |
| `vArabicList` | `ObjectDirective<HTMLElement, ArabicListDirectiveValue>` | `v-arabic-list` on an `<ol>`: keeps native markers through a `@counter-style` rule where the browser supports it and draws its own markers otherwise. Registered globally as `arabic-list` by `createRtl()`. |
| `arabicListDirective` | `typeof vArabicList` | Alias of `vArabicList`. |

The values are `ا` 1, `ب` 2, `ج` 3, `د` 4, `ه` 5, `و` 6, `ز` 7, `ح` 8, `ط` 9, `ي` 10, then `ك` 20, `ل` 30, `م` 40, `ن` 50, `س` 60, `ع` 70, `ف` 80, `ص` 90, then `ق` 100 up to `غ` 1000 in the order `ابجدهوزحطيكلمنسعفصقرشتثخذضظغ`.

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

| `style` | 1 | 28 | 29 | 111 | Outside its range |
| --- | --- | --- | --- | --- | --- |
| `'abjad'` | `ا` | `كح` | `كط` | `قيا` | Values below 1 or above 1999 use Arabic-Indic digits. |
| `'hijai'` | `ا` | `ي` | `اا` | `تو` | The letters of `alphabetLetters('hijai')`; after the 28th it continues with two letters (`اا`, `اب`), as spreadsheet columns do. Values below 1 use Arabic-Indic digits. |
| `'arabic-indic'` | `١` | `٢٨` | `٢٩` | `١١١` | Negative values keep a leading sign. |
| `'latin'` | `1` | `28` | `29` | `111` | Negative values keep a leading sign. |

`suffix` is the punctuation after the marker: `'-'` (default), `')'`, `'.'` or `'none'`. `listMarker` throws `RangeError` for a value that is not an integer and for a style or suffix outside these lists. The returned string is in logical order, number first and punctuation after it, inside the isolate. In an RTL list the number therefore sits at the right, next to the text, and its punctuation on the number's left; the isolate also stops a digit marker from joining digits at the start of the item, as in `2024 تقرير`. The marker text itself always reads right to left, also when the list is LTR and the browser puts the marker on the left. The isolate characters `U+2067` and `U+2069` are part of the string: compare markers with other `listMarker` results, or strip them before a plain comparison.

`counterStyleCss` builds the rule the browser needs to draw the same markers itself:

```ts
import { counterStyleCss } from 'vue-rtl-kit'

const style = document.createElement('style')
style.textContent = counterStyleCss('contract-clauses', 'abjad')
document.head.appendChild(style)
// <ol dir="rtl" style="list-style-type: contract-clauses">
```

- `'abjad'` uses `system: additive` with one symbol per value and `range: 1 1999`; other values use its `fallback: arabic-indic`.
- `'hijai'` uses `system: alphabetic` with the 28 letters of `alphabetLetters('hijai')`, which continues with two letters after the 28th.
- `'arabic-indic'` and `'latin'` extend the browser's `arabic-indic` and `decimal` presets; the Arabic-Indic rule prefixes the suffix with an right-to-left mark (`\00200F`) so the punctuation keeps its side whatever the item's text.

The suffix always ends with a space, as the browser's own styles do. The name must be a CSS identifier: letters, digits, `-` and `_`, not starting with a digit and not one of `none`, `inherit`, `initial`, `unset` or `revert`.

`vArabicList` accepts a style name, `{ style, suffix }` options, or nothing for abjad with a hyphen. It does nothing on elements other than `<ol>`. It honours the `start` attribute, and `reversed` with no `start` counts down from the number of items.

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

- **With `@counter-style`** (Chrome 91, Firefox 33, Safari 17) the directive adds one `<style data-vue-rtl-kit-list-markers>` per document, sets `list-style-type` to its rule name and keeps native markers. It sets `padding-inline-start: 2.5em` when the list has no inline-start padding, because native markers are drawn in that padding and a reset such as `ol { padding: 0 }` pushes them outside the list.
- **Without `@counter-style`** the directive sets `list-style-type: none`, writes the `listMarker` text to a `data-arabic-list-marker` attribute on each `<li>` and renders it with a `::before` rule in its stylesheet. The item's content is unchanged, so `textContent`, copy and paste, and find in page exclude the marker. The item gets a `2.5em` inline-start padding and a matching negative `text-indent`, so the marker hangs on the inline-start side, the right in RTL. Items added or reordered by Vue are marked again on update.
- **On unmount** the directive puts back the list's `list-style-type` and padding and each item's padding and indent, and removes the marker attributes. The stylesheet shared by the document's lists stays.
- **SSR** sets `list-style-type` only. Add `counterStyleCss('vue-rtl-kit-abjad', 'abjad')` to your global styles to render abjad markers in the server HTML; without the rule the list shows its default numbers until hydration runs the directive.

The rule names are `vue-rtl-kit-<style>` for the hyphen suffix and `vue-rtl-kit-<style>-paren`, `vue-rtl-kit-<style>-period` and `vue-rtl-kit-<style>-none` for the others. Reserve them for the directive.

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

## Kashida justification {#kashida}

The first three exports below are pure string helpers; they need neither Vue nor the DOM. Use the composable for a text-only, single-line heading whose available width changes. See the [kashida guide](/guide/kashida) for a Vue example and before-and-after Arabic headings.

| Export | Signature | Description |
| --- | --- | --- |
| `kashidaPoints` | `(word: string) => number[]` | UTF-16 insertion offsets in the word **stripped of tatweels**. True joins after `س`/`ش` come first, then `ص`/`ض`, then the rest; ties follow logical input order. |
| `stretchWord` | `(word: string, count: number) => string` | Replace old tatweels (`ـ`, U+0640) with `count` distributed over successive cycles through the priority list. With no eligible join, return the original word. |
| `justifyLine` | `(text: string, targetUnits: number, measure: (line: string) => number) => { text: string, added: number }` | Measure each whole candidate line; distribute at most three tatweels per word, in logical round-robin order, preserving whitespace. Stop **before** overflow. |
| `useKashidaJustify` | `(elRef, textRef, options?: KashidaJustifyOptions)` | Return a read-only string ref. Render the original during SSR; after mount, measure with a detached canvas and update the element’s `textContent` when its content width or source text changes. |

Only adjacent, joining letters of the supported standard Arabic alphabet qualify. A right-joining letter can end a join, not start it; lam-alef (including alef variants) and boundaries touching combining marks never qualify.

`justifyLine` counts `added` against the text with existing tatweels removed. With eligible joins but no need to fill, it returns that clean text and `0`. With no eligible joins, a throwing measurer, or a measurement that does not grow on insertion, it returns the exact original and `0`.

`KashidaJustifyOptions` has one optional field: `targetUnits?: number`, a pixel cap on the measured content-box width. Omit it to use the content width without a cap.

## Truncation {#truncate-text}

Pure, Vue-free truncation that counts and cuts by grapheme clusters with `Intl.Segmenter`, so a cut never separates a base letter from its tashkeel or niqqud, an emoji ZWJ sequence, or a flag. The ellipsis counts inside `maxLength`; trailing whitespace and tatweel (`U+0640`) are trimmed before it. See [Truncating text](/guide/truncate-text) for the full guide.

| Export | Signature | Description |
| --- | --- | --- |
| `truncateText` | `(text: string, maxLength: number, options?: TruncateOptions) => string` | Shorten `text` to at most `maxLength` grapheme clusters, ellipsis included. Text that fits is returned unchanged. `unit: 'word'` cuts at the last word boundary that fits with a grapheme fallback; `isolate: true` wraps every result — fitting text, truncated text, and the ellipsis-only result — in `FSI ... PDI`. An invalid `locale` tag falls back to the runtime default locale. Without `Intl.Segmenter` it falls back to code points (surrogate pairs stay intact), with word mode cutting at the last whitespace boundary that fits. `maxLength` below 1 or not an integer throws `TypeError` in development and returns the ellipsis in production (isolated when requested). |

```ts
import { truncateText } from 'vue-rtl-kit'

truncateText('مُحَمَّدٌ عَبْدُ اللَّهِ', 5) // 'مُحَمَّدٌ…'
truncateText('مرحبا بالعالم يا أصدقاء', 14, { unit: 'word' }) // 'مرحبا بالعالم…'
truncateText('الإصدار v1.2.3 متاح الآن', 12, { unit: 'word', isolate: true }) // '\u2068الإصدار\u2026\u2069'
truncateText('👨‍👩‍👧‍👦🇪🇬🎉🎉', 3) // '👨‍👩‍👧‍👦🇪🇬…'
```

## Reading time {#reading-time}

Script-aware word counting and reading-time estimation for Arabic, Persian, Urdu, Hebrew, and Latin content. The standalone helpers do not import Vue, touch no DOM, and use no network. See [Reading time](/guide/reading-time) for word-counting rules, speed sources, HTML stripping, and Vue examples.

| Export | Signature | Description |
| --- | --- | --- |
| `countWords` | `(text: string \| null \| undefined, options?: CountWordsOptions) => number` | Count Arabic, Persian, Urdu, Hebrew, and Latin words. Tashkeel, Hebrew niqqud, combining marks, tatweel (`ـ`), and Persian/Urdu ZWNJ (`U+200C`) do not split or add words; Arabic comma (`،`), semicolon (`؛`), question mark (`؟`), and Urdu full stop (`۔`) separate words; Western, Arabic-Indic (`٠–٩`), and Persian (`۰–۹`) numbers, URLs, and email addresses count as one word each; emoji are ignored. |
| `readingTime` | `(textOrHtml: string \| null \| undefined, options?: ReadingTimeOptions) => ReadingTimeResult` | Return `{ words, minutes, seconds, text }`. Weights each script at its default silent speed (`DEFAULT_WORDS_PER_MINUTE`: `arab: 180`, `hebr: 195`, `latn: 238` WPM) unless `wordsPerMinute` is set. With `html: true`, strips HTML tags, comments, `<script>`, `<style>`, `<code>`, and `<pre>` blocks safely without a DOM and decodes entities after tag stripping. |
| `formatReadingTime` | `(minutes: number, locale?: string) => string` | Format whole minutes in Arabic (all six CLDR categories via `pickForm`) or English (`'< 1 min read'`, `'1 min read'`, `'5 min read'`), respecting regional numbering systems such as `ar-EG`. |
| `DEFAULT_WORDS_PER_MINUTE` | `Readonly<Record<ReadingTimeScript, number>>` | Default silent reading speeds by script: `{ arab: 180, hebr: 195, latn: 238 }`. |
| `useReadingTime` | `(source: MaybeRefOrGetter<string>, options?: MaybeRefOrGetter<ReadingTimeOptions \| undefined>) => UseReadingTimeReturn` | Return read-only computed `{ result, words, minutes, seconds, text }`. Inherits the nearest `createRtl()` / `<RtlProvider>` locale and numbering system when `options.locale` is omitted. SSR-safe; not auto-imported in Nuxt. |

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

## Keywords {#keywords}

Tokenisation, stopword lists, light stemming and keyword extraction for Arabic (and mixed Arabic / Latin) content. The standalone helpers do not import Vue, touch no DOM, and use no network; they import only `foldSearchText` and `stripBidiControls`. This is a light stemmer and frequency ranker, not a morphological analyser. See [Keywords](/guide/keywords) for the tokenisation rules, the affix table, scoring, bigrams, and Vue examples.

| Export | Signature | Description |
| --- | --- | --- |
| `tokenizeArabic` | `(text: string \| null \| undefined, options?: TokenizeArabicOptions) => ArabicToken[]` | Return `{ text, folded, start, end }` word tokens whose `start` / `end` are UTF-16 offsets into the **original** input. Uses `Intl.Segmenter` word granularity with a script-run regex fallback; strips bidi controls and tatweel (`U+0640`) from `text` while keeping harakat; `folded` is `foldSearchText(text)`. The Arabic comma (`،`), semicolon (`؛`) and question mark (`؟`) separate words even without spaces. Drops digit-only tokens unless `keepNumbers`, Latin words unless `includeLatin`, and tokens shorter than `minLength` folded characters. Returns `[]` for empty or non-string input; never throws. |
| `lightStem` | `(word: string \| null \| undefined, options?: LightStemOptions) => string` | Light stem on the folded form: strips at most one prefix (`ال`, `وال`, `بال`, `كال`, `فال`, `لل`, `و`) and up to two suffixes (`ه`, `هم`, `هن`, `كم`, `نا`, `ي`, `ان`, `ين`, `ون`, `ات`, ta marbuta, `ية`) from one frozen code-point table, never leaving fewer than three letters. Latin words are returned lowercased; `level: 'none'` only folds. A heuristic, not a root extractor. |
| `stopwordsFor` | `(locale: string) => ReadonlySet<string>` | A frozen, immutable stopword set (`add` / `delete` / `clear` throw). `'ar'` and any `ar-*` tag yield at least 120 folded particles, pronouns, prepositions, conjunctions and question words; `'en'` a folded English list; any other locale an empty set. Sets are cached, so `stopwordsFor('ar-EG') === stopwordsFor('ar')`. |
| `extractKeywords` | `(text: string \| null \| undefined, options?: ExtractKeywordsOptions) => Keyword[]` | Ranked `{ term, stem, count, score, positions }` keywords. Removes stopwords, groups survivors by light stem (so `المعلم`, `المعلمون` and `المعلمين` share one entry) and reports the most frequent surface `term`. `score = count * (1 + 1 / (1 + firstTokenIndex))` rounded to four decimals; results sort by score descending, then first position, then a locale-aware term comparison. `ngrams: 2` extracts only bigrams of adjacent non-stopword tokens in the same sentence. Returns `[]` for empty or stopword-only input. |
| `useKeywords` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<ExtractKeywordsOptions \| undefined>) => UseKeywordsReturn` | Return read-only computed `{ tokens, keywords }` following the source and options (value, ref or getter). Holds only computed refs, so it is SSR-safe. Not auto-imported in Nuxt. |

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

## Fuzzy matching {#fuzzy}

Typo-tolerant matching for Arabic (and mixed Arabic / Latin) search boxes, name lookups and did-you-mean hints. The standalone helpers do not import Vue, touch no DOM, use no network, and import nothing from the rest of the library; the folding rules of `foldSearchText` are copied inside `src/fuzzy.ts`. This is character-level typo tolerance, not stemming, root extraction or phonetic matching. See [Fuzzy matching](/guide/fuzzy) for the cost table, the scoring formula and Vue examples.

| Export | Signature | Description |
| --- | --- | --- |
| `arabicDistance` | `(a: string \| null \| undefined, b: string \| null \| undefined, options?: ArabicDistanceOptions \| null) => number` | Weighted Damerau-Levenshtein distance over code points after `NFKC` and Latin case folding. A substitution inside a confusable group (alef forms `آ` `أ` `إ` `ا`, `ي` against `ى`, `ة` against `ه`) costs `0.2`; inserting, deleting or substituting a diacritic or tatweel costs `0`; an adjacent swap costs `1`; anything else costs `1`. `maxDistance` stops early and returns `Infinity` above the bound, and `costs` overrides any edit cost. Non-string input is read as an empty string; never throws. |
| `fuzzyScore` | `(query: string \| null \| undefined, text: string \| null \| undefined) => number` | Relevance in `0..1`. Folds both sides, takes the distance against the best candidate (the whole text or any single word), normalises it by the longer side, scales it by how much of the text the query covers, and adds a `0.15` prefix bonus and a `0.10` word-start bonus before clamping. Returns `0` for an empty query or text; never throws. |
| `fuzzyMatch` | `<T>(query: string \| null \| undefined, items: readonly T[] \| null \| undefined, options?: FuzzyMatchOptions<T> \| null) => FuzzyMatchResult<T>[]` | Rank items against a query: `[{ item, score, index, ranges }]` sorted by score descending and then original order, with highlight ranges in UTF-16 offsets of each item's original text. `getText` reads the searchable text (default: the item itself, then `text`, `name`, `label`), `threshold` defaults to `0.6`, `limit` to `10` and `minLength` to `2`. Queries over 64 characters are truncated, `null` items are skipped, and an empty or too-short query returns `[]`; never throws. |
| `suggestClosest` | `(word: string \| null \| undefined, dictionary: Iterable<string> \| null \| undefined, options?: SuggestClosestOptions \| null) => string \| null` | The closest dictionary entry within `maxDistance` (default `2`) after folding both sides, or `null`. Ties keep the first candidate in dictionary order; never throws. |
| `useFuzzyMatch` | `<T>(items: MaybeRefOrGetter<readonly T[] \| null \| undefined>, query: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<FuzzyMatchOptions<T> \| null \| undefined>) => ComputedRef<FuzzyMatchResult<T>[]>` | Return a read-only computed ranking following items, query and options (value, ref or getter). Holds only a computed ref, so it is SSR-safe. Not auto-imported in Nuxt. |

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

## Slugs {#slugify}

URL slugs that keep Arabic letters. `slugify` is pure and Vue-free: it applies NFKC, removes tashkeel (its Arabic presentation forms such as `U+FC5E` included), tatweel (`U+0640`), bidi controls and zero-width characters (ZWNJ and ZWJ separate words), folds `آ`, `أ`, `إ` and `ٱ` to `ا` and `ى` to `ي`, keeps `ة`, and turns whitespace, Arabic and Latin punctuation, emoji and other scripts into one separator. The result holds only the allowed letters and digits and the sanitised separator, and `slugify(slugify(x))` equals `slugify(x)`. See [Slugs for Arabic titles](/guide/slugify) for every rule and the `ascii` tables.

| Export | Signature | Description |
| --- | --- | --- |
| `slugify` | `(text: string, options?: SlugOptions) => string` | Build a slug from a title. `mode: 'unicode'` (default) keeps Arabic-script and Latin-script letters and digits; `mode: 'ascii'` writes Arabic-script letters (Persian and Urdu letters included) with the library's own documented tables, which follow no published romanization standard, drops Latin diacritics, and writes out the Latin letters that have no plain letter underneath (`ß` gives `ss`, `æ` gives `ae`, `ø` gives `o`, `þ` gives `th`). `maxLength` (default `80`, UTF-16 code units) cuts at a separator and never inside a surrogate pair. Returns `fallback` (default `''`) when the result is empty or `text` is not a string. Never throws. |
| `useSlug` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<SlugOptions \| undefined>) => UseSlugReturn` | `slug` follows `slugify(source, options)` until `setManual(value)`, then is `slugify(value, options)` and stops reading the source; `reset()` follows again; `isManual` reports which. Holds only refs, so it is SSR-safe. Not auto-imported in Nuxt. |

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

| Option | Default | Description |
| --- | --- | --- |
| `mode` | `'unicode'` | `'unicode'` or `'ascii'`. |
| `separator` | `'-'` | String placed between words. It is sanitised: only `-`, `.`, `_` and `~` are kept (the punctuation RFC 3986 lists as unreserved). A separator with none of them keeps the letters and digits that `slugify` returns unchanged with the same options, so `é` is kept in `mode: 'unicode'` and dropped in `mode: 'ascii'`. Everything else (a space, `%`, `/`, a line break, an emoji) is dropped, and when nothing is left the separator is `-`. An empty string joins the words directly. See [Separator and case](/guide/slugify#separator-and-case). |
| `maxLength` | `80` | Longest result in UTF-16 code units; `Infinity` removes the limit, and an invalid value falls back to `80`. |
| `lowercase` | `true` | Lowercase cased letters. |
| `digits` | `'latin'` | `'latin'` writes `0`–`9`; `'native'` keeps Arabic-Indic and Persian digits as typed. `mode: 'ascii'` always writes `0`–`9`. |
| `fallback` | `''` | Returned as given for an empty result or a `text` that is not a string. |

## Keyboard layout {#layout}

Detection and repair for text typed with the wrong keyboard layout: the reader meant `كتاب` while the operating system sat on the US layout, so the field received `;jhf`. `convertLayout` and `guessLayoutMistake` are pure and Vue-free, `useLayoutFix` wraps them in a reactive hint, and nothing here touches the network, a dictionary or the DOM. See [Wrong keyboard layout](/guide/layout) for the heuristics and the search-box example.

| Export | Signature | Description |
| --- | --- | --- |
| `convertLayout` | `(text: string, options?: ConvertLayoutOptions) => string` | Map every character between US QWERTY and the Arabic (101) layout, both layers included: `q` gives `ض`, `Q` gives the fatha `َ`, `b` gives the two characters `لا`, digits stay as they are, and a character the layouts do not share (a space, an emoji, an Arabic-Indic digit) passes through unchanged. Both directions are bijections, so converting back returns the original string — the US sequence `gh` is the one documented exception, as `لا` comes back as `b`. `options` may be omitted and then defaults to the primary mistake, `{ from: 'us', to: 'ar' }`. |
| `guessLayoutMistake` | `(text: string \| null \| undefined, options?: GuessLayoutMistakeOptions) => LayoutMistake` | Guess whether `text` was typed with the wrong layout and what it was meant to be. Returns `{ mistaken, from, to, converted, score }`; `converted` is the conversion when `mistaken` is `true` and the original text when it is `false`, so it can be applied unconditionally. A mistake needs `0.6` or more. A `text` that is not a string (`null`, `undefined`) is treated as an empty string and answered neutrally: `mistaken: false`, `converted: ''`, `score: 0`. |
| `useLayoutFix` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<GuessLayoutMistakeOptions \| undefined>) => UseLayoutFixReturn` | The reactive form of `guessLayoutMistake`: `mistaken` and `suggestion` computed refs plus `apply()` for a "did you mean …?" hint in a search box. Holds only computed refs, so it is SSR-safe and usable outside `setup()`. |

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

| Option | Applies to | Default | Description |
| --- | --- | --- | --- |
| `from` | `convertLayout` | `'us'` | Layout the text was typed with: `'us'` (US QWERTY) or `'ar'` (Arabic 101). Required inside an options object; with no `options` argument at all, `from` and `to` default to the primary mistake, `'us'` and `'ar'`. |
| `to` | `convertLayout` | `'ar'` | Layout the text was meant for: `'us'` or `'ar'`. Same default as `from`. |
| `minLength` | `guessLayoutMistake`, `useLayoutFix` | `3` | Fewest letters before the text is examined at all; below it the answer is always `mistaken: false` with `score: 0`. |
| `words` | `guessLayoutMistake`, `useLayoutFix` | `[]` | Application vocabulary — product names, categories, a search index. Matched as whole words, case-insensitively, against the converted text and against the text as typed; a phrase contributes each of its words. |

## Romanizing names {#romanize}

Latin spellings of Arabic names for the passport name, the bank transfer and the shipping label. `romanizeArabic` is pure and Vue-free, `useRomanize` wraps it in a computed ref, and nothing here touches the network or the DOM. The only word list is a fixed override list of nineteen common names in the simple scheme, documented in the guide. Both schemes first fold presentation forms (`ﷲ`, `ﻻ`, shaped letters) to base letters, write Arabic-Indic and Persian digits as `0`–`9`, and pass Latin text, punctuation and digits through. See [Romanizing Arabic names](/guide/romanize) for every rule and the passport-name form.

| Export | Signature | Description |
| --- | --- | --- |
| `romanizeArabic` | `(text: string, options?: RomanizeOptions) => string` | Write Arabic text in Latin letters. `scheme: 'icao'` follows the ICAO Doc 9303 Part 3 Appendix B transliteration used in the machine-readable zone of passports: upper-case `A`–`Z` only, one code per letter (`ح` `XH`, `ش` `XSH`, `ع` `E`, `ى` `XAY`), `ة` as `XAH` at the end of a name part and `XTA` elsewhere, shadda doubling, the article `AL` with no sun-letter assimilation, and no vowels. `scheme: 'simple'` (default) writes this library's readable mixed-case spelling (`Abd al-Aziz`, `Marwan`, `Salwa`), uses written short vowels, guesses unwritten ones with a documented syllable rule (`زياد` Ziyad, `هويدا` Huwayda, `دعاء` Du'a', `الشمس` al-Shams), and writes the nineteen words of a fixed override list (`محمد` Muhammad, `حياة` Hayat, `بن` bin) in their usual spelling when they carry no tashkeel. A `text` that is not a string returns `''`. Never throws. |
| `useRomanize` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<RomanizeOptions \| undefined>) => ComputedRef<string>` | The reactive form of `romanizeArabic`: follows the text and the scheme, gives `''` for `null` and `undefined`, holds only a computed ref, and is SSR-safe and usable outside `setup()`. |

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

| Option | Default | Description |
| --- | --- | --- |
| `scheme` | `'simple'` | `'icao'` for the ICAO Doc 9303 passport transliteration, `'simple'` for the readable mixed-case spelling. Any other value is treated as `'simple'`. |

## Initials {#initials}

Initials for an avatar or a short label, from Arabic, Latin and mixed names. `getInitials` is pure and Vue-free: it normalises the name first — tashkeel, tatweel and bidi marks removed — drops the definite article from every word — the Arabic `ال` and the Latin `al-`, `ad-` and `el-` with or without the hyphen, where `el-Sayed` behaves exactly like `al-Rahman` while `Elena` and `Elias` are names — upper-cases each chosen Latin letter as it is picked (`john smith` gives `JS`), skips the particles `bin` / `ibn` / `bint`, folds `عبد` with the next word, `أبو` with the next word, and a name with `ad-Din` into one unit, then takes at most `max` letters from the first and the last remaining unit. `initialsColor` hashes the same normalised name to a stable colour, and `useInitials` follows a name field with computed refs. Nothing here touches the network or the DOM. See [Initials for avatars and short labels](/guide/initials) for every rule and the worked examples.

| Export | Signature | Description |
| --- | --- | --- |
| `getInitials` | `(name: string, options?: InitialsOptions) => InitialsResult` | `{ text, letters, dir }`: the chosen letters, the same letters joined for rendering, and the direction to render them in — `'rtl'` when the first chosen letter is an Arabic-script letter, `'ltr'` otherwise (`محمد Ali` is `rtl`, `Ali محمد` is `ltr`). Never throws: a `name` that is not a string, or one with no letters in it, gives `{ text: '', letters: [], dir: 'ltr' }`. |
| `initialsColor` | `(name: string) => number` and `<T>(name: string, palette: readonly T[]) => T` | The FNV-1a hash of the name exactly as `getInitials` normalises it: an index from `0` to `INITIALS_COLOR_BUCKETS - 1` with no palette, `palette[hash % palette.length]` with one (an empty palette falls back to the index). The same normalised name always gives the same colour, so the server render and the client render agree. |
| `INITIALS_SKIP_WORDS` | `ReadonlySet<string>` | The default skipped particles — `bin`, `ibn`, `bint`, `بن`, `ابن`, `بنت`. Read it, spread it into a larger set, or replace it through `options.skipWords`. |
| `INITIALS_COLOR_BUCKETS` | `8` | How many colour buckets `initialsColor` answers an index into. |
| `useInitials` | `(name: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseInitialsOptions<never> \| undefined>) => UseInitialsReturn<never>` | Read-only `initials`, `dir` and `color` computed refs following a name field and its options. Holds only computed refs — no watchers, no lifecycle hooks, no DOM access — so it is SSR-safe and usable outside `setup()`. |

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

| Option | Default | Description |
| --- | --- | --- |
| `max` | `2` | Most letters returned: `1` is the first unit, `2` the first and the last unit, `3` and above also fill the middle units. A non-finite number or one below `1` falls back to `2`; a fraction is rounded down. |
| `separator` | `'\u200C'` between Arabic letters, `''` otherwise | Placed between the letters: `'\u2009'` a thin space, `' '` a space, `''` the letters joined directly. |
| `skipWords` | `INITIALS_SKIP_WORDS` | The words skipped instead of the default set. Matched whole-word after normalisation and lower-cased. |
| `palette` (`useInitials` only) | — | The colours `color` answers from: `color.value` is `palette[hash % palette.length]`, or the bucket index when the palette is missing or empty. |

## Arabic full names {#personname}

Split an Arabic, Latin or mixed full name into given name, father, grandfather and family name, rebuild it in the order a screen needs, and sort a list by family name. `src/personname.ts` is pure and Vue-free with no runtime import; it never throws. See [Arabic full names](/guide/personname) for every rule and the regional styles.

| Export | Signature | Description |
| --- | --- | --- |
| `parseArabicName` | `(full: string, options?: ParseArabicNameOptions) => ParsedArabicName` | `{ given, middle, family, particles, kunya, confidence, parts }`. `عبد` / `Abd` / `Abdul` / `Abdel` plus the next word and a name plus `الدين` / `ad-Din` stay one name; `بن`, `ابن`, `بنت`, `bin`, `ibn`, `bint` link the next name as nasab; `أبو`, `أم`, `Abu`, `Umm` start a kunya, which is the family name when it ends the name; `ال`, `آل`, `al`, `el`, `Ait` written apart glue to the next word. Text in brackets, tatweel, bidi controls and ZWNJ at word edges are dropped; a hyphen joins a double family name. A lone word is the given name only; empty or non-string input gives `confidence: 0`. |
| `formatArabicName` | `(parsed: ParsedArabicName, options?: FormatArabicNameOptions) => string` | Rebuild in `'given-family'` (default), `'family-given'` (with `،` or `,`) or `'full'` order; `short` keeps given and family, `initials` abbreviates given and middle names. Each part is wrapped in FSI … PDI only when Arabic and Latin parts are mixed. |
| `nameSortKey` | `(parsed: ParsedArabicName, options?: NameSortKeyOptions) => string` | A key that sorts with `<` by family name, then given name, then middle names. Case, harakat, tatweel, alef and hamza forms, `ى`, Persian `ی` and `ک`, ta marbuta, spaces, a leading `بن` and the article are folded away, so variant spellings get equal keys. Arabic family names come first for `ar*` locales (default `'ar'`), last otherwise. |
| `useArabicName` | `(full: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseArabicNameOptions \| undefined>) => UseArabicNameReturn` | Computed `parsed`, `formatted` and `sortKey` for a name field. Holds only computed refs, so it is SSR-safe and usable outside `setup()`. |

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

| Option | Default | Description |
| --- | --- | --- |
| `style` | `'auto'` | `'gulf'` adds the `بو` / `Bu` kunya; `'maghreb'` makes `بن`, `ben`, `ould`, `ولد` before the last word part of the family name; `'levant'` and `'egypt'` raise confidence for three and four plain parts. `'auto'` treats the Latin `Ben` and `Ould` the Maghreb way. |
| `order` | `'given-family'` | `'given-family'`, `'family-given'` or `'full'` (every part as written, kunya included). |
| `short` | `false` | Only the given and the family name. |
| `initials` | `false` | Given and middle names as initials (`م.`, `A.`); the kunya is dropped. |
| `locale` | `'ar'` | For `nameSortKey`: which script sorts first and the Latin lower-casing rules. A malformed tag falls back to `'ar'`. |

## Durations {#format-duration}

Pure, Vue-free duration formatting over `Intl.DurationFormat`, so plural forms, the conjunction and the digits come from CLDR instead of a hand-joined string: Arabic writes the dual without a number (`ساعتان`), uses one plural for 3 to 10 (`3 ساعات`) and the singular from 11 up (`11 ساعة`). See [Formatting durations](/guide/format-duration) for the full guide.

| Export | Signature | Description |
| --- | --- | --- |
| `formatDuration` | `(duration: DurationInput \| number, options?: FormatDurationOptions) => string` | Format an object of units, or a number of milliseconds, in the words, plural forms and digits of `locale` (default `'en'`). `style` is `'long'` (default), `'short'`, `'narrow'`, or `'digital'` for `h:mm:ss`. An object of whole numbers is written as given; a number, an object with fractional or mixed-sign fields, or any call with `largestUnit`, `smallestUnit` or `maxUnits` is balanced first. Without `Intl.DurationFormat` each unit is formatted with `Intl.NumberFormat` unit style and joined with `Intl.ListFormat`. Invalid input throws `TypeError` in development and returns `''` in production. |

```ts
import { formatDuration } from 'vue-rtl-kit'

formatDuration({ hours: 2, minutes: 3 }, { locale: 'ar', numberingSystem: 'latn' }) // 'ساعتان و3 دقائق'
formatDuration({ hours: 11, minutes: 2 }, { locale: 'ar-EG', numberingSystem: 'arab' }) // '١١ ساعة ودقيقتان'
formatDuration(3_723_000, { locale: 'ar-EG', numberingSystem: 'arab', style: 'digital' }) // '١:٠٢:٠٣'
formatDuration(5_531_000, { locale: 'ar', numberingSystem: 'latn', maxUnits: 1 }) // 'ساعتان'
formatDuration({ minutes: 90 }, { locale: 'ar', numberingSystem: 'latn', largestUnit: 'hours' }) // 'ساعة و30 دقيقة'
formatDuration(0, { locale: 'ar-EG', numberingSystem: 'arab' }) // '٠ ثانية'
```

### Duration behavior

| Case | Result |
| --- | --- |
| Balancing | Splits the total from `largestUnit` (default `'days'` for a number, the largest non-zero field for an object) down to `smallestUnit` (default `'milliseconds'`). Weeks take part only when the object has `weeks` or an option names them. A month counts as 30.4375 days and a year as 365.25 days. |
| Fractional values | Carried into the smaller units; what is left below `smallestUnit` is rounded half away from zero, and a unit that rounds up to a full unit of the one above is carried into it. |
| Negative values | One sign in front of the whole duration, written as the locale's minus sign with its bidi mark; fields with different signs are added up first. |
| Zero | Units that are zero are left out. A duration that is zero, or rounds to zero, is written as zero of `smallestUnit`; otherwise of the smallest field the object has, or zero seconds for a number and for `{}`. A zero never carries a sign. |
| `maxUnits` | Keeps that many units, counted from the first non-zero one, and rounds the last; the plural form follows the rounded number. |
| `style: 'digital'` | `h:mm:ss` in the digits of the locale: hours always shown, larger units folded into the hours, milliseconds rounded to the second. `largestUnit`, `smallestUnit` and `maxUnits` are not used. |
| Fallback | Without `Intl.DurationFormat` (Node.js before 23, Chrome before 129, Firefox before 136, Safari before 16.4), `'long'`, `'short'` and `'narrow'` return the same strings; `'digital'` always separates with `:`, where `Intl.DurationFormat` uses the separator of the locale. |
| Invalid input | A duration that is not a finite number or a plain object of finite numbers, an unknown unit, style, `largestUnit` or `smallestUnit`, a `largestUnit` smaller than `smallestUnit`, a `maxUnits` that is not an integer of at least 1, or a `locale` that is not a string: `TypeError` in development, `''` in production. A malformed locale tag falls back to its language subtag, then to `'en'`. |

## Phone numbers {#phone}

Pure, Vue-free, zero-dependency phone-number normalization, validation, and bidi-safe formatting for eight Arab-region numbering plans (`SA`, `AE`, `KW`, `QA`, `BH`, `OM`, `EG`, `JO`). See [Phone numbers](/guide/phone-numbers) for the full guide and regulator numbering-plan references.

| Export | Signature | Description |
| --- | --- | --- |
| `normalizePhone` | `(value: string, options?: NormalizePhoneOptions) => string` | Normalize Arabic-Indic/Persian digits, strip bidi controls, spaces, dashes, dots, and parentheses, accept `+`, `00`, and regional trunk `0`, reject letters, and return canonical E.164 (e.g. `'+966501234567'`) or `''`. |
| `validatePhone` | `(value: string, options?: ValidatePhoneOptions) => PhoneValidationResult` | Validate against each region's regulator plan (CST, TDRA, CITRA, CRA, TRA Bahrain, TRA Oman, NTRA, TRC). Reports `{ valid, e164, region?, type?, reason? }`. Supports `regions`, `mobileOnly`, and `defaultRegion`. |
| `formatPhone` | `(e164: string, options?: FormatPhoneOptions) => string` | Group digits by each region's documented convention, apply `locale` / `numberingSystem` digits, and wrap in `U+2066 LRI` ... `U+2069 PDI` when `isolate` is `true` (default) so `+` stays on the left inside Arabic text. Returns `''` for invalid input. |

```ts
import { formatPhone, normalizePhone, validatePhone } from 'vue-rtl-kit'

normalizePhone('٠٥٠ ١٢٣ ٤٥٦٧', { defaultRegion: 'SA' }) // '+966501234567'
validatePhone('0020 (0)10-1234-5678', { mobileOnly: true })
// { valid: true, e164: '+201012345678', region: 'EG', type: 'mobile' }
formatPhone('+966501234567', { locale: 'ar-EG', numberingSystem: 'arab' })
// '\u2066+٩٦٦ ٥٠ ١٢٣ ٤٥٦٧\u2069'
```

## IBANs {#iban}

Import these helpers from `vue-rtl-kit`. The four standalone functions are Vue-free; all five exports work without the DOM. See the [IBAN guide](/guide/iban) for supported countries, lengths, and a Vue form.

| Export | Signature | Description |
| --- | --- | --- |
| `normalizeIban` | `(raw: string) => string` | Uppercase ASCII letters, convert Arabic-Indic and Persian digits to ASCII, and remove all other characters. Returns normalized text even for incomplete input. |
| `validateIban` | `(raw: string, options?: ValidateIbanOptions) => IbanValidationResult` | Validate the **original** input: reject unexpected characters, require a supported and allowed country code followed by two decimal check digits, and check the national length and ISO 13616 MOD-97 checksum. |
| `formatIban` | `(raw: string, options?: FormatIbanOptions) => string` | Group normalized text in fours, even for a partial IBAN. Defaults to a space separator and `LRI` (`U+2066`) … `PDI` (`U+2069`) isolation. Empty normalized text returns `''` without controls. |
| `getIbanCountries` | `() => IbanCountry[]` | List the 21 supported country codes. `countries` can restrict but cannot extend this set. |
| `useIban` | `(source: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseIbanOptions \| undefined>) => UseIbanReturn` | Read-only computed refs for normalized text, display text, and validation of the original source. Both arguments accept plain values, refs, or getters. |

```ts
type IbanCountry = 'SA' | 'AE' | 'EG' | 'QA' | 'KW' | 'BH' | 'OM' | 'JO' | 'LB' | 'PS'
  | 'IQ' | 'TN' | 'MR' | 'LY' | 'SD' | 'DE' | 'FR' | 'GB' | 'NL' | 'TR' | 'PK'
type IbanInvalidReason = 'empty' | 'chars' | 'country' | 'length' | 'checksum'
interface ValidateIbanOptions { countries?: readonly IbanCountry[] }
interface FormatIbanOptions { separator?: string; isolate?: boolean }
type UseIbanOptions = ValidateIbanOptions & FormatIbanOptions

interface IbanValidationResult {
  valid: boolean
  iban: string // Canonical IBAN on success, '' on failure
  country?: IbanCountry // When a supported prefix was matched
  reason?: IbanInvalidReason // Undefined on success
}
interface UseIbanReturn {
  normalized: ComputedRef<string>
  formatted: ComputedRef<string>
  valid: ComputedRef<boolean>
  reason: ComputedRef<IbanInvalidReason | undefined>
  country: ComputedRef<IbanCountry | undefined>
}
```

`normalizeIban('sa٠٣ ۸')` returns `'SA038'`. In contrast, `validateIban('sa٠٣ ۸')` returns `{ valid: false, iban: '', country: 'SA', reason: 'length' }`. Only the latter tells you whether to accept a submission.

## Postal addresses {#addresses}

Country-aware Arab postal address formatting, Saudi National Address short-address parsing, and postal-code validation for `SA`, `AE`, `EG`, `JO`, `KW`, `QA`, `BH`, `OM`, and `MA` (plus a generic international fallback). The four standalone functions have zero Vue imports and no DOM access; `useAddress` is SSR-safe and follows reactive address, options, and `<RtlProvider>` / `createRtl()` locale. See the [Postal addresses guide](/guide/address) for national line orders and a checkout form example.

| Export | Signature | Description |
| --- | --- | --- |
| `formatAddress` | `(address: PostalAddress \| null \| undefined, options: FormatAddressOptions) => string[]` | Format an address into display lines using the country's national line order (or generic fallback), Arabic or Latin labels by locale (with the postal-code label on standalone lines in `EG` and `OM`, and bare inline codes beside the city elsewhere), locale or `numberingSystem` digits, optional `lines` limit, and RTL-safe bidi isolation (`isolate: true` by default). |
| `formatAddressText` | `(address: PostalAddress \| null \| undefined, options: FormatAddressTextOptions) => string` | Join `formatAddress()` lines with `separator` (defaults to `'\n'`). |
| `parseSaudiShortAddress` | `(text: string) => SaudiShortAddressResult` | Parse and normalize a Saudi National Address short address (4 Latin letters + 4 digits, e.g. `'RRRD2929'`), accepting lowercase, spaces, bidi controls, and Arabic-Indic or Persian digits. |
| `validatePostalCode` | `(code: string, country: AddressCountry \| (string & {})) => PostalCodeValidationResult` | Strip all whitespace and bidi controls, convert Arabic-Indic/Persian digits to ASCII, validate each listed country's documented format (5 digits or 5+4 `13337-1234` for `SA`; 5 digits for `EG`, `JO`, `KW`, `MA`; 3–4 digits for `BH`; 3 digits for `OM`), and report `AE` and `QA` as `required: false` with `reason: 'not-required'`. |
| `useAddress` | `(source: MaybeRefOrGetter<PostalAddress \| null \| undefined>, options?: MaybeRefOrGetter<UseAddressOptions \| undefined>) => UseAddressReturn` | Return read-only computed `lines` and `text` refs that update when the address, options, or active locale changes. |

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

## National IDs {#national-id}

Import these helpers from `vue-rtl-kit`. The four standalone functions are Vue-free; all five exports work without the DOM or network. See the [National IDs guide](/guide/national-id) for country rules, Egyptian governorate codes, and a Vue sign-up form.

| Export | Signature | Description |
| --- | --- | --- |
| `normalizeNationalId` | `(value: string, country: NationalIdCountry) => string` | Strip spaces, dashes, and Unicode bidi controls, and convert Arabic-Indic (`٠–٩`) and Persian (`۰–۹`) digits to ASCII `0–9`. |
| `validateNationalId` | `(value: string, country: NationalIdCountry) => NationalIdValidationResult` | Validate a `SA`, `AE`, `EG`, or `KW` national ID and return `{ valid, normalized, reason? }` with stable reason codes (`'length'`, `'characters'`, `'checksum'`, `'date'`, `'region'`, `'prefix'`). |
| `parseNationalId` | `<C extends NationalIdCountry>(value: string, country: C) => NationalIdInfoMap[C] \| null` | Validate and extract encoded fields (`holderType` for `SA`, `birthYear` for `AE`, `birthDate`/`birthYear`/`governorateCode`/`governorate`/`gender` for `EG`, `birthDate`/`birthYear` for `KW`), or `null` when invalid. |
| `formatNationalId` | `(value: string, country: NationalIdCountry, options?: FormatNationalIdOptions) => string` | Group digits according to the country convention (`XXXX XXX XXX`, `784-YYYY-NNNNNNN-C`, `X XXXXXX XX XXXXX`, `X XXXXXX XXXXX`) and wrap non-empty output in `LRI` (`U+2066`) … `PDI` (`U+2069`) by default. |
| `useNationalId` | `<C extends NationalIdCountry = NationalIdCountry>(source: MaybeRefOrGetter<string \| null \| undefined>, country: MaybeRefOrGetter<C>, options?: MaybeRefOrGetter<FormatNationalIdOptions \| undefined>) => UseNationalIdReturn<C>` | Read-only computed refs (`valid`, `normalized`, `formatted`, `info`, `reason`) reacting to source, country, and formatting options. |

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

## Vehicle plates {#plates}

Import these helpers from `vue-rtl-kit`. The three standalone functions are pure and Vue-free; all four exports work without the DOM or network. See the [Vehicle plates guide](/guide/plates) for the official Saudi and Egyptian 17-letter tables, error codes, bidi isolation details, and a Vue form example.

| Export | Signature | Description |
| --- | --- | --- |
| `normalizePlate` | `(input: string, options?: NormalizePlateOptions) => NormalizePlateResult` | Normalize and validate a Saudi (`'SA'`, default) or Egyptian (`'EG'`) vehicle plate across Arabic/Latin letters, ASCII/Arabic-Indic/Persian digits, either group order, spaces, dashes, tatweel, and bidi marks. Returns `{ ok: true, country, letters, latinLetters, digits, text }` or `{ ok: false, error }` with a stable error code; never throws. |
| `formatPlate` | `(plate: NormalizedPlate \| NormalizePlateResult \| string, style?: PlateFormatStyle, options?: NormalizePlateOptions) => string` | Format a plate in `'arabic'` (default), `'latin'`, or `'both'` style wrapped in Unicode bidi isolates (`RLI`/`LRI` … `PDI`) so letters and digits never reorder in RTL text. Returns `''` for invalid input; never throws. |
| `isSamePlate` | `(a: string \| NormalizePlateResult, b: string \| NormalizePlateResult, options?: NormalizePlateOptions) => boolean` | Compare two plates across Arabic/Latin scripts, digit systems, spacing, dashes, bidi marks, and group order. Returns `false` if either plate is invalid; never throws. |
| `usePlateInput` | `(modelRef: Ref<string>, options?: MaybeRefOrGetter<UsePlateInputOptions \| undefined>) => UsePlateInputReturn` | Reactive plate form composable returning read-only computed `normalized`, `error`, and `displayText` plus an `onInput` handler that folds digits and letters without moving the caret. SSR-safe with no DOM access on the server. |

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

## Prayer times and Qibla {#prayer}

| Export | Signature | Result |
| --- | --- | --- |
| `computePrayerTimes` | `(date: Date, options: PrayerOptions) => PrayerTimes` | Unrounded `Date` instants for `fajr`, `sunrise`, `dhuhr`, `asr`, `maghrib`, `isha` on the selected solar timetable. A missing event is an `Invalid Date`, not `null`. |
| `nextPrayer` | `(now: Date, times: PrayerTimes) => NextPrayer \| null` | Pass the original computed timetable. Finds the first valid prayer strictly after `now`, skipping sunrise and including adjacent civil days. Returns `{ name, remainingMinutes }` (rounded up), or `null` if none is available. |
| `qiblaBearing` | `(location: Coordinates) => number` | Initial great-circle bearing to the Kaaba in degrees clockwise from true north, in `[0, 360)`. |
| `qiblaDistanceKm` | `(location: Coordinates) => number` | Great-circle distance to the Kaaba in kilometres, using a spherical Earth of mean radius 6371.0088 km. |
| `usePrayerTimes` | `(options: MaybeRefOrGetter<PrayerOptions>) => UsePrayerTimesReturn` | `times: ComputedRef<PrayerTimes>`, `next: ComputedRef<NextPrayer \| null>`, `countdown: ComputedRef<number \| null>` (seconds remaining, rounded up). The timer runs only while mounted. |

`Coordinates` requires `latitude` (−90 to 90°, north positive) and `longitude` (−180 to 180°, east positive). `PrayerOptions` adds a required IANA `timeZone`: the Gregorian day containing `date` **in that zone** selects the timetable. Format instants with `Intl.DateTimeFormat` in the same zone. `PrayerName` is one of the five prayers, excluding sunrise.

| Optional field | Values and defaults |
| --- | --- |
| `method: PrayerMethod` | `'mwl'` (default), `'egyptian'`, `'isna'`, `'karachi'`, `'ummAlQura'`. |
| `asr: AsrRule` | `'standard'` (default) or `'hanafi'`: noon shadow plus 1 or 2 times the object's height. |
| `highLatitude: HighLatitudeRule` | `'none'` (default), `'middleOfTheNight'`, `'oneSeventh'`, `'angleBased'`. The latter three limit twilight to ½, ⅐, or angle/60 of the adjacent sunset-to-sunrise night, if available. |
| `ramadan: boolean` | Only for Umm al-Qura: `true` selects 120 minutes after sunset for Isha instead of 90. The app supplies the flag; high-latitude adjustments do not shorten this interval. |
| `dhuhrOffsetMinutes: number` | Finite, non-negative minutes added to solar noon for Dhuhr (default `0`). |

An invalid input `Date`, unrecognized time zone, out-of-range coordinates or invalid Dhuhr offset throws `RangeError`. A valid input with a missing solar event instead produces `Invalid Date` for that event.

See the [mosque widget and calculation formulas](/guide/prayer) for the method angles, polar conditions, and how to display the countdown.

## Workweek and business days {#workweek}

Arab-region weekend schedules, calendar week-start resolution, and time-zone-safe business-day arithmetic for `SA`, `AE`, `EG`, `JO`, `KW`, `QA`, `BH`, `OM`, and `MA` (plus a `[6, 0]` / Monday fallback). All eight standalone functions have zero Vue imports, no DOM access, and no network calls; `useBusinessDays` is SSR-safe and tracks reactive `country`, `weekend`, `holidays`, and `timeZone` options. The business-day helpers apply no built-in Hijri / lunar holiday table (the [Islamic occasions](#occasions) table gives calculated dates for banners, not confirmed holidays) because crescent-sighting announcements and cabinet leave decrees vary by country and year — pass observed dates or `{ start, end }` ranges in `options.holidays`. See the [Workweek and business days guide](/guide/workweek) for country tables and a delivery-date estimator example.

| Export | Signature | Description |
| --- | --- | --- |
| `getWeekend` | `(country?: (WorkweekCountry \| (string & {})) \| null, options?: WeekendOptions) => Weekday[]` | Return weekend weekdays (`0` = Sunday … `6` = Saturday): `[5, 6]` for `SA`, `EG`, `JO`, `KW`, `QA`, `BH`, `OM`; `[6, 0]` for `AE` (since 2022), `MA`, and unlisted/omitted countries; or a fresh copy of `options.weekend`. |
| `getFirstDayOfWeek` | `(country?: (WorkweekCountry \| (string & {})) \| null) => Weekday` | Return `0` (Sunday), `1` (Monday), or `6` (Saturday), preferring `Intl.Locale` (`getWeekInfo()` / `weekInfo`) on `und-${country}` and falling back to the built-in CLDR table (`0` for `SA`; `6` for `EG`, `JO`, `KW`, `QA`, `BH`, `OM`; `1` for `AE`, `MA`, and fallback). |
| `isWeekend` | `(date: DateInput, countryOrOptions?: (WorkweekCountry \| (string & {})) \| WeekendCheckOptions \| null, options?: Omit<WeekendCheckOptions, 'country'>) => boolean` | Check whether `date` falls on a weekend day in `options.timeZone` (defaulting to the runtime zone). |
| `isBusinessDay` | `(date: DateInput, options?: BusinessDayOptions) => boolean` | Return `true` when `date` is neither a weekend day nor an observed holiday in `options.holidays` (`'YYYY-MM-DD'` strings or inclusive `{ start, end }` ranges). |
| `addBusinessDays` | `(date: DateInput, n: number, options?: BusinessDayOptions) => Date` | Step `n` business days (`> 0`, `< 0`, or `0`) in `options.timeZone`, preserving wall-clock time across DST transitions without mutating `date`. |
| `businessDaysBetween` | `(start: DateInput, end: DateInput, options?: BusinessDaysBetweenOptions) => number` | Count business days over half-open `[start, end)` by default (`0` when equal, negative when `end < start`), or closed `[start, end]` when `options.inclusive` is `true`. |
| `nextBusinessDay` | `(date: DateInput, options?: BusinessDayOptions) => Date` | Return a new `Date` on the first business day strictly after `date` (`addBusinessDays(date, 1, options)`). |
| `previousBusinessDay` | `(date: DateInput, options?: BusinessDayOptions) => Date` | Return a new `Date` on the last business day strictly before `date` (`addBusinessDays(date, -1, options)`). |
| `useBusinessDays` | `(options?: MaybeRefOrGetter<UseBusinessDaysOptions \| undefined>) => UseBusinessDaysReturn` | Return reactive `weekend` and `firstDayOfWeek` computed refs plus pre-bound business-day helpers that follow reactive options. |

```ts
type WorkweekCountry = 'SA' | 'AE' | 'EG' | 'JO' | 'KW' | 'QA' | 'BH' | 'OM' | 'MA'
type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
type DateInput = Date | number | string

interface HolidayRange {
  start: string // 'YYYY-MM-DD' (inclusive)
  end: string   // 'YYYY-MM-DD' (inclusive)
}

type HolidayInput = string | HolidayRange

interface WeekendOptions {
  weekend?: readonly Weekday[]
}

interface WeekendCheckOptions extends WeekendOptions {
  country?: WorkweekCountry | (string & {})
  timeZone?: string // IANA zone; defaults to runtime zone
}

interface BusinessDayOptions extends WeekendCheckOptions {
  holidays?: readonly HolidayInput[]
}

interface BusinessDaysBetweenOptions extends BusinessDayOptions {
  inclusive?: boolean // default false ([start, end)); true counts [start, end]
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

## ZATCA QR codes {#zatca}

Import these helpers from `vue-rtl-kit`. The four standalone functions are Vue-free; all five exports work without the DOM or network and add no QR dependency. They build and read the text of the QR code on a Saudi tax invoice for phase 1 of Fatoora (TLV tags 1 to 5) and do not draw the image. See the [ZATCA QR codes guide](/guide/zatca) for the byte layout, every accepted input, and an Arabic receipt.

| Export | Signature | Description |
| --- | --- | --- |
| `encodeZatcaQr` | `(invoice: ZatcaInvoice) => string` | Return the Base64 text of TLV tags 1 to 5. Each length is the UTF-8 byte length of the value. Throws a `RangeError` naming each field that is `empty`, `invalid`, or `too-long`, so a returned payload is always complete. |
| `decodeZatcaQr` | `(base64: string) => DecodedZatcaQr` | Return the five values exactly as written, `''` for an absent value, and a `problems` list. Never throws. Accepts whitespace, missing `=` padding, and the URL-safe alphabet. The values themselves are not checked. |
| `validateVatNumber` | `(value: string) => VatNumberValidationResult` | Check the format of a Saudi VAT registration number (15 digits, first and last `3`) and return `{ valid, normalized, reason? }`. Arabic-Indic and Persian digits and spaces are accepted. It does not confirm registration. |
| `checkVatConsistency` | `(total: number \| string, vat: number \| string, options?: VatConsistencyOptions) => VatConsistencyResult` | Compare `vat` with the VAT that a total including VAT holds, `total × rate ÷ (1 + rate)`, and return `{ consistent, expectedVat, difference }`. `rate` defaults to `0.15` and `tolerance` to `0.01` (one halala, inclusive). Never throws. |
| `useZatcaQr` | `(source: MaybeRefOrGetter<ZatcaInvoiceInput \| null \| undefined>) => UseZatcaQrReturn` | Read-only computed refs (`payload`, `valid`, `problems`) that follow a reactive invoice object, ref, or getter. Fields may be missing or `null`; `payload` is `''` whenever `valid` is `false`. Never throws. |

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

`encodeZatcaQr` writes each field as follows; `useZatcaQr` applies the same rules.

| Field | Tag | Accepts | Written as |
| --- | --- | --- | --- |
| `sellerName` | 1 | A string of at most 255 UTF-8 bytes | Trimmed, otherwise as given |
| `vatNumber` | 2 | A string that `validateVatNumber` accepts | 15 ASCII digits |
| `timestamp` | 3 | A `Date`, epoch milliseconds, or an ISO 8601 date-time string. A string with no zone is read as Saudi time, UTC+03:00 | `YYYY-MM-DDTHH:mm:ssZ` in UTC |
| `total` | 4 | A number or a decimal string, with ASCII, Arabic-Indic, or Persian digits and `.` or `٫` | Two decimals and ASCII digits, rounded half away from zero |
| `vat` | 5 | The same as `total` | The same as `total` |

Each problem has a `code`, the `tag` it belongs to, the `field` for tags 1 to 5, and, from `decodeZatcaQr`, the byte `offset` of the record.

| Code | Reported by | Meaning |
| --- | --- | --- |
| `'empty'` | `useZatcaQr`, `encodeZatcaQr` | The field is missing, `null`, or blank. |
| `'invalid'` | `useZatcaQr`, `encodeZatcaQr` | The VAT number, timestamp, or amount cannot be read. |
| `'too-long'` | `useZatcaQr`, `encodeZatcaQr` | The value is longer than 255 UTF-8 bytes, the most one length byte can state. |
| `'base64'` | `decodeZatcaQr` | The text is not Base64. Nothing was read. |
| `'truncated'` | `decodeZatcaQr` | A record states more bytes than the payload has left. Reading stops. |
| `'unknown-tag'` | `decodeZatcaQr` | A tag other than 1 to 5, including the phase 2 tags 6 to 9. The record is skipped. |
| `'duplicate-tag'` | `decodeZatcaQr` | A tag appears again. The first value is kept. |
| `'missing-tag'` | `decodeZatcaQr` | One of the tags 1 to 5 is absent. |
| `'invalid-utf8'` | `decodeZatcaQr` | The value is not UTF-8. Bad bytes are returned as `U+FFFD`. |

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

## File sizes {#format-file-size}

Pure, Vue-free file size formatting over `Intl.NumberFormat`, so the unit names, plural forms and digits come from CLDR instead of a hand-joined `(bytes / 1e6).toFixed(1) + ' MB'`. The byte count is scaled to the largest unit whose value is at least 1; `si` (the default) uses powers of 1000 with the sanctioned units `byte` to `petabyte`, and `iec` uses powers of 1024 with the Latin IEC symbols kept left to right inside an isolate. See [Formatting file sizes](/guide/file-sizes) for the full guide.

| Export | Signature | Description |
| --- | --- | --- |
| `formatFileSize` | `(bytes: number \| bigint, options?: FormatFileSizeOptions) => string` | Format a byte count in the unit names, plural forms and digits of `locale` (default `'en'`). `standard` is `'si'` (default, powers of 1000, `Intl.NumberFormat` unit style) or `'iec'` (powers of 1024, Latin `B`/`KiB`/`MiB`/`GiB`/`TiB`/`PiB` appended inside LRI ... PDI). `unitDisplay` (`'long'`, `'short'`, `'narrow'`) applies to `si` only. `maximumFractionDigits` defaults to 1, and to 0 for bytes. A `bigint` keeps its exact value above `Number.MAX_SAFE_INTEGER`. Invalid input throws `TypeError` in development and returns `''` in production. |

```ts
import { formatFileSize } from 'vue-rtl-kit'

formatFileSize(1_500_000, { locale: 'ar', numberingSystem: 'latn' }) // '1.5 ميغابايت'
formatFileSize(1_500_000, { locale: 'ar-EG', numberingSystem: 'arab' }) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'en', unitDisplay: 'short' }) // '1.5 MB'
formatFileSize(1_572_864, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' }) // '١٫٥ \u2066MiB\u2069'
formatFileSize(BigInt(2) ** BigInt(60), { locale: 'en' }) // '1,152.9 petabytes'
formatFileSize(0, { locale: 'ar-EG', numberingSystem: 'arab' }) // '٠ بايت'
```

### File size behavior

| Case | Result |
| --- | --- |
| Unit selection | The largest unit whose value is at least 1: 999 bytes stay bytes, 1000 is `1 kilobyte`, 1024 with `standard: 'iec'` is `1 KiB`. Petabyte (`PiB`) is the ceiling; bigger values stay in it. |
| si | Powers of 1000; the scaled value goes through `Intl.NumberFormat` in `style: 'unit'` with the sanctioned units `byte`, `kilobyte`, `megabyte`, `gigabyte`, `terabyte`, `petabyte`, which picks the plural form and the digits. |
| iec | Powers of 1024; the number is formatted with `Intl.NumberFormat` and the documented IEC symbol is appended in Latin script, wrapped in LRI ... PDI (`U+2066` / `U+2069`) so it stays left to right inside Arabic text. `unitDisplay` is not used. |
| Rounding | `maximumFractionDigits` (0 to 20) defaults to 1, and to 0 for bytes. Rounding is half away from zero; a rounded value that reaches the next unit's size is carried into it and recomputed: 999,999 bytes is `1 megabyte`, never `1,000 kilobytes`, and 1,048,575 bytes with `standard: 'iec'` is `1 MiB`. At petabyte (`PiB`) the value is kept. The plural form follows the rounded number. |
| Zero and negative values | Zero is written in bytes (`0 bytes`, `٠ بايت`, `0 B`) and never carries a sign, `-0` included. A negative value keeps the locale's minus sign with its bidi mark, in front of the number. |
| bigint | Scaled with bigint arithmetic, so the exact value survives above `Number.MAX_SAFE_INTEGER`; only the scaled value is converted to a number. |
| Invalid input | A byte count that is not a finite `number` or a `bigint`, an unknown `standard` or `unitDisplay`, a `maximumFractionDigits` that is not an integer between 0 and 20, or a `locale` that is not a string: `TypeError` in development, `''` in production. A malformed locale tag falls back to its language subtag, then to `'en'`. |

## Validation messages {#validation}

`validationMessage(code: ValidationCode, params?: ValidationParams, options?: ValidationMessageOptions): string` renders a failed rule as text. The frozen `ENGLISH_MESSAGES` and `ARABIC_MESSAGES` map each code to its template. No Vue or validator import is needed. See [Validation messages](/guide/validation).

| Code | Parameters |
| --- | --- |
| `required`, `email`, `url`, `pattern`, `integer`, `mismatch` | None |
| `minLength`, `minItems`, `min` | `{ min: number }` |
| `maxLength`, `maxItems`, `max` | `{ max: number }` |
| `exactLength` | `{ length: number }` |
| `between` | `{ min: number, max: number }` |
| `oneOf` | `{ values: readonly (string \| number)[] }`, nonempty |
| `fileTooLarge` | `{ maxBytes: number }` or `{ max: number }`, in bytes |

Options: `locale` (default `'en'`), `numberingSystem` and `field`. Arabic tags use Arabic copy, six plural forms and Arabic-Indic digits by default; other tags use English copy and Western digits. A `-u-nu-` extension takes precedence. Field labels and choices are individually isolated after removing bidi controls. Unknown codes and negative or fractional counts throw `RangeError`; missing parameters and non-finite numbers throw `TypeError`. Numeric bounds may be negative.

- `createZodErrorMap(options?: ValidationAdapterOptions)` returns `(issue: ZodIssueLike, ctx: { defaultError: string }) => { message: string }`. Uses dotted paths for labels and falls back to `ctx.defaultError` for unsupported issues.
- `generateVeeMessage(options?: ValidationAdapterOptions)` returns `(context: VeeMessageContext) => string`. Takes `field` and `rule` with positional or named parameters. Both factories accept `{ locale?, labels? }` where `labels` maps field keys to display text.
- `useValidationMessages({ locale?, labels? })` accepts values, refs or getters and returns `t(code, params?, field?)`, `errorMap` and `generateMessage`. All three read current options on each call. SSR-safe.

## Money {#money}

Vue-free currency facts and helpers in `src/money.ts`; nothing throws. See [Money in Arab currencies](/guide/money).

| Export | Signature | Notes |
| --- | --- | --- |
| `ARAB_CURRENCIES` | `Readonly<Record<string, CurrencyInfo>>` | Frozen table for SAR, AED, EGP, KWD, BHD, OMR, QAR, JOD, IQD, LBP, MAD, DZD, TND, LYD, SDG, YER, SYP, MRU, USD and EUR. |
| `currencyInfo` | `(code: string) => CurrencyInfo \| null` | Case-insensitive lookup. |
| `splitMoney` | `(amount: number \| string, code: string) => SplitMoney \| null` | `{ negative, units, subunits }` in integer minor units, half away from zero. |
| `roundCash` | `(amount: number \| string, code: string) => number \| null` | Rounds to `cashStep`, half away from zero. |
| `formatMoney` | `(amount: number \| string, code: string, options?: FormatMoneyOptions) => string` | `''` for invalid amounts. |
| `parseMoney` | `(text: string, options?: ParseMoneyOptions) => ParsedMoney \| null` | `{ amount, currency, minor, ambiguous }`; `minor` is a `bigint`. |

- `CurrencyInfo`: `{ code, digits, symbolAr, name, subunit, subunitPerUnit, cashStep }`. `name` and `subunit` are `MoneyNameForms` `{ one, two, few, many }`: singular, dual, plural (3–10) and accusative singular (11–99). The last two digits of the count select the form; hundreds take the singular.
- `FormatMoneyOptions`: `locale` (default `'ar'`), `style` (`'symbol'`, `'code'`, `'name'` or `'words'`; default `'symbol'`), `numerals` (`'auto'`, `'latn'` or `'arab'`; default `'auto'`) and `cash` (default `false`). `symbol` and `code` use `Intl.NumberFormat` with the table digits. Unknown codes use 2 digits, and `name` and `words` fall back to `code` for them.
- `ParseMoneyOptions`: `currency` (assumed when the text names none or only a shared name) and `locale` (default `'ar'`, decides a single `.` or `,` before three digits). `ambiguous` is `true` when a shared riyal, dinar, pound, lira or dirham name or the ﷼ sign hides the country; the guess prefers `currency`, then the locale region.
- `useMoney(currency, options?)` returns `{ format(amount, options?), parse(text, options?), info, locale }`. `info` and `locale` are computed refs. The locale comes from `options.locale`, the nearest `<RtlProvider>`, `createRtl()` or `'ar'`; a configured `latn` or `arab` numbering system applies when `numerals` is unset. SSR-safe.

## File names {#filenames}

Pure, Vue-free helpers for the names of uploaded and downloaded files, plus an SSR-safe composable. They stop right-to-left override spoofing, keep Arabic and other letters, avoid Windows reserved names, and cut by UTF-8 bytes. The bidi constants and stripping come from the [bidi helpers](#bidirectional-text). See [Safe file names](/guide/filenames) for the full guide.

| Export | Signature | Description |
| --- | --- | --- |
| `inspectFilename` | `(name: string) => FilenameInfo` | Report `base`, `ext` (the real extension without its dot, after trailing dots and spaces are dropped), `hasBidiOverride`, `hasControlChars`, `reservedOnWindows`, `byteLength` (UTF-8) and `spoofRisk`. Never throws and never changes the name. |
| `sanitizeFilename` | `(name: string, options?: SanitizeFilenameOptions) => string` | Remove bidi, control and invisible format characters, fold whitespace, normalize to NFC, replace path separators (`/`, `\`) and the characters Windows or macOS forbid with `replacement` (default `'_'`), trim leading dots and spaces and trailing dots and spaces, use `fallback` (default `'file'`) when nothing is left, cut to `maxBytes` (default `255`) UTF-8 bytes keeping the extension, and put `replacement` in front of a reserved device name. `keepArabic: false` writes Arabic-Indic digits as ASCII and replaces other Arabic-script runs. Never returns `''`. |
| `displayFilename` | `(name: string) => string` | Text to render: bidi and control characters removed, the base in FSI ... PDI and the whole name in LRI ... PDI, so the real extension is always shown last, on the right edge, in RTL and LTR lists. `''` for an empty or dot-only name; a name without an extension is just `FSI base PDI`. |
| `useFileName` | `(source: MaybeRefOrGetter<FileNameSource>, options?: MaybeRefOrGetter<SanitizeFilenameOptions \| undefined>) => UseFileNameReturn` | Read-only computed `name`, `safeName`, `display`, `risk` (`spoofRisk`) and `info` for a `File`, an object with a string `name`, a string, `null` or `undefined`. `safeName` and `display` are `''` and `risk` is `false` without a file. No DOM access and no use of the `File` global. |

```ts
import { displayFilename, inspectFilename, sanitizeFilename } from 'vue-rtl-kit'

inspectFilename('invoice_\u202Efdp.exe').spoofRisk // true
sanitizeFilename('invoice_\u202Efdp.exe') // 'invoice_fdp.exe'
sanitizeFilename('تقرير: الربع الأول؟.pdf') // 'تقرير_ الربع الأول؟.pdf'
sanitizeFilename('CON.txt') // '_CON.txt'
displayFilename('invoice_\u202Efdp.exe') // '\u2066\u2068invoice_fdp\u2069.exe\u2069'
```

### File name behavior

| Case | Result |
| --- | --- |
| Spoof risk | `true` for any bidi control (`U+202A`–`U+202E`, `U+2066`–`U+2069`, LRM, RLM, ALM), a base that mixes left-to-right and right-to-left letters, a right-to-left extension next to left-to-right letters, or an extension that mixes Latin with another script. An Arabic base with a Latin extension is not a risk. |
| Reserved names | `CON`, `PRN`, `AUX`, `NUL`, `COM0`–`COM9`, `COM¹`–`COM³`, `LPT0`–`LPT9`, `LPT¹`–`LPT³`, `CONIN$` and `CONOUT$`, in any case, alone or before any extension, with or without spaces before the first dot. |
| Byte limit | Cuts only between whole units: a code point with its combining marks, emoji modifiers and tags, a ZWJ emoji sequence, or a flag. The base is shortened and the extension kept; when not even one unit of the base fits, the extension is dropped whole instead of cut. A cut never ends in a dot or a space and never produces a reserved name. |
| Empty and dot-only names | `''`, `.`, `..` and names left empty by sanitizing become `fallback` (`'file'`); `displayFilename` returns `''`. |
| Normalization | NFC, after the controls are removed, so NFD names from macOS match the same name typed elsewhere. |

## Quantities and units {#units}

Pure, Vue-free helpers that read a quantity people type, convert it and write it for a locale, plus an SSR-safe composable. They cover 26 unit ids in six dimensions, including the Egyptian feddan and the dunam. The module builds on `pickForm` from the [plural helpers](#plural-counts), `isolate` from the [bidi helpers](#bidirectional-text) and `foldSearchText` from the [search helpers](#search-helpers), and adds no dependency. See [Quantities and units](/guide/units) for the full guide.

| Export | Signature | Description |
| --- | --- | --- |
| `parseQuantity` | `(text: string \| null \| undefined, options?: ParseQuantityOptions \| null) => ParseQuantityResult` | Read one number followed by one unit: `{ ok: true, value, unit, dimension }` or `{ ok: false, reason }`. Accepts Western, Arabic-Indic and Persian digits, `٫` (`U+066B`), `٬` (`U+066C`), `−` (`U+2212`), `°` (`U+00B0`) and bidi marks, and finds the unit in a frozen alias table of Arabic names, abbreviations, dialect forms and Latin symbols. Never throws. |
| `convertQuantity` | `(value: number, from: UnitId, to: UnitId) => number` | Convert between two units of one dimension, with offsets for temperatures, rounded to 12 significant digits. Throws a `RangeError` for an unknown unit, two dimensions, a value that is not a finite number, or a temperature below absolute zero. |
| `formatQuantity` | `(value: number, unit: UnitId, options?: FormatQuantityOptions) => string` | Write the value with its unit for `locale` (default `'en'`) in a Unicode isolate. Units `Intl.NumberFormat` sanctions use its unit style; `mg`, `t`, `m2`, `km2`, `ft2`, `kelvin`, `feddan` and `dunam` use the module's Arabic and English tables, with all six Arabic plural forms. `''` for a value that is not finite. |
| `useQuantity` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options: UseQuantityOptions) => UseQuantityReturn` | Read-only computed `parsed`, `converted`, `formatted` and `error` for a text given as a value, ref or getter. `dimension` defaults to the dimension of `to`; `locale` defaults to the nearest `<RtlProvider>` or `createRtl()` locale, then `'en'`. Never throws and never touches the DOM. |
| `UNIT_DIMENSIONS` | `Readonly<Record<UnitId, UnitDimension>>` | The frozen table of the dimension of every unit id. |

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

### Unit ids

| Dimension | Unit ids | Notes |
| --- | --- | --- |
| `length` | `mm`, `cm`, `m`, `km`, `in`, `ft`, `mi` | `in` is 0.0254 m, `ft` 0.3048 m, `mi` 1609.344 m. |
| `mass` | `mg`, `g`, `kg`, `t`, `lb` | `t` is the metric tonne; `lb` is 0.45359237 kg. |
| `volume` | `ml`, `l` | |
| `area` | `m2`, `km2`, `ha`, `ft2`, `feddan`, `dunam` | `feddan` is 4200.83 m² (Egypt); `dunam` is 1000 m². |
| `speed` | `km/h`, `m/s`, `mph` | |
| `temperature` | `celsius`, `fahrenheit`, `kelvin` | Converted with offsets; nothing below absolute zero. |

### Quantity behavior

| Case | Result |
| --- | --- |
| Reasons | `'empty'`: only spaces and bidi marks, `null` or `undefined`. `'syntax'`: not one number followed by one unit (`km`, `1 m 80 cm`, `2,5 km`), or a bidi embedding or override. `'unit'`: a number with a missing, unknown or wrong-dimension unit (`5`, `5 parsecs`). `'range'`: a temperature below absolute zero (`-300 celsius`) or a number too large for a `number`. |
| Numbers | `.` or `٫` for decimals; `,` or `٬` only between groups of three digits; an optional `-`, `−` or `+`. No exponents and no fractions. Zero and negative values are quantities. |
| `dimension` | Chooses between the spellings that name two units and restricts the result. `kilo` and `كيلو` are `kg`, and `km` for `'length'`; `مللي` is `mm`, and `ml` for `'volume'`; `م` is `m`, and `celsius` for `'temperature'`. |
| Bare Arabic names | A singular Arabic name alone is 1 (`متر`) and a dual is 2 (`فدانان`), as `Intl` writes them. Symbols, abbreviations and Latin names need a number. |
| Arabic plural forms | The module's own units pick one of six forms with `pickForm()`: `٠ فدان`, `فدان`, `فدانان`, `٣ أفدنة`, `١١ فدانًا`, `١٠٠ فدان`. |
| Digits | Arabic-Indic for Arabic locales and Western otherwise, as in `pageLabel()`; `numberingSystem` overrides that, and a `-u-nu-` extension in the locale overrides both. |
| Direction | RLI ... PDI when the result has Arabic or Hebrew letters, LRI ... PDI otherwise, so `5 km` keeps `5` left of `km` in an RTL paragraph. A negative Arabic quantity keeps its sign and its digit: `-1 m` is `\u061C-١ متر`. |
| Round trip | `parseQuantity` reads what `formatQuantity` writes for every unit, in Arabic and English, short and long. |
| Invalid options | `formatQuantity` throws a `RangeError` for an unknown unit and whatever `Intl.NumberFormat` throws for a malformed `locale`, `numberingSystem` or `unitDisplay`. `useQuantity` reports an unknown `to` as `error: 'unit'` and leaves `formatted` as `''`. |

## CSV import {#csv-import}

Import these helpers from `vue-rtl-kit`. The four standalone functions are pure and Vue-free; all five exports work without the DOM or network, add no dependency, and never throw on bad input. See the [CSV import guide](/guide/csv-import) for the encoding order, the delimiter and header normalization tables, every error code, and a Vue import form.

| Export | Signature | Description |
| --- | --- | --- |
| `decodeCsvBytes` | `(bytes: CsvBytes, options?: DecodeCsvOptions) => DecodedCsv` | Decode the bytes of a CSV file and report the encoding used. The order is `options.encoding` when given, then a byte order mark (`'utf-8'`, `'utf-16le'`, `'utf-16be'`), then `'utf-8'` when the bytes are valid UTF-8, then `options.fallback` (default `'windows-1256'`, the code page of Arabic Excel). Uses the runtime's `TextDecoder`; the returned `text` has no byte order mark. |
| `parseArabicCsv` | `(text: string, options?: ParseCsvOptions) => ParsedCsv` | Parse CSV text into `{ headers, rows, delimiter, errors, rowNumbers }`. Sniffs the delimiter from the header row among `,`, `;`, tab, and the Arabic comma `،` unless `options.delimiter` is given, reads quoted fields with embedded line breaks and doubled quotes, removes bidi marks and outer spaces from every cell, leaves blank rows out, and pads short rows. Problems are collected in `errors` with their 1-based file row. |
| `matchHeaders` | `<S extends CsvSchema>(headers: readonly string[], schema: S) => HeaderMatch<keyof S & string>` | Map schema keys to columns by their Arabic or English names after removing tashkeel, tatweel, bidi marks, spaces, `_`, and `-`, folding alef and ya forms and ta marbuta, and lower-casing. Returns the zero-based column of every key (`-1` when absent), the `missing` required keys, and the `unknown` headers as written. |
| `toNumber` | `(cell: string \| number \| null \| undefined) => number \| null` | Read a cell as a number: folds Arabic-Indic and Persian digits, the Arabic decimal (`٫`) and thousands (`٬`) separators, Western and European grouping, a leading or trailing minus sign, and accounting parentheses. Returns `null` for anything that is not a number. |
| `useCsvImport` | `<S extends CsvSchema>(schema: MaybeRefOrGetter<S>, options?: MaybeRefOrGetter<UseCsvImportOptions \| undefined>) => UseCsvImportReturn<S>` | Read a `File` or `Blob` with `load(file)` and expose read-only computed `status`, `error`, `encoding`, `delimiter`, `headers`, `mapping`, `preview` (the first `previewRows` rows, default `10`), `rows`, and `errors`, plus `reset()`. `load` never rejects and ignores an older read that finishes late. SSR-safe with no DOM access on the server. |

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

## CSV export {#csv-export}

Import these helpers from `vue-rtl-kit`. `toCsv` and `csvDelimiterFor` are pure and Vue-free; `downloadCsv` touches the DOM only when it is called in a browser and is a no-op on the server. None adds a dependency or a network call, and the text round-trips through [`parseArabicCsv`](#csv-import): the same cells come back. See the [CSV export guide](/guide/csv-export) for the locale delimiter table, the formula guard, leading zeros kept as text, and a Vue export button.

| Export | Signature | Description |
| --- | --- | --- |
| `toCsv` | `(rows: readonly CsvExportRow[], options?: CsvExportOptions) => string` | Write rows (objects or arrays) as RFC 4180 CSV with a UTF-8 byte order mark by default so Excel reads Arabic. `columns` picks and orders keys with Arabic or English headers; `delimiter` defaults to `csvDelimiterFor(locale)` when a `locale` is given, else `','`; `eol` defaults to `'\r\n'`. Quotes a cell holding the delimiter, a quote, CR or LF; guards the formula prefixes `=`, `+`, `-`, `@`, tab and CR with a leading quote unless the value is a number, a `numeric` column, or a plain decimal string; keeps `keepAsText` keys as tab-prefixed quoted text so leading zeros survive; writes a `Date` as ISO 8601 and `null`/`undefined` as an empty cell. |
| `csvDelimiterFor` | `(locale?: string) => string` | The field separator a locale's Excel expects: `';'` where the decimal separator is a comma (including the Arabic decimal separator `٫`, U+066B), else `','`. A malformed tag, or a runtime without the locale, falls back to `','`; no argument uses the runtime default locale. |
| `downloadCsv` | `(filename: string, csv: string) => boolean` | Save the text through a `Blob` (`text/csv;charset=utf-8`) and a temporary anchor with a sanitized filename that keeps Arabic letters and drops path separators, illegal characters, control and bidi characters, and ensures `.csv`. Returns `true` when triggered and `false` on the server, where it is a no-op. |
| `useCsvExport` | `(rows: MaybeRefOrGetter<readonly CsvExportRow[] \| null \| undefined>, options?: MaybeRefOrGetter<CsvExportOptions \| undefined>) => UseCsvExportReturn` | A read-only computed `csv` ref of the export text plus `download(filename?)` (default `'export.csv'`), a no-op on the server. Rows and options accept a value, ref, or getter and `csv` recomputes on change; SSR-safe with no DOM access during setup. |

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

## Number input {#number-input}

Pure numeric input helpers in `src/numberinput.ts` and the `useNumberInput` composable. See the [Localized number input guide](/guide/number-input) for digit systems, Arabic separators, the caret algorithm, and a price field example.

| Export | Signature | Description |
| --- | --- | --- |
| `normalizeNumericInput` | `(text: string, options?: NormalizeNumericInputOptions) => NormalizedNumericInput` | Normalize Western, Arabic-Indic, Persian, or locale digits and separators (`٫`, `٬`, locale) into canonical ASCII `{ value, text, valid }`; never throws. |
| `formatWhileTyping` | `(text: string, caret: number, options?: FormatWhileTypingOptions) => FormattedTypingResult` | Insert locale grouping separators in the target numbering system and return `{ text, caret, value, valid }` without jumping the caret. |
| `useNumberInput` | `(model: NumberInputModel, options?: MaybeRefOrGetter<UseNumberInputOptions \| undefined>) => UseNumberInputReturn` | Bind a numeric `Ref<number \| null>` via `v-bind="inputProps"` with live formatting, mixed-text paste, `min`/`max` clamping on blur, LTR isolation, and SSR safety. |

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

## Range slider {#range-slider}

`useRangeSlider` supplies bindings for custom single- and dual-thumb sliders. It can produce initial props and styles during SSR; pointer geometry and focus are handled in the browser. See the [RTL range slider guide](/guide/range-slider) for markup and CSS.

### `useRangeSlider` options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `modelValue` | `Ref<T> \| (() => T)` | required | `T` is a number or a `[low, high]` tuple (which may be readonly). One number renders one thumb, a tuple renders two. Keep the model in numeric order in RTL as well as LTR. |
| `onUpdate` | `(value) => void` | — | Called on a change with a number or new tuple matching the model shape. Without it, the composable writes to a writable model ref; to update a getter-backed or readonly model, provide the callback. |
| `min`, `max` | `number` | required | Finite ordered bounds with a finite span (`max - min`). With equal bounds, the composable displays the common bound and the value cannot move. |
| `step` | `number` | `1` | Positive finite grid interval anchored at `min`. An off-grid `max` is still an allowed value. |
| `largeStep` | `number` | `10 * step` | Value increment for Page Up and Page Down, before step snapping. |
| `minGap` | `number` | `0` | Minimum distance between two thumbs in value units; constrained to `0..(max - min)`. |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` | Horizontal values increase from inline-start; vertical values increase from the bottom in both directions. |
| `dir` | `Direction` | scope, then locale direction | Explicit direction wins over the nearest injected direction. Without either, direction is inferred from the resolved locale. |
| `locale` | `string` | scope, then `'en'` | Locale for value text and fallback direction. |
| `disabled` | `boolean` | `false` | Blocks pointer and keyboard interaction and removes thumbs from the tab order. |

Except for `onUpdate`, options accept refs or getters; `modelValue` requires one. `UseRangeSliderOptions<T>` uses `RangeSliderValue = number | readonly [low: number, high: number]` as the model constraint.

### Return value

| Member | Type | Binding |
| --- | --- | --- |
| `trackRef` | `Ref<HTMLElement \| null>` | Use as the template ref on the track. |
| `trackProps` | `ComputedRef<SliderTrackProps>` | `v-bind` on the same element. Supplies `dir` and `onPointerdown`; `style` is `{ touchAction: 'none' }` while enabled. A press on the track moves the closest thumb. |
| `thumbs` | `ComputedRef<SliderThumbProps[]>` | `v-bind` each item intact: `role="slider"`, `tabindex`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, localized `aria-valuetext`, `aria-orientation`, `aria-disabled`, `onKeydown`, and `onPointerdown`. Add an accessible name for each thumb. |
| `fillStyle` | `ComputedRef<SliderStyle>` | Apply to the decorative fill. Spans minimum to value for one thumb, or low to high for two. |
| `thumbStyle(index)` | `SliderStyle` | Returns a plain style object for that thumb's main-axis offset. |

Give the track `position: relative` and the fill and thumbs `position: absolute`. `SliderStyle` uses the camelCase keys `insetInlineStart` and (fill only) `inlineSize` horizontally, or `insetBlockEnd` and (fill only) `blockSize` vertically. Supply your own cross-axis size and alignment. For two thumbs the ARIA bounds reflect the other thumb's value and the gap, not just the overall track bounds.

### Range slider helpers

| Export | Signature | Description |
| --- | --- | --- |
| `valueToRatio` | `(value: number, options: SliderOptions) => number` | Clamp and optionally snap a value, then normalize it to `0..1`. |
| `ratioToValue` | `(ratio: number, options: SliderOptions) => number` | Clamp a ratio to `0..1`, interpolate within the bounds, and optionally snap to the step grid. `1` reaches `max` even if it is off-grid. |
| `pointerToRatio` | `(point: SliderPointer, rect: SliderRect, options: PointerToRatioOptions) => number` | Convert pointer coordinates (`clientX`, `clientY`) and track geometry (`left`, `top`, `width`, `height`) to a clamped ratio, measuring from inline-start horizontally or the bottom vertically. |
| `sliderKey` | `(key: string, value: number, options: SliderKeyOptions) => number \| null` | Compute a new value for a slider key, or return `null` for an unrelated key. Right/Left follow `dir`; Up/Down increase/decrease. Home/End go to the bounds, and Page Up/Page Down move by `largeStep`. |
| `formatSliderValue` | `(value: number, options?: FormatSliderValueOptions) => string` | Format localized value text, defaulting to English; Arabic locales default to Arabic-Indic digits. Options accept `locale` and `Intl.NumberFormatOptions`. |

`SliderOptions` is `{ min: number; max: number; step?: number }`. The ratio helpers use continuous values when `step` is omitted. When `min === max`, `valueToRatio` returns `0` and `ratioToValue` returns `min`. Invalid bounds, a nonpositive or nonfinite `step`, or `NaN` as the value or ratio throw `RangeError`. `SliderKeyOptions` adds required `dir` and optional `largeStep`; unlike the ratio helpers, `sliderKey` defaults `step` to `1`. `PointerToRatioOptions` is `{ dir: Direction; orientation: SliderOrientation }`.

## Time input {#time-input}

Pure, Vue-free time-of-day helpers in `src/timeinput.ts` (they import only the `Intl` and bidi helpers) and the `useTimeInput` composable. See the [Time input guide](/guide/time-input) for every accepted form, the period words, and an Arabic appointment field.

| Export | Signature | Description |
| --- | --- | --- |
| `parseTimeInput` | `(text: string, options?: ParseTimeInputOptions) => ParseTimeInputResult` | Read a typed time into `{ ok: true, hour, minute, second, text24 }` or `{ ok: false, reason }` with `reason` `'empty'`, `'syntax'`, `'range'` or `'ambiguous'`. Removes bidi controls; reads Arabic-Indic, Persian and mixed digits, NBSP and narrow NBSP, the separators `:`, `٫` (U+066B) and `.`, compact `330` and `1530`, AM/PM with or without dots, `ص`/`م`, and period words from morning to night. Never throws. |
| `formatTimeOfDay` | `(time: TimeOfDay, options?: FormatTimeOfDayOptions) => string` | Write a time with `Intl.DateTimeFormat` in UTC: the locale's hour cycle unless `hour12` forces one, Arabic-Indic digits for Arabic locales unless the tag has `-u-nu-` (like `pageLabel`), seconds only when `time.second` is given, `24:00` on a 24-hour clock, wrapped in FSI … PDI unless `isolate: false`. `''` for an invalid time. |
| `stepTime` | `(time: TimeOfDay, options: StepTimeOptions) => Required<TimeOfDay>` | Move by `delta` steps of `step` (default `1`) minutes or hours on a grid from midnight. Minutes carry into the hour; an off-grid time snaps to the next grid point in the direction of travel. `wrap` (default `true`) wraps around midnight; `wrap: false` stops at the first or last grid point. |
| `useTimeInput` | `(text: TimeInputModel, options?: UseTimeInputOptions) => UseTimeInputReturn` | `value`, `isValid`, `error` and `inputAttrs` (`dir="auto"`, `aria-invalid`) computed refs, an `announcement` ref for an `aria-live` region, and `onBlur`/`onKeydown` handlers. The locale comes from `options.locale`, then the nearest `<RtlProvider>` or `createRtl()` locale, then `'en'`. No DOM access, so it is SSR-safe. |

```ts
import { formatTimeOfDay, parseTimeInput, stepTime } from 'vue-rtl-kit'

parseTimeInput('٣:٣٠ م') // { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('3.30') // { ok: true, hour: 3, minute: 30, second: 0, text24: '03:30' }
parseTimeInput('10:60') // { ok: false, reason: 'range' }
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: false }) // '٣:٣٠ م'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-MA' }) // '\u2068١٥:٣٠\u2069'
stepTime({ hour: 23, minute: 50 }, { unit: 'minute', delta: 1, step: 15, wrap: false }) // { hour: 23, minute: 45, second: 0 }
```

### Time input behavior

| Case | Result |
| --- | --- |
| Markers | `am`, `a.m.`, `a.m`, `AM` and `ص` are AM; `pm`, `p.m.` and `م` are PM; attached (`3pm`, `٣م`) or spaced. `12 AM` is `00:00`, `12 PM` is `12:00`, and `0` with a marker is read like `12` (the h11 clock). A marker on an hour above 12 is `'range'`. |
| Period words | Morning (`morning`, `صباحًا`, `الصبح`, `فجرًا`) is AM; noon (`noon`, `ظهرًا`) is PM except 10 and 11; afternoon (`afternoon`, `عصرًا`, `بعد الظهر`) and evening (`evening`, `مساءً`) are PM; night (`night`, `midnight`, `ليلًا`, `بالليل`) with 12 or 1–5 is early morning and with 6–11 is PM. Tashkeel and tatweel are ignored. |
| No marker | Hours 0–23 are 24-hour times. Under `hour12`, hours 13–23 and 0 still are; an hour 1–12 takes `defaultMeridiem` or is `'ambiguous'`. |
| Compact | Three or four digits are `H:mm` or `HH:mm` (`330`, `0930`, `1530`); five or six digits add seconds and need `allowSeconds`. |
| Range | Minutes and seconds above 59, hours above 23, and `24:00` without `allowEndOfDay` (or `24:01` with it) are `'range'`. Range is reported before ambiguity. |
| Syntax | A lone separator, a missing or one-digit minute (`3:`, `3:5`), seconds without `allowSeconds`, a marker on its own, and any other text are `'syntax'`. |
| Keyboard | ArrowUp/ArrowDown step `step` minutes, PageUp/PageDown one hour, both wrapping at midnight. Ignored while the text is not a time, during IME composition (`isComposing` or `keyCode` 229), with Alt, Ctrl, Meta or Shift, and for events already handled. |

## One-time codes and PINs {#otp}

Pure, Vue-free OTP and PIN helpers in `src/otp.ts` and the `useOtpInput` composable. Split code boxes always run left to right (`OTP_BOX_DIRECTION = 'ltr'`, `dir="ltr"` on the group container and each box) even on RTL pages. See the [One-time codes and PINs guide](/guide/otp) for real Arabic SMS examples and a split-box Vue form.

| Export | Signature | Description |
| --- | --- | --- |
| `OTP_BOX_DIRECTION` | `'ltr'` | Documented visual direction for split OTP and PIN boxes: always `'ltr'`, even inside RTL pages and forms. |
| `extractCode` | `(text: string, options?: ExtractCodeOptions) => string \| null` | Pull the first run of exactly `length` digits (default `6`) in any Unicode decimal digit system (`\p{Nd}`), allowing horizontal spaces, dashes, or bidi marks between digits; returns ASCII digits or `null` without throwing. |
| `normalizeCodeInput` | `(value: string, options?: NormalizeCodeInputOptions) => string` | Keep only allowed characters (digits, plus ASCII `A–Z`/`a–z` when `allowLetters: true`), convert every Unicode decimal digit system to ASCII, and cut to `length` when provided; never throws. |
| `useOtpInput` | `(model: OtpInputModel, options?: MaybeRefOrGetter<UseOtpInputOptions \| undefined>) => UseOtpInputReturn` | Manage `N` split inputs via `containerProps` and `boxes`: forwards focus on input, moves back on Backspace on an empty box, moves arrows in visual LTR order regardless of page direction, pastes anywhere via `extractCode`, sets `inputmode="numeric"`, `autocomplete="one-time-code"` on box 0, `dir="ltr"`, translated `aria-label` (`"Digit i of N"`), fires `onComplete` once, and is SSR-safe. |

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

## SMS segment counter {#sms-counter}

Import the helpers, composable, component, and types from `vue-rtl-kit`. The standalone functions do not import Vue. See the [SMS segment counter guide](/guide/sms-counter) for Vue examples and the supported punctuation replacements.

| Export | Signature | Description |
| --- | --- | --- |
| `smsInfo` | `(text: string) => SmsInfo` | Estimate standard SMS encoding, unit count, segments, and capacity. |
| `suggestGsm7` | `(text: string) => string` | Return a copy with known punctuation and space substitutions. Does not normalize the whole string or remove Arabic or unsupported characters. Run `smsInfo` on the result to check the encoding and count. |
| `useSmsCounter` | `(text: MaybeRefOrGetter<string>, options?: UseSmsCounterOptions) => UseSmsCounterReturn` | Return computed `info`, `overLimit`, and `label` for the draft. `overLimit` is `false` without a limit and otherwise checks whether `info.segments` exceeds `maxSegments`. |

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

- `units` counts GSM-7 septets (two for extension characters) or UTF-16 code units for `ucs2`. A raw escape (`U+001B`) is reserved, so it is not GSM-7 text. `forcing` lists each occurrence of a character that forces `ucs2`, in source order, with its zero-based UTF-16 `offset` in the original text.
- `perSegment` is 160 (single) or 153 (multipart) for `gsm7`, and 70 or 67 for `ucs2`. Packing keeps each extension escape pair and UTF-16 surrogate pair in the same segment. `remaining` counts unused capacity only in the last segment. Empty text is `gsm7` with 0 units and 0 segments; `perSegment` and `remaining` are both 160.
- The label includes the segment count and remaining units. `locale` takes precedence over the nearest `<RtlProvider>` locale, then the `createRtl()` locale, then `'en'`. Arabic locales use Arabic text; other locales use English text. The numbers use the resolved locale and the numbering system configured in `createRtl()`.

Import `SmsCounter` locally and pass the required `text: string` prop; optional props are `maxSegments?: number` and `locale?: string`. The default scoped slot receives `SmsCounterSlotProps` with no refs; without a slot the label is shown as text. A separate visually hidden, polite status starts empty and updates only when `segments` changes, including with a custom slot. Do not make the visible label live.

This estimates standard SMS only. Carrier and messaging-provider rules can vary; it does not measure push notification payloads.

## Formatting

| Export | Signature | Description |
| --- | --- | --- |
| `formatNumber` | `(value: number, options?: NumberFormatOptions) => string` | Format with `Intl.NumberFormat`. |
| `formatCurrency` | `(value: number, currency: string, options?: NumberFormatOptions) => string` | Format an ISO 4217 currency amount. |
| `formatNumberRange` | `(start: number \| bigint, end: number \| bigint, options?: NumberFormatOptions) => string` | Format a range with `Intl.NumberFormat` `formatRange`; collapses shared parts such as the currency symbol. Falls back to an isolated join without `formatRange`. |
| `formatDate` | `(value: Date \| number \| string, options?: DateFormatOptions) => string` | Format with `Intl.DateTimeFormat`. |
| `formatDateRange` | `(start: Date \| number \| string, end: Date \| number \| string, options?: DateFormatOptions) => string` | Format a range with `Intl.DateTimeFormat` `formatRange`; shared month/year parts are not repeated. Falls back to an isolated join without `formatRange`. |
| `formatDisplayName` | `(code: string, options: FormatDisplayNameOptions) => string` | Name a language, region, currency, script, calendar, or date-time field code with `Intl.DisplayNames`. Unknown or invalid codes return the code itself, or `''` with `fallback: 'none'`; never throws. |
| `formatList` | `(items: Iterable<string>, options?: ListFormatOptions) => string` | Join items with `Intl.ListFormat`; `isolate` wraps each item and the result. |
| `formatRelativeTime` | `(value: number, unit: Intl.RelativeTimeFormatUnit, options?: RelativeTimeFormatOptions) => string` | Format with `Intl.RelativeTimeFormat`; returns `''` for a non-finite value. |
| `formatPlural` | `(count: number, forms: PluralForms, options?: FormatPluralOptions) => string` | Pick the CLDR plural form with `Intl.PluralRules` and replace every `{count}` with `formatNumber(count, options)`; missing categories fall back to `forms.other`. Returns `''` for an empty `forms.other` or when `Intl.PluralRules` is unavailable. |
| `parseNumber` | `(text: string, options?: ParseNumberOptions) => number` | Inverse of `formatNumber`: read a number written with the locale's digits and separators. Returns `NaN` for empty or invalid text; never throws. |
| `transliterateDigits` | `(text: string, to: 'latn' \| 'arab' \| 'arabext') => string` | Convert only digits in an existing string. |
| `withNumberingSystem` | `(locale: string, numberingSystem?: NumberingSystem) => string` | Add a Unicode `-u-nu-` locale extension. |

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

`formatPlural` selects the category with `Intl.PluralRules` for the locale — Arabic uses all six (`zero`, `one`, `two`, `few`, `many`, `other`), so `11` is `many`, not `few` — and `type: 'ordinal'` switches to ordinal rules (English `1st`, `2nd`, `3rd`). `NaN`, `Infinity`, negative, and fractional counts select the category the rules report without throwing. See [Plural forms](/guide/use-format#plural-forms).

`formatDateRange` and `formatNumberRange` call `Intl.DateTimeFormat.prototype.formatRange` and `Intl.NumberFormat.prototype.formatRange`, so ranges use the locale's range separator and collapse shared parts (`٣–٥ مارس ٢٠٢٤`, one `ج.م.` for an Arabic price range) instead of joining two formatted values with a hyphen. They take the same options as `formatDate` / `formatNumber`, share their formatter caches, and are bound on `useFormat()`. A reversed range (`start` greater than `end`) formats as given, like `Intl`. An invalid date or non-finite number throws a `TypeError` in development and returns `''` in production. Without `formatRange` in the runtime, both ends are formatted and joined with the locale's range separator, each end wrapped in a first-strong isolate (FSI ... PDI). See [Date and number ranges](/guide/use-format#ranges).

`formatDisplayName` names codes in the locale's own words — `العربية` instead of `Arabic`, `مصر` instead of `Egypt` — so language and country pickers stay localized. `type` is required; `style` (`'long' | 'short' | 'narrow'`) and `languageDisplay` (`'dialect' | 'standard'`) are forwarded to `Intl.DisplayNames`. Unknown codes return the code itself (`fallback: 'code'`, the default) or `''` (`fallback: 'none'`); invalid codes and runtimes without `Intl.DisplayNames` return the same fallback instead of throwing. On older runtimes whose `Intl.DisplayNames` ignores `fallback: 'none'`, a name that equals its code (for example `second` in English or `US` with `style: 'narrow'`) cannot be told apart from an unknown code, so it also returns `''`. See [Display names](/guide/use-format#display-names).

`parseNumber` reads its group separator, decimal separator, and minus sign from `Intl.NumberFormat` `formatToParts()` for `locale` and `numberingSystem` (default `'en'`), cached per locale tag. It accepts Western, Arabic-Indic, and Persian digits, ignores bidi marks, isolates, and spaces, accepts `-` or U+2212 as minus and a leading `+`, and divides by 100 for a trailing `%` or `٪`. Group separators are accepted only between digits of the integer part. See [Parsing numbers](/guide/use-format#parsing-numbers) for the full rules.

## Hijri dates {#hijri}

`toHijri`, `fromHijri`, `hijriMonthLength`, and `formatHijri` are pure, Vue-free conversions over `Intl.DateTimeFormat`; `useHijriDate` adds reactive computed refs. No Hijri month table is shipped. The default `islamic-umalqura` calendar is limited to the 1300 to 1600 AH range that has curated ICU data; `islamic-civil` and `islamic-tbla` work from year 1 AH to the ECMAScript `Date` limit. See the [Hijri dates guide](/guide/hijri) for dual-date examples and the calendar range.

| Export | Signature | Description |
| --- | --- | --- |
| `toHijri` | `(value: HijriDateInput, options?: HijriOptions) => HijriParts \| null` | Convert a Gregorian `Date`, timestamp, or ISO string to `{ year, month, day, monthName, weekday }` in the selected calendar using the local calendar day. Returns `null` for an invalid date, a date before year 1 AH, or - for `islamic-umalqura` - a Hijri year outside 1300 to 1600 AH. |
| `fromHijri` | `(year: number, month: number, day: number, options?: HijriOptions) => Date` | Return the Gregorian `Date` at local midnight. A bounded binary search over `Intl` output finds the day, so no table is involved. Throws `RangeError` for day 30 in a 29-day month, for an Umm al-Qura year outside 1300 to 1600 AH, or for a year outside the `Date` range. |
| `hijriMonthLength` | `(year: number, month: number, options?: HijriOptions) => number` | Return `29` or `30`, read from the same `Intl` calendar data. For `islamic-umalqura`, a year outside 1300 to 1600 AH throws `RangeError`. |
| `formatHijri` | `(value: HijriDateInput, options?: HijriFormatOptions) => string` | Format a date with `dateStyle: 'short' \| 'medium' \| 'long' \| 'full'`, the locale's month name and era suffix, and `'latn'` or `'arab'` digits. Returns `''` for an invalid date or an Umm al-Qura date outside 1300 to 1600 AH. |
| `useHijriDate` | `(date: MaybeRefOrGetter<HijriDateInput \| null \| undefined>, options?: MaybeRefOrGetter<UseHijriDateOptions \| undefined>) => UseHijriDateReturn` | Return `parts` and `formatted` computed refs following the date, the nearest `<RtlProvider>` or `createRtl()` locale, and the numbering system configured in `createRtl()` (single value or per-locale map; an explicit `numberingSystem` option wins), plus reactive calendar/style options. Invalid or out-of-range dates give `null` parts and `''`; SSR-safe. |
| `DEFAULT_HIJRI_CALENDAR` | `'islamic-umalqura'` | The default calendar. |
| `HIJRI_CALENDARS` | `readonly HijriCalendar[]` | `['islamic-umalqura', 'islamic-civil', 'islamic-tbla']`. |

```ts
export type HijriCalendar = 'islamic-umalqura' | 'islamic-civil' | 'islamic-tbla'
export type HijriDateInput = Date | number | string
export type HijriStyle = 'short' | 'medium' | 'long' | 'full'

export interface HijriOptions {
  calendar?: HijriCalendar // Default: 'islamic-umalqura'
}

export interface HijriParts {
  year: number
  month: number   // 1 (Muharram) to 12 (Dhu al-Hijjah)
  day: number     // 1 to 30
  monthName: string // English, e.g. 'Ramadan'
  weekday: string   // English, e.g. 'Monday'
}

export interface HijriFormatOptions {
  locale?: string
  style?: HijriStyle // Default: 'long'
  numberingSystem?: NumberingSystem
  calendar?: HijriCalendar // Default: 'islamic-umalqura'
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

toHijri(new Date(2024, 2, 11)) // 1445-09-01, Ramadan
fromHijri(1445, 9, 1) // 11 March 2024, local midnight
fromHijri(1446, 1, 1) // 7 July 2024
hijriMonthLength(1445, 8) // 29
formatHijri(new Date(2024, 2, 11), { locale: 'ar', style: 'long' }) // '١ رمضان ١٤٤٥ هـ'
```

## Islamic occasions {#occasions}

`occasionsInYear`, `occasionOn`, `nextOccasion`, and `ramadanInfo` give the Gregorian dates of Ramadan, the two Eids, and seven other occasions from one frozen table; `useOccasions` adds computed refs that change at local midnight. Every date is computed through `toHijri`, `fromHijri`, and `hijriMonthLength`. The four functions are pure and Vue-free, have no DOM access, and never throw. The dates are calculated and can differ by a day from the local moon sighting; `offsetDays` follows an announcement. See the [Islamic occasions guide](/guide/occasions).

| Export | Signature | Description |
| --- | --- | --- |
| `ISLAMIC_OCCASIONS` | `readonly IslamicOccasion[]` | The frozen table of ten occasions, in Hijri date order. |
| `occasionsInYear` | `(gregorianYear: number, options?: OccasionOptions \| null) => OccasionRange[]` | Every occasion with at least one day in the Gregorian year, sorted by `start`, from all Hijri years that overlap it. A year can hold the same occasion twice, and a range that crosses 1 January is returned whole in both years. Returns `[]` for a year that is not an integer or that the calendar cannot represent. |
| `occasionOn` | `(date: HijriDateInput \| null \| undefined, options?: OccasionOptions \| null) => OccasionRange[]` | The occasions that cover the local calendar day, in table order. Returns `[]` for an invalid date. |
| `nextOccasion` | `(date: HijriDateInput \| null \| undefined, options?: NextOccasionOptions \| null) => NextOccasion \| null` | The next occasion to start on or after the day, with the whole days until its `start`. An occasion that is already running is skipped; `includeToday: false` also skips one that starts on the day. Returns `null` for an invalid date or when nothing is left to find. |
| `ramadanInfo` | `(date: HijriDateInput \| null \| undefined, options?: OccasionOptions \| null) => RamadanInfo \| null` | The day of Ramadan, the days left, the last ten days, and the three days of Eid al-Fitr. `ids` is not used. Returns `null` for an invalid date. |
| `useOccasions` | `(date?: MaybeRefOrGetter<HijriDateInput \| null \| undefined>, options?: MaybeRefOrGetter<UseOccasionsOptions \| null \| undefined>) => UseOccasionsReturn` | Computed `today`, `next`, and `ramadan` for a date ref or getter. A getter is read again at local midnight by a timer that starts only in a browser inside an effect scope and is cleared when the scope is disposed. Without `date` it follows the device clock. |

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

`start` and `end` are at local noon, so a DST change never moves the day, and `end` is the last day itself. `offsetDays` moves the whole calendar; it does not change the length of a month. The default `islamic-umalqura` calendar covers 1300 to 1600 AH (November 1882 to November 2174); outside it the functions return `[]` or `null`.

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

## Date range selection {#date-range}

Pure helpers in `src/daterange.ts`, the SSR-safe `useDateRange` composable reusing `buildMonthGrid` and `moveFocus`, and the `RangeCalendar` component with a `cell` slot, logical CSS properties, and no `v-html`. See the [date range guide](/guide/date-range).

| Export | Signature | Description |
| --- | --- | --- |
| `rangeSelect` | `(state: DateRangeInput \| null \| undefined, clicked: CalendarDateInput, opts?: RangeSelectOptions) => RangeSelectResult` | Advance selection: first click sets `start`, second sets `end` (swapping if earlier), third starts over. Rejects `invalid`, `before-min`, `after-max`, `disabled`, `crosses-disabled`, and `max-days`. Never returns `end` before `start`. |
| `rangeCellState` | `(date: CalendarDateInput, range: RangeCellStateInput \| null \| undefined) => RangeCellState` | Returns `'start' \| 'end' \| 'single' \| 'between' \| 'preview' \| 'none'`. Normalizes reversed endpoints. |
| `rangeEdges` | `(cellState: RangeCellState, dir?: Direction, radius?: string) => RangeEdges` | Returns `{ roundInlineStart, roundInlineEnd, dir, style }` with logical border-radius properties. |
| `rangePresets` | `(opts?: RangePresetsOptions) => RangePresetsMap` | Returns `today`, `yesterday`, `last7`, `thisWeek`, `lastWeek` (country week start), `thisMonth`, and `lastMonth` for Gregorian and Hijri calendars (including 29-day Hijri months). |
| `rangePresetLabel` | `(id: RangePresetId, locale?: string) => string` | Returns Arabic or English preset labels. |
| `rangeAnnouncement` | `(range: DateRangeInput \| null \| undefined, opts?: RangeAnnouncementOptions) => string` | Screen-reader phrase with inclusive day count via `Intl` and Arabic plural forms. |
| `useDateRange` | `(options: UseDateRangeOptions) => UseDateRangeReturn` | Returns `weeks`, `cellProps(cell)`, `onKeydown` (`moveFocus` + Escape drops a half pick), `onHover`, `onPointerLeave`, `applyPreset`, `announcement`, `prevMonth`, `nextMonth`, `title`, `weekdayNames`, `gridAttrs`, `presets`, `focused`, `hovered`, and `lastRejected`. |
| `RangeCalendar` | Component | Props `modelValue`, `calendar`, `country`, `dir`, `min`, `max` (plus optional `locale`, `disabled`, `maxDays`, `month`, `today`, `hijriCalendar`, `fixedWeeks`); `cell` slot; logical properties only; no `v-html`. |

## Calendar grid {#calendar-grid}

`buildMonthGrid` lays out one Gregorian or Hijri month as weeks of seven cells that carry both dates, `moveFocus` returns the day a key moves to in an LTR or RTL grid, and `useCalendarGrid` holds the focused day, the selection and the ARIA attributes of a `<table role="grid">`. The module contains no calendar data: Hijri dates and month lengths come from [`toHijri`, `fromHijri` and `hijriMonthLength`](#hijri), and the first day of the week and the weekend from [`getFirstDayOfWeek` and `getWeekend`](#workweek). `buildMonthGrid` and `moveFocus` import nothing from Vue. See the [calendar grid guide](/guide/calendar-grid) for a complete date picker table.

| Export | Signature | Description |
| --- | --- | --- |
| `buildMonthGrid` | `(options: MonthGridOptions) => CalendarCell[][]` | Return the weeks of one month, each of seven cells, from the first day of the country's week. `month` is `1` to `12` in both calendars. A month takes four to six weeks; `fixedWeeks` always returns six. The leading and trailing days of the neighbouring months have `inMonth: false`. Throws `RangeError` for a month outside `1` to `12`, a non-integer year, a `firstDayOfWeek` outside `0` to `6`, an unknown calendar, or a Hijri month the chosen Hijri calendar cannot represent. |
| `moveFocus` | `(date: CalendarDateInput, key: CalendarGridKey \| string \| CalendarKeyEventLike, options: MoveFocusOptions) => Date \| null` | Return the day a key moves to, at local midnight, clamped to `min` and `max`. The result is typed `Date` when `key` is a `CalendarGridKey`. Left and Right move a day and are swapped in `dir: 'rtl'`; Up and Down move a week; Home and End go to the first and last day of the week; PageUp and PageDown move a month of `calendar`, and with Shift a year, clamping the day to the length of the target month. Returns `null` for any other key, for Shift with a key other than PageUp and PageDown, and while Ctrl, Alt or Meta is held. Throws `RangeError` when `date` is not a date. |
| `useCalendarGrid` | `(options: UseCalendarGridOptions) => UseCalendarGridReturn` | Reactive state for a date picker month grid: `weeks`, `title`, `weekdayNames`, `focused`, `selected`, `gridAttrs`, `select(date)`, `onKeydown(event)`, `nextMonth()` and `prevMonth()`. Exactly one cell has `tabindex="0"` (roving tabindex). Follows the nearest `<RtlProvider>` or `createRtl()` locale, direction and numbering system, and without one takes the direction of its `locale`; sets no timers or listeners and reads no DOM until a key is pressed, a day is selected or the month is changed, so it is SSR-safe. |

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

Bind `gridAttrs` and `onKeydown` to the `<table>` and `cell.attrs` to each `<td>`. `select()` writes a `Date` at local midnight to a writable `modelValue` and calls `onSelect`; Enter and Space select the focused day. ArrowLeft and ArrowRight follow the `dir` option, then the nearest direction scope, then the direction of the `locale` option (`'ar-SA'` is right-to-left, with no DOM to measure), and only without all three the direction the table is rendered in. `gridAttrs.dir` carries the same direction, so server HTML has `dir="rtl"` for an Arabic grid. `nextMonth()`, `prevMonth()` and `select()` keep DOM focus on the focused day when its cell had it. Where a Hijri month or year move would leave the calendar's range, the move is made in Gregorian months.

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

## Arabic date phrases {#date-phrases}

`parseArabicDatePhrase(text: string, options?: ArabicDatePhraseOptions): ArabicDatePhraseResult` is a Vue-free parser for a supported Arabic date, time, or range embedded in a string. It selects the leftmost word-bounded match and prefers the longest phrase at the same start; a day can include a following time. See the [Arabic date phrases guide](/guide/date-phrases) for supported forms, including Gulf `بكرا` (tomorrow), clock expressions such as `الساعة ٩ إلا ربع صباحًا`, and day-period ranges such as `الليلة`.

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

`matched` is the exact original substring. `rest` consists of the trimmed original text on each side of it, joined with one space if both sides are nonempty. `date` is the start instant; `end` is `null` for single days and times, or the exclusive end of a range. A single day starts at midnight in the selected zone.

| Option | Type | Default and behavior |
| --- | --- | --- |
| `now` | `Date` | The current instant; interpreted in `timeZone`. |
| `timeZone` | `string` | The runtime time zone. Pass an IANA zone for consistent calendar dates across environments. |
| `weekStart` | `Weekday` | `1` (Monday); `0` is Sunday, through `6` for Saturday. Applies to this/next/last weekdays and week edges. |
| `dialects` | `readonly ('msa' \| 'eg' \| 'gulf')[]` | All three by default. Shared vocabulary is available in every dialect. |
| `hijri` | `boolean` | `false`. Set to `true` to parse Umm al-Qura month names, optionally with a preceding day number and a trailing year number. |

`useArabicDatePhrase(text, options?)` accepts a value, ref, or getter for both the text and the options object. The options can contain plain values, and `locale` controls the preview (default `'ar'`). It returns `result`, `date`, and `preview` as computed refs. On failure `result.value` is `{ ok: false }`, `date.value` is `null`, and `preview.value` is `''`.

## Plural counts {#plural-counts}

Pure, Vue-free count messages over `Intl.PluralRules`. They pick a form by CLDR category, fill its `{n}` placeholder with `formatNumber()` output, and isolate that number so it keeps its place in RTL text. See the [plural counts guide](/guide/plural) for a cart example.

| Export | Signature | Description |
| --- | --- | --- |
| `pluralCategory` | `(n: number, locale?: string) => PluralCategory` | The CLDR category. Uses `Math.abs(n)`, so `-3` is `few` in Arabic like `3`; `NaN`, `Infinity` and non-numbers return `'other'` without throwing. |
| `pickForm` | `(n: number, forms: PluralForms, locale?: string) => string` | The selected form with `{n}` left in place. A missing category falls back to `forms.other`; an empty `forms.other` returns `''`. |
| `formatCount` | `(n: number, forms: PluralForms, options?: FormatCountOptions) => string` | The selected form with every `{n}` replaced by `formatNumber(n, options)`. Isolation defaults to `true`; `type: 'ordinal'` switches the rules. Bad counts use `other` and the raw value, without throwing. |
| `usePluralize` | `(forms: MaybeRefOrGetter<PluralForms \| null \| undefined>) => UsePluralizeReturn` | A callable bound `formatCount` plus `pickForm`, a computed `form` helper and the bound `numberingSystem`. `forms` accepts a value, ref or getter. Follows the nearest provider locale and the root numbering system; SSR-safe. |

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

The `forms` object is keyed by `zero`, `one`, `two`, `few`, `many` and `other`; only `other` is required. Arabic uses all six: `0` is `zero`, `1` `one`, `2` `two`, `3`–`10` (and `103`–`110`) `few`, `11`–`99` (and `111`–`199`) `many`, and `100`, `101`, `102`, fractions and the rest `other`. A category without a form falls back to `other`. `formatCount` accepts the shared `locale`, `numberingSystem`, `isolate` and `Intl.NumberFormatOptions`, plus `type: 'cardinal' | 'ordinal'`; `numberingSystem` supports `'latn'`, `'arab'`, `'arabext'` and the other CLDR identifiers. The placed number is isolated by default (FSI ... PDI); pass `isolate: false` to disable it or a direction to choose LRI/RLI.

## Ordinal formatting {#format-ordinal}

`formatOrdinal(value: number, options?: FormatOrdinalOptions): string` is a standalone, Vue-free import. It is not part of `useFormat()`.

```ts
export type OrdinalGender = 'masculine' | 'feminine'
export type OrdinalStyle = 'words' | 'numeric'

export interface FormatOrdinalOptions {
  locale?: string          // Default: 'en'
  gender?: OrdinalGender   // Default: 'masculine'
  style?: OrdinalStyle     // Default: 'words'
  definite?: boolean       // Default: true
  numberingSystem?: string // Default: the locale's Intl numbering system
}
```

Arabic (`ar` and `ar-*`) spells out 1–100, for example `الثاني` or `الحادية والعشرون`. In indefinite masculine forms, kasratan (`U+064D`) replaces the final `ي` in `ثانٍ` and in compounds such as `حادٍ وعشرون` and `ثانٍ وعشرون`, but not in the teens (`ثاني عشر`). Above 100, or with `style: 'numeric'`, the article marker `الـ` precedes the localized digits (`الـ ١٠١`). `gender` and `definite` affect only Arabic words. English, Persian, and Hebrew have numeric forms (`21st`, `۱۵ام`, `ה־15`); other locales use `Intl.NumberFormat` alone. For an empty or malformed locale tag, the formatter tries the base language if available, then English number formatting. The value must be a positive integer. Invalid values throw `TypeError` in development and return `''` in production. See [Formatting ordinals](/guide/format-ordinal) for examples and sources.

## Arabic web fonts {#fonts}

Import from `vue-rtl-kit` in Vue or Nuxt. Only `useArabicFont` requires Vue. See the [fonts guide](/guide/fonts) for file preparation and examples.

| Export | Signature | Description |
| --- | --- | --- |
| `arabicFontStack` | `(primary: string \| readonly string[], options?: ArabicFontStackOptions) => string` | CSS family list. Defaults: `system: true`, `quoteNames: true`, `generic: 'sans-serif'`. A literal family named `serif` stays quoted. |
| `arabicFontFaceCss` | `(options: ArabicFontFaceOptions) => string` | Takes `family`, `files: readonly ArabicFontFile[]`, `display` (default `swap`), `subset` (`arabic` by default, `arabic-latin` or `none`) and optional `fallback`. |
| `fontFallbackMetrics` | `(metrics: FontMetrics, fallbackMetrics: FontMetrics) => FontFallbackMetrics` | Numeric percentages `sizeAdjust`, `ascentOverride`, `descentOverride`, `lineGapOverride`. Pass as `fallback: { family: 'Tahoma', ...metricsResult }`. |
| `detectFontSupport` | `(family: string, options?: DetectFontSupportOptions) => Promise<FontSupportResult>` | Returns `{ loaded, via }`. Tries `document.fonts.load` (`fontfaces`), otherwise `check`, otherwise `none`. Defaults: `text: 'مرحبا بالعالم'`, `timeout: 3000` ms. |
| `useArabicFont` | `(options: UseArabicFontOptions) => UseArabicFontReturn` | Face, stack and detection options plus `preload?: boolean` (default `false`). Returns `stack`, `css`, read-only `ready` ref, `head` for `useHead(head)` and a flat `headTags: FontHeadTag[]` list. |

Each file has `src`, optional `weight` (default `400`, including variable ranges like `'100 900'`), `style` (`normal`, `italic`, `oblique`) and `format` (`woff2`, `woff`, `truetype`, `opentype`). Sources sharing weight and style form one rule. Empty names or URLs, braces, semicolons or line breaks throw `TypeError`. `FontMetrics` uses `unitsPerEm`, `ascent`, `descent`, `lineGap` and `xWidthAvg` in font units. SSR returns the same tags as the client with `ready` initially false; the composable does not insert tags.

## Arabic text to speech {#speech}

| Export | Signature | Description |
| --- | --- | --- |
| `pickArabicVoice` | `<T extends ArabicVoiceLike>(voices: readonly T[] \| undefined, options?: PickArabicVoiceOptions) => T \| null` | Return a voice from the supplied list, or `null` for `undefined` or a list with no Arabic voice. Only `lang: string` is required; `name` and `localService` are optional. |
| `prepareForSpeech` | `(text: string, options?: PrepareForSpeechOptions) => string[]` | Return nonempty utterance strings (`[]` if no text remains). Does not start playback. |
| `MAX_SPEECH_CHUNK_LENGTH` | `120` | Maximum length of each prepared utterance, measured in UTF-16 code units (`chunk.length`). |
| `useArabicSpeech` | `(options?: UseArabicSpeechOptions) => UseArabicSpeechReturn` | Accepts `locale`, `rate` and `pitch` (both default `1`), and an optional `voice: SpeechSynthesisVoice`. Returns read-only refs `supported`, `voices`, `missingArabicVoice`, `speaking`, `paused` and methods `speak(text: string)`, `pause()`, `resume()`, `stop()`. |

**Voice selection.** `pickArabicVoice` considers only `ar` and `ar-*` voices. Only an exact match for an explicit `locale` outranks `prefer`. Tags ignore case and treat `_` as `-`. With no requested locale or no exact match, all Arabic locales rank equally. Within a tier, `prefer` (`'female'`, `'male'`, `'local'`, or `'remote'`) uses name or service metadata; remaining ties keep input order. A `voice` override in `useArabicSpeech` must be an available Arabic voice; otherwise the controller uses the ranked Arabic match, if any.

**Text preparation.** `prepareForSpeech` removes emoji, tatweel and bidi controls, preserving vowel marks unless `keepTashkeel: false`. Both number modes expand standalone abbreviations (`د.`, `أ.د.`, `ص.ب.`) and use Arabic names for uppercase currency codes such as `SAR` when `Intl.DisplayNames` provides one.

- `numbers: 'words'` (default) spells signed and grouped numbers with `numberToArabicWords`. It reads fractional digits, leading-zero integers and integers over 15 digits one digit at a time. Numbers touching Latin letters (e.g. `A42`) are left alone. Both `%` and `٪` become `بالمئة`. Gregorian dates (`YYYY-MM-DD` or `DD/MM/YYYY`) use a month name from `Intl.DateTimeFormat` for the formatting `locale` (default `'ar-SA'`).
- `numbers: 'digits'` converts Arabic-Indic and Persian digits to ASCII without spelling them out; date notation and numeric separators are otherwise unchanged.

Short adjacent clauses, sentences and lines share an utterance when they fit. On overflow, the split prefers punctuation or a newline, then a word boundary; a single overlong token is split to fit.

**Playback state.** `supported` is `false` during SSR. Components check for both `speechSynthesis` and `SpeechSynthesisUtterance` after mount; a standalone Vue `effectScope()` or scoped store initializes immediately on the client. `voices` tracks the full `getVoices()` list. A new `speak` replaces the previous request. An empty list makes `speak` wait for `voiceschanged`, even with an explicit `voice`. The read-only boolean ref `missingArabicVoice` is `true` only when speech is supported and a nonempty list has no Arabic voice. Such a request is not played; retry after an installed Arabic voice appears. Component unmount or scope disposal removes the listener and stops this instance's speech. Native cancel, pause and resume affect the shared browser synthesizer. See the [speech guide](/guide/speech) for a read-aloud button and device limitations.

## Arabic words (tafqit) {#arabic-words}

Pure, Vue-free Arabic number and currency spell-out helpers plus a reactive Vue composable. See [Arabic words (tafqit)](/guide/words) for grammar details and examples.

| Export | Signature | Description |
| --- | --- | --- |
| `numberToArabicWords` | `(value: number \| bigint, options?: NumberToArabicWordsOptions) => string` | Spell an integer within `±999_999_999_999_999` in Modern Standard Arabic nominative words. Throws `RangeError` for non-finite, fractional, or out-of-range inputs. |
| `amountToArabicWords` | `(value: number \| bigint \| string, options: AmountToArabicWordsOptions) => string` | Spell a monetary amount with major and minor currency units rounded half away from zero without floating-point drift. Supports `SAR`, `AED`, `EGP`, `KWD`, `BHD`, `OMR`, `QAR`, `JOD`, `USD`, and `EUR`. Throws `RangeError` for invalid, out-of-range, or unsupported currency inputs. |
| `useArabicWords` | `(value: MaybeRefOrGetter<ArabicWordsInput>, options?: MaybeRefOrGetter<UseArabicWordsOptions \| undefined>) => ComputedRef<string>` | Reactive Vue composable wrapping `numberToArabicWords` and `amountToArabicWords`. Returns `''` for `null`, `undefined`, empty, or invalid input; SSR-safe. |
| `parseArabicNumberWords` | `(text: string, options?: ParseArabicNumberWordsOptions) => ParseArabicNumberWordsResult` | Parse a leading Arabic number phrase (MSA plus Egyptian/Gulf spoken forms by default) into `{ ok, value, matched, rest }`, or `{ ok: false, reason }`. Never throws. See the [parsing guide](/guide/number-words-parse). |
| `parseArabicAmount` | `(text: string, options?: ParseArabicAmountOptions) => ParseArabicAmountResult` | Parse an Arabic monetary amount using the currency names of `amountToArabicWords` into `{ ok: true, value, currency, minor, matched, rest }`, or `{ ok: false, reason }`. A bare unit resolves to the first built-in currency that uses it. Never throws. |
| `useArabicNumberWords` | `(text: MaybeRefOrGetter<string \| null \| undefined>, options?: MaybeRefOrGetter<UseArabicNumberWordsOptions \| undefined>) => UseArabicNumberWordsReturn` | Reactive Vue composable wrapping both parsers: computed `value`, `amount` and `error`; SSR-safe. |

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
  gender?: ArabicWordsGender // Default: 'masculine'
  negativePrefix?: string    // Default: 'سالب'
  hundredAlef?: boolean      // Default: false ('مئة' vs 'مائة')
}

export interface AmountToArabicWordsOptions {
  currency: ArabicCurrencyCode
  only?: boolean             // Default: true ('فقط ... لا غير')
  negativePrefix?: string    // Default: 'سالب'
  hundredAlef?: boolean      // Default: false
}

export type ArabicWordsInput = number | bigint | string | null | undefined
export type UseArabicWordsOptions = NumberToArabicWordsOptions | AmountToArabicWordsOptions
```

## Environment

| Export | Signature | Description |
| --- | --- | --- |
| `isClient` | `boolean` | `true` when both `window` and `document` exist. |
| `isServer` | `boolean` | The inverse of `isClient`. |

## Core types

### Direction and locale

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

`persist` (default `false`) saves the locale in the browser on every `setLocale()` and restores it on the next `createRtl()`, under the `persistKey` storage key (default `'rtl-locale'`). Only a configured locale is restored — with no `locales`, any tag `Intl.getCanonicalLocales` accepts — and a pinned `dir` stays pinned. Storage errors are ignored, nothing runs at import time or on the server, and `dispose()` stops the writes. The cookie mode uses `path=/`, `SameSite=Lax`, a one-year `max-age`, and an encoded name and value. The Nuxt module excludes both options and persists through its own `cookie` option instead.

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

### DirectionState and DirectionStateOptions

```ts
type DirectionState = Omit<DirectionContext, 'isRoot'>

interface DirectionStateOptions {
  dir: Direction
  locale: string
  locales?: LocaleMap
  pinned?: boolean
}
```

## Composable types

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

### UseInlineScrollOptions and UseInlineScrollReturn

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

### Format option types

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

## Bidirectional text type

```ts
interface BidiRun {
  text: string
  dir: Direction
  isolated: boolean
  hasStrong: boolean
}
```

## Logical style types

```ts
type LogicalArrow = 'next' | 'previous' | 'first' | 'last' | 'up' | 'down'

interface LogicalStyleOptions {
  size?: boolean
  values?: boolean
  shorthands?: boolean
}

type StyleObject = Record<string, string | number | undefined>
```

## Inline scroll types

```ts
interface ScrollInlineOptions {
  behavior?: ScrollBehavior
}

interface ScrollInlineEdges {
  atStart: boolean
  atEnd: boolean
}
```

## Search types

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

## Tag types

```ts
type TagKind = 'hashtag' | 'mention'

interface TagMatch {
  start: number // UTF-16 offset of the sign
  end: number // UTF-16 offset after the last tag character
  kind: TagKind
  value: string // the tag without its sign
  raw: string // the tag with its sign
}

interface TagRange {
  start: number
  end: number
}

interface TagOptions {
  kinds?: readonly TagKind[] | null // default ['hashtag', 'mention']
  maxLength?: number | null // default 100; Infinity removes the limit
  ignore?: readonly TagRange[] | null // ranges to skip, such as URL spans
}

interface TagSegmentsOptions extends TagOptions {
  isolate?: boolean | null // default true
}

interface TagSegment {
  type: 'text' | 'tag'
  text: string // plain text; a tag carries its sign and its isolate pair
  kind?: TagKind // tags only
  key?: string // tags only: the normalizeTag key
  dir?: Direction // tags only: from the first strong letter of the value
}

interface UseTagsReturn {
  tags: ComputedRef<TagMatch[]>
  segments: ComputedRef<TagSegment[]>
  keys: ComputedRef<Map<string, number>>
}
```

## Directive types {#directive-type}

## Truncation types

```ts
interface TruncateOptions {
  ellipsis?: string // default '…' (U+2026); counts inside maxLength
  unit?: 'grapheme' | 'word' // default 'grapheme'
  locale?: string // BCP 47 locale for Intl.Segmenter; invalid tags fall back to the runtime default
  isolate?: boolean // default false; wrap the result in FSI ... PDI
}
```

## Slug types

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

## Layout types

```ts
type KeyboardLayout = 'us' | 'ar'

interface ConvertLayoutOptions {
  from: KeyboardLayout // required: the layout the text was typed with
  to: KeyboardLayout // required: the layout the text was meant for
}

interface GuessLayoutMistakeOptions {
  minLength?: number // default 3; below it the text is not examined at all
  words?: readonly string[] // application vocabulary, matched as whole words
}

interface LayoutMistake {
  mistaken: boolean
  from: KeyboardLayout
  to: KeyboardLayout
  converted: string // the conversion when mistaken, the original text otherwise
  score: number // confidence in [0, 1]; a mistake needs 0.6 or more
}

interface UseLayoutFixReturn {
  mistaken: ComputedRef<boolean>
  suggestion: ComputedRef<string> // '' while there is no mistake
  apply: () => string
}
```

## Romanize types

```ts
type RomanizeScheme = 'icao' | 'simple'

interface RomanizeOptions {
  scheme?: RomanizeScheme // default 'simple'
}
```

## Initials types

```ts
interface InitialsResult {
  text: string // the chosen letters joined with the separator, ready to render
  letters: string[] // the chosen initial letters, in reading order, each upper-cased
  dir: 'rtl' | 'ltr' // 'rtl' when the first chosen letter is an Arabic-script letter
}

interface InitialsOptions {
  max?: number // default 2; a non-finite number or one below 1 falls back to 2
  separator?: string // default the zero width non-joiner between Arabic letters, '' otherwise
  skipWords?: ReadonlySet<string> // default INITIALS_SKIP_WORDS, matched whole-word and lower-cased
}

interface UseInitialsOptions<T> extends InitialsOptions {
  palette?: readonly T[] // colors color answers from; missing or empty falls back to the bucket index
}

interface UseInitialsReturn<T> {
  initials: ComputedRef<InitialsResult>
  dir: ComputedRef<InitialsResult['dir']>
  color: ComputedRef<T | number>
}
```

## Arabic name types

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

## Duration types

```ts
type DurationUnit = 'years' | 'months' | 'weeks' | 'days' | 'hours' | 'minutes' | 'seconds' | 'milliseconds'
type DurationInput = Partial<Record<DurationUnit, number>>
type DurationStyle = 'long' | 'short' | 'narrow' | 'digital'

interface FormatDurationOptions {
  locale?: string // default 'en'; a malformed tag falls back to its language, then to 'en'
  style?: DurationStyle // default 'long'
  numberingSystem?: string // default: the digits of the locale; an unknown one falls back to 'latn'
  largestUnit?: DurationUnit // default 'days' for a number, the largest non-zero field for an object
  smallestUnit?: DurationUnit // default 'milliseconds'; also the unit a zero duration is written in
  maxUnits?: number // an integer of at least 1
}
```

## Phone types

```ts
type PhoneRegion = 'SA' | 'AE' | 'KW' | 'QA' | 'BH' | 'OM' | 'EG' | 'JO'
type PhoneType = 'mobile' | 'fixed'
type PhoneInvalidReason = 'empty' | 'letters' | 'length' | 'prefix' | 'region'

interface NormalizePhoneOptions {
  defaultRegion?: PhoneRegion // region assumed when input has no + or 00 prefix
}

interface ValidatePhoneOptions {
  regions?: readonly PhoneRegion[] // restrict accepted regions; a 1-item list also acts as defaultRegion
  mobileOnly?: boolean // default false; reject fixed-line numbers when true
  defaultRegion?: PhoneRegion
}

interface PhoneValidationResult {
  valid: boolean
  e164: string // canonical E.164 when valid (e.g. '+966501234567'), or ''
  region?: PhoneRegion
  type?: PhoneType
  reason?: PhoneInvalidReason
}

interface FormatPhoneOptions {
  locale?: string // default 'en'
  numberingSystem?: string // 'latn', 'arab', 'arabext', or any CLDR numbering system
  isolate?: boolean // default true; wrap in U+2066 LRI ... U+2069 PDI
}
```

## File size types

```ts
type FileSizeStandard = 'si' | 'iec'

interface FormatFileSizeOptions {
  locale?: string // default 'en'; a malformed tag falls back to its language, then to 'en'
  standard?: FileSizeStandard // default 'si'
  maximumFractionDigits?: number // default 1, and 0 for bytes; an integer 0 to 20
  unitDisplay?: 'short' | 'long' | 'narrow' // default 'long'; si only
  numberingSystem?: string // default: the digits of the locale; an unknown one falls back to 'latn'
}
```

## Time input types

```ts
type TimeInputError = 'empty' | 'syntax' | 'range' | 'ambiguous'
type Meridiem = 'am' | 'pm'

interface ParseTimeInputOptions {
  hour12?: boolean // default false
  defaultMeridiem?: Meridiem
  allowSeconds?: boolean // default false
  allowEndOfDay?: boolean // default false
}

interface TimeOfDay {
  hour: number // 0–23, or 24 for 24:00
  minute: number
  second?: number
}

interface ParsedTime {
  hour: number
  minute: number
  second: number
  text24: string // HH:mm, or HH:mm:ss when seconds were typed
}

type ParseTimeInputResult = ({ ok: true } & ParsedTime) | { ok: false, reason: TimeInputError }

interface FormatTimeOfDayOptions {
  locale?: string // default 'en'
  hour12?: boolean // default: the locale's hour cycle
  numberingSystem?: NumberingSystem // default 'arab' for Arabic locales, else 'latn'; -u-nu- wins
  isolate?: boolean | DirectionOrAuto // default true (FSI … PDI)
}

type TimeStepUnit = 'hour' | 'minute'

interface StepTimeOptions {
  unit: TimeStepUnit
  delta: number
  step?: number // default 1
  wrap?: boolean // default true
}

type TimeInputModel = Ref<string> | Ref<string | undefined> | Ref<string | null> | Ref<string | null | undefined>

interface UseTimeInputOptions {
  locale?: MaybeRefOrGetter<string | undefined>
  hour12?: MaybeRefOrGetter<boolean | undefined>
  step?: MaybeRefOrGetter<number | undefined> // minutes for ArrowUp/ArrowDown, default 1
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

## File name types

```ts
interface FilenameInfo {
  base: string // as given; trailing dots and spaces are not part of it
  ext: string // the real extension without its dot, or ''
  hasBidiOverride: boolean
  hasControlChars: boolean // C0, C1 or invisible format characters; ZWNJ and ZWJ do not count
  reservedOnWindows: boolean
  byteLength: number // UTF-8 bytes
  spoofRisk: boolean
}

interface SanitizeFilenameOptions {
  maxBytes?: number // default 255; Infinity removes the limit
  replacement?: string // default '_'; sanitized itself
  keepArabic?: boolean // default true
  fallback?: string // default 'file'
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

## Quantity and unit types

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

## Directive type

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

`v-digits` defaults to `to: 'latn'` and `decimal: false`. With `decimal: true`, `١٬٢٣٤٫٥` becomes `'1234.5'` with the default target. Other text, including leading zeros, is preserved; use `v-model.number` only if you want Vue to coerce the result.

## Vue global property

Installing `createRtl()` also augments Vue's `ComponentCustomProperties` with:

```ts
$rtl: RtlInstance
```

This supports `this.$rtl` in Options API components. In `<script setup>`, prefer `useRtl()` or `useDirection()`.
