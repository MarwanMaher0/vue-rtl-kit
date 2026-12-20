import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { ToggleSwitch } from '../../src'
import type { Direction } from '../../src'
import { attachHost, removeHosts } from './hosts'

const THUMB = 20

afterEach(removeHosts)

describe('ToggleSwitch in real Chromium', () => {
  it('puts a checked thumb at the left edge in dir=rtl and at the right edge in dir=ltr', async () => {
    const checked = ref(true)
    const dir = ref<Direction>('rtl')
    const wrapper = mount(defineComponent({
      setup() {
        return () => h(ToggleSwitch, {
          'modelValue': checked.value,
          'dir': dir.value,
          'travel': 24,
          'label': 'Dark mode',
          'onUpdate:modelValue': (value: boolean) => { checked.value = value },
        })
      },
    }), { attachTo: attachHost(document.createElement('div')) })
    try {
      await nextTick()
      const root = wrapper.get<HTMLElement>('.rtl-switch').element
      const thumb = wrapper.get<HTMLElement>('.rtl-switch-thumb').element
      const rootBox = root.getBoundingClientRect()
      const thumbBox = thumb.getBoundingClientRect()
      expect(rootBox.width).toBeCloseTo(THUMB + 24, 1)
      expect(thumbBox.width).toBeCloseTo(THUMB, 1)
      // RTL checked: the thumb rests on the physical left edge.
      expect(thumbBox.left - rootBox.left).toBeCloseTo(0, 1)

      // RTL unchecked: it rests on the inline start, the physical right edge.
      checked.value = false
      await nextTick()
      expect(thumb.getBoundingClientRect().right - rootBox.right).toBeCloseTo(0, 1)

      // LTR checked: it sits at the physical right edge.
      checked.value = true
      dir.value = 'ltr'
      await nextTick()
      expect(root.getBoundingClientRect().right - thumb.getBoundingClientRect().right).toBeCloseTo(0, 1)

      // A real pointer click toggles exactly once.
      await userEvent.click(root, { timeout: 5_000 })
      await nextTick()
      expect(checked.value).toBe(false)
      expect(root.getAttribute('aria-checked')).toBe('false')
    }
    finally {
      wrapper.unmount()
    }
  })
})
