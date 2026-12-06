import { expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useArabicTextFix } from '../src/composables/useArabicTextFix'
import type { TextFixOptions } from '../src/textfix'

it('previews edits without mutating the text and applies the latest preview', () => {
  const text = ref('كــتاب')
  const { issues, fixed, hasIssues, apply } = useArabicTextFix(text)
  expect(issues.value).toHaveLength(1)
  expect(hasIssues.value).toBe(true)
  expect(fixed.value).toBe('كـتاب')
  expect(text.value).toBe('كــتاب')

  text.value = 'ـسـلامـ ـعليـ'
  apply()
  expect(text.value).toBe('سـلام علي')
  expect(issues.value).toEqual([])
  expect(hasIssues.value).toBe(false)
  expect(fixed.value).toBe('سـلام علي')
  apply()
  expect(text.value).toBe('سـلام علي')
})

it('fixes a lone lookalike at either word edge but preserves Python glued to Arabic', () => {
  const text = ref('lسم عليo عربيPythonعربي')
  const clean = 'اسم عليه عربيPythonعربي'
  const { issues, fixed, apply } = useArabicTextFix(text)
  expect(issues.value.map(({ code, found }) => [code, found])).toEqual([
    ['lookalike', 'l'], ['lookalike', 'o'],
  ])
  expect(fixed.value).toBe(clean)
  apply()
  expect(text.value).toBe(clean)
  expect(issues.value).toEqual([])
})

it('follows options in a ref, including a return to defaults', () => {
  const text = ref('ســلام')
  const options = ref<TextFixOptions | undefined>({ tatweel: false })
  const { issues, hasIssues, fixed, apply } = useArabicTextFix(text, options)
  expect(issues.value).toEqual([])
  expect(hasIssues.value).toBe(false)
  expect(fixed.value).toBe('ســلام')
  apply()
  expect(text.value).toBe('ســلام')

  options.value = undefined
  expect(issues.value).toHaveLength(1)
  expect(hasIssues.value).toBe(true)
  expect(fixed.value).toBe('سـلام')
  expect(text.value).toBe('ســلام')
})

it('shares one analysis across outputs and follows a reactive options getter', () => {
  const text = ref('ـسـلام')
  const tatweel = ref(true)
  const options = vi.fn(() => ({ tatweel: tatweel.value }))
  const { issues, hasIssues, fixed, apply } = useArabicTextFix(text, options)
  expect(options).not.toHaveBeenCalled()
  expect(issues.value).toHaveLength(1)
  expect(hasIssues.value).toBe(true)
  expect(fixed.value).toBe('سـلام')
  expect(options).toHaveBeenCalledTimes(1)

  tatweel.value = false
  apply()
  expect(text.value).toBe('ـسـلام')
  expect(issues.value).toEqual([])
  expect(hasIssues.value).toBe(false)
  expect(options).toHaveBeenCalledTimes(2)
})
