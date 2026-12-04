import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useNumberInput } from '../../src'
import { attachHost, removeHosts } from './hosts'

const ARABIC_DEC = '\u066B'
const ARABIC_GROUP = '\u066C'

describe('useNumberInput in an RTL input in real Chromium', () => {
  afterEach(removeHosts)

  it('accepts Arabic-Indic, Persian, and ASCII input inside a dir="rtl" input, keeps LTR isolation, and preserves the caret', async () => {
    const amount = ref<number | null>(null)
    let state!: ReturnType<typeof useNumberInput>

    const wrapper = mount(defineComponent({
      setup() {
        state = useNumberInput(amount, {
          locale: 'ar-EG',
          numberingSystem: 'arab',
          maxFractionDigits: 2,
          min: 0,
          max: 50_000,
        })
        return () => h('form', { dir: 'rtl', lang: 'ar' }, [
          // Spread inputProps then keep dir="rtl" on the host element to prove
          // the number stays isolated as LTR even on a dir="rtl" input.
          h('input', {
            ref: state.inputRef,
            ...state.inputProps.value,
            dir: 'rtl',
          }),
          h('button', { type: 'button', class: 'outside' }, 'حفظ'),
        ])
      },
    }), { attachTo: attachHost(document.createElement('div')) })

    try {
      const input = wrapper.get('input').element as HTMLInputElement
      const outside = wrapper.get('button.outside').element as HTMLButtonElement

      expect(input.getAttribute('dir')).toBe('rtl')
      expect(getComputedStyle(input).direction).toBe('ltr')
      expect(getComputedStyle(input).unicodeBidi).toBe('isolate')

      await userEvent.click(input, { timeout: 5_000 })

      // Type mixed Arabic-Indic, Persian, and ASCII digits + Arabic decimal separator
      await userEvent.keyboard('١2۳4٫5')
      await nextTick()
      expect(input.value).toBe(`١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥`)
      expect(amount.value).toBe(1234.5)
      expect([input.selectionStart, input.selectionEnd]).toEqual([7, 7])

      // Insert a digit in the middle: '١٬٢|٣٤٫٥' -> type '٩' -> '١٢٬٩|٣٤٫٥'
      input.setSelectionRange(3, 3)
      await userEvent.keyboard('٩')
      await nextTick()
      expect(input.value).toBe(`١٢${ARABIC_GROUP}٩٣٤${ARABIC_DEC}٥`)
      expect(amount.value).toBe(12934.5)
      expect([input.selectionStart, input.selectionEnd]).toEqual([4, 4])

      // Delete that digit in the middle with Backspace -> '١٬٢|٣٤٫٥'
      await userEvent.keyboard('{Backspace}')
      await nextTick()
      expect(input.value).toBe(`١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥`)
      expect(amount.value).toBe(1234.5)
      expect([input.selectionStart, input.selectionEnd]).toEqual([3, 3])

      // Paste a currency string with Arabic-Indic digits and both Arabic separators
      input.select()
      const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
      Object.defineProperty(pasteEvent, 'clipboardData', {
        value: { getData: (type: string) => (type === 'text/plain' ? `٧٥${ARABIC_GROUP}٠٠٠${ARABIC_DEC}٥٠ ر.س` : '') },
      })
      input.dispatchEvent(pasteEvent)
      await nextTick()
      expect(input.value).toBe(`٧٥${ARABIC_GROUP}٠٠٠${ARABIC_DEC}٥٠`)
      expect(amount.value).toBe(75000.5)

      // Blur clamps to max (50,000)
      await userEvent.click(outside, { timeout: 5_000 })
      await nextTick()
      expect(amount.value).toBe(50000)
      expect(input.value).toBe(`٥٠${ARABIC_GROUP}٠٠٠`)
    }
    finally {
      wrapper.unmount()
    }
  })

  it('sets dir="ltr" and isolates negative numbers visually inside an RTL form', async () => {
    const amount = ref<number | null>(null)
    let state!: ReturnType<typeof useNumberInput>

    const wrapper = mount(defineComponent({
      setup() {
        state = useNumberInput(amount, { locale: 'ar-EG', numberingSystem: 'arab' })
        return () => h('div', { dir: 'rtl', lang: 'ar' }, [
          h('input', { ref: state.inputRef, ...state.inputProps.value }),
        ])
      },
    }), { attachTo: attachHost(document.createElement('div')) })

    try {
      const input = wrapper.get('input').element as HTMLInputElement
      expect(input.dir).toBe('ltr')
      expect(getComputedStyle(input).direction).toBe('ltr')
      expect(getComputedStyle(input).unicodeBidi).toBe('isolate')

      await userEvent.click(input, { timeout: 5_000 })
      await userEvent.keyboard('-١٢٣٤٫٥')
      await nextTick()
      expect(input.value).toBe(`-١${ARABIC_GROUP}٢٣٤${ARABIC_DEC}٥`)
      expect(amount.value).toBe(-1234.5)
      expect([input.selectionStart, input.selectionEnd]).toEqual([8, 8])
    }
    finally {
      wrapper.unmount()
    }
  })

  it('deletes past grouping separators when pressing Delete repeatedly on 1,234 in a dir="rtl" input until empty', async () => {
    const amount = ref<number | null>(1234)
    let state!: ReturnType<typeof useNumberInput>

    const wrapper = mount(defineComponent({
      setup() {
        state = useNumberInput(amount, { locale: 'en' })
        return () => h('div', { dir: 'rtl' }, [
          h('input', {
            ref: state.inputRef,
            ...state.inputProps.value,
            dir: 'rtl',
          }),
        ])
      },
    }), { attachTo: attachHost(document.createElement('div')) })

    try {
      const input = wrapper.get('input').element as HTMLInputElement
      expect(input.getAttribute('dir')).toBe('rtl')
      expect(input.value).toBe('1,234')

      await userEvent.click(input, { timeout: 5_000 })
      // Place caret right before the grouping comma ('1|,234')
      input.setSelectionRange(1, 1)

      // 1st Delete jumps past the restored comma ('1,|234')
      await userEvent.keyboard('{Delete}')
      await nextTick()
      expect(input.value).toBe('1,234')
      expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2])

      // Subsequent Deletes remove 2, 3, 4
      await userEvent.keyboard('{Delete}')
      await nextTick()
      expect(input.value).toBe('134')
      expect(amount.value).toBe(134)

      await userEvent.keyboard('{Delete}')
      await nextTick()
      expect(input.value).toBe('14')
      expect(amount.value).toBe(14)

      await userEvent.keyboard('{Delete}')
      await nextTick()
      expect(input.value).toBe('1')
      expect(amount.value).toBe(1)

      // Move to start and Delete the remaining digit so the field is empty
      input.setSelectionRange(0, 0)
      await userEvent.keyboard('{Delete}')
      await nextTick()
      expect(input.value).toBe('')
      expect(amount.value).toBeNull()
    }
    finally {
      wrapper.unmount()
    }
  })
})
