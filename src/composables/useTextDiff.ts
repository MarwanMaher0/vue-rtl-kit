import type { ComputedRef, MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type { DiffSegment, DiffStats, TextDiffOptions } from '../textdiff'
import { diffStats, diffText } from '../textdiff'

export interface UseTextDiffReturn {
  /** Ordered `equal` / `insert` / `delete` segments for the current texts and options. */
  segments: ComputedRef<DiffSegment[]>
  /** Inserted, deleted and unchanged word counts for those segments. */
  stats: ComputedRef<DiffStats>
}

/**
 * Follow two texts with a reactive, readable diff. Both texts and the options
 * accept a value, ref or getter; the diff recomputes only when one of them
 * changes. Holds only computed refs, touches no DOM, and is SSR-safe.
 */
export function useTextDiff(
  before: MaybeRefOrGetter<string>,
  after: MaybeRefOrGetter<string>,
  options?: MaybeRefOrGetter<TextDiffOptions | undefined>,
): UseTextDiffReturn {
  const segments = computed(() => diffText(toValue(before), toValue(after), toValue(options)))
  const stats = computed(() => diffStats(segments.value))
  return { segments, stats }
}