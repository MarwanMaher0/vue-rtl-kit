/**
 * vue-rtl-kit
 *
 * Right-to-left support for Vue 3 and Nuxt, built around the parts that
 * actually break: direction state that survives SSR, logical properties for
 * styles computed in JavaScript, and Unicode isolation for mixed-direction
 * text.
 *
 * @packageDocumentation
 */

import type { BidiText, PaginationNav, RtlProvider } from './components'
import type { vArabicList } from './directives/vArabicList'
import type { vAutoDir } from './directives/vAutoDir'
import type { vCopy } from './directives/vCopy'
import type { vDigits } from './directives/vDigits'
import type { vRoving } from './directives/vRoving'
import type { vRtl } from './directives/vRtl'
import type { RtlInstance } from './types'

export { createRtl } from './core'
export { createDirectionState } from './context'
export type { DirectionState, DirectionStateOptions } from './context'

export { directionScopeKey, rtlInstanceKey } from './keys'

export { useAlphabetIndex } from './composables/useAlphabetIndex'
export type { AlphabetJumpLetter, UseAlphabetIndexOptions, UseAlphabetIndexReturn } from './composables/useAlphabetIndex'
export { useArabicDatePhrase } from './composables/useArabicDatePhrase'
export type { UseArabicDatePhraseOptions, UseArabicDatePhraseReturn } from './composables/useArabicDatePhrase'
export { useAutoDir } from './composables/useAutoDir'
export { useDirection, useRtl } from './composables/useDirection'
export { useLogicalStyles } from './composables/useLogicalStyles'
export type { UseLogicalStylesReturn } from './composables/useLogicalStyles'
export { useFormat } from './composables/useFormat'
export { useInlineScroll } from './composables/useInlineScroll'
export type { UseInlineScrollOptions, UseInlineScrollReturn } from './composables/useInlineScroll'
export { useLogicalPlacement } from './composables/useLogicalPlacement'
export { useRovingFocus } from './composables/useRovingFocus'
export { useTypeahead } from './composables/useTypeahead'
export { useSlug } from './composables/useSlug'
export type { UseSlugReturn } from './composables/useSlug'
export { useIban } from './composables/useIban'
export type { UseIbanOptions, UseIbanReturn } from './composables/useIban'
export { useNationalId } from './composables/useNationalId'
export type { UseNationalIdReturn } from './composables/useNationalId'
export { usePlateInput } from './composables/usePlateInput'
export type { UsePlateInputOptions, UsePlateInputReturn } from './composables/usePlateInput'
export { useCsvImport } from './composables/useCsvImport'
export type { CsvImportStatus, UseCsvImportOptions, UseCsvImportReturn } from './composables/useCsvImport'
export { useCsvExport } from './composables/useCsvExport'
export type { UseCsvExportReturn } from './composables/useCsvExport'
export { useZatcaQr } from './composables/useZatcaQr'
export type { UseZatcaQrReturn } from './composables/useZatcaQr'
export { useArabicWords } from './composables/useArabicWords'
export type { ArabicWordsInput, UseArabicWordsOptions } from './composables/useArabicWords'
export { useLayoutFix } from './composables/useLayoutFix'
export type { UseLayoutFixReturn } from './composables/useLayoutFix'
export { useAddress } from './composables/useAddress'
export type { UseAddressOptions, UseAddressReturn } from './composables/useAddress'
export { useRomanize } from './composables/useRomanize'
export { useInitials } from './composables/useInitials'
export type { UseInitialsOptions, UseInitialsReturn } from './composables/useInitials'
export { usePrayerTimes } from './composables/usePrayerTimes'
export type { UsePrayerTimesReturn } from './composables/usePrayerTimes'
export { useBusinessDays } from './composables/useBusinessDays'
export type { UseBusinessDaysOptions, UseBusinessDaysReturn } from './composables/useBusinessDays'
export { useHijriDate } from './composables/useHijriDate'
export type { UseHijriDateOptions, UseHijriDateReturn } from './composables/useHijriDate'
export { useOccasions } from './composables/useOccasions'
export type { UseOccasionsOptions, UseOccasionsReturn } from './composables/useOccasions'
export { useNumberInput } from './composables/useNumberInput'
export type {
  NumberInputModel,
  NumberInputProps,
  UseNumberInputOptions,
  UseNumberInputReturn,
} from './composables/useNumberInput'
export { useOtpInput } from './composables/useOtpInput'
export type {
  OtpBoxProps,
  OtpContainerProps,
  OtpInputModel,
  UseOtpInputOptions,
  UseOtpInputReturn,
} from './composables/useOtpInput'
export { usePluralize } from './composables/usePluralize'
export type { UsePluralizeReturn } from './composables/usePluralize'
export { useRangeSlider } from './composables/useRangeSlider'
export type {
  RangeSliderValue,
  SliderStyle,
  SliderThumbProps,
  SliderTrackProps,
  UseRangeSliderOptions,
  UseRangeSliderReturn,
} from './composables/useRangeSlider'
export { useReadingTime } from './composables/useReadingTime'
export type { UseReadingTimeReturn } from './composables/useReadingTime'
export { useKeywords } from './composables/useKeywords'
export type { UseKeywordsReturn } from './composables/useKeywords'
export { useSmsCounter } from './composables/useSmsCounter'
export type { UseSmsCounterOptions, UseSmsCounterReturn } from './composables/useSmsCounter'

