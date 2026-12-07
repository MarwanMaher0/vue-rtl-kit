import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import type {
  DiffSegment,
  DiffSegmentType,
  DiffStats,
  TextDiffGranularity,
  TextDiffOptions,
  UseTextDiffReturn,
} from 'vue-rtl-kit'
import { diffStats, diffText, useTextDiff } from 'vue-rtl-kit'

export const granularity: TextDiffGranularity = 'word'
export const segments: DiffSegment[] = diffText('قبل', 'بعد', {
  granularity: 'char',
  ignoreTashkeel: true,
  ignoreTatweel: true,
  normalizeDigits: true,
  normalizeAlef: true,
})
export const types: DiffSegmentType[] = segments.map(segment => segment.type)
export const stats: DiffStats = diffStats(segments)
export const inserted: number = stats.inserted
export const deleted: number = stats.deleted
export const unchanged: number = stats.unchanged
export const nullable: DiffSegment[] = diffText(null, undefined)

const before = ref('مرحبا بالعالم')
const after = ref('مرحبا يا بالعالم')
const options = ref<TextDiffOptions | undefined>(undefined)
const api: UseTextDiffReturn = useTextDiff(before, after, options)
export const reactiveSegments: ComputedRef<DiffSegment[]> = api.segments
export const reactiveStats: ComputedRef<DiffStats> = api.stats
export const fromGetters = useTextDiff(() => before.value, () => after.value, () => options.value)
export const fromValues = useTextDiff('قبل', 'بعد')

// @ts-expect-error granularity is 'word' | 'char'.
diffText('قبل', 'بعد', { granularity: 'line' })
// @ts-expect-error ignoreTashkeel is a boolean.
diffText('قبل', 'بعد', { ignoreTashkeel: 'yes' })
// @ts-expect-error diffText reads texts, not numbers.
diffText(1, 2)
// @ts-expect-error segments are a read-only computed ref.
api.segments.value = []
// @ts-expect-error stats are a read-only computed ref.
api.stats.value = { inserted: 0, deleted: 0, unchanged: 0 }