import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { RatingStars, RtlProvider } from '../src'
import type { RatingStarSlotProps } from '../src'

describe('RatingStars', () => {
  it('renders a controlled slider and updates the clip and keyboard mapping on a direction change', async () => {
    const wrapper = mount(RatingStars, { props: { modelValue: 1.5, label: 'Quality', step: 0.5 } })
    expect(wrapper.attributes()).toMatchObject({
      role: 'slider', tabindex: '0', 'aria-label': 'Quality', 'aria-valuetext': '1.5 of 5', dir: 'ltr',
    })
    const fills = () => wrapper.findAll('.rtl-rating-star').map(star => star.attributes('data-fill'))
    expect(fills()).toEqual(['1', '0.5', '0', '0', '0'])
    const clip = () => wrapper.get<HTMLElement>('[data-fill="0.5"] > :last-child').element.style.clipPath
    expect(clip()).toBe('inset(0 50% 0 0)')
    await wrapper.trigger('keydown', { key: 'ArrowRight' })
    expect(fills()[1]).toBe('0.5')
    await wrapper.setProps({ dir: 'rtl' })
    expect(clip()).toBe('inset(0 0 0 50%)')
    await wrapper.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('update:modelValue')).toEqual([[2], [1]])
    await wrapper.setProps({ max: 1, step: 3, readonly: true })
    expect(fills()).toEqual(['1'])
    expect(wrapper.attributes()).toMatchObject({ role: 'img', 'aria-readonly': 'true', 'aria-valuenow': '1' })
    expect(wrapper.attributes('tabindex')).toBeUndefined()
    await wrapper.trigger('keydown', { key: 'Home' })
    await wrapper.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toHaveLength(2)
    wrapper.unmount()
  })

  it('uses the nearest direction and locale and exposes each fill to the star slot', async () => {
    const locale = ref('ar')
    const wrapper = mount({
      render: () => h(RtlProvider, { locale: locale.value }, () => h(RatingStars, { step: 0.5 }, {
        star: ({ index, fill }: RatingStarSlotProps) => h('b', `${index}:${fill}`),
      })),
    })
    const slider = wrapper.get('[role="slider"]')
    expect(slider.attributes('dir')).toBe('rtl')
    await slider.trigger('keydown', { key: '٣' })
    await slider.trigger('keydown', { key: 'ArrowLeft' })
    expect(slider.attributes('aria-valuetext')).toBe('٣٫٥ من ٥ نجوم')
    expect(slider.findAll('b').map(star => star.text())).toEqual(['0:1', '1:1', '2:1', '3:0.5', '4:0'])
    expect(slider.text()).not.toContain('★')
    locale.value = 'en'
    await nextTick()
    expect(slider.attributes('dir')).toBe('ltr')
    expect(slider.attributes('aria-valuetext')).toBe('3.5 of 5')
    wrapper.unmount()
  })
})