export { parseShortcut, matchShortcut, formatShortcut } from './shortcuts'
export type { FormatShortcutOptions, ParsedShortcut, Shortcut, ShortcutPlatform } from './shortcuts'
export { useShortcut } from './composables/useShortcut'
export type { UseShortcutOptions } from './composables/useShortcut'
export { ShortcutHint } from './components/ShortcutHint'

export { axisSide, formatTick, formatTicks, legendOrder, mirrorAnchor, mirrorBand, mirrorScale, niceTicks } from './chartaxis'
export type { AxisAnchor, FormatTickOptions, MirrorOptions, NiceTicksOptions, NiceTicksResult } from './chartaxis'
export { useChartAxis } from './composables/useChartAxis'
export type { UseChartAxisOptions, UseChartAxisReturn } from './composables/useChartAxis'
export { formatRatingText, ratingAria, ratingFromPointer, ratingKeyboard, starFill, starFillStyle } from './rating'
export type {
  RatingAria,
  RatingAriaOptions,
  RatingKeyboardOptions,
  RatingPointerOptions,
  RatingRect,
  StarFill,
} from './rating'
export { useRating } from './composables/useRating'
export type { RatingRootProps, RatingStarProps, UseRatingOptions, UseRatingReturn } from './composables/useRating'
export { RatingStars } from './components/RatingStars'
export type { RatingStarSlotProps } from './components/RatingStars'

export { paginationRange, pageLabel, usePagination } from './pagination'
export type {
  PageLabelOptions,
  PaginationItem,
  PaginationKeyEvent,
  PaginationLabelKind,
  PaginationRangeOptions,
  UsePaginationOptions,
  UsePaginationReturn,
} from './pagination'
export { BidiText, PaginationNav, RtlProvider } from './components'
export type { PaginationArrowSlotProps, PaginationItemSlotProps } from './components/PaginationNav'
export { BreadcrumbNav } from './components/BreadcrumbNav'
export type { BreadcrumbItemSlotProps, BreadcrumbSeparatorSlotProps } from './components/BreadcrumbNav'
export {
  breadcrumbAria,
  breadcrumbLabel,
  breadcrumbRange,
  breadcrumbSchema,
  breadcrumbSeparator,
  breadcrumbToggleLabel,
  collapseBreadcrumbs,
  fitBreadcrumbs,
  schemaToJsonLd,
} from './breadcrumb'
export type {
  BreadcrumbAria,
  BreadcrumbAriaOptions,
  BreadcrumbItem,
  BreadcrumbItemProps,
  BreadcrumbLabelOptions,
  BreadcrumbNavProps,
  BreadcrumbRange,
  BreadcrumbSchema,
  BreadcrumbSchemaItem,
  BreadcrumbSchemaOptions,
  BreadcrumbSeparator,
  BreadcrumbSeparatorKind,
  BreadcrumbToggleLabelOptions,
  CollapseBreadcrumbsOptions,
  CollapsedBreadcrumbs,
  FitBreadcrumbsOptions,
} from './breadcrumb'
export { useBreadcrumbs } from './composables/useBreadcrumbs'
export type { UseBreadcrumbsOptions, UseBreadcrumbsReturn } from './composables/useBreadcrumbs'

export {
  iconMirrorClass,
  iconMirrorStyle,
  registerMirrorRule,
  shouldMirrorIcon,
  UnknownIconError,
} from './icons'
export type {
  IconMirrorClass,
  IconMirrorRule,
  IconMirrorRules,
  IconMirrorStyle,
  ShouldMirrorIconOptions,
} from './icons'
export { useIconMirror } from './composables/useIconMirror'
export type { UseIconMirrorOptions, UseIconMirrorReturn } from './composables/useIconMirror'
export { RtlIcon } from './components/RtlIcon'

export { StepperNav } from './components/StepperNav'
export type { StepperContentSlotProps, StepperStepSlotProps } from './components/StepperNav'

export { progressInline, stepKeyboard, stepStates, stepperAria, stepProgressLabel } from './stepper'
export type {
  ProgressInlineOptions,
  ProgressInlineResult,
  StepIdList,
  StepInput,
  StepKeyboardOptions,
  StepState,
  StepStatesOptions,
  StepStatus,
  StepperAriaAttrs,
  StepperAriaOptions,
} from './stepper'
export { useStepper } from './composables/useStepper'
export type {
  StepperItemProps,
  StepperKeyEvent,
  StepperListProps,
  UseStepperOptions,
  UseStepperReturn,
} from './composables/useStepper'
export { SmsCounter } from './components/SmsCounter'
export type { SmsCounterSlotProps } from './components/SmsCounter'

export { separatorAria, snapSize, splitKeyboard, splitSize } from './splitter'
export type {
  SeparatorAria,
  SeparatorAriaOptions,
  SplitKeyboardOptions,
  SplitOrientation,
  SplitSizeOptions,
} from './splitter'
export { useSplitter } from './composables/useSplitter'
export type { SplitSeparatorProps, UseSplitOptions, UseSplitterReturn } from './composables/useSplitter'
export { SplitPane } from './components/SplitPane'
export { carouselAria, carouselBounds, carouselKeyboard, carouselNext, slidePosition } from './carousel'
export type {
  CarouselAria,
  CarouselAriaOptions,
  CarouselBounds,
  CarouselBoundsOptions,
  CarouselKeyboardOptions,
  CarouselNextOptions,
  CarouselNextResult,
  CarouselRegionProps,
  CarouselSlideProps,
  CarouselStep,
  SlidePositionOptions,
} from './carousel'
export { useCarousel } from './composables/useCarousel'
export type {
  CarouselAutoplayOptions,
  CarouselFocusEvent,
  CarouselKeyEvent,
  CarouselRootProps,
  UseCarouselOptions,
  UseCarouselReturn,
} from './composables/useCarousel'
export { CarouselTrack } from './components/CarouselTrack'
export type { CarouselControlSlotProps, CarouselSlideSlotProps } from './components/CarouselTrack'

