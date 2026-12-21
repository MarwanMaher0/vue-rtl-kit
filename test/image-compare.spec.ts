import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { ImageCompare } from '../src/components/ImageCompare'
import { createRtl } from '../src/core'

describe('ImageCompare', () => {
  it('renders before and after slots with logical styles and slider ARIA', () => {
    const wrapper = mount(ImageCompare, {
      props: { modelValue: 40, dir: 'rtl', step: 10 },
      slots: {
        before: () => h('img', { src: 'before.jpg', alt: 'before' }),
        after: () => h('img', { src: 'after.jpg', alt: 'after' }),
      },
    })

    expect(wrapper.attributes('dir')).toBe('rtl')
    const before = wrapper.get('.rtl-compare-before')
    const after = wrapper.get('.rtl-compare-after')
    const handle = wrapper.get('.rtl-compare-handle')

    expect(before.attributes('style')).toContain('clip-path: inset(0 0 0 60%)')
    expect(after.attributes('style')).toContain('clip-path: inset(0 40% 0 0)')
    expect(handle.attributes('style')).toContain('inset-inline-start: 40%')
    expect(handle.attributes('style')).not.toMatch(/\bleft:|\bright:/)
    expect(handle.attributes('role')).toBe('slider')
    expect(handle.attributes('aria-valuenow')).toBe('40')
    expect(handle.attributes('aria-valuemin')).toBe('0')
    expect(handle.attributes('aria-valuemax')).toBe('100')
    expect(wrapper.find('img[alt="before"]').exists()).toBe(true)
    expect(wrapper.find('img[alt="after"]').exists()).toBe(true)
  })

  it('updates modelValue on keyboard events respecting dir and step', async () => {
    const position = ref(50)
    const wrapper = mount(ImageCompare, {
      props: {
        modelValue: position.value,
        dir: 'rtl',
        step: 10,
        'onUpdate:modelValue': (next: number) => {
          position.value = next
          wrapper.setProps({ modelValue: next })
        },
      },
    })

    const handle = wrapper.get('.rtl-compare-handle')
    await handle.trigger('keydown', { key: 'ArrowLeft' })
    await nextTick()
    expect(position.value).toBe(60)
    expect(handle.attributes('aria-valuenow')).toBe('60')

    await handle.trigger('keydown', { key: 'ArrowRight' })
    await nextTick()
    expect(position.value).toBe(50)

    await handle.trigger('keydown', { key: 'Home' })
    await nextTick()
    expect(position.value).toBe(0)

    await handle.trigger('keydown', { key: 'End' })
    await nextTick()
    expect(position.value).toBe(100)
  })

  it('manages its own state when uncontrolled', async () => {
    const wrapper = mount(ImageCompare, { props: { dir: 'ltr' } })
    const handle = wrapper.get('.rtl-compare-handle')
    expect(handle.attributes('aria-valuenow')).toBe('50')
    await handle.trigger('keydown', { key: 'ArrowRight' })
    expect(handle.attributes('aria-valuenow')).toBe('55')
    expect(wrapper.emitted('update:modelValue')).toEqual([[55]])
  })

  it('reads direction and locale from createRtl when dir prop is omitted', () => {
    const rtl = createRtl({ locales: ['en', 'ar'], defaultLocale: 'ar' })
    const wrapper = mount(ImageCompare, {
      props: { modelValue: 30 },
      global: { plugins: [rtl] },
    })
    try {
      expect(wrapper.attributes('dir')).toBe('rtl')
      expect(wrapper.get('.rtl-compare-before').attributes('style')).toContain('clip-path: inset(0 0 0 70%)')
      expect(wrapper.get('.rtl-compare-handle').attributes('aria-valuetext')).toContain('٣٠')
    }
    finally {
      rtl.dispose()
    }
  })

  it('forwards aria-label to the handle instead of the outer wrapper', () => {
    const wrapper = mount(ImageCompare, {
      attrs: { 'aria-label': 'Custom compare' },
    })
    expect(wrapper.attributes('aria-label')).toBeUndefined()
    expect(wrapper.get('.rtl-compare-handle').attributes('aria-label')).toBe('Custom compare')
  })
})
