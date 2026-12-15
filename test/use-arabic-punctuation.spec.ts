import { expect, it } from 'vitest'
import { ref } from 'vue'
import type { PunctuationOptions } from '../src'
import { findPunctuationIssues, useArabicPunctuation } from '../src'

it('previews a reactive source and options and writes only when asked', () => {
  const source = ref('قال "مرحبا,كيف حالك?"')
  const options = ref<PunctuationOptions>({ spacing: false })
  const { fixed, issues, hasIssues, apply } = useArabicPunctuation(source, options)
  expect(hasIssues.value).toBe(true)
  expect(fixed.value).toBe('قال "مرحبا،كيف حالك؟"')
  options.value = { quotes: 'curly' }
  expect(fixed.value).toBe('قال “مرحبا، كيف حالك؟”')
  expect(issues.value).toEqual(findPunctuationIssues(source.value, options.value))
  expect(source.value).toBe('قال "مرحبا,كيف حالك?"')
  apply()
  expect(source.value).toBe('قال “مرحبا، كيف حالك؟”')
  expect(hasIssues.value).toBe(false)
  expect(issues.value).toEqual([])
  source.value = 'غدا?'
  expect(fixed.value).toBe('غدا؟')
})

it('supports a null field and getter options', () => {
  const source = ref<string | null>(null)
  const ellipsis = ref(false)
  const api = useArabicPunctuation(source, () => ({ ellipsis: ellipsis.value }))
  expect(api.fixed.value).toBe('')
  api.apply()
  expect(source.value).toBe('')
  source.value = 'انتظر...'
  expect(api.hasIssues.value).toBe(false)
  ellipsis.value = true
  expect(api.fixed.value).toBe('انتظر…')
})
