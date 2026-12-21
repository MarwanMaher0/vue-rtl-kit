import { gzipSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { transform } from 'esbuild'
import { rollup } from 'rollup'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist/vue-rtl-kit.js')
const MAX_GZIP = 2 * 1024

const COMPONENT_OR_DIRECTIVE = [
  'BidiText',
  'RtlProvider',
  '"SmsCounter"', // Match the component name, not the useSmsCounter export.
  '"ShortcutHint"',
  '"PaginationNav"',
  '"ToastRegion"',
  '"DrawerPanel"',
  '"ToggleSwitch"',
  '"SwipeRow"',
  '"BreadcrumbNav"',
  '"TabList"',
  '"HighlightText"',
  '"RtlIcon"',
  '"SplitPane"',
  '"TreeView"',
  '"KanbanBoard"',
  '"StepperNav"',
  '"RatingStars"',
  '"MarqueeTrack"',
  '"ComboBox"',
  '"ColumnResizer"',
  '"VirtualList"',
  '"ImageCompare"',
  '__rtlPreviousDir',
  '__rtlStopWatch',
  'data-rtl-scope',
  'unicode-bidi',
  'v-digits requires',
  'copy-success',
]

const CASES = [
  { spec: 'isolateRuns', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'toLogicalStyle', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'logicalArrow', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'matchShortcut', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useShortcut', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'niceTicks', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useChartAxis', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'ratingFromPointer', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'RatingStars', maxGzip: 3 * 1024 - 1, forbidCollation: true },
  { spec: 'paginationRange', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'usePagination', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'valueToRatio', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useRangeSlider', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'moveItem', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useReorderList', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'shouldMirrorIcon', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'RtlIcon', maxGzip: 3 * 1024 - 1, forbidCollation: true },
  { spec: 'carouselNext', maxGzip: 3 * 1024 - 1, forbidVue: true },
  { spec: 'CarouselTrack', maxGzip: 3.25 * 1024 - 1 },
  { spec: 'marqueeLoop', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'MarqueeTrack', maxGzip: 3 * 1024 - 1, forbidCollation: true },
  { spec: 'progressInline', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'StepperNav', maxGzip: 3 * 1024 - 1, forbidCollation: true },
  { spec: 'tabKeyboard', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'TabList', maxGzip: 3 * 1024 - 1, forbidCollation: true },
  { spec: 'collapseBreadcrumbs', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'BreadcrumbNav', maxGzip: 3 * 1024 - 1 },
  { spec: 'createToastQueue', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useToasts', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'ToastRegion', maxGzip: 3 * 1024 - 1, forbidCollation: true },
  { spec: 'drawerPlacement', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useDrawer', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'DrawerPanel', maxGzip: 4 * 1024 - 1, forbidCollation: true },
  { spec: 'virtualRange', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useVirtualList', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'VirtualList', maxGzip: 4 * 1024 - 1, forbidCollation: true },
  { spec: 'switchThumbOffset', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useSwitch', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'ToggleSwitch', maxGzip: 4 * 1024 - 1, forbidCollation: true },
  { spec: 'swipeProgress, swipeSettle, swipeKeyboard, swipeStyle', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useSwipeRow', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'SwipeRow', maxGzip: 4 * 1024 - 1, forbidCollation: true },
  { spec: 'resolvePlacement', maxGzip: MAX_GZIP, forbidVue: true, forbidCollation: true },
  { spec: 'getScrollInline', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'scrollToInline', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'directionOfLocale', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'findSearchMatches', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'arabicDistance, fuzzyMatch', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useFuzzyMatch', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'localizePunctuation', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useArabicPunctuation', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'buildSnippet', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useSnippet', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'fixArabicText', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useArabicTextFix', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'stripHarakat', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useHarakat', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'diffText', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useTextDiff', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'truncateText', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'readingTime', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useReadingTime', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'extractKeywords', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useKeywords', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'justifyLine', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useKashidaJustify', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'slugify', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useSlug', maxGzip: 1.5 * 1024, forbidComponents: true, forbidCollation: true },
  { spec: 'convertLayout', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'guessLayoutMistake', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useLayoutFix', maxGzip: 1.5 * 1024, forbidComponents: true, forbidCollation: true },
  { spec: 'romanizeArabic', maxGzip: MAX_GZIP, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useRomanize', maxGzip: MAX_GZIP, forbidComponents: true, forbidCollation: true },
  { spec: 'formatDuration', maxGzip: MAX_GZIP, forbidVue: true, forbidCollation: true },
  { spec: 'validationMessage', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useValidationMessages', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'parseArabicName', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useArabicName', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'formatMoney', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useMoney', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'formatFileSize', maxGzip: 1.5 * 1024, forbidVue: true, forbidCollation: true },
  { spec: 'sanitizeFilename', maxGzip: MAX_GZIP - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useFileName', maxGzip: MAX_GZIP - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'findTags', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useTags', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'parseTimeInput', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useTimeInput', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'convertQuantity', maxGzip: MAX_GZIP - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useQuantity', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'smsInfo', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useSmsCounter', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'formatCount', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'usePluralize', maxGzip: 1.5 * 1024, forbidComponents: true, forbidCollation: true },
  { spec: 'formatPlural', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'formatOrdinal', maxGzip: MAX_GZIP - 1, forbidVue: true },
  { spec: 'toAbjad', maxGzip: MAX_GZIP, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'listMarker', maxGzip: MAX_GZIP, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'formatDisplayName', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'vDigits', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'vAutoDir', maxGzip: 1.5 * 1024 - 1, forbidVue: true },
  { spec: 'copyText', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true },
  { spec: 'vCopy', maxGzip: 1.5 * 1024, forbidVue: true },
  { spec: 'createRovingFocus', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true },
  { spec: 'vRoving', maxGzip: 1.5 * 1024, forbidVue: true },
  { spec: 'nextGridCell', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useGridFocus', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'treeKeyboard', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'TreeView', maxGzip: 3 * 1024 - 1, forbidCollation: true },
  { spec: 'createTypeahead', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true },
  { spec: 'useTypeahead', maxGzip: 1.5 * 1024, forbidComponents: true, forbidCollation: true },
  { spec: 'comboboxFilter', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  // The component must reuse fuzzyMatch (2.34 kB gzip) and formatCount
  // (1.16 kB gzip) on top of the search folding, so its floor is above 4 kB.
  { spec: 'ComboBox', maxGzip: 6.7 * 1024, forbidCollation: true },
  { spec: 'formatDateRange', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'formatNumberRange', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'formatNumber', forbidComponents: true, forbidCollation: true },
  { spec: 'compareText', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'sortByLocale', maxGzip: MAX_GZIP, forbidVue: true },
  { spec: 'groupByInitial', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true },
  { spec: 'useAlphabetIndex', maxGzip: 1.5 * 1024 - 1, forbidComponents: true },
  { spec: 'validateIban', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useIban', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'formatAddress', maxGzip: MAX_GZIP - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useAddress', maxGzip: MAX_GZIP - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'validateNationalId', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useNationalId', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'normalizePlate', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'usePlateInput', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'encodeZatcaQr', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useZatcaQr', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'normalizePhone, validatePhone, formatPhone', maxGzip: Math.round(2.5 * 1024), forbidVue: true, forbidCollation: true },
  { spec: 'arabicFontStack', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useArabicFont', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'prepareForSpeech', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useArabicSpeech', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'numberToArabicWords', maxGzip: MAX_GZIP - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'parseArabicNumberWords', maxGzip: 3 * 1024, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useArabicNumberWords', maxGzip: 3 * 1024, forbidComponents: true, forbidCollation: true },
  { spec: 'amountToArabicWords', maxGzip: MAX_GZIP - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'addBusinessDays', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useBusinessDays', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'toHijri', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useHijriDate', maxGzip: 1.5 * 1024, forbidComponents: true, forbidCollation: true },
  { spec: 'occasionsInYear', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useOccasions', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'buildMonthGrid', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useCalendarGrid', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'parseArabicDatePhrase', maxGzip: 5 * 1024, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useArabicDatePhrase', maxGzip: 5 * 1024, forbidComponents: true, forbidCollation: true },
  { spec: 'computePrayerTimes', maxGzip: MAX_GZIP - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'usePrayerTimes', maxGzip: MAX_GZIP - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'normalizeNumericInput', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useNumberInput', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'getInitials', maxGzip: 1.5 * 1024, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useInitials', maxGzip: 1.5 * 1024, forbidComponents: true, forbidCollation: true },
  { spec: 'extractCode', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useOtpInput', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'parseArabicCsv', maxGzip: 1.5 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useCsvImport', maxGzip: 1.5 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'toCsv', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useCsvExport', maxGzip: 3 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'menuKeyboard', maxGzip: 3 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'MenuList', maxGzip: 4 * 1024 - 1, forbidCollation: true },
  { spec: 'splitSize', maxGzip: MAX_GZIP, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'SplitPane', maxGzip: 3 * 1024 - 1, forbidCollation: true },
  { spec: 'rangeSelect', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'RangeCalendar', maxGzip: 7.25 * 1024, forbidCollation: true },
  { spec: 'pinOffsets, resizeColumn, resizeKeyboard, fitColumns', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useTableColumns', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'ColumnResizer', maxGzip: 4 * 1024 - 1, forbidCollation: true },
  { spec: 'boardMove', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'boardMoveCard', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'boardDropTarget', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'boardAnnounce', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useBoard', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'KanbanBoard', maxGzip: 4 * 1024 - 1, forbidCollation: true },
  { spec: 'comparePosition, compareClip, compareKeyboard, compareAria', maxGzip: 4 * 1024 - 1, forbidVue: true, forbidComponents: true, forbidCollation: true },
  { spec: 'useImageCompare', maxGzip: 4 * 1024 - 1, forbidComponents: true, forbidCollation: true },
  { spec: 'ImageCompare', maxGzip: 4 * 1024 - 1, forbidCollation: true },
]

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} kB`
}

// Vue is external, so Rollup cannot see its package and keeps a bare
// `import 'vue'` after every binding is dropped. Declare `vue` side-effect
// free with treeshake.moduleSideEffects — the same assumption a consumer
// bundler makes for an unused Vue import — so that import is removed.
// A binding that is actually used still appears in `chunk.imports`.
function vueIsSideEffectFree(id) {
  return id === 'vue'
}

function pullsVue(imports) {
  return imports.includes('vue')
}

async function bundle(spec) {
  const build = await rollup({
    input: 'entry',
    external: ['vue'],
    treeshake: {
      moduleSideEffects(id) {
        return !vueIsSideEffectFree(id)
      },
    },
    plugins: [
      {
        name: 'treeshake-entry',
        resolveId(source) {
          if (source === 'entry') return source
        },
        load(id) {
          if (id !== 'entry') return null
          return `import { ${spec} } from ${JSON.stringify(dist)}\nexport { ${spec} }\n`
        },
      },
    ],
  })
  try {
    const { output } = await build.generate({ format: 'es', exports: 'named' })
    const chunk = output[0]
    const minified = await transform(chunk.code, { minify: true, target: 'es2019' })
    return { code: minified.code, imports: chunk.imports }
  }
  finally {
    await build.close()
  }
}

async function main() {
  const failures = []
  for (const entry of CASES) {
    let bundled
    try {
      bundled = await bundle(entry.spec)
    }
    catch (error) {
      failures.push(`{ ${entry.spec} }: failed to bundle (${error.message})`)
      continue
    }
    const { code, imports } = bundled
    const gzipBytes = gzipSync(code, { level: 9 }).length
    const vue = pullsVue(imports)
    const markers = COMPONENT_OR_DIRECTIVE.filter(marker => code.includes(marker))
    const collationLeak = entry.forbidCollation && code.includes('Intl.Collator')
    const ok = gzipBytes > 0
      && (!entry.maxGzip || gzipBytes <= entry.maxGzip)
      && (!entry.forbidVue || !vue)
      && (!entry.forbidComponents || markers.length === 0)
      && !collationLeak
    console.log(
      `${ok ? 'PASS' : 'FAIL'}  { ${entry.spec} }`.padEnd(28)
      + `gzip: ${formatKb(gzipBytes)}${entry.maxGzip ? ` / ${formatKb(entry.maxGzip)}` : ''}`
      + `   vue: ${vue ? 'yes' : 'no'}`
      + `   components: ${markers.length ? markers.join(', ') : 'no'}`,
    )
    if (!ok && gzipBytes === 0) failures.push(`{ ${entry.spec} }: bundle is empty`)
    if (entry.maxGzip && gzipBytes > entry.maxGzip) {
      failures.push(`{ ${entry.spec} } gzip ${formatKb(gzipBytes)} exceeds ${formatKb(entry.maxGzip)}`)
    }
    if (entry.forbidVue && vue) failures.push(`{ ${entry.spec} } still imports vue`)
    if (entry.forbidComponents && markers.length) {
      failures.push(`{ ${entry.spec} } still contains component or directive code: ${markers.join(', ')}`)
    }
    if (collationLeak) failures.push(`{ ${entry.spec} } still contains collation code`)
  }

  if (failures.length) {
    console.error('\nTree-shake check failed:')
    for (const msg of failures) console.error(`  - ${msg}`)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
