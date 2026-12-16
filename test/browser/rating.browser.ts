import { userEvent } from '@vitest/browser/context'
import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { RatingStars } from '../../src'
import { attachHost, removeHosts } from './hosts'

afterEach(removeHosts)

it.each(['rtl', 'ltr'] as const)('clicks the physical right half of the first star in %s', async (dir) => {
  const value = ref(0)
  const wrapper = mount({
    render: () => h(RatingStars, {
      modelValue: value.value,
      'onUpdate:modelValue': (next: number) => { value.value = next },
      step: 0.5,
      dir,
      style: { fontSize: '32px' },
    }),
  }, { attachTo: attachHost(document.createElement('div')) })
  try {
    const track = wrapper.element.getBoundingClientRect()
    const first = wrapper.get('.rtl-rating-star').element
    const box = first.getBoundingClientRect()
    const start = dir === 'rtl' ? 'right' : 'left'
    expect(box[start]).toBeCloseTo(track[start], 1)
    expect(box.width).toBeCloseTo(track.width / 5, 1)
    const click = async (fraction: number) => {
      await userEvent.click(first, { position: { x: box.width * fraction, y: box.height / 2 }, timeout: 5000 })
      await nextTick()
    }
    await click(0.75)
    expect(value.value).toBe(dir === 'rtl' ? 0.5 : 1)
    if (dir === 'ltr') await click(0.25)
    expect(wrapper.attributes('aria-valuenow')).toBe('0.5')
    // Hit testing respects clip-path: only the inline-start half is foreground.
    const at = (fraction: number) => document.elementFromPoint(box.left + box.width * fraction, box.top + box.height / 2)
    expect(at(dir === 'rtl' ? 0.75 : 0.25)).toBe(first.lastElementChild)
    expect(at(dir === 'rtl' ? 0.25 : 0.75)).not.toBe(first.lastElementChild)
  }
  finally {
    wrapper.unmount()
  }
})