export { tabAria, tabIndicator, tabKeyboard, tabScrollTarget } from './tabs'
export type {
  TabActivation,
  TabAriaOptions,
  TabAriaPanelProps,
  TabAriaResult,
  TabAriaTabProps,
  TabDisabled,
  TabIndicatorOptions,
  TabIndicatorPosition,
  TabKeyboardOptions,
  TabKeyboardResult,
  TabOrientation,
  TabRect,
  TabScrollTargetOptions,
} from './tabs'
export { useTabs } from './composables/useTabs'
export type {
  TabIndicatorStyle,
  TabKeyEvent,
  UseTabProps,
  UseTabsOptions,
  UseTabsReturn,
} from './composables/useTabs'
export { TabList } from './components/TabList'
export type {
  TabListItem,
  TabListObjectItem,
  TabPanelSlotProps,
  TabSlotProps,
} from './components/TabList'

export { menuKeyboard, submenuSide, menuTypeahead, menuAria } from './menu'
export type {
  MenuAction,
  MenuAriaOptions,
  MenuAriaProps,
  MenuItem,
  MenuKeyOptions,
  MenuKeyResult,
  MenuOrientation,
  MenuRect,
  MenuRoleProps,
  MenuSide,
  MenuViewport,
} from './menu'
export { useMenu } from './composables/useMenu'
export type { MenuItemProps, MenuKeyEvent, MenuProps, UseMenuOptions, UseMenuReturn } from './composables/useMenu'
export { MenuList } from './components/MenuList'
export type { MenuItemSlotProps } from './components/MenuList'

export { switchAria, switchDragEnd, switchKeyboard, switchThumbOffset, SWITCH_TRAVEL } from './switch'
export type {
  SwitchAria,
  SwitchAriaOptions,
  SwitchDragEndOptions,
  SwitchDragOptions,
  SwitchKeyboardOptions,
  SwitchOffsetOptions,
  SwitchThumbOffsetOptions,
} from './switch'
export { useSwitch } from './composables/useSwitch'
export type { SwitchRootProps, UseSwitchOptions, UseSwitchReturn } from './composables/useSwitch'
export { ToggleSwitch } from './components/ToggleSwitch'
export type { ToggleSwitchProps } from './components/ToggleSwitch'

export {
  SWIPE_ROW_MIN_VELOCITY,
  swipeKeyboard,
  swipeProgress,
  swipeSettle,
  swipeStyle,
} from './swiperow'
export type {
  SwipeKeyboardOptions,
  SwipeProgressOptions,
  SwipeProgressResult,
  SwipeRowSide,
  SwipeRowState,
  SwipeRowStyle,
  SwipeSettleOptions,
} from './swiperow'
export { useSwipeRow } from './composables/useSwipeRow'
export type { UseSwipeRowOptions, UseSwipeRowReturn } from './composables/useSwipeRow'
export { SwipeRow } from './components/SwipeRow'
export type {
  SwipeRowActionSlotProps,
  SwipeRowDefaultSlotProps,
  SwipeRowProps,
} from './components/SwipeRow'

export { createToastQueue, swipeDismiss, toastAria, toastDuration, toastPlacement } from './toast'
export type {
  SwipeDismissOptions,
  SwipeDismissResult,
  Toast,
  ToastAddResult,
  ToastAria,
  ToastDurationOptions,
  ToastInput,
  ToastInsets,
  ToastKind,
  ToastPlacement,
  ToastPosition,
  ToastQueue,
  ToastQueueOptions,
  ToastQueueStep,
} from './toast'
export { useToasts } from './composables/useToasts'
export type { ToastItemProps, ToastRegionProps, UseToastsOptions, UseToastsReturn } from './composables/useToasts'
export { ToastRegion } from './components/ToastRegion'
export type { ToastRegionExposed, ToastSlotProps } from './components/ToastRegion'

export {
  drawerEdgeZone,
  drawerGesture,
  drawerPlacement,
  focusTrapStep,
  scrollLockInfo,
} from './drawer'
export type {
  DrawerEdgeZoneOptions,
  DrawerEnterSign,
  DrawerGestureInput,
  DrawerGestureOptions,
  DrawerGestureResult,
  DrawerInsets,
  DrawerPhysicalSide,
  DrawerPlacement,
  DrawerSide,
  FocusTrapState,
  ScrollLockInfo,
  ScrollLockInput,
} from './drawer'
export { useDrawer } from './composables/useDrawer'
export type {
  DrawerBackdropProps,
  DrawerKeyEvent,
  DrawerPanelProps,
  DrawerSwipeHandlers,
  UseDrawerOptions,
  UseDrawerReturn,
} from './composables/useDrawer'
export { DrawerPanel } from './components/DrawerPanel'
export type { DrawerPanelSlotProps } from './components/DrawerPanel'

