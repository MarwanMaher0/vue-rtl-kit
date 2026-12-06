import type { ComputedRef } from 'vue'
import { ref } from 'vue'
import type { TextFixOptions, TextIssue, TextIssueCode, UseArabicTextFixReturn } from 'vue-rtl-kit'
import { findTextIssues, fixArabicText, useArabicTextFix } from 'vue-rtl-kit'

export const codes: TextIssueCode[] = findTextIssues('کتاب').map(issue => issue.code)
export const cleaned: string = fixArabicText('کتاب', { locale: 'fa', spaces: false })

const text = ref('كـتاب')
const options = ref<TextFixOptions | undefined>(undefined)
const api: UseArabicTextFixReturn = useArabicTextFix(text, options)
export const issues: ComputedRef<TextIssue[]> = api.issues
export const preview: ComputedRef<string> = api.fixed
export const dirty: ComputedRef<boolean> = api.hasIssues
export const applied: void = api.apply()
export const fromGetter = useArabicTextFix(text, () => options.value)

// @ts-expect-error A plain string cannot receive the result of apply().
useArabicTextFix('كـتاب')
// @ts-expect-error A getter cannot receive the result of apply().
useArabicTextFix(() => text.value)
// @ts-expect-error The preview is read-only; use apply() to write to the text ref.
api.fixed.value = 'كتاب'
