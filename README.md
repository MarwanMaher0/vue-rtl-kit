# vue-rtl-kit

[![CI](https://github.com/MarwanMaher0/vue-rtl-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/MarwanMaher0/vue-rtl-kit/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![types](https://img.shields.io/badge/types-included-3178c6.svg)](./src/types.ts)

Right-to-left support for Vue 3 and Nuxt — direction state that survives SSR, logical-property
utilities, and Unicode-isolated bidirectional text.

Most "RTL support" is a stylesheet flip. That covers layout and stops at the hard part: what the
browser does to your *text*.

---

## The bug this library exists for

Put a date, a version number, a phone number or a URL inside an Arabic sentence and the browser
renders it in the wrong order.

```
Data:      آخر تحديث للمستند 12-05-2024 بواسطة الفريق
Rendered:  آخر تحديث للمستند 2024-05-12 بواسطة الفريق
                             ^^^^^^^^^^ the day and the year have swapped
```

Nothing is wrong with the string. The Unicode Bidirectional Algorithm resolves *neutral*
characters — hyphens, dots, slashes, colons, spaces — against the direction of the surrounding
paragraph, so a Latin run sitting inside Arabic text gets reordered on the way to the screen.

That is why this one ships. The value in the database is right, the value in the API response is
right, the value in your unit test is right. Only the pixels are wrong, and only for readers of
the RTL locale.

![Before and after: the same six strings rendered raw and through BidiText](./docs/bidi-before-after.png)

Left panel, `<BidiText>`. Right panel, raw text. The strings are byte-for-byte identical:

| Data | Rendered raw | With `<BidiText>` |
| --- | --- | --- |
| `12-05-2024` | `2024-05-12` | `12-05-2024` |
| `010 2345 6789` | `6789 2345 010` | `010 2345 6789` |
| `#4821-B` | `B-4821#` | `#4821-B` |
| `3-5 أيام` | `5-3 أيام` | `3-5 أيام` |

The fix is an *isolate* — `U+2066 LRI` … `U+2069 PDI`, or its DOM equivalent `<bdi>` — which tells
the algorithm to resolve the run on its own terms and treat the result as a single neutral
character in the outer paragraph.

```vue
<!-- broken -->
<p>{{ message }}</p>

<!-- correct -->
<BidiText as="p" :text="message" />
```

`<BidiText>` does not wrap the whole string. It splits the text into directional runs and isolates
only the ones that would actually move, so a trailing comma stays with the Arabic sentence and a
bare `2024` — which reads the same either way — is left alone.

---

## Guide

- [Common RTL bugs in Vue apps and how to fix them](./docs/common-rtl-bugs.md) — physical CSS
  properties that do not flip, icons that must (and must not) mirror, Latin runs and punctuation
  breaking inside RTL text, mixed-direction form input, numbering systems, the SSR direction flash,
  transforms going the wrong way, third-party components that hardcode LTR, arrow-key navigation
  going backwards in tabs, sliders, carousels and menus, horizontal scrollers breaking on
  negative RTL `scrollLeft`, and popovers opening on the wrong side. Each bug has a minimal broken
  snippet, a plain CSS/Vue fix, and the vue-rtl-kit version.

## Install

```sh
npm install vue-rtl-kit
```

Vue 3.3+ on Node 20.11+. No runtime dependencies. For Nuxt, `@nuxt/kit` is an optional peer you already have.

### Module formats

| Entry point | ESM | CommonJS | Types |
| --- | --- | --- | --- |
| `vue-rtl-kit` | `import` | `require()` | `index.d.ts` / `index.d.cts` |
| `vue-rtl-kit/styles.css` | `import` | `require()` | `export {}` stub, so the import type checks without `declare module '*.css'` |
| `vue-rtl-kit/nuxt` | `import` | — | `nuxt/module.d.ts` |

`vue-rtl-kit/nuxt` is deliberately **ESM-only**. Nuxt loads modules through its own ESM loader
(jiti), never via `require()`, and `@nuxt/kit` itself ships ESM only, so a CommonJS build could not
even load on any supported Node (20.11+). Tools such as [arethetypeswrong](https://arethetypeswrong.github.io/) will
report "ESM (dynamic import only)" for that one entry point under `node16 (from CJS)` — that is
expected; `npm run check:publish` scopes that single allowance to `./nuxt` and keeps every other
entry point strictly green.

### Bundle size budgets

CI enforces raw and gzipped size budgets for every published entry point — and verifies that the
table below matches the built artifacts — via `npm run check:size`. The main ESM and CJS entry
budgets are set to their measured byte counts plus fixed `+256 B` (`0.25 kB`) raw and `+102 B`
(`0.10 kB`) gzip margins:

| Entry point | Artifact | Raw (current / budget) | Gzip (current / budget) |
| --- | --- | --- | --- |
| `vue-rtl-kit` (ESM) | `dist/vue-rtl-kit.js` | 519.28 kB / ≤ 519.53 kB | 163.94 kB / ≤ 164.04 kB |
| `vue-rtl-kit` (CJS) | `dist/vue-rtl-kit.cjs` | 386.97 kB / ≤ 387.22 kB | 143.41 kB / ≤ 143.51 kB |
| `vue-rtl-kit/nuxt` | `dist/nuxt/module.js` | 3.08 kB / ≤ 3.25 kB | 1.12 kB / ≤ 1.50 kB |
| `vue-rtl-kit/nuxt` (runtime plugin) | `dist/nuxt/runtime/plugin.js` | 2.77 kB / ≤ 3.00 kB | 1.02 kB / ≤ 1.20 kB |
| `vue-rtl-kit/styles.css` | `dist/styles.css` | 7.10 kB / ≤ 8.00 kB | 1.91 kB / ≤ 2.50 kB |

`sideEffects` lists only `*.css`, so a bundler can drop unused helpers. `npm run check:treeshake`
bundles each import below on its own against `dist/vue-rtl-kit.js` (Rollup, `vue` external,
esbuild minify). It treats Vue as side-effect free, like a consumer bundler, then checks the
result against the size and dependency limits below:
`sideEffects` lists only `*.css`, so a bundler can drop unused helpers. `npm run check:treeshake` bundles each import on its own against `dist/vue-rtl-kit.js` (Rollup, `vue` external, esbuild minify). Vue stays external, so Rollup would otherwise keep a bare `import 'vue'`; the check declares `vue` side-effect free with `treeshake.moduleSideEffects` (the same assumption a consumer bundler makes for an unused Vue import) and fails if `chunk.imports` still includes `vue`. It also fails if `{ isolateRuns }`, `{ toLogicalStyle }`, `{ logicalArrow }`, `{ resolvePlacement }`, `{ getScrollInline }`, `{ scrollToInline }`, `{ directionOfLocale }`, `{ findSearchMatches }`, `{ truncateText }`, `{ formatDuration }`, `{ formatOrdinal }`, `{ formatPlural }`, `{ formatDisplayName }`, `{ romanizeArabic }` or `{ useRomanize }` exceeds 2 kB gzip, if `{ createTypeahead }`, `{ useTypeahead }`, `{ convertLayout }`, `{ guessLayoutMistake }`, `{ useLayoutFix }`, `{ toHijri }`, `{ useHijriDate }`, `{ formatCount }`, `{ usePluralize }`, `{ getInitials }` or `{ useInitials }` exceeds 1.5 kB gzip, if `{ nextGridCell }` (which must not import Vue) or `{ useGridFocus }` exceeds 3 kB gzip, if `{ menuKeyboard }` still contains Vue or component code, if `{ MenuList }` exceeds 4 kB gzip, if `{ switchThumbOffset }` (which must not import Vue) exceeds 4 kB gzip or `{ useSwitch }` or `{ ToggleSwitch }` exceeds 4 kB gzip, if `{ comboboxFilter }` (which must not import Vue) exceeds 4 kB gzip or `{ ComboBox }` exceeds 6.7 kB gzip (the component reuses `fuzzyMatch` and `formatCount`, so its floor is above 4 kB), or if `{ formatNumber }` still contains component or directive code:

| Import | Gzip (current / budget) | Must not include |
| --- | --- | --- |
| `{ isolateRuns }` | 1.03 kB / ≤ 2.00 kB | `vue` |
| `{ toLogicalStyle }` | 1.25 kB / ≤ 2.00 kB | `vue` |
| `{ logicalArrow }` | 0.18 kB / ≤ 2.00 kB | `vue` |
| `{ matchShortcut }` | 0.98 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useShortcut }` | 1.33 kB / < 3.00 kB | components, directives, collation |
| `{ niceTicks }` | 0.75 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useChartAxis }` | 2.67 kB / < 3.00 kB | components, directives, collation |
| `{ paginationRange }` | 0.40 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ usePagination }` | 2.62 kB / < 3.00 kB | components, directives, collation |
| `{ valueToRatio }` | 453 B / < 3072 B | `vue`, components, directives, collation |
| `{ useRangeSlider }` | 2917 B / < 3072 B | components, directives, collation |
| `{ moveItem }` | 0.18 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useReorderList }` | 2.99 kB / < 3.00 kB | components, directives, collation |
| `{ shouldMirrorIcon }` | 1.24 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ RtlIcon }` | 2.53 kB / < 3.00 kB | collation |
| `{ carouselNext }` | 0.40 kB / < 3.00 kB | `vue` |
| `{ CarouselTrack }` | 3.01 kB / < 3.00 kB | — |
| `{ marqueeLoop }` | 0.29 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ MarqueeTrack }` | 2.98 kB / < 3.00 kB | collation |
| `{ progressInline }` | 0.32 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ StepperNav }` | 2.99 kB / < 3.00 kB | collation |
| `{ ratingFromPointer }` | 0.27 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ RatingStars }` | 2.10 kB / < 3.00 kB | collation |
| `{ tabKeyboard }` | 0.49 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ TabList }` | 2.99 kB / < 3.00 kB | collation |
| `{ collapseBreadcrumbs }` | 0.31 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ BreadcrumbNav }` | 3.00 kB / < 3.00 kB | directives, collation |
| `{ menuKeyboard }` | 0.76 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ MenuList }` | 3.96 kB / < 4.00 kB | components, directives, collation |
| `{ createToastQueue }` | 0.91 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useToasts }` | 2.64 kB / < 3.00 kB | components, directives, collation |
| `{ ToastRegion }` | 2.97 kB / < 3.00 kB | collation |
| `{ drawerPlacement }` | 0.22 kB / < 4.00 kB | `vue`, components, directives, collation |
| `{ useDrawer }` | 2.52 kB / < 4.00 kB | components, directives, collation |
| `{ DrawerPanel }` | 3.02 kB / < 4.00 kB | collation |
| `{ virtualRange }` | 0.62 kB / < 4.00 kB | `vue`, components, directives, collation |
| `{ useVirtualList }` | 2.68 kB / < 4.00 kB | components, directives, collation |
| `{ VirtualList }` | 3.14 kB / < 4.00 kB | collation |
| `{ switchThumbOffset }` | 0.17 kB / < 4.00 kB | `vue`, components, directives, collation |
| `{ useSwitch }` | 1.67 kB / < 4.00 kB | components, directives, collation |
| `{ ToggleSwitch }` | 2.25 kB / < 4.00 kB | collation |
| `{ swipeProgress, swipeSettle, swipeKeyboard, swipeStyle }` | 0.55 kB / < 4.00 kB | `vue`, components, directives, collation |
| `{ useSwipeRow }` | 1.98 kB / < 4.00 kB | components, directives, collation |
| `{ SwipeRow }` | 2.50 kB / < 4.00 kB | collation |
| `{ resolvePlacement }` | 0.36 kB / ≤ 2.00 kB | `vue`, collation |
| `{ getScrollInline }` | 0.36 kB / ≤ 2.00 kB | `vue` |
| `{ scrollToInline }` | 0.41 kB / ≤ 2.00 kB | `vue` |
| `{ directionOfLocale }` | 0.62 kB / ≤ 2.00 kB | `vue` |
| `{ findSearchMatches }` | 0.82 kB / ≤ 2.00 kB | `vue` |
| `{ arabicDistance, fuzzyMatch }` | 2.35 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useFuzzyMatch }` | 2.40 kB / < 3.00 kB | components, directives, collation |
| `{ localizePunctuation }` | 1.35 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useArabicPunctuation }` | 1.44 kB / < 3.00 kB | components, directives, collation |
| `{ buildSnippet }` | 2.04 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useSnippet }` | 2.09 kB / < 3.00 kB | components, directives, collation |
| `{ fixArabicText }` | 1.24 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useArabicTextFix }` | 1.33 kB / < 3.00 kB | components, directives, collation |
| `{ stripHarakat }` | 0.39 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useHarakat }` | 1.80 kB / < 3.00 kB | components, directives, collation |
| `{ diffText }` | 1.56 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useTextDiff }` | 1.75 kB / < 3.00 kB | components, directives, collation |
| `{ truncateText }` | 0.77 kB / ≤ 2.00 kB | `vue` |
| `{ readingTime }` | 2.59 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useReadingTime }` | 2.90 kB / < 3.00 kB | components, directives, collation |
| `{ extractKeywords }` | 2.91 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useKeywords }` | 2.98 kB / < 3.00 kB | components, directives, collation |
| `{ justifyLine }` | 0.66 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useKashidaJustify }` | 1.19 kB / < 1.50 kB | components, directives, collation |
| `{ slugify }` | 1.24 kB / ≤ 1.50 kB | `vue`, components, directives, collation |
| `{ useSlug }` | 1.37 kB / ≤ 1.50 kB | components, directives, collation |
| `{ convertLayout }` | 0.71 kB / ≤ 1.50 kB | `vue`, components, directives, collation |
| `{ guessLayoutMistake }` | 1.37 kB / ≤ 1.50 kB | `vue`, components, directives, collation |
| `{ useLayoutFix }` | 1.47 kB / ≤ 1.50 kB | components, directives, collation |
| `{ romanizeArabic }` | 1.77 kB / ≤ 2.00 kB | `vue`, components, directives, collation |
| `{ useRomanize }` | 1.82 kB / ≤ 2.00 kB | components, directives, collation |
| `{ formatDuration }` | 1.71 kB / ≤ 2.00 kB | `vue`, collation |
| `{ validationMessage }` | 2.48 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useValidationMessages }` | 3067 B / < 3.00 kB | components, directives, collation |
| `{ parseArabicName }` | 1.51 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useArabicName }` | 2.28 kB / < 3.00 kB | components, directives, collation |
| `{ formatMoney }` | 2.00 kB / < 4.00 kB | `vue`, components, directives, collation |
| `{ useMoney }` | 3.71 kB / < 4.00 kB | components, directives, collation |
| `{ formatFileSize }` | 1.18 kB / ≤ 1.50 kB | `vue`, collation |
| `{ sanitizeFilename }` | 0.93 kB / < 2.00 kB | `vue`, components, directives, collation |
| `{ useFileName }` | 1.58 kB / < 2.00 kB | components, directives, collation |
| `{ findTags }` | 1.00 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useTags }` | 2.14 kB / < 3.00 kB | components, directives, collation |
| `{ parseTimeInput }` | 1.01 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useTimeInput }` | 2.91 kB / < 3.00 kB | components, directives, collation |
| `{ convertQuantity }` | 0.56 kB / < 2.00 kB | `vue`, components, directives, collation |
| `{ useQuantity }` | 3.97 kB / < 4.00 kB | components, directives, collation |
| `{ smsInfo }` | 0.53 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useSmsCounter }` | 1.33 kB / < 3.00 kB | components, directives, collation |
| `{ formatCount }` | 1.17 kB / ≤ 1.50 kB | `vue`, components, directives, collation |
| `{ usePluralize }` | 1.49 kB / ≤ 1.50 kB | components, directives, collation |
| `{ formatPlural }` | 0.91 kB / ≤ 2.00 kB | `vue` |
| `{ formatOrdinal }` | 1.04 kB / < 2.00 kB | `vue` |
| `{ toAbjad }` | 0.40 kB / ≤ 2.00 kB | `vue`, components, directives, collation |
| `{ listMarker }` | 0.92 kB / ≤ 2.00 kB | `vue`, components, directives, collation |
| `{ formatDisplayName }` | 0.65 kB / ≤ 2.00 kB | `vue` |
| `{ vDigits }` | 0.99 kB / ≤ 2.00 kB | `vue` |
| `{ vAutoDir }` | 1.27 kB / ≤ 1.50 kB | `vue` |

| `{ copyText }` | 1.21 kB / ≤ 1.50 kB | `vue`, components, directives |
| `{ vCopy }` | 1.47 kB / ≤ 1.50 kB | `vue` |
| `{ createRovingFocus }` | 1.42 kB / ≤ 1.50 kB | `vue`, components, directives |
| `{ vRoving }` | 1.49 kB / ≤ 1.50 kB | `vue` |
| `{ nextGridCell }` | 1.59 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useGridFocus }` | 2.99 kB / < 3.00 kB | components, directives, collation |
| `{ treeKeyboard }` | 0.51 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ TreeView }` | 2.07 kB / < 3.00 kB | collation |
| `{ createTypeahead }` | 1.40 kB / ≤ 1.50 kB | `vue`, components, directives |
| `{ useTypeahead }` | 1.49 kB / ≤ 1.50 kB | components, directives, collation |
| `{ comboboxFilter }` | 2.91 kB / < 4.00 kB | `vue`, components, directives, collation |
| `{ ComboBox }` | 6.67 kB / ≤ 6.70 kB | collation |
| `{ formatNumber }` | 0.75 kB | components, directives, collation |
| `{ compareText }` | 0.95 kB / ≤ 2.00 kB | `vue` |
| `{ sortByLocale }` | 1.00 kB / ≤ 2.00 kB | `vue` |
| `{ groupByInitial }` | 0.95 kB / < 1.50 kB | `vue`, components, directives |
| `{ useAlphabetIndex }` | 1.12 kB / < 1.50 kB | components, directives |
| `{ validateIban }` | 0.75 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useIban }` | 0.96 kB / < 1.50 kB | components, directives, collation |
| `{ formatAddress }` | 1.45 kB / < 2.00 kB | `vue`, components, directives, collation |
| `{ useAddress }` | 1.72 kB / < 2.00 kB | components, directives, collation |
| `{ validateNationalId }` | 1.21 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useNationalId }` | 1.42 kB / < 1.50 kB | components, directives, collation |
| `{ normalizePlate }` | 0.78 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ usePlateInput }` | 1.44 kB / < 1.50 kB | components, directives, collation |
| `{ encodeZatcaQr }` | 1.32 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useZatcaQr }` | 1.32 kB / < 1.50 kB | components, directives, collation |
| `{ normalizePhone, validatePhone, formatPhone }` | 1.94 kB / ≤ 2.50 kB | `vue`, collation |
| `{ arabicFontStack }` | 0.63 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useArabicFont }` | 2.05 kB / < 3.00 kB | components, directives, collation |
| `{ prepareForSpeech }` | 2.27 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useArabicSpeech }` | 2.98 kB / < 3.00 kB | components, directives, collation |
| `{ numberToArabicWords }` | 1.10 kB / < 2.00 kB | `vue`, components, directives, collation |
| `{ parseArabicNumberWords }` | 1.98 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useArabicNumberWords }` | 2.98 kB / < 3.00 kB | components, directives, collation |
| `{ amountToArabicWords }` | 1.97 kB / < 2.00 kB | `vue`, components, directives, collation |
| `{ addBusinessDays }` | 1.08 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useBusinessDays }` | 1.48 kB / < 1.50 kB | components, directives, collation |
| `{ toHijri }` | 0.64 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useHijriDate }` | 1.33 kB / < 1.50 kB | components, directives, collation |
| `{ occasionsInYear }` | 2.43 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useOccasions }` | 2.78 kB / < 3.00 kB | components, directives, collation |
| `{ buildMonthGrid }` | 2.29 kB / < 4.00 kB | `vue`, components, directives, collation |
| `{ useCalendarGrid }` | 3.58 kB / < 4.00 kB | components, directives, collation |
| `{ computePrayerTimes }` | 1.21 kB / < 2.00 kB | `vue`, components, directives, collation |
| `{ usePrayerTimes }` | 1.60 kB / < 2.00 kB | components, directives, collation |
| `{ normalizeNumericInput }` | 0.61 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useNumberInput }` | 1.49 kB / < 1.50 kB | components, directives, collation |
| `{ getInitials }` | 1.08 kB / ≤ 1.50 kB | `vue`, components, directives, collation |
| `{ useInitials }` | 1.30 kB / ≤ 1.50 kB | components, directives, collation |
| `{ extractCode }` | 0.34 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useOtpInput }` | 1.47 kB / < 1.50 kB | components, directives, collation |
| `{ parseArabicCsv }` | 0.54 kB / < 1.50 kB | `vue`, components, directives, collation |
| `{ useCsvImport }` | 1.48 kB / < 1.50 kB | components, directives, collation |
| `{ toCsv }` | 0.85 kB / < 3.00 kB | `vue`, components, directives, collation |
| `{ useCsvExport }` | 1.21 kB / < 3.00 kB | components, directives, collation |
| `{ splitSize }` | 0.24 kB / ≤ 2.00 kB | `vue`, components, directives, collation |
| `{ SplitPane }` | 2.16 kB / < 3.00 kB | collation |
| `{ pinOffsets, resizeColumn, resizeKeyboard, fitColumns }` | 0.97 kB / < 4.00 kB | `vue`, components, directives, collation |
| `{ useTableColumns }` | 2.29 kB / < 4.00 kB | components, directives, collation |
| `{ ColumnResizer }` | 2.67 kB / < 4.00 kB | collation |

## Quickstart — Vue

Try the [Vite + Vue 3 starter](./examples/vite/README.md):
[Open in StackBlitz](https://stackblitz.com/github/MarwanMaher0/vue-rtl-kit/tree/main/examples/vite).
It installs the library from this repository with `file:../..`, without publishing.

```ts
// main.ts
import { createApp } from 'vue'
import { createRtl } from 'vue-rtl-kit'
import 'vue-rtl-kit/styles.css' // optional: the logical-property utilities
import App from './App.vue'

const rtl = createRtl({
  locales: { en: 'ltr', ar: 'rtl', he: 'rtl' },
  defaultLocale: 'ar',
})

createApp(App).use(rtl).mount('#app')
```

`createRtl` keeps `<html dir>` and `<html lang>` in sync, and registers `<BidiText>`,
`<RtlProvider>`, `<PaginationNav>`, `v-rtl`, `v-digits`, `v-auto-dir`, `v-copy`, `v-roving`, and `v-arabic-list` globally by
default. The package augments Vue's `GlobalComponents` and `GlobalDirectives`, so once a file
imports `vue-rtl-kit`, `vue-tsc` and the Vue language tools check their props, slot props and
directive values in every template
without a per-file import. With `registerGlobals: false` they still type-check but are not
registered, so import them where you use them.

```vue
<script setup lang="ts">
import { useDirection } from 'vue-rtl-kit'

const { dir, isRtl, setLocale, toggleDirection } = useDirection()
</script>

<template>
  <button @click="toggleDirection">{{ isRtl ? 'English' : 'العربية' }}</button>
  <BidiText as="p" :text="`آخر تحديث ${updatedAt}`" />
  <pre v-rtl:ltr><code>npm install vue-rtl-kit</code></pre>
</template>
```

## Quickstart — Nuxt

Try the [Nuxt 3 starter](./examples/nuxt/README.md) with server-rendered direction:
[Open in StackBlitz](https://stackblitz.com/github/MarwanMaher0/vue-rtl-kit/tree/main/examples/nuxt).
It also uses `file:../..`; both starters include Arabic/English switching, `BidiText`,
logical styles, and Arabic-Indic number formatting. Build the library first with
`npm ci` at the repository root, then follow the starter's README.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['vue-rtl-kit/nuxt'],
  rtl: {
    locales: { en: 'ltr', ar: 'rtl' },
    defaultLocale: 'ar',
  },
})
```

The module registers the plugin, auto-imports the composables, injects the stylesheet, and writes
`dir` and `lang` onto `<html>` **during SSR** — so the server-rendered HTML is already in the right
direction and there is no flash of LTR before hydration.

| Module option | Default | Notes |
| --- | --- | --- |
| everything from `RtlOptions` except `persist` / `persistKey` | — | see the table below; Nuxt persists through `cookie` |
| `autoImports` | `true` | auto-import `useDirection`, `useRtl`, `useLogicalStyles`, `useFormat` |
| `components` | `true` | register `<RtlProvider>` and `<BidiText>` through Nuxt's component auto-registration |
| `css` | `true` | inject `vue-rtl-kit/styles.css` |
| `cookie` | `false` | persist locale/direction — see below |

`registerGlobals` is forwarded to the runtime store. `components: false` only turns off Nuxt's
component auto-registration; `createRtl()` still registers `<RtlProvider>`, `<BidiText>`, `<PaginationNav>`, `v-rtl`,
`v-digits`, `v-auto-dir`, `v-copy`, `v-roving`, and `v-arabic-list` globally unless `registerGlobals` is also `false`. Import `useAutoDir`,
`useRovingFocus` and `useSlug` explicitly in Nuxt.

Persistence is opt-in. Set `rtl.cookie` to a cookie name, or to
`{ name, maxAge, sameSite }` (`maxAge` in seconds; defaults are the name
`'vue-rtl-kit'`, one year, and `'lax'`), and the runtime plugin restores the
visitor's saved locale/direction from that cookie during SSR — a returning
Arabic user gets `<html dir="rtl" lang="ar">` on the first paint — then writes
the choice back whenever `setLocale`, `setDirection` or `toggleDirection` is
called. Cookie values that are not a configured locale, `'rtl'`/`'ltr'`, or a
`locale:dir` pair previously written by the plugin are ignored, and with
`cookie: false` (the default) no cookie is read or written at all.

---

## API

### `createRtl(options)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `locales` | `string[] \| Record<string, Direction>` | `{}` | Supported locales. A list infers direction from the tag; a map states it. |
| `defaultLocale` | `string` | first locale, else `'en'` | Initial locale. |
| `dir` | `'rtl' \| 'ltr'` | inferred from `defaultLocale` | Pin the initial direction, overriding the locale. |
| `syncDocument` | `boolean` | `true` | Keep `<html dir>` / `<html lang>` in sync. No-op on the server. |
| `htmlClass` | `boolean \| { rtl, ltr }` | `false` | Also toggle `rtl` / `ltr` class names on `<html>`. |
| `numberingSystem` | `NumberingSystem \| Record<string, NumberingSystem>` | — | Default digits for the formatters — `'latn'`, `'arab'`, … |
| `registerGlobals` | `boolean` | `true` | Register the components and directives globally. |
| `persist` | `false \| 'localStorage' \| 'cookie'` | `false` | Save the locale in the browser and restore it on the next `createRtl()`. Browser-only; see below. |
| `persistKey` | `string` | `'rtl-locale'` | Storage key used by `persist` — the localStorage item name or cookie name. |

Returns an `RtlInstance`: a Vue plugin *and* a store you can drive from outside the component tree
(a router guard, a settings action, an SSR shell).

Persistence is opt-in. With `persist: 'localStorage'` or `persist: 'cookie'`, every `setLocale()`
writes the locale under `persistKey`, and a new `createRtl()` starts from the stored value — but
only when it is a configured locale (a tag in `locales`, or one whose language subtag is listed;
with no `locales`, any tag `Intl.getCanonicalLocales` accepts, in its canonical spelling). Unknown values fall back to
`defaultLocale`, a pinned `dir` option stays pinned, and storage errors are silently ignored.
Nothing is read or written on the server or at import time, and `dispose()` stops the writes.
The cookie is written with `path=/`, `SameSite=Lax`, a one-year `max-age`, and an encoded value.
In Nuxt, use the module's SSR-aware `cookie` option instead — `persist` and `persistKey` are
excluded from `ModuleOptions`.

### Composables

