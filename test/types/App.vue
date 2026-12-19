<script setup lang="ts">
import { ref } from 'vue'
import {
  compareText,
  copyText,
  createRovingFocus,
  createTypeahead,
  diffStats,
  diffText,
  sanitizeOnCopy,
  formatDateRange,
  formatDuration,
  formatNumberRange,
  getScrollInline,
  getScrollInlineMax,
  logicalArrow,
  matchShortcut,
  parseShortcut,
  formatShortcut,
  ShortcutHint,
  useShortcut,
  parseNumber,
  resolvePlacement,
  SmsCounter,
  smsInfo,
  suggestGsm7,
  scrollByInline,
  scrollInlineEdges,
  scrollToInline,
  sortByLocale,
  TabList,
  TextDiff,
  toLogicalPlacement,
  truncateText,
  formatPhone,
  normalizePhone,
  validatePhone,
  useAutoDir,
  useFormat,
  useInlineScroll,
  useLogicalPlacement,
  useLogicalStyles,
  useRovingFocus,
  useSmsCounter,
  useTextDiff,
  useTypeahead,
} from 'vue-rtl-kit'
import type {
  CompareOptions,
  Direction,
  CopyTextOptions,
  DiffSegment,
  DiffStats,
  DurationInput,
  DurationStyle,
  DurationUnit,
  FormatDurationOptions,
  FormatPhoneOptions,
  FormatShortcutOptions,
  ParsedShortcut,
  UseShortcutOptions,
  LogicalPlacement,
  NormalizePhoneOptions,
  ParseNumberOptions,
  PhoneInvalidReason,
  PhoneRegion,
  PhoneType,
  PhoneValidationResult,
  PhysicalPlacement,
  RovingChangeDetail,
  RovingFocusController,
  RovingFocusOptions,
  RovingOrientation,
  ScrollInlineEdges,
  ScrollInlineOptions,
  SmsEncoding,
  SmsForcingCharacter,
  SmsInfo,
  TruncateOptions,
  TypeaheadController,
  TypeaheadMatchDetail,
  TypeaheadOptions,
  UseInlineScrollOptions,
  UseInlineScrollReturn,
  UseSmsCounterOptions,
  UseSmsCounterReturn,
  UseTextDiffReturn,
  ValidatePhoneOptions,
} from 'vue-rtl-kit'