export {
  marqueeAria,
  marqueeDirection,
  marqueeDuration,
  marqueeKeyframes,
  marqueeLoop,
  marqueeStyle,
} from './marquee'
export type {
  MarqueeAria,
  MarqueeAriaOptions,
  MarqueeCopyProps,
  MarqueeDirection,
  MarqueeDurationOptions,
  MarqueeFlow,
  MarqueeKeyframesOptions,
  MarqueeLive,
  MarqueeLoopOptions,
  MarqueeLoopResult,
  MarqueeRegionProps,
  MarqueeStyleObject,
  MarqueeStyleOptions,
} from './marquee'
export { useMarquee } from './composables/useMarquee'
export type {
  MarqueeFocusEvent,
  MarqueeMeasureTarget,
  MarqueeRootProps,
  UseMarqueeOptions,
  UseMarqueeReturn,
} from './composables/useMarquee'
export { MarqueeTrack } from './components/MarqueeTrack'
export type { MarqueeSlotProps } from './components/MarqueeTrack'

export { COLUMN_BIG_STEP, COLUMN_MAX, COLUMN_MIN, COLUMN_STEP, fitColumns, pinOffsets, resizeColumn, resizeKeyboard } from './tablecolumns'
export type { ColumnPinStyle, FitColumnsOptions, PinnedColumns, ResizeColumnOptions, ResizeKeyboardOptions } from './tablecolumns'
export { useTableColumns } from './composables/useTableColumns'
export type { ColumnHandleProps, ColumnPart, ColumnStyle, UseTableColumnsOptions, UseTableColumnsReturn } from './composables/useTableColumns'
export { ColumnResizer } from './components/ColumnResizer'

export { compareAria, compareClip, compareKeyboard, comparePosition } from './compare'
export type {
  CompareAria,
  CompareAriaOptions,
  CompareClip,
  CompareKeyboardOptions,
  ComparePositionOptions,
  CompareRect,
} from './compare'
export { useImageCompare } from './composables/useImageCompare'
export type {
  CompareClipStyles,
  CompareHandleProps,
  UseImageCompareOptions,
  UseImageCompareReturn,
} from './composables/useImageCompare'
export { ImageCompare } from './components/ImageCompare'

export { vAutoDir } from './directives/vAutoDir'
export { copyDirective, vCopy } from './directives/vCopy'
export { digitsDirective, vDigits } from './directives/vDigits'
export type { DigitsDirectiveValue } from './directives/vDigits'
export { rovingDirective, vRoving } from './directives/vRoving'
export type { RovingDirectiveValue } from './directives/vRoving'
export { gridFocusDirective, vGridFocus } from './directives/vGridFocus'
export type { GridFocusDirectiveValue } from './directives/vGridFocus'
export { rtlDirective, vRtl } from './directives/vRtl'
export type { RtlDirectiveValue } from './directives/vRtl'

export {
  classifyChar,
  detectDirection,
  hasRtlCharacters,
  isMixedDirection,
  isolate,
  isolateRuns,
  splitBidiRuns,
  stripBidiControls,
  FSI,
  LRI,
  LRM,
  PDI,
  RLI,
  RLM,
} from './bidi'
export type { BidiRun } from './bidi'

export { copyText, sanitizeOnCopy } from './clipboard'
export type { CopyMode, CopyTextOptions } from './clipboard'

export {
  logicalArrow,
  logicalProperty,
  toLogicalStyle,
  toPhysicalStyle,
} from './logical'
export type { LogicalArrow, LogicalStyleOptions, StyleObject } from './logical'

export { formatSliderValue, pointerToRatio, ratioToValue, sliderKey, valueToRatio } from './slider'
export type {
  FormatSliderValueOptions,
  PointerToRatioOptions,
  SliderKeyOptions,
  SliderOptions,
  SliderOrientation,
  SliderPointer,
  SliderRect,
} from './slider'

export { resolvePlacement, toLogicalPlacement } from './placement'
export type { LogicalPlacement, PhysicalPlacement } from './placement'

export { moveItem, reorderAnnouncement, reorderKey } from './reorder'
export type {
  ReorderAnnouncement,
  ReorderAnnouncementOptions,
  ReorderKeyAction,
  ReorderKeyOptions,
  ReorderOrientation,
} from './reorder'
export { useReorderList } from './composables/useReorderList'
export type {
  ReorderChange,
  ReorderItemProps,
  ReorderItemKey,
  UseReorderListOptions,
  UseReorderListReturn,
} from './composables/useReorderList'

export { createRovingFocus } from './roving'
export type {
  RovingChangeDetail,
  RovingFocusController,
  RovingFocusOptions,
  RovingOrientation,
} from './roving'
export { createGridFocus, nextGridCell } from './gridfocus'
export type {
  GridCell,
  GridFocusAttrs,
  GridFocusController,
  GridFocusOptions,
  GridKey,
  GridKeyEventLike,
  GridNavigationOptions,
  GridSpan,
  GridSpans,
  GridWrap,
} from './gridfocus'
export { useGridFocus } from './composables/useGridFocus'
export type { UseGridFocusOptions, UseGridFocusReturn } from './composables/useGridFocus'

export { treeAria, treeFlatten, treeKeyboard } from './tree'
export type {
  TreeAriaAttrs,
  TreeAriaOptions,
  TreeExpanded,
  TreeId,
  TreeKeyboardOptions,
  TreeKeyboardResult,
  TreeNode,
  TreeRow,
} from './tree'
export { useTreeFocus } from './composables/useTreeFocus'
export type { TreeContainerProps, TreeItemProps, UseTreeFocusOptions, UseTreeFocusReturn } from './composables/useTreeFocus'
export { TreeView } from './components/TreeView'

