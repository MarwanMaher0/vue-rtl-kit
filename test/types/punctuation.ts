import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import type {
  PunctuationIssue, PunctuationIssueCode, PunctuationOptions, UseArabicPunctuationReturn,
} from 'vue-rtl-kit'
import { findPunctuationIssues, localizePunctuation, useArabicPunctuation } from 'vue-rtl-kit'

const options: PunctuationOptions = { to: 'arabic', quotes: 'guillemets', spacing: false, ellipsis: true }
export const localized: string = localizePunctuation(null, options)
export const edits: PunctuationIssue[] = findPunctuationIssues('نعم،', { to: 'latin', quotes: 'straight' })
export const codes: PunctuationIssueCode[] = edits.map(edit => edit.code)
const source = ref('مرحبا?')
const api: UseArabicPunctuationReturn = useArabicPunctuation(source, ref(options))
export const preview: ComputedRef<string> = api.fixed
export const issues: ComputedRef<PunctuationIssue[]> = api.issues
export const dirty: ComputedRef<boolean> = api.hasIssues
export const applied: void = api.apply()
export const fromGetter = useArabicPunctuation(source, () => options)

// @ts-expect-error Only a writable ref can receive the result.
useArabicPunctuation('نعم')
// @ts-expect-error The computed preview is read-only.
api.fixed.value = ''
// @ts-expect-error Only Arabic and Latin punctuation are supported.
localizePunctuation('نعم', { to: 'ar' })
// @ts-expect-error Single quotes are not a supported quote style.
findPunctuationIssues('نعم', { quotes: 'single' })
