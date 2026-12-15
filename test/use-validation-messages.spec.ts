import { expect, it } from 'vitest'
import { computed, ref } from 'vue'
import { useValidationMessages, validationMessage } from '../src'

it('works outside setup with English defaults', () => {
  const { t, errorMap, generateMessage } = useValidationMessages()
  expect(t('required')).toBe(validationMessage('required'))
  expect(errorMap({ code: 'invalid_type', received: 'undefined' }, { defaultError: '' }).message).toBe('Required')
  expect(generateMessage({ field: 'id', rule: { name: 'min', params: [1] } })).toBe(t('minLength', { min: 1 }, 'id'))
})

it('keeps destructured callbacks live when locale or labels change', () => {
  const locale = ref('en')
  const labels = ref({ name: 'Name' })
  const { t, errorMap, generateMessage } = useValidationMessages({ locale, labels: () => labels.value })
  const message = computed(() => t('maxLength', { max: 3 }, 'name'))
  const check = () => {
    const expected = validationMessage('maxLength', { max: 3 }, { field: labels.value.name, locale: locale.value })
    expect(message.value).toBe(expected)
    expect(errorMap({ code: 'too_big', type: 'string', maximum: 3, path: ['name'] }, { defaultError: '' })).toEqual({ message: expected })
    expect(generateMessage({ field: 'name', rule: { name: 'max', params: ['3'] } })).toBe(expected)
  }
  check()
  locale.value = 'ar-MA'
  check()
  labels.value = { name: 'الاسم' }
  check()
})