| Export | Returns | Description |
| --- | --- | --- |
| `useDirection()` | `DirectionContext` | `dir`, `isRtl`, `isLtr`, `locale`, `startSide`, `endSide`, `sign`, `setDirection()`, `toggleDirection()`, `setLocale()`, `htmlAttrs()`. Resolves to the nearest `<RtlProvider>`, then the app store, then a detached fallback — it never throws. |
| `useRtl()` | `RtlInstance` | The app-level store, skipping any `<RtlProvider>`. Throws if the plugin is missing. |
| `useLogicalStyles()` | see below | `toLogical()`, `toPhysical()`, `property()`, `mirror()`, `arrow()`, plus `startSide`, `endSide`, `sign`. |
| `useFormat()` | `ComputedRef<BoundFormatters>` | `formatNumber` / `formatCurrency` / `formatDate` / `formatList` / `formatRelativeTime` / `formatPlural` / `formatDisplayName` / `parseNumber` bound to the current locale and numbering system, plus `compareText` / `sortByLocale` bound to the current locale; they follow `setLocale()`, and the formatters and parser also use the `numberingSystem` configured in `createRtl()`. |
| `useInlineScroll(target, options?)` | `UseInlineScrollReturn` | Readonly `offset`, `max`, `atStart`, `atEnd` refs plus `scrollTo()`, `scrollBy()`, `scrollToStart()`, `scrollToEnd()`. Uses a passive `scroll` listener and `ResizeObserver`, re-reads on `target` and `useDirection().dir` changes, cleans up on dispose, and is SSR-safe. Horizontal writing modes only. |
| `useLogicalPlacement(placement, target?)` | `ComputedRef<PhysicalPlacement>` | Resolve a placement using the target element's computed `direction`, or `useDirection().dir` without a mounted target or during SSR. See [Floating UI example](#floating-ui-example). |
| `useTreeFocus(options)` | `UseTreeFocusReturn` | [Tree views](#tree-views) with mirrored expand/collapse keys, ARIA attributes and one tab stop. Use `TreeView` for ready-made markup. |
| `useRovingFocus(containerRef, options?)` | `RovingFocusController` | Direction-aware roving tabindex focus manager (`refresh`, `focus(index)`, `destroy`) for toolbars, tab lists, menus, and radio groups; re-reads computed direction on every key press and is SSR-safe. |
| `useTabs(options)` | `UseTabsReturn` | Headless [RTL tabs](#rtl-tabs) (`active`, `dir`, `listRef`, `onKeydown`, `tabProps(i)`, `panelProps(i)`, `indicatorStyle`, `scrollIntoView(i)`, `select(i)`) with `ResizeObserver`-backed logical indicator positioning and RTL inline scrolling; SSR-safe. |
| `useGridFocus(containerRef, options)` | `UseGridFocusReturn` (`active`, `move`, `set`, `onKeydown`, `tabIndexFor`, `attrs`, `refresh`, `destroy`) | Two-dimensional direction-aware roving tabindex focus for [data tables, calendars and image grids](#grid-focus): queries cells by `data-row` and `data-col`, follows reactive `dir` and rows, focuses the active element, re-syncs when rows shrink, and is SSR-safe. |
| `useValidationMessages(options?)` | `UseValidationMessagesReturn` | [Validation messages](#validation-messages) in Arabic or English: `t`, a Zod `errorMap` and vee-validate `generateMessage`; SSR-safe. |
| `useChartAxis(options)` | `UseChartAxisReturn` | Computed [chart ticks and labels](#rtl-chart-axes), a mirrored horizontal scale and its inverse for tooltips; SSR-safe. |
| `useMoney(currency, options?)` | `UseMoneyReturn` | [Money](#money-in-arab-currencies) helpers bound to a currency and to the direction context's locale and numbering system: `format`, `parse` and computed `info`; SSR-safe. |
| `usePagination(options)` | `UsePaginationReturn` | Reactive [pagination](#rtl-pagination) with page items and actions, localized labels, RTL-aware keys, and focus management for your own markup; SSR-safe. |
| `useToasts(options?)` | `UseToastsReturn` | Reactive [toast](#rtl-toasts) queue for your own markup: `push`, `dismiss`, `clear`, `pauseAll`, `resumeAll`, plus `regionProps` and `itemProps(id)` for logical placement, swipe dismissal, hover and focus pause, and Escape. One timer for the next expiry, cleared on unmount; SSR-safe. |
| `useDrawer(options)` | `UseDrawerReturn` | Direction-aware [drawer and sheet](#rtl-drawers-and-sheets) state for your own markup: `panelProps`, `backdropProps`, `onKeydown`, `swipeHandlers`, logical insets (`start` sits at the right in RTL), modal focus trap, Escape handling, and scrollbar-gutter scroll lock; SSR-safe. |
| `useVirtualList(options)` | `UseVirtualListReturn` | [Virtual list](#rtl-virtual-lists) state for your own markup, measured from the inline start: the rendered `items` with logical styles, `totalSize`, `scrollToIndex`, `onScroll`, and `onKeydown` with arrows that mirror in RTL. Keeps the logical offset when the direction changes; SSR-safe. |
| `useSwitch(options)` | `UseSwitchReturn` (`checked`, `toggle`, `thumbStyle`, `rootProps`, `onKeydown`, `onPointerdown`) | Reactive [toggle switch](#rtl-toggle-switches) state for your own markup: `role="switch"` ARIA, a thumb translated by `+travel` in LTR and `-travel` in RTL, Space and Enter toggling, direction-mirrored arrow keys, and pointer drags that decide the state past half the travel; SSR-safe and cleaned up on unmount. |
| `useSwipeRow(options?)` | `UseSwipeRowReturn` (`state`, `rowStyle`, `onPointerdown`, `onKeydown`, `open`, `close`, `dir`) | Reactive [swipe row](#rtl-swipe-rows) state for your own markup: context-aware direction, clamped pointer drags, monotonic velocity-aware settle, mirrored arrows, and `Escape` close; SSR-safe. |
| `useMenu(options)` | `UseMenuReturn` | State for a nested [menu](#menus-and-submenus): the open path, direction-aware arrow keys, focus that follows the open levels, ARIA props, and submenu placement for your own markup; SSR-safe. |
| `useBreadcrumbs(options)` | `UseBreadcrumbsReturn` | Reactive [breadcrumbs](#breadcrumbs) with a collapsed trail, direction-aware separators, isolated labels, expand and collapse, a schema.org list, and optional width fitting through a `ResizeObserver`; SSR-safe. |
| `useReorderList(model, options)` | `UseReorderListReturn<T, K>` | [Keyboard reordering](#rtl-keyboard-reordering) for lists and grids with RTL-aware focus, a cancellable preview, and localized live announcements; SSR-safe. |
| `useSplitter(options)` | `UseSplitterReturn` (`separatorProps` computed ref + `dragging`) | Drive a [resizable split pane](#resizable-split-panes) separator: pointer drags and arrow keys that follow the reading direction, snapping, Enter collapse, double-click reset, and ready-to-bind `role="separator"` ARIA; SSR-safe. |
| `useTableColumns(options)` | `UseTableColumnsReturn` (`styles(i)` + `handleProps(i)` + `reset` + `fit` + `dragging` + `dir`) | Column widths, [pinned columns and resize handles](#table-columns-pinning-and-resizing) for tables that follow the reading direction: logical sticky offsets that stick to the right in RTL, drags and arrow keys that grow toward the inline end, double-click reset, widest-first fitting, and ready-to-bind `role="separator"` ARIA; SSR-safe. |
| `useCarousel(options)` | `UseCarouselReturn` | Reactive [carousel](#rtl-carousel) with step maths, keys that follow the inline end, a signed offset, ARIA props, and autoplay that respects reduced motion, hover, focus, and hidden tabs; SSR-safe. |
| `useMarquee(options?)` | `UseMarqueeReturn` | Reactive [marquee and ticker](#rtl-marquee-and-ticker) with direction-aware flow, `ResizeObserver` loop sizing, hover/focus/hidden-tab pausing, and complete reduced-motion shutdown; SSR-safe. |
| `useStepper(options)` | `UseStepperReturn` | Reactive [stepper](#steppers-and-progress-bars) with resolved step states, direction-aware `next`/`prev`/`goTo`, ready-to-bind `itemProps`/`listProps`, and progress; refuses unreachable steps and is SSR-safe. |
| `useRating(options)` | `UseRatingReturn` | [Star rating](#rtl-star-ratings) bindings for custom markup with a hover preview, keyboard controls and localized ARIA values. |
| `useTypeahead(containerRef, options?)` | `TypeaheadController` | Arabic-aware prefix typeahead (`refresh`, `reset`, `destroy`) for listboxes, menus, and trees. Folds typed text and labels with `foldSearchText`, cycles repeated characters, skips disabled/hidden items, and is SSR-safe. |
| `useCombobox(options)` | `UseComboboxReturn` (`filtered`, `open`, `active`, `inputProps`, `listboxProps`, `optionProps`, `announcement`) | Arabic-aware [combobox (autocomplete)](#combobox-autocomplete) state for your own input and listbox: folded filtering, a keyboard state machine that never intercepts ArrowLeft/ArrowRight, ARIA 1.2 bindings, scroll-into-view for the active option, and a localized result-count announcement; SSR-safe. |
| `useIconMirror(name, options?)` | `UseIconMirrorReturn` | Computed `mirrored`, `style`, and `class` for an icon name, so [directional icons](#rtl-icons) flip in RTL and neutral ones do not. Follows the current direction scope or a `dir` option; SSR-safe. |
| `useShortcut(shortcut, handler, options?)` | `void` | Bind a [keyboard shortcut](#keyboard-shortcuts) after mount and clean up on unmount. Accepts a ref or getter for the shortcut, target, and enabled state. |
| `useKashidaJustify(elRef, textRef, options?)` | `ComputedRef<string>` | Fit a [single-line Arabic heading](#kashida-justification) to its content width, optionally capped by `targetUnits` in pixels. Renders the source text during SSR. |
| `useAlphabetIndex(items, options?)` | `UseAlphabetIndexReturn<T>` | Reactive [alphabet index](#alphabet-index) with computed `sections` and `letters` (jump labels with enabled states), plus `scrollTo(letter)`. Accepts an array, ref, or getter; SSR-safe. |
| `useIban(source, options?)` | `UseIbanReturn` (`normalized`, `formatted`, `valid`, `reason`, `country` computed refs) | Track an [IBAN field](#ibans) as the input or options change. Both arguments accept a value, ref, or getter. |
| `useAddress(source, options?)` | `UseAddressReturn` (`lines`, `text` computed refs) | Reactively format a [country-aware postal address](#postal-addresses) following address edits, options, and the active `<RtlProvider>` / `createRtl()` locale; SSR-safe. |
| `useNationalId(source, country, options?)` | `UseNationalIdReturn` (`valid`, `normalized`, `formatted`, `info`, `reason` computed refs) | Track a [national ID field](#national-ids) for `SA`, `AE`, `EG`, or `KW` as the input, country, or formatting options change. Accepts plain values, refs, or getters; SSR-safe. |
| `usePlateInput(modelRef, options?)` | `UsePlateInputReturn` (`normalized`, `error`, `displayText` computed refs + `onInput`) | Bind a `Ref<string>` to a [Saudi or Egyptian vehicle plate field](#vehicle-plates) with live digit and letter folding that preserves the caret and bidi-isolated display text; SSR-safe. |
| `useCsvImport(schema, options?)` | `UseCsvImportReturn` (`status`, `error`, `encoding`, `delimiter`, `headers`, `mapping`, `preview`, `rows`, `errors` computed refs + `load`, `reset`) | Read a [CSV file from an Arabic spreadsheet](#csv-import) picked in a file input: decode it, parse it, match its headers to a schema, and check every row. The schema and options accept a value, ref, or getter; SSR-safe. |
| `useCsvExport(rows, options?)` | `UseCsvExportReturn` (`csv` computed ref + `download`) | Export reactive rows as [CSV for Arabic Excel](#csv-export): a read-only computed `csv` ref plus `download(filename?)`, a no-op on the server. Rows and options accept a value, ref, or getter; SSR-safe. |
| `usePrayerTimes(options)` | `times`, `next`, `countdown` computed refs | Show today's [prayer timetable](#prayer-times-and-qibla), the next prayer, and seconds remaining. The clock starts on mount, not during SSR. |
| `useBusinessDays(options?)` | `UseBusinessDaysReturn` (`weekend`, `firstDayOfWeek` computed refs + bound helpers) | Reactive [workweek and business-day helpers](#workweek-and-business-days) following `country`, `weekend`, `holidays`, and `timeZone` refs or getters; SSR-safe. |
| `useHijriDate(date, options?)` | `UseHijriDateReturn` (`parts`, `formatted` computed refs) | Follow a Gregorian date as [Hijri parts and localized text](#hijri-dates) using the current scope locale. Date and options accept values, refs, or getters; invalid or out-of-range dates give `null` parts and `''`; SSR-safe. |
| `useOccasions(date?, options?)` | `UseOccasionsReturn` (`today`, `next`, `ramadan` computed refs) | Follow the [Islamic occasions](#islamic-occasions) of a day: the ones running today, the next one to start, and the state of Ramadan. Reads a date getter again at local midnight; the timer is cleared with the scope and never starts on the server. Calculated dates can differ by a day from the local moon sighting. |
| `useCalendarGrid(options)` | `UseCalendarGridReturn` (`weeks`, `title`, `weekdayNames`, `focused`, `selected`, `gridAttrs` refs + `select`, `onKeydown`, `nextMonth`, `prevMonth`) | State for a [Hijri or Gregorian date picker month](#calendar-grid) rendered as a `<table role="grid">`: cells with both dates, a roving tabindex, RTL-aware arrow keys, `min`/`max`, and ready-to-bind ARIA attributes. Follows the nearest `<RtlProvider>` / `createRtl()` locale and direction, and without one takes the direction of its `locale`; sets no timers or listeners, so it is SSR-safe. |
| `useZatcaQr(source)` | `UseZatcaQrReturn` (`payload`, `valid`, `problems` computed refs) | Follow a reactive invoice and build the [ZATCA QR payload](#zatca-qr-codes) of a Saudi tax invoice. `payload` is `''` until all five fields can be written, and `problems` names each field that cannot. Accepts a reactive object, ref, or getter; SSR-safe. |
| `useSlug(source, options?)` | `UseSlugReturn` | `slug`, `setManual(value)`, `reset()` and `isManual`. `slug` is `slugify(source, options)` until `setManual()`, then `slugify(value, options)`; `reset()` follows the source again. Holds only refs and is SSR-safe. See [Slugs](#slugs). |
| `useArabicTextFix(source, options?)` | `issues`, `fixed`, `hasIssues` computed refs + `apply(): void` | Preview [Arabic text cleanup](#arabic-text-cleanup) for a writable text ref before applying edits. Options accept an object, ref, or getter; SSR-safe. |
| `useHarakat(text, options?)` | `UseHarakatReturn` (`stripped`, `normalized`, `coverage`, `issues` computed refs) | Reactively strip, normalize and inspect [Arabic harakat](#arabic-harakat) for a ref, getter or string; holds only computed refs, so it is SSR-safe. |
| `useArabicPunctuation(text, options?)` | `fixed`, `issues`, `hasIssues` computed refs + `apply(): void` | Preview [Arabic punctuation](#arabic-punctuation) and apply it to a writable text ref. Accepts options as an object, ref or getter; SSR-safe. |
| `useLayoutFix(source, options?)` | `UseLayoutFixReturn` | `mistaken`, `suggestion` and `apply()` for a "did you mean …?" hint when a search box received text typed on the wrong keyboard layout. Follows the source and the options, holds only computed refs, and is SSR-safe. See [Keyboard layouts](#keyboard-layouts). |
| `useRomanize(source, options?)` | `ComputedRef<string>` | The Latin spelling of an Arabic name field, following the text and the scheme (`'icao'` for the passport table, `'simple'` for a readable spelling). Holds only a computed ref and is SSR-safe. See [Romanizing Arabic names](#romanizing-arabic-names). |
| `useArabicDatePhrase(text, options?)` | `result`, `date`, `preview` computed refs | Preview a supported [Arabic date, time, or range](#arabic-date-phrases) as the user types. On no match, `date` is `null` and `preview` is `''`. |
| `useArabicFont(options)` | `ready` ref, `stack`, `css`, `head`, `headTags` | Serve [Arabic web fonts](#arabic-web-fonts) with system fallbacks and SSR styles and preloads for `useHead`. |
| `useArabicSpeech(options?)` | `supported`, `voices`, `missingArabicVoice`, `speaking`, `paused` refs + `speak`, `pause`, `resume`, `stop` | Read [Arabic text aloud](#arabic-text-to-speech) with an available Arabic device voice in a component or standalone Vue effect scope. |
| `useFileName(source, options?)` | `UseFileNameReturn` (`name`, `safeName`, `display`, `risk`, `info` computed refs) | [Safe file names](#file-names) for a `File` from a file input or drop zone, or a plain name: the sanitized name to upload or save under, the bidi-isolated text to render, and whether the name disguises its extension. Holds only computed refs and never touches the DOM or the `File` global, so it is SSR-safe. |
| `useTags(text, options?)` | `UseTagsReturn` (`tags`, `segments`, `keys` computed refs) | Follow a post or a draft with the [hashtags and mentions](#hashtags-and-mentions) it contains: `findTags` results, plain-text `tagSegments` with each tag isolated so its sign stays first, and a `Map` of key to count. Both arguments accept a value, ref, or getter; holds only computed refs, so it is SSR-safe. |
| `useQuantity(text, options)` | `UseQuantityReturn` (`parsed`, `converted`, `formatted`, `error` computed refs) | [Quantities and units](#quantities-and-units) for a text field: what the person typed (`٥ كم`, `2.5 feddan`), the value in the `to` unit, the text to render in the current locale, and why the text was not read. Holds only computed refs and never throws, so it is SSR-safe. |
| `useArabicWords(value, options?)` | `ComputedRef<string>` | Reactively spell a number or monetary amount in [Arabic words (tafqit)](#arabic-words-tafqit). Returns `''` for `null`, `undefined`, empty, or invalid live form input; SSR-safe. |
| `useArabicNumberWords(text, options?)` | `UseArabicNumberWordsReturn` (`value`, `amount`, `error` computed refs) | Reactively parse [Arabic number words](#parsing-arabic-number-words) from voice, OCR or chat text; `value`/`amount` are `null` and `error` holds a stable reason while input is invalid; SSR-safe. |
| `useNumberInput(model, options?)` | `UseNumberInputReturn` (`inputRef`, `displayValue`, `valid`, `inputProps`) | Bind a numeric `v-model` ref to a [localized number input](#number-input) with live grouping, mixed-text paste, `min`/`max` clamping on blur, and LTR isolation; SSR-safe. |
| `useRangeSlider(options)` | `UseRangeSliderReturn` (`trackRef`, `trackProps`, `thumbs`, `fillStyle`, `thumbStyle(index)`) | Build a custom [RTL range slider](#rtl-range-slider) for one value or a `[low, high]` interval, with pointer and keyboard handlers, slider ARIA props, and logical styles; SSR-safe. |
| `useTimeInput(text, options?)` | `UseTimeInputReturn` (`value`, `isValid`, `error`, `inputAttrs` computed refs, `announcement` ref + `onBlur`, `onKeydown`) | Bind a text `v-model` ref to a [time-of-day field](#time-input) that reads `٣:٣٠ م`, `330`, `3.30 pm` or `٣ عصرًا`, rewrites a valid time in the locale format on blur, steps minutes with ArrowUp/ArrowDown and hours with PageUp/PageDown, and fills an `aria-live` announcement. Follows the nearest `<RtlProvider>` / `createRtl()` locale; SSR-safe. |
| `useOtpInput(modelRef, options?)` | `UseOtpInputReturn` (`values`, `boxes`, `containerProps`, `complete`, `focus`, `clear`) | Manage `N` split [one-time code and PIN boxes](#one-time-codes-and-pins) laid out left to right even in `dir="rtl"` forms, with focus forwarding, Backspace back-stepping, visual arrow navigation, SMS paste extraction, translated `aria-label`s, single-fire `onComplete`, and SSR safety. |
| `useSmsCounter(text, options?)` | `UseSmsCounterReturn` (`info`, `overLimit`, `label` computed refs) | Estimate [SMS segments](#sms-segment-counter) and show a locale-aware label and optional limit for a reactive draft. |
| `usePluralize(forms)` | `UsePluralizeReturn` | A callable bound [`formatCount`](#plural-counts) plus `pickForm`, a computed `form` helper and the bound `numberingSystem`. Follows the nearest `<RtlProvider>` locale and the `createRtl()` numbering system; holds only computed refs and closures, so it is SSR-safe. |
| `useInitials(name, options?)` | `UseInitialsReturn` (`initials`, `dir`, `color` computed refs) | Follow a name field with the [initials](#initials) `getInitials` picks and a stable colour from `initialsColor`. Both arguments accept a value, ref, or getter; holds only computed refs, so it is SSR-safe. |
| `useArabicName(full, options?)` | `UseArabicNameReturn` (`parsed`, `formatted`, `sortKey` computed refs) | Split an [Arabic full name](#arabic-full-names) into given, father, grandfather and family name, rebuild it in any order and key it for sorting by family name. Both arguments accept a value, ref, or getter; holds only computed refs, so it is SSR-safe. |
| `useReadingTime(source, options?)` | `UseReadingTimeReturn` (`result`, `words`, `minutes`, `seconds`, `text` computed refs) | Script-aware [reading-time estimate](#reading-time) for plain text or HTML (`{ html: true }`) across Arabic, Persian, Urdu, Hebrew, and Latin. Inherits the nearest `<RtlProvider>` / `createRtl()` locale and numbering system when `options.locale` is omitted; holds only computed refs, so it is SSR-safe. |
| `useKeywords(source, options?)` | `UseKeywordsReturn` (`tokens`, `keywords` computed refs) | Reactive [Arabic tokens and ranked keywords](#keywords) for tagging, indexing and summarizing content. Both arguments accept a value, ref or getter; holds only computed refs, so it is SSR-safe. |
| `useTextDiff(before, after, options?)` | `UseTextDiffReturn` (`segments`, `stats` computed refs) | Readable [text diff](#text-diffs) of two texts with word or grapheme granularity and optional tashkeel, tatweel, alef, and digit folding. Both texts and the options accept a value, ref, or getter; holds only computed refs, so it is SSR-safe. |
| `useSnippet(text, query, options?)` | `ComputedRef<SnippetResult>` (`segments`, `truncatedStart`, `truncatedEnd`, `matchCount`, `dir`) | [Search result snippet](#search-result-snippets) for a text and a query: a short excerpt around the matches, split into plain and matched segments. The text, the query (a string or an array) and the options accept a value, ref, or getter; holds only a computed ref, so it is SSR-safe. |
| `useFuzzyMatch(items, query, options?)` | `ComputedRef<FuzzyMatchResult<T>[]>` | Reactive [fuzzy ranking](#fuzzy-matching) of a list against a query. Items, query and options accept a value, ref, or getter; holds only a computed ref, so it is SSR-safe. |

### Components

| Component | Props | Description |
| --- | --- | --- |
| `<BidiText>` | `text`, `as` (`'span'`), `dir` (`'rtl' \| 'ltr' \| 'auto'`), `strategy` (`'element' \| 'chars'`), `enabled` (`true`) | Isolates mixed-direction runs after stripping embedded bidi control characters. `strategy="element"` emits `<bdi>`; `strategy="chars"` emits `U+2066`/`U+2067` … `U+2069`. `:enabled="false"` renders raw text untouched, for A/B-ing the fix. |
| `<RtlProvider>` | `dir`, `locale`, `tag` (`'div'`, `null` for renderless), `isolate` (`true`) | Scopes a subtree to its own direction. Slot props: `{ dir, isRtl, setDirection, toggleDirection }`. |
| `<TextDiff>` | `before`, `after`, `as` (`'span'`), `granularity` (`'word' \| 'char'`), `ignoreTashkeel`, `ignoreTatweel`, `normalizeDigits`, `normalizeAlef` (all `false`) | Renders every segment isolated in logical order inside a `dir="auto"` container — equal text in a `<span>`, changes in `<ins>`/`<del>` — with a visually hidden Arabic/English screen-reader alternative. Import locally; see [Text diffs](#text-diffs). |
| `<HighlightText>` | `text`, `query` (string or array), `as` (`'span'`), `radius` (`60`), `maxMatches` (`3`), `ellipsis` (`'…'`), `wordBoundary` (`true`), `search`, `markClass` | Renders a [search result snippet](#search-result-snippets): matches as `<mark>` elements and the rest as text nodes, never `v-html`, inside a root element that carries the `dir` of the text. Import locally. |
| `<PaginationNav>` | `page` (`1`), `pageCount` (required), `siblings`, `boundaries`, `locale`, `dir` | [RTL pagination](#rtl-pagination) with `v-model:page`, localized labels and digits, and slots for item and arrow content. Supports local import or global registration via `createRtl()`. |
| `<RtlIcon>` | `name`, `dir`, `mirror` | Wraps an icon in an `aria-hidden` span and [mirrors it in RTL](#rtl-icons) when its name is directional (`arrow-left`, `chevron-right`, `undo`). Clocks, logos, checkmarks, and media controls stay as drawn. Import locally. |
| `<SplitPane>` | `size`, `min` (`0`), `max` (`Infinity`), `orientation` (`'horizontal'`), `dir`, `label` | [Resizable split panes](#resizable-split-panes) with `v-model:size`, `start`/`end` slots, a logical grid layout, and a focusable `role="separator"` whose drags and arrow keys mirror in RTL. Import locally. |
| `<ColumnResizer>` | `v-model`, `dir`, `min` (`48`), `max` (`600`), `step` (`8`), `bigStep` (`32`), `label` | The [resize handle of one table column](#table-columns-pinning-and-resizing): a focusable `role="separator"` whose drags and arrow keys grow the column toward the inline end, with a double-click reset. Place it in a header cell. Import locally. |
| `<CarouselTrack>` | `index` (`v-model:index`), `perView` (`1`), `loop`, `autoplay`, `dir`, `prevLabel`, `nextLabel`, `slideSize`, `gap` | [RTL carousel](#rtl-carousel) that advances toward the inline end with one transform, direction-correct controls, and slots for slides and control content. Import locally. |
| `<MarqueeTrack>` | `speed` (`60`), `flow` (`'end'`), `dir`, `label`, `pauseOnHover` (`true`), `pauseOnFocus` (`true`), `gap` (`24`), `live` (`'off'`) | [RTL marquee and ticker](#rtl-marquee-and-ticker) that scrolls toward the inline end, repeats its default slot seamlessly, marks repeated copies `aria-hidden`, injects keyframes once per document with logical properties only, and stops under reduced motion. Import locally. |
| `<StepperNav>` | `steps` (required), `current`, `linear` (`true`), `completed`, `errors`, `optional`, `locale`, `dir`, `label` | [Direction-aware stepper](#steppers-and-progress-bars) with `v-model:current`, connectors styled with logical properties, and a progress bar whose fill grows from the inline start. Import locally; it is not registered globally. |
| `<RatingStars>` | `v-model`, `max` (`5`), `step` (`1`), `readonly`, `dir`, `label` | [RTL star ratings](#rtl-star-ratings) with whole or half stars and a scoped `#star` slot. Import locally. |
| `<TabList>` | `modelValue`, `items` (required), `dir?`, `orientation` (`'horizontal' \| 'vertical'`), `label?` | [RTL tabs](#rtl-tabs) with `#tab` and `#panel` scoped slots, logical-only CSS indicator positioning, `ResizeObserver` updates, `prefers-reduced-motion` transition disabling, and no `v-html`. Import locally. |
| `<BreadcrumbNav>` | `items` (required), `dir`, `maxVisible` (`4`), `separator` (`'chevron'`), `maxChars` (`32`), `toggleLabel`, `baseUrl`, `jsonLd` (`false`) | [Breadcrumbs](#breadcrumbs) as an ordered list with a reveal button for the collapsed middle, separators that point toward the inline end, isolated labels, slots for item and separator content, and optional JSON-LD. Import locally. |
| `<MenuList>` | `items` (required), `dir`, `label` | [Nested menu](#menus-and-submenus) behind a trigger button: submenus open on the inline-end side (left in RTL), flip at the viewport edge, and the arrow keys follow `dir`. Emits `select`. Import locally. |
| `<ToastRegion>` | `limit` (`3`), `position` (`'top-end'`), `dir`, `label` | [RTL toasts](#rtl-toasts) at a logical corner, with a `toast` slot (`{ toast, dismiss }`). Push through a template ref (`push`, `dismiss`, `clear`, `pauseAll`, `resumeAll`). Import locally. |
| `<VirtualList>` | `count`, `itemSize` (required: a number, an array or `(index) => size`), `axis` (`'block'`, so pass `'inline'` for a horizontal list), `dir`, `overscan` (`3`), `gap` (`0`), `viewportSize` (`0`, for the first render and the server), `label` | [RTL virtual list](#rtl-virtual-lists) that renders only the visible items, starts at the right edge in RTL, and exposes `scrollToIndex` through a template ref. Default slot `{ index, active, offset, size }`. Import locally. |
| `<ToggleSwitch>` | `v-model`, `dir`, `disabled`, `label`, `travel` (`20`) | [RTL toggle switch](#rtl-toggle-switches) with `role="switch"`, a thumb that sits at the inline start and slides toward the inline end when checked (left in RTL), Space/Enter and mirrored arrow keys, and pointer drags; emits `update:modelValue`. Import locally. |
| `<SwipeRow>` | `dir`, `maxReveal` (`120`), `modelValue` | [RTL swipe row](#rtl-swipe-rows) with `default`, `start`, and `end` slots, logical insets, and mirrored pointer/keyboard handling; emits `update:modelValue`. Import locally. |
| `<ComboBox>` | `items` (required), `v-model`, `label`, `mode` (`'contains'`), `dir`, `placeholder`, `locale` | [Arabic-aware autocomplete](#combobox-autocomplete) with a listbox popup, folded contains/prefix/fuzzy matching, caret-safe arrow keys in RTL, a scoped `#option` slot, logical-property layout, and a polite live region. Import locally. |
| `<ShortcutHint>` | `shortcut`, `locale?`, `platform?`, `dir?` | Display a [keyboard shortcut](#keyboard-shortcuts) with platform-specific keys and Arabic labels, isolated from surrounding bidi text. Import locally. |

### Directives

#### `v-rtl`

```vue
<pre v-rtl:ltr>…</pre>              <!-- dir="ltr" -->
<span v-rtl.ltr.isolate>…</span>    <!-- dir="ltr" + unicode-bidi: isolate -->
<div v-rtl="userDir">…</div>        <!-- reactive -->
<div v-rtl="{ dir: 'ltr', isolate: true }">…</div>
```

`v-rtl` with no value means `dir="rtl"`. It restores the element's previous `dir` on unbind, so it
is safe on server-rendered markup that already carried one, and it implements `getSSRProps`, so the
attribute is present in the server-rendered HTML too.

#### `v-digits`

```vue
<label>Order reference <input v-model="reference" v-digits></label>
<label>Amount <input v-model.number="amount" v-digits="{ decimal: true }" inputmode="decimal"></label>
```

`v-digits` converts Western, Arabic-Indic and Persian digits as you type or paste. By default a
reference like `٠۰٤۲` becomes `'0042'`, preserving leading zeros. The optional binding is
`{ to?: 'latn' | 'arab' | 'arabext'; decimal?: boolean }`. By default punctuation is unchanged.
With `decimal: true`, `٫` becomes `.` and `٬` is removed, so Vue can read `١٬٢٣٤٫٥` as `1234.5`
with `v-model.number`; `v-model.lazy` still updates only on `change`.

Use a native text field or `<textarea>`; `type="number"` may reject localized digits before the
directive sees them. Editing preserves the caret or selection where supported and waits for IME
composition to finish. The initial value is untouched during SSR and on mount. For local use,
import `vDigits` in `<script setup>` (alias: `digitsDirective`). See the [v-digits guide](./site/guide/v-digits.md).

### Automatic direction for editable text

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useAutoDir, vAutoDir } from 'vue-rtl-kit'

const reply = ref('')
const previewDir = useAutoDir(reply, 'rtl')
</script>

<template>
  <label>Reply <textarea v-model="reply" v-auto-dir.align="'rtl'"></textarea></label>
  <p :dir="previewDir">{{ reply }}</p>
</template>
```

`v-auto-dir` sets `dir` from the first strong character without rewriting the text. It works on
editable `<input>` and `<textarea>` fields and elements with an explicit `contenteditable` value of
`true`, the empty string, or `plaintext-only`. Other elements are ignored in the browser. If the text
is empty or contains no strong character, it uses the optional `'ltr'`/`'rtl'` binding, then the
nearest ancestor with a usable `dir`, then `'ltr'`.

Direction updates on `input`, `compositionend`, paste, and programmatic Vue updates. With `.lazy`,
user edits update direction only on `change`; pair it with `v-model.lazy` when using `v-model`.
`.align` opts into `text-align: start` in both the browser and SSR.

When Vue passes a vnode to `getSSRProps`, `v-auto-dir` uses `detectDirection` on its `value` prop,
then `modelValue` if `value` is `null` or `undefined`, or on string children of a `<textarea>` or
`contenteditable` element if neither prop has a value. With no text or no strong character, it
uses the explicit `'ltr'`/`'rtl'` binding, then `'ltr'`; the server cannot infer direction from DOM
ancestors. Compiled Vue SSR templates often pass a null vnode, so the directive can only use the
fallback in that case. If the initial text is known, use `useAutoDir()` and bind the result to
`:dir` directly.

`useAutoDir(textRef, fallback?)` returns a `ComputedRef<Direction>` without reading the DOM. Both
arguments accept values, refs, or getters. If the text is `null`, `undefined`, empty, or has no
strong character, the fallback defaults to `'ltr'`. See the
[v-auto-dir guide](./site/guide/v-auto-dir.md) for details.

#### Clipboard: `v-copy`, `copyText`, and `sanitizeOnCopy`

A displayed order ID can include invisible direction controls that break an exact-match lookup after pasting. Use a copy button to put the ID on the clipboard without changing its display:

```vue
<button type="button" v-copy.strip="reference"
  data-copy-success="Order ID copied." data-copy-error="Could not copy the order ID.">
  Copy order ID
</button>
```

Bind a string to copy it; omit the binding to copy the host's `textContent`. `.strip` (default) removes Unicode bidi controls. `.keep` copies the original unchanged. `.isolate` wraps the original string, existing controls included, in **one additional** FSI/PDI pair. The host dispatches `copy-success` or `copy-error` (`CustomEvent`) and has `data-copied="true"` for two seconds after success. The two `data-copy-*` attributes above set its `aria-live` messages.

Import `copyText` from `vue-rtl-kit` to copy a string from your own click handler: `const ok = await copyText(reference, { mode: 'strip' })`. Check `ok` before reporting success. Set `html: true` to request both `text/plain` and `text/html` (escaped text in a span with its detected direction). For a native copy selection instead, import `sanitizeOnCopy` and call `const cleanup = sanitizeOnCopy(el, 'strip')`; call `cleanup()` to remove the listener. See the [clipboard guide](./site/guide/clipboard.md) ([العربية](./site/ar/guide/clipboard.md)).

#### Roving focus: `v-roving`, `useRovingFocus`, and `createRovingFocus`

Composite widgets — toolbars, tab lists, menus, and radio groups — use a single tab stop (`tabindex="0"` on the active item, `-1` on the rest) and move focus with arrow keys. In RTL, `ArrowLeft` moves forward and `ArrowRight` moves back.

```vue
<template>
  <div role="tablist" v-roving="{ activateOnFocus: true }" @roving-change="onTabChange">
    <button role="tab" type="button">نظرة عامة</button>
    <button role="tab" type="button">التفاصيل</button>
    <button role="tab" type="button" disabled>المخزون</button>
    <button role="tab" type="button">المراجعات</button>
  </div>
</template>
```

Items default to `[data-roving]`, falling back to `[role="tab"], [role="menuitem"], [role="radio"]` when none exist (or pass a custom `selector`). Options: `orientation` (`'horizontal' | 'vertical' | 'both'`, default `'horizontal'`), `loop` (`true`), `direction` (default: container's computed direction, re-read on every key press), `skipDisabled` (`true`, skips `disabled`, `aria-disabled="true"`, and hidden items), and `activateOnFocus` (`false`).

`ArrowLeft`/`ArrowRight` map through `logicalArrow`, `ArrowUp`/`ArrowDown` move when `orientation` is `'vertical'` or `'both'`, `Home`/`End` jump to first/last, and `Tab`, modifier combos (`Ctrl`/`Alt`/`Meta`), IME keys, and inputs nested inside an item are never hijacked. A `MutationObserver` keeps `tabindex` synchronized and moves focus to the nearest neighbour if the focused item is removed or disabled, dispatching a bubbling `roving-change` `CustomEvent` with `{ index, element }`. Use `useRovingFocus(containerRef, options)` in Vue or pure, Vue-free `createRovingFocus(root, options)` in plain DOM. See the [roving focus guide](./site/guide/roving-focus.md) ([العربية](./site/ar/guide/roving-focus.md)).

<a id="grid-focus"></a>

#### Grid focus: `v-grid-focus`, `useGridFocus`, `nextGridCell`, and `createGridFocus`

Data tables, calendars and image grids need two-dimensional keyboard navigation where Left and Right follow the reading direction. `v-grid-focus` (alias `gridFocusDirective`) attaches to a table or grid element, `useGridFocus(containerRef, options)` drives a Vue container, and Vue-free `nextGridCell` / `createGridFocus` work in plain DOM or SSR.

```vue
<template>
  <table dir="rtl" v-grid-focus="{ wrap: 'row' }">
    <tbody>
      <tr v-for="(row, r) in rows" :key="r">
        <td v-for="(cell, c) in row" :key="c" :data-row="r" :data-col="c">{{ cell }}</td>
      </tr>
    </tbody>
  </table>
</template>
```

`nextGridCell(cell, key, { rows, cols, dir?, wrap?, skip?, rowLengths?, pageSize?, spans? })` returns the next `{ row, col }` or the same cell at an edge. ArrowLeft/ArrowRight swap in `dir="rtl"`, ArrowUp/ArrowDown move rows, Home/End go to the row start and end in reading order, Ctrl+Home/Ctrl+End go to the first and last cell, and PageUp/PageDown jump by `pageSize`. `skip(cell)` marks disabled cells (a disabled whole row is passed over), `rowLengths` supports ragged rows, and optional `spans` (`{ rowSpan?, colSpan? }`) supports merged cells. `wrap` is `'none'` (default), `'row'` (within a row) or `'grid'` (both axes). `createGridFocus(options)` returns `{ active, move(key, event?), set(cell), onKeydown(event), tabIndexFor(cell), attrs(cell) }` following the one-tab-stop roving tabindex pattern; `attrs(cell)` carries `tabindex`, `data-row` and `data-col`. `useGridFocus` queries cells by `data-row` and `data-col`, focuses the element, re-syncs when rows change, reads the closest `dir` attribute when `dir` is not given, and is SSR safe. Other Ctrl/Meta/Alt/Shift combinations and IME composition are ignored; 0 rows, 1x1 grids, and rows shrinking while focused are safe. See the [grid focus guide](./site/guide/gridfocus.md) ([العربية](./site/ar/guide/gridfocus.md)).

#### Tree views

Use `TreeView` instead of flat roving focus for nested folders. `ArrowRight` expands in LTR and `ArrowLeft` expands in RTL. Press the same key again to enter the first child. The opposite key collapses or moves to the parent.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TreeView } from 'vue-rtl-kit'

const nodes = [{ id: 'ملفات', children: [{ id: 'تقرير' }] }]
const expanded = ref<string[]>([])
const active = ref<string | null>(null)
</script>

<template>
  <TreeView :nodes="nodes" v-model:expanded="expanded" v-model:active="active" dir="rtl" aria-label="المستندات">
    <template #label="{ row }">{{ row.id }}</template>
  </TreeView>
</template>
```

For custom markup, bind `useTreeFocus({ nodes, expanded, active, dir, onSelect })` to refs. Outside Vue, `treeFlatten`, `treeKeyboard` and `treeAria` give you the visible rows, keyboard actions and treeitem attributes. See the [tree guide](./site/guide/tree.md).

**عرض الشجرة:** يفتح السهم الأيسر الفرع في RTL والأيمن في LTR. اضغط السهم نفسه مرة أخرى للانتقال إلى أول عنصر تحته، أو السهم المعاكس لطيّ الفرع أو الصعود إلى الأب. راجع [دليل الشجرة](./site/ar/guide/tree.md).

#### Typeahead: `createTypeahead` and `useTypeahead`

In listboxes, menus, and trees, typing a letter should jump to the next item whose label starts with it. Stored Arabic labels carry tashkeel, alef variants, ta marbuta, alef maqsura, and Arabic-Indic digits, while users type bare letters. `createTypeahead` folds the typed buffer and every label with `foldSearchText` before a prefix comparison, so `احمد` finds `أَحْمَد`, `فاطمه` finds `فَاطِمَة`, `مصطفي` finds `مُصْطَفَى`, and `123` finds `١٢٣`.

```ts
import { createTypeahead } from 'vue-rtl-kit'

const list = document.querySelector<HTMLElement>('[role="listbox"]')!
const typeahead = createTypeahead(list, {
  selector: '[role="option"]',
  onMatch: ({ index, element, query }) => {
    console.log(index, element.textContent, query)
  },
})
```

Options: `selector` (default `[data-typeahead]`, else `[role="option"]`, `[role="menuitem"]`, `[role="treeitem"]`, `[role="tab"]`), `label` (default `aria-label`, else `textContent`), `timeout` (`500` ms between keys before the buffer resets), `skipDisabled` (`true`; skips `disabled`, `aria-disabled`, and hidden items), `wrap` (`true`), and `onMatch`. Search starts after the focused item; repeating one character cycles through the items that start with it. Printable keys move focus and call `preventDefault()` only when a match moves it; already-cancelled (`defaultPrevented`) keys, `Ctrl`/`Alt`/`Meta` combos, IME composition (`isComposing`, `keyCode === 229`), spaces with an empty buffer, and typing inside nested inputs, textareas, selects, or contenteditable elements are ignored. A match sets one `tabindex="0"` and the rest to `-1`, and dispatches a bubbling `typeahead-match` `CustomEvent` with `{ index, element, query }`. A `MutationObserver` refreshes the items. Use `useTypeahead(containerRef, options)` in Vue or pure, Vue-free `createTypeahead(root, options)` in plain DOM. See the [typeahead guide](./site/guide/typeahead.md) ([العربية](./site/ar/guide/typeahead.md)).

#### Combobox (autocomplete)

Autocomplete inputs break in Arabic twice over: `label.includes(query)` never matches `أَحْمَد` when the user types `احمد`, and a keyboard handler that grabs ArrowLeft/ArrowRight steals the caret keys — in an RTL input those arrows move the caret, not the selection. `ComboBox` (and the Vue-free helpers behind it) fixes both.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ComboBox } from 'vue-rtl-kit'

const cities = ['أَحْمَد آباد', 'الإسكندرية', 'خالد سيتي', 'فَاطِمَة بور']
const city = ref<string | null>(null)
</script>

<template>
  <ComboBox v-model="city" :items="cities" dir="rtl" label="المدينة" placeholder="اكتب اسم المدينة">
    <template #option="{ label, active }">
      <strong :data-active="active">{{ label }}</strong>
    </template>
  </ComboBox>
</template>
```

`comboboxFilter(items, query, { getLabel, mode, limit })` returns `{ item, index }` pairs in source order with both sides folded by `foldSearchText`: `'contains'` (default) matches a folded substring, `'prefix'` only at the start, and `'fuzzy'` tolerates typos through `fuzzyMatch` before restoring source order. An empty query — or a diacritics-only one such as `ًٌٍ` — lists everything up to `limit` (default `50`). `comboboxKeyboard(key, { open, active, count, disabled, autoSelect, composing })` is a pure state machine: ArrowDown/ArrowUp open or move with wrap-around and skip disabled options, Alt+ArrowDown opens without moving, Home/End jump to the edges while open, Enter commits only with an active option, Escape closes first and clears on the next press, and ArrowLeft/ArrowRight are never intercepted in any direction. `comboboxAria({ id, open, active, label, multiple })` returns the ARIA 1.2 `inputProps`, `listboxProps` and `optionProps(index, selected, disabled)`; `comboboxAnnounce(count, locale)` writes the live-region text with the Arabic singular, dual (`نتيجتان`) and plural forms via `formatCount`, and `''` for zero.

`useCombobox({ items, getLabel, value, query, mode, dir, locale, onSelect })` binds all of it to your own markup: `filtered`, `open`, `active`, `inputProps`, `listboxProps`, `optionProps(index)` and `announcement`. The active option scrolls into view after each DOM update, the highlight follows the same item when the items change while open, blur, Tab and an outside press close the popup, and nothing touches the DOM on the server. See the [combobox guide](./site/guide/combobox.md) ([العربية](./site/ar/guide/combobox.md)).

**الإكمال التلقائي:** يطابق `احمد` العنوان `أَحْمَد` و`123` الرقم `١٢٣`، والسهمان الأفقيان يحرّكان مؤشر الكتابة دائمًا في RTL كما في LTR، بينما تتنقّل الأسهم الرأسية بين الخيارات. راجع [دليل الإكمال التلقائي](./site/ar/guide/combobox.md).

### RTL chart axes

Keep data in ascending order and mirror the pixels instead. The first tick sits on the right in RTL, and `invert` maps a tooltip position back to the same data value:

```ts
import { formatTick, useChartAxis } from 'vue-rtl-kit'

const { ticks, labels, scale, invert } = useChartAxis({
  domain: [0, 4000], width: 320, dir: 'rtl', locale: 'ar',
})
scale(ticks.value[0]!) // 320
invert(200) // 1500
formatTick(1500) // ١٫٥ ألف (numeric run isolated)
```

`niceTicks` and `formatTicks` work without Vue or a chart library. Format the entire tick array at once for consistent precision and digits. `mirrorScale`, `mirrorBand`, `mirrorAnchor`, `axisSide` and `legendOrder` adapt an existing renderer. See the [SVG example](./site/guide/chart-axis.md) ([العربية](./site/ar/guide/chart-axis.md)).

### RTL star ratings

Import `RatingStars` locally. Keep the model in logical order: `3.5` always means three full stars and half of the fourth, starting on the right in RTL.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RatingStars, RtlProvider } from 'vue-rtl-kit'

const score = ref(3.5)
</script>

<template>
  <RtlProvider locale="ar">
    <RatingStars v-model="score" :step="0.5" label="تقييم المنتج" />
  </RtlProvider>
</template>
```

With half stars enabled, clicking the right half of the first star sets `0.5` in RTL and `1` in LTR. Up and the arrow toward inline end increase the score. Down and the opposite arrow decrease it. Home clears it, End selects `max`, and `3`, `٣` or `۳` select three stars. Use `readonly` for display only, or `#star="{ index, fill }"` for custom icons.

For your own markup, `useRating({ value: score, step: 0.5 })` provides `hover`, `preview`, `rootProps` and `starProps(index)`. The Vue-free `ratingFromPointer`, `ratingKeyboard`, `starFill`, `starFillStyle`, `ratingAria` and `formatRatingText` also work on the server. See the [star rating guide](./site/guide/rating.md).

**التقييم بالنجوم:** يبدأ الملء من اليمين في واجهة RTL. عند تفعيل أنصاف النجوم، يختار النقر على النصف الأيمن من النجمة الأولى نصف نجمة. يعرض قارئ الشاشة القيمة بالعربية مثل «٣٫٥ من ٥ نجوم» عند ضبط اللغة على `ar`. [دليل التقييم بالنجوم](./site/ar/guide/rating.md).

### RTL pagination

Import `PaginationNav` locally (or use the global component registered by `createRtl()`). Bind `v-model:page` to the page you use to render or fetch results, or omit `page` to let the component manage its own selection from page `1`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { PaginationNav } from 'vue-rtl-kit'

const page = ref(1)
</script>

<template>
  <PaginationNav v-model:page="page" :page-count="20" locale="ar-EG" />
</template>
```

Page numbers stay in ascending logical order. In RTL, Left advances and Right goes back; Home and End select the first and last pages. The current page is the only tab stop. Focus follows the selected page when it was inside the control, never when it was outside. Use `usePagination` for custom markup, or the Vue-free `paginationRange` and `pageLabel` for a stable window of pages and gaps and for localized labels such as `الصفحة ٣ من ١٠`. Arabic uses Arabic-Indic digits by default; `locale="ar-EG-u-nu-latn"` uses Western digits. See the [pagination guide](./site/guide/pagination.md) ([العربية](./site/ar/guide/pagination.md)).

### RTL toasts

Import `ToastRegion` locally and push toasts through a template ref. `position` is logical, so `bottom-end` is the bottom right corner in LTR and the bottom left corner in RTL:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ToastRegion } from 'vue-rtl-kit'

const region = ref<InstanceType<typeof ToastRegion> | null>(null)
</script>

<template>
  <button type="button" @click="region?.push({ text: 'تم حفظ التغييرات', kind: 'success' })">حفظ</button>

  <ToastRegion ref="region" position="bottom-end" class="toasts">
    <template #toast="{ toast, dismiss }">
      <span dir="auto">{{ toast.text }}</span>
      <button type="button" aria-label="إغلاق" @click="dismiss">×</button>
    </template>
  </ToastRegion>
</template>
```

Toasts slide in from the edge the region sits on and leave with a swipe toward it, which is the other side in RTL. The time on screen follows the length of the message. A toast pauses on hover, on focus and while the tab is hidden, and Escape dismisses the focused one. A repeated message raises a count instead of stacking, and past the limit of three the oldest toast that is not sticky is removed. Errors and warnings are announced as alerts, the rest as statuses. The region moves when the direction changes at runtime, and nothing slides under `prefers-reduced-motion: reduce`. The component ships no styles beyond its position: set your own colors, spacing and `z-index`. Use `useToasts` for your own markup, or the Vue-free `toastPlacement`, `toastDuration`, `createToastQueue`, `swipeDismiss` and `toastAria` for the rules alone. See the [toast guide](./site/guide/toast.md) ([العربية](./site/ar/guide/toast.md)).

### RTL drawers and sheets

Import `DrawerPanel` locally and bind its open state with `v-model`. `side` is logical (`'start' | 'end' | 'top' | 'bottom'`), so `'start'` sits at the right edge in RTL and the left edge in LTR using logical CSS insets only:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { DrawerPanel } from 'vue-rtl-kit'

const open = ref(false)
</script>

<template>
  <button type="button" @click="open = true">القائمة</button>

  <DrawerPanel v-model="open" side="start" label="القائمة" class="drawer">
    <template #default="{ close }">
      <button type="button" @click="close">إغلاق</button>
    </template>
  </DrawerPanel>
</template>
```

Drawers slide in from their edge (skipped under `prefers-reduced-motion: reduce`), dismiss with a swipe toward that edge, and in modal mode trap `Tab`/`Shift+Tab` focus, restore focus on close, close on `Escape` or backdrop click, and lock body scroll while padding the scrollbar side (left in RTL, right in LTR). Use `useDrawer` for your own markup, or the Vue-free `drawerPlacement`, `drawerGesture`, `drawerEdgeZone`, `focusTrapStep`, and `scrollLockInfo` helpers outside Vue. See the [drawer guide](./site/guide/drawer.md) ([العربية](./site/ar/guide/drawer.md)).

### RTL virtual lists

A horizontal virtual list in RTL reads a negative `scrollLeft`, asks for negative indexes and places items with `left` on the wrong side. Import `VirtualList` locally instead; it measures every offset from the inline start:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { VirtualList } from 'vue-rtl-kit'

const list = ref<InstanceType<typeof VirtualList> | null>(null)
</script>

<template>
  <button type="button" @click="list?.scrollToIndex(3)">الصورة ٤</button>

  <VirtualList ref="list" :count="5000" :item-size="160" :gap="8" axis="inline" label="الصور" style="block-size: 180px">
    <template #default="{ index }">
      <span dir="auto">صورة {{ index + 1 }}</span>
    </template>
  </VirtualList>
</template>
```

The offset comes from `getScrollInline` and `scrollToIndex` writes through `scrollToInline`, so item 0 sits at the right edge in RTL and `scrollToIndex(3)` brings item 3 to that edge, while the browser's own `scrollLeft` stays negative and out of the maths. Items are placed with logical insets only, ArrowRight moves to the next item in LTR and the previous one in RTL, Home, End, PageUp and PageDown jump, and the focused item stays rendered when it scrolls away. Items carry `role="listitem"`, `aria-setsize` and `aria-posinset`. A runtime direction change keeps the same items in view, and a list scrolled to an index on the server renders the window around it. The server measures nothing, so pass `viewportSize` to render the window that fits that size on the first render. `axis` defaults to `'block'` (a vertical list); pass `axis="inline"` for a horizontal one, and `itemSize` may be a number, an array or a function `(index) => size`. Use `useVirtualList` for your own markup, or the Vue-free `virtualRange`, `virtualItemStyle`, `scrollOffsetFor` and `virtualKeyboard` for the maths alone. See the [virtual list guide](./site/guide/virtual-list.md) ([العربية](./site/ar/guide/virtual-list.md)).

### RTL toggle switches

A switch thumb rests at the inline start and slides toward the inline end when it is on, so a checked switch sits on the left in Arabic and on the right in English. Import `ToggleSwitch` locally and bind a boolean with `v-model`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ToggleSwitch } from 'vue-rtl-kit'

const darkMode = ref(false)
</script>

<template>
  <ToggleSwitch v-model="darkMode" label="الوضع الليلي" dir="rtl" :travel="24" />
</template>
```

Without `dir` the component follows the nearest `<RtlProvider>` or `createRtl()` store, then `'ltr'`. Space and Enter toggle it, the arrow toward the inline end turns it on (ArrowRight in LTR, ArrowLeft in RTL), and a pointer drag follows the thumb: releasing past half the travel selects an end, a shorter drag snaps back, and a plain tap toggles. `disabled` removes it from the tab order and ignores input, `label` becomes `aria-label`, and the root is a `role="switch"` button with a `span.rtl-switch-thumb` inside. It ships inline base layout only, so no stylesheet is required. Pass `modelValue` for controlled use, or omit it to let the component manage its own state and still emit `update:modelValue`. Use `useSwitch` for your own markup, or the Vue-free `switchThumbOffset`, `switchDragEnd`, `switchKeyboard` and `switchAria` for the offset, drag-release, key and ARIA rules alone. See the [toggle switch guide](./site/guide/toggle-switch.md) ([العربية](./site/ar/guide/toggle-switch.md)).

**مفاتيح التبديل:** يجلس مقبض المفتاح عند بداية السطر وينزلق نحو نهايته عند التفعيل، فيظهر المفتاح المفعّل على اليسار في الواجهة العربية وعلى اليمين في الإنجليزية. تبدّل المسافة وEnter المفتاح، وتتبادل الأسهم الأفقيّة جهتيها في RTL، ويتبع المقبض السحب بالمؤشر. راجع [دليل مفاتيح التبديل](./site/ar/guide/toggle-switch.md).

### RTL swipe rows

Swipe rows reveal leading and trailing action panels anchored with logical insets (`inset-inline-start` and `inset-inline-end`). Dragging toward the inline end (right in LTR, left in RTL) uncovers the `start` action, clamped to `maxReveal`. Use `SwipeRow` locally, `useSwipeRow` for custom markup, or the pure helpers `swipeProgress`, `swipeSettle`, `swipeKeyboard`, and `swipeStyle` outside Vue. See the [swipe row guide](./site/guide/swipe-row.md) ([العربية](./site/ar/guide/swipe-row.md)).

### Menus and submenus

Import `MenuList` locally and pass the entry tree. An entry with an `items` array is a submenu trigger; `disabled` and `separator: true` entries are skipped by the keyboard:

```vue
<script setup lang="ts">
import { MenuList } from 'vue-rtl-kit'
import type { MenuItem } from 'vue-rtl-kit'

const items: MenuItem[] = [
  { label: 'ملف', items: [{ label: 'جديد' }, { label: 'فتح', items: [{ label: 'الأخيرة' }] }] },
  { label: 'تحرير', items: [{ label: 'تراجع' }] },
]
</script>

<template>
  <MenuList :items="items" dir="rtl" label="خيارات" @select="console.log($event.label)" />
</template>
```

Submenus open on the inline-end side of their entry (the left in RTL) and flip to the other side when the viewport has no room. ArrowLeft opens a submenu in RTL and ArrowRight closes it; LTR swaps the keys. ArrowUp and ArrowDown move with wrap, Escape closes one level and returns focus to the trigger at the root, Enter and Space choose a leaf entry and emit `select`, and a pointer press outside the menu closes it. Use `useMenu` for your own markup, the Vue-free `menuKeyboard`, `submenuSide`, `menuAria`, and `menuTypeahead` outside Vue. Labels are rendered as text, never HTML. See the [menu guide](./site/guide/menu.md) ([العربية](./site/ar/guide/menu.md)).

### Breadcrumbs

Import `BreadcrumbNav` locally; it is not registered by `createRtl()`. Pass the trail in logical order and let `dir` lay it out: the last item is the current page and is never collapsed.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { BreadcrumbNav } from 'vue-rtl-kit'

const trail = ref([
  { label: 'Home', href: '/' },
  { label: 'المنتجات', href: '/products' },
  { label: 'Laptops', href: '/products/laptops' },
  { label: 'X15' },
])
</script>

<template>
  <BreadcrumbNav :items="trail" dir="rtl" max-visible="4" json-ld base-url="https://example.com" />
</template>
```

Long trails collapse to `Home … Laptops X15` with a button that reveals the middle; `maxVisible` counts the button. Separators point toward the inline end (`›` in LTR, `‹` in RTL) and are mirrored only for `chevron` and `arrow`; `slash` and `dot` stay the same. Each label is isolated with `FSI … PDI` and cut on grapheme boundaries at `maxChars`, so `Account (2)` keeps its brackets between Arabic crumbs. `jsonLd` renders a schema.org `BreadcrumbList` with 1-based positions and absolute URLs, escaped for a `<script>` element. Use `useBreadcrumbs({ items, dir, maxVisible, container })` for your own markup: it returns `visible`, `hidden`, `hiddenAt`, `separator`, `expand`, `collapse`, `isExpanded`, `toggleLabel` and `schema`, and with a `container` it fits the trail to the element's width through a `ResizeObserver`. The Vue-free `collapseBreadcrumbs`, `fitBreadcrumbs`, `breadcrumbSeparator`, `breadcrumbLabel`, `breadcrumbSchema`, `schemaToJsonLd` and `breadcrumbAria` work in routers and server routes. Direction resolves from `dir`, then the nearest `<RtlProvider>` or `createRtl()` scope, then `'ltr'`. See the [breadcrumbs guide](./site/guide/breadcrumb.md) ([العربية](./site/ar/guide/breadcrumb.md)).

### RTL tabs

Import `TabList` locally for an accessible WAI-ARIA tab bar whose active indicator uses CSS logical properties only (`inset-inline-start`, `inline-size`, `inset-block-end`, `block-size`) and disables transitions automatically under `prefers-reduced-motion`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { TabList } from 'vue-rtl-kit'

const active = ref(0)
const tabs = ['نظرة عامة', 'الفواتير', 'الفريق']
</script>

<template>
  <TabList v-model="active" :items="tabs" label="أقسام الحساب">
    <template #panel="{ item }">
      <p>{{ item }}</p>
    </template>
  </TabList>
</template>
```

In `dir="rtl"`, `ArrowLeft` advances toward inline-end and `ArrowRight` moves to the previous tab (with wrap-around and disabled-tab skipping); `'vertical'` orientation uses `ArrowUp` and `ArrowDown` only; `Home` and `End` jump to the first and last enabled tabs. If `dir` changes at runtime or a selected tab is removed, selection clamps to a valid enabled tab, keyboard focus stays inside the tab list, and `ResizeObserver` re-measures the indicator. Use `useTabs` for custom markup (`indicatorStyle` is `{}` on the server), or tree-shake the Vue-free `tabKeyboard`, `tabIndicator`, `tabScrollTarget`, and `tabAria` helpers directly. See the [tabs guide](./site/guide/tabs.md) ([العربية](./site/ar/guide/tabs.md)).

### RTL keyboard reordering

Use `useReorderList` to let users reorder items with native button handles. Render the preview `items`, using the same stable key for Vue and the handle bindings:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useReorderList } from 'vue-rtl-kit'

const dir = 'rtl'
const locale = 'ar'
const model = ref([
  { id: 'overview', label: 'نظرة عامة' },
  { id: 'reports', label: 'Reports' },
])
const { items, itemProps, announcement } = useReorderList(model, {
  getKey: item => item.id,
  orientation: 'horizontal',
  dir,
  locale,
})
</script>

<template>
  <div :dir="dir" :lang="locale">
    <p id="reorder-help">اضغط مفتاح المسافة أو Enter للالتقاط أو الإفلات، والسهمين للنقل، وEscape للإلغاء.</p>
    <ol style="display: flex; gap: 2rem">
      <li v-for="item in items" :key="item.id">
        <button type="button" aria-describedby="reorder-help" v-bind="itemProps(item.id)">
          <bdi>{{ item.label }}</bdi>
        </button>
      </li>
    </ol>
    <p aria-live="polite" aria-atomic="true" :lang="locale">{{ announcement }}</p>
  </div>
</template>
```

Arrows and Home/End move focus while idle and preview a move while grabbed. Space or Enter drops the item to commit; Escape cancels, and Tab cancels without trapping focus. In a horizontal list or grid, Left advances in RTL and Right advances in LTR. Match the composable's direction to the list's layout without reversing the array or using `row-reverse`. Keep the live region mounted so it can announce changes, including the original position on cancellation. Arabic uses Arabic-Indic digits by default; `ar-u-nu-latn` keeps the Arabic announcement but uses Western digits. Use `moveItem`, `reorderKey`, and `reorderAnnouncement` outside Vue. See the [keyboard reordering guide](./site/guide/reorder.md) ([العربية](./site/ar/guide/reorder.md)).

### Resizable split panes

Import `SplitPane` locally and bind `v-model:size` to the start pane's size in pixels. The `start` slot sits at the inline start — left in LTR, right in RTL, on top for a vertical split:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { SplitPane } from 'vue-rtl-kit'

const sidebar = ref(240)
</script>

<template>
  <SplitPane v-model:size="sidebar" :min="160" :max="480" label="التنقل">
    <template #start><nav aria-label="التنقل">قائمة التنقل</nav></template>
    <template #end><main>محتوى الصفحة</main></template>
  </SplitPane>
</template>
```

Dragging the separator follows the physical pointer: right grows the start pane in LTR, left grows it in RTL, and vertical splits ignore direction. Arrow keys mirror the same way, PageUp/PageDown move by `bigStep`, Home/End jump to `min`/`max`, Enter toggles `collapsedSize`, and double-click resets. The separator is a focusable `role="separator"` with `aria-valuenow`/`valuemin`/`valuemax`/`orientation`, uses pointer capture for mouse, touch, and pen, and re-anchors instead of jumping when the direction changes mid-drag. Layout is a logical CSS grid, so nothing flips physically. Use `useSplitter` for your own markup, or the Vue-free `splitSize`, `splitKeyboard`, `snapSize`, and `separatorAria` for the math and ARIA alone. See the [splitter guide](./site/guide/splitter.md) ([العربية](./site/ar/guide/splitter.md)).

### Table columns: pinning and resizing

A grid that pins its first column with `left: 0` and grows a column when you drag its handle to the right breaks in Arabic: the first column sits on the right and dragging left is what should grow it. `useTableColumns` keeps widths, pinned columns and resize handles in logical inline coordinates:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTableColumns } from 'vue-rtl-kit'

const widths = ref([160, 120, 240, 100])
const { styles, handleProps } = useTableColumns({ widths, pinned: { start: [0], end: [3] }, dir: 'rtl' })
</script>

<template>
  <div class="scroll" dir="rtl">
    <table class="cols" style="table-layout: fixed; width: max-content; border-collapse: separate">
      <thead>
        <tr>
          <th v-for="(width, i) in widths" :key="i" :style="styles(i)" scope="col">
            العمود {{ i + 1 }}
            <span v-bind="handleProps(i)" class="col-handle" />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td v-for="(width, i) in widths" :key="i" :style="styles(i)">خانة {{ i + 1 }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style>
.col-handle { position: absolute; inset-block: 0; inset-inline-end: -5px; inline-size: 10px; }
</style>
```

`styles(i)` returns the column's `inline-size` and, for a pinned column, `position: sticky` with a logical inset from `pinOffsets`: the same `inset-inline-start: 0` keeps the first column on the left in LTR and on the right in RTL, and several start pins stack by the pinned widths before them. `handleProps(i)` is a focusable `role="separator"` whose pointer drags (with pointer capture) and arrow keys grow the column toward the inline end, so left grows in RTL; PageUp/PageDown use `bigStep`, Home/End jump to the bounds, double-click or `reset()` restores the initial widths, and `fit(container)` shrinks the widest columns first until the table fits. The Vue-free `pinOffsets`, `resizeColumn`, `resizeKeyboard` and `fitColumns` drive a custom grid outside Vue, and `ColumnResizer` wraps one column's handle as a `v-model` component. See the [table columns guide](./site/guide/table-columns.md) ([العربية](./site/ar/guide/table-columns.md)).

### RTL carousel

Import `CarouselTrack` locally. Bind `v-model:index` to the index of the first visible slide, put your slides in the default slot, and name the region with `aria-label`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { CarouselTrack } from 'vue-rtl-kit'

const index = ref(0)
</script>

<template>
  <CarouselTrack v-model:index="index" :per-view="2" loop aria-label="Featured photos">
    <img v-for="slide in ['one', 'two', 'three', 'four']" :key="slide" :src="`/slides/${slide}.jpg`" alt="">
  </CarouselTrack>
</template>
```

The track advances toward the inline end in both directions: the transform comes from the Vue-free `slidePosition`, which is positive in LTR and negative in RTL, so one `translateX(-offset)` serves both and flipping `dir` at runtime only changes the sign. `carouselNext` owns the step maths (count `0`, a `perView` above the count, and `NaN` all resolve to a valid index), and `carouselKeyboard` maps the inline-end arrow to next and the inline-start arrow to previous, so `ArrowRight` and `ArrowLeft` swap in RTL while Home and End jump. `prev` and `next` stay in logical order and only their arrows swap. Autoplay never starts on the server or under reduced motion, pauses on hover, on focus, and while the tab is hidden, and clears its timer and listener on unmount. Use `useCarousel` for your own markup, `carouselAria` for the region and slide props, or `carouselBounds` for `maxIndex` and `pageCount`. See the [carousel guide](./site/guide/carousel.md) ([العربية](./site/ar/guide/carousel.md)).

### RTL marquee and ticker

Import `MarqueeTrack` locally. Put your ticker items in the default slot and name the region with `label`:

```vue
<script setup lang="ts">
import { MarqueeTrack } from 'vue-rtl-kit'

const headlines = ['إطلاق الإصدار الجديد', 'دعم كامل للغة العربية', 'خصم خاص اليوم']
</script>

<template>
  <MarqueeTrack :speed="60" flow="end" label="آخر الأخبار">
    <span v-for="item in headlines" :key="item" style="margin-inline-end: 24px">
      {{ item }}
    </span>
  </MarqueeTrack>
</template>
```

Content flows toward the inline end by default (`marqueeDirection('end', 'rtl') === 'left'`, moving right to left in Arabic, and `'right'` in LTR; `flow="start"` reverses both). `marqueeLoop` computes `{ copies, distance, shift }` to fill narrow containers without blank gaps (zero or `NaN` widths give `copies: 1`), `marqueeDuration` clamps speed-based durations to `5..240` seconds, `marqueeKeyframes` builds a `translate3d` `@keyframes` rule, `marqueeStyle` returns `{ animation: 'none' }` under reduced motion, and `marqueeAria` sets `role="marquee"` (`aria-live="off"` by default) while marking repeated copies `aria-hidden="true"`. `useMarquee` re-measures with a `ResizeObserver`, pauses on hover, focus, and hidden tabs, runs nothing on the server or under reduced motion, and disconnects all observers on unmount. `MarqueeTrack` uses logical CSS properties only, never uses `v-html`, injects its keyframes once per document, and handles runtime `dir` changes seamlessly. See the [marquee guide](./site/guide/marquee.md) ([العربية](./site/ar/guide/marquee.md)).

### Steppers and progress bars

Import `StepperNav` locally. Bind `v-model:current` to the step your flow is on, or omit `current` to let the component manage its own selection:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { StepperNav } from 'vue-rtl-kit'

const steps = ['account', 'shipping', 'payment']
const current = ref('shipping')
const completed = ref(['account'])
</script>

<template>
  <StepperNav v-model:current="current" :steps="steps" :completed="completed" locale="ar-EG" />
</template>
```

The progress fill grows from the inline start — the right edge in RTL — because the bar is scaled from `transform-origin: right` instead of being drawn with `width`. Connectors use logical properties only, the current step is the only tab stop, and an unreachable step keeps `aria-disabled="true"` and refuses the click. In linear mode (the default) a step unlocks only once every required step before it is completed. Arrow keys follow the direction: Right advances in LTR and goes back in RTL, Left does the opposite, and Home/End jump to the first and last reachable step. Use `useStepper` for your own markup, or the Vue-free `progressInline`, `stepStates`, `stepKeyboard`, `stepperAria`, and `stepProgressLabel` outside Vue — the last one writes `Step 2 of 5` and `الخطوة ٢ من ٥ خطوات`. See the [stepper guide](./site/guide/stepper.md) ([العربية](./site/ar/guide/stepper.md)).

### Keyboard shortcuts

Pass the same shortcut to `useShortcut` and `<ShortcutHint>` so the listener and its label share a definition:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ShortcutHint, useShortcut } from 'vue-rtl-kit'

const shortcut = 'mod+enter'
const previewOpen = ref(false)

function togglePreview() {
  previewOpen.value = !previewOpen.value
}

useShortcut(shortcut, togglePreview, { preventDefault: true })
</script>

<template>
  <button type="button" :aria-expanded="previewOpen" @click="togglePreview">
    Toggle preview <ShortcutHint :shortcut="shortcut" />
  </button>
  <p v-if="previewOpen">Preview content</p>
</template>
```

`Mod` is Command on macOS/iOS and Ctrl on Windows/Linux. Use `parseShortcut` to validate a shortcut (`SyntaxError` on invalid syntax), `matchShortcut` to check a keyboard event outside Vue, or `formatShortcut` to produce a display string. Letters and digits match by physical key code when available, so switching to an Arabic layout doesn't change the binding. `useShortcut` ignores IME composition and skips editable fields by default; pass a `target` to scope the listener or set `ignoreInputs: false` to handle key presses in editable fields.

Hints use Apple glyphs or Windows/Linux modifier labels and use Arabic key terms for Arabic locales. `Control` is an alias for `Ctrl`. `formatShortcut` infers direction from the locale unless `dir` is set explicitly. In RTL, horizontal arrow hints are mirrored **only for display**; matching still uses the specified DOM key. See the [keyboard shortcuts guide](./site/guide/shortcuts.md) ([العربية](./site/ar/guide/shortcuts.md)).

### RTL icons

A back arrow must flip in RTL; a clock, a logo, and a checkmark must not. `<RtlIcon>` decides from the icon's name, so the rule is written once and not once per icon:

```vue
<script setup lang="ts">
import { RtlIcon } from 'vue-rtl-kit'
</script>

<template>
  <button type="button">
    <RtlIcon name="arrow-left"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M19 12H5m7-7-7 7 7 7" /></svg></RtlIcon>
    رجوع
  </button>
</template>
```

The component renders `<span aria-hidden="true" style="display:inline-flex;">` around the slot and adds `transform:scaleX(-1)` in RTL. The direction comes from the `dir` prop, then the nearest `<RtlProvider>`, then the `createRtl()` store. `:mirror="true"` or `:mirror="false"` overrides the name. `useIconMirror(name)` returns the same decision as computed `mirrored`, `style`, and `class` refs for your own element.

The decision itself needs neither Vue nor a DOM:

```ts
import { iconMirrorStyle, registerMirrorRule, shouldMirrorIcon } from 'vue-rtl-kit'

shouldMirrorIcon('mdi:arrow-left') // true
shouldMirrorIcon('i-lucide-chevron-right') // true
shouldMirrorIcon('ArrowLeft24', { dir: 'ltr' }) // false
shouldMirrorIcon('clock') // false
shouldMirrorIcon('copyright') // false: "right" is not a whole word here

iconMirrorStyle('undo', 'rtl') // { transform: 'scaleX(-1)' }

const dispose = registerMirrorRule('app-bike', true)
shouldMirrorIcon('app-bike') // true
dispose()
```

Names match word by word, without regard to case, across kebab, snake, and camel case, icon set prefixes, and size suffixes. Mirrored by default: `arrow-left`/`arrow-right`, `chevron-*`, `caret-*`, `back`, `forward`, `next`, `previous`, `undo`, `redo`, `reply`, `indent`, `outdent`, `align-left`/`align-right`, `list-bullet`, `external-link`, `sign-in`, `sign-out`, `quote`, `text-direction`, and `paragraph`. Never mirrored: `play`, `pause`, `clock`, `check`, `plus`, `search`, `logo-*`, `number-*`, `music-*`, and `volume`. A never-mirrored word wins, so `play-forward` stays as drawn. An unknown name is not mirrored; `strict: true` throws `UnknownIconError` so a test can list icons that have no rule. `iconMirrorClass` returns the `rtl-flip` class from `vue-rtl-kit/styles.css`; use it or the inline style, not both. See the [RtlIcon guide](./site/guide/rtlicon.md).

**عكس الأيقونات في RTL:** يعكس `<RtlIcon>` الأيقونات الاتجاهية مثل سهم الرجوع والشيفرونات والتراجع والرد اعتمادًا على اسمها،
ويُبقي الساعات والشعارات وعلامات الصح وأزرار الوسائط كما رُسمت. أضف قواعدك عبر `registerMirrorRule` أو الخاصية `mirror`.
راجع [الدليل بالعربية](./site/ar/guide/rtlicon.md) أو [the English guide](./site/guide/rtlicon.md).

### Bidi utilities

| Function | Description |
| --- | --- |
| `isolate(text, dir?)` | Wrap a whole string in one isolate. `'auto'` (default) emits FSI. |
| `isolateRuns(text, baseDir)` | The string form of `<BidiText>`, for `title`, `aria-label`, `<canvas>`, toasts — anywhere elements cannot go. |
| `splitBidiRuns(text, baseDir)` | The raw runs: `{ text, dir, isolated, hasStrong }[]`. |
| `detectDirection(text, fallback?)` | First-strong-character detection, the same rule as `dir="auto"`. |
| `isMixedDirection(text)` / `hasRtlCharacters(text)` | Cheap predicates. |
| `stripBidiControls(text)` | Remove every bidi control character. |
| `classifyChar(char)` | `'L' \| 'R' \| 'EN' \| 'AN' \| 'N'`. |
| `LRI`, `RLI`, `FSI`, `PDI`, `LRM`, `RLM` | The control characters, named. |

### Logical-property helpers

CSS logical properties solve direction in the stylesheet. These are for the values that only exist
at runtime — a drag delta, a popover offset, a transform built from props.

```ts
import { toLogicalStyle, toPhysicalStyle } from 'vue-rtl-kit'

toLogicalStyle({ marginLeft: '8px', textAlign: 'left' })
// { marginInlineStart: '8px', textAlign: 'start' }

toLogicalStyle({ margin: '1px 2px 3px 4px' }, { shorthands: true })
// { marginBlockStart: '1px', marginInlineEnd: '2px', marginBlockEnd: '3px', marginInlineStart: '4px' }

toPhysicalStyle({ marginInlineStart: '8px' }, 'rtl')
// { marginRight: '8px' }   ← for <canvas>, SVG, PDF and email templates

toPhysicalStyle({ marginInline: '1px 2px' }, 'rtl')
// { marginRight: '1px', marginLeft: '2px' }
```

| Function | Description |
| --- | --- |
| `toLogicalStyle(style, options?)` | Physical → logical. `{ size: true }` also maps `width`/`height` and `contain-intrinsic-width`/`height`; `{ values: false }` leaves `textAlign: 'left'` alone; `{ shorthands: true }` expands 1–4-value (or numeric) `margin`/`padding`/`inset`/`borderWidth`/`borderStyle`/`borderColor`/`borderRadius` into logical longhands. |
| `toPhysicalStyle(style, dir)` | Logical → physical, for environments without logical-property support. Expands 1–2-value logical shorthands (`marginInline`, `paddingInline`, `insetInline`, `insetBlock`, `borderInlineWidth/Style/Color`, `scrollMarginInline`, `scrollPaddingInline`, …) to the physical sides for `dir`. |
| `logicalProperty(name, options?)` | One property name, either casing preserved. |
| `logicalArrow(key, dir)` | Map `'ArrowRight'` / `'ArrowLeft'` / `'Home'` / `'End'` / `'ArrowUp'` / `'ArrowDown'` to `'next' \| 'previous' \| 'first' \| 'last' \| 'up' \| 'down' \| null` (`ArrowRight` is `'previous'` in `'rtl'`). |
| `resolvePlacement(placement, dir)` / `toLogicalPlacement(physical, dir)` | Convert between logical and physical placement strings. For example, `'inline-end'` resolves to `'right'` in LTR and `'left'` in RTL. |

Covers margin, padding, border (width/style/colour), corner radii, inset, scroll margin/padding,
overflow, `overscroll-behavior`, size and `contain-intrinsic-width`/`height` (with `{ size: true }`),
and the directional *values* of `text-align`, `float`, `clear`, `caption-side`, `resize`.
Values containing `var()`, `calc()`, `!important` or a top-level `border-radius` `/` slash are
left untouched rather than mis-parsed. Other functions such as `rgb()`, `hsl()` and `env()` are
kept intact and split only at top-level whitespace.

### Floating UI example

Use a logical placement when a popover should follow its trigger's direction, even inside a local
`dir` override. For this example, install `@floating-ui/vue` in your app (`npm install @floating-ui/vue`);
it is not a dependency of vue-rtl-kit.

```vue
<script setup lang="ts">
import { autoUpdate, offset, useFloating } from '@floating-ui/vue'
import { ref } from 'vue'
import { useLogicalPlacement } from 'vue-rtl-kit'

const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const open = ref(false)
const placement = useLogicalPlacement('inline-end', trigger)
const { floatingStyles } = useFloating(trigger, panel, {
  placement,
  middleware: [offset(8)],
  whileElementsMounted: autoUpdate,
})
</script>

<template>
  <div dir="rtl" lang="ar">
    <button ref="trigger" type="button" :aria-expanded="open" @click="open = !open">
      تفاصيل الشحن
    </button>
    <div v-if="open" ref="panel" :style="floatingStyles">يصل طلبك خلال ثلاثة أيام عمل.</div>
  </div>
</template>
```

`inline-end` opens to the right in LTR and to the left in RTL. Floating UI already resolves
`top`/`bottom` alignment suffixes (`-start`/`-end`) using the **floating element's** direction.
Pass a logical value such as `'bottom-start'` directly when that element has the intended direction.
If you pass an already resolved `top`/`bottom` suffix instead, set `direction: ltr` on the positioning
wrapper and set the intended direction on an inner content element so the suffix isn't flipped twice.
See [Popovers on the wrong side](./docs/common-rtl-bugs.md#12-popovers-on-the-wrong-side) for the plain Vue alternative.

### Inline scroll helpers

In RTL, modern browsers start a horizontal scroller at `scrollLeft === 0` on the inline-start
(right) edge and scroll into negative values toward the inline-end (left) edge — breaking carousel
prev/next controls, "at end" checks and `scrollTo({ left })`. These pure helpers (no Vue import)
normalise inline scroll coordinates to a single `0..max` scale in both directions, reading
`getComputedStyle(el).direction` so `dir` islands, `v-rtl` and `<RtlProvider>` all resolve
automatically. Horizontal writing modes (`writing-mode: horizontal-tb`) only.

```ts
import {
  getScrollInline,
  getScrollInlineMax,
  scrollByInline,
  scrollInlineEdges,
  scrollToInline,
} from 'vue-rtl-kit'

getScrollInline(el)                       // distance from inline-start in px, clamped 0..max
getScrollInlineMax(el)                    // max(0, scrollWidth - clientWidth)
scrollToInline(el, 240, { behavior: 'smooth' })
scrollByInline(el, 240, { behavior: 'smooth' }) // positive moves toward inline-end
scrollInlineEdges(el, 1)                  // { atStart, atEnd }
```

| Function | Description |
| --- | --- |
| `getScrollInline(el)` | Distance scrolled from the inline-start edge in px, clamped to `0..max`, identical in LTR and RTL. |
| `getScrollInlineMax(el)` | Maximum scrollable inline distance: `max(0, scrollWidth - clientWidth)`. |
| `scrollToInline(el, offset, options?)` | Clamps `offset` to `0..max` and calls `el.scrollTo` with the physical `left` (`-clamped` in RTL, `+clamped` in LTR). |
| `scrollByInline(el, delta, options?)` | Scrolls by signed inline `delta` (positive moves toward inline-end, negative toward inline-start), clamped to `0..max`. |
| `scrollInlineEdges(el, tolerance?)` | Returns `{ atStart, atEnd }` within `tolerance` px (default `1` to absorb subpixel rounding). |

No overflow returns `0` and `{ atStart: true, atEnd: true }`. Passing `null`, running on the
server, or passing `NaN`/`Infinity` returns `0` or acts as a no-op and never throws. For reactive
Vue components, use `useInlineScroll(target)`.

### Formatting

```ts
import {
  formatCount,
  formatCurrency,
  formatDate,
  formatDisplayName,
  formatList,
  formatNumber,
  formatPlural,
  formatRelativeTime,
  parseNumber,
  pickForm,
  pluralCategory,
} from 'vue-rtl-kit'

formatNumber(1234.5, { locale: 'ar-EG' })                            // '١٬٢٣٤٫٥'
formatNumber(1234.5, { locale: 'ar-EG', numberingSystem: 'latn' })   // '1,234.5'
formatCurrency(2500, 'EGP', { locale: 'ar-EG' })
formatDate(date, { locale: 'ar-SA', calendar: 'islamic-umalqura', dateStyle: 'long' })
formatList(['Ahmed', 'Sara', 'Omar'], { locale: 'ar' })              // 'Ahmed وSara وOmar'
formatList(['PDF', 'CSV'], { locale: 'en', type: 'disjunction' })    // 'PDF or CSV'
formatRelativeTime(-3, 'day', { locale: 'ar-EG' })                   // 'قبل ٣ أيام'
formatRelativeTime(-3, 'day', { locale: 'ar-EG', numberingSystem: 'latn' }) // 'قبل 3 أيام'

const files = {
  zero: 'لا ملفات',
  one: 'ملف واحد',
  two: 'ملفان',
  few: '{count} ملفات',
  many: '{count} ملفًا',
  other: '{count} ملف',
}
formatPlural(11, files, { locale: 'ar' })                            // '11 ملفًا' — not '11 ملفات'
formatPlural(3, files, { locale: 'ar-EG' })                          // '٣ ملفات'
formatPlural(2, { one: '{count} day', other: '{count} days' })       // '2 days'
formatPlural(3, { few: '{count}rd', other: '{count}th' }, { type: 'ordinal' }) // '3rd'

pluralCategory(11, 'ar')                                             // 'many'
pickForm(11, files, 'ar')                                            // '{n} ملفًا'
formatCount(11, files, { locale: 'ar-EG' })                          // '\u2068١١\u2069 ملفًا'
formatCount(3, files, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '3 ملفات'
formatCount(NaN, { other: '{n} items' })                             // 'NaN items'

parseNumber('١٬٢٣٤٫٥', { locale: 'ar-EG' })                          // 1234.5
parseNumber('1.234,5', { locale: 'de' })                             // 1234.5
parseNumber('12abc')                                                 // NaN

formatDisplayName('ar', { type: 'language', locale: 'ar' })          // 'العربية'
formatDisplayName('EG', { type: 'region', locale: 'ar' })            // 'مصر'
formatDisplayName('EGP', { type: 'currency', locale: 'en' })         // 'Egyptian Pound'
```

Thin wrappers over `Intl` that add two things RTL products keep needing: an explicit numbering
system (Arabic locales default to Arabic-Indic digits — plenty of Arabic products want Western
digits for figures, IDs and versions; unrecognized `numberingSystem` values safely fall back to
`'latn'`), and `isolate: true` to wrap the result before it is spliced
into a sentence. `transliterateDigits(text, 'arab' | 'latn' | 'arabext')` converts digits in text
you did not format yourself.

`formatList(items, options)` wraps `Intl.ListFormat` (`type`, `style`) and
`formatRelativeTime(value, unit, options)` wraps `Intl.RelativeTimeFormat` (`numeric`, `style`);
both take the same `locale`, `numberingSystem` and `isolate` options as the other formatters. With
`isolate` set, `formatList` formats the plain items (so conjunctions such as Spanish `e`/`u` or Hebrew
`ו` still follow the next item), wraps every item in the result in a first-strong isolate — so a Latin
name cannot swap places with its Arabic neighbours — and then isolates the whole list as requested.
`formatRelativeTime` returns `''` for a non-finite value, as `formatDate` does for an invalid date.
Each formatter kind keeps its own LRU cache of `Intl` instances (32 entries).

`formatPlural(count, forms, options)` picks the plural form with `Intl.PluralRules` instead of
`n === 1 ? a : b`, which is wrong for Arabic's six categories: `0` is `zero`, `1` `one`, `2` `two`,
`3`–`10` `few`, `11`–`99` `many`, `100` `other`. `forms` is a
`Partial<Record<'zero' | 'one' | 'two' | 'few' | 'many' | 'other', string>>` with `other` required;
a missing category falls back to `other`. Every `{count}` in the chosen form is replaced with
`formatNumber(count, options)`, so `numberingSystem` and `isolate` keep working inside the sentence.
`options` adds `type: 'cardinal' | 'ordinal'` (English `1st` / `2nd` / `3rd`) to the shared options.
`NaN`, `Infinity`, negative and fractional counts select the category the rules report without
throwing; an empty `forms.other` or a runtime without `Intl.PluralRules` returns `''`.

`formatDisplayName(code, options)` wraps `Intl.DisplayNames` so language and country pickers show
names in the page's language — `العربية` instead of `Arabic`, `مصر` instead of `Egypt`. `type` is
required (`'language' | 'region' | 'currency' | 'script' | 'calendar' | 'dateTimeField'`); `style`
(`'long' | 'short' | 'narrow'`) and `languageDisplay` (`'dialect' | 'standard'`, e.g. `en-US` as
"American English" or "English (United States)") are forwarded to `Intl`. An unknown code returns
the code itself (`fallback: 'code'`, the default) or `''` (`fallback: 'none'`); invalid codes and
runtimes without `Intl.DisplayNames` return the same fallback instead of throwing. Instances are
cached in the same bounded LRU (32 entries) as the other formatters, and
`useFormat().value.formatDisplayName` follows `setLocale()`. A language picker usually wants
autonyms instead — each option named in its own language — so pass `locale: tag` per call:

```vue
<script setup lang="ts">
import { useDirection, useFormat } from 'vue-rtl-kit'

const { locale, setLocale } = useDirection()
const format = useFormat()
const locales = ['ar', 'en', 'fa', 'he']
</script>

<template>
  <!-- Autonyms: every option is named in its own language — العربية, English, فارسی, עברית -->
  <select :value="locale" @change="setLocale($event.target.value)">
    <option v-for="tag in locales" :key="tag" :value="tag">
      {{ format.formatDisplayName(tag, { type: 'language', locale: tag }) }}
    </option>
  </select>
</template>
```

`parseNumber(text, options)` is the inverse of `formatNumber` for form input: `Number()` returns
`NaN` for what `formatNumber` writes in `ar-EG`, `fa-IR`, `he`, `de` or `fr`. It takes `locale`
(default `'en'`) and `numberingSystem`, returns `NaN` for empty or invalid text, and never throws.

- The group separator, decimal separator and minus sign are read from `Intl.NumberFormat`
  `formatToParts()` for the locale and numbering system and cached per locale tag (32 entries) —
  there is no separator table. Parse with the `locale` and `numberingSystem` you format with;
  `useFormat().value.parseNumber` is already bound to both.
- Western, Arabic-Indic and Persian digits are read in every locale, along with the locale's own.
- U+061C, U+200E, U+200F, the isolates U+2066–U+2069, NBSP, U+202F and spaces are ignored, so
  `isolate: true` output and space-grouped numbers parse. Embeddings and overrides are not.
- A leading `-`, U+2212 or `+` is a sign; a trailing `%` or `٪` (U+066A) divides by 100.
- Group separators are accepted only between digits of the integer part. Group sizes are not
  checked, so `en-IN` `12,34,567.89` parses — and `1.5` is `15` in `de`, where `.` groups.
  Where the locale groups with a space (`fr`, `sv`), a space between two digits is that group
  separator: `1 234,5` parses and `1,2 3` is `NaN`.
- Letters, currency symbols, exponents, a separator the locale does not use, a second decimal
  separator or a separator on its own give `NaN`. So does `1,234.5` in `ar-EG`, which separates
  with `٬` and `٫`: pass `numberingSystem: 'latn'` to read Western-style separators there.

```ts
parseNumber(formatNumber(-1234567.89, { locale: 'fa-IR', isolate: true }), { locale: 'fa-IR' }) // -1234567.89
parseNumber('12,34,567.89', { locale: 'en-IN' })                     // 1234567.89
parseNumber('١٢٫٥٪', { locale: 'ar-EG' })                            // 0.125
parseNumber('1,234.5', { locale: 'ar-EG', numberingSystem: 'latn' }) // 1234.5
```

### Number input

`normalizeNumericInput` and `formatWhileTyping` (pure, zero Vue imports) accept Western, Arabic-Indic
(`٠–٩`), and Persian (`۰–۹`) digits with both Arabic separators (`٫` `U+066B`, `٬` `U+066C`) and
locale separators, formatting live grouping without jumping the caret. `useNumberInput` binds them
to a numeric `v-model` ref with paste sanitization, `min`/`max` clamping on blur, LTR isolation
inside RTL inputs, and SSR safety:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useNumberInput } from 'vue-rtl-kit'

const price = ref<number | null>(1250.5)
const { inputRef, inputProps } = useNumberInput(price, {
  locale: 'ar-SA',
  numberingSystem: 'arab',
  min: 0,
  max: 1_000_000,
  maxFractionDigits: 2,
})
</script>

<template>
  <input ref="inputRef" v-bind="inputProps" placeholder="٠٫٠٠">
</template>
```

Both `{ normalizeNumericInput }` and `{ useNumberInput }` tree-shake under 1.5 kB gzip. See the
[Localized number input guide](./site/guide/number-input.md) ([العربية](./site/ar/guide/number-input.md))
for the caret algorithm, paste rules, and full API.

### RTL range slider

Use `useRangeSlider` to build a slider with your own markup. Pass a number ref for one thumb or a `[low, high]` tuple ref for two; keep the tuple in ascending numeric order even in RTL.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useRangeSlider } from 'vue-rtl-kit'

const volume = ref(40)
const { trackRef, trackProps, fillStyle, thumbs, thumbStyle } = useRangeSlider({
  modelValue: volume,
  onUpdate(value) { volume.value = value },
  min: 0,
  max: 100,
  dir: 'rtl',
})
</script>

<template>
  <div ref="trackRef" v-bind="trackProps"
    style="position: relative; block-size: 1.5rem; margin-inline: 1rem; background: #e5e7eb">
    <span :style="fillStyle" aria-hidden="true"
      style="position: absolute; inset-block: 0; background: #bfdbfe"></span>
    <div v-for="(thumb, index) in thumbs" :key="index" v-bind="thumb"
      :style="thumbStyle(index)" aria-label="Volume"
      style="position: absolute; inline-size: 1.5rem; block-size: 1.5rem;
        margin-inline-start: -0.75rem; border-radius: 50%; background: #1d4ed8"></div>
  </div>
</template>
```

Bind the track ref and props to the same element. The fill runs from the minimum to the value for one thumb, or between the two values for a tuple. Give each thumb its own accessible name. Horizontal values increase from inline-start, so Left increases the value in RTL; with `orientation: 'vertical'`, values increase from the bottom regardless of direction. Use `minGap` to keep two thumbs apart. See the [range slider guide](./site/guide/range-slider.md) ([العربية](./site/ar/guide/range-slider.md)) for a two-thumb example and the Vue-free slider helpers.

### Time input

A time field that expects `15:30` fails for most of the people typing into it: an Arabic keyboard
types `٣:٣٠ م` (Arabic-Indic digits and `م` for PM), a phone keypad gives `330` or `3.30`, and people
write `3:30 p.m.` or `٣ عصرًا`. `parseTimeInput`, `formatTimeOfDay` and `stepTime` (pure, zero Vue
imports; only the `Intl` and bidi helpers) read all of them, write a time back the way the locale
shows it, and step it for arrow keys:

```ts
import { formatTimeOfDay, parseTimeInput, stepTime } from 'vue-rtl-kit'

parseTimeInput('٣:٣٠ م') // { ok: true, hour: 15, minute: 30, second: 0, text24: '15:30' }
parseTimeInput('330') // { ok: true, hour: 3, minute: 30, second: 0, text24: '03:30' }
parseTimeInput('12 a.m.') // { ok: true, hour: 0, minute: 0, second: 0, text24: '00:00' }
parseTimeInput('١٢ ليلًا') // { ok: true, hour: 0, minute: 0, second: 0, text24: '00:00' }
parseTimeInput('13 PM') // { ok: false, reason: 'range' }
parseTimeInput('3', { hour12: true }) // { ok: false, reason: 'ambiguous' }
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar', isolate: false }) // '٣:٣٠ م'
formatTimeOfDay({ hour: 15, minute: 30 }, { locale: 'ar-MA', isolate: false }) // '١٥:٣٠'
stepTime({ hour: 10, minute: 7 }, { unit: 'minute', delta: 1, step: 15 }) // { hour: 10, minute: 15, second: 0 }
```

`parseTimeInput(text, { hour12 = false, defaultMeridiem?, allowSeconds?, allowEndOfDay? })` never
throws. It removes bidi controls, reads Arabic-Indic and Persian digits (mixed sets too), treats NBSP
and narrow NBSP as spaces, and accepts `:`, `٫` (U+066B) or `.` between hours and minutes, compact
`330` and `1530`, AM/PM with or without dots, `ص`/`م`, and period words from morning to night
(`morning`, `noon`, `afternoon`, `evening`, `night`, `صباحًا`, `ظهرًا`, `عصرًا`, `مساءً`, `ليلًا`).
`12 AM` is `00`, `12 PM` is `12`, a marker on `13`–`23` is `'range'`, and night with 12 or 1–5 is
early morning. Under `hour12`, hours 13–23 still read as 24-hour times, while an hour 1–12 without a
marker takes `defaultMeridiem` or is `'ambiguous'`. `24:00` needs `allowEndOfDay`. Failures are
`{ ok: false, reason: 'empty' | 'syntax' | 'range' | 'ambiguous' }`.

`formatTimeOfDay(time, { locale = 'en', hour12?, numberingSystem?, isolate = true })` uses
`Intl.DateTimeFormat` in UTC with the locale's hour cycle, Arabic-Indic digits for Arabic locales
unless the tag has `-u-nu-`, and wraps the result in FSI … PDI unless `isolate: false`.
`stepTime(time, { unit: 'hour' | 'minute', delta, step = 1, wrap = true })` snaps to the step grid
and wraps or clamps at midnight. `useTimeInput(text, { locale?, hour12?, step?, onCommit? })` binds
them to an `<input>`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useTimeInput } from 'vue-rtl-kit'

const text = ref('')
const { inputAttrs, onBlur, onKeydown, announcement, value } = useTimeInput(text, {
  locale: 'ar-EG',
  step: 15,
  onCommit: time => console.log(time?.text24),
})
</script>

<template>
  <input v-model="text" v-bind="inputAttrs" @blur="onBlur" @keydown="onKeydown">
  <span class="sr-only" aria-live="polite">{{ announcement }}</span>
</template>
```

`{ parseTimeInput }` tree-shakes to about 1 kB gzip without Vue and `{ useTimeInput }` stays under
3 kB. See the [time input guide](./site/guide/time-input.md) ([العربية](./site/ar/guide/time-input.md)).

### One-time codes and PINs

`extractCode`, `normalizeCodeInput`, and `OTP_BOX_DIRECTION` (`'ltr'`) in `src/otp.ts` (pure, zero
Vue imports) pull exact-length verification codes out of Arabic or English SMS text in any Unicode
decimal digit system (`0–9`, Arabic-Indic `٠–٩`, Persian `۰–۹`, fullwidth, Devanagari, Bengali,
Thai, …) — ignoring horizontal spaces, dashes, and bidi marks between digits while skipping
wrong-length runs such as phone numbers or expiry minutes. Split OTP and PIN boxes always run left
to right (`dir="ltr"`), even inside `dir="rtl"` pages and forms. `useOtpInput` manages `N` split
inputs with focus forwarding, Backspace back-stepping on empty boxes, visual arrow-key navigation
regardless of page direction, paste anywhere via `extractCode`, `inputmode="numeric"`,
`autocomplete="one-time-code"` on the first box, `dir="ltr"`, translated `aria-label`s
(`"Digit i of N"` / `"الرقم i من N"`), single-fire `onComplete`, optional `autoSubmit`, and SSR
safety:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useOtpInput } from 'vue-rtl-kit'

const code = ref('')
const { boxes, containerProps, complete, clear } = useOtpInput(code, {
  length: 6,
  onComplete(value) {
    console.log('Verify:', value)
  },
})
</script>

<template>
  <form dir="rtl" lang="ar">
    <div v-bind="containerProps">
      <input v-for="(box, i) in boxes" :key="i" v-bind="box">
    </div>
    <button type="submit" :disabled="!complete">تأكيد</button>
    <button type="button" @click="clear(true)">مسح</button>
  </form>
</template>
```

Both `{ extractCode }` and `{ useOtpInput }` tree-shake under 1.5 kB gzip. See the
[One-time codes and PINs guide](./site/guide/otp.md) ([العربية](./site/ar/guide/otp.md))
for real Arabic SMS examples, visual-order rules, and the full API.

### SMS segment counter

Use `smsInfo(text)` to estimate how many standard SMS segments the draft will take.
GSM-7 allows 160 septets for a single segment or 153 per multipart segment; Unicode
(`'ucs2'`) allows 70 or 67 UTF-16 code units. The estimate keeps GSM-7 escape pairs and
UTF-16 surrogate pairs together. `forcing` gives the UTF-16 offset of each character that
forces Unicode. `suggestGsm7(text)` offers a punctuation and space edit, without changing
Arabic letters or removing unsupported characters. Recount the suggestion before applying it.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { SmsCounter } from 'vue-rtl-kit'

const message = ref('مرحبًا، طلبك جاهز للاستلام.')
</script>

<template>
  <div dir="rtl" lang="ar">
    <label for="sms-message">نص الرسالة</label>
    <textarea id="sms-message" v-model="message" dir="auto" aria-describedby="sms-count"></textarea>
    <SmsCounter id="sms-count" :text="message" locale="ar-u-nu-arab" />
  </div>
</template>
```

Import `SmsCounter` locally, or use `useSmsCounter` with your own markup. Leave the
visible label non-live: the component already has a polite status for segment-count changes.
This is an SMS estimate; carrier rules may vary, and it does not measure push notification
payloads. See the [SMS segment counter guide](./site/guide/sms-counter.md)
([العربية](./site/ar/guide/sms-counter.md)) for reactive options, slot props, and examples.

### Plural counts

`formatPlural()` is the original `{count}` helper. When the number is placed into a sentence with a different placeholder, or when only the form is needed, use the dedicated module: `pluralCategory(n, locale)`, `pickForm(n, forms, locale)`, `formatCount(n, forms, options)` and `usePluralize(forms)`.

`pluralCategory()` wraps `Intl.PluralRules` and returns the CLDR category. Arabic uses all six: `0` `zero`, `1` `one`, `2` `two`, `3`–`10` `few`, `11`–`99` `many`, `100` `other`; `103` returns to `few` and `111` to `many` because the rule reads the last two digits. The sign is ignored for the category (`-3` is `few`) and kept in the number.

`formatCount()` selects the form and replaces every `{n}` with `formatNumber(n, options)`. The number defaults to a first-strong isolate so it keeps its place in a `dir="rtl"` paragraph; pass `isolate: false` to turn that off. `locale`, `numberingSystem` (`'latn'`, `'arab'`, `'arabext'`, …) and the other `Intl.NumberFormatOptions` work as they do elsewhere. Fractions follow CLDR — Arabic fractions are `other`. A missing category falls back to `forms.other`; an empty `forms.other` returns `''`. Bad input never throws: `NaN`, `Infinity` and non-numbers use `other` and the raw value.

```ts
import { formatCount, pickForm, pluralCategory } from 'vue-rtl-kit'

const cartItems = {
  zero: 'لا عناصر',
  one: 'عنصر واحد',
  two: 'عنصران',
  few: '{n} عناصر',
  many: '{n} عنصرًا',
  other: '{n} عنصر',
}

pluralCategory(3, 'ar')                                       // 'few'
pickForm(11, cartItems, 'ar')                                 // '{n} عنصرًا'
formatCount(11, cartItems, { locale: 'ar-EG' })               // '\u2068١١\u2069 عنصرًا'
formatCount(1000, cartItems, { locale: 'ar-EG', numberingSystem: 'arabext', isolate: false }) // '۱٬۰۰۰ عنصر'
formatCount(-3, cartItems, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '\u200E-3 عناصر'
formatCount(1.5, cartItems, { locale: 'ar', numberingSystem: 'latn', isolate: false }) // '1.5 عنصر'
```

`usePluralize(forms)` binds the same helpers to the nearest `<RtlProvider>` (or the root store) locale and to the numbering system configured in `createRtl()`. It returns a callable function plus `pickForm`, a computed `form` helper and the bound `numberingSystem`:

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { usePluralize } from 'vue-rtl-kit'

const items = ref(11)
const itemForms = {
  zero: 'لا عناصر',
  one: 'عنصر واحد',
  two: 'عنصران',
  few: '{n} عناصر',
  many: '{n} عنصرًا',
  other: '{n} عنصر',
}
const pluralize = usePluralize(itemForms)
const cartLabel = computed(() => pluralize(items.value))
</script>

<template>
  <p dir="rtl" lang="ar">{{ cartLabel }} في السلة</p>
</template>
```

With `createRtl({ defaultLocale: 'ar-EG', numberingSystem: 'arab' })` the cart reads `١١ عنصرًا في السلة`; `setLocale('en')` changes the category and digits. The composable holds only computed refs and closures, with no DOM access, watchers or lifecycle hooks. Both `{ formatCount }` and `{ usePluralize }` tree-shake under 1.5 kB gzip. See the [plural counts guide](./site/guide/plural.md) ([العربية](./site/ar/guide/plural.md)).

### Locale helpers

`directionOfLocale(tag, fallback?)` resolves a BCP-47 tag to a direction. An explicit script
subtag in the language portion, before any singleton such as `-u-` or `-x-`, wins over the
language default. Extension and private-use subtags do not change direction.

| Locale tags | Direction | Reason |
| --- | --- | --- |
| `ar-u-nu-latn`, `he-x-abcd` | `rtl` | Numbering-system extensions and private-use text are not scripts. |
| `ha`, `ku` | `ltr` | Hausa and Kurdish default to Latin in CLDR. |
| `ha-Arab`, `ku-Arab`, `az-Arab` | `rtl` | An explicit Arabic script overrides the language default. |
| `ar-Latn`, `ku-Latn` | `ltr` | An explicit Latin script overrides the language default. |
| `pnb`, `mzn`, `lrc`, `glk`, `bal`, `sdh` | `rtl` | These languages default to RTL scripts. |
| `fr` or another well-formed non-RTL language | `ltr` | The fallback is used only for empty or invalid tags. |

`resolveDirection` checks an explicit locale map first (exact tag, then language), then applies
these rules. For an unpinned store starting in Arabic, `setLocale('fr')` changes direction to
`ltr` even when `fr` is not in `locales`. Likewise, `<RtlProvider locale="fr">` infers `ltr`
inside an RTL parent unless its direction is explicitly set. Explicit map overrides and pinned
directions remain authoritative.

Also exported: `normaliseLocales`, `oppositeDirection`, `RTL_LANGUAGES`.

### Arabic text cleanup

Use `findTextIssues` to review edits to pasted text, or `fixArabicText` to apply them. Unlike search folding, cleanup keeps tashkeel and local digits and does not turn `أ` or `إ` into `ا`.

```ts
import { findTextIssues, fixArabicText } from 'vue-rtl-kit'

findTextIssues('📚کِتاب') // [{ code: 'letter-variant', start: 2, end: 3, found: 'ک', suggested: 'ك' }]
fixArabicText('کِــتابـ \u00A0سارة ١') // 'كِـتاب سارة ١'
fixArabicText('oند وجo helloبكم') // 'هند وجه helloبكم'
fixArabicText('می\u200Cروم', { locale: 'fa-IR' }) // 'می\u200Cروم'
```

Cleanup keeps one medial tatweel between Arabic letters (combining marks do not break the pair) and removes stray tatweels at boundaries. ASCII spaces and nonbreaking spaces collapse to one ASCII space, even for a lone NBSP; use `spaces: false` to keep them. `letters` maps `ۀ` (U+06C0) to `ه` except in `fa` and `ur`. `lookalikes` corrects a single mapped Latin or Cyrillic letter at either edge of an Arabic word, or a whole run of mapped letters inside it; words like `hello` and `Python` are never partially rewritten.

Issue ranges are sorted, non-overlapping `[start, end)` offsets in the original UTF-16 string. For a Vue form, `useArabicTextFix` previews the result; `apply()` writes it back. For automatic cleanup, import `vArabicClean` locally in `<script setup>` and use `v-arabic-clean` on blur or `v-arabic-clean.input` while typing. Both use the same options as the helpers. See the [rules and Vue examples](./site/guide/text-fix.md) ([العربية](./site/ar/guide/text-fix.md)).

### Arabic harakat

Arabic text mixes fully vowelled, partly vowelled and bare words, and ad hoc regexes break shadda order, tatweel and Quranic marks. `stripHarakat`, `inspectHarakat`, `normalizeHarakat` and `hasHarakat` are pure, Vue-free, DOM-free helpers in `src/harakat.ts`:

```ts
import { hasHarakat, inspectHarakat, normalizeHarakat, stripHarakat } from 'vue-rtl-kit'

hasHarakat('مُحَمَّد')                                                // true
stripHarakat('مُـحَمَّدٌ قَالَ\u06D6')                                // 'مـحمد قال\u06D6'
stripHarakat('مُحَمَّدٌ', { keep: ['\u0651'] })                       // 'محمّد'
stripHarakat('مُـحَمَّدٌ قَالَ\u06D6', { quranic: true, tatweel: true }) // 'محمد قال'
normalizeHarakat('رَب\u0650\u0651') === normalizeHarakat('رَب\u0651\u0650') // true
inspectHarakat('الشَمسُ رَب\u0650\u0651 5\u064E')
// { letters: 7, marked: 4, coverage: 4/7, words: [..., { missingShadda: true }], issues: [...] }
```

`stripHarakat(text, { keep, quranic, tatweel, daggerAlef })` removes fatha, damma, kasra, sukun, shadda, tanwin and optional dagger alef (default `true`), keeps tatweel and Quranic annotation marks unless opted in, and keeps any characters listed in `keep`. `inspectHarakat(text)` returns `{ letters, marked, coverage, words, issues }` with UTF-16 code unit offsets, detecting missing sun-letter shadda on vowelled definite words and four issue codes (`'orphan-mark'`, `'double-vowel'`, `'order'`, `'mark-on-non-letter'`). `normalizeHarakat(text, { order, dedupe, dropOrphans })` canonicalizes mark order (`'shadda-first'` by default, or `'vowel-first'`), drops duplicate vowels and marks after spaces or digits, preserves base letters, bidi controls, joiners, tatweel and Quranic marks, and guarantees `stripHarakat(normalizeHarakat(x)) === stripHarakat(x)`. In Vue, `useHarakat(text, options?)` exposes read-only computed `stripped`, `normalized`, `coverage` and `issues` refs and is SSR-safe. See the [harakat guide](./site/guide/harakat.md) ([العربية](./site/ar/guide/harakat.md)).

### Arabic punctuation

Use `localizePunctuation` on plain text pasted from chat or a CMS. It follows the preceding strong letter, so English commas stay put. It skips links, email addresses, backtick code spans, times and Western decimals.

```ts
import { findPunctuationIssues, localizePunctuation } from 'vue-rtl-kit'

localizePunctuation('مرحبا ,كيف حالك?') // 'مرحبا، كيف حالك؟'
localizePunctuation('قال "الخصم ١,٢٣٤.٥%..."', { quotes: 'guillemets', ellipsis: true }) // 'قال «الخصم ١٬٢٣٤٫٥٪…»'
findPunctuationIssues('هل وصلت?') // [{ code: 'question', index: 7, length: 1, found: '?', suggestion: '؟' }]
```

Defaults: `{ to: 'arabic', quotes: 'keep', ellipsis: false, spacing: true }`. Use `to: 'latin'` to reverse sentence and numeric punctuation without changing digits. Quote styles `'guillemets'`, `'curly'` and `'straight'` affect matched pairs only. Edits use original UTF-16 offsets. In Vue, `useArabicPunctuation` previews the same edits before `apply()` writes them back.

**علامات الترقيم العربية:** صحّح ترقيم النص المنسوخ وفواصل الأعداد وعلامات الاقتباس دون تغيير الروابط والعبارات الإنجليزية. عاين التعديلات قبل حفظها في Vue. [الدليل بالعربية](./site/ar/guide/punctuation.md) · [English guide](./site/guide/punctuation.md)

### Text diffs

Use `diffText` to review edits to Arabic text — a CMS revision, a translation review, a contract redline — without splitting joined letters, drowning the review in tashkeel noise, or reordering insertions and deletions inside RTL paragraphs. It runs a linear-space Myers diff over grapheme-safe tokens and returns ordered segments:

```ts
import { diffStats, diffText } from 'vue-rtl-kit'

diffText('مرحبا بالعالم', 'مرحبا يا بالعالم')
// [{ type: 'equal', text: 'مرحبا ' }, { type: 'insert', text: 'يا ' }, { type: 'equal', text: 'بالعالم' }]
diffText('وافق المجلس،', 'وافق المجلس.') // [{ type: 'equal', text: 'وافق المجلس' }, { type: 'delete', text: '،' }, { type: 'insert', text: '.' }]
diffText('محمد', 'مُحَمَّد', { ignoreTashkeel: true }) // [{ type: 'equal', text: 'مُحَمَّد' }]
diffText('محمد', 'محمود', { granularity: 'char' }) // [{ type: 'equal', text: 'محم' }, { type: 'insert', text: 'و' }, { type: 'equal', text: 'د' }]
diffStats(diffText('تم حذف هذا النص', 'تم إضافة هذا النص الجديد')) // { inserted: 2, deleted: 1, unchanged: 3 }
```

Word granularity (the default) compares words, whitespace runs, and punctuation runs as separate tokens, so a trailing comma or full stop edit no longer replaces the whole word — while boundaries never fall inside an Arabic word, a grapheme, or an emoji ZWJ sequence (Arabic decimal/thousands separators stay inside numbers). `'char'` compares extended grapheme clusters, so a base letter keeps its tashkeel and an emoji ZWJ sequence or flag stays one unit. Four flags fold comparison keys only — the output keeps the original spelling (`equal` and `insert` from `after`, `delete` from `before`): `ignoreTashkeel`, `ignoreTatweel`, `normalizeDigits` (Arabic-Indic and Persian digits as ASCII), and `normalizeAlef` (`آ`/`أ`/`إ`/`ٱ` as `ا`). A token that folds away completely (a lone tatweel or tashkeel mark) never produces a change in either granularity. `diffStats` counts inserted, deleted, and unchanged words on the emitted text.

For Vue, `useTextDiff(before, after, options?)` exposes computed `segments` and `stats` following values, refs, or getters. The locally imported `<TextDiff>` renders `<ins>` and `<del>` inside a `dir="auto"` container with every segment isolated (`unicode-bidi: isolate`) — equal text gets its own `<span>` — so mixed Arabic and English segments keep their logical order; a visually hidden alternative reads the revised text plus the inserted and deleted words in Arabic and English. The test suite enforces a 500 ms budget for 3600 words with 40 scattered edits (about 5 ms measured). See the [guide and Vue examples](./site/guide/text-diff.md) ([العربية](./site/ar/guide/text-diff.md)).

### Search helpers

Stored Arabic, Persian and Hebrew names routinely carry hamza variants (`أحمد`), harakat
(`مُحَمَّدٌ`), tatweel (`عـبـدالله`), Hebrew points (`שָׁלוֹם`) or presentation ligatures (`سﻼم`), while
visitors type bare letters and ASCII digits (`احمد`, `محمد`, `عبدالله`, `فاطمه`, `مصطفي`, `שלום`,
`123`) — so `name.includes(query)` returns `false`. These pure helpers (zero Vue imports) fold text
for client-side filtering and return UTF-16 highlight offsets against the **original** string:

```ts
import { findSearchMatches, foldSearchText, matchesSearch } from 'vue-rtl-kit'

foldSearchText('أَحْمَد عـبـدالله ١٢٣')              // 'احمد عبدالله 123'
matchesSearch('فاطمة مصطفى', 'فاطمه مصطفي')          // true
matchesSearch('فاطمة', 'فاطمه', { taMarbuta: false }) // false
matchesSearch('שָׁלוֹם עֲלֵיכֶם', 'שלום עליכם')        // true

const text = 'مرحبا مُحَمَّدٌ في القاهرة'
const ranges = findSearchMatches(text, 'محمد')       // [{ start: 6, end: 15 }]
text.slice(ranges[0].start, ranges[0].end)            // 'مُحَمَّدٌ' (trailing marks stay inside <mark>)
```

| Function | Description |
| --- | --- |
| `foldSearchText(text, options?)` | Return the normalised search key: apply `NFKC` (unfolding presentation forms and lam-alef ligatures), strip Arabic harakat (`U+064B`–`U+065F`, `U+0670`, `U+06D6`–`U+06ED`), tatweel (`U+0640`), Hebrew points (`U+0591`–`U+05C7`) and Unicode bidi controls, map `آ`/`أ`/`إ`/`ٱ` → `ا`, `ؤ` → `و`, `ئ`/`ى`/`ی` → `ي`, `ک` → `ك`, `ة` → `ه`, and Arabic-Indic / Persian digits → ASCII `0`–`9`, lowercase Latin, and collapse whitespace runs to `' '`. |
| `matchesSearch(text, query, options?)` | `true` when folded `text` contains folded `query`. An empty or marks-only `query` matches (`true`); `null` or `undefined` `text` returns `false`. |
| `findSearchMatches(text, query, options?)` | Sorted, non-overlapping `{ start, end }` UTF-16 code-unit ranges in the **original** `text`, with `end` extended over trailing combining marks so `<mark>` never splits a letter from its harakat or niqqud. Preserves offsets across surrogate pairs (emoji) and lam-alef ligatures. Empty or marks-only `query` and `null` `text` return `[]`. |

`SearchOptions` flags all default to `true`: `taMarbuta` (`U+0629` → `U+0647`), `alefMaqsura`
(`U+0649` → `U+064A`; `ئ` `U+0626` and Persian `ی` `U+06CC` always fold to `ي` `U+064A`), and
`digits` (Arabic-Indic and Persian digits → ASCII). None of the three helpers ever throws. **No
stemming, root extraction, morphological analysis or fuzzy matching is performed** — only
character-level folding and exact folded substring matching.

### Hashtags and mentions

A feed that links its tags with `/#([\w]+)/g` fails on Arabic posts. The pattern stops `#تقدير_جيد` at the first Arabic letter or at the underscore, cuts `#نیم‌شه` at the zero-width non-joiner, swallows the Arabic comma that follows (`#تقدير،`), takes the `#` of `a#b`, of an email address and of a URL fragment for a tag, and, because `#` is a weak character, draws `#vue` inside an Arabic paragraph as `vue#`. `findTags`, `normalizeTag`, `countTags` and `tagSegments` (pure, zero Vue imports) and the SSR-safe `useTags` handle all five:

```ts
import { countTags, findTags, normalizeTag, tagSegments } from 'vue-rtl-kit'

findTags('#تقدير_جيد، @vue.core!')
// [{ start: 0, end: 10, kind: 'hashtag', value: 'تقدير_جيد', raw: '#تقدير_جيد' },
//  { start: 12, end: 21, kind: 'mention', value: 'vue.core', raw: '@vue.core' }]
findTags('a#b me@mail.com https://example.com/#/about #123') // []
normalizeTag('#Vue') // 'vue'
normalizeTag('#نیم‌شه') // 'نيمشه'
countTags('#Vue #vue #nuxt') // Map { 'vue' => 2, 'nuxt' => 1 }
tagSegments('مرحبا #vue')
// [{ type: 'text', text: 'مرحبا ' },
//  { type: 'tag', text: '\u2068#vue\u2069', kind: 'hashtag', key: 'vue', dir: 'ltr' }]
```

| Option | Default | Description |
| --- | --- | --- |
| `kinds` | `['hashtag', 'mention']` | Which kinds `findTags` returns. An empty list finds nothing. |
| `maxLength` | `100` | Longest tag in code points, without its sign. A longer tag is skipped whole, never cut. `Infinity` removes the limit. |
| `ignore` | `[]` | `{ start, end }` ranges, such as the spans of URLs, whose tags are skipped. |

A hashtag is `#` followed by letters from any script, combining marks, digits (`0`–`9`, `٠`–`٩`, `۰`–`۹`), underscores and ZWNJ. It starts with a letter, digit or underscore, is not all digits, does not follow a letter, digit, underscore, slash, `#` or `@`, and ends before whitespace, emoji, ASCII punctuation and the Arabic comma `،`, semicolon `؛`, question mark `؟` and full stop `۔`. A mention is the same after `@`, and may also contain dots and hyphens, only between two tag characters. `normalizeTag` drops the sign and every ZWNJ and applies `foldSearchText`, so `#Vue`, `#vue` and `@VUE` are counted as one key, as are `#فاطمة` and `#فاطمه`. `tagSegments` returns `{ type: 'text', text }` and `{ type: 'tag', text, kind, key, dir }` segments, each tag wrapped in `FSI` ... `PDI` so its sign stays at its start in an LTR or RTL paragraph (`isolate: false` opts out); render it as text, never with `v-html`. `useTags(text, options?)` returns `tags`, `segments` and `keys` computed refs for a composer, and accepts values, refs or getters. See the [hashtags and mentions guide](./site/guide/tags.md) ([العربية](./site/ar/guide/tags.md)).

### Search result snippets

A result list shows a short excerpt around each hit with the match highlighted. Cutting it with
`text.slice(index - 60, index + 60)` counts UTF-16 code units: it separates a letter from its
harakat, splits an emoji, stops in the middle of a word, and the `…` it adds is a neutral character
that the bidi algorithm can draw on the wrong side. `buildSnippet` and `segmentsToHtml` (pure, zero
Vue imports, built on `findSearchMatches` and the bidi helpers), the SSR-safe `useSnippet` and the
`<HighlightText>` component do it by whole letters and whole words:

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

| Option | Default | Description |
| --- | --- | --- |
| `radius` | `60` | Characters of context on each side of a match. A letter with its harakat, tatweel or joiner, an emoji sequence and a flag each count as one. `0` keeps the matched word alone; `Infinity` keeps the whole text. |
| `maxMatches` | `3` | Most matches to highlight, from the start of the text. `matchCount` still reports every match. |
| `ellipsis` | `'…'` | Marker for left-out text; `''` writes none. |
| `wordBoundary` | `true` | Widen each cut to the nearest whitespace so no word is shown in part. |
| `search` | `{}` | The `taMarbuta`, `alefMaqsura` and `digits` switches of the [search helpers](#search-helpers). |

`buildSnippet(text, query, options?)` finds matches with the search helpers' folding (harakat,
tatweel, alef and hamza forms, `ى`/`ي`, `ة`/`ه`, digit shapes, letter case), for one query or an
array of queries, and returns `{ segments, truncatedStart, truncatedEnd, matchCount, dir }`. Joining
the `text` of every `{ text, match }` segment gives the excerpt. Windows that meet are merged, so
matches closer than the radius share one window; the others are joined by one ellipsis. No cut and
no highlight ever splits a letter from its combining marks, tatweel, ZWNJ or ZWJ, an emoji ZWJ
sequence or a flag, and the clusters come from one regular expression rather than `Intl.Segmenter`,
so the server and the browser cut at the same offsets. An ellipsis is written only where text was
left out, and each one sits between two direction marks (RLM when `dir` is `'rtl'`, LRM otherwise),
so it stays on the side of the cut in RTL and LTR containers. `dir` is `detectDirection` of the whole
text. Bidi controls such as `U+202E` are removed from the input, and with no match, an empty query or
a query longer than the text the result is the start of the text. `segmentsToHtml(segments, { tag =
'mark', className? })` escapes `&`, `<`, `>` and both quotes and returns HTML that is safe for
`v-html`; `<HighlightText :text="body" :query="query" />` renders text nodes and `<mark>` elements
without any HTML string. See the [search result snippets guide](./site/guide/snippet.md)
([العربية](./site/ar/guide/snippet.md)).

### Locale-aware comparison and sorting

Use `compareText` for a comparator and `sortByLocale` for a new, stably sorted array. Both use a
bounded cache of `Intl.Collator` instances. Unlike the search helpers, they keep the locale’s
letter ordering instead of folding spelling variants.

```ts
import { compareText, sortByLocale } from 'vue-rtl-kit'

compareText('مُحَمَّد', 'مـحمد', { locale: 'ar' }) // 0
compareText('احمد', 'أحمد', { locale: 'ar' }) !== 0 // true
compareText('طلب ٢', 'طلب ۲', { locale: 'ar' }) // 0
compareText('طلب ٢', 'طلب 10', { locale: 'ar' }) < 0 // true

sortByLocale(['طلب ١٠', 'طلب ٢', 'طلب ۳'], { locale: 'ar' })
// ['طلب ٢', 'طلب ۳', 'طلب ١٠']

const contacts = [{ name: 'سارة' }, { name: 'بدر' }]
sortByLocale(contacts, { locale: 'ar', key: (contact) => contact.name })
// [{ name: 'بدر' }, { name: 'سارة' }]; contacts is unchanged
```

`compareText` returns a negative number, zero, or a positive number; don’t rely on exactly `-1` or
`1`. Numeric ordering is on by default: Western, Arabic-Indic, and Persian digits compare by
value. `ignoreDiacritics` defaults to `true` and strips only Arabic tashkeel (vowel marks,
shadda, sukun, and superscript alef) and tatweel before comparing. Plain alef, hamza forms, madda,
Latin accents, and letter case still follow the locale's collation rules. `caseFirst` accepts
`'upper'` or `'lower'` to prioritize case; `'false'` (the default) sets no case priority but still compares case.

`sortByLocale` uses each string as its own key; pass `key` to select a string from each object.
For both helpers, `direction` defaults to `'asc'`; use `'desc'` for descending order. Actual empty
strings (`''`) always come first. A `null` or `undefined` key throws `TypeError` in development and
always sorts last in production, even in descending order. Equal keys keep their input order
when sorting.

The standalone functions default to `locale: 'en'` and must be imported explicitly in Nuxt.
`useFormat().value.compareText` and `useFormat().value.sortByLocale` use the current scope locale.
Pass a locale tag or an ordered array such as `['ar-EG', 'ar', 'en']` to override it for one call.
See [Locale-aware sorting](https://marwanmaher0.github.io/vue-rtl-kit/guide/text-helpers#locale-aware-sorting)
for more examples.

### Alphabet index

Group a mixed Arabic and Latin directory without changing how its names are written:

```ts
import { alphabetLetters, getInitial, groupByInitial } from 'vue-rtl-kit'

alphabetLetters('abjadi').slice(0, 4) // ['ا', 'ب', 'ج', 'د']
getInitial('  أَحْمَد') // 'ا'
getInitial('Élodie') // 'E'
getInitial('الشَّمْس', { stripArticle: true }) // 'ش'
groupByInitial(['Élodie', 'أحمد ١٠', 'أحمد ٢', '١٢ لخدمات التوصيل'], { locale: 'ar' })
// [{ letter: 'ا', items: ['أحمد ٢', 'أحمد ١٠'] }, { letter: 'E', items: ['Élodie'] },
//  { letter: '#', items: ['١٢ لخدمات التوصيل'] }]
```

`alphabetLetters(order?)` lists all 28 Arabic letters in hijai order (`'hijai'`, the default) or
Eastern abjadi order (`'abjadi'`), then `A`–`Z` and `#`, even when there are no entries.
`getInitial` normalizes Unicode, ignores tashkeel, tatweel, and leading whitespace, and folds
Arabic letter variants to their section labels. Digits (Western, Arabic-Indic, or Persian), empty
text, and symbol or unsupported initials go under `#`. By default an initial `ال` or `ٱل` is kept;
opt into `stripArticle: true` to ignore it once before an Arabic letter. That only changes the
section, not the label or the sorting key.

`groupByInitial` returns only nonempty sections, with stable locale-aware sorting on the original
labels inside each section (`locale` defaults to `'en'`; pass `key` to read labels from objects).
It does not modify the input. `useAlphabetIndex` exposes those sections and the full list of
jump letters with enabled states. Render empty letters as disabled buttons and isolate mixed-direction
names with `<bdi>`.

`scrollTo(letter)` does nothing unless you pass a `sectionElement` callback that returns the target element.
The composable can build the index during SSR without reading the DOM. See the
[alphabet index guide](./site/guide/alphabet-index.md) ([العربية](./site/ar/guide/alphabet-index.md)) for a complete Vue contact list example.

### Arabic list markers

Arabic contracts, regulations and religious editions number their clauses two ways that browsers do not provide: abjad numerals (حساب الجُمَّل), where `ا` is 1 and `قيا` is 111, and the hijai letter sequence `ا، ب، ت`. `toAbjad` writes 1–1999 with the standard values, largest value first, `fromAbjad` reads such a numeral back, and `listMarker` builds one marker with its punctuation, wrapped in a right-to-left isolate so the punctuation follows the number on its left in RTL instead of drifting to the wrong side or joining digits at the start of the item:

```ts
import { counterStyleCss, fromAbjad, listMarker, toAbjad } from 'vue-rtl-kit'

toAbjad(1) // 'ا'
toAbjad(26) // 'كو'
toAbjad(66) // 'سو'
toAbjad(100) // 'ق'
toAbjad(111) // 'قيا'
toAbjad(999) // 'ظصط'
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
```

`listMarker(value, style, suffix?)` takes the styles `'abjad'` (default for the directive), `'hijai'`, `'arabic-indic'` and `'latin'`, and the suffix `'-'` (default), `')'`, `'.'` or `'none'`. `hijai` uses the letters of the [alphabet index](#alphabet-index) and continues with two letters (`اا`, `اب`) after the 28th, as spreadsheet columns do. Values `abjad` cannot write, including 0 and 2000, fall back to Arabic-Indic digits. `toAbjad` throws `RangeError` outside 1–1999; `listMarker` throws it for a non-integer value or an unknown style or suffix; `fromAbjad` ignores spaces, tashkeel, tatweel and common separators, accepts the usual alef and ya variants, and returns `null` for other characters, repeated or out-of-order letters and values above 1999.

`counterStyleCss(name, style, suffix?)` returns a CSS `@counter-style` rule, so a plain `<ol>` can use `list-style-type` and let the browser draw native markers. The abjad rule is additive with `range: 1 1999` and `fallback: arabic-indic`; `hijai` uses the alphabetic system.

```ts
import { counterStyleCss } from 'vue-rtl-kit'

const style = document.createElement('style')
style.textContent = counterStyleCss('contract-clauses', 'abjad')
document.head.appendChild(style)
```

```html
<ol dir="rtl" style="list-style-type: contract-clauses">
  <li>تلتزم الأطراف…</li>
</ol>
```

`v-arabic-list` applies a style to an `<ol>` and honours its `start` and `reversed` attributes. A bare directive means abjad with a hyphen; pass a style name or `{ style, suffix }`. `createRtl()` registers it globally; otherwise register `vArabicList` with `app.directive('arabic-list', vArabicList)`.

```vue
<script setup>
import { vArabicList } from 'vue-rtl-kit'

const clauses = ['البند الأول', 'البند الثاني', 'البند الثالث']
</script>

<template>
  <ol v-arabic-list dir="rtl">
    <li v-for="clause in clauses" :key="clause">{{ clause }}</li>
  </ol>

  <!-- ا)، ب)، ت) counted from the last item -->
  <ol v-arabic-list="{ style: 'hijai', suffix: ')' }" dir="rtl" reversed :start="clauses.length">
    <li v-for="clause in clauses" :key="clause">{{ clause }}</li>
  </ol>
</template>
```

Browsers with `@counter-style` (Chrome 91, Firefox 33, Safari 17) keep native markers: the directive adds one stylesheet per document, reserves `2.5em` of `padding-inline-start` when the list has none, and names the rule in `list-style-type`. Older browsers get a marker before each item's text, drawn by a `::before` rule from a `data-arabic-list-marker` attribute on the `<li>`, so the item's own text is unchanged for `textContent`, copy and paste, and find in page; items added or reordered by Vue are marked again. When the list is removed, the directive puts back the styles it changed. On the server the directive only sets `list-style-type: vue-rtl-kit-<style>`; add `counterStyleCss('vue-rtl-kit-abjad', 'abjad')` to your global styles for markers in the server HTML. See the
[list markers guide](./site/guide/list-markers.md) ([العربية](./site/ar/guide/list-markers.md)).

### Kashida justification

For a single-line Arabic heading, extend the joins between letters with tatweel (`ـ`, U+0640) rather than widening the spaces between words. `kashidaPoints` finds the eligible insertion offsets, `stretchWord` sets the number of tatweels, and `justifyLine` adds only as many as fit, up to three per word. Repeating a call does not accumulate tatweels.

```ts
import { justifyLine, stretchWord } from 'vue-rtl-kit'

stretchWord('شـمس', 2) // 'شـمـس'
// Count UTF-16 units for this example only; use measured widths for typography.
justifyLine('شمس الصباح', 12, line => line.length) // { text: 'شـمس الصـباح', added: 2 }
```

In Vue, `useKashidaJustify(elRef, textRef, { targetUnits: 320 })` writes the fitted line into a plain-text heading on resize. The optional cap is in pixels; a narrower content box still wins. Bind its returned ref in the template to render the original title during SSR. See the [kashida guide](./site/guide/kashida.md) ([العربية](./site/ar/guide/kashida.md)) for joining rules and a complete heading example.

### Truncation

`name.slice(0, max) + '…'` counts UTF-16 code units: it orphans tashkeel from its base letter, splits
emoji ZWJ sequences and flags, and strands the ellipsis at the visual right end of RTL text cut
inside an LTR card. `truncateText` (pure, zero Vue imports) counts and cuts by grapheme clusters
with `Intl.Segmenter`, counts the ellipsis inside the limit, and trims trailing whitespace and
tatweel before it:

```ts
import { truncateText } from 'vue-rtl-kit'

truncateText('مُحَمَّدٌ عَبْدُ اللَّهِ', 5)                    // 'مُحَمَّدٌ…' — marks stay attached
truncateText('👨‍👩‍👧‍👦🇪🇬🎉🎉', 3)                               // '👨‍👩‍👧‍👦🇪🇬…' — family and flag stay whole
truncateText('مرحبا بالعالم يا أصدقاء', 14, { unit: 'word' })  // 'مرحبا بالعالم…' — last word boundary that fits
truncateText('الإصدار v1.2.3 متاح الآن', 12, { unit: 'word', isolate: true })
// '\u2068الإصدار\u2026\u2069' — FSI ... PDI keeps the ellipsis at the logical (visual left) end in an LTR card
```

| Option | Default | Description |
| --- | --- | --- |
| `ellipsis` | `'…'` (`U+2026`) | Marker appended when the text is cut; its clusters count inside `maxLength`. |
| `unit` | `'grapheme'` | `'word'` cuts at the last word boundary that fits; falls back to graphemes when one word is longer than the limit. |
| `locale` | runtime default | BCP 47 locale passed to `Intl.Segmenter` (word boundaries are locale-sensitive); an invalid tag falls back to the runtime default locale instead of throwing. |
| `isolate` | `false` | Wrap the result in `FSI ... PDI` (`U+2068` / `U+2069`) on every return path — fitting text, truncated text, and the ellipsis-only result; the controls do not count towards `maxLength`. |

Text that fits is returned unchanged (wrapped in `FSI ... PDI` when `isolate: true`). Without
`Intl.Segmenter` the helper falls back to code points via `Array.from` — surrogate pairs are never
split, but marks and ZWJ sequences may separate; word mode cuts at the last whitespace boundary
that fits (the longest whole-word prefix) and falls back to code points for over-long words.
`maxLength` below 1 or not an integer throws `TypeError` in development and returns the ellipsis
string in production (isolated when requested).

### Reading time

Word counters that split on spaces miscount Arabic, Persian, Urdu, and Hebrew articles (attached clitics, tashkeel, tatweel, Arabic punctuation without spaces, mixed Latin, digits, URLs) and time every script at an English reading speed. `countWords`, `readingTime`, and `formatReadingTime` are pure, Vue-free, DOM-free helpers; `useReadingTime` returns reactive computed `{ result, words, minutes, seconds, text }` refs that follow the nearest `createRtl()` / `<RtlProvider>` locale:

```ts
import { countWords, formatReadingTime, readingTime } from 'vue-rtl-kit'

countWords('وَبِالْكِتَابِ، كــــتــــاب ١٬٢٣٤')             // 3
countWords('راسلنا على info@example.com أو https://example.com') // 5
readingTime('<article><p>مرحبا بالعالم</p><code>skip()</code></article>', { html: true, locale: 'ar' })
// { words: 2, minutes: 1, seconds: 1, text: 'دقيقة واحدة للقراءة' }
formatReadingTime(5, 'ar-EG')                                 // '٥ دقائق للقراءة'
formatReadingTime(5, 'en')                                    // '5 min read'
```

Default silent reading speeds (`DEFAULT_WORDS_PER_MINUTE`) depend on script: `180` WPM for Arabic script (`arab`: Arabic, Persian, Urdu — IReST 138 WPM aloud scaled by Brysbaert's 238/183 silent-to-oral ratio), `195` WPM for Hebrew (`hebr` — IReST 187/228 × 238), and `238` WPM for Latin (`latn` — Brysbaert 2019 meta-analysis mean for adult silent non-fiction reading). Mixed-script paragraphs weight each word by its script; pass `wordsPerMinute` to override. With `html: true`, a linear-time scanner strips tags, comments, `<script>`, `<style>`, `<code>`, and `<pre>` blocks without a DOM and decodes HTML entities after tag stripping. See the [reading time guide](./site/guide/reading-time.md) ([العربية](./site/ar/guide/reading-time.md)) for sources, plural forms, and Vue examples.

### Keywords

Apps that tag, index or summarize Arabic content need more than [search folding](#search-helpers): they need word tokens with offsets into the original string, a stopword list, a cheap stem that groups `المعلم` / `المعلمون` / `المعلمين`, and a ranked keyword list. `tokenizeArabic`, `lightStem`, `stopwordsFor`, and `extractKeywords` are pure, Vue-free, DOM-free helpers (they import only `foldSearchText` and `stripBidiControls`); `useKeywords` returns reactive computed `tokens` and `keywords`:

```ts
import { extractKeywords, lightStem, stopwordsFor, tokenizeArabic } from 'vue-rtl-kit'

tokenizeArabic('الْكِتَابُ، كِتَابٌ')        // [{ text: 'الْكِتَابُ', folded: 'الكتاب', start: 0, end: 10 }, …]
lightStem('وَالْمُعَلِّمُونَ')              // 'معلم'
lightStem('الْمُعَلِّمِينَ')                // 'معلم'
lightStem('Hello')                         // 'hello'
stopwordsFor('ar').size                    // ≥ 120 folded entries
extractKeywords('الكتاب كتاب الكتاب', { limit: 1 })[0].term // 'الكتاب'
```

| Function | Description |
| --- | --- |
| `tokenizeArabic(text, options?)` | Word tokens `{ text, folded, start, end }` whose UTF-16 offsets index the **original** input. Uses `Intl.Segmenter` word granularity with a script-run regex fallback; strips bidi controls and tatweel (`U+0640`) from `text` while keeping harakat, and sets `folded` to `foldSearchText(text)`. Splits at the Arabic comma (`U+060C`), semicolon (`U+061B`) and question mark (`U+061F`). `keepNumbers` (default `false`) keeps digit-only tokens, `includeLatin` (default `true`) keeps Latin words, and `minLength` (default `2`) drops shorter folded tokens. Returns `[]` for empty or non-string input; never throws. |
| `lightStem(word, options?)` | Light stem on the folded form: strips at most one prefix (`ال`, `وال`, `بال`, `كال`, `فال`, `لل`, `و`) and up to two suffixes (`ه`, `هم`, `هن`, `كم`, `نا`, `ي`, `ان`, `ين`, `ون`, `ات`, ta marbuta, `ية`) from one frozen code-point table, never leaving fewer than three letters. Latin words are returned lowercased. `level: 'none'` only folds. A heuristic, not a root extractor. |
| `stopwordsFor(locale)` | A frozen, immutable `ReadonlySet<string>` (`add`/`delete`/`clear` throw). `'ar'` / `ar-*` gives at least 120 folded particles, pronouns, prepositions, conjunctions and question words; `'en'` a folded English list; any other locale an empty set. |
| `extractKeywords(text, options?)` | Ranked `{ term, stem, count, score, positions }` keywords. Removes stopwords, groups survivors by light stem, and reports the most frequent surface `term`. `score = count * (1 + 1 / (1 + firstTokenIndex))` rounded to four decimals; results sort by score descending, then first position, then a locale-aware term comparison. `limit` (default `10`), `minCount` (default `1`), `locale` (default `'ar'`), custom `stopwords`, and `ngrams: 2` for same-sentence bigrams of adjacent non-stopword tokens. |

This is a *light* stemmer and frequency ranker, not a morphological analyser: it never extracts roots, so broken plurals (`كتاب` / `كتب`) are not unified, and it can over-strip a word whose initial `و` or final `ه` is part of the root. See the [keywords guide](./site/guide/keywords.md) ([العربية](./site/ar/guide/keywords.md)) for the affix table, scoring, bigrams, and a Vue example.

### Fuzzy matching

[Search folding](#search-helpers) answers exact folded substring questions, so one wrong letter loses the row, and plain edit distance charges a full substitution for differences Arabic readers do not consider differences at all: alef forms, hamza seats, yeh against alef maqsura, ta marbuta against heh, dropped harakat, tatweel, Arabic-Indic digits. `arabicDistance`, `fuzzyScore`, `fuzzyMatch` and `suggestClosest` are pure, Vue-free, DOM-free helpers that import nothing from the rest of `src/` (the folding rules are copied inside the module); `useFuzzyMatch` returns a reactive computed ranking:

```ts
import { arabicDistance, fuzzyMatch, fuzzyScore, suggestClosest } from 'vue-rtl-kit'

arabicDistance('محمد', 'محمود')                       // 1
arabicDistance('احمد', 'أحمد')                        // 0.2 (confusable group)
arabicDistance('مُحَمَّدٌ', 'محمد')                    // 0 (harakat and tatweel are free)
arabicDistance('احمد', 'احدم')                        // 1 (adjacent swap)
arabicDistance('محمد', 'محمود', { maxDistance: 0.5 }) // Infinity (stopped early)
fuzzyScore('محمد', 'مُحَمَّدٌ')                       // 1
fuzzyScore('محمود', 'محمد')                           // 0.8
fuzzyMatch('محمود', ['محمد', 'خالد'])
// [{ item: 'محمد', score: 0.8, index: 0, ranges: [{ start: 0, end: 4 }] }]
fuzzyMatch('محمد', ['مرحبا مُحَمَّدٌ!'])[0].ranges    // [{ start: 6, end: 15 }]
suggestClosest('محمود', ['خالد', 'محمد'])             // 'محمد'
```

| Function | Description |
| --- | --- |
| `arabicDistance(a, b, options?)` | Weighted Damerau-Levenshtein distance over code points after `NFKC` and Latin case folding. A substitution inside a confusable group (alef forms `آ` `أ` `إ` `ا`, `ي` against `ى`, `ة` against `ه`) costs `0.2`; a diacritic or tatweel costs `0` to insert, delete or substitute; an adjacent swap costs `1`; anything else costs `1`. `maxDistance` stops early and returns `Infinity` above the bound; `costs` overrides any of `insert`, `delete`, `substitute`, `swap`, `confusable`, `ignorable`. Non-string input is read as an empty string; never throws. |
| `fuzzyScore(query, text)` | Relevance in `0..1`. Folds both sides, takes the distance against the best candidate (the whole text or any single word), normalises it by the longer side, scales it by how much of the text the query covers, and adds a `0.15` prefix bonus and a `0.10` word-start bonus before clamping. `0` for an empty query or text; never throws. |
| `fuzzyMatch(query, items, options?)` | `[{ item, score, index, ranges }]` sorted by score descending then original order, with highlight ranges in UTF-16 offsets of each item's original text. `getText` reads the searchable text (default: the item itself, then `text`, `name`, `label`), `threshold` defaults to `0.6`, `limit` to `10`, `minLength` to `2`. Queries over 64 characters are truncated, `null` items are skipped, an empty or too-short query returns `[]`; never throws. |
| `suggestClosest(word, dictionary, options?)` | The closest entry of any iterable of strings within `maxDistance` (default `2`) after folding both sides, or `null`. Ties keep the first candidate in dictionary order; never throws. |

This is character-level typo tolerance, not a morphological analyser: there is no stemming, root extraction or phonetic matching, so `كتاب` and `كتب` stay one edit apart. See the [fuzzy matching guide](./site/guide/fuzzy.md) ([العربية](./site/ar/guide/fuzzy.md)) for the cost table, the scoring formula, and a Vue example.

### Slugs

A Latin-only slug helper keeps `a-z` and `0-9` and drops everything else, so `مرحبا بالعالم` gives
an empty slug and every Arabic post lands on the same address. Keeping the letters is not enough
either: a pasted title carries tashkeel, tatweel, bidi controls and Arabic-Indic digits, so the same
title gets a different address for each way of typing it. `slugify` (pure, zero Vue imports)
normalises the title first and then keeps only letters and digits:

```ts
import { slugify } from 'vue-rtl-kit'

slugify('مَرْحَبًا بِالْعَالَم') // 'مرحبا-بالعالم'
slugify('إصدار Vue 3.5 الجديد') // 'اصدار-vue-3-5-الجديد'
slugify('مـحـمـد') // 'محمد'
slugify('أخبار ٢٠٢٤') // 'اخبار-2024'
slugify('أخبار ٢٠٢٤', { digits: 'native' }) // 'اخبار-٢٠٢٤'
slugify('القاهرة الجديدة', { mode: 'ascii' }) // 'alqahra-aljdyda'
slugify('Straße', { mode: 'ascii' }) // 'strasse'
slugify('مرحبا بالعالم يا أصدقاء', { maxLength: 13 }) // 'مرحبا-بالعالم'
slugify('مرحبا بالعالم', { separator: '_' }) // 'مرحبا_بالعالم'
slugify('مرحبا بالعالم', { separator: ' / ' }) // 'مرحبا-بالعالم'
slugify('؟؟؟', { fallback: 'untitled' }) // 'untitled'
```

| Option | Default | Description |
| --- | --- | --- |
| `mode` | `'unicode'` | `'unicode'` keeps Arabic-script and Latin-script letters and digits. `'ascii'` writes Arabic-script letters and a few Latin letters (`ß`, `æ`, `ø` and others) with documented tables and drops Latin diacritics, so the result is ASCII letters and digits between separators. |
| `separator` | `'-'` | String placed between words. It is sanitised: only `-`, `.`, `_` and `~` are kept (the punctuation RFC 3986 lists as unreserved). A separator with none of them keeps the letters and digits that `slugify` returns unchanged with the same options, so `é` is kept in `'unicode'` mode and dropped in `'ascii'` mode. When nothing is left the separator is `-`. An empty string joins the words directly. |
| `maxLength` | `80` | Longest result in UTF-16 code units (`String.length`). Cut at the last separator that fits; a first word longer than the limit is cut inside the word, never inside a surrogate pair. `Infinity` removes the limit. |
| `lowercase` | `true` | Lowercase cased letters. |
| `digits` | `'latin'` | `'latin'` writes Arabic-Indic and Persian digits as `0`–`9`; `'native'` keeps each digit as typed. `mode: 'ascii'` always writes `0`–`9`. |
| `fallback` | `''` | Returned as given when the result is empty or the input is not a string. |

Every call applies NFKC (so `ﻻ` and `ﷲ` become plain letters), removes tashkeel and every other
combining mark (the Arabic presentation forms of tashkeel such as `U+FC5E` included), tatweel (`U+0640`), bidi controls, zero-width space, word joiner, the byte order
mark and soft hyphen, and folds `آ`, `أ`, `إ` and `ٱ` to `ا` and alef maksura `ى` to `ي`. Teh
marbuta `ة` is kept. ZWNJ and ZWJ separate words, and so do whitespace, Arabic and Latin
punctuation, symbols, emoji and letters of other scripts; repeated separators collapse to one and
both ends are trimmed. The result holds only the allowed letters and digits and the sanitised
separator, so no option can put a space, `%`, `/` or an emoji into it, and
`slugify(slugify(x))` equals `slugify(x)`. The function never throws: a first argument that is not
a string returns `fallback`.

The `ascii` tables are this library's own. They follow no published romanization standard, they
are lossy (`س` and `ص` both give `s`), and they write no short vowels because Arabic spelling has
none: `محمد` gives `mhmd`. Persian and Urdu letters are written like the Arabic letter they are a
form of: `ھ`, `ہ` and `ۀ` give `h`, `ے` gives `y`, and `ٹ`, `ڈ` and `ڑ` give `t`, `d` and `r`. Latin
letters that have no plain letter under a diacritic are written out: `ß` gives `ss`, `æ` gives
`ae`, `œ` gives `oe`, `ø` gives `o`, `ð` and `đ` give `d`, `þ` gives `th`, `ł` gives `l`, `ħ` gives
`h` and `ı` gives `i`. A letter in none of the tables becomes a separator. The whole tables are in
the [slug guide](./site/guide/slugify.md#ascii-mode).

`useSlug(source, options?)` is the composable for an editor form. `slug` follows the title until
the author edits the slug by hand:

```ts
import { ref } from 'vue'
import { useSlug } from 'vue-rtl-kit'

const title = ref('مرحبا بالعالم')
const { slug, setManual, reset, isManual } = useSlug(title)

slug.value // 'مرحبا-بالعالم'
setManual('ما الجديد في Vue') // slug stops following the title
title.value = 'عنوان آخر'
slug.value // 'ما-الجديد-في-vue'
isManual.value // true
reset() // slug follows the title again
slug.value // 'عنوان-اخر'
```

A manual value goes through `slugify` with the same options. `useSlug` holds only refs, so it is
SSR-safe; import it explicitly in Nuxt. See the [slug guide](./site/guide/slugify.md)
([العربية](./site/ar/guide/slugify.md)).

### Keyboard layouts

A search box for Arabic receives `;jhf` when the reader meant `كتاب` and the operating system was
sitting on the US layout. Nothing matches, and nobody says why. `convertLayout` maps a string
between the two layouts, `guessLayoutMistake` decides whether a string is one of these mistakes and
what it was meant to be, and `useLayoutFix` turns that into a "did you mean …?" hint. `src/layout.ts`
has no DOM access and no Vue import, so the functions are SSR-safe on their own.

```ts
import { convertLayout, guessLayoutMistake } from 'vue-rtl-kit'

convertLayout(';jhf', { from: 'us', to: 'ar' }) // 'كتاب'
convertLayout(';jhf') // 'كتاب'
convertLayout('كتاب', { from: 'ar', to: 'us' }) // ';jhf'
convertLayout('hello 2024!', { from: 'us', to: 'ar' }) // 'اثممخ 2024!'
convertLayout('b', { from: 'us', to: 'ar' }) // 'لا'
convertLayout('(', { from: 'us', to: 'ar' }) // ')'
guessLayoutMistake(';jhf') // { mistaken: true, from: 'us', to: 'ar', converted: 'كتاب', score: 0.75 }
guessLayoutMistake('hello world') // { mistaken: false, from: 'us', to: 'ar', converted: 'hello world', score: 0.05 }
guessLayoutMistake('oqhv') // { mistaken: false, from: 'us', to: 'ar', converted: 'oqhv', score: 0.4 }
guessLayoutMistake('oqhv', { words: ['خضار'] }) // { mistaken: true, from: 'us', to: 'ar', converted: 'خضار', score: 0.75 }
```

The table is Microsoft's Arabic (101) layout read key for key against US QWERTY: both layers (`q`
gives `ض`, `Q` gives the fatha `َ`), the lam-alef key (`b` gives `لا`), digits unchanged, and any
character the two layouts do not share passes through. Both directions are bijections, so
converting back returns the original string — the US sequence `gh` is the one documented exception.
`options` may be omitted, and then both layouts default to the primary mistake,
`{ from: 'us', to: 'ar' }`.

`guessLayoutMistake(text, options?)` returns `{ mistaken, from, to, converted, score }` from
documented heuristics with no network, no dictionary and no model: the share of the converted
letters in the target script (`0.4`), a known word after the conversion (`0.35`, from a small
built-in list of very common Arabic and English short words, everyday technical tokens such as
`html`, `http` and `scss`, or your own `words`), the same evidence before the conversion (`-0.35`),
and Latin letters that cannot be English (`0.25`, with `y` counting as a vowel). A mistake needs
`0.6`, so `;jhf` (a known word) and `hgjv` (a key-mash) are flagged, while `hello world`, `html`,
`crypt`, `psst`, URLs, e-mail addresses, numbers, all-caps abbreviations and text that mixes both
scripts are not. `converted` is the conversion when `mistaken` is `true` and the original text when
it is `false`. A `text` that is not a string — `null`, `undefined` — is treated as an empty string
and answered neutrally: `mistaken: false`, `converted: ''`, `score: 0`.

`useLayoutFix(source, options?)` wraps that decision for a search box:

```ts
import { ref } from 'vue'
import { useLayoutFix } from 'vue-rtl-kit'

const query = ref('hgjv')
const { mistaken, suggestion, apply } = useLayoutFix(query)

mistaken.value // true
suggestion.value // 'التر'
query.value = apply()
query.value // 'التر'
mistaken.value // false
```

Both arguments accept a value, a ref or a getter, `suggestion` is `''` while there is no mistake,
and `apply()` returns exactly what the hint showed. Options are `minLength` (default `3`, the
fewest letters before the text is examined) and `words` for your application's own vocabulary. See
the [layout guide](./site/guide/layout.md) ([العربية](./site/ar/guide/layout.md)).

### Romanizing Arabic names

Arabic forms need the same name again in Latin letters for the passport name, the bank transfer,
the shipping label and the English e-mail, and each one typed by hand comes out different
(`Abdulaziz`, `Abd Al Aziz`, `Abdel-Aziz`). `romanizeArabic(text, { scheme })` writes it with one of
two documented schemes. `src/romanize.ts` has no DOM access, no Vue import and no network; its
only word list is a fixed, documented override list of nineteen names in the simple scheme. It is
SSR-safe and tree-shakes on its own.

```ts
import { romanizeArabic } from 'vue-rtl-kit'

romanizeArabic('عبد العزيز', { scheme: 'icao' }) // 'EBD ALEZYZ'
romanizeArabic('عبد العزيز') // 'Abd al-Aziz'
romanizeArabic('مروان') // 'Marwan'
romanizeArabic('سلوى', { scheme: 'icao' }) // 'SLWXAY'
romanizeArabic('فاطمة الزهراء', { scheme: 'icao' }) // 'FAXTTMXAH ALZHRAXE'
romanizeArabic('مُحَمَّد', { scheme: 'icao' }) // 'MXHMMD'
romanizeArabic('\uFDF2') // 'Allah'
romanizeArabic('Dr. علي ٢٠٢٤') // 'Dr. Ali 2024'
romanizeArabic('زياد') // 'Ziyad'
romanizeArabic('هويدا') // 'Huwayda'
romanizeArabic('دعاء') // "Du'a'"
romanizeArabic('نور الشمس') // 'Nur al-Shams'
```

`scheme: 'icao'` follows the recommended transliteration for Standard Arabic in ICAO Doc 9303
Part 3, Appendix B, the table used in the machine-readable zone of passports: upper-case `A`–`Z`
only, one code per letter with `X` as the escape (`ح` `XH`, `ش` `XSH`, `ع` `E`, `ى` `XAY`, `أ`
`XAE`, `إ` `I`, `ؤ` `U`, `ئ` `XI`), `ة` as `XAH` at the end of a name part and `XTA` elsewhere,
shadda doubling, the article `AL` with no sun-letter assimilation (`الرازي` is `ALRAZY`, `الله` is
`ALLH`), and tashkeel and tanween dropped with no vowels added. The Persian, Urdu and Pashto
letters of section B.5.6 are in the table too.

`scheme: 'simple'` (the default) is this library's readable mixed-case spelling for a UI. `و` and
`ي` are `w` and `y` at the start of a word, before alef (`مروان` Marwan, `سلوى` Salwa, `زياد`
Ziyad), after a long vowel or a fatha, and in the diminutive (`هويدا` Huwayda); after a consonant
and before a consonant they are the long vowels `u` and `i` (`محمود` Mahmud, `فيلم` Film). Written
short vowels are used and shadda doubles (`مُحَمَّد` Muhammad); unwritten ones are guessed with
one documented syllable rule (`خالد` Khalid, `يوسف` Yusuf, `دعاء` Du'a', `الشمس` al-Shams). A
fixed override list of nineteen common words the rules misread, such as `محمد` Muhammad, `حياة`
Hayat and the connectors `عبد` Abd and `بن` bin, is written in its usual spelling when the word
carries no tashkeel; the guide lists all nineteen.
The article is `al-` (`عبد العزيز` Abd al-Aziz, `عبد الله` Abdullah), every name part is
capitalized, and `al-`, `bin`, `ibn` and `bint` stay lower-case inside a name.

Both schemes fold presentation forms first (`ﷲ`, `ﻻ`, shaped letters), write Arabic-Indic and
Persian digits as `0`–`9`, and pass Latin text, punctuation and digits through unchanged.
`useRomanize(source, options?)` keeps a Latin field in step with the Arabic one:

```ts
import { ref } from 'vue'
import { useRomanize } from 'vue-rtl-kit'

const name = ref('خالد بن الوليد')
const scheme = ref('icao')
const latin = useRomanize(name, () => ({ scheme: scheme.value }))

latin.value // 'XKHALD BN ALWLYD'
scheme.value = 'simple'
latin.value // 'Khalid bin al-Walid'
```

Both arguments accept a value, a ref or a getter; `null` and `undefined` give `''`. See the
[romanization guide](./site/guide/romanize.md) ([العربية](./site/ar/guide/romanize.md)) for every
rule, the full ICAO table and a passport-name form.

### Initials

An avatar needs two letters, and "first letter of the first two words" is wrong for Arabic names in
three ways at once: it reads the definite article (`الرضا` gives `ا` instead of `ر`), it splits
compound names (`محمد عبد الرحمن` gives `مر`), and it keeps the tashkeel a name carries over from a
document (a slice of `مُحَمَّد` keeps its damma in the initial). `getInitials(name, options?)`
normalises the name first — tashkeel, tatweel and bidi marks removed — drops the article from every
word (`ال` and the Latin `al-`, `ad-` and `el-`, with or without the hyphen: `el-Sayed` is the same
rule as `al-Rahman`, while `Elena` and `Elias` are names), skips `bin` / `ibn` / `bint`, folds
`عبد` and `أبو` with the next word and a name with `ad-Din` into one unit, then takes at most `max`
letters (default `2`) from the first and the last remaining unit, upper-casing each chosen Latin
letter as it is picked (`john smith` gives `JS`; an Arabic letter is already its own upper case). `src/initials.ts` imports nothing from Vue, touches no DOM, never throws, and joins
Arabic initials with the zero width non-joiner so they reach the screen as two separate letters.

```ts
import { getInitials, initialsColor } from 'vue-rtl-kit'

getInitials('عبد الرحمن') // { text: 'ع‌ر', letters: ['ع', 'ر'], dir: 'rtl' }
getInitials('محمد بن سلمان').text // 'م‌س'
getInitials('الرضا').text // 'ر'
getInitials('أحمد علي محمود', { max: 3 }).text // 'أ‌ع‌م'
getInitials('Jane Doe').text // 'JD'
getInitials('john smith').text // 'JS'
getInitials('el-Sayed Ahmed').text // 'SA'
getInitials('Ali محمد').dir // 'ltr'
getInitials('😀🎉').text // ''
initialsColor('محمد') // 3
initialsColor('مُحَمَّد') // 3
initialsColor('محمد', ['#e', '#d', '#c', '#b']) // '#b'
```

`dir` is `'rtl'` when the **first** chosen letter is an Arabic-script letter — `محمد Ali` is `rtl`
and `Ali محمد` is `ltr`, so a name that starts Latin reads left to right however it continues — and
the avatar element takes it as it stands. `initialsColor` hashes the same normalised name with
FNV-1a: the same name always gets the same colour, on the server and in the browser. `useInitials(name, options?)`
wraps both in computed refs that follow a form field:

```ts
import { ref } from 'vue'
import { useInitials } from 'vue-rtl-kit'

const name = ref('فاطمة الزهراء')
const { initials, dir, color } = useInitials(name, { palette: ['#336699', '#993366'] })

initials.value.text // 'ف‌ز'
dir.value // 'rtl'
name.value = 'Jane Doe'
initials.value.text // 'JD'
dir.value // 'ltr'
```

See the [initials guide](./site/guide/initials.md) ([العربية](./site/ar/guide/initials.md)) for the
article and compound rules, the options table and a complete avatar example.

### Arabic full names

Forms for Arab users often take the whole name in one field, then need its parts: the given name
for a greeting, the family name for a sorted directory, a short form for a badge. Splitting on
spaces fails: `عبد الرحمن` is one name, `بن سلمان` is the father, `أبو أحمد` is a kunya, and
`آل سعود` and `Al Harbi` are one family name each. `parseArabicName(full, { style })` groups the
words first (`عبد`/`Abd`/`Abdul`/`Abdel` plus the next word and a name plus `الدين`/`ad-Din` stay
one name, `بن`/`ibn`/`bint` link the next name as nasab, `أبو`/`أم`/`Abu`/`Umm` start a kunya,
`ال`/`آل`/`al`/`el` written apart glue to the next word), then takes the first unit as the given
name, the last as the family name and the rest as father, grandfather and further ancestors.
`src/personname.ts` imports nothing at runtime, touches no DOM and never throws.

```ts
import { formatArabicName, nameSortKey, parseArabicName } from 'vue-rtl-kit'

const name = parseArabicName('أبو فهد محمد بن سلمان آل سعود')
name.given // 'محمد'
name.middle // ['بن سلمان']
name.family // 'آل سعود'
name.kunya // 'أبو فهد'
parseArabicName('Mohamed Ben Ali').family // 'Ben Ali'
parseArabicName('يوسف بن علي', { style: 'maghreb' }).family // 'بن علي'
formatArabicName(name, { order: 'family-given' }) // 'آل سعود، محمد بن سلمان'
formatArabicName(name, { short: true }) // 'محمد آل سعود'
formatArabicName(name, { initials: true }) // 'م. س. آل سعود'
nameSortKey(parseArabicName('أَحْمَد الْحَرْبِيّ')) === nameSortKey(parseArabicName('احمد آل حربي')) // true
```

Text in brackets, tatweel, bidi controls and ZWNJ at word edges are dropped, a hyphen keeps a
double family name whole, and harakat and Persian `ی` and `ک` are kept as typed. `style` is
`'auto'` (default), `'gulf'`, `'levant'`, `'egypt'` or `'maghreb'`; the Gulf style adds the `بو`
kunya and the Maghreb style reads `بن`, `ben`, `ould` and `ولد` before the last word as part of the
family name. `confidence` (0 to 1) tells a form when to ask the user to confirm the split.
`formatArabicName` wraps each part in FSI … PDI only when Arabic and Latin parts are mixed, so
`Ali Hassan الحربي` keeps its reading order in a `dir="rtl"` list. `nameSortKey` folds case,
harakat, tatweel, alef and hamza forms, Persian letters, ta marbuta and the article, so variant
spellings get equal keys that sort with `<` by family name, then given name. `useArabicName(full,
options?)` returns computed `parsed`, `formatted` and `sortKey` refs and is SSR-safe.

**الأسماء العربية الكاملة:** تقسّم `parseArabicName` الاسم الكامل إلى الاسم الأول والأب والجد
واسم العائلة مع قواعد `بن` و`أبو` و`أم` و`عبد` و`ال`، وتعيد `formatArabicName` بناءه بالترتيب
المطلوب، وتعطي `nameSortKey` مفتاح ترتيب باسم العائلة يتساوى للكتابات المختلفة للاسم نفسه.
See the [Arabic full names guide](./site/guide/personname.md) ([العربية](./site/ar/guide/personname.md)).

### Durations

Video lengths, delivery estimates and timers built as `hours + ' ساعة و ' + minutes + ' دقيقة'`
are wrong in Arabic: two hours is the dual `ساعتان` with no number, 3 to 10 take one plural
(`3 ساعات`), 11 and up take the singular again (`11 ساعة`), and the digits may be `٠١٢٣`.
`formatDuration` (pure, zero Vue imports) takes an object of units or a number of milliseconds and
returns the forms CLDR has for the locale:

```ts
import { formatDuration } from 'vue-rtl-kit'

formatDuration({ hours: 2, minutes: 3 }, { locale: 'ar', numberingSystem: 'latn' })       // 'ساعتان و3 دقائق'
formatDuration({ hours: 11, minutes: 2 }, { locale: 'ar-EG', numberingSystem: 'arab' })   // '١١ ساعة ودقيقتان'
formatDuration({ days: 3, hours: 11 }, { locale: 'ar-SA', numberingSystem: 'latn' })      // '3 أيام و11 ساعة'
formatDuration(3_723_000, { locale: 'ar-EG', numberingSystem: 'arab', style: 'digital' }) // '١:٠٢:٠٣' — h:mm:ss
formatDuration(5_531_000, { locale: 'ar', numberingSystem: 'latn', maxUnits: 2 })         // 'ساعة و32 دقيقة'
formatDuration(5_531_000, { locale: 'ar', numberingSystem: 'latn', maxUnits: 1 })         // 'ساعتان' — rounds to the dual
formatDuration({ minutes: 90 }, { locale: 'ar', numberingSystem: 'latn', largestUnit: 'hours' }) // 'ساعة و30 دقيقة'
formatDuration(0, { locale: 'ar-EG', numberingSystem: 'arab' })                           // '٠ ثانية'
```

| Option | Default | Description |
| --- | --- | --- |
| `locale` | `'en'` | BCP 47 locale; a malformed tag falls back to its language subtag, then to `'en'`. |
| `style` | `'long'` | `'long'`, `'short'` or `'narrow'` unit names, or `'digital'` for `h:mm:ss` in the digits of the locale. |
| `numberingSystem` | the locale's own | `'latn'` for `0123`, `'arab'` for `٠١٢٣`, or any other CLDR numbering system. |
| `largestUnit` | `'days'` for a number, the largest non-zero field for an object | Largest unit to show; anything larger is folded into it. |
| `smallestUnit` | `'milliseconds'` | Smallest unit to show; the rest is rounded into it. Also the unit a zero duration is written in. |
| `maxUnits` | all units | Show at most this many units, counted from the first non-zero one, and round the last. |

An object of whole numbers is written as given (`{ minutes: 90 }` is `90 دقيقة`). A number of
milliseconds, an object with fractional or mixed-sign fields, and any call with `largestUnit`,
`smallestUnit` or `maxUnits` are balanced first; a month counts as 30.4375 days and a year as
365.25 days. Fractions are carried into the smaller units and the last unit is rounded half away
from zero, carrying into the unit above (`ساعة`, never `60 دقيقة`). A negative duration gets one
sign, in front, written as the locale's minus sign. Units that are zero are left out, and a
duration that is zero or rounds to zero is written as zero of `smallestUnit`, else of the smallest
field the object has, else zero seconds. `'digital'` always shows hours, folds days into them and
rounds to the second; it does not use `largestUnit`, `smallestUnit` or `maxUnits`.

`formatDuration` uses `Intl.DurationFormat` when the runtime has it. Without it (Node.js before 23,
Chrome before 129, Firefox before 136, Safari before 16.4) each unit is formatted with
`Intl.NumberFormat` unit style and the units are joined with `Intl.ListFormat`, which returns the
same strings for `'long'`, `'short'` and `'narrow'`; the fallback's `'digital'` always separates
with `:`, where `Intl.DurationFormat` uses the separator of the locale. Invalid input — a
non-finite number, an unknown unit such as `hour`, an unknown style or unit option, a `largestUnit`
smaller than `smallestUnit`, a `maxUnits` below 1 or not an integer — throws `TypeError` in
development and returns an empty string in production. The function is standalone: pass it the
locale (it is not part of `useFormat()`), and import it explicitly in Nuxt. See the
[Formatting durations guide](./site/guide/format-duration.md).

### Phone numbers

Arabic checkout forms receive phone numbers typed with Arabic-Indic (`٠–٩`) or Persian (`۰–۹`)
digits, spaces, dashes, dots, parentheses, stray bidi controls, `00` or `+` international prefixes,
and local leading trunk zeros — and rendering `+966 50 123 4567` inside Arabic text without a
left-to-right isolate flips the `+` to the visual right. `normalizePhone`, `validatePhone`, and
`formatPhone` (pure, zero Vue imports, zero dependencies) handle eight Arab-region numbering plans:
`SA` (+966, CST), `AE` (+971, TDRA), `KW` (+965, CITRA), `QA` (+974, CRA), `BH` (+973, TRA Bahrain),
`OM` (+968, TRA Oman), `EG` (+20, NTRA), and `JO` (+962, TRC).

```ts
import { formatPhone, normalizePhone, validatePhone } from 'vue-rtl-kit'

normalizePhone('٠٥٠ ١٢٣ ٤٥٦٧', { defaultRegion: 'SA' })       // '+966501234567'
normalizePhone('0020 (0)10-1234-5678')                        // '+201012345678'
normalizePhone('+966 50 abc 4567')                            // ''

validatePhone('079 123 4567', { regions: ['JO'], mobileOnly: true })
// { valid: true, e164: '+962791234567', region: 'JO', type: 'mobile' }

validatePhone('+966 11 234 5678', { mobileOnly: true })
// { valid: false, e164: '', region: 'SA', type: 'fixed', reason: 'prefix' }

formatPhone('+966501234567', { locale: 'ar-EG', numberingSystem: 'arab' })
// '\u2066+٩٦٦ ٥٠ ١٢٣ ٤٥٦٧\u2069'

formatPhone('+201012345678', { locale: 'ar', numberingSystem: 'latn', isolate: false })
// '+20 10 1234 5678'
```

| Function | Description |
| --- | --- |
| `normalizePhone(value, options?)` | Map Arabic-Indic and Persian digits via `transliterateDigits`, strip bidi controls, spaces, dashes, dots, and parentheses, accept `+`, `00`, and regional trunk `0`, reject letters, and return canonical E.164 or `''`. |
| `validatePhone(value, options?)` | Validate against the eight regulator numbering plans (`regions`, `mobileOnly`, `defaultRegion`) and return `{ valid, e164, region?, type?, reason? }` with `reason` in `'empty' \| 'letters' \| 'length' \| 'prefix' \| 'region'`. |
| `formatPhone(e164, options?)` | Group digits by each region's documented convention, apply `locale` / `numberingSystem` digits, and wrap in `U+2066 LRI` ... `U+2069 PDI` when `isolate` is `true` (default) so `+` stays on the visual left inside Arabic text. |

Pair with `v-digits` on `<input>` elements in RTL forms. All three helpers are SSR-safe; see the
[Phone numbers guide](./site/guide/phone-numbers.md) for the complete regulator table and examples.

### IBANs

For a bank transfer form, keep what the user typed, what you display, and what you submit separate.
`normalizeIban` converts Arabic-Indic and Persian digits to ASCII and uppercases Latin letters,
including in an unfinished IBAN. `formatIban` groups that text in fours and isolates it from the
surrounding RTL sentence. Neither function validates it.

```ts
import { formatIban, normalizeIban, validateIban } from 'vue-rtl-kit'

normalizeIban('sa٠٣ ۸') // 'SA038'
formatIban('sa٠٣ ۸')    // '\u2066SA03 8\u2069'

const raw = 'sa٠٣ ٨٠٠٠ ٠٠٠٠ ٦٠٨٠ ١٠١٦ ٧٥١٩'
const result = validateIban(raw, { countries: ['SA'] })
// { valid: true, iban: 'SA0380000000608010167519', country: 'SA' }
```

Validate the **original input**, not the normalized preview: `validateIban` rejects unexpected
characters and checks the country, length, check digits, and MOD-97 checksum. Submit `result.iban`
only when `result.valid` is true; on failure `iban` is `''`. `getIbanCountries()` lists the 21
supported country codes. For a reactive field, see the [useIban guide](./site/guide/iban.md)
([العربية](./site/ar/guide/iban.md)).

### Postal addresses

Country-aware postal address formatting, Saudi National Address short-address parsing, and
postal-code validation for `SA`, `AE`, `EG`, `JO`, `KW`, `QA`, `BH`, `OM`, and `MA` (plus a
generic international fallback for any other country code). All four standalone functions are pure,
Vue-free, and SSR-safe; `useAddress(source, options?)` wraps them in reactive `lines` and `text`
computed refs.

```ts
import {
  formatAddress,
  formatAddressText,
  parseSaudiShortAddress,
  validatePostalCode,
} from 'vue-rtl-kit'

formatAddress(
  {
    recipient: 'عبدالله العتيبي',
    shortAddress: 'rrrd ٢٩٢٩',
    buildingNumber: '8228',
    street: 'طريق الملك فهد',
    district: 'العليا',
    city: 'الرياض',
    postalCode: '12214',
    secondaryNumber: '2345',
  },
  { country: 'SA', locale: 'ar-SA', isolate: false },
)
// ['عبدالله العتيبي', 'RRRD2929', '٨٢٢٨ طريق الملك فهد', 'العليا', 'الرياض ١٢٢١٤-٢٣٤٥']

formatAddressText(
  { recipient: 'أحمد محمود', buildingNumber: '15', street: 'شارع التحرير', city: 'القاهرة', postalCode: '11511' },
  { country: 'EG', locale: 'ar-EG', isolate: false },
)
// 'أحمد محمود\n١٥ شارع التحرير\nالقاهرة\nالرمز البريدي ١١٥١١'

parseSaudiShortAddress('rrrd ٢٩٢٩')
// { valid: true, normalized: 'RRRD2929', region: 'RRRD', digits: '2929' }

validatePostalCode('١٢٢١٤', 'SA')
// { valid: true, required: true, normalized: '12214', country: 'SA' }

validatePostalCode('', 'AE')
// { valid: true, required: false, normalized: '', country: 'AE', reason: 'not-required' }
```

Missing optional fields are skipped without empty lines or stray separators, labels switch between
Arabic (`ص.ب.`, `الرمز البريدي`, `مبنى`, `قطعة` / `مجمع` / `منطقة`) and English by locale (with
the postal-code label printed on standalone lines in `EG` and `OM` and bare inline codes beside
the city in `SA`, `JO`, `KW`, `BH`, `MA`, and the fallback), digits follow the locale or
`numberingSystem` (`ar-EG` uses Arabic-Indic digits while valid Saudi short addresses stay
uppercase Latin + ASCII), `validatePostalCode` strips inner whitespace and accepts Saudi 5+4
codes (`13337-1234`), and each line is wrapped for RTL-safe display of mixed Arabic and Latin
street names by default. See the [Postal addresses guide](./site/guide/address.md)
([العربية](./site/ar/guide/address.md)) for national line orders and a checkout form example.

### National IDs

Sign-up and verification forms for Arab users receive national IDs with Arabic-Indic (`٠–٩`) or
Persian (`۰–۹`) digits, spaces, and dashes, and displaying a grouped ID such as
`784-1990-0000000-2` inside Arabic text without a left-to-right isolate reverses the groups.
`normalizeNationalId`, `validateNationalId`, `parseNationalId`, and `formatNationalId` (pure, zero
Vue imports, SSR-safe, no DOM or network access) support Saudi Arabia (`SA`), the UAE (`AE`),
Egypt (`EG`), and Kuwait (`KW`), with `useNationalId` for reactive Vue forms:

```ts
import {
  formatNationalId,
  normalizeNationalId,
  parseNationalId,
  validateNationalId,
} from 'vue-rtl-kit'

normalizeNationalId('١٠٠٠ ٠٠٠ ٠٠٨', 'SA')         // '1000000008'
validateNationalId('١٠٠٠ ٠٠٠ ٠٠٨', 'SA')          // { valid: true, normalized: '1000000008' }
parseNationalId('2000000006', 'SA')               // { country: 'SA', holderType: 'resident' }
parseNationalId('784-1990-0000000-2', 'AE')       // { country: 'AE', birthYear: 1990 }
parseNationalId('29001150100010', 'EG')
// { country: 'EG', birthDate: '1990-01-15', birthYear: 1990, governorateCode: '01', governorate: 'Cairo', gender: 'male' }
parseNationalId('290011500009', 'KW')             // { country: 'KW', birthDate: '1990-01-15', birthYear: 1990 }
formatNationalId('784199000000002', 'AE')         // '\u2066784-1990-0000000-2\u2069'
```

| Country | Length | Checks and parsed fields |
| --- | --- | --- |
| `SA` | 10 | Prefix `1` (citizen) or `2` (resident Iqama), Luhn check digit; parses `holderType`. |
| `AE` | 15 | Prefix `784`, birth year `1900–2099`, Luhn check digit; parses `birthYear` and formats `784-YYYY-NNNNNNN-C`. |
| `EG` | 14 | Century `2`/`3`, real calendar date `YYMMDD`, official 28 governorate codes (`01–04`, `11–19`, `21–29`, `31–35`, `88` outside Egypt), gender from 13th digit (14th check digit is not public so not verified). |
| `KW` | 12 | Century `2`/`3`, real calendar date `YYMMDD`, documented PACI weighted modulo-11 checksum; parses `birthDate` and `birthYear`. |

On failure, `validateNationalId` returns a stable `reason` code (`'length'`, `'characters'`,
`'checksum'`, `'date'`, `'region'`, or `'prefix'`) for your app to translate. `formatNationalId`
wraps non-empty grouped output in `LRI` (`U+2066`) … `PDI` (`U+2069`) by default (`isolate: true`).
For a reactive sign-up form, use `useNationalId(source, country, options?)` and see the
[National IDs guide](./site/guide/national-id.md) ([العربية](./site/ar/guide/national-id.md)).

### Vehicle plates

Fleet, parking, insurance, and delivery forms for Saudi Arabia (`SA`) and Egypt (`EG`) receive
vehicle plates in every spelling — Arabic or Latin letters, ASCII, Arabic-Indic (`٠–٩`), or
Persian (`۰–۹`) digits, either group order, spaces, dashes, tatweel (`هـ`), and pasted bidi marks —
and displaying a plate such as `1234 ABJ` inside an Arabic RTL sentence without bidi isolation swaps
the digits and letters visually. `normalizePlate`, `formatPlate`, and `isSamePlate` (pure, zero Vue
imports, SSR-safe, no DOM or network access) handle both countries, paired with `usePlateInput` for
reactive Vue inputs:

```ts
import { formatPlate, isSamePlate, normalizePlate } from 'vue-rtl-kit'

normalizePlate('ا ب ح ١٢٣٤')
// { ok: true, country: 'SA', letters: 'ابح', latinLetters: 'ABJ', digits: '1234', text: 'ا ب ح 1234' }

normalizePlate('أ ب ج ١٢٣', { country: 'EG' })
// { ok: true, country: 'EG', letters: 'ابج', latinLetters: 'ABG', digits: '123', text: 'ا ب ج 123' }

normalizePlate('C 1234')
// { ok: false, error: 'invalid-letter' }

formatPlate('1234 ABJ', 'arabic') // '\u2067ا ب ح ١٢٣٤\u2069'
formatPlate('1234 ABJ', 'latin')  // '\u20661234 ABJ\u2069'
formatPlate('1234 ABJ', 'both')   // '\u2067ا ب ح ١٢٣٤\u2069 / \u20661234 ABJ\u2069'

isSamePlate('ا ب ح ١٢٣٤', '1234 ABJ') // true
```

`normalizePlate` accepts 1 to 4 digits and 1 to 3 letters from the official 17-letter Saudi General
Department of Traffic mapping (`SA`, default) or the official 17-letter Egyptian Traffic Law set
(`EG`), returning `{ ok: false, error }` with a stable error code (`'empty'`, `'unsupported-country'`,
`'invalid-character'`, `'invalid-letter'`, `'invalid-format'`, `'missing-digits'`, `'missing-letters'`,
`'digits-length'`, or `'letters-length'`) without throwing. `usePlateInput(modelRef, options?)`
exposes computed `normalized`, `error`, and `displayText` plus a caret-preserving `onInput` handler
that folds digits and letters as the user types. Both `{ normalizePlate }` and `{ usePlateInput }`
tree-shake under 1.5 kB gzip. See the [Vehicle plates guide](./site/guide/plates.md)
([العربية](./site/ar/guide/plates.md)) for the exact letter tables and a Vue form example.

### Prayer times and Qibla

Use the mosque's coordinates and IANA time zone, not the visitor's clock, to calculate the five prayers and sunrise. For example, this instant is already **2 June** in Riyadh:

```ts
import { computePrayerTimes, nextPrayer } from 'vue-rtl-kit'

const now = new Date('2026-06-01T22:30:00Z')
const mosque = { latitude: 24.7136, longitude: 46.6753, timeZone: 'Asia/Riyadh' }
const times = computePrayerTimes(now, mosque)
const clock = new Intl.DateTimeFormat('ar-SA', { timeZone: mosque.timeZone, timeStyle: 'short' })
const fajrLabel = Number.isNaN(times.fajr.getTime()) ? '—' : clock.format(times.fajr)
const next = nextPrayer(now, times) // { name, remainingMinutes } or null; never sunrise
```

The returned `Date`s are instants, not rounded clock readings; a missing event is an `Invalid Date`.
`qiblaBearing(mosque)` gives the initial bearing to the Kaaba clockwise from true north;
`qiblaDistanceKm(mosque)` gives the great-circle distance in kilometres. For the `usePrayerTimes`
Vue component example, calculation methods and high-latitude rules, see the [mosque widget guide](./site/guide/prayer.md) ([العربية](./site/ar/guide/prayer.md)).

### Workweek and business days

Weekend schedules and calendar week starts differ across Arab markets: `SA`, `EG`, `JO`, `KW`, `QA`,
`BH`, and `OM` work Sunday–Thursday (`[5, 6]` Friday–Saturday weekend), while `AE` (since January
2022) and `MA` work Monday–Friday (`[6, 0]` Saturday–Sunday weekend, also the fallback for unlisted
countries). Calendar week starts also split across Sunday (`0` in `SA`), Saturday (`6` in `EG`,
`JO`, `KW`, `QA`, `BH`, `OM`), and Monday (`1` in `AE`, `MA`, and the fallback).

`getWeekend`, `getFirstDayOfWeek`, `isWeekend`, `isBusinessDay`, `addBusinessDays`,
`businessDaysBetween`, `nextBusinessDay`, and `previousBusinessDay` are pure, Vue-free, DOM-free,
and SSR-safe; `useBusinessDays(options?)` wraps them in reactive `weekend` and `firstDayOfWeek`
computed refs plus pre-bound helpers.

```ts
import {
  addBusinessDays,
  businessDaysBetween,
  getFirstDayOfWeek,
  getWeekend,
  isBusinessDay,
  isWeekend,
  nextBusinessDay,
  previousBusinessDay,
} from 'vue-rtl-kit'

getWeekend('SA') // [5, 6] (Friday, Saturday)
getWeekend('AE') // [6, 0] (Saturday, Sunday)
getWeekend('AE', { weekend: [5, 6, 0] }) // [5, 6, 0] (custom override, e.g. Sharjah)

getFirstDayOfWeek('SA') // 0 (Sunday)
getFirstDayOfWeek('EG') // 6 (Saturday)
getFirstDayOfWeek('AE') // 1 (Monday)

isWeekend('2026-04-09T22:30:00Z', { country: 'SA', timeZone: 'UTC' }) // false (Thu 22:30 UTC)
isWeekend('2026-04-09T22:30:00Z', { country: 'SA', timeZone: 'Asia/Riyadh' }) // true (Fri 01:30 +03:00)

const holidays = ['2026-09-23', { start: '2026-03-19', end: '2026-03-24' }]
isBusinessDay('2026-03-22', { country: 'SA', holidays, timeZone: 'Asia/Riyadh' }) // false

addBusinessDays('2026-03-18T14:00:00+03:00', 2, { country: 'SA', holidays, timeZone: 'Asia/Riyadh' })
// 2026-03-26T14:00:00+03:00 (skips Eid range + Fri-Sat weekend)

nextBusinessDay('2026-04-09', { country: 'SA', timeZone: 'Asia/Riyadh' }) // Sunday 2026-04-12
previousBusinessDay('2026-04-12', { country: 'SA', timeZone: 'Asia/Riyadh' }) // Thursday 2026-04-09
businessDaysBetween('2026-04-05', '2026-04-09', { country: 'SA', inclusive: true }) // 5
```

`getFirstDayOfWeek` prefers `Intl.Locale` (`getWeekInfo()` / `weekInfo`) on `und-${country}` and
falls back to the built-in CLDR table. The business-day helpers apply no built-in Hijri / lunar
holiday table because Eid and lunar holiday dates depend on official crescent-sighting announcements
and cabinet decrees that differ by country and sector — pass observed dates or `{ start, end }`
ranges in `options.holidays`. The [Islamic occasions](#islamic-occasions) table gives calculated
dates for banners, not confirmed holidays.
All date helpers accept `Date`, `number`, or ISO `string` inputs, step calendar
days in `options.timeZone` (defaulting to the runtime zone) so DST and midnight boundaries never
shift days, return new `Date` instances without mutating inputs, and throw `RangeError` on invalid
inputs. Both `{ addBusinessDays }` and `{ useBusinessDays }` tree-shake under 1.5 kB gzip. See the
[Workweek and business days guide](./site/guide/workweek.md) ([العربية](./site/ar/guide/workweek.md)).

### Hijri dates

Arabic receipts, contracts, and hotel bookings often print the Hijri date next to the Gregorian
one. `toHijri`, `fromHijri`, `hijriMonthLength`, and `formatHijri` are pure, Vue-free helpers that
read `islamic-umalqura` (the default), `islamic-civil`, or `islamic-tbla` from
`Intl.DateTimeFormat`; there is no hand-written Hijri month table in the package.
`useHijriDate(date, options?)` exposes `parts` and `formatted` computed refs that follow the date,
the active locale, and reactive calendar/style/numbering options. Like `useFormat()`, it takes the
numbering system configured in `createRtl()` (a single value or a per-locale map) as its default,
and an explicit `numberingSystem` option wins.

```ts
import { formatHijri, fromHijri, hijriMonthLength, toHijri } from 'vue-rtl-kit'

toHijri(new Date(2024, 2, 11))
// { year: 1445, month: 9, day: 1, monthName: 'Ramadan', weekday: 'Monday' }

fromHijri(1445, 9, 1) // 11 March 2024, local midnight
fromHijri(1446, 1, 1) // 7 July 2024
fromHijri(1446, 10, 1) // 30 March 2025

hijriMonthLength(1445, 8) // 29 (Sha'ban 1445)
fromHijri(1445, 8, 30) // RangeError: that month has 29 days

formatHijri(new Date(2024, 2, 11), { locale: 'ar', style: 'long' }) // '١ رمضان ١٤٤٥ هـ'
formatHijri(new Date(2024, 2, 11), { locale: 'en', numberingSystem: 'latn', style: 'full' })
// 'Monday, Ramadan 1, 1445 AH'
```

`toHijri` uses the local calendar day and returns `null` for an invalid date or a date before year
1 AH. The default `islamic-umalqura` calendar is limited to **1300 to 1600 AH**, the years with
curated ICU data: outside that range `toHijri` returns `null` and `formatHijri` returns `''`
instead of presenting ICU's arithmetic estimate, while `fromHijri` and `hijriMonthLength` throw a
`RangeError` naming the range. `islamic-civil` and `islamic-tbla` work from year 1 AH to the
ECMAScript `Date` maximum. `fromHijri` returns local midnight and finds the day with a documented
bounded binary search over `Intl` output (at most 28 formatting calls), so a day that does not
exist - 30 in a 29-day month - throws a `RangeError` naming the real length. `formatHijri` uses
`Intl`'s `short`, `medium`, `long`, and `full` styles, keeps the `هـ` / `AH` era suffix, and
accepts `'latn'` or `'arab'` digits. The composable returns `null` parts and `''` instead of
throwing for invalid or out-of-range dates, has no DOM access, and renders identically on the
server. Both `{ toHijri }` and `{ useHijriDate }` tree-shake under 1.5 kB gzip. See the
[Hijri dates guide](./site/guide/hijri.md) ([العربية](./site/ar/guide/hijri.md)).

### Islamic occasions

A Ramadan banner, an Eid greeting, or a closing notice needs the Gregorian date of a Hijri
occasion. `occasionsInYear`, `occasionOn`, `nextOccasion`, and `ramadanInfo` compute it from one
frozen table, `ISLAMIC_OCCASIONS`: Islamic New Year, Ashura, Mawlid, Isra and Miraj, Mid-Shaaban,
Ramadan (the whole month), Laylat al-Qadr, Eid al-Fitr, the Day of Arafat, and Eid al-Adha. Every
date goes through the [Hijri helpers](#hijri-dates), so there is no date arithmetic to maintain.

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

**The dates are calculated** from the Umm al-Qura calendar by default, and they can differ by a day
from the local moon sighting that each country announces for itself. Pass `offsetDays` (`-2` to `2`,
clamped) to follow an announcement; it moves every date the helpers return.

- `occasionsInYear(year, { calendar?, offsetDays?, ids? })` returns `{ id, start, end, hijriYear,
  names }` items sorted by `start`, from every Hijri year that overlaps the Gregorian year. A year
  can hold two Ramadans or two Hijri new years. `start` and `end` are at local noon, so a DST change
  never moves the day, and a range never leaves its Hijri month, so Ramadan is 29 or 30 days.
- `occasionOn(date, options?)` lists the occasions that cover a day.
- `nextOccasion(date, { ids?, includeToday? })` returns `{ occasion, daysUntil }` for the next
  occasion to start, or `null`. An occasion that is already running is not the next one.
- `ramadanInfo(date, options?)` returns `{ isRamadan, day, daysLeft, isLastTen, isEidWindow }`.
- `useOccasions(date, options?)` returns computed `today`, `next`, and `ramadan` for a date ref or
  getter. It reads the getter again at local midnight with a timer that is cleared when the scope
  is disposed and never started on the server.

No function throws: an invalid date gives `[]` or `null`, and an unsupported calendar falls back to
`islamic-umalqura`, which covers 1300 to 1600 AH. Both `{ occasionsInYear }` and `{ useOccasions }`
tree-shake under 3 kB gzip. Import them explicitly in Nuxt.

**المناسبات الإسلامية:** تحسب `occasionsInYear` و`occasionOn` و`nextOccasion` و`ramadanInfo` تواريخ
رمضان والعيدين وسبع مناسبات أخرى، وتتابعها `useOccasions` عند منتصف الليل المحلي. التواريخ محسوبة
وقد تختلف بيوم عن رؤية الهلال المحلية؛ استخدم `offsetDays` لمتابعة الإعلان الرسمي.
راجع [الدليل بالعربية](./site/ar/guide/occasions.md) أو [the English guide](./site/guide/occasions.md).

### Date range selection

`rangeSelect`, `rangeCellState`, `rangeEdges`, `rangePresets`, `rangePresetLabel`, `rangeAnnouncement`,
`useDateRange`, and `<RangeCalendar>` fix date range pickers in RTL: logical border-radius edges round
the inline start (right in RTL) of the first day and inline end (left in RTL) of the last, `ArrowLeft`
moves to the next day in RTL, `Escape` drops a half-picked range, week presets follow the country's
week start, month presets handle 29-day Hijri months, and screen-reader announcements use `Intl` with
Arabic plural forms. See the [date range guide](./site/guide/date-range.md)
([العربية](./site/ar/guide/date-range.md)).

### Calendar grid

A date picker for an Arabic product needs a month that may be Hijri, a week that starts on the right
day for the country, and arrow keys that go the right way in RTL: the next day is to the left.
`buildMonthGrid` lays out one Gregorian or Hijri month as weeks of seven cells that carry both
dates, `moveFocus` returns the day a key moves to, and `useCalendarGrid` holds the focused day, the
selection and the ARIA attributes of a `<table role="grid">`. The module contains no calendar data:
month lengths and conversions come from the [Hijri helpers](#hijri-dates), and the first day of the
week and the weekend from the [workweek helpers](#workweek-and-business-days).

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

`buildMonthGrid({ year, month, calendar, hijriCalendar?, firstDayOfWeek?, country?, weekend?, fixedWeeks?, today? })`
takes `month` as `1` to `12` in both calendars. Each cell is
`{ date, inMonth, isToday, isWeekend, gregorian: { y, m, d }, hijri: { y, m, d } | null }`; `hijri`
is `null` where the Hijri calendar cannot represent the day. The first column is the country's
first day of the week (Sunday for `SA` and `US`, Saturday for `EG`, Monday for `AE` and `MA`) unless
`firstDayOfWeek` says otherwise, and `fixedWeeks` always returns six weeks.

`moveFocus(date, key, { dir, calendar, min?, max? })` handles `ArrowLeft`, `ArrowRight`, `ArrowUp`,
`ArrowDown`, `Home`, `End`, `PageUp`, `PageDown`, and `Shift+PageUp` / `Shift+PageDown` for a year,
given as a name or a `KeyboardEvent`. Left and Right are swapped in RTL, Home and End go to the start
and end of the week, month and year moves clamp the day to the length of the target month, and the
result never passes `min` or `max`. It returns `null` for a key it does not handle.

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

`useCalendarGrid({ calendar, modelValue, locale?, country?, min?, max? })` returns reactive `weeks`,
`title`, `weekdayNames`, `focused`, `selected` and `gridAttrs`, plus `select(date)`,
`onKeydown(event)`, `nextMonth()` and `prevMonth()`. Exactly one cell has `tabindex="0"` (roving
tabindex), so the grid is a single tab stop; `cell.attrs` also carries `aria-label`, `aria-selected`,
`aria-current` and `aria-disabled`, and `gridAttrs` carries `role="grid"` and the title as
`aria-label`. `onKeydown` moves focus to the new day's cell, changing month when needed, and selects
on Enter or Space. Left and Right follow the `dir` option, then the nearest `<RtlProvider>` or
`createRtl()` direction, then the direction of the `locale` option, so a grid with `locale: 'ar-SA'`
is right-to-left on the server and in a unit test and `gridAttrs` carries `dir="rtl"`. Only a grid
given none of the three follows the direction the table is rendered in. `nextMonth()`, `prevMonth()`
and `select()` keep DOM focus on the focused day when its cell had it. The composable sets no timers
or listeners and reads no DOM until a key is pressed, a day is selected or the month is changed, so
it is SSR-safe. Both `{ buildMonthGrid }` and `{ useCalendarGrid }` tree-shake under 4 kB gzip. See the
[calendar grid guide](./site/guide/calendar-grid.md) ([العربية](./site/ar/guide/calendar-grid.md)).

### Arabic date phrases

Use the Vue-free `parseArabicDatePhrase(text, options?)` to extract a date, time, or range from
Modern Standard, Egyptian, or Gulf Arabic. A clock time can follow a day in the same phrase:

```ts
import { parseArabicDatePhrase } from 'vue-rtl-kit'

const result = parseArabicDatePhrase('موعدنا بكرة الساعة ٥ مساءً في المكتب', {
  now: new Date('2025-01-15T10:00:00Z'),
  timeZone: 'UTC',
})

if (result.ok) {
  result.date.toISOString() // '2025-01-16T17:00:00.000Z'
  result.matched // 'بكرة الساعة ٥ مساءً'
  result.rest // 'موعدنا في المكتب'
}
```

Examples include Gulf `بكرا` (tomorrow), `البارحة` (yesterday), `الساعة ٩ ونص الصبح` (9:30 a.m.),
and `الليلة` (tonight's range).

The parser finds the leftmost word-bounded match and prefers the longest phrase at that position.
Success returns `{ ok: true, date, end, precision, matched, rest }`; failure returns `{ ok: false }`.
For ranges, `end` is exclusive; otherwise it is `null`. `useArabicDatePhrase` adds computed `result`,
`date`, and localized `preview` refs for Vue forms. See the
[Arabic date phrases guide](./site/guide/date-phrases.md) ([العربية](./site/ar/guide/date-phrases.md))
for dialects, half-open ranges, and opt-in Umm al-Qura months.

### ZATCA QR codes

A Saudi simplified tax invoice prints a QR code, and ZATCA fixes its text for phase 1 of Fatoora
e-invoicing: the Base64 of five TLV records (seller name, VAT number, timestamp, total with VAT,
VAT total). Each record states the length of its value in UTF-8 bytes. An Arabic letter is two
bytes, so code that writes `sellerName.length` produces a code that cannot be read back as soon as
the seller name is Arabic. `encodeZatcaQr`, `decodeZatcaQr`, `validateVatNumber`, and
`checkVatConsistency` (pure, zero Vue imports, SSR-safe, no DOM access, no network) build and read
that text:

```ts
import { checkVatConsistency, decodeZatcaQr, encodeZatcaQr, validateVatNumber } from 'vue-rtl-kit'

// 20 characters and 38 UTF-8 bytes: the first record starts 01 26, not 01 14.
const invoice = {
  sellerName: 'مؤسسة الرياض للتجارة',
  vatNumber: '٣١٠١٢٢٣٩٣٥٠٠٠٠٣',
  timestamp: '2024-03-10T14:45:30+03:00',
  total: 115,
  vat: 15,
}
encodeZatcaQr(invoice) // 'ASbZhdik2LPYs9ipINin2YTYsdmK2KfYtiDZhNmE2KrYrNin2LHYqQIPMzEwMTIyMzkzNTAwMDAzAxQyMDI0LTAzLTEwVDExOjQ1OjMwWgQGMTE1LjAwBQUxNS4wMA=='

// The worked example from ZATCA's QR code guide, field by field.
const decoded = decodeZatcaQr('AQxCb2JzIFJlY29yZHMCDzMxMDEyMjM5MzUwMDAwMwMUMjAyMi0wNC0yNVQxNTozMDowMFoEBzEwMDAuMDAFBjE1MC4wMA==')
decoded.sellerName // 'Bobs Records'
decoded.vatNumber  // '310122393500003'
decoded.timestamp  // '2022-04-25T15:30:00Z'
decoded.total      // '1000.00'
decoded.vat        // '150.00'
decoded.problems   // []

decodeZatcaQr('AQxCb2Jz').problems[0]    // { code: 'truncated', tag: 1, field: 'sellerName', offset: 0 }
validateVatNumber('٣١٠ ١٢٢ ٣٩٣ ٥٠٠ ٠٠٣') // { valid: true, normalized: '310122393500003' }
validateVatNumber('310122393500004')     // { valid: false, normalized: '310122393500004', reason: 'suffix' }
checkVatConsistency(115, 15)             // { consistent: true, expectedVat: 15, difference: 0 }
checkVatConsistency(115, 15.02)          // { consistent: false, expectedVat: 15, difference: 0.02 }
```

`encodeZatcaQr` writes the seller name trimmed, the VAT number as 15 ASCII digits, the timestamp
in UTC as `YYYY-MM-DDTHH:mm:ssZ`, and both amounts with two decimals and ASCII digits. `timestamp`
accepts a `Date`, epoch milliseconds, or an ISO 8601 date-time string; a string with no zone is
read as Saudi time (UTC+03:00), never in the zone of the machine, so a server and a browser print
the same code. Amounts accept numbers or decimal strings, including Arabic-Indic digits and `٫`,
and round half away from zero on the decimal digits (`1.005` gives `1.01`). An invoice that cannot
be written in full (a field that is `empty`, `invalid`, or `too-long` for the 255 bytes one length
byte can state) throws a `RangeError` naming each field instead of returning a partial payload.

`decodeZatcaQr` never throws: it returns the five values as written plus a `problems` list with
the codes `'base64'`, `'truncated'`, `'unknown-tag'`, `'duplicate-tag'`, `'missing-tag'`, and
`'invalid-utf8'`. `validateVatNumber` checks the documented format (15 digits, first and last
`3`), accepts Arabic-Indic and Persian digits and spaces, and returns the reason `'empty'`,
`'characters'`, `'length'`, `'prefix'`, or `'suffix'`; it does not confirm that the number is
registered. `checkVatConsistency(total, vat, { rate = 0.15, tolerance = 0.01 })` compares `vat`
with the VAT a total including VAT holds, `total × rate ÷ (1 + rate)`, within one halala by
default. It is a separate check because an invoice with zero-rated lines is correct and still
fails it.

For a form, `useZatcaQr(source)` follows a reactive invoice and reports the same field codes as a
list instead of throwing:

```ts
import { reactive } from 'vue'
import { useZatcaQr } from 'vue-rtl-kit'

const invoice = reactive({ sellerName: 'متجر النور', vatNumber: '', timestamp: '2022-04-25T18:30', total: 115, vat: 15 })
const { payload, valid, problems } = useZatcaQr(invoice)

valid.value    // false
payload.value  // ''
problems.value // [{ code: 'empty', tag: 2, field: 'vatNumber' }]

invoice.vatNumber = '310122393500003'
valid.value    // true
payload.value  // 'ARPZhdiq2KzYsSDYp9mE2YbZiNixAg8zMTAxMjIzOTM1MDAwMDMDFDIwMjItMDQtMjVUMTU6MzA6MDBaBAYxMTUuMDAFBTE1LjAw'
```

vue-rtl-kit builds the text and stops there: it does not draw the image and adds no QR dependency.
Pass the string unchanged to the QR component you already use, for example
`<QrcodeVue v-if="valid" :value="payload" />` with [`qrcode.vue`](https://github.com/scopewu/qrcode.vue).
Only phase 1 (tags 1 to 5) is covered; the cryptographic stamp of phase 2 (tags 6 to 9) is not
produced. See the [ZATCA QR codes guide](./site/guide/zatca.md)
([العربية](./site/ar/guide/zatca.md)) for the byte layout, every accepted input, and a complete
Arabic receipt.

### File sizes

Upload widgets and download lists built as `(bytes / 1e6).toFixed(1) + ' MB'` keep Latin units
and Western digits on Arabic pages, never change the unit with the size (a 999-byte file reads
`0.0 MB`), and turn a `bigint` byte count into `NaN`. `formatFileSize` (pure, zero Vue imports)
scales a byte count to the largest unit whose value is at least 1 and returns the forms CLDR has
for the locale:

```ts
import { formatFileSize } from 'vue-rtl-kit'

formatFileSize(1_500_000, { locale: 'ar', numberingSystem: 'latn' }) // '1.5 ميغابايت'
formatFileSize(1_500_000, { locale: 'ar-EG', numberingSystem: 'arab' }) // '١٫٥ ميغابايت'
formatFileSize(1_500_000, { locale: 'en', unitDisplay: 'short' }) // '1.5 MB'
formatFileSize(1_572_864, { locale: 'ar-EG', numberingSystem: 'arab', standard: 'iec' }) // '١٫٥ \u2066MiB\u2069'
formatFileSize(BigInt(2) ** BigInt(60), { locale: 'en' }) // '1,152.9 petabytes'
formatFileSize(0, { locale: 'ar-EG', numberingSystem: 'arab' }) // '٠ بايت'
```

| Option | Default | Description |
| --- | --- | --- |
| `locale` | `'en'` | BCP 47 locale; a malformed tag falls back to its language subtag, then to `'en'`. |
| `standard` | `'si'` | `'si'` scales by powers of 1000 with the locale's unit names; `'iec'` by powers of 1024 with the Latin IEC symbols. |
| `maximumFractionDigits` | `1`, and `0` for bytes | Digits after the decimal point, an integer from 0 to 20; rounding is half away from zero. |
| `unitDisplay` | `'long'` | `'long'`, `'short'` or `'narrow'` unit names for `si`; not used by `iec`. |
| `numberingSystem` | the locale's own | `'latn'` for `0123`, `'arab'` for `٠١٢٣`, or any other CLDR numbering system. |

`si` (the default) formats the scaled value with `Intl.NumberFormat` in `style: 'unit'`, using the
sanctioned units `byte`, `kilobyte`, `megabyte`, `gigabyte`, `terabyte` and `petabyte`, so the unit
name, its plural form and the digits come from CLDR. `iec` formats the number with
`Intl.NumberFormat` and appends the documented IEC symbol (`B`, `KiB`, `MiB`, `GiB`, `TiB`, `PiB`)
in Latin script, wrapped in LRI ... PDI so it stays left to right inside Arabic text. Petabyte is
the largest unit; bigger values stay in it. A rounded value that reaches the next unit's size is
carried into it and recomputed (999,999 bytes is `1 megabyte`, never `1,000 kilobytes`; at petabyte
the value is kept). Zero is written in bytes and never carries
a sign; a negative value keeps the locale's minus sign with its bidi mark. A `bigint` keeps its
exact value above `Number.MAX_SAFE_INTEGER`. Invalid input — `NaN`, `Infinity`, a numeric string, an
unknown `standard` or `unitDisplay`, a `maximumFractionDigits` outside 0–20 — throws `TypeError` in
development and returns an empty string in production. The function is standalone: pass it the
locale (it is not part of `useFormat()`), and import it explicitly in Nuxt. See the
[Formatting file sizes guide](./site/guide/file-sizes.md).

### Validation messages

`validationMessage` turns a failed rule into plain text; it does not validate the input.
Arabic has separate forms for one and two, not just a different digit. Labels and each
`oneOf` choice are stripped of existing bidi controls and isolated before insertion.

```ts
import { useValidationMessages, validationMessage } from 'vue-rtl-kit'

validationMessage('minLength', { min: 1 }, { locale: 'ar' }) // 'الحد الأدنى حرف واحد'
validationMessage('minLength', { min: 2 }, { locale: 'ar' }) // 'الحد الأدنى حرفان'
validationMessage('maxItems', { max: 11 }, { locale: 'ar-MA' }) // 'الحد الأقصى ١١ عنصرًا'

const { t, errorMap, generateMessage } = useValidationMessages({ locale: 'ar', labels: { id: 'Order ID' } })
t('required', {}, 'id') // 'حقل \u2068Order ID\u2069: مطلوب'
```

English is the default. Arabic uses all six plural forms and Arabic-Indic digits by default;
pass `numberingSystem: 'latn'` to `validationMessage` for Western digits. `fileTooLarge`
takes `{ maxBytes }` and calls `formatFileSize`. Without Vue, use `createZodErrorMap` for
Zod 3 or `generateVeeMessage` for vee-validate. Neither validator is a dependency.

**رسائل التحقق من صحة النماذج:** تختار `validationMessage` صيغة العدد المناسبة للحروف والعناصر،
وتعزل اسم الحقل وكل خيار حتى تبقى الكلمات اللاتينية مرتبة داخل الرسالة العربية.
راجع [الدليل بالعربية](./site/ar/guide/validation.md) أو [the English guide](./site/guide/validation.md).

### Money in Arab currencies

`formatCurrency` wraps `Intl`, which lacks Arabic unit names, subunit names, everyday digits
and cash rounding. `src/money.ts` adds `ARAB_CURRENCIES` for 18 Arab currencies plus USD and
EUR, and works in exact integer minor units, rounding half away from zero.

```ts
import { formatMoney, parseMoney, roundCash, splitMoney, useMoney } from 'vue-rtl-kit'

formatMoney(11, 'SAR', { style: 'name', numerals: 'arab' }) // '١١ ريالًا'
formatMoney(2.02, 'SAR', { style: 'words' }) // 'ريالان وهللتان'
formatMoney(1234.5, 'IQD', { locale: 'en', style: 'code' }) // 'IQD 1,235'
splitMoney('12.345', 'KWD') // { negative: false, units: 12, subunits: 345 }
roundCash(374, 'IQD') // 250
parseMoney('١٬٢٣٤٫٥٠ ر.س') // { amount: 1234.5, currency: 'SAR', minor: 123450n, ambiguous: false }
parseMoney('١١ ريالًا').ambiguous // true: riyal is also used in Oman, Qatar and Yemen

const { format, parse, info } = useMoney(() => order.currency, { style: 'words' })
```

KWD, BHD, OMR, JOD, TND and LYD use 3 digits; IQD and LBP use 0. Unknown codes use 2. Nouns
follow the count's last two digits: singular for 1, dual for 2, plural for 3–10 and accusative
singular for 11–99. `formatMoney` returns `''` and the other helpers return `null` for NaN,
Infinity or malformed input; none of them throws. See the [money guide](./site/guide/money.md).

**المبالغ بالعملات العربية:** تكتب `formatMoney` اسم العملة وجزأها في صيغة العدد الصحيحة
وتستخدم خانات الدينار الثلاث والتقريب النقدي، وتقرأ `parseMoney` الأرقام العربية والفواصل
العربية وتنبّه حين يخفي اسم مشترك مثل الريال أو الدينار البلد.
راجع [الدليل بالعربية](./site/ar/guide/money.md) أو [the English guide](./site/guide/money.md).

### File names

Upload lists and download links that trust `file.name` show `invoice_\u202Efdp.exe` as
`invoice_exe.pdf`: the RIGHT-TO-LEFT OVERRIDE reverses the tail, so an executable passes for a PDF.
The usual `[^a-z0-9]` sanitizer turns Arabic names into underscores, Windows refuses `CON` or
`NUL.txt`, and a 255-byte limit cut blindly splits an Arabic letter (two UTF-8 bytes) or separates it
from its tashkeel. `inspectFilename`, `sanitizeFilename` and `displayFilename` (pure, zero Vue
imports) and the SSR-safe `useFileName` handle all four, using the bidi helpers' own constants:

```ts
import { displayFilename, inspectFilename, sanitizeFilename } from 'vue-rtl-kit'

inspectFilename('invoice_\u202Efdp.exe')
// { base: 'invoice_\u202Efdp', ext: 'exe', hasBidiOverride: true, hasControlChars: false,
//   reservedOnWindows: false, byteLength: 18, spoofRisk: true }
sanitizeFilename('invoice_\u202Efdp.exe') // 'invoice_fdp.exe'
sanitizeFilename('تقرير: الربع الأول؟.pdf') // 'تقرير_ الربع الأول؟.pdf'
sanitizeFilename('CON.txt') // '_CON.txt'
sanitizeFilename('مُحَمَّد'.repeat(30) + '.pdf', { maxBytes: 64 }) // 'مُحَمَّدمُحَمَّدمُحَمَّدمُحَ.pdf'
displayFilename('invoice_\u202Efdp.exe') // '\u2066\u2068invoice_fdp\u2069.exe\u2069'
```

| Option | Default | Description |
| --- | --- | --- |
| `maxBytes` | `255` | Longest result in UTF-8 bytes; the base is shortened and the extension kept. `Infinity` removes the limit. |
| `replacement` | `'_'` | Written for each run of path separators and forbidden characters, and in front of a reserved Windows device name. Sanitized itself; `''` removes the characters. |
| `keepArabic` | `true` | `false` writes Arabic-Indic and Persian digits as ASCII and replaces other Arabic-script runs, for ASCII-only systems. |
| `fallback` | `'file'` | Used when nothing is left of the name. |

`sanitizeFilename` removes bidi controls (`U+202A`–`U+202E`, `U+2066`–`U+2069`, LRM, RLM, ALM),
control and invisible format characters (ZWNJ and ZWJ stay for Persian and emoji), folds
whitespace, normalizes to NFC, replaces path separators and the characters Windows, macOS or Linux
forbid, trims leading dots and spaces and trailing dots and spaces, and cuts by UTF-8 bytes only
between whole units — a code point with its marks, an emoji ZWJ sequence, a flag — so a letter and
its tashkeel stay together. It puts `replacement` in front of `CON`, `PRN`, `AUX`, `NUL`,
`COM0`–`COM9`, `COM¹`–`COM³`, `LPT0`–`LPT9`, `LPT¹`–`LPT³`, `CONIN$` and `CONOUT$` in any case,
with or without an extension, and the result is never empty. `inspectFilename` reports the real
extension, bidi and control characters, reserved names, the UTF-8 length and `spoofRisk`: `true`
for any bidi control or for mixed scripts that can move the visible extension (`pdf.تقرير.exe` in
an RTL list). `displayFilename` removes the controls, wraps the base in FSI ... PDI and the whole
name in LRI ... PDI, so the real extension is always shown last, on the right edge, in RTL lists
too. `useFileName(fileOrName, options?)` returns `safeName`, `display` and `risk` computed refs for
file inputs and drop zones. See the [safe file names guide](./site/guide/filenames.md)
([العربية](./site/ar/guide/filenames.md)).

### Quantities and units

A distance, weight or land-area field in an Arabic app receives `٥ كم`, `3 kilo` or `2.5 feddan`,
and `Number()` reads none of them. Printing the answer is broken too: `5 km` inside an Arabic
sentence is drawn as `km 5`, one noun form is wrong for most Arabic counts, and `Intl.NumberFormat`
has no feddan, dunam or square metre. `parseQuantity`, `convertQuantity` and `formatQuantity` (pure,
zero Vue imports) and the SSR-safe `useQuantity` read, convert and write quantities, building on
`foldSearchText`, `pickForm` and `isolate`:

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

| Dimension | Unit ids |
| --- | --- |
| `length` | `mm`, `cm`, `m`, `km`, `in`, `ft`, `mi` |
| `mass` | `mg`, `g`, `kg`, `t`, `lb` |
| `volume` | `ml`, `l` |
| `area` | `m2`, `km2`, `ha`, `ft2`, `feddan` (4200.83 m²), `dunam` (1000 m²) |
| `speed` | `km/h`, `m/s`, `mph` |
| `temperature` | `celsius`, `fahrenheit`, `kelvin` |

`parseQuantity(text, { dimension? })` reads one number followed by one unit and never throws. The
number may use Arabic-Indic or Persian digits, `٫` (`U+066B`), `٬` (`U+066C`) and `−` (`U+2212`);
bidi marks are ignored and `°` (`U+00B0`) may precede a temperature unit. The unit is found in a
frozen alias table of Arabic names, abbreviations, dialect forms and Latin symbols, after
`foldSearchText` and dropping the article `ال`. A bare `kilo` or `كيلو` is a kilogram, and a
kilometre when `dimension` is `'length'`. A failure is `{ ok: false, reason }`: `'empty'`,
`'syntax'` (no number, two quantities such as `1 m 80 cm`, a malformed number), `'unit'` (a number
with a missing, unknown or wrong-dimension unit) or `'range'` (a temperature below absolute zero
such as `-300 celsius`).

`convertQuantity(value, from, to)` converts inside one dimension, with offsets for temperatures,
and rounds to 12 significant digits; it throws a `RangeError` for an unknown unit, two dimensions,
`NaN` or a temperature below absolute zero. `formatQuantity(value, unit, { locale = 'en',
unitDisplay = 'short', numberingSystem? })` uses the `Intl.NumberFormat` unit style for the units
`Intl` sanctions and its own Arabic and English tables for `mg`, `t`, `m2`, `km2`, `ft2`, `kelvin`,
`feddan` and `dunam`, with all six Arabic plural forms (`فدان`, `فدانان`, `٣ أفدنة`, `١١ فدانًا`,
`١٠٠ فدان`). Digits follow `pageLabel()`: Arabic-Indic for Arabic locales unless the tag has a
`-u-nu-` extension. The result is wrapped in a Unicode isolate, so `5 km` keeps `5` left of `km` in
an RTL paragraph and a negative Arabic temperature keeps its minus sign beside its digits.
`useQuantity(text, { to, dimension?, locale?, unitDisplay? })` returns `parsed`, `converted`,
`formatted` and `error` computed refs for a text field; import it explicitly in Nuxt. See the
[quantities and units guide](./site/guide/units.md) ([العربية](./site/ar/guide/units.md)).

### CSV import

An import screen that calls `file.text()` and splits on commas works for the developer's file and
fails for the customer's: Arabic Excel saves "CSV (Comma delimited)" in Windows-1256, the separator
is a semicolon, a tab, or the Arabic comma (`،`), headers arrive as `الإســم` with tatweel, tashkeel
and pasted bidi marks, and amounts are written `١٬٢٥٠٫٥٠`. `decodeCsvBytes`, `parseArabicCsv`,
`matchHeaders`, and `toNumber` (pure, zero Vue imports, no DOM or network access, no dependency)
handle one of these each, and `useCsvImport` runs them over a `File` for a Vue form:

```ts
import { decodeCsvBytes, matchHeaders, parseArabicCsv, toNumber } from 'vue-rtl-kit'

// "الاسم;المبلغ" as Arabic Excel writes it: one Windows-1256 byte per letter
decodeCsvBytes([0xC7, 0xE1, 0xC7, 0xD3, 0xE3, 0x3B, 0xC7, 0xE1, 0xE3, 0xC8, 0xE1, 0xDB])
// { text: 'الاسم;المبلغ', encoding: 'windows-1256' }

parseArabicCsv('الاسم;المبلغ\r\n"العتيبي; سلطان";١٬٢٥٠٫٥٠\r\n')
// { headers: ['الاسم', 'المبلغ'], rows: [['العتيبي; سلطان', '١٬٢٥٠٫٥٠']], delimiter: ';', errors: [], rowNumbers: [2] }

matchHeaders(['الإســم', 'ملاحظات'], { name: ['الاسم', 'Name'], phone: ['رقم الجوال'] })
// { columns: { name: 0, phone: -1 }, missing: ['phone'], unknown: ['ملاحظات'] }

toNumber('١٬٢٥٠٫٥٠') // 1250.5
toNumber('1.250,50') // 1250.5
toNumber('١٢ ريال')  // null
```

| Function | What it does |
| --- | --- |
| `decodeCsvBytes(bytes, options?)` | Picks the encoding in a fixed order — `options.encoding`, a byte order mark (UTF-8, UTF-16LE, UTF-16BE), valid UTF-8, then Windows-1256 (or `options.fallback`) — decodes with `TextDecoder`, and returns `{ text, encoding }`. |
| `parseArabicCsv(text, options?)` | Sniffs the delimiter from the header row among `,`, `;`, tab, and `،`, reads quoted fields with embedded line breaks and doubled quotes, removes bidi marks and outer spaces from every cell, and returns `{ headers, rows, delimiter, errors, rowNumbers }`. Never throws. |
| `matchHeaders(headers, schema)` | Maps schema keys to columns by Arabic or English names after folding tashkeel, tatweel, alef and ya forms, ta marbuta, spaces, and case. Returns `{ columns, missing, unknown }`. |
| `toNumber(cell)` | Folds Arabic-Indic and Persian digits and the Arabic decimal (`٫`) and thousands (`٬`) separators, and returns a number or `null`. |

`useCsvImport(schema, options?)` takes a `File` or `Blob` through `load(file)` and exposes computed
`status` (`'idle'`, `'reading'`, `'ready'`, `'error'`), `encoding`, `delimiter`, `headers`, `mapping`,
`preview` (the first `previewRows` rows, default 10), `rows`, and per-row `errors`, plus `reset()`:

```ts
import { toNumber, useCsvImport } from 'vue-rtl-kit'

const { status, mapping, preview, errors, load, reset } = useCsvImport({
  name: ['الاسم', 'اسم العميل'],
  amount: { names: ['المبلغ'], parse: toNumber },
  notes: { names: ['ملاحظات'], required: false },
})

// <input type="file" accept=".csv" @change="load($event.target.files[0])">
// preview.value → [{ row: 2, values: { name: 'سلطان', amount: 1250.5, notes: '' } }]
// errors.value  → [{ row: 3, code: 'required', key: 'name' }, { row: 3, code: 'invalid', key: 'amount' }]
```

Parser problems carry a stable code (`'empty'`, `'unclosed-quote'`, `'invalid-quote'`,
`'too-many-fields'`) and the 1-based row of the file; the composable adds `'required'` for an empty
required cell and `'invalid'` for a cell its column's `parse` rejects. The file is read with
`Blob.arrayBuffer()` inside `load` only, so setup is SSR-safe. Both `{ parseArabicCsv }` and
`{ useCsvImport }` tree-shake under 1.5 kB gzip. See the [CSV import guide](./site/guide/csv-import.md)
([العربية](./site/ar/guide/csv-import.md)) for the encoding order, the header normalization table,
every error code, and a complete Arabic import form.

---

### CSV export

An admin table that joins cells with commas and writes a `.csv` works for the developer's data and
fails for the customer's: Arabic Excel merges a comma file into one column wherever the list
separator is a semicolon, reads UTF-8 without a byte order mark as Windows-1256 mojibake, drops the
leading zero of a phone number, reads `1-2` as a date, and runs a cell that starts with `=` as a
formula. `toCsv`, `csvDelimiterFor`, and `downloadCsv` (pure, zero Vue imports, no network, no
dependency) handle one of these each, and `useCsvExport` wraps them for a Vue export button:

```ts
import { csvDelimiterFor, toCsv } from 'vue-rtl-kit'

toCsv([{ name: 'قلم', qty: 12 }], { columns: [{ key: 'name', header: 'الاسم' }, { key: 'qty', header: 'الكمية' }] })
// '\uFEFFالاسم,الكمية\r\nقلم,12\r\n' — the BOM is prepended so Excel reads UTF-8 Arabic

csvDelimiterFor('de-DE') // ';' — a comma decimal separator means a semicolon list separator
csvDelimiterFor('ar-EG') // ';' — the Arabic decimal separator ٫ counts too
toCsv([{ name: 'قلم', price: 3.5 }], { locale: 'de-DE', bom: false }) // 'name;price\r\nقلم;3.5\r\n'

toCsv([{ phone: '0551234567' }], { keepAsText: ['phone'], bom: false }) // 'phone\r\n"\t0551234567"\r\n'
toCsv([{ x: '=SUM(A1)' }], { bom: false }) // "x\r\n'=SUM(A1)\r\n" — guarded, not executed
toCsv([{ n: -5 }], { bom: false }) // 'n\r\n-5\r\n' — a negative number keeps its sign
```

| Function | What it does |
| --- | --- |
| `toCsv(rows, options?)` | Writes objects or arrays as RFC 4180 CSV with a UTF-8 BOM (default), `columns` with Arabic or English headers, the locale's delimiter, formula guarding that keeps negative numbers, `keepAsText` leading zeros, ISO 8601 dates, and empty cells for `null`/`undefined`. Round-trips through `parseArabicCsv`. |
| `csvDelimiterFor(locale?)` | Returns `';'` where the locale's decimal separator is a comma (including the Arabic `٫`), else `','`. |
| `downloadCsv(filename, csv)` | Saves the text through a `Blob` (`text/csv;charset=utf-8`) with a safe Arabic filename; returns `true` in a browser and is a no-op (`false`) on the server. |

`useCsvExport(rows, options?)` returns a read-only computed `csv` ref and `download(filename?)`
(default `'export.csv'`), a no-op on the server. Rows and options accept a value, ref, or getter:

```ts
import { useCsvExport } from 'vue-rtl-kit'

const { csv, download } = useCsvExport(rows, {
  columns: [
    { key: 'name', header: 'الاسم' },
    { key: 'phone', header: 'رقم الجوال', text: true },
    { key: 'amount', header: 'المبلغ', numeric: true },
  ],
})
// <button @click="download('العملاء.csv')">تصدير CSV</button>
```

Both `{ toCsv }` and `{ useCsvExport }` tree-shake under 3 kB gzip. See the [CSV export guide](./site/guide/csv-export.md)
([العربية](./site/ar/guide/csv-export.md)) for the locale delimiter table, the formula guard, leading
zeros kept as text, and a complete Arabic export button.

---

### Ordinal labels for ranks, steps, and floors

Use the standalone `formatOrdinal(value, options?)` when you need the label itself rather than a plural category. In `ar` and all `ar-*` locales it spells out 1–100 in Modern Standard Arabic. The defaults are `locale: 'en'`, `style: 'words'`, `gender: 'masculine'`, and `definite: true`.

```ts
import { formatOrdinal } from 'vue-rtl-kit'

formatOrdinal(2, { locale: 'ar-EG' }) // 'الثاني' — الطابق الثاني
formatOrdinal(2, { locale: 'ar-EG', definite: false }) // 'ثانٍ' — طابق ثانٍ
formatOrdinal(21, { locale: 'ar-SA', gender: 'feminine' }) // 'الحادية والعشرون' — الخطوة الحادية والعشرون
formatOrdinal(21, { locale: 'ar-SA', definite: false }) // 'حادٍ وعشرون'
formatOrdinal(99, { locale: 'ar', definite: false }) // 'تاسع وتسعون'
formatOrdinal(101, { locale: 'ar-EG', numberingSystem: 'arab' }) // 'الـ ١٠١'
formatOrdinal(102) // '102nd'
```

`style: 'numeric'` and Arabic values above 100 use localized digits and the `الـ` marker shown in the [CLDR Arabic ordinal example](https://www.unicode.org/cldr/charts/49/verify/numbers/ar.html#ar). The marker comes before the digits in the string and appears to their right in RTL text. Use `numberingSystem: 'latn'` for Western digits or `'arab'` for Arabic-Indic digits. English, Persian, and Hebrew use locale-specific numeric forms (`21st`, `۱۵ام`, `ה־15`); other locales use `Intl.NumberFormat` digits alone. `gender` and `definite` only affect Arabic words.

An empty or malformed locale tag falls back to its base language if usable, then to English number formatting. The helper has no Vue dependency, works in SSR, and is not bound to `useFormat()`. It throws `TypeError` in development for values other than positive integers and returns `''` for them in production. The exported types are `FormatOrdinalOptions`, `OrdinalGender`, and `OrdinalStyle`. See the [ordinals guide](https://marwanmaher0.github.io/vue-rtl-kit/guide/format-ordinal) or [دليل تنسيق الأعداد الترتيبية](https://marwanmaher0.github.io/vue-rtl-kit/ar/guide/format-ordinal) for the language rules and sources.

### Arabic words (tafqit)

Invoices, receipts, contracts, and cheques in Arabic spell numbers and monetary amounts out in Modern Standard Arabic (*tafqit*), where gender polarity, dual construct forms, scale inflections, and 2- vs. 3-digit minor currency units all interact. `numberToArabicWords` and `amountToArabicWords` (pure, zero Vue imports) handle integers and decimal amounts with one consistent unvocalized nominative style (tanwīn fatḥah `ً` only on declinable accusative nouns and adjectives, no kasratān or other harakat) and exact string/integer rounding with no floating-point drift, and `useArabicWords` wraps them as a reactive Vue composable:

```ts
import { amountToArabicWords, numberToArabicWords, useArabicWords } from 'vue-rtl-kit'

numberToArabicWords(2025) // 'ألفان وخمسة وعشرون'
numberToArabicWords(21, { gender: 'feminine' }) // 'إحدى وعشرون'
numberToArabicWords(200, { hundredAlef: true }) // 'مائتان'
numberToArabicWords(-11000) // 'سالب أحد عشر ألفًا'

amountToArabicWords('1250.75', { currency: 'SAR' })
// 'فقط ألف ومئتان وخمسون ريالًا سعوديًا وخمس وسبعون هللةً لا غير'

amountToArabicWords('12.500', { currency: 'KWD' })
// 'فقط اثنا عشر دينارًا كويتيًا وخمسمئة فلس لا غير'

amountToArabicWords('2.675', { currency: 'SAR', only: false })
// 'ريالان سعوديان وثمان وستون هللةً'
```

Built-in currencies cover `SAR`, `AED`, `EGP`, `KWD` (3 minor digits, fils), `BHD` (3, fils), `OMR` (3, feminine baisa), `QAR`, `JOD` (3, fils), `USD`, and `EUR`. Both helpers accept integers and `bigint` up to `±999_999_999_999_999` (`amountToArabicWords` also accepts exact decimal strings) and throw `RangeError` for non-finite, malformed, unsupported currency, or out-of-range inputs. `useArabicWords(value, options?)` returns a `ComputedRef<string>` that yields `''` while a form field is empty or invalid, is SSR-safe, and must be imported explicitly in Nuxt. See the [Arabic words guide](./site/guide/words.md) ([العربية](./site/ar/guide/words.md)).

### Parsing Arabic number words

Voice input, OCR and chat text carry the reverse direction: Arabic numbers written as words. `parseArabicNumberWords(text, options?)` (pure, zero Vue imports) reads a leading MSA cardinal phrase — masculine and feminine forms, duals (`ألفان`, `مئتان`, `مليونان`), construct and case endings (`ثلاثمائة`/`ثلاثمئة`, `ألفا`, `ألفين`), `و` between groups, fractions (`نصف`, `ربع`, `ثلث`), decimals with `فاصلة`, negatives (`سالب`, `ناقص`), and mixed digits and words with Arabic-Indic digits, ignoring tashkeel, tatweel and alef/ya variants — plus Egyptian and Gulf spoken forms (`تلاتة`, `اتنين`, `ميتين`, `تلتمية`, `مليون ونص`) when `options.dialects` includes them (all by default). It returns `{ ok, value, matched, rest }` or `{ ok: false, reason }` with a stable reason code and never throws, and every integer `numberToArabicWords` spells parses back to the same number. `parseArabicAmount` reuses the Arab currency names above to return `{ ok: true, value, currency, minor, matched, rest }` for amounts such as `خمسة ريالات سعودية وخمسون هللة`, resolving a bare unit such as `ريال` or `هللة` to the first built-in currency that uses it (SAR) with no adjective or `options.currency` hint, and `useArabicNumberWords(text, options?)` exposes computed `value`, `amount` and `error` refs, SSR-safe with no DOM access on the server. See the [parsing guide](./site/guide/number-words-parse.md) ([العربية](./site/ar/guide/number-words-parse.md)) for the full grammar table.

### Arabic web fonts

In Nuxt, serve a small Arabic WOFF2 file from `public/fonts` and emit the rule in the server-rendered head. Apply the stack immediately, not just when `ready` becomes true:

```vue
<script setup lang="ts">
import { useArabicFont } from 'vue-rtl-kit'

const { stack, head } = useArabicFont({
  family: 'Cairo', files: [{ src: '/fonts/cairo-ar.woff2' }], preload: true,
})
useHead(head)
</script>

<template>
  <p dir="rtl" lang="ar" :style="{ fontFamily: stack }">مرحبا بالعالم</p>
</template>
```

`arabicFontStack` puts Arabic system faces before the final generic. `arabicFontFaceCss` defaults to `swap` and an Arabic `unicode-range`. The range controls when the browser fetches a file; **subset the file separately** to reduce its size. `fontFallbackMetrics` adjusts a local replacement to reduce reflow. `detectFontSupport` probes with Arabic text, returning `{ loaded: false, via: 'none' }` on the server.

لإظهار النصّ فورًا، طبّق قائمة الخطوط دون انتظار `ready`. جهّز ملفًا صغيرًا للمحارف العربية، واضبط مقاييس الخط البديل لتقليل تغيّر التفاف السطور. [دليل الخطوط العربية](./site/ar/guide/fonts.md) · [Web fonts guide](./site/guide/fonts.md)

### Arabic text to speech

To read a message aloud with an Arabic voice, call `useArabicSpeech` in component setup and `speak(text)` from a button:

```vue
<script setup lang="ts">
import { useArabicSpeech } from 'vue-rtl-kit'

const message = 'الموعد في 2026-04-15.'
const { supported, missingArabicVoice, speak, stop } = useArabicSpeech({ locale: 'ar-SA' })
</script>

<template>
  <p lang="ar" dir="rtl">{{ message }}</p>
  <button type="button" :disabled="!supported || missingArabicVoice" @click="speak(message)">Read aloud</button>
  <button type="button" :disabled="!supported" @click="stop()">Stop</button>
  <p v-if="missingArabicVoice">Install an Arabic voice in your device’s speech settings, then try again.</p>
</template>
```

`supported` reports API support after mount, not voice availability. An empty voice list may still be loading: `speak` waits for `voiceschanged`. The read-only `missingArabicVoice` ref is `true` only when speech is supported and a nonempty list has no Arabic voice. That request is not played; call `speak` again once an Arabic voice is available. In a standalone Vue `effectScope()` (such as a store), the composable initializes immediately on the client and cleans up when the scope stops. It is safe during SSR.

`pickArabicVoice` returns `null` for `undefined` or a list with no Arabic voice. Only an exact match for an explicitly requested locale outranks `prefer`; otherwise all Arabic locales rank equally, with ties kept in list order. `prepareForSpeech` uses `ar-SA` by default for text formatting, not voice selection. It keeps neighboring sentences and lines together up to the exported `MAX_SPEECH_CHUNK_LENGTH` (120 UTF-16 code units), preferring punctuation or newlines, then word boundaries on overflow. See the [speech guide](./site/guide/speech.md) ([العربية](./site/ar/guide/speech.md)) for number modes, text examples and playback controls.

## CSS utilities

`import 'vue-rtl-kit/styles.css'` — plain CSS. No preprocessor, no PostCSS plugin, no build step.
Layout rules use logical properties, and modern direction utilities use `:dir()`, so the browser
resolves the element's direction and a runtime direction flip needs no stylesheet swap.

| Class | Property |
| --- | --- |
| `.ms-{0,1,2,3,4,5,6,8,10,12,auto}` | `margin-inline-start` |
| `.me-{…}` | `margin-inline-end` |
| `.mi-{0,1,2,3,4,auto}` | `margin-inline` |
| `.ps-{…}` / `.pe-{…}` | `padding-inline-start` / `-end` |
| `.pi-{0,1,2,3,4,6}` | `padding-inline` |
| `.text-start` / `.text-end` / `.text-center` | `text-align` |
| `.float-start` / `.float-end` | `float: inline-start / -end` |
| `.clear-start` / `.clear-end` | `clear` |
| `.justify-start` / `.justify-end` / `.items-start` / `.items-end` | flexbox alignment |
| `.start-0` / `.end-0` / `.start-auto` / `.end-auto` / `.inset-i-0` | `inset-inline-start` / `-end` |
| `.border-s` / `.border-e` / `.border-s-0` / `.border-e-0` | `border-inline-start` / `-end` |
| `.rounded-s` / `.rounded-e` / `.rounded-s-0` / `.rounded-e-0` | flow-relative corner radii |
| `.bidi-isolate` / `.bidi-plaintext` / `.bidi-nowrap` | `unicode-bidi` |
| `.rtl-flip` / `.rtl-noflip` | mirror a directional glyph in RTL (arrows, chevrons — never logos or checkmarks) |
| `.rtl-only` / `.ltr-only` | show in one direction only |
| `.nums-latn` | lining figures, isolated |

The direction utilities (`.rtl-only`, `.ltr-only`, `.rtl-flip`, `.rtl-noflip`, `.rtl-scroll-x`) key
off the element's own direction with `:dir(rtl)` / `:dir(ltr)`, not any ancestor `[dir]`, so inside a
`dir="ltr"` island on an RTL page (an `<RtlProvider dir="ltr">` scope, a `v-rtl:ltr` subtree) they
behave as LTR — and the reverse inside an RTL island. `.rtl-flip` mirrors with the independent
`scale: -1 1` property, so it composes with a `transform` the element already carries instead of
overwriting it; `.rtl-noflip` inside a flipped subtree cancels the mirror for a nested element.
Older browsers use an ancestor-selector fallback; see [Browser support](#browser-support) for
version floors and fallback limitations.

One component, one set of markup, both directions — no `[dir="rtl"]` override block anywhere in it:

![The same profile card rendered in LTR and RTL](./docs/side-by-side.png)

The spacing scale is multiples of `--rtl-space` (default `0.25rem`). Override it once on `:root` to
match an existing design system:

```css
:root { --rtl-space: 0.5rem; }
```

---

## SSR

- Nothing in the library touches `document` at import time or during render. `createRtl()` is safe
  to call on the server; the document-sync watcher is skipped when there is no DOM.
- `rtl.htmlAttrs()` returns `{ dir, lang }` for your SSR shell. The Nuxt module feeds it to
  `useHead()` for you.
- `<BidiText>` and `<RtlProvider>` render their isolates into the server HTML, so the markup
  hydrates without a mismatch and without a frame of wrongly ordered text.
- `v-rtl` implements `getSSRProps`, so `dir` is in the server output too.
- The test suite includes a Node-environment file (no `window`, no `document`) that renders every
  component through `vue/server-renderer`.

## Browser support

Everything is native platform behaviour, no polyfills:

| Feature | Chrome | Firefox | Safari |
| --- | --- | --- | --- |
| `<bdi>` and Unicode isolates | 16 | 10 | 6.1 |
| CSS logical properties (margin/padding/inset/border) | 87 | 66 | 14.1 |
| Flow-relative corner radii (`border-start-start-radius`) | 89 | 66 | 15 |
| `:dir()` (own-direction utilities) | 120 | 49 | 16.4 |
| Independent `scale` property | 104 | 72 | 14.1 |
| Inline scroll (negative RTL `scrollLeft`, `ResizeObserver`) | 85 | 69 | 15.4 |
| `Intl` numbering systems (`-u-nu-`) | 24 | 29 | 10 |
| `Intl.NumberFormat` unit style (`formatFileSize`, `formatDuration` fallback) | 77 | 78 | 14.1 |
| `Intl.DurationFormat` (`formatDuration`; falls back without it) | 129 | 136 | 16.4 |
| `@counter-style` (native Arabic list markers; `v-arabic-list` draws its own without it) | 91 | 33 | 17 |

Own-direction utilities and transform-preserving mirroring require Chrome 120+, Firefox 72+,
or Safari 16.4+ (both `:dir()` and `scale`). Browsers without `:dir()` use the previous ancestor
`[dir]` selectors and `transform: scaleX(-1)` via `@supports not selector(:dir(rtl))`. This fallback
keeps explicit-direction display and mirroring working, but retains the old limitations: nested
direction islands can match distant ancestors, and mirroring overwrites an existing `transform`.
On pages with no `dir` attribute, `.rtl-only` now hides in browsers with `:dir()` because HTML
defaults to LTR; the legacy fallback still needs an explicit `dir`.

`toPhysicalStyle()` is the escape hatch for anywhere logical properties do not reach — `<canvas>`,
inline SVG, PDF renderers, email templates.

## Playground

```sh
npm install
npm run play      # http://localhost:5178
```

Every feature, including the before/after comparison above and a live LTR/RTL toggle that changes
the real document direction.

![The vue-rtl-kit playground](./docs/playground.png)

## Development

```sh
npm run test           # vitest
npm run typecheck      # vue-tsc --noEmit
npm run lint           # eslint
npm run build          # ESM + CJS + d.ts/d.cts + styles.css
npm run check:size     # raw + gzip size budgets for each published entry point
npm run check:publish  # publint + arethetypeswrong against the packed tarball
```

## Licence

[MIT](./LICENSE) © Marwan Maher