export {
  boardAnnounce,
  boardColumnName,
  boardDropTarget,
  boardLanguage,
  boardMove,
  boardMoveCard,
} from './board'
export type {
  BoardAnnounceOptions,
  BoardCardRect,
  BoardCell,
  BoardColumnRect,
  BoardDropTarget,
  BoardMove,
  BoardMoveOptions,
  BoardMoveType,
  BoardPoint,
} from './board'
export { useBoard } from './composables/useBoard'
export type { BoardChange, BoardKeyEvent, UseBoardOptions, UseBoardReturn } from './composables/useBoard'
export { KanbanBoard } from './components/KanbanBoard'
export type { BoardCardSlotProps, BoardColumnSlotProps } from './components/KanbanBoard'

export { createTypeahead } from './typeahead'
export type {
  TypeaheadController,
  TypeaheadMatchDetail,
  TypeaheadOptions,
} from './typeahead'

export { comboboxAnnounce, comboboxAria, comboboxFilter, comboboxKeyboard } from './combobox'
export type {
  ComboboxAria,
  ComboboxAriaOptions,
  ComboboxFilterOptions,
  ComboboxInputAria,
  ComboboxKeyboardResult,
  ComboboxKeyboardState,
  ComboboxListboxAria,
  ComboboxMode,
  ComboboxOption,
  ComboboxOptionAria,
} from './combobox'
export { useCombobox } from './composables/useCombobox'
export type {
  ComboboxInputProps,
  ComboboxListboxProps,
  ComboboxOptionProps,
  UseComboboxOptions,
  UseComboboxReturn,
} from './composables/useCombobox'
export { ComboBox } from './components/ComboBox'
export type { ComboBoxOptionSlotProps } from './components/ComboBox'

export { scrollOffsetFor, virtualItemStyle, virtualKeyboard, virtualRange } from './virtuallist'
export type {
  VirtualAlign,
  VirtualAxis,
  VirtualItemSize,
  VirtualItemStyle,
  VirtualItemStyleOptions,
  VirtualKeyboardOptions,
  VirtualRange,
  VirtualRangeOptions,
  VirtualScrollOffsetOptions,
} from './virtuallist'
export { useVirtualList } from './composables/useVirtualList'
export type {
  UseVirtualListOptions,
  UseVirtualListReturn,
  VirtualListItem,
  VirtualScrollToIndexOptions,
} from './composables/useVirtualList'
export { VirtualList } from './components/VirtualList'
export type { VirtualListExposed, VirtualListSlotProps } from './components/VirtualList'

export {
  getScrollInline,
  getScrollInlineMax,
  scrollByInline,
  scrollInlineEdges,
  scrollToInline,
} from './scroll'
export type { ScrollInlineEdges, ScrollInlineOptions } from './scroll'

export {
  directionOfLocale,
  normaliseLocales,
  oppositeDirection,
  resolveDirection,
  RTL_LANGUAGES,
} from './locale'

export {
  formatCurrency,
  formatDate,
  formatDateRange,
  formatDisplayName,
  formatList,
  formatNumber,
  formatNumberRange,
  formatPlural,
  formatRelativeTime,
  parseNumber,
  transliterateDigits,
  withNumberingSystem,
} from './format'
export type {
  BoundFormatters,
  DateFormatOptions,
  FormatDisplayNameOptions,
  FormatOptionsBase,
  FormatPluralOptions,
  ListFormatOptions,
  NumberFormatOptions,
  ParseNumberOptions,
  PluralForms,
  RelativeTimeFormatOptions,
} from './format'

export {
  DEFAULT_HIJRI_CALENDAR,
  formatHijri,
  fromHijri,
  HIJRI_CALENDARS,
  hijriMonthLength,
  toHijri,
} from './hijri'
export type {
  HijriCalendar,
  HijriDateInput,
  HijriFormatOptions,
  HijriOptions,
  HijriParts,
  HijriStyle,
} from './hijri'
export {
  ISLAMIC_OCCASIONS,
  nextOccasion,
  occasionOn,
  occasionsInYear,
  ramadanInfo,
} from './occasions'
export type {
  IslamicOccasion,
  NextOccasion,
  NextOccasionOptions,
  OccasionId,
  OccasionKind,
  OccasionNames,
  OccasionOptions,
  OccasionRange,
  RamadanInfo,
} from './occasions'
export { buildMonthGrid, moveFocus, useCalendarGrid } from './calendargrid'
export type {
  CalendarCell,
  CalendarCellAttrs,
  CalendarDateInput,
  CalendarDateParts,
  CalendarGridAttrs,
  CalendarGridCalendar,
  CalendarGridCell,
  CalendarGridCountry,
  CalendarGridKey,
  CalendarKeyEventLike,
  CalendarWeekdayName,
  MonthGridOptions,
  MoveFocusOptions,
  UseCalendarGridOptions,
  UseCalendarGridReturn,
} from './calendargrid'
export {
  rangeAnnouncement,
  rangeCellState,
  rangeEdges,
  rangePresetLabel,
  rangePresets,
  rangeSelect,
} from './daterange'
export type {
  DateRange,
  DateRangeInput,
  RangeAnnouncementOptions,
  RangeBorderRadiusStyle,
  RangeCellState,
  RangeCellStateInput,
  RangeDisabledPredicate,
  RangeEdges,
  RangePhase,
  RangePresetId,
  RangePresetValue,
  RangePresetsMap,
  RangePresetsOptions,
  RangeRejectReason,
  RangeSelectOptions,
  RangeSelectResult,
} from './daterange'
export { useDateRange } from './composables/useDateRange'
export type {
  RangeCellProps,
  RangeGridAttrs,
  RangeWeekdayName,
  UseDateRangeOptions,
  UseDateRangeReturn,
} from './composables/useDateRange'
export { RangeCalendar } from './components/RangeCalendar'
export type { RangeCalendarCellSlotProps } from './components/RangeCalendar'
export { formatWhileTyping, normalizeNumericInput } from './numberinput'
export type {
  FormatWhileTypingOptions,
  FormattedTypingResult,
  NormalizeNumericInputOptions,
  NormalizedNumericInput,
} from './numberinput'
export { extractCode, normalizeCodeInput, OTP_BOX_DIRECTION } from './otp'
export type { ExtractCodeOptions, NormalizeCodeInputOptions } from './otp'
export { formatCount, pickForm, pluralCategory } from './plural'
export type { CountForms, FormatCountOptions, PluralCategory } from './plural'

