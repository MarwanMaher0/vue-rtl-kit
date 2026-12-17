import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { RtlProvider, useTimeInput } from '../src'
import type { TimeInputKeyEvent, UseTimeInputOptions, UseTimeInputReturn } from '../src'

function inScope<T>(run: () => T): { value: T, stop: () => void } {
  const scope = effectScope()
  const value = scope.run(run)!
  return { value, stop: () => scope.stop() }
}

function key(name: string, extra: Omit<Partial<TimeInputKeyEvent>, 'preventDefault'> = {}) {
  return { key: name, preventDefault: vi.fn(), ...extra }
}

function setup(initial: string, options?: UseTimeInputOptions) {
  const text = ref(initial)
  const { value: input, stop } = inScope(() => useTimeInput(text, options))
  return { text, input, stop }
}

describe('useTimeInput', () => {
  it('parses the text reactively and reports validity, errors and aria-invalid', () => {
    const { text, input, stop } = setup('٣:٣٠ م')
    try {
      expect(input.value.value).toEqual({ hour: 15, minute: 30, second: 0, text24: '15:30' })
      expect(input.isValid.value).toBe(true)
      expect(input.error.value).toBeNull()
      expect(input.inputAttrs.value).toEqual({ 'dir': 'auto', 'aria-invalid': 'false' })

      text.value = '10:60'
      expect(input.value.value).toBeNull()
      expect(input.isValid.value).toBe(false)
      expect(input.error.value).toBe('range')
      expect(input.inputAttrs.value['aria-invalid']).toBe('true')

      text.value = ':'
      expect(input.error.value).toBe('syntax')

      // An empty field is not a time, but it is not marked invalid either.
      text.value = ''
      expect(input.error.value).toBe('empty')
      expect(input.isValid.value).toBe(false)
      expect(input.inputAttrs.value['aria-invalid']).toBe('false')
    }
    finally {
      stop()
    }
  })

  it('rewrites a valid time on blur in the locale format without isolates and commits it', () => {
    const onCommit = vi.fn()
    const locale = ref('ar')
    const { text, input, stop } = setup('\u0663\u0663\u0660', { locale, onCommit })
    try {
      input.onBlur()
      expect(text.value).toBe('٣:٣٠ ص')
      expect(onCommit).toHaveBeenLastCalledWith({ hour: 3, minute: 30, second: 0, text24: '03:30' })

      text.value = '15.45'
      input.onBlur()
      expect(text.value).toBe('٣:٤٥ م')
      expect(onCommit).toHaveBeenLastCalledWith({ hour: 15, minute: 45, second: 0, text24: '15:45' })

      locale.value = 'ar-MA'
      input.onBlur()
      expect(text.value).toBe('١٥:٤٥')

      locale.value = 'en'
      input.onBlur()
      expect(text.value.replace(/\s/u, ' ')).toBe('3:45 PM')
      expect(text.value).not.toMatch(/[\u2066-\u2069]/u)
      expect(input.announcement.value).toBe('')
    }
    finally {
      stop()
    }
  })

  it('leaves invalid text alone on blur and announces the problem in the locale language', () => {
    const onCommit = vi.fn()
    const { text, input, stop } = setup('13 PM', { onCommit })
    try {
      input.onBlur()
      expect(text.value).toBe('13 PM')
      expect(onCommit).not.toHaveBeenCalled()
      expect(input.announcement.value).toBe('This time does not exist')

      text.value = 'abc'
      input.onBlur()
      expect(input.announcement.value).toBe('Enter a time, such as 3:30 PM')

      text.value = '5:30'
      input.onBlur()
      expect(input.announcement.value).toBe('')
    }
    finally {
      stop()
    }

    const arabic = setup('٣', { locale: 'ar-EG', hour12: true })
    try {
      arabic.input.onBlur()
      expect(arabic.input.error.value).toBe('ambiguous')
      expect(arabic.input.announcement.value).toBe('أضف ص أو م')
      arabic.text.value = '١٠:٦٠'
      arabic.input.onBlur()
      expect(arabic.input.announcement.value).toBe('هذا الوقت غير موجود')
      arabic.text.value = 'xyz'
      arabic.input.onBlur()
      expect(arabic.input.announcement.value).toBe('أدخل وقتًا مثل ٣:٣٠ م')
    }
    finally {
      arabic.stop()
    }
  })

  it('commits null when the field is left empty', () => {
    const onCommit = vi.fn()
    const { text, input, stop } = setup('  ', { onCommit })
    try {
      input.onBlur()
      expect(onCommit).toHaveBeenCalledWith(null)
      expect(text.value).toBe('  ')
    }
    finally {
      stop()
    }
  })

  it('steps minutes with ArrowUp/ArrowDown on the step grid and hours with PageUp/PageDown', () => {
    const onCommit = vi.fn()
    const step = ref(15)
    const { text, input, stop } = setup('10:07', { locale: 'ar-MA', step, onCommit })
    try {
      const up = key('ArrowUp')
      input.onKeydown(up)
      expect(up.preventDefault).toHaveBeenCalled()
      expect(text.value).toBe('١٠:١٥')
      expect(input.announcement.value).toBe('١٠:١٥')
      expect(onCommit).toHaveBeenLastCalledWith({ hour: 10, minute: 15, second: 0, text24: '10:15' })

      input.onKeydown(key('ArrowDown'))
      input.onKeydown(key('ArrowDown'))
      expect(text.value).toBe('٩:٤٥')

      input.onKeydown(key('PageUp'))
      expect(text.value).toBe('١٠:٤٥')
      input.onKeydown(key('PageDown'))
      input.onKeydown(key('PageDown'))
      expect(text.value).toBe('٨:٤٥')

      step.value = 1
      text.value = '23:59'
      input.onKeydown(key('ArrowUp'))
      expect(text.value).toBe('٠:٠٠')
      input.onKeydown(key('ArrowDown'))
      expect(text.value).toBe('٢٣:٥٩')
      text.value = '23:10'
      input.onKeydown(key('PageUp'))
      expect(text.value).toBe('٠:١٠')
    }
    finally {
      stop()
    }
  })

  it('ignores other keys, modifiers, IME composition, handled events and invalid text', () => {
    const onCommit = vi.fn()
    const { text, input, stop } = setup('10:00', { onCommit })
    try {
      for (const event of [
        key('ArrowLeft'), key('Enter'), key('a'),
        key('ArrowUp', { shiftKey: true }), key('ArrowUp', { altKey: true }), key('ArrowUp', { ctrlKey: true }),
        key('ArrowUp', { metaKey: true }), key('ArrowUp', { isComposing: true }), key('ArrowUp', { keyCode: 229 }),
        key('ArrowUp', { defaultPrevented: true }),
      ]) {
        input.onKeydown(event)
        expect({ key: event.key, prevented: event.preventDefault.mock.calls.length }).toEqual({ key: event.key, prevented: 0 })
      }
      expect(text.value).toBe('10:00')

      text.value = '10:60'
      const up = key('ArrowUp')
      input.onKeydown(up)
      expect(up.preventDefault).not.toHaveBeenCalled()
      expect(text.value).toBe('10:60')
      expect(onCommit).not.toHaveBeenCalled()
    }
    finally {
      stop()
    }
  })

  it('takes the locale from the nearest RtlProvider, like usePagination', async () => {
    let state!: UseTimeInputReturn
    const text = ref('1530')
    const Field = defineComponent({
      setup() {
        state = useTimeInput(text)
        return () => h('input', { ...state.inputAttrs.value, value: text.value, onBlur: state.onBlur })
      },
    })
    const locale = ref('ar')
    const wrapper = mount(defineComponent({
      setup: () => () => h(RtlProvider, { locale: locale.value }, () => h(Field)),
    }))
    try {
      await wrapper.get('input').trigger('blur')
      expect(text.value).toBe('٣:٣٠ م')
      locale.value = 'ar-MA'
      await nextTick()
      await wrapper.get('input').trigger('blur')
      expect(text.value).toBe('١٥:٣٠')
      expect(wrapper.get('input').attributes('dir')).toBe('auto')
      expect(wrapper.get('input').attributes('aria-invalid')).toBe('false')
    }
    finally {
      wrapper.unmount()
    }

    // Outside any scope the locale is English.
    const standalone = setup('1530')
    try {
      standalone.input.onBlur()
      expect(standalone.text.value.replace(/\s/u, ' ')).toBe('3:30 PM')
    }
    finally {
      standalone.stop()
    }
  })

  it('reads and writes 12-hour text with hour12 and defaultMeridiem', () => {
    const { text, input, stop } = setup('3:30', { locale: 'ar-MA', hour12: true, defaultMeridiem: 'pm' })
    try {
      expect(input.value.value?.hour).toBe(15)
      input.onBlur()
      expect(text.value).toBe('٣:٣٠ م')
      input.onKeydown(key('PageUp'))
      expect(text.value).toBe('٤:٣٠ م')
    }
    finally {
      stop()
    }

    const forced = setup('3:30 pm', { locale: 'en', hour12: false })
    try {
      forced.input.onBlur()
      expect(forced.text.value).toBe('15:30')
    }
    finally {
      forced.stop()
    }
  })

  it('keeps seconds with allowSeconds and accepts 24:00 with allowEndOfDay', () => {
    const onCommit = vi.fn()
    const { text, input, stop } = setup('15:30:45', { locale: 'en-GB', allowSeconds: true, onCommit })
    try {
      input.onBlur()
      expect(text.value).toBe('15:30:45')
      expect(onCommit).toHaveBeenLastCalledWith({ hour: 15, minute: 30, second: 45, text24: '15:30:45' })
      input.onKeydown(key('ArrowUp'))
      expect(text.value).toBe('15:31:00')
    }
    finally {
      stop()
    }

    const end = setup('٢٤:٠٠', { locale: 'ar', allowEndOfDay: true })
    try {
      expect(end.input.value.value).toEqual({ hour: 24, minute: 0, second: 0, text24: '24:00' })
      end.input.onBlur()
      expect(end.text.value).toBe('٢٤:٠٠')
      end.input.onKeydown(key('ArrowUp'))
      expect(end.text.value).toBe('١٢:٠١ ص')
    }
    finally {
      end.stop()
    }
  })

  it('falls back to English text when the locale format does not read back', () => {
    const onCommit = vi.fn()
    // Korean writes the day period before the hour: 오후 3:30.
    const { text, input, stop } = setup('15:30', { locale: 'ko', onCommit })
    try {
      input.onBlur()
      expect(text.value.replace(/\s/u, ' ')).toBe('3:30 PM')
      expect(onCommit).toHaveBeenLastCalledWith({ hour: 15, minute: 30, second: 0, text24: '15:30' })
    }
    finally {
      stop()
    }
  })

  it('accepts null and undefined text models', () => {
    const text = ref<string | null | undefined>(null)
    const { value: input, stop } = inScope(() => useTimeInput(text))
    try {
      expect(input.error.value).toBe('empty')
      text.value = undefined
      expect(input.error.value).toBe('empty')
      text.value = '7'
      input.onBlur()
      expect(text.value.replace(/\s/u, ' ')).toBe('7:00 AM')
    }
    finally {
      stop()
    }
  })
})
