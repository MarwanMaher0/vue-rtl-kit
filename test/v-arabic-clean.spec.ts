import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { vArabicClean } from '../src'

const global = { directives: { 'arabic-clean': vArabicClean } }

describe('v-arabic-clean lifecycle', () => {
  it('supports a field with no selection API and leaves file inputs alone', async () => {
    const wrapper = mount({ template: '<div><input v-arabic-clean type="email"><input v-arabic-clean type="file"></div>' }, { global })
    const [email, file] = wrapper.findAll('input')
    email!.element.value = 'کریم@example.org'
    expect(email!.element.selectionStart).toBeNull()
    await email!.trigger('blur')
    expect(email!.element.value).toBe('كريم@example.org')
    await file!.trigger('blur')
    expect(file!.element.value).toBe('')
    wrapper.unmount()
  })

  it.each(['fa', 'ur'])('uses current options (from %s to ar), never cleans on mount, and releases listeners on unmount', async (locale) => {
    const draft = 'کــتاب\u00A0 خانۀ من'
    const wrapper = mount({
      props: ['locale'],
      data: () => ({ draft }),
      template: '<textarea v-arabic-clean="{ locale }">{{ draft }}</textarea>',
    }, { global, props: { locale } })
    const el = wrapper.get('textarea').element
    const values: string[] = []
    el.addEventListener('input', () => values.push(el.value))
    expect(el.value).toBe(draft)
    el.setSelectionRange(4, 7, 'backward')
    el.dispatchEvent(new Event('blur'))
    expect(values).toEqual(['کـتاب خانۀ من'])
    expect([el.selectionStart, el.selectionEnd, el.selectionDirection]).toEqual([3, 6, 'backward'])
    await wrapper.setProps({ locale: 'ar' })
    el.dispatchEvent(new Event('blur'))
    el.dispatchEvent(new Event('blur'))
    expect(values).toEqual(['کـتاب خانۀ من', 'كـتاب خانه من'])
    wrapper.unmount()
    el.value = 'ســلام'
    el.dispatchEvent(new Event('blur'))
    expect(values).toHaveLength(2)
    expect(el.value).toBe('ســلام')
  })

  it('defers .input cleanup during composition, including when change signals its end', async () => {
    const wrapper = mount({ template: '<input v-arabic-clean.input>' }, { global })
    const field = wrapper.get('input')
    const draft = 'ســلام'
    field.element.value = draft
    await field.trigger('compositionstart')
    await field.trigger('input')
    expect(field.element.value).toBe(draft)
    await field.trigger('compositionend')
    field.element.dispatchEvent(new InputEvent('input', { isComposing: true }))
    expect(field.element.value).toBe(draft)
    await field.trigger('compositionstart')
    await field.trigger('change')
    await field.trigger('input')
    expect(field.element.value).toBe('سـلام')
    wrapper.unmount()
  })
})
