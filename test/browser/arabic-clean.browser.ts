import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, vModelText, withDirectives } from 'vue'
import type { TextFixOptions } from '../../src'
import { vArabicClean } from '../../src'
import { attachHost, removeHosts } from './hosts'

function mountField(tag: 'input' | 'textarea', onInput = false) {
  const model = ref('')
  const assignments: string[] = []
  const events: Event[] = []
  const options = ref<TextFixOptions>()
  const wrapper = mount(defineComponent({
    setup: () => () => h('form', { onInput: (e: Event) => events.push(e) }, [
      withDirectives(h(tag, {
        dir: 'rtl',
        'onUpdate:modelValue': (next: string) => {
          assignments.push(next)
          model.value = next
        },
      }), [[vModelText, model.value], [vArabicClean, options.value, undefined, { input: onInput }]]),
    ]),
  }), { attachTo: attachHost(document.createElement('div')) })
  const field = wrapper.get(tag).element
  field.focus()
  expect(getComputedStyle(field).direction).toBe('rtl')
  return { field, model, assignments, events, options, wrapper }
}

describe('v-arabic-clean on RTL text controls', () => {
  afterEach(removeHosts)

  it('waits for blur and notifies v-model and bubbling listeners exactly once per changed value', async () => {
    const { field, model, assignments, events, wrapper } = mountField('input')
    try {
      const draft = '📚کــتاب\u00A0 جيد'
      const fixed = '📚كـتاب جيد'
      field.value = draft
      field.setSelectionRange(6, 6) // After ت: one excess kashida precedes the caret; the spaces follow it.
      field.dispatchEvent(new InputEvent('input', { bubbles: true }))
      expect(field.value).toBe(draft)
      expect(assignments).toEqual([draft])

      field.blur()
      await nextTick()
      expect(field.value).toBe(fixed)
      expect(model.value).toBe(fixed)
      expect([field.selectionStart, field.selectionEnd]).toEqual([5, 5])
      expect(assignments).toEqual([draft, fixed])
      expect(events).toHaveLength(2)

      field.focus()
      field.blur()
      expect(assignments).toEqual([draft, fixed])
      expect(events).toHaveLength(2)
    }
    finally { wrapper.unmount() }
  })

  it('reuses the input event, mapping a backward textarea selection through expanding and shrinking edits', async () => {
    const { field, model, assignments, events, options, wrapper } = mountField('textarea', true)
    try {
      options.value = { locale: 'fa' }
      await nextTick()
      field.value = '📚ﻻب \u00A0 ک\nمـن'
      // Left endpoint follows a ligature; right endpoint is inside the space run.
      field.setSelectionRange(3, 6, 'backward')
      const original = new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' })
      field.dispatchEvent(original)
      await nextTick()
      expect(field.value).toBe('📚لاب ک\nمـن')
      expect(model.value).toBe(field.value)
      expect(assignments).toEqual([field.value])
      expect(events).toHaveLength(1)
      expect(events[0]).toBe(original)
      expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([4, 6, 'backward'])
    }
    finally { wrapper.unmount() }
  })

  it('leaves IME drafts untouched and normalizes the input Vue sends at compositionend', async () => {
    const { field, assignments, wrapper } = mountField('input', true)
    try {
      const draft = 'ســلام'
      field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
      field.value = draft
      // Rely on the composition lifecycle even when a draft input lacks isComposing.
      field.dispatchEvent(new Event('input', { bubbles: true }))
      expect(field.value).toBe(draft)
      expect(assignments).toEqual([])
      field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: draft }))
      await nextTick()
      expect(field.value).toBe('سـلام')
      expect(assignments).toEqual(['سـلام'])

      // Conversely, respect a flagged input even without seeing compositionstart.
      field.value = draft
      field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }))
      expect(field.value).toBe(draft)
    }
    finally { wrapper.unmount() }
  })
})
