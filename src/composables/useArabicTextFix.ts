import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, toValue } from 'vue'
import type { TextFixOptions, TextIssue } from '../textfix'
import { applyTextIssues, findTextIssues } from '../textfix'

export interface UseArabicTextFixReturn {
  /** Issues found in the current source text. */
  issues: ComputedRef<TextIssue[]>
  /** Preview of the text with those issues fixed. */
  fixed: ComputedRef<string>
  hasIssues: ComputedRef<boolean>
  /** Write the current preview back to the source ref. */
  apply(): void
}

/** Preview Arabic text fixes reactively without changing the source until `apply()` is called. */
export function useArabicTextFix(
  text: Ref<string>,
  options?: MaybeRefOrGetter<TextFixOptions | undefined>,
): UseArabicTextFixReturn {
  const issues = computed(() => findTextIssues(text.value, toValue(options)))
  const fixed = computed(() => applyTextIssues(text.value, issues.value))
  return {
    issues,
    fixed,
    hasIssues: computed(() => issues.value.length > 0),
    apply() { text.value = fixed.value },
  }
}