export { formatOrdinal } from './ordinal'
export type { FormatOrdinalOptions, OrdinalGender, OrdinalStyle } from './ordinal'

export { compareText, sortByLocale } from './collate'
export type { CompareOptions } from './collate'

export { alphabetLetters, getInitial, groupByInitial } from './alphaindex'
export type { AlphabetIndexOptions, AlphabetOrder, AlphabetSection, InitialOptions } from './alphaindex'

export {
  findSearchMatches,
  foldSearchText,
  matchesSearch,
} from './search'
export type { SearchMatch, SearchOptions } from './search'

export {
  arabicDistance,
  fuzzyMatch,
  fuzzyScore,
  suggestClosest,
} from './fuzzy'
export type {
  ArabicDistanceCosts,
  ArabicDistanceOptions,
  FuzzyMatchOptions,
  FuzzyMatchResult,
  FuzzyRange,
  SuggestClosestOptions,
} from './fuzzy'
export { useFuzzyMatch } from './composables/useFuzzyMatch'

export { findPunctuationIssues, localizePunctuation } from './punctuation'
export type { PunctuationIssue, PunctuationIssueCode, PunctuationOptions } from './punctuation'
export { useArabicPunctuation } from './composables/useArabicPunctuation'
export type { UseArabicPunctuationReturn } from './composables/useArabicPunctuation'
export {
  extractKeywords,
  lightStem,
  stopwordsFor,
  tokenizeArabic,
} from './keywords'
export type {
  ArabicToken,
  ExtractKeywordsOptions,
  Keyword,
  LightStemOptions,
  StemLevel,
  TokenizeArabicOptions,
} from './keywords'
export { buildSnippet, segmentsToHtml } from './snippet'
export type { SegmentsToHtmlOptions, SnippetOptions, SnippetResult, SnippetSegment } from './snippet'
export { useSnippet } from './composables/useSnippet'
export { HighlightText } from './components/HighlightText'

export { findTextIssues, fixArabicText } from './textfix'
export type { TextFixOptions, TextIssue, TextIssueCode } from './textfix'
export { useArabicTextFix } from './composables/useArabicTextFix'
export type { UseArabicTextFixReturn } from './composables/useArabicTextFix'
export { hasHarakat, inspectHarakat, normalizeHarakat, stripHarakat } from './harakat'
export type {
  HarakatInspection,
  HarakatIssue,
  HarakatIssueCode,
  HarakatOrder,
  HarakatWordInfo,
  NormalizeHarakatOptions,
  StripHarakatOptions,
} from './harakat'
export { useHarakat } from './composables/useHarakat'
export type { UseHarakatOptions, UseHarakatReturn } from './composables/useHarakat'
export { arabicCleanDirective, vArabicClean } from './directives/vArabicClean'
export { arabicListDirective, vArabicList } from './directives/vArabicList'
export type { ArabicListDirectiveValue } from './directives/vArabicList'
export {
  ABJAD_MAX,
  ABJAD_MIN,
  counterStyleCss,
  fromAbjad,
  listMarker,
  toAbjad,
} from './listmarkers'
export type {
  ListMarkerOptions,
  ListMarkerStyle,
  ListMarkerSuffix,
  ToAbjadOptions,
} from './listmarkers'

export { diffStats, diffText } from './textdiff'
export type { DiffSegment, DiffSegmentType, DiffStats, TextDiffGranularity, TextDiffOptions } from './textdiff'
export { useTextDiff } from './composables/useTextDiff'
export type { UseTextDiffReturn } from './composables/useTextDiff'
export { TextDiff } from './components/TextDiff'

export { convertLayout, guessLayoutMistake } from './layout'
export type {
  ConvertLayoutOptions,
  GuessLayoutMistakeOptions,
  KeyboardLayout,
  LayoutMistake,
} from './layout'

export { justifyLine, kashidaPoints, stretchWord } from './kashida'
export { useKashidaJustify } from './composables/useKashidaJustify'
export type { KashidaJustifyOptions } from './composables/useKashidaJustify'

export { truncateText } from './truncate'
export type { TruncateOptions } from './truncate'

export {
  countWords,
  DEFAULT_WORDS_PER_MINUTE,
  formatReadingTime,
  readingTime,
} from './readtime'
export type {
  CountWordsOptions,
  ReadingTimeOptions,
  ReadingTimeResult,
  ReadingTimeScript,
} from './readtime'

export { slugify } from './slug'
export type { SlugDigits, SlugMode, SlugOptions } from './slug'

export { romanizeArabic } from './romanize'
export type { RomanizeOptions, RomanizeScheme } from './romanize'

export { getInitials, initialsColor, INITIALS_COLOR_BUCKETS, INITIALS_SKIP_WORDS } from './initials'
export type { InitialsOptions, InitialsResult } from './initials'

