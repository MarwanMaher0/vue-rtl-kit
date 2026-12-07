import { expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { TextDiffOptions } from '../src/textdiff'
import { useTextDiff } from '../src/composables/useTextDiff'

it('follows both texts and recomputes segments and stats', () => {
  const before = ref('مرحبا بالعالم')
  const after = ref('مرحبا يا بالعالم')
  const { segments, stats } = useTextDiff(before, after)
  expect(segments.value).toEqual([
    { type: 'equal', text: 'مرحبا ' },
    { type: 'insert', text: 'يا ' },
    { type: 'equal', text: 'بالعالم' },
  ])
  expect(stats.value).toEqual({ inserted: 1, deleted: 0, unchanged: 2 })

  after.value = 'مرحبا بالعالم'
  expect(segments.value).toEqual([{ type: 'equal', text: 'مرحبا بالعالم' }])
  expect(stats.value).toEqual({ inserted: 0, deleted: 0, unchanged: 2 })

  before.value = 'مرحبا بالعالم القديم'
  expect(segments.value).toEqual([
    { type: 'equal', text: 'مرحبا بالعالم' },
    { type: 'delete', text: ' القديم' },
  ])
  expect(stats.value).toEqual({ inserted: 0, deleted: 1, unchanged: 2 })
})

it('accepts plain values and getters for both texts', () => {
  const after = ref('تم إضافة بند')
  const { segments } = useTextDiff('تم حذف بند', () => after.value)
  expect(segments.value).toEqual([
    { type: 'equal', text: 'تم ' },
    { type: 'delete', text: 'حذف' },
    { type: 'insert', text: 'إضافة' },
    { type: 'equal', text: ' بند' },
  ])
  after.value = 'تم حذف بند'
  expect(segments.value).toEqual([{ type: 'equal', text: 'تم حذف بند' }])

  const plain = useTextDiff('نص', 'نص آخر')
  expect(plain.stats.value).toEqual({ inserted: 1, deleted: 0, unchanged: 1 })
})

it('follows reactive options, including a return to defaults', () => {
  const options = ref<TextDiffOptions | undefined>({ ignoreTashkeel: true })
  const { segments, stats } = useTextDiff('محمد', 'مُحَمَّد', options)
  expect(segments.value).toEqual([{ type: 'equal', text: 'مُحَمَّد' }])
  expect(stats.value).toEqual({ inserted: 0, deleted: 0, unchanged: 1 })

  options.value = undefined
  expect(segments.value).toEqual([
    { type: 'delete', text: 'محمد' },
    { type: 'insert', text: 'مُحَمَّد' },
  ])
  expect(stats.value).toEqual({ inserted: 1, deleted: 1, unchanged: 0 })
})

it('shares one diff across outputs and reads a reactive options getter lazily', () => {
  const ignoreTashkeel = ref(true)
  const options = vi.fn(() => ({ ignoreTashkeel: ignoreTashkeel.value }))
  const { segments, stats } = useTextDiff('محمد', 'مُحَمَّد', options)
  expect(options).not.toHaveBeenCalled()
  expect(segments.value).toEqual([{ type: 'equal', text: 'مُحَمَّد' }])
  expect(stats.value.unchanged).toBe(1)
  expect(options).toHaveBeenCalledTimes(1)

  ignoreTashkeel.value = false
  expect(segments.value).toHaveLength(2)
  expect(stats.value).toEqual({ inserted: 1, deleted: 1, unchanged: 0 })
  expect(options).toHaveBeenCalledTimes(2)
})

it('works outside setup() without injection warnings', () => {
  const { segments } = useTextDiff('قبل', 'بعد')
  expect(segments.value).toEqual([
    { type: 'delete', text: 'قبل' },
    { type: 'insert', text: 'بعد' },
  ])
})