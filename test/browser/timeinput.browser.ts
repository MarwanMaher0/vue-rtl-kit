import type {} from '@vitest/browser/providers/playwright'
import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { useTimeInput } from '../../src'
import type { ParsedTime } from '../../src'
import { attachHost, removeHosts } from './hosts'

describe('useTimeInput in a dir="rtl" input in real Chromium', () => {
  afterEach(removeHosts)

  it('reads typed Arabic-Indic digits, normalizes on blur and steps with ArrowUp and PageUp', async () => {
    const text = ref('')
    const commits: (ParsedTime | null)[] = []
    const wrapper = mount(defineComponent({
      setup() {
        const { inputAttrs, onBlur, onKeydown, announcement, value } = useTimeInput(text, {
          locale: 'ar',
          step: 15,
          onCommit: committed => commits.push(committed),
        })
        return () => h('form', { dir: 'rtl', lang: 'ar' }, [
          h('label', { for: 'time' }, 'وقت الموعد'),
          h('input', {
            ...inputAttrs.value,
            'id': 'time',
            'dir': 'rtl',
            'value': text.value,
            'data-text24': value.value?.text24 ?? '',
            'onInput': (event: Event) => { text.value = (event.target as HTMLInputElement).value },
            onBlur,
            onKeydown,
          }),
          h('output', { 'aria-live': 'polite' }, announcement.value),
          h('button', { type: 'button' }, 'حفظ'),
        ])
      },
    }), { attachTo: attachHost(document.createElement('div')) })

    try {
      const input = wrapper.get('input').element as HTMLInputElement
      const live = wrapper.get('output').element
      expect(getComputedStyle(input).direction).toBe('rtl')

      input.focus()
      await userEvent.keyboard('\u0663\u0663\u0660')
      await nextTick()
      expect(input.value).toBe('٣٣٠')
      expect(input.dataset.text24).toBe('03:30')
      expect(input.getAttribute('aria-invalid')).toBe('false')

      // Blur by moving focus to the button: the text is rewritten the way Arabic shows times.
      await userEvent.tab()
      await nextTick()
      expect(document.activeElement).toBe(wrapper.get('button').element)
      expect(input.value).toBe('٣:٣٠ ص')
      expect(input.value).not.toMatch(/[\u2066-\u2069]/u)
      expect(commits).toEqual([{ hour: 3, minute: 30, second: 0, text24: '03:30' }])

      // ArrowUp moves one 15-minute step and keeps the Arabic format; the caret does not move.
      input.focus()
      input.setSelectionRange(0, 0)
      await userEvent.keyboard('{ArrowUp}')
      await nextTick()
      expect(input.value).toBe('٣:٤٥ ص')
      expect(input.dataset.text24).toBe('03:45')
      expect(live.textContent).toBe('٣:٤٥ ص')

      await userEvent.keyboard('{PageUp}')
      await nextTick()
      expect(input.value).toBe('٤:٤٥ ص')
      await userEvent.keyboard('{ArrowDown}{ArrowDown}')
      await nextTick()
      expect(input.value).toBe('٤:١٥ ص')
      expect(commits.at(-1)).toEqual({ hour: 4, minute: 15, second: 0, text24: '04:15' })

      // A time that does not exist is flagged and announced, and the text is kept.
      await userEvent.clear(input)
      await userEvent.keyboard('١٠:٦٠')
      await nextTick()
      expect(input.getAttribute('aria-invalid')).toBe('true')
      await userEvent.tab()
      await nextTick()
      expect(input.value).toBe('١٠:٦٠')
      expect(live.textContent).toBe('هذا الوقت غير موجود')
    }
    finally {
      wrapper.unmount()
    }
  })
})