export { formatArabicName, nameSortKey, parseArabicName } from './personname'
export type {
  ArabicNameOrder,
  ArabicNameParticle,
  ArabicNameParticleKind,
  ArabicNameStyle,
  FormatArabicNameOptions,
  NameSortKeyOptions,
  ParseArabicNameOptions,
  ParsedArabicName,
} from './personname'
export { useArabicName } from './composables/useArabicName'
export type { UseArabicNameOptions, UseArabicNameReturn } from './composables/useArabicName'

export { parseArabicDatePhrase } from './datephrase'
export type { ArabicDateDialect, ArabicDatePhraseOptions, ArabicDatePhrasePrecision, ArabicDatePhraseResult } from './datephrase'

export { formatDuration } from './duration'
export type {
  DurationInput,
  DurationStyle,
  DurationUnit,
  FormatDurationOptions,
} from './duration'

export { formatPhone, normalizePhone, validatePhone } from './phone'
export type {
  FormatPhoneOptions,
  NormalizePhoneOptions,
  PhoneInvalidReason,
  PhoneRegion,
  PhoneType,
  PhoneValidationResult,
  ValidatePhoneOptions,
} from './phone'

export { formatIban, getIbanCountries, normalizeIban, validateIban } from './iban'
export type {
  FormatIbanOptions,
  IbanCountry,
  IbanInvalidReason,
  IbanValidationResult,
  ValidateIbanOptions,
} from './iban'

export {
  formatAddress,
  formatAddressText,
  parseSaudiShortAddress,
  validatePostalCode,
} from './address'
export type {
  AddressCountry,
  FormatAddressOptions,
  FormatAddressTextOptions,
  PostalAddress,
  PostalCodeReason,
  PostalCodeValidationResult,
  SaudiShortAddressResult,
} from './address'

export {
  formatNationalId,
  normalizeNationalId,
  parseNationalId,
  validateNationalId,
} from './nationalid'
export type {
  EgyptianNationalIdInfo,
  EmiratesNationalIdInfo,
  FormatNationalIdOptions,
  KuwaitiNationalIdInfo,
  NationalIdCountry,
  NationalIdGender,
  NationalIdHolderType,
  NationalIdInfo,
  NationalIdInfoMap,
  NationalIdInvalidReason,
  NationalIdValidationResult,
  SaudiNationalIdInfo,
} from './nationalid'

export {
  formatPlate,
  isSamePlate,
  normalizePlate,
} from './plates'
export type {
  NormalizedPlate,
  NormalizePlateOptions,
  NormalizePlateResult,
  PlateCountry,
  PlateError,
  PlateErrorCode,
  PlateFormatStyle,
  PlateInputScript,
} from './plates'

export { decodeCsvBytes, matchHeaders, parseArabicCsv, toNumber } from './csvimport'
export type {
  CsvBytes,
  CsvColumn,
  CsvColumnSpec,
  CsvEncoding,
  CsvParseError,
  CsvParseErrorCode,
  CsvRecord,
  CsvRow,
  CsvRowError,
  CsvRowErrorCode,
  CsvSchema,
  CsvValue,
  DecodeCsvOptions,
  DecodedCsv,
  HeaderMatch,
  ParseCsvOptions,
  ParsedCsv,
} from './csvimport'

export { csvDelimiterFor, downloadCsv, toCsv } from './csvexport'
export type {
  CsvExportColumn,
  CsvExportColumnSpec,
  CsvExportOptions,
  CsvExportRow,
} from './csvexport'

export {
  addBusinessDays,
  businessDaysBetween,
  getFirstDayOfWeek,
  getWeekend,
  isBusinessDay,
  isWeekend,
  nextBusinessDay,
  previousBusinessDay,
} from './workweek'
export type {
  BusinessDayOptions,
  BusinessDaysBetweenOptions,
  DateInput,
  HolidayInput,
  HolidayRange,
  Weekday,
  WeekendCheckOptions,
  WeekendOptions,
  WorkweekCountry,
} from './workweek'

export {
  checkVatConsistency,
  decodeZatcaQr,
  encodeZatcaQr,
  validateVatNumber,
} from './zatca'
export type {
  DecodedZatcaQr,
  VatConsistencyOptions,
  VatConsistencyResult,
  VatNumberInvalidReason,
  VatNumberValidationResult,
  ZatcaInvoice,
  ZatcaInvoiceInput,
  ZatcaQrField,
  ZatcaQrProblem,
  ZatcaQrProblemCode,
} from './zatca'

export { ARABIC_MESSAGES, ENGLISH_MESSAGES, createZodErrorMap, generateVeeMessage, validationMessage } from './validation'
export type {
  ValidationAdapterOptions,
  ValidationCode,
  ValidationMessageOptions,
  ValidationParams,
  VeeMessageContext,
  ZodIssueLike,
} from './validation'
export { useValidationMessages } from './composables/useValidationMessages'
export type { UseValidationMessagesOptions, UseValidationMessagesReturn } from './composables/useValidationMessages'

export { ARAB_CURRENCIES, currencyInfo, formatMoney, parseMoney, roundCash, splitMoney } from './money'
export type {
  CurrencyInfo,
  FormatMoneyOptions,
  MoneyAmount,
  MoneyNameForms,
  MoneyNumerals,
  MoneyStyle,
  ParsedMoney,
  ParseMoneyOptions,
  SplitMoney,
} from './money'
export { useMoney } from './composables/useMoney'
export type { UseMoneyReturn } from './composables/useMoney'

