import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import type {
  HarakatInspection,
  HarakatIssue,
  HarakatIssueCode,
  HarakatOrder,
  HarakatWordInfo,
  NormalizeHarakatOptions,
  StripHarakatOptions,
  UseHarakatOptions,
  UseHarakatReturn,
} from 'vue-rtl-kit'
import {
  hasHarakat,
  inspectHarakat,
  normalizeHarakat,
  stripHarakat,
  useHarakat,
} from 'vue-rtl-kit'

const stripOptions: StripHarakatOptions = { keep: ['\u0651'], quranic: true, tatweel: true, daggerAlef: false }
const order: HarakatOrder = 'shadda-first'
const normalizeOptions: NormalizeHarakatOptions = { order, dedupe: true, dropOrphans: true }

export const present: boolean = hasHarakat('مُحَمَّد')
export const bare: string = stripHarakat('مُحَمَّد', stripOptions)
export const canonical: string = normalizeHarakat('رَب\u0650\u0651', normalizeOptions)
export const report: HarakatInspection = inspectHarakat('الشَمسُ')
export const words: HarakatWordInfo[] = report.words
export const codes: HarakatIssueCode[] = report.issues.map(issue => issue.code)

const source = ref('مُحَمَّد')
const composableOptions: UseHarakatOptions = { ...stripOptions, ...normalizeOptions }
const api: UseHarakatReturn = useHarakat(source, ref(composableOptions))
export const stripped: ComputedRef<string> = api.stripped
export const normalized: ComputedRef<string> = api.normalized
export const coverage: ComputedRef<number> = api.coverage
export const issues: ComputedRef<HarakatIssue[]> = api.issues
export const fromGetter: UseHarakatReturn = useHarakat(() => source.value, () => composableOptions)
export const fromPlain: UseHarakatReturn = useHarakat('مُحَمَّد')

// @ts-expect-error Computed outputs are read-only.
api.stripped.value = 'محمد'
// @ts-expect-error Only 'shadda-first' and 'vowel-first' are valid orders.
normalizeHarakat('رَبِّ', { order: 'unicode' })
// @ts-expect-error keep must be a list of strings, not a boolean.
stripHarakat('مُحَمَّد', { keep: true })
// @ts-expect-error Unknown issue code is rejected.
const _badCode: HarakatIssueCode = 'unknown-mark'
export const unusedBadCode = _badCode