const preferred = ref<'rtl' | 'ltr' | 'auto'>('auto')
const draft = ref('مرحبًا')
const draftDir = useAutoDir(draft, () => 'rtl' as const)
const _draftDir: Direction = draftDir.value
// @ts-expect-error useAutoDir accepts only ltr or rtl as the fallback
useAutoDir(draft, 'auto')
const scroller = ref<HTMLElement | null>(null)
const shortcut: ParsedShortcut = parseShortcut('mod+k')
const _shortcutOptions: FormatShortcutOptions = { platform: 'mac', locale: 'ar', dir: 'rtl' }
const _useShortcutOptions: UseShortcutOptions = { target: scroller, enabled: () => true }
const _shortcutLabel: string = formatShortcut(shortcut, _shortcutOptions)
useShortcut(() => shortcut, (event) => {
  const _matches: boolean = matchShortcut(event, shortcut)
}, _useShortcutOptions)
// @ts-expect-error platform names are a literal union
formatShortcut(shortcut, { platform: 'unknown' })
const { arrow } = useLogicalStyles()
const _step: 'next' | 'previous' | 'first' | 'last' | 'up' | 'down' | null = logicalArrow('ArrowRight', 'rtl')
const _scrollOptions: ScrollInlineOptions = { behavior: 'smooth' }
const _inlineScrollOpts: UseInlineScrollOptions = { tolerance: 2 }
const _scrollState: UseInlineScrollReturn = useInlineScroll(scroller, _inlineScrollOpts)
const _scrollOffset: number = getScrollInline(scroller.value)
const _scrollMax: number = getScrollInlineMax(scroller.value)
const _scrollEdges: ScrollInlineEdges = scrollInlineEdges(scroller.value)
scrollToInline(scroller.value, 100, _scrollOptions)
scrollByInline(scroller.value, 50, _scrollOptions)
const _parseOptions: ParseNumberOptions = { locale: 'ar-EG', numberingSystem: 'arab' }
const _truncateOptions: TruncateOptions = { ellipsis: '…', unit: 'word', locale: 'ar', isolate: true }
const _truncated: string = truncateText('مُحَمَّدٌ عَبْدُ اللَّهِ', 5, _truncateOptions)
// @ts-expect-error truncateText reads text, not a number
truncateText(123, 5)
// @ts-expect-error unit is 'grapheme' | 'word'
truncateText('نص', 5, { unit: 'char' })
const _copyOptions: CopyTextOptions = { mode: 'strip', html: true }
const _copied: Promise<boolean> = copyText('رقم الطلب', _copyOptions)
const _stop: () => void = sanitizeOnCopy(document.body, 'isolate')
// @ts-expect-error only strip, keep and isolate are copy modes
copyText('رقم الطلب', { mode: 'auto' })
const _durationUnit: DurationUnit = 'hours'
const _durationStyle: DurationStyle = 'digital'
const _durationInput: DurationInput = { years: 1, months: 2, weeks: 3, days: 4, hours: 5, minutes: 6, seconds: 7, milliseconds: 8 }
const _durationOptions: FormatDurationOptions = {
  locale: 'ar-EG',
  style: 'short',
  numberingSystem: 'arab',
  largestUnit: _durationUnit,
  smallestUnit: 'seconds',
  maxUnits: 2,
}
const _duration: string = formatDuration(_durationInput, _durationOptions)
const _videoLength: string = formatDuration(3_723_000, { locale: 'ar', style: _durationStyle })
const _emptyDuration: string = formatDuration({})
// @ts-expect-error a duration is a number of milliseconds or an object of units, not a string
formatDuration('90')
// @ts-expect-error units are plural: hours, not hour
formatDuration({ hour: 1 })
// @ts-expect-error style is 'long' | 'short' | 'narrow' | 'digital'
formatDuration(1000, { style: 'medium' })
// @ts-expect-error largestUnit is a DurationUnit
formatDuration(1000, { largestUnit: 'hour' })
// @ts-expect-error maxUnits is a number
formatDuration(1000, { maxUnits: '2' })
const _phoneRegion: PhoneRegion = 'SA'
const _phoneType: PhoneType = 'mobile'
const _phoneReason: PhoneInvalidReason = 'prefix'
const _normOpts: NormalizePhoneOptions = { defaultRegion: _phoneRegion }
const _valOpts: ValidatePhoneOptions = { regions: ['SA', 'EG'], mobileOnly: true }
const _fmtOpts: FormatPhoneOptions = { locale: 'ar-EG', numberingSystem: 'arab', isolate: true }
const _e164: string = normalizePhone('٠٥٠ ١٢٣ ٤٥٦٧', _normOpts)
const _phoneRes: PhoneValidationResult = validatePhone(_e164, _valOpts)
const _phoneDisplay: string = formatPhone(_phoneRes.e164, _fmtOpts)
const _checkedType: PhoneType | undefined = _phoneRes.type ?? _phoneType
const _checkedReason: PhoneInvalidReason | undefined = _phoneRes.reason ?? _phoneReason
// @ts-expect-error defaultRegion must be one of the 8 supported regions
normalizePhone('0501234567', { defaultRegion: 'US' })
// @ts-expect-error regions must be an array of supported regions
validatePhone('+966501234567', { regions: ['US'] })
// @ts-expect-error isolate is boolean
formatPhone('+966501234567', { isolate: 'ltr' })
const _parsed: number = parseNumber('١٬٢٣٤٫٥', _parseOptions)
const _boundParsed: number = useFormat().value.parseNumber('1,234.5')
const _dateRange: string = formatDateRange('2024-03-03', new Date('2024-03-05'), { locale: 'ar-EG', dateStyle: 'long' })
const _numberRange: string = formatNumberRange(100, 250n, { locale: 'ar-EG', style: 'currency', currency: 'EGP' })
const _boundDateRange: string = useFormat().value.formatDateRange('2024-03-03', '2024-03-05', { dateStyle: 'long' })
const _boundNumberRange: string = useFormat().value.formatNumberRange(100, 250)
// @ts-expect-error formatDateRange needs two endpoints
formatDateRange('2024-03-03')
// @ts-expect-error formatNumberRange reads numbers or bigints, not strings
formatNumberRange('100', 250)
// @ts-expect-error bound formatDateRange also needs two endpoints
useFormat().value.formatDateRange('2024-03-03')
const _compareOptions: CompareOptions = { locale: ['ar', 'en'], caseFirst: 'upper', direction: 'desc' }
const _comparison: number = compareText('بَيْت ۲', 'بيت ١0', _compareOptions)
const _boundComparison: number = useFormat().value.compareText('بَيْت ۲', 'بيت ١0')
const readonlyLabels = [{ id: 1, label: 'بيت' }, { id: 2, label: 'تمر' }] as const
const _sorted: Array<(typeof readonlyLabels)[number]> = sortByLocale(readonlyLabels, {
  ..._compareOptions,
  key: item => item.label,
})
const _boundSorted: Array<(typeof readonlyLabels)[number]> = useFormat().value.sortByLocale(readonlyLabels, {
  key: item => item.label,
})
const logicalPlacement = ref<LogicalPlacement>('inline-start-end')
const _physical: PhysicalPlacement = resolvePlacement(logicalPlacement.value, 'rtl')
const _logical: LogicalPlacement = toLogicalPlacement(_physical, 'rtl')
const _placement = useLogicalPlacement(logicalPlacement, scroller)
const _value: PhysicalPlacement = _placement.value
// @ts-expect-error the composable accepts logical placements only
useLogicalPlacement('left-start')
// @ts-expect-error the resolved placement is readonly
_placement.value = 'right'
// @ts-expect-error parseNumber reads text, not a number
parseNumber(1234.5)
// @ts-expect-error compareText compares strings, not numbers
compareText(1, '2')
// @ts-expect-error a collation key must return a string
sortByLocale(readonlyLabels, { key: item => item.id })
// @ts-expect-error bound sorting also requires a string key
useFormat().value.sortByLocale(readonlyLabels, { key: () => undefined })
// @ts-expect-error offset is readonly on useInlineScroll
_scrollState.offset.value = 10
const _rovingOrientation: RovingOrientation = 'both'
const _rovingOptions: RovingFocusOptions = {
  selector: '[data-roving]',
  orientation: _rovingOrientation,
  loop: true,
  direction: 'rtl',
  skipDisabled: true,
  activateOnFocus: false,
}
const _rovingCtrl: RovingFocusController = createRovingFocus(scroller.value, _rovingOptions)
const _rovingFromRef: RovingFocusController = useRovingFocus(scroller, () => _rovingOptions)
const _rovingDetail: RovingChangeDetail = { index: 0, element: document.body }
_rovingCtrl.refresh()
_rovingFromRef.focus(_rovingDetail.index)
_rovingCtrl.destroy()
// @ts-expect-error orientation is 'horizontal' | 'vertical' | 'both'
createRovingFocus(scroller.value, { orientation: 'diagonal' })
// @ts-expect-error direction is 'ltr' | 'rtl'
useRovingFocus(scroller, { direction: 'auto' })
const _typeaheadOptions: TypeaheadOptions = {
  selector: '[data-typeahead]',
  label: element => element.textContent,
  timeout: 500,
  skipDisabled: true,
  wrap: true,
  onMatch: (detail: TypeaheadMatchDetail) => detail.index,
}
const _typeaheadCtrl: TypeaheadController = createTypeahead(scroller.value, _typeaheadOptions)
const _typeaheadFromRef: TypeaheadController = useTypeahead(scroller, () => _typeaheadOptions)
_typeaheadCtrl.refresh()
_typeaheadCtrl.reset()
_typeaheadCtrl.destroy()
_typeaheadFromRef.reset()
// @ts-expect-error timeout is a number
createTypeahead(scroller.value, { timeout: '500' })
// @ts-expect-error label must return text
createTypeahead(scroller.value, { label: element => element })
const _smsOptions: UseSmsCounterOptions = { maxSegments: ref(2), locale: () => 'ar-EG' }
const _counter: UseSmsCounterReturn = useSmsCounter(draft, _smsOptions)
const _sms: SmsInfo = smsInfo(suggestGsm7(draft.value))
const _encoding: SmsEncoding = _sms.encoding
const _forcing: SmsForcingCharacter[] = _sms.forcing
const _checkSmsSlot = (slot: Parameters<NonNullable<InstanceType<typeof SmsCounter>['$slots']['default']>>[0]) => {
  const _typedInfo: SmsInfo = slot.info
  // @ts-expect-error the default slot has no characterLimit property on its info
  return slot.info.characterLimit
}
// @ts-expect-error maxSegments is numeric
useSmsCounter(draft, { maxSegments: '2' })
// @ts-expect-error label is computed and readonly
_counter.label.value = 'an override'
const _diffSegments: DiffSegment[] = diffText('مرحبا بالعالم', 'مرحبا يا بالعالم', { ignoreTashkeel: true })
const _diffStats: DiffStats = diffStats(_diffSegments)
const _diffInserted: number = _diffStats.inserted
const _textDiff: UseTextDiffReturn = useTextDiff(draft, () => draft.value, { granularity: 'char' })
const _diffReadonly: DiffSegment[] = _textDiff.segments.value
// @ts-expect-error granularity is 'word' | 'char'
useTextDiff(draft, draft, { granularity: 'line' })
// @ts-expect-error diff stats are a read-only computed ref
_textDiff.stats.value = _diffStats
</script>