export { formatFileSize } from './filesize'
export type { FileSizeStandard, FormatFileSizeOptions } from './filesize'

export { displayFilename, inspectFilename, sanitizeFilename, useFileName } from './filename'
export type { FileNameSource, FilenameInfo, SanitizeFilenameOptions, UseFileNameReturn } from './filename'

export { countTags, findTags, normalizeTag, tagSegments } from './tags'
export type { TagKind, TagMatch, TagOptions, TagRange, TagSegment, TagSegmentsOptions } from './tags'
export { useTags } from './composables/useTags'
export type { UseTagsReturn } from './composables/useTags'
export { formatTimeOfDay, parseTimeInput, stepTime } from './timeinput'
export type {
  FormatTimeOfDayOptions,
  Meridiem,
  ParsedTime,
  ParseTimeInputOptions,
  ParseTimeInputResult,
  StepTimeOptions,
  TimeInputError,
  TimeOfDay,
  TimeStepUnit,
} from './timeinput'
export { useTimeInput } from './composables/useTimeInput'
export type {
  TimeInputAttrs,
  TimeInputKeyEvent,
  TimeInputModel,
  UseTimeInputOptions,
  UseTimeInputReturn,
} from './composables/useTimeInput'
export { convertQuantity, formatQuantity, parseQuantity, UNIT_DIMENSIONS } from './units'
export type {
  FormatQuantityOptions,
  ParsedQuantity,
  ParseQuantityFailure,
  ParseQuantityOptions,
  ParseQuantityReason,
  ParseQuantityResult,
  UnitDimension,
  UnitId,
} from './units'
export { useQuantity } from './composables/useQuantity'
export type { UseQuantityOptions, UseQuantityReturn } from './composables/useQuantity'

export { smsInfo, suggestGsm7 } from './sms'
export type { SmsEncoding, SmsForcingCharacter, SmsInfo } from './sms'

export { arabicFontFaceCss, arabicFontStack, detectFontSupport, fontFallbackMetrics } from './fontstack'
export type {
  ArabicFontFaceOptions,
  ArabicFontFile,
  ArabicFontStackOptions,
  DetectFontSupportOptions,
  FontFallbackMetrics,
  FontMetrics,
  FontSupportResult,
} from './fontstack'
export { useArabicFont } from './composables/useArabicFont'
export type { FontHeadTag, FontPreload, UseArabicFontOptions, UseArabicFontReturn } from './composables/useArabicFont'

export { MAX_SPEECH_CHUNK_LENGTH, pickArabicVoice, prepareForSpeech, useArabicSpeech } from './speech'
export type {
  ArabicVoiceLike,
  PickArabicVoiceOptions,
  PrepareForSpeechOptions,
  UseArabicSpeechOptions,
  UseArabicSpeechReturn,
} from './speech'

export { amountToArabicWords, numberToArabicWords } from './words'
export type {
  AmountToArabicWordsOptions,
  ArabicCurrencyCode,
  ArabicWordsGender,
  NumberToArabicWordsOptions,
} from './words'

export { parseArabicAmount, parseArabicNumberWords } from './wordsparse'
export type {
  ArabicNumberWordsDialect,
  ArabicNumberWordsParseReason,
  ParseArabicAmountOptions,
  ParseArabicAmountResult,
  ParseArabicNumberWordsOptions,
  ParseArabicNumberWordsResult,
} from './wordsparse'
export { useArabicNumberWords } from './composables/useArabicNumberWords'
export type { UseArabicNumberWordsOptions, UseArabicNumberWordsReturn } from './composables/useArabicNumberWords'

export { computePrayerTimes, nextPrayer, qiblaBearing, qiblaDistanceKm } from './prayer'
export type {
  AsrRule,
  Coordinates,
  HighLatitudeRule,
  NextPrayer,
  PrayerMethod,
  PrayerName,
  PrayerOptions,
  PrayerTimes,
} from './prayer'

export { isClient, isServer } from './env'

export type {
  Direction,
  DirectionContext,
  DirectionOrAuto,
  LocaleMap,
  NumberingSystem,
  ResolvedRtlOptions,
  RtlInstance,
  RtlOptions,
} from './types'

export type { GlobalDirectives } from 'vue'

declare module 'vue' {
  interface ComponentCustomProperties {
    /** The app-level direction store installed by `createRtl()`. */
    $rtl: RtlInstance
  }

  interface GlobalComponents {
    /** Registered by `createRtl()` unless `registerGlobals` is `false`. */
    BidiText: typeof BidiText
    /** Registered by `createRtl()` unless `registerGlobals` is `false`. */
    PaginationNav: typeof PaginationNav
    /** Registered by `createRtl()` unless `registerGlobals` is `false`. */
    RtlProvider: typeof RtlProvider
  }

  interface GlobalDirectives {
    /** `v-rtl`, registered by `createRtl()` unless `registerGlobals` is `false`. */
    vRtl: typeof vRtl
    /** `v-copy`, registered alongside `v-rtl`. */
    vCopy: typeof vCopy
    /** `v-digits`, registered alongside `v-rtl`. */
    vDigits: typeof vDigits
    /** `v-auto-dir`, registered alongside `v-rtl`. */
    vAutoDir: typeof vAutoDir
    /** `v-arabic-list`, registered alongside `v-rtl`. */
    vArabicList: typeof vArabicList
    /** `v-roving`, registered alongside `v-rtl`. */
    vRoving: typeof vRoving
  }
}
