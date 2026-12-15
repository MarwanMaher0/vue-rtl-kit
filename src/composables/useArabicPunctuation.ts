import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, toValue } from 'vue'
import type { PunctuationIssue, PunctuationOptions } from '../punctuation'
import { applyPunctuationIssues, findPunctuationIssues } from '../punctuation'

export interface UseArabicPunctuationReturn {
  fixed: ComputedRef<string>
  issues: ComputedRef<PunctuationIssue[]>
  hasIssues: ComputedRef<boolean>
  /** Write the preview back to the source ref. */
  apply(): void
}

/** Preview punctuation edits without modifying the source until apply() is called. */
export function useArabicPunctuation(
  text: Ref<string | null | undefined>,
  options?: MaybeRefOrGetter<PunctuationOptions | undefined>,
): UseArabicPunctuationReturn {
  const issues = computed(() => findPunctuationIssues(text.value, toValue(options)))
  const fixed = computed(() => applyPunctuationIssues(text.value, issues.value))
  return {
    fixed,
    issues,
    hasIssues: computed(() => issues.value.length > 0),
    apply() { text.value = fixed.value },
  }
}