<template>
  <RtlProvider dir="ltr" locale="en" tag="section" :isolate="false" v-slot="{ dir, isRtl, setDirection, toggleDirection }">
    <button type="button" @click="toggleDirection" @keydown="arrow">{{ isRtl ? 'LTR' : 'RTL' }}</button>
    <button type="button" @click="setDirection('rtl')">{{ dir }}</button>
  </RtlProvider>
  <RtlProvider :tag="null">
    <BidiText text="آخر تحديث 12-05-2024" />
  </RtlProvider>
  <BidiText as="p" dir="auto" strategy="chars" :enabled="false" text="v1.2.3" />
  <BidiText strategy="element">الإصدار v1.2.3</BidiText>

  <input v-auto-dir>
  <textarea v-model.lazy="draft" v-auto-dir.align.lazy="'rtl'"></textarea>
  <SmsCounter :text="draft" :max-segments="2" locale="ar-EG" v-slot="{ info, overLimit, label }">
    <span :title="info.encoding">{{ label }}</span>
    <span v-if="overLimit">Over limit</span>
  </SmsCounter>
  <!-- @vue-expect-error SmsCounter requires text -->
  <SmsCounter />
  <ShortcutHint :shortcut="shortcut" locale="ar" platform="mac" dir="rtl" />
  <!-- @vue-expect-error ShortcutHint requires shortcut -->
  <ShortcutHint />
  <TabList :items="['الأول', 'الثاني']" dir="rtl" orientation="horizontal" label="أقسام">
    <template #tab="{ item, selected }">{{ item }} ({{ selected }})</template>
    <template #panel="{ item, index }">{{ index }}: {{ item }}</template>
  </TabList>
  <!-- @vue-expect-error TabList requires items -->
  <TabList />
  <TextDiff before="مرحبا بالعالم" after="مرحبا يا بالعالم" as="p" granularity="word" ignore-tashkeel />
  <TextDiff :before="draft" :after="draft" :normalize-digits="true" normalize-alef />
  <!-- @vue-expect-error TextDiff requires before and after -->
  <TextDiff after="مرحبا" />
  <!-- @vue-expect-error granularity is 'word' | 'char' -->
  <TextDiff before="نص" after="نص آخر" granularity="line" />
  <!-- @vue-expect-error v-auto-dir only accepts ltr or rtl as the fallback -->
  <input v-auto-dir="'auto'">
  <button v-copy.keep="'طلب ORD-42'" type="button">انسخ رقم الطلب</button>
  <span v-copy>رقم الطلب</span>
  <!-- @vue-expect-error v-copy expects a string when a value is supplied -->
  <button v-copy="42">انسخ الرقم</button>

  <div v-roving>
    <button role="tab" type="button">أول</button>
    <button role="tab" type="button">ثانٍ</button>
  </div>
  <div v-roving="{ orientation: 'vertical', loop: false, activateOnFocus: true }">
    <button role="menuitem" type="button">خيار</button>
  </div>
  <!-- @vue-expect-error v-roving orientation only accepts horizontal, vertical, or both -->
  <div v-roving="{ orientation: 'grid' }"></div>

  <input v-digits type="tel">
  <textarea v-digits="{ to: 'arabext', decimal: true }"></textarea>
  <!-- @vue-expect-error v-digits only supports latn, arab and arabext -->
  <input v-digits="{ to: 'deva' }">

  <p v-rtl>نص</p>
  <pre v-rtl:ltr><code>npm install vue-rtl-kit</code></pre>
  <span v-rtl.ltr.isolate>feature/rtl</span>
  <p v-rtl="'auto'">auto</p>
  <p v-rtl="false">ltr</p>
  <p v-rtl="preferred">{{ $rtl.dir.value }}</p>
  <p v-rtl="{ dir: preferred, isolate: true }">user@example.com</p>

  <!-- @vue-expect-error strategy is 'element' | 'chars' -->
  <BidiText text="v1.2.3" strategy="inline" />
  <!-- @vue-expect-error BidiText dir is 'rtl' | 'ltr' | 'auto' -->
  <BidiText text="v1.2.3" dir="sideways" />
  <!-- @vue-expect-error RtlProvider dir is 'rtl' | 'ltr' -->
  <RtlProvider dir="auto" />
  <!-- @vue-expect-error v-rtl takes a direction, a boolean or { dir, isolate } -->
  <p v-rtl="42">number</p>
</template>
